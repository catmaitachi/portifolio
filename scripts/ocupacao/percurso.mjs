/**
 * Mede e percorre caminhos SVG em Node, sem navegador: os scripts que geram os
 * ícones da ocupação precisam saber onde o lápis e os pacotes estão a cada
 * instante, e é a mesma conta que o navegador faria com `getPointAtLength`.
 *
 * Aceita M L H V C A Z (maiúsculas e minúsculas), que são os comandos dos
 * traços dos ícones. Cada segmento vira uma polilinha; o comprimento é a soma
 * das cordas.
 */

const PASSOS = 64;

/** Os comandos e números de um `d`, na ordem. */
function tokens(d) {
  return d.match(/[MLHVCAZmlhvcaz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
}

/** Ponto de um arco elíptico (SVG 1.1, F.6.5), do formato de extremos para o de centro. */
function arco(x1, y1, rx, ry, rot, grande, horario, x2, y2) {
  const phi = (rot * Math.PI) / 180, c = Math.cos(phi), s = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const xp = c * dx + s * dy, yp = -s * dx + c * dy;
  rx = Math.abs(rx); ry = Math.abs(ry);
  const lambda = (xp * xp) / (rx * rx) + (yp * yp) / (ry * ry);
  if (lambda > 1) { rx *= Math.sqrt(lambda); ry *= Math.sqrt(lambda); }
  const num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp;
  const k = (grande === horario ? -1 : 1) * Math.sqrt(Math.max(0, num / (rx * rx * yp * yp + ry * ry * xp * xp)));
  const cxp = (k * rx * yp) / ry, cyp = (-k * ry * xp) / rx;
  const cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
  let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!horario && dt > 0) dt -= 2 * Math.PI;
  if (horario && dt < 0) dt += 2 * Math.PI;
  return (t) => {
    const a = t1 + dt * t, ex = rx * Math.cos(a), ey = ry * Math.sin(a);
    return { x: c * ex - s * ey + cx, y: s * ex + c * ey + cy };
  };
}

/** Os trechos desenhados do caminho, cada um uma lista de pontos (o salto do M separa trechos). */
function trechos(d) {
  const t = tokens(d);
  const saida = [];
  let atual = null, x = 0, y = 0, x0 = 0, y0 = 0, cmd = null, i = 0;
  const num = () => Number(t[i++]);
  while (i < t.length) {
    if (/[A-Za-z]/.test(t[i])) cmd = t[i++];
    const rel = cmd === cmd.toLowerCase();
    const C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M') {
      x = ox + num(); y = oy + num(); x0 = x; y0 = y;
      atual = [{ x, y }]; saida.push(atual);
      cmd = rel ? 'l' : 'L';   // números seguidos a um M são L
    } else if (C === 'L') {
      x = ox + num(); y = oy + num(); atual.push({ x, y });
    } else if (C === 'H') {
      x = ox + num(); atual.push({ x, y });
    } else if (C === 'V') {
      y = oy + num(); atual.push({ x, y });
    } else if (C === 'C') {
      const p0 = { x, y };
      const p1 = { x: ox + num(), y: oy + num() }, p2 = { x: ox + num(), y: oy + num() };
      x = ox + num(); y = oy + num();
      for (let k = 1; k <= PASSOS; k++) {
        const u = k / PASSOS, v = 1 - u;
        atual.push({
          x: v * v * v * p0.x + 3 * v * v * u * p1.x + 3 * v * u * u * p2.x + u * u * u * x,
          y: v * v * v * p0.y + 3 * v * v * u * p1.y + 3 * v * u * u * p2.y + u * u * u * y,
        });
      }
    } else if (C === 'A') {
      const rx = num(), ry = num(), rot = num(), grande = num(), horario = num();
      const x2 = ox + num(), y2 = oy + num();
      const ponto = arco(x, y, rx, ry, rot, grande, horario, x2, y2);
      for (let k = 1; k <= PASSOS; k++) atual.push(ponto(k / PASSOS));
      x = x2; y = y2;
    } else if (C === 'Z') {
      x = x0; y = y0; atual.push({ x, y });
    } else {
      throw new Error(`comando não suportado: ${cmd}`);
    }
  }
  return saida;
}

const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/** O comprimento desenhado do caminho (sem os saltos dos M). */
export function comprimento(d) {
  let L = 0;
  for (const tr of trechos(d)) for (let k = 1; k < tr.length; k++) L += dist(tr[k - 1], tr[k]);
  return L;
}

/** n+1 pontos igualmente espaçados pelo comprimento desenhado, do início ao fim. */
export function amostrar(d, n) {
  const segs = [];
  let acum = 0;
  for (const tr of trechos(d)) {
    for (let k = 1; k < tr.length; k++) {
      const L = dist(tr[k - 1], tr[k]);
      segs.push({ a: tr[k - 1], b: tr[k], de: acum, L });
      acum += L;
    }
  }
  const pontos = [];
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const alvo = (acum * i) / n;
    while (s < segs.length - 1 && segs[s].de + segs[s].L < alvo) s++;
    const { a, b, de, L } = segs[s];
    const u = L ? Math.min(1, Math.max(0, (alvo - de) / L)) : 0;
    pontos.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  }
  return pontos;
}
