/** O retângulo de um objeto na tela, a partir dos cantos já projetados. Puro, sem three. */

export interface Retangulo {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

/**
 * `pontos`: os cantos em clip space (`[x, y, w]`); a resposta é em pixels de CSS relativos ao canvas
 * (origem no canto de cima à esquerda). Não recorta: o que passa da borda vem cheio, e quem encaixa
 * HTML ali deixa o `overflow` do contêiner cortar. Com algum canto atrás da câmera (`w ≤ 0`), `null`.
 */
export function retanguloDe(
  pontos: ReadonlyArray<readonly [number, number, number]>,
  largura: number,
  altura: number,
): Retangulo | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y, w] of pontos) {
    if (w <= 0) return null;
    const px = ((x / w + 1) / 2) * largura;
    const py = ((1 - y / w) / 2) * altura;
    if (px < x0) x0 = px;
    if (px > x1) x1 = px;
    if (py < y0) y0 = py;
    if (py > y1) y1 = py;
  }
  if (x0 > x1) return null;
  return { x: x0, y: y0, largura: x1 - x0, altura: y1 - y0 };
}
