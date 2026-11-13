/**
 * Id do carro → URL do `.glb` pronto. Acrescentar um carro é um contrato, rodar
 * `npm run banner:modelos` e uma linha aqui (e o id em `catalogo.ts`): o `Record`
 * não compila enquanto faltar a URL de algum id.
 */
import type { IdCarro } from './catalogo';
import elantraN from './modelos/hyundai-elantra-n.glb?url';

export const CARROS: Record<IdCarro, string> = {
  'hyundai-elantra-n': elantraN,
};
