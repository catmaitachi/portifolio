---
paths:
  - "src/motor3d/**"
  - "src/banner/index.ts"
  - "src/banner/rigOlhar.ts"
  - "src/banner/luz.ts"
---

## O motor 3D (`src/motor3d/`)

O núcleo three.js que qualquer cena usa: o banner do deserto (`src/banner/`) e, depois, a TV da
Trajetória. Spec e plano em `docs/superpowers/` (`2026-12-01-motor3d-generico*`). **Só importa `three`
e os addons dele**, nunca `~/banner`, React ou o resto de `src/`; a seção "motor3d isolado" do
`check:banner` lê cada arquivo e falha se algum importar o banner.

`criarMotor(canvas, componentes, rig, opções) → Motor`. O motor cuida do que é de todos: o laço, a
régua, a pausa, o contexto perdido, o filtro de traço, os créditos e o painel do `?debug`. **A câmera e
a luz são de quem monta a cena**: não há céu, `Hora` nem enquadramento aqui. Nada de bandeira por cena
(`semCeu`, `camera: 'olhar'`): uma cena nova é outro `Rig` e outros componentes.

| Arquivo | Papel |
|---|---|
| `index.ts` | `criarMotor`, `Motor`, `OpcoesMotor`, a régua no laço, o painel e `window.__motor` |
| `tipos.ts` | `Componente`, `Contexto`, `Credito`, `Rig`, `CAMADA_SOBRE` e `CAMADA_REALCE` |
| `regua.ts` | os três níveis de qualidade e `julgarJanela`. Puro |
| `traco.ts` / `realce.ts` | o passe de traço e hachura (a hachura presa a `ancoraTraco`) e a máscara do modelo apontado |
| `toon.ts` | `materialAnime`, o contorno e as marcas do traço (`excecao`, `preservaAlfa`, `CINZA_ARTE`) |
| `arte.ts` / `creditos.ts` | a variante do `?arte=` e `juntar`, `linkSeguro`, `licenca`. Puros |
| `projetar.ts` | `retanguloDe`: os cantos em clip space viram um retângulo no canvas. Puro |

### O `Rig`

O motor cria a `PerspectiveCamera(40, 1, 0.5, 1400)` e a entrega ao `rig.ligar(camera, { redesenhar,
rodando })` logo depois de criá-la. Ele chama `rig.redimensionar` no resize e na troca de nível (depois
do traço, antes dos componentes), `rig.atualizar(dt)` a cada quadro antes dos componentes, `rig.parar()`
no `desligar` e `rig.descartar()` no `destruir`.

- **Um rig por motor, para a vida toda.** Não há `trocarRig`: aproximar da tela e voltar é estado do rig.
- **`rodando()` existe para a inércia**: parada a cena, o que o rig anima vai direto ao alvo (é o
  `olharPara` seco do banner com a cena pausada).
- **`parar` só com a cena viva.** No `destruir` ele não é chamado: quem usa a cena já se desligou dela
  (o `Rodape` devolveu o céu do site, e o aviso o subiria de novo).
- `Componente.olhar?` não existe mais: quem depende da câmera recebe pelo rig (o `RigOlhar` avisa por
  `aoMudarOlhar`, e o `criarBanner` repassa a quem tem `olhar`).

### `acompanhar`: o DOM em cima de um objeto

`motor.acompanhar(objeto, aoMudar) → cancelar` dá o retângulo do objeto **em pixels de CSS relativos ao
canvas**, para encaixar HTML nele (a tela da TV). Recalcula depois de cada desenho e de cada resize, e
chama `aoMudar` uma vez na hora e depois só quando algo muda mais de 0,5 px.

- **O HTML mora no mesmo contêiner do canvas**, em `position: absolute`, e rola junto: o motor não ouve
  rolagem nem usa `getBoundingClientRect`.
- **Sem recorte**: o que passa da borda vem cheio, e o `overflow` do contêiner corta. Recortar esmagaria
  o HTML encaixado.
- **`null` com algum canto atrás da câmera** (`w ≤ 0`): quem acompanha esconde o HTML.
- É a caixa (`Box3`) do objeto, com tudo o que pende dele. A `gltf.scene` do carro leva fachos e sprites
  e sai bem maior que o carro: acompanhe a malha que importa (a tela), e não o modelo inteiro.
- Parado, não chama sozinho: só depois de um desenho ou de um resize.

### A régua

| Nível | `dprMax` | `escala` | `estrelas` | `contorno` | `amostras` | `fps` |
|---|---|---|---|---|---|---|
| `alto` | 2 | 1 | 1 | sim | 4 | 60 |
| `medio` | 1,5 | 1 | 0,5 | sim | 2 | 60 |
| `baixo` | 1 | 0,85 | 0,5 | não | 1 | 30 |

- Desce depois de 3 janelas de 1 s atrasadas (intervalo médio > 1,35 × o alvo). Sobe depois de `espera`
  segundos estáveis; a espera começa em 20 s e dobra a cada queda, até 160 s.
- Ignora a janela com um intervalo acima de 250 ms (a volta de uma aba oculta).
- **O navegador preso a 30 quadros é detectado por uma sondagem na subida** (24 `rAF` sem desenhar), e
  não pela régua: 33 ms regulares também é o que uma cena pesada faz, e essa precisa descer.
- O nível fica em `localStorage` (`motor3d.qualidade`), **um só para todas as cenas**: é a mesma máquina.
  Antes era `banner.qualidade`, e o rodapé já estava publicado com ela: sem a chave nova, `nivelSalvo`
  (em `regua.ts`, puro e testado) lê a antiga, e quem já tinha caído para `baixo` não volta em `medio`.

### Entrada, pausa e falha

- O canvas sobe de opacidade 0 para 1 só depois de tudo montar, compilar (`compileAsync`) e de um quadro
  inteiro ter sido desenhado com ele oculto.
- Pausa com a aba oculta, com o canvas fora da tela e por fora (`pausar`). Com movimento reduzido, um
  quadro por resize. `sinal` abortado na montagem destrói tudo, inclusive o rig.
- Qualquer falha rejeita a promessa e deixa um `console.warn` com o prefixo `motor3d:`; o contexto
  perdido não é restaurado.
- `?debug`: o painel (calls, triângulos, nível, fps) e `window.__motor` com `info()`, `luz()` (a
  claridade média do quadro), `acompanhar` e `cena`.

### No ambiente de desenvolvimento

**Com o painel do navegador oculto, ou a janela do app fora de vista, o `rAF` cai para ~1 por segundo.**
O fps do `?debug` não diz nada nessa hora (dá 1, com o código novo ou o velho), e a sondagem de 24
quadros leva quase meio minuto, então a cena demora a aparecer. Compare calls, triângulos e `luz()`, que
não dependem do ritmo.
