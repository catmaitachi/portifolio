/**
 * Onde cada peça do deserto entra: as plantas, as pedras, os cactos barril e o crânio, modelos do
 * Sketchfab que o `Cenario` espalha por instância. Puro: quem tem as URLs dos `.glb` é o `pecas.ts`.
 *
 * Os modelos ficam perto do carro (até `PERTO`), onde o detalhe aparece; ao longe ficam as moitas de
 * código, que são pontos baratos.
 */
import { PALCO } from './camera';

export type IdPeca = 'planta-agave' | 'planta-cholla' | 'planta-creosote' | 'pedra-grande' | 'pedra-media' | 'cacto-barril' | 'cranio';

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
}

/** até onde vão os modelos; as moitas de código ficam além */
export const PERTO = 40;

/** os triângulos que as peças podem ocupar na cena (os saguaros e as moitas de perto que saíram, menos a folga) */
export const ORCAMENTO_DESERTO = 21000;

export const PECAS: Record<IdPeca, RegraPeca> = {
  'planta-agave': { copias: 1, perto: 6, longe: 22, triangulos: 2400, escala: [0.8, 1.2] },
  'planta-cholla': { copias: 2, perto: 6, longe: 30, triangulos: 1700, escala: [0.8, 1.3] },
  'planta-creosote': { copias: 2, perto: 8, longe: 34, triangulos: 1700, escala: [0.9, 1.4] },
  'pedra-grande': { copias: 1, perto: 10, longe: 36, triangulos: 1400, escala: [0.8, 1.2] },
  'pedra-media': { copias: 3, perto: 5, longe: 30, triangulos: 600, escala: [0.6, 1.3] },
  'cacto-barril': { copias: 4, perto: 22, longe: 80, triangulos: 1200, escala: [0.7, 1.2] },
  // no acostamento do lado do carro, à frente dele: à vista, e fora da silhueta dele na tela
  cranio: { copias: 1, perto: 5, longe: 7, lado: [Math.PI + 0.08, Math.PI + 0.3], triangulos: 2500, escala: [1, 1] },
};

/** o pátio do posto: nenhuma peça cai nele */
export function noPatio(x: number, z: number): boolean {
  const [px, , pz] = PALCO.posto.posicao;
  return Math.abs(x - px) < 11.5 && z > pz - 9 && z < PALCO.estrada.longe;
}

/** a borda de lá do asfalto, menos o cascalho: nada entra entre ela e a pista */
const BEIRA = PALCO.estrada.longe - 2.4;

/** As cópias de uma peça: posição no chão, escala e giro. `acaso` dá números em [0, 1). */
export function espalhar(id: IdPeca, acaso: () => number): { x: number; z: number; escala: number; giro: number }[] {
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
    const giro = acaso() * Math.PI * 2;
    if (z >= BEIRA || noPatio(x, z) || Math.hypot(x - cx, z - cz) <= 3.5) continue;
    saida.push({ x, z, escala, giro });
  }
  return saida;
}
