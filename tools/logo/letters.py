"""letters.py - the lettering of the logo, drawn as pen strokes. No font is involved,
so there is no font licence to carry.
Units: x-height 100, ascender 140, y up, baseline 0. The pen is wider than it is tall (counters
stay open) and it gets heavier toward the baseline, the way water settles in a rubber bag."""
from outline import *

A, B = 15.2, 10.8            # half width and half height of the pen
ASC = 140
def sink(y): t = min(1.4, max(-.1, y / 100)); return 1.13 - .20 * t

def stroke(pts, a=A, b=B, lo=None, hi=None, s=sink):
    """Sweep the pen along pts. lo / hi cut the stroke flat at that height."""
    e = [Polygon([(x + a * s(y) * math.cos(t), y + b * s(y) * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 120, endpoint=False)]) for x, y in pts]
    g = unary_union([MultiPoint([*p.exterior.coords, *q.exterior.coords]).convex_hull for p, q in zip(e, e[1:])])
    if lo is not None or hi is not None: g = g.intersection(box(-99, -99 if lo is None else lo, 400, 400 if hi is None else hi))
    return g
def stem(x, top, bot=0, **k): return stroke(bez((x, top + 20), (x, bot - 20)), lo=bot, hi=top, **k)

def L_():  return [stroke(bez((17, ASC + 20), (17, 40), ((17, 20), (22, 13), (42, 12)), ((56, 11.5), (66, 12), (90, 16))), hi=ASC)]
def u_():  return [stroke(bez((16, 120), (16, 46), ((16, 22), (27, 11), (43, 11)), ((60, 11), (75, 24), (75, 50))), hi=100), stem(75, 100)]
def k_():  return [stem(17, ASC), stroke(bez((79, 116), ((76, 78), (58, 60), (24, 52))), hi=100, a=A * .96), stroke(bez((36, 56), ((58, 54), (62, 34), (68, 16)), ((71, 8), (78, 8), (92, 10))), a=A * .98, lo=-1.5)]
def e_():  return [stroke(bez((18, 49), ((36, 42), (58, 42), (80, 52)), n=20), b=8), stroke(bez((81, 53), ((82, 76), (70, 89.5), (50, 89.5)), ((29, 89.5), (16, 72), (16, 50)), ((16, 25), (31, 10.5), (54, 10.5)), ((67, 10.5), (76, 13), (85, 19))))]
def w_():  return [stroke(bez((16, 120), (16, 46), ((16, 22), (25, 11), (39, 11)), ((54, 11), (65, 24), (65, 50)), (65, 70)), hi=100), stroke(bez((65, 70), (65, 50), ((65, 24), (76, 11), (91, 11)), ((105, 11), (114, 22), (114, 46)), (114, 120)), hi=100), stroke(bez((65, 50), (65, 76)))]
def a_():  return [stroke(bez((75, 52), ((75, 76), (62, 88), (46, 88)), ((28, 88), (16, 73), (16, 50)), ((16, 27), (28, 11), (46, 11)), ((62, 11), (75, 26), (75, 52)))), stem(75, 100)]
def r_():  return [stem(17, 100), stroke(bez((17, 48), ((19, 76), (34, 89), (50, 88)), ((62, 87), (68, 78), (68, 64))))]
def m_():  return [stem(17, 100), stem(69, 60), stroke(bez((17, 48), ((17, 76), (28, 89), (44, 89)), ((60, 89), (69, 78), (69, 54)))), stem(121, 60), stroke(bez((69, 48), ((69, 76), (81, 89), (96, 89)), ((112, 89), (121, 78), (121, 54))))]
def h_():  return [stem(17, ASC), stem(74, 60), stroke(bez((17, 48), ((17, 76), (32, 89), (47, 89)), ((64, 89), (74, 78), (74, 54))))]
def l_():  return [stroke(bez((17, ASC + 20), (17, 34), ((17, 18), (23, 11), (40, 12))), hi=ASC)]
def s_():  return [stroke(bez((73, 78), ((65, 86), (56, 89.5), (45, 89.5)), ((29, 89.5), (18, 83), (18, 71)), ((18, 57), (34, 54), (47, 50)), ((61, 46), (74, 41), (74, 28)), ((74, 15), (61, 10.5), (46, 10.5)), ((34, 10.5), (24, 13), (16, 19))), b=9.6)]
def W_():  return [stroke(bez((17, ASC + 20), (17, 54), ((17, 24), (28, 12), (43, 12)), ((60, 12), (72, 26), (72, 56)), (72, 100)), hi=ASC), stroke(bez((72, 100), (72, 56), ((72, 26), (84, 12), (101, 12)), ((116, 12), (127, 24), (127, 54)), (127, ASC + 20)), hi=ASC)]
GLYPH = dict(L=L_, u=u_, k=k_, e=e_, w=w_, a=a_, r=r_, m=m_, h=h_, l=l_, s=s_, W=W_)

def word(txt, gaps, soft=6.5):
    """The letters of txt side by side on the baseline: gaps are the hand-set spaces between them."""
    x, out = 0, []
    for i, c in enumerate(txt):
        g = rnd(fill_in(unary_union(GLYPH[c]()), 4), soft); b = g.bounds
        out.append(mv(g, x - b[0], 0)); x += b[2] - b[0] + (gaps[i] if i < len(gaps) else 0)
    return out, x
