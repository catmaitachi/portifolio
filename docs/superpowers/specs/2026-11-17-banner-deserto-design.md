# Banner 3D: o deserto com modelos (pedras, plantas, cactos e o crânio)

## Por quê

Os arbustos (duas bolas de icosaedro) e os saguaros (cilindros) do banner são feitos em código e leem
como pedras claras e bonecos (`banner.md`, *Pendências*). O Lucas baixou três pacotes do Sketchfab para
dar vida ao deserto, "ao contrário dos que você fez", e pediu que sejam adaptados e creditados.

## Decidido com o Lucas (17/11/2026)

- Entram os três pacotes: **pedras** ("Desert | Rocks | Stones | Pack", Erroratten, CC-BY 4.0),
  **plantas** ("Desert Shrubs", evolveduk, Sketchfab Standard) e, do diorama **"Desert"**
  (FIELDFLY3R, CC-BY 4.0), só **o crânio de boi** e **os cactos barril**. A criatura e os galhos ficam
  de fora.
- Os cactos barril **substituem os saguaros**. **Os modelos ocupam os primeiros ~40 m**, onde o detalhe
  aparece; **ao longe ficam as moitas de código de hoje** (pontos baratos), para o deserto continuar
  cheio dentro do orçamento.
- **Abordagem A: um contrato por variante.** Cada peça vira o seu `.glb` pelo pipeline de hoje
  (`npm run banner:modelos`), e o cenário as espalha por instância.
- Créditos de todos no rodapé (o dos arbustos por cortesia: a licença não exige).

## Metas

- **3 variantes de planta, 2 de pedra, 1 de cacto barril e o crânio** (7 calls), nos primeiros ~40 m:
  nunca na pista nem no pátio do posto, nenhum colado no carro. Além disso, as moitas de código, só
  longe. Os cactos barril podem ir mais longe que as plantas (são poucos e marcam o horizonte).
- **O crânio** é peça única, no acostamento do lado do carro, à vista nos dois enquadramentos e sem
  disputar a silhueta com o carro (fora do contorno dele na tela).
- **Os dois modos funcionam**: `?arte=nenhum` (realista, com a textura de cada modelo) e o traço (luz
  pura, como o resto da cena: cor de base `CINZA_ARTE`).
- **No traço, as folhas recortadas continuam recortadas**: o alfa do mapa sobrevive à luz pura (hoje
  `materialAnime({ arte })` zera o mapa, e uma folha `MASK` viraria um quadrado cheio).

## Orçamento (medido hoje, `?arte=nenhum`, `?debug`: 43 calls, 248 275 triângulos)

- O teto é 250 mil triângulos e 50 calls **de produção** (o `?debug` soma 4 marcadores). Em produção,
  hoje: 39 calls no realista e 41 no traço. Saem os saguaros de código (1 call, ~5 mil triângulos) e as
  moitas de perto; ficam as de longe. Entram 7 calls: **48 no traço**.
- **Os triângulos fecham na medição**, nos dois modos: modelos perto + moitas longe + o resto da cena
  ≤ 250 mil. Pesos de origem: plantas de 1 080 a 2 360 (cartões recortados: **não simplificam** sem
  roer o contorno, então entram como estão e em poucas instâncias), cacto barril **30 mil cada**
  (sólido: simplifica para ≤ 1,5 mil), crânio 6,4 mil (simplifica para ≤ 3 mil), pedras de 376 a 5 mil.
- **Bytes:** os `.glb` novos somam no máximo 1 MB (o teto dos modelos é 3 MB e hoje são ~1,6 MB).
  As texturas originais (até 4,7 MB cada, em PNG) passam pelo pipeline em WebP e reduzidas.
- Os números finais são medidos no navegador, nos dois modos, e anotados no `banner.md`.

## Não-metas

- A criatura e os galhos do "Desert". Chão novo (o chão continua o shader de hoje).
- Mudar câmera, enquadramento, palco, posto ou carro.
- Vento, balanço das plantas ou qualquer animação nova.

## Anti-metas

- Passar de 50 calls ou de 250 mil triângulos em qualquer modo; cair de 60 fps em tela retina.
- Folhas como quadrados (no traço ou no realista).
- O deserto com mais linha que o carro no traço (as plantas de perto ganham linha fina de detalhe
  pelo passe de hoje, e não podem virar ruído).
- Créditos repetidos no rodapé (são vários `.glb` do mesmo pacote).

## Restrições

- `src/banner/` só importa `three`; nenhum componente importa outro. Os modelos novos são do
  `Cenario` (como o posto).
- O pipeline e o contrato **não mudam de forma**: `tipo: "cenario"`, `remover` para escolher a peça do
  pacote, `ajuste.comprimento`, `orcamento`, `credito`, `mapa`/`textura` como já existem.
- **O "Desert" usa `KHR_materials_pbrSpecularGlossiness`**: o pipeline não lê a cor de base dessa
  extensão (o `--nomes` mostra "mapas -"). A conversão para metal-rough (`metalRough()` do
  gltf-transform) entra no pipeline antes de tudo, com teste no `check:banner`.
- Os originais ficam em `assets-src/<pacote>/` (fora do git), extraídos dos zips de
  `~/Downloads`; o `.gltf` não aponta para fora da pasta (`caminhosDeFora` já confere).

## Abordagens consideradas

- **A. Um contrato por variante (escolhida).** ~9 `.glb` pequenos; o pipeline não muda; cada variante
  é uma `InstancedMesh`. Custa mais requisições, todas pequenas e em paralelo.
- **B. Um contrato por pacote, variantes como nós nomeados.** 3 arquivos, mas o pipeline teria de
  parar de juntar a malha entre nós: mexe no núcleo e nos testes para poupar 6 requisições.
- **C. A distribuição assada no pipeline.** 1 call por pacote, mas cada cópia paga os triângulos
  inteiros (60 cactos × 5 mil = 300 mil) e a régua perde o controle da densidade. Fora do orçamento.

## Como (decidido)

- **Variantes (escolha minha, a confirmar no navegador):** plantas `agave_2`, `cholla 01_9` e
  `creosote branch 02_7` (cada uma um nó e um material `MASK`; os nomes reais têm espaço); pedras
  `Big_rock_3` e uma das `Midle_rock`; cacto barril: um dos três nós do material `material` do
  "Desert" (`Object_5`, `Object_7` ou `Object_22`, o que ler melhor); crânio: o nó do `material_1`
  (`Object_9`).
- **Escolher a peça com `remover`:** ele só remove, e leva junto o que pende do nó. No pacote de
  plantas os nós são uma corrente aninhada, então a planta é isolada removendo **os outros nós folha
  (`*_0`) ou os outros materiais**, nunca um ancestral. Nas pedras, um material serve a várias malhas
  (`small_rock` tem 4): a pedra é isolada pelos nós, para o `comprimento` medir uma pedra só.
- **Modo `textura`:** guarda a cor de base e o corte `MASK` (WebP de 1024 px com alfa); os mapas de
  normal e de rugosidade saem, e as pedras ficam mais chapadas no realista. Aceito: no traço não
  importa, e é o que o pipeline já faz com o carro.
- **Cor das plantas no realista:** textura do modelo (`textura_<n>`). **No traço:** cinza da luz pura,
  com o alfa do mapa preservado (o `materialAnime` ganha esse caso; a folha não pode perder o recorte).
- **Créditos:** um por pacote. **Hoje cada `.glb` acrescenta uma linha**; o `pagina.ts` passa a
  ignorar a repetida (mesma URL), com teste.
- **Distribuição:** o código de hoje (`semeado`, `noPatio`, as faixas de densidade dos arbustos e o
  afastamento dos saguaros) vira o espalhador das variantes novas; o número de instâncias de cada uma
  sai do orçamento de triângulos.

## Deixado ao construtor

- Quantas instâncias de cada variante e o orçamento de triângulos de cada contrato, dentro dos 34 mil.
- A escala de cada variante (`ajuste.comprimento`), conferida contra o carro (o Elantra tem 4,7 m).
- Onde termina o "perto" (por volta de 40 m) e quantas moitas de código ficam ao longe.
- A posição exata do crânio.
- Qual dos três cactos barril.

## Em aberto para o Lucas (não bloqueia)

- **A licença Sketchfab Standard** permite usar o modelo num projeto, mas o `.glb` publicado fica
  baixável por qualquer um. É a mesma decisão pendente das licenças NC do carro e do posto
  (`banner.md`, *Pendências*): entra lá.
