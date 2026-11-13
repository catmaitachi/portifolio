/**
 * O cenário: o chão do deserto, as montanhas no horizonte, a estrada no primeiro
 * plano, os arbustos e os cactos, e o posto (quando o modelo dele existir).
 *
 * Tudo é semeado: a composição aprovada não muda de uma visita para a outra.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Fog,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type Material,
  type Scene,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALCO } from './camera';
import type { Componente, Contexto } from './tipos';
import { rampa } from './toon';

/**
 * As linhas da pista, em z: a borda de lá e o eixo tracejado. A borda de cá não é
 * pintada: ela cortaria o pé do quadro no retrato, que tem que ser asfalto liso para
 * a página continuar na cor dele.
 */
const LINHA_LONGE = PALCO.estrada.longe + 0.25;
const EIXO = PALCO.estrada.longe + 3.6;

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
function noPatio(x: number, z: number): boolean {
  const [px, , pz] = PALCO.posto.posicao;
  return Math.abs(x - px) < 9 && z > pz - 7 && z < PALCO.estrada.longe;
}

export function Cenario(): Componente {
  const malhas: Mesh[] = [];
  let cena: Scene | null = null;

  return {
    async montar(c: Scene, ctx: Contexto) {
      cena = c;
      const { hora } = ctx;
      const acaso = semeado(930);
      // a névoa do horizonte: o chão distante derrete na cor do pé do céu
      const nevoa = new Color(hora.ceu[0].cor).lerp(new Color(hora.ceu[1].cor), 0.55).multiplyScalar(0.82);
      c.fog = new Fog(nevoa, 80, 520);

      // ── o chão: toon, com manchas de cor por vértice ──
      const chao = new PlaneGeometry(1300, 1300, 64, 64);
      chao.rotateX(-Math.PI / 2);
      const pos = chao.getAttribute('position');
      const cores = new Float32Array(pos.count * 3);
      const tons = ['#6f5650', '#5f4a4b', '#7c6055'].map((t) => new Color(t));
      const cor = new Color();
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const a = ruido1(x * 0.021 + z * 0.013, 1) * 0.6 + ruido1(z * 0.034 - x * 0.008, 2) * 0.4;
        cor.copy(tons[0]).lerp(tons[1], degrau(0.3, 0.7, a)).lerp(tons[2], degrau(0.55, 0.9, ruido1(x * 0.05, 3)) * 0.5);
        cores.set([cor.r, cor.g, cor.b], i * 3);
      }
      chao.setAttribute('color', new BufferAttribute(cores, 3));
      malhas.push(new Mesh(chao, new MeshToonMaterial({ vertexColors: true, gradientMap: rampa() })));

      // ── as montanhas: duas faixas de silhueta, com mesas, que se misturam com o céu ──
      const ceuBaixo = new Color(hora.ceu[1].cor);
      const escuro = new Color(hora.contorno);
      for (const [raio, altura, mistura, semente] of [
        [560, 21, 0.42, 11],
        [430, 13, 0.62, 23],
      ]) {
        const N = 220;
        const vertices = new Float32Array((N + 1) * 6);
        const indices: number[] = [];
        for (let i = 0; i <= N; i++) {
          // um arco de 250° em torno de −Z, que cobre os dois enquadramentos e o parallax
          const az = (i / N - 0.5) * 4.4;
          const serra = ruido1(az * 9, semente) * 0.5 + ruido1(az * 23, semente + 1) * 0.2;
          const mesa = degrau(0.56, 0.64, ruido1(az * 5.5, semente + 2)) * (0.75 + 0.25 * ruido1(az * 3, semente + 3));
          const h = altura * (0.12 + serra * 0.45 + mesa * 0.7);
          const x = Math.sin(az) * raio;
          const z = -Math.cos(az) * raio;
          vertices.set([x, -3, z, x, h, z], i * 6);
          if (i < N) indices.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
        }
        const faixa = new BufferGeometry();
        faixa.setAttribute('position', new BufferAttribute(vertices, 3));
        faixa.setIndex(indices);
        malhas.push(
          new Mesh(faixa, new MeshBasicMaterial({ color: ceuBaixo.clone().lerp(escuro, mistura), fog: false })),
        );
      }

      // ── a estrada: asfalto até debaixo da câmera, com as linhas desenhadas no shader ──
      const { perto, longe } = PALCO.estrada;
      const pista = new PlaneGeometry(1300, perto - longe);
      pista.rotateX(-Math.PI / 2);
      pista.translate(0, 0.02, (perto + longe) / 2);
      malhas.push(
        new Mesh(
          pista,
          new ShaderMaterial({
            fog: true,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
            uniforms: {
              ...UniformsUtils.clone(UniformsLib.fog),
              uAsfalto: { value: new Color(hora.asfalto) },
              uBranca: { value: new Color('#b9b3c2') },
              uAmarela: { value: new Color('#c89a4e') },
            },
            vertexShader: /* glsl */ `
              #include <fog_pars_vertex>
              varying vec2 vMundo;
              void main() {
                vec4 mundo = modelMatrix * vec4(position, 1.0);
                vMundo = mundo.xz;
                vec4 mvPosition = viewMatrix * mundo;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
              }`,
            fragmentShader: /* glsl */ `
              #include <fog_pars_fragment>
              uniform vec3 uAsfalto;
              uniform vec3 uBranca;
              uniform vec3 uAmarela;
              varying vec2 vMundo;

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
              // uma linha de 12 cm ao longo da pista, suavizada pela derivada
              float linha(float centro) {
                float d = abs(vMundo.y - centro);
                float a = fwidth(vMundo.y);
                return 1.0 - smoothstep(0.06 - a, 0.06 + a, d);
              }

              void main() {
                // remendos largos, em duas faixas de tom: o asfalto também é toon
                float remendo = step(0.55, ruido(vMundo * vec2(0.09, 0.4)));
                vec3 cor = uAsfalto * (0.95 + 0.1 * remendo);
                float bordas = linha(${LINHA_LONGE.toFixed(2)});
                // 3 m de traço e 9 m de vão
                float ax = fwidth(vMundo.x) / 12.0;
                float fase = fract(vMundo.x / 12.0);
                float traco = smoothstep(0.0, ax, fase) * (1.0 - smoothstep(0.25, 0.25 + ax, fase));
                cor = mix(cor, uBranca, bordas * 0.75);
                cor = mix(cor, uAmarela, linha(${EIXO.toFixed(2)}) * traco * 0.85);
                gl_FragColor = vec4(cor, 1.0);
                #include <colorspace_fragment>
                #include <fog_fragment>
              }`,
          }),
        ),
      );

      // ── arbustos: icosaedros achatados (sem subdivisão as normais já são por face) ──
      const ARBUSTOS = 90;
      const arbustos = new InstancedMesh(
        new IcosahedronGeometry(1, 0),
        new MeshToonMaterial({ color: '#ffffff', gradientMap: rampa() }),
        ARBUSTOS,
      );
      const molde = new Object3D();
      const verdes = ['#6d6b52', '#5d6350', '#7a6f55'].map((t) => new Color(t));
      for (let i = 0; i < ARBUSTOS; ) {
        // mais densos perto, ralos longe; nunca na pista nem no pátio do posto
        const z = longe - 1.2 - Math.pow(acaso(), 1.8) * 110;
        const x = (acaso() * 2 - 1) * (40 + -z * 0.9);
        const largura = 0.45 + acaso() * 0.75;
        const alto = largura * (0.5 + acaso() * 0.35);
        const giro = acaso() * Math.PI;
        const tom = verdes[Math.floor(acaso() * verdes.length)];
        if (noPatio(x, z) || (Math.abs(x) < 3.5 && z > -2.5)) continue;
        molde.position.set(x, alto * 0.55, z);
        molde.scale.set(largura, alto, largura * (0.8 + acaso() * 0.4));
        molde.rotation.set(0, giro, 0);
        molde.updateMatrix();
        arbustos.setMatrixAt(i, molde.matrix);
        arbustos.setColorAt(i, tom);
        i++;
      }
      malhas.push(arbustos);

      // ── cactos: um saguaro de cilindros (tronco e dois braços), numa malha só ──
      const braco = (lado: number, base: number, alto: number) => {
        const cotovelo = new CylinderGeometry(0.13, 0.13, 0.55, 6);
        cotovelo.rotateZ(Math.PI / 2);
        cotovelo.translate(lado * 0.4, base, 0);
        const haste = new CylinderGeometry(0.12, 0.14, alto, 6);
        haste.translate(lado * 0.66, base + alto / 2 - 0.08, 0);
        return [cotovelo, haste];
      };
      const tronco = new CylinderGeometry(0.19, 0.24, 3.4, 7);
      tronco.translate(0, 1.7, 0);
      const pecas = [tronco, ...braco(1, 1.5, 1.3), ...braco(-1, 1.15, 0.9)];
      const saguaro = mergeGeometries(pecas);
      for (const p of pecas) p.dispose();
      const CACTOS = 11;
      const cactos = new InstancedMesh(
        saguaro,
        new MeshToonMaterial({ color: '#66755a', gradientMap: rampa() }),
        CACTOS,
      );
      for (let i = 0; i < CACTOS; ) {
        const z = -14 - acaso() * 75;
        const x = (acaso() * 2 - 1) * (30 + -z * 0.8);
        const tamanho = 0.85 + acaso() * 0.7;
        const giro = acaso() * Math.PI * 2;
        // nenhum colado no carro: de perto um saguaro disputa a silhueta com ele
        if (noPatio(x, z) || (Math.abs(x) < 9 && z > -28)) continue;
        molde.position.set(x, 0, z);
        molde.scale.setScalar(tamanho);
        molde.rotation.set(0, giro, 0);
        molde.updateMatrix();
        cactos.setMatrixAt(i, molde.matrix);
        i++;
      }
      malhas.push(cactos);

      c.add(...malhas);
    },

    descartar() {
      if (cena) cena.fog = null;
      for (const m of malhas) {
        m.removeFromParent();
        m.geometry.dispose();
        (m.material as Material).dispose();
      }
    },
  };
}
