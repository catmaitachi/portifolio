# Créditos no Descanso Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um botão "Créditos" no pé do Descanso abre a lista de pacotes (TASL); com ela aberta, o modelo sob o ponteiro ganha uma aura (casca) e leva ao pacote, e apontar uma linha acende o pacote inteiro.

**Architecture:** a lógica pura (juntar por pacote, link seguro, nome e link da licença) mora em `src/banner/creditos.ts`, testada no `check:banner`. O motor marca cada modelo com o crédito, cria as cascas sob demanda (`src/banner/aura.ts`) e expõe `creditos()`/`realcar()` no `Banner`, avisando por `aoApontar`/`aoAbrir`. O `Rodape` guarda a lista em estado React e desenha botão e lista.

**Tech Stack:** React 19 + TypeScript, three.js (`Raycaster`, `ShaderMaterial`), CSS Modules, esbuild no `check:banner`.

**Spec:** `docs/superpowers/specs/2026-12-01-creditos-descanso-design.md`

## Global Constraints

- Lista **fechada** = custo zero: nenhum listener de ponteiro, raycast ou casca existe.
- Aura só com hover (`(hover: hover)`), sem movimento reduzido e com a cena montada; senão, só a lista.
- `src/banner/` não importa React nem nada de `src/` fora dele; `creditos.ts` não importa three (roda no `check:banner`).
- Links: só `https`; `target="_blank"` e `rel="noopener noreferrer"`.
- Todo texto visível ou acessível vem do dicionário (`pt.json`/`en.json` paralelos; `npm run check:i18n`).
- A aura é fraca (direção visual: na dúvida, mexer para baixo); a casca vive na `CAMADA_SOBRE` com `depthWrite: false`.
- Desvio consciente do spec: o mapa de licenças sai do `Rodape` e vai para `creditos.ts`, para ser testado.

## Review Focus

- O ponteiro sai do canvas (ou entra no botão/lista por cima dele) → a aura e a linha acesa apagam na hora.
- A lista aberta e o Descanso sai de vista, ou a tela troca → a lista fecha e o modo da cena desliga.
- Um objeto sem crédito (chão, arbusto, estrada) na frente de um modelo → nada acende: vale o primeiro acerto.
- Uma peça que termina de carregar com a lista já aberta → passa a ser apontável sem reabrir.
- Trocar de idioma com a lista aberta → "por"/"modificado" e o botão trocam; os títulos e autores, não.

---

### Task 1: Lógica pura dos créditos

**Files:**
- Create: `src/banner/creditos.ts`
- Modify: `scripts/check-banner.mjs` (uma `secao` nova no fim, no estilo das outras)

**Interfaces:**
- Consumes: `Credito` de `src/banner/tipos.ts` (`titulo`, `autor`, `url`, `licenca`).
- Produces:
  - `juntar(lista: readonly Credito[], novo: Credito): readonly Credito[]` — devolve **a mesma referência** quando já há um com a mesma `url`; senão, uma lista nova com `novo` no fim.
  - `linkSeguro(url: string): string | undefined` — a `url` se começa com `https://`, senão `undefined`.
  - `licenca(id: string): { nome: string; url?: string }` com este mapa exato:
    - `CC-BY-4.0` → `CC BY 4.0`, `https://creativecommons.org/licenses/by/4.0/`
    - `CC-BY-NC-4.0` → `CC BY-NC 4.0`, `https://creativecommons.org/licenses/by-nc/4.0/`
    - `CC-BY-NC-SA-4.0` → `CC BY-NC-SA 4.0`, `https://creativecommons.org/licenses/by-nc-sa/4.0/`
    - `Sketchfab Standard` → `Sketchfab Standard`, `https://sketchfab.com/licenses`
    - qualquer outro → `{ nome: id }`, sem `url`.

- [ ] **Step 1: Escrever os testes** (seção `creditos` no `check-banner.mjs`, carregando `src/banner/creditos.ts`):
  - `juntar: o primeiro de um pacote entra` → `juntar([], a)` deep-equal `[a]`.
  - `juntar: a mesma url não repete e devolve a mesma lista` → `l = [a]; assert.equal(juntar(l, {...a, titulo: 'outro'}), l)`.
  - `juntar: os contratos de hoje dão cinco pacotes` → lendo `scripts/banner/contratos/*.json` (os que têm `credito`) e juntando em sequência, `length === 5`.
  - `linkSeguro: só https` → `https://x.y` volta igual; `http://x.y`, `javascript:alert(1)` e `''` dão `undefined`.
  - `licenca: as quatro conhecidas` → cada id dá o `nome` e a `url` exatos acima.
  - `licenca: desconhecida sai como texto` → `licenca('MIT')` deep-equal `{ nome: 'MIT' }`.
- [ ] **Step 2:** `npm run check:banner` → a seção `creditos` falha por não carregar (o módulo não existe).
- [ ] **Step 3:** implementar as três funções em `src/banner/creditos.ts`.
- [ ] **Step 4:** `npm run check:banner` → todos passam (134 + 6).
- [ ] **Step 5:** commit `feat(banner): créditos por pacote, link seguro e licenças`.

---

### Task 2: O motor marca, aponta e acende

**Files:**
- Create: `src/banner/aura.ts`
- Modify: `src/banner/tipos.ts` (`Contexto.creditar`), `src/banner/index.ts` (opções, `Banner`, raycast), `src/banner/cenario.ts:377` e `:412`, `src/banner/carro.ts:82`

**Interfaces:**
- Consumes: `linkSeguro` (Task 1), `CAMADA_SOBRE` (`tipos.ts`).
- Produces:
  - `Contexto.creditar(extras: unknown, alvo?: Object3D): void` — além do que já faz, grava o `Credito` em `alvo.userData.credito` (só quando o crédito é válido).
  - Em `OpcoesBanner`: `aoApontar?(url: string | null): void` e `aoAbrir?(url: string): void`.
  - Em `Banner`: `creditos(abertos: boolean): void` e `realcar(url: string | null): void`.
  - `aura.ts`: `criarAura(cena: Scene): Aura`, com `Aura = { copia(alvo: Object3D, instancia?: number): void; pacote(alvos: readonly Object3D[]): void; esconder(): void; descartar(): void }`.

- [ ] **Step 1:** passar o alvo nos três `creditar`: a `InstancedMesh` `copias` de cada peça (`cenario.ts:377`, o `creditar` vai para depois de `copias` existir), o grupo `posto` (`cenario.ts:412`) e o grupo raiz do carro que vai para a cena (`carro.ts:82`).
- [ ] **Step 2: `aura.ts`.** Um `ShaderMaterial` único: `transparent`, `blending: AdditiveBlending`, `depthWrite: false`, `side: BackSide`; no vértice, a posição sai em espaço de mundo (com `instanceMatrix` quando `USE_INSTANCING`) e anda `uInfla` (comece em **0,04** unidades de cena) pela normal de mundo; no fragmento, branco com alfa `uForca * pow(1 - abs(dot(n, v)), 2.0)` (comece `uForca` em **0,35**). Todas as cascas na camada `CAMADA_SOBRE`.
  - `copia(alvo, instancia)`: para uma `InstancedMesh`, uma `Mesh` reaproveitada com a geometria dela e a matriz `instanceMatrix[instancia] · matrixWorld`; para um grupo, uma casca por `Mesh` do grupo (criadas na primeira vez e guardadas por alvo).
  - `pacote(alvos)`: para cada `InstancedMesh`, uma `InstancedMesh` casca que reusa geometria e `instanceMatrix`; para grupos, as mesmas de `copia`.
  - `esconder()` põe `visible = false` em todas; `descartar()` libera material e cascas (não as geometrias, que são dos modelos).
- [ ] **Step 3: o modo, em `index.ts`.** `creditos(true)` cria (uma vez) a aura e um `Raycaster`, liga `pointermove`, `pointerleave` e `click` no canvas por um `AbortController`; `creditos(false)` aborta, chama `aura.esconder()` e `aoApontar(null)`. O `pointermove` só guarda o ponto; o teste roda **uma vez por quadro**, no laço de desenho já existente, contra `cena` com `recursive: true`. **Vale o primeiro acerto**: sobe pelos pais até achar `userData.credito`; sem crédito, nada acende. Ao mudar o acerto: `aura.copia(...)` (com `instanceId`), cursor `pointer`, `aoApontar(url)`; sem acerto: `esconder`, cursor de volta, `aoApontar(null)`. O `click` com acerto chama `aoAbrir(url)` só se `linkSeguro(url)`. `realcar(url)` junta os objetos com aquele crédito e chama `aura.pacote`, ou `esconder` com `null`. `destruir()` também desliga o modo e descarta a aura.
- [ ] **Step 4:** `npm run lint`, `npm run check:banner` e `npm run build` passam. A conferência visual fica na Task 3, que é quem liga o modo.
- [ ] **Step 5:** commit `feat(banner): aura nos modelos e o modo de créditos`.

---

### Task 3: O botão e a lista no Descanso

**Files:**
- Modify: `src/scene/Rodape.tsx`, `src/scene/Rodape.module.css`, `src/scene/rodapeCena.ts` (repassar `aoApontar`/`aoAbrir`), `src/content/types.ts:427`, `src/content/pt.json:351`, `src/content/en.json` (o mesmo lugar)

**Interfaces:**
- Consumes: `juntar`, `linkSeguro`, `licenca` (Task 1); `Banner.creditos`, `Banner.realcar`, `aoApontar`, `aoAbrir` (Task 2).
- Produces: `rodape.creditos` no dicionário: `{ botao: string; por: string; modificado: string }` — pt `Créditos` / `por` / `modificado`; en `Credits` / `by` / `modified`.

- [ ] **Step 1 (impeccable antes de editar a interface):** o `creditar` manual sai; o `Rodape` guarda `const [lista, setLista] = useState<readonly Credito[]>([])` e o `aoCreditar` faz `setLista((l) => juntar(l, c))`. Estados `aberta` e `acesa: string | null` (a `url` acesa). Sem créditos, nada é desenhado.
- [ ] **Step 2: marcação.** No pé do `<footer>`: um `<button>` com `aria-expanded`, `aria-controls` e `t.rodape.creditos.botao`; acima dele, a lista (`<ul id=…>`, `hidden` quando fechada). Cada `<li data-acesa>`: `“título”` como link (`linkSeguro`), ` {por} {autor}, `, a licença pelo nome (link quando `licenca(id).url`), `, {modificado}`. Apontar/focar a linha chama `banner.realcar(url)` e marca `acesa`; sair chama `realcar(null)`.
- [ ] **Step 3: ligação com a cena.** Abrir chama `banner.current?.creditos(true)` **só** com `matchMedia('(hover: hover)').matches && !reduzido`; fechar chama `creditos(false)`. `aoApontar` escreve `acesa`; `aoAbrir` faz `window.open(url, '_blank', 'noopener,noreferrer')`. Fecha (e desliga o modo) com `Esc` (foco volta ao botão), quando `naTela` diz que saiu de vista e quando `ativa` fica falso.
- [ ] **Step 4: CSS.** Botão e lista centrados no pé, acima da máscara do HUD (o mesmo `padding-bottom` do `.pesado`); botão em versalete, `--fs-meta`, `--ls-rotulo`, `--tx-rotulo`, hover `--tx-hover`; lista `--fs-meta`, `--tx-apoio`, linha `[data-acesa]` em `--tx-forte`, links sublinhados só no hover/foco; `:focus-visible` com contorno; texto não justificado (`text-align: center; hyphens: manual`, ver `tipografia.md`). A regra `.creditos { display: none; }` e o comentário PENDENTE saem.
- [ ] **Step 5:** `npm run lint`, `npm run check:i18n`, `npm run check:banner`, `npm run build` passam.
- [ ] **Step 6: conferir no navegador (dev, `#profile/rest`), uma passada só:** botão aparece com a cena montada; abrir mostra 5 linhas; apontar o carro, o posto, uma pedra, um cacto, o crânio e uma planta acende só aquele modelo e a linha dele; apontar o chão na frente não acende; apontar cada linha acende o pacote; clicar num modelo abre a aba certa; sair do canvas apaga; `Esc` fecha e devolve o foco; rolar para o Contato fecha; trocar o idioma troca "por/modificado"; com a lista fechada `renderer.info` igual a antes; no modo celular (`resize_window` mobile) e com movimento reduzido, só a lista. Calibrar `uInfla`/`uForca` para baixo se a aura chamar atenção.
- [ ] **Step 7:** commit `feat(rodape): créditos no Descanso, com a aura dos modelos`.

---

### Task 4: Documentação e o `/banner/`

**Files:**
- Modify: `banner/index.html:29` (sai `#creditos { display: none; }`), `.claude/rules/banner.md` (*Créditos e licenças*), `.claude/rules/navegacao.md` (*A Identidade termina no chão*), `.claude/rules/acessibilidade.md`, `.claude/rules/tipografia.md` (a lista entra na tabela de exceções da justificação, se for `<p>`)
- Delete: `~/.claude/projects/-Users-Lucas-Projetos-portifolio/memory/banner-creditos-escondidos.md` e a linha dele no `MEMORY.md`

- [ ] **Step 1:** atualizar os quatro temas com o que o código faz (lista por pacote, aura em casca na `CAMADA_SOBRE`, modo só com a lista aberta, só lista sem hover/movimento reduzido; a lista é o caminho do teclado e a aura é desenho).
- [ ] **Step 2:** `/banner/` volta a mostrar o rodapé de texto: conferir em dev que ele aparece.
- [ ] **Step 3:** apagar a memória e a linha do índice.
- [ ] **Step 4:** `npm run build` passa; commit `docs: créditos no Descanso`.
