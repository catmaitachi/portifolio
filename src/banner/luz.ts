/**
 * A luz da `Hora`: o sol (ou o neon, à noite), o ambiente e o mapa de ambiente do céu.
 * Um componente como os outros: o motor não sabe que hora é.
 */
import {
  AmbientLight,
  BackSide,
  Color,
  DirectionalLight,
  Mesh,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import type { Componente } from '~/motor3d/tipos';
import type { Hora } from './hora';

/**
 * O mapa de ambiente: o céu da `Hora` (o gradiente, o clarão e o chão por baixo),
 * filtrado uma vez. É o que os materiais refletem, e é por ele que um modelo pega
 * a luz da cena em vez de parecer colado nela. Custa um render na subida, e nada
 * por quadro além da amostragem.
 */
function ambienteDaHora(renderer: WebGLRenderer, hora: Hora): WebGLRenderTarget {
  const az = hora.clarao.azimute;
  const domo = new Mesh(
    new SphereGeometry(10, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      uniforms: {
        uCor: { value: hora.ceu.map((p) => new Color(p.cor)) },
        uAltura: { value: hora.ceu.map((p) => p.altura) },
        uClarao: { value: new Color(hora.clarao.cor).multiplyScalar(hora.clarao.forca) },
        uClaraoDir: { value: new Vector3(-Math.sin(az), 0, -Math.cos(az)) },
        uChao: { value: new Color(hora.asfalto).lerp(new Color(hora.ceu[0].cor), 0.25) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCor[4];
        uniform float uAltura[4];
        uniform vec3 uClarao;
        uniform vec3 uClaraoDir;
        uniform vec3 uChao;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          // o gradiente inteiro em 50° de elevação: é o trecho de céu que a cena mostra
          float h = clamp(asin(d.y) / 0.87, 0.0, 1.0);
          vec3 cor = uCor[0];
          for (int i = 0; i < 3; i++) {
            cor = mix(cor, uCor[i + 1], clamp((h - uAltura[i]) / (uAltura[i + 1] - uAltura[i]), 0.0, 1.0));
          }
          float lado = max(dot(normalize(d.xz + 1e-5), uClaraoDir.xz), 0.0);
          cor += uClarao * pow(lado, 3.0) * exp(-h * 4.0) * 1.6;
          gl_FragColor = vec4(mix(uChao, cor, smoothstep(-0.03, 0.03, d.y)), 1.0);
        }`,
    }),
  );
  const cena = new Scene().add(domo);
  const gerador = new PMREMGenerator(renderer);
  const alvo = gerador.fromScene(cena, 0.02);
  gerador.dispose();
  domo.geometry.dispose();
  domo.material.dispose();
  return alvo;
}

export function Luz(hora: Hora): Componente {
  let ambiente: WebGLRenderTarget | null = null;
  return {
    async montar(cena, ctx) {
      const luz = new DirectionalLight(hora.luz.cor, hora.luz.forca);
      luz.position.set(...hora.luz.direcao);
      cena.add(luz, new AmbientLight(hora.ambiente.cor, hora.ambiente.forca));
      ambiente = ambienteDaHora(ctx.renderer, hora);
      cena.environment = ambiente.texture;
    },
    descartar() {
      ambiente?.dispose();
    },
  };
}
