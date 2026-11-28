/**
 * Confere os ícones da ocupação no Sobre: a amostragem de caminhos SVG que os
 * scripts usam em Node, os dados gerados (`gerado.ts`) e a lógica dos cards.
 *
 * Os `.ts` são empacotados com esbuild e rodados em Node, como no
 * `check-banner.mjs`.
 *
 * uso: npm run check:ocupacao
 */
import assert from 'node:assert/strict';
import { build } from 'esbuild';

async function carregar(caminho) {
  const { outputFiles } = await build({
    entryPoints: [caminho],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'neutral',
    logLevel: 'silent',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
}

let falhas = 0;
let total = 0;

/** uma seção por módulo: se ele não carrega, a seção inteira falha */
async function secao(nome, fn) {
  const testes = [];
  try {
    await fn((rotulo, corpo) => testes.push([rotulo, corpo]));
  } catch (e) {
    falhas++;
    console.error(`✗ ${nome}: não carregou — ${String(e.message).split('\n')[0]}`);
    return;
  }
  for (const [rotulo, corpo] of testes) {
    total++;
    try {
      await corpo();
    } catch (e) {
      falhas++;
      console.error(`✗ ${nome} › ${rotulo}\n    ${String(e.message).split('\n').join('\n    ')}`);
    }
  }
  if (!falhas) console.log(`ok ${nome}`);
}

const perto = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b} (±${tol})`);

await secao('percurso', async (teste) => {
  const { comprimento, amostrar } = await import('./ocupacao/percurso.mjs');

  teste('reta', () => perto(comprimento('M0 0L3 4'), 5, 1e-6));
  teste('H e V relativos ao ponto atual', () => perto(comprimento('M1 1H4V5'), 7, 1e-6));
  teste('círculo por dois arcos', () => perto(comprimento('M12 10A2 2 0 1 1 8 10A2 2 0 1 1 12 10'), 4 * Math.PI, 0.02));
  teste('cúbica reta = reta', () => perto(comprimento('M0 0C1 0 2 0 3 0'), 3, 1e-3));
  teste('minúsculas são relativas', () => perto(comprimento('m1 1h3v4'), 7, 1e-6));
  teste('amostrar: extremos e espaçamento', () => {
    const p = amostrar('M0 0L10 0', 4);
    assert.deepEqual(p.map((q) => q.x), [0, 2.5, 5, 7.5, 10]);
  });
  teste('amostrar ignora o salto do M', () => {
    const p = amostrar('M0 0L2 0M10 0L12 0', 2);
    assert.deepEqual([p[0].x, p[2].x], [0, 12]);
  });
});

console.log(falhas ? `\n${falhas} falha(s) em ${total} testes` : `\n${total} testes, todos ok`);
process.exit(falhas ? 1 : 0);
