---
paths:
  - "src/**/*.tsx"
---

## Acessibilidade

- `aria-label` no nav, no gatilho do menu de opções (`opcoes.abrir`), na régua de qualidade e no grupo de canais — todos vindos de `a11y` no dicionário. **Textos de a11y também passam pelo i18n**,
  nunca literais no componente.
- `aria-current` no item de seção ativo.
- Fichas de carreira inativas ficam `inert`: um leitor de tela não deve encontrar quatro empregos
  empilhados no mesmo lugar.
- Tabular para um controle que o visitante não consegue ver é perder o foco no meio da tela: o que
  está escondido sai da tabulação (`inert` ou `tabIndex -1`).
- **Nenhum cartão é um botão.** O cartão de projeto já foi `role="button"` com um link dentro, o que
  ARIA não permite. Hoje os elementos interativos de Projetos são as abas da sessão (um grupo com
  `a11y.destaques`, cada aba com `aria-pressed`), os botões de rodar e pausar, os links, e as gavetas,
  que são `<details>` e dizem sozinhas se estão abertas. O número de cada projeto é desenho
  (`aria-hidden`). A foto tem o nome do projeto
  como texto alternativo (`a11y.previa`), e o site ao vivo, o mesmo nome como título do iframe.
- **As capas de Música são links com o nome da faixa e dos artistas** (`aria-label`), porque a
  legenda que sobe no hover é desenho (`aria-hidden`) e não aparece para quem não aponta.
- **As capas do deque de Jogos são desenho** (`aria-hidden`): quem usa leitor de tela navega pelo
  painel de baixo, que diz o rótulo, o nome (link para o jogo) e as horas, num `aria-live`. Trocar de
  jogo é pelas setas ←/→ do teclado ou pelos dois passos (`jogos.anterior` e `jogos.proximo`), que
  ficam `disabled` nas pontas e **fora** do `aria-live`. A régua de botões por jogo (`jogos.escolher`)
  existiu de 14/10/2026 até o mesmo dia e saiu: a pilha de capas é desenho e diz a quantidade a quem vê.
- **O avatar da conta da Steam é desenho com nome** (`role="img"`, `jogos.conta.resumo`: o nick, o
  nível e o XP que falta), e o anel é `aria-hidden`. As abas do deque são botões com `aria-pressed`.
- **O boneco do Minecraft é desenho** (`aria-hidden`) dentro de um `role="img"` com o nick e o que
  ele é (`jogos.minecraft.boneco`). Golpe, arraste e gestos são brincadeira para o mouse e o toque, e
  não têm equivalente de teclado: não há informação neles que o rótulo não diga. No LoL, o nível da carta vai
  escrito para o leitor de tela (`comum.oculto`, com `jogos.lol.nivel`), o pódio é uma `<ol>` na ordem
  da maestria (o 1º no meio é só `order` visual), e as partidas são um `<details>`, que já diz se está
  aberto.
- **O aviso legal do LoL abre por um botão** com `aria-expanded` e `aria-controls`; fechado, o texto
  fica `inert`.
- **Os passos ficam `disabled` nas pontas e no lugar, nunca escondidos**, na Carreira e em Jogos:
  um botão que deixa de existir enquanto está focado joga o foco no `body` no meio do gesto. Com um
  item só não há passo nenhum.
- **O maço de crachás da Carreira é desenho** (`aria-hidden`), como o deque de Jogos: a ficha ao lado
  diz o tipo, o período, a empresa, o texto e a stack, e trocar é pelas setas ←/→ ou pelos
  passos. As cartas são botões fora da tabulação, só para o mouse. **O cargo só se vê no crachá**, e
  por isso a ficha o leva escondido da vista (`.oculto`) no começo do título: sem ele, o leitor de
  tela ouviria a empresa e nunca o que se fazia nela.
- **A película de Filmes**: cada quadro é um link com o título, o ano e, nos favoritos, a posição no
  `aria-label`; a segunda cópia da lista (a que fecha a volta) é `aria-hidden` e fora da tabulação. A
  legenda não é `aria-live`, porque troca sozinha a cada poucos segundos, e o foco do teclado traz o
  quadro focado para o meio da tira.
- **O nome da instituição de cada formação é o nome acessível do logo** (`role="img"` com
  `aria-label`, que é o alt de uma imagem de fundo). Os logos já trazem o nome desenhado, e o texto
  repetido embaixo deles saiu da tela; sem logo, ele volta a ser escrito.
- **O menu de opções** tem gatilho com `aria-expanded` e `aria-controls`, e fechado é `inert`. O
  idioma é um `radiogroup` (←/→ trocam, um só na tabulação) e a qualidade um `slider` de 0 a 100 cujo
  `aria-valuetext` avisa quando o valor passa do limite recomendado (`opcoes.acima`). O aviso que
  segura a régua no limite fica numa região `role="status"` sempre presente. `Esc` fecha e devolve o
  foco ao gatilho.
- **A barra de progressão do topo é desenho** (`aria-hidden`): o navegador já anuncia a rolagem, e a
  barra não diz nada que a página não diga. Com `prefers-reduced-motion` ela continua enchendo (é a
  rolagem, e não animação), só sem o brilho.
- Foco visível só para navegação por teclado (`:focus-visible`).
- **Nenhuma região focável apaga o contorno.** A curva do tempo, que existiu na Carreira, tinha
  `outline: none`, e quem chegava pelo teclado não via onde estava. O único `outline: none` que sobra
  é o dos campos do Contato, cujo risco acende no foco e cumpre o mesmo papel.
- **Os rótulos das listas de dado remoto são `<h3>`**, sob o `<h2>` da seção. "Mais tocadas" e
  "Mais ouvidos" são sub-títulos, e é por título que um leitor de tela pula de uma lista para a
  outra. Em Filmes as duas listas viraram abas: botões com `aria-pressed`, e só uma lista existe de
  cada vez.
- O cabeçalho marca a tela em vigor com `aria-current="page"`. A lista de subseções de cada tela
  abre com o foco do teclado como abre com o hover, o botão da tela leva `aria-expanded` e
  `aria-controls`, só a lista aberta entra na tabulação, e a subseção que ocupa a tela leva
  `aria-current`.
- Os ícones de canal do rodapé têm o nome do canal como rótulo (`aria-label`), e a imagem é `alt=""`,
  porque o rótulo já diz o que ela diz. O canal sem endereço não é link: é `role="img"` com
  `a11y.emBreve` ("TikTok (em breve)"). Fora do Início a barra fica `inert`.
- **As telas fora de vista são `inert`**: montadas para guardar a rolagem, mas fora do foco e da
  árvore de acessibilidade. A tela aberta recebe o foco (sem entrar na tabulação) para o teclado
  rolá-la.
- **`prefers-contrast: more`** sobe todos os textos acima de 4,5:1 e as linhas junto, redefinindo só
  os tokens de cor do `reset.css`. O desenho padrão é apagado de propósito, e boa parte dos rótulos
  fica abaixo do WCAG AA (ver `pendencias.md`); quem pede contraste ao sistema recebe a mesma página
  com tudo legível.
- **Os créditos dos modelos 3D são um `role="switch"`** no menu de opções (`aria-checked`, nomeado pelo
  rótulo à vista), e ligado a lista de links (uma linha por pacote, o texto inteiro no nome do link) é o caminho do teclado. O traço que
  acende e o rótulo junto do ponteiro são desenho (`aria-hidden`), só para o mouse.
