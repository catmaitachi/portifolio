/**
 * Confere as contas do Pôster do Sobre: o XP do ano, a formação em porcentagem,
 * o nível do líquido dos atributos e os trechos acesos dos textos.
 *
 * Os `.ts` são empacotados com esbuild e rodados em Node, como no
 * `check-banner.mjs`.
 *
 * uso: npm run check:sobre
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

await secao('contas', async (teste) => {
  const { xpDoAno, pctFormacao, nivelDoLiquido, trechos } = await carregar('src/sections/about/poster/contas.ts');
  const d = (s) => new Date(`${s}T12:00:00`);
  const pick = ({ nivel, feitos, total, falta }) => ({ nivel, feitos, total, falta });

  teste('xp hoje', () => assert.deepEqual(pick(xpDoAno('2005-07-07', d('2026-11-29'))), { nivel: 21, feitos: 145, total: 365, falta: 220 }));
  teste('xp no aniversário', () => assert.deepEqual(pick(xpDoAno('2005-07-07', d('2026-07-07'))), { nivel: 21, feitos: 0, total: 365, falta: 365 }));
  teste('xp na véspera', () => assert.deepEqual(pick(xpDoAno('2005-07-07', d('2026-07-06'))), { nivel: 20, feitos: 364, total: 365, falta: 1 }));
  teste('xp com bissexto no caminho', () => assert.equal(xpDoAno('2005-07-07', d('2027-12-01')).total, 366));
  teste('formação', () => {
    assert.equal(pctFormacao({ estado: 'cursando', progresso: { feito: 4, total: 8 } }), 50);
    assert.equal(pctFormacao({ estado: 'concluido' }), 100);
    assert.equal(pctFormacao({ estado: 'pretensao' }), 0);
  });
  teste('nível do líquido', () => assert.equal(nivelDoLiquido(50, 9, 20), 14.5));
  teste('trechos acesos', () => assert.deepEqual(trechos('Um humilde {0}.', ['desenvolvedor']),
    [{ texto: 'Um humilde ', aceso: false }, { texto: 'desenvolvedor', aceso: true }, { texto: '.', aceso: false }]));
});

console.log(falhas ? `\n${falhas} falha(s) em ${total} testes` : `\n${total} testes, todos ok`);
process.exit(falhas ? 1 : 0);
