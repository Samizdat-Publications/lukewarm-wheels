// 51f-living-room.js - the living room's furniture: a walnut bookcase of real books, three-seat
// leather sofa with piped cushions, race posters framed under glass, a record cabinet with a radio
// on it, a lamp, and the odds and ends (globe, trophy, tin robot, plant) that break up a shelf.
// Local frame: the bookcase stands on the north wall (z = 0), the sofa on the side wall (x = 0).
(function (HW) {
  const BRASS = 0xa9803c;

  // A bound book standing on its tail, spine to +z: rounded spine, boards that overhang the pages,
  // and a page block sunk between them. k picks one of the thirty printed spines.
  function book(K, k, w, h, d, flip) {
    const c = [], u0 = (k % 15) / 16 + 0.002, u1 = u0 + 0.0585, v1 = k < 15 ? 0.998 : 0.498, v0 = v1 - 0.462, vb = v1 - 0.485, T = window.THREE;
    const add = (g, uv) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const q = uv(u.getX(i), u.getY(i)); u.setXY(i, q[0], q[1]); } c.push(g); };
    const N = 6, P = [], U = [], n = [], I = [], S = [], r = Math.min(0.6, w * 0.18);
    for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * 2, z = d / 2 + r * Math.sqrt(1 - a * a * 0.96) - r * 0.2, nx = a * 0.85, nz = Math.sqrt(1 - nx * nx); for (const y of [0, 1]) { P.push(a * w / 2, (y - 0.5) * h, z); n.push(nx, 0, nz); const f = flip ? 1 - i / N : i / N; U.push(u0 + f * (u1 - u0), v0 + y * (v1 - v0)); S.push((0.30 + 0.70 * Math.pow(1 - a * a, 0.6)) * (y ? 0.9 : 0.55)); } if (i < N) { const q = i * 2; I.push(q, q + 2, q + 3, q, q + 3, q + 1); } }
    const sp = new T.BufferGeometry(); sp.setAttribute('position', new T.Float32BufferAttribute(P, 3)); sp.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); sp.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); sp.setIndex(I); sp.userData.shade = S; c.push(sp);
    const t = 0.22; for (const s of [-1, 1]) { const b = K.bev(t, h, d, 0.05); b.translate(s * (w - t) / 2, 0, 0); add(b, () => [(u0 + u1) / 2, vb]); }
    const pg = K.bev(w - t * 2, h - 0.7, d - 0.8, 0.02, 2); pg.translate(0, 0, 0.1); add(pg, (a, b) => [0.9405 + 0.056 * (((a * 0.07) % 1 + 1) % 1), ((b * 0.05) % 1 + 1) % 1]);
    return c;
  }

  HW.livingRoom = function (K, mats, { ez, F, flip, rng }) {
    const T = window.THREE, W = 170, D = 31, HH = 186, x0 = 52, xc = x0 + W / 2, wood = { bin: 'wood' }, P = HW.prints.P, uv = (r) => HW.prints.uv(P, r);
    // ---- the bookcase: every board cut separately, with the grain along it
    for (const x of [x0 + 1.3, xc, x0 + W - 1.3]) K.box(2.4, HH - 4, D - 0.6, x, (HH - 4) / 2 + F, D / 2, 0xffffff, { bin: 'wood', r: 0.22 });
    for (let i = 0; i < 9; i++) K.box(W / 9 - 0.25, HH - 8, 0.8, x0 + (i + 0.5) * W / 9, HH / 2, 3.5, 0xb0a090, { bin: 'wood', r: 0.12, g: 1 });
    for (const x of [x0 + 1.6, xc, x0 + W - 1.6]) K.box(4.4, HH - 13, 1.8, x, HH / 2 + 3 + F, D + 0.7, 0xf6ece2, { bin: 'wood', r: 0.3 });
    K.box(W + 1, 9.4, 1.8, xc, 4.7 + F, D + 0.8, 0xe8ddd2, { bin: 'wood', r: 0.35 }).box(W + 8, 2.4, D + 6, xc, HH + 1.2, D / 2 + 3, 0xf2e8de, { bin: 'wood', r: 0.6 }).box(W + 1, 7, 1.8, xc, HH - 5.5, D + 0.8, 0xf2e8de, { bin: 'wood', r: 0.3 });
    const corn = [[0.2, 4.6, 0.8], [3, 4.6], [3.2, 4], [2.4, 2.6, 0.7], [1, 1.2, 0.7], [1, 0.5], [0, 0, 0.6]]; K.add(K.mould(corn, W + 4), x0 - 2, HH - 4, D + 1.6, 0xf2e8de, wood);
    K.shade(W + 44, D + 46, xc, F + 0.09, D / 2 + 3).foot(W + 1, D + 1.6, xc, F + 0.11, D / 2 + 0.8, { soft: 9 }).shade(26, HH + 40, x0 + W + 9, HH / 2, 0.25, { wall: true }).shade(26, HH + 40, x0 - 9, HH / 2, 0.25, { wall: true });
    const heroes = { '0,0': 'robot', '0,1': 'radio', '1,0': 'globe', '1,1': 'trophy', '2,0': 'plant', '2,1': 'photo', '3,1': 'clock', '4,0': 'jar' };
    const put = (k, w, h, d, x, y, z, o = {}) => { const l = 0.66 + rng() * 0.24, col = new T.Color(l, l * (0.96 + rng() * 0.05), l * (0.88 + rng() * 0.08)); for (const g of book(K, k, w, h, d, flip)) K.add(g, x, y, z, col, Object.assign({ bin: 'spine' }, o)); };
    for (let r = 0; r < 5; r++) for (let b = 0; b < 2; b++) {
      const y = 9 + r * 35.5 + F, a = x0 + 3.2 + b * (W / 2 - 0.9), e = a + W / 2 - 5.2, hero = heroes[r + ',' + b], base = y + 1.1;
      K.box(W / 2 - 3, 2.1, D - 1.4, (a + e) / 2, y, D / 2 + 0.2, 0xffffff, { bin: 'wood', r: 0.2 }).box(W / 2 - 3, 2.5, 1.2, (a + e) / 2, y, D + 0.1, 0xf6ece2, { bin: 'wood', r: 0.35 });
      // books come in runs that belong together, then a lean, a gap or a pile
      let x = a + 0.5, enc = r === 3 && b === 0; const stop = hero ? e - 29 : e - 7 - 10 * rng();
      while (x < stop) {
        if (enc) { for (const k of [12, 20, 24, 28]) { put(k, 5.2, 27.5, 20, x + 2.6, base + 13.8, D - 11.6); x += 5.35; } enc = false; continue; }
        const q = rng();
        if (q < 0.1 && stop - x > 27) { let t = base; const n = 3 + (rng() * 3 | 0); for (let i = 0; i < n; i++) { const th = 2.2 + rng() * 2.2, l = 20 + rng() * 5; put(rng() * 30 | 0, th, l, 16, x + 13 + rng() * 1.6, t + th / 2, D - 11 + rng() * 2, { rz: -Math.PI / 2 }); t += th + 0.05; } x += 27; continue; }
        const run = 1 + (rng() * 3 | 0), hh = 17.5 + rng() * 10, dd = Math.min(23, hh * (0.64 + rng() * 0.12)), pull = 2 + rng() * 3;
        for (let i = 0; i < run && x < stop; i++) { const w = 1.5 + rng() * rng() * 5.4, h = Math.min(31, hh + rng() * 1.6), k = rng() * 30 | 0; put(k === 12 || k === 20 || k === 24 || k === 28 ? 5 : k, w, h, dd, x + w / 2, base + h / 2, D - pull - dd / 2 - rng() * 1.1, { rz: (rng() - 0.5) * 0.012 }); x += w + 0.06; }
        if (rng() < 0.28 && stop - x > 9) { const w = 1.8 + rng() * 2, h = 19 + rng() * 6, l = 0.13 + rng() * 0.16; put(rng() * 30 | 0, w, h, 15, x + (w * Math.cos(l) + h * Math.sin(l)) / 2, base + (h * Math.cos(l) + w * Math.sin(l)) / 2, D - 11, { rz: l }); x += w * Math.cos(l) + h * Math.sin(l) + 0.5 + rng() * 2; }
      }
      if (hero) hero3(K, hero, e - 14, base, D - 13, 1, flip);
    }

    // ---- pictures: a mitred moulding, a mount, paper that has moved a little, and glass over it
    const M = [[0, -1.2, 0.35], [0, 1.6, 0.8], [0.5, 2.3], [1.4, 2.4], [2.0, 1.7, 0.7], [2.5, 1.9], [3.0, 1.4], [3.2, 0.4, 0.45]];
    const picture = (w, h, rect, x, y, z, o = {}) => {
      const c = Math.cos(o.ry || 0), s = Math.sin(o.ry || 0), lift = (k) => [x + s * k, y - Math.sin(o.rx || 0) * k, z + c * Math.cos(o.rx || 0) * k], a = lift(1.6), b = lift(0.5), sd = x + z;
      K.add(K.frame(w + 6, h + 6, M), a[0], a[1], a[2], o.wood || 0xc8b8a8, { bin: 'wood', ry: o.ry, rx: o.rx });
      K.print(w, h, rect, b[0], b[1], b[2], { flip, ry: o.ry, rx: o.rx, seg: 8, warp: (u, t) => 0.55 * K.noise(u * 1.7 + sd, t * 1.3, 4) + 0.4, ao: (px, py) => 0.55 + 0.45 * K.clamp((y + h / 2 - py) / 5, 0, 1) });
      if (!o.rx) K.shade(w + 26, h + 26, x + (s ? 0.3 : 1.5), y - 4, z + (s ? 0 : -1.7), { wall: true, ry: o.ry, ao: 0.95 });
    };
    picture(56, 80, uv(P.poster(1)), x0 + W + 52, 148, 2); picture(56, 80, uv(P.poster(0)), x0 + W + 128, 148, 2);
    picture(48, 69, uv(P.poster(2)), x0 + W + 40, 37.6 + F, 11.2, { rx: -0.2 }); K.shade(78, 40, x0 + W + 40, F + 0.1, 15);
    picture(50, 72, uv(P.poster(0)), 2, 160, ez * 0.32, { ry: Math.PI / 2 }); picture(50, 72, uv(P.poster(1)), 2, 160, ez * 0.32 + 74, { ry: Math.PI / 2 });

    // ---- the record cabinet: one sheet of veneer matched across two doors, on turned legs
    const cx = x0 + W + 150, cy = 34 + F, w1 = 51.2;
    K.box(108, 1.8, 41, cx, cy + 21, 21.5, 0xffffff, { bin: 'wood', r: 0.35 }).box(108, 1.8, 41, cx, cy - 21, 21.5, 0xe8ddd2, { bin: 'wood', r: 0.35, ao: 0.7 });
    for (const s of [-1, 1]) {
      K.box(1.8, 40, 40, cx + s * 53.1, cy, 21.5, 0xffffff, { bin: 'wood', r: 0.3 }).box(w1, 39.4, 1.8, cx + s * 26.0, cy, 40.9, 0xffffff, { bin: 'wood', r: 0.28, g: 0, u: 40 + s * 26, v: 12 });
      K.lathe([[0.3, 0], [1.4, 0.4], [1.4, 1.4], [0.7, 2.4], [0.7, 3.2]], cx + s * 3.6, cy + 1, 41.8, BRASS, { rx: Math.PI / 2, order: 'XYZ', bin: 'metal', n: 18 });
      for (const z of [6, 37]) K.lathe([[0.9, 0], [1.1, 0.2], [2.1, 10], [2.3, 12.5]], cx + s * 46, F, z, 0xb09a86, { bin: 'wood', n: 14, rz: s * 0.09 }).foot(1.7, 1.7, cx + s * 46, F + 0.11, z, { soft: 5 });
    }
    K.box(106, 40, 1, cx, cy, 39.2, 0x060302, { r: 0, bin: 'matte', ao: 0.2 }).shade(142, 78, cx, F + 0.08, 24).shade(100, 34, cx, F + 0.1, 22).shade(150, 30, cx, 13, 0.4, { wall: true });
    const top = cy + 21.9; hero3(K, 'radio', cx - 30, top, 24, 1.3, flip); hero3(K, 'plant', cx + 38, top, 22, 1.5, flip); hero3(K, 'photo', cx + 9, top, 18, 1.15, flip);
    [[0, 0x8a3b28], [0.9, 0x31485a], [1.7, 0xb9a878], [2.5, 0x3c4a35], [3.2, 0x5a2c30]].forEach(([y, c], i) => K.box(31, 0.7, 31, cx + 6 + (i % 2) * 0.8, top - 41 + y, 22, c, { r: 0.1 }));

    sofa(K, 210, Math.min(ez, 330) - 25, F);
    // ---- the lamp in the corner, already on: brass column, pleated shade, flex along the skirting
    K.lathe([[14.5, 0], [14.8, 0.6], [14.2, 1.5], [9, 2.4], [3, 3.4], [1.9, 5], [1.2, 8], [1.15, 60], [1.7, 61], [1.7, 63], [1.15, 64], [1.05, 140], [2.2, 141], [2.2, 146], [0.7, 148]], 26, F, 36, BRASS, { bin: 'metal', n: 28 });
    { const n = 60, g = K.sheet(n * 2, 6, [150, 28], (u, t) => { const a = -u * 6.28318, r = (15 + 9.5 * (1 - t)) * (1 + 0.016 * Math.sin(a * n)); return [Math.cos(a) * r, t * 28, Math.sin(a) * r]; }); K.add(g, 26, 144, 36, 0xffffff, { bin: 'glow' }); }
    for (const [r, y] of [[24.6, 144], [15.1, 172]]) K.add(new T.TorusGeometry(r, 0.45, 6, 48), 26, y, 36, 0xa58c5c, { rx: Math.PI / 2, bin: 'cloth' });
    K.limb([[26, F + 0.8, 22, 0.35], [34, F + 0.5, 14, 0.35], [46, F + 0.5, 12, 0.35], [49, F + 0.6, 5, 0.35]], 0x5b4a34, { bin: 'gloss', sides: 6 }).shade(50, 50, 26, F + 0.1, 36).foot(29, 0, 26, F + 0.12, 36, { round: true });
  };

  // Three seats of old brown leather, built facing +z and turned to stand on the side wall.
  function sofa(K, sl, zc, F) {
    const T = window.THREE, L = { bin: 'leather' }, hide = 0x8a6248, seat = 0x9a6f52, sm = K.step, N = K.noise, dk = 0x120a06, arm = 25, inner = sl - 2 * arm, cw = inner / 3 - 0.7;
    K.at(1.5, F, zc, Math.PI / 2);
    // welt: a cord sewn into the seam round one face of a cushion
    const welt = (g, f, e, x, y, z, o, col = hide) => { const pts = [], m = 8; for (const [i, s] of [[0, 1], [1, 1], [0, -1], [1, -1]]) for (let k = 0; k < m; k++) { const t = (k / m * 2 - 1) * 0.985 * s, p = g.userData.at(f, e, i ? -t : s, i ? s : t); pts.push([p[0], p[1], p[2], 0.42]); } K.limb(pts, col, Object.assign({ closed: true, steps: 64, sides: 5, bin: 'leather', at: [x, y, z] }, o)); };
    // carcass: base, back, and the dark between everything
    const base = K.cushion(sl - 6, 21, 84, 3, 5, (p) => 0.25 * N(p[0] * 0.09, p[1] * 0.2, 3), [-2, -3]); K.occ(base, (x, y, z, nx, ny) => 0.3 + 0.7 * sm(-11, 1, y) * (ny > 0.5 ? 0.12 : 1)); K.add(base, 0, 19, 44, hide, L);
    // two seams down the front of it, and brass nails along the bottom edge, one or two gone
    for (const a of [-0.335, 0.335]) K.limb([-0.96, -0.5, 0, 0.5, 0.96].map((b) => { const p = base.userData.at(2, 1, a + 0.002 * Math.sin(b * 5), b); return [p[0], p[1], p[2] + 0.05, 0.34]; }), hide, { bin: 'leather', at: [0, 19, 44], steps: 8, sides: 6 });
    for (let i = 0, n = 46; i < n; i++) { if (i === 11 || i === 33) continue; const p = base.userData.at(2, 1, (i + 0.5) / n * 1.9 - 0.95 + 0.002 * N(i * 3.1, 1, 2), -0.80 + 0.012 * N(i * 1.7, 4, 1)); K.lathe([[0.62, 0], [0.42, 0.3], [0, 0.42]], p[0], 19 + p[1], 44 + p[2] - 0.05, 0x9a7638, { bin: 'metal', n: 7, rx: Math.PI / 2 }); }
    K.box(inner + 2, 14, 58, 0, 34, 42, dk, { r: 0, bin: 'matte', ao: 0.15 });
    const back = K.cushion(sl - 14, 74, 22, 9, 4.5, (p, n) => 0.5 * N(p[0] * 0.05, p[1] * 0.08, 5) + 0.7 * n[1], [-2, -3]); K.occ(back, (x, y, z, nx, ny, nz) => (nz > 0.4 ? sm(12, 34, y) * 0.8 + 0.2 : 1) * (0.4 + 0.6 * sm(-37, 10, y))); K.add(back, 0, 46, 15, hide, { bin: 'leather', rx: -0.07 });
    for (const s of [-1, 1]) {
      // an arm: an upright panel with a fat stuffed roll along the top of it
      const x = s * (sl / 2 - arm / 2), up = K.cushion(arm - 5, 48, 84, 4, 4.5, (p) => 0.35 * N(p[1] * 0.09, p[2] * 0.07, 8 + s), [-2, -3]);
      K.occ(up, (a, y, z, nx) => (nx * s < -0.3 ? 0.35 : 1) * (0.35 + 0.65 * sm(-24, 4, y))); K.add(up, x, 32, 45, hide, L);
      const roll = K.cushion(arm + 1, 18, 88, 8.9, 2.9, (p, n, e) => 0.35 * N(p[0] * 0.1, p[2] * 0.09, 2 + s) + 0.30 * N(p[0] * 0.5, p[2] * 0.22, 7) * sm(9, 0, Math.abs(Math.abs(p[2]) - 34)) + 0.55 * Math.max(0, n[1]), [-3]);
      K.occ(roll, (a, y, z, nx, ny) => 0.45 + 0.55 * sm(-0.7, 0.25, ny)); K.add(roll, x, 58, 45, seat, L); welt(roll, 2, 1, x, 58, 45, {});
      K.add(K.bev(7, 8, 7, 0.8, 1), s * (sl / 2 - 10), 4, 80, 0x8f7c6c, { bin: 'wood' }).add(K.bev(7, 8, 7, 0.8, 1), s * (sl / 2 - 10), 4, 9, 0x8f7c6c, { bin: 'wood' }).foot(7, 7, s * (sl / 2 - 10), 0.13, 80).foot(7, 7, s * (sl / 2 - 10), 0.13, 9);
    }
    for (let k = 0; k < 3; k++) {
      const x = (k - 1) * (inner / 3), sag = [1.8, 3.4, 2.4][k], off = [2, -4, 5][k], w2 = cw / 2;
      // seat: crowned, hollowed where people sit, gathered along the seams, with fine radiating creases
      const s = K.cushion(cw, 17, 66, 5.2, 2.5, (p, n, e) => {
        const u = p[0] / w2, v = p[2] / 33, q = Math.hypot(p[0] - off, (p[2] - 6) * 0.9), an = Math.atan2(p[2] - 6, p[0] - off);
        const crown = 3.1 * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v), hol = sag * Math.exp(-q * q / 210), cr = 0.34 * Math.max(0, N(an * 5 + k * 7, q * 0.05, k)) * sm(4, 14, q) * sm(30, 18, q);
        const gather = 0.42 * N(p[0] * 0.55 + k * 9, p[2] * 0.55, 1.5) * sm(7, 0.4, e);
        return Math.abs(n[1]) > 0.35 ? (n[1] > 0 ? crown - hol - cr + gather : 0) : 1.1 * (1 - Math.pow(p[1] / 8.5, 2)) + 0.4 * N(p[0] * 0.3 + k * 5, p[1] * 0.5, p[2] * 0.3) + gather;
      }, [-2, -3]);
      K.occ(s, (px, y, z, nx, ny, nz) => { const q = Math.hypot(px - off, (z - 6) * 0.9); return (1 - 0.75 * Math.abs(nx)) * (1 - 0.82 * sm(-13, -27, z)) * (nz > 0.4 ? 0.45 + 0.55 * sm(-9, 3, y) : 1) * (1 - 0.10 * Math.exp(-q * q / 200)) * (1 - 0.35 * sm(w2 - 3, w2 + 1, Math.abs(px))); });
      K.add(s, x, 38, 53, seat, { bin: 'leather', ry: (k - 1) * 0.008 }); welt(s, 1, 1, x, 38, 53, { ry: (k - 1) * 0.008 }); welt(s, 1, -1, x, 38, 53, { ry: (k - 1) * 0.008 });
      // back: plump at the bottom, creased across where it has slumped
      const b = K.cushion(cw, 46, 19, 7, 2.6, (p, n, e) => {
        const u = p[0] / w2, v = p[1] / 23; if (n[2] < 0) return 0;
        const slump = 4.6 * Math.max(0, 1 - u * u) * Math.max(0, 1 - Math.pow(v + 0.28, 2)), fold = 0.65 * Math.exp(-Math.pow((p[1] - 7 - 3 * N(p[0] * 0.09, k, 1)) / 1.5, 2)) + 0.5 * Math.exp(-Math.pow((p[1] + 9 - 4 * N(p[0] * 0.07, k, 6)) / 1.2, 2)) * sm(-1, 0.4, N(p[0] * 0.08, k, 9));
        return slump * n[2] - fold * n[2] + 0.45 * N(p[0] * 0.5 + k * 3, p[1] * 0.5, 2.5) * sm(7, 0.4, e) + 0.35 * N(p[0] * 0.12, p[1] * 0.14, k);
      }, [-2, -3]);
      K.occ(b, (px, y, z, nx, ny, nz) => (1 - 0.72 * Math.abs(nx)) * (0.18 + 0.82 * sm(-22, -9, y)) * (1 - 0.35 * sm(w2 - 3, w2 + 1, Math.abs(px))));
      K.add(b, x, 66, 30, seat, { bin: 'leather', rx: -0.17, rz: (k - 1) * -0.012 }); welt(b, 2, 1, x, 66, 30, { rx: -0.17, rz: (k - 1) * -0.012 });
    }
    // scatter cushions, and a wool throw over the near arm
    const pil = (x, z, col, rx, ry, rz) => { const g = K.cushion(40, 38, 9, 4, 2, (p, n) => { const u = p[0] / 20, v = p[1] / 19; return 5 * Math.max(0, 1 - u * u) * Math.max(0, 1 - v * v) - 1.3 * u * u * v * v + 0.4 * N(p[0] * 0.25, p[1] * 0.25, x); }); K.occ(g, (a, y) => 0.45 + 0.55 * sm(-19, -6, y)); K.add(g, x, 68, z, col, { bin: 'cloth', rx, ry, rz }); };
    pil(inner / 2 - 19, 46, 0xc08a3a, -0.34, -0.42, 0.10); pil(-inner / 2 + 20, 46, 0x4f7f78, -0.34, 0.40, -0.08);
    const ax = sl / 2 - arm / 2, R = 15.7, wide = 46, path = (t) => { const s = (t - 0.5) * 118, half = Math.PI * R / 2; if (Math.abs(s) < half) return [Math.sin(s / R) * R, 54 + Math.cos(s / R) * R]; const q = Math.abs(s) - half; return [Math.sign(s) * (R + 0.6 - 1.6 * Math.min(1, q / 12)), 54 - q]; };
    const th = K.sheet(56, 60, [wide, 118], (u, t) => { const q = path(t), f = 0.9 * N(u * 5, t * 1.5, 3) + 0.5 * N(u * 13, t * 3, 5), e = Math.hypot(q[0], Math.max(0, q[1] - 54)) || 1; return [q[0] * (1 + f * 0.05) + (q[1] < 54 ? f * 0.7 * Math.sign(q[0]) : 0), q[1] + (q[1] > 54 ? f * 0.3 + 0.5 : 0), (u - 0.5) * wide * (1 + 0.05 * Math.sin(t * 9))]; });
    const band = [[-23, 0xb9a16c], [-17, 0x7c2f20], [-13, 0xb9a16c], [-11.5, 0x2e4a48], [-10, 0xb9a16c], [10, 0x2e4a48], [11.5, 0xb9a16c], [13, 0x7c2f20], [17, 0xb9a16c]].map(([z, c]) => [z, new T.Color(c)]);
    K.add(th, ax, 0.5, 52, 0xffffff, { bin: 'cloth', tint: (x, y, z, nx, ny, nz) => { let c = band[0][1]; for (const b of band) if (z >= b[0]) c = b[1]; const row = Math.abs(((y + 200) % 13) - 6.5) < 0.9 && y < 52 ? 0.7 : 1, s = (x < 0 && y < 45 ? 0.35 : 1) * (0.62 + 0.38 * sm(4, 40, y)); return [c.r * row * s, c.g * row * s, c.b * row * s]; } });
    K.shade(sl + 46, 128, 0, 0.1, 50).shade(sl - 6, 78, 0, 0.12, 46).shade(sl + 50, 40, 0, 62, -1.2, { wall: true });
    K.at(0, 0, 0);
  }

  // things that break up a shelf: strong outlines first, detail second. s scales about the foot
  function hero3(K, what, x, y, z, s, flip) {
    const T = window.THREE, P = HW.prints.P, uv = (r) => HW.prints.uv(P, r), M = { bin: 'metal' }, G = { bin: 'gloss' };
    const b = (w, h, d, a, e, f, c, o) => K.box(w * s, h * s, d * s, x + a * s, y + e * s, z + f * s, c, o), c = (r0, r1, h, a, e, f, col, o) => K.cyl(r0 * s, r1 * s, h * s, x + a * s, y + e * s, z + f * s, col, o), la = (p, a, e, f, col, o) => K.lathe(p.map((q) => [q[0] * s, q[1] * s]), x + a * s, y + e * s, z + f * s, col, o);
    if (what === 'trophy') {
      b(9, 4, 9, 0, 2, 0, 0x6a5444, { bin: 'wood', r: 0.4 }); b(5, 1.8, 0.2, 0, 2, 4.6, 0xb89346, M);
      la([[3.4, 0], [3.5, 0.5], [2.6, 1.1], [1, 2.2], [0.75, 3.6], [1.3, 4.4], [0.8, 5.2], [1.4, 6], [4, 7.6], [5.6, 10], [6.2, 13], [6.5, 14.6], [6.2, 14.6], [5.8, 13], [5, 10], [0.2, 7]], 0, 4, 0, 0xc09a48, M);
      for (const k of [-1, 1]) K.limb([[x + k * 5.6 * s, y + 17 * s, z, 0.42 * s], [x + k * 8.8 * s, y + 17.6 * s, z, 0.42 * s], [x + k * 9 * s, y + 14 * s, z, 0.42 * s], [x + k * 5 * s, y + 12.4 * s, z, 0.42 * s]], 0xc09a48, M);
    } else if (what === 'globe') {
      la([[6.4, 0], [6.5, 0.4], [5.8, 1.2], [2.4, 2], [1, 3.4], [0.8, 4.6]], 0, 0, 0, 0xb29a86, { bin: 'wood', n: 26 });
      const g = new T.SphereGeometry(8.7 * s, 40, 26), r = uv(P.globe), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, K.mix(r[0], r[2], flip ? 1 - u.getX(i) : u.getX(i)), K.mix(r[1], r[3], u.getY(i))); K.occ(g, (px, py, pz, nx, ny) => 0.55 + 0.45 * K.step(-0.8, 0.3, ny)); K.add(g, x, y + 14.4 * s, z, 0xffffff, { bin: 'print', rz: -0.41, ry: flip ? 1.1 : -1.4, order: 'ZYX' });
      K.add(new T.TorusGeometry(9.5 * s, 0.34 * s, 8, 48, Math.PI * 1.08), x, y + 14.4 * s, z, BRASS, { bin: 'metal', rz: -1.98 }); for (const k of [-1, 1]) K.cyl(0.4 * s, 0.4 * s, 1.4 * s, x + k * Math.sin(0.41) * 9.2 * s, y + (14.4 + k * Math.cos(0.41) * 9.2) * s, z, BRASS, { bin: 'metal', rz: -0.41, n: 8 });
    } else if (what === 'robot') HW.toy.robot(K, x, y, z, 1.35 * s, flip);
    else if (what === 'radio') {
      b(27, 15, 7.4, 0, 7.7, 0, 0x202327, { bin: 'gloss', r: 1.1 }); K.print(25.4 * s, 13.6 * s, uv(P.radio), x, y + 7.7 * s, z + 3.76 * s, { flip });
      for (const k of [-1, 1]) { K.add(new T.TorusGeometry(4.6 * s, 0.35 * s, 8, 36), x + k * 7.62 * s, y + 6 * s, z + 3.8 * s, 0x8f969a, M); b(1.2, 6.4, 1.3, k * 12.6, 17.2, 0, 0x8f969a, { bin: 'metal', r: 0.3 }); } b(26.4, 1.3, 1.7, 0, 20.2, 0, 0x2a2d31, { bin: 'gloss', r: 0.5 });
      K.limb([[x + 10 * s, y + 15 * s, z - 2.6 * s, 0.2 * s], [x - 9 * s, y + 31 * s, z - 3.4 * s, 0.11 * s]], 0xa8adb0, { bin: 'metal', sides: 6, steps: 4 }); for (let i = 0; i < 3; i++) c(0.75, 0.75, 0.8, -9 + i * 2.4, 15.5, 0.6, 0x8f969a, { bin: 'metal', n: 14 });
    } else if (what === 'photo') {
      for (const [r, a, w, h, ry] of [[P.snapA, -6, 10, 13.5, 0.22], [P.snapB, 6, 13, 9.4, -0.2]]) { const pr = [[0, -0.5, 0.4], [0, 0.6], [0.35, 0.9], [0.9, 0.7], [1.1, 0.2, 0.5]], rx = -0.2, yy = y + (h / 2 + 1) * s; K.add(K.frame((w + 2) * s, (h + 2) * s, pr), x + a * s, yy, z, a < 0 ? 0x7c6130 : 0x8f7462, { ao: 0.7, bin: a < 0 ? 'metal' : 'wood', rx, ry }).print(w * s, h * s, uv(r), x + a * s, yy, z + 0.15, { flip, rx, ry }).box((w + 1.4) * s, (h + 1.4) * s, 0.5 * s, x + a * s, yy, z - 0.45 * s, 0x1c1410, { rx, ry }); }
    } else if (what === 'clock') {
      const pr = [[7.4, 0], [7.4, 0.8], [7, 1.4], [5.9, 1.7], [5.5, 1.3], [5.4, 0.9]]; la(pr, 0, 7.8, -0.6, 0xb79048, { bin: 'metal', rx: Math.PI / 2, n: 40 }); c(7.2, 7.2, 4.4, 0, 7.8, -2.6, 0x6b3a28, { bin: 'gloss', rx: Math.PI / 2, n: 32 });
      const g = new T.CircleGeometry(5.6 * s, 40), r = uv(P.clock), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, K.mix(r[0], r[2], flip ? 1 - u.getX(i) : u.getX(i)), K.mix(r[1], r[3], u.getY(i))); K.add(g, x, y + 7.8 * s, z + 0.4 * s, 0xffffff, { bin: 'print' });
      for (const k of [-1, 1]) { K.ball(2.6 * s, x + k * 4 * s, y + 16 * s, z - 2.4 * s, 0xb79048, { bin: 'metal', n: 18 }); K.limb([[x + k * 3.6 * s, y + 2 * s, z - 2.4 * s, 0.4 * s], [x + k * 5.4 * s, y + 0.1, z - 1.6 * s, 0.5 * s]], 0xb79048, { bin: 'metal', steps: 3, sides: 8 }); }
    } else if (what === 'jar') {
      la([[4.6, 0], [5.6, 0.6], [6.6, 5], [6.9, 10], [6.2, 15], [4.2, 18.4], [3.6, 20], [4.1, 21.4], [3.7, 21.4], [3.2, 20], [3.4, 17]], 0, 0, 0, 0x3f6a72, { bin: 'gloss', n: 36, tint: (px, py, pz, nx, ny, nz, r, g, q) => { const t = K.step(10 * s, 15 * s, py + 1.2 * s * K.noise(px * 0.5, py * 0.2, pz * 0.5)); return [K.mix(r, 0.30, t), K.mix(g, 0.20, t), K.mix(q, 0.09, t)]; } });
    } else {
      la([[3.9, 0], [4.1, 0.3], [5.3, 8.2], [5.9, 8.2], [6.1, 8.8], [6.1, 10], [5.7, 10.1], [5.3, 9.4], [5, 8.6], [0.1, 8.6]], 0, 0, 0, 0xb0603a, { bin: 'matte', n: 30 });
      // a rubber plant: stems out of the soil, each leaf a folded blade with a pale rib
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4, lean = 2 + (k % 4) * 1.5, h = 13 + (k * 5 % 11) * 1.1, X = Math.cos(a), Z = Math.sin(a) * 0.8, len = (7.5 + (k % 3) * 1.6) * s, wd = (2.3 + (k % 2) * 0.5) * s, dip = 0.5 + 0.35 * (k % 3), px = x + X * lean * s, pz = z + Z * lean * s, py = y + h * s;
        K.limb([[x + X * 0.8 * s, y + 8 * s, z + Z * 0.8 * s, 0.32 * s], [x + X * lean * 0.6 * s, y + (h * 0.55 + 4) * s, z + Z * lean * 0.6 * s, 0.26 * s], [px, py, pz, 0.18 * s]], 0x6a7a3c, { bin: 'gloss', steps: 6, sides: 6 });
        const leaf = K.sheet(8, 4, [1, 1], (u, t) => { const w = wd * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.04)), 0.7) * (t - 0.5) * 2, r = u * len; return [r, 0.55 * r - dip * r * r / len * 1.1 + Math.abs(w) * 0.32, w]; });
        for (const q of [0, 1]) { const g = leaf.clone(); if (q) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } const n = g.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] = -n[i]; } K.add(g, px, py, pz, q ? 0x3f6a30 : 0x6b8444, { bin: 'gloss', ry: -a, tint: (lx, ly, lz) => (0.75 + 0.5 * Math.exp(-Math.abs(lz) / 0.16) + 0.12 * Math.sin(lx * 5)) * (0.7 + 0.3 * K.step(0, 4, lx)) }); }
      }
    }
  }
  HW.shelfHero = hero3;
})(window.HW);
