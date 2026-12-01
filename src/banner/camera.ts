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

/** o parallax: só translação, em metros, até estes valores para cada lado (ver `index.ts`) */
export const PARALLAX = { x: 0.12, y: 0.06 };

const LN_RETRATO = Math.log(9 / 16);
const LN_PAISAGEM = Math.log(16 / 9);

/** O quanto o quadro está em pé, pelo log da proporção: 1 de 9/16 para baixo, 0 de 16/9 para cima. */
export function retrato(aspecto: number): number {
  return Math.min(1, Math.max(0, (LN_PAISAGEM - Math.log(aspecto)) / (LN_PAISAGEM - LN_RETRATO)));
}

/** Interpola os dois enquadramentos pelo log da proporção, preso às pontas. */
export function enquadrar(aspecto: number): Enquadramento {
  const t = 1 - retrato(aspecto);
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
   * As bordas do asfalto, em z: as duas faixas e o acostamento pavimentado de cá, que
   * passa por baixo da câmera. O pé do quadro é sempre asfalto, nos dois enquadramentos,
   * para a página poder continuar na cor dele.
   */
  estrada: { perto: 16, longe: 3 },
};

/**
 * O olhar que desce (o rodapé da Identidade, ver `banner.md`): quem olha admirava o espaço e, de
 * repente, volta os olhos ao horizonte. `olhar` vai de 0 (o céu) a 1 (o enquadramento aprovado). A
 * rolagem dá o progresso, e o motor põe a `curvaOlhar` e uma inércia curta (ver `olharPara`).
 */

/**
 * O tanto do giro, em quadros: 0,6 põe o horizonte logo abaixo da borda de baixo no começo. Com um
 * quadro inteiro ele atravessava a tela toda num trecho curto, e o chão subia como uma placa
 * levantando (Lucas, 25/11/2026).
 */
export const AMPLITUDE = 0.6;

/** quanto a câmera gira para cima, em radianos, depois do `lookAt`: `AMPLITUDE` de quadro no céu, nada no horizonte */
export function arfagem(fov: number, olhar: number): number {
  const t = Math.min(1, Math.max(0, olhar));
  return ((fov * AMPLITUDE * Math.PI) / 180) * (1 - t);
}

/**
 * Quanto o céu sobe na tela, em fração da altura, desde o começo do olhar: o ângulo que a câmera já
 * desceu, medido no campo de visão de agora. É o que o céu 2D do site anda para acompanhar o 3D
 * (`Rodape`, `camera.ceu`), senão o chão sobe sozinho e lê como um cartão.
 */
export function subidaDoCeu(fov: number, olhar: number): number {
  return (arfagem(fov, 0) - arfagem(fov, olhar)) / ((fovDoOlhar(fov, olhar) * Math.PI) / 180);
}

/** no céu o campo de visão é mais aberto (o espaço amplo), e fecha até o aprovado no horizonte */
export const ZOOM_CEU = 1.35;
/** o travelling: no céu a câmera está este tanto mais atrás (no chão, longe do alvo) e mais alta, em metros */
export const RECUO = 7;
export const SOBE = 1.5;

/**
 * Onde a câmera está para um olhar: a posição do enquadramento no horizonte, e mais atrás e mais alta
 * no céu. O que falta andar é `1 − olhar²`, e não `1 − olhar`: o avanço vem atrás do giro e continua
 * depois dele, como quem baixa os olhos e só então se aproxima. É o que muda a perspectiva de
 * verdade (o chão e o posto andam um contra o outro), coisa que o zoom da lente sozinho não faz.
 */
export function posicaoDoOlhar(q: Enquadramento, olhar: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, olhar));
  const falta = 1 - t * t;
  const dx = q.posicao[0] - q.alvo[0];
  const dz = q.posicao[2] - q.alvo[2];
  const d = Math.hypot(dx, dz);
  return [q.posicao[0] + (dx / d) * RECUO * falta, q.posicao[1] + SOBE * falta, q.posicao[2] + (dz / d) * RECUO * falta];
}

export function fovDoOlhar(fov: number, olhar: number): number {
  const t = Math.min(1, Math.max(0, olhar));
  return fov * (ZOOM_CEU + (1 - ZOOM_CEU) * t);
}

/**
 * A cabeça que baixa: começa devagar e assenta devagar (senoidal, entrada e saída). A cúbica tinha o
 * dobro da inclinação no meio, e o chão passava de uma lasca à cena inteira num trecho curto.
 */
export function curvaOlhar(k: number): number {
  const t = Math.min(1, Math.max(0, k));
  return (1 - Math.cos(Math.PI * t)) / 2;
}

/**
 * As colinas em camadas (Lucas, 25/11/2026): as três faixas de montanhas (de longe para perto, como
 * em `cenario.ts`) ficam a 390–620 m, onde o travelling de 7 m não dá paralaxe entre elas, e subiam
 * como um painel só. Olhando o céu cada faixa está mais longe (o raio multiplicado por isto), a de
 * perto mais, e todas se aproximam ao lugar com o avanço (`1 − olhar²`): crescem em camadas, como o
 * carro e o posto quando a câmera chega. A base continua no horizonte. A primeira versão as afundava
 * no chão, e o Lucas viu: colina entrando na terra não faz sentido.
 */
export const AFASTA_COLINAS = [0.1, 0.25, 0.45] as const;

/** o fator do raio da faixa `indice`: 1 no horizonte, maior olhando o céu */
export function afastaColina(indice: number, olhar: number): number {
  const t = Math.min(1, Math.max(0, olhar));
  return 1 + (AFASTA_COLINAS[indice] ?? 0) * (1 - t * t);
}
