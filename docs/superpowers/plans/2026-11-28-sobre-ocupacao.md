# Ocupação em cards (Esteira) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Os quatro cards de ocupação no topo do relatório do Sobre, ligados pelo fio da Esteira, com os ícones Planta, Noite Estrelada, Requisição e Claude animados no hover, no foco e no clique.

**Architecture:** O que o ensaio media no navegador vira dado gerado uma vez, por script em Node, e versionado:
- a linha do tempo do lápis, os percursos dos pacotes e os quadros do Claude;
- o resultado vai para `gerado.ts`, e o site não mede caminho em tempo de execução.

Ícones são componentes SVG que só recebem `vivo`. A Esteira (`Ocupacao`) decide quem está aberto com uma função pura e acende o fio. O CSS é o do ensaio, portado para CSS Modules.

**Tech Stack:** React 19, TypeScript, CSS Modules, scripts Node (`.mjs`) com `node:assert` e esbuild (padrão de `scripts/check-banner.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-27-sobre-ocupacao-design.md`. Referência visual e de código: `docs/superpowers/refs/sobre/ensaio-ocupacao.html` (os ícones `se1`, `ds5`, `fs2`, `ia`, a função `quadro`, `percursoFaixas` e o CSS deles).

## Global Constraints

- Paleta monocromática, traço de 1px, IBM Plex Mono; tokens de `src/styles/reset.css`; chanfro `corner-shape: bevel; border-radius: 12px 2px` dentro de `@supports`.
- Sem dependência nova (nem de runtime, nem de dev).
- Nada entra deslizando: a descrição chega da profundidade (`filter: blur(6px)`, `scale(0.94)`, opacidade → nada), com `--ease-entrada`.
- Ordem fixa: Engenheiro de Software → Designer Criativo → Desenvolvedor Fullstack → Engenheiro de IA.
- O que anda num traço é amostrado do mesmo `d` que desenha o traço.
- `pt.json` e `en.json` paralelos (`npm run check:i18n`); descrição vazia mostra `sobre.reservado`. **Nenhuma descrição inventada vai para o site.**
- `prefers-reduced-motion: reduce`: ícones parados, descrição abre sem transição, o ponto do fio não corre.

## Review Focus

1. **Toque (sem mouse):** `pointerenter` emulado não pode abrir o card, só o toque (clique). É testado em `estadoCard`, na Task 4.
2. **Saída do hover no meio do ciclo:** o ícone termina o ciclo em curso antes de parar e não pisca de volta ao repouso; o limite é de 4s. Verificado no navegador, na Task 4.
3. **Seção fora de vista (`ativo` falso):** o ponto do fio e qualquer animação infinita ficam pausados. Verificado na Task 4.
4. **Inglês com títulos mais longos a 1024px:** o título quebra em duas linhas sem empurrar o fio nem desalinhar os losangos. Verificado na Task 4.
5. **Troca de idioma com card fixado:** o card continua fixado (a chave é `key`, não o texto) e a descrição troca. Verificado na Task 4.

---

## Arquivos

| Arquivo | Papel |
|---|---|
| `scripts/ocupacao/percurso.mjs` | amostra e mede caminhos SVG (`M L H V C A Z`) em Node |
| `scripts/ocupacao/quadros.mjs` | linha do tempo do lápis da Noite e quadros-chave de percurso em CSS |
| `scripts/ocupacao/noite.json` | os traços da Noite Estrelada (cópia de `NOITE` do ensaio) |
| `scripts/ocupacao/clawd.json` | os 36 quadros do Claude (cópia de `CLAWD` do ensaio) |
| `scripts/ocupacao/clawd.py` | o extrator dos quadros (cópia de `scratchpad/scripts/clawd.py`); o GIF de entrada fica em `assets-src/ocupacao/claude.gif`, fora do git |
| `scripts/ocupacao-icones.mjs` | gera `src/sections/about/ocupacao/gerado.ts` |
| `scripts/check-ocupacao.mjs` | os testes (`npm run check:ocupacao`) |
| `src/sections/about/ocupacao/gerado.ts` | dados gerados (não editar à mão) |
| `src/sections/about/ocupacao/estado.ts` | `estadoCard` e `fioAte`, puros |
| `src/sections/about/ocupacao/icones/{Planta,NoiteEstrelada,Requisicao,Claude}.tsx` + `icones.module.css` | os ícones |
| `src/sections/about/ocupacao/Ocupacao.tsx` + `Ocupacao.module.css` | a Esteira |
| `src/sections/about/AboutSection.tsx` | monta a Esteira; tira o campo Ocupação da ficha |
| `src/content/{pt,en}.json`, `src/content/types.ts` | `sobre.ocupacao` |
| `.claude/rules/secoes.md`, `.claude/rules/pendencias.md` | documentação |

---

### Task 1: Amostrar caminhos SVG em Node

**Files:**
- Create: `scripts/ocupacao/percurso.mjs`
- Create: `scripts/check-ocupacao.mjs`
- Modify: `package.json` (scripts `"check:ocupacao": "node scripts/check-ocupacao.mjs"`, `"ocupacao:icones": "node scripts/ocupacao-icones.mjs"`)

**Interfaces:**
- Produces: `comprimento(d: string): number` e `amostrar(d: string, n: number): {x: number, y: number}[]` (n+1 pontos igualmente espaçados em comprimento, do início ao fim; subcaminhos `M` seguidos contam só o que é desenhado, sem o salto).

- [ ] **Step 1: Testes que falham**, em `scripts/check-ocupacao.mjs` (estrutura `secao`/`teste` igual à de `check-banner.mjs`):

```js
teste('reta', () => assert.ok(Math.abs(comprimento('M0 0L3 4') - 5) < 1e-6));
teste('H e V relativos ao ponto atual', () => assert.ok(Math.abs(comprimento('M1 1H4V5') - 7) < 1e-6));
teste('círculo por dois arcos', () => assert.ok(Math.abs(comprimento('M12 10A2 2 0 1 1 8 10A2 2 0 1 1 12 10') - 4 * Math.PI) < 0.02));
teste('cúbica reta = reta', () => assert.ok(Math.abs(comprimento('M0 0C1 0 2 0 3 0') - 3) < 1e-3));
teste('amostrar: extremos e espaçamento', () => {
  const p = amostrar('M0 0L10 0', 4);
  assert.deepEqual(p.map((q) => q.x), [0, 2.5, 5, 7.5, 10]);
});
teste('amostrar ignora o salto do M', () => {
  const p = amostrar('M0 0L2 0M10 0L12 0', 2);
  assert.deepEqual([p[0].x, p[2].x], [0, 12]);
});
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm run check:ocupacao`. Expected: FAIL (módulo `percurso.mjs` não existe).

- [ ] **Step 3: Implementar `percurso.mjs`.**
  - Achatar cada segmento em pontos: cúbica por 64 passos de Casteljau; arco convertido do formato de ponto final para centro, ângulo inicial e varredura (SVG 1.1, F.6.5), com 64 passos.
  - Medir pela soma das cordas, e amostrar interpolando sobre o comprimento acumulado.
  - Aceitar comandos maiúsculos e minúsculos.

- [ ] **Step 4: Rodar e ver passar.** Run: `npm run check:ocupacao`. Expected: todas as seções `ok`, saída 0.

- [ ] **Step 5: Commit**

```bash
git add scripts/ocupacao/percurso.mjs scripts/check-ocupacao.mjs package.json
git commit -m "feat(sobre): amostrar caminhos SVG para os ícones da ocupação"
```

### Task 2: Gerar os dados dos ícones

**Files:**
- Create: `scripts/ocupacao/quadros.mjs`, `scripts/ocupacao/noite.json`, `scripts/ocupacao/clawd.json`, `scripts/ocupacao/clawd.py`, `scripts/ocupacao-icones.mjs`
- Create (gerado): `src/sections/about/ocupacao/gerado.ts`
- Test: `scripts/check-ocupacao.mjs`

**Interfaces:**
- Consumes: `comprimento`, `amostrar` (Task 1).
- Produces, em `quadros.mjs`:
  - `linhaDoTempo(tracos: [d, peso][], o: {total: 3.6, espera: 0.35, entrada: {x, y}, voo: 0.4}) → {tracos: {d, peso, ini, dur}[], faixas: [d, de%, ate%][]}`. Porta a função `quadro` do ensaio: velocidade constante, voo reto entre traços a 40% do comprimento, entrada e saída pelo canto de cima à direita da moldura.
  - `keyframes(nome: string, faixas, n = 48) → string`: `@keyframes` com `transform: translate(xpx, ypx)`, a mesma conta de `percursoFaixas` do ensaio.
- Produces, em `gerado.ts`, exportados como `const`:
  - `NOITE: { tracos: {d: string; peso: '' | 'f' | 'a'; ini: number; dur: number}[]; estrelas: {cx: number; cy: number; ini: number}[]; moldura: {x: 4; y: 9.83; w: 56; h: 44.34}; lapis: string }`. `lapis` é o texto do `@keyframes noiteLapis`. Cada estrela acende no fim do seu anel: os anéis são `tracos[6..16]`.
  - `PLANTA: { pacoteA: string; pacoteB: string }`: `@keyframes plantaA` e `plantaB` sobre `M17 22V31H32V40` e `M47 22V31H32V40`.
  - `REQUISICAO: { ida: string; volta: string }`: `@keyframes requisicaoIda` em 0–28%, sobre `M27 27C31 18 36 18 40 24`, e `@keyframes requisicaoVolta` em 45–72%, sobre `M40 40C36 46 31 46 27 37`. Fora da faixa, `opacity: 0`, como `percurso(..., some=true)` no ensaio.
  - `CLAWD: { quadros: string[]; total: number; keyframes: string }`. `quadros[k]` é o SVG interno do quadro k; `keyframes` traz um `@keyframes clawd{k}` por quadro, em `step-end`, com as faixas pela duração original de cada um.

- [ ] **Step 1: Testes que falham** (nova seção em `check-ocupacao.mjs`, importando `../src/sections/about/ocupacao/gerado.ts` pelo `carregar` com esbuild):

```js
teste('noite: 27 traços, em ordem e dentro do tempo', () => {
  assert.equal(NOITE.tracos.length, 27);
  NOITE.tracos.forEach((t, i) => { assert.ok(t.dur > 0); if (i) assert.ok(t.ini >= NOITE.tracos[i - 1].ini + NOITE.tracos[i - 1].dur - 1e-9); });
  const fim = NOITE.tracos.at(-1); assert.ok(fim.ini + fim.dur <= 3.6 - 0.35 + 1e-6);
});
teste('noite: 11 estrelas, cada uma depois do seu anel', () => {
  assert.equal(NOITE.estrelas.length, 11);
  NOITE.estrelas.forEach((e, k) => { const a = NOITE.tracos[6 + k]; assert.ok(Math.abs(e.ini - (a.ini + a.dur)) < 1e-6); });
});
teste('noite: o lápis começa e termina no canto da moldura', () => {
  assert.match(NOITE.lapis, /^@keyframes noiteLapis\{0%\{transform:translate\(62\.4px,7\.43px\)\}/);
  // o último quadro-chave (perto de 90%: depois vem a espera) volta ao canto
  assert.match(NOITE.lapis, /\{transform:translate\(62\.4px,7\.43px\)\}\}$/);
});
teste('clawd: 36 quadros e 3,65 s', () => { assert.equal(CLAWD.quadros.length, 36); assert.ok(Math.abs(CLAWD.total - 3.65) < 1e-6); });
teste('requisição: invisível fora da faixa', () => { assert.match(REQUISICAO.volta, /0%\{[^}]*opacity:0/); });
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm run check:ocupacao`. Expected: FAIL ao carregar `gerado.ts`.

- [ ] **Step 3: Copiar os dados do ensaio.**
  - `noite.json` recebe o objeto `NOITE` de `ensaio-ocupacao.html`, e `clawd.json`, o array `CLAWD`.
  - Copiar `clawd.py` da scratchpad (`/private/tmp/claude-502/-Users-Lucas--claude-spares-spare-OilMOf/5a2c9fae-032b-48cf-b466-bbb35081ba81/scratchpad/scripts/clawd.py`; se a pasta tiver sido limpa, ler o ensaio: o JSON já basta).
  - Pôr no topo do `clawd.py` um comentário dizendo de onde vem o GIF e como rodar.

- [ ] **Step 4: Implementar `quadros.mjs` e `ocupacao-icones.mjs`.**
  - O gerador escreve `gerado.ts` com o cabeçalho `// gerado por scripts/ocupacao-icones.mjs: não editar`.
  - Números com 2 casas, como `f()` no ensaio.
  - Rodar: `npm run ocupacao:icones`.

- [ ] **Step 5: Rodar e ver passar.** Run: `npm run check:ocupacao`. Expected: todas `ok`.

- [ ] **Step 6: Commit**

```bash
git add scripts/ocupacao scripts/ocupacao-icones.mjs scripts/check-ocupacao.mjs src/sections/about/ocupacao/gerado.ts
git commit -m "feat(sobre): gerar a linha do tempo e os percursos dos ícones da ocupação"
```

### Task 3: Os quatro ícones

**Files:**
- Create: `src/sections/about/ocupacao/icones/Planta.tsx`, `NoiteEstrelada.tsx`, `Requisicao.tsx`, `Claude.tsx`, `icones.module.css`

**Interfaces:**
- Consumes: `NOITE`, `PLANTA`, `REQUISICAO`, `CLAWD` (Task 2).
- Produces: `export function Planta(props: IconeProps): JSX.Element`, e o mesmo para `NoiteEstrelada`, `Requisicao` e `Claude`, com `interface IconeProps { vivo: boolean; className?: string }` exportada de `icones/Planta.tsx` e reexportada nos outros. O `<svg>` raiz leva `aria-hidden="true"`, `data-vivo={vivo || undefined}` e o `viewBox` e o `--k` fixos abaixo.

| Ícone | `viewBox` | `--k` | Origem no ensaio |
|---|---|---|---|
| Planta | `-0.67 -6.19 65.33 65.33` | `1.02` | `ICONES.se1`, CSS "Engenharia · A" |
| NoiteEstrelada | `-6.91 -6.91 77.82 77.82` | `1.22` | `quadro('ds5', NOITE, …)`, CSS "quadros" |
| Requisicao | `-3.84 -3.84 71.68 71.68` | `1.12` | `ICONES.fs2`, CSS "Fullstack · B" |
| Claude | `-2.35 -7.19 65.7 65.7` | `1.03` | `ICONES.ia`, CSS "IA · Claude" |

- [ ] **Step 1: Portar marcação e CSS.**
  - Cada ícone renderiza a marcação do ensaio como JSX.
  - Os `@keyframes` gerados entram por um `<style>{…}</style>` dentro do próprio `<svg>`.
  - O CSS do ensaio vai para `icones.module.css` com os seletores `[data-vivo]` mantidos.
  - Os nomes de `@keyframes` gerados são globais e únicos (`noiteLapis`, `plantaA`, `clawd0`…). O resto dos `@keyframes` fica no módulo.
  - `stroke-width: calc(var(--sw, 0.8) * var(--k, 1))`.
  - `@media (prefers-reduced-motion: reduce) { [data-vivo] * { animation: none !important; } }`.
- [ ] **Step 2: Tipos.** Run: `npm run lint`. Expected: sem erros.
- [ ] **Step 3: Commit**

```bash
git add src/sections/about/ocupacao/icones
git commit -m "feat(sobre): ícones da ocupação (planta, noite estrelada, requisição, claude)"
```

### Task 4: A Esteira no Sobre

**Files:**
- Create: `src/sections/about/ocupacao/estado.ts`, `Ocupacao.tsx`, `Ocupacao.module.css`
- Modify: `src/sections/about/AboutSection.tsx` (monta `<Ocupacao ativo={ativo} />` entre o `<header className={styles.cabecalho}>` e o primeiro `SecaoTexto`; tira `ocupacao` de `campos`)
- Modify: `src/content/types.ts`, `src/content/pt.json`, `src/content/en.json`
- Modify: `.claude/rules/secoes.md` (nova subseção "A ocupação: a Esteira"), `.claude/rules/pendencias.md` (as quatro descrições, com prova)
- Test: `scripts/check-ocupacao.mjs`

**Interfaces:**
- Consumes: os quatro ícones (Task 3).
- Produces, em `estado.ts`:
  - `estadoCard(e: { fixo: boolean; apontado: boolean; focoVisivel: boolean; temMouse: boolean }): boolean`;
  - `fioAte(abertos: boolean[]): number`, o maior índice aberto ou `-1`.
- Content, em `types.ts → sobre`:
  - entra `ocupacao: { areas: { key: 'software' | 'design' | 'fullstack' | 'ia'; titulo: string; descricao: string }[] }`;
  - sai `rotulos.ocupacao`.
  - Títulos em pt: Engenheiro de Software, Designer Criativo, Desenvolvedor Fullstack, Engenheiro de IA. Em en: Software Engineer, Creative Designer, Fullstack Developer, AI Engineer.
  - `descricao: ""` nas quatro, nos dois idiomas, até o Lucas escrever.

- [ ] **Step 1: Testes que falham** (seção `estado.ts`):

```js
teste('fixado abre', () => assert.equal(estadoCard({ fixo: true, apontado: false, focoVisivel: false, temMouse: true }), true));
teste('hover abre com mouse', () => assert.equal(estadoCard({ fixo: false, apontado: true, focoVisivel: false, temMouse: true }), true));
teste('hover emulado no toque não abre', () => assert.equal(estadoCard({ fixo: false, apontado: true, focoVisivel: false, temMouse: false }), false));
teste('foco de teclado abre', () => assert.equal(estadoCard({ fixo: false, apontado: false, focoVisivel: true, temMouse: false }), true));
teste('fio: maior aberto', () => { assert.equal(fioAte([false, true, false, true]), 3); assert.equal(fioAte([false, false]), -1); });
```

- [ ] **Step 2: Rodar e ver falhar.** Run: `npm run check:ocupacao`. Expected: FAIL (`estado.ts` não existe).
- [ ] **Step 3: Implementar `estado.ts`.** Run: `npm run check:ocupacao`. Expected: PASS.
- [ ] **Step 4: Conteúdo e tipos** como no bloco Interfaces. Run: `npm run check:i18n && npm run lint`. Expected: os dois passam.
- [ ] **Step 5: Implementar `Ocupacao`.**
  - **Card:** cada um é `<button aria-expanded aria-controls>` com o ícone, o losango, o número (`01`…`04`) e o título. A descrição é um `<div id>` irmão do botão; vazia, mostra `sobre.reservado`.
  - **Estado:** `fixo` por card em `useState<Set<key>>`. `temMouse` vem de `matchMedia('(hover: hover)')`.
  - **Fio:** `--ate` = `fioAte(...) / 3`.
  - **Ícone vivo:** quando o card abre. Ao fechar, espera o próximo `animationiteration` ou `animationend` do `<svg>` (os eventos sobem dos filhos), com limite de 4s, e só então desliga.
  - **CSS:** o da `.esteira` do ensaio. `data-ativo` vem de `ativo`, e sem ele, `.corre { animation-play-state: paused }`. No celular (`max-width: 760px`), o fio fica em pé à esquerda.
- [ ] **Step 6: Verificar no navegador** (`preview_start` do dev server, seção Sobre):
  - 1440, 1024 e 375 px, sem rolagem lateral;
  - Tab até cada card abre, e Enter fixa;
  - com `prefers-reduced-motion` emulado, ícones parados;
  - em en, títulos quebram sem tirar o fio do lugar;
  - trocar de idioma com um card fixado mantém o card fixado;
  - sair do hover no meio da Planta deixa o ciclo terminar.

  Screenshot de prova.
- [ ] **Step 7: Documentação.**
  - Em `secoes.md`, registrar: Esteira, ordem, fio, ícones, enquadramento, dados gerados, saída do hover.
  - Em `pendencias.md`, registrar as quatro descrições com prova (passam pelo `humanizer` antes de entrar).
- [ ] **Step 8: Commit**

```bash
git add src/sections/about src/content .claude/rules/secoes.md .claude/rules/pendencias.md scripts/check-ocupacao.mjs
git commit -m "feat(sobre): a ocupação em cards na Esteira"
```
