/**
 * O enquadramento e o palco: de onde a câmera olha e onde cada coisa fica.
 * Os dois saem do mesmo esboço com caixas, então moram juntos. Puro, sem three.
 *
 * Eixos: +X à direita da tela, +Y para cima, +Z para a câmera, em metros.
 */

export interface Enquadramento {
  posicao: [number, number, number];
  alvo: [number, number, number];
  /** campo de visão vertical, em graus */
  fov: number;
}

/** proporção ≥ 16/9: o carro e o posto nos 45% de baixo, o canto de cima à esquerda livre */
export const PAISAGEM: Enquadramento = { posicao: [-4.5, 1.6, 15], alvo: [2, 2.6, 0], fov: 32 };

/** proporção ≤ 9/16: os 40% de cima livres */
export const RETRATO: Enquadramento = { posicao: [-5, 1.6, 13], alvo: [1.2, 3, 0], fov: 70 };

const LN_RETRATO = Math.log(9 / 16);
const LN_PAISAGEM = Math.log(16 / 9);

/** Interpola os dois enquadramentos pelo log da proporção, preso às pontas. */
export function enquadrar(aspecto: number): Enquadramento {
  const t = (Math.log(aspecto) - LN_RETRATO) / (LN_PAISAGEM - LN_RETRATO);
  if (t >= 1) return PAISAGEM;
  if (t <= 0) return RETRATO;
  const entre = (a: number, b: number) => a + (b - a) * t;
  return {
    posicao: [0, 1, 2].map((i) => entre(RETRATO.posicao[i], PAISAGEM.posicao[i])) as [number, number, number],
    alvo: [0, 1, 2].map((i) => entre(RETRATO.alvo[i], PAISAGEM.alvo[i])) as [number, number, number],
    fov: entre(RETRATO.fov, PAISAGEM.fov),
  };
}

/**
 * Onde cada coisa fica. O carro está no acostamento oposto, com a frente para −X
 * (o clarão); a estrada corre ao longo de X, entre ele e a câmera; o posto ficou
 * para trás, à direita.
 */
export const PALCO = {
  /** `giro` em radianos em torno de Y: a frente do modelo (+Z) vai para −X */
  carro: { posicao: [0, 0, 0] as [number, number, number], giro: -Math.PI / 2 },
  posto: { posicao: [36, 0, -48] as [number, number, number], giro: -0.35 },
  /** as bordas da pista, em z */
  estrada: { perto: 10, longe: 3 },
};
