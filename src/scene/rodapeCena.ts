/**
 * A entrada dinâmica do rodapé: o único módulo do site que importa `~/banner/*`.
 *
 * Ele só é carregado por `import()` (ver `Rodape.tsx`), então o three.js e os
 * `.glb` ficam fora do pacote principal e só baixam quando a rolagem da
 * Identidade chega perto do fim.
 */
import { escolherArte, type Arte } from '~/motor3d/arte';
import { CARROS } from '~/banner/carros';
import { CARRO_PADRAO } from '~/banner/catalogo';
import { Carro } from '~/banner/carro';
import { Cenario } from '~/banner/cenario';
import { NOITE } from '~/banner/hora';
import { criarBanner, type Banner } from '~/banner/index';
import urlPosto from '~/banner/modelos/posto.glb?url';
import { PECAS_URL } from '~/banner/pecas';
import type { Credito } from '~/motor3d/tipos';

export interface OpcoesCena {
  arte: Arte;
  reduzido: boolean;
  pausado: boolean;
  /** de 0 (o céu) a 1 (o horizonte): onde a rolagem já deixou o olhar */
  olhar: number;
  sinal: AbortSignal;
  aoCreditar(c: Credito): void;
  aoOlhar(subida: number): void;
  aoApontar(url: string | null): void;
  aoAbrir(url: string): void;
}

/** em pé, a cena desce esta fração da altura (no `/banner/` não: lá os 40% de cima são do texto) */
const DESCE_RETRATO = 0.15;

/** A cena do banner à noite, sem o céu dele: acima do horizonte fica o espaço do site. */
export function montarCena(canvas: HTMLCanvasElement, o: OpcoesCena): Promise<Banner> {
  const consulta = new URLSearchParams(location.search);
  // só em desenvolvimento: `?arte=` troca o visual, para comparar as variantes sobre o espaço do site
  const arte = import.meta.env.DEV && consulta.has('arte') ? escolherArte(consulta.get('arte')) : o.arte;
  return criarBanner(canvas, [Cenario(urlPosto, PECAS_URL, NOITE), Carro(CARROS[CARRO_PADRAO], NOITE)], {
    hora: NOITE,
    arte,
    transparente: true,
    reduzido: o.reduzido,
    pausado: o.pausado,
    olhar: o.olhar,
    sinal: o.sinal,
    aoCreditar: o.aoCreditar,
    aoOlhar: o.aoOlhar,
    aoApontar: o.aoApontar,
    aoAbrir: o.aoAbrir,
    // no celular o carro ficava a 62% da altura e o asfalto tomava o terço de baixo (Lucas, 25/11/2026)
    desce: DESCE_RETRATO,
    debug: import.meta.env.DEV && consulta.has('debug'),
  });
}
