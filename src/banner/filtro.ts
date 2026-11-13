/**
 * O filtro dentro da cena: o que depende de distância e de luz. A cena é desenhada numa
 * textura, e três passes de tela cheia fazem o foco (o que está longe ou perto demais
 * amolece), o halo (as luzes vazam, alaranjadas) e a cor (mais saturada, sombra fria e luz
 * quente). O véu, o grão, a vinheta e as marcas de VHS ficam por cima da página (`fita.ts`).
 *
 * No nível baixo, ou com as três doses zeradas, nada disto roda: a cena vai direto para a tela.
 */
import {
  DepthTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { FOCO } from './camera';
import type { Dose } from './fita';
import type { Ajustes } from './regua';

export interface Filtro {
  desenhar(cena: Scene, camera: PerspectiveCamera): void;
  /** depois de o renderer mudar de tamanho ou de densidade */
  redimensionar(): void;
  aplicarNivel(a: Ajustes): void;
  descartar(): void;
}

/** o céu não escreve profundidade; fica quase nítido, para as estrelas (pontos de 1 px) não sumirem */
const CEU = 0.15;
/** quanto da cena mole entra no máximo do desfoque */
const FOCO_MAX = 0.85;
const HALO_MAX = 0.55;
/** a claridade (em sRGB) a partir da qual uma luz vaza */
const LIMIAR = 0.7;

const VERTICE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/** de 0 (nítido) a 1 (o máximo do desfoque), pela profundidade no eixo da câmera */
const BORRAO = /* glsl */ `
  #include <packing>
  uniform sampler2D tProf;
  uniform float uPerto;
  uniform float uLonge;
  uniform float uFundo;
  uniform float uNear;
  uniform float uFar;
  float borrao(vec2 uv) {
    float d = texture2D(tProf, uv).x;
    if (d >= 0.99999) return ${CEU.toFixed(2)};
    float z = -perspectiveDepthToViewZ(d, uNear, uFar);
    // para lá do foco cresce depressa no começo: uma moita a 40 m já amolece
    float fundo = pow(clamp((z - uLonge) / (uFundo - uLonge), 0.0, 1.0), 0.6);
    float frente = 1.0 - smoothstep(uPerto * 0.45, uPerto, z);
    return max(fundo, frente * 0.7);
  }`;

/** 13 amostras num disco, em espiral: o ângulo de ouro espalha sem padrão visível */
const DISCO = /* glsl */ `
  vec2 disco(int i, float raio) {
    float fi = float(i);
    float a = fi * 2.39996;
    return vec2(cos(a), sin(a)) * sqrt(fi / 12.0) * raio;
  }`;

export function criarFiltro(renderer: WebGLRenderer, dose: Dose, ajustes: Ajustes): Filtro {
  // a cena, com profundidade, antisserrilhado e mipmaps (é deles que os passes leem o que já vem borrado)
  const alvo = new WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new DepthTexture(1, 1),
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });
  // A textura guarda a cor já em sRGB, como a tela. Numa textura comum o three grava em linear, e os
  // sprites aditivos e transparentes (fachos, brilhos, fumaça) se somariam em outro espaço: a dose de
  // luz da cena mudaria toda. Esta marca é a que o three usa para alvos de XR e, no caminho WebGL, só
  // faz isto: os shaders gravam em sRGB e o formato fica RGBA8. Os programas são os mesmos da tela.
  alvo.texture.colorSpace = SRGBColorSpace;
  // o formato é dito por extenso: sem isto a textura sairia SRGB8_ALPHA8 e o buffer do antisserrilhado
  // RGBA8, e a cópia de um para a outra falha (a tela fica preta)
  alvo.texture.internalFormat = 'RGBA8';
  (alvo as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;

  const mole = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  const halo = new WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });

  const foco = {
    tProf: { value: alvo.depthTexture },
    uPerto: { value: FOCO.perto },
    uLonge: { value: FOCO.longe },
    uFundo: { value: FOCO.fundo },
    uNear: { value: 0.5 },
    uFar: { value: 1400 },
  };
  const semMistura = { depthTest: false, depthWrite: false, blending: NoBlending };

  // 1. mole: a cena borrada, em um quarto da resolução. Cada amostra pesa pelo quanto está fora de
  //    foco: o carro nítido quase não entra, então não vaza no fundo borrado.
  const passeMole = new ShaderMaterial({
    ...semMistura,
    uniforms: { ...foco, tCena: { value: alvo.texture }, uTexel: { value: new Vector2() } },
    vertexShader: VERTICE,
    fragmentShader: /* glsl */ `
      uniform sampler2D tCena;
      uniform vec2 uTexel;
      varying vec2 vUv;
      ${BORRAO}
      ${DISCO}
      void main() {
        vec3 soma = vec3(0.0);
        float peso = 0.0;
        for (int i = 0; i < 13; i++) {
          vec2 uv = vUv + disco(i, 2.6) * uTexel;
          float w = borrao(uv) + 0.02;
          soma += textureLod(tCena, uv, 2.0).rgb * w;
          peso += w;
        }
        gl_FragColor = vec4(soma / peso, 1.0);
      }`,
  });

  // 2. halo: só o que passa do limiar de claridade, em um oitavo da resolução. Os mipmaps deste alvo
  //    dão as escalas largas na composição.
  const passeHalo = new ShaderMaterial({
    ...semMistura,
    uniforms: { tCena: { value: alvo.texture }, uTexel: { value: new Vector2() } },
    vertexShader: VERTICE,
    fragmentShader: /* glsl */ `
      uniform sampler2D tCena;
      uniform vec2 uTexel;
      varying vec2 vUv;
      ${DISCO}
      void main() {
        vec3 soma = vec3(0.0);
        for (int i = 0; i < 13; i++) {
          vec3 c = textureLod(tCena, vUv + disco(i, 2.2) * uTexel, 2.0).rgb;
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          soma += c * smoothstep(${LIMIAR.toFixed(2)}, ${(LIMIAR + 0.22).toFixed(2)}, l);
        }
        gl_FragColor = vec4(soma / 13.0, 1.0);
      }`,
  });

  // 3. a composição, na tela. A cor já está em sRGB: sai como entrou, sem conversão.
  const passeFinal = new ShaderMaterial({
    ...semMistura,
    uniforms: {
      ...foco,
      tCena: { value: alvo.texture },
      tMole: { value: mole.texture },
      tHalo: { value: halo.texture },
      uFoco: { value: dose.foco * FOCO_MAX },
      uHalo: { value: dose.halo * HALO_MAX },
      uCor: { value: dose.cor },
    },
    vertexShader: VERTICE,
    fragmentShader: /* glsl */ `
      uniform sampler2D tCena;
      uniform sampler2D tMole;
      uniform sampler2D tHalo;
      uniform float uFoco;
      uniform float uHalo;
      uniform float uCor;
      varying vec2 vUv;
      ${BORRAO}
      void main() {
        vec3 cor = textureLod(tCena, vUv, 0.0).rgb;
        cor = mix(cor, texture2D(tMole, vUv).rgb, clamp(borrao(vUv) * uFoco, 0.0, 1.0));

        // o halo em três escalas, da que contorna a luz à que toma um pedaço do quadro
        vec3 vaza = textureLod(tHalo, vUv, 0.0).rgb * 0.4 + textureLod(tHalo, vUv, 2.0).rgb * 0.35 + textureLod(tHalo, vUv, 4.0).rgb * 0.25;
        cor += vaza * vec3(1.0, 0.5, 0.28) * uHalo;

        // a cor: mais saturada, a sombra puxada para o azul-violeta e a luz para o quente
        float l = dot(cor, vec3(0.299, 0.587, 0.114));
        cor = mix(vec3(l), cor, 1.0 + 0.22 * uCor);
        cor += (1.0 - l) * (1.0 - l) * vec3(-0.012, -0.004, 0.03) * uCor;
        cor += l * l * vec3(0.03, 0.008, -0.025) * uCor;
        gl_FragColor = vec4(clamp(cor, 0.0, 1.0), 1.0);
      }`,
  });

  const quadro = new Mesh(new PlaneGeometry(2, 2), passeMole);
  quadro.frustumCulled = false;
  const tela = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tamanho = new Vector2();
  const comDose = dose.foco + dose.halo + dose.cor > 0;
  let ativo = comDose && ajustes.passes;

  function passe(material: ShaderMaterial, destino: WebGLRenderTarget | null): void {
    quadro.material = material;
    renderer.setRenderTarget(destino);
    renderer.render(quadro, tela);
  }

  return {
    desenhar(cena, camera) {
      if (!ativo) {
        renderer.render(cena, camera);
        return;
      }
      foco.uNear.value = camera.near;
      foco.uFar.value = camera.far;
      renderer.setRenderTarget(alvo);
      renderer.render(cena, camera);
      passe(passeMole, mole);
      passe(passeHalo, halo);
      passe(passeFinal, null);
    },

    redimensionar() {
      // o tamanho é o do desenho, em pixels de verdade: muda com a janela e com o nível da régua
      renderer.getDrawingBufferSize(tamanho);
      const [l, a] = [tamanho.x, tamanho.y];
      alvo.setSize(l, a);
      mole.setSize(Math.ceil(l / 4), Math.ceil(a / 4));
      halo.setSize(Math.ceil(l / 8), Math.ceil(a / 8));
      passeMole.uniforms.uTexel.value.set(1 / mole.width, 1 / mole.height);
      passeHalo.uniforms.uTexel.value.set(1 / halo.width, 1 / halo.height);
    },

    aplicarNivel(a) {
      ativo = comDose && a.passes;
    },

    descartar() {
      alvo.dispose();
      mole.dispose();
      halo.dispose();
      quadro.geometry.dispose();
      for (const m of [passeMole, passeHalo, passeFinal]) m.dispose();
    },
  };
}
