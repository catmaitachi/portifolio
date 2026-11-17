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

/**
 * Proporção ≥ 16/9: o carro no centro, nos 45% de baixo; o canto de cima à esquerda livre.
 * O alvo fica um palmo atrás do meio do carro: a traseira está mais perto da câmera e
 * aparece maior, então é assim que a silhueta cai no centro da tela.
 */
export const PAISAGEM: Enquadramento = { posicao: [6.5, 1.5, 14.5], alvo: [0.15, 1.92, 0], fov: 25 };

/** proporção ≤ 9/16: o carro no centro, e os 40% de cima livres (o posto não cabe nesta largura) */
export const RETRATO: Enquadramento = { posicao: [6.5, 1.5, 13], alvo: [0.22, 2.72, 0], fov: 60 };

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
 * (o clarão); a estrada corre ao longo de X, entre ele e a câmera, que o vê de lado
 * e um pouco por trás. O posto fica no mesmo acostamento, logo atrás do carro: entra no
 * quadro a ponta dele, à direita, com a primeira bomba.
 */
export const PALCO = {
  /** `giro` em radianos em torno de Y: a frente do modelo (+Z) vai para −X */
  carro: { posicao: [0, 0, 0] as [number, number, number], giro: -Math.PI / 2 },
  posto: { posicao: [8.9, 0, -7] as [number, number, number], giro: 0 },
  /**
   * Escorado no paralama dianteiro, do lado da câmera, de frente para ela (o VRM olha para +Z).
   * shortcut: o lugar é o do Elantra; trocar junto se o carro mudar (um teste confere o encosto)
   */
  personagem: { posicao: [-1.45, 0, 1.08] as [number, number, number], giro: 0 },
  /**
   * As bordas do asfalto, em z: as duas faixas e o acostamento pavimentado de cá, que
   * passa por baixo da câmera. O pé do quadro é sempre asfalto, nos dois enquadramentos,
   * para a página poder continuar na cor dele.
   */
  estrada: { perto: 16, longe: 3 },
};

/**
 * O que o filtro deixa nítido, em metros ao longo do eixo da câmera: de `perto` a `longe` (o carro, quem está
 * escorado nele e a primeira bomba). Para cá de `perto` o asfalto desfoca; para lá de `longe` o
 * desfoque cresce até `fundo`, onde chega ao máximo.
 */
export const FOCO = { perto: 11, longe: 24, fundo: 150 };
