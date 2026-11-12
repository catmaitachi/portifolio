# Abertura com a assinatura (logo reveal)

Branch `nova-direcao`. Primeira peça da versão nova do site.

## Por quê

O site novo tem que ser a cara do Lucas, e a assinatura (`<luuspz-signature>`) já é. A abertura
apresenta o nome do jeito que uma assinatura nasce: escrita à mão, e só depois vem o glitch.

## Objetivo

- Tela cheia, fundo escuro, o "Lucas Spiazzi" escrito traço a traço, como caneta.
- Terminada a escrita, o nome fica **1s parado, sem glitch**. Depois o glitch entra com um surto e
  segue no ciclo de 3,2s que já existe.
- Fica em `/abertura/`, página própria igual a `/signature/`, sem React nem o motor do site atual.

## Fora do escopo

- O que vem depois da abertura. A versão nova ainda não existe, então a página termina na
  assinatura viva, em loop.
- Mexer no site atual (`index.html`, `src/`).

## Anti-objetivos (falhou mesmo funcionando)

- A escrita parece uma cortina abrindo, e não uma caneta.
- Aparece um quadro na fonte reserva antes da Bonheur Royale.
- O glitch começa antes de passar 1s com o nome parado.
- O traço anda contra a direção da escrita.

## Abordagens

1. **Traços centrais desenhados à mão, como máscara animada por `stroke-dashoffset`** ← escolhida.
   É a única que lê como caneta, e o custo é desenhar os caminhos à mão.
2. Revelar da esquerda para a direita com `clip-path`. Barata, mas é exatamente a cortina dos
   anti-objetivos.
3. Animar o contorno dos glifos (o `stroke` da fonte). Desenha a borda das letras, e não o traço,
   então parece um esboço técnico.

## Como (decidido)

- A intro mora **no próprio componente**, ligada pelo atributo `intro`. Sem `intro`, o
  `<luuspz-signature>` se comporta como hoje em todos os outros usos.
- A escrita só começa depois de `document.fonts.ready`. Até lá, o nome fica invisível.
- Ordem: "Lucas" (~0,7s), a caneta levanta (~0,15s), " Spiazzi" (~0,8s). Depois 1s parado.
- O glitch entra pelo **surto que já existe**: as animações `r`, `c`, `fatia` e `tranco` ligam com
  `animation-delay` negativo de 60% do ciclo (−1,92s), e o primeiro quadro já é o surto. Nenhuma
  keyframe nova.
- Clique ou tecla pulam direto para o estado final (escrito + glitch).
- Primeira visita da sessão (`sessionStorage`) com a escrita completa; nas seguintes, o estado
  final direto. Leitura e escrita em try/catch: sem storage, a escrita roda sempre.
- `prefers-reduced-motion`: o nome aparece pronto e parado, como já faz o componente hoje.
- `/abertura/` entra como mais uma entrada do Vite (`build.rollupOptions.input`) e mais um
  redirect `/abertura` → `/abertura/` no `vercel.json`, igual ao `/signature`.

## Deixado para quem constrói

- **Primeiro, um teste descartável só com "Lucas"** para ver se o traço lê como caneta. Se não ler,
  voltamos aqui antes de desenhar o "Spiazzi".
- Como a máscara chega ao texto. Proposta: durante a intro, um SVG com o mesmo texto (`<text>` na
  Bonheur Royale) mascarado pelos traços, na mesma célula do grid, que some no fim e deixa a camada
  branca de HTML no lugar. O alinhamento entre o SVG e o HTML se confere sobrepondo os dois a 50%.
- A espessura do traço da máscara: o bastante para cobrir a parte mais grossa de cada letra.
- Se o `one-line` e o `simplified` ganham intro. Por padrão não: só a forma em duas linhas.

### O que o teste do "Lucas" decidiu (aprovado pelo Lucas)

- **Método SVG.** `mask-image: url(#id)` numa camada HTML não renderiza nada no Chromium, nem
  dentro do shadow DOM nem fora. A intro é um `<svg>` na mesma célula do grid, com o texto em
  `<text>` mascarado pelos traços, e a camada branca de HTML fica invisível até o fim.
- **Coordenadas:** `viewBox` em em×100, com origem no canto superior esquerdo da `.camada`. A linha
  de base do "Lucas" fica em 0,65em e a do " Spiazzi" 0,9em abaixo (hhea da fonte: ascender 0,78,
  descender 0,38, line-height 0,9). Largura 2,484em, altura 1,8em. Pintado de vermelho por cima do
  HTML, o SVG cobre o branco sem franja.
- **Traços:** um caminho por letra, em em, com 0,1em de espessura (0,08 deixava pontas do "c" e do
  "s" de fora, e a espinha do "S" de Spiazzi pediu 0,1) e pontas redondas.

## Pronto quando

- 60fps no Performance do Chrome durante a escrita e a entrada do glitch.
- Funciona no Chrome, no Safari e no Firefox.
- Sem quadro na fonte reserva, e o glitch parado por 1s depois da escrita.
- `npm run build` passa, e `/abertura/` e `/signature/` saem no `dist/`.
