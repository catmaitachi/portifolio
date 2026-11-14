# O filtro retrô (design)

Pedido do Lucas em 13/11/2026, para dar personalidade à versão nova do site (branch `nova-direcao`),
começando pelo `/banner/`: cores fortes com leve blur, granulado sutil, desfoque no que é secundário e
as marcas de VHS na tela (play em cima à esquerda, a hora em cima à direita). É para soar como fita de
viagem, não como defeito. Plano em `docs/superpowers/plans/2026-11-13-filtro-retro.md`.

## O que as referências medem (`docs/superpowers/refs/filtro/`)

| Referência | Grão (claridade) | Cantos / centro | Preto mais escuro | Branco mais claro |
|---|---|---|---|---|
| silhueta | 1,4% | 53% | 11% | 62% |
| janela | 2,2% | 10% | 7% | 88% |
| neve | 2,6% | sem vinheta | 9% | 51% |
| carro | 3,5% | 18% | 8% | 68% |

O grão é quase só de claridade (o de cor fica em 0,3 a 0,4%), com uns 2 px numa imagem de 736 px (3 a
4 px em 1440). O preto nunca chega a zero e o branco nunca chega ao topo. Sombras quase neutras,
meios-tons azul e violeta, luzes rosa e laranja. Nenhuma tem borda dura.

## Decisões

- **Dose inicial abaixo da ponta fraca**: grão de 0,7% (1,5% ficou intenso demais em movimento), cantos a 60% do centro, preto levantado a
  6%. Tudo regulável pela URL, de 0 a 2 vezes a dose: `?grao=`, `?vinheta=`, `?veu=`, `?foco=`, `?halo=`,
  `?cor=`; `?filtro=0` desliga tudo.
- **Nítido no banner:** o carro, o personagem e a primeira bomba (de 11 a 24 m da câmera). Desfocam as
  mesas, as moitas distantes e o asfalto perto da câmera. O céu não desfoca: as estrelas são pontos de
  1 px e sumiriam.
- **O contador mostra a hora real** (`19:42:07`), escolha do Lucas. `▶ PLAY` fixo, sem piscar.
- **Só o `/banner/`** agora. A `/abertura/` fica de fora: um VHS leve já foi recusado na assinatura.
- **O site atual não muda.**
- **`<luuspz-vhs>`:** o `CLAUDE.md` do Lucas cita um componente com esse nome, sem arquivo nem
  histórico. A pergunta ficou sem resposta, então a camada de cima nasce na página do banner e não toca
  em `public/vhs/`. Decisão minha, reversível: é mover um bloco de HTML e um módulo.

## Abordagens

1. **Duas camadas (escolhida).** Dentro da cena, o que depende de distância e de luz: foco, halo e cor,
   em até três passes de shader escritos à mão. Por cima da página, o que vale também para HTML: véu,
   grão, vinheta e marcas, em CSS. No nível baixo, com WebGL perdido ou com a cena parada, a camada de
   cima continua dando o ar de fita.
2. **Tudo no shader.** O grão ficaria exato, mas o filtro sumiria junto com a cena e não cobriria o
   HTML das próximas páginas. Recusada.
3. **Biblioteca `postprocessing`.** Resolve os passes, e traz uma dependência para o que são três
   shaders pequenos; o chunk do `three` já tem 663 kB. Recusada.

## Dentro da cena (`src/banner/filtro.ts`)

A cena é desenhada numa textura de 8 bits, com profundidade, antisserrilhado e mipmaps, e seguem três
passes de tela cheia:

1. **mole:** a cena em um quarto da resolução, borrada (13 amostras). Cada amostra pesa pelo quanto
   está fora de foco, para o carro nítido não vazar no fundo borrado.
2. **halo:** só o que passa de um limiar de claridade, em 1/16 da resolução, lido dos mipmaps.
3. **composição, na tela:** mistura a cena nítida com a mole conforme a profundidade (o céu fica
   fora), soma o halo tingido de laranja, e aplica a cor: mais saturação, sombra puxada para o
   azul-violeta e luz para o quente.

**A textura guarda a cor já em sRGB, como a tela.** Numa textura comum o three grava em linear, e
aí os sprites aditivos e transparentes (fachos, brilhos, fumaça, sombras) se somariam em outro espaço:
toda a dose de luz já aprovada mudaria. A textura leva a marca que o three usa para alvos de XR
(`isXRRenderTarget`), que no caminho WebGL só faz duas coisas: os shaders gravam em sRGB e o formato
fica `RGBA8`. Os programas são os mesmos da tela, então nada recompila. De quebra, não depende de
extensão de textura flutuante.

**A profundidade é a do eixo da câmera** (`FOCO`, em `camera.ts`). O céu não escreve profundidade e
fica nítido. Fachos, fumaça e brilhos também não escrevem: herdam o foco do que está atrás deles.
É uma aproximação aceita; ligar `depthWrite` neles criaria recortes.

A régua decide: **alto e médio** rodam os três passes (o médio já desenha em menos pixels); **baixo**
não roda nenhum, e a cena vai direto para a tela, como hoje. Com as três doses de cena zeradas, também.

O contador de draw calls passa a somar os passes (`renderer.info.autoReset = false`, zerado por quadro).

## Por cima da página (`src/banner/fita.ts`, `banner/index.html`)

Um bloco `#fita`, `aria-hidden`, fixo sobre tudo, sem capturar clique:

- **véu:** uma cor chapada translúcida, que levanta o preto e abaixa o branco;
- **grão:** um ladrilho de ruído gerado uma vez num canvas pequeno, com pontos pretos e brancos de
  alfa baixo (sem `mix-blend-mode`), numa camada maior que a tela que se desloca por `transform`, em
  passos, 4 vezes por segundo (a 12 ele fervia): só composição, sem repintura;
- **vinheta:** um `radial-gradient`;
- **marcas:** `▶ PLAY` e a hora, em IBM Plex Mono 500 (a fonte do site, do Google Fonts), brancas com
  sombra escura. A VT323, de pixel, foi a primeira tentativa e o Lucas recusou; ele escolheu esta entre
  cinco (`docs/superpowers/refs/banner/esboco/fontes-vhs.jpg`).

Com movimento reduzido o grão fica parado e a hora mostra só `19:42`, que muda uma vez por minuto.

## Orçamento

Hoje uns 40 draw calls sem `?debug` (a medir de novo); o personagem leva a 47; os três passes fecham em **50 de 50**. Sem
folga: o próximo que precisar de draw call corta em outro lugar. Triângulos: +3 (um por passe).
60 fps no nível alto; se a máquina não segurar, a régua já desce para o médio, que perde o foco.

## Acessibilidade

- as marcas são decoração: `aria-hidden`, e o `aria-label` do canvas não muda;
- nada pisca: o grão varia 0,7% de claridade (1,4% na dose 2), longe dos 10% que a WCAG 2.3.1 conta
  como flash, e o play é fixo;
- os créditos do rodapé continuam legíveis sobre a cena com véu (conferir contraste).

## O que estou supondo

- "O site" é a versão nova, e não o site atual.
- A marca de XR na textura se comporta como li no código do three r187; confiro comparando a cadeia
  neutra com o desenho direto, pixel a pixel.
- Os três passes seguram 60 fps em tela retina; só se sabe medindo.

## Fora do escopo

- Defeitos de fita (faixa de tracking, tremor, chiado): foi o que pesou na assinatura.
- Aberração cromática e linhas de varredura.
- O filtro nas outras páginas: entra quando elas existirem.
