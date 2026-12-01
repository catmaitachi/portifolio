/**
 * As luzes falsas da cena: brilho (sprite), mancha no chão e facho de farol. E o sopro: fumaça e vapor.
 * Tudo aditivo e sem luz de verdade: luz pontual e shadow map ficam de fora.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  type Vector3,
} from 'three';

let halo: CanvasTexture | null = null;
let difusa: CanvasTexture | null = null;

/** Um disco branco que apaga para a borda. Uma textura só, que vive enquanto a página viver. */
function texturaHalo(): CanvasTexture {
  if (!halo) halo = disco([[0, 1], [0.25, 0.55], [1, 0]]);
  return halo;
}

/** A mesma ideia sem núcleo: luz espalhada no ar, que não lê como uma lâmpada (o neon do posto). */
function texturaDifusa(): CanvasTexture {
  if (!difusa) difusa = disco([[0, 0.5], [0.35, 0.3], [0.7, 0.08], [1, 0]]);
  return difusa;
}

function disco(paradas: [number, number][]): CanvasTexture {
  const tela = document.createElement('canvas');
  tela.width = tela.height = 64;
  const c = tela.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [onde, alfa] of paradas) g.addColorStop(onde, `rgb(255 255 255 / ${alfa})`);
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new CanvasTexture(tela);
}

/**
 * Um ponto de luz que encara a câmera: farol, lanterna, neon. `tamanho` em metros. `largura` estica
 * na horizontal, e `difuso` tira o núcleo: juntos são a luz que um posto aceso joga no ar.
 */
export function brilho(o: { cor: string; tamanho: number; forca: number; largura?: number; difuso?: boolean }): Sprite {
  const s = new Sprite(
    new SpriteMaterial({
      map: o.difuso ? texturaDifusa() : texturaHalo(),
      color: o.cor,
      opacity: o.forca,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  s.scale.set(o.tamanho * (o.largura ?? 1), o.tamanho, 1);
  return s;
}

/** Uma mancha deitada no chão: luz (aditiva) ou sombra de contato (escura). */
export function mancha(o: { cor: string; raio: number; forca: number; aditiva: boolean }): Mesh {
  const m = new Mesh(
    new PlaneGeometry(o.raio * 2, o.raio * 2),
    new MeshBasicMaterial({
      map: texturaHalo(),
      color: o.cor,
      opacity: o.forca,
      transparent: true,
      blending: o.aditiva ? AdditiveBlending : NormalBlending,
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

/**
 * O facho de um farol: um cone aditivo com a ponta na origem, aberto para +Z
 * (a frente do carro), que apaga com a distância e na silhueta.
 * `abertura` é o ângulo inteiro do cone, em radianos.
 */
export function facho(o: { cor: string; comprimento: number; abertura: number }): Mesh {
  const geometria = new ConeGeometry(Math.tan(o.abertura / 2) * o.comprimento, o.comprimento, 20, 1, true);
  // o cone nasce com a ponta em +Y: deita para +Z e leva a ponta à origem
  geometria.translate(0, -o.comprimento / 2, 0);
  geometria.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    uniforms: { uCor: { value: new Color(o.cor) }, uForca: { value: 1 } },
    vertexShader: /* glsl */ `
      varying float vAoLongo;
      varying vec3 vNormal;
      varying vec3 vOlho;
      void main() {
        vAoLongo = 1.0 - uv.y;
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vOlho = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      uniform float uForca;
      varying float vAoLongo;
      varying vec3 vNormal;
      varying vec3 vOlho;
      void main() {
        float miolo = pow(abs(dot(normalize(vNormal), normalize(vOlho))), 1.6);
        float alcance = (1.0 - vAoLongo) * (1.0 - vAoLongo);
        gl_FragColor = vec4(uCor * miolo * alcance * uForca, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(geometria, material);
}

/**
 * Um sopro: pontos que nascem nas `origens`, andam pelo `rumo` (metros por vida) se abrindo para os lados e
 * somem antes de virar nuvem. A fumaça do escapamento e o vapor do café. Animados só no shader: `tempo`
 * (segundos) e `tela` (altura da tela em pixels) são de quem o usa.
 */
export function sopro(o: {
  origens: Vector3[];
  /** pontos por origem */
  por: number;
  cor: string;
  rumo: [number, number, number];
  espalha: number;
  /** o tamanho ao nascer e o quanto cresce até sumir, em metros */
  tamanho: [number, number];
  forca: number;
  tempo: { value: number };
  tela: { value: number };
}): Points<BufferGeometry, ShaderMaterial> {
  const n = o.por * o.origens.length;
  const origem = new Float32Array(n * 3);
  const fase = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    o.origens[i % o.origens.length].toArray(origem, i * 3);
    fase[i] = i / n + Math.random() * 0.05;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(origem, 3));
  g.setAttribute('fase', new BufferAttribute(fase, 1));
  const pontos = new Points(
    g,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTempo: o.tempo,
        uTela: o.tela,
        uCor: { value: new Color(o.cor) },
        uRumo: { value: o.rumo },
        uEspalha: { value: o.espalha },
        uTamanho: { value: o.tamanho },
        uForca: { value: o.forca },
        // 0 desliga; em px de desenho
        uLinhas: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float fase;
        uniform float uTempo;
        uniform float uTela;
        uniform vec3 uRumo;
        uniform float uEspalha;
        uniform vec2 uTamanho;
        varying float vVida;
        void main() {
          vVida = fract(uTempo * 0.2 + fase);
          vec3 p = position + (vec3(sin(fase * 40.0) * uEspalha, 0.0, 0.0) + uRumo) * vVida;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (uTamanho.x + uTamanho.y * vVida) * projectionMatrix[1][1] * uTela * 0.5 / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCor;
        uniform float uForca;
        uniform float uLinhas;
        varying float vVida;
        void main() {
          float disco = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
          // fora do disco não desenha: no traço o ponto inteiro marcaria a máscara
          if (disco * sin(vVida * 3.14159) < 0.05) discard;
          float a = disco * sin(vVida * 3.14159) * uForca;
          // no traço o sopro é feito de linhas horizontais, uma a cada uLinhas px, como as nuvens
          if (uLinhas > 0.0) a *= 1.0 - smoothstep(0.6, 1.4, abs(mod(gl_FragCoord.y, uLinhas) - uLinhas * 0.5));
          gl_FragColor = vec4(uCor, a);
          #include <colorspace_fragment>
        }`,
    }),
  );
  pontos.frustumCulled = false;
  return pontos;
}
