# Abertura com a assinatura — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/abertura/` mostra o "Lucas Spiazzi" sendo escrito à caneta, segura 1s e solta o glitch que o `<luuspz-signature>` já tem.

**Architecture:** A intro mora no próprio componente (`public/signature/signature.js`), ligada pelo atributo `intro`. Traços centrais desenhados à mão viram uma máscara animada por `stroke-dashoffset` (Web Animations API). `/abertura/` é uma página HTML solta, como `signature/index.html`, que entra no build como mais uma entrada do Vite.

**Tech Stack:** Web Component em script clássico, CSS, SVG, Web Animations API. `opentype.js` só via `npx`, para extrair os contornos dos glifos uma vez (não entra no `package.json`).

**Spec:** `docs/superpowers/specs/2026-11-12-abertura-assinatura-design.md`

## Global Constraints

- Escrita: "Lucas" ~0,7s, caneta levantada ~0,15s, " Spiazzi" ~0,8s. Depois **1s parado, sem glitch**.
- O glitch entra com `animation-delay: calc(var(--ciclo) * -.6)` (−1,92s com o ciclo de 3,2s). Nenhuma keyframe nova.
- Sem `intro` (ou com `intro="false"`), o componente se comporta exatamente como hoje.
- Intro só na forma em duas linhas: com `one-line` ou `simplified`, o nome aparece pronto.
- `sessionStorage`, chave `luuspz-signature:intro`, em try/catch. Sem storage, a escrita roda sempre.
- `prefers-reduced-motion: reduce`: nome pronto e parado, sem escrita.
- Script clássico, sem `type="module"`, sem dependência nova no `package.json`.
- Não mexer no site atual (`index.html`, `src/`).
- **Antes do primeiro commit:** perguntar ao Lucas se a assinatura que veio sem commit da main (`public/signature/`, `signature/`, `vite.config.ts`, `vercel.json`, `.claude/rules/arquitetura.md`) é commitada antes na main ou entra nesta branch.

## Review Focus

O projeto não tem framework de teste, e a intro é visual. As checagens são expressões rodadas no
navegador (`javascript_tool` no preview), e cada uma tem o resultado esperado ao lado.

1. **Clique na assinatura durante a escrita** navegaria para `https://luuspz.dev`. Esperado: o clique pula para o estado final e não navega. Depois da escrita, o clique volta a ser link.
2. **A fonte não carrega** (offline, Google Fonts bloqueado). `document.fonts.ready` resolve mesmo assim. Esperado: sem escrita, com o nome já pronto na fonte reserva, porque a máscara não bateria com outra fonte.
3. **Aba em segundo plano durante a escrita.** Esperado: o glitch nunca entra antes de 1s depois do último traço. A espera usa `animation.finished` e depois 1s, e não um timer total desde o início.
4. **`sessionStorage` lança exceção.** Esperado: a escrita roda, sem erro no console.
5. **Playground `/signature/` e outros usos sem `intro`.** Esperado: nenhuma mudança visual. O glitch roda desde o primeiro quadro, como hoje.

---

### Task 1: Teste descartável — o traço do "Lucas"

Responde as duas perguntas que o design deixou para quem constrói, antes de desenhar o resto.

**Files:**
- Create (descartável, fora do repo): `$SCRATCHPAD/tracos/lucas.html`, `$SCRATCHPAD/tracos/glifos.svg`

**Interfaces:**
- Produces: (a) o método da máscara, **CSS** (`mask-image: url(#tracos)` na `.camada` branca) ou **SVG** (`<text>` mascarado por cima da célula); (b) o sistema de coordenadas dos traços: `viewBox` em **em** com origem no canto superior esquerdo da `.camada`; (c) os `d` dos traços do "Lucas" e a espessura do traço, em em. Os três vão anotados no fim do spec, em "Deixado para quem constrói".

- [ ] **Step 1:** Com `npx -p opentype.js node <script>`, baixar o TTF da Bonheur Royale (o do Google Fonts, licença OFL) e gerar `glifos.svg`: o contorno de "Lucas" e de " Spiazzi" em `font-size` 1em, com a mesma posição das linhas de `.camada` (line-height .9, `white-space: pre`).
- [ ] **Step 2:** Em `lucas.html`, desenhar os traços centrais do "Lucas" por cima do contorno, na ordem e na direção em que uma mão escreveria (o "L" de cima para baixo e o laço por último, se for assim que a caneta faz).
- [ ] **Step 3:** Ligar a máscara pelo método CSS e conferir no Chrome, no Safari e no Firefox. Se algum falhar, trocar para o método SVG.
- [ ] **Step 4:** Conferir o alinhamento: com a camada mascarada a 50% sobre a camada normal, não aparece sombra dupla em `font-size` 8rem.
- [ ] **Step 5:** Animar os traços com `stroke-dashoffset` em 0,7s e mandar ao Lucas um vídeo ou o preview aberto. **Gate:** ele diz se lê como caneta. Se não ler, voltar ao spec antes da Task 3.
- [ ] **Step 6:** Anotar (a), (b) e (c) no spec. Sem commit do código descartável.

---

### Task 2: A página `/abertura/`

**Files:**
- Create: `abertura/index.html`
- Modify: `vite.config.ts` (`build.rollupOptions.input`), `vercel.json` (`redirects`)

**Interfaces:**
- Produces: `/abertura/` com `<h1><luuspz-signature intro></luuspz-signature></h1>` centralizado em tela cheia, fundo `#0a0a0a`, `font-size` em `clamp()` para caber em 375px sem rolagem horizontal. Mesmo `<head>` do `signature/index.html` (preconnect, ícone, `<script src="/signature/signature.js">`), título `Lucas Spiazzi`.

- [ ] **Step 1:** Criar `abertura/index.html`. Antes da Task 3, o `intro` ainda não faz nada: a página mostra a assinatura com glitch.
- [ ] **Step 2:** Acrescentar `abertura: fileURLToPath(new URL('./abertura/index.html', import.meta.url))` ao `input` do Vite e `{ "source": "/abertura", "destination": "/abertura/", "permanent": true }` aos `redirects`.
- [ ] **Step 3:** Rodar `npm run build`. Esperado: passa, e `dist/abertura/index.html` e `dist/signature/index.html` existem (`ls dist/abertura dist/signature`).
- [ ] **Step 4:** No preview (`npm run dev`, `/abertura/`) em 375×812 e em desktop: `document.documentElement.scrollWidth <= innerWidth` dá `true`, e a assinatura está centralizada.
- [ ] **Step 5:** Commit (depois da pergunta das Global Constraints): `feat(abertura): página /abertura/ com a assinatura`.

---

### Task 3: O atributo `intro` no componente

**Files:**
- Modify: `public/signature/signature.js`, `.claude/rules/arquitetura.md` (a tabela de atributos e uma linha sobre `/abertura/`)

**Interfaces:**
- Consumes: método da máscara, `viewBox` e `d` dos traços (Task 1); a página (Task 2).
- Produces: atributo `intro` (liga com o nome sozinho ou `"true"`, e `"false"` desliga, igual ao `one-line`). Estados no `<a>`: classe `escrevendo` durante a escrita e a espera, nenhuma classe no estado final.

- [ ] **Step 1:** Desenhar os traços do " Spiazzi" pelo mesmo processo da Task 1 e guardar os de "Lucas" e de " Spiazzi" numa constante `TRACOS` no script (dois grupos, um por palavra).
- [ ] **Step 2:** CSS: com `.escrevendo`, `.r`, `.c` e `.fatia` ficam `visibility: hidden` e `.assinatura` fica `animation: none`. A camada branca recebe a máscara. Fora de `.escrevendo`, `.assinatura`, `.r`, `.c` e `.fatia` ganham `animation-delay: calc(var(--ciclo) * -.6)` só quando a intro rodou (classe `pos-intro` no `<a>`, para não mudar a fase de quem não usa `intro`).
- [ ] **Step 3:** `connectedCallback`: se `intro` está ligado, não há `one-line` nem `simplified`, não é `prefers-reduced-motion` e a chave de sessão não existe, põe `escrevendo` e chama `escrever()`. Em qualquer outro caso, estado final direto.
- [ ] **Step 4:** `escrever()`: espera `document.fonts.ready`. Se `document.fonts.check('1em "Bonheur Royale"')` for falso, vai ao estado final. Senão, anima cada traço de `getTotalLength()` a 0 com a duração da palavra repartida pelo comprimento, " Spiazzi" começando 0,15s depois do fim do "Lucas". Quando todos os `finished` resolvem, espera 1s, tira `escrevendo`, põe `pos-intro` e grava a chave de sessão (try/catch).
- [ ] **Step 5:** Pular: enquanto `escrevendo`, `pointerdown` e `keydown` na janela, e `click` no `<a>` com `preventDefault()`, terminam as animações (`finish()`) e vão ao estado final na hora, sem a espera de 1s. Os ouvintes saem no estado final e no `disconnectedCallback`.
- [ ] **Step 6:** Checar no preview de `/abertura/` (sessão limpa: `sessionStorage.clear()` e recarregar):
  - durante a escrita, `getComputedStyle(shadow.querySelector('.r')).visibility` dá `"hidden"`;
  - 1,8s depois do fim do último traço, `.r` está `visible` e `.assinatura` tem `animationDelay` `-1.92s`;
  - recarregar sem limpar: estado final no primeiro quadro;
  - clicar durante a escrita: `location.pathname` continua `/abertura/` e o nome fica pronto com glitch (Review Focus 1);
  - `Object.defineProperty(window, 'sessionStorage', { get() { throw new Error() } })` antes de criar um `<luuspz-signature intro>` novo: escreve, e o console fica sem erro (Review Focus 4);
  - com a fonte bloqueada (requisição de `fonts.gstatic.com` bloqueada no DevTools): sem escrita, nome pronto (Review Focus 2);
  - trocar de aba durante a escrita e voltar: o glitch não entra antes de 1s depois do último traço (Review Focus 3);
  - `/signature/`: o glitch roda desde o primeiro quadro e o `animationDelay` de `.assinatura` é `0s` (Review Focus 5);
  - emulação `prefers-reduced-motion: reduce`: nome pronto, sem escrita.
- [ ] **Step 7:** No Performance do Chrome, gravar a escrita e a entrada do glitch: sem quadros perdidos a 60fps. Repetir a escrita no Safari e no Firefox.
- [ ] **Step 8:** Atualizar `.claude/rules/arquitetura.md`: `intro` na tabela de atributos, e uma linha dizendo que `/abertura/` é a terceira entrada do Vite.
- [ ] **Step 9:** `npm run build` passa. Commit: `feat(signature): atributo intro escreve a assinatura à mão antes do glitch`.
