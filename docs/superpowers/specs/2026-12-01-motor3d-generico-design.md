# Motor 3D genérico — desenho

Primeiro de três projetos da reformulação da Trajetória (1. motor genérico → 2. a TV → 3. Formação +
Pesquisas). Este só trata do motor.

## Por quê

A Trajetória vai ganhar uma TV de tubo em 3D cujos canais são os projetos e as estatísticas do GitHub.
O motor three.js de hoje (`src/banner/index.ts`, `criarBanner`) é a cena do deserto: ele mistura o que
serve a qualquer cena (renderer, laço, régua, pausa, créditos) com o que é só do banner (a câmera que
desce do céu, o parallax, a `Hora`, o céu). O Lucas quer o motor genérico, para a TV e o que vier depois
montarem cena sem copiar o laço nem a régua.

## Objetivos

- Um núcleo em `src/motor3d/` que monta qualquer cena: componentes + uma câmera trocável.
- O banner (`/banner/` e o rodapé da Identidade) roda sobre o núcleo **sem mudar nada visível nem a
  API que o `Rodape` usa**.
- O núcleo já oferece o que a TV vai precisar: uma câmera própria e o retângulo de um objeto na página.

## Não objetivos

- A TV, o modelo dela e o contrato dela no pipeline (projeto 2).
- Compartilhar um renderer entre cenas: cada tela continua com o próprio canvas; só um fica visível
  por vez e o outro já pausa. Só entra se uma medição mostrar problema.
- Restaurar contexto WebGL perdido (continua o atalho de hoje).
- Mexer no pipeline de modelos (`scripts/banner*`).

## Anti-objetivos (falha mesmo funcionando)

- Qualquer diferença visível no `/banner/` ou no rodapé: enquadramento, olhar, parallax, traço,
  créditos, realce, régua. Os números da câmera foram aprovados em seis voltas.
- O núcleo conhecer React, a `Hora`, o céu ou o deserto.
- Bandeiras por cena no núcleo (`semCeu`, `camera: 'olhar'`): foi o caminho B, recusado.

## Abordagens

| | Como | Troca | Decisão |
|---|---|---|---|
| **A. Núcleo + câmera como peça** | `src/motor3d/` com o laço e o comum; a câmera é um `Rig`; a `Hora` vira dado das peças do banner | o maior diff (o `index.ts` de 649 linhas se divide), o resto quase não muda | **escolhida pelo Lucas** |
| B. Opções no `criarBanner` | `camera: 'olhar' \| 'fixa'`, `semCeu` | diff menor, mas cada cena nova é uma bandeira | recusada: não é genérico |
| C. react-three-fiber | `<Canvas>` + drei (`<Html transform>`) | joga fora 3,6 mil linhas que funcionam, refaz régua/traço/créditos, quebra "o motor não conhece React" | recusada; a ideia do `<Html>` vira o `acompanhar` |

## O desenho

### O que vai para `src/motor3d/` (o núcleo)

| Arquivo | Vem de | Papel |
|---|---|---|
| `index.ts` | `banner/index.ts` | `criarMotor(canvas, componentes, rig, opções) → Motor` |
| `tipos.ts` | `banner/tipos.ts` | `Componente`, `Contexto`, `Credito`, `Rig`, `CAMADA_*` |
| `regua.ts` | igual | puro |
| `traco.ts`, `realce.ts` | igual | o filtro e o realce dos créditos |
| `toon.ts` | igual | `materialAnime`, biblioteca de material de qualquer cena |
| `arte.ts`, `creditos.ts` | igual | puros |
| `projetar.ts` | novo | `retanguloDe(pontos, largura, altura)`: puro, testado |

Ficam em `src/banner/`: `camera.ts`, `hora.ts`, `ceu.ts`, `cenario.ts`, `carro.ts`, `brilho.ts`,
`deserto.ts`, `pecas.ts`, `carros.ts`, `catalogo.ts`, `corte.ts`, `pagina.ts`, `modelos/`, e um
`index.ts` novo e curto (abaixo).

`src/motor3d/` só importa `three` e os addons. `src/banner/` importa `src/motor3d/` e `three`.

### O núcleo: `criarMotor`

Faz o que o `criarBanner` faz hoje, menos a câmera e a luz:

- renderer (`alpha` quando `transparente`), `outputColorSpace`, `info.autoReset = false`;
- montagem com `Promise.allSettled`, `sinal`, `compileAsync`, um quadro oculto e a opacidade 0 → 1;
- o laço com o salto de vsync, `DT_MAX`, a régua (`sondarPreso30`, `julgarJanela`, nível em
  `localStorage`), a pausa (`visivel`: aba, `IntersectionObserver`, `pausar`), o `ResizeObserver`;
- o contexto perdido, o painel do `?debug` e `window.__motor.info()` / `luz()`;
- os créditos (`creditar`, `creditos(abertos)`, raycast, `realcar`, `linkSeguro`).

Opções: `reduzido`, `debug`, `arte`, `transparente`, `fundo` (a cor de limpeza quando não é
transparente; hoje é `hora.ceu[último].cor`), `pausado`, `sinal`, `aoCreditar`, `aoApontar`, `aoAbrir`.

```ts
interface Motor {
  destruir(): void;
  pausar(sim: boolean): void;
  creditos(abertos: boolean): void;
  realcar(url: string | null): void;
  /** desenha agora se estiver parado e visível (quem mexe na cena por fora chama) */
  redesenhar(): void;
  /** o retângulo do objeto, relativo ao canvas, a cada mudança (depois do desenho e do resize); devolve o cancelar */
  acompanhar(objeto: Object3D, aoMudar: (r: Retangulo | null) => void): () => void;
  readonly camera: PerspectiveCamera;
}
```

`Contexto` perde `hora`. Fica: `renderer`, `arte`, `transparente`, `ajustes`, `reduzido`, `debug`,
`creditar`.

### A câmera é um `Rig`

```ts
interface Rig {
  /**
   * chamado uma vez, com a câmera do motor, um `redesenhar` para mexer com a cena parada e
   * `rodando()`, que diz se o laço anda (o `olharPara` é seco parado e com inércia andando, como hoje)
   */
  ligar(camera: PerspectiveCamera, motor: { redesenhar(): void; rodando(): boolean }): void;
  /** em pixels de CSS; ajusta fov, aspecto, view offset e a pose */
  redimensionar(largura: number, altura: number): void;
  /** por quadro; sem alocação */
  atualizar?(dt: number): void;
  /** o laço parou: o que tem inércia vai direto ao alvo */
  parar?(): void;
  descartar(): void;
}
```

O motor chama `redimensionar` no resize e na troca de nível, `atualizar` antes dos componentes, `parar`
no `desligar`, `descartar` no `destruir`.

**Um rig por motor, para a vida toda.** Não há `trocarRig`: se a TV precisar aproximar da tela e voltar,
isso é um estado dentro do rig dela (como o olhar é dentro do `RigOlhar`), e não outra câmera.

### O banner sobre o núcleo

- **`RigOlhar`** (`src/banner/rigOlhar.ts`): o que hoje está espalhado no `index.ts` (`enquadrar`,
  `desce`, `orientar`, parallax com `(pointer: fine)` e τ = 0,25, `olhar`/`olharAlvo` com τ = 0,3,
  `aoOlhar` com `subidaDoCeu`). Expõe `olharPara(progresso, imediato)` e um `aoMudarOlhar(olhar)` que
  avisa as peças que dependem dele (hoje, as colinas do `Cenario`, pelo `Componente.olhar?`). Os
  números continuam em `camera.ts`.
- **`Luz(hora)`**: um componente com a `DirectionalLight`, a `AmbientLight` e o `ambienteDaHora`
  (PMREM, `cena.environment`). Sai do núcleo porque a TV terá a luz dela.
- **`Ceu`, `Cenario` e `Carro` recebem a `Hora` na fábrica** (`Cenario(url, pecas, hora)`), em vez
  de `ctx.hora`.
- **`criarBanner` continua existindo** em `src/banner/index.ts`, com a mesma assinatura e a mesma
  interface `Banner` de hoje: monta `RigOlhar` + `Luz(hora)` + os componentes no `criarMotor` e devolve
  `{ destruir, pausar, olharPara, creditos, realcar }`. O `Rodape`, o `rodapeCena.ts` e o `pagina.ts`
  não mudam (só o import das fábricas, se a `Hora` passar a ir para elas).
- O `__banner.olhar(posicao, alvo, fov)` do `?debug` é do rig: fica no `criarBanner`. `__banner.info()`
  e `luz()` passam a ser o `__motor` do núcleo, e o `__banner` os repassa, para não quebrar o que já se
  usa.

### `acompanhar`: o DOM na tela da TV

A TV vai encaixar HTML na malha da tela. O núcleo dá o retângulo:

- pega os 8 cantos do `Box3` do objeto no mundo, projeta pela câmera e converte para pixels de CSS
  **relativos ao canvas** (`Retangulo = { x, y, largura, altura }`, origem no canto de cima à esquerda
  do canvas). Sem `getBoundingClientRect` e sem ouvir rolagem: o HTML da TV mora no mesmo contêiner do
  canvas, em `position: absolute`, e rola junto com ele (a Trajetória rola por dentro);
- **cortado pela borda**: o retângulo vem cheio, passando da borda, e o `overflow` do contêiner corta.
  Recortar esmagaria o HTML encaixado;
- **algum canto atrás da câmera** (`w ≤ 0` na projeção): `null`. Quem acompanha esconde o HTML;
- a conta (pontos NDC → retângulo ou `null`) é `retanguloDe`, puro, testado no check com os três casos:
  caixa no centro, caixa passando da borda (retângulo maior que o canvas) e um canto atrás (`null`);
- chama `aoMudar` depois de cada desenho e de cada resize, **só se o retângulo mudou** (mais de 0,5 px),
  e uma vez logo ao assinar. Parado, não chama sozinho.
- Uma caixa é suficiente para uma tela de TV de frente; se a TV girar muito, o projeto 2 pede os 4
  cantos da malha da tela em vez da caixa (nota para lá, não para cá).

### Nomes e armazenamento

- A chave da régua vira `motor3d.qualidade` (a mesma máquina, o mesmo nível para todas as cenas). O
  rodapé já está no `main` com `banner.qualidade`: sem a chave nova, a leitura cai na antiga (achado da
  revisão final).
- `console.warn` passam de `banner:` para `motor3d:` no que é do núcleo.

### Verificação

- `npm run check:banner` passa a carregar os puros de `src/motor3d/` (`regua`, `arte`, `toon`,
  `creditos`) e ganha o teste de `retanguloDe` (caixa no centro, caixa atrás da câmera, caixa cortada
  pela borda).
- `npm run build` e `npm run lint`.
- **Sem diferença visível**: capturas do `/banner/` (crepúsculo e `?hora=noite`, `?arte=luz`) e do
  rodapé no início, no meio e no fim do olhar, antes e depois, em 1440×900 e 390×844, com
  `?debug` mostrando calls, triângulos e fps iguais aos de antes.
- No rodapé: créditos ligados (hover acende, clique abre), trocar de tela e voltar (pausa), movimento
  reduzido (um quadro por resize).

### Documentação

- `.claude/rules/motor3d.md` novo, com `paths: src/motor3d/**`: o núcleo, o `Rig`, `acompanhar`, a
  régua e o orçamento (a régua sai do `banner.md`).
- `banner.md` fica com a cena: aponta o núcleo, troca a tabela de arquivos e diz que `RigOlhar` mora
  ali.
- `arquitetura.md` ganha a linha de `src/motor3d/` (não conhece nada do projeto, só `three`) e
  `src/banner/` passa a conhecer `motor3d`; o índice do `CLAUDE.md` ganha `motor3d.md`.

## Decidido pelo Lucas

- Abordagem A.
- Ordem dos projetos: motor → TV → Formação + Pesquisas.
- A reformulação visual é grande: o que não foi pedido na Trajetória sai (projetos 2 e 3).

## Minhas escolhas (corrigíveis)

- Pasta `src/motor3d/`; `criarBanner` mantido como fachada.
- `toon.ts` e `traco.ts` vão para o núcleo (a TV pode usar o traço ou `arte: 'nenhum'`).
- `Hora` vai para as fábricas, não para o `Contexto`.
- `acompanhar` por `Box3`, relativo ao canvas, sem recorte, `null` atrás da câmera; chave
  `motor3d.qualidade`.
- `Rig.ligar` recebe `rodando()`; um rig por motor, sem troca em vida.
- O `traco.ts` importava `PALCO` do banner (a hachura se prende ao meio do carro): vira o parâmetro
  `ancora` de `criarTraco`, que o motor recebe como `ancoraTraco` e o banner passa.
- `Componente.olhar?` sai do contrato genérico: o `RigOlhar` avisa por `aoMudarOlhar`, e o
  `criarBanner` repassa a quem tem `olhar`.
- **Imports atualizados, sem reexportação**: `Rodape.tsx`, `rodapeCena.ts`, `scene/creditos.ts` e
  `hud/Opcoes.tsx` passam a importar `arte`, `creditos` e `tipos` de `~/motor3d/`. Na tabela do
  `arquitetura.md`, `scene` e `hud` passam a conhecer `motor3d` (só os puros, e o `import()` do
  `rodapeCena.ts` como hoje).

## Deixado para quem constrói

- A ordem dos commits (sugestão: mover os puros → extrair o núcleo com `criarBanner` por cima → rig →
  `acompanhar`), e se `rigOlhar.ts` absorve funções de `camera.ts` ou só as importa.
- Como o `RigOlhar` avisa as peças (`Componente.olhar?` continua no contrato genérico, ou o
  `criarBanner` liga o `Cenario` ao rig por fora).
