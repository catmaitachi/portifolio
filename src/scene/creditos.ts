import { useSyncExternalStore } from 'react';
import { juntar } from '~/motor3d/creditos';
import type { Credito } from '~/motor3d/tipos';

/**
 * Os créditos dos modelos 3D do rodapé, entre o menu de opções e o `Rodape`, como a régua de
 * qualidade (`qualidade.ts`): o menu liga o switch e mostra a lista; o rodapé recebe os créditos da
 * cena, acende o modelo apontado e o pacote da linha apontada.
 */
interface Estado {
  /** o switch do menu: com ele ligado, apontar um modelo o acende e mostra o crédito */
  ligado: boolean;
  /** um por pacote, na ordem em que os modelos chegam */
  lista: readonly Credito[];
  /** o pacote da linha apontada no menu */
  linha: string | null;
  /** o pacote do modelo sob o ponteiro na cena */
  apontada: string | null;
}

let estado: Estado = { ligado: false, lista: [], linha: null, apontada: null };
const ouvintes = new Set<() => void>();

function mudar(parte: Partial<Estado>): void {
  estado = { ...estado, ...parte };
  for (const f of ouvintes) f();
}

export const creditos = {
  assinar(f: () => void) {
    ouvintes.add(f);
    return () => void ouvintes.delete(f);
  },
  ler: () => estado,
  ligar(sim: boolean) {
    if (sim !== estado.ligado) mudar({ ligado: sim, linha: null, apontada: null });
  },
  creditar(c: Credito) {
    const lista = juntar(estado.lista, c);
    if (lista !== estado.lista) mudar({ lista });
  },
  apontar(url: string | null) {
    if (url !== estado.apontada) mudar({ apontada: url });
  },
  realcar(url: string | null) {
    if (url !== estado.linha) mudar({ linha: url });
  },
};

export const useCreditos = () => useSyncExternalStore(creditos.assinar, creditos.ler);
