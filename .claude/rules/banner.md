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
  a do neon são manchas (`brilho.ts`). O pós-processamento entrou em 13/11/2026, com o filtro retrô
  (ver *O filtro retrô*).

### Os arquivos

| Arquivo | Papel |
|---|---|
| `index.ts` | o motor: laço, régua, pausa, câmera, parallax, entrada e o mapa de ambiente |
| `tipos.ts` | `Componente`, `Contexto` e `Credito`: o contrato entre o motor e os componentes |
| `filtro.ts` | os três passes do filtro retrô na cena: foco, halo e cor |
| `fita.ts` | as doses da URL e a hora (puros), e a camada `#fita` da página |
| `hora.ts` | a `Hora` (cores do céu, luzes, neon, asfalto), `CREPUSCULO`, `NOITE`, `escolherHora` e `gradienteCss`. Puro |
| `regua.ts` | os três níveis de qualidade e `julgarJanela`. Puro |
| `camera.ts` | `PAISAGEM`, `RETRATO`, `enquadrar` e o `PALCO` (onde cada coisa fica). Puro |
| `catalogo.ts` / `carros.ts` | os ids dos carros (puro) e a URL do `.glb` de cada um |
| `toon.ts` / `brilho.ts` | os materiais e o contorno; brilho, mancha e facho |
| `ceu.ts`, `cenario.ts`, `carro.ts` | os três componentes. **Nenhum importa outro** |
| `personagem.ts` | o personagem: o `.glb` já posado, os materiais e o copo com o vapor na `ancora_copo` |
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
o personagem da rodada 2 pede um corte em outro lugar. Com o personagem (14/11/2026), o posto desceu para 56 mil
triângulos (sai com 55 mil; pneus e bombas conferidos) e a cena tem 246 mil. **Os draw calls estão
estourados: 54 de produção (58 com `?debug`)**, porque o boneco de teste do VRoid saiu com 13 materiais,
um por textura. O personagem final tem de ser exportado com "reduzir materiais" (2), o que deixa a conta
em ~43. O filtro retrô (de volta em 17/11/2026, sem grão) soma três passes: ~46 com o personagem final,
57 enquanto o boneco de teste estiver na cena.

### O filtro retrô

Pedido do Lucas em 13/11/2026: cores fortes com leve blur, granulado sutil, desfoque no que é secundário
e as marcas de VHS. Soa como fita de viagem, não como defeito. Spec e plano em `docs/superpowers/`
(`2026-11-13-filtro-retro*`), e as referências medidas em `docs/superpowers/refs/filtro/`. São duas camadas:

- **Dentro da cena (`filtro.ts`):** a cena vai para uma textura, e três passes de tela cheia fazem o
  foco por profundidade (`FOCO`, em `camera.ts`: nítido de 11 a 24 m no eixo da câmera), o halo
  alaranjado das luzes e a cor (mais saturada, sombra fria, luz quente).
- **Por cima da página (`fita.ts`, `#fita` no `banner/index.html`):** véu, vinheta e as marcas
  (`▶ PLAY` e a hora real, em IBM Plex Mono, a fonte do site; a VT323, de pixel, foi testada e recusada). Não depende da cena: se o WebGL falhar, a fita fica sobre o gradiente.

O que não é detalhe:

- **A textura da cena guarda a cor em sRGB, como a tela**, pela marca `isXRRenderTarget`. Numa textura
  comum o three grava em linear, e os sprites aditivos e transparentes (fachos, brilhos, fumaça) se
  somam em outro espaço: toda a dose de luz já aprovada mudaria. No caminho WebGL a marca só faz os
  shaders gravarem em sRGB, com os mesmos programas da tela. Conferido por diferença de imagem entre a
  cadeia neutra (`?foco=0.001&halo=0&cor=0`) e o desenho direto (`?filtro=0`): 0,36 em 255 na média, e
  zero no asfalto e no posto.
- **O formato da textura é dito por extenso (`RGBA8`).** Sem isso a textura sai `SRGB8_ALPHA8` e o
  buffer do antisserrilhado `RGBA8`; a cópia entre os dois falha e a tela fica preta.
- **Cada amostra do passe mole pesa pelo quanto está fora de foco**, para o carro nítido não vazar no
  fundo borrado.
- **O céu fica quase nítido** (`CEU`): as estrelas são pontos de 1 px e sumiriam. Fachos, fumaça e
  brilhos não escrevem profundidade e herdam o foco do que está atrás; é uma aproximação aceita.
- **A régua:** os passes rodam no alto e no médio (`passes`, em `regua.ts`); no baixo a cena vai direto
  para a tela e só a fita fica. `renderer.info.autoReset` é falso, e o motor zera a conta por quadro,
  senão ela mostraria só o último passe.
- **Sem grão.** Entrou (um ladrilho de ruído animado por `transform`) e saiu em 14/11/2026: a 1,5% e
  12 passos por segundo o Lucas achou intenso e agitado; a 0,7% e 4 passos, pediu para tirar.
- **O play é um SVG**, e não o caractere `▶`, que no iOS e no Android vira emoji.
- **Com movimento reduzido** a hora perde os segundos.
- **Doses pela URL**, de 0 a 2: `?vinheta=`, `?veu=`, `?foco=`, `?halo=`, `?cor=`; `?filtro=0`
  desliga tudo, inclusive as marcas.

Recusados, por ora: defeitos de fita (tracking, tremor, chiado), que foi o que pesou no VHS da
assinatura; aberração cromática e linhas de varredura. A `/abertura/` não recebe o filtro.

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

Publicar com eles é decisão do Lucas (ver *Pendências*, abaixo).

### No ambiente de desenvolvimento

- A porta 5173 em `127.0.0.1` costuma estar com outro projeto. O Vite daqui sobe em
  `http://[::1]:5173/banner/`.
- **Com o painel do navegador oculto o `rAF` para**, e a cena fica no gradiente até ele rodar (a
  sondagem espera 24 quadros). Não é defeito da cena.

### Pendências

- **As licenças.** O Elantra e o posto são não comerciais. Antes de publicar, o Lucas decide se o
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
- **O personagem** é a rodada 2, em andamento: um VRM 1.0 do VRoid com a pose no contrato, assada no
  pipeline (spec e plano em `docs/superpowers/`, `2026-11-13-banner-personagem*`). Encosta na âncora `encosto`.
