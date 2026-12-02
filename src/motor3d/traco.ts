/**
 * O filtro de traço: a cena é desenhada numa textura, e dois passes de tela cheia a levam ao preto
 * `#000` com traço e hachura brancos. O traço vem de três arestas (profundidade, quina e claridade);
 * a hachura acende onde há luz. O que é exceção (alfa 0 na cena, marcado por `excecao()`) passa em
 * cor, com um halo curto. Com `arte = 'nenhum'`, a cena vai direto para a tela e nada é alocado.
 *
 * O esqueleto (alvo em sRGB/RGBA8, quadro e câmera ortográfica) é o do filtro retrô (`1824661`).
 */
import {
  Color,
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
  Vector3,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import type { Arte } from './arte';
import type { Ajustes } from './regua';
import { CAMADA_REALCE, CAMADA_SOBRE } from './tipos';

export interface Traco {
  desenhar(cena: Scene, camera: PerspectiveCamera): void;
  /** depois de o renderer mudar de tamanho ou de densidade */
  redimensionar(): void;
  aplicarNivel(a: Ajustes): void;
  /** o modelo apontado nos créditos: liga a máscara (`CAMADA_REALCE`) e as linhas dele acendem */
  realce(sim: boolean): void;
  descartar(): void;
}

const VERTICE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

/** 13 amostras num disco, em espiral: o ângulo de ouro espalha sem padrão visível */
const DISCO = /* glsl */ `
  vec2 disco(int i, float raio) {
    float fi = float(i);
    float a = fi * 2.39996;
    return vec2(cos(a), sin(a)) * sqrt(fi / 12.0) * raio;
  }`;

/** 0 sem hachura, 1 a luz vira linha, 2 a luz e um pouco de sombra */
function modoHachura(arte: Arte, a: Ajustes): number {
  if (!a.hachura || arte === 'traco') return 0;
  return arte === 'sombra' ? 2 : 1;
}

/**
 * `transparente` (o banner no site): o céu sai com cobertura, e não preto. O alfa interno da cena
 * continua sendo a máscara do filtro; o que muda é só a saída do passe final (ver o shader).
 */
export function criarTraco(
  renderer: WebGLRenderer,
  arte: Arte,
  ajustes: Ajustes,
  transparente = false,
  ancoraHachura: readonly [number, number, number] = [0, 0, 0],
): Traco {
  if (arte === 'nenhum') {
    return {
      desenhar: (cena, camera) => renderer.render(cena, camera),
      redimensionar() {},
      aplicarNivel() {},
      realce() {},
      descartar() {},
    };
  }

  // a cena, com profundidade, antisserrilhado (o alfa da máscara sai na média) e mipmaps para o halo
  const alvo = new WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new DepthTexture(1, 1),
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });
  // as duas armadilhas do retrô (ver banner.md): a cor em sRGB como na tela, para os sprites aditivos
  // somarem como somam lá, e o formato por extenso, senão a cópia do antisserrilhado falha
  alvo.texture.colorSpace = SRGBColorSpace;
  alvo.texture.internalFormat = 'RGBA8';
  (alvo as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;

  const halo = new WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });

  const semMistura = { depthTest: false, depthWrite: false, blending: NoBlending };

  // 1. halo: a cor das exceções, pesada pela cobertura (contínua: a translúcida chega à tela por aqui)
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
          vec4 c = textureLod(tCena, vUv + disco(i, 2.2) * uTexel, 2.0);
          // o alfa 0,5 é o carro invertido, e não pode vazar como halo: só o que é exceção de verdade
          soma += c.rgb * smoothstep(0.6, 1.0, 1.0 - c.a);
        }
        gl_FragColor = vec4(soma / 13.0, 1.0);
      }`,
  });

  // 1b. a máscara do realce (os créditos): a profundidade do modelo apontado, empacotada na cor. Só é
  // desenhada com algo aceso; o tamanho é o da cena
  const mascara = new WebGLRenderTarget(1, 1, { depthBuffer: true });
  let comRealce = false;

  // 2. a composição, na tela: preto, traço e hachura brancos, exceções em cor e o halo por cima
  const passeFinal = new ShaderMaterial({
    ...semMistura,
    uniforms: {
      tCena: { value: alvo.texture },
      tProf: { value: alvo.depthTexture },
      tHalo: { value: halo.texture },
      uTexel: { value: new Vector2() },
      uNear: { value: 0.5 },
      uFar: { value: 1400 },
      uLinha: { value: 1 },
      uHachura: { value: modoHachura(arte, ajustes) },
      uAmostras: { value: ajustes.amostras },
      uAncora: { value: new Vector2() },
      uTransparente: { value: transparente },
      tRealce: { value: mascara.texture },
      uRealce: { value: false },
    },
    vertexShader: VERTICE,
    fragmentShader: /* glsl */ `
      #include <packing>
      uniform sampler2D tCena;
      uniform sampler2D tProf;
      uniform sampler2D tHalo;
      uniform vec2 uTexel;
      uniform float uNear;
      uniform float uFar;
      uniform float uLinha;
      uniform int uHachura;
      uniform int uAmostras;
      uniform vec2 uAncora;
      uniform bool uTransparente;
      uniform sampler2D tRealce;
      uniform bool uRealce;
      varying vec2 vUv;

      float clara(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      /** a distância no eixo da câmera, em metros; o céu (sem profundidade) fica no fundo */
      float dist(vec2 uv) { return -perspectiveDepthToViewZ(texture2D(tProf, uv).x, uNear, uFar); }
      /**
       * Uma família de linhas a cada esp px, presa à âncora (anda com o parallax). A borda é suave
       * (1 px de rampa): uma linha seca de 1 px liga e desliga quando a câmera anda meio pixel.
       */
      float linhas(vec2 dir, float esp) {
        float d = dot(gl_FragCoord.xy - uAncora, normalize(dir));
        float aoCentro = abs(fract(d / (esp * uLinha)) - 0.5) * esp * uLinha;
        return 1.0 - smoothstep(uLinha * 0.5, uLinha * 0.5 + 1.0, aoCentro);
      }

      /** a profundidade entre os texels, interpolada à mão: a textura de profundidade não filtra */
      float distSuave(vec2 uv) {
        vec2 p = uv / uTexel - 0.5;
        vec2 f = fract(p);
        vec2 b = (floor(p) + 0.5) * uTexel;
        float a = dist(b), c = dist(b + vec2(uTexel.x, 0.0));
        float d = dist(b + vec2(0.0, uTexel.y)), e = dist(b + uTexel);
        return mix(mix(a, c, f.x), mix(d, e, f.x), f.y);
      }
      // nas amostras fora do centro do pixel a profundidade vem interpolada; no centro, o texel basta
      bool gSuave = false;
      float D(vec2 uv) { return gSuave ? distSuave(uv) : dist(uv); }

      /**
       * O traço num ponto da tela (silhueta, vincos, a pintura de perto, a divisa do vidro e o branco
       * da pista). As linhas saem de limiares sobre a profundidade, e não do desenho da cena: o
       * antisserrilhado dela não as alcança, e é medindo em mais de um ponto do pixel que elas alisam.
       */
      float linha(vec2 uv) {
        vec4 cena = textureLod(tCena, uv, 0.0);
        float l = clara(cena.rgb);
        vec2 dx = vec2(uTexel.x * uLinha, 0.0);
        vec2 dy = vec2(0.0, uTexel.y * uLinha);
        float z = D(uv);
        float zl = D(uv - dx), zr = D(uv + dx), zd = D(uv - dy), zu = D(uv + dy);

        // 1/z é plano na tela para uma superfície plana, então a curvatura dele só acende onde a
        // forma muda (o chão rasante, que muda muito de z por pixel, fica de fora)
        float iz = 1.0 / z;
        float curva = max(abs(1.0 / zl + 1.0 / zr - 2.0 * iz), abs(1.0 / zd + 1.0 / zu - 2.0 * iz)) * z;
        // na silhueta, só o lado de cá: o pixel com um vizinho bem mais perto é o fundo
        float fundo = step(0.02 * z, z - min(min(zl, zr), min(zd, zu)));
        // forças contínuas, e não liga/desliga: no parallax o valor anda devagar, e a linha não pisca.
        // A silhueta (objeto contra o que está atrás) tem curvatura da ordem de 0,5; um vinco, de 0,02.
        float silhueta = smoothstep(0.08, 0.2, curva);
        // o interno (vincos, portas, rodas, a bomba) é linha fina: a mesma curvatura a 1 px, e não a
        // uLinha. Forte perto (o carro, a bomba, os pneus), e some com a distância, onde viraria ruído
        vec2 ex = vec2(uTexel.x, 0.0);
        vec2 ey = vec2(0.0, uTexel.y);
        float fl = D(uv - ex), fr = D(uv + ex), fd = D(uv - ey), fu = D(uv + ey);
        float curvaFina = max(abs(1.0 / fl + 1.0 / fr - 2.0 * iz), abs(1.0 / fd + 1.0 / fu - 2.0 * iz)) * z;
        float perto = 1.0 - smoothstep(16.0, 32.0, z);
        float vinco = smoothstep(0.002, 0.012, curvaFina) * mix(0.15, 0.9, perto);
        // a pintura de perto (o visor e as faixas da bomba): a mesma linha fina, pela claridade
        float gx = clara(textureLod(tCena, uv + ex, 0.0).rgb) - clara(textureLod(tCena, uv - ex, 0.0).rgb);
        float gy = clara(textureLod(tCena, uv + ey, 0.0).rgb) - clara(textureLod(tCena, uv - ey, 0.0).rgb);
        vinco = max(vinco, smoothstep(0.04, 0.12, length(vec2(gx, gy))) * 0.8 * perto);
        float traco = max(silhueta, vinco) * (1.0 - fundo);
        // a divisa entre o vidro (0,4) e a lataria (0,5): rentes, sem salto de profundidade, só a marca as
        // separa. Linha fina como os vincos: vizinhos a 1 px, e só o lado do vidro desenha (os dois lados
        // davam o dobro da espessura do resto do carro)
        float al = textureLod(tCena, uv - ex, 0.0).a, ar = textureLod(tCena, uv + ex, 0.0).a;
        float ad = textureLod(tCena, uv - ey, 0.0).a, au = textureLod(tCena, uv + ey, 0.0).a;
        float noCarro = step(max(max(abs(al - 0.5), abs(ar - 0.5)), max(abs(ad - 0.5), abs(au - 0.5))), 0.12);
        float ladoVidro = step(cena.a, 0.45);
        traco = max(traco, smoothstep(0.04, 0.08, max(max(al, ar), max(ad, au)) - cena.a) * 0.9 * noCarro * ladoVidro);
        // o branco puro da cena (a pintura da pista) continua cheio: é traço, e não luz
        traco = max(traco, smoothstep(0.96, 0.99, l));
        return traco;
      }

      /**
       * O modelo apontado nos créditos está à vista neste ponto: a profundidade da máscara bate com a da
       * cena (o que está atrás de outra coisa, ou no vão entre as folhas, não bate)
       */
      float marca(vec2 uv) {
        vec4 m = texture2D(tRealce, uv);
        if (m.r + m.g + m.b + m.a == 0.0) return 0.0;
        float zm = -perspectiveDepthToViewZ(unpackRGBAToDepth(m), uNear, uFar);
        float zc = dist(uv);
        return 1.0 - smoothstep(0.01, 0.03, abs(zm - zc) / zc);
      }

      void main() {
        vec4 cena = textureLod(tCena, vUv, 0.0);
        float l = clara(cena.rgb);
        vec3 vaza = textureLod(tHalo, vUv, 0.0).rgb * 0.45 + textureLod(tHalo, vUv, 2.0).rgb * 0.35 + textureLod(tHalo, vUv, 4.0).rgb * 0.2;
        float m = 1.0 - cena.a;

        // o céu, ou um transparente na frente dele: já vem em preto e branco do domo, só tira a cor
        if (texture2D(tProf, vUv).x >= 0.99999) {
          vec3 ceu = mix(vec3(l), cena.rgb, smoothstep(0.2, 0.8, m)) + vaza;
          if (uTransparente) {
            // sem geometria, o que há ali é luz (halo, brilho) sobre o céu do site: a cobertura é o
            // brilho dela, e o RGB já sai pré-multiplicado (o canvas é premultipliedAlpha)
            ceu = min(ceu, vec3(1.0));
            gl_FragColor = vec4(ceu, max(ceu.r, max(ceu.g, ceu.b)));
          } else {
            gl_FragColor = vec4(ceu, 1.0);
          }
          return;
        }

        // o traço por relevância: o carro medido em 4 pontos do pixel, o que está perto em 2, o fundo em 1
        float ehCarro = 1.0 - smoothstep(0.12, 0.3, abs(cena.a - 0.5));
        float traco;
        if (uAmostras >= 4 && ehCarro > 0.0) {
          gSuave = true;
          // grade girada: quatro pontos que não se alinham nem em linha nem em coluna
          traco = (linha(vUv + vec2(0.125, 0.375) * uTexel) + linha(vUv + vec2(-0.375, 0.125) * uTexel)
            + linha(vUv + vec2(0.375, -0.125) * uTexel) + linha(vUv + vec2(-0.125, -0.375) * uTexel)) * 0.25;
        } else if (uAmostras >= 2 && dist(vUv) < 32.0) {
          gSuave = true;
          traco = (linha(vUv + vec2(0.25, 0.25) * uTexel) + linha(vUv - vec2(0.25, 0.25) * uTexel)) * 0.5;
        } else {
          traco = linha(vUv);
        }

        // o realce dos créditos: a linha engrossa (o maior traço em volta) e clareia
        // o carro não acende: invertido (branco com linhas pretas), engrossar as linhas dele pontilhava a
        // lataria. Ele já é a peça clara da cena, e o rótulo do ponteiro diz o crédito
        float realce = uRealce && ehCarro == 0.0 ? marca(vUv) : 0.0;
        if (realce > 0.0) {
          // a profundidade interpolada: lida seca a um pixel inteiro, a borda do carro saía pontilhada
          gSuave = true;
          vec2 rx = vec2(uTexel.x * uLinha, 0.0);
          vec2 ry = vec2(0.0, uTexel.y * uLinha);
          float grossa = max(max(linha(vUv + rx), linha(vUv - rx)), max(linha(vUv + ry), linha(vUv - ry)));
          // só as linhas fortes (a silhueta) engrossam: o miolo fino amplificado vira ruído
          float novo = min(1.0, max(traco, smoothstep(0.5, 0.9, grossa)) * 1.35);
          traco = mix(traco, novo, realce);
        }

        // a luz vira linha, pouca: uma família onde a luz é clara, a cruzada só no mais forte
        float hachura = 0.0;
        if (uHachura > 0) {
          float esp = 10.0;
          hachura = smoothstep(0.3, 0.4, l) * linhas(vec2(1.0, 1.0), esp) * 0.55;
          hachura = max(hachura, smoothstep(0.65, 0.75, l) * linhas(vec2(1.0, -1.0), esp) * 0.55);
          if (uHachura == 2) hachura = max(hachura, (1.0 - smoothstep(0.03, 0.06, l)) * linhas(vec2(1.0, 1.0), 14.0) * 0.18);
        }

        hachura *= 1.0 + 0.6 * realce;
        vec3 bw = vec3(max(traco, hachura));
        // o alfa 0,5 é o carro, que sai em branco cheio com as linhas em preto (o desenho no papel)
        bw = mix(bw, 1.0 - bw, 1.0 - smoothstep(0.12, 0.3, abs(cena.a - 0.5)));
        // a exceção começa acima da faixa do carro; rampa, e não corte: com corte o miolo de um brilho
        // virava um disco duro
        float exc = smoothstep(0.6, 0.9, m);
        gl_FragColor = vec4(mix(bw, cena.rgb, exc) + vaza, 1.0);
      }`,
  });

  const quadro = new Mesh(new PlaneGeometry(2, 2), passeHalo);
  quadro.frustumCulled = false;
  const tela = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const tamanho = new Vector2();
  const ancora = new Vector3();
  const fundo = new Color();

  function passe(material: ShaderMaterial, destino: WebGLRenderTarget | null): void {
    quadro.material = material;
    renderer.setRenderTarget(destino);
    renderer.render(quadro, tela);
  }

  return {
    desenhar(cena, camera) {
      const u = passeFinal.uniforms;
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      renderer.setRenderTarget(alvo);
      renderer.render(cena, camera);
      // a hachura presa à âncora (no banner, o meio do carro): anda junto com o parallax (aproximação; ver o spec, item 4).
      // Depois do render, que é quem atualiza a matriz da câmera: antes, a âncora ficava um quadro atrás
      ancora.set(...ancoraHachura).project(camera);
      u.uAncora.value.set((ancora.x * 0.5 + 0.5) * tamanho.x, (ancora.y * 0.5 + 0.5) * tamanho.y);
      passe(passeHalo, halo);
      u.uRealce.value = comRealce;
      if (comRealce) {
        renderer.getClearColor(fundo);
        const alfa = renderer.getClearAlpha();
        renderer.setClearColor(0x000000, 0);
        renderer.setRenderTarget(mascara);
        camera.layers.set(CAMADA_REALCE);
        renderer.render(cena, camera);
        camera.layers.set(0);
        renderer.setClearColor(fundo, alfa);
      }
      passe(passeFinal, null);
      // a camada por cima (a fumaça): na tela, somada ao filtro pronto
      camera.layers.set(CAMADA_SOBRE);
      renderer.autoClear = false;
      renderer.render(cena, camera);
      renderer.autoClear = true;
      camera.layers.set(0);
    },

    redimensionar() {
      // o tamanho do desenho, em pixels de verdade: muda com a janela e com o nível da régua
      renderer.getDrawingBufferSize(tamanho);
      alvo.setSize(tamanho.x, tamanho.y);
      halo.setSize(Math.ceil(tamanho.x / 8), Math.ceil(tamanho.y / 8));
      mascara.setSize(tamanho.x, tamanho.y);
      passeHalo.uniforms.uTexel.value.set(1 / halo.width, 1 / halo.height);
      passeFinal.uniforms.uTexel.value.set(1 / tamanho.x, 1 / tamanho.y);
      // a linha de 1 px de CSS: 2 px de desenho numa tela densa
      passeFinal.uniforms.uLinha.value = renderer.getPixelRatio() >= 2 ? 2 : 1;
    },

    aplicarNivel(a) {
      passeFinal.uniforms.uHachura.value = modoHachura(arte, a);
      passeFinal.uniforms.uAmostras.value = a.amostras;
    },

    realce(sim) {
      comRealce = sim;
    },

    descartar() {
      alvo.depthTexture?.dispose();
      alvo.dispose();
      halo.dispose();
      mascara.dispose();
      quadro.geometry.dispose();
      passeHalo.dispose();
      passeFinal.dispose();
    },
  };
}
