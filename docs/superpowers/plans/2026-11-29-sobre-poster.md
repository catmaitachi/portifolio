# Sobre como Pôster Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o dossiê de duas colunas do Sobre pelo Pôster aprovado: Abertura "Um humilde desenvolvedor.", a ficha de personagem (XP, atributos de líquido, defeitos), a Esteira, a frase do propósito, os Selos e a formação em porcentagem.

**Architecture:**
- **Contas puras** (XP do aniversário, porcentagem da formação, nível do líquido, trechos acesos de um texto) num módulo testado por script Node com esbuild, como `check-ocupacao.mjs`.
- **Componentes:** cada bloco é um componente na pasta `src/sections/about/poster/`, e o `AboutSection` só os empilha.
- **Visual:** o CSS e os desenhos são os do ensaio, aba A+.

**Tech Stack:** React 19, TypeScript, CSS Modules, scripts Node (`.mjs`) com `node:assert` e esbuild.

**Spec:** `docs/superpowers/specs/2026-11-29-sobre-poster-design.md`. Referência visual e de código: `docs/superpowers/refs/sobre/ensaio-sobre.html`, aba "A+ · Pôster trabalhado" (CSS em `.p2`, funções `FICHA`, `LIQUIDO`, `FORMA`, `ONDA`, `SELO`, `BARRA`, `XP`, `DESENHO`).

## Global Constraints

- Paleta monocromática, traço de 1px, IBM Plex Mono, tokens de `src/styles/reset.css`, chanfro `corner-shape: bevel` dentro de `@supports`.
- Ordem: Abertura, Perfil (ficha), Competências (`<Ocupacao>` de hoje), Propósito, Valores (selos), Formação.
- **Vão igual entre as seções:** 220px no desktop e 140px no celular. A abertura não tem altura própria.
- Nenhum parágrafo corrido. Nos atributos: sem número, sem modificador, sem abreviação.
- Defeitos: até 23 caracteres cada, itálico de verdade (face itálica 400 da IBM Plex Mono no `index.html`), entre aspas curvas e em quatro colunas alinhadas aos atributos (duas no celular).
- Formação só em porcentagem: PUC 50%, SENAC 100%.
- `pt.json` e `en.json` paralelos (`npm run check:i18n`); en traduzido por mim, para o Lucas revisar.
- `prefers-reduced-motion`: líquido já no nível, sem onda nem bolhas, selos parados, entradas sem transição.
- Fora de cena (`ativo` falso), toda animação infinita do Pôster pausa por `data-ativo` próprio, com `!important` (o shorthand `animation` vence a pausa de `.bloco`).

## Review Focus

1. **Aniversário hoje:** o nível já é o novo e o XP começa do zero, sem "faltam 365 dias" errado. Testado em `xpDoAno`, na Task 1.
2. **Ano bissexto no caminho entre dois aniversários:** o total é 366. Testado na Task 1.
3. **Troca de idioma:** a frase acesa ("Um humilde *desenvolvedor*.", "...das *pessoas*...") troca sem perder o destaque, porque os destaques vêm por marcador. Testado em `trechos`, na Task 1.
4. **Celular a 375px:** sem rolagem lateral, atributos e defeitos dois por dois, selos quebrando em linha. Verificado no navegador, na Task 4.
5. **Seção fora de vista:** onda, bolhas, selos e o ponto "hoje" pausados. Verificado no navegador, na Task 4.

---

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/sections/about/poster/contas.ts` | `xpDoAno`, `pctFormacao`, `nivelDoLiquido`, `trechos` (puros) |
| `scripts/check-sobre.mjs` | os testes (`npm run check:sobre`) |
| `src/sections/about/poster/Abertura.tsx` | retrato com moldura deslocada, a frase e os dados |
| `src/sections/about/poster/Ficha.tsx` | XP, os quatro atributos e os defeitos |
| `src/sections/about/poster/Liquido.tsx` | um ícone que se enche até o nível |
| `src/sections/about/poster/Selos.tsx` | os três carimbos |
| `src/sections/about/poster/Formacao.tsx` | logo, estado, curso e a barra em porcentagem |
| `src/sections/about/poster/useVisto.ts` | `IntersectionObserver` que liga `data-visto` uma vez |
| `src/sections/about/poster/poster.module.css` | o CSS de `.p2` do ensaio, portado |
| `src/sections/about/AboutSection.tsx` + `.module.css` | empilha os blocos; o dossiê antigo (Onda, Medidor, SecaoTexto) sai |
| `src/content/{types.ts,pt.json,en.json,shared.json,index.ts}` | o conteúdo novo |
| `scripts/check-i18n.mjs` | as listas novas ligadas por `key` |
| `index.html` | a face itálica |
| `.claude/rules/secoes.md`, `conteudo.md` | documentação |

---

### Task 1: Contas do Pôster

**Files:**
- Create: `src/sections/about/poster/contas.ts`, `scripts/check-sobre.mjs`
- Modify: `package.json` (script `"check:sobre": "node scripts/check-sobre.mjs"`)

**Interfaces:**
- Produces:
  - `xpDoAno(nascimento: string /* "AAAA-MM-DD" */, hoje: Date): { nivel: number; feitos: number; total: number; falta: number; pct: number; de: Date; ate: Date }`. Conta em dias inteiros, no fuso local, de um aniversário ao outro; `pct` vai de 0 a 100.
  - `pctFormacao(f: { estado: EstadoFormacao; progresso?: { feito: number; total: number } }): number`.
  - `nivelDoLiquido(pct: number, y0: number, y1: number): number`: o y da superfície (y1 vazio, y0 cheio).
  - `trechos(texto: string, destaques: string[]): { texto: string; aceso: boolean }[]`: `{0}`, `{1}`… viram o destaque aceso.

- [ ] **Step 1: Testes que falham** (estrutura `secao`/`teste` de `check-ocupacao.mjs`):

```js
const d = (s) => new Date(`${s}T12:00:00`);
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
```

`pick` = `({ nivel, feitos, total, falta }) => ({ nivel, feitos, total, falta })`.

- [ ] **Step 2:** Run `npm run check:sobre`. Expected: FAIL (o módulo não existe).
- [ ] **Step 3:** Implementar `contas.ts`.
- [ ] **Step 4:** Run `npm run check:sobre`. Expected: todos ok.
- [ ] **Step 5: Commit** `feat(sobre): contas do pôster (xp, formação, líquido, trechos)`.

### Task 2: O conteúdo novo

**Files:**
- Modify: `src/content/types.ts`, `pt.json`, `en.json`, `shared.json`, `index.ts`, `scripts/check-i18n.mjs`

**Interfaces:**
- Produces, em `Dictionary.sobre`, ao lado do que existe (`secoes` sai só na Task 4):
  - `abertura: { texto: string; destaques: string[] }`.
    - pt: `"Um humilde {0}."`, `["desenvolvedor"]`.
    - en: `"Just a humble {0}."`, `["developer"]`.
  - `titulos: { perfil; competencias; proposito; valores; formacao }`.
    - pt: Perfil, Competências, Propósito, Valores, Formação.
    - en: Profile, Skills, Purpose, Values, Education.
  - `ficha`:
    - os rótulos do XP: `{ nivel: "Nível"; proximo: "Próximo"; experiencia: "Experiência"; hoje: "hoje"; faltam: "faltam {n} dias" }`;
    - `atributos: { key: 'raciocinio' | 'carisma' | 'criatividade' | 'resiliencia'; nome; traco; frase; nivel: number }[]`, com os textos e os níveis (75, 67, 83, 50) da tabela do spec;
    - `defeitosTitulo: "Defeitos"`;
    - `defeitos: string[]`: "Sem controle, sem ânimo", "Versão final_final_v3", "Sem café, sem código", "Bateria social em 0%".
  - `proposito: { texto: "Tecnologia que cuida das {0} e do {1}, construída junto com a {2}."; destaques: ["pessoas", "planeta", "IA"] }`.
  - `valores: { key: 'pessoas' | 'ambiente' | 'poder'; texto }[]`: "Pessoas em primeiro lugar", "Cuidado com o ambiente", "Poder com responsabilidade".
- `Shared.nascimento: string` = `"2005-07-07"`, exportado em `index.ts` como `NASCIMENTO`.
- No inglês, os defeitos também com até 23 caracteres: "No control, no drive", "final_final_v3.psd", "No coffee, no code", "Social battery at 0%".

- [ ] **Step 1:** Acrescentar a `check-i18n.mjs` as listas `['sobre.ficha.atributos', …, 'key']` e `['sobre.valores', …, 'key']`. Run `npm run check:i18n`. Expected: FAIL (as chaves ainda não existem).
- [ ] **Step 2:** Escrever os tipos e os dois dicionários. Run `npm run check:i18n && npx tsc -b --noEmit`. Expected: os dois passam.
- [ ] **Step 3: Commit** só de `scripts/check-i18n.mjs`. Os JSON e o `types.ts` têm mudanças do Lucas sem commit e ficam fora (mesma decisão do plano anterior).

### Task 3: Os blocos

**Files:**
- Create: `src/sections/about/poster/{Abertura,Ficha,Liquido,Selos,Formacao}.tsx`, `useVisto.ts`, `poster.module.css`

**Interfaces:**
- Consumes: `xpDoAno`, `pctFormacao`, `nivelDoLiquido`, `trechos` (Task 1); o conteúdo da Task 2; `PortraitCard`, `LOGOS`, `NASCIMENTO`.
- Produces:
  - `Abertura(): JSX.Element`;
  - `Ficha(): JSX.Element`;
  - `Selos(): JSX.Element`;
  - `Formacao(): JSX.Element`;
  - `Liquido({ forma: 'raciocinio' | 'carisma' | 'criatividade' | 'resiliencia'; nivel: number; i: number })`;
  - `useVisto<T extends Element>(): [RefObject<T>, boolean]`: liga uma vez quando 20% do elemento entra na tela; com movimento reduzido, já começa ligado.
- **Desenhos:** vêm de `FORMA` e `ICONE_ATR` no ensaio. Raciocínio é o cérebro, Carisma os óculos, Criatividade a lâmpada e Resiliência a montanha. Os ids de `clipPath` vêm de `useId`. Os selos usam o coração, a folha e a balança de `VALORES2`.
- **A data mostrada no XP** é `Intl.DateTimeFormat` no idioma da página, e "faltam" usa `format()` com `{n}`.

- [ ] **Step 1:** Portar marcação e CSS do ensaio (`.p2` vira `poster.module.css`). As cores e medidas são as da aba A+.
- [ ] **Step 2:** Run `npx tsc -b --noEmit`. Expected: sem erros.
- [ ] **Step 3: Commit** `feat(sobre): blocos do pôster (abertura, ficha, selos, formação)`.

### Task 4: O Pôster no Sobre

**Files:**
- Modify: `src/sections/about/AboutSection.tsx`, `AboutSection.module.css`, `index.html`, `src/content/{types.ts,pt.json,en.json}` (sai `sobre.secoes` e `SecaoDossie`), `scripts/check-i18n.mjs` (sai a lista `sobre.secoes`)
- Modify: `.claude/rules/secoes.md` (a seção "Sobre" reescrita como Pôster), `.claude/rules/conteudo.md` (o dossiê)

- [ ] **Step 1: Montar o `AboutSection`.**
  - A ordem é a do spec, cada bloco com o cabeçalho centrado (rótulo e fio), `data-ativo` vindo de `ativo` e o vão de 220/140px.
  - Saem `Onda`, `Medidor`, `SecaoTexto`, `ORDEM_ESTADO` e o CSS do dossiê que ninguém mais usa.
  - O `PortraitCard` continua.
- [ ] **Step 2: Fonte.** O `index.html` pede `family=IBM+Plex+Mono:ital,wght@0,300;0,400;1,400`.
- [ ] **Step 3: Verificar.** Run `npm run check:sobre && npm run check:i18n && npx tsc -b --noEmit && npx vite build`. Expected: tudo ok.
- [ ] **Step 4: Conferir no navegador** (dev server, `#profile/about`), com screenshot de prova:
  - 1440, 1024 e 375px, sem rolagem lateral;
  - a ordem e o vão igual entre as seções, medidos;
  - o líquido sobe e os níveis se leem;
  - os defeitos numa linha cada, com itálico de verdade (a face itálica carregada em `document.fonts`);
  - em en, a frase acesa;
  - fora de cena, nenhuma animação do Pôster rodando.
- [ ] **Step 5: Documentar** `secoes.md` e `conteudo.md`.
- [ ] **Step 6: Commit** dos arquivos limpos: `feat(sobre): o pôster no lugar do dossiê`.
