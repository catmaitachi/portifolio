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

await secao('horas', async (teste) => {
  const { CREPUSCULO, NOITE, escolherHora } = await carregar('src/banner/hora.ts');

  teste('a noite também tem 4 paradas, de 0 a 1', () => {
    const alturas = NOITE.ceu.map((p) => p.altura);
    assert.equal(alturas.length, 4);
    assert.equal(alturas[0], 0);
    assert.equal(alturas.at(-1), 1);
    for (let i = 1; i < 4; i++) assert.ok(alturas[i] > alturas[i - 1]);
  });
  teste('só a noite tem estrelas cadentes, e nenhuma hora tem Via Láctea', () => {
    assert.ok(NOITE.cadentes > 0);
    assert.equal(CREPUSCULO.cadentes, 0);
    assert.ok(!('viaLactea' in NOITE) && !('viaLactea' in CREPUSCULO));
  });
  teste('escolherHora: noite, e o crepúsculo para o resto', () => {
    assert.equal(escolherHora('noite'), NOITE);
    assert.equal(escolherHora('crepusculo'), CREPUSCULO);
    assert.equal(escolherHora('xyz'), CREPUSCULO);
    assert.equal(escolherHora(null), CREPUSCULO);
  });
});

await secao('regua', async (teste) => {
  const { NIVEIS, iniciarRegua, julgarJanela, alvoMs } = await carregar('src/motor3d/regua.ts');

  /** `n` janelas de 1 s a partir de `t0`, com intervalos de `ms` (± `ruido`, alternado) */
  function rodar(e, t0, n, ms, ruido = 0) {
    for (let i = 1; i <= n; i++) {
      const intervalos = Array.from({ length: Math.round(1000 / ms) }, (_, k) => ms + (k % 2 ? ruido : -ruido));
      e = julgarJanela(e, { t: t0 + i, intervalos });
    }
    return e;
  }
  const BOM = 1000 / 60;

  teste('o nível baixo tira a hachura do filtro de traço; os outros a mantêm', () => {
    assert.equal(NIVEIS.baixo.hachura, false);
    assert.ok(NIVEIS.medio.hachura && NIVEIS.alto.hachura);
  });

  teste('as amostras das linhas: 4 no carro no alto, 2 no médio, 1 no baixo', () => {
    assert.deepEqual([NIVEIS.alto.amostras, NIVEIS.medio.amostras, NIVEIS.baixo.amostras], [4, 2, 1]);
  });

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

await secao('arte', async (teste) => {
  const { escolherArte } = await carregar('src/motor3d/arte.ts');

  teste('cada nome conhecido volta ele mesmo', () => {
    for (const a of ['luz', 'sombra', 'traco', 'nenhum']) assert.equal(escolherArte(a), a);
  });

  teste('vazio ou desconhecido cai em luz', () => {
    assert.equal(escolherArte(null), 'luz');
    assert.equal(escolherArte('xyz'), 'luz');
  });
});

await secao('marcas', async (teste) => {
  const toon = await carregar('src/motor3d/toon.ts');
  const three = await import('three');
  const { CustomBlending, AdditiveBlending, NormalBlending, SrcAlphaFactor, OneFactor, ZeroFactor, OneMinusSrcAlphaFactor } = three;
  const transparente = (blending) => new three.MeshBasicMaterial({ transparent: true, blending });

  teste('preservaAlfa: o transparente soma a cor como antes e não toca no alfa do que está atrás', () => {
    const m = transparente(AdditiveBlending);
    toon.preservaAlfa(m);
    assert.equal(m.blending, CustomBlending);
    assert.deepEqual([m.blendSrc, m.blendDst], [SrcAlphaFactor, OneFactor]);
    assert.deepEqual([m.blendSrcAlpha, m.blendDstAlpha], [ZeroFactor, OneFactor]);
  });

  teste('excecao num transparente: mistura a cor como antes e grava a cobertura na máscara', () => {
    const m = transparente(NormalBlending);
    toon.excecao(m);
    assert.equal(m.blending, CustomBlending);
    assert.deepEqual([m.blendSrc, m.blendDst], [SrcAlphaFactor, OneMinusSrcAlphaFactor]);
    assert.deepEqual([m.blendSrcAlpha, m.blendDstAlpha], [ZeroFactor, OneMinusSrcAlphaFactor]);
  });

  teste('excecao num opaco: alfa 0 depois do opaque_fragment, num programa à parte', () => {
    const m = toon.materialAnime({ borda: '#ffffff' });
    toon.excecao(m);
    const shader = { fragmentShader: 'a\n#include <common>\n#include <opaque_fragment>\nb', uniforms: {} };
    m.onBeforeCompile(shader, null);
    assert.match(shader.fragmentShader, /#include <opaque_fragment>\s*gl_FragColor\.a = 0\.0;/);
    assert.ok(m.customProgramCacheKey().endsWith('-excecao'));
  });

  teste('materialAnime em modo arte com recorte: o mapa fica só pelo alfa, e a cor é o cinza', () => {
    const mapa = new three.Texture();
    const m = toon.materialAnime({ borda: '#ffffff', arte: true, mapa, recorte: 0.5 });
    assert.equal(m.map, mapa);
    assert.equal(m.alphaTest, 0.5);
    assert.equal(m.color.getHexString(), toon.CINZA_ARTE.slice(1));
    const shader = { fragmentShader: '#include <common>\n#include <map_fragment>\n#include <opaque_fragment>', uniforms: {} };
    m.onBeforeCompile(shader, null);
    assert.ok(!shader.fragmentShader.includes('#include <map_fragment>'), 'o mapa ainda tinge a cor');
    assert.match(shader.fragmentShader, /diffuseColor\.a \*= texture2D\( map, vMapUv \)\.a;/);
  });

  teste('materialAnime em modo arte: o cinza neutro no lugar da cor e sem mapa', () => {
    const m = toon.materialAnime({ borda: '#ffffff', arte: true, cor: '#ff0000', mapa: new three.Texture() });
    assert.equal(m.color.getHexString(), toon.CINZA_ARTE.slice(1));
    assert.equal(m.map, null);
  });
});

await secao('camera', async (teste) => {
  const { PAISAGEM, RETRATO, enquadrar, retrato } = await carregar('src/banner/camera.ts');

  teste('retrato: 1 em pé, 0 deitado, metade no quadrado', () => {
    assert.equal(retrato(9 / 16), 1);
    assert.equal(retrato(0.3), 1);
    assert.equal(retrato(16 / 9), 0);
    assert.equal(retrato(3), 0);
    assert.ok(Math.abs(retrato(1) - 0.5) < 1e-9);
  });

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

await secao('olhar', async (teste) => {
  const { arfagem, fovDoOlhar, curvaOlhar, posicaoDoOlhar, subidaDoCeu, afastaColina, PAISAGEM, RETRATO } = await carregar('src/banner/camera.ts');
  // pouco mais de meio quadro: o horizonte começa logo abaixo da borda, e não um quadro inteiro abaixo
  const cheio = (25 * 0.6 * Math.PI) / 180;

  teste('olhando o horizonte, a câmera não gira', () => assert.equal(arfagem(25, 1), 0));
  teste('olhando o céu, gira 0,6 de quadro para cima', () => assert.ok(Math.abs(arfagem(25, 0) - cheio) < 1e-9));
  teste('a arfagem é direta no olhar: quem dá o ritmo é a curva', () => assert.ok(Math.abs(arfagem(25, 0.5) - cheio / 2) < 1e-9));
  teste('fora de 0..1 fica preso', () => assert.equal(arfagem(25, -1), arfagem(25, 0)));
  teste('o zoom abre olhando o céu e volta ao aprovado no horizonte', () => {
    assert.equal(fovDoOlhar(25, 1), 25);
    assert.ok(Math.abs(fovDoOlhar(25, 0) - 25 * 1.35) < 1e-9);
    assert.ok(fovDoOlhar(25, 0.5) > 25 && fovDoOlhar(25, 0.5) < 25 * 1.35);
  });
  teste('no horizonte, a câmera está na posição aprovada', () => {
    assert.deepEqual(posicaoDoOlhar(PAISAGEM, 1), PAISAGEM.posicao);
    assert.deepEqual(posicaoDoOlhar(RETRATO, 1), RETRATO.posicao);
  });
  teste('olhando o céu, ela está mais atrás e mais alta (o travelling)', () => {
    const [x, y, z] = posicaoDoOlhar(PAISAGEM, 0);
    const longe = (p) => Math.hypot(p[0] - PAISAGEM.alvo[0], p[2] - PAISAGEM.alvo[2]);
    assert.ok(Math.abs(longe([x, y, z]) - longe(PAISAGEM.posicao) - 7) < 1e-6, `${longe([x, y, z])}`);
    assert.ok(Math.abs(y - PAISAGEM.posicao[1] - 1.5) < 1e-9);
  });
  teste('o avanço vem atrás do giro: no meio do olhar, falta mais caminho que giro', () => {
    const falta = (o) => Math.hypot(...posicaoDoOlhar(PAISAGEM, o).map((v, i) => v - PAISAGEM.posicao[i]));
    assert.ok(falta(0.5) / falta(0) > arfagem(25, 0.5) / arfagem(25, 0));
  });
  teste('as colinas: no horizonte, cada faixa no lugar dela', () => {
    for (let i = 0; i < 3; i++) assert.equal(afastaColina(i, 1), 1);
  });
  teste('olhando o céu, cada faixa está mais longe, a de perto mais (entram em camadas, sem afundar)', () => {
    const [longe, meio, perto] = [0, 1, 2].map((i) => afastaColina(i, 0));
    assert.ok(perto > meio && meio > longe && longe > 1, `${longe} ${meio} ${perto}`);
  });
  teste('as colinas se aproximam junto com o avanço, e não com o giro', () => {
    const falta = (o) => (afastaColina(2, o) - 1) / (afastaColina(2, 0) - 1);
    assert.ok(Math.abs(falta(0.5) - 0.75) < 1e-9);
  });
  teste('a curva começa e termina devagar, e passa pelo meio', () => {
    assert.ok(Math.abs(curvaOlhar(0)) < 1e-12);
    assert.ok(Math.abs(curvaOlhar(1) - 1) < 1e-12);
    assert.ok(Math.abs(curvaOlhar(0.5) - 0.5) < 1e-9);
    assert.ok(curvaOlhar(0.1) < 0.03 && curvaOlhar(0.9) > 0.97);
    for (let k = 0; k < 1; k += 0.05) assert.ok(curvaOlhar(k + 0.05) >= curvaOlhar(k));
  });
  teste('o meio não dispara: a inclinação máxima fica abaixo de 1,6 (a cúbica chegava a 3)', () =>
    assert.ok((curvaOlhar(0.55) - curvaOlhar(0.45)) / 0.1 < 1.6));
  teste('o céu sobe com o olhar: nada no começo, 0,6 da tela no horizonte', () => {
    assert.equal(subidaDoCeu(25, 0), 0);
    assert.ok(Math.abs(subidaDoCeu(25, 1) - 0.6) < 1e-9);
    for (let o = 0; o < 1; o += 0.1) assert.ok(subidaDoCeu(25, o + 0.1) > subidaDoCeu(25, o));
  });
});

await secao('rodape', async (teste) => {
  const { fasesRodape } = await carregar('src/scene/fasesRodape.ts');
  const H = 800;
  teste('o buraco negro sai na primeira metade da entrada do rodapé', () => {
    assert.equal(fasesRodape(900, H).buraco, 1);
    assert.equal(fasesRodape(800, H).buraco, 1);
    assert.equal(fasesRodape(600, H).buraco, 0.5);
    assert.equal(fasesRodape(400, H).buraco, 0);
    assert.equal(fasesRodape(0, H).buraco, 0);
  });
  teste('o olhar desce com a rolagem, a partir de 70% da tela até o rodapé assentar', () => {
    assert.equal(fasesRodape(900, H).olhar, 0);
    assert.equal(fasesRodape(560, H).olhar, 0);
    assert.equal(fasesRodape(280, H).olhar, 0.5);
    assert.equal(fasesRodape(0, H).olhar, 1);
    assert.equal(fasesRodape(-50, H).olhar, 1);
  });
});

await secao('corte', async (teste) => {
  const { poses, foraDoQuadro, noMundo, ASPECTOS, OLHARES } = await carregar('src/banner/corte.ts');
  const ps = poses();
  const tri = (c, d = 0.3) => [[c[0] - d, c[1], c[2]], [c[0] + d, c[1], c[2]], [c[0], c[1] + d, c[2]]];

  teste('cada aspecto em 5 posições e 5 olhares', () => assert.equal(ps.length, ASPECTOS.length * 5 * OLHARES.length));
  teste('os aspectos vão do celular alto a uma janela baixa e larga (8:1), com 9/16 e 16/9 exatos', () => {
    assert.ok(ASPECTOS.includes(9 / 16) && ASPECTOS.includes(16 / 9));
    assert.ok(Math.min(...ASPECTOS) <= 0.43 && Math.max(...ASPECTOS) >= 8);
  });
  teste('o parallax não gira a câmera', () => {
    const base = ps[0];
    const mesma = ps.filter((q) => q.aspecto === base.aspecto && q.olhar === base.olhar);
    assert.equal(mesma.length, 5);
    for (const p of mesma) assert.deepEqual(p.direcao, base.direcao);
  });
  teste('o meio do carro fica', () => assert.equal(foraDoQuadro(tri([0, 1, 0]), ps), false));
  teste('atrás da câmera sai', () => assert.equal(foraDoQuadro(tri([6.5, 1.5, 40]), ps), true));
  teste('longe à direita, fora de todo quadro, sai', () => assert.equal(foraDoQuadro(tri([60, 1, -7]), ps), true));
  teste('o que atravessa o quadro fica, mesmo com os vértices fora', () =>
    assert.equal(foraDoQuadro([[-200, 1, -5], [200, 1, -5], [0, 1, 600]], ps), false));
  teste('ultralargo vê mais de lado', () => {
    // no mesmo olhar (o final): olhando o céu, o zoom aberto também alarga a paisagem
    const largo = ps.filter((p) => p.aspecto === 3.6 && p.olhar === 1);
    const paisagem = ps.filter((p) => p.aspecto === 16 / 9 && p.olhar === 1);
    const borda = tri([-40, 2, -20]);
    assert.equal(foraDoQuadro(borda, largo), false);
    assert.equal(foraDoQuadro(borda, paisagem), true);
  });
  teste('pose intermediária', () => {
    const meio = ps.filter((p) => p.aspecto > 1 && p.aspecto < 1.3);
    assert.ok(meio.length > 0);
    assert.equal(foraDoQuadro(tri([0.2, 2.7, 0]), meio), false);
  });
  teste('olhando o céu, o que está bem acima do carro aparece', () => {
    const ceu = ps.filter((p) => p.olhar === 0 && p.aspecto === 16 / 9);
    const reto = ps.filter((p) => p.olhar === 1 && p.aspecto === 16 / 9);
    const alto = tri([0, 9, 0]);
    assert.equal(foraDoQuadro(alto, ceu), false);
    assert.equal(foraDoQuadro(alto, reto), true);
  });
  teste('noMundo gira como rotation.y', () => {
    const [x, , z] = noMundo([1, 0, 0], { posicao: [0, 0, 0], giro: -Math.PI / 2 });
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(z - 1) < 1e-9, `${x}, ${z}`);
  });
});

await secao('deserto', async (teste) => {
  const { PECAS, PERTO, ORCAMENTO_DESERTO, espalhar, noPatio } = await carregar('src/banner/deserto.ts');
  const { PALCO } = await carregar('src/banner/camera.ts');
  const { readdirSync } = await import('node:fs');
  /** sempre a mesma sequência, para o teste não depender da sorte */
  const acaso = () => {
    let a = 7;
    return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
  };
  const ids = Object.keys(PECAS);

  teste('cada peça entra com o número de cópias, fora da pista, do pátio e do carro', () => {
    for (const id of ids) {
      const p = espalhar(id, acaso());
      assert.equal(p.length, PECAS[id].copias, id);
      for (const { x, z } of p) {
        assert.ok(z < PALCO.estrada.longe, `${id} na pista (z ${z.toFixed(1)})`);
        assert.ok(!noPatio(x, z), `${id} no pátio`);
        assert.ok(Math.hypot(x, z) > 3.5, `${id} colado no carro`);
      }
    }
  });

  teste('plantas e pedras ficam perto (até PERTO), menos as versões de longe; o crânio é uma peça só', () => {
    for (const id of ids.filter((i) => (i.startsWith('planta-') || i.startsWith('pedra-')) && !i.endsWith('-longe'))) {
      for (const { x, z } of espalhar(id, acaso())) assert.ok(Math.hypot(x, z) <= PERTO, id);
    }
    assert.equal(PECAS.cranio.copias, 1);
  });

  teste('o cacto encara a câmera: o +Z dele aponta para ela, com no máximo 0,45 rad de desvio', () => {
    const { PAISAGEM } = { PAISAGEM: [6.5, 1.5, 14.5] };
    for (const { x, z, giro } of espalhar('cacto-barril', acaso())) {
      const alvo = Math.atan2(PAISAGEM[0] - x, PAISAGEM[2] - z);
      const desvio = Math.atan2(Math.sin(giro - alvo), Math.cos(giro - alvo));
      assert.ok(Math.abs(desvio) <= 0.45 + 1e-9, `desvio ${desvio.toFixed(2)}`);
    }
  });

  teste('cada cópia tem a sua inclinação, dentro do máximo da peça; as pedras deitam mais que as plantas', () => {
    for (const id of ids) {
      const p = espalhar(id, acaso());
      for (const { inclina } of p) {
        assert.ok(inclina.every((a) => Math.abs(a) <= PECAS[id].inclina + 1e-9), `${id} inclinada demais`);
      }
      if (p.length > 2 && PECAS[id].inclina > 0) assert.ok(new Set(p.map((c) => c.inclina[0].toFixed(3))).size > 1, `${id} sem variação`);
    }
    assert.ok(PECAS['pedra-media'].inclina > PECAS['planta-cholla'].inclina);
  });

  teste('cada cacto tem a sua proporção: alturas e larguras sorteadas à parte; o resto não deforma', () => {
    for (const id of ['cacto-barril', 'cacto-longe']) {
      const p = espalhar(id, acaso());
      const razoes = p.map(({ proporcao: [x, y] }) => y / x);
      assert.ok(Math.max(...razoes) / Math.min(...razoes) > 1.2, `${id}: proporções iguais`);
      for (const { proporcao } of p) assert.ok(proporcao.every((v) => v >= 0.6 && v <= 1.5), `${id}: ${proporcao}`);
    }
    for (const { proporcao } of espalhar('pedra-media', acaso())) assert.deepEqual(proporcao, [1, 1, 1]);
  });

  teste('as faixas de tamanho são largas: a maior cópia pode ter o dobro da menor (o crânio é único)', () => {
    for (const id of ids.filter((i) => i !== 'cranio')) {
      const [a, b] = PECAS[id].escala;
      assert.ok(b / a >= 1.7, `${id}: ${a} a ${b}`);
    }
  });

  teste('as peças cabem no orçamento de triângulos do deserto', () => {
    const soma = ids.reduce((n, id) => n + PECAS[id].copias * PECAS[id].triangulos, 0);
    assert.ok(soma <= ORCAMENTO_DESERTO, `${soma} de ${ORCAMENTO_DESERTO}`);
    assert.ok(ORCAMENTO_DESERTO <= 29000);
  });

  teste('as peças são os contratos de peça do deserto, nem um a mais nem a menos', () => {
    const contratos = readdirSync('scripts/banner/contratos')
      .map((f) => f.replace('.json', ''))
      .filter((f) => /^(planta|pedra|cacto|cranio)/.test(f));
    assert.deepEqual([...ids].sort(), contratos.sort());
  });
});

await secao('contrato', async (teste) => {
  const { validarContrato, fatiaDe, nomeValido } = await import('./banner/contrato.mjs');

  const carro = () => ({
    id: 'carro-de-teste',
    tipo: 'carro',
    origem: 'assets-src/carro-de-teste/scene.gltf',
    modo: 'fatias',
    mapa: { porMaterial: { Body: 'pintura', Glass: 'vidro' }, porMalha: { Wheel_FL: 'roda' } },
    remover: ['Plane'],
    ajuste: { rotacao: [0, 90, 0], comprimento: 4.29 },
    ancoras: {
      encosto: [0.8, 0.7, 1.2],
      farol_e: [0.6, 0.6, 2.1],
      farol_d: [-0.6, 0.6, 2.1],
      lanterna_e: [0.6, 0.7, -2.1],
      lanterna_d: [-0.6, 0.7, -2.1],
    },
    pintura: '#efe9da',
    credito: { titulo: 'Carro', autor: 'Alguém', url: 'https://sketchfab.com/x', licenca: 'CC-BY-4.0' },
    orcamento: { triangulos: 60000, bytes: 1500000, primitivas: 8 },
  });

  teste('um contrato válido de carro não tem erro', () => assert.deepEqual(validarContrato(carro()), []));

  teste('carro sem a âncora encosto', () => {
    const c = carro();
    delete c.ancoras.encosto;
    assert.ok(validarContrato(c).some((e) => e.includes('encosto')));
  });

  teste('fatia que não existe', () => {
    const c = carro();
    c.mapa.porMaterial.Trim = 'chrome';
    assert.ok(validarContrato(c).some((e) => e.includes('chrome')));
  });

  teste('comprimento tem que ser positivo', () => {
    for (const v of [0, -1, undefined]) {
      const c = carro();
      c.ajuste.comprimento = v;
      assert.ok(validarContrato(c).some((e) => e.includes('comprimento')), `${v}`);
    }
  });

  teste('crédito incompleto', () => {
    const c = carro();
    delete c.credito.autor;
    assert.ok(validarContrato(c).some((e) => e.includes('autor')));
  });

  teste('cenário não precisa das âncoras do carro', () => {
    const c = { ...carro(), tipo: 'cenario', ancoras: {} };
    assert.deepEqual(validarContrato(c), []);
  });

  teste('modo cor não precisa de mapa', () => {
    const c = { ...carro(), tipo: 'cenario', modo: 'cor', ancoras: {} };
    delete c.mapa;
    assert.deepEqual(validarContrato(c), []);
  });

  teste('cores e detalhe: só cor em #rrggbb', () => {
    const c = { ...carro(), cores: { Body: '#dd1d21' }, detalhe: '#0a5cff' };
    assert.deepEqual(validarContrato(c), []);
    assert.ok(validarContrato({ ...c, cores: { Body: 'vermelho' } }).some((e) => e.includes('cores.Body')));
    assert.ok(validarContrato({ ...c, detalhe: 'azul' }).some((e) => e.includes('detalhe')));
    assert.deepEqual(validarContrato({ ...c, cores: { Laje: { corte: 0, abaixo: '#ffffff', acima: '#000000' } } }), []);
    assert.ok(validarContrato({ ...c, cores: { Laje: { corte: 0, abaixo: '#ffffff' } } }).some((e) => e.includes('cores.Laje')));
  });

  const personagem = () => ({
    id: 'lucas',
    tipo: 'personagem',
    origem: 'assets-src/lucas/lucas.vrm',
    modo: 'textura',
    mapa: { porMaterial: { Pele: 'textura' } },
    ajuste: { altura: 1.63 },
    pose: { rightUpperLeg: [-20, 0, 0] },
    ancoras: { copo: { osso: 'rightHand', deslocamento: [0, 0.05, 0.08] } },
    credito: { titulo: 'Lucas', autor: 'Lucas Spiazzi', url: 'https://luuspz.dev', licenca: 'todos os direitos' },
    orcamento: { triangulos: 10000, bytes: 500000, primitivas: 5 },
  });

  teste('um contrato válido de personagem não tem erro', () => assert.deepEqual(validarContrato(personagem()), []));

  teste('personagem mede pela altura, e não pelo comprimento', () => {
    const c = personagem();
    c.ajuste = { comprimento: 4 };
    assert.ok(validarContrato(c).some((e) => e.includes('ajuste.altura')));
  });

  teste('pose: três ângulos por osso', () => {
    const c = personagem();
    c.pose.rightUpperLeg = [1, 2];
    assert.ok(validarContrato(c).some((e) => e.includes('pose.rightUpperLeg')));
  });

  teste('âncora de osso: só em personagem, e com osso e deslocamento', () => {
    const c = personagem();
    c.ancoras.copo = { osso: 'rightHand' };
    assert.ok(validarContrato(c).some((e) => e.includes('ancoras.copo')));
    const k = carro();
    k.ancoras.copo = { osso: 'rightHand', deslocamento: [0, 0, 0] };
    assert.ok(validarContrato(k).some((e) => e.includes('ancoras.copo')));
  });

  teste('fatiaDe: porMalha vale mais que porMaterial, e sem mapa é null', () => {
    const c = carro();
    assert.equal(fatiaDe(c, { material: 'Body', malha: 'Wheel_FL' }), 'roda');
    assert.equal(fatiaDe(c, { material: 'Body', malha: 'Door' }), 'pintura');
    assert.equal(fatiaDe(c, { material: 'Sem', malha: 'Mapa' }), null);
  });

  teste('nomeValido: as fatias de carro, textura_<n> / neon_<n>, e cor / aceso', () => {
    for (const n of ['pintura', 'lanterna', 'textura_0', 'neon_12', 'cor', 'esmalte', 'aceso']) assert.ok(nomeValido(n), n);
    for (const n of ['chrome', 'textura', 'neon', 'textura_a', 'Material.001']) assert.ok(!nomeValido(n), n);
  });
});

await secao('pipeline', async (teste) => {
  const { processar, criarIO } = await import('./banner-modelos.mjs');
  const { Document } = await import('@gltf-transform/core');
  const { getBounds } = await import('@gltf-transform/functions');
  const { default: sharp } = await import('sharp');
  const { nomeValido } = await import('./banner/contrato.mjs');

  const png = (cor) => sharp({ create: { width: 4, height: 4, channels: 3, background: cor } }).png().toBuffer();

  /** uma caixa de lados `l` (x, y, z) centrada em `c`, num nó e numa malha chamados `nome` */
  function caixa(doc, nome, material, l, c) {
    const pos = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) pos.push(x, y, z);
    const p = new Float32Array(pos.map((v, i) => (v * l[i % 3]) / 2 + c[i % 3]));
    const n = new Float32Array(pos.map((v) => v / Math.sqrt(3)));
    const uv = new Float32Array(pos.filter((_, i) => i % 3 !== 2).map((v) => (v + 1) / 2));
    const idx = new Uint16Array([0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]);
    const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
    const prim = doc
      .createPrimitive()
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(p).setBuffer(buffer))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(n).setBuffer(buffer))
      .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uv).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(buffer))
      .setMaterial(material);
    const no = doc.createNode(nome).setMesh(doc.createMesh(nome).addPrimitive(prim));
    (doc.getRoot().listScenes()[0] ?? doc.createScene()).addChild(no);
    return no;
  }

  /** um "carro" de 5 de comprimento em X, que a rotação de 90° leva para Z, com um plano a remover */
  function carroSintetico() {
    const doc = new Document();
    const lataria = doc.createMaterial('Body');
    const vidro = doc.createMaterial('Glass');
    caixa(doc, 'Corpo', lataria, [5, 1, 2], [3, 4, 0]);
    caixa(doc, 'Corpo2', lataria, [1, 0.5, 2], [3, 5, 0]);
    caixa(doc, 'Janela', vidro, [2, 0.5, 1.8], [3, 5, 0]);
    caixa(doc, 'Roda', lataria, [0.6, 0.6, 0.2], [1.5, 3.5, 1]);
    caixa(doc, 'Plane', lataria, [40, 0.1, 40], [0, 3, 0]);
    return doc;
  }
  const contratoCarro = () => ({
    id: 'sintetico',
    tipo: 'carro',
    origem: '-',
    modo: 'fatias',
    mapa: { porMaterial: { Body: 'pintura', Glass: 'vidro' }, porMalha: { Roda: 'roda' } },
    remover: ['Plane'],
    ajuste: { rotacao: [0, -90, 0], comprimento: 4.3 },
    ancoras: {
      encosto: [0.8, 0.7, 1.2],
      farol_e: [0.6, 0.6, 2.1],
      farol_d: [-0.6, 0.6, 2.1],
      lanterna_e: [0.6, 0.7, -2.1],
      lanterna_d: [-0.6, 0.7, -2.1],
    },
    pintura: '#efe9da',
    credito: { titulo: 'Sintético', autor: 'check', url: 'https://example.com', licenca: 'CC-BY-4.0' },
    orcamento: { triangulos: 1000, bytes: 100000, primitivas: 3 },
  });

  /** grava e lê de volta: o que os testes medem é o `.glb` que a cena vai carregar */
  async function idaEVolta(doc) {
    const io = await criarIO();
    const bytes = await io.writeBinary(doc);
    return { bytes, doc: await io.readBinary(bytes) };
  }

  teste('carro em fatias: materiais, medida, chão, âncoras e extras', async () => {
    const c = contratoCarro();
    const { doc } = await idaEVolta(await processar(carroSintetico(), c));
    const raiz = doc.getRoot();

    const materiais = raiz.listMaterials().map((m) => m.getName()).sort();
    assert.deepEqual(materiais, ['pintura', 'roda', 'vidro']);
    assert.ok(materiais.every(nomeValido));

    const prims = raiz.listMeshes().flatMap((m) => m.listPrimitives());
    assert.equal(prims.length, 3, 'uma primitiva por fatia');
    assert.ok(prims.every((p) => !p.getAttribute('TEXCOORD_0')), 'fatia sem textura não leva UV');

    const { min, max } = getBounds(raiz.listScenes()[0]);
    assert.ok(Math.abs(max[2] - min[2] - 4.3) < 0.05, `comprimento em z: ${max[2] - min[2]}`);
    assert.ok(Math.abs(min[1]) < 0.02, `chão: ${min[1]}`);
    assert.ok(Math.abs(max[0] + min[0]) < 0.05 && Math.abs(max[2] + min[2]) < 0.05, 'centrado em x e z');

    for (const [nome, ponto] of Object.entries(c.ancoras)) {
      const no = raiz.listNodes().find((n) => n.getName() === `ancora_${nome}`);
      assert.ok(no, `falta ancora_${nome}`);
      assert.deepEqual(no.getTranslation().map((v) => Math.round(v * 100) / 100), ponto);
    }
    assert.deepEqual(raiz.getAsset().extras, { pintura: c.pintura, credito: c.credito });
  });

  teste('remover aceita prefixo com * e nome de material', async () => {
    const c = contratoCarro();
    c.remover = ['Pla*', 'Glass'];
    delete c.mapa.porMaterial.Glass;
    const doc = await processar(carroSintetico(), c);
    assert.deepEqual(doc.getRoot().listMaterials().map((m) => m.getName()).sort(), ['pintura', 'roda']);
    const { min, max } = getBounds(doc.getRoot().listScenes()[0]);
    assert.ok(Math.abs(max[2] - min[2] - 4.3) < 0.05, `comprimento em z: ${max[2] - min[2]}`);
  });

  teste('caminhosDeFora: só o que sai da pasta do modelo', async () => {
    const { caminhosDeFora } = await import('./banner-modelos.mjs');
    const gltf = {
      buffers: [{ uri: 'scene.bin' }, { uri: '../../.ssh/id_rsa' }, { uri: 'data:application/octet-stream;base64,AA==' }],
      images: [{ uri: 'textures/a.png' }, { uri: '/etc/passwd' }, { uri: 'file:///etc/hosts' }, { uri: 'textures/%2e%2e/x.png' }, {}],
    };
    assert.deepEqual(caminhosDeFora(gltf), ['../../.ssh/id_rsa', '/etc/passwd', 'file:///etc/hosts', 'textures/%2e%2e/x.png']);
    // a leitura decodifica o caminho antes de abrir: o absoluto escondido em %2F também sai da pasta
    assert.deepEqual(caminhosDeFora({ images: [{ uri: '%2FUsers%2Falguem%2Fprivado.png' }, { uri: 'C%3A%5Cx.png' }] }).length, 2);
  });

  teste('uma malha dividida por dois nós: a cor não se perde e o orçamento conta as duas', async () => {
    const montar = () => {
      const doc = new Document();
      const vermelho = doc.createMaterial('Parede').setBaseColorFactor([1, 0, 0, 1]);
      const a = caixa(doc, 'Coluna', vermelho, [1, 4, 1], [0, 2, 0]);
      doc.getRoot().listScenes()[0].addChild(doc.createNode('Coluna2').setMesh(a.getMesh()).setTranslation([5, 0, 0]));
      return doc;
    };
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'cor', remover: [], ajuste: { comprimento: 1 }, ancoras: {}, pintura: undefined };
    delete c.mapa;
    c.orcamento = { triangulos: 1000, bytes: 100000, primitivas: 2 };
    const pronto = await processar(montar(), c);
    const cor = pronto.getRoot().listMeshes().flatMap((m) => m.listPrimitives())[0].getAttribute('COLOR_0');
    for (let i = 0; i < cor.getCount(); i++) assert.deepEqual(cor.getElement(i, []).slice(0, 3), [1, 0, 0]);
    // 12 triângulos na malha, 24 na cena: um teto de 20 tem que recusar
    await assert.rejects(processar(montar(), { ...c, orcamento: { triangulos: 20, bytes: 100000, primitivas: 2 } }), /triângulos/);
  });

  teste('palco: o que fica fora de todo quadro sai do .glb', async () => {
    // simétrico: escala 1 e centro no lugar. No mundo (PALCO.posto soma 8,9 e −7), a caixa da esquerda
    // fica à vista na janela ultralarga, e a da direita, atrás da câmera
    const montar = () => {
      const doc = new Document();
      const cinza = doc.createMaterial('Cinza').setBaseColorFactor([0.5, 0.5, 0.5, 1]);
      caixa(doc, 'Perto', cinza, [1, 1, 1], [-30, 0.5, 0]);
      caixa(doc, 'Longe', cinza, [1, 1, 1], [30, 0.5, 0]);
      return doc;
    };
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'cor', remover: [], ajuste: { comprimento: 1 }, ancoras: {}, pintura: undefined };
    delete c.mapa;
    c.orcamento = { triangulos: 1000, bytes: 100000, primitivas: 2 };
    const tris = (doc) =>
      doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, q) => n + q.getIndices().getCount() / 3, 0);
    const { doc: inteiro } = await idaEVolta(await processar(montar(), c));
    const { doc: cortado } = await idaEVolta(await processar(montar(), { ...c, palco: 'posto' }));
    assert.equal(tris(inteiro), 24);
    assert.equal(tris(cortado), 12);
  });

  teste('palco só aceita carro ou posto', async () => {
    const { validarContrato } = await import('./banner/contrato.mjs');
    assert.deepEqual(validarContrato({ ...contratoCarro(), palco: 'carro' }), []);
    assert.ok(validarContrato({ ...contratoCarro(), palco: 'lua' }).some((e) => e.includes('palco')));
  });

  teste('a fatia herda as duas faces do material de origem', async () => {
    const doc = carroSintetico();
    doc.getRoot().listMaterials().find((m) => m.getName() === 'Glass').setDoubleSided(true);
    const pronto = await processar(doc, contratoCarro());
    const lados = Object.fromEntries(pronto.getRoot().listMaterials().map((m) => [m.getName(), m.getDoubleSided()]));
    assert.deepEqual(lados, { pintura: false, vidro: true, roda: false });
  });

  teste('material sem mapa falha, com o nome dele', async () => {
    const c = contratoCarro();
    delete c.mapa.porMaterial.Glass;
    await assert.rejects(processar(carroSintetico(), c), /Glass/);
  });

  teste('passar do orçamento de primitivas falha', async () => {
    const c = contratoCarro();
    c.orcamento.primitivas = 2;
    await assert.rejects(processar(carroSintetico(), c), /primitivas/);
  });

  teste('acima do orçamento de triângulos, simplifica o que não é pintura nem vidro', async () => {
    // duas chapas de 20×20 quadrados (800 triângulos cada, que a simplificação reduz sem erro):
    // uma na pintura e uma numa fatia qualquer
    const doc = carroSintetico();
    const n = 20;
    const p = [];
    const nor = [];
    const idx = [];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) p.push(1 + (4 * i) / n, 4.6, -0.9 + (1.8 * j) / n) && nor.push(0, 1, 0);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const a = i * (n + 1) + j;
        idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
      }
    }
    const buffer = doc.getRoot().listBuffers()[0];
    const chapa = (nome, material, y) => {
      const pos = new Float32Array(p.map((v, k) => (k % 3 === 1 ? y : v)));
      const prim = doc
        .createPrimitive()
        .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buffer))
        .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(new Float32Array(nor)).setBuffer(buffer))
        .setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buffer))
        .setMaterial(material);
      doc.getRoot().listScenes()[0].addChild(doc.createNode(nome).setMesh(doc.createMesh(nome).addPrimitive(prim)));
    };
    chapa('Capo', doc.getRoot().listMaterials().find((m) => m.getName() === 'Body'), 4.6);
    chapa('Calota', doc.createMaterial('Aro'), 4.8);

    const c = contratoCarro();
    c.mapa.porMaterial.Aro = 'roda';
    c.orcamento.triangulos = 1000;
    const pronto = await processar(doc, c);
    const porFatia = Object.fromEntries(
      pronto.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).map((q) => [q.getMaterial().getName(), q.getIndices().getCount() / 3]),
    );
    const tris = Object.values(porFatia).reduce((a, b) => a + b, 0);
    assert.ok(tris <= 1000, `${tris} triângulos`);
    // a lataria e o vidro fazem a silhueta: quem paga o corte é o resto
    assert.equal(porFatia.pintura, 824, 'a pintura foi simplificada');
    assert.equal(porFatia.vidro, 12, 'o vidro foi simplificado');
  });

  teste('se só a pintura já passa do orçamento, falha', async () => {
    const c = contratoCarro();
    c.orcamento.triangulos = 20;
    await assert.rejects(processar(carroSintetico(), c), /triângulos/);
  });

  teste('modo cor: a cor de cada material vai para o vértice, e os emissivos para aceso', async () => {
    const doc = new Document();
    const vermelho = doc.createMaterial('Parede').setBaseColorFactor([1, 0, 0, 1]);
    const azul = doc.createMaterial('Teto').setBaseColorFactor([0, 0, 1, 1]);
    const tubo = doc.createMaterial('Tubo').setEmissiveFactor([1, 0.2, 1]);
    caixa(doc, 'Casa', vermelho, [8, 4, 12], [0, 2, 0]);
    caixa(doc, 'Laje', azul, [9, 0.3, 13], [0, 4.2, 0]);
    caixa(doc, 'Neon', tubo, [9, 0.1, 0.1], [0, 4.5, 6]);
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'cor', remover: [], ajuste: { comprimento: 13 }, ancoras: {}, pintura: undefined };
    delete c.mapa;
    c.orcamento = { triangulos: 1000, bytes: 100000, primitivas: 2 };
    const { doc: pronto } = await idaEVolta(await processar(doc, c));
    const prims = pronto.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
    const porNome = Object.fromEntries(prims.map((q) => [q.getMaterial().getName(), q]));
    assert.deepEqual(Object.keys(porNome).sort(), ['aceso', 'cor']);
    const cores = (q) => {
      const a = q.getAttribute('COLOR_0');
      const vistas = new Set();
      for (let i = 0; i < a.getCount(); i++) vistas.add(a.getElement(i, []).slice(0, 3).map((v) => Math.round(v * 10) / 10).join(','));
      return [...vistas].sort();
    };
    assert.deepEqual(cores(porNome.cor), ['0,0,1', '1,0,0']);
    assert.deepEqual(cores(porNome.aceso), ['1,0.2,1']);
  });

  teste('modo cor: `cores` troca a cor de um material, apagado ou aceso', async () => {
    const doc = new Document();
    caixa(doc, 'Casa', doc.createMaterial('Parede').setBaseColorFactor([1, 0, 0, 1]), [8, 4, 12], [0, 2, 0]);
    caixa(doc, 'Neon', doc.createMaterial('Tubo').setEmissiveFactor([1, 0.2, 1]), [9, 0.1, 0.1], [0, 4.5, 6]);
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'cor', remover: [], ajuste: { comprimento: 13 }, ancoras: {}, pintura: undefined };
    delete c.mapa;
    c.cores = { Parede: '#ffff00', Tubo: '#00ff00' };
    const { doc: pronto } = await idaEVolta(await processar(doc, c));
    const cor = (nome) => {
      const q = pronto.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).find((x) => x.getMaterial().getName() === nome);
      return q.getAttribute('COLOR_0').getElement(0, []).slice(0, 3).map((v) => Math.round(v * 10) / 10);
    };
    assert.deepEqual(cor('cor'), [1, 1, 0]);
    assert.deepEqual(cor('aceso'), [0, 1, 0]);
  });

  teste('modo cor: `cores` por nó vale mais que por material, e corta a cor pela altura', async () => {
    const doc = new Document();
    const parede = doc.createMaterial('Parede').setBaseColorFactor([1, 0, 0, 1]);
    caixa(doc, 'Casa', parede, [8, 4, 12], [0, 2, 0]);
    caixa(doc, 'Laje', parede, [9, 2, 13], [0, 5, 0]);
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'cor', remover: [], ajuste: { comprimento: 13 }, ancoras: {}, pintura: undefined };
    delete c.mapa;
    c.cores = { Parede: '#ffffff', Laje: { corte: 5, abaixo: '#ffff00', acima: '#0000ff' } };
    const { doc: pronto } = await idaEVolta(await processar(doc, c));
    const q = pronto.getRoot().listMeshes().flatMap((m) => m.listPrimitives())[0];
    const vistas = new Set();
    const a = q.getAttribute('COLOR_0');
    for (let i = 0; i < a.getCount(); i++) vistas.add(a.getElement(i, []).slice(0, 3).map((v) => Math.round(v)).join(''));
    assert.deepEqual([...vistas].sort(), ['001', '110', '111']);
  });

  teste('detalhe: a fatia dos frisos, com a cor nos extras', async () => {
    const c = contratoCarro();
    c.mapa.porMalha.Corpo2 = 'detalhe';
    c.detalhe = '#1463ff';
    c.orcamento.primitivas = 4;
    const { doc } = await idaEVolta(await processar(carroSintetico(), c));
    assert.ok(doc.getRoot().listMaterials().some((m) => m.getName() === 'detalhe'));
    assert.equal(doc.getRoot().getAsset().extras.detalhe, '#1463ff');
  });

  teste('textura: uma fatia por estado visual; BLEND vira corte em 0,5, e o fator de cor vem junto', async () => {
    const doc = new Document();
    const atlas = doc.createTexture('atlas').setImage(await png('#884422')).setMimeType('image/png');
    const pele = doc.createMaterial('Pele').setBaseColorTexture(atlas);
    const cilio = doc.createMaterial('Cilio').setBaseColorTexture(atlas).setAlphaMode('BLEND').setBaseColorFactor([0.5, 0.5, 0.5, 1]);
    const cabelo = doc.createMaterial('Cabelo').setBaseColorTexture(atlas).setAlphaMode('MASK').setAlphaCutoff(0.5).setBaseColorFactor([0.5, 0.5, 0.5, 1]);
    caixa(doc, 'Rosto', pele, [1, 1, 1], [0, 0, 0]);
    caixa(doc, 'Olho', cilio, [1, 1, 1], [2, 0, 0]);
    caixa(doc, 'Topo', cabelo, [1, 1, 1], [4, 0, 0]);
    const c = {
      ...contratoCarro(),
      tipo: 'cenario',
      modo: 'textura',
      mapa: { porMaterial: { Pele: 'textura', Cilio: 'textura', Cabelo: 'textura' } },
      remover: [],
      ajuste: { comprimento: 5 },
      ancoras: {},
      pintura: undefined,
      orcamento: { triangulos: 1000, bytes: 100000, primitivas: 3 },
    };
    const { doc: pronto } = await idaEVolta(await processar(doc, c));
    const materiais = pronto.getRoot().listMaterials();
    // a pele é opaca; o cílio (BLEND, que vira corte) e o cabelo (corte em 0,5) têm o mesmo estado
    assert.equal(materiais.length, 2);
    const corte = materiais.find((m) => m.getAlphaMode() === 'MASK');
    assert.equal(corte.getAlphaCutoff(), 0.5);
    assert.deepEqual(corte.getBaseColorFactor().map((v) => Math.round(v * 10) / 10), [0.5, 0.5, 0.5, 1]);
    assert.equal(materiais.find((m) => m !== corte).getAlphaMode(), 'OPAQUE');
  });

  teste('textura: um material specular-glossiness vira textura com o mapa difuso', async () => {
    const { KHRMaterialsPBRSpecularGlossiness } = await import('@gltf-transform/extensions');
    const doc = new Document();
    const difuso = doc.createTexture('difuso').setImage(await png('#884422')).setMimeType('image/png');
    const sg = doc.createExtension(KHRMaterialsPBRSpecularGlossiness).createPBRSpecularGlossiness().setDiffuseTexture(difuso);
    const cacto = doc.createMaterial('Cacto').setExtension('KHR_materials_pbrSpecularGlossiness', sg);
    caixa(doc, 'Cacto', cacto, [1, 1, 1], [0, 0, 0]);
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'textura', mapa: { porMaterial: { Cacto: 'textura' } }, remover: [], ajuste: { comprimento: 1 }, ancoras: {}, pintura: undefined };
    const pronto = await processar(doc, c);
    const m = pronto.getRoot().listMaterials().find((x) => x.getName() === 'textura_0');
    assert.ok(m?.getBaseColorTexture(), 'a fatia ficou sem o mapa difuso');
    assert.ok(pronto.getRoot().listMaterials().every((x) => !x.getExtension('KHR_materials_pbrSpecularGlossiness')));
    // a conversão pendura specular e ior nos materiais de origem: as texturas deles não podem ir junto
    assert.equal(pronto.getRoot().listTextures().length, 1, 'texturas órfãs da conversão');
    assert.deepEqual(pronto.getRoot().listExtensionsUsed().map((e) => e.extensionName).filter((n) => /specular|ior/.test(n)), []);
  });

  teste('textura: outra UV pedida dentro do KHR_texture_transform também é erro', async () => {
    const { KHRTextureTransform } = await import('@gltf-transform/extensions');
    const doc = new Document();
    const atlas = doc.createTexture('atlas').setImage(await png('#884422')).setMimeType('image/png');
    const pele = doc.createMaterial('Pele').setBaseColorTexture(atlas);
    pele.getBaseColorTextureInfo().setExtension('KHR_texture_transform', doc.createExtension(KHRTextureTransform).createTransform().setTexCoord(1));
    caixa(doc, 'Rosto', pele, [1, 1, 1], [0, 0, 0]);
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'textura', mapa: { porMaterial: { Pele: 'textura' } }, remover: [], ajuste: { comprimento: 1 }, ancoras: {}, pintura: undefined };
    await assert.rejects(processar(doc, c), /Pele/);
  });

  teste('textura: um KHR_texture_transform fora da identidade é erro, com o material', async () => {
    const { KHRTextureTransform } = await import('@gltf-transform/extensions');
    const doc = new Document();
    const atlas = doc.createTexture('atlas').setImage(await png('#884422')).setMimeType('image/png');
    const pele = doc.createMaterial('Pele').setBaseColorTexture(atlas);
    pele.getBaseColorTextureInfo().setExtension('KHR_texture_transform', doc.createExtension(KHRTextureTransform).createTransform().setScale([2, 2]));
    caixa(doc, 'Rosto', pele, [1, 1, 1], [0, 0, 0]);
    const c = { ...contratoCarro(), tipo: 'cenario', modo: 'textura', mapa: { porMaterial: { Pele: 'textura' } }, remover: [], ajuste: { comprimento: 1 }, ancoras: {}, pintura: undefined };
    await assert.rejects(processar(doc, c), /Pele.*KHR_texture_transform/s);
  });

  teste('textura e neon: um material por atlas de origem, com o mapa certo', async () => {
    const doc = new Document();
    const atlas = [await png('#884422'), await png('#224488')].map((img, i) =>
      doc.createTexture(`atlas${i}`).setImage(img).setMimeType('image/png'),
    );
    const parede = doc.createMaterial('Parede').setBaseColorTexture(atlas[0]).setNormalTexture(atlas[1]);
    const telhado = doc.createMaterial('Telhado').setBaseColorTexture(atlas[1]);
    const letreiro = doc.createMaterial('Letreiro').setBaseColorTexture(atlas[0]);
    caixa(doc, 'Casa', parede, [8, 4, 12], [0, 2, 0]);
    caixa(doc, 'Teto', telhado, [9, 0.3, 13], [0, 4.2, 0]);
    caixa(doc, 'Placa', letreiro, [2, 1, 0.2], [0, 5, 6]);
    const c = {
      ...contratoCarro(),
      tipo: 'cenario',
      modo: 'textura',
      mapa: { porMaterial: { Parede: 'textura', Telhado: 'textura', Letreiro: 'neon' } },
      remover: [],
      ajuste: { comprimento: 12 },
      ancoras: {},
      pintura: undefined,
      orcamento: { triangulos: 1000, bytes: 100000, primitivas: 3 },
    };
    const { doc: pronto } = await idaEVolta(await processar(doc, c));
    const materiais = pronto.getRoot().listMaterials();
    assert.deepEqual(materiais.map((m) => m.getName()).sort(), ['neon_0', 'textura_0', 'textura_1']);
    for (const m of materiais) {
      if (m.getName().startsWith('textura_')) assert.ok(m.getBaseColorTexture(), `${m.getName()} sem mapa de cor`);
      else assert.ok(m.getEmissiveTexture(), `${m.getName()} sem mapa emissivo`);
      assert.equal(m.getNormalTexture(), null, 'o mapa de normal sai');
    }
    assert.ok(pronto.getRoot().listTextures().every((t) => t.getMimeType() === 'image/webp'), 'texturas em WebP');
  });
});

await secao('personagem', async (teste) => {
  const { criarIO, lerVrm, assarPose, processar } = await import('./banner-modelos.mjs');
  const { Document } = await import('@gltf-transform/core');
  const { getBounds } = await import('@gltf-transform/functions');
  const { Matrix4 } = await import('three');
  const io = await criarIO();
  const redondo = (v) => Math.round(v * 1000) / 1000 + 0;

  /** o JSON cru de um VRM, com o que o VRoid põe de extensão (inclusive uma obrigatória) */
  async function vrm({ versao = '1.0', nomes = ['Hips', 'Spine'] } = {}) {
    const doc = new Document();
    const cena = doc.createScene();
    for (const nome of nomes) cena.addChild(doc.createNode(nome));
    doc.createMaterial('Pele');
    const bruto = await io.binaryToJSON(await io.writeBinary(doc));
    const { json } = bruto;
    json.extensions =
      versao === '1.0'
        ? { VRMC_vrm: { specVersion: '1.0', humanoid: { humanBones: { hips: { node: 0 }, spine: { node: 1 } } } }, VRMC_springBone: { specVersion: '1.0' } }
        : { VRM: { humanoid: { humanBones: [{ bone: 'hips', node: 0 }] } } };
    json.extensionsUsed = Object.keys(json.extensions);
    json.extensionsRequired = [json.extensionsUsed[0]];
    json.nodes[0].extensions = { VRMC_node_constraint: { specVersion: '1.0' } };
    json.materials[0].extensions = { VRMC_materials_mtoon: { specVersion: '1.0' } };
    return bruto;
  }

  teste('lerVrm: o mapa dos ossos pelo nome do nó, e as extensões do VRM saem antes da leitura', async () => {
    const { doc, ossos } = await lerVrm(io, await vrm());
    assert.deepEqual(ossos, { hips: 'Hips', spine: 'Spine' });
    assert.deepEqual(doc.getRoot().listNodes().map((n) => n.getName()), ['Hips', 'Spine']);
  });

  teste('lerVrm: VRM 0.x é recusado, dizendo o que fazer', async () => {
    await assert.rejects(lerVrm(io, await vrm({ versao: '0.x' })), /VRM 0\.x.*1\.0/s);
  });

  teste('lerVrm: um osso num nó de nome repetido é recusado', async () => {
    await assert.rejects(lerVrm(io, await vrm({ nomes: ['Hips', 'Hips'] })), /Hips/);
  });

  teste('lerVrm: um glTF sem VRM é recusado', async () => {
    const bruto = await vrm();
    delete bruto.json.extensions;
    bruto.json.extensionsUsed = bruto.json.extensionsRequired = [];
    await assert.rejects(lerVrm(io, bruto), /VRMC_vrm/);
  });

  teste('lerVrm: outra extensão obrigatória desconhecida continua sendo erro', async () => {
    const bruto = await vrm();
    bruto.json.extensionsUsed.push('EXT_desconhecida');
    bruto.json.extensionsRequired.push('EXT_desconhecida');
    await assert.rejects(lerVrm(io, bruto), /EXT_desconhecida/);
  });

  /**
   * Um braço de dois ossos: Braco na origem e Antebraco 1 m acima. A pele são quatro vértices (dois no
   * braço, a 0,5 m, e dois na ponta do antebraço, a 2 m), num nó deslocado para x = 5, que a pele de um
   * VRM não usa. O relógio é uma peça rígida, filha do antebraço.
   */
  function braco({ dividido = false, alvo = null, duasPeles = false, juntaComMalha = false, escalaPele = 1, pesoNo = null, ombroGirado = false } = {}) {
    const doc = new Document();
    const buffer = doc.createBuffer();
    const acc = (tipo, arr) => doc.createAccessor().setType(tipo).setArray(arr).setBuffer(buffer);
    const cena = doc.createScene();
    const ombro = doc.createNode('Braco');
    const cotovelo = doc.createNode('Antebraco').setTranslation([0, 1, 0]);
    // um ombro que nasce girado 90° em Y, como os ossos do VRoid nascem tortos
    if (ombroGirado) ombro.setRotation([0, Math.SQRT1_2, 0, Math.SQRT1_2]);
    ombro.addChild(cotovelo);
    cena.addChild(ombro);
    const material = doc.createMaterial('Pele');
    const indices = () => acc('SCALAR', new Uint16Array([0, 1, 2, 1, 3, 2]));

    const posicao = acc('VEC3', new Float32Array([0.1, 0.5, 0, -0.1, 0.5, 0, 0.1, 2, 0, -0.1, 2, 0]));
    const juntas = acc('VEC4', new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]));
    const pesos = acc('VEC4', new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]));
    const fazer = (p) =>
      doc
        .createPrimitive()
        .setAttribute('POSITION', p)
        .setAttribute('NORMAL', acc('VEC3', new Float32Array([1, 0, 0, -1, 0, 0, 1, 0, 0, -1, 0, 0])))
        .setAttribute('JOINTS_0', juntas)
        .setAttribute('WEIGHTS_0', pesos)
        .setIndices(indices())
        .setMaterial(material);
    const malha = doc.createMesh('Pele').addPrimitive(fazer(posicao));
    if (dividido) malha.addPrimitive(fazer(posicao));
    if (alvo !== null) {
      malha.listPrimitives()[0].addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', acc('VEC3', new Float32Array(12))));
      malha.setWeights([alvo]);
    }
    // o inverso de cada osso em repouso leva o vértice para o espaço dele
    const ibm = new Float32Array([ombro, cotovelo].flatMap((j) => new Matrix4().fromArray(j.getWorldMatrix()).invert().toArray()));
    const pele = doc.createSkin().addJoint(ombro).addJoint(cotovelo).setInverseBindMatrices(acc('MAT4', ibm));
    const no = doc.createNode('Pele').setMesh(malha).setSkin(pele).setTranslation([5, 0, 0]).setScale([escalaPele, escalaPele, escalaPele]);
    if (pesoNo !== null) no.setWeights([pesoNo]);
    cena.addChild(no);
    if (duasPeles) cena.addChild(doc.createNode('Pele2').setMesh(malha).setSkin(pele));

    const relogio = doc.createMesh('Relogio').addPrimitive(
      doc
        .createPrimitive()
        .setAttribute('POSITION', acc('VEC3', new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0.1, 0])))
        .setIndices(acc('SCALAR', new Uint16Array([0, 1, 2])))
        .setMaterial(material),
    );
    cotovelo.addChild(doc.createNode('Relogio').setMesh(relogio).setTranslation([0, 0.5, 0]));
    if (juntaComMalha) cotovelo.setMesh(relogio);
    return doc;
  }
  const ossos = { leftUpperArm: 'Braco', leftLowerArm: 'Antebraco' };
  const lista = (a) => Array.from({ length: a.getCount() }, (_, i) => a.getElement(i, []).map(redondo));
  const pele = (doc) => doc.getRoot().listMeshes().find((m) => m.getName() === 'Pele');

  teste('assarPose: o antebraço gira 90° em Z, e a pele e o relógio vão junto, em espaço de mundo', () => {
    const doc = braco();
    assarPose(doc, { id: 'braco', pose: { leftLowerArm: [0, 0, 90] }, ancoras: {} }, ossos);
    const prim = pele(doc).listPrimitives()[0];
    assert.deepEqual(lista(prim.getAttribute('POSITION')), [[0.1, 0.5, 0], [-0.1, 0.5, 0], [-1, 1.1, 0], [-1, 0.9, 0]]);
    assert.deepEqual(lista(prim.getAttribute('NORMAL')), [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]);
    assert.deepEqual(prim.listSemantics().sort(), ['NORMAL', 'POSITION']);
    const raiz = doc.getRoot();
    assert.equal(raiz.listSkins().length, 0);
    // saem os ossos; os nós com malha ficam na raiz da cena, com a transformação de mundo que tinham
    assert.deepEqual(raiz.listNodes().map((n) => n.getName()).sort(), ['Pele', 'Relogio']);
    const no = (nome) => raiz.listNodes().find((n) => n.getName() === nome);
    assert.deepEqual(no('Pele').getMatrix().map(redondo), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    assert.deepEqual(no('Relogio').getWorldTranslation().map(redondo), [-0.5, 1, 0]);
    for (const n of ['Pele', 'Relogio']) assert.equal(no(n).getParentNode(), null);
  });

  teste('assarPose: duas primitivas que dividem o acessor de posição não giram duas vezes', () => {
    const doc = braco({ dividido: true });
    assarPose(doc, { id: 'braco', pose: { leftLowerArm: [0, 0, 90] }, ancoras: {} }, ossos);
    const [a, b] = pele(doc).listPrimitives();
    assert.deepEqual(lista(b.getAttribute('POSITION'))[2], [-1, 1.1, 0]);
    assert.deepEqual(lista(a.getAttribute('POSITION')), lista(b.getAttribute('POSITION')));
  });

  teste('assarPose: a pose é lida em eixos de mundo, mesmo com o osso pai girado em repouso', () => {
    const doc = braco({ ombroGirado: true });
    assarPose(doc, { id: 'braco', pose: { leftLowerArm: [0, 0, 90] }, ancoras: {} }, ossos);
    assert.deepEqual(lista(pele(doc).listPrimitives()[0].getAttribute('POSITION')), [[0.1, 0.5, 0], [-0.1, 0.5, 0], [-1, 1.1, 0], [-1, 0.9, 0]]);
  });

  teste('assarPose: uma malha usada por duas peles sai assada nas duas, e não na origem', () => {
    const doc = braco({ duasPeles: true });
    assarPose(doc, { id: 'braco', pose: { leftLowerArm: [0, 0, 90] }, ancoras: {} }, ossos);
    const nos = doc.getRoot().listNodes().filter((n) => n.getName().startsWith('Pele'));
    assert.equal(nos.length, 2);
    for (const n of nos) assert.deepEqual(lista(n.getMesh().listPrimitives()[0].getAttribute('POSITION'))[2], [-1, 1.1, 0], n.getName());
  });

  teste('assarPose: um osso que também tem malha fica, com a malha', () => {
    const doc = braco({ juntaComMalha: true });
    assarPose(doc, { id: 'braco', pose: { leftLowerArm: [0, 0, 90] }, ancoras: {} }, ossos);
    const comRelogio = doc.getRoot().listNodes().filter((n) => n.getMesh()?.getName() === 'Relogio');
    assert.equal(comRelogio.length, 2);
  });

  teste('assarPose: a altura em repouso ignora a escala do nó da pele, como o bake', () => {
    const { altura } = assarPose(braco({ escalaPele: 2 }), { id: 'braco', pose: {}, ancoras: {} }, ossos);
    assert.equal(redondo(altura), 1.5);
  });

  teste('assarPose: um peso de morph no nó vale como o da malha', () => {
    assert.throws(() => assarPose(braco({ alvo: 0, pesoNo: 1 }), { id: 'braco', pose: {}, ancoras: {} }, ossos), /morph/);
  });

  teste('assarPose: morph target com peso é erro; com peso zero, sai', () => {
    assert.throws(() => assarPose(braco({ alvo: 0.5 }), { id: 'braco', pose: {}, ancoras: {} }, ossos), /morph/);
    const doc = braco({ alvo: 0 });
    assarPose(doc, { id: 'braco', pose: {}, ancoras: {} }, ossos);
    assert.equal(pele(doc).listPrimitives()[0].listTargets().length, 0);
  });

  teste('assarPose: um osso que o modelo não tem é erro, com o nome', () => {
    assert.throws(() => assarPose(braco(), { id: 'braco', pose: { rightFoot: [0, 0, 10] }, ancoras: {} }, ossos), /rightFoot/);
  });

  teste('assarPose: devolve a altura em repouso e onde fica o osso de cada âncora, já posado', () => {
    const c = { id: 'braco', pose: { leftUpperArm: [0, 0, 90] }, ancoras: { copo: { osso: 'leftLowerArm', deslocamento: [0, 0, 0.1] }, pe: [0, 0, 0] } };
    const { altura, ancoras } = assarPose(braco(), c, ossos);
    assert.equal(redondo(altura), 1.5);
    assert.deepEqual(Object.keys(ancoras), ['copo']);
    assert.deepEqual(ancoras.copo.map(redondo), [-1, 0, 0]);
  });

  teste('processar: o personagem escala pela altura em repouso, e a âncora de osso passa pelo ajuste', async () => {
    const c = {
      id: 'braco',
      tipo: 'personagem',
      origem: '-',
      modo: 'cor',
      ajuste: { altura: 3 },
      pose: { leftLowerArm: [0, 0, 90] },
      ancoras: { copo: { osso: 'leftLowerArm', deslocamento: [0, 0, 0.1] }, pe: [0, 0, 0] },
      credito: { titulo: 'Braço', autor: 'check', url: 'https://example.com', licenca: 'CC-BY-4.0' },
      orcamento: { triangulos: 100, bytes: 100000, primitivas: 2 },
    };
    const doc = await io.readBinary(await io.writeBinary(await processar(braco(), c, { ossos })));
    const raiz = doc.getRoot();
    const caixas = raiz.listNodes().filter((n) => n.getMesh()).map((n) => getBounds(n));
    const alto = Math.max(...caixas.map((k) => k.max[1])) - Math.min(...caixas.map((k) => k.min[1]));
    // repouso de 1,5 m para 3 m: escala 2. A pose tem 0,6 m (de 0,5 a 1,1); pela pose seriam os 3 m inteiros
    assert.ok(Math.abs(alto - 1.2) < 0.02, `altura ${alto}`);
    assert.equal(raiz.listSkins().length, 0);
    const ancora = (nome) => raiz.listNodes().find((n) => n.getName() === `ancora_${nome}`).getTranslation().map(redondo);
    // o cotovelo (0, 1, 0) com escala 2, o chão na base da pose (y 0,5) e o centro em x −0,45; mais o deslocamento
    assert.deepEqual(ancora('copo'), [0.9, 1, 0.1]);
    assert.deepEqual(ancora('pe'), [0, 0, 0]);
  });
});

await secao('modelos', async (teste) => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const { criarIO } = await import('./banner-modelos.mjs');
  const { getBounds } = await import('@gltf-transform/functions');
  const { nomeValido, ANCORAS_CARRO } = await import('./banner/contrato.mjs');
  const io = await criarIO();

  const contratos = readdirSync('scripts/banner/contratos')
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(`scripts/banner/contratos/${f}`, 'utf8')));
  teste('há pelo menos um contrato', () => assert.ok(contratos.length > 0));

  for (const c of contratos) {
    const arquivo = `src/banner/modelos/${c.id}.glb`;
    teste(`${c.id}: materiais, texturas e orçamento`, async () => {
      const raiz = (await io.read(arquivo)).getRoot();
      const materiais = raiz.listMaterials();
      for (const m of materiais) {
        assert.ok(nomeValido(m.getName()), `material "${m.getName()}"`);
        if (m.getName().startsWith('textura_')) assert.ok(m.getBaseColorTexture(), `${m.getName()} sem mapa de cor`);
        if (m.getName().startsWith('neon_')) assert.ok(m.getEmissiveTexture(), `${m.getName()} sem mapa emissivo`);
      }
      // dois materiais textura_ podem dividir um atlas, mas não o estado visual inteiro
      const estados = materiais
        .filter((m) => m.getName().startsWith('textura_'))
        .map((m) => [raiz.listTextures().indexOf(m.getBaseColorTexture()), m.getAlphaMode(), m.getAlphaCutoff(), m.getDoubleSided(), m.getBaseColorFactor().join()].join('|'));
      assert.equal(new Set(estados).size, estados.length, 'dois materiais textura_ com o mesmo estado visual');

      const prims = raiz.listMeshes().flatMap((m) => m.listPrimitives());
      const tris = prims.reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
      assert.ok(prims.length <= c.orcamento.primitivas, `${prims.length} primitivas`);
      assert.ok(tris <= c.orcamento.triangulos, `${tris} triângulos`);
      assert.ok(statSync(arquivo).size <= c.orcamento.bytes, `${statSync(arquivo).size} bytes`);
      for (const campo of ['titulo', 'autor', 'url', 'licenca']) assert.equal(raiz.getAsset().extras.credito[campo], c.credito[campo]);
    });

    if (c.tipo !== 'carro') continue;
    teste(`${c.id}: medida, chão e âncoras`, async () => {
      const raiz = (await io.read(arquivo)).getRoot();
      const ancora = (nome) => raiz.listNodes().find((n) => n.getName() === `ancora_${nome}`)?.getTranslation();
      for (const nome of ANCORAS_CARRO) assert.ok(ancora(nome), `falta ancora_${nome}`);
      // a caixa só das malhas: as âncoras não contam
      const malhas = raiz.listNodes().filter((n) => n.getMesh());
      const caixas = malhas.map((n) => getBounds(n));
      const min = [0, 1, 2].map((i) => Math.min(...caixas.map((k) => k.min[i])));
      const max = [0, 1, 2].map((i) => Math.max(...caixas.map((k) => k.max[i])));
      const comprimento = max[2] - min[2];
      assert.ok(Math.abs(comprimento / c.ajuste.comprimento - 1) < 0.05, `comprimento ${comprimento}`);
      assert.ok(Math.abs(min[1]) < 0.02, `chão em ${min[1]}`);
      assert.ok(ancora('farol_e')[2] > ancora('lanterna_e')[2], 'a frente não está em +Z');
      assert.ok(ancora('encosto')[0] > 0, 'o lado esquerdo não está em +X');
    });
  }
});

await secao('carros', async (teste) => {
  const { IDS, CARRO_PADRAO, escolherCarro } = await carregar('src/banner/catalogo.ts');
  const { existsSync } = await import('node:fs');

  teste('um id conhecido é ele mesmo', () => {
    for (const id of IDS) assert.equal(escolherCarro(id), id);
  });
  teste('um id desconhecido cai no padrão', () => assert.equal(escolherCarro('xyz'), CARRO_PADRAO));
  teste('sem pedido, o padrão', () => assert.equal(escolherCarro(null), CARRO_PADRAO));
  teste('todo id tem contrato e .glb', () => {
    for (const id of IDS) {
      assert.ok(existsSync(`scripts/banner/contratos/${id}.json`), `falta o contrato de ${id}`);
      assert.ok(existsSync(`src/banner/modelos/${id}.glb`), `falta o .glb de ${id}`);
    }
  });
});

await secao('creditos', async (teste) => {
  const { juntar, linkSeguro, licenca } = await carregar('src/motor3d/creditos.ts');
  const { readdirSync, readFileSync } = await import('node:fs');
  const a = { titulo: 'Desert', autor: 'X', url: 'https://sketchfab.com/a', licenca: 'CC-BY-4.0' };

  teste('juntar: o primeiro de um pacote entra', () => assert.deepEqual(juntar([], a), [a]));
  teste('juntar: a mesma url não repete e devolve a mesma lista', () => {
    const l = [a];
    assert.equal(juntar(l, { ...a, titulo: 'outro' }), l);
  });
  teste('juntar: os contratos de hoje dão cinco pacotes', () => {
    const lista = readdirSync('scripts/banner/contratos')
      .filter((f) => f.endsWith('.json'))
      .map((f) => JSON.parse(readFileSync(`scripts/banner/contratos/${f}`, 'utf8')).credito)
      .filter(Boolean)
      .reduce((l, c) => juntar(l, c), []);
    assert.equal(lista.length, 5);
  });
  teste('linkSeguro: só https', () => {
    assert.equal(linkSeguro('https://x.y'), 'https://x.y');
    for (const u of ['http://x.y', 'javascript:alert(1)', '']) assert.equal(linkSeguro(u), undefined);
  });
  teste('licenca: as quatro conhecidas', () => {
    assert.deepEqual(licenca('CC-BY-4.0'), { nome: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' });
    assert.deepEqual(licenca('CC-BY-NC-4.0'), { nome: 'CC BY-NC 4.0', url: 'https://creativecommons.org/licenses/by-nc/4.0/' });
    assert.deepEqual(licenca('CC-BY-NC-SA-4.0'), { nome: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' });
    assert.deepEqual(licenca('Sketchfab Standard'), { nome: 'Sketchfab Standard', url: 'https://sketchfab.com/licenses' });
  });
  teste('licenca: desconhecida sai como texto', () => assert.deepEqual(licenca('MIT'), { nome: 'MIT' }));
});

await secao('nivel salvo', async (teste) => {
  const { nivelSalvo } = await carregar('src/motor3d/regua.ts');
  const de = (o) => (k) => o[k] ?? null;
  teste('a chave nova vale', () => assert.equal(nivelSalvo(de({ 'motor3d.qualidade': 'alto', 'banner.qualidade': 'baixo' })), 'alto'));
  teste('sem a nova, cai na antiga (quem já visitou o rodapé)', () => assert.equal(nivelSalvo(de({ 'banner.qualidade': 'baixo' })), 'baixo'));
  teste('valor desconhecido ou nada: null', () => {
    assert.equal(nivelSalvo(de({ 'motor3d.qualidade': 'ultra' })), null);
    assert.equal(nivelSalvo(de({})), null);
  });
});

await secao('projetar', async (teste) => {
  const { retanguloDe } = await carregar('src/motor3d/projetar.ts');
  teste('caixa no centro', () =>
    assert.deepEqual(retanguloDe([[-0.5, 0.5, 1], [0.5, -0.5, 1]], 800, 600), { x: 200, y: 150, largura: 400, altura: 300 }));
  teste('w escala o ponto (clip space, e não NDC)', () =>
    assert.deepEqual(retanguloDe([[-1, 1, 2], [1, -1, 2]], 800, 600), { x: 200, y: 150, largura: 400, altura: 300 }));
  teste('passa da borda: vem cheio, sem recorte', () =>
    assert.deepEqual(retanguloDe([[-1.5, 1, 1], [0.5, -1, 1]], 800, 600), { x: -200, y: 0, largura: 800, altura: 600 }));
  teste('um canto atrás da câmera: null', () =>
    assert.equal(retanguloDe([[0, 0, 1], [0.2, 0.2, -1]], 800, 600), null));
});

await secao('motor3d isolado', async (teste) => {
  const { readdirSync, readFileSync } = await import('node:fs');
  for (const f of readdirSync('src/motor3d').filter((f) => f.endsWith('.ts'))) {
    teste(`${f} não importa o banner`, () =>
      assert.doesNotMatch(readFileSync(`src/motor3d/${f}`, 'utf8'), /from ['"](~\/banner|\.\.\/banner)/));
  }
});

if (falhas) {
  console.error(`\ncheck:banner — ${falhas} falha(s)`);
  process.exit(1);
}
console.log(`check:banner — ${total} testes passaram`);
