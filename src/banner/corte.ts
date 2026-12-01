/**
 * O corte do que a câmera não vê (pedido do Lucas): um triângulo que fica fora do quadro em todo
 * enquadramento possível sai do modelo, no `npm run banner:modelos`. Puro, sem three.
 *
 * A câmera da cena nunca anda de verdade: o parallax só translada alguns centímetros e o olhar
 * (`arfagem`) só gira para cima. Então "o que ela vê" é um conjunto fixo, amostrado aqui em poses:
 * cada aspecto de janela, do celular alto ao ultralargo, em 5 posições (a base e os 4 cantos do
 * parallax) e 5 olhares, com o zoom e o travelling de cada um. O teste é conservador: na dúvida, o triângulo fica.
 */
import { arfagem, enquadrar, fovDoOlhar, PARALLAX, posicaoDoOlhar } from './camera';

export type V3 = [number, number, number];

/** a orientação é a do enquadramento mais a arfagem: o parallax só translada `posicao` */
export interface Pose {
  posicao: V3;
  direcao: V3;
  cima: V3;
  direita: V3;
  fov: number;
  aspecto: number;
  olhar: number;
}

const PERTO = 0.5;
const LONGE = 1400;

/**
 * De 0,43 (um celular alto) a 8 (uma janela baixa e larga: 2560×540 com o DevTools embaixo dá 4,7),
 * um a cada 0,05 no log, mais 9/16, 16/9 e 3,6 exatos. Acima de 16/9 o enquadramento fica preso na
 * paisagem e só o campo horizontal abre, então a ponta larga é a que mais mostra. Abaixo de 0,43 o
 * volume cabe no dele.
 */
export const ASPECTOS: readonly number[] = (() => {
  const a: number[] = [];
  for (let l = Math.log(0.43); l < Math.log(8); l += 0.05) a.push(Math.exp(l));
  a.push(8, 3.6, 9 / 16, 16 / 9);
  return a.sort((x, y) => x - y);
})();

/** os olhares amostrados do rodapé: do céu (0) ao horizonte (1) */
export const OLHARES: readonly number[] = [0, 0.25, 0.5, 0.75, 1];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unir = (a: V3): V3 => {
  const n = Math.hypot(...a);
  return [a[0] / n, a[1] / n, a[2] / n];
};

export function poses(): Pose[] {
  const ps: Pose[] = [];
  for (const aspecto of ASPECTOS) {
    const q = enquadrar(aspecto);
    for (const olhar of OLHARES) {
      // o travelling (`posicaoDoOlhar`), depois o mesmo que `lookAt` com o cima em +Y e `rotateX(arfagem)`
      const base = posicaoDoOlhar(q, olhar);
      const f0 = unir(sub(q.alvo, base));
      const direita = unir(cruz(f0, [0, 1, 0]));
      const u0 = cruz(direita, f0);
      const a = arfagem(q.fov, olhar);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const direcao: V3 = [f0[0] * c + u0[0] * s, f0[1] * c + u0[1] * s, f0[2] * c + u0[2] * s];
      const cima: V3 = [u0[0] * c - f0[0] * s, u0[1] * c - f0[1] * s, u0[2] * c - f0[2] * s];
      for (const [dx, dy] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        // a translação do parallax é em eixos de mundo (como em `index.ts`), e não da câmera
        const posicao: V3 = [base[0] + dx * PARALLAX.x, base[1] + dy * PARALLAX.y, base[2]];
        ps.push({ posicao, direcao, cima, direita, fov: fovDoOlhar(q.fov, olhar), aspecto, olhar });
      }
    }
  }
  return ps;
}

/** o lugar do PALCO: gira `giro` em Y (como `Object3D.rotation.y`) e soma `posicao` */
export function noMundo(p: V3, lugar: { posicao: V3; giro: number }): V3 {
  const [c, s] = [Math.cos(lugar.giro), Math.sin(lugar.giro)];
  return [p[0] * c + p[2] * s + lugar.posicao[0], p[1] + lugar.posicao[1], -p[0] * s + p[2] * c + lugar.posicao[2]];
}

/**
 * A distância (com sinal, em metros pela normal unitária) de um ponto a cada um dos seis planos do
 * volume de visão de uma pose: positiva é do lado de fora.
 */
function fora(p: V3, pose: Pose, saida: number[]): void {
  const v = sub(p, pose.posicao);
  const z = dot(v, pose.direcao);
  const x = dot(v, pose.direita);
  const y = dot(v, pose.cima);
  const tv = Math.tan((pose.fov * Math.PI) / 360);
  const th = tv * pose.aspecto;
  const nh = Math.hypot(1, th);
  const nv = Math.hypot(1, tv);
  saida[0] = PERTO - z;
  saida[1] = z - LONGE;
  saida[2] = (x - z * th) / nh;
  saida[3] = (-x - z * th) / nh;
  saida[4] = (y - z * tv) / nv;
  saida[5] = (-y - z * tv) / nv;
}

/**
 * Verdadeiro só se, em CADA pose, existe um plano do volume de visão (pode ser outro em outra pose)
 * com os 3 vértices fora dele, a mais de `folga` metros. A folga padrão (1 m) cobre o casco inflado do
 * contorno e o que cai entre dois aspectos amostrados. Na dúvida, falso: o triângulo fica.
 */
export function foraDoQuadro(tri: [V3, V3, V3], ps: Pose[], folga = 1): boolean {
  const a = [0, 0, 0, 0, 0, 0];
  const b = [0, 0, 0, 0, 0, 0];
  const c = [0, 0, 0, 0, 0, 0];
  for (const pose of ps) {
    fora(tri[0], pose, a);
    fora(tri[1], pose, b);
    fora(tri[2], pose, c);
    let algum = false;
    for (let i = 0; i < 6 && !algum; i++) algum = a[i] > folga && b[i] > folga && c[i] > folga;
    if (!algum) return false;
  }
  return true;
}
