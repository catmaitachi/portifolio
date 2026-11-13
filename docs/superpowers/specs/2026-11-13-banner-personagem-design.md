# Banner 3D, rodada 2: o personagem (design)

Aprovado pelo Lucas em 13/11/2026, com revisão do Codex. O plano de execução está em
`docs/superpowers/plans/2026-11-13-banner-personagem.md`.

## Contexto

A rodada 1 entregou a cena do `/banner/` sem o personagem (branch `nova-direcao`). Falta quem dá
sentido à história: o Lucas, parado na beira da estrada, escorado no Elantra com um café, olhando o
céu. A spec antiga previa "VRoid, VRM com MToon e pose do Mixamo"; a direção mudou depois para
"menos cartoon, mais Your Name", então MToon e Mixamo saem.

Decidido com o Lucas nesta conversa:

- **Modelo:** ele monta no VRoid Studio e exporta `.vrm`. Eu faço todo o resto.
- **Copo:** sem logo (branco, tampa, luva verde).
- **Cabelo:** todo escuro, curto e volumoso, para cima e para a frente; nem liso nem caído.
- **Referências:** a foto dele (rosto, cabelo) e a ficha oficial do Loid Forger (proporção e traço,
  nunca cópia do personagem).
- **Revisão:** o Codex revisa este plano antes da execução.

Medido com a câmera real (`src/banner/camera.ts`), personagem em pé na âncora `encosto`:

| Tela | Altura | Cabeça | Ombros |
|---|---|---|---|
| 1440×900 | 186 px | 26 px | 43 px |
| 1920×1080 | 250 px | 35 px | 58 px |
| 390×844 | 83 px | 12 px | 18 px |

Consequências: quem carrega a semelhança é a silhueta, o cabelo e o contraste blusa branca / calça
preta. Relógio, corrente e a luva do copo têm 2 a 5 px: entram como cor, não como peça modelada.
A câmera o vê uns 30° pela esquerda dele: o braço esquerdo (bolso, relógio) fica do lado da câmera,
e a perna direita (pé na roda) do lado de lá.

## A pose (do pedido)

Escorado no paralama dianteiro esquerdo, sobre a roda. Pé direito apoiado no pneu, joelho levemente
dobrado; perna esquerda de sustento. Mão esquerda no bolso. Mão direita na altura do peito com o
copo, vapor muito sutil. Cabeça um pouco acima da câmera, olhando o céu.

Roupa: coturno preto de cano longo, calça militar preta, blusa branca justa (peito, ombro e bíceps
definidos, sem exagero), correntinha de prata, Casio digital prata no pulso esquerdo.

Proporção: **7 cabeças** (cabeça adulta ≈ 23 cm; o Loid tem 8, e a 1,60 m pareceria um homem alto
visto de longe).

## Abordagens consideradas

1. **VRM assado no pipeline (escolhida).** A pose fica no contrato, em ângulos por osso; o pipeline a
   aplica e grava a malha parada. Sem esqueleto e sem biblioteca nova no navegador, e corrigir a pose
   é mudar número no contrato.
2. **`three-vrm` + esqueleto no navegador.** ~100 kB a mais de JS, skinning por quadro e MToon, para
   um personagem que não se mexe. Recusada.
3. **Pose feita no Blender.** Cada ajuste de pose vira uma ida ao Blender. Recusada.

## O que muda

### Pipeline (`scripts/banner-modelos.mjs`, `scripts/banner/contrato.mjs`)

- `tipo: 'personagem'` no contrato, com:
  - `ajuste.altura` (metros, medida na pose de repouso, do chão ao topo da malha) no lugar de
    `comprimento`. `shortcut:` inclui o volume do cabelo; o valor do contrato compensa (≈1,63);
  - `pose`: `{ <osso humanoide>: [x, y, z] em graus }`, composta sobre a rotação de repouso;
  - âncora presa a um osso: `ancoras.copo = { osso: 'rightHand', deslocamento: [x, y, z] }`, resolvida
    depois da pose. As âncoras de número fixo continuam valendo.
- **Só VRM 1.0.** Olha para +Z, como o carro, e tem uma forma só de humanoide e de material. Um
  `.vrm` 0.x é recusado com mensagem clara (no VRoid é uma opção na exportação).
- **Leitura em dois tempos** (`lerVrm`): `io.binaryToJSON` entrega o JSON cru; dele sai o mapa
  osso humanoide → índice do nó (`extensions.VRMC_vrm.humanoid.humanBones`), resolvido para o nome do
  nó, com erro se o nome não for único. Depois o JSON é limpo antes de `readJSON`: saem as extensões
  `VRMC_*` da raiz, dos nós e dos materiais, e de `extensionsUsed` / `extensionsRequired` (o leitor
  aborta numa extensão obrigatória que não conhece). Spring bones e colliders vão embora junto.
  Qualquer outra extensão desconhecida continua sendo erro, não é ignorada.
- Passo novo em `processar`, depois de `remover` e antes do `ajuste`:
  1. mede a altura em repouso (é ela que o `ajuste.altura` escala, não a da pose);
  2. aplica a `pose`: rotação local = repouso · delta, com o delta em graus XYZ no espaço do osso;
  3. assa **em espaço de mundo**: cada vértice vira `Σ peso · (mundo do osso · inverseBind)`, com as
     matrizes na ordem de `skin.listJoints()` e identidade onde faltarem; a normal usa a
     inversa-transposta 3×3 e é renormalizada. O nó da malha vai para a raiz com transformação
     identidade, para nada ser aplicado duas vezes;
  4. antes de escrever, clona os acessores de posição e normal por primitiva (dois nós podem dividir
     um acessor); morph target com peso diferente de zero é erro, com peso zero é descartado;
  5. apaga `JOINTS_0`, `WEIGHTS_0`, os `skin` e os nós de osso;
  6. guarda as âncoras de osso em espaço de mundo; elas passam pelo mesmo `ajuste` e entram no fim,
     com as outras.
- A fatia `textura_<n>` passa a ser **uma por estado visual**, e não só por atlas: textura,
  `alphaMode`, `alphaCutoff`, duas faces e fator de cor. O fator de cor de origem é aplicado, e
  `BLEND` vira corte em 0,5 (`shortcut:` sem meia transparência; trocar se o cabelo ficar serrilhado).
  Um `KHR_texture_transform` que não seja identidade é erro. O teste de `check-banner.mjs` que exige
  um material por atlas muda junto.
- Reaproveita sem mudança: `remover`, simplificação por peça com orçamento, `join`, extras, WebP,
  meshopt.

### Cena (`src/banner/`)

- `personagem.ts`: `Personagem(url)`, no molde de `carro.ts`. Carrega o `.glb`, veste cada
  `textura_<n>` com `materialAnime` (`toon.ts`) usando o mapa do VRoid; `alphaTest` onde o material de
  origem tinha transparência. Sem contorno de casco na primeira versão (dobraria os triângulos);
  decide-se no olho.
- O copo: uma geometria só, feita em código (corpo afunilado, tampa, luva verde por cor de vértice),
  em pé na `ancora_copo`. Um draw call.
- O vapor: a fumaça do escapamento de `carro.ts` (pontos animados no shader) sai para uma função em
  `brilho.ts` com os parâmetros que diferem (origem, subida, deriva, força), usada pelos dois. No
  copo, bem mais fraca e sem deriva para trás. Parada com movimento reduzido, como a outra.
- `camera.ts`: `PALCO.personagem = { posicao, giro }`, ao lado do carro. `shortcut:` posição fixa
  para o Elantra; um teste confere que ela está a menos de 0,5 m da âncora `encosto` do contrato.
- `pagina.ts`: `Personagem(urlLucas)` entra na lista de componentes. Não chama `creditar` (o modelo é
  do próprio Lucas; o rodapé é para modelos de terceiros).
- `modelos/lucas.glb`, e `scripts/banner/contratos/lucas.json` (modo `textura`).

### Orçamento

Hoje: 248,3 mil triângulos de 250 mil, 40 draw calls de 50 (44 com `?debug`), 1,64 MB de 3 MB.

- Personagem: até **10 mil triângulos, 5 primitivas, 500 kB**. Com copo e vapor, +7 draw calls (47
  de 50, sem `?debug`).
- Para caber, o orçamento do posto desce de 70 mil para 56 mil (`posto.json`). Risco conhecido: a
  simplificação já deformou os pneus do posto uma vez; conferir pneus e bombas no print. Se
  deformar, a alternativa é o Lucas decidir subir o teto para 260 mil (a cena roda a 60 fps com folga).

## O que estou supondo

- O VRoid exporta VRM 1.0 com nomes únicos de nó e sem `KHR_texture_transform` fora da identidade;
  se não, o pipeline falha com mensagem, e eu trato o caso.
- A revisão do Codex confirmou no código do gltf-transform que `binaryToJSON` existe e que o leitor
  aborta em extensão obrigatória desconhecida. Ele não viu um `.vrm` real, nem eu.
- Os presets do VRoid têm camiseta, calça e bota aproveitáveis; o que faltar é textura.
- Acertar o pé na roda só com ângulos, sem cinemática inversa, é viável em poucas tentativas.

## Fora do escopo

- Animação do personagem (respirar, piscar), expressão facial por morph target, cabelo ao vento.
- Segundo carro: `PALCO.personagem` é fixo para o Elantra.
- Contorno de casco no personagem, até ver como ele fica sem.
