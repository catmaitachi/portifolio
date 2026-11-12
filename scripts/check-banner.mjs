/**
 * Confere a lógica pura do banner 3D (`src/banner/`): a `Hora`, a régua de
 * qualidade, o enquadramento, o contrato dos modelos e a escolha do carro.
 *
 * Os módulos `.ts` são empacotados com esbuild e rodados em Node, como no
 * `check-qualidade.mjs`. Só entram os que não importam assets nem three.
 *
 * uso: npm run check:banner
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
}

await secao('hora', async (teste) => {
  const { CREPUSCULO, gradienteCss } = await carregar('src/banner/hora.ts');

  teste('o céu tem 4 paradas', () => assert.equal(CREPUSCULO.ceu.length, 4));

  teste('as alturas crescem de 0 a 1', () => {
    const alturas = CREPUSCULO.ceu.map((p) => p.altura);
    assert.equal(alturas[0], 0);
    assert.equal(alturas.at(-1), 1);
    for (let i = 1; i < alturas.length; i++) assert.ok(alturas[i] > alturas[i - 1], `${alturas}`);
  });

  teste('o gradiente sobe a partir do horizonte', () =>
    assert.ok(gradienteCss(CREPUSCULO).startsWith('linear-gradient(to top')));

  teste('as cores saem na ordem das alturas', () => {
    const css = gradienteCss(CREPUSCULO);
    let de = 0;
    for (const { cor } of CREPUSCULO.ceu) {
      const i = css.indexOf(cor, de);
      assert.ok(i >= de, `${cor} fora de ordem em ${css}`);
      de = i + cor.length;
    }
  });
});

if (falhas) {
  console.error(`\ncheck:banner — ${falhas} falha(s)`);
  process.exit(1);
}
console.log(`check:banner — ${total} testes passaram`);
