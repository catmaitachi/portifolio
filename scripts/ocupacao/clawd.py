"""
Extrai os quadros do mascote do Claude Code do GIF de referência, em contorno.

Entrada: os quadros do GIF em RGBA cru, 200x200, um atrás do outro. O GIF fica em
assets-src/ocupacao/claude.gif (fora do git); para gerar a entrada:
  ffmpeg -i assets-src/ocupacao/claude.gif -fps_mode passthrough -f rawvideo -pix_fmt rgba claude.rgba
Saída: scripts/ocupacao/clawd.json (o que o gerador lê).
  python3 -I scripts/ocupacao/clawd.py claude.rgba scripts/ocupacao/clawd.json

A arte tem pixel de 10,5 px no GIF: o contorno volta para essa grade, e cada
quadro é centrado pelo tronco, para o corpo ficar sobre o losango do fio.
"""
import sys, json
raw, out = sys.argv[1], sys.argv[2]
DUR = [0.39,0.07,0.09,0.09,0.17,0.07,0.17,0.09,0.09,0.07,0.09,0.09,0.09,0.09,0.09,0.07,0.09,0.09,0.09,0.09,0.07,0.09,0.09,0.09,0.09,0.07,0.09,0.09,0.08,0.09,0.07,0.09,0.18,0.09,0.07,0.12]
d = open(raw, 'rb').read(); W = H = 200; N = len(d) // (W * H * 4)
assert N == len(DUR), N

def classe(i, x, y):
    o = i*W*H*4 + (y*W + x)*4; r, g, b, a = d[o:o+4]
    if a < 128 or min(r, g, b) > 235: return '.'
    if r < 60 and g < 45: return 'e'            # olho (preto e marrom quase preto)
    if abs(r - g) < 22 and abs(g - b) < 22: return 'g'
    # só a cor da sombra (#b86848) é o lado; os tons de transição em volta do olho são corpo
    return 's' if 0xb0 <= r < 0xc8 and abs(g - 0x68) < 12 else 'o'

grades = []
for i in range(N):
    G = [[classe(i, x, y) for x in range(W)] for y in range(H)]
    # cinza encostado no olho é borda do olho, não ferramenta
    for y in range(H):
        for x in range(W):
            if G[y][x] == 'g' and any(0 <= y+dy < H and 0 <= x+dx < W and G[y+dy][x+dx] == 'e'
                                      for dy in range(-2, 3) for dx in range(-2, 3)):
                G[y][x] = 'e'
    # lascas de sombra mais finas que meio pixel da arte são sobra da ampliação
    def corrida(x, y, dx, dy):
        n = 0
        while 0 <= x < W and 0 <= y < H and G[y][x] == 's': n += 1; x += dx; y += dy
        return n
    finos = [(x, y) for y in range(H) for x in range(W) if G[y][x] == 's'
             and (corrida(x, y, 1, 0) + corrida(x, y, -1, 0) - 1 < 5 or corrida(x, y, 0, 1) + corrida(x, y, 0, -1) - 1 < 5)]
    for x, y in finos: G[y][x] = 'o'
    grades.append(G)

xs = [x for G in grades for y in range(H) for x in range(W) if G[y][x] != '.']
ys = [y for G in grades for y in range(H) for x in range(W) if G[y][x] != '.']
x0, x1, y0, y1 = min(xs), max(xs) + 1, min(ys), max(ys) + 1
S = 58 / (x1 - x0)
OX = 3 - x0 * S
OY = (64 - (y1 - y0) * S) / 2 - y0 * S
# a arte tem pixel de 10,5 px no GIF (ampliação quebrada); a borda volta para essa grade
U, GX, GY = 10.5, 31, 76
QUANT = [U]
grade = lambda v, o: o + round((v - o) / QUANT[0]) * QUANT[0]
fx = lambda v: round(OX + grade(v, GX) * S, 2)
fy = lambda v: round(OY + grade(v, GY) * S, 2)

def bordas(dentro, separa=None):
    """Arestas entre um pixel dentro e um fora, fundidas em trechos retos."""
    seg = []
    for y in range(H + 1):                       # arestas horizontais
        x = 0
        while x < W:
            a = dentro(x, y - 1); b = dentro(x, y)
            e = a != b and (separa is None or separa(x, y - 1, x, y))
            if e:
                s = x
                while x < W and dentro(x, y - 1) != dentro(x, y) and (separa is None or separa(x, y - 1, x, y)): x += 1
                seg.append(f'M{fx(s)} {fy(y)}H{fx(x)}') if fx(s) != fx(x) else None
            else: x += 1
    for x in range(W + 1):                       # arestas verticais
        y = 0
        while y < H:
            e = dentro(x - 1, y) != dentro(x, y) and (separa is None or separa(x - 1, y, x, y))
            if e:
                s = y
                while y < H and dentro(x - 1, y) != dentro(x, y) and (separa is None or separa(x - 1, y, x, y)): y += 1
                seg.append(f'M{fx(x)} {fy(s)}V{fy(y)}') if fy(s) != fy(y) else None
            else: y += 1
    return ''.join(seg)

def olhos(G):
    vistos = set(); r = ''
    QUANT[0] = U / 2
    for y in range(H):
        for x in range(W):
            if G[y][x] == 'e' and (x, y) not in vistos:
                pilha = [(x, y)]; vistos.add((x, y)); xs = []; ys = []
                while pilha:
                    a, b = pilha.pop(); xs.append(a); ys.append(b)
                    for c, d2 in ((a+1, b), (a-1, b), (a, b+1), (a, b-1)):
                        if 0 <= c < W and 0 <= d2 < H and G[d2][c] == 'e' and (c, d2) not in vistos:
                            vistos.add((c, d2)); pilha.append((c, d2))
                x0_, x1_, y0_, y1_ = fx(min(xs)), fx(max(xs) + 1), fy(min(ys)), fy(max(ys) + 1)
                if x0_ != x1_ and y0_ != y1_: r += f'M{x0_} {y0_}H{x1_}V{y1_}H{x0_}Z'
    QUANT[0] = U
    return r

def preenchido(G, c):
    out = []
    for y in range(H):
        x = 0
        while x < W:
            if G[y][x] == c:
                s = x
                while x < W and G[y][x] == c: x += 1
                out.append((s, y, x))
            else: x += 1
    # junta linhas iguais em retângulos
    rects = []; abertos = {}
    for s, y, e in out:
        k = (s, e)
        if k in abertos and abertos[k][1] == y: abertos[k][1] = y + 1
        else:
            if k in abertos: rects.append((s, abertos[k][0], e, abertos[k][1]))
            abertos[k] = [y, y + 1]
    rects += [(s, a, e, b) for (s, e), (a, b) in abertos.items()]
    QUANT[0] = U / 2
    r = ''.join(f'M{fx(s)} {fy(a)}H{fx(e)}V{fy(b)}H{fx(s)}Z' for s, a, e, b in rects if fx(s) != fx(e) and fy(a) != fy(b))
    QUANT[0] = U
    return r

def rdp(p, eps):
    if len(p) < 3: return p
    (ax, ay), (bx, by) = p[0], p[-1]
    L = ((bx-ax)**2 + (by-ay)**2) ** .5 or 1
    dist = [abs((by-ay)*x - (bx-ax)*y + bx*ay - by*ax) / L for x, y in p]
    i = max(range(1, len(p) - 1), key=lambda k: dist[k])
    if dist[i] > eps: return rdp(p[:i+1], eps)[:-1] + rdp(p[i:], eps)
    return [p[0], p[-1]]

def ferramenta(G):
    pts = []
    for x in range(W):
        y = 0
        while y < H:
            if G[y][x] == 'g':
                s = y
                while y < H and G[y][x] == 'g': y += 1
                pts.append((x + .5, (s + y) / 2))
            else: y += 1
    linhas = []
    for p in pts:
        for l in linhas:
            if p[0] - l[-1][0] <= 1.01 and abs(p[1] - l[-1][1]) <= 6: l.append(p); break
        else: linhas.append([p])
    out = ''
    for l in linhas:
        if len(l) < 3: continue
        QUANT[0] = U / 2
        pts2 = []
        for x, y in l:
            q = (fx(x), fy(y))
            if not pts2 or pts2[-1] != q: pts2.append(q)
        QUANT[0] = U
        pts2 = rdp(pts2, 0.3)
        out += 'M' + 'L'.join(f'{x} {y}' for x, y in pts2)
    return out

quadros = []
for i, G in enumerate(grades):
    corpo = lambda x, y, G=G: 0 <= x < W and 0 <= y < H and G[y][x] in 'ose'
    som = lambda x, y, G=G: 0 <= x < W and 0 <= y < H and G[y][x] == 's'
    ehcorpo = lambda xa, ya, xb, yb, G=G: corpo(xa, ya) and corpo(xb, yb)
    svg = (f'<path class="t" d="{bordas(corpo)}"/>'
           f'<path class="t apag" d="{bordas(som, ehcorpo)}"/>'
           f'<path class="f" d="{olhos(G)}"/>'
           f'<path class="t" d="{ferramenta(G)}"/>')
    # centra cada quadro pelas pernas (a largura do tronco), para o corpo ficar sobre o mesmo eixo
    base = max(y for y in range(H) if 'o' in G[y] or 's' in G[y])
    pes = [x for y in range(base - 12, base + 1) for x in range(W) if G[y][x] in 'os']
    # a borda esquerda das pernas, na grade da arte, mais meio tronco (8 pixels de arte): a mão e o pé erguido não mexem no eixo
    # o eixo é o tronco: o bloco de 8 pixels de arte que fica cheio no maior número de linhas
    # (braço, mão e ferramenta ocupam no máximo duas linhas da arte; o tronco, seis)
    larg = int(8 * U) - 2
    cheio = [[G[y][x] in 'ose' for x in range(W)] for y in range(H)]
    acum = [[0] * (W + 1) for _ in range(H)]
    for y in range(H):
        for x in range(W): acum[y][x + 1] = acum[y][x] + cheio[y][x]
    melhor = max(range(W - larg), key=lambda x: sum(acum[y][x + larg] - acum[y][x] == larg for y in range(H)))
    dx = round(32 - (OX + (grade(melhor, GX) + 4 * U) * S), 2)
    svg = f'<g transform="translate({dx} 0)">{svg}</g>'
    if quadros and quadros[-1]['svg'] == svg: quadros[-1]['dur'] += DUR[i]
    else: quadros.append({'svg': svg, 'dur': DUR[i]})
json.dump(quadros, open(out, 'w'))
print(len(quadros), 'quadros', round(sum(q['dur'] for q in quadros), 2), 's', 'escala', round(S, 3))
