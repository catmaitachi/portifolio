/**
 * O céu do crepúsculo: um domo com o gradiente da `Hora`, o clarão, as nuvens
 * pintadas e as primeiras estrelas.
 *
 * As nuvens são a assinatura do estilo (Your Name): têm volume, miolo escuro e a
 * borda acesa pelo sol baixo. O shader delas é caro, e elas não se mexem, então são
 * pintadas uma vez numa textura (azimute × elevação) e o domo só a amostra.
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
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type { Ajustes } from './regua';
import type { Componente, Contexto } from './tipos';

const ESTRELAS = 2600;
/** o céu inteiro gira devagar: a amplitude (rad) e o período (s) do vaivém das nuvens e da Via Láctea */
const DERIVA = 0.12;
const DERIVA_PERIODO = 1500;

/**
 * O trecho de céu que a textura das nuvens cobre: o azimute (0 em −Z, positivo para
 * +X) em volta de para onde a câmera olha, com folga, e a elevação até acima da
 * borda de cima do retrato. Em radianos.
 */
const AZ0 = -1.4;
const AZ1 = 0.5;
const ELEV = 0.68;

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

/**
 * A Via Láctea é um círculo máximo: um eixo ao longo da faixa e a normal do plano dela.
 * A faixa sobe da esquerda do horizonte para o alto, à direita, cruzando o meio do quadro.
 */
function viaLactea(): { eixo: Vector3; normal: Vector3 } {
  const direcao = (a: number, e: number) => new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  const eixo = direcao(-0.8, 0.02);
  return { eixo, normal: eixo.clone().cross(direcao(-0.2, 0.34)).normalize() };
}

/** Pinta as nuvens uma vez, numa textura de azimute × elevação. */
function pintarNuvens(ctx: Contexto): WebGLRenderTarget {
  const { hora, renderer } = ctx;
  const az = hora.clarao.azimute;
  const clarao = new Color(hora.clarao.cor);
  const { eixo: viaEixo, normal: viaNormal } = viaLactea();
  const alvo = new WebGLRenderTarget(2048, 768, { depthBuffer: false });
  alvo.texture.generateMipmaps = true;
  alvo.texture.minFilter = LinearMipmapLinearFilter;
  alvo.texture.magFilter = LinearFilter;

  const pincel = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: {
        // a nuvem acesa é o clarão puxado para o rosa; o miolo, o azul do céu puxado para o escuro
        uLuz: { value: clarao.clone().lerp(new Color(hora.ceu[1].cor), 0.3).multiplyScalar(1.15) },
        uSombra: { value: new Color(hora.ceu[2].cor).lerp(new Color(hora.contorno), 0.38) },
        uHorizonte: { value: new Color(hora.ceu[0].cor).lerp(new Color(hora.ceu[1].cor), 0.5) },
        uSol: { value: new Vector2(-Math.sin(az), -Math.cos(az)) },
        uNuvens: { value: hora.nuvens },
        uVia: { value: hora.viaLactea },
        // a Via Láctea é um círculo máximo: a normal do plano dela e um eixo ao longo da faixa
        uViaNormal: { value: viaNormal },
        uViaEixo: { value: viaEixo },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLuz;
        uniform vec3 uSombra;
        uniform vec3 uHorizonte;
        uniform vec2 uSol;
        uniform float uNuvens;
        uniform float uVia;
        uniform vec3 uViaNormal;
        uniform vec3 uViaEixo;
        varying vec2 vUv;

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
          float soma = 0.0;
          float peso = 0.5;
          mat2 giro = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 6; i++) {
            soma += ruido(p) * peso;
            p = giro * p * 2.03 + 11.7;
            peso *= 0.5;
          }
          return soma;
        }
        // o ponto do plano das nuvens (a 1 de altura) que uma direção do céu enxerga:
        // é isso que achata e encolhe as nuvens perto do horizonte, como no céu de verdade
        vec2 noPlano(float az, float elev) {
          return vec2(sin(az), -cos(az)) / tan(max(elev, 0.012));
        }
        float densidade(vec2 p) {
          vec2 q = p * 1.25;
          q += 0.7 * vec2(fbm(q * 0.5 + 3.1), fbm(q * 0.5 + 7.7));
          return fbm(q);
        }

        void main() {
          float az = mix(${AZ0.toFixed(3)}, ${AZ1.toFixed(3)}, vUv.x);
          float elev = vUv.y * ${ELEV.toFixed(3)};
          vec2 p = noPlano(az, elev);
          float longe = length(p);

          // os cúmulos: o corpo, o miolo escuro e a luz que vem do sol e de baixo
          float dens = densidade(p);
          float limiar = 0.56;
          float corpo = smoothstep(limiar, limiar + 0.07, dens);
          float miolo = smoothstep(limiar + 0.04, limiar + 0.22, dens);
          float aoSol = densidade(p + uSol * 0.3);
          float embaixo = densidade(noPlano(az, elev - 0.014));
          float luz = clamp((dens - min(aoSol, embaixo)) * 5.0 + 0.2, 0.0, 1.0);
          vec3 cor = mix(uSombra, uLuz, luz * (1.0 - miolo * 0.85));
          // a casca fina voltada para o sol estoura
          cor += uLuz * corpo * (1.0 - miolo) * smoothstep(0.0, 0.07, dens - min(aoSol, embaixo)) * 0.55;
          cor = mix(cor, uHorizonte, smoothstep(6.0, 45.0, longe) * 0.6);
          float aCumulo = corpo * (1.0 - smoothstep(30.0, 75.0, longe)) * smoothstep(0.004, 0.03, elev);

          // os cirros: fios altos e finos, que ainda pegam a luz
          vec2 f = vec2(p.x * 0.2 + p.y * 0.07, p.y * 1.1 - p.x * 0.12);
          float fio = fbm(f + 0.5 * fbm(f * 2.0 + 9.0));
          float aCirro = smoothstep(0.5, 0.78, fio) * 0.42 * smoothstep(1.0, 2.6, longe) * (1.0 - smoothstep(14.0, 40.0, longe));
          vec3 corCirro = mix(uLuz, vec3(1.0), 0.12);

          aCumulo *= uNuvens;
          aCirro *= uNuvens;

          // a Via Láctea: a faixa, o miolo mais quente, as veias de poeira escura e o pó de estrelas
          vec3 d = vec3(sin(az) * cos(elev), sin(elev), -cos(az) * cos(elev));
          float lat = dot(d, uViaNormal);
          float lon = atan(dot(d, cross(uViaNormal, uViaEixo)), dot(d, uViaEixo));
          float faixa = exp(-lat * lat / 0.005);
          float nucleo = exp(-(lon - 0.42) * (lon - 0.42) / 0.2) * exp(-lat * lat / 0.0026);
          float nevoa = fbm(vec2(lon * 7.0, lat * 16.0) + 2.0);
          float veia = smoothstep(0.46, 0.62, fbm(vec2(lon * 5.0 + 3.0, lat * 26.0 + 1.7))) * exp(-lat * lat / 0.002);
          float brilhoVia = (faixa * (0.25 + 0.9 * nevoa) * 0.5 + nucleo * (0.5 + nevoa)) * (1.0 - 0.8 * veia);
          vec3 corVia = mix(vec3(0.5, 0.58, 0.85), vec3(1.0, 0.8, 0.62), clamp(nucleo * 1.6, 0.0, 1.0));
          corVia = mix(corVia, vec3(0.85, 0.5, 0.7), 0.25 * nevoa * faixa);
          // só a névoa da faixa vai para a textura, que é ampliada na tela e aguenta porque é macia.
          // As estrelas são pontos de verdade (Points), nítidos em qualquer resolução.
          // a potência apaga o halo largo e deixa só o miolo: em volta dele o céu fica preto
          float aVia = clamp(pow(brilhoVia, 1.7) * 0.028 * uVia * smoothstep(0.02, 0.2, elev), 0.0, 1.0);

          // as nuvens passam na frente dos cirros, e os dois na frente da Via Láctea
          float aNuvem = aCumulo + aCirro * (1.0 - aCumulo);
          vec3 corNuvem = aNuvem > 0.002 ? (cor * aCumulo + corCirro * aCirro * (1.0 - aCumulo)) / aNuvem : cor;
          float a = aNuvem + aVia * (1.0 - aNuvem);
          vec3 rgb = a > 0.002 ? (corNuvem * aNuvem + corVia * aVia * (1.0 - aNuvem)) / a : corNuvem;
          // guardado em gama: 8 bits lineares fariam degraus no escuro
          gl_FragColor = vec4(pow(rgb, vec3(1.0 / 2.2)), a);
        }`,
    }),
  );
  const antes = renderer.getRenderTarget();
  renderer.setRenderTarget(alvo);
  renderer.render(new Scene().add(pincel), new OrthographicCamera(-1, 1, 1, -1, 0, 1));
  renderer.setRenderTarget(antes);
  pincel.geometry.dispose();
  pincel.material.dispose();
  return alvo;
}

export function Ceu(): Componente {
  let domo: Mesh<SphereGeometry, ShaderMaterial> | null = null;
  let estrelas: Points<BufferGeometry, ShaderMaterial> | null = null;
  let nuvens: WebGLRenderTarget | null = null;
  let renderer: Contexto['renderer'] | null = null;
  let cadentes: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  // quanto das estrelas a hora mostra
  let visiveis = 1;
  let reduzido = false;
  const deriva = { value: 0 };

  function contar(a: Ajustes): void {
    estrelas?.geometry.setDrawRange(0, Math.round(ESTRELAS * a.estrelas * visiveis));
  }

  return {
    async montar(cena: Scene, ctx: Contexto) {
      renderer = ctx.renderer;
      reduzido = ctx.reduzido;
      const { hora } = ctx;
      visiveis = hora.estrelas;
      nuvens = pintarNuvens(ctx);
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
            uNuvens: { value: nuvens.texture },
            uDeriva: deriva,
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
            uniform sampler2D uNuvens;
            uniform float uDeriva;
            varying vec3 vDir;

            void main() {
              vec3 d = normalize(vDir);
              float h = alturaNaTela();

              vec3 cor = uCor[0];
              for (int i = 0; i < 3; i++) {
                cor = mix(cor, uCor[i + 1], clamp((h - uAltura[i]) / (uAltura[i + 1] - uAltura[i]), 0.0, 1.0));
              }
              cor = pow(cor, vec3(2.2));

              // o clarão: um halo largo e um miolo mais quente colado no horizonte, do lado da luz
              float lado = dot(normalize(d.xz), uClaraoDir.xz) * 0.5 + 0.5;
              cor += uClarao * uClaraoForca * (lado * lado * exp(-h * 4.5) * 0.5 + pow(lado, 5.0) * exp(-h * 11.0) * 0.6);

              // as nuvens pintadas, que somem na beirada da textura
              float az = atan(d.x, -d.z) - uDeriva;
              vec2 uv = vec2((az - (${AZ0.toFixed(3)})) / ${(AZ1 - AZ0).toFixed(3)}, asin(clamp(d.y, -1.0, 1.0)) / ${ELEV.toFixed(3)});
              vec4 nuvem = texture2D(uNuvens, uv);
              float dentro = smoothstep(0.0, 0.04, uv.x) * smoothstep(1.0, 0.96, uv.x) * step(0.0, uv.y) * smoothstep(1.0, 0.9, uv.y);
              cor = mix(cor, pow(nuvem.rgb, vec3(2.2)), nuvem.a * dentro);

              // um chuvisco menor que um degrau de 8 bits, para o gradiente não fazer faixas
              cor += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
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
      const { eixo, normal } = viaLactea();
      const lado = normal.clone().cross(eixo);
      const d = new Vector3();
      for (let i = 0; i < ESTRELAS; i++) {
        if (Math.random() < hora.viaLactea * 0.4) {
          // de noite, a maior parte das estrelas mora na faixa da Via Láctea, mais densas no meio dela
          const lon = -0.4 + Math.random() * 1.9;
          const lat = (Math.random() + Math.random() + Math.random() - 1.5) * 0.11;
          d.copy(eixo).multiplyScalar(Math.cos(lon)).addScaledVector(lado, Math.sin(lon)).multiplyScalar(Math.cos(lat));
          d.addScaledVector(normal, Math.sin(lat));
          // as da faixa são miúdas: é o pó dela
          semente[i] = Math.random() * 0.9;
        } else {
          const azimute = (Math.random() * 2 - 1) * 1.7;
          const elev = 0.08 + Math.random() * 1.0;
          d.set(Math.sin(azimute) * Math.cos(elev), Math.sin(elev), -Math.cos(azimute) * Math.cos(elev));
          semente[i] = Math.random();
        }
        d.toArray(direcoes, i * 3);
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
            // no crepúsculo as estrelas só aparecem no alto; de noite, quase desde o horizonte
            uDe: { value: 0.75 * (1 - hora.estrelas) },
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
              // poucas estrelas fortes e muitas fracas, como no céu
              vBrilho = (0.22 + 0.78 * pow(semente, 4.0)) * pisca;
              gl_PointSize = (0.9 + pow(semente, 3.0) * 1.8) * uPixel;
            }`,
          fragmentShader: /* glsl */ `
            ${ALTURA}
            uniform float uForca;
            uniform float uDe;
            varying float vBrilho;
            void main() {
              float disco = 1.0 - smoothstep(0.1, 0.5, length(gl_PointCoord - 0.5));
              // só onde o céu já escureceu
              float escuro = smoothstep(uDe + 0.03, uDe + 0.5, alturaNaTela());
              gl_FragColor = vec4(vec3(0.9, 0.93, 1.0) * disco * vBrilho * escuro * uForca * 1.4, 1.0);
              #include <colorspace_fragment>
            }`,
        }),
      );
      estrelas.frustumCulled = false;
      cena.add(estrelas);
      contar(ctx.ajustes);

      // as estrelas cadentes: três riscos, cada um com o seu ritmo, que nascem num ponto
      // sorteado a cada volta. Parado (movimento reduzido), não existem.
      if (hora.cadentes > 0 && !ctx.reduzido) {
        const cantos: number[] = [];
        const indices: number[] = [];
        for (let i = 0; i < 3; i++) {
          cantos.push(0, -1, i, 0, 1, i, 1, -1, i, 1, 1, i);
          indices.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
        }
        const risco = new BufferGeometry();
        // x: 0 na cauda e 1 na cabeça; y: o lado; z: qual das três
        risco.setAttribute('position', new BufferAttribute(new Float32Array(cantos), 3));
        risco.setIndex(indices);
        cadentes = new Mesh(
          risco,
          new ShaderMaterial({
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
            uniforms: {
              uTempo: { value: 0 },
              uAspecto: { value: 1 },
              uLargura: { value: 0.003 },
              // o período médio de cada risco, para dar `cadentes` por minuto com três
              uPeriodo: { value: 180 / hora.cadentes },
            },
            vertexShader: /* glsl */ `
              uniform float uTempo;
              uniform float uAspecto;
              uniform float uLargura;
              uniform float uPeriodo;
              varying float vAoLongo;
              varying float vLado;
              varying float vVida;
              float sorte(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
              vec4 noCeu(vec2 ae) {
                vec3 d = vec3(sin(ae.x) * cos(ae.y), sin(ae.y), -cos(ae.x) * cos(ae.y));
                vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * d, 1.0);
                c.z = c.w;
                return c;
              }
              void main() {
                float qual = position.z;
                float periodo = uPeriodo * (0.7 + qual * 0.35);
                float volta = uTempo / periodo + qual * 0.37;
                float semente = floor(volta) * 3.0 + qual;
                // o risco dura 0,8 s; o resto da volta é espera
                vVida = fract(volta) * periodo / 0.8;
                vec2 inicio = vec2(mix(-1.05, 0.15, sorte(semente)), mix(0.2, 0.62, sorte(semente + 0.5)));
                vec2 rumo = vec2(mix(-0.55, 0.55, sorte(semente + 0.9)), -0.3);
                float cabeca = min(vVida, 1.0) * 0.8;
                vec4 a = noCeu(inicio + rumo * cabeca);
                vec4 b = noCeu(inicio + rumo * max(cabeca - 0.22, 0.0));
                vec2 ao = normalize((a.xy / a.w - b.xy / b.w) * vec2(uAspecto, 1.0) + 1e-5);
                vec4 p = position.x > 0.5 ? a : b;
                p.xy += vec2(-ao.y / uAspecto, ao.x) * position.y * uLargura * p.w;
                gl_Position = p;
                vAoLongo = position.x;
                vLado = position.y;
              }`,
            fragmentShader: /* glsl */ `
              varying float vAoLongo;
              varying float vLado;
              varying float vVida;
              void main() {
                float aceso = step(vVida, 1.0) * sin(clamp(vVida, 0.0, 1.0) * 3.14159);
                float fio = (1.0 - abs(vLado)) * vAoLongo * vAoLongo;
                gl_FragColor = vec4(vec3(0.85, 0.92, 1.0) * fio * aceso * 1.3, 1.0);
                #include <colorspace_fragment>
              }`,
          }),
        );
        cadentes.frustumCulled = false;
        cena.add(cadentes);
      }
    },

    atualizar(t) {
      if (estrelas) estrelas.material.uniforms.uTempo.value = t;
      if (cadentes) cadentes.material.uniforms.uTempo.value = t;
      // shortcut: o céu vai e volta em vez de girar sempre, porque a textura das nuvens tem beirada;
      // trocar por uma textura que dê a volta se alguém ficar 12 minutos olhando e notar
      if (!reduzido) deriva.value = DERIVA * Math.sin((t * Math.PI * 2) / DERIVA_PERIODO);
    },

    redimensionar(largura, altura) {
      if (estrelas && renderer) estrelas.material.uniforms.uPixel.value = renderer.getPixelRatio();
      if (cadentes) {
        cadentes.material.uniforms.uAspecto.value = largura / altura;
        // um risco de 3 px de largura, em qualquer tela
        cadentes.material.uniforms.uLargura.value = 3 / altura;
      }
    },

    aplicarNivel: contar,

    descartar() {
      nuvens?.dispose();
      for (const o of [domo, estrelas, cadentes]) {
        if (!o) continue;
        o.removeFromParent();
        o.geometry.dispose();
        o.material.dispose();
      }
    },
  };
}
