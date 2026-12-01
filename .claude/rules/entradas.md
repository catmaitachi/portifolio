---
paths:
  - "src/sections/**"
  - "src/hooks/useDecipher.ts"
---

## Entradas das seções

Como cada seção se apresenta quando vira a ativa, e os dois efeitos que dependem disso: o crachá da
Carreira e a decifragem da bio. A navegação em si está em `navegacao.md`.

### Cada seção entra de um jeito

A moldura é comum — `.bloco[data-ativo]` chega da profundidade: de 0,86× e 8px de desfoque até o
estado natural, com a opacidade (ver `direcao-visual.md`) —, mas **o conteúdo de cada seção
entra com um gesto próprio**. `inicio` tem dois: o zoom da câmera saindo do horizonte, que é só da
abertura, e a assinatura se escrevendo, que numa volta chega pronta (ver *O Início se refaz a cada
volta*).

| Seção | Entrada | Onde |
|---|---|---|
| Sobre | cada bloco chega da profundidade quando aparece na tela (e não quando a seção abre), o líquido dos atributos sobe e as barras do XP e da formação se enchem | `poster/useVisto.ts`, `poster.module.css` |
| Projetos pessoais | a sessão chega da profundidade, e de novo a janela e a ficha a cada troca de aba; as gavetas chegam uma depois da outra, e o ano de commits se desenha da esquerda quando uma abre | `Projeto.module.css` |
| Carreira | o maço de crachás chega do fundo depois do bloco (300ms) e o cordão balança | `Cracha.module.css`, `Cracha.tsx` |
| Música | tudo chega da profundidade: o destaque, depois as capas uma a uma e os retratos por último | `MusicSection.module.css` |
| Jogos | as capas do deque chegam do fundo, a da frente primeiro (e de novo a cada troca de aba); o boneco do Minecraft chega do fundo **quando aparece na tela** (não quando a seção abre) e faz um gesto sorteado | `GamesSection.module.css`, `Boneco.module.css`, `comportamento.ts` |
| Filmes | a película chega da profundidade depois do bloco (300ms), e de novo a cada troca de aba | `FilmsSection.module.css` |
| GitHub | o número grande conta e se enche de luz, a ficha chega linha a linha, um feixe atravessa o céu do ano e o acende, e a nuvem e a lista de linguagens chegam depois | `GithubSection.module.css`, `GithubSection` |

O cartão de projeto anda **72px**, e não é exagero: ele tem 280px de altura, e um pulo de 30px nele
mal se lê. Distância de entrada acompanha o tamanho do elemento.

**As três seções de dado remoto penduram a entrada em `data-ativo`, não no mount**, e a Carreira
faz o mesmo: o atributo aparece quando a seção vira a ativa, o `animation-name`
sai de `none` e a animação recomeça do zero, sem `key` e sem remontar nada. Presas ao mount, elas
rodavam **uma vez só** — no instante em que a resposta do provedor chegava — e voltar para a seção
encontrava tudo já montado, que é justamente a diferença entre uma entrada e um efeito de
carregamento.

Nelas a ordem também é conteúdo, e não decoração:

- em **Música** o destaque entra depois das listas, porque é ele que fica no pé da seção: subir é
  entrar por onde ele está, e a seção se monta de cima para baixo;
- em **Jogos** a capa da frente, que é o destaque, chega **antes** das de trás: é ela que a seção
  existe para mostrar, e uma cascata que começa no que está aberto agora lê como ordem em vez de um
  monte de capas chegando junto;
- em **Filmes** a cascata segue a lista de cima para baixo, com teto de doze posições no atraso:
  numa lista de vinte, o último não pode esperar dois segundos para existir.

Quatro decisões valem para todas, e são o que mantém isso barato e escalável:

- **CSS onde dá, JS só onde não dá.** Três das quatro são `@keyframes` disparados por um atributo
  (`data-entrada`) — compositor da GPU, zero custo de CPU, nada de rAF. Só a decifragem precisa de
  JavaScript, porque ali o que muda é texto, não transformação.
- **A ordem sai de dado que já existe.** `--ordem` nos projetos e nas capas de Música é a posição na
  lista; nos canais, da distância ao centro da grade;
  nos nós da linha do tempo, da posição **na janela** — nunca do índice na lista, que abriria buracos
  no ritmo quando a janela desliza. Acrescentar um projeto, um canal ou um emprego não pede nada no
  CSS.
- **`backwards`, nunca `forwards`.** O estado final dessas animações já é o estado natural do
  elemento; o que precisa ser coberto é o **atraso**. Com `forwards` a animação ficaria segurando o
  elemento depois de terminar, e o `:hover` e as transições do componente parariam de responder.
- **Sem quique.** A primeira versão dos cartões passava do lugar e voltava; era gesto de desenho
  animado e brigava com a régua de 1px do resto da página. O que dá caráter é a ordem das duas
  coisas — a opacidade chega antes do movimento, então o elemento se materializa e só depois assenta.

**Uma entrada não pode correr junto com a do bloco, no mesmo sentido.** O `.bloco` inteiro chega
em 0,9s (`section.module.css`), e é fácil escrever uma cascata que se some a ele em vez de vir depois
dele: foi o que aconteceu em Jogos, quando as capas subiam 22px em 0,6s sem atraso nenhum, e a seção
aparecia **sem entrada nenhuma**. Por isso as cascatas de Jogos e Filmes começam depois de o bloco
assentar (520ms e 300ms), e o maço da Carreira também espera 300ms.

**E a entrada de Jogos já sumiu uma vez sem ninguém ver.** Quando a grade de recentes virou uma faixa,
as regras que aplicavam o keyframe miravam a grade e saíram junto com ela. O keyframe continuou
declarado, o build passou, o console ficou quieto, e a seção passou a aparecer sem entrada nenhuma.
Um `@keyframes` que nenhuma regra usa é o sintoma a procurar depois de mexer na estrutura de uma
seção.

**Quem tem posição escrita pelo JS anima o miolo.** As capas do deque e o cordão do crachá recebem o
`transform` (ou o `left`/`top`) de um rAF, e uma animação de entrada no mesmo elemento o apagaria:
a entrada mora na `.arte` da capa e no `.maco`, dentro do cordão que balança.

Toda entrada usa `--ease-entrada`, e toda transição `--ease-saida` (ver `direcao-visual.md`).

**Seção fora da tela não anima.** `.bloco:not([data-ativo]) *` pausa toda animação que estiver
correndo dentro de uma seção inativa (`section.module.css`). As entradas não sentem isso, porque só
existem com `data-ativo`. Quem sente são os movimentos contínuos (o ponto que pulsa em Música e Jogos, a linha de espera de uma busca), que seguiam rodando com
a seção fora de vista. A barra do que está tocando também para, e a busca que acontece ao voltar a
recoloca no lugar.

### O Início se refaz a cada volta

O Início é só o nome, e o nome é a assinatura (`<luuspz-signature>`, ver `arquitetura.md`), escrita à
mão como na `/abertura/`. Ela substituiu as letras que chegavam do fundo e o brilho que passava por
elas, e a etiqueta "Identidade" e o carrossel de cargos que a cercavam saíram junto (24/11/2026, a
pedido do Lucas). O glitch é preto, e não o azul do componente.

Ela tem **dois relógios**, e o que os separa é a seção já ter saído de cena uma vez (`data-volta`,
estado derivado durante o render, como na Trajetória): na abertura ela começa a se escrever em
`--abertura-nome` (1,35s), e numa volta chega já escrita, com a `fina`, pendurada em `data-ativo`
como as entradas das outras seções. Quem abre o site pelo endereço de outra seção já começa como
volta.

Quatro coisas na ligação (`Assinatura`, em `HeroSection.tsx`) não são detalhe:

- **o componente escreve assim que entra na página**, e não sabe do HUD. O Início só o monta no
  instante `--abertura-nome`, lido do `reset.css` por `getComputedStyle`: o cronograma continua num
  lugar só;
- **a escrita roda em todo carregamento**, como a câmera que sai do buraco negro. O componente
  escreveria uma vez por sessão, e o Início apaga a chave dele (`luuspz-signature:intro`) antes de
  montá-lo. É um detalhe interno do componente, e a constante diz isso;
- **quem sai do Início antes da hora recebe a assinatura pronta**, sem `intro`. Quem chega por
  `#profile/about` passa pelo Início ativo no primeiro render: decidir pelo `ativo` do mount escrevia o
  nome fora de vista. A decisão é pelo `saiu`, recalculado a cada render;
- **o título reserva o lugar** (`height: 1.8em`, as duas linhas da assinatura) desde o primeiro
  quadro.

**A assinatura é `inert`**, e o `<h1>` leva o nome no `aria-label`. O link dela para `luuspz.dev`,
no próprio site, recarregava a página, perdia a tela e repetia a abertura, e era a primeira parada do
Tab (decisão do Lucas, 24/11/2026). O clique e a tecla que pulam a escrita continuam valendo, porque
o componente os ouve na janela.

**Fora de cena o Início fica apagado**, com a mesma transição de 0,9s do `.bloco`. Sem isso a
rolagem de volta mostraria o nome inteiro, e ele sumiria no quadro em que a seção vira a ativa, só
para chegar de novo.

**O glitch da assinatura para fora de cena e na faixa 0 da qualidade.** As animações dela moram no
shadow DOM, que o CSS do site não alcança, e a pausa passa pela variável que o componente lê
(`--luuspz-signature-estado: paused`). O Início não mora num `.bloco`, então a pausa de
`section.module.css` também não o alcançaria. A escrita em si é WAAPI, que a variável não pausa:
quem sai do Início no meio dela a deixa terminar fora de vista.

### O crachá da Carreira só balança quando alguém mexe

O pêndulo do cordão vive no JS, e não num `@keyframes`, porque a entrada, a troca e o arraste somam
no mesmo movimento: cada um é um chute de velocidade, e a gravidade e o atrito os devolvem ao prumo.
**O rAF só existe enquanto ele balança**, e para sozinho quando o giro e a velocidade ficam abaixo de
um fio; fora de cena ninguém chuta, então nada roda. A película de Filmes, ao contrário, anda o tempo
todo em cena, e o laço dela some com a seção.

A geometria e o resto do comportamento estão em `secoes.md` (*Seção "Carreira"*).

### A decifragem da bio

A bio saiu do Sobre com o Pôster (29/11/2026), e o hook (`useDecipher`) continua no título da
película de Filmes. O que está aqui vale para qualquer texto que se decifre.

Um rAF só para todos os parágrafos (um por parágrafo seriam três relógios para o mesmo trabalho), a
15fps. A escrita vai direto em `textContent`: um `setState` por quadro re-renderizaria a seção
inteira para trocar uma string.

**O custo dominante não é o JavaScript, é o layout.** Mudar o texto de um `<p>` justificado e
hifenizado obriga o navegador a remontar as linhas do parágrafo inteiro, e isso pesa muito mais que
montar a string. Todas as decisões de desempenho aqui saem disso:

| Alavanca | O que era | O que é |
|---|---|---|
| `PASSO` (intervalo entre repinturas) | 45ms | **66ms** — é a alavanca principal; menos repinturas, menos relayouts |
| parágrafo que ainda não começou | resorteado a cada quadro | escreve a cifra **uma vez** e para |
| montagem da string | 400 sorteios + `join` de 400 | janela de 48 sorteios + três `slice` nativos |
| `ESCALONAMENTO` | 190ms | **420ms** — sendo maior que metade da duração, no máximo dois parágrafos decifram ao mesmo tempo |

O parágrafo à espera da sua vez era o pior dos quatro: além do trabalho invisível, ele custava um
relayout de texto justificado por quadro para um bloco que nem tinha começado a se decifrar. Além da
janela de 48 caracteres o texto fica na **cifra estática**, sorteada uma vez no setup — o olho só
percebe o embaralhamento na frente de onda.

O alfabeto é só ASCII técnico e Latin-1. A página inteira é IBM Plex Mono, e um glifo que a fonte não
tem vira caixa vazia — o efeito passaria de "texto cifrado" a "fonte quebrada". Katakana e blocos
foram descartados por isso.

**E a regra se confere no `unicode-range` da fonte.** `∆` e `∑` estiveram no alfabeto e não são
Latin-1: nenhum subconjunto de IBM Plex Mono que o Google Fonts serve os cobre, e eles saíam de uma
fonte de sistema com outra largura, justamente o que a cifra não pode ter. Para conferir um glifo
novo, ler o CSS da fonte pedido por um navegador; sem user-agent de navegador o Google responde um
bloco só, sem `unicode-range`.

Dois detalhes que já custaram uma iteração cada:

- **Espaços nunca são embaralhados**, e a hifenização fica **ligada** o tempo todo. Como a fonte é
  monoespaçada e o número de caracteres não muda, preservar os espaços mantém o comprimento de cada
  palavra; e como o navegador não hifeniza uma palavra cifrada — são símbolos, não letras — ela não
  troca de quebra enquanto pisca. Cada palavra que se resolve passa a poder hifenizar e acomoda a
  linha ali mesmo, então **a justificação acontece junto com a decifragem**. Desligar `hyphens`
  durante a animação, que foi a primeira tentativa, guardava todo o reajuste para o último quadro e
  o parágrafo pulava de uma vez.
- **Os textos entram por parâmetro, nunca lidos do DOM.** Numa troca de idioma o React escreve o
  texto novo e só depois o efeito antigo é desfeito: um cleanup que restaurasse "o que estava no nó"
  gravaria o idioma velho por cima do novo, e o efeito seguinte o leria como verdade. Foi assim que
  a bio parou de trocar de idioma para quem já estava na seção. Pelo mesmo motivo o cleanup só
  restaura quando a animação ficou pelo caminho.

Enquanto corre, o contêiner leva `aria-busy`: texto cifrado não é conteúdo. Com
`prefers-reduced-motion` nada disso acontece — o texto já nasce legível.
