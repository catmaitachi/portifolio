/** Os carros que a cena sabe mostrar. Puro: quem tem as URLs dos `.glb` é o `carros.ts`. */

export const IDS = ['hyundai-elantra-n'] as const;

export type IdCarro = (typeof IDS)[number];

export const CARRO_PADRAO: IdCarro = 'hyundai-elantra-n';

/** O carro pedido em `?carro=`, ou o padrão quando o id não existe. */
export function escolherCarro(pedido: string | null): IdCarro {
  return (IDS as readonly string[]).includes(pedido ?? '') ? (pedido as IdCarro) : CARRO_PADRAO;
}
