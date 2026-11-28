/**
 * Gera `src/sections/about/ocupacao/gerado.ts`: o que os ícones da ocupação
 * precisam saber de antemão e o navegador não deve medir a cada visita — a linha
 * do tempo do lápis da Noite Estrelada, os percursos da Planta e da Requisição e
 * os quadros do Claude.
 *
 * uso: npm run ocupacao:icones
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { keyframes, linhaDoTempo, f } from './ocupacao/quadros.mjs';

const ler = (nome) => JSON.parse(readFileSync(new URL(`./ocupacao/${nome}`, import.meta.url), 'utf8'));

// Noite Estrelada: a moldura tem 2,4 de largura, e o lápis entra e sai pelo canto de cima à direita
const noite = ler('noite.json');
const { x, y, w, h } = noite.moldura;
const BORDA = 2.4;
const entrada = { x: f(x + w + BORDA), y: f(y - BORDA) };
const tempo = linhaDoTempo(noite.tracos, { total: 3.6, espera: 0.35, entrada, voo: 0.4 });
const ANEIS = 6;   // os anéis das estrelas vêm logo depois do céu (4 traços) e da lua (2)
const NOITE = {
  tracos: tempo.tracos,
  estrelas: noite.estrelas.map(([cx, cy], k) => {
    const anel = tempo.tracos[ANEIS + k];
    return { cx, cy, ini: f(anel.ini + anel.dur) };
  }),
  moldura: { x, y, w, h, borda: BORDA },
  entrada,
  total: 3.6,
  lapis: keyframes('noiteLapis', tempo.faixas, { densidade: 1 }),   // ~1,6 px na tela entre amostras
};

// os dois pacotes se revezam num ciclo só (A na primeira metade, B na segunda), para o ícone poder
// parar na virada do ciclo sem nenhum dos dois no meio do caminho
const PLANTA = {
  pacoteA: keyframes('plantaA', [['M17 22V31H32V40', 0, 50]], { some: true }),
  pacoteB: keyframes('plantaB', [['M47 22V31H32V40', 50, 100]], { some: true }),
};

const REQUISICAO = {
  ida: keyframes('requisicaoIda', [['M27 27C31 18 36 18 40 24', 0, 28]], { some: true }),
  volta: keyframes('requisicaoVolta', [['M40 40C36 46 31 46 27 37', 45, 72]], { some: true }),
};

// Claude: um quadro aceso por vez, pela duração original de cada um no GIF
const clawd = ler('clawd.json');
const total = clawd.reduce((t, q) => t + q.dur, 0);
let t = 0;
const passos = clawd.map((q, k) => {
  const a = f((t / total) * 100), b = f(((t + q.dur) / total) * 100);
  t += q.dur;
  return `@keyframes clawd${k}{0%{opacity:0}${a}%{opacity:1}${b}%{opacity:0}100%{opacity:0}}`;
});
const CLAWD = { quadros: clawd.map((q) => q.svg), total: f(total), keyframes: passos.join('') };

const js = (v) => JSON.stringify(v);
writeFileSync(
  new URL('../src/sections/about/ocupacao/gerado.ts', import.meta.url),
  `// gerado por scripts/ocupacao-icones.mjs: não editar\n\n` +
    `export const NOITE = ${js(NOITE)};\n\n` +
    `export const PLANTA = ${js(PLANTA)};\n\n` +
    `export const REQUISICAO = ${js(REQUISICAO)};\n\n` +
    `export const CLAWD = ${js(CLAWD)};\n`,
);
console.log('gerado.ts escrito');
