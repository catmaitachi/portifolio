---
paths:
  - "src/sections/**"
---

## Seção "Sobre": o Pôster

**Direto e com apelo visual, para quem só passa os olhos** (29/11/2026). O Lucas achou que o dossiê
tinha texto demais e que quase ninguém leria os parágrafos. O Sobre virou uma coluna só, com muito
ar e o mesmo vão entre as seções (`--vao`: 220px, 140px no celular), e o tom pessoal passou para as
formas. Escolhido num ensaio (`docs/superpowers/refs/sobre/ensaio-sobre.html`, aba A+), com spec e
plano em `docs/superpowers/`. Os componentes moram em `about/poster/`.

A ordem: **Abertura, Perfil, Competências, Propósito, Valores e Formação.** Cada bloco depois da
abertura tem o título centrado em versalete com um fio que desce (`Bloco`), e **não há parágrafo em
nenhum**.

- **A abertura**: o retrato (`PortraitCard`, com a inclinação) com uma moldura deslocada atrás e, ao
  lado, "Um humilde *desenvolvedor*.", com a palavra acesa (`sobre.abertura`, marcadores `{0}` e
  `trechos`). Embaixo, o nome completo e `sobre.dados` em colunas separadas por fios. O nome em
  título e o cargo saíram: repetiam o Início. No celular a abertura empilha e fica no eixo, com o
  retrato, a frase e os dados centrados.
- **O Perfil é uma ficha de personagem**, sem caixa em volta (`Ficha`), com um d20 no centro do topo
  que rola uma vez quando a ficha aparece:
  - **o XP** vai do último aniversário ao próximo (`xpDoAno`, com `NASCIMENTO` de `shared.json`),
    calculado na hora: o nível cheio de um lado e o próximo em contorno do outro, a barra com os
    doze meses marcados, o ponto "hoje" pulsando, as duas datas (`Intl.DateTimeFormat`) e "faltam N
    dias". No celular sai a data do meio e o rótulo "hoje", que caía em cima de "Experiência";
  - **quatro atributos de carreira** (Raciocínio, Carisma, Criatividade e Resiliência), cada um
    com um ícone (cérebro, óculos de sol, lâmpada e montanha) que **se enche de líquido até o
    nível** (`Liquido`). Sem número, sem modificador e sem abreviação: o nível é só a altura da
    água. A forma fechada de cada ícone recorta a água (o cérebro é uma silhueta fechada porque
    as duas metades finas não seguravam o líquido), há uma segunda onda mais clara atrás e bolhas
    subindo, e o contorno inverte onde a água passa (`mix-blend-mode: difference`). O líquido sobe
    quando a ficha aparece. Os níveis são de brincadeira (ver `pendencias.md`). No celular os
    atributos ficam dois por dois;
  - **os defeitos saíram** (1/12/2026, a pedido do Lucas). Eram quatro frases curtas no pé da
    ficha, em itálico e entre aspas, e com eles saiu a face itálica da fonte no `index.html`.
- **As Competências** são a Esteira de hoje, sem frase de efeito (ver adiante).
- **O Propósito é uma frase grande**, com as palavras-chave acesas: "Tecnologia que cuida das
  *pessoas* e do *planeta*, construída junto com a *IA*."
- **Os Valores são selos** (`Selos`): três carimbos redondos com o valor escrito duas vezes em
  volta do círculo (`textPath`), girando devagar e mais rápido sob o mouse, e o desenho no meio
  (coração, folha e balança). O texto em volta é desenho, e o valor vai escrito para o leitor de tela.
- **A Formação é porcentagem** (`Formacao`): o logo, o estado, o curso e uma barra contínua com o
  número (`pctFormacao`: `feito/total`, 100 quando concluída). Nada de períodos à vista. O que está
  em curso vem primeiro.

**Cada bloco chega da profundidade quando aparece na tela** (`useVisto`, com 20% à vista, uma vez
só), e o mesmo `data-visto` sobe o líquido e enche as barras. Com movimento reduzido tudo já nasce no
lugar: ícones cheios, barras cheias e selos parados.

**Fora de cena nada do Pôster anima.** A pausa de `.bloco` não basta, porque o shorthand
`animation` vence a regra (a mesma lição da Esteira): `.poster:not([data-ativo])` pausa com
`!important`, **e inclui `::before`**, porque o `*` não alcança pseudo-elemento e o ponto "hoje" é
um.

O dossiê que existia antes (a ficha presa à esquerda com o retrato e os campos, as seções de texto
que se decifravam, a formação com a onda em pé da Trajetória e o medidor de linhas) saiu inteiro,
com `sobre.secoes`, `SecaoDossie`, `Onda`, `Medidor` e o `AboutSection.module.css`. Os parágrafos
de Perfil, Propósito e Valores ficam no git.

### A ocupação: a Esteira

**Quatro áreas numa linha, ligadas por um fio de 1px, no bloco Competências do Pôster** (`ocupacao/Ocupacao.tsx`):
Engenheiro de Software, Designer Criativo, Desenvolvedor Fullstack e Builder AI-Native ("AI-Native
Builder" em inglês; era Engenheiro de IA até 28/11/2026), nessa ordem.
O pedido do Lucas foi que o visitante saísse pensando "domina várias áreas e entrega de ponta a
ponta", e o fio é essa frase desenhada. Escolhida numa vitrine (27/11/2026,
`docs/superpowers/refs/sobre/ensaio-ocupacao.html`, spec em `docs/superpowers/specs/`) contra
crachás lado a lado (quatro peças paralelas não dizem "ponta a ponta") e um índice vertical.

- **Apontar (com mouse), focar pelo teclado ou clicar abre a área**: o ícone anima, o fio acende do
  começo até ela (`--ate`), os losangos até ali enchem e a descrição abre por baixo (`0fr` → `1fr`), com
  o texto chegando da profundidade. O clique fixa (`aria-expanded`); no toque só o clique abre, porque
  o navegador emula o `pointerenter` e o card ficaria preso aberto (`estadoCard`, em `estado.ts`).
- **Ao fechar, o ícone termina o ciclo em curso** antes de voltar ao repouso (`ateParar`, pelo relógio
  e pelo ritmo de cada ícone, com teto de 4s). Pelos eventos de animação não deu: o navegador os
  atrasa e agrupa.
- **Os ícones**: a Planta (os módulos se desenham, os pacotes correm até a base), A Noite Estrelada
  (Van Gogh, domínio público, traço lido da pintura, numa moldura com filete e emendas; um lápis a
  desenha e as estrelas piscam), a Requisição (vai, o servidor pisca, volta, a página se preenche) e o
  mascote do Claude Code (os 36 quadros do GIF com os tempos originais, em contorno). **Todos têm o
  mesmo tamanho na tela**: o `viewBox` de cada um é o lado maior do desenho em repouso dividido por
  50/64, e `--k` compensa o traço.
- **O que o navegador mediria vem pronto** (`ocupacao/gerado.ts`, de `npm run ocupacao:icones`): a
  linha do tempo do lápis, os percursos dos pacotes e os quadros do Claude. Os `@keyframes` gerados
  têm nome global e entram pela variável `--anim`, porque o CSS Modules renomearia o nome. A conta é
  conferida por `npm run check:ocupacao`. O extrator dos quadros do Claude é
  `scripts/ocupacao/clawd.py`, e o GIF de entrada fica fora do git.
- **No celular** os cards empilham e cada um leva o trecho de fio até o próximo, em pé à esquerda: um
  card aberto muda de altura, e um fio só sairia do lugar.
- **Todo título tem duas linhas**, quebrando depois da primeira palavra (`duasLinhas`): só o
  Fullstack quebrava, e destoava (Lucas, 1/12/2026). O espaço continua no texto para o leitor de tela.
- **As descrições são uma frase curta, sem ponto**, escritas pelo Lucas (1/12/2026). Descrição vazia
  ainda mostra o reservado.

- Retrato (`PortraitCard`): inclina seguindo o ponteiro com brilho especular (`hooks/useInclinacao`,
  ver `direcao-visual.md`). Ele escreve **direto no `style`** num rAF coalescido: um `setState` por
  `pointermove` re-renderizaria a seção dezenas de vezes por segundo para mudar dois números.

---

## Seção "Projetos pessoais"

**Só projeto pessoal, e o que aparece de cada um vem do GitHub.** O que foi trabalho para alguém mora
na Carreira, e aqui fica o que é dele. A escolha é a dedo, em `shared.json → projetos`, e o resto é o
que o repositório diz de si, lido por `api/github` (ver `dados.md`).

**Sem escolha nenhuma, a seção diz isso** (`projetos.vazio`), na mesma linha dos estados de dado
remoto, e não chama a função. Escolhidos que não voltam, porque são privados, foram renomeados ou
apagados, caem no vazio de sempre. A função aceita doze por consulta.

### A sessão e as gavetas

**Dois andares, e a escolha de cada um é a dedo** (`shared.json → projetos`): `destaques` são os
projetos com site no ar, e `outros` os secundários. Escolhido numa vitrine em 13/10/2026
(`.design/projetos-previews/`), para a quantidade de projetos deixar de pesar na cota de fotos do
microlink (ver `dados.md`): antes cada projeto com site pedia uma foto ao abrir a seção.

**Em cima, a sessão** (`Sessao`): os destaques **rodando ao vivo** numa janela só, um por vez, com
uma aba para cada. Não há limite de destaques; as abas ficam numa linha e rolam de lado quando não
cabem. Embaixo da janela, uma barra diz o estado ("rodando ao vivo", com o ponto que pulsa, ou
"pausado"), o endereço, e tem o botão de pausar; depois vem a ficha do projeto em duas colunas.

- **O site chega rodando, sem clique, e há três freios.** Ele só existe com a seção em cena (fora
  dela a janela fica vazia, sem site e sem foto). Numa máquina que a régua de qualidade mede
  **abaixo de 0,5** (`NIVEL_MINIMO`, o `Q_RES` do motor, ver `motor.md`), a 30 quadros, ou com
  movimento reduzido, a sessão chega **pausada**. E quem pausa ou roda na mão decide pelo resto da
  visita.
- **A régua é consultada uma vez, quando a seção entra**: o nível escolhido na mão, ou o ideal que a
  cena mediu (o nível em vigor, enquanto ela mede). Um site que já roda não é pausado no meio.
- **Pausada, a janela mostra a foto do site**, de `api/preview`, com o botão "rodar ao vivo" no meio.
  É o único momento em que a foto é pedida: numa máquina boa a seção não gasta captura nenhuma.
- **Enquanto o site carrega, um feixe varre a janela** de cima para baixo sobre uma malha de pontos,
  com "carregando o site" no canto, e a barra diz "conectando", sem o ponto que pulsa. O site chega
  por cima, do desfoque ao foco, quando o `load` vem (`data-pronto` no `<iframe>`, escrito no nó como
  o `hidden` das fotos), e é o CSS que troca o texto da barra, por `:has()`: o React não sabe que o
  site chegou. Escolhido numa vitrine (13/10/2026) contra um esqueleto de página e anéis de sinal;
  antes era o texto no meio com um risco que corria, e a barra já dizia "rodando ao vivo" com a
  janela vazia. Sem movimento, ficam a malha e o texto.
- **O site roda mais largo que a janela e é reduzido** (`--zoom`, 0,72 no desktop e 0,5 no celular),
  em CSS, para se ver como num computador.
- **Com um destaque só não há abas**, pela regra dos passos da Carreira e de Jogos. Com mais de um,
  ←/→ trocam de aba enquanto a seção está ativa.
- **A janela não tem barra de navegador**, e nunca teve as três bolinhas do macOS depois da primeira
  versão: a barra embaixo dela é a legenda da figura.

**Embaixo, as gavetas** (`Gaveta`): os secundários, em geral sem site, uma linha cada, sob o título
"Outros projetos". A linha diz o número, o nome, a descrição, a linguagem principal e o ano de commits
em miniatura; aberta, **o retrato do projeto é o ano de commits**, grande e com os meses riscados
(um traço por commit, no dia em que aconteceu), ao lado do texto inteiro, dos tópicos, das linguagens
e dos números. Não há janela nem foto na gaveta: se ela tiver site, ele é só mais um link. São
`<details>` com o mesmo `name`, então abrir uma fecha a outra.

**A numeração é uma só**: se os destaques vão até o 05, a primeira gaveta é a 06.

**Cada andar existe sozinho, e nada quebra se a escolha estiver incompleta:**

| Escolha | O que se vê |
|---|---|
| só destaques | a seção acaba na ficha do destaque, sem título de lista |
| só gavetas | a seção é só as gavetas, a partir do 01, sem o título delas; nenhum site é carregado |
| destaque sem site | desce para o topo das gavetas, em vez de abrir uma aba com a janela vazia |
| nada | `projetos.vazio`, sem chamar o GitHub |

Detalhes que vieram da vitrine anterior e continuam:

- **As linguagens são trechos**: uma barra de 3px dividida pelo tamanho de cada uma, um degrau de
  branco por trecho, porque a paleta não tem outra coisa, e a mesma amostra na legenda liga um ao
  outro. As três maiores têm nome; o resto vira um último trecho, o mais apagado. Na linha da gaveta
  vai só a barra.
- **Estrela e fork só aparecem quando existem**: um "0" em cada projeto pessoal diria menos sobre o
  projeto do que sobre a contagem.
- **O nome é o do repositório, legível**: `Controlador_Tuya` vira `Controlador Tuya` (`nome.ts`), e o
  `id` continua sendo o nome de verdade.
- A descrição, os tópicos e o nome chegam no idioma em que foram escritos no GitHub: é dado, e não
  interface.

**A vitrine saiu.** De 09/2026 a 13/10/2026 cada projeto era uma linha, com a foto do site numa
janela e um botão que trocava a foto pelo site ao vivo, e as linhas alternavam de lado. Saiu porque
cada projeto com site custava uma foto por dia, e a lista não podia crescer.

**A órbita saiu.** Antes a seção era um carrossel em órbita 3D de cartões desenhados como bilhete de
missão (`useOrbit`, `ProjectCard`), com giro por clique, arraste, setas e traços-índice. Ela mostrava um
projeto por vez e escondia os outros atrás de um giro, e não tinha onde pôr o site de cada um. Com ela
saíram a `LuzRasante` (o fio de luz que corria pela borda do bilhete) e o arraste desta seção.

---

## Seção "Carreira"

**Trabalho de verdade, contado como a bio.** A seção guarda o profissional inteiro, em três
categorias: extensão, freelance e emprego, que é o trabalho remunerado constante, do estágio à CLT. A
lista foi refeita com esse critério e ficou só com o que é contribuição real: trabalhos de curso,
monitorias e participações em evento saíram, porque não passavam a credibilidade que a seção existe
para passar.

**Maço de crachás + ficha.** Cada experiência é um crachá, e todos pendem do mesmo cordão, um atrás
do outro (`Maco`, em `Cracha.tsx`); a ficha da escolhida fica ao lado, e no celular o maço vai para
cima. Escolhido numa rodada da skill `inspiration` (30/09/2026), depois de três refazer: a primeira
leva (terminal, índice e constelação) foi achada com pouca personalidade, a segunda trouxe o crachá
sozinho, e a escolhida é a mistura que o Lucas pediu, **o maço de uma variação com a lateral de
texto do crachá sozinho**. Antes era a órbita (ver *A órbita saiu*).

- **O crachá da frente é a escolhida**, em cor cheia; os de trás recuam 16px cada, encolhem e
  apagam, e mostram o **período numa orelha** embaixo do da frente. Clicar numa orelha traz aquele à
  frente. Cinco ficam à vista (`VISIVEIS`), e o resto se esconde atrás deles; a ordem dá a volta, mas
  **a navegação não é circular**: as pontas da lista são pontas.
- **O cordão é um pêndulo** (`usePendulo`): um chute soma velocidade, a gravidade puxa para o meio e o
  atrito segura. Ele chega balançando quando a seção entra, balança de novo a cada troca, e arrastar
  de lado o empurra (`touch-action: pan-y`: o arraste vertical continua rolando a página). O rAF **só
  existe enquanto ele balança** e escreve direto no `style` (`rotate` e `--torce`, que gira o cartão no
  próprio eixo pela velocidade, como um crachá de verdade). Com `prefers-reduced-motion`, nada
  balança.
- **O crachá é do portador, e a ficha é do trabalho: nada é dito nos dois.** O crachá tem a marca
  de quem o emitiu, por máscara (a silhueta; sem marca, a sigla), o nome de quem o usa
  (`hero.nome`) grande, o cargo embaixo, e a **stack como código de barras**, seis barras por
  tecnologia pela conta do nome, sem os nomes. A ficha tem o tipo e desde quando, a empresa como
  título, o texto e a stack nomeada em chips. Na primeira versão o cartão repetia quase tudo da
  ficha (tipo, cargo, empresa, período, e a stack três vezes: barras, nomes no cartão e chips);
  escolhida entre quatro divisões (30/09/2026). A fita é impressa com o nome, como toda fita de
  crachá, e o brilho segue o ponteiro sobre o da frente, como na carta do retrato.
- **O cartão é em pé** (3:4, `--cracha-ar`): a marca ocupa o que sobra da altura, o nome fica sob um
  risco, e o código de barras corre na largura inteira. Com a marca numa foto deitada (1,7:1) ele
  saía pequeno e quadrado; na proporção de um cartão de verdade (54 × 86) ficou alto demais ao lado
  da ficha. A coluna é `clamp(220px, 22vw, 260px)`.
- **O maço é desenho** (`aria-hidden`), como as capas do deque de Jogos: quem usa leitor de tela
  navega pela ficha e pelos passos, e as cartas são botões fora da tabulação.
- **A ficha abre com uma linha**: o tipo e "desde" o período (`experiencia.cracha.desde`); depois a
  empresa como título (link quando há `url`), o parágrafo e a stack em chips. A posição ("01 / 03")
  saiu da linha: a contagem entre os passos já a diz, e com uma experiência só não diz nada. O
  trilho vertical que ela tinha (índice, risco e tipo em pé) também saiu. A ficha começa na altura do crachá, e não da
  fita (`--fita-h`).
- Navegação: clicar numa orelha, as setas ←/→ (sem foco, enquanto a seção está ativa) ou os passos de
  38px embaixo da ficha, que apagam nas pontas. **Com uma experiência só, os passos não aparecem** e
  o maço é um crachá.

**As fichas se empilham na mesma célula do palco** (`grid-area: 1 / 1`) e só a escolhida aparece,
com opacidade e 18px de deslocamento. O palco tem a altura da ficha maior, então trocar não o faz
pular. Antes a altura era fixa (`--exph`), com as fichas em `position: absolute`, e um texto mais
longo passava do palco.

- **O texto é um parágrafo, e não uma lista.** As três atividades numeradas liam como relatório; um
  `<p>` justificado, como a bio, conta o que o trabalho foi na voz de quem o fez. Ele não repete o nome
  da empresa, que já é o título.
- **O título (a empresa) vira link** quando a experiência tem `url`, marcado só por um sublinhado de 1px que
  acende sob o ponteiro, sem ícone.
- **No celular o título e o texto se afastam um pouco mais** (`--exp-bloco-gap`): ali o texto corre
  na largura inteira, e com o espaçamento de desktop título e parágrafo liam como um bloco só.
- **A marca da empresa não fica na ficha.** Ela já foi um fundo grande à direita (no celular o texto
  passava por cima), o pé da ficha (onde um parágrafo longo a reduzia a quase nada), o canto de cima
  à direita, ao lado do cargo, e o centro da órbita. Hoje mora no crachá.

### A órbita saiu

Entre 27 e 30/09/2026 a seção foi uma órbita vista de lado (`Orbita`, `orbitaGeometria`): cada
experiência um corpo girando sobre a linha de uma elipse, uma volta por minuto, e escolher trazia o
corpo para a frente pelo caminho da órbita. Saiu pelo maço de crachás. Com ela saíram o
`a11y.experiencia` (o nome do grupo da órbita) e a regra de a posição inicial ser pintada num
`useLayoutEffect`. A lição dela continua valendo para qualquer coisa que ande num traço: **o que anda
num traço é calculado pela mesma conta que desenha o traço**.

### A curva saiu

Antes a seção era uma curva em onda (`TimelineCurve`, `useTimeline`, `timelineGeometry`,
`useVagas`): a onda ancorada no tempo, uma janela de seis eventos (quatro no celular) que deslizava
por arraste, o trecho aceso cortado por `clipPath`, pulsos SMIL correndo pela linha e duas ondas
opostas na entrada. Saiu na mesma rodada, pela órbita. Duas lições dela continuam valendo, e a
órbita as segue: **o que anda num traço é calculado pela mesma conta que desenha o traço**, e
**a data é rótulo, não posição**. A formação do Sobre continua com a sua onda em pé (`Onda`), que é
desenho próprio e não dependia dos arquivos que saíram.

---

## Seção "GitHub" (título: Estatísticas)

**Na tela ela se chama Estatísticas** (`nav.github` e `github.titulo`, "Statistics" em inglês), a pedido
do Lucas; no código, no endereço (`#journey/github`) e nesta documentação continua sendo GitHub, que é
de onde o dado vem. O ícone do perfil ao lado do título segue dizendo qual é a fonte.

**O que o GitHub registrou do último ano**, na Trajetória, entre a Carreira e os Projetos. Os Projetos
mostram cada repositório; esta seção mostra o ano de trabalho inteiro. O dado vem de `api/atividade`
(ver `dados.md`), uma vez por entrada, e a seção só desenha: as contas moram na função.

Escolhida numa rodada do /inspiration (29/09/2026, modo hard), misturando as direções: o **Céu** para
o ano, o **cartaz** para os números e a **nuvem de ícones** para as linguagens, que foi sugestão do
Lucas (o Icon Cloud do Magic UI). As três foram harmonizadas numa física só, **tudo se acende**:

- **o cartaz**: um número grande só, os commits do ano, em contorno, que se enche de luz de baixo para
  cima enquanto conta (o corte seco do título do Contato, com a variável própria `--gh-cheio`, sem
  `@property`, ver `direcao-visual.md`). As outras contas ficam numa ficha pontilhada ao lado:
  contribuições, dias com código, maior sequência, dia mais cheio, repositórios com commits e desde
  quando. Na vitrine o céu tinha o próprio total em destaque, e dois números gigantes brigavam; o total
  foi para a ficha;
- **o céu do ano** (`CeuDoAno`): 53 semanas por 7 dias, cada dia uma estrela com tamanho e brilho pela
  raiz do número do dia, e os dias vazios como pontos quase apagados. Ao entrar, um feixe de luz
  atravessa as semanas e o céu acende atrás dele. Apontar um dia mostra a data e o número com um risco
  até a estrela, e acende a coluna da semana, escrevendo direto nos nós. **No celular o céu rola de
  lado** (largura mínima de 680px) e abre no fim, que é o agora: espremidas em 390px as 53 semanas
  ficavam ilegíveis;
- **as linguagens** (`NuvemDeLinguagens`): uma esfera de Fibonacci girando, com estrelas entre os
  ícones, e cada ícone do tamanho do peso da linguagem. O bloco tem a largura do cartaz e do céu, mas
  **quem cresce é a legenda, não a nuvem**: ela fica em 360px (`--gh-nuvem`) e a legenda vai até a
  borda. Uma versão esticou a nuvem até 520px para preencher o vão, e ficou desproporcional. Ícones e
  estrelas acompanham o tamanho da nuvem (as medidas são de uma de 300px, multiplicadas pela escala).
  O título diz de onde vem o dado, "Linguagens de todo o código que publiquei": sozinho, "Linguagens"
  não dizia se era do ano, de um projeto ou do perfil.
- **os ícones das linguagens são do Devicon e não moram no projeto.** `api/atividade` procura cada
  linguagem que o GitHub devolve no Iconify, numa cascata (o Devicon simplificado em uma cor, depois o
  original, que a nuvem pinta de branco), e entrega o SVG junto com o dado; sem ícone, a nuvem desenha
  a sigla num círculo fino, como um elemento da tabela periódica. Uma linguagem nova amanhã ganha
  ícone sozinha. Escolhido numa terceira vitrine contra o File Icons e as siglas puras; antes eram
  arquivos do Simple Icons guardados em `assets/`, que cobriam só as linguagens de hoje. O SVG só vira
  imagem no canvas, nunca entra no DOM como marcação. Os ícones são do Simple Icons (CC0), guardados
  em `assets/linguagens/` e pintados de branco no canvas; linguagem sem ícone aparece pela sigla.

Três ajustes da nuvem saíram das observações da vitrine e valem para o que vier:

- **arrastar gira na direção da mão**: a face da frente acompanha o ponteiro. Na demo ela ia ao
  contrário;
- **a escolhida se destaca na própria nuvem**: vem para a frente pelo menor giro, cresce, ganha um
  anel, e as outras recuam. A nuvem para de girar enquanto há uma escolhida;
- **a legenda ao lado tem medida fixa** (a Legenda compacta, escolhida numa segunda vitrine contra
  uma régua de peso e um anel de rótulos): um cabeçalho de altura fixa diz a linguagem em foco (posição,
  peso, o nome e um risco do tamanho do peso) e uma grade de chips iguais, quatro por linha (dois no
  celular), lista todas com a escolhida acesa. Na demo era um nome grande que mudava de largura a cada
  escolha. Os chips são também o caminho do teclado e do leitor de tela (`aria-pressed`, e o cabeçalho
  é uma região `aria-live`); o canvas é desenho.

O laço da nuvem só roda com a seção ativa, na tela e com a aba visível. No toque, o arraste vertical
continua rolando a página (`touch-action: pan-y`) e o horizontal gira.

---

## Seções "Música", "Jogos" e "Filmes"

As três do lado pessoal, e as únicas da página que mostram dado que não é do projeto. De onde ele
vem, e por que precisa de uma função sem servidor, está em `dados.md`; aqui está o que se vê.

**Música e Jogos separam o que é *agora* do resto**, e não é economia de desenho: é o que o dado
pede. Em Música o destaque fica em cima e o resto embaixo; em Jogos o destaque é a capa da frente do
deque e o resto vem atrás dela. Misturá-los sem distinção apagaria a diferença que a seção existe
para mostrar. Filmes não tem destaque: todo filme é passado.

**E as três precisam funcionar caladas.** Ninguém escuta música o dia inteiro nem está sempre numa
partida, então o destaque tem dois estados e o segundo é o comum: sem nada tocando, o lugar passa a
ser a última faixa ouvida, com o rótulo dizendo que ela é passado. Uma seção que só funciona enquanto
o dono está de fone é uma seção quebrada na maior parte do dia. O ponto que pulsa ao lado do rótulo é
o que separa um estado do outro.

| | Destaque | Resto |
|---|---|---|
| Música | o que está tocando: capa, faixa, artista e a barra de progresso | as oito mais tocadas numa parede de capas, e os oito mais ouvidos numa fileira de retratos |
| Jogos | jogando agora, ou o último jogado: a capa da frente do deque, com o painel embaixo | os das duas últimas semanas, atrás dela no deque |
| Filmes | não tem: todo filme é passado | uma lista escolhida a dedo e os últimos assistidos, em duas abas de película |

**Música é uma vitrine de capas.** O destaque abre a seção, sem caixa em volta, com a capa grande.
Embaixo, as oito mais tocadas são uma **parede de capas**, e apontar uma a traz para o foco: as outras
apagam, perdem a cor e desfocam de leve, e o nome sobe de dentro da capa apontada (o `focus-cards` da
Aceternity, refeito com `:has()`, sem JavaScript). Os oito mais ouvidos fecham numa fileira de
retratos redondos, sem cor até serem apontados. Escolhida entre três direções num preview; antes, o
resto eram duas listas de texto e o destaque ficava no pé da seção, numa caixa chanfrada como a de
Jogos. **Sem hover** (toque), a legenda não teria como aparecer, e vai para baixo da capa, com a
parede em duas colunas.

**Tocando, o rótulo leva um equalizador**: quatro traços de 1px subindo e descendo, cada um no seu
tempo, ao lado do ponto que pulsa. **Calado**, o rótulo diz há quanto tempo foi a última faixa ("Tocou
por último · há 9 horas"), escrito pelo `Intl.RelativeTimeFormat` no idioma da página, sem texto de
dicionário para a frase.

**Calado, a capa do destaque perde a cor.** A seção é sobre o que está tocando *agora*, e um
destaque em cor cheia afirmaria isso mesmo com o rótulo dizendo o contrário.

**E no mobile ele não muda de forma.** Empilhar a capa sobre o texto foi a primeira versão e estava
errada: dobrava a altura do bloco justamente na tela onde ela é mais disputada, e o que está tocando
deixava de ser reconhecível de relance por ter virado outro desenho. Ali quem cede é o texto, que já
corta com reticências — cortar um título é mais barato que reorganizar o bloco.

**A capa leva à faixa, e cada artista ao seu perfil.** A capa é a maior superfície do bloco e a
primeira coisa que o olho encontra, e era a única parte dele que parecia clicável sem ser; hoje ela é
um link para a mesma faixa que o nome ao lado, e inclina ao ser apontada como as outras artes da
página. Os artistas são **um link cada**, e é por isso que a faixa carrega uma lista em vez do nome já
juntado (`data/types.ts`): numa faixa de dois, o nome inteiro apontando para o primeiro seria uma
resposta errada disfarçada de link. Quem só precisa da linha, como a legenda das capas, junta a lista na
hora de desenhar.

**A barra do que está tocando anda sozinha, em CSS.** O que chega do Spotify é um instantâneo, e sem
nada ela ficaria parada por vinte segundos e daria um salto a cada resposta. Uma animação linear do
ponto atual até o fim, durando o que falta da faixa, mostra o tempo passando sem custar um quadro de
JavaScript; a `key` do elemento carrega o progresso, e é assim que cada resposta a reinicia em vez de
continuar a anterior.

Três coisas em volta dela, e cada uma resolve um problema diferente:

- **a cabeça.** Uma linha de 1px crescendo devagar é quase imperceptível de relance: o que se lê num
  medidor é a **borda**, não a área preenchida. Um traço curto e aceso encostado à direita do
  preenchimento viaja de graça com a mesma animação de largura;
- **um brilho passa por ela.** É o degradê e o ciclo de 8,4s que o nome do Início tinha antes da assinatura, e o
  keyframe é **copiado** para o módulo de Música, porque CSS Modules escopa os dois lados do nome de
  uma animação (ver `hud.md`). O que se compartilha são os números, não a declaração;
- **o tempo decorrido é o único JavaScript ali.** Escrito uma vez, o número ficaria vinte segundos
  parado ao lado de uma barra que anda, o que é pior que não ter número. Um `setInterval` de 1s
  escreve direto em `textContent`, como a decifragem da bio: um `setState` por segundo
  re-renderizaria a seção inteira para trocar quatro caracteres. O relógio parte do progresso que
  veio e a resposta seguinte o recoloca no lugar, então a deriva nunca passa de uma repetição.

**O ícone do serviço fica na linha do título, à direita, e leva ao perfil.** Quem lê "o que anda
tocando no meu Spotify" quer o perfil em seguida, e sem o link a seção é uma vitrine sem porta. Ele
é sobre a seção inteira, não sobre nenhum item dela, e por isso não desce para o conteúdo: ali ele
fecha a linha horizontal que o título abre. O componente é um só (`sections/PerfilExterno.tsx`), a
marca vive em `shared.json → perfis` porque nome próprio não se traduz, e seção sem perfil não
desenha nada. As três do lado pessoal têm o seu: Spotify, Steam e Letterboxd. **Em Jogos ele fecha
a linha do título da Steam**, e não a do título da seção, que fala de três jogos (vitrine de
14/10/2026).

**Jogos é um mosaico de três jogos com um sistema só** (vitrine de 14/10/2026, a opção "Afinado",
em `.design/jogos-previews/`): a Steam em cima na largura toda, o LoL largo e o Minecraft estreito
embaixo, como antes, mas agora cada um tem o seu título com risco (`<h3>`), **todo vão cai numa
escala de cinco degraus** (`--e1` a `--e5`: 8, 16, 24, 48 e 96; 32 e 64 no celular, em `.secao`) e
**capas, carta, pódio e boneco pisam numa linha de chão na mesma altura** (`--chao`, o centro do
pedestal do boneco, três texels acima do pé). Antes a Steam não tinha título e grudava no cabeçalho
da seção, o LoL tinha um `<h3>` e dois `<h4>`, e a régua da vitrine mediu onze vãos diferentes, um
por rodada em que cada jogo foi desenhado. As colunas de baixo são as de cima ao contrário (7 | 5
contra 5 | 7), e o topo do LoL tem a altura do palco do boneco (`--andar-h`) para os dois chãos
caírem na mesma linha.

**Jogos é um deque em profundidade** (`Deque`, em `GamesSection`). Os banners (a arte `header`
460x215 da loja da Steam) ficam um atrás do outro num trilho que recua no eixo z: a da frente é a
escolhida, em cor e em foco, e as de trás e as que já passaram formam **pilhas** dos dois lados dela, escurecem, perdem a cor e
desfocam um pouco pela distância. Embaixo, o painel diz o que a da frente é: o rótulo, o nome (link
para a página do jogo) e as horas da quinzena e do total. Escolhido numa rodada da skill `inspiration`
(reactbits/DepthCarousel, com os números reduzidos), e teve a maior nota da rodada.

- **O destaque abre o deque**: o que está aberto agora, ou o último jogado, é a capa da frente ao
  chegar, e os recentes vêm atrás dele sem repeti-lo. O rótulo diz qual dos dois estados é, com o
  ponto que pulsa só quando é agora, e passa a "Duas últimas semanas" para as capas de trás.
- **A posição anda por uma mola num rAF** que escreve direto no `style` de cada capa; o React só sabe
  do alvo, que muda no fim de um arraste, num clique numa capa (também nas bordas da pilha), nas setas ←/→ do teclado (sem foco, enquanto a
  seção está ativa) ou nos passos de baixo. Durante o arraste a posição segue o dedo sem mola
  (90px por capa), e soltar arredonda para a mais perto. Sem movimento, a troca é direta.
- **As capas são desenho** (`aria-hidden`): quem usa leitor de tela navega pelo painel de baixo, que diz o
  nome, as horas e leva à página do jogo.
- A entrada anima o **miolo** da capa (`.arte`), porque o `transform` da capa é da mola.
- **A quantidade é a pilha** (ajuste do Lucas, 14/10/2026, depois de achar a Steam desperdiçando
  espaço no desktop): a que já passou **não sai mais**, fica na pilha da esquerda, e as de trás na
  da direita, e cada capa a mais é uma borda a mais. A espessura de cada fila diz quantos jogos faltam
  e quantos já passaram, e é por isso que a régua de traços saiu. O primeiro passo é largo (a vizinha
  mostra metade da cara) e os seguintes são estreitos (`passoDaPilha`): o deque se mede, num
  `ResizeObserver`, para a última capa caber na largura que ele tem (de uns 20px por capa no desktop
  a uns 3px no celular, sempre ≥ 2). As capas também recuam em z e o **ponto de fuga fica na linha do
  chão** (`perspective-origin`), então todas continuam em pé e só encolhem para ela, e a silhueta da
  fila vira uma escada que desce. O clique numa borda leva até o jogo: o alvo se guarda no
  `pointerdown`, porque com o ponteiro capturado o alvo do `pointerup` é o deque.
- **A Steam tem três linhas** (mesmo ajuste): **a conta e as abas**, a conta à esquerda e as abas à
  direita (`space-between`; o risco entre elas saiu em 16/10/2026, porque as duas já não são vizinhas); **o deque**, na largura toda; e **o jogo**, com o rótulo, o título e as horas no meio e
  as setas coladas nos lados, **bem sutis** (só a ponta, no tom dos rótulos, sem caixa; 44px de toque, e
  apagam nas pontas). Os passos de anterior e próximo **voltaram**, numa versão leve, no lugar da régua;
  o `.passo` de 38px continua sendo da Carreira. O título tem duas linhas reservadas, e com uma só fica
  no meio da reserva.
- **No celular** a ordem é a mesma, centrada: a conta, as abas, as capas, e o texto com as setas dos dois
  lados logo abaixo delas, para ver o jogo e trocá-lo ao mesmo tempo (as colunas são 44px | texto | 44px).
  A carta do LoL também fica centrada, sobre o pódio.
- **A capa pisa no chão** (`bottom`, e a `pose` só centra no eixo x). Centrada na altura do
  palco, ela flutuava acima da linha.
- **O deque é de banners, não de capas em pé** (Lucas, 16/10/2026). Eram as capas 600x900 da
  biblioteca (2:3); hoje é o `header` da loja (460x215), a mesma arte que já vinha como `capa` do
  jogo, e o contrato perdeu o `capaAlta`. O banner é largo, então `--capa-w` subiu (340–520px no
  desktop, 190–300px no celular) e o palco ficou bem mais baixo (`--deque-h` deriva de `--capa-h`);
  a pilha usa a mesma conta de passo, que se mede pela largura do deque.
- Com um jogo só não há setas, pela regra de sempre.
- **O deque tem duas abas** (as de Filmes, com o desenho copiado), escolhidas numa vitrine em
  13/10/2026 contra as lombadas e a cascata sem abas: **Por último** abre, e é a ordem de sempre com
  um degrau a mais (o aberto agora, a quinzena, e depois a biblioteca pela última sessão, sem repetir,
  até 25); **Mais jogados** é a biblioteca pelas horas. É o terceiro degrau que impede a seção de
  cair no molde vazio quando o Lucas passa semanas sem jogar. Trocar de aba refaz o deque (`key`).
- **Fora da quinzena o rótulo diz quando**: a da frente "há quanto tempo" (`haQuanto`) e as de trás o
  dia (`jogos.jogadoEm`), porque "há 2 meses" em quatro capas seguidas não distingue uma da outra. Em
  Mais jogados ele diz a posição (`jogos.lugar`), e as horas ganham a última vez.
- **O jogo aberto não pula para a frente em Mais jogados**: fica no lugar do ranking, com o rótulo
  "Jogando agora · 1º mais jogado", e trocar de aba é sempre do visitante.
- **Um risco de 1px embaixo das horas** mede o jogo contra o mais jogado da biblioteca (`.peso`).
- Sem a biblioteca não há abas, e a seção é a de antes.

**Na linha de cima, antes das abas, a conta da Steam** (`Conta`): o avatar de 42px, em cor, com um anel de XP, e o
nick e o nível ao lado. O anel são dez arcos, um por nível da dezena em que a conta está (é de dez em dez que a
Steam muda o desenho do nível): os já passados acesos, e o do nível atual aceso até onde o XP chegou
(`perfil.progresso`). A primeira versão tinha 34px, sem cor até ser apontado (como os retratos de
Música), e o Lucas achou discreta demais: o avatar é identidade de terceiro, como as capas, e fica em
cor. Sem o nível (`perfil: null`), a linha começa nas abas.

**A órbita de insígnias entrou e saiu no mesmo dia** (13/10/2026). Escolhida na vitrine, ela girava
as 40 insígnias da conta em três elipses embaixo do deque, e na página ficou exagerada: um segundo
objeto com movimento próprio disputando a seção com o deque. Dela ficou só o avatar com o anel. As
insígnias também saíram da função: `GetBadges` não manda nome nem ícone, e o nome das de comunidade
precisava de um mapa no dicionário.

**O andar de baixo: o LoL e o Minecraft.** Embaixo do deque, dois sub-títulos (`<h3>`, com o risco
de `comum.tituloLista`, o mesmo da Música): o League of Legends com a parte maior, e o Minecraft
fechando a seção, mais estreito. Escolhido numa rodada da skill `inspiration` (30/09/2026, Andares
+ Pedestal); na vitrine o Minecraft vinha primeiro, com o nick e um texto embaixo do boneco, e as
observações do Lucas foram pô-lo por último, menor que o LoL, e tirar os textos.

- **O LoL** (`Liga`) tem a carta do invocador e o pódio das maestrias lado a lado, em pé no chão
  comum, e as últimas
  partidas embaixo, numa gaveta. Escolhido numa segunda rodada da skill `inspiration` (30/09/2026,
  Carta + Pódio + Linhas), com as observações do Lucas: a carta só com ícone, borda, nível, nick e
  região, e os campeões do pódio com o ícone redondo; depois, as partidas num dropdown com a seta no
  fim da linha do título.
  - **A carta** é o ícone dentro da borda de nível do jogo, o nível na placa, o nick e a região; é
    chanfrada e inclina com o ponteiro (`useInclinacao`), como o retrato do Sobre.
  - **O pódio** põe o 1º no meio (`order`, e o DOM continua na ordem para o leitor de tela); o degrau
    tem a altura dos pontos e sobe do chão quando a seção entra, depois do bloco (520ms). **O 1º é
    maior e aceso** (ícone de 64px, o topo do degrau em `--linha-cheia`), e os outros dois recuam um
    degrau de brilho. **O pódio não tem mais título** ("Maior maestria" saiu na vitrine de
    14/10/2026, para o LoL ter um nível de título só, como os outros dois); o nome vai para o leitor
    de tela no `aria-label` da lista. Por algumas horas (13/10/2026) o título foi uma legenda
    centrada embaixo dos degraus, com uma linha de chão ligando os três, e o Lucas recusou as duas
    coisas. **Os degraus não se ligam por linha nenhuma**: o chão de hoje é o do topo inteiro, o
    mesmo fio que passa embaixo da carta e do boneco.
  - **As partidas** são linhas: um fio cheio (vitória) ou tracejado (derrota, com o campeão sem cor,
    como no deque), o K/D/A, KDA e CS, a fila (pelo `queueId`, no dicionário), a duração, os sete
    itens e há quanto tempo. Moram num `<details>` fechado ao chegar, com a `.ponta` no fim da linha
    do título; abrir desliza a altura (`interpolate-size`, sem animação onde não há suporte).
    **Fechada, a linha mostra os rostos** dos campeões das últimas partidas, sobrepostos, a derrota
    sem cor; abrem um pouco sob o ponteiro e somem com a gaveta aberta. São desenho (`aria-hidden`).
  - **O dado vem de `api/riot`**, uma vez por entrada. Esperando, ou com a Riot fora (chave vencida
    responde 401), fica o `Molde`: as mesmas caixas, com `Traco` no lugar do texto e **nenhuma
    imagem**, apagado e com o aviso por cima, como nas outras seções remotas. O ícone, a borda, os
    campeões e os brasões viram círculos de 1px. Antes o molde era a própria seção desenhada com dados
    de exemplo, e a espera baixava as artes do jogo de um perfil que não era o de ninguém; e, antes
    disso, os números de exemplo apareciam como se fossem de verdade, com uma etiqueta avisando.
  - **ARAM: Desordem não aparece, e a gaveta diz isso** (`jogos.lol.semDesordem`): a Riot não
    publica a fila 2400 na API (some do histórico e dá 403 pelo id; bug aberto no
    `RiotGames/developer-relations`, #1109). Quem mostra essas partidas lê o cliente do jogo no PC,
    o que não serve a um site. O Lucas notou porque as últimas dele eram todas desse modo.
  - **A fila é nome do dicionário** (`jogos.lol.filas`, pelo `queueId`), e a que não está lá vira
    "Partida". A 1750 não está nem na lista oficial da Riot: é a Arena de 18 jogadores (`CHERRY`).
  - **O Riot ID aparece inteiro, e o site diz que não é da Riot** (vitrine de 13/10/2026, para o
    pedido da *Personal API Key*). A política da Riot pede `nome#tag` em campo visível e um aviso
    legal à vista. A tag vai na linha da região (`#BR1 · BR`), e não ao lado do nick, que continua
    sozinho. O aviso tem duas partes: "sem vínculo com a Riot Games" fecha a linha do título
    (`jogos.lol.semVinculo`), e **é um botão**: clicar abre o texto inteiro (`jogos.lol.aviso`) na
    linha de baixo, justificado e hifenizado como todo parágrafo. Os dois moram em `CabecaLol`
    (`GamesSection`), e a abertura é uma linha de grade de `0fr` a `1fr`. Pedido do Lucas em
    13/10/2026; na primeira versão o texto ficava sempre à vista no pé do bloco, e é para lá que ele
    volta se a Riot achar que um clique não é "à vista". **Em inglês o texto é o oficial, palavra por
    palavra**; o português é tradução dele. Ficaram na vitrine o rodapé só com um fio, uma etiqueta tracejada
    com o selo "Não oficial", a tag na linha do nick e o Riot ID como botão de copiar.
  - **A borda de nível e o brasão de maestria não vêm da API**: são arte do jogo guardada em
    `src/assets/lol` em webp pequeno (21 bordas e 10 brasões, ~40KB cada contra ~300KB do original),
    e a página só baixa a que usa. O tema da borda sai do nível (até o 29, do 30 ao 49, e daí um a
    cada 25 até o 500); o ícone cabe no buraco, que tem 54% da arte, e o nível fica a 80% da altura,
    no meio da placa (medido nos 21 temas).
- **O Minecraft é um boneco 3D com a skin de verdade** (`Boneco`, `modelo.tsx`, `comportamento.ts`),
  em CSS 3D, sem three.js: seis caixas de seis faces, cada face um `<i>` com o recorte da textura
  pela UV do jogo, a segunda camada meio texel para fora, o modelo slim ou largo e a capa. A skin vem
  de `api/minecraft` e troca sozinha quando ela muda no jogo. Sem ela, o molde é o pedestal vazio.
- **Ele começa de frente** (`REPOUSO = 0`, e o mesmo ângulo no `.boneco` do CSS). Até 13/10/2026
  eram 18° para a direita, para o 3D aparecer, e o Lucas viu como boneco virado.
- **O fundo de cada caixa se vê pelo verso** (`FUNDO`, em `modelo.tsx`): o jogo põe a textura do
  fundo no mesmo sentido da tampa, o que de baixo é a figura espelhada, e um plano virado para fora
  não espelha. Antes a face olhava para fora e a textura ficava de ponta-cabeça embaixo da cabeça.
- **O comportamento é o do jogo, em ticks de 50ms**: parado, a cabeça segue o ponteiro e o tronco
  acompanha a um quarto (de costas, a mira se espelha, e ele olha para o lado da tela em que o
  ponteiro está); segurar e arrastar gira o corpo; **ao aparecer na tela ele chega do fundo e faz um
  gesto sorteado de `CHEGADA`** (hoje o aceno que dá errado, ver adiante); **girado rápido demais, fica
  tonto e cai**; **clicar é um golpe**: 30% de vermelho
  por cima da textura, meio segundo de invulnerabilidade, o empurrão com a física do jogo (gravidade
  0,08, atrito de ar e de chão, força 0,2 no lugar dos 0,4 do soco, para caber no palco), a volta
  andando com o balanço de pernas do `HumanoidModel`, e, se estava de costas, ele vira para quem bateu.
  A vida (20, dez corações) só aparece depois de um golpe e some em 3s; sem vida ele tomba de lado em
  20 ticks, vira fumaça e renasce 1,5s depois, chegando de novo.
- **Parado ele está vivo, e a referência é o Actions & Stuff** (o add-on de animações do Bedrock,
  pedido do Lucas em 11/10/2026). O fôlego estica o tronco 3% a partir da cintura e sobe a cabeça, os
  braços e a capa o mesmo tanto; o peso troca de perna a cada 5s (o quadril vai meio texel, as pernas
  giram 2,4° para os pés não saírem do lugar, e da cintura para cima ele inclina ao contrário). São
  laços de CSS em `translate`, `rotate` e `scale`, **nunca em `transform`**: as propriedades soltas
  somam com o `transform` que o JS escreve no mesmo nó, e o rAF continua dormindo com ele parado.
  A árvore do modelo tem a forma do que se move junto (`quique` > `quadril` > `alto` e as pernas).
- **Sem ponteiro para seguir, ele olha em volta** (parado há 4s, fora da página, e sempre no toque),
  com uma mola mais lenta que a do ponteiro. E a cada 9 a 18s faz um gesto de `OCIOSOS`: se
  espreguiça (CSS) ou dá um pulo, que é física de verdade, com a força do empurrão.
- **O movimento tem peso**: o corpo inclina para onde vai (para trás no empurrão, para a frente na
  volta), quica a cada passo, abre os braços no ar, agacha antes do pulo (`data-agacha`) e assenta no
  pouso (`data-pouso`). **O pouso só dispara para quem vinha do ar** (`antes.y > 0`): escorregando no
  chão a conta de aterrissar passa a cada tick, e a primeira versão reiniciava a animação vinte
  vezes por segundo (o Lucas viu como trancos depois do golpe).
- **Machucado e deixado em paz por 3,5s, ele come uma maçã dourada** (`data-acao='comer'`): o braço a
  traz para a frente da boca, a cabeça volta para a frente, e são cinco mordidas em 2,4s; a cada uma
  a maçã encolhe um degrau e caem migalhas. Depois a vida volta meio coração a cada 6 ticks, até 4
  corações por maçã, e ele come outra se não bastou. Um golpe no meio derruba a maçã. Os números são
  da cena, não do jogo (lá a maçã devolve 2 corações em 5s, e aqui um golpe tira 1). Com movimento
  reduzido não há mordida, e a vida só volta.
  - A maçã é a textura do jogo (`assets/minecraft/maca-dourada.png`, o `golden_apple.png` de 16x16),
    em dois planos em cruz: um plano só sumiria com ele de lado.
  - **Todo sprite do Minecraft é o oficial** (pedido do Lucas, 11/10/2026): nada é redesenhado. Vêm
    do `client.jar` que a Mojang publica (o manifesto em `piston-meta.mojang.com` dá o endereço da
    versão; o jar é um zip, e as texturas estão em `assets/minecraft/textures/`). A maçã e os
    corações (`gui/sprites/hud/heart`: `container`, `container_blinking`, `full`, `half`) são da
    26.3, como a armadura (`entity/equipment/humanoid` e `humanoid_leggings`), os ícones das peças,
    a barra de armadura (`hud/armor_*`), a espada, o escudo (`entity/shield/shield_base_nopattern`)
    e o totem. Os corações eram SVGs redesenhados à mão, de 9x8, e saíram.
  - A fila é de uma ação por vez (`livre()`, em `comportamento.ts`): gesto, pulo e maçã não se
    atropelam, e a próxima ação com item (uma poção, por exemplo) é mais um valor de `data-acao`.
- **Quanto mais apanha, mais se prepara** (ideia do Lucas, 11/10/2026; a escalada era por morte até
  22/10/2026, quando ele pediu que viesse da vida perdida). A conta é a vida que falta agora
  (`ARMAS` e `ARMADURA`, em pontos), e o que ele pega fica com ele: a maçã devolve a vida, mas não
  o desarma, e a armadura começada vai até o elmo. **A morte leva tudo**, e ele renasce sem nada,
  acenando como na chegada.
  - **Deixado em paz por 15s, ele guarda tudo** (`SOSSEGO`, pedido do Lucas, 22/10/2026). Cada
    golpe, bloqueado ou não, recomeça a conta. É o vestir ao contrário (`data-acao='guardar'`, a
    mesma animação com `animation-direction: reverse`): do elmo à bota, a peça sai do corpo aos 30%
    e volta na mão, e espada e escudo encolhem no começo e somem no fim. No `.alto` só a curva
    inverte, e não o laço do peso, que pularia de fase quando a ação acaba. Um golpe no meio para
    onde estava; se ele ainda está machucado o bastante, volta a se vestir, e senão continua
    guardando no próximo sossego.
  - **Com dois corações a menos, a espada e o escudo** (descritos adiante).
  - **Com três, a armadura de netherite.** Ele pega cada peça na mão, **no lugar da espada** (que
    some como ao comer), e a põe, **da bota ao
    elmo** (`data-acao='equipar'`, `data-peca`, 0,9s por peça; para as botas e a calça o tronco se
    curva). Vestindo ele não defende: o terceiro coração só se perde passando pelo escudo, e cada
    peça é mais uma brecha. A peça some da mão e aparece no corpo aos 70%, com um estalo de `scale`. Vestido, o golpe
    tira meio coração e cada peça segura um décimo do empurrão. A barra de armadura do HUD aparece em
    cima dos corações e enche a cada peça (3, 6, 8 e 3 pontos, os do jogo). Um golpe interrompe, e
    ele continua de onde parou 1,2s depois. A armadura é mais uma camada das caixas do modelo, com a
    textura do jogo (64x32); os membros esquerdos usam a textura virada (`*-espelho.png`, feita com
    `sips -f horizontal`), porque `scaleX(-1)` numa caixa inverte o que `backface-visibility` esconde.
  - **A espada e o escudo** (`data-armas`). **O escudo defende o
    golpe que vem de frente** (até 80° de lado), e sobe já com o ponteiro por cima dele. Passa-se
    por ele de três jeitos: **girar o boneco e bater pelas costas** (solto, ele volta a encarar em
    0,45s), **cansá-lo** (5 bloqueios e o escudo pende por 3s), ou **pegá-lo de mãos ocupadas**
    (comendo ou se espreguiçando). A cada dois
    bloqueios ele devolve com a espada e o palco treme; é só visual (era só no terceiro, e o Lucas
    pediu mais). **Para comer ou vestir ele guarda a
    espada**: a maçã ou a peça ocupa a mão, como trocar de espaço na barra.
  - **Na primeira vez em que morreria, o totem o segura** (`data-totem`; até 22/10/2026 era só
    depois de duas mortes): fica com um coração, a vida volta aos poucos, e a figura do totem sobe
    na frente dele com as partículas verdes e amarelas. A morte seguinte é de verdade e devolve o
    totem para a próxima vida. `totem` é um `useRef` que sobrevive a sair e voltar da seção, e volta
    ao recarregar: nada é gravado.
  - **A espada fica como o jogo a segura**: no plano do braço, com o meio do cabo no centro da mão
    (o fim do braço), e a lâmina para a frente, 15° acima da horizontal. A figura do jogo sobe a 45°,
    e um giro de 30° a deita; o nó é posto onde o cabo, que fica a (-4,06; 3,66) texels do centro da
    figura, cai na mão depois do giro (conferido com sondas no navegador, em quatro ângulos: menos de
    1px de diferença). São três planos colados, que dão a espessura de 1 texel do jogo. De frente ela
    aparece curta, porque aponta para quem olha, como no jogo. Duas versões ficaram pelo caminho, e o
    Lucas recusou as duas: dois planos em cruz ao lado do braço, e um plano aberto 49° para fora
    (aparecia mais de frente, mas saía do centro da mão e subia demais).
  - **O escudo é a placa do modelo do jogo** (12x22x1). Em repouso fica do lado de fora do braço,
    virado para o lado, centrado um pouco abaixo do meio dele. **Na defesa vai para adiante da mão**,
    de pé e de frente, com o giro que desfaz o do braço (posição e giro são do CSS e mudam juntos:
    quando só o giro mudava, o braço aparecia na frente da placa). O braço do escudo vem para a
    frente **do lado dele do corpo** (20° para dentro, e não 40°), e **o da espada abre 34°**: com a
    placa no meio, ela cobria a espada.
  - **A placa é quase o dobro do braço, e o que a mantém no lugar são duas coisas**: o braço que a
    segura **não balança nem abre** com o andar e o pulo (`BRACO_FIRME`; solta, a ponta de cima
    entrava na cabeça), e o nó dela **desfaz a inclinação da troca de peso** (`prumo`: 1,2° do tronco
    numa peça desse tamanho, ao lado das pernas que inclinam ao contrário, lia como ângulo errado).
    E **cansado ele pende para a frente** (`rotateX` antes do `rotateY(90deg)`): na ordem contrária o
    giro deitava a placa de lado, com a ponta de cima dentro da cabeça, e era esse o "escudo
    atravessado" que o Lucas via (apareceu numa captura dele, com o boneco andando de volta).
    Duas tentativas de resolver baixando a placa (em repouso, do ombro para baixo; erguida, até o
    queixo) o Lucas recusou: o problema era o ângulo, não a altura.
  - **De mãos ocupadas ele guarda o que segura** (`scale: 0`, com transição): a espada para comer e
    para vestir, e a espada e o escudo para se espreguiçar. Em todos eles também não defende.
- **Não há piscar nem mastigar**, de propósito: olhos e boca são desenho da skin, cada skin os põe
  num lugar, e a skin troca sozinha quando muda no jogo.
- **O aceno dá errado, e é uma pequena história** (Lucas, 22/10/2026). Antes só o braço subia e
  balançava (2,4s); uma segunda versão se equilibrava numa perna só e "ficou artificial"; a terceira,
  em `@keyframes`, contava a história de hoje, mas o Lucas a achou robótica. Hoje: ele acena com o corpo
  todo, cada vez mais inclinado para o lado do braço, se segura uma vez ("opa"), pula num pé só abanando
  os braços para os lados, cai sentado, quica, fica zonzo, balança a cabeça, se levanta num impulso, limpa a
  calça e olha para quem viu, sem graça (8,5s).
  - **A cena mora em `tombo.ts`, e não no CSS.** Em `@keyframes` o `ease-in-out` vale por trecho, e a
    velocidade ia a zero a cada chave (a cada 3%): a inclinação subia em degraus e cada pose era uma
    parada. E os nove nós andavam pelos mesmos percentuais, sem nada chegar atrasado. Agora cada nó
    tem as próprias chaves, e uma curva (Hermite com as tangentes de Steffen) passa por elas: freia só
    onde o movimento muda de sentido, não passa do ponto (uma pose segurada fica parada) e, numa chave
    de `impacto`, chega acelerando como quem cai e para seco. A curva é amostrada a 40 quadros por
    segundo e vai para o `element.animate`, no compositor como o CSS.
  - **O tombo é um trecho só, com duas causas.** A cena é uma sequência de trechos: `acenar` é
    `ACENO` + `TOMBO`, e `tonto` é `TONTURA` + `TOMBO`. O primeiro trecho termina onde o tombo começa
    (pendendo para a esquerda da tela), e a curva emenda os dois.
  - **A tontura** (pedido do Lucas, 22/10/2026): cada grau girado no arraste soma, e a tontura passa
    sozinha a 300°/s. Duas voltas acumuladas o derrubam (`TONTO`, em `comportamento.ts`): quem gira a
    menos de uma volta por segundo nunca chega lá. Ele larga a mão de quem gira, o corpo continua
    girando no embalo e para aos poucos (por quadro, e não por tick, senão andaria aos saltos), e ele
    balança em círculos com a cabeça rodando atrasada antes de cair. Só o tonto tem embalo: soltar o
    arraste normal o deixa onde a mão deixou.
  - **Sentar e levantar são uma conta só**: as pernas giram `sentar` para a frente, e o quadril desce
    `12 · (1 − cos)` e recua `12 · sen`, então os pés não saem do lugar. Ele cai como uma tábua que gira
    em volta dos pés, que é como se cai de pernas esticadas (o modelo não tem joelho), e senta um pouco
    de lado (`ry` do corpo), para a pose se ler de frente.
  - **Os braços abanam para os lados, nunca para a frente**: na primeira versão eles giravam para a
    frente e para cima (`rx` acima de 90°), passavam na frente do rosto, e o Lucas os viu batendo na
    cara. Hoje um sobe enquanto o outro desce, abertos (`rz` entre 70° e 150°), e o `rx` fica em ±40°.
  - **O corpo inclina sobre o pé do lado para onde pende** (`PE`): o outro pé sobe sozinho, sem animar
    a perna.
  - **Os nós da cena se acham por `data-cena`**, e não por classe. `.cabecear`, `.pernaDir` e
    `.pernaEsq` só tinham regra no CSS do aceno antigo; sem a regra, o CSS Modules não exporta a
    classe, o nó fica com `class="undefined"`, e na primeira versão as três animações caíram todas na
    cabeça.
  - **A cabeça da cena é o nó de dentro** (`modelo.tsx`): o de fora tem o `transform` do olhar. Numa
    cena o olhar volta para a frente (`frente`, como ao comer), e a cena mexe a cabeça nos três eixos.
  - **`data-gesto` continua marcando a cena** (`acenar` ou `tonto`), e é o que `livre()` e a defesa
    leem; quem o tira é o fim da cena, no JS, porque o `animationend` não vale para `element.animate`.
    Um golpe no meio a interrompe, e ele volta ao repouso em 0,3s, em vez de pular para de pé.
  - Conferido no navegador travando a cena em 20 pontos (`currentTime`), e o gatilho e a interrupção
    com eventos de ponteiro.
- **Ele acena quando aparece, e não quando a seção abre**: mora no fim de Jogos, e um gesto no abrir
  da seção aconteceria fora de vista. Um `IntersectionObserver` (60% à vista) marca `data-visto`.
- **O pedestal é chão de verdade**: três anéis de 1px deitados no 3D, com a mesma câmera do boneco.
  A primeira versão os desenhava como elipses em 2D, e o boneco parecia flutuar ao lado deles.
- **A entrada anima a `.cena`, plana, e não o `.boneco`**: `opacity` e `filter` achatam um elemento
  `preserve-3d`, e as faces de trás passariam na frente durante a chegada.
- É desenho (`aria-hidden`), dentro de um `role="img"` com o nick e o que ele é
  (`jogos.minecraft.boneco`).

Antes os recentes eram uma faixa que rolava de lado, compartilhada com Filmes (`sections/Faixa`, com
o hook `useRolagemLateral`), e o destaque era uma caixa com a arte deitada. As duas saíram nesta
rodada, e a faixa junto, porque nenhuma seção a usa mais. Duas versões anteriores também ficaram pelo
caminho: uma inclinava cada capa em 3D como uma prateleira vista de esguelha (o ângulo que fazia a
fileira parecer prateleira deixava a arte ilegível), e outra era uma pilha que abria no ponto do
ponteiro.

**Filmes é uma película** (`Pelicula`). Os pôsteres correm numa tira de filme, devagar, para a
esquerda, com os furos desenhados em 1px nas duas bordas, e embaixo fica a legenda do quadro em foco:
o que distingue o filme naquela lista, o ano, e o título **se decifrando** como a bio. Escolhida numa
rodada da skill `inspiration` (30/09/2026), entre o obturador (fendas que abrem) e a claquete (um
pôster grande e o rol de títulos); antes era a lista de créditos (ver *Os créditos saíram*).

- **A velocidade é o gesto** (o ScrollVelocity da React Bits, sem a mola do motion): a roda do mouse
  sobre a tira e o arraste entram como velocidade, que volta à base (28px/s) aos poucos, e a
  velocidade **inclina os quadros** (até 8°). A roda **não é engolida**: a página continua rolando e a
  tira só sente o empurrão. No toque, o arraste de lado empurra e o vertical rola a página
  (`touch-action: pan-y`).
- **Só o quadro em foco tem cor.** Os outros ficam em cinza e apagados: a cor é do filme da legenda.
  Sem ninguém apontando, o foco é o quadro no centro, e a legenda troca quando ele passa; apontar um
  quadro para a tira e a legenda passa a ser dele. O foco do teclado traz o quadro para o meio, para
  ele não passar fora de vista.
- **A lista vem duas vezes** para a tira dar a volta sem emenda; a segunda cópia é desenho
  (`aria-hidden`, fora da tabulação). Cada quadro é um link para o filme, com o título, o ano e, nos
  favoritos, a posição no `aria-label`.
- **O rAF só roda com a seção em cena** e escreve direto no `style` (`transform` do trilho e
  `--furos`, a posição dos furos); a largura do quadro é medida quando muda, e não a cada quadro. A
  legenda troca por estado, mas só quando o filme em foco muda (a cada poucos segundos), e **não é
  `aria-live`**: trocando sozinha, ela falaria sem parar.
- **O título se decifra num nó novo a cada filme** (`key`), e o efeito escreve no `textContent` dele,
  como a bio: sem a `key`, o React perderia o nó de texto que o efeito substituiu.
- **Sem movimento, a tira não anda**: vira uma faixa que rola de lado, com uma cópia só, e a legenda
  segue o ponteiro e o foco.
- **Duas abas, Favoritos e Vistos por último**, como antes: os favoritos abrem, com uma lista só não
  há abas, e trocar de aba refaz a película (`key`). Nos favoritos a legenda diz a posição; nos
  recentes, o dia em que foi visto (`Intl.DateTimeFormat`) e a nota.
- Sem pôster, o quadro mostra o título dentro da moldura de 1px, que é o espaço reservado de toda
  imagem da página.

### Os créditos saíram

De 27 a 30/09/2026 Filmes foi uma lista de créditos (`Creditos`): o título em contorno gigante, que se
enchia ao ser apontado, e o pôster que seguia o ponteiro num portal no `body`, inclinado pela
velocidade. Saiu pela película, e com ela o portal, a exceção de "gradient text" de
`FilmsSection.module.css` no `.impeccable/config.json` e os tokens `--marcador-col` e `--credito-fs`.

**A nota do Letterboxd é desenhada, não escrita.** Cinco marcas de 1px preenchidas pela fração cabem
na régua da página melhor que um glifo de estrela, e a meia estrela fica **exata** em vez de
arredondada. É a mesma gramática do medidor das formações. Quem usa leitor de tela recebe o número no
`aria-label`: a marca é desenho. **Sem nota é diferente de nota zero**, e quem marcou como visto sem
avaliar recebe o rótulo, não cinco marcas vazias.

**Mas ela só vale nos vistos por último.** Nos favoritos a nota não diz nada: uma lista de favoritos
é feita de cincos. Ali o que distingue um do outro é a **posição**, que é a única coisa que a lista
afirma, e é ela que aparece no lugar do marcador, com a frase `filmes.posicao` para o leitor de tela.
A ordem vem pronta da raspagem.

**Capas, artes e pôsteres ficam coloridos.** É identidade de terceiro, e não se repinta. **A moldura
de 1px só aparece quando a imagem não veio**, que é o espaço reservado de toda imagem da página (ver
`direcao-visual.md`): o endereço da arte da Steam é perguntado a cada resposta e pode não vir.

**O bloco de favoritos pode simplesmente não existir**, e a seção continua inteira sem ele. Ele sai
da raspagem de uma lista do Letterboxd, que não tem RSS, e a função devolve lista vazia em vez de
falha quando não há lista configurada ou quando o HTML mudou de forma (ver `dados.md`).

### Esperando e vazio: a forma da seção, sem o dado

As cinco seções de dado remoto (Música, Jogos, Filmes, GitHub e Projetos) desenham **a própria
forma** enquanto esperam e quando não há nada: cada uma tem um `Molde` que monta as mesmas caixas e
grades com as classes dela, com `Traco` (de `EstadoRemoto`) no lugar do texto. `EstadoRemoto`
recebe o molde como `children` e decide o resto:

- **esperando, a forma respira e não há texto à vista.** O "Buscando…" saiu a pedido do Lucas: a
  forma pulsando já diz que algo vem. O aviso continua no DOM, escondido, com `role="status"` e
  `aria-busy`, para o leitor de tela;
- **vazio ou erro, a forma fica parada, apagada e sumindo para baixo**, com o aviso por cima, no alto
  da forma (no meio ela cairia fora da tela em Projetos e Música). É só o
  texto, "Nada aqui por ora.", sem caixa: um fundo preto com borda atrás dele saiu a pedido do Lucas;
- **a página não pula quando o dado chega**, porque as caixas já tinham o tamanho certo. O deque de
  Jogos põe as três capas vazias pela mesma conta da mola (`pose`), e Projetos desenha uma linha por
  repositório escolhido, que já se sabe quantos são;
- tentou-se tracejar as molduras no vazio com `.forma * { border-style: dashed }`, e isso acendeu
  borda de 3px em todo elemento que não tinha borda (o estilo `none` escondia a largura `medium`).
  Não voltar a isso: o vazio se distingue pela quietude e pela etiqueta.

O intervalo entre as partes do bloco virou token (`--bloco-gap`, em `.secao`), porque a forma do
molde precisa do mesmo respiro que o `.bloco`.

---

## Seção "Contato"

**O fim do dossiê, como um cartaz.** De um lado, "Vamos conversar" em contorno gigante, que **se
enche de baixo para cima conforme a mensagem cresce** (cheio aos 280 caracteres): o título é o
medidor, e não há outro. Embaixo dele, o endereço, que copia ao ser clicado. Do outro lado, o
formulário é uma frase para completar ("Oi, Lucas. Aqui é ___.") e a mensagem logo abaixo. No
celular é uma coluna, o título em cima. Escolhido numa rodada da skill `inspiration`, depois de um
refazer: a primeira versão tinha o endereço correndo numa faixa; antes disso a seção era um console
com linhas de rótulo e valor.

- **O endereço mora aqui, e só aqui**: é um botão que copia (`clique para copiar` vira `copiado` por
  1,8s, no mesmo `aria-live`), em contorno que se enche ao ser apontado. Sem permissão de área de
  transferência o copiar não faz nada, e o endereço continua à vista.
- **A frase é do idioma**: `contato.campos.frase` são as duas metades em volta do campo do nome, e
  o campo cresce com o nome (`size`), para ela continuar lendo como frase. O nome acessível dos dois
  campos é `rotulo`, porque nenhum tem rótulo à vista. **É "Lucas", com c**: a grafia do nome.
- **Envio por `mailto:`** (`useMailto`), sem back-end: abre o cliente do visitante. Assunto e
  assinatura vêm de textos com marcador `{nome}`. Mensagem vazia → `contato.erro` por 3,6s.
- O nome é **opcional**; só a mensagem é obrigatória. Exigir nome para receber uma linha de texto
  perde a linha.
- É um `<form>` com `onSubmit`: o Enter no nome envia. Na mensagem não, porque ali o Enter é
  parágrafo; Ctrl/⌘+Enter envia.
- **A mensagem cresce com o texto** (`field-sizing: content`) até 16em, em vez de rolar por dentro.
- **O status toma o lugar do "canal aberto"** enquanto existe, no mesmo `aria-live`.
- O risco do campo acende quando ele tem foco, e é esse o sinal de foco dos campos.
- **O título que enche é um texto só**: `background-clip: text` num degradê de corte seco (branco ou
  transparente), cuja altura é `--cheio`, registrado por `@property` para transicionar. Não é
  degradê de cor, e o hook de design do Impeccable, que o aponta como "gradient text", tem a
  exceção gravada em `.impeccable/config.json` para este arquivo e o de Filmes.
- **O respiro antes do Contato é largo**, como entre todas as subseções de uma tela
  (`Tela.module.css`): é outra conversa, e não mais uma parte do arquivo.
