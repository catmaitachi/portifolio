## Como o projeto se divide

| Pasta | Papel | Conhece |
|---|---|---|
| `api/` | Funções sem servidor (Vercel). O único código que roda fora do navegador. | `src/data/` (só o tipo) |
| `src/data/` | A forma dos dados de fora, do jeito que a interface os consome. | nada |
| `src/engine/` | Motor de cena em canvas 2D. Uma camada por elemento visual. | nada do projeto |
| `src/content/` | Dicionários JSON, tipos e registro de imagens. | nada |
| `src/i18n/` | Idioma corrente, detecção e persistência. | `content` |
| `src/scene/` | Ponte React ↔ motor e a cena de cada seção, e o rodapé 3D da Identidade (`Rodape`, que é o único a importar a cena de `src/banner/`, por `import()` em `rodapeCena.ts`). `creditos.ts`, o canal dos créditos dos modelos 3D, liga o `Rodape` ao menu de opções e importa direto o `motor3d/creditos.ts`, que é puro. | `engine`, `banner`, `motor3d` (os puros: `arte`, `creditos`, `tipos`), `content` |
| `src/navigation/` | As telas (`Tela`), o cabeçalho (`SectionNav`), o endereço e o título da aba. | `content`, `i18n`, `sections/types` |
| `src/hud/` | Anéis, mira, menu de opções (idioma, qualidade, versão), ícones dos canais, o medidor da supernova e a barra de progressão da rolagem (`Progresso`). | `i18n`, `content`, `scene/qualidade` (o canal da régua), `scene/creditos` (o dos créditos 3D), `motor3d/creditos` (puro) |
| `src/sections/` | Uma pasta por seção, mais o `SectionProps` e as peças que mais de uma usa (`EstadoRemoto`, `PerfilExterno`) e o botão de passo (`.passo`, em `section.module.css`). | `content`, `i18n`, componentes, `scene/qualidade` (só Projetos, para saber se a máquina aguenta um site ao vivo) |
| `src/components/` | Peças genéricas (`Figure`). | nada |
| `src/hooks/` | Hooks transversais (`useReducedMotion`, `useArrowKeys`, `useDecipher`, `useInclinacao`, `useRemoto`). | nada |
| `src/banner/` | A cena do `/banner/` sobre o motor: a câmera (`RigOlhar`), a luz e os componentes (céu, cenário e carro). | `motor3d` (só `three` além dele) |
| `src/motor3d/` | O motor 3D genérico (three.js): laço, régua, pausa, traço, créditos, a câmera como `Rig` e `acompanhar`. | nada do projeto (só `three`) |

A dependência só aponta para baixo nessa tabela. **Nenhuma seção importa outra**, e nenhuma sabe qual
é a sua vizinha nem em que tela mora. Recebe duas coisas (`ativo` e `indice`), e o número vem por
prop porque é a posição dela na tela, não um texto. Quem sabe em que tela e em que seção o visitante
está é o `App`; quem arranja as seções de uma tela é a `Tela` (ver `navegacao.md`).

O alias `~` aponta para `src/`: mover um arquivo de pasta não quebra os imports dos vizinhos.

## A assinatura (`/signature/`)

A assinatura é um Web Component, `<luuspz-signature>`, em `public/signature/signature.js`, para usar
em outros projetos (inclusive React) com uma tag `<script>`. Não usa React, motor nem nada de `src/`.
Mora em `public/` para ter endereço fixo (`luuspz.dev/signature/signature.js`), sem hash de build.
`signature/index.html` é o playground: carrega o script e tem controles para cada atributo e para o
tamanho. O fundo acompanha o `dark-mode`, e embaixo sai a tag pronta para copiar, só com o que foge
do padrão. Ela entra no build como
segunda entrada do Vite (`build.rollupOptions.input`), e o `vercel.json` redireciona `/signature`
para `/signature/` (no dev, só a forma com barra a acha; sem ela cai no SPA).

| Atributo | Padrão | O que faz |
|---|---|---|
| `dark-mode` | `"true"` | `"false"` troca o texto branco por `#0a0a0a`, para fundo claro |
| `primary-color` | `#002FA7` | a cópia da direita e as fatias |
| `secondary-color` | `#2454FF` | a cópia da esquerda |
| `one-line` | desligado | o nome numa linha só ("Lucas Spiazzi") |
| `simplified` | desligado | "luuspz" no lugar do nome, e também no `aria-label` do link |
| `intro` | desligado | o nome é escrito à mão, fica 1s parado, e o glitch entra pelo surto (ver abaixo) |

`one-line`, `simplified` e `intro` ligam com o atributo sozinho ou com `"true"`, e `"false"` os desliga.
O texto curto já está em cada cópia, escondido: ligar `simplified` é CSS, sem montar o glitch de novo.

O tamanho é o `font-size` do elemento (padrão 4rem). `--luuspz-signature-estado: paused`, escrita no
elemento ou num ancestral, congela o glitch: o CSS de fora não alcança o shadow DOM, mas as variáveis
o atravessam. Pelo mesmo caminho, `--luuspz-signature-tinta` troca a cor do texto, e vale mais
que o `dark-mode`.

**O Início do site usa a assinatura no lugar do título**, `inert` (sem o link) e com `intro`, e um script clássico no
`index.html` (`./signature/signature.js`, relativo pelo `base: './'`); o tipo do JSX está em
`src/luuspz-signature.d.ts`. A ligação está em `entradas.md`. **No site o glitch é preto**
(`primary-color` e `secondary-color` em `#000`) e o texto é `--tx-forte`, e não o branco puro (24/11/2026,
a pedido do Lucas: o puro saltava do resto da página): a exceção de cor abaixo vale para a assinatura
solta, e não para dentro da paleta monocromática.

A assinatura é um link para `https://luuspz.dev`:
o `<a>` leva o nome no `aria-label`, e as quatro cópias são `aria-hidden`, então o leitor de tela lê
"Lucas Spiazzi" uma vez. Três coisas na implementação não são detalhe:

- **é script clássico, e não módulo**: um `<script type="module">` de outro domínio exige CORS, e
  a Vercel não manda o cabeçalho;
- **a fonte é injetada no `<head>` do documento**, porque um `@font-face` declarado dentro do shadow
  DOM é ignorado pelo navegador;
- **`dark-mode` é texto, e não booleano**: em React, `dark-mode={false}` pode tirar o atributo em
  vez de escrevê-lo, e o padrão volta. Escreva `dark-mode="false"`.

- **A paleta monocromática não vale aqui**: o texto é branco e o glitch à Aranhaverso é azul,
  em duas cópias deslocadas atrás do branco (`#2454FF` à esquerda, `#002FA7` à direita) e em fatias
  `#002FA7` por cima dele, as três a 77% de opacidade (por `color-mix`, porque a animação das
  fatias já usa `opacity`). São dois surtos por ciclo de 3,2s. Uma versão mais intensa (três surtos, o branco rasgando em faixas) foi testada
  e recusada: forte demais, e meio-termo dela também não ficou melhor.
- Também foram testados e recusados um VHS leve (chiado, varredura, tracking, tremor) e uma estrela
  desenhada à mão depois do "Lucas" (de traço uniforme, de pena e com pingos de grafite).
- **Toda `.camada` é `position: relative`.** Sem isso, as cópias com `transform` (as azuis) pintam
  acima da branca, que não tem, e a ordem do DOM deixa de valer.
- **As poses são em `steps(1)`**, seguradas como animação "em dois", não interpoladas.
- O sobrenome começa com um espaço literal (`white-space: pre`), que é o recuo pedido em relação ao
  "L".

### A intro (`/abertura/`)

`/abertura/` é a terceira entrada do Vite e mais um redirect sem barra no `vercel.json`: a assinatura
em tela cheia com `intro`, primeira peça da versão nova do site (branch `nova-direcao`; spec e plano
em `docs/superpowers/`). A escrita leva 0,7s no "Lucas", a caneta levanta por 0,15s, e o " Spiazzi"
leva 0,8s, com os pingos dos is por último. Depois vem 1s parado. Roda uma vez por sessão
(`sessionStorage`, chave `luuspz-signature:intro`); clique ou tecla pulam para o fim, e o clique
durante a escrita não segue o link.

- **Os traços são desenhados à mão** (`TRACOS`, em em) sobre os contornos da fonte, um por letra e na
  ordem da mão, com 0,1em de espessura. A fonte só tem contorno preenchido, sem o esqueleto da caneta,
  e animar o contorno desenharia a borda das letras.
- **A máscara é SVG, não CSS.** `mask-image: url(#id)` numa camada HTML não pinta nada no Chromium,
  dentro ou fora do shadow DOM. Durante a escrita, um `<svg>` na mesma célula do grid mostra o texto
  em `<text>` mascarado pelos traços, e as camadas HTML esperam escondidas. No fim o SVG sai e elas
  voltam. O `viewBox` é em em×100, e não em em: texto SVG em `font-size` 1 escalado erra o
  posicionamento dos glifos.
- **O glitch nasce no surto**: `animation: none` durante a escrita e depois `animation-delay` de −60%
  do ciclo. Sem o `none`, mudar o atraso não reinicia uma animação que já está rodando.
- **Espera pela folha da fonte, e só então `document.fonts.load`.** Antes de a folha chegar não existe
  `@font-face` para carregar, e o `load` resolve vazio. A pergunta é se a face já está em
  `document.fonts`, e não se o `<link>` tem `sheet`: o Firefox liga o `sheet` antes de a folha chegar.
  Se a fonte não vier em 3s (`PRAZO_FONTE`), o nome aparece pronto: a máscara não bate com a fonte
  reserva, e uma rede que descarta pacotes deixaria a tela vazia por 20s ou mais.
- **Qualquer clique ou tecla pula; só o que mira a assinatura deixa de seguir o link** (`composedPath`).
  Em outro site que use `intro`, o primeiro clique num botão ou link da página não pode ser engolido.
- O 1s parado conta do fim do último traço, e não do começo, então com a aba em segundo plano o
  glitch nunca entra antes da hora.

## O banner 3D (`/banner/`)

`/banner/` é a quarta entrada do Vite e mais um redirect sem barra no `vercel.json`: o hero da versão nova,
uma cena three.js em tela cheia (um carro parado numa estrada do deserto, ao crepúsculo, ao lado de um
posto). A cena mora em `src/banner/` e roda no motor genérico de `src/motor3d/` (ver `motor3d.md`); os dois
**não conhecem React nem o resto de `src/`**; os modelos passam por um pipeline (`npm run banner:modelos`) que aplica um contrato por modelo; e a lógica pura é conferida por
`npm run check:banner`. O `three` sai num chunk próprio (`manualChunks`, no `vite.config.ts`). Tudo o mais
está em `banner.md`, que só carrega quando a sessão toca nesses arquivos.

## Projetos servidos em subcaminho

`luuspz.dev/kittens/` é a landing page do [kittens](https://github.com/catmaitachi/kittens), que
continua publicada no GitHub Pages pelo repositório dela. O `vercel.json` só repassa o caminho
(rewrite, a URL não muda), então um deploy lá aparece aqui sem tocar neste repositório.

- **O redirect de `/kittens` para `/kittens/` não é enfeite.** A página usa caminhos relativos
  (`./assets/...`); sem a barra final eles resolvem na raiz do portfólio e nada carrega.
- Não há conflito com a navegação: o endereço das seções é hash (`#personal/music`), nunca caminho.
- Outro projeto no mesmo esquema é mais um par redirect + rewrite com o nome dele.
