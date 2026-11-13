/**
 * O pipeline dos modelos do banner: lê um original do Sketchfab (glTF, em
 * `assets-src/`), aplica o contrato dele (`scripts/banner/contratos/<id>.json`) e
 * grava um `.glb` comprimido em `src/banner/modelos/`, que a cena carrega sem
 * conhecer o modelo.
 *
 * uso:
 *   npm run banner:modelos                 todos os contratos
 *   npm run banner:modelos -- <id> [<id>]  só esses
 *   node scripts/banner-modelos.mjs --nomes <arquivo.gltf>   lista materiais e malhas, para escrever o contrato
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  flatten,
  getBounds,
  join,
  meshopt,
  prune,
  simplifyPrimitive,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { fatiaDe, validarContrato } from './banner/contrato.mjs';

const CONTRATOS = 'scripts/banner/contratos';
const SAIDA = 'src/banner/modelos';
const TEXTURA_MAX = 1024;

export async function criarIO() {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}

const primitivas = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());

const triangulos = (doc) =>
  primitivas(doc).reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);

/** quantos nós desenham cada primitiva: uma malha dividida por dois nós conta duas vezes na cena */
function usos(doc) {
  const vezes = new Map();
  for (const no of doc.getRoot().listNodes()) {
    for (const prim of no.getMesh()?.listPrimitives() ?? []) vezes.set(prim, (vezes.get(prim) ?? 0) + 1);
  }
  return vezes;
}

/** graus, na ordem XYZ, para quaternion */
function quaternion([x, y, z]) {
  const [cx, cy, cz] = [x, y, z].map((g) => Math.cos((g * Math.PI) / 360));
  const [sx, sy, sz] = [x, y, z].map((g) => Math.sin((g * Math.PI) / 360));
  return [sx * cy * cz + cx * sy * sz, cx * sy * cz - sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz];
}

/** `#rrggbb` (sRGB) nos três canais lineares que o glTF guarda */
function linear(hex) {
  return [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
}

/**
 * Aplica o contrato a um documento glTF. A ordem importa: as âncoras entram por
 * último (o `prune` apagaria nós vazios), e a compressão fecha.
 */
export async function processar(doc, contrato) {
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  const raiz = doc.getRoot();
  const cena = raiz.getDefaultScene() ?? raiz.listScenes()[0];

  // 1. remove o que o contrato lista: um nó ou uma malha (com tudo o que pende deles) ou
  //    as primitivas de um material. Um nome terminado em * vale como prefixo.
  const padroes = contrato.remover ?? [];
  const sai = (nome) => nome != null && padroes.some((p) => (p.endsWith('*') ? nome.startsWith(p.slice(0, -1)) : p === nome));
  for (const no of raiz.listNodes()) {
    if (!sai(no.getName()) && !sai(no.getMesh()?.getName())) continue;
    const galho = [];
    no.traverse((n) => galho.push(n));
    for (const n of galho) {
      n.getMesh()?.dispose();
      n.dispose();
    }
  }
  for (const malha of raiz.listMeshes()) {
    for (const prim of malha.listPrimitives()) if (sai(prim.getMaterial()?.getName())) prim.dispose();
  }

  // 2. o ajuste: gira, leva o comprimento (em z) à medida da ficha técnica, e põe a
  //    origem no chão, no centro da caixa
  // shortcut: o centro é o da caixa, e não o do entre-eixos; trocar se um carro ficar torto no acostamento
  const ajuste = doc.createNode('ajuste').setRotation(quaternion(contrato.ajuste.rotacao ?? [0, 0, 0]));
  for (const filho of cena.listChildren()) ajuste.addChild(filho);
  cena.addChild(ajuste);
  const girado = getBounds(cena);
  const escala = contrato.ajuste.comprimento / (girado.max[2] - girado.min[2]);
  ajuste.setScale([escala, escala, escala]).setTranslation([
    (-(girado.min[0] + girado.max[0]) / 2) * escala,
    -girado.min[1] * escala,
    (-(girado.min[2] + girado.max[2]) / 2) * escala,
  ]);

  // 3. troca os materiais pelas fatias
  const fatias = new Map();
  const semMapa = new Set();
  const semTextura = new Set();
  const numeros = { textura: new Map(), neon: new Map() };
  const material = (nome, montar) => {
    if (!fatias.has(nome)) fatias.set(nome, montar(doc.createMaterial(nome)));
    return fatias.get(nome);
  };
  // um material de duas faces (um teto de chapa fina, visto por baixo) continua de duas faces na fatia
  const vestidas = new Set();
  const vestir = (prim, origem, fatia) => {
    if (origem?.getDoubleSided()) fatia.setDoubleSided(true);
    prim.setMaterial(fatia);
  };
  for (const no of raiz.listNodes()) {
    const malha = no.getMesh();
    if (!malha) continue;
    for (const prim of malha.listPrimitives()) {
      // uma malha dividida por dois nós passa aqui duas vezes: na segunda o material já é a fatia
      if (vestidas.has(prim)) continue;
      vestidas.add(prim);
      const origem = prim.getMaterial();
      const nomeMaterial = origem?.getName() ?? '';
      const emissivo = origem?.getEmissiveFactor().some((v) => v > 0);
      const fatia =
        fatiaDe(contrato, { material: nomeMaterial, malha: no.getName() }) ??
        fatiaDe(contrato, { material: nomeMaterial, malha: malha.getName() }) ??
        (contrato.modo === 'cor' ? (emissivo ? 'aceso' : 'cor') : null);
      if (!fatia) {
        semMapa.add(`material "${nomeMaterial}" (malha "${malha.getName()}", nó "${no.getName()}")`);
        continue;
      }
      if (fatia === 'cor' || fatia === 'esmalte' || fatia === 'aceso') {
        // a cor do material vai para o vértice: dezenas de materiais chapados viram uma primitiva
        // o nó vale mais que o material; com `corte`, a peça leva uma cor abaixo e outra acima dessa altura
        const trocada = contrato.cores?.[no.getName()] ?? contrato.cores?.[nomeMaterial];
        const deOrigem = fatia === 'aceso' && emissivo ? origem.getEmissiveFactor() : origem.getBaseColorFactor();
        const pos = prim.getAttribute('POSITION');
        const n = pos.getCount();
        const cores = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const hex = typeof trocada === 'object' ? (pos.getElement(i, [])[1] < trocada.corte ? trocada.abaixo : trocada.acima) : trocada;
          cores.set(hex ? linear(hex) : deOrigem.slice(0, 3), i * 3);
        }
        prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(cores).setBuffer(raiz.listBuffers()[0]));
        vestir(prim, origem, material(fatia, (m) => m));
        continue;
      }
      if (fatia !== 'textura' && fatia !== 'neon') {
        vestir(prim, origem, material(fatia, (m) => m));
        continue;
      }
      // um material por atlas de origem: juntar atlas diferentes embaralharia as UVs
      const cor = origem.getBaseColorTexture();
      const mapa = fatia === 'neon' ? (origem.getEmissiveTexture() ?? cor) : cor;
      if (!mapa) {
        semTextura.add(`material "${nomeMaterial}" → ${fatia}`);
        continue;
      }
      const numero = numeros[fatia];
      if (!numero.has(mapa)) numero.set(mapa, numero.size);
      vestir(
        prim,
        origem,
        material(`${fatia}_${numero.get(mapa)}`, (m) =>
          fatia === 'neon'
            ? m.setBaseColorTexture(cor ?? mapa).setEmissiveTexture(mapa).setEmissiveFactor([1, 1, 1])
            : m.setBaseColorTexture(mapa),
        ),
      );
    }
  }
  if (semMapa.size) throw new Error(`${contrato.id}: sem mapa no contrato:\n  ${[...semMapa].join('\n  ')}`);
  if (semTextura.size) {
    throw new Error(`${contrato.id}: mapeado para textura ou neon, mas sem mapa de cor:\n  ${[...semTextura].join('\n  ')}`);
  }

  // os materiais de origem saem já: o dedup fundiria as fatias com eles, que são iguais a menos do nome
  const novos = new Set(fatias.values());
  for (const m of raiz.listMaterials()) if (!novos.has(m)) m.dispose();

  // 4. tira os atributos que a fatia não usa: sem eles o join junta mais, e o arquivo encolhe
  for (const prim of primitivas(doc)) {
    const nome = prim.getMaterial().getName();
    const comTextura = /^(textura|neon)_/.test(nome);
    const comCor = nome === 'cor' || nome === 'esmalte' || nome === 'aceso';
    for (const semantica of prim.listSemantics()) {
      const fica =
        semantica === 'POSITION' ||
        semantica === 'NORMAL' ||
        (comTextura && semantica === 'TEXCOORD_0') ||
        (comCor && semantica === 'COLOR_0');
      if (!fica) prim.setAttribute(semantica, null);
    }
  }

  // 5. achata e solda; simplifica, se passar do orçamento, peça por peça e ANTES de juntar; junta e limpa.
  //    O erro que a simplificação tolera é medido no tamanho da peça: depois de juntar ele seria medido
  //    no modelo inteiro (20 cm num posto de 20 m), e uma coluna fina ou um pneu viravam lascas.
  await doc.transform(dedup({ keepUniqueNames: true }), flatten(), weld());
  // a pintura e o vidro fazem a silhueta, e simplificados ganham manchas no reflexo:
  // quem paga o corte é o resto (rodas, luzes, pinças). A razão vale por primitiva, e o que
  // não tem o que cortar (uma caixa) estoura a conta, então repete até caber.
  const teto = contrato.orcamento.triangulos;
  const poupada = (prim) => ['pintura', 'vidro'].includes(prim.getMaterial().getName());
  // o que a cena desenha: cada primitiva vezes os nós que a usam (o join vai desdobrá-las)
  const vezes = usos(doc);
  const conta = (prims) => prims.reduce((n, p) => n + (p.getIndices().getCount() / 3) * (vezes.get(p) ?? 0), 0);
  const naCena = () => conta([...vezes.keys()]);
  await MeshoptSimplifier.ready;
  for (let volta = 0; volta < 6 && naCena() > teto; volta++) {
    const moles = [...vezes.keys()].filter((p) => !poupada(p));
    const sobra = teto - conta([...vezes.keys()].filter(poupada));
    if (sobra <= 0 || !moles.length) break;
    const ratio = (sobra / conta(moles)) * 0.9;
    // cada volta que não coube aceita um pouco mais de erro, a partir de 0,4% da peça
    const error = 0.004 * 2 ** volta;
    for (const prim of moles) simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error });
  }
  const estouro = (n) => new Error(`${contrato.id}: ${Math.round(n)} triângulos depois de simplificar, e o orçamento é ${teto}`);
  if (naCena() > teto) throw estouro(naCena());
  // keepSolidTextures: uma textura de cor única continua textura, senão a fatia `textura_<n>` ficaria sem mapa
  await doc.transform(join(), prune({ keepSolidTextures: true }));
  // de novo, no que de fato vai para o arquivo
  if (triangulos(doc) > teto) throw estouro(triangulos(doc));

  const total = primitivas(doc).length;
  if (total > contrato.orcamento.primitivas) {
    throw new Error(`${contrato.id}: ${total} primitivas, e o orçamento é ${contrato.orcamento.primitivas}`);
  }

  // 6. as âncoras, por último, em metros no espaço já ajustado
  for (const [nome, ponto] of Object.entries(contrato.ancoras ?? {})) {
    cena.addChild(doc.createNode(`ancora_${nome}`).setTranslation(ponto));
  }

  // 7. o que a cena lê do arquivo: a cor da pintura, a dos detalhes e o crédito
  raiz.getAsset().extras = { ...(contrato.pintura ? { pintura: contrato.pintura } : {}), ...(contrato.detalhe ? { detalhe: contrato.detalhe } : {}), credito: contrato.credito };

  // 8. comprime: texturas em WebP de no máximo 1024 px, geometria em meshopt
  await doc.transform(
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEXTURA_MAX, TEXTURA_MAX] }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  return doc;
}

/**
 * Um `.gltf` baixado de terceiros aponta para os seus arquivos por caminho, e a leitura os segue
 * sem conferir. Um caminho absoluto, com `..` ou com esquema faria o pipeline embutir no `.glb`
 * (que é publicado) um arquivo qualquer desta máquina. Devolve os caminhos que saem da pasta.
 */
export function caminhosDeFora(gltf) {
  return [...(gltf.buffers ?? []), ...(gltf.images ?? [])]
    .map((r) => r.uri)
    .filter((uri) => typeof uri === 'string' && !uri.startsWith('data:'))
    .filter((uri) => {
      // a leitura decodifica o caminho antes de abrir, então a conferência é no caminho decodificado
      let caminho;
      try {
        caminho = decodeURIComponent(uri);
      } catch {
        return true;
      }
      return /^[\\/]/.test(caminho) || /^[a-z][a-z0-9+.-]*:/i.test(caminho) || caminho.split(/[\\/]/).includes('..');
    });
}

/** Lista materiais e malhas de um original, para escrever o contrato. */
async function listarNomes(arquivo) {
  const doc = await (await criarIO()).read(arquivo);
  const porMaterial = new Map();
  for (const no of doc.getRoot().listNodes()) {
    for (const prim of no.getMesh()?.listPrimitives() ?? []) {
      const m = prim.getMaterial();
      const nome = m?.getName() ?? '(sem material)';
      const item = porMaterial.get(nome) ?? { tris: 0, nos: [], m };
      item.tris += (prim.getIndices() ?? prim.getAttribute('POSITION')).getCount() / 3;
      item.nos.push(no.getName());
      porMaterial.set(nome, item);
    }
  }
  const { min, max } = getBounds(doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]);
  console.log(`caixa: x ${min[0].toFixed(2)}..${max[0].toFixed(2)}  y ${min[1].toFixed(2)}..${max[1].toFixed(2)}  z ${min[2].toFixed(2)}..${max[2].toFixed(2)}`);
  for (const [nome, { tris, nos, m }] of [...porMaterial].sort((a, b) => b[1].tris - a[1].tris)) {
    const cor = m?.getBaseColorFactor().map((v) => v.toFixed(2)).join(' ');
    const mapas = [m?.getBaseColorTexture() && 'cor', m?.getEmissiveTexture() && 'emissivo'].filter(Boolean).join('+') || '-';
    console.log(`${String(tris).padStart(7)} tris  ${nome}  [cor ${cor}, mapas ${mapas}, alfa ${m?.getAlphaMode()}]`);
    console.log(`               nós: ${nos.slice(0, 8).join(', ')}${nos.length > 8 ? ` … (+${nos.length - 8})` : ''}`);
  }
}

async function principal(args) {
  if (args[0] === '--nomes') return listarNomes(args[1]);

  const ids = args.length ? args : readdirSync(CONTRATOS).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  const io = await criarIO();
  mkdirSync(SAIDA, { recursive: true });
  let erros = 0;
  for (const id of ids) {
    try {
      const contrato = JSON.parse(readFileSync(`${CONTRATOS}/${id}.json`, 'utf8'));
      const invalido = validarContrato(contrato);
      if (invalido.length) throw new Error(`${id}: contrato inválido:\n  ${invalido.join('\n  ')}`);
      if (!existsSync(contrato.origem)) throw new Error(`${id}: falta o original em ${contrato.origem}`);
      if (contrato.origem.endsWith('.gltf')) {
        const fora = caminhosDeFora(JSON.parse(readFileSync(contrato.origem, 'utf8')));
        if (fora.length) throw new Error(`${id}: o .gltf aponta para fora da pasta dele:\n  ${fora.join('\n  ')}`);
      }
      const doc = await processar(await io.read(contrato.origem), contrato);
      const bytes = await io.writeBinary(doc);
      if (bytes.byteLength > contrato.orcamento.bytes) {
        throw new Error(`${id}: ${bytes.byteLength} bytes, e o orçamento é ${contrato.orcamento.bytes}`);
      }
      writeFileSync(`${SAIDA}/${id}.glb`, bytes);
      console.log(`✓ ${id}: ${Math.round(triangulos(doc))} triângulos, ${primitivas(doc).length} primitivas, ${(bytes.byteLength / 1024).toFixed(0)} kB`);
    } catch (e) {
      erros++;
      console.error(`✗ ${e.message}`);
    }
  }
  if (erros) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await principal(process.argv.slice(2));
