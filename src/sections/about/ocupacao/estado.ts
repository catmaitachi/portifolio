/**
 * Quem está aberto na Esteira, e até onde o fio acende. Puro, para ser
 * conferido em `scripts/check-ocupacao.mjs`.
 */

export interface EntradaCard {
  /** o visitante clicou (ou tocou) e o card ficou aberto */
  fixo: boolean;
  /** o ponteiro está em cima */
  apontado: boolean;
  /** o foco chegou pelo teclado (`:focus-visible`) */
  focoVisivel: boolean;
  /** o aparelho tem ponteiro que passa por cima (`(hover: hover)`) */
  temMouse: boolean;
}

/**
 * Aberto quando fixado, focado pelo teclado ou apontado por um mouse. No toque o
 * navegador emula o `pointerenter` no toque, e o card abriria e ficaria preso
 * aberto: lá só o clique abre.
 */
export function estadoCard({ fixo, apontado, focoVisivel, temMouse }: EntradaCard): boolean {
  return fixo || focoVisivel || (apontado && temMouse);
}

/** O índice do último card aberto, ou -1: o fio acende do primeiro até ele. */
export function fioAte(abertos: boolean[]): number {
  return abertos.lastIndexOf(true);
}

/** O ritmo de um ícone: o desenho de abertura dura `inicio`, e depois ele se repete a cada `ciclo` (segundos). */
export interface Ritmo {
  inicio: number;
  ciclo: number;
}

/**
 * Quanto falta, depois de `decorrido` segundos animando, para o ícone chegar ao
 * fim do desenho ou do ciclo em curso: é quando ele pode parar sem saltar de
 * volta ao repouso no meio de um movimento. Conta pelo relógio, e não pelos
 * eventos de animação, que o navegador pode atrasar ou agrupar.
 */
export function ateParar(decorrido: number, { inicio, ciclo }: Ritmo): number {
  if (decorrido <= inicio) return inicio - decorrido;
  const resto = (decorrido - inicio) % ciclo;
  return resto < 1e-9 ? 0 : ciclo - resto;
}
