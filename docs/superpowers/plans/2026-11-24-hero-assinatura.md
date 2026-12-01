# O Início com a assinatura: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o `<h1>` do Início do site atual passa a ser a `<luuspz-signature>`, escrita à mão no instante `--abertura-nome` de todo carregamento.

**Architecture:** o site comanda. O `HeroSection` monta o elemento com `intro` só no instante da abertura e apaga a chave da sessão antes. O componente ganha uma única variável CSS para pausar o glitch.

**Tech Stack:** React 19, CSS Modules, Web Component clássico em `public/signature/signature.js`.

**Spec:** `docs/superpowers/specs/2026-11-24-hero-assinatura-design.md`

## Global Constraints

- O cronograma continua só no `reset.css`: o instante vem de `--abertura-nome`, lido em tempo de execução, nunca de um 1,35 copiado.
- A chave da sessão é `luuspz-signature:intro`.
- A variável de pausa é `--luuspz-signature-estado`, com padrão `running`.
- O site roda em subpasta (`base: './'`): o script entra por caminho relativo, `./signature/signature.js`.
- O `<h1>` mantém `aria-label={t.hero.nome}`, e a assinatura entra `aria-hidden="true"`.
- Não há framework de teste no projeto. A prova é `npm run lint`, `npm run build` e o navegador do painel.

## Review Focus

1. **Quem abre o site por `#…` de outra seção:** a assinatura vem pronta, sem escrita escondida rodando fora da tela (Task 2, passo 5).
2. **Recarregar a página:** a escrita roda de novo, porque a chave da sessão foi apagada (Task 2, passo 5).
3. **Movimento reduzido:** nada de espera de 1,35s com o título vazio. A assinatura monta na hora e aparece pronta (Task 2, passo 5).
4. **Sair do Início e voltar:** o glitch pausa fora de cena e a assinatura volta com a `fina`, sem reescrever (Task 2, passo 5).
5. **O espaço do título antes de a assinatura montar:** a etiqueta e a legenda não pulam quando ela chega (Task 2, passo 5).

---

### Task 1: a pausa do glitch no componente

**Files:**
- Modify: `public/signature/signature.js` (o `CSS` e o comentário do cabeçalho)

**Interfaces:**
- Produces: a variável CSS `--luuspz-signature-estado` (`running` | `paused`), lida dentro do shadow DOM. Quem está fora a escreve no próprio `<luuspz-signature>` ou num ancestral dele.

- [ ] **Passo 1:** no `CSS`, uma regra `.assinatura, .assinatura * { animation-play-state: var(--luuspz-signature-estado, running); }`. Uma linha de comentário explica o porquê: o CSS de fora não alcança o shadow DOM, mas as variáveis o atravessam.
- [ ] **Passo 2:** no cabeçalho do arquivo, uma linha sobre a variável, junto da linha do tamanho.
- [ ] **Passo 3:** abrir `/signature/` no painel e escrever `luuspz-signature { --luuspz-signature-estado: paused }` pelo `javascript_tool`. Esperado: o glitch congela. Sem a variável, ele volta a correr.

### Task 2: a assinatura no Início

**Files:**
- Modify: `index.html` (o script)
- Modify: `src/vite-env.d.ts` (o tipo do elemento no JSX)
- Modify: `src/sections/hero/HeroSection.tsx`
- Modify: `src/sections/hero/HeroSection.module.css`

**Interfaces:**
- Consumes: `--luuspz-signature-estado` (Task 1); `useReducedMotion()` de `~/hooks/useReducedMotion`; o estado `saiu` que o `HeroSection` já tem.

- [ ] **Passo 1:** `index.html` ganha `<script src="./signature/signature.js" defer></script>` antes do `main.tsx`. Os dois são adiados e rodam em ordem, então o elemento já está definido quando o React monta.
- [ ] **Passo 2:** em `vite-env.d.ts`, `declare module 'react'` com `JSX.IntrinsicElements['luuspz-signature']`, as props de `HTMLElement` mais `intro?: 'true'`.
- [ ] **Passo 3:** no `HeroSection`, o `<h1 className={styles.nome} aria-label={t.hero.nome}>` passa a conter `{montada && <luuspz-signature aria-hidden="true" intro={escrever ? 'true' : undefined} />}`. Saem `letras`, `meio` e o mapa de letras.
  - `montada`/`escrever`: se o Início começa fora de cena (`saiu` inicial verdadeiro) ou com movimento reduzido, monta já e sem `intro`.
  - Senão, um efeito que roda só no mount lê `parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--abertura-nome'))` em segundos e arma um `setTimeout`. No disparo, chama `sessionStorage.removeItem('luuspz-signature:intro')` dentro de `try` e monta com `intro`. A constante da chave leva a linha `// detalhe interno de public/signature/signature.js: apagá-la faz a intro rodar em todo carregamento`.
  - O comentário de bloco do componente troca as letras e o brilho pela assinatura.
- [ ] **Passo 4:** no módulo, saem `letraChega`, `letraTinta`, `brilhoNome`, `.letra`, o degradê do `.nome`, a regra de movimento reduzido do degradê, a regra da qualidade 0 do brilho e `--hero-brilho`. O `.nome` reserva o lugar com `height: 1.8em` e `line-height: 1`, e passa o tamanho a `luuspz-signature { font-size: 1em }`. O valor parte do `clamp` atual e se acerta no navegador para as duas linhas. Entram três regras:
  - `.secao[data-volta][data-ativo] .nome { animation: fina 0.9s ease-out var(--hero-nome) both; }`
  - `.secao:not([data-ativo]) luuspz-signature { --luuspz-signature-estado: paused; }`
  - a mesma pausa sob `:global(:root:has(canvas[data-qualidade='0']))`
- [ ] **Passo 5:** `npm run lint` e `npm run build` sem erro. No painel (`npm run dev`), em desktop e em `mobile`:
  - carregar a página: os anéis se formam e a escrita começa com o nome, sem o nome antigo antes;
  - recarregar: escreve de novo;
  - rolar para outra seção e voltar: o glitch pausa fora e volta com a `fina`, sem reescrever;
  - abrir por `#` de outra seção e subir: a assinatura já está pronta;
  - movimento reduzido (`resize_window` não emula; conferir por `matchMedia` falso/verdadeiro no `javascript_tool` ou pelo sistema): monta na hora;
  - a etiqueta e a legenda não pulam quando a assinatura chega;
  - `read_page`: o `<h1>` diz "Lucas Spiazzi" uma vez.

### Task 3: a documentação

**Files:**
- Modify: `.claude/rules/entradas.md` (*O Início se refaz a cada volta*: a tabela perde o brilho, e o nome vira a escrita da assinatura)
- Modify: `.claude/rules/secoes.md` (onde o Início e o brilho do nome aparecem)
- Modify: `.claude/rules/arquitetura.md` (a assinatura agora também mora no Início, a chave apagada e a variável de pausa)
- Modify: `.claude/rules/motor.md:285` (na faixa 0 o que para no Início é o glitch, e não o brilho)
- Modify: `src/styles/reset.css` (o comentário da abertura: "o brilho do nome" vira "o glitch da assinatura")

- [ ] **Passo 1:** atualizar os cinco com o que ficou de fato, inclusive o tamanho final.
- [ ] **Passo 2:** `grep -rn "brilhoNome\|letraChega\|hero-brilho" src .claude` sem nada do Início que ainda descreva o que saiu.
- [ ] **Passo 3:** commit único das três tasks, depois da verificação.
