# O deserto com modelos: plano de implementação

> **Para quem executa:** usar superpowers:executing-plans (recomendado: Native) ou
> superpowers:subagent-driven-development. Passos com checkbox (`- [ ]`).

**Goal:** trocar os saguaros e as moitas de perto, feitos em código, por modelos do Sketchfab (3 plantas,
2 pedras, 1 cacto barril e o crânio), dentro do orçamento, nos dois modos (realista e traço).

**Architecture:** um contrato por peça leva cada modelo pelo pipeline de hoje a um `.glb`. Um módulo puro
(`deserto.ts`) diz quantas cópias de cada peça entram e onde; o `Cenario` carrega os `.glb` e espalha
cada peça por `InstancedMesh`. As moitas de código ficam só ao longe.

**Tech Stack:** gltf-transform 4.5 (`metalRough`, `simplifyPrimitive`), three r187 (`InstancedMesh`),
esbuild + `node:assert` no `check:banner`.

**Spec:** `docs/superpowers/specs/2026-11-17-banner-deserto-design.md`

## Global Constraints
- Teto: **250 mil triângulos e 50 draw calls de produção**, nos dois modos (`?debug` soma 4 calls).
- Os `.glb` novos somam no máximo **1 MB**.
- `src/banner/` só importa `three`; nenhum componente importa outro; as peças são do `Cenario`.
- O pipeline e o contrato não mudam de forma (só ganham a conversão specular-glossiness → metal-rough).
- Originais em `assets-src/<pacote>/`, fora do git, extraídos de `~/Downloads/*.zip`.
- `?arte=nenhum` mostra as texturas dos modelos; o traço mostra o cinza da luz pura, **com o recorte
  das folhas**.
- Um crédito por pacote no rodapé.

## Review Focus
1. Folha `MASK` virando quadrado no traço (a luz pura zera o mapa) → teste de `materialAnime` com
   `recorte` na Task 4, e olhar de perto na Task 6.
2. Peça plantada na pista, no pátio do posto ou colada no carro → testes de `espalhar` na Task 3.
3. Créditos repetidos no rodapé (vários `.glb` do mesmo pacote) → olhar o rodapé na Task 5 (5 linhas).
4. Triângulos acima do teto no realista (onde estão os cascos de contorno) → teste do orçamento na
   Task 3 e medida nos dois modos na Task 6.
5. Um contrato isolando a peça errada (o `remover` leva o que pende do nó) → a contagem de triângulos
   de cada `.glb` bate com a peça escolhida (Task 2).

---

### Task 1: o pipeline converte specular-glossiness

**Files:** Modify `scripts/banner-modelos.mjs` (início de `processar`); Test `scripts/check-banner.mjs`
(seção `pipeline`)

**Interfaces — Produces:** `processar` aceita um original com `KHR_materials_pbrSpecularGlossiness` e
lê a textura difusa como cor de base.

- [ ] **Step 1: teste que falha** — `processar: um material specular-glossiness vira textura com o mapa
  difuso`: um `Document` sintético com um triângulo, material com a extensão
  `KHRMaterialsPBRSpecularGlossiness` e `diffuseTexture` (PNG 1×1), contrato
  `{ modo: 'textura', mapa: { porMaterial: { <nome>: 'textura' } }, ajuste: { comprimento: 1 }, ... }`.
  Depois de `processar`, o material `textura_0` tem `getBaseColorTexture() !== null` e nenhum material
  usa mais a extensão.
- [ ] **Step 2:** `npm run check:banner` → FAIL.
- [ ] **Step 3:** no começo de `processar`, se o documento usa a extensão, `await doc.transform(metalRough())`
  (de `@gltf-transform/functions`).
- [ ] **Step 4:** `npm run check:banner` → PASS.
- [ ] **Step 5:** commit `feat(banner): o pipeline lê material specular-glossiness`.

### Task 2: os sete contratos e os `.glb`

**Files:** Create `scripts/banner/contratos/{planta-agave,planta-cholla,planta-creosote,pedra-grande,pedra-media,cacto-barril,cranio}.json`
e os `.glb` em `src/banner/modelos/`; extrair os zips para `assets-src/{pedras,plantas,desert}/`

**Interfaces — Produces:** os ids acima (usados nas Tasks 3 e 5).

- [ ] **Step 1:** extrair `desert__rocks__stones__pack.zip` → `assets-src/pedras/`, `desert_shrubs.zip` →
  `assets-src/plantas/`, `desert.zip` → `assets-src/desert/`.
- [ ] **Step 2:** escrever os contratos (`tipo: "cenario"`, `modo: "textura"`, `credito` do `license.txt`
  de cada pacote; a licença dos arbustos é `"Sketchfab Standard"`). A peça é isolada com `remover`
  **pelos materiais e nós dos outros**, nunca por um ancestral:
  | id | peça (o que fica) | `ajuste.comprimento` inicial | `orcamento.triangulos` |
  |---|---|---|---|
  | `planta-agave` | material `agave_2Mat` | 1,0 | 2 400 (não simplifica) |
  | `planta-cholla` | material `cholla_01_9Mat` | 1,2 | 1 700 |
  | `planta-creosote` | material `creosote_branch_02_7Mat` | 1,6 | 1 700 |
  | `pedra-grande` | material `Big_rock_3` | 2,2 | 600 |
  | `pedra-media` | nó `Cube.014_Midle_rock_3_0` | 0,9 | 400 |
  | `cacto-barril` | um nó do material `material` (`Object_5`) | 0,9 | 1 200 |
  | `cranio` | material `material_1` | 0,7 | 2 500 |
  `orcamento.bytes` 200 000 cada; `primitivas` 1.
- [ ] **Step 3:** `npm run banner:modelos` → um `✓` por contrato, com os triângulos ≤ ao orçamento e as
  folhas sem simplificar (triângulos de saída = de entrada).
- [ ] **Step 4:** `npm run check:banner` → PASS (a seção `modelos` já lê todo contrato e todo `.glb`).
- [ ] **Step 5:** commit `feat(banner): os modelos do deserto pelo pipeline`.

### Task 3: onde cada peça entra (`deserto.ts`, puro)

**Files:** Create `src/banner/deserto.ts`, `src/banner/pecas.ts`; Modify `src/banner/cenario.ts`
(`noPatio` passa para `deserto.ts`); Test `scripts/check-banner.mjs` (seção `deserto`)

**Interfaces — Produces:**
- `export type IdPeca = 'planta-agave' | 'planta-cholla' | 'planta-creosote' | 'pedra-grande' | 'pedra-media' | 'cacto-barril' | 'cranio'`
- `export const PECAS: Record<IdPeca, { copias: number; perto: number; longe: number; triangulos: number }>`
  (distância ao carro, em metros, em que a peça pode cair; `triangulos` = o orçamento do contrato)
- `export const ORCAMENTO_DESERTO: number` — os triângulos que as peças podem ocupar na cena
- `export const PERTO = 40` — até onde vão os modelos; as moitas de código ficam além
- `export function noPatio(x: number, z: number): boolean`
- `export function espalhar(id: IdPeca, acaso: () => number): { x: number; z: number; escala: number; giro: number }[]`
- `pecas.ts`: `export const PECAS_URL: Record<IdPeca, string>` (como `carros.ts`)

- [ ] **Step 1: testes que falham:**
  - `espalhar` devolve `PECAS[id].copias` posições, todas fora da pista (`z < PALCO.estrada.longe`),
    fora do pátio (`!noPatio`) e a mais de 3,5 m do carro;
  - plantas e pedras ficam a no máximo `PERTO` do carro; o crânio é 1 cópia;
  - `Σ copias × triangulos ≤ ORCAMENTO_DESERTO`, e `ORCAMENTO_DESERTO ≤ 21 000`;
  - os ids de `PECAS` são os contratos de `scripts/banner/contratos/` (nenhum a mais, nenhum a menos).
- [ ] **Step 2:** `npm run check:banner` → FAIL.
- [ ] **Step 3:** implementar; o crânio fica no acostamento do lado do carro, à frente dele e fora da
  silhueta dele na tela (`perto: 5, longe: 8`). Valores iniciais de `copias`: plantas 3 cada, pedras 4 e
  3, cacto 6, crânio 1 (ajustar na Task 6, com o teste do orçamento valendo).
- [ ] **Step 4:** `npm run check:banner && npm run lint` → PASS.
- [ ] **Step 5:** commit `feat(banner): onde cada peça do deserto entra`.

### Task 4: o recorte das folhas no traço (`toon.ts`)

**Files:** Modify `src/banner/toon.ts`; Test `scripts/check-banner.mjs` (seção `marcas`)

**Interfaces — Produces:** `materialAnime({ ..., recorte?: number })` — com `arte` e `recorte` (o
`alphaTest`), o mapa fica, a cor de base é `CINZA_ARTE`, e o `map_fragment` só lê o alfa do mapa.

- [ ] **Step 1: teste que falha:** `materialAnime({ borda, arte: true, mapa: tex, recorte: 0.5 })` →
  `map === tex`, `alphaTest === 0.5`, cor `8c8c8c`, e o `onBeforeCompile` troca `#include <map_fragment>`
  por uma linha que multiplica só `diffuseColor.a`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npm run check:banner && npm run lint` → PASS.
- [ ] **Step 5:** commit `feat(banner): as folhas mantêm o recorte no traço`.

### Task 5: o `Cenario` com as peças

**Files:** Modify `src/banner/cenario.ts`, `src/banner/pagina.ts`

**Interfaces — Consumes:** `PECAS`, `PERTO`, `espalhar`, `noPatio` (Task 3), `PECAS_URL`,
`materialAnime({ recorte })` (Task 4).
`Cenario(urlPosto: string, pecas: Record<IdPeca, string>)`.

- [ ] **Step 1:** saem os saguaros de código; as moitas de código ficam só além de `PERTO` (e caem para
  ~80, para caber no orçamento).
- [ ] **Step 2:** cada peça: carrega o `.glb` (em paralelo com o posto), `ctx.creditar(extras)`, um
  `materialAnime({ mapa, rugosidade, borda, arte, recorte: alphaMode === 'MASK' ? alphaTest : undefined })`,
  e uma `InstancedMesh` com as posições de `espalhar(id, semeado(...))`.
- [ ] **Step 3:** `pagina.ts` passa `PECAS_URL` e ignora o crédito repetido (mesma URL).
- [ ] **Step 4:** verificar no navegador (`?arte=nenhum` e `?arte=luz`): as peças aparecem, as folhas
  recortadas nos dois modos, o rodapé com 5 linhas (posto, carro, pedras, plantas, deserto).
- [ ] **Step 5:** commit `feat(banner): o deserto com as plantas, as pedras, os cactos e o crânio`.

### Task 6: medir, afinar e documentar

**Files:** Modify `src/banner/deserto.ts` (cópias, escalas), `.claude/rules/banner.md`

- [ ] **Step 1:** medir com `?debug` nos dois modos: calls ≤ 54 (50 + 4 do debug), triângulos ≤ 250 mil,
  60 fps; os `.glb` novos somam ≤ 1 MB. Afinar `copias` e escalas até caber (o teste do orçamento
  continua valendo).
- [ ] **Step 2:** conferir de perto: folhas recortadas no traço, o crânio legível e fora da silhueta do
  carro, nada na pista ou no pátio.
- [ ] **Step 3:** `banner.md`: a seção do deserto (as peças, o orçamento medido, o recorte), o crédito
  dos três pacotes na tabela de licenças, e a licença Sketchfab Standard nas *Pendências*.
- [ ] **Step 4:** `npm run check:banner && npm run lint && npm run build` → PASS; commit
  `docs(banner): o deserto com modelos, medido`.
