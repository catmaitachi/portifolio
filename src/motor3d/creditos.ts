/** Os créditos dos modelos, por pacote: puro, sem three (roda no `check:banner`). */
import type { Credito } from './tipos';

/** um crédito por pacote: a `url` é a identidade, e a lista não muda quando ela já está lá */
export function juntar(lista: readonly Credito[], novo: Credito): readonly Credito[] {
  return lista.some((c) => c.url === novo.url) ? lista : [...lista, novo];
}

/** o endereço vem do `.glb`: só vira link se for https */
export const linkSeguro = (url: string): string | undefined => (url.startsWith('https://') ? url : undefined);

const LICENCAS: Record<string, { nome: string; url: string }> = {
  'CC-BY-4.0': { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'CC-BY-NC-4.0': { nome: 'CC BY-NC 4.0', url: 'https://creativecommons.org/licenses/by-nc/4.0/' },
  'CC-BY-NC-SA-4.0': { nome: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  'Sketchfab Standard': { nome: 'Sketchfab Standard', url: 'https://sketchfab.com/licenses' },
};

/** o nome legível e o texto da licença; uma desconhecida sai como veio, sem link */
export const licenca = (id: string): { nome: string; url?: string } => LICENCAS[id] ?? { nome: id };
