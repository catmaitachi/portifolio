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

await secao('gerado', async (teste) => {
  const { NOITE, PLANTA, REQUISICAO, CLAWD } = await carregar('src/sections/about/ocupacao/gerado.ts');

  teste('noite: 27 traços, em ordem e dentro do tempo', () => {
    assert.equal(NOITE.tracos.length, 27);
    NOITE.tracos.forEach((t, i) => {
      assert.ok(t.dur > 0);
      if (i) assert.ok(t.ini >= NOITE.tracos[i - 1].ini + NOITE.tracos[i - 1].dur - 1e-9);
    });
    const fim = NOITE.tracos.at(-1);
    assert.ok(fim.ini + fim.dur <= 3.6 - 0.35 + 1e-6);
  });
  teste('noite: 11 estrelas, cada uma depois do seu anel', () => {
    assert.equal(NOITE.estrelas.length, 11);
    NOITE.estrelas.forEach((e, k) => {
      const a = NOITE.tracos[6 + k];
      assert.ok(Math.abs(e.ini - (a.ini + a.dur)) < 0.011, `${e.ini} vs ${a.ini + a.dur}`);
    });
  });
  teste('noite: o lápis começa e termina no canto da moldura', () => {
    assert.match(NOITE.lapis, /^@keyframes noiteLapis\{0%\{transform:translate\(62\.4px,7\.43px\)\}/);
    // o último quadro-chave (perto de 90%: depois vem a espera) volta ao canto
    assert.match(NOITE.lapis, /\{transform:translate\(62\.4px,7\.43px\)\}\}$/);
  });
  teste('noite: o caminho do lápis cabe em 24 kB', () => assert.ok(NOITE.lapis.length < 24000, `${NOITE.lapis.length} bytes`));
  teste('planta: os pacotes se revezam num ciclo, cada um invisível fora da sua metade', () => {
    assert.match(PLANTA.pacoteA, /50%\{transform:translate\(32px,40px\);opacity:1\}/);
    assert.match(PLANTA.pacoteA, /50\.5%,100%\{[^}]*opacity:0\}\}$/);
    assert.match(PLANTA.pacoteB, /^@keyframes plantaB\{0%,49\.5%\{[^}]*opacity:0\}/);
    assert.match(PLANTA.pacoteB, /100%\{transform:translate\(32px,40px\);opacity:1\}\}$/);
  });
  teste('requisição: invisível fora da faixa', () => {
    // a volta fica invisível até a faixa dela começar (e não aparece aos poucos, parada, antes da hora)
    assert.match(REQUISICAO.volta, /^@keyframes requisicaoVolta\{0%,44\.5%\{[^}]*opacity:0\}45%\{/);
    assert.match(REQUISICAO.ida, /^@keyframes requisicaoIda\{/);
  });
  teste('clawd: 36 quadros e 3,65 s', () => {
    assert.equal(CLAWD.quadros.length, 36);
    assert.ok(Math.abs(CLAWD.total - 3.65) < 1e-6);
    assert.equal((CLAWD.keyframes.match(/@keyframes clawd\d+/g) ?? []).length, 36);
  });
});

await secao('estado', async (teste) => {
  const { estadoCard, fioAte, ateParar } = await carregar('src/sections/about/ocupacao/estado.ts');
  const e = (o) => ({ fixo: false, apontado: false, focoVisivel: false, temMouse: true, ...o });

  teste('fixado abre', () => assert.equal(estadoCard(e({ fixo: true })), true));
  teste('hover abre com mouse', () => assert.equal(estadoCard(e({ apontado: true })), true));
  teste('hover emulado no toque não abre', () => assert.equal(estadoCard(e({ apontado: true, temMouse: false })), false));
  teste('foco de teclado abre', () => assert.equal(estadoCard(e({ focoVisivel: true, temMouse: false })), true));
  teste('nada aceso, fechado', () => assert.equal(estadoCard(e({})), false));
  teste('parar: espera o fim do ciclo em curso', () => perto(ateParar(0.5, { inicio: 0, ciclo: 2.4 }), 1.9, 1e-9));
  teste('parar: na virada do ciclo, para já', () => perto(ateParar(2.4, { inicio: 0, ciclo: 2.4 }), 0, 1e-9));
  teste('parar: antes do início, termina o desenho', () => perto(ateParar(1, { inicio: 3.6, ciclo: 1.8 }), 2.6, 1e-9));
  teste('parar: depois do início, conta pelos ciclos', () => perto(ateParar(4, { inicio: 3.6, ciclo: 1.8 }), 1.4, 1e-9));
  teste('fio: maior aberto', () => {
    assert.equal(fioAte([false, true, false, true]), 3);
    assert.equal(fioAte([true, false, false, false]), 0);
    assert.equal(fioAte([false, false]), -1);
  });
});

console.log(falhas ? `\n${falhas} falha(s) em ${total} testes` : `\n${total} testes, todos ok`);
process.exit(falhas ? 1 : 0);
