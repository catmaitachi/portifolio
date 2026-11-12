/**
 * As luzes falsas da cena: brilho (sprite), mancha no chão e facho de farol.
 * Tudo aditivo e sem luz de verdade: luz pontual e shadow map ficam de fora.
 */
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  ConeGeometry,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  PlaneGeometry,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
} from 'three';

let halo: CanvasTexture | null = null;

/** Um disco branco que apaga para a borda. Uma textura só, que vive enquanto a página viver. */
function texturaHalo(): CanvasTexture {
  if (!halo) {
    const tela = document.createElement('canvas');
    tela.width = tela.height = 64;
    const c = tela.getContext('2d')!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgb(255 255 255 / 1)');
    g.addColorStop(0.25, 'rgb(255 255 255 / 0.55)');
    g.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    halo = new CanvasTexture(tela);
  }
  return halo;
}

/** Um ponto de luz que encara a câmera: farol, lanterna, neon. `tamanho` em metros. */
export function brilho(o: { cor: string; tamanho: number; forca: number }): Sprite {
  const s = new Sprite(
    new SpriteMaterial({
      map: texturaHalo(),
      color: o.cor,
      opacity: o.forca,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  s.scale.setScalar(o.tamanho);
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
