/**
 * O filtro de traço: a cena em preto `#000` com traço e hachura brancos, e cor só nas exceções.
 * As variantes existem para o Lucas comparar; `nenhum` é a cena realista. Puro.
 */

export const ARTES = ['luz', 'sombra', 'traco', 'nenhum'] as const;

export type Arte = (typeof ARTES)[number];

/** A variante pedida em `?arte=`, ou `luz` quando não há pedido ou ele não existe. */
export function escolherArte(pedido: string | null): Arte {
  return (ARTES as readonly string[]).includes(pedido ?? '') ? (pedido as Arte) : 'luz';
}
