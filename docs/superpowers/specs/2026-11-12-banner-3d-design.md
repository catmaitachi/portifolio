# Banner 3D: a parada no deserto (rodada 1)

Branch `nova-direcao`. O hero da versão nova do site.

## Contexto

A versão nova do portfólio (branch `nova-direcao`) vai abrir com um banner de hero em tela cheia. Ele é
uma cena 3D que conta uma história: o Lucas, numa viagem solo de carro, para na beira da estrada no
deserto do Arizona ao crepúsculo, com um posto aceso ao fundo. A estética é de jogo renderizado, num cel
shading leve no estilo de Your Name. O desempenho é requisito.

Hoje a versão nova tem só a `/abertura/`. O site atual usa um motor 2D em canvas que não serve de base:
ele pinta preto opaco e mede só a CPU. Esta rodada entrega a cena sem o personagem, que fica para a
rodada 2. Ela também deixa o motor pronto para entrar no site React, que será o resto da página.

## Por quê

A versão nova apresenta o Lucas por uma cena, e não por um texto. A estética de jogo em anime leve tem que
ser bonita e leve, porque é a primeira coisa que o visitante vê, também no celular. O carro é um modelo
real, e o Lucas quer poder trocá-lo por outros: Lexus IS300, Elantra N, Audi R8 e Ferrari F80.

## Objetivo (rodada 1)

- **Página e texto:**
  - `/banner/` mostra a cena em tela cheia, como o hero da versão nova.
  - O texto do hero (nome e cargo) vai cair **no céu, em cima à esquerda**. O enquadramento deixa essa
    área livre, mas o texto em si não entra nesta rodada.
- **A cena:**
  - O céu está no crepúsculo: laranja no horizonte, uma faixa rosa e lilás, azul em cima, e as primeiras
    estrelas.
  - O deserto tem montanhas no horizonte.
  - A **estrada passa no primeiro plano**, entre a câmera e o carro.
  - O carro está parado no acostamento oposto, ligado: faróis e lanternas acesos e uma vibração leve.
  - O posto, aceso, fica na beira da estrada, logo atrás do carro: bem perto, com só a borda entrando no
    quadro, à direita.
  - A câmera vê a lateral esquerda do carro (o lado do motorista), levemente de três quartos por trás.
- **É um momento parado.** As cores do céu, as luzes e o neon são um dado (`Hora`). Anoitecer depois é
  animar esse dado.
- **Três componentes independentes**, controlados pelo motor: céu, cenário e carro. O personagem é o
  quarto e entra na rodada 2.
- **O carro é intercambiável por contrato.** O primeiro é o Hyundai Elantra N 2024, escolhido pelo Lucas.
  A troca fica provada quando entrar um segundo carro.
- **O motor não conhece React.** Ele expõe `criarBanner(canvas, opções) → { destruir }`, para entrar
  depois numa ponte como o `SpaceCanvas`.

## Fora do escopo (rodada 1)

- **O personagem.** É a rodada 2, com spec própria (`2026-11-13-banner-personagem-design.md`): um VRM do
  VRoid com a pose assada no pipeline, sem MToon nem Mixamo. A âncora `encosto` já sai no contrato.
- **Anoitecer animado.** Existem duas horas paradas, `CREPUSCULO` e `NOITE` (`?hora=noite`: preto
  profundo, estrelado, com estrelas cadentes, pedida pelo Lucas). A passagem de uma para a outra não é animada.
- **O texto do hero e a ponte React.**
- **A troca de carro pelo visitante.** Nesta rodada só existe `?carro=`, para teste.
- **Efeitos:** som, grão de filme, sombras dinâmicas e passes de pós-processamento.
- **O site atual.** Nada muda em `index.html`, nem em `src/` fora de `src/banner/`.

## Anti-objetivos (falhou mesmo funcionando)

- A cena parece cartoon ou low-poly: cores chapadas, faixas duras de sombra, contorno grosso.
- A cena parece um jogo PBR genérico: sem a cor e a luz de anime (céu pintado, contraluz quente, traço fino).
- O carro parece colado: não pega a luz do céu e não tem sombra de contato.
- A cena aparece aos pedaços enquanto carrega.
- O celular engasga ou esquenta, ou a ventoinha do notebook dispara.
- Trocar de carro exige mexer no código da cena.
- O posto lê como uma marca real.
- O enquadramento põe o carro ou o posto na área reservada para o texto.

## Abordagens

1. **three.js puro num motor pequeno de componentes, numa página própria.** ← escolhida
   - Segue a `/abertura/` e a regra de que o motor não conhece React.
   - O ecossistema de que a rodada 2 precisa (`gltf-transform`) é de three; o `three-vrm` previsto aqui acabou não entrando.
   - O resto da versão nova será React e entra por uma ponte.
2. React Three Fiber + drei: soma o React por quadro e duas dependências, e exige um app React que ainda
   não existe.
3. Pré-renderizar no Blender: trocar de carro vira re-render, e a cena deixa de ser viva.
4. Babylon ou PlayCanvas: são mais pesados e ficam fora do ecossistema acima.

## Como (decidido)

### Onde mora
- **`src/banner/`** é o motor e os componentes. Só importa `three` e os addons dele.
- **`banner/index.html`** é a quarta entrada do Vite, com o redirect `/banner` → `/banner/` no
  `vercel.json`.
  - A página carrega `src/banner/pagina.ts` como módulo.
  - `three` entra por `import()` dinâmico, num chunk próprio.
- **Os modelos prontos** ficam em `src/banner/modelos/*.glb`, importados com `?url`, que dá o nome com
  hash.
- **Os contratos** ficam em `scripts/banner/contratos/<id>.json` e são versionados.
- **Os originais baixados** ficam em `assets-src/<id>/`, no `.gitignore`.
  - O Lucas baixa no formato **glTF** do Sketchfab, que exige login.
  - O `gltf-transform` não lê FBX nem `.blend`.

### Contrato dos modelos
- **O `contrato.json` tem:**
  - `id`, `tipo` (`carro` ou `cenario`), `origem`, `modo` (`fatias` ou `textura`);
  - `mapa`: `porMaterial` e `porMalha`, que vale mais;
  - `remover`, com nomes de malha;
  - `ajuste`, com `rotacao` em graus e `comprimento` em metros, tirado da ficha técnica;
  - `ancoras`, em metros, no espaço já ajustado;
  - `pintura`, `credito` (`titulo`, `autor`, `url`, `licenca`) e `orcamento` (`triangulos`, `bytes`,
    `primitivas`).
- **Fatias:**
  - Os carros têm `pintura`, `vidro`, `pneu`, `roda`, `cromo`, `escuro`, `farol` e `lanterna`.
  - `textura` mantém o mapa de cor original, para atlas como o das rodas do Elantra e o do posto.
    Vale por material, mesmo num carro em `fatias`.
  - `neon` usa o mapa como emissivo.
  - Mapas de normal, rugosidade e metal sempre saem.
- **O script `scripts/banner-modelos.mjs`** usa `@gltf-transform/core`, `functions` e `extensions`. Por
  contrato, ele:
  1. remove as malhas listadas;
  2. aplica o ajuste e leva a origem ao chão, no centro do entre-eixos;
  3. troca os materiais pelas fatias;
  4. faz `flatten`, tira os atributos que a fatia não usa e faz `join` por material.
     - Em `textura` e `neon` há **um material por textura de origem** (`textura_<n>`, `neon_<n>`), e
       nunca se juntam atlas diferentes.
     - O número de primitivas resultante é conferido contra `orcamento.primitivas`.
  5. `weld`, `simplify` só se passar do orçamento, e `prune`;
  6. **cria por último** os nós vazios `ancora_*` (ou chama `prune({ keepLeaves: true })`);
  7. grava `pintura` e `credito` em `extras`;
  8. comprime com `meshopt` e passa as texturas para WebP, com no máximo 1024 px.

  Um material ou uma malha sem mapa **falha o script**, listando os nomes.
- **Convenção do glTF:** frente em +Z, topo em +Y, lado esquerdo (motorista) em +X, em metros.
- **Âncoras do carro:** `encosto` (paralama dianteiro esquerdo), `farol_e`, `farol_d`, `lanterna_e` e
  `lanterna_d`.
- **Troca de carro:** é preciso um contrato, rodar `npm run banner:modelos` e uma linha em `CARROS`. O
  código da cena não muda.
- **Modelos desta rodada:**
  - [2024 Hyundai Elantra N](https://sketchfab.com/3d-models/2024-hyundai-elantra-n-4ba1b1b0eb844e318cc708ada1f2f51f):
    Ddiaz Design, 258k faces, 26 materiais. Sai sem interior nem motor, com a pintura, o vidro e as
    partes escuras em `fatias`, e as rodas, os acabamentos e as luzes com o mapa de origem.
    **A licença é CC BY-NC-SA 4.0, e não CC-BY**: uso não comercial, e o `.glb` modificado leva a mesma
    licença. É uma exceção à regra dos modelos, e publicar com ele é decisão do Lucas;
  - [Retro Gas Station](https://sketchfab.com/3d-models/retro-gas-station-55bdaaa124594639871ff1dfe63d155b):
    DEVIZENCE | ART, escolhido pelo Lucas, 338k faces e 70 materiais de cor chapada. Entra no modo `cor`
    (a cor de cada material vai para o vértice, e os emissivos viram `aceso`), sem o carro vermelho, sem a
    rua e sem a laje. **A licença é CC BY-NC 4.0**: uso não comercial, a mesma exceção do Elantra.

### Cena e componentes
- **Interface:** `Componente = { montar, atualizar?, redimensionar?, aplicarNivel?, descartar }`.
  - Nenhum componente importa outro.
  - O que é compartilhado mora em `tipos.ts`, `hora.ts`, `toon.ts`, `brilho.ts`, `regua.ts` e
    `camera.ts`.
- **Céu:**
  - Um `ShaderMaterial` num fundo, com:
    - gradiente vertical de 4 paradas;
    - clarão no horizonte à esquerda, para onde o carro aponta;
    - nuvens pintadas, com volume: miolo escuro e a borda acesa pelo sol baixo, achatadas e menores
      perto do horizonte, como num céu de verdade.
  - Inclui `colorspace_fragment`, para bater com o gradiente CSS.
  - O shader das nuvens é caro e elas não se mexem: são pintadas uma vez numa textura (azimute ×
    elevação), e o domo só a amostra.
  - As estrelas são `Points` com cintilação, em quantidade igual a `Ajustes.estrelas` × o total.
- **Cenário:**
  - O chão do deserto tem manchas, grão e pedrisco desenhados no shader.
  - As montanhas são três faixas de mesas, mais claras no pé, que se misturam com a cor do céu.
  - A estrada fica no primeiro plano: asfalto com grão, remendo, rachadura e tinta gasta no shader, que
    reflete o céu no ângulo rasante.
  - Arbustos e cactos são de primitivas, em `InstancedMesh`, com o material que pega a luz do céu.
  - O posto vem do pipeline. O neon tem sprites de brilho, e a luz dele no chão é uma mancha aditiva.
- **Carro:**
  - Lê o contrato do `.glb`.
  - Tem contorno por casco invertido. A espessura é no **espaço de vista**, com normais suavizadas, e não
    escala com a quantização do meshopt.
  - A sombra de contato é uma mancha escura.
  - Os fachos são cones aditivos, e os brilhos ficam nas âncoras.
  - A vibração do motor é um tremor de no máximo 2 mm.
- **Luz e materiais (direção de Your Name, pedida pelo Lucas depois de ver o toon):** o cenário e a luz
  são realistas, e o que fica de anime é a cor, o contraluz quente e um traço fino.
  - O motor gera um **mapa de ambiente** do céu da `Hora` (o gradiente, o clarão e o chão por baixo),
    uma vez, na subida. É o que os materiais refletem.
  - Os modelos usam `MeshStandardMaterial`, com rugosidade e metal por fatia (a pintura é lisa, o vidro é
    quase um espelho, o pneu é fosco), mais uma borda quente por `onBeforeCompile` (fresnel na cor do
    clarão).
  - As luzes são 1 `DirectionalLight` quente, vinda do clarão, e 1 `AmbientLight` fraca.
  - O contorno do carro fica, fino, só na pintura e no vidro.
  - A sombra longa do carro é uma mancha, e não shadow map.
  - Continuam de fora: luz pontual, shadow map e pós-processamento. O toon de 3 faixas saiu.
- **A `Hora`** tem as paradas do céu, o clarão, as estrelas, a luz, a ambiente, o neon, os faróis e o
  contorno.
  - `CREPUSCULO` é amostrado das referências, em `docs/superpowers/refs/banner/`.
  - `gradienteCss(hora)` dá o fundo da página e o fallback.

### Câmera
- **Dois enquadramentos**, `PAISAGEM` (proporção ≥ 16/9) e `RETRATO` (≤ 9/16), interpolados pelo log da
  proporção.
  - Na paisagem, o carro fica no centro, nos 45% de baixo. O posto, de perto, sobe além disso, mas só
    na borda direita. O canto de cima à esquerda (45% da largura × 40% da altura) fica livre para o texto.
  - No retrato, o carro fica no centro e os 40% de cima ficam livres. O posto não cabe nessa largura.
  - Os números saem de um esboço com caixas, aprovado pelo Lucas.
- **Parallax:**
  - É **só translação**: a posição e o alvo andam juntos, e a orientação não muda.
  - Vai até 0,12 m em x e 0,06 m em y, com suavização exponencial (τ = 0,25 s).
  - Só com `(pointer: fine)` e sem movimento reduzido.

### Desempenho
- **Orçamento:**
  - no máximo 50 draw calls (o carro tem até 8 fatias, mais o contorno);
  - no máximo 250k triângulos;
  - no máximo 3 MB de modelos (carro até 1,5 MB, posto até 1 MB).
  - O chunk JS do banner é medido e anotado.
- **Compressão:** meshopt e WebP. Sem Draco e sem KTX2.
- **Régua** (corta densidade, depois resolução, depois fps):

  | Nível | `dprMax` | `escala` | `estrelas` | `contorno` | `fps` |
  |---|---|---|---|---|---|
  | `alto` | 2 | 1 | 1 | sim | 60 |
  | `medio` | 1,5 | 1 | 0,5 | sim | 60 |
  | `baixo` | 1 | 0,85 | 0,5 | não | 30 |

  - O DPR aplicado é `min(devicePixelRatio, dprMax) × escala`.
  - **Mede o atraso dos quadros:**
    - Uma janela é 1 s de quadros, e ela está atrasada quando o intervalo médio passa de 1,35 × o alvo.
    - Desce um nível depois de 3 janelas atrasadas seguidas.
    - Sobe um nível depois de `espera` segundos estáveis. A `espera` começa em 20 s e dobra a cada queda,
      até 160 s.
    - Ignora as janelas com um intervalo acima de 250 ms (a volta de uma aba oculta).
    - **Detecta o navegador preso a 30 por uma sondagem**, e não pela régua.
      - Durante o carregamento, conta 24 `rAF` sem desenhar nada. Se a mediana ficar entre 31 e 36 ms, a
        régua passa a usar 30 como alvo.
      - O motivo: 33 ms regulares no meio da cena também é o que acontece com uma cena pesada que perde
        um vsync, e essa precisa descer.
    - **Limita a 60 em telas de 120 Hz**, pulando vsync.
  - O nível começa no salvo, ou em `medio`, e é guardado em `localStorage` (`banner.qualidade`, em
    try/catch).
- **Pausa:** com `visibilitychange` e com `IntersectionObserver`.
- **Shaders:** `renderer.compileAsync` antes do primeiro quadro.
- **Entrada:**
  - O fundo da página é o `gradienteCss(CREPUSCULO)`.
  - O canvas entra de opacidade 0 para 1 quando tudo carregou e compilou, e só depois de um quadro
    completo ter sido desenhado com ele ainda oculto. Esse quadro sobe as texturas e as geometrias para
    a GPU.
  - **Qualquer falha** (sem WebGL, contexto perdido, modelo que não carrega) deixa o gradiente na tela e
    registra no console.
- **Movimento reduzido:** um quadro parado, que só redesenha no `resize`.
- **`?debug`:** mostra um painel com calls, triângulos, nível e fps, mais marcadores nas âncoras, e expõe
  `window.__banner.info()`.

### Acessibilidade e créditos
- O canvas tem `role="img"` e `aria-label` (pt).
- Os créditos CC-BY ficam visíveis num rodapé discreto: título, autor, link, licença e "modificado". O
  texto vem de `extras.credito`.

### Dependências
- `three`.
- Em desenvolvimento: `@types/three`, `@gltf-transform/core`, `@gltf-transform/functions`,
  `@gltf-transform/extensions`, `meshoptimizer` e `sharp`.
- O `security-audit` roda antes do PR.

### Documentação
- **`.claude/rules/banner.md`** (`paths: src/banner/**, banner/**, scripts/banner*`). Guarda o contrato, a
  régua, o orçamento e a exceção à paleta monocromática: a versão nova tem direção própria, como a
  assinatura.
- **`arquitetura.md` e a tabela do `CLAUDE.md`** ganham a linha nova.

## Decisões minhas (para o Lucas conferir)

- **Clarão à esquerda e carro apontando para ele.** Você dirige rumo ao pôr do sol, e o posto ficou para
  trás, à direita.
- **A estrada no primeiro plano**, com o carro no acostamento oposto. Para a câmera ver o lado do
  motorista, numa estrada americana, a estrada tem que passar entre os dois. O tracejado no chão, como na
  referência 2, também ajuda a composição.
- **A cor do carro é branco gelo, com os frisos em azul vivo** (o grafite foi testado em 13/11/2026 e recusado). O posto tem a fachada em branco desgastado, as coberturas em azul, as bombas vermelhas, as luzes em branco quente e o LED em branco forte (a paleta da Shell foi testada e recusada).
- **O parallax é só no desktop.**
- **Sem grão e sem pós-processamento** nesta rodada.
- **O posto leva a cor de cada material para o vértice**, porque são 70 materiais chapados: viram duas
  primitivas, a sólida e a acesa.

## Deixado para quem constrói

- A amostragem exata da paleta.
- Os números dos enquadramentos, a partir do esboço.
- A técnica das nuvens.
- As coordenadas das âncoras, conferidas com os marcadores do `?debug`.
- A amplitude e a frequência da vibração.

## Pronto quando

- **Composição:** `/banner/` em 1440×900 e em 390×844 aprovado pelo Lucas ao lado das referências, com a
  área do texto livre.
- **Troca:** um segundo id em `?carro=` troca o carro sem mudar o código da cena, e os brilhos caem nos
  faróis. Com um carro só, o que está provado é que um id desconhecido cai no padrão.
- **Orçamento:** no `?debug`, no máximo 50 calls e 250k triângulos. Os modelos somam no máximo 3 MB, e o
  tamanho do chunk fica anotado.
- **Velocidade:**
  - 60 fps no notebook do Lucas, no nível `alto`.
  - No celular dele não engasga, e a régua se acomoda.
  - Com a aba oculta, a CPU fica perto de 0.
- **Casos de borda:** com movimento reduzido, o quadro fica parado. Sem WebGL, aparece o gradiente.
- **Comandos:** `npm run build`, `npm run lint` e `npm run check:banner` passam.
- **Créditos** visíveis.

