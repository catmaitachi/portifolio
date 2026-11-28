/**
 * A linha do tempo de um desenho feito a lápis e os quadros-chave que levam um
 * elemento por um caminho. Porta para Node o que o ensaio fazia no navegador
 * (`quadro` e `percursoFaixas`, em docs/superpowers/refs/sobre/ensaio-ocupacao.html).
 */
import { amostrar, comprimento } from './percurso.mjs';

export const f = (n) => +n.toFixed(2);

const inicio = (d) => amostrar(d, 1)[0];
const fim = (d) => amostrar(d, 1)[1];

/**
 * O lápis desenha traço a traço em velocidade constante e anda reto de um traço
 * ao próximo, mais depressa (`voo` do comprimento do salto). Entra e sai por
 * `entrada`. O desenho acaba `espera` segundos antes de `total`.
 *
 * @param {[string, string][]} tracos [d, peso] na ordem do lápis
 * @returns {{ tracos: {d: string, peso: string, ini: number, dur: number}[], faixas: [string, number, number][] }}
 */
export function linhaDoTempo(tracos, { total, espera, entrada, voo }) {
  const medidos = tracos.map(([d, peso]) => ({ d, peso, L: comprimento(d), a: inicio(d), b: fim(d) }));
  let ant = entrada, soma = 0;
  const partes = medidos.map((m) => {
    const salto = Math.hypot(m.a.x - ant.x, m.a.y - ant.y) * voo;
    soma += salto + m.L;
    const p = { salto, de: ant, m };
    ant = m.b;
    return p;
  });
  const saida = Math.hypot(entrada.x - ant.x, entrada.y - ant.y) * voo;
  soma += saida;
  const escala = (total - espera) / soma;
  const pct = (t) => (t / total) * 100;
  const reta = (a, b) => `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`;
  let t = 0;
  const saidaTracos = [], faixas = [];
  for (const { salto, de, m } of partes) {
    faixas.push([reta(de, m.a), f(pct(t)), f(pct(t + salto * escala))]);
    t += salto * escala;
    saidaTracos.push({ d: m.d, peso: m.peso, ini: f(t), dur: f(m.L * escala) });
    faixas.push([m.d, f(pct(t)), f(pct(t + m.L * escala))]);
    t += m.L * escala;
  }
  faixas.push([reta(ant, entrada), f(pct(t)), f(pct(t + saida * escala))]);
  return { tracos: saidaTracos, faixas };
}

/**
 * `@keyframes` que levam um elemento (com a origem no ponto) por caminhos, cada
 * um na sua fatia do tempo. Com `some`, o elemento fica invisível fora das fatias.
 */
export function keyframes(nome, faixas, { n = 48, some = false, densidade = 0 } = {}) {
  // com `densidade`, cada trecho leva uma amostra a cada `densidade` unidades (no máximo n);
  // uma reta sozinha precisa só das duas pontas
  const amostras = (d) => {
    if (/^M[^A-Za-z]*L[^A-Za-z]*$/.test(d)) return 1;
    return densidade ? Math.min(n, Math.max(2, Math.ceil(comprimento(d) / densidade))) : n;
  };
  const tr = (q) => `transform:translate(${f(q.x)}px,${f(q.y)}px)`;
  let k = '';
  const primeira = faixas[0], ultima = faixas.at(-1);
  // invisível e parado até a primeira fatia: só um 0% faria a opacidade subir aos poucos, com o ponto parado
  if (some && primeira[1] > 0) k += `0%,${f(primeira[1] - 0.5)}%{${tr(inicio(primeira[0]))};opacity:0}`;
  for (const [d, de, ate] of faixas) {
    const m = amostras(d);
    amostrar(d, m).forEach((q, i) => {
      k += `${f(de + ((ate - de) * i) / m)}%{${tr(q)}${some ? ';opacity:1' : ''}}`;
    });
  }
  if (some && ultima[2] < 100) k += `${f(ultima[2] + 0.5)}%,100%{${tr(fim(ultima[0]))};opacity:0}`;
  return `@keyframes ${nome}{${k}}`;
}
