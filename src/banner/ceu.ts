/**
 * O céu do crepúsculo: um domo com o gradiente da `Hora`, o clarão, as nuvens em
 * silhueta e as primeiras estrelas.
 *
 * O domo e as estrelas estão sempre centrados na câmera (`mat3(viewMatrix)`, sem a
 * translação) e no plano do fundo (`z = w`), então são desenhados por último entre
 * os opacos e só onde nada os cobre.
 *
 * O gradiente é medido na tela, do horizonte até a borda de cima: como a câmera
 * nunca gira, é a mesma leitura do gradiente CSS da página nos dois enquadramentos.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Scene,
} from 'three';
import type { Ajustes } from './regua';
import type { Componente, Contexto } from './tipos';

const ESTRELAS = 600;

/** de onde sai a altura na tela (0 no horizonte, 1 na borda de cima), igual nos dois shaders */
const HORIZONTE = /* glsl */ `
  varying vec4 vClip;
  varying float vHorizonte;
  void projetar(vec3 direcao) {
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * direcao, 1.0);
    gl_Position.z = gl_Position.w;
    vClip = gl_Position;
    // o horizonte bem em frente à câmera, em y da tela
    vec3 frente = normalize(vec3(-viewMatrix[0][2], 0.0, -viewMatrix[2][2]));
    vec4 h = projectionMatrix * vec4(mat3(viewMatrix) * frente, 1.0);
    vHorizonte = h.y / h.w;
  }`;

const ALTURA = /* glsl */ `
  varying vec4 vClip;
  varying float vHorizonte;
  float alturaNaTela() {
    return clamp((vClip.y / vClip.w - vHorizonte) / (1.0 - vHorizonte), 0.0, 1.0);
  }`;

export function Ceu(): Componente {
  let domo: Mesh<SphereGeometry, ShaderMaterial> | null = null;
  let estrelas: Points<BufferGeometry, ShaderMaterial> | null = null;
  let renderer: Contexto['renderer'] | null = null;

  function contar(a: Ajustes): void {
    estrelas?.geometry.setDrawRange(0, Math.round(ESTRELAS * a.estrelas));
  }

  return {
    async montar(cena: Scene, ctx: Contexto) {
      renderer = ctx.renderer;
      const { hora } = ctx;
      // as cores vão codificadas em sRGB: o gradiente é misturado como o CSS mistura
      const cores = hora.ceu.map((p) => new Color(p.cor).convertLinearToSRGB());
      const az = hora.clarao.azimute;

      domo = new Mesh(
        new SphereGeometry(1, 32, 16),
        new ShaderMaterial({
          depthWrite: false,
          // a câmera está dentro do domo
          side: BackSide,
          uniforms: {
            uCor: { value: cores },
            uAltura: { value: hora.ceu.map((p) => p.altura) },
            uClarao: { value: new Color(hora.clarao.cor) },
            uClaraoDir: { value: new Vector3(-Math.sin(az), 0, -Math.cos(az)) },
            uClaraoForca: { value: hora.clarao.forca },
            uNuvem: { value: new Color(hora.contorno).lerp(new Color(hora.ceu[2].cor), 0.35) },
          },
          vertexShader: /* glsl */ `
            ${HORIZONTE}
            varying vec3 vDir;
            void main() {
              vDir = position;
              projetar(position);
            }`,
          fragmentShader: /* glsl */ `
            ${ALTURA}
            uniform vec3 uCor[4];
            uniform float uAltura[4];
            uniform vec3 uClarao;
            uniform vec3 uClaraoDir;
            uniform float uClaraoForca;
            uniform vec3 uNuvem;
            varying vec3 vDir;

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
              return ruido(p) * 0.55 + ruido(p * 2.1 + 7.3) * 0.3 + ruido(p * 4.3 + 1.7) * 0.15;
            }

            void main() {
              vec3 d = normalize(vDir);
              float h = alturaNaTela();

              vec3 cor = uCor[0];
              for (int i = 0; i < 3; i++) {
                cor = mix(cor, uCor[i + 1], clamp((h - uAltura[i]) / (uAltura[i + 1] - uAltura[i]), 0.0, 1.0));
              }
              cor = pow(cor, vec3(2.2));

              // o clarão: mais forte no azimute da luz, e só perto do horizonte
              float lado = dot(normalize(d.xz), uClaraoDir.xz) * 0.5 + 0.5;
              float perto = exp(-h * 5.0);
              cor += uClarao * lado * lado * perto * uClaraoForca * 0.55;

              // as nuvens: silhuetas baixas e achatadas, com a borda de baixo acesa
              float elev = asin(clamp(d.y, -1.0, 1.0));
              float faixa = smoothstep(0.008, 0.03, elev) * (1.0 - smoothstep(0.08, 0.135, elev));
              if (faixa > 0.0) {
                vec2 p = vec2(atan(d.x, -d.z) * 13.0, elev * 60.0);
                float densidade = fbm(p);
                float corpo = smoothstep(0.63, 0.655, densidade) * faixa;
                float embaixo = 1.0 - smoothstep(0.58, 0.66, fbm(p - vec2(0.0, 0.5)));
                cor = mix(cor, uNuvem, corpo * 0.85);
                cor += uClarao * corpo * embaixo * (0.25 + lado * 0.5) * uClaraoForca;
              }

              gl_FragColor = vec4(cor, 1.0);
              #include <colorspace_fragment>
            }`,
        }),
      );
      domo.frustumCulled = false;
      // por último entre os opacos: o que estiver na frente já cortou os pixels
      domo.renderOrder = 1000;
      cena.add(domo);

      // as estrelas: direções num leque à frente da câmera, acima do horizonte
      const direcoes = new Float32Array(ESTRELAS * 3);
      const semente = new Float32Array(ESTRELAS);
      for (let i = 0; i < ESTRELAS; i++) {
        const azimute = (Math.random() * 2 - 1) * 1.7;
        const elev = 0.08 + Math.random() * 1.0;
        direcoes.set(
          [Math.sin(azimute) * Math.cos(elev), Math.sin(elev), -Math.cos(azimute) * Math.cos(elev)],
          i * 3,
        );
        semente[i] = Math.random();
      }
      const geometria = new BufferGeometry();
      geometria.setAttribute('position', new BufferAttribute(direcoes, 3));
      geometria.setAttribute('semente', new BufferAttribute(semente, 1));
      estrelas = new Points(
        geometria,
        new ShaderMaterial({
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          uniforms: {
            uTempo: { value: 0 },
            uPixel: { value: 1 },
            uForca: { value: hora.estrelas },
            // parado, sem cintilação
            uCintila: { value: ctx.reduzido ? 0 : 1 },
          },
          vertexShader: /* glsl */ `
            ${HORIZONTE}
            attribute float semente;
            uniform float uTempo;
            uniform float uPixel;
            uniform float uCintila;
            varying float vBrilho;
            void main() {
              projetar(position);
              float pisca = 1.0 - uCintila * 0.45 * (0.5 + 0.5 * sin(uTempo * (0.7 + semente * 1.9) + semente * 40.0));
              vBrilho = (0.35 + 0.65 * semente * semente) * pisca;
              gl_PointSize = (1.4 + semente * 1.6) * uPixel;
            }`,
          fragmentShader: /* glsl */ `
            ${ALTURA}
            uniform float uForca;
            varying float vBrilho;
            void main() {
              float disco = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5));
              // só onde o céu já escureceu
              float escuro = smoothstep(0.35, 0.85, alturaNaTela());
              gl_FragColor = vec4(vec3(0.9, 0.93, 1.0) * disco * vBrilho * escuro * uForca, 1.0);
              #include <colorspace_fragment>
            }`,
        }),
      );
      estrelas.frustumCulled = false;
      cena.add(estrelas);
      contar(ctx.ajustes);
    },

    atualizar(t) {
      if (estrelas) estrelas.material.uniforms.uTempo.value = t;
    },

    redimensionar() {
      if (estrelas && renderer) estrelas.material.uniforms.uPixel.value = renderer.getPixelRatio();
    },

    aplicarNivel: contar,

    descartar() {
      for (const o of [domo, estrelas]) {
        if (!o) continue;
        o.removeFromParent();
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
