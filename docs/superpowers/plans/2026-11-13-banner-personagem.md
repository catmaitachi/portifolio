# Banner 3D, rodada 2: o personagem (plano)

Spec: `docs/superpowers/specs/2026-11-13-banner-personagem-design.md`.

## Ordem de execução

1. **Guardar o desenho.** Foto de referência em `docs/superpowers/refs/banner/`, spec em
   `docs/superpowers/specs/2026-11-13-banner-personagem-design.md`, este plano em
   `docs/superpowers/plans/`; a spec da rodada 1 e `.claude/rules/banner.md` deixam de citar MToon e Mixamo.
2. **Lucas (2 min):** instalar o VRoid Studio e exportar o **preset masculino padrão, sem mexer**, em
   `assets-src/lucas/lucas.vrm`. É o boneco de teste: mesmo esqueleto do modelo final, então a pose
   acertada nele vale para o definitivo.
3. **Pipeline, com teste primeiro** (`check:banner`): `lerVrm` (mapa de ossos, limpeza das extensões,
   recusa do 0.x), contrato `personagem`, e a pose assada num braço sintético de dois ossos cobrindo
   nó de malha transformado, `inverseBind` fora da identidade, acessor dividido e morph target; a
   saída sem `skin` nem targets; `altura` medida no repouso; âncora de osso depois do ajuste; uma
   fatia por estado visual.
4. **Cena:** `personagem.ts`, `PALCO.personagem`, `pagina.ts`, corte no posto. Primeiro em T, só
   para conferir escala contra o carro.
5. **Pose no boneco de teste:** ajustar os ângulos no contrato olhando `/banner/?debug`, até pé na
   roda, mão no bolso, copo no peito e cabeça para o céu se lerem. **Parada para o Lucas aprovar pose e
   escala**, com prints em 1440×900 e 390×844 e o teste da silhueta em preto.
6. **Copo e vapor.**
7. **Lucas (2 a 4 h, em paralelo desde o passo 2):** o personagem de verdade no VRoid, com o roteiro
   abaixo. Troca o arquivo, `npm run banner:modelos`, e eu refino pose e material. As proporções
   mudam em relação ao boneco de teste, então pé no pneu e mão no bolso são conferidos de novo.
8. **Fecho:** docs, medição, verificação, commit.

### Roteiro do VRoid (para o Lucas)

- **Corpo:** masculino; cabeça um pouco maior e pernas um pouco mais curtas que o preset alto, mirando
  7 cabeças; ombros largos. Volume: bodysuit por baixo do "inner top" com os sliders de "body bulk"
  altos; o resto é sombra pintada na textura da blusa (peito, ombro, bíceps).
- **Rosto:** pela foto: sobrancelha grossa e reta, maxilar marcado. Olhos adultos e estreitos, como os
  do Loid.
- **Cabelo:** escuro, topete curto e volumoso para cima e para a frente, laterais curtas.
- **Roupa:** camiseta branca justa; calça preta com bolsos cargo pintados na textura; bota preta de
  cano longo.
- **Pintados na textura:** corrente de prata no pescoço, relógio prata no pulso esquerdo.
- **Exportar:** VRM 1.0, "reduce polygons" ligado, "delete transparent meshes" marcado, "reduce
  materials" em 2.

## Verificação

- `npm run check:banner` com os testes novos, e `npm run lint`.
- `npm run banner:modelos`: `lucas.glb` dentro de 10 mil triângulos, 4 primitivas, 500 kB; altura em
  repouso igual à do contrato.
- No navegador (`http://[::1]:5173/banner/?debug`): `window.__banner.info()` com ≤250 mil triângulos,
  ≤50 draw calls, 60 fps no nível alto. Passar disso prova que o plano errou.
- Prints em 1440×900 e 390×844, crepúsculo e `?hora=noite`. Teste da silhueta: o personagem em
  preto ainda mostra o pé na roda, o copo e a mão no bolso.
- Aproximado com `?debug`: pé não atravessa o pneu, costas não atravessam o paralama, cílios e cabelo
  sem buraco quadrado (alfa).
- Pneus e bombas do posto sem deformar depois do corte.
- O Lucas compara com a foto: é o gabarito da semelhança.
