/**
 * Id da peça do deserto → URL do `.glb` pronto. O `Record` não compila enquanto faltar a URL de algum id
 * (como em `carros.ts`).
 */
import type { IdPeca } from './deserto';
import cactoBarril from './modelos/cacto-barril.glb?url';
import cranio from './modelos/cranio.glb?url';
import pedraGrande from './modelos/pedra-grande.glb?url';
import cactoLonge from './modelos/cacto-longe.glb?url';
import pedraLonge from './modelos/pedra-longe.glb?url';
import pedraMedia from './modelos/pedra-media.glb?url';
import plantaAgave from './modelos/planta-agave.glb?url';
import plantaCholla from './modelos/planta-cholla.glb?url';
import plantaCreosote from './modelos/planta-creosote.glb?url';

export const PECAS_URL: Record<IdPeca, string> = {
  'planta-agave': plantaAgave,
  'planta-cholla': plantaCholla,
  'planta-creosote': plantaCreosote,
  'pedra-grande': pedraGrande,
  'pedra-media': pedraMedia,
  'pedra-longe': pedraLonge,
  'cacto-barril': cactoBarril,
  'cacto-longe': cactoLonge,
  cranio,
};
