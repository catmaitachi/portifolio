# Banner 3D: o filtro de traço (arte em preto e branco)

## Contexto

O banner (`/banner/`, `src/banner/`) é hoje uma cena realista "Your Name": céu de crepúsculo colorido,
posto com cor por vértice, Elantra branco com frisos azuis. O Lucas quer que a arte seja **única e dele**,
na mesma linguagem do site: **preto profundo `#000` e só traços brancos `#FFF`** (paleta monocromática,
linhas de 1px). A cor vira exceção rara e escolhida: o azul vivo dos frisos sob o carro (com reflexo no
asfalto), as luzes do carro e do posto, e as estrelas. Ele pediu ideias de hachura; a escolhida para
testar é "a luz vira linha" (gravura invertida), com um pouco de hachura nas sombras.

Decidido na conversa (17/11/2026):
- abordagem **A**: pós-processamento com **máscara por objeto** (não por cor);
- céu: **nuvens em traço** (linhas horizontais de gravura), céu preto, estrelas por cima;
- azul: **os frisos `detalhe` (`#1463ff`) + um reflexo azul no asfalto** sob o carro (sem underglow);
- **2 ou 3 variantes atrás de `?arte=`** para ele comparar antes de fixar;
- o plano passa pela revisão do Codex antes de executar.

## Design

### Metas
- A cena inteira sai em `#000` com traço branco: carro, posto, cactos, arbustos, montanhas, estrada.
- Traço fino de espessura constante na tela (1px; 2px em `dpr` ≥ 2), de três fontes: aresta de
  **profundidade** (silhueta), de **normal** (quina) e de **claridade** (o que é pintado: faixas da
  estrada, janelas e frisos do posto).
- **Hachura como luz**: onde a cena é clara (facho do farol, mancha de luz no chão, luz do posto,
  lataria iluminada) aparecem linhas brancas, mais densas quanto mais claro, em 3–4 camadas discretas
  (0°, 45°, −45°), como gravura. Um pouco de hachura cruzada fraca marca as sombras (variante).
- **A hachura não nada**: o padrão acompanha o parallax (ver *Como funciona*, 4).
- **Exceções de cor**, marcadas por objeto e compostas por cima do preto e branco, com halo curto:
  frisos `detalhe` (azul), `farol`, `lanterna`, o `aceso` do posto (neon/LED), as estrelas, e uma
  mancha azul nova no asfalto sob o carro (o reflexo dos frisos).
- O céu: preto; as nuvens viram linhas horizontais de gravura, desenhadas no próprio domo (ele sabe a
  elevação, então o papel do céu já é preso ao mundo). `?hora=noite` = só estrelas.
- O fundo da página e a "continuação do asfalto" viram `#000` com o filtro ligado.

### Não-metas
- Trocar modelos, câmera, enquadramento ou palco (aprovados em seis voltas; não mexer).
- Grão, vinheta, VHS, desfoque, correção de cor (o filtro retrô foi recusado duas vezes).
- Animar a hachura (ela é estática; a cena continua com o que já se mexe).

### Anti-metas (falhou mesmo funcionando)
- O preto virar cinza: luminância média do quadro acima de ~3% (o site mede 0,09% no fundo).
- A hachura cintilar ou nadar com o parallax, ou virar moiré na fumaça e nas nuvens.
- O azul das coberturas do posto, ou qualquer luz forte que não esteja na lista, acender em cor.
- Passar de 50 draw calls ou cair de 60 fps em tela retina no nível médio.

### Restrições
- `src/banner/` só importa `three` (não pode importar `src/engine`; a estrela "núcleo + halo" do site
  é copiada como ideia, não como import). Nenhum componente importa outro.
- Reaproveitar o esqueleto do filtro retrô (`git show 1824661:src/banner/filtro.ts`): alvo com
  `DepthTexture`, `samples: 4`, **`colorSpace = SRGBColorSpace` + `internalFormat = 'RGBA8'` +
  `isXRRenderTarget`** (as duas armadilhas documentadas no `banner.md`), passes de tela cheia com um
  `quadro` e uma `OrthographicCamera`, `renderer.info.autoReset = false` para a conta de calls.
- Régua: no nível **baixo** a hachura cai e fica só o traço + exceções. Movimento reduzido: nada muda
  (o filtro é estático).
- Toda falha continua deixando o gradiente/fundo e um `console.warn` (contrato de `index.ts`).

### Abordagens consideradas
- **A. Pós com máscara por objeto (escolhida).** Uma passada da cena numa textura; as exceções marcam
  a si mesmas no **canal alfa** da própria cena (sem segundo desenho). Passes: halo (só das exceções)
  e composição final. ~3 calls a mais. Exceções escolhidas por nome.
- **B. Pós com máscara por cor.** Mais simples, mas o azul das coberturas do posto e qualquer luz forte
  viram exceção; sem controle. Recusada.
- **C. Cada material em traço, sem pós.** Casco invertido em tudo estoura os triângulos (já medido), e
  terreno/montanhas ficam sem traço. Descartada.

### Como funciona (decidido)
0. **Luz pura** (decisão do Lucas): com o filtro ligado, todo material que não é exceção troca a cor
   de base por um **cinza neutro único** (mapa e cor por vértice desligados; emissivo mantido). A
   claridade da cena passa a ser só a luz: o facho no chão, o lado iluminado do carro e do posto.
   Consequência aceita: detalhe pintado (cor por vértice do posto, textura) some; fica o de geometria.
   Os materiais saem de `materialAnime` (`toon.ts`), que ganha esse modo; os `ShaderMaterial` próprios
   (chão, estrada, montanhas em `cenario.ts`) recebem o mesmo cinza por uniform.
1. **Marcação no alfa** (`toon.ts`, helpers `excecao()` e `preservaAlfa()`), alvo limpo com alfa 1:
   - **exceção opaca** (`detalhe`, `farol`, `lanterna`, `aceso`): grava alfa 0 por `onBeforeCompile`
     **depois** do `opaque_fragment` (o `#define OPAQUE` força 1 antes disso);
   - **exceção transparente/aditiva** (estrelas, mancha azul): `CustomBlending` com os fatores de cor
     refeitos à mão e alfa `src ZERO, dst ONE_MINUS_SRC_ALPHA` (máscara proporcional, sem marcar o
     quad inteiro);
   - **todo transparente que não é exceção** (`facho`, `brilho`, `mancha` de farol, fumaça, poeira):
     `CustomBlending` com alfa `src ZERO, dst ONE`, para **não apagar a máscara** do que está atrás
     (o facho nasce em cima do farol e é desenhado depois).
   - Verificado pelo revisor no three r187: o MSAA dá a média do alfa (limiar 0,5 funciona) e o domo
     não grava profundidade.
2. **Passe de halo**: lê a cena e guarda `cor × (1 − alfa)`, **peso contínuo, sem limiar**, num alvo
   a 1/8 com mipmaps (o `passeHalo` do retrô, trocando o limiar de claridade pela máscara). É por ele
   que as exceções translúcidas (a mancha azul, o halo das estrelas) chegam à tela; o corte duro do
   passe final é só para as opacas. *(revisão do Codex: o `mix` sobre a cor já misturada daria a²)*
3. **Passe final** (na tela), por pixel, com `m = 1 − alfa`:
   - profundidade = 1 (céu **ou** transparente na frente do céu): a **claridade** do que foi desenhado
     (o domo já é preto e branco; a fumaça na frente do céu sai cinza, sem cor);
   - geometria: `bw = max(traço, hachura(claridade))`, branco puro sobre `#000`;
   - `saida = mix(bw, corDaCena, step(0.5, m))` + o halo das exceções (três escalas de mip, como no
     retrô): o núcleo opaco passa em cor, o translúcido só pelo halo.
4. **A hachura tem densidade constante na tela** (linha de 1px, espaçamento fixo em pixels, sem moiré),
   e o padrão **anda junto com o parallax**: o deslocamento é a projeção na tela de um ponto fixo do
   palco (o meio do carro). **É uma aproximação declarada**: em perspectiva o que está longe do carro
   (asfalto de cá, posto) ainda escorrega um pouco, mas o parallax é só translação de até 12 cm; a
   Task 7 confere nos dois enquadramentos e, se aparecer, a troca é reprojetar pela profundidade.
   *(decisão minha, revista pelo Codex; a "fase pela posição de mundo" dava moiré no asfalto)*
5. **A mancha azul** sob o carro é aditiva, marcada como exceção com cobertura no alfa: chega à tela
   pelo halo, já borrada como um reflexo. Debaixo do carro o asfalto está na sombra (quase preto), então
   o que vaza dele no halo é desprezível. *(decisão minha)*
6. **Céu** (`ceu.ts`): com o filtro ligado, o domo troca o gradiente por preto e as nuvens por linhas
   horizontais (espaçamento por elevação, espessura pela claridade da nuvem na textura já pintada).
   Estrelas com a força da noite nas duas horas, núcleo + halo.
7. **Página** (`pagina.ts`): `?arte=` escolhe a variante; com o filtro ligado, o `body` é `#000` desde
   o começo, e é isso que fica se a cena falhar. *(decisão minha: o gradiente não existe mais nessa
   linguagem)*
### Variantes (`?arte=`)
- `luz` — a luz vira linha; sombras pretas lisas. **(padrão durante a comparação)**
- `sombra` — `luz` + hachura cruzada fraca nas sombras.
- `traco` — só traço e exceções, sem hachura.
- `nenhum` — a cena de hoje, sem filtro (para comparar).
Depois que o Lucas escolher, as variantes perdedoras saem do código (fica um caminho só + `nenhum`?
— decidir com ele na hora).

### Deixado ao construtor
- Limiares do Sobel e pesos das três fontes de aresta; espaçamento e espessura das linhas da hachura.
- A forma e o tamanho da mancha azul (reaproveitar `mancha()` de `brilho.ts`).
