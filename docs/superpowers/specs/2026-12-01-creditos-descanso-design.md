# Créditos no Descanso — design

Data: 01/12/2026. Pedido do Lucas, aprofundado e aprovado na conversa.

## Intenção

Os modelos 3D do rodapé (o Descanso da Identidade) estão no ar sem crédito, e os pacotes CC-BY 4.0
exigem atribuição. O Lucas quer cumprir a licença **sem pôr uma lista de créditos por cima da cena**:
um botão "Créditos" no fim do Descanso abre a lista, e com ela aberta os modelos se revelam um a um
sob o ponteiro, com uma aura sutil, e levam ao pacote de onde vieram.

## Metas

- Um botão "Créditos" no pé do Descanso; clicar abre (e fecha) a lista.
- **A lista é a fonte da verdade**: uma linha por **pacote** (agrupado pela `url`), no formato TASL do
  Creative Commons: título com link para o pacote, autor, licença com link para o texto dela, e
  "modificado". Teclado e leitor de tela usam só ela.
- Com a lista aberta, **apontar um modelo acende só aquele modelo** (a cópia apontada, e não todas as
  cópias do pacote) com uma aura, e acende a linha do pacote na lista. Clicar no modelo abre o link
  do pacote numa nova aba.
- **Apontar uma linha da lista acende todas as cópias do pacote** na cena.
- Os textos (botão, "por", "modificado", nomes acessíveis) passam pelo i18n.

## Fora do escopo

- Trocar os modelos não comerciais (Elantra, posto) ou os de licença Sketchfab Standard (plantas):
  continua sendo a pendência de licenças do `banner.md`. Os créditos não a resolvem.
- O `/banner/` avulso: ele continua com o rodapé de texto dele (`#creditos`), que só deixa de estar
  escondido. A aura não entra lá.
- Os arbustos gerados no código (`moita`): não vêm de pacote, não têm crédito nem aura.

## Antimetas (o que seria fracasso mesmo funcionando)

- A cena ficar mais cara com a lista **fechada**: nada de raycast, casca ou listener nesse estado.
- Um pacote CC-BY sem linha na lista.
- A aura pegar o modelo vizinho, ou piscar ao passar entre dois.
- O clique no modelo abrir um link que não seja o do pacote, ou um endereço que não seja `https`.
- Uma aura forte: sobre preto, ela é um brilho de canto de olho, não um holofote.

## Restrições

- **Só aparece a lista**, sem aura, quando: a faixa 0 da qualidade (a cena nem sobe), movimento
  reduzido, ou sem hover (`(hover: hover)` falso, o toque).
- O raycast roda **só com a lista aberta**, no `pointermove` agrupado num rAF, contra as caixas
  envolventes antes da geometria (o `Raycaster` do three já testa a esfera e a caixa antes dos
  triângulos; nas `InstancedMesh` ele devolve o `instanceId`).
- O motor (`src/banner/`) continua sem conhecer React nem o resto de `src/`: a interface nova é uma
  função do `Banner`, e quem desenha a lista é o `Rodape`.
- Links: só `https`, `target="_blank"` com `rel="noopener noreferrer"`.

## Abordagens consideradas

| | Como | Troca | Escolha |
|---|---|---|---|
| **A. Casca depois do filtro** | uma cópia inflada do modelo, branca e fraca, aditiva, na `CAMADA_SOBRE` (desenhada depois do filtro de traço e somada à imagem, como a fumaça) | não toca no shader do filtro; custo zero fechado; é halo em volta, e não o traço engrossando | **escolhida pelo Lucas** |
| B. Máscara no filtro | o modelo numa máscara pequena, e o passe final reforça o traço onde ela marca | mais fiel ("o traço acende"), mas um passe a mais por quadro e mexe no shader que o `/banner/` também usa | descartada |
| C. Mira de HUD | quatro cantos de 1px em volta da caixa projetada, em DOM | mais barata, mas não é aura, e num carro lê como alvo de jogo | descartada |

## O que foi decidido

- **Aura = casca (A).** A geometria é a do próprio modelo, empurrada pela normal no vértice
  (`onBeforeCompile` ou um `ShaderMaterial` curto), material branco aditivo, com opacidade baixa e
  borda mais forte que o miolo (fresnel), `depthWrite: false`, na `CAMADA_SOBRE`.
- **Apontado = só a cópia apontada; linha da lista = o pacote inteiro.**
- **Clique no modelo = abre o pacote em nova aba.**

## Proposta de forma (decisões do Claude, para o Lucas conferir)

### No motor (`src/banner/`)

- Cada modelo creditado guarda o crédito: `userData.credito` na `InstancedMesh` de cada peça
  (`cenario.ts`), no grupo do posto e no do carro (`carro.ts`). A função pura que agrupa os créditos
  por pacote (`url`) mora num módulo sem three (`creditos.ts`), e é ela que ganha teste no
  `check:banner`.
- **`aura.ts`**: cria as cascas sob demanda. Uma casca para "a cópia apontada" (uma `Mesh` com a
  geometria da peça e a matriz daquela cópia, ou o grupo do posto/carro) e uma casca por pacote para
  "a linha apontada" (uma `InstancedMesh` que reusa geometria e matrizes das cópias). Nada é criado
  antes de a lista abrir pela primeira vez; fechar esconde e, ao destruir, descarta.
- **O `Banner` ganha três funções**:
  - `creditos(abertos: boolean)`: liga ou desliga o modo (listeners de ponteiro no canvas, raycast,
    cursor `pointer` sobre um modelo);
  - `realcar(url: string | null)`: a lista pede o pacote inteiro aceso (ou nada);
  - e o callback `aoApontar(url: string | null)` nas opções: a cena avisa qual pacote está sob o
    ponteiro, para o `Rodape` acender a linha. O clique num modelo chama `aoAbrir(url)`, e o `Rodape`
    abre a aba (o motor não abre janela).
- Parada (aba oculta, tela que saiu), a cena não desenha: a aura só existe em cena, sem caso à parte.

### No site (`src/scene/Rodape.tsx` e o CSS)

- O botão "Créditos" fica no pé do Descanso, centrado, acima da faixa que a máscara do HUD apaga
  (a mesma altura do aviso da faixa 0), em versalete `--fs-meta`/`--tx-rotulo`, com
  `aria-expanded` e `aria-controls`.
- A lista abre acima do botão, centrada, numa coluna estreita: uma linha por pacote, `--tx-apoio`,
  a linha acesa em `--tx-forte`. Fechada, é `hidden` (fora da tabulação e da árvore).
- O `creditar` de hoje (DOM escrito à mão, texto em português fixo) vira estado React com a lista
  dos pacotes, e o texto sai do dicionário (`rodape.creditos`).
- A licença vira link pelo nome: um mapa pequeno no `Rodape` (`CC-BY-4.0` → a página da CC BY 4.0,
  `CC-BY-NC-4.0`, `CC-BY-NC-SA-4.0`, `Sketchfab Standard` → a página de licenças da Sketchfab) e o
  nome legível ("CC BY 4.0"). Licença desconhecida sai como texto, sem link.
- `Esc` fecha a lista e devolve o foco ao botão. Rolar para fora do Descanso fecha também.

### Documentação

- `banner.md`: a seção *Créditos e licenças* passa a descrever a lista e a aura; o `display: none`
  sai de `banner/index.html` e do `Rodape.module.css`, e a memória "créditos escondidos" é apagada.
- `secoes.md` ou `navegacao.md` (onde o Descanso está): o botão e a lista.
- `acessibilidade.md`: a lista é o caminho do teclado; a aura é desenho.

## O que fica para quem implementa

- O quanto a casca infla (em unidades da cena ou por escala) e a opacidade: calibrar no navegador,
  começando fraco (a regra da direção visual: mexer para baixo).
- Se o carro e o posto, que são grupos com vários materiais, usam uma casca por malha ou uma só.
- O texto exato do botão em inglês ("Credits").

## Como saber que está certo

- `check:banner`: o agrupamento por pacote dá cinco linhas (Desert, pedras, plantas, posto, carro) a
  partir dos contratos de hoje, com as peças que dividem `url` juntas.
- No navegador: com a lista fechada, `renderer.info` e o FPS iguais a antes; aberta, apontar cada tipo
  de modelo acende só ele e a linha certa; apontar cada linha acende o pacote; clicar abre a aba
  certa; Tab percorre botão e links; faixa 0, movimento reduzido e o modo celular mostram só a lista.

## Revisão de 01/12/2026 (Lucas)

A casca foi recusada, e o botão no pé do Descanso também (cobria a cena). No lugar: **o traço do modelo acende** (máscara na `CAMADA_REALCE` comparada com a profundidade da cena no passe final, o carro de fora) e **os créditos são um switch no menu de opções** ("Créditos dos modelos 3D"), com a lista embaixo e o crédito do modelo apontado num rótulo junto do ponteiro. Ver `banner.md`.
