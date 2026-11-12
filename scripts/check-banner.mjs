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

await secao('regua', async (teste) => {
  const { NIVEIS, iniciarRegua, julgarJanela, alvoMs } = await carregar('src/banner/regua.ts');

  /** `n` janelas de 1 s a partir de `t0`, com intervalos de `ms` (± `ruido`, alternado) */
  function rodar(e, t0, n, ms, ruido = 0) {
    for (let i = 1; i <= n; i++) {
      const intervalos = Array.from({ length: Math.round(1000 / ms) }, (_, k) => ms + (k % 2 ? ruido : -ruido));
      e = julgarJanela(e, { t: t0 + i, intervalos });
    }
    return e;
  }
  const BOM = 1000 / 60;

  teste('começa no salvo, ou em medio', () => {
    assert.equal(iniciarRegua(null, 0).nivel, 'medio');
    assert.equal(iniciarRegua('alto', 0).nivel, 'alto');
  });

  teste('os níveis são monotônicos', () => {
    const { alto, medio, baixo } = NIVEIS;
    assert.ok(alto.dprMax >= medio.dprMax && medio.dprMax >= baixo.dprMax);
    assert.ok(alto.estrelas >= medio.estrelas && medio.estrelas >= baixo.estrelas);
    assert.deepEqual([alto.fps, medio.fps, baixo.fps], [60, 60, 30]);
    assert.deepEqual([alto.contorno, medio.contorno, baixo.contorno], [true, true, false]);
  });

  teste('alvoMs: 16,7 a 60, 33,3 a 30 ou preso a 30', () => {
    assert.ok(Math.abs(alvoMs(iniciarRegua('alto', 0)) - 16.7) < 0.1);
    assert.ok(Math.abs(alvoMs(iniciarRegua('baixo', 0)) - 33.3) < 0.1);
    assert.ok(Math.abs(alvoMs(iniciarRegua('alto', 0, true)) - 33.3) < 0.1);
  });

  teste('desce: 3 janelas atrasadas seguidas, e não 2', () => {
    assert.equal(rodar(iniciarRegua('medio', 0), 0, 2, 25).nivel, 'medio');
    assert.equal(rodar(iniciarRegua('medio', 0), 0, 3, 25).nivel, 'baixo');
  });

  teste('uma janela boa no meio zera a contagem', () => {
    let e = rodar(iniciarRegua('medio', 0), 0, 2, 25);
    e = rodar(e, 2, 1, BOM);
    assert.equal(rodar(e, 3, 2, 25).nivel, 'medio');
  });

  teste('sobe: 20 s estáveis', () => {
    assert.equal(rodar(iniciarRegua('medio', 0), 0, 19, BOM).nivel, 'medio');
    assert.equal(rodar(iniciarRegua('medio', 0), 0, 20, BOM).nivel, 'alto');
  });

  teste('espera-dobra: depois de uma queda, 20 s não sobem e 40 s sobem', () => {
    const caiu = rodar(iniciarRegua('alto', 0), 0, 3, 25);
    assert.equal(caiu.nivel, 'medio');
    assert.equal(caiu.espera, 40);
    assert.equal(rodar(caiu, 3, 20, BOM).nivel, 'medio');
    assert.equal(rodar(caiu, 3, 40, BOM).nivel, 'alto');
  });

  teste('a espera para em 160 s', () => {
    let e = iniciarRegua('alto', 0);
    for (let i = 0; i < 6; i++) e = { ...rodar({ ...e, nivel: 'alto' }, i * 10, 3, 25) };
    assert.equal(e.espera, 160);
  });

  teste('preso-a-30: o navegador preso a 30 não leva a régua para baixo', () => {
    const e = rodar(iniciarRegua('alto', 0, true), 0, 5, 33.3, 0.5);
    assert.equal(e.nivel, 'alto');
    assert.equal(e.preso30, true);
  });

  teste('cena-pesada-a-30: sem a sondagem, 33 ms regulares descem', () => {
    const e = rodar(iniciarRegua('alto', 0, false), 0, 3, 33.3, 0.5);
    assert.equal(e.nivel, 'medio');
    assert.equal(e.preso30, false);
  });

  teste('volta-da-aba: uma janela com um intervalo de 400 ms não conta', () => {
    const antes = rodar(iniciarRegua('medio', 0), 0, 2, 25);
    const depois = julgarJanela(antes, { t: 3, intervalos: [25, 25, 400, 25] });
    assert.equal(depois.atrasadas, antes.atrasadas);
    assert.equal(depois.nivel, 'medio');
  });

  teste('limites: baixo não desce e alto não sobe', () => {
    assert.equal(rodar(iniciarRegua('baixo', 0), 0, 9, 80).nivel, 'baixo');
    assert.equal(rodar(iniciarRegua('alto', 0), 0, 200, BOM).nivel, 'alto');
  });
});

await secao('camera', async (teste) => {
  const { PAISAGEM, RETRATO, enquadrar } = await carregar('src/banner/camera.ts');

  teste('de 16/9 para cima é a paisagem', () => {
    assert.deepEqual(enquadrar(16 / 9), PAISAGEM);
    assert.deepEqual(enquadrar(3), PAISAGEM);
  });

  teste('de 9/16 para baixo é o retrato', () => {
    assert.deepEqual(enquadrar(9 / 16), RETRATO);
    assert.deepEqual(enquadrar(0.3), RETRATO);
  });

  teste('no quadrado, cada número fica entre os dois', () => {
    const meio = enquadrar(1);
    const pares = [
      ...[0, 1, 2].map((i) => [meio.posicao[i], PAISAGEM.posicao[i], RETRATO.posicao[i]]),
      ...[0, 1, 2].map((i) => [meio.alvo[i], PAISAGEM.alvo[i], RETRATO.alvo[i]]),
      [meio.fov, PAISAGEM.fov, RETRATO.fov],
    ];
    for (const [m, a, b] of pares) {
      if (a === b) assert.equal(m, a);
      else assert.ok(m > Math.min(a, b) && m < Math.max(a, b), `${m} fora de ${a}..${b}`);
    }
  });
});

if (falhas) {
  console.error(`\ncheck:banner — ${falhas} falha(s)`);
  process.exit(1);
}
console.log(`check:banner — ${total} testes passaram`);
