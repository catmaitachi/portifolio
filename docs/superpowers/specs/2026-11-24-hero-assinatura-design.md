# O Início com a assinatura

Mudança pequena, no site atual (o Início do buraco negro), na branch `nova-direcao`.

## Por quê

O nome do Início passa a ser a assinatura (`<luuspz-signature>`), escrita à mão como na `/abertura/`.
A assinatura já é a cara do Lucas, e o nome em letras de sistema não é.

## O que muda

- O `<h1>` do `HeroSection` perde as letras e o brilho (`brilhoNome`, `letraChega`, `letraTinta`) e
  passa a ter a `<luuspz-signature>`. Fica o `aria-label` com `hero.nome`, e a assinatura entra
  `aria-hidden` para o nome não ser lido duas vezes.
- **A escrita roda em todo carregamento**, porque a câmera sai do buraco negro a cada carregamento.
  Na volta ao Início, a assinatura aparece pronta, com a aparição `fina` no lugar da cascata de letras.
- **O tempo**: o elemento monta, com `intro`, no instante `--abertura-nome` (1,35s), lido do
  `reset.css` por `getComputedStyle`. O cronograma continua num lugar só.
- **A sessão**: antes de montar, o site apaga a chave `luuspz-signature:intro` do `sessionStorage`. A
  constante leva um comentário: é um detalhe interno do componente.
- **Quem chega pelo endereço de outra seção** (o Início começa como volta) recebe a assinatura sem
  `intro`, já pronta.
- **O glitch para fora de cena e na qualidade 0.** No componente entra uma variável CSS
  (`--luuspz-signature-estado`, padrão `running`) no `animation-play-state` das camadas, porque o CSS
  do site não alcança o shadow DOM. As variáveis CSS atravessam o shadow DOM.
- O script entra no `index.html`, como na `/abertura/`, e o JSX ganha o tipo do elemento.
- O tamanho segue a régua do nome de hoje (`clamp` por `vmin`/`vw`), ajustado às duas linhas da
  assinatura. O valor exato se acerta no navegador.

## Fora do escopo

- O link para `luuspz.dev` continua (clicar recarrega o site).
- O cargo girando, a etiqueta e a legenda ficam como estão.
- A paleta: o azul do glitch é a exceção que a assinatura já tem (ver `arquitetura.md`), e agora ela
  entra no site.

## Abordagens

1. **O site comanda** (escolhida): o site monta o elemento na hora e apaga a chave da sessão. O
   componente só ganha a variável de pausa. O custo é o site conhecer o nome da chave.
2. **O componente ganha `intro="always"` e `intro-delay`**: fica mais limpo para outros sites, mas são
   duas opções públicas para manter e pôr no playground, e só este site usa as duas. Recusada.

## O que fica para quem constrói

- O tamanho e o espaço vertical entre a etiqueta, a assinatura e a legenda.
- Conferir o movimento reduzido: o componente já pula a intro e para o glitch.
