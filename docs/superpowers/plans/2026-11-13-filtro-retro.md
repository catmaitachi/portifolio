# O filtro retrô (plano)

> **Recusado e removido em 14/11/2026**, a pedido do Lucas. O código está no commit `1824661` e nos
> três seguintes; o que valeu como lição está em `.claude/rules/banner.md`, *O filtro retrô, recusado*.

> Executado em 13/11/2026. O grão saiu depois, em 14/11/2026, a pedido do Lucas: as menções a ele
> abaixo são do plano original.

Spec: `docs/superpowers/specs/2026-11-13-filtro-retro-design.md`. Cada tarefa com teste primeiro onde
há lógica pura; commits `feat(banner): …`.

## Tarefa 1: a lógica pura (`src/banner/fita.ts`, `src/banner/regua.ts`)

Testes novos em `scripts/check-banner.mjs`, seção `fita`:

- `lerDose(consulta)`: sem parâmetro, todas as doses em 1; `?grao=0.5` vale 0,5; valor fora de 0..2 é
  preso; texto que não é número vale 1; `?filtro=0` zera todas.
- `relogio(data, reduzido)`: `19:42:07`, com zero à esquerda (`07:05:09`); reduzido, `19:42`.
- `FOCO` (`{ perto: 11, longe: 24, fundo: 150 }`, em `camera.ts`): a profundidade, no eixo da câmera, das
  duas pontas do carro e da primeira bomba fica dentro da faixa, em `PAISAGEM` e em `RETRATO`. É o teste
  que quebra se alguém mexer na câmera.
- `NIVEIS`: `passes` ligado no `alto` e no `medio`, desligado no `baixo`.

Verificação: `npm run check:banner` falha nos quatro, depois passa.

## Tarefa 2: os passes na cena (`src/banner/filtro.ts`, `src/banner/index.ts`, `pagina.ts`)

- `criarFiltro(renderer, dose)` devolve `{ desenhar(cena, camera), redimensionar(), aplicarNivel(a), descartar() }`.
- `index.ts`: `OpcoesBanner.dose`; `desenhar()` zera `renderer.info` e chama `filtro.desenhar`;
  `redimensionar()` e `aplicarNivel()` repassam; `destruir()` descarta. `renderer.info.autoReset = false`.
- `pagina.ts` lê a dose da URL e passa adiante.
- Sem passes (nível baixo ou dose de cena zerada), `renderer.render` direto na tela, como hoje.

Verificação no navegador (`http://[::1]:5173/banner/?debug`):

- `?filtro=0` é o caminho direto, igual ao de hoje;
- **cadeia neutra** (`?foco=0.001&halo=0&cor=0&grao=0&vinheta=0&veu=0`) contra `?filtro=0`: os mesmos
  pixels, a menos do antisserrilhado, medidos por diferença de imagem e não no olho. É o teste de que
  desenhar na textura não mexeu na cor nem na soma das luzes;
- padrão: `info()` com 3 draw calls a mais que `?filtro=0` e 60 fps no nível alto; estrelas visíveis
  em `?hora=noite`;
- redimensionar a janela, forçar o nível médio e o baixo (`localStorage`), aba oculta e de volta: a
  cena segue certa, e as texturas acompanham o tamanho do desenho (`getDrawingBufferSize`).

## Tarefa 3: a camada da página (`banner/index.html`, `src/banner/fita.ts`)

- `#fita` no HTML, com véu, grão, vinheta e as duas marcas; CSS na própria página.
- `ligarFita(raiz, dose, reduzido)`: gera o ladrilho de grão, aplica as doses em variáveis CSS, acerta
  a hora lendo `Date` a cada batida (por segundo; por minuto, reduzido), de novo ao voltar à aba, e
  devolve `desligar`, que cancela o temporizador.
- A fonte das marcas (IBM Plex Mono; a VT323 foi recusada) entra por `<link>` do Google Fonts, com `display=swap` e `ui-monospace` de reserva.

Verificação: prints em 1440×900 e 390×844, crepúsculo e noite; com movimento reduzido emulado, grão
parado e hora sem segundos; contraste dos créditos.

## Tarefa 4: fecho

- Print da cena filtrada ao lado das quatro referências, e a mesma medição de grão, vinheta e preto
  feita no print, para comparar com a tabela da spec.
- `.claude/rules/banner.md`: seção do filtro, os níveis, as doses da URL e o orçamento sem folga; a
  linha que deixava o pós-processamento de fora passa a dizer o que entrou e por quê.
- `npm run check:banner`, `npm run lint`, `npm run build`.
