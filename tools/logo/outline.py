"""outline.py - turns a closed outline made of many points into a few smooth curves, as compact SVG
path data (Schneider's fit). trace.py uses it for every shape in the logo."""
import numpy as np

def _fit(p, t0, t1, tol, out, depth=0):
    n = len(p)
    if n == 2 or np.hypot(*(p[-1] - p[0])) < .15 and n < 5:
        out.append((p[0] + (p[-1] - p[0]) / 3, p[0] + (p[-1] - p[0]) * 2 / 3, p[-1])); return
    d = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); u = d / d[-1]; q = None
    for _ in range(12):
        b0, b1, b2, b3 = (1 - u)**3, 3 * u * (1 - u)**2, 3 * u * u * (1 - u), u**3
        A0, A1 = b1[:, None] * t0, b2[:, None] * t1; r = p - ((b0 + b1)[:, None] * p[0] + (b2 + b3)[:, None] * p[-1])
        c = np.array([[np.sum(A0 * A0), np.sum(A0 * A1)], [np.sum(A0 * A1), np.sum(A1 * A1)]]); x = np.array([np.sum(A0 * r), np.sum(A1 * r)])
        det = np.linalg.det(c); L = d[-1]
        a, b = np.linalg.solve(c, x) if abs(det) > 1e-9 else (L / 3, L / 3)
        if a < L * .02 or b < L * .02 or a > L * 1.5 or b > L * 1.5: a = b = L / 3
        q = [p[0], p[0] + t0 * a, p[-1] + t1 * b, p[-1]]
        e = b0[:, None] * q[0] + b1[:, None] * q[1] + b2[:, None] * q[2] + b3[:, None] * q[3] - p; err = np.hypot(*e.T); m = int(np.argmax(err))
        if err[m] < tol: out.append((q[1], q[2], q[3])); return
        d1 = 3 * ((1 - u)**2)[:, None] * (q[1] - q[0]) + 6 * (u * (1 - u))[:, None] * (q[2] - q[1]) + 3 * (u * u)[:, None] * (q[3] - q[2])
        d2 = 6 * (1 - u)[:, None] * (q[2] - 2 * q[1] + q[0]) + 6 * u[:, None] * (q[3] - 2 * q[2] + q[1])
        den = np.sum(d1 * d1, 1) + np.sum(e * d2, 1); u = np.clip(np.where(np.abs(den) > 1e-9, u - np.sum(e * d1, 1) / den, u), 0, 1); u = np.maximum.accumulate(u)
    m = min(max(m, 1), n - 2); w = min(3, m, n - 1 - m); a, b = p[m - w], p[m + w]; t = a - b; t = t / (np.hypot(*t) or 1)
    _fit(p[:m + 1], t0, t, tol, out, depth + 1); _fit(p[m:], -t, t1, tol, out, depth + 1)
def _ring(co, tol):
    # even spacing, then break points: hard corners, and the places where a tight bend meets a slow one
    # (a soft corner meeting a stem). Each piece in between is one calm curve, so nothing wobbles.
    q = np.array(co, float); L = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(q, axis=0).T))]); n = max(16, int(L[-1] / .8)); s = np.linspace(0, L[-1], n, endpoint=False)
    p = np.column_stack([np.interp(s, L, q[:, 0]), np.interp(s, L, q[:, 1])]); h = L[-1] / n
    def ang(k): f, b = np.roll(p, -k, 0) - p, p - np.roll(p, k, 0); return (np.arctan2(f[:, 1], f[:, 0]) - np.arctan2(b[:, 1], b[:, 0]) + np.pi) % (2 * np.pi) - np.pi
    turn = np.abs(ang(2)); hard = [i for i in range(n) if turn[i] > .9 and turn[i] >= max(turn[(i + k) % n] for k in range(-3, 4))]; cor = []
    for i in hard:
        if not cor or i - cor[-1] > 3: cor.append(i)
    cur = ang(4) / (4 * h); cur = sum(np.roll(cur, k) for k in range(-2, 3)) / 5; lvl = (np.abs(cur) > 1 / 14) * np.sign(cur); cut = {i: True for i in cor}
    for i in range(n):
        if lvl[i] != lvl[i - 1] and all(min((i - c) % n, (c - i) % n) > 5 for c in cut): cut[i] = False
    if not cut: cut = {int(np.argmin(p[:, 0])): False}
    ks = sorted(cut); segs = []
    def tan(i, d, is_cor):
        t = p[(i + 2 * d) % n] - p[i] if is_cor else (p[(i + 2) % n] - p[i - 2]) * d
        return t / (np.hypot(*t) or 1)
    for a, b_ in zip(ks, ks[1:] + [ks[0] + n]):
        g = p[[i % n for i in range(a, b_ + 1)]]; _fit(g, tan(a, 1, cut[a]), tan(b_ % n, -1, cut[b_ % n]), tol, segs)
    return p[ks[0]], segs
def ring(co, tol):
    """One closed outline as path data, relative commands on a 0.1 grid."""
    o = []
    def num(v): return ('%.1f' % (v / 10)).rstrip('0').rstrip('.').replace('-0.', '-.').lstrip('0') or '0'
    def put(cmd, pts, cur):
        t = ''
        for x, y in pts:
            for v in (round(x * 10) - cur[0], round(y * 10) - cur[1]): a = num(v) if v else '0'; t += a if (not t or a[0] == '-' or (a[0] == '.' and '.' in t.split(' ')[-1].split('-')[-1])) else ' ' + a
        o.append(cmd + t); return (round(pts[-1][0] * 10), round(pts[-1][1] * 10))
    st, segs = _ring(co, tol); cur = put('M', [st], (0, 0))
    for c1, c2, e in segs:
        ch = e - np.array(cur) / 10; ln = np.hypot(*ch) or 1; dev = max(abs(np.cross(np.append(ch, 0), np.append(c - np.array(cur) / 10, 0))[2]) / ln for c in (c1, c2))
        cur = put('l', [e], cur) if dev < .06 else put('c', [c1, c2, e], cur)
    return ''.join(o) + 'z'
