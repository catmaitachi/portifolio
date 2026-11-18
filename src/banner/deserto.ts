/**
 * Onde cada peça do deserto entra: as plantas, as pedras, os cactos barril e o crânio, modelos do
 * Sketchfab que o `Cenario` espalha por instância. Puro: quem tem as URLs dos `.glb` é o `pecas.ts`.
 *
 * Os modelos ficam perto do carro (até `PERTO`), onde o detalhe aparece; ao longe ficam as moitas de
 * código, que são pontos baratos.
 */
import { PAISAGEM, PALCO } from './camera';

export type IdPeca =
  | 'planta-agave'
  | 'planta-cholla'
  | 'planta-creosote'
  | 'pedra-grande'
  | 'pedra-media'
  | 'pedra-longe'
  | 'cacto-barril'
  | 'cacto-longe'
  | 'cranio';

export interface RegraPeca {
  copias: number;
  /** a distância ao carro, em metros, em que a peça pode cair */
  perto: number;
  longe: number;
  /** o ângulo em torno do carro, em radianos (π aponta para a frente dele, −X); padrão: o leque que a câmera vê */
  lado?: [number, number];
  /** o orçamento de triângulos do contrato: é o que cada cópia custa na cena */
  triangulos: number;
  /** a escala de cada cópia, sorteada entre os dois */
  escala: [number, number];
  /** vira para a câmera o lado largo da peça (o +Z do modelo): os braços do cacto aparecem */
  encarar?: boolean;
  /** a inclinação máxima de cada cópia, em radianos, em torno de X e de Z: as pedras deitam, as plantas pendem */
  inclina: number;
  /**
   * a deformação máxima: largura, altura e profundidade sorteadas à parte, entre 1 − d e 1 + d. É como
   * o diorama de origem varia o mesmo cacto (mais alto e fino, mais baixo e grosso), sem triângulo a mais
   */
  deforma?: number;
}

/** até onde vão os modelos; as moitas de código ficam além */
export const PERTO = 40;

/**
 * Os triângulos que as peças podem ocupar na cena: o que sobra do teto de 250 mil no realista (o modo
 * mais pesado, por causa dos cascos de contorno) depois do resto da cena e das moitas de longe.
 */
export const ORCAMENTO_DESERTO = 29000;

/**
 * Perto, o modelo inteiro; ao fundo, versões leves (`*-longe`, simplificadas no contrato): é lá que
 * cabem as cópias. As plantas não têm versão leve (são cartões recortados, que não simplificam).
 */
export const PECAS: Record<IdPeca, RegraPeca> = {
  'planta-agave': { copias: 2, perto: 6, longe: 24, triangulos: 2400, escala: [0.6, 1.5], inclina: 0.12 },
  'planta-cholla': { copias: 3, perto: 6, longe: 30, triangulos: 1700, escala: [0.5, 1.6], inclina: 0.15 },
  'planta-creosote': { copias: 2, perto: 8, longe: 34, triangulos: 1700, escala: [0.6, 1.8], inclina: 0.12 },
  'pedra-grande': { copias: 2, perto: 10, longe: 36, triangulos: 1400, escala: [0.5, 1.6], inclina: 0.3 },
  'pedra-media': { copias: 4, perto: 5, longe: 30, triangulos: 600, escala: [0.4, 1.8], inclina: 0.45 },
  'pedra-longe': { copias: 9, perto: 26, longe: 80, triangulos: 260, escala: [0.5, 2.6], inclina: 0.45 },
  // o cacto da frente: à esquerda do carro, à vista, com os braços para a câmera
  'cacto-barril': { copias: 2, perto: 12, longe: 22, lado: [Math.PI + 0.45, Math.PI + 0.9], triangulos: 1200, escala: [0.75, 1.3], encarar: true, inclina: 0.05, deforma: 0.35 },
  'cacto-longe': { copias: 6, perto: 30, longe: 90, triangulos: 300, escala: [0.5, 1.5], encarar: true, inclina: 0.06, deforma: 0.35 },
  // no acostamento do lado do carro, à frente dele: à vista, e fora da silhueta dele na tela
  cranio: { copias: 1, perto: 5, longe: 7, lado: [Math.PI + 0.08, Math.PI + 0.3], triangulos: 2500, escala: [1, 1], inclina: 0.15 },
};

/** o pátio do posto: nenhuma peça cai nele */
export function noPatio(x: number, z: number): boolean {
  const [px, , pz] = PALCO.posto.posicao;
  return Math.abs(x - px) < 11.5 && z > pz - 9 && z < PALCO.estrada.longe;
}

/** a borda de lá do asfalto, menos o cascalho: nada entra entre ela e a pista */
const BEIRA = PALCO.estrada.longe - 2.4;

/** As cópias de uma peça: posição no chão, escala e giro. `acaso` dá números em [0, 1). */
export function espalhar(
  id: IdPeca,
  acaso: () => number,
): { x: number; z: number; escala: number; giro: number; inclina: [number, number]; proporcao: [number, number, number] }[] {
  const r = PECAS[id];
  // a câmera tem 25° de abertura e olha por cima do carro para −Z: fora deste leque a peça não aparece
  const [a0, a1] = r.lado ?? [Math.PI + 0.55, 2 * Math.PI - 0.85];
  const [cx, , cz] = PALCO.carro.posicao;
  const saida = [];
  // a área cresce com o raio: a raiz deixa a densidade igual em toda a faixa
  for (let tentativa = 0; saida.length < r.copias && tentativa < 5000; tentativa++) {
    const raio = Math.sqrt(r.perto ** 2 + acaso() * (r.longe ** 2 - r.perto ** 2));
    const angulo = a0 + acaso() * (a1 - a0);
    const x = cx + Math.cos(angulo) * raio;
    const z = cz + Math.sin(angulo) * raio;
    const escala = r.escala[0] + acaso() * (r.escala[1] - r.escala[0]);
    const aleatorio = acaso() * Math.PI * 2;
    // encarar: o +Z do modelo aponta para a câmera (com desvio, para não parecer carimbo; até 0,45 rad
    // os braços do cacto ainda se abrem para ela)
    const giro = r.encarar ? Math.atan2(PAISAGEM.posicao[0] - x, PAISAGEM.posicao[2] - z) + (aleatorio / Math.PI - 1) * 0.45 : aleatorio;
    const inclina: [number, number] = [(acaso() * 2 - 1) * r.inclina, (acaso() * 2 - 1) * r.inclina];
    const d = r.deforma ?? 0;
    const proporcao: [number, number, number] = d ? [1 + (acaso() * 2 - 1) * d, 1 + (acaso() * 2 - 1) * d, 1 + (acaso() * 2 - 1) * d] : [1, 1, 1];
    if (z >= BEIRA || noPatio(x, z) || Math.hypot(x - cx, z - cz) <= 3.5) continue;
    saida.push({ x, z, escala, giro, inclina, proporcao });
  }
  return saida;
}
