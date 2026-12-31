#!/usr/bin/env python3
"""build.py - draws the Lukewarm Wheels logo: a hot water bottle, a little tired, driving as a racing
car. Run it after changing anything here and it puts the new drawing everywhere it is kept:

    pip install numpy shapely && python3 tools/logo/build.py          (--out DIR: only write the two SVGs there)

  src/50b-logo.js    both drawings, for the page and for every canvas (hub sticker, box art)
  index.html         the loading card and the tab icon, which show before any script has run
  site/logo.svg, site/mark.svg    the landing page

Two drawings: 'full' is the lockup, 'mark' the square icon. They use only g, path and
userSpaceOnUse gradients, which is all the canvas painter in 50b understands.
Licence: no font is used or embedded. Every letter is drawn as pen strokes in letters.py, so there
is no font licence to carry; the drawing falls under the licence of this repository."""
import json, pathlib, re, sys, urllib.parse
from letters import *
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else None
INK, CREAM, TEALS = '#14203f', '#fff4dc', ('#93ded2', '#4fb3b3', '#22707f')
GOLD, ORANGE = ('#ffe28c', '#ffc02e', '#b9780f'), ('#ff9d52', '#ff6a13', '#bf4306')

# ---------- svg ----------
els, defs = [], []
def add(g, fill, extra='', tol=.16): d = trace(g, tol); els.append(f'<path fill="{fill}"{extra} d="{d}"/>') if d else None
def grad(kind, i, at, stops):
    a = dict(zip(('x1', 'y1', 'x2', 'y2') if kind == 'linear' else ('cx', 'cy', 'r'), at)); n = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
    st = ''.join(f'<stop offset="{o}" stop-color="{c[:7]}"' + (f' stop-opacity="{int(c[7:], 16) / 255:.2f}"' if len(c) > 7 else '') + '/>' for o, c in stops)
    defs.append(f'<{kind}Gradient id="{i}" gradientUnits="userSpaceOnUse" ' + ' '.join(f'{k}="{n(v)}"' for k, v in a.items()) + f'>{st}</{kind}Gradient>'); return f'url(#{i})'
def lin(i, x1, y1, x2, y2, *stops): return grad('linear', i, (x1, y1, x2, y2), stops)
def rad(i, x, y, r, *stops): return grad('radial', i, (x, y, r), stops)
def save(name, b, m=2, square=False):
    x, y, w, h = b[0] - m, b[1] - m, b[2] - b[0] + 2 * m, b[3] - b[1] + 2 * m
    if square: s = max(w, h); x, y, w, h = x - (s - w) / 2, y - (s - h) / 2, s, s
    s = f'<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Lukewarm Wheels" viewBox="{x:.1f} {y:.1f} {w:.1f} {h:.1f}"><defs>{"".join(defs)}</defs>{"".join(els)}</svg>'
    els.clear(); defs.clear(); print(f'{name}: {len(s)} bytes, aspect {w / h:.3f}'); return s

def wheel(x, y, r, i):
    """A die-cast mag: fat dark tyre, one glint on the sidewall, five slots, a riveted steel axle."""
    add(disc(x, y, r), INK)
    glint = disc(x, y, r * .90).difference(disc(x + r * .05, y + r * .07, r * .885)); add(rnd(glint.intersection(poly((x - r, y - r * .1), (x - r, y - r), (x + r * .3, y - r), (x, y))), .8), '#6f83b8')
    R = r * .63; add(disc(x, y, R), lin(i, x - R * .7, y - R * .7, x + R * .7, y + R * .7, (0, GOLD[0]), (.5, GOLD[1]), (1, GOLD[2])))
    slot = rnd(disc(x, y, R * .80).difference(disc(x, y, R * .42)).intersection(Polygon([(x, y), (x + 200 * math.sin(-.40), y - 200 * math.cos(.40)), (x + 200 * math.sin(.40), y - 200 * math.cos(.40))])), R * .07)
    add(unary_union([rot(slot, 72 * k + 12, (x, y)) for k in range(5)]), '#5b3408')
    add(disc(x, y, R * .24), INK); add(disc(x - R * .05, y - R * .06, R * .13), '#dfe6f2')

def pills(ls, w, col): els.append(f'<g fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round">' + ''.join(f'<path d="{line(l)}"/>' for l in ls) + '</g>')
def tidy(g): return unary_union([Polygon(q.exterior) for q in parts(g)])   # no crumbs of rubber between the letters

def logo():
    # the bag: square at the tail, broad shoulders, a pinched neck, a flared mouth. It dips along the
    # top and hangs low between the axles
    bag = poly((88, 132), ((90, 76), (116, 50), (170, 46)), ((330, 66), (530, 70), (690, 45)), ((778, 34), (822, 82), (846, 136)), ((858, 164), (870, 180), (892, 181)), (892, 249), ((870, 250), (858, 266), (846, 294)), ((826, 356), (792, 386), (728, 398)), ((640, 430), (560, 458), (430, 458)), ((310, 458), (236, 430), (160, 400)), ((108, 386), (90, 356), (86, 306)), ((78, 244), (80, 184), (88, 132)))
    mouth = poly((880, 181), ((914, 181), (918, 156), (942, 138)), (942, 292), ((918, 274), (914, 249), (880, 249)))
    rim = bar(932, 122, 28, 186, 14)
    tab = bar(28, 162, 90, 112, 27); hole = bar(46, 190, 18, 56, 9)
    collar = bar(956, 184, 24, 62, 5); key = rnd(poly((972, 194), (994, 189), (1040, 170), (1040, 260), (994, 241), (972, 236)), 10)
    W1, W2, WY, R = 148, 762, 420, 75; wheels = disc(W1, WY, R).union(disc(W2, WY, R))
    rubber = fill_in(unary_union([bag, mouth]), 6)
    art = unary_union([rubber, rim, tab, collar, key, wheels]); ink = grow(art, 8); card = fill_in(grow(ink, 12), 7)
    add(card, CREAM, tol=.4); add(ink.difference(hole), INK, tol=.3)

    # stopper, tab, mouth
    add(collar, lin('g', 0, 184, 0, 246, (0, GOLD[0]), (.45, GOLD[1]), (1, GOLD[2]))); els.append('<path fill="none" stroke="#a8690b" stroke-width="3.4" d="M964.5 187v56M971.5 187v7M971.5 236v7"/>')
    add(key, lin('o', 990, 176, 1020, 254, (0, ORANGE[0]), (.45, ORANGE[1]), (1, ORANGE[2]))); add(bar(1006, 194, 12, 42, 6), '#8f2f04')
    t3 = lambda i, *at: lin(i, *at, (0, TEALS[0]), (.42, TEALS[1]), (1, TEALS[2]))
    add(tab.difference(hole), t3('t', 40, 130, 90, 300))
    add(rubber, rad('b', 300, 60, 760, (0, '#8fdcd0'), (.4, '#4db0b1'), (1, '#1f6a7a')))
    # form: shade gathers under the belly
    add(rubber.difference(mv(grow(rubber, 4), -8, -17)), '#17566a')
    # moulded ribs: crisp at the tail and through the shoulder and neck, gone before they reach the letters
    def edge(x, k): c = rubber.intersection(LineString([(x, 0), (x, 600)])).bounds; return c[1] if k == 0 else c[3]
    def ribs(x0, x1, dy, vs): xs = np.linspace(x0, x1, 40); t = [edge(x, 0) for x in xs]; b = [edge(x, 1) for x in xs]; return [[(x, a + (c - a) * v + dy) for x, a, c in zip(xs, t, b)] for v in vs]
    fade = lambda i, c, p, q: lin(i, p, 0, q, 0, (0, c + 'ff'), (.3, c + 'ff'), (1, c + '00')); V = [i / 9 for i in range(1, 9)]
    for dy, c, n in ((4.2, '#b4ecdf', 'h'), (0, '#1b6170', 'd')):
        pills(ribs(101, 150, dy, V[2:4]), 5, fade(n + '1', c, 98, 134)); pills(ribs(101, 224, dy, V[4:7]), 5, fade(n + '3', c, 98, 216)); pills(ribs(790, 926, dy, V), 4.6, fade(n + '2', c, 926, 800))
    # the lip, and one clean highlight on the shoulder nearest the light
    add(rim, t3('m', 930, 120, 965, 300)); add(bar(939, 136, 6.5, 58, 3), '#d9f6ee')
    hl = grow(bag, -11); hl = hl.difference(mv(hl, 7, 11)).intersection(poly((60, 168), (60, 30), (380, 30), (112, 190))); add(rnd(hl, 1.6), '#e9fbf3')
    add(grow(wheels, 9).intersection(ink), INK); wheel(W1, WY, R, 'w'); wheel(W2, WY, R, 'v')

    # the name, warped to the bag: both lines hang like a hammock and swell in the middle
    def set_(txt, gaps, x0, x1, base, xh, sag, swell):
        gs, w = word(txt, gaps); u = lambda X: (2 * X / w - 1)
        return [bend(g, lambda X, Y: (x0 + X * (x1 - x0) / w, base + sag * (1 - u(X)**2) - Y / 100 * xh * (1 + swell * (1 - u(X)**2)))) for g in gs]
    L = set_('Lukewarm', [4, 12, 0, 6, 9, 10, 5], 127, 838, 222, 102, 23, .11); W = set_('Wheels', [11, 8, 6, 10, 3], 250, 664, 386, 86, 28, .09)
    txt = unary_union(L + W); edge_ = tidy(fill_in(sweep(grow(txt, 6), 4, 8), 4))
    add(edge_, INK, tol=.45); add(txt.difference(mv(grow(txt, -1.4), -1.5, -4.5)), '#e6c998', tol=.5); add(txt.intersection(mv(txt, -1.5, -4.5)), CREAM, tol=.3)
    return save('full', card.bounds)

def mark(turn=-20):
    """The square icon: the whole bottle and nothing else, nose up, on two wheels. Built to survive 16 px."""
    bag = poly((30, 66), ((30, 30), (48, 16), (76, 15)), ((102, 19), (130, 19), (152, 14)), ((186, 9), (195, 44), (200, 60)), ((204, 72), (208, 77), (216, 77)), (216, 113), ((208, 113), (204, 118), (200, 130)), ((192, 156), (176, 172), (150, 174)), ((128, 184), (98, 184), (76, 174)), ((48, 172), (30, 156), (30, 126)))
    mouth = poly((210, 77), ((228, 77), (230, 62), (240, 54)), (240, 136), ((230, 128), (228, 113), (210, 113))); rim = bar(233, 46, 19, 98, 9.5)
    tab = bar(2, 64, 50, 64, 15); hole = bar(11, 81, 10, 30, 5); key = rnd(poly((246, 80), (262, 76), (292, 62), (292, 128), (262, 114), (246, 110)), 7)
    R = 38; ws = [(62, 180), (166, 180)]; at = (150, 110); T = lambda g: rot(g, turn, at)
    rubber = fill_in(unary_union([bag, mouth, rim]), 4); wh = unary_union([disc(x, y, R) for x, y in ws]); art = unary_union([rubber, tab, key, wh]); ink = grow(art, 8.5); card = fill_in(grow(ink, 9), 6)
    add(T(card), CREAM, tol=.3); add(T(ink), INK, tol=.3); add(T(key), ORANGE[1], tol=.3); add(T(tab), '#3d9da3', tol=.3); add(T(hole), CREAM, tol=.3)
    add(T(rubber), lin('b', 70, 20, 180, 190, (0, '#93ded2'), (.45, '#4fb3b3'), (1, '#22707f')), tol=.3)
    pills([[(x, y) for x, y in T(LineString([(64, v), (74 + 90, v + (95 - v) * .06)])).coords] for v in (74, 100, 126)], 7, '#237a86')
    add(T(rim), '#a5e6da', tol=.3); hl = grow(bag, -13); hl = T(hl.difference(mv(hl, 9, 13)).intersection(box(0, 0, 150, 76))); add(rnd(hl, 2), '#e9fbf3', tol=.3)
    add(T(grow(wh, 8).intersection(ink)), INK, tol=.3)
    for x, y in ws: c = T(Point(x, y).buffer(1)).centroid; add(disc(c.x, c.y, R * .62), GOLD[1], tol=.3); add(disc(c.x, c.y, R * .2), INK, tol=.3)
    return save('mark', T(card).bounds, square=True)

def install(full, square):
    """Every copy of the drawing outside this folder, rewritten in place."""
    def swap(path, *pairs):
        f = ROOT / path; t = f.read_text(encoding='utf-8')
        for rx, new in pairs:
            t, n = re.subn(rx, lambda m: m.group(1) + new + m.group(2), t, count=1, flags=re.S)
            if n != 1: raise SystemExit(f'{path}: no place found for {rx}')
        f.write_text(t, encoding='utf-8', newline='\n'); print('wrote', path)
    own = lambda s, p: re.sub(r'(\bid="|url\(#)', lambda m: m.group(1) + p, s)                 # ids that cannot meet the page's own
    swap('src/50b-logo.js', (r'(  // SRC\n).*?(  // /SRC\n)', f"  const SRC = {{\n    full: '{full}',\n    mark: '{square}',\n  }};\n"))
    icon = 'data:image/svg+xml,' + urllib.parse.quote(square.replace(' role="img" aria-label="Lukewarm Wheels"', '').replace('"', "'"), safe=" '=:/(),;-.")
    swap('index.html', (r'(<link rel="icon" href=")[^"]*(">)', icon), (r'(<div id="boot".*?<div class="logo">).*?(</div>)', own(full, 'boot-')))
    for n, s in (('logo', full), ('mark', square)): (ROOT / 'site' / (n + '.svg')).write_text(s + '\n', encoding='utf-8', newline='\n'); print('wrote', f'site/{n}.svg')

if __name__ == '__main__':
    full, square = logo(), mark()
    if OUT: (OUT / 'logo.svg').write_text(full); (OUT / 'mark.svg').write_text(square)
    else: install(full, square)
