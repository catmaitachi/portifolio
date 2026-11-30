import type { EstadoFormacao } from '~/content/types';

const DIA = 86_400_000;

/** meia-noite local do dia: a conta é em dias inteiros, sem a hora do relógio */
const dia = (a: number, m: number, d: number) => new Date(a, m, d);
const dias = (de: Date, ate: Date) => Math.round((ate.getTime() - de.getTime()) / DIA);

/**
 * O XP do ano: do último aniversário ao próximo. O nível é a idade, e o
 * aniversário de hoje já conta como o começo do ano novo.
 */
export function xpDoAno(nascimento: string, hoje: Date) {
  const [a, m, d] = nascimento.split('-').map(Number);
  const agora = dia(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  let ano = agora.getFullYear();
  if (dia(ano, m - 1, d) > agora) ano--;
  const de = dia(ano, m - 1, d);
  const ate = dia(ano + 1, m - 1, d);
  const feitos = dias(de, agora);
  const total = dias(de, ate);
  return { nivel: ano - a, feitos, total, falta: total - feitos, pct: (feitos / total) * 100, de, ate };
}

/** a formação em porcentagem: o período feito, ou cheia quando concluída */
export function pctFormacao(f: { estado: EstadoFormacao; progresso?: { feito: number; total: number } }) {
  if (f.estado === 'concluido') return 100;
  if (!f.progresso?.total) return 0;
  return Math.round((f.progresso.feito / f.progresso.total) * 100);
}

/** o y da superfície do líquido: y1 é o fundo (vazio), y0 o topo (cheio) */
export const nivelDoLiquido = (pct: number, y0: number, y1: number) => y1 - (pct / 100) * (y1 - y0);

/** quebra o texto nos marcadores `{0}`, `{1}`…, que viram o destaque aceso */
export function trechos(texto: string, destaques: string[]) {
  return texto
    .split(/\{(\d+)\}/)
    .map((t, i) => (i % 2 ? { texto: destaques[Number(t)] ?? '', aceso: true } : { texto: t, aceso: false }))
    .filter((t) => t.texto);
}
