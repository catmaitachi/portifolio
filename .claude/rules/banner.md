---
paths:
  - "src/banner/**"
  - "banner/**"
  - "scripts/banner*"
  - "scripts/banner/**"
  - "scripts/check-banner.mjs"
---

## O banner 3D (`/banner/`)

O hero da versão nova (branch `nova-direcao`): uma cena three.js em tela cheia. O Lucas, numa viagem
solo, parou o carro no acostamento de uma estrada no deserto, ao crepúsculo, ao lado de um posto aceso.
Spec e plano em `docs/superpowers/` (`2026-11-12-banner-3d*`). Esta rodada não tem o personagem.

`/banner/` é a quarta entrada do Vite, com o redirect sem barra no `vercel.json`. O motor não conhece
React: `criarBanner(canvas, componentes, opções) → { destruir }`, para entrar depois numa ponte como o
`SpaceCanvas`. `src/banner/` só importa `three` e os addons dele.

### A direção: Your Name, e não cartoon

A primeira versão era toon de três faixas com contorno grosso, e o Lucas a recusou ao ver: "mais Your
Name, menos cartoon". Hoje **o cenário e a luz são realistas**, e o que fica de anime é a cor, o contraluz
quente e um traço fino.

- **A paleta monocromática do site não vale aqui**, como não vale na assinatura: a versão nova tem
  direção própria.
- **O motor gera um mapa de ambiente do céu da `Hora`** (`ambienteDaHora`, PMREM, uma vez na subida). É
  o que os materiais refletem, e é por ele que um modelo pega a luz da cena em vez de parecer colado.
- **Os modelos usam `materialAnime`** (`toon.ts`): `MeshStandardMaterial` com rugosidade e metal por
  fatia, mais uma borda quente por `onBeforeCompile`. O arquivo se chama `toon.ts` por história.
- **O contorno é fino e só na pintura e no vidro.** Cada casco redesenha a malha inteira: com o contorno
  nas partes escuras também, a cena passava do orçamento de triângulos.
- **Continuam de fora:** luz pontual e shadow map. A sombra longa do carro, a luz dos faróis no chão e
  a do neon são manchas (`brilho.ts`). E pós-processamento: o filtro retrô entrou e saiu (ver *O filtro
  retrô, recusado*).

### Os arquivos

| Arquivo | Papel |
|---|---|
| `index.ts` | o motor: laço, régua, pausa, câmera, parallax, entrada e o mapa de ambiente |
| `tipos.ts` | `Componente`, `Contexto` e `Credito`: o contrato entre o motor e os componentes |
| `hora.ts` | a `Hora` (cores do céu, luzes, neon, asfalto), `CREPUSCULO`, `NOITE`, `escolherHora` e `gradienteCss`. Puro |
| `regua.ts` | os três níveis de qualidade e `julgarJanela`. Puro |
| `camera.ts` | `PAISAGEM`, `RETRATO`, `enquadrar` e o `PALCO` (onde cada coisa fica). Puro |
| `catalogo.ts` / `carros.ts` | os ids dos carros (puro) e a URL do `.glb` de cada um |
| `toon.ts` / `brilho.ts` | os materiais e o contorno, e as marcas do traço (`excecao`, `preservaAlfa`, `CINZA_ARTE`); brilho, mancha e facho |
| `arte.ts` / `traco.ts` | a variante do `?arte=` (puro) e o passe de traço e hachura |
| `ceu.ts`, `cenario.ts`, `carro.ts` | os três componentes. **Nenhum importa outro** |
| `deserto.ts` / `pecas.ts` | onde cada peça do deserto entra (puro) e a URL do `.glb` de cada uma |
| `pagina.ts` | a página: gradiente, `import()` dinâmico do resto, `?carro=`, `?hora=`, `?debug`, créditos |

Os módulos puros são cobertos por `npm run check:banner`, que os empacota com esbuild como o
`check-qualidade.mjs`. O mesmo check roda o pipeline num modelo sintético e lê os `.glb` prontos.

### O contrato dos modelos

Um original do Sketchfab (glTF, em `assets-src/<id>/`, fora do git) vira um `.glb` em
`src/banner/modelos/` pelo `npm run banner:modelos`, que aplica `scripts/banner/contratos/<id>.json`.
A cena lê o `.glb` sem conhecer o modelo: os materiais vêm com o **nome da fatia**, as luzes saem dos nós
`ancora_*`, e a pintura e o crédito vêm em `asset.extras`.

- **Fatias de carro:** `pintura`, `vidro`, `pneu`, `roda`, `cromo`, `escuro`, `farol`, `lanterna`, `detalhe`.
  A `detalhe` são os frisos (saia, splitter, difusor), e a cor dela vem do `detalhe` do contrato, como a
  da pintura. No Elantra o original é vermelho; aqui é azul vivo (`#1463ff`) sobre o branco gelo. O grafite
  foi testado em 13/11/2026 e recusado.
- **`cores` (modo `cor`):** troca a cor de um material ou de um nó pelo nome (o nó vale mais), apagado ou
  aceso. Com `{ corte, abaixo, acima }` a peça leva duas cores, divididas por essa altura no espaço dela.
  É como o posto ganhou as cores dele sem tocar no modelo: a fachada em branco desgastado (`#d6cfbf`), as
  coberturas em azul (`#1f4fa8`), as luzes em branco quente (`#ffe2b0`) e o LED em branco puro. As bombas
  ficam no vermelho do original. A paleta da Shell foi testada em 13/11/2026 e recusada.
- **`textura` / `neon`:** mantêm o mapa de origem (o `neon` como emissivo). O `neon_<n>` é um por atlas;
  o **`textura_<n>` é um por estado visual** (atlas, modo e corte de alfa, duas faces e fator de cor):
  num VRM a pele e o cílio dividem o atlas, e juntos um dos dois sairia errado. `BLEND` vira corte em
  0,5, e outra UV ou um `KHR_texture_transform` que não seja a identidade é erro. Valem por material,
  mesmo num carro em `fatias`: as rodas, os acabamentos e as luzes do Elantra são assim.
- **`cor` / `esmalte` / `aceso` (modo `cor`):** a cor de cada material vai para o vértice. O que não tem
  mapa vira `cor` (fosco), os emissivos viram `aceso`, e o contrato aponta o que é `esmalte` (liso: a
  lataria, as bombas). É o modo do posto, que tem 70 materiais chapados e sai em três primitivas.
- **`remover`** aceita nome de nó, de malha ou de material, e `*` no fim vale como prefixo.
- **Convenção:** frente em +Z, topo em +Y, lado esquerdo (motorista) em +X, em metros, origem no chão.
- **`--nomes <arquivo>`** lista materiais e malhas de um original, para escrever o contrato; num `.vrm`,
  também o mapa osso → nó.

### O personagem (`tipo: 'personagem'`)

Um VRM 1.0 do VRoid (`origem` em `.vrm`). O pipeline assa a pose na malha, e a cena recebe uma malha
parada, sem esqueleto e sem biblioteca de VRM. Spec e plano em `docs/superpowers/`
(`2026-11-13-banner-personagem*`).

- **`ajuste.altura`**, e não `comprimento`: a altura **em repouso** (medida antes da pose), em metros.
- **`pose`**: `{ <osso humanoide>: [x, y, z] }`, em graus, **em eixos de mundo do esqueleto em repouso**
  (X para a esquerda do personagem, Y para cima, Z para a frente), como o "normalizado" do VRM: local =
  pai⁻¹ · delta · pai · repouso. Os ossos do VRoid nascem tortos (o pescoço uns 27°), e cada modelo de um
  jeito; assim a mesma pose serve ao boneco de teste e ao personagem final. O filho herda o giro do pai.
- **Os braços foram calculados, não chutados**: uma busca pelos ângulos de braço e antebraço que levam a
  mão a um alvo (a direita na frente do peito, a esquerda no bolso), com o cotovelo num lugar natural.
  O braço do VRoid tem 20 cm + 22 cm; a mão esquerda não desce abaixo de 84 cm.
- **Âncora de osso**: `{ osso, deslocamento }`. Acha onde o osso ficou depois da pose, passa pelo ajuste e
  soma o deslocamento já em metros da cena (o copo, na mão).
- **`lerVrm`** lê o JSON cru (`io.binaryToJSON`): tira dele o mapa osso → nó (pelo nome, que tem de ser
  único) e apaga as extensões do VRM antes da leitura, porque o leitor aborta numa extensão obrigatória
  que não conhece. VRM 0.x é recusado (olha para −Z, e o humanoide tem outra forma).
- **`assarPose`** assa em espaço de mundo: cada vértice vira `Σ peso · (mundo do osso · inversa do bind)`,
  e o nó da malha vai para a raiz com transformação identidade (a pele de um VRM não usa a do próprio
  nó). As peças rígidas presas a um osso vão para a raiz com a transformação de mundo que a pose deu a
  elas. Antes de escrever, clona os acessores de posição e normal (duas primitivas podem dividir um), e
  morph target com peso é erro.

Oito coisas no pipeline custaram uma tentativa cada:

- **os materiais de origem saem antes do `dedup`**, e ele roda com `keepUniqueNames`: as fatias são
  iguais a menos do nome, e eram fundidas de volta no material original;
- **`prune({ keepSolidTextures: true })`**: sem isso uma textura de cor única vira fator, e a fatia
  `textura_<n>` fica sem mapa;
- **a simplificação poupa `pintura` e `vidro`.** Simplificada, a lataria ganhava manchas na porta. Quem
  paga o corte são as outras fatias, e o script falha se nem assim couber no orçamento;
- **a simplificação é peça por peça e antes do `join`.** O erro tolerado é medido no tamanho da peça.
  Depois de juntar ele era medido no posto inteiro (20 cm em 20 m), e as colunas da cobertura viraram
  lascas e os pneus, octógonos;
- **a fatia herda as duas faces do material de origem** (`doubleSided`), e a cena copia o `side`. Sem
  isso o teto da cobertura do posto, que é chapa fina, sumia visto de baixo;
- **as âncoras entram por último**, depois do `prune`, que apagaria nós vazios;
- **o orçamento conta a cena, e não a malha**: uma malha dividida por dois nós vale duas vezes, e a conta
  é refeita depois do `join`. E uma primitiva dividida só é vestida uma vez, senão a segunda passada
  trocava a cor dela por branco;
- **o `.gltf` não pode apontar para fora da pasta dele** (`caminhosDeFora`). A leitura segue os caminhos
  sem conferir, e um original malicioso embutiria no `.glb` publicado um arquivo qualquer da máquina.

**Acrescentar um carro:** baixar o glTF em `assets-src/<id>/`, escrever o contrato (com `--nomes`), rodar
`npm run banner:modelos`, e pôr o id em `catalogo.ts` e a URL em `carros.ts`. O código da cena não muda,
e `carros.ts` não compila enquanto faltar a URL de um id. Conferir as âncoras com `?debug`.

### Câmera e palco

- **Dois enquadramentos**, `PAISAGEM` (≥ 16/9) e `RETRATO` (≤ 9/16), interpolados pelo log da proporção.
- **O carro fica no centro da tela, visto de lado e um pouco por trás** (o lado do motorista). O alvo
  fica um palmo atrás do meio do carro, porque a traseira está mais perto e aparece maior.
- **O posto fica colado atrás do carro**: entra no quadro a ponta dele, à direita, com a primeira bomba.
  No retrato sobra só a beirada.
- **O canto de cima à esquerda é do texto do hero** (45% × 40% na paisagem, os 40% de cima no retrato).
- **O pé do quadro é sempre asfalto**: ele passa por baixo da câmera, e a borda de cá da pista não é
  pintada. É para a página continuar na cor dele (`hora.asfalto`).
- **O parallax é só translação** (até 0,12 m e 0,06 m, τ = 0,25 s), com `(pointer: fine)` e sem
  movimento reduzido. A orientação nunca muda, e é por isso que o gradiente do céu pode ser medido na
  tela.

Esses números foram aprovados pelo Lucas em seis voltas. Não mexer sem ele.

### Céu

- O gradiente vai do horizonte até a borda de cima **da tela**, e não pela elevação: a paisagem só
  mostra 20° de céu, e o azul-marinho nunca apareceria.
- **As nuvens são pintadas uma vez numa textura** (azimute × elevação, 2048×768). O shader delas é caro
  e elas não se mexem. Mexer em `AZ0`, `AZ1` ou `ELEV` muda o trecho de céu coberto.
- O domo e as estrelas usam `mat3(viewMatrix)` e `z = w`: ficam centrados na câmera e no fundo.
- **O céu se move de leve**: a textura deriva em azimute, num vaivém de 0,12 rad em 25 minutos. É vaivém
  porque a textura tem beirada.

### As duas horas

`?hora=noite` troca o crepúsculo pela `NOITE`; qualquer outro valor fica no crepúsculo. A `Hora` é um
dado, e quem a recebe é o `criarBanner` (`opcoes.hora`).

- **A noite é preto profundo e estrelada**, com três **estrelas cadentes**, cada uma com o seu ritmo. As
  estrelas são `Points`, nítidos em qualquer resolução. **A Via Láctea entrou e saiu**: pintada na
  textura saía borrada, depois ficou grande demais na paisagem, e mesmo quase apagada o Lucas preferiu
  o céu só de estrelas.
- Sem sol, **quem ilumina o carro é o posto**: a luz direcional da noite vem de trás e da direita, na cor
  do neon.
- **Sem nuvens** (`nuvens: 0`), e as estrelas aparecem desde perto do horizonte.

### O que se mexe

Tudo é animado no shader, sem alocação por quadro, e para com movimento reduzido.

- As lanternas não têm brilho solto (a bola de luz foi recusada): quem as acende é o atlas das luzes.
- **Fumaça do escapamento**, mínima, nas âncoras opcionais `escape_e` e `escape_d` do contrato.
- **Poeira no facho**: pontos que o vento leva de lado e que só brilham dentro de um dos dois fachos.
- **O neon do posto falha**: poucos trechos longos do tubo de LED (o branco puro; as vidraças, de branco quente, não) engasgam de vez em quando (tremem
  depressa, sem apagar, e voltam). A primeira versão piscava em cubinhos, com trechos mortos, e foi
  recusada por parecer artificial. As vidraças não piscam.
- O tremor do motor (até 2 mm), a cintilação das estrelas e as estrelas cadentes.

### A régua e o orçamento

| Nível | `dprMax` | `escala` | `estrelas` | `contorno` | `fps` |
|---|---|---|---|---|---|
| `alto` | 2 | 1 | 1 | sim | 60 |
| `medio` | 1,5 | 1 | 0,5 | sim | 60 |
| `baixo` | 1 | 0,85 | 0,5 | não | 30 |

- Desce depois de 3 janelas de 1 s atrasadas (intervalo médio > 1,35 × o alvo). Sobe depois de `espera`
  segundos estáveis; a espera começa em 20 s e dobra a cada queda, até 160 s.
- Ignora a janela com um intervalo acima de 250 ms (a volta de uma aba oculta).
- **O navegador preso a 30 quadros é detectado por uma sondagem na subida** (24 `rAF` sem desenhar), e
  não pela régua: 33 ms regulares também é o que uma cena pesada faz, e essa precisa descer.
- O nível fica em `localStorage` (`banner.qualidade`).

**Orçamento:** 50 draw calls, 250 mil triângulos, 3 MB de modelos. Medido em 13/11/2026, 1440×900:
39 calls, 248 mil triângulos e 60 fps; os modelos somam 1,7 MB (Elantra 1078 kB, posto 597 kB). O chunk
`three` tem 663 kB (167 kB gzip), e o Vite avisa que passou de 500 kB. **Os triângulos estão no limite**:
um personagem pede um corte em outro lugar, e **o posto não pode ser esse corte**: com o boneco de teste
(14 a 17/11/2026) ele desceu para 56 mil triângulos e as bombas amassaram (o aro de cima virou lasca e o
topo, serra). O personagem saiu em 17/11 e o posto voltou a 70 mil (sai com 66 mil).

### O filtro de traço (`?arte=`)

A arte única do Lucas: tudo em preto `#000` com traço e hachura brancos, a linguagem do site, e cor só
no que foi escolhido. Spec e plano em `docs/superpowers/specs/2026-11-17-banner-traco-design.md`.
`?arte=luz` (a luz vira linha), `sombra` (mais hachura cruzada fraca no escuro), `traco` (só traço) e
`nenhum` (a cena realista, idêntica à de antes). As capturas do crepúsculo para comparar estão em
`docs/superpowers/refs/banner/traco/`. **O Lucas ainda não escolheu a variante.**

- **A máscara mora no alfa da cena** (1 é preto e branco, **0,5 é o carro invertido**, 0 é exceção).
  As exceções: os frisos `detalhe`, `farol`, `lanterna`, o atlas `neon_*`, o clarão (`brilho`) do
  neon, o tubo de LED do posto, as estrelas e as estrelas cadentes.
- **O carro é invertido** (decisão do Lucas, 17/11/2026): branco cheio com as linhas em preto, o
  desenho no papel contra o deserto preto. Pneu e chassi (`escuro`) não invertem: o de baixo fica
  preto. A exceção só começa acima da faixa do carro (`smoothstep(0,6, 0,9)` de `1 − alfa`), e o halo
  também, senão o carro vazaria como luz.
- **Sem azul no carro** (17/11/2026): os frisos azuis (sólidos, no tom da assinatura) e o LED azul do
  farol foram testados e recusados. Os frisos invertem com a lataria, e o LED acende na cor dele.
  **A luz de freio (lanterna) é preta** no traço, como pneu e chassi (o azul foi testado e recusado).
  O atlas de luzes (`neon`) guarda os LEDs da frente e de trás: no traço só a metade da frente (pelo
  `PALCO.carro.giro`) acende e passa em cor; a de trás fica apagada, senão a lanterna saía avermelhada.
- **No traço o vidro deixa ver o que está atrás** (`depthWrite: false`, `renderOrder: −1`): a lente
  cobria o LED do farol. Pelas janelas aparece de leve o interior.
- **A fumaça do escapamento vai por cima do filtro** (`CAMADA_SOBRE`, em `tipos.ts`): branca, somada à
  imagem final, depois da composição (1 call), e feita de **linhas horizontais** (`uLinhas` no `sopro`,
  uma a cada 4 px), como as nuvens. Como exceção ela mostrava o chão laranja por baixo, ou
  apagava as linhas atrás. O `sopro` descarta o que fica fora do disco. A luz vermelha das lanternas
  no chão (`rubro`) só existe no realista.
  **Saíram**: a mancha azul sob o carro (marcada inteira como exceção, mostrava o chão cru num
  retângulo; proporcional, caía na faixa de 0,5 e virava branco) e o clarão (`brilho`) do farol, que
  no traço lia como uma bola de luz solta.
- **Luz pura**: todo o resto troca a cor por `CINZA_ARTE`, então o que vira linha é a luz, e não a cor
  do objeto. O asfalto é preto e a pintura da pista é branco puro; o chão é meio cinza e sem o brilho
  rasante do sol; as montanhas são preto; as vidraças do posto são luz (hachura), e só o tubo é cor.
- **O passe** (`traco.ts`, esqueleto do retrô): o halo lê `cor × (1 − alfa)` contínuo (é por ele que o
  translúcido chega à tela); o final faz o traço pela **curvatura de 1/z** (zero em plano): a
  silhueta (curvatura ≥ 0,2) sai branca cheia. O detalhe interno é **linha fina** (a curvatura medida a
  1 pixel, limiar 0,002, e a claridade da pintura), a 90% perto (até 16 m: o carro, a bomba, os pneus) e sumindo até
  32 m. O esmalte do posto (as bombas) guarda a cor por vértice só como diferença de claridade: é ela
  que desenha o visor e as faixas. A hachura são
  duas famílias a 45° e −45° a cada 10 px, a 55%, presa ao meio do carro na tela. As nuvens são linhas
  finas a meia força.
- **O Lucas recusou o excesso de linha** (17/11/2026): a primeira versão tinha aresta de claridade,
  quatro famílias de hachura a 8 px e traço cheio em toda quina, e piscava no parallax. **O desenho é o
  contorno; o interno entra fraco.** E nada de liga/desliga: toda aresta e toda linha da hachura têm
  rampa (`smoothstep`), senão o meio pixel que a câmera anda faz a linha acender e apagar.
- Três coisas custaram uma tentativa: o teste de silhueta por salto de profundidade acendia o chão
  inteiro visto rasante (virou a curvatura de 1/z); `blendSrcAlpha`/`blendDstAlpha` só valem com
  `CustomBlending`, e todo transparente que não é exceção tem de preservar o alfa (`Zero, One`), senão
  o facho apaga o farol; e o `#define OPAQUE` força alfa 1, então a exceção opaca grava 0 **depois** do
  `opaque_fragment`.
- **No traço o carro não treme**: os 2 mm do motor faziam as linhas finas da lataria vibrarem.
- A exceção entra por rampa, e não por corte: com corte o miolo de um brilho virava um disco duro, que
  lia como marcador de depuração.
- **A assinatura** (`<luuspz-signature>`, de `/signature/signature.js`) fica no meio do céu, em HTML por
  cima do canvas (`banner/index.html`), nas duas cenas.
- **Medido em 17/11/2026** (painel do app, 1440×900): 45 calls, 60 fps; a claridade média
  (`__banner.luz()`) é 0,049 no crepúsculo, com as linhas de detalhe (0,033 sem elas; meta do spec: 0,03).
- As estrelas e as cadentes no traço mandam a cor **pré-multiplicada** (`blendSrc = One`): dividir pelo
  alfa estourava o RGBA8, e o halo sumia.
- **Não conferido em movimento de verdade:** o pisca e o escorregar da hachura no parallax (o painel do
  app só dá quadros parados).

### O deserto com modelos

Spec e plano em `docs/superpowers/` (`2026-11-17-banner-deserto*`). Os saguaros e as moitas de perto,
feitos em código, deram lugar a sete peças de três pacotes do Sketchfab, uma `InstancedMesh` cada:
`planta-agave`, `planta-cholla`, `planta-creosote`, `pedra-grande`, `pedra-media`, `cacto-barril` e
`cranio` (um contrato por peça, em `scripts/banner/contratos/`). As moitas de código ficam só além de
`PERTO` (40 m), 80 delas.

- **Onde cada uma cai** é o `deserto.ts` (puro e testado): cópias, faixa de distância ao carro e o
  leque de ângulo que a câmera vê (ela tem 25° de abertura; fora do leque a peça não aparece). O crânio
  tem leque próprio, no acostamento à frente do carro. O total de triângulos (`copias × orçamento do
  contrato`) cabe em `ORCAMENTO_DESERTO` (21 mil), com teste.
- **As folhas são cartões recortados (`MASK`)**: não simplificam (roeria o contorno), e no traço o
  `materialAnime({ recorte })` guarda o mapa só pelo alfa, com a cor no cinza da luz pura.
- **O "Desert" é specular-glossiness**: o pipeline converte para metal-rough antes de tudo
  (`metalRough()`). As pedras não simplificam abaixo de ~1,4 mil e 600 triângulos.
- O `remover` isola a peça pelos **outros** materiais e nós, nunca por um ancestral (ele leva o que
  pende do nó). O `comprimento` mede a profundidade: num cacto alto e fino, é o diâmetro.
- **Créditos**: um por pacote; o `pagina.ts` ignora a linha repetida (mesma URL).
- **Variação** (18/11/2026, pedido do Lucas): cada cópia sorteia tamanho numa faixa larga (a maior
  pode ter o dobro da menor, com teste) e inclinação própria em X e Z (`inclina`: as pedras deitam até
  0,45 rad, as plantas pendem até 0,15, os cactos quase nada). O cacto que encara a câmera desvia até
  0,45 rad, e os braços continuam abertos para ela. As moitas de longe vão de 0,15 a 1 m. **Cada cacto
  tem a sua proporção** (`deforma`: largura, altura e profundidade sorteadas à parte, ±35%), como o
  diorama de origem varia o mesmo cacto três vezes: mais alto e fino, mais baixo e grosso.
- **O fundo é leve**: `pedra-longe` (250 triângulos) e `cacto-longe` (270), e as moitas de código sem
  subdivisão (40 triângulos cada).
- **Medido em 18/11/2026** (1440×900, `?debug`): realista 51 calls (47 de produção) e 249 mil
  triângulos, **no limite**; traço 48 e 207 mil; 60 fps. Mais uma peça perto pede um corte no fundo.
- **Em aberto:** o carro esconde boa parte das peças; o deserto de perto ainda é ralo.

### O filtro retrô, recusado

Entre 13 e 14/11/2026 o banner teve um filtro retrô, pedido do Lucas a partir de quatro fotos de
referência (`docs/superpowers/refs/filtro/`): foco por profundidade, halo nas luzes e cor mais forte
dentro da cena, e véu, grão, vinheta e marcas de VHS (`▶ PLAY` e a hora) por cima da página. O grão saiu
primeiro (intenso e agitado mesmo a 0,7%), e depois o filtro inteiro, também a pedido dele. Em 17/11 ele
voltou sem grão (`2ca83a0`) e saiu de novo no mesmo dia: o Lucas não o quer na cena. Spec e plano
em `docs/superpowers/` (`2026-11-13-filtro-retro*`), e o código no commit `1824661`.

Se voltar, duas coisas daquele código não eram óbvias: desenhar a cena numa textura comum muda a soma
dos sprites aditivos e transparentes (o three grava em linear numa textura e em sRGB na tela), e uma
textura com antisserrilhado precisa do formato dito por extenso (`RGBA8`), senão a cópia falha e a tela
fica preta. Ele rodava a 60 fps em tela retina e custava 3 draw calls.

### Entrada, pausa e falha

- O fundo da página é `gradienteCss(CREPUSCULO)`. O canvas sobe de opacidade 0 para 1 só depois de
  tudo montar, compilar (`compileAsync`) e de um quadro inteiro ter sido desenhado com ele oculto.
- Pausa com a aba oculta e com o canvas fora da tela. Com movimento reduzido, um quadro por `resize`.
- **Qualquer falha deixa o gradiente** e um `console.warn`: sem WebGL, modelo que não carrega, contexto
  perdido (que não é restaurado).
- `?debug` mostra calls, triângulos, nível e fps, marca as âncoras e expõe `window.__banner.info()` e
  `window.__banner.olhar(posicao, alvo, fov)`, que aproxima a câmera (para acertar uma pose; um resize
  volta ao enquadramento).

### Créditos e licenças

O crédito de cada modelo aparece no rodapé (título com link, autor, licença, "modificado"), lido de
`asset.extras.credito` pelo `ctx.creditar`.

**Os dois modelos de hoje são não comerciais**, escolhidos pelo Lucas, e são exceção à regra "só CC-BY"
do plano:

| Modelo | Autor | Licença |
|---|---|---|
| 2024 Hyundai Elantra N | Ddiaz Design | CC BY-NC-SA 4.0 (o `.glb` modificado leva a mesma licença) |
| Retro Gas Station | DEVIZENCE \| ART | CC BY-NC 4.0 |
| Desert \| Rocks \| Stones \| Pack | Erroratten | CC BY 4.0 |
| Desert Shrubs | evolveduk | Sketchfab Standard |
| Desert (o crânio e o cacto) | FIELDFLY3R | CC BY 4.0 |

Publicar com eles é decisão do Lucas (ver *Pendências*, abaixo).

### No ambiente de desenvolvimento

- A porta 5173 em `127.0.0.1` costuma estar com outro projeto. O Vite daqui sobe em
  `http://[::1]:5173/banner/`.
- **Com o painel do navegador oculto o `rAF` para**, e a cena fica no gradiente até ele rodar (a
  sondagem espera 24 quadros). Não é defeito da cena.

### Pendências

- **Os créditos estão escondidos** (17/11/2026, a pedido do Lucas): o rodapé continua sendo
  preenchido, mas um `display: none` em `banner/index.html` o tira da tela. **Voltam antes de
  publicar**: os CC-BY exigem o crédito.
- **As licenças.** O Elantra e o posto são não comerciais, e os arbustos são Sketchfab Standard (o `.glb`
  publicado fica baixável). Antes de publicar, o Lucas decide se o
  portfólio cabe nisso ou se os modelos são trocados por CC-BY.
- **O segundo carro.** `?carro=` só tem o Elantra: um id desconhecido cai nele, mas a troca de verdade
  só fica provada com outro modelo.
- **Os arbustos** ainda leem como pedras claras, e são o que mais destoa da direção.
- **A área do texto** tem nuvens no canto de cima à esquerda. Quando o texto do hero entrar, conferir a
  leitura.
- **Não medido:** um celular de verdade, o trace com rede e CPU limitadas, e o Lighthouse.
- **Não vistos em movimento:** a fumaça, a poeira, o neon que falha e as estrelas cadentes foram
  conferidos só em quadro parado. O Lucas precisa olhar e dizer se a dose está certa.
- **`npm audit` aponta o Vite 7.3.6** (servidor de desenvolvimento, e não o site publicado). É do
  projeto inteiro, e `npm audit fix` resolve.
- **O filtro de traço** espera a escolha da variante; depois dela, as outras saem do código.
- **O personagem** saiu da cena em 17/11/2026, a pedido do Lucas (o componente estava no commit
  `6808468`). O pipeline continua sabendo assar um VRM (`tipo: 'personagem'`, acima), e o carro continua
  com a âncora `encosto`. Spec e plano em `docs/superpowers/` (`2026-11-13-banner-personagem*`).
