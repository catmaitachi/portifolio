/**
 * O pipeline dos modelos do banner: lê um original do Sketchfab (glTF, em
 * `assets-src/`), aplica o contrato dele (`scripts/banner/contratos/<id>.json`) e
 * grava um `.glb` comprimido em `src/banner/modelos/`, que a cena carrega sem
 * conhecer o modelo.
 *
 * uso:
 *   npm run banner:modelos                 todos os contratos
 *   npm run banner:modelos -- <id> [<id>]  só esses
 *   node scripts/banner-modelos.mjs --nomes <arquivo>   lista materiais, malhas (e os ossos de um .vrm), para escrever o contrato
 *
 * O personagem chega como VRM 1.0 do VRoid: a pose do contrato é assada na malha aqui (`assarPose`), e a
 * cena recebe uma malha parada, sem esqueleto.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { build } from 'esbuild';
import {
  compactPrimitive,
  dedup,
  flatten,
  getBounds,
  join,
  meshopt,
  metalRough,
  prune,
  simplifyPrimitive,
  textureCompress,
  weld,
} from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { fatiaDe, validarContrato } from './banner/contrato.mjs';

const CONTRATOS = 'scripts/banner/contratos';

/** um módulo puro de `src/banner/` (`.ts`), empacotado com esbuild como no `check-banner.mjs` */
async function carregarTs(relativo) {
  const { outputFiles } = await build({
    entryPoints: [new URL(`../${relativo}`, import.meta.url).pathname],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'neutral',
    logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
}

/**
 * O corte do que a câmera não vê (`src/banner/corte.ts`): cada triângulo vai ao mundo pela matriz de
 * mundo do nó (que carrega o ajuste) e depois pelo lugar do PALCO, e sai se fica fora de todo quadro.
 * Uma primitiva usada por dois nós só perde o triângulo que sai nos dois. Os índices são novos (um
 * acessor pode ser dividido entre primitivas), e os vértices que sobram sem uso saem (`compactPrimitive`).
 */
async function cortarForaDoQuadro(doc, palco) {
  const { poses, foraDoQuadro, noMundo } = await carregarTs('src/banner/corte.ts');
  const { PALCO } = await carregarTs('src/banner/camera.ts');
  const ps = poses();
  const lugar = PALCO[palco];
  const usos = new Map();
  for (const no of doc.getRoot().listNodes()) {
    const malha = no.getMesh();
    if (!malha) continue;
    const m = new Matrix4().fromArray(no.getWorldMatrix());
    for (const prim of malha.listPrimitives()) {
      if (!usos.has(prim)) usos.set(prim, []);
      usos.get(prim).push(m);
    }
  }
  const v = new Vector3();
  for (const [prim, matrizes] of usos) {
    const indices = prim.getIndices();
    if (!indices) continue;
    const pos = prim.getAttribute('POSITION');
    const mundos = matrizes.map((m) => {
      const w = [];
      for (let i = 0; i < pos.getCount(); i++) {
        v.fromArray(pos.getElement(i, [])).applyMatrix4(m);
        w.push(noMundo([v.x, v.y, v.z], lugar));
      }
      return w;
    });
    const antes = indices.getArray();
    const fica = [];
    for (let t = 0; t < antes.length; t += 3) {
      const [a, b, c] = [antes[t], antes[t + 1], antes[t + 2]];
      if (mundos.some((w) => !foraDoQuadro([w[a], w[b], w[c]], ps))) fica.push(a, b, c);
    }
    if (fica.length === antes.length) continue;
    if (!fica.length) {
      prim.dispose();
      continue;
    }
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new antes.constructor(fica)).setBuffer(indices.getBuffer()));
    compactPrimitive(prim);
  }
  // uma malha que ficou sem primitiva nenhuma sai, com o nó que a usava
  for (const malha of doc.getRoot().listMeshes()) {
    if (malha.listPrimitives().length) continue;
    for (const no of doc.getRoot().listNodes()) if (no.getMesh() === malha) no.setMesh(null);
    malha.dispose();
  }
}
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
 * Lê um VRM 1.0 (o que o VRoid exporta), a partir do JSON cru de `io.binaryToJSON`. Do JSON sai o mapa
 * osso humanoide → nome do nó; depois as extensões do VRM saem, antes da leitura, porque o leitor aborta
 * numa extensão obrigatória que não conhece. Com elas vão o MToon, os spring bones e os colliders, que
 * a cena não usa. Qualquer outra extensão desconhecida continua sendo erro.
 */
export async function lerVrm(io, bruto) {
  const { json } = bruto;
  if (json.extensions?.VRM) throw new Error('VRM 0.x: exporte de novo no VRoid como VRM 1.0');
  const humanBones = json.extensions?.VRMC_vrm?.humanoid?.humanBones;
  if (!humanBones) throw new Error('não é um VRM 1.0: falta extensions.VRMC_vrm.humanoid');
  // a pose acha o osso pelo nome do nó: um nome repetido apontaria para o osso errado
  const ossos = {};
  for (const [osso, { node }] of Object.entries(humanBones)) {
    const nome = json.nodes?.[node]?.name;
    if (!nome || json.nodes.filter((n) => n.name === nome).length > 1) {
      throw new Error(`o osso "${osso}" está no nó "${nome ?? node}", que não tem nome único`);
    }
    ossos[osso] = nome;
  }
  const doVrm = (nome) => nome === 'VRM' || nome.startsWith('VRMC_');
  for (const dono of [json, ...(json.nodes ?? []), ...(json.materials ?? [])]) {
    for (const nome of Object.keys(dono.extensions ?? {})) if (doVrm(nome)) delete dono.extensions[nome];
  }
  json.extensionsUsed = (json.extensionsUsed ?? []).filter((nome) => !doVrm(nome));
  json.extensionsRequired = (json.extensionsRequired ?? []).filter((nome) => !doVrm(nome));
  return { doc: await io.readJSON(bruto), ossos };
}

/** a matriz de cada junta de uma pele, já com a pose: mundo do osso × inversa do bind, e a das normais */
function matrizesDaPele(pele) {
  const inversas = pele.getInverseBindMatrices();
  return pele.listJoints().map((junta, j) => {
    const m = new Matrix4().fromArray(junta.getWorldMatrix());
    if (inversas) m.multiply(new Matrix4().fromArray(inversas.getElement(j, [])));
    return { m, n: new Matrix3().getNormalMatrix(m) };
  });
}

/** Cada vértice de uma primitiva com pele, levado pelas juntas: entrega a posição e a normal (ou `null`). */
function deformar(prim, juntas, cada) {
  const pos = prim.getAttribute('POSITION');
  const nor = prim.getAttribute('NORMAL');
  const conjuntos = [];
  for (let k = 0; prim.getAttribute(`JOINTS_${k}`); k++) conjuntos.push([prim.getAttribute(`JOINTS_${k}`), prim.getAttribute(`WEIGHTS_${k}`)]);
  const v = new Vector3();
  const soma = new Vector3();
  const somaN = new Vector3();
  const quais = [];
  const pesos = [];
  for (let i = 0; i < pos.getCount(); i++) {
    const p = pos.getElement(i, []);
    const q = nor?.getElement(i, []);
    soma.set(0, 0, 0);
    somaN.set(0, 0, 0);
    for (const [js, ws] of conjuntos) {
      js.getElement(i, quais);
      ws.getElement(i, pesos);
      for (let c = 0; c < quais.length; c++) {
        if (!pesos[c]) continue;
        const { m, n } = juntas[quais[c]];
        soma.addScaledVector(v.fromArray(p).applyMatrix4(m), pesos[c]);
        if (q) somaN.addScaledVector(v.fromArray(q).applyMatrix3(n), pesos[c]);
      }
    }
    cada(i, soma, q ? somaN.normalize() : null);
  }
  return conjuntos.length;
}

/** Leva cada vértice de uma primitiva com pele para a pose, em espaço de mundo, e tira os atributos da pele. */
function assar(prim, juntas) {
  // cópias: duas primitivas podem dividir o mesmo acessor, e ele seria assado duas vezes
  const pos = prim.getAttribute('POSITION').clone();
  const nor = prim.getAttribute('NORMAL')?.clone() ?? null;
  prim.setAttribute('POSITION', pos);
  if (nor) prim.setAttribute('NORMAL', nor);
  const conjuntos = deformar(prim, juntas, (i, p, n) => {
    pos.setElement(i, p.toArray());
    if (n) nor.setElement(i, n.toArray());
  });
  for (let k = 0; k < conjuntos; k++) prim.setAttribute(`JOINTS_${k}`, null).setAttribute(`WEIGHTS_${k}`, null);
}

/**
 * A pose do contrato, assada na malha. Mede a altura em repouso (é ela que o `ajuste.altura` escala),
 * gira os ossos (o delta em graus XYZ, em eixos de mundo do esqueleto em repouso), acha onde
 * ficou o osso de cada âncora, leva cada vértice para a pose e tira o esqueleto. O resultado fica em
 * espaço de mundo: os nós com malha vão para a raiz da cena.
 */
export function assarPose(doc, contrato, ossos) {
  const raiz = doc.getRoot();
  const cena = raiz.getDefaultScene() ?? raiz.listScenes()[0];
  const noDoOsso = (osso) => {
    const no = ossos[osso] && raiz.listNodes().find((n) => n.getName() === ossos[osso]);
    if (!no) throw new Error(`${contrato.id}: o modelo não tem o osso "${osso}"`);
    return no;
  };

  // uma malha usada por duas peles seria assada duas vezes: as cópias saem antes de qualquer bake
  const peles = raiz.listNodes().filter((no) => no.getMesh() && no.getSkin());
  const usadas = new Set();
  for (const no of peles) {
    const malha = no.getMesh();
    if (usadas.has(malha)) {
      const copia = doc.createMesh(malha.getName()).setWeights(malha.getWeights());
      for (const prim of malha.listPrimitives()) copia.addPrimitive(prim.clone());
      no.setMesh(copia);
    }
    usadas.add(no.getMesh());
  }

  // a altura em repouso, medida como o bake mede: a pele pelas juntas, e não pela transformação do nó dela
  let baixo = Infinity;
  let alto = -Infinity;
  const medir = (y) => {
    baixo = Math.min(baixo, y);
    alto = Math.max(alto, y);
  };
  for (const no of peles) {
    const juntas = matrizesDaPele(no.getSkin());
    for (const prim of no.getMesh().listPrimitives()) deformar(prim, juntas, (i, p) => medir(p.y));
  }
  for (const no of raiz.listNodes()) {
    if (!no.getMesh() || no.getSkin()) continue;
    const { min, max } = getBounds(no);
    medir(min[1]);
    medir(max[1]);
  }
  const altura = alto - baixo;

  // A pose é lida em eixos de mundo, como num esqueleto sem rotação de repouso (o "normalizado" do VRM):
  // local = pai⁻¹ · delta · pai · repouso, com o pai em repouso. Os ossos do VRoid nascem tortos, e cada
  // modelo de um jeito; assim a mesma pose serve a dois modelos. Os pais saem antes de qualquer giro.
  const giros = Object.entries(contrato.pose ?? {}).map(([osso, graus]) => {
    const no = noDoOsso(osso);
    const pai = new Quaternion();
    if (no.getParentNode()) new Matrix4().fromArray(no.getParentNode().getWorldMatrix()).decompose(new Vector3(), pai, new Vector3());
    return { no, pai, delta: new Quaternion(...quaternion(graus)) };
  });
  for (const { no, pai, delta } of giros) {
    no.setRotation(pai.clone().invert().multiply(delta).multiply(pai).multiply(new Quaternion(...no.getRotation())).toArray());
  }

  const ancoras = {};
  for (const [nome, ancora] of Object.entries(contrato.ancoras ?? {})) {
    if (!Array.isArray(ancora)) ancoras[nome] = noDoOsso(ancora.osso).getWorldTranslation();
  }

  // as peças rígidas (sem pele) vão para a raiz com a transformação de mundo que a pose deu a elas
  for (const no of raiz.listNodes()) {
    if (!no.getMesh() || no.getSkin()) continue;
    const mundo = no.getWorldMatrix();
    cena.addChild(no);
    no.setMatrix(mundo);
  }

  // as matrizes saem antes de qualquer nó com pele mudar de lugar
  const matrizes = new Map(peles.map((no) => [no, matrizesDaPele(no.getSkin())]));
  for (const no of peles) {
    const malha = no.getMesh();
    // o peso de morph do nó, quando existe, vale mais que o da malha
    const pesos = no.getWeights().length ? no.getWeights() : malha.getWeights();
    for (const prim of malha.listPrimitives()) {
      if (prim.listTargets().length && pesos.some((p) => p !== 0)) {
        throw new Error(`${contrato.id}: a malha "${malha.getName()}" tem morph target com peso, e a expressão não é assada`);
      }
      for (const alvo of prim.listTargets()) {
        prim.removeTarget(alvo);
        alvo.dispose();
      }
      assar(prim, matrizes.get(no));
    }
    malha.setWeights([]);
    no.setWeights([]);
    // a pele de um VRM não usa a transformação do próprio nó, e o resultado já está em espaço de mundo
    cena.addChild(no);
    no.setSkin(null).setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  for (const pele of raiz.listSkins()) {
    // um osso que também carrega uma peça fica: ele já está na raiz, com a transformação de mundo dela
    for (const junta of pele.listJoints()) if (!junta.getMesh()) junta.dispose();
    pele.dispose();
  }
  // o que sobrar do esqueleto (a raiz dos ossos, as pontas dos spring bones) são nós vazios: o `prune` os tira
  return { altura, ancoras };
}

/**
 * Aplica o contrato a um documento glTF. A ordem importa: as âncoras entram por
 * último (o `prune` apagaria nós vazios), e a compressão fecha. `ossos` é o mapa
 * osso → nó de um VRM (`lerVrm`), e só o personagem usa.
 */
export async function processar(doc, contrato, { ossos = {} } = {}) {
  doc.setLogger(new Logger(Logger.Verbosity.WARN));
  const raiz = doc.getRoot();
  const cena = raiz.getDefaultScene() ?? raiz.listScenes()[0];

  // 0. um original no formato antigo (specular-glossiness) guarda a cor na extensão, onde o resto do
  //    pipeline não lê: vira metal-rough antes de tudo (o "Desert" do Sketchfab é assim)
  if (raiz.listExtensionsUsed().some((e) => e.extensionName === 'KHR_materials_pbrSpecularGlossiness')) {
    await doc.transform(metalRough());
    // a conversão pendura specular e ior nos materiais de origem, que seguram as texturas deles mesmo
    // depois que o material sai: sem isto o prune as deixava no .glb (uns 96 kB órfãos por modelo)
    for (const e of raiz.listExtensionsUsed()) {
      if (['KHR_materials_specular', 'KHR_materials_ior'].includes(e.extensionName)) e.dispose();
    }
  }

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

  // 1b. o personagem: a pose entra e é assada na malha, e o esqueleto sai
  const personagem = contrato.tipo === 'personagem' ? assarPose(doc, contrato, ossos) : null;

  // 2. o ajuste: gira, leva o comprimento (em z) à medida da ficha técnica, ou o personagem à altura
  //    dele em repouso, e põe a origem no chão, no centro da caixa
  // shortcut: o centro é o da caixa, e não o do entre-eixos; trocar se um carro ficar torto no acostamento
  // shortcut: a altura em repouso é medida antes da rotação do ajuste; vale enquanto ela for só em torno de Y
  const ajuste = doc.createNode('ajuste').setRotation(quaternion(contrato.ajuste.rotacao ?? [0, 0, 0]));
  for (const filho of cena.listChildren()) ajuste.addChild(filho);
  cena.addChild(ajuste);
  const girado = getBounds(cena);
  const escala = personagem
    ? contrato.ajuste.altura / personagem.altura
    : contrato.ajuste.comprimento / (girado.max[2] - girado.min[2]);
  ajuste.setScale([escala, escala, escala]).setTranslation([
    (-(girado.min[0] + girado.max[0]) / 2) * escala,
    -girado.min[1] * escala,
    (-(girado.min[2] + girado.max[2]) / 2) * escala,
  ]);
  // as âncoras de osso passam pelo mesmo ajuste agora, e o deslocamento entra já em metros da cena
  const deOsso = {};
  for (const [nome, ponto] of Object.entries(personagem?.ancoras ?? {})) {
    deOsso[nome] = new Vector3(...ponto)
      .applyMatrix4(new Matrix4().fromArray(ajuste.getMatrix()))
      .add(new Vector3(...contrato.ancoras[nome].deslocamento))
      .toArray();
  }

  // 3. troca os materiais pelas fatias
  const fatias = new Map();
  const semMapa = new Set();
  const semTextura = new Set();
  const numeros = { textura: new Map(), neon: new Map() };
  const atlas = new Map();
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
      if (fatia === 'neon') {
        const numero = numeros.neon;
        if (!numero.has(mapa)) numero.set(mapa, numero.size);
        vestir(prim, origem, material(`neon_${numero.get(mapa)}`, (m) => m.setBaseColorTexture(cor ?? mapa).setEmissiveTexture(mapa).setEmissiveFactor([1, 1, 1])));
        continue;
      }
      // a fatia de textura guarda o estado visual inteiro, e não só o atlas: o cílio (com corte) e a
      // pele (opaca) dividem a textura, e juntos um dos dois sairia errado
      const info = origem.getBaseColorTextureInfo();
      const transformada = info.getExtension('KHR_texture_transform');
      const mexida = transformada && (transformada.getScale().some((v) => v !== 1) || transformada.getOffset().some((v) => v !== 0) || transformada.getRotation() !== 0);
      if ((transformada?.getTexCoord() ?? info.getTexCoord()) !== 0 || mexida) {
        throw new Error(`${contrato.id}: o material "${nomeMaterial}" usa outra UV ou um KHR_texture_transform, e a fatia lê só a TEXCOORD_0 crua`);
      }
      // shortcut: BLEND vira corte em 0,5, sem meia transparência; trocar se o cabelo ficar serrilhado
      const modo = origem.getAlphaMode() === 'OPAQUE' ? 'OPAQUE' : 'MASK';
      const corte = origem.getAlphaMode() === 'MASK' ? origem.getAlphaCutoff() : 0.5;
      const fator = origem.getBaseColorFactor();
      if (!atlas.has(mapa)) atlas.set(mapa, atlas.size);
      const estado = [atlas.get(mapa), modo, corte, origem.getDoubleSided(), fator.join()].join('|');
      if (!numeros.textura.has(estado)) numeros.textura.set(estado, numeros.textura.size);
      vestir(
        prim,
        origem,
        material(`textura_${numeros.textura.get(estado)}`, (m) =>
          m.setBaseColorTexture(mapa).setBaseColorFactor(fator).setAlphaMode(modo).setAlphaCutoff(corte),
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
  // o que a câmera não vê sai antes de a conta do orçamento começar (ver `cortarForaDoQuadro`)
  if (contrato.palco) await cortarForaDoQuadro(doc, contrato.palco);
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
    cena.addChild(doc.createNode(`ancora_${nome}`).setTranslation(Array.isArray(ponto) ? ponto : deOsso[nome]));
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

/** o documento de um original: um VRM passa por `lerVrm`, que também devolve os ossos */
async function abrir(io, arquivo) {
  if (!arquivo.endsWith('.vrm')) return { doc: await io.read(arquivo), ossos: {} };
  return lerVrm(io, await io.binaryToJSON(readFileSync(arquivo)));
}

/** Lista materiais e malhas de um original (e os ossos, se for um VRM), para escrever o contrato. */
async function listarNomes(arquivo) {
  const { doc, ossos } = await abrir(await criarIO(), arquivo);
  if (Object.keys(ossos).length) console.log(`ossos: ${Object.entries(ossos).map(([o, n]) => `${o}=${n}`).join(', ')}`);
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
      const { doc: original, ossos } = await abrir(io, contrato.origem);
      const doc = await processar(original, contrato, { ossos });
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
