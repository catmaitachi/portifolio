# Motor 3D genérico — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** separar de `src/banner/` um núcleo three.js genérico em `src/motor3d/` (laço, régua, pausa, créditos, traço, câmera como `Rig`, `acompanhar`), com o banner e o rodapé rodando por cima sem nenhuma diferença visível.

**Architecture:** `criarMotor(canvas, componentes, rig, opções)` é o laço de hoje sem câmera nem luz. A câmera do banner vira `RigOlhar` e a luz vira o componente `Luz(hora)`, os dois em `src/banner/`. `criarBanner` continua com a mesma assinatura e a mesma interface `Banner`, agora como fachada sobre o núcleo.

**Tech Stack:** TypeScript, three.js, Vite; testes puros em `scripts/check-banner.mjs` (esbuild + `node:assert`).

**Spec:** `docs/superpowers/specs/2026-12-01-motor3d-generico-design.md`

## Global Constraints

- `src/motor3d/` só importa `three` e addons dele. Nunca `~/banner`, React ou o resto de `src/`.
- Nenhuma diferença visível no `/banner/` nem no rodapé: enquadramento, olhar, parallax, traço, créditos, realce, régua. Os números de `camera.ts` não mudam.
- `criarBanner(canvas, componentes, opcoes)` e a interface `Banner` (`destruir`, `pausar`, `olharPara`, `creditos`, `realcar`) continuam iguais para o `Rodape`.
- Nada de bandeira por cena no núcleo (`semCeu`, `camera: 'olhar'`).
- A chave da régua passa a ser `motor3d.qualidade`; o `console.warn` do núcleo leva o prefixo `motor3d:`.
- Um rig por motor, sem troca em vida. Nada de `trocarRig`.
- `Componente.olhar?` sai do contrato genérico; quem precisa do olhar recebe por `RigOlhar`.
- Cada tarefa termina com `npm run lint`, `npm run check:banner` e `npm run build` passando.

## Review Focus

1. **O rodapé nasce parado** (troca de tela durante a carga): o `Rodape` chama `olharPara(olhar, true)` logo após criar. Tem de ser seco, como hoje, mesmo antes do primeiro quadro. Prova na Tarefa 3, passo 7.
2. **Sair rápido do rodapé**: no `desligar`, o olhar vai direto ao alvo (`rig.parar()`), mas **não** no `destruir`. Se fosse no destruir, o céu do site subiria de novo depois que o `Rodape` o devolveu. Prova na Tarefa 3, passo 7.
3. **Movimento reduzido**: um quadro por resize, e o `olharPara` parado redesenha na hora. Prova na Tarefa 3, passo 7.
4. **Montagem abortada** (`sinal`): o `destruir` também descarta o rig (o listener de `pointermove` do parallax sai). Prova na Tarefa 3, passo 7.
5. **Os créditos com o laço parado**: apontar e clicar continuam acendendo e abrindo o modelo certo. Prova na Tarefa 3, passo 7.

---

### Task 1: A `Hora` vai para as fábricas (e a linha de base)

**Files:**
- Modify: `src/banner/tipos.ts` (o `Contexto` perde `hora`)
- Modify: `src/banner/ceu.ts`, `src/banner/cenario.ts`, `src/banner/carro.ts` (recebem `hora` na fábrica)
- Modify: `src/banner/index.ts` (para de pôr `hora` no `ctx`)
- Modify: `src/banner/pagina.ts`, `src/scene/rodapeCena.ts` (passam a `hora` às fábricas)
- Create: `docs/superpowers/refs/motor3d/antes/*.png`

**Interfaces:**
- Produces: `Ceu(hora: Hora): Componente`, `Cenario(urlPosto: string, pecas: typeof PECAS_URL, hora: Hora): Componente`, `Carro(def: <tipo atual>, hora: Hora): Componente`. O `Contexto` fica sem `hora`.

- [ ] **Step 1: Capturar a linha de base, antes de mudar qualquer coisa.** Suba o Vite (`http://[::1]:5173/`; ver `banner.md`, "No ambiente de desenvolvimento"). Salve em `docs/superpowers/refs/motor3d/antes/`, em 1440×900 e 390×844:
  - `/banner/`, `/banner/?hora=noite` e `/banner/?arte=luz`;
  - o rodapé da Identidade no início do olhar (o buraco negro saindo), no meio e no fim.

  Anote o que o `?debug` mostra (calls, triângulos, fps) em `docs/superpowers/refs/motor3d/antes/medidas.md`.
- [ ] **Step 2: Tirar `hora` do `Contexto`** e acrescentar o parâmetro `hora` às três fábricas. Troque cada `ctx.hora` / `const { hora } = ctx` pela `hora` do fechamento.
- [ ] **Step 3: Ajustar quem chama.** O `pagina.ts` passa a `escolherHora(...)` já calculada, e o `rodapeCena.ts` passa `NOITE`. O `criarBanner` continua lendo `opcoes.hora` para a luz e o fundo.
- [ ] **Step 4: Verificar.** Rode `npm run lint && npm run check:banner && npm run build`; o esperado é tudo passar. Depois abra `/banner/` e `/banner/?hora=noite`: devem ficar idênticos às capturas.
- [ ] **Step 5: Commit**

```bash
git add src/banner src/scene/rodapeCena.ts docs/superpowers/refs/motor3d
git commit -m "refactor(banner): a hora vai para as fábricas, e não para o contexto"
```

---

### Task 2: Os puros e a biblioteca vão para `src/motor3d/`

**Files:**
- Move (`git mv`): `src/banner/{arte,creditos,regua,toon,realce,traco,tipos}.ts` → `src/motor3d/`
- Modify: `src/motor3d/traco.ts` (`criarTraco` deixa de importar `PALCO`)
- Modify: todos os importadores: `src/banner/{index,ceu,cenario,carro,pagina}.ts`, `src/scene/{Rodape.tsx,rodapeCena.ts,creditos.ts}`, `src/hud/Opcoes.tsx`
- Modify: `scripts/check-banner.mjs` (caminhos de `regua`, `arte`, `toon`, `creditos`)

**Interfaces:**
- Produces: `criarTraco(renderer, arte, ajustes, transparente = false, ancora: [number, number, number] = [0, 0, 0]): Traco`. A hachura fica presa ao ponto `ancora` projetado, onde hoje usa `PALCO.carro.posicao`.
- Produces: `~/motor3d/tipos` com `Componente`, `Contexto`, `Credito`, `CAMADA_SOBRE`, `CAMADA_REALCE`.

- [ ] **Step 1: Escrever o teste que falha.** No `check-banner.mjs`, aponte as seções `regua`, `arte`, `toon` e `creditos` para `src/motor3d/…`. Acrescente uma seção que lê os arquivos de `src/motor3d/` e confere que nenhum importa `~/banner` nem `../banner`:

```js
await secao('motor3d isolado', async (teste) => {
  for (const f of readdirSync('src/motor3d').filter((f) => f.endsWith('.ts'))) {
    teste(`${f} não importa o banner`, () =>
      assert.doesNotMatch(readFileSync(`src/motor3d/${f}`, 'utf8'), /from ['"](~\/banner|\.\.\/banner)/));
  }
});
```

- [ ] **Step 2: Rodar `npm run check:banner`.** O esperado é falhar, porque `src/motor3d/` ainda não existe.
- [ ] **Step 3: `git mv` dos sete arquivos.** Em `traco.ts`, troque `PALCO.carro.posicao` pelo parâmetro `ancora`. O `criarBanner` passa `PALCO.carro.posicao` em `criarTraco`. Atualize todos os imports da lista acima para `~/motor3d/…` (dentro de `src/banner/`, também `~/motor3d/…`).
- [ ] **Step 4: Verificar.** Rode `npm run lint && npm run check:banner && npm run build`; o esperado é tudo passar, inclusive "motor3d isolado". Depois abra `/banner/?arte=luz`: a hachura fica no mesmo lugar da captura.
- [ ] **Step 5: Commit**

```bash
git add -A src/banner src/motor3d src/scene src/hud scripts/check-banner.mjs
git commit -m "refactor(motor3d): régua, traço, realce, materiais e créditos saem do banner"
```

---

### Task 3: O núcleo `criarMotor`, o `Rig`, o `RigOlhar` e a `Luz`

**Files:**
- Create: `src/motor3d/index.ts` (`criarMotor`, `Motor`, `OpcoesMotor`, painel do debug, `__motor`)
- Modify: `src/motor3d/tipos.ts` (acrescenta `Rig`; tira `olhar?` do `Componente`)
- Create: `src/banner/rigOlhar.ts` (`RigOlhar`)
- Create: `src/banner/luz.ts` (`Luz`, com `ambienteDaHora` vindo do `index.ts`)
- Modify: `src/banner/index.ts` (vira a fachada `criarBanner`, com a mesma interface `Banner` e as mesmas `OpcoesBanner`)
- Modify: `src/banner/cenario.ts` (o tipo de retorno ganha `olhar(o: number): void`)

**Interfaces:**
- Consumes: `criarTraco(..., ancora)` e `~/motor3d/tipos` (Tarefa 2).
- Produces:

```ts
// src/motor3d/tipos.ts
interface Rig {
  ligar(camera: PerspectiveCamera, motor: { redesenhar(): void; rodando(): boolean }): void;
  redimensionar(largura: number, altura: number): void;
  atualizar?(dt: number): void;
  parar?(): void;
  descartar(): void;
}
// src/motor3d/index.ts
interface OpcoesMotor {
  reduzido?: boolean; debug?: boolean; arte?: Arte; transparente?: boolean;
  fundo?: ColorRepresentation; pausado?: boolean; sinal?: AbortSignal;
  /** onde a hachura do traço se prende (repassado a `criarTraco`) */
  ancoraTraco?: [number, number, number];
  aoCreditar?(c: Credito): void; aoApontar?(url: string | null): void; aoAbrir?(url: string): void;
}
interface Motor {
  destruir(): void; pausar(sim: boolean): void; creditos(abertos: boolean): void;
  realcar(url: string | null): void; redesenhar(): void;
  readonly camera: PerspectiveCamera;
}
function criarMotor(canvas: HTMLCanvasElement, componentes: Componente[], rig: Rig, opcoes?: OpcoesMotor): Promise<Motor>;
// src/banner/rigOlhar.ts
function RigOlhar(o: {
  olhar: number; desce: number; reduzido: boolean;
  aoOlhar?(subida: number): void;
  aoMudarOlhar?(olhar: number): void;
}): Rig & {
  olharPara(progresso: number, imediato?: boolean): void;
  debugOlhar(posicao: Trio, alvo: Trio, fov?: number): void;
};
// src/banner/luz.ts
function Luz(hora: Hora): Componente;
```

- [ ] **Step 1: `criarMotor` = o `criarBanner` de hoje menos câmera, parallax, olhar e luz.**
  - A câmera é `new PerspectiveCamera(40, 1, 0.5, 1400)`, criada no motor e entregue ao `rig.ligar` logo depois de criada.
  - No `redimensionar`, depois do pixel ratio, do size e do traço, chama `rig.redimensionar(largura, altura)`, e só então os componentes.
  - No `quadro`, chama `rig.atualizar(dt)` antes dos componentes.
  - No `desligar`, chama `rig.parar()` **só se `vivo`**. No `destruir`, chama `rig.descartar()`.
  - `fundo` substitui `hora.ceu[último].cor` no `setClearColor` quando não é transparente.
  - Chave `motor3d.qualidade`. `window.__motor = { info, luz }` com `?debug`. Avisos com o prefixo `motor3d:`.
  - `redesenhar()` desenha se `!rodando && visivel()`.
- [ ] **Step 2: `RigOlhar`.** Leve para ele, sem mudar nenhum número:
  - `baseX/Y/Z`, `px/py`, `alvoPx/Py`, `quadroBase`, `olhar` e `olharAlvo`, além de `orientar()`;
  - a parte de câmera do `redimensionar` (`enquadrar`, `desce` com `retrato` e `setViewOffset`);
  - a inércia do parallax (τ = `TAU` 0,25) e a do olhar (`TAU_OLHAR` 0,3), no `atualizar`.

  Os outros pontos:
  - `olharPara` segue a regra de hoje: seco quando `imediato || reduzido || !motor.rodando()`, e nesse caso chama `motor.redesenhar()`;
  - `parar()` leva o olhar ao alvo e chama `orientar()`;
  - o listener de `pointermove` entra no `ligar` (só com `(pointer: fine)` e sem `reduzido`) e sai no `descartar`;
  - `orientar()` chama `aoOlhar(subidaDoCeu(...))` e `aoMudarOlhar(olhar)`.
- [ ] **Step 3: `Luz(hora)`.** O `montar` cria a `DirectionalLight`, a `AmbientLight` e `cena.environment = ambienteDaHora(ctx.renderer, hora).texture`. O `descartar` dá `dispose` no alvo do PMREM.
- [ ] **Step 4: A fachada `criarBanner`.**
  - Monta `rig = RigOlhar({ olhar: opcoes.olhar ?? 1, desce: opcoes.desce ?? 0, reduzido, aoOlhar: opcoes.aoOlhar, aoMudarOlhar })`. O `aoMudarOlhar` chama o `olhar?` de cada componente que o tenha, para o `Cenario` continuar recebendo o olhar sem saber do rig.
  - Chama `criarMotor(canvas, [Luz(hora), ...componentes], rig, { ..., fundo: hora.ceu[hora.ceu.length - 1].cor, ancoraTraco: PALCO.carro.posicao })`.
  - Devolve `{ destruir, pausar, creditos, realcar }` do motor mais `olharPara` do rig.
  - Com `?debug`, `window.__banner = { info: __motor.info, luz: __motor.luz, olhar: rig.debugOlhar }`.
- [ ] **Step 5: Rodar `npm run lint && npm run check:banner && npm run build`.** O esperado é tudo passar, e `src/motor3d/index.ts` não importar `~/banner`: a seção "motor3d isolado" pega isso.
- [ ] **Step 6: Comparar com a linha de base.** Refaça as capturas da Tarefa 1 em `docs/superpowers/refs/motor3d/depois/`. Elas devem ser iguais às de `antes/`, e o `?debug` deve dar as mesmas calls e os mesmos triângulos, com fps na mesma faixa.
- [ ] **Step 7: Conferir no navegador, item por item (Review Focus).**
  1. Troque de tela enquanto o rodapé carrega e volte: o olhar está onde a rolagem diz, sem animar de 1.
  2. Role rápido até o fim do rodapé e saia para outra tela: o céu do site não fica preso numa subida.
  3. Com `prefers-reduced-motion` emulado: mude o tamanho da janela (um quadro novo) e role pelo rodapé (o olhar salta).
  4. Recarregue e troque de tela no meio da carga: sem erro no console. Volte à Identidade: o parallax ainda responde ao mouse, e só uma vez (sem listener duplicado).
  5. Ligue os créditos no menu, aponte um modelo (acende), clique (abre o pacote) e aponte uma linha da lista (acende o pacote).
- [ ] **Step 8: Commit**

```bash
git add -A src/motor3d src/banner docs/superpowers/refs/motor3d
git commit -m "refactor(motor3d): núcleo genérico com a câmera como Rig; o banner é uma fachada"
```

---

### Task 4: `acompanhar`, o retângulo de um objeto no canvas

**Files:**
- Create: `src/motor3d/projetar.ts` (`retanguloDe`, puro, sem three)
- Modify: `src/motor3d/index.ts` (`Motor.acompanhar`)
- Modify: `scripts/check-banner.mjs` (seção `projetar`)

**Interfaces:**
- Consumes: `criarMotor` (Tarefa 3).
- Produces:

```ts
// src/motor3d/projetar.ts
interface Retangulo { x: number; y: number; largura: number; altura: number }
/** `pontos`: os cantos já projetados, em clip space ([x, y, w] por canto); pixels de CSS relativos ao canvas */
function retanguloDe(pontos: ReadonlyArray<readonly [number, number, number]>, largura: number, altura: number): Retangulo | null;
// Motor
acompanhar(objeto: Object3D, aoMudar: (r: Retangulo | null) => void): () => void;
```

- [ ] **Step 1: Escrever os testes que falham.** Seção `projetar` no `check-banner.mjs`, com `carregar('src/motor3d/projetar.ts')`:

```js
teste('caixa no centro', () =>
  assert.deepEqual(retanguloDe([[-0.5, 0.5, 1], [0.5, -0.5, 1]], 800, 600), { x: 200, y: 150, largura: 400, altura: 300 }));
teste('passa da borda: vem cheio, sem recorte', () =>
  assert.deepEqual(retanguloDe([[-1.5, 1, 1], [0.5, -1, 1]], 800, 600), { x: -200, y: 0, largura: 800, altura: 600 }));
teste('um canto atrás da câmera: null', () =>
  assert.equal(retanguloDe([[0, 0, 1], [0.2, 0.2, -1]], 800, 600), null));
```

  NDC = `x / w`, `y / w`. Pixel: `x = (ndc.x + 1) / 2 · largura`, `y = (1 − ndc.y) / 2 · altura`. Qualquer `w ≤ 0` dá `null`.
- [ ] **Step 2: Rodar `npm run check:banner`.** O esperado é a seção `projetar` falhar com "não carregou".
- [ ] **Step 3: Implementar `retanguloDe`** em `projetar.ts`.
- [ ] **Step 4: Rodar `npm run check:banner`.** O esperado é passar.
- [ ] **Step 5: Implementar `Motor.acompanhar` em `index.ts`.**
  - Por assinatura: `Box3().setFromObject(objeto)`, os 8 cantos `applyMatrix4(camera.matrixWorldInverse)` e depois `projectionMatrix`, guardando `[x, y, w]`. Use vetores e array pré-alocados (sem alocação por quadro).
  - Recalcule depois de cada `desenhar()` e de cada `redimensionar()`.
  - Chame `aoMudar` na hora da assinatura e depois só quando `x`, `y`, `largura` ou `altura` mudar mais de 0,5 px, ou quando passar de/para `null`.
  - Devolva uma função que remove a assinatura. O `destruir` limpa todas.
- [ ] **Step 6: Conferir no navegador.** Com `/banner/?debug`, exponha temporariamente no console `__motor.acompanhar` (só no debug, junto do `info`). Acompanhe o carro e desenhe um `div` com borda absoluto sobre o canvas: o retângulo deve abraçar o carro e seguir o parallax. Tire o print, guarde em `docs/superpowers/refs/motor3d/acompanhar.png`, e mantenha `__motor.acompanhar` no debug.
- [ ] **Step 7: Rodar `npm run lint && npm run check:banner && npm run build`.** O esperado é tudo passar.
- [ ] **Step 8: Commit**

```bash
git add src/motor3d scripts/check-banner.mjs docs/superpowers/refs/motor3d
git commit -m "feat(motor3d): acompanhar dá o retângulo de um objeto no canvas"
```

---

### Task 5: Documentação

**Files:**
- Create: `.claude/rules/motor3d.md` (frontmatter `paths: ["src/motor3d/**"]`)
- Modify: `.claude/rules/banner.md`, `.claude/rules/arquitetura.md`, `CLAUDE.md`

- [ ] **Step 1: `motor3d.md`.** O núcleo e o que ele faz, o `Rig` (um por motor, `rodando()`, `parar` só vivo), `acompanhar` (relativo ao canvas, sem recorte, `null` atrás da câmera, o HTML no mesmo contêiner), a chave `motor3d.qualidade`, `__motor`, e a seção *A régua e o orçamento*, que sai do `banner.md` para cá.
- [ ] **Step 2: `banner.md`.**
  - Na tabela *Os arquivos*: `rigOlhar.ts` e `luz.ts` entram, e os arquivos que foram para `src/motor3d/` saem, com uma linha apontando para `motor3d.md`.
  - Em *Câmera e palco*, diga que o parallax e o olhar moram no `RigOlhar`.
  - Em `paths:`, acrescente `src/motor3d/**`: quem mexe no núcleo precisa saber o contrato do banner.
- [ ] **Step 3: `arquitetura.md` e `CLAUDE.md`.**
  - Na tabela de pastas do `arquitetura.md`, entra uma linha `src/motor3d/`: núcleo three.js genérico, que conhece "nada do projeto (só `three`)".
  - `src/banner/` passa a conhecer `motor3d`, e `src/scene/` e `src/hud/` também conhecem `motor3d` (os puros: `arte`, `creditos`, `tipos`).
  - O parágrafo "O banner 3D" passa a citar o núcleo.
  - Na tabela do `CLAUDE.md`, entra a linha `motor3d.md`.
- [ ] **Step 4: Commit**

```bash
git add .claude/rules CLAUDE.md
git commit -m "docs: o motor 3D genérico"
```
