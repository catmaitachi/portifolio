# O rodapé 3D da Identidade

**Data:** 24/11/2026 · **Branch:** `nova-direcao` · **Pedido do Lucas**, aprofundado e com a revisão do
plano pelo Codex.

## Intenção

A tela Identidade (Início, Sobre, Contato) passa a terminar no chão. Depois do Contato vem a cena do
`/banner/`: o carro parado no acostamento, o posto aceso e o deserto, à noite. O céu é o do site, o
espaço em 2D com as estrelas e o buraco negro, e não o céu do banner. Rolar até o fim faz o horizonte
subir de baixo, como o rodapé de uma página: "praticamente um footer", nas palavras do Lucas.

O motivo é a direção nova (branch `nova-direcao`): o banner foi feito para ser o hero da versão nova,
e esta é a primeira vez que ele entra no site de verdade. O site continua o espaço, e o deserto é onde
a página pousa.

## Metas

- O rodapé tem a altura de uma tela (`100svh`) e entra depois do Contato, só na Identidade.
- Acima do horizonte o canvas 3D é transparente, e o que se vê é o canvas 2D do site, que já está atrás
  de tudo.
- A cena é a `NOITE` do banner (preta, o posto iluminando o carro), sem o componente `Ceu` e com a névoa
  preta, para o horizonte derreter no espaço.
- O enquadramento é o aprovado (`camera.ts`: `PAISAGEM`, `RETRATO` e o parallax). **Não mexer sem o
  Lucas.**
- **O que a câmera não vê sai da cena** (sugestão do Lucas), cortado no pipeline dos modelos, e não a
  cada quadro.
- A abertura do site não paga nada pelo 3D: o three.js e os `.glb` só baixam quando a rolagem da
  Identidade se aproxima do fim.

## Fora do escopo

- Uma seção nova: o rodapé não entra na lista do cabeçalho, não tem endereço (`#profile/…`) nem céu
  próprio em `scenePlan.ts`. O Contato continua sendo a seção atual até o fim da rolagem.
- Câmera que acompanha a rolagem (era a opção B, recusada): a câmera do 3D fica parada.
- A assinatura no rodapé: o Início já é a assinatura.
- O personagem, o segundo carro e as pendências do `/banner/` (`banner.md` → *Pendências*).
- Juntar os dois canvases num só.

## O que seria fracasso, mesmo funcionando

- O 3D baixar ou compilar na abertura (o pacote principal ganhar o three.js, ou um `.glb` na rede antes
  de a rolagem chegar perto do fim).
- Uma faixa visível entre o horizonte do 3D e o espaço (cor de névoa diferente do fundo, borda dura).
- Estrelas do 2D aparecendo através do chão, ou o pé do quadro não sendo asfalto até a borda de baixo.
- A régua de qualidade do site descer o nível do céu inteiro só porque o rodapé está na tela.
- O corte do que não aparece deixar um buraco visível em algum enquadramento entre retrato e paisagem,
  ou com o parallax no máximo.
- O contorno do carro sumir (ver *O corte*).

## Abordagens consideradas

| | O que é | Troca | Decisão |
|---|---|---|---|
| **A** | Um canvas 3D dentro do rodapé, que rola com a página; céu transparente sobre o canvas 2D fixo | simples; mantém o enquadramento aprovado e o corte fixo vale | **escolhida pelo Lucas** |
| B | Canvas fixo atrás de tudo, câmera acompanhando a rolagem | mais cinematográfico; mexe no enquadramento aprovado, e com a câmera andando o corte fixo perde o ganho | recusada |
| C | O 3D desenhado dentro do canvas 2D do céu | copiar o WebGL para o 2D a cada quadro custa mais do que poupa | descartada |
| — | O rodapé como seção nova | daria céu próprio (sem a Fênix), endereço e item no cabeçalho | o Lucas preferiu o chão da página |

## O que foi decidido

### O visual: escolhido por captura, antes do resto

A cena tem duas linguagens: a **realista** (colorida, a direção própria da versão nova) e a de
**traço** (`?arte=`: preto com traço e hachura brancos, que é a linguagem do site; variantes `luz`,
`sombra` e `traco`, e o Lucas ainda não escolheu nenhuma). O primeiro passo do plano é capturar a cena
**sobre o espaço do site**, em paisagem e retrato, na realista e nas três de traço, e o Lucas escolhe.
**Nada além disso se constrói antes da escolha.**

- Se for a realista, `direcao-visual.md` ganha a exceção à paleta monocromática, como a das capas.
- Se for traço, o passe final de `traco.ts` passa a gravar transparência onde não há geometria (hoje
  ele grava alfa 1 em tudo, e o alfa da cena é a máscara do filtro). As outras variantes continuam no
  `/banner/` até a escolha de lá.

### A Fênix fica

A constelação do Contato fica no canto de baixo à esquerda (`phoenix`, y = 0,8). Quando o chão sobe,
ela some atrás do horizonte, como uma estrela que se põe. É o comportamento pedido, e não um defeito.

### O corte do que não aparece

A câmera não gira; só translada até 0,12 m e 0,06 m com o ponteiro. Então "o que a câmera vê" é um
conjunto fixo, e o corte pode ser feito uma vez, no `npm run banner:modelos`, com o mesmo `camera.ts`
(puro) que a cena usa:

- **Fora do quadro**: sai todo triângulo que fica fora do volume de visão de todas as poses:
  `PAISAGEM`, `RETRATO`, os intermediários de `enquadrar` (amostrados entre 9/16 e 16/9) e cada pose
  com o parallax nos quatro extremos, com uma folga. O posto é o grande ganho: são ~66 mil
  triângulos numa malha só, e o quadro mostra a ponta dele com a primeira bomba.
- **De costas**: um triângulo cuja face nunca aponta para nenhuma das posições da câmera **só sai nas
  peças sem contorno e sem duas faces**. O contorno do carro (pintura e vidro) é um casco invertido
  que desenha justamente as faces de costas de uma cópia inflada, e o corte o apagaria. As fatias com
  `doubleSided` (o teto da cobertura do posto) também ficam.
- O corte vale para os `.glb` que o `/banner/` também lê, e lá a câmera é a mesma: o banner continua
  igual.
- Sem ocultação (o que está escondido atrás de outra coisa): pede um teste de profundidade, e fica para
  depois de medir o ganho dos dois cortes acima.
- O deserto já nasce dentro do leque da câmera (`deserto.ts`) e não muda.

### O que entra e quando

- O rodapé é um componente de React com um `<canvas>`, a ponte para o `criarBanner`, no molde do
  `SpaceCanvas`. O `import()` dinâmico do motor e dos componentes (`Cenario`, `Carro`, sem `Ceu`)
  acontece quando o rodapé se aproxima da tela (um `IntersectionObserver` com margem), e a cena é
  destruída quando o componente desmonta.
- **Fica parada com a Identidade inativa.** As telas inativas continuam montadas e só ficam
  invisíveis, e um `IntersectionObserver` as vê. O motor já pausa com o canvas fora da tela e com a aba
  oculta; falta pausar com a tela inativa.
- **Na faixa 0 da qualidade do site (`data-qualidade='0'`), sem WebGL, ou se a cena falhar, o rodapé
  fica vazio**: a página termina no céu. Com movimento reduzido vale o que o motor já faz (um quadro
  por `resize`).
- O motor recebe `alpha: true`, fundo transparente e a névoa da cor de fundo do site (preto). O mapa de
  ambiente continua saindo da `Hora`, sem o componente `Ceu`.
- **A máscara do HUD não pode apagar o chão.** A `Tela` apaga a faixa de baixo que o HUD ocupa
  (`mask-image` em `Tela.module.css`), e o pé do quadro tem de ser asfalto até a borda.
- **Os créditos dos modelos ficam no rodapé**, pequenos, embaixo da cena, e escondidos como no
  `/banner/` até o Lucas os recolocar antes de publicar (os CC-BY exigem). As licenças não comerciais
  do carro e do posto continuam pendentes (ver `banner.md`).
- As peças do HUD de baixo (os canais e o medidor da supernova) ficam por cima do asfalto, como hoje.

## Restrições

- `src/banner/` só importa `three`: a ponte React mora fora dele (`src/scene/` ou o rodapé).
- Orçamento do banner: até 50 draw calls e 250 mil triângulos; o corte deve baixar os triângulos, e o
  número antes e depois entra em `banner.md`.
- A régua do banner (`banner.qualidade`) continua cuidando da cena; a do site cuida do céu. Nenhuma
  conhece a outra, a não ser pela faixa 0, que desliga o rodapé.
- `.claude/rules/` atualizado: `banner.md`, `navegacao.md` (a tela que termina no rodapé),
  `motor.md` se o céu mudar, `direcao-visual.md` pela escolha do visual.
- Nada é commitado sem o Lucas pedir. `CLAUDE.md` e `docs/superpowers/refs/banner/esboco/` são mudanças
  dele e ficam fora.

## Decisões minhas, da revisão (o Lucas pode corrigir)

- **O plano tem um portão depois da captura.** Antes dele: a captura e o que é comum aos dois visuais
  (o carregamento tardio, a pausa, o corte, o `alpha: true`). Depois dele, um ramo só: a exceção de
  paleta (realista) ou o alfa no passe final de `traco.ts` (traço).
- **As peças com contorno são as fatias `pintura` e `vidro`** (`COM_CONTORNO`, em `carro.ts`), e o
  pipeline já conhece o nome da fatia: o corte de costas as pula pelo nome do material, e mais as que
  têm `doubleSided`.
- **A régua do céu não julga enquanto o rodapé está na tela.** Ela mede o tempo de quadro, e o WebGL
  disputa a mesma GPU; derrubaria o céu por causa da cena. O palco já ignora janelas de momentos
  pesados conhecidos (o salto entre telas, a carga, a explosão, em `engine/stage.ts`): o rodapé à vista
  vira mais um deles. O céu continua desenhando, porque é ele que aparece acima do horizonte.
- **A barra de progresso chega a 100% no fim do rodapé.** Ele é o fim da página, e a barra mede a
  rolagem do contêiner, sem conta nova.
- **Sem ponteiro fino, a câmera fica no centro**: o parallax já exige `(pointer: fine)` (`banner.md`).

## Deixado para quem constrói

- Onde mora o componente do rodapé e como a `Tela` o recebe (só a Identidade tem rodapé, e as seções
  continuam filhas diretas do contêiner, antes dele).
- Como a máscara de baixo da `Tela` cede ao rodapé.
- A margem do `IntersectionObserver` que antecipa o download.
- A folga do corte e quantas poses amostrar, desde que o teste prove que nenhum triângulo visível sai.
- Como o motor expõe a pausa externa (uma opção, um método no retorno de `criarBanner`).

## Como se prova

- `npm run check:banner` com teste do corte: um triângulo visível em qualquer pose amostrada nunca sai;
  um atrás da câmera sai.
- `vite build`: o pacote principal não contém o three.js.
- Aba Network: nada do 3D antes de a rolagem chegar perto do fim.
- `?debug` → `__banner.info()`: calls e triângulos, antes e depois do corte.
- Um trace de Performance no fim da Identidade, com os dois canvases: 60 fps.
- Captura em paisagem e retrato, e o olho do Lucas na junção do horizonte com o espaço.

## Emenda de 24/11/2026: o olhar que desce

Pedido do Lucas no meio da Tarefa 3, ao ver o rodapé funcionando: **o buraco negro sai antes da cena, e a
cena entra por um movimento de câmera que sai do espaço e olha para o horizonte**. Nas palavras dele: o
observador admirava o espaço distante e, de repente, para de olhar para o céu e volta os olhos ao
horizonte.

- **O rodapé passa a ter duas telas** (`200svh`), com o canvas preso no alto (`position: sticky`).
- **Primeira tela de rolagem:** o buraco negro sai (a presença dele vai a 0), e a cena ainda olha um
  quadro acima do horizonte: só o espaço do site aparece.
- **Segunda tela:** a câmera desce (`arfagem`, só rotação em torno do eixo X da câmera, depois do `lookAt`
  aprovado) até o enquadramento aprovado, com aceleração e freio, como uma cabeça que abaixa os olhos.
  O enquadramento final não muda.
- **Movimento reduzido:** sem giro; a cena já está no enquadramento final.
- **O corte dos modelos** (Tarefa 5) conta também as poses do giro.
- As estrelas do céu 2D não giram com a câmera 3D: o que lê como descida é o chão entrando em
  perspectiva.
- Isto revê a recusa da opção B só no que ela tinha de câmera presa à rolagem: o canvas continua no
  rodapé, e a pose final continua sendo a aprovada.

## Emenda 2 (24/11/2026): o gesto tem tempo próprio

O Lucas viu a descida presa à rolagem e a achou linear demais ("a cena entra muito linear"), e pediu
"um zoom que vai mudando" para a perspectiva. O rodapé volta a ter uma tela, sem o canvas preso: o
buraco negro continua saindo com a rolagem, e quando o rodapé assenta a câmera baixa os olhos sozinha,
em 2 s, com o campo de visão fechando de 1,5× até o aprovado (cúbica de entrada e saída). Volta ao céu
só quando a rolagem o leva longe (40% da tela), para não ir e voltar.

## Emenda 3 (25/11/2026): o gesto vem com o scroll

O Lucas aprovou o jeito do gesto (curva e zoom), mas quer que ele aconteça conforme a rolagem, e não
disparado num ponto. A rolagem dá o progresso (o buraco negro sai na primeira metade da entrada do
rodapé; o olhar desce de 70% da tela até o rodapé assentar), e o motor põe a curva, o zoom e uma
inércia curta (τ = 0,3 s), para não andar colado ao dedo. E o rodapé fica colado ao Contato: a última
seção perde a altura de uma tela e o respiro largo quando há rodapé depois dela.

## Emenda 4 (25/11/2026): luz, faixa e travelling

Três pedidos do Lucas ao ver a versão com o scroll: a luz do posto no céu lia como uma bola (virou um
brilho largo, achatado e sem núcleo); a faixa que o HUD apaga embaixo escurecia o chão enquanto ele
subia (agora ela sai conforme o rodapé a cobre); e o zoom podia ser mais trabalhado (entrou um
travelling: no céu a câmera está mais atrás e mais alta, e avança até a posição aprovada, um pouco
atrás do giro; o zoom da lente ficou mais leve, 1,35×). O corte (`corte.ts`) conta o travelling.

## Emenda 5 (25/11/2026): o mundo gira junto

O Lucas ainda via a entrada artificial: "como se algo plano levantasse 90 graus", e o céu sem
acompanhar. O giro começa 0,6 de quadro acima (e não um quadro), a curva é senoidal (metade da
inclinação da cúbica no meio), e o céu 2D sobe o mesmo ângulo que a câmera 3D desce: o motor 3D
informa a cada mudança do olhar quanto o céu sobe (`subidaDoCeu`), e o campo de estrelas e as figuras
se deslocam. Esta emenda revê a ressalva da Emenda 1 (as estrelas não giravam).

## Emenda 6 (25/11/2026): a Fênix sai e as colinas em camadas

A Fênix do Contato subia com o céu e aparecia sobre o deserto: as figuras agora saem junto com o
buraco negro. E as três faixas de colinas, longe demais para o travelling separá-las, entram em
camadas: olhando o céu cada uma começa mais baixa (a de perto mais), e sobem ao lugar com o avanço.

As colinas afundando no chão não convenceram o Lucas ("entram pra dentro da terra, isso não faz
sentido"): agora elas começam mais longe (só o raio, a altura fica) e se aproximam em camadas.
