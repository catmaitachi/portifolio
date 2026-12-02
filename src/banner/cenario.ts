/**
 * O cenário: o chão do deserto, as montanhas no horizonte, a estrada no primeiro
 * plano, os arbustos, os cactos e o posto.
 *
 * A direção é a de Your Name: o cenário é realista. O chão e o asfalto têm grão,
 * remendo e rachadura desenhados no shader, o asfalto reflete o céu no ângulo
 * rasante, e a vegetação e o posto pegam a luz do céu pelo mapa de ambiente.
 *
 * Tudo é semeado: a composição aprovada não muda de uma visita para a outra.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Fog,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
  type Material,
  type MeshStandardMaterial,
  type Scene,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brilho, mancha } from './brilho';
import { PALCO, afastaColina } from './camera';
import type { Hora } from './hora';
import type { Componente, Contexto } from '~/motor3d/tipos';
import { PERTO, espalhar, noPatio, type IdPeca } from './deserto';
import { CINZA_ARTE, excecao, materialAnime, preservaAlfa } from '~/motor3d/toon';

/**
 * As linhas da pista, em z: a borda de lá e o eixo tracejado. A borda de cá não é
 * pintada: ela cortaria o pé do quadro no retrato, que tem que ser asfalto liso para
 * a página continuar na cor dele.
 */
const LINHA_LONGE = PALCO.estrada.longe + 0.25;
const EIXO = PALCO.estrada.longe + 3.6;

/** a cor do neon do posto, para os brilhos e a luz que ele joga no chão */
const NEON = '#fff1dc';

/** o ruído dos shaders do chão e do asfalto, e a atenuação que o apaga antes de virar chuvisco ao longe */
const RUIDO = /* glsl */ `
  float ruido(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 h = vec2(127.1, 311.7);
    float a = fract(sin(dot(i, h)) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), h)) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), h)) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), h)) * 43758.5453);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    return ruido(p) * 0.5 + ruido(p * 2.03 + 17.1) * 0.25 + ruido(p * 4.07 + 5.3) * 0.15 + ruido(p * 8.11 + 9.7) * 0.1;
  }
  // 1 de perto e 0 quando um ciclo do detalhe cabe em menos de dois pixels
  float nitidez(vec2 p, float frequencia) {
    return 1.0 - smoothstep(0.25, 0.6, max(fwidth(p.x), fwidth(p.y)) * frequencia);
  }`;

const VERTICE = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec3 vMundo;
  void main() {
    vec4 mundo = modelMatrix * vec4(position, 1.0);
    vMundo = mundo.xyz;
    vec4 mvPosition = viewMatrix * mundo;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

/** gerador semeado (mulberry32) */
function semeado(semente: number): () => number {
  let a = semente;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ruído de valor em 1D, suave, de 0 a 1 */
function ruido1(x: number, semente: number): number {
  const h = (i: number) => {
    const s = Math.sin(i * 127.1 + semente * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const f = x - i;
  return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f);
}

const degrau = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** dentro do pátio do posto (e da frente dele) nada cresce */
export function Cenario(urlPosto: string, pecas: Record<IdPeca, string>, hora: Hora): Componente & { olhar(olhar: number): void } {
  const objetos: Object3D[] = [];
  const descartaveis: { dispose(): void }[] = [];
  let cena: Scene | null = null;
  // o relógio do neon que falha; parado, com movimento reduzido
  const tempoNeon = { value: 0 };
  let reduzido = false;
  /** as três faixas de montanhas, de longe para perto: se aproximam em camadas com o olhar (`afastaColina`) */
  const colinas: Mesh[] = [];

  return {
    async montar(c: Scene, ctx: Contexto) {
      cena = c;
      reduzido = ctx.reduzido;
      // filtro de traço: tudo no cinza da luz pura, o longe some no preto, e só o neon passa em cor
      const arte = ctx.arte !== 'nenhum';
      const cinza = new Color(CINZA_ARTE);
      const acaso = semeado(930);
      const az = hora.clarao.azimute;
      const claraoDir = new Vector3(-Math.sin(az), 0, -Math.cos(az));
      const clarao = new Color(hora.clarao.cor);
      const ceuBaixo = new Color(hora.ceu[1].cor);
      // a névoa do horizonte: o chão distante derrete na cor do pé do céu
      const nevoa = new Color(hora.ceu[0].cor).lerp(ceuBaixo, 0.55).multiplyScalar(0.8);
      // transparente, o que fica atrás é o céu do site, preto: o horizonte derrete nele
      c.fog = new Fog(arte || ctx.transparente ? '#000000' : nevoa, 70, 520);
      // o que um chão plano recebe: o sol rasante (quente) e o céu por cima (frio)
      const luzChao = new Color(hora.luz.cor)
        .multiplyScalar(hora.luz.forca * 0.29)
        .add(new Color(hora.ceu[2].cor).multiplyScalar(0.9))
        .multiplyScalar(1 / Math.PI);
      const malha = (geometria: BufferGeometry, material: Material) => {
        const m = new Mesh(geometria, material);
        objetos.push(m);
        descartaveis.push(geometria, material);
        return m;
      };

      // ── o chão: terra batida com manchas, grão e pedrisco, tudo no shader ──
      const chao = new PlaneGeometry(1300, 1300);
      chao.rotateX(-Math.PI / 2);
      malha(
        chao,
        new ShaderMaterial({
          fog: true,
          uniforms: {
            ...UniformsUtils.clone(UniformsLib.fog),
            uLuz: { value: luzChao },
            uTerra: { value: ['#a07862', '#835f51', '#b08768'].map((t) => new Color(t)) },
            uCascalho: { value: new Color('#a08d80') },
            uArte: { value: arte },
            uCinza: { value: cinza },
            uClarao: { value: clarao },
            uClaraoDir: { value: claraoDir },
          },
          vertexShader: VERTICE,
          fragmentShader: /* glsl */ `
            #include <fog_pars_fragment>
            uniform vec3 uLuz;
            uniform vec3 uTerra[3];
            uniform vec3 uCascalho;
            uniform bool uArte;
            uniform vec3 uCinza;
            uniform vec3 uClarao;
            uniform vec3 uClaraoDir;
            varying vec3 vMundo;
            ${RUIDO}
            void main() {
              vec2 p = vMundo.xz;
              // manchas largas de terra mais clara e mais escura
              vec3 cor = mix(uTerra[0], uTerra[1], smoothstep(0.35, 0.65, fbm(p * 0.035)));
              cor = mix(cor, uTerra[2], smoothstep(0.5, 0.8, fbm(p * 0.21 + 31.0)) * 0.55);
              // o cascalho mais claro que acompanha a beira do asfalto
              float beira = smoothstep(${(PALCO.estrada.longe - 2.6).toFixed(2)}, ${(PALCO.estrada.longe - 0.3).toFixed(2)}, p.y);
              cor = mix(cor, uCascalho, beira * (0.35 + 0.3 * ruido(p * 1.7)));
              // grão fino e pedrisco, que somem antes de virar chuvisco
              float grao = (ruido(p * 11.0) + ruido(p * 29.0)) * 0.5;
              cor *= 1.0 + (grao - 0.5) * 0.42 * nitidez(p, 29.0);
              float pedra = smoothstep(0.8, 0.86, ruido(p * 4.3 + 3.0)) * nitidez(p, 4.3);
              cor *= 1.0 - pedra * 0.45;
              // luz pura: sem a cor da terra, sem grão (o grão viraria aresta de claridade)
              // o chão plano pega o sol de frente: meio cinza, senão o deserto inteiro vira hachura cheia
              if (uArte) cor = uCinza * 0.5;
              cor *= uLuz;
              // de frente para o clarão, o chão rasante devolve a luz dele
              vec3 v = normalize(cameraPosition - vMundo);
              float rasante = pow(1.0 - v.y, 6.0);
              float lado = max(dot(normalize(-v.xz), uClaraoDir.xz), 0.0);
              // o brilho rasante do sol no chão: no traço viraria uma faixa branca cheia no horizonte
              if (!uArte) cor += uClarao * rasante * (0.03 + 0.18 * lado * lado);
              gl_FragColor = vec4(cor, 1.0);
              #include <colorspace_fragment>
              #include <fog_fragment>
            }`,
        }),
      );

      // ── as montanhas: três faixas de mesas, mais claras no pé (a névoa) e mais longe ──
      const escuro = new Color(hora.contorno);
      const corFaixa = new Color();
      for (const [raio, altura, mistura, semente] of [
        [620, 26, 0.3, 11],
        [500, 18, 0.46, 23],
        [390, 9, 0.6, 37],
      ]) {
        const N = 260;
        const vertices = new Float32Array((N + 1) * 6);
        const cores = new Float32Array((N + 1) * 6);
        const indices: number[] = [];
        const topo = ceuBaixo.clone().lerp(escuro, mistura);
        const pe = topo.clone().lerp(nevoa, 0.7);
        for (let i = 0; i <= N; i++) {
          // um arco de 250° em torno de −Z, que cobre os dois enquadramentos e o parallax
          const a = (i / N - 0.5) * 4.4;
          const serra = ruido1(a * 9, semente) * 0.45 + ruido1(a * 23, semente + 1) * 0.2 + ruido1(a * 61, semente + 4) * 0.07;
          const mesa = degrau(0.56, 0.63, ruido1(a * 5.5, semente + 2)) * (0.75 + 0.25 * ruido1(a * 3, semente + 3));
          const h = altura * (0.1 + serra * 0.45 + mesa * 0.7);
          const x = Math.sin(a) * raio;
          const z = -Math.cos(a) * raio;
          vertices.set([x, -3, z, x, h, z], i * 6);
          // o topo pega um resto de luz do lado do clarão
          corFaixa.copy(topo).lerp(clarao, 0.12 * Math.max(0, Math.cos(a + az)));
          cores.set([pe.r, pe.g, pe.b, corFaixa.r, corFaixa.g, corFaixa.b], i * 6);
          if (i < N) indices.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
        }
        const faixa = new BufferGeometry();
        faixa.setAttribute('position', new BufferAttribute(vertices, 3));
        faixa.setAttribute('color', new BufferAttribute(cores, 3));
        faixa.setIndex(indices);
        // no traço as montanhas são preto: fica só a silhueta delas contra o céu
        colinas.push(malha(faixa, new MeshBasicMaterial({ color: arte ? '#000000' : '#ffffff', vertexColors: !arte, fog: false })));
      }

      // ── a estrada: asfalto gasto até debaixo da câmera, que reflete o céu no ângulo rasante ──
      const { perto, longe } = PALCO.estrada;
      const pista = new PlaneGeometry(1300, perto - longe);
      pista.rotateX(-Math.PI / 2);
      pista.translate(0, 0.02, (perto + longe) / 2);
      malha(
        pista,
        new ShaderMaterial({
          fog: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          uniforms: {
            ...UniformsUtils.clone(UniformsLib.fog),
            uAsfalto: { value: new Color(hora.asfalto) },
            uBranca: { value: new Color('#bdb6c6') },
            uAmarela: { value: new Color('#cfa052') },
            uCeu: { value: ceuBaixo },
            uArte: { value: arte },
            uCinza: { value: cinza },
            uClarao: { value: clarao },
            uClaraoDir: { value: claraoDir },
          },
          vertexShader: VERTICE,
          fragmentShader: /* glsl */ `
            #include <fog_pars_fragment>
            uniform bool uArte;
            uniform vec3 uCinza;
            uniform vec3 uAsfalto;
            uniform vec3 uBranca;
            uniform vec3 uAmarela;
            uniform vec3 uCeu;
            uniform vec3 uClarao;
            uniform vec3 uClaraoDir;
            varying vec3 vMundo;
            ${RUIDO}
            // uma linha de 12 cm ao longo da pista, suavizada pela derivada
            float linha(float centro) {
              float d = abs(vMundo.z - centro);
              float a = fwidth(vMundo.z);
              return 1.0 - smoothstep(0.06 - a, 0.06 + a, d);
            }
            void main() {
              vec2 p = vMundo.xz;
              // remendos largos, o grão da brita e as rachaduras
              float remendo = smoothstep(0.45, 0.6, fbm(p * vec2(0.07, 0.3)));
              vec3 cor = uAsfalto * (0.9 + 0.16 * remendo);
              float grao = (ruido(p * 17.0) + ruido(p * 43.0)) * 0.5;
              cor *= 1.0 + (grao - 0.5) * 0.5 * nitidez(p, 43.0);
              float racha = 1.0 - smoothstep(0.0, 0.014, abs(fbm(p * 0.6 + 4.0) - 0.5));
              cor *= 1.0 - racha * 0.4 * nitidez(p, 6.0);

              // a tinta, gasta em manchas
              float gasto = 0.5 + 0.5 * smoothstep(0.3, 0.7, fbm(p * vec2(0.9, 3.5) + 8.0));
              float borda = linha(${LINHA_LONGE.toFixed(2)});
              // 3 m de traço e 9 m de vão
              float ax = fwidth(p.x) / 12.0;
              float fase = fract(p.x / 12.0);
              float traco = smoothstep(0.0, ax, fase) * (1.0 - smoothstep(0.25, 0.25 + ax, fase));
              if (uArte) {
                // luz pura, e a pintura da pista como traço branco: sem ela a estrada não se lê
                // o asfalto é preto: só o que a luz dos faróis soma a ele vira hachura
                gl_FragColor = vec4(mix(vec3(0.0), vec3(1.0), max(borda, linha(${EIXO.toFixed(2)}) * traco)), 1.0);
                #include <colorspace_fragment>
                #include <fog_fragment>
                return;
              }
              cor = mix(cor, uBranca, borda * 0.7 * gasto);
              cor = mix(cor, uAmarela, linha(${EIXO.toFixed(2)}) * traco * 0.85 * gasto);

              // o reflexo rasante: de longe o asfalto espelha o céu, mais quente do lado do clarão
              vec3 v = normalize(cameraPosition - vMundo);
              float fresnel = pow(1.0 - v.y, 5.0);
              float lado = max(dot(normalize(-v.xz), uClaraoDir.xz), 0.0);
              vec3 reflexo = mix(uCeu, uClarao, lado * lado * 0.8);
              cor = mix(cor, reflexo, fresnel * (0.3 + 0.15 * grao));
              gl_FragColor = vec4(cor, 1.0);
              #include <colorspace_fragment>
              #include <fog_fragment>
            }`,
        }),
      );

      // ── arbustos: moitas baixas de duas bolas, muitas e pequenas, que leem como vegetação rasteira ──
      const bolas = [
        [0, 0.42, 0, 1],
        [0.8, 0.3, 0.25, 0.68],
      ].map(([x, y, z, r]) => {
        const g = new IcosahedronGeometry(r, 0);
        g.scale(1, 0.6, 1);
        g.translate(x, y, z);
        return g;
      });
      const moita = mergeGeometries(bolas);
      for (const g of bolas) g.dispose();
      // só ao longe (além de PERTO): de perto quem faz o deserto são os modelos. Lá elas são pontos:
      // o icosaedro sem subdivisão (20 faces por bola, e não 80) basta, e cabem muitas mais
      const ARBUSTOS = 170;
      const arbustos = new InstancedMesh(moita, materialAnime({ rugosidade: 1, borda: hora.clarao.cor, arte }), ARBUSTOS);
      const molde = new Object3D();
      const verdes = ['#8f8f5e', '#7a865c', '#a39766', '#6b7a55'].map((t) => new Color(t));
      for (let i = 0; i < ARBUSTOS; ) {
        // mais densos perto, ralos longe; nunca na pista nem no pátio do posto
        const z = longe - 2.4 - Math.pow(acaso(), 1.9) * 150;
        const x = (acaso() * 2 - 1) * (36 + -z * 0.95);
        // das moitas ralas às grandes: no fundo o tamanho é o que diferencia uma da outra
        const largura = 0.15 + acaso() * acaso() * 0.85;
        const giro = acaso() * Math.PI * 2;
        const tom = verdes[Math.floor(acaso() * verdes.length)];
        if (noPatio(x, z) || Math.hypot(x, z) < PERTO) continue;
        molde.position.set(x, 0, z);
        molde.scale.set(largura, largura * (0.7 + acaso() * 0.5), largura);
        molde.rotation.set(0, giro, 0);
        molde.updateMatrix();
        arbustos.setMatrixAt(i, molde.matrix);
        if (!arte) arbustos.setColorAt(i, tom);
        i++;
      }
      objetos.push(arbustos);
      descartaveis.push(moita, arbustos.material as Material);

      // ── os modelos do deserto (plantas, pedras, cactos e o crânio): cada peça uma InstancedMesh ──
      const carregador = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const ids = Object.keys(pecas) as IdPeca[];
      // só o posto é obrigatório: uma peça que não carrega fica de fora, e a cena sobe sem ela
      const [gltf, ...modelos] = await Promise.all([
        carregador.loadAsync(urlPosto),
        ...ids.map((id) => carregador.loadAsync(pecas[id]).catch((e: unknown) => (console.warn(`banner: a peça ${id} não carregou`, e), null))),
      ]);
      modelos.forEach((m, k) => {
        if (!m) return;
        const id = ids[k];
        let malha: Mesh | undefined;
        m.scene.traverse((o) => {
          if ((o as Mesh).isMesh) malha ??= o as Mesh;
        });
        if (!malha) return;
        m.scene.updateMatrixWorld(true);
        const origem = malha.material as MeshStandardMaterial;
        // uma folha recortada (MASK) chega com alphaTest: no traço ela guarda o recorte
        const material = materialAnime({
          mapa: origem.map ?? undefined,
          rugosidade: 0.9,
          borda: hora.clarao.cor,
          arte,
          recorte: origem.alphaTest > 0 ? origem.alphaTest : undefined,
        });
        material.side = origem.side;
        origem.dispose();
        const posicoes = espalhar(id, semeado(17 + k * 101));
        const copias = new InstancedMesh(malha.geometry, material, posicoes.length);
        posicoes.forEach(({ x, z, escala, giro, inclina, proporcao: [px, py, pz] }, i) => {
          molde.position.set(x, 0, z);
          molde.scale.set(escala * px, escala * py, escala * pz);
          // o giro primeiro, a inclinação depois (no eixo da própria peça): cada cópia pende para um lado
          molde.rotation.set(inclina[0], giro, inclina[1], 'YXZ');
          molde.updateMatrix();
          // a geometria vem quantizada (meshopt), com a escala no nó: a transformação do nó entra na cópia
          copias.setMatrixAt(i, molde.matrix.clone().multiply(malha!.matrixWorld));
        });
        ctx.creditar((m.asset as { extras?: unknown }).extras, copias);
        objetos.push(copias);
        descartaveis.push(copias, malha.geometry, material);
        if (origem.map) descartaveis.push(origem.map);
      });

      // ── o posto: do pipeline, com a cor por vértice e o neon aceso ──
      // o crédito na cena do modelo, e não no grupo: o grupo também leva o brilho do neon
      ctx.creditar((gltf.asset as { extras?: unknown }).extras, gltf.scene);
      const posto = new Group().add(gltf.scene);
      // três acabamentos, para o posto ficar à altura do carro: o concreto e a borracha foscos,
      // o esmalte da lataria e das bombas liso, e o que está aceso
      const fosco = materialAnime({ rugosidade: 0.85, borda: hora.clarao.cor, arte });
      const esmalte = materialAnime({ rugosidade: 0.22, metal: 0.15, borda: hora.clarao.cor, arte });
      // aceso: vidro liso que reflete o céu por cima da própria luz. A cor do vértice é a da luz.
      const aceso = materialAnime({ cor: '#2a2a2e', rugosidade: 0.1, borda: hora.clarao.cor });
      aceso.emissive.set('#ffffff');
      const bordaAceso = aceso.onBeforeCompile;
      aceso.onBeforeCompile = (shader, r) => {
        bordaAceso(shader, r);
        shader.uniforms.uTempo = tempoNeon;
        shader.uniforms.uNeon = { value: hora.neon };
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vMundoNeon;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvMundoNeon = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uTempo;\nuniform float uNeon;\nvarying vec3 vMundoNeon;')
          .replace(
            '#include <emissivemap_fragment>',
            /* glsl */ `#include <emissivemap_fragment>
            // alguns trechos do tubo de neon (o que é branco puro; as vidraças são de um branco quente, com menos azul) estão falhando:
            // uns piscam de vez em quando, outros já morreram
            float tubo = step(0.9, vColor.b);
            // trechos longos (3 m), e poucos: um tubo de neon falha inteiro, e não aos pedacinhos
            float celula = fract(sin(dot(floor(vMundoNeon * 0.33), vec3(12.99, 78.23, 37.72))) * 43758.5453);
            float falha = step(0.9, celula) * tubo;
            // quase sempre aceso. De vez em quando (uma janela de 3 s a cada meio minuto, mais ou menos)
            // o trecho engasga: treme depressa, sem apagar de todo, e volta
            float janela = floor(uTempo / 3.0 + celula * 20.0);
            float engasga = step(0.9, fract(sin(janela * 91.7 + celula * 13.0) * 43758.5453));
            float treme = 0.45 + 0.55 * step(0.45, fract(sin(floor(uTempo * 22.0) * 37.1 + celula * 7.0) * 43758.5453));
            float zumbido = 0.97 + 0.03 * sin(uTempo * 50.0 + celula * 40.0);
            float vivo = mix(1.0, mix(zumbido, treme, engasga), falha);
            totalEmissiveRadiance *= vColor.rgb * vivo * uNeon * 0.62;`,
          );
        // no traço só o tubo de LED passa em cor (exceção); as vidraças são luz, e viram hachura
        if (arte) {
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            '#include <opaque_fragment>\n\tgl_FragColor.a = 1.0 - tubo;',
          );
          // as vidraças pela metade: acesas, elas acendiam as quatro famílias da hachura
          shader.fragmentShader = shader.fragmentShader.replace(
            'totalEmissiveRadiance *= vColor.rgb * vivo * uNeon * 0.62;',
            'totalEmissiveRadiance *= vColor.rgb * vivo * uNeon * 0.62 * mix(0.5, 1.0, tubo);',
          );
        }
      };
      aceso.customProgramCacheKey = () => (arte ? 'anime-aceso-arte' : 'anime-aceso');
      // no traço a cor por vértice do concreto sai (luz pura). O esmalte (as bombas) a mantém: a cor nunca
      // chega à tela, mas a diferença de claridade desenha o visor e as faixas. O aceso diz a cor da luz
      for (const m of arte ? [esmalte, aceso] : [fosco, esmalte, aceso]) m.vertexColors = true;
      descartaveis.push(fosco, esmalte, aceso);
      gltf.scene.traverse((o) => {
        const m = o as Mesh;
        if (!m.isMesh) return;
        const origem = m.material as Material;
        m.material = origem.name === 'aceso' ? aceso : origem.name === 'esmalte' ? esmalte : fosco;
        // as chapas finas do posto (o teto da cobertura) são de duas faces
        m.material.side = origem.side;
        origem.dispose();
        descartaveis.push(m.geometry);
      });
      // o brilho do neon nas âncoras `brilho_*`, e a luz que ele joga no chão em `chao`
      gltf.scene.traverse((o) => {
        if (o.name.startsWith('ancora_brilho')) {
          // largo, achatado e sem núcleo: a luz do posto espalhada no ar, e não uma bola (Lucas, 25/11/2026)
          const luz = brilho({ cor: NEON, tamanho: 3.2, largura: 3.2, difuso: true, forca: hora.neon * 0.06 });
          // o clarão do neon é exceção, como o do farol: leva a cor e o halo
          if (arte) excecao(luz.material);
          o.add(luz);
          descartaveis.push(luz.material);
        } else if (o.name === 'ancora_chao') {
          const poca = mancha({ cor: NEON, raio: 1, forca: hora.neon * 0.08, aditiva: true });
          poca.scale.set(6, 6, 1);
          poca.position.y = 0.04;
          if (arte) preservaAlfa(poca.material as Material);
          o.add(poca);
          descartaveis.push(poca.geometry, poca.material as Material);
        }
      });
      posto.position.set(...PALCO.posto.posicao);
      posto.rotation.y = PALCO.posto.giro;
      objetos.push(posto);

      c.add(...objetos);
    },

    olhar(o) {
      // só o raio (x e z): a altura fica, então de longe a faixa é mais baixa na tela e a base não sai do horizonte
      colinas.forEach((m, i) => {
        const f = afastaColina(i, o);
        m.scale.set(f, 1, f);
      });
    },

    atualizar(t) {
      if (!reduzido) tempoNeon.value = t;
    },

    descartar() {
      if (cena) cena.fog = null;
      for (const o of objetos) o.removeFromParent();
      for (const d of descartaveis) d.dispose();
      colinas.length = 0;
    },
  };
}
