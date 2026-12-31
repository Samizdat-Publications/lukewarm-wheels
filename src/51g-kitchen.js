// 51g-kitchen.js - the kitchen round the Kitchen Table set: painted units under an oak worktop, a
// splashback laid tile by tile, a sink under the window, open shelf of crockery, fruit, a kettle, a
// tea towel and a big old fridge with the gallery on it. HW.kitchenTable then builds the joinery
// for the table and chair that the physics owns (37-furniture.js), at exactly the size and place
// of their solids, in place of the plain boards 58 draws. Local frame: units along the north wall
// (z = 0), sink run along the side wall (x = 0) below the window.
(function (HW) {
  const GREEN = 0x4a6650, BRASS = 0xb08a45, DARK = 0x0b0d0a, TOP = 90;

  // a shaker door or drawer front, facing +z about its middle: frame, sunk panel, dark gap round it
  function front(K, w, h, x, y, z, ry, knob) {
    const s = Math.sin(ry), c = Math.cos(ry), at = (a, k) => [x + c * a + s * k, z - s * a + c * k], P = { bin: 'paint', ry, r: 0.25 }, st = Math.min(6.5, h * 0.24), W = w - 0.7, H = h - 0.7;
    const put = (bw, bh, bd, a, b, k, o) => { const q = at(a, k); K.box(bw, bh, bd, q[0], y + b, q[1], GREEN, Object.assign({}, P, o)); };
    put(W - 2 * st + 1, H - 2 * st + 1, 0.8, 0, 0, -0.55, { r: 0, ao: 0.82 });
    for (const e of [-1, 1]) { put(st, H, 2, e * (W - st) / 2, 0, 0, { g: 1 }); put(W - 2 * st - 0.05, st, 1.96, 0, e * (H - st) / 2, 0); }
    if (!knob) return;
    const q = at(knob[0], 1), o = { rx: Math.PI / 2, order: 'YXZ', ry, bin: 'metal' };
    if (knob[2]) { const g = new window.THREE.SphereGeometry(4.4, 20, 8, 0, Math.PI, 0, Math.PI / 2); K.add(g, q[0], y + knob[1] - 0.6, q[1], BRASS, { bin: 'metal', sy: 0.62, sz: 0.55, ry }); }
    else K.lathe([[1.1, 0], [1.2, 0.3], [0.55, 0.7], [0.6, 1.5], [1.5, 2.1], [1.7, 2.7], [1.3, 3.3], [0, 3.5]], q[0], y + knob[1], q[1], BRASS, Object.assign({ n: 20 }, o));
  }
  // turned things run from the middle of the foot, out, up and over the rim to the middle again
  const plate = (r) => [[0, 0.4], [r * 0.46, 0.4], [r * 0.48, 0], [r * 0.54, 0], [r * 0.56, 0.45], [r * 0.7, 1.2], [r * 0.97, 2.2], [r, 2.35], [r * 0.99, 2.5], [r * 0.975, 2.47], [r * 0.968, 2.45], [r * 0.935, 2.33], [r * 0.93, 2.3], [r * 0.845, 2.05], [r * 0.835, 2.02], [r * 0.72, 1.7], [r * 0.6, 1.0], [r * 0.52, 0.9], [0, 0.9]];
  const china = (r, band, rim) => (x, y, z, nx, ny, nz, R, G, B) => { const q = Math.hypot(x, z); return y > 1.95 && q > r * 0.84 && q < r * 0.932 ? band : q > r * 0.97 ? rim || band : [R, G, B]; };
  const rgb = (h) => { const c = new window.THREE.Color(h); return [c.r, c.g, c.b]; };

  function apple(K, x, y, z, r, red, tilt) {
    const pts = [[0, -0.76], [0.2, -0.86], [0.42, -0.84], [0.72, -0.6], [0.95, -0.12], [1, 0.22], [0.88, 0.62], [0.6, 0.86], [0.34, 0.9], [0.14, 0.76], [0, 0.6]].map((p) => [p[0] * r, p[1] * r]), a = rgb(red), b = rgb(0xc9a23c), g = rgb(0x8c9a3a);
    K.lathe(pts, x, y, z, 0xffffff, { bin: 'gloss', n: 30, rx: tilt, rz: tilt * 0.7, tint: (px, py, pz) => { const an = Math.atan2(pz, px), s = K.noise(an * 7, py * 0.25, r) * 0.5 + 0.5, t = K.step(0.30, 0.75, s * 0.8 + 0.35 * K.noise(px * 0.35, py * 0.3, pz * 0.35 + r) + 0.25), u = K.step(0.72, 0.95, py / r + 0.05) * 0.8, q = [0, 1, 2].map((i) => K.mix(K.mix(b[i], a[i], t), g[i], u)); return q; } });
    K.limb([[x + tilt * -0.5 * r, y + r * 0.62, z + tilt * 0.6 * r, 0.16], [x - tilt * 0.8 * r + 0.3, y + r * 1.25, z + tilt * r, 0.13]], 0x4a3018, { steps: 3, sides: 6 });
  }

  HW.kitchen = function (K, g, mats, F, flip) {
    const T = window.THREE, run = 360, x0 = 2, n = 6, w = run / n, rng = K.rng;
    // ---- the units, each a dark box with its doors a finger's width apart
    K.box(run, 10, 50, x0 + run / 2, 5 + F, 25, DARK, { r: 0, ao: 0.4 }).shade(run + 40, 40, x0 + run / 2, F + 0.08, 58).shade(run + 14, 22, x0 + run / 2, F + 0.1, 53);
    K.box(run, 78, 55, x0 + run / 2, 48.6, 27.5, DARK, { r: 0, ao: 0.4 }).box(1.8, 86, 58, x0 + run + 0.6, 43.6, 29, GREEN, { bin: 'paint', g: 1 });
    for (let k = 0; k < n; k++) {
      const cx = x0 + w * (k + 0.5), side = (k % 2 ? -1 : 1) * (w / 2 - 6);
      if (k === 3) [[17.5, 78.5], [28, 55.5], [30, 26.5]].forEach(([h, y]) => front(K, w, h, cx, y, 56.2, 0, [0, h > 20 ? h / 2 - 4 : 0, 1]));
      else { front(K, w, 17.5, cx, 78.5, 56.2, 0, k === 1 ? null : [0, 0, 1]); front(K, w, 58, cx, 40.5, 56.2, 0, [side, 20]); }
    }
    // worktop: oak staves with a rounded nose, oiled dark where it is used
    const stave = (len, x, z, along, nose) => { for (let i = 0; i < 5; i++) { let s = -len / 2; while (s < len / 2 - 1) { const l = i === 4 ? len : Math.min(len / 2 - s, 60 + rng() * 90), m = s + l / 2, off = (i - 2) * 12.4, c = 0.74 + rng() * 0.24, col = new T.Color(c, c * 0.97, c * 0.93); if (along) K.box(l - 0.03, 3.8, 12.38, x + m, TOP - 1.9, z + off, col, { bin: 'oak', r: i === 4 ? 0.8 : 0.05, g: 0 }); else K.box(12.38, 3.8, l - 0.03, x + off, TOP - 1.9, z + m, col, { bin: 'oak', r: i === 4 ? 0.8 : 0.05, g: 2 }); s += l; } } };
    stave(run + 3, x0 + run / 2, 31, true);
    // ---- splashback: each tile laid by hand, a hair out of true, crackled cream with a few old blues
    const ts = 10.8, rows = 6; K.box(run, 65.5, 0.5, x0 + run / 2, TOP + 32.6, 0.2, 0x8d8468, { r: 0, ao: 0.75 });
    for (let j = 0; j < rows; j++) for (let i = 0; i < Math.floor(run / ts); i++) {
      const q = rng(), blue = rng() < 0.06, l = 0.86 + rng() * 0.16, c = blue ? new T.Color(0x5d7f8c).multiplyScalar(l) : new T.Color(0.62 * l, 0.56 * l * (0.97 + q * 0.05), 0.42 * l * (0.9 + q * 0.16));
      K.add(K.bev(ts - 0.36, ts - 0.36, 0.9, 0.28), x0 + (i + 0.5) * ts + 0.9, TOP + 0.4 + (j + 0.5) * ts, 0.55, c, { bin: 'gloss', rx: (rng() - 0.5) * 0.022, ry: (rng() - 0.5) * 0.022, ao: (x, y) => 0.5 + 0.5 * K.step(TOP, TOP + 9, y) });
    }
    // ---- wall cupboards, with the third left open for the crockery
    for (let k = 0; k < n; k++) { const cx = x0 + w * (k + 0.5); if (k === 2) continue; K.box(w, 70, 31, cx, 190, 15.5, DARK, { r: 0, ao: 0.3 }); front(K, w, 70, cx, 190, 32.2, 0, [(k % 2 ? -1 : 1) * (w / 2 - 6), -27]); }
    K.box(run + 1, 1.8, 33, x0 + run / 2, 154.6, 16.5, GREEN, { bin: 'paint', ao: 0.5 }).box(1.8, 72, 33, x0 + run, 190, 16.5, GREEN, { bin: 'paint', g: 1 });
    K.add(K.mould([[0.2, 5, 0.8], [3, 5], [3.2, 4.3], [2.2, 2.6, 0.7], [0.8, 1.2, 0.7], [0.8, 0.4], [0, 0, 0.6]], run + 2), x0, 224, 33, GREEN, { bin: 'paint' });
    { const cx = x0 + w * 2.5, sh = (y) => K.box(w - 3, 1.8, 29, cx, y, 15, GREEN, { bin: 'paint' }); K.box(w, 70, 1, cx, 190, 0.8, 0x33473a, { bin: 'paint', r: 0, ao: 0.35 }); for (const s of [-1, 1]) K.box(1.6, 70, 32, cx + s * (w / 2 - 0.8), 190, 16, GREEN, { bin: 'paint', g: 1, ao: (x, y, z) => 0.35 + 0.65 * K.step(4, 32, z) }); sh(178); sh(201); sh(224);
      const cr = 0xd9cfb4, blue = rgb(0x31506e), P = { bin: 'gloss', n: 34 };
      for (let i = 0; i < 6; i++) K.lathe(plate(12), cx - 13, 155.6 + i * 1.15, 17, cr, Object.assign({ tint: china(12, blue) }, P)); for (let i = 0; i < 4; i++) K.lathe([[2.6, 0], [3, 0.2], [3, 0.8], [6, 2.6], [7.6, 5.6], [7.9, 7], [7.6, 7], [7, 5.6], [5, 2.8], [0, 1.6]], cx + 13, 155.6 + i * 2.1, 17, cr, P);
      for (const [a, c] of [[-20, 0xa84a30], [-9, 0xd9cfb4], [2, 0x54796c], [13, 0xd9cfb4], [22, 0xc7913a]]) { K.lathe([[0.1, 0.4], [3.4, 0.3], [3.6, 0], [3.9, 0.4], [4.1, 1.4], [4.1, 9], [3.9, 9.3], [3.7, 9], [3.7, 1.2], [0, 1]], cx + a, 179, 18, c, P); K.add(new T.TorusGeometry(2.6, 0.45, 8, 18, Math.PI), cx + a + 2.4, 184, 21.2, c, { bin: 'gloss', rz: -Math.PI / 2, ry: -0.9 }); }
      for (let i = 0; i < 3; i++) K.lathe(plate(11), cx - 15 + i * 15, 213.4, 6, cr, Object.assign({ rx: Math.PI / 2 - 0.2, tint: china(11, blue) }, P)); }
    // ---- a striped tea towel hung in folds over a rail on the second unit
    const tx = x0 + w * 1.5, rail = 79.5; K.cyl(0.55, 0.55, 40, tx, rail, 61.6, BRASS, { rz: Math.PI / 2, bin: 'metal', n: 14 }); for (const s of [-1, 1]) K.cyl(0.5, 0.8, 4.6, tx + s * 19, rail, 59.4, BRASS, { rx: Math.PI / 2, bin: 'metal', n: 12 }).ball(0.95, tx + s * 20.4, rail, 61.6, BRASS, { bin: 'metal', n: 12 });
    const cl = [rgb(0xd6c8a4), rgb(0x9c3b28), rgb(0x3f5f78)], tow = K.sheet(44, 46, [25, 76], (u, v) => { const s = (v - 0.36) * 76, half = 1.9, f = 0.9 * Math.sin(u * 12.5 + 0.8) + 0.5 * Math.sin(u * 23 + 2), t = Math.min(1, Math.abs(s) / 40), x = (u - 0.5) * 25 * (1 - 0.10 * t + 0.05 * t * t); if (Math.abs(s) < half) { const a = s / half * Math.PI / 2; return [x, rail + 0.78 * Math.cos(a) + 0.1, 61.6 + 0.85 * Math.sin(a)]; } return [x, rail - Math.abs(s) + half, 61.6 + Math.sign(s) * (0.85 + (s > 0 ? 0.9 + f * t : 0.2 * f * t))]; });
    K.add(tow, tx, 0, 0, 0xffffff, { bin: 'cloth', tint: (x, y, z) => { const e = rail - y, c = (e > 30 && e < 32) || (e > 33.2 && e < 34) || (e > 37 && e < 41) || (e > 44 && e < 44.8) ? cl[1] : (e > 41.8 && e < 43.2) || Math.abs(Math.abs(x) - 10.4) < 0.35 ? cl[2] : cl[0], s = z < 61 ? 0.4 : 0.62 + 0.38 * K.step(61.8, 64.4, z); return [c[0] * s, c[1] * s, c[2] * s]; } });
    // ---- on the worktop: storage jars, a kettle, the fruit, a toaster, a board with a loaf
    const jar = (h, x, z, c) => K.lathe([[0.1, 0.3], [5.2, 0.2], [5.4, 0], [5.8, 0.5], [6, 1.6], [6, h - 1.4], [5.7, h - 0.4], [5.2, h], [5, h - 0.6]], x, TOP, z, c, { bin: 'gloss', n: 36 }).lathe([[0.1, h - 0.2], [5.6, h - 0.1], [6.1, h + 0.2], [6.1, h + 1.4], [5.7, h + 1.8], [1.3, h + 1.9], [0.8, h + 2.6], [1.6, h + 3.8], [1.2, h + 4.6], [0, h + 4.8]], x, TOP, z, 0xe0d2c0, { bin: 'oak', n: 28 }).shade(19, 19, x, TOP + 0.05, z, { ao: 0.9 });
    jar(20, x0 + 70, 19, 0xcfc09a); jar(16, x0 + 85, 21, 0xb7ab92); jar(12, x0 + 99, 20, 0x6e8a86); jar(9, x0 + 111, 22, 0xa8573a);
    { const kx = x0 + 176, kz = 30, e = 0x34546a; K.lathe([[0.1, 0.2], [9.6, 0.2], [10.8, 0.9], [11.6, 3], [11.4, 7], [9.6, 11.4], [6.4, 14.2], [5.4, 14.6], [5.4, 15.1], [4.8, 15.6], [2, 16.7], [1.1, 17], [0.9, 17.8], [1.6, 18.6], [1.4, 19.4], [0, 19.7]], kx, TOP, kz, e, { bin: 'gloss', n: 44, tint: (x, y, z, nx, ny, nz, R, G, B) => (y > 17 ? [0.02, 0.018, 0.016] : y > 14.5 && y < 15.2 ? [0.5, 0.5, 0.48] : [R, G, B]) });
      K.limb([[kx - 8.5, TOP + 6, kz + 2, 2.3], [kx - 13, TOP + 9, kz + 3.4, 1.6], [kx - 15.2, TOP + 12.6, kz + 4.2, 1.15], [kx - 17, TOP + 13.6, kz + 4.8, 1.05]], e, { bin: 'gloss', sides: 16 }).limb([[kx - 8.6, TOP + 13, kz, 0.45], [kx - 7.6, TOP + 21, kz, 0.6], [kx, TOP + 24.8, kz, 1.15], [kx + 7.6, TOP + 21, kz, 0.6], [kx + 8.6, TOP + 13, kz, 0.45]], 0x15120f, { bin: 'gloss', steps: 30 }).shade(40, 36, kx, TOP + 0.05, kz); }
    { const fx = x0 + 232, fz = 33, gl = rgb(0x3d6474), cr = rgb(0xc4b48c); K.lathe([[0.1, 1.6], [4.6, 1.5], [4.9, 0], [5.6, 0], [5.8, 1.6], [10.6, 4], [14.4, 8.4], [15.4, 11], [15.1, 11.3], [14.7, 11], [13.6, 8.6], [9.8, 5], [4, 3], [0, 2.8]], fx, TOP, fz, 0x3d6474, { bin: 'gloss', n: 56, tint: (x, y, z) => { const q = Math.hypot(x, z), rim = y > 10.6, drip = y < 3.2 + 0.7 * K.noise(x * 0.4, 2, z * 0.4); return rim || drip ? cr : gl.map((v) => v * (0.8 + 0.3 * K.noise(x * 0.2, y * 0.6, z * 0.2) + (q < 9 ? -0.1 : 0.1))); } }).shade(44, 40, fx, TOP + 0.05, fz);
      const y = TOP + 9.4; apple(K, fx - 7.2, y + 0.6, fz + 2.4, 4.1, 0x9c2418, 0.5); apple(K, fx + 1, y - 0.6, fz + 7, 4.0, 0x8f1f1a, -0.35); apple(K, fx + 3.4, y + 5.2, fz + 0.4, 3.9, 0xa02a1a, 0.25);
      for (const [a, b, c, r] of [[7.4, 0.4, 0.8, 4.3], [-3, 0.2, -6.4, 4.2], [-3.4, 5.6, 0.6, 4.1]]) { const gm = new T.SphereGeometry(r, 36, 24), p = gm.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.010 * K.noise(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4) - 0.05 * Math.max(0, p.getY(i) / r - 0.9) * 10 * 0.6; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } gm.computeVertexNormals(); K.add(K.scale(gm, 26, 13), fx + a, y + b, fz + c, 0xc96a18, { bin: 'gloss', rx: a, tint: (x, yy) => (yy > r * 0.985 ? 0.25 : 0.9 + 0.2 * K.noise(x, yy, r)) }); K.ball(0.35, fx + a, y + b + 0.1, fz + c, 0x3a4a1a); }
      for (const [d, t] of [[0, 0], [3.4, 0.10], [6.9, 0.2]]) K.limb([[fx - 10.8 + d * 0.3, y + 5.4 + t * 6, fz + 9 - d, 0.6], [fx - 9 + d * 0.3, y + 6.4 + t * 8, fz + 8.6 - d, 1.5], [fx - 2 + d * 0.35, y + 9.6 + t * 9, fz + 7.8 - d, 1.72], [fx + 5.4 + d * 0.2, y + 8.2 + t * 8, fz + 7.6 - d, 1.5], [fx + 9.6, y + 4.6 + t * 6, fz + 7 - d, 0.7], [fx + 10.4, y + 3.4 + t * 5, fz + 6.8 - d, 0.45]], 0xd3a22a, { bin: 'matte', steps: 26, sides: 7, tint: (x, yy, z) => { const e = Math.min(x - (fx - 11), fx + 10.6 - x); return e < 0.9 ? 0.18 : K.noise(x * 1.1, yy * 0.9, z) > 0.52 ? 0.45 : 1; } }); }
    { const bx = x0 + 300, bz = 28, tst = K.cushion(29, 18, 17, 4.6, 1.8, () => 0); K.add(tst, bx, TOP + 10, bz, 0x9a2f20, { bin: 'gloss', tint: (x, y, z, nx, ny, nz, R, G, B) => (Math.abs(x) > 13.2 ? [0.05, 0.045, 0.04] : [R, G, B]) }); K.box(27, 1.4, 15, bx, TOP + 1, bz, 0x14110f, { bin: 'gloss' }).box(24, 0.5, 12, bx, TOP + 18.95, bz, 0xb9b4a8, { bin: 'metal' }); for (const s of [-1, 1]) K.box(20.5, 0.4, 2.9, bx, TOP + 19.1, bz + s * 3, 0x050403, { r: 0, ao: 0.1 }); K.box(3, 1.2, 3.4, bx + 15.4, TOP + 13, bz, 0x15120f, { bin: 'gloss', r: 0.5 }).box(0.3, 9, 1.2, bx + 14.55, TOP + 10, bz, 0x050403, { r: 0 }).shade(48, 36, bx, TOP + 0.05, bz); K.limb([[bx + 13, TOP + 2, bz - 7, 0.35], [bx + 19, TOP + 0.4, bz - 10, 0.35], [bx + 26, TOP + 0.4, bz - 18, 0.35], [bx + 27, TOP + 9, 1.6, 0.35], [bx + 27, TOP + 16, 1.4, 0.35]], 0x15120f, { bin: 'gloss', sides: 6 }).box(8.4, 8.4, 0.9, bx + 27, TOP + 18, 1.3, 0xcfc4a4, { bin: 'gloss', r: 0.35 }); }
    { const lx = x0 + 28, lz = 34; K.box(38, 2, 24, lx, TOP + 1, lz, 0xd9b896, { bin: 'oak', r: 0.7, ry: 0.1, g: 0 }).shade(54, 38, lx, TOP + 0.05, lz); const loaf = K.cushion(24, 12, 11, 4.6, 1.2, (p, m) => (m[1] > 0.2 ? 1.5 * (1 - Math.pow(p[0] / 12.5, 2)) + 0.8 * Math.sin(p[0] * 0.95 + p[2] * 0.4) * m[1] : 0.2) + 0.25 * K.noise(p[0], p[1], p[2])); K.add(loaf, lx - 3, TOP + 7.6, lz - 2, 0x8f5524, { bin: 'matte', ry: 0.25, tint: (x, y, z) => (0.72 + 0.5 * K.step(0.4, -0.7, Math.sin(x * 0.95 + z * 0.4)) * (y > 2 ? 1 : 0.3)) * (y < -3 ? 1.35 : 1) }); K.box(22, 0.3, 3, lx + 2, TOP + 2.2, lz + 9, 0xb9b8b2, { bin: 'metal', ry: 0.06, r: 0.1 }).box(11, 1.8, 2.4, lx + 17.6, TOP + 2.9, lz + 8, 0x2b1a10, { bin: 'wood', ry: 0.06, r: 0.6 }); }

    // ---- the sink run below the window
    const zs = HW.surf.pane.y, ww2 = 65, sl = 176, sd = 54; HW.room.sink = [0, zs, sd + 6, sl / 2];
    K.box(50, 10, sl, 25, 5 + F, zs, DARK, { r: 0, ao: 0.4 }).box(sd, 78, sl, sd / 2, 48.6, zs, DARK, { r: 0, ao: 0.4 }).shade(44, sl + 40, 56, F + 0.08, zs); for (const s of [-1, 1]) K.box(sd + 3, 86, 1.8, sd / 2 + 1.5, 43.6, zs + s * (sl / 2 + 0.6), GREEN, { bin: 'paint', g: 1 });
    for (let k = 0; k < 3; k++) { const z = zs + (k - 1) * sl / 3; if (k === 1) { front(K, sl / 6, 76, sd + 1.2, 49.5, z - sl / 12, Math.PI / 2, [sl / 12 - 5, 26]); front(K, sl / 6, 76, sd + 1.2, 49.5, z + sl / 12, Math.PI / 2, [-sl / 12 + 5, 26]); } else { front(K, sl / 3, 17.5, sd + 1.2, 78.5, z, Math.PI / 2, [0, 0, 1]); front(K, sl / 3, 58, sd + 1.2, 40.5, z, Math.PI / 2, [(k ? 1 : -1) * (sl / 6 - 6), 20]); } }
    for (const s of [-1, 1]) stave2(K, rng, 60, sl / 2 - 29, zs + s * (29 + (sl / 2 - 29) / 2)); K.box(9, 3.8, 58, 5, TOP - 1.9, zs, 0xd8c4ae, { bin: 'oak', g: 2, r: 0.1 }).box(3, 3.8, 58, 58.5, TOP - 1.9, zs, 0xd8c4ae, { bin: 'oak', g: 2, r: 0.8 });
    const ew = 0xcfc7b2, eg = { bin: 'gloss', r: 1.2 }; for (const s of [-1, 1]) K.box(48, 20, 2.6, 33, TOP - 9, zs + s * 27.8, ew, eg).box(2.6, 20, 56, 33 + s * 23, TOP - 9, zs, ew, eg); K.box(46, 1, 54, 33, TOP - 18, zs, ew, { bin: 'gloss', ao: 0.55 }).lathe([[3, 0.3], [2.6, 0.7], [0, 0.7]], 33, TOP - 18, zs, 0xa8a59c, { bin: 'metal', n: 20 });
    const cz = zs; K.lathe([[2.6, 0], [2.6, 0.8], [1.6, 1.6], [1.5, 6], [1.2, 7]], 6, TOP, cz, 0xc9c6bd, { bin: 'metal', n: 22 }).limb([[6, TOP + 6, cz, 1.1], [6, TOP + 24, cz, 1.05], [9, TOP + 32, cz, 1.05], [17, TOP + 33.5, cz, 1.05], [21.4, TOP + 28, cz, 1.05], [21.8, TOP + 24, cz, 1.15]], 0xc9c6bd, { bin: 'metal', steps: 40, sides: 16 }); for (const s of [-1, 1]) K.lathe([[1.9, 0], [1.9, 0.6], [1.1, 1.4], [1, 4], [1.3, 4.6], [0.4, 5]], 6, TOP, cz + s * 10, 0xc9c6bd, { bin: 'metal', n: 18 }).cyl(0.45, 0.45, 7, 6, TOP + 4.6, cz + s * 10, 0xc9c6bd, { bin: 'metal', rx: Math.PI / 2, ry: s * 0.4, n: 10 }).ball(0.7, 6 + s * 1.2, TOP + 4.6, cz + s * 13, 0xe8e2d2, { bin: 'gloss', n: 12 });
    // a rack of drying plates, washing-up liquid, and herbs on the sill
    for (let i = 0; i < 6; i++) K.lathe(plate(i % 2 ? 11.4 : 12.2), 27 + (i % 2), TOP + 13.6, zs - 74 + i * 4.4, 0xd9cfb4, { bin: 'gloss', n: 34, rx: Math.PI / 2 - 0.16, tint: china(i % 2 ? 11.4 : 12.2, rgb(i % 3 ? 0x31506e : 0x9c4630)) }); for (let i = 0; i < 13; i++) K.limb([[17, TOP + 7, zs - 78 + i * 2.6, 0.17], [17, TOP + 1.6, zs - 78 + i * 2.6, 0.17], [37, TOP + 1.6, zs - 78 + i * 2.6, 0.17], [37, TOP + 7, zs - 78 + i * 2.6, 0.17]], 0xb8b5ac, { bin: 'metal', steps: 8, sides: 5 }); for (const x of [17, 37]) K.cyl(0.3, 0.3, 33, x, TOP + 7, zs - 62.4, 0xb8b5ac, { bin: 'metal', rx: Math.PI / 2, n: 8 }); K.shade(34, 46, 27, TOP + 0.06, zs - 62);
    K.lathe([[3.2, 0], [3.6, 0.5], [3.6, 10], [3.1, 14], [1.4, 17], [1.2, 18.4]], 12, TOP, zs + 36, 0x6f8a2e, { bin: 'gloss', n: 24, sx: 1.2 }).cyl(1.1, 1.4, 3, 12, TOP + 19.6, zs + 36, 0xb8402a, { bin: 'gloss', n: 16 }).box(9.5, 3, 6.4, 20, TOP + 1.5, zs + 44, 0xc49a2e, { bin: 'matte', r: 0.7, ry: 0.4 }); HW.shelfHero(K, 'plant', 8, TOP + 0.6, zs + 56, 0.9, flip); HW.shelfHero(K, 'plant', 7.5, TOP + 0.6, zs - 32, 0.7, flip); HW.shelfHero(K, 'radio', 26, TOP, zs + 74, 1, flip);

    // ---- pegs on the wall between the window and the corner: an apron, a string bag, a trivet
    { const pz = Math.max(98, Math.min(zs - ww2 - 62, 150)), py = 151, ap = rgb(0xb9ab88), st = rgb(0x3f5f78); K.at(0.2, 0, pz, Math.PI / 2);
      K.box(92, 7, 1.8, 0, py, 0.9, 0x7f866c, { bin: 'paint', r: 0.5 }).shade(100, 20, 0.6, py - 3, 0.12, { wall: true, ao: 0.8 }); for (let i = 0; i < 5; i++) K.lathe([[0.7, 0], [0.75, 3], [0.6, 5.4], [1.25, 6.4], [1.2, 7.4], [0, 7.9]], (i - 2) * 19, py, 1.6, 0xe0d2c0, { rx: Math.PI / 2 - 0.12, bin: 'oak', n: 14 });
      K.add(K.sheet(34, 26, [56, 84], (u, v) => { const t = Math.pow(v, 0.6), a = (u - 0.5) * (7 + 33 * t), f = Math.sin(u * 19 + 0.6) * (0.5 + 1.5 * v) + 0.8 * K.noise(u * 7, v * 2, 3); return [-a - 19, py + 1 - v * 84 - 5 * Math.abs(u - 0.5) * v, 5.2 + f - 1.4 * v]; }), 0, 0, 0, 0xffffff, { bin: 'cloth', tint: (x, y, z) => { const q = ((x + 100) % 5.2) / 5.2, c = q < 0.16 || (q > 0.26 && q < 0.31) ? st : ap, s = 0.45 + 0.55 * K.step(2.4, 6.2, z); return [c[0] * s, c[1] * s, c[2] * s]; } }).shade(54, 96, -17, py - 44, 0.14, { wall: true, ao: 0.85 });
      K.add(K.sheet(20, 18, [30, 40], (u, v) => { const a = (u - 0.5) * (6 + 20 * Math.sin(Math.min(1, v * 1.25) * 1.57)); return [-a + 19, py - v * 44, 5.4 + (3.6 * v + 0.6) * Math.cos((u - 0.5) * 2.9) * Math.sin(Math.min(1, v * 1.1) * 2.9) + 0.35 * K.noise(u * 9, v * 6, 2)]; }), 0, 0, 0, 0x7c3f2a, { bin: 'cloth', tint: (x, y, z) => 0.5 + 0.5 * K.step(4, 8, z) }).shade(36, 54, 21, py - 24, 0.14, { wall: true, ao: 0.8 });
      K.add(new T.TorusGeometry(8, 0.9, 8, 36), 38, py - 9.4, 3.2, 0xe0d2c0, { bin: 'oak' }).limb([[34, py - 9, 3.2, 0.7], [42, py - 9.8, 3.2, 0.7]], 0xe0d2c0, { bin: 'oak', steps: 3, sides: 8 }).at(0, 0, 0); }

    // ---- the clock on the far wall, stopped at tea time
    K.at(K.size[0] - 0.4, 178, 150, -Math.PI / 2).lathe([[17, 0], [17.4, 1], [17.2, 3.6], [16.2, 4.4], [15.2, 4], [15, 2.8]], 0, 0, 0, 0x7c3024, { bin: 'gloss', rx: Math.PI / 2, n: 48 }).cyl(15.2, 15.2, 0.4, 0, 0, 2.6, 0xcfc6ac, { bin: 'gloss', rx: Math.PI / 2, n: 40 }).shade(48, 48, 2, -4, 0.2, { wall: true });
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; K.box(i % 3 ? 0.5 : 1, i % 3 ? 2 : 3, 0.2, Math.sin(a) * 12.6, Math.cos(a) * 12.6, 2.9, 0x1c1814, { r: 0, rz: -a }); } for (const [a, l, w] of [[2.2, 8, 1], [0.35, 12, 0.7]]) K.box(w, l, 0.2, Math.sin(a) * l * 0.42, Math.cos(a) * l * 0.42, 3.2, 0x1c1814, { r: 0, rz: -a }); K.cyl(0.9, 0.9, 0.6, 0, 0, 3.3, BRASS, { bin: 'metal', rx: Math.PI / 2, n: 14 }).at(0, 0, 0);

    // ---- a small shelf of canisters beside the clock, and three good plates hung up by the door
    { const X = K.size[0], Z = K.size[1];
      K.at(X - 0.4, 136, 236, -Math.PI / 2).box(78, 2.2, 15, 0, 0, 7.5, 0xe0d2c0, { bin: 'oak', r: 0.5 }).shade(92, 26, 2, -10, 0.12, { wall: true }); for (const a of [-1, 1]) K.box(1.8, 13, 11, a * 28, -7.4, 5.5, 0x7f866c, { bin: 'paint', r: 0.7 });
      [[0x7c3024, -24, 17], [0xb9a878, -9, 14.4], [0x3d5c50, 4.6, 12], [0x31506e, 16.4, 9.8]].forEach(([c, a, h]) => K.lathe([[0.1, 0], [h * 0.34, 0], [h * 0.36, 0.5], [h * 0.36, h * 0.8], [h * 0.38, h * 0.82], [h * 0.38, h * 0.93], [h * 0.3, h], [0.1, h]], a, 1.1, 7.6, c, { bin: 'gloss', n: 22 }));
      for (const [a, y, r, c] of [[-122, 163, 13, 0x31506e], [-88, 150, 10.5, 0x7c3024], [-122, 128, 10.5, 0x3f6a55]]) K.at(X * 0.45 + a, y, Z - 0.5, Math.PI).lathe([[0.1, 0.6], [r * 0.6, 0.7], [r * 0.7, 1.5], [r * 0.84, 2.06], [r * 0.93, 2.3], [r, 2.35], [r * 0.98, 2], [r * 0.5, 0]].reverse(), 0, 0, 0, 0xd9cfb4, { bin: 'gloss', n: 24, rx: Math.PI / 2, tint: china(r, rgb(c)) }).shade(r * 2.9, r * 2.9, 1.5, -3, 0.12, { wall: true });
      K.at(0, 0, 0); }

    // ---- the fridge: pressed steel, stove enamel, a chrome latch, and the gallery
    const rx = x0 + run + 43, enam = 0xa89c80; K.shade(104, 96, rx, F + 0.12, 36).box(72, 8, 58, rx, 4 + F, 31, 0x0c0b0a, { r: 0, ao: 0.3 });
    const slab = (h, y) => { const s = K.cushion(76, h, 11, 4.4, 3.4, (p, m, e) => (m[2] > 0.5 ? 0.9 * (1 - Math.pow(p[0] / 38, 2)) * Math.min(1, e / 9) : 0)); K.occ(s, (x, yy, z) => 0.5 + 0.5 * K.step(-5, -1, z)); K.add(s, rx, y, 61, enam, { bin: 'gloss' }); };
    K.add(K.cushion(76, 162, 56, 6, 8, () => 0, [-3, 3, -2]), rx, 88.5, 28, enam, { bin: 'gloss' }).box(72, 158, 1.4, rx, 88, 55.8, 0x14110e, { r: 0, ao: 0.25 }); slab(40.5, 148); slab(118, 67.6);
    for (const [y, h] of [[112, 24], [137, 14]]) K.limb([[rx - 31, y - h / 2, 66, 0.9], [rx - 31, y - h / 2 + 2.4, 69.4, 1.05], [rx - 31, y + h / 2 - 2.4, 69.4, 1.05], [rx - 31, y + h / 2, 66, 0.9]], 0xc9c6bd, { bin: 'metal', steps: 24, sides: 14 }); K.box(16, 3.2, 0.7, rx + 18, 160, 67.3, 0xb8b4aa, { bin: 'metal', r: 0.3 });
    mats.note = () => HW.surf.dress(new T.MeshStandardMaterial({ map: HW.prints.fridge(), roughness: 0.85 }), 'note', { inRoom: true, color: 'diffuseColor.rgb *= (0.92 + 0.1 * sN(vP.xy * 0.4)) * mix(vec3(0.5), vec3(1.0), smoothstep(0.1, 0.9, bake));' });
    const note = (nw, nh, r, a, y, rz, sd) => { K.shade(nw + 5, nh + 5, rx + a + 0.6, y - 1.2, 67.45, { wall: true, rz, ao: 0.8 }); K.print(nw, nh, r, rx + a, y, 67.2, { bin: 'note', flip, rz, seg: 12, warp: (u, v) => 0.5 + 1.8 * Math.pow(Math.max(0, 0.45 - v) / 0.45, 2) * (0.5 + 0.7 * Math.abs(u - 0.4 + sd * 0.2)) + 0.12 * K.noise(u * 3, v * 3, sd), ao: (x, yy) => 0.8 + 0.2 * K.step(y - nh / 2, y, yy) }); };
    note(34, 27, [0, 0, 0.625, 1], 6, 94, -0.05, 1); note(9, 24, [0.625, 0, 0.8125, 1], 19, 58, 0.06, 2); note(10, 24, [0.8125, 0, 1, 1], -12, 57, 0.08, 3);
    [[6, 106.4, 0x9c2c1c], [-8, 105.6, 0x2d5b8c], [18, 69, 0xd0a02c], [-12.6, 68, 0x3b7a46], [22, 140, 0xc56a1c], [-6, 146, 0x2d5b8c], [3, 151, 0x9c2c1c]].forEach((m) => K.lathe([[1.7, 0], [1.75, 0.5], [1.4, 0.9], [0, 1]], rx + m[0], m[1], 67.7, m[2], { rx: Math.PI / 2, bin: 'gloss', n: 20 }));
    // a breadbin and a stack of cookbooks live on top
    HW.shelfHero(K, 'jar', rx + 20, 169.5, 30, 1.1, flip); K.add(K.cushion(38, 20, 26, 7, 3, () => 0), rx - 12, 179.4, 30, 0xb9a878, { bin: 'gloss' }).ball(1.5, rx - 12, 178, 43.6, 0x2b1a10, { bin: 'gloss', n: 14 });
  };
  const F0 = -0.45;
  function stave2(K, rng, d, len, z) { for (let i = 0; i < 5; i++) { const c = 0.78 + rng() * 0.2; K.box(d / 5 - 0.03, 3.8, len, (i + 0.5) * d / 5, TOP - 1.9, z, new window.THREE.Color(c, c * 0.97, c * 0.93), { bin: 'oak', g: 2, r: i === 4 ? 0.8 : 0.05 }); } }

  // What the cars see from below: the side nobody finishes. Raw boards, an apron between the legs,
  // glue blocks across the corners, a screw in each, the maker's label. K.base is the seat or the
  // top; x, z = leg centres, y = its underside, r = half a leg, col = paint (null for oak)
  function underneath(K, x, z, y, r, dep, n, col) {
    const T = window.THREE, rng = K.rng, P = HW.prints, pale = () => { const v = 1.12 + rng() * 0.3; return new T.Color(v, v * 0.93, v * 0.80); }, W = 2 * x + 1, D = 2 * z / n;
    for (let k = 0; k < n; k++) {                                    // boards, dark where they meet and toward the apron
      const zc = -z + (k + 0.5) * D, u0 = rng() * 90, v0 = rng() * 90, g = K.sheet(n > 4 ? 24 : 12, 2, [W, D], (u, v) => [(u - 0.5) * W, 0.03 * K.noise(u * 6, k, 2), zc + (v - 0.5) * (D - 0.07)]), u = g.attributes.uv;
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) + u0, u.getY(i) + v0);
      K.occ(g, (a, b, c) => 0.45 + 0.47 * K.step(0, 7, Math.min(x - Math.abs(a), z - Math.abs(c)))); K.add(g, 0, y - 0.1, 0, pale(), { bin: 'top' });
    }
    const wood = col == null ? 0xe8dccb : col, bin = col == null ? 'top' : 'chair';
    for (const s of [-1, 1]) for (const a of [0, 1]) {               // the apron: finished outside, raw inside
      const L = 2 * (a ? z : x) - 2 * r + 0.6, ry = a ? Math.PI / 2 : 0, put = (g, o, yy, c, q) => (a ? K.add(g, s * (x + o), yy, 0, c, q) : K.add(g, 0, yy, s * (z + o), c, q));
      put(K.bev(L, dep + 0.4, 1.7, 0.16, 0, rng() * 90, rng() * 90), 0, y - dep / 2 + 0.2, wood, { bin, ry, ao: 0.8 });
      const back = a ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? Math.PI : 0), raw = K.sheet(1, 1, [L, dep], (u, v) => [(u - 0.5) * L, v * (dep - 0.22), 0]), ru = raw.attributes.uv, o0 = rng() * 90; for (let i = 0; i < 4; i++) ru.setXY(i, ru.getX(i) + o0, ru.getY(i) + s * 7 + 20); put(raw, -0.89, y - dep + 0.16, pale(), { bin: 'top', ry: back, ao: 0.72 });
      if (col != null) {                                             // where the brush lapped over the edge, and one run
        const run = 0.2 + rng() * 0.6, g = K.sheet(56, 1, [L, 1], (u, v) => [(u - 0.5) * L, v * (0.35 + 0.5 * (0.5 + 0.5 * K.noise(u * 9, s, a)) + 0.4 * (0.5 + 0.5 * K.noise(u * 34, s, a + 3)) + 1.1 * Math.exp(-Math.pow((u - run) * L / 0.35, 2))), 0]);
        put(g, -0.92, y - dep + 0.14, col, { bin, ry: back, ao: 0.8 });
      }
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) {              // glue blocks, a bead of old glue round each, a screw
      const bx = s * (x - 3.1), bz = t * (z - 3.1), ry = s * t * Math.PI / 4;
      K.box(8.4, 2.4, 2.1, bx, y - 1.3, bz, pale(), { bin: 'top', ry, r: 0.12, g: 0, ao: 0.85 }).box(8.1, 0.3, 2.5, bx, y - 0.2, bz, 0xa8602a, { bin: 'top', ry, r: 0, ao: 0.6 });
      K.cyl(0.46, 0.46, 0.12, bx, y - 2.53, bz, 0x8f8d88, { bin: 'top', n: 10 }).box(0.8, 0.05, 0.13, bx, y - 2.6, bz, 0x14110e, { bin: 'top', ry: ry + 0.6, r: 0 });
    }
    const stick = (w, h, r2, px, pz, ry) => { K.add(new T.PlaneGeometry(w, h).rotateX(Math.PI / 2), px, y - 0.17, pz, 0xffffff, { bin: 'top', ry, ao: 0.9 }); const q = P.uv(P.TAG, r2); K.lastUv([q[0] - 200, q[1], q[2] - 200, q[3]], 'top'); };
    return stick;
  }

  // The table and chair. 58 builds one child of its group per furniture solid, in order; the plain
  // boards are hidden and joinery of the same outline stands in their place.
  HW.kitchenTable = function () {
    const T = window.THREE, L = HW.dressing.layout, G = HW.renderProps && HW.renderProps.group; if (!G || !L) return;
    const solids = (L.solids || []).filter((b) => b.furniture); if (!solids.some((b) => b.look === 'tabletop')) return;
    const K = HW.propKit(HW.rng(77)), rng = K.rng, q = new T.Quaternion(), one = new T.Vector3(1, 1, 1), floorAt = (x, z) => (Math.abs(x) < 95 && Math.abs(z - 6) < 75 ? 0 : F0), SH = 0.09;
    solids.forEach((b, i) => {
      const o = G.children[i], h = b.h; if (!o || !['tabletop', 'tableleg', 'chair'].includes(b.look)) return;
      if (Math.hypot(o.position.x - b.c[0], o.position.y - b.c[1], o.position.z - b.c[2]) > 0.01) return;      // not the one we think
      o.visible = false;
      K.at(0, 0, 0); if (b.q) q.set(b.q.x, b.q.y, b.q.z, b.q.w); else q.identity(); K.base.compose(new T.Vector3(b.c[0], b.c[1], b.c[2]), q, one);
      // the physics floor is the top of the rug; off the rug the boards are lower, so feet reach down
      const fl = floorAt(b.c[0], b.c[2]), drop = -fl;
      const c = () => { const v = 0.78 + rng() * 0.24; return new T.Color(v, v * (0.95 + rng() * 0.04), v * (0.88 + rng() * 0.05)); };
      if (b.look === 'tabletop') {                                   // six boards between breadboard ends
        const e = 9, n = 6, w = h[2] * 2 / n; for (let k = 0; k < n; k++) K.box(h[0] * 2 - e * 2 - 0.06, h[1] * 2, w - 0.05, 0, 0, -h[2] + (k + 0.5) * w, c(), { bin: 'top', r: k === 0 || k === n - 1 ? 0.35 : 0.1, g: 0 }); for (const s of [-1, 1]) K.box(e - 0.05, h[1] * 2, h[2] * 2, s * (h[0] - e / 2), 0, 0, c(), { bin: 'top', r: 0.45, g: 2 });
        for (const s of [-1, 1]) for (const z of [-0.7, 0, 0.7]) K.cyl(0.42, 0.42, 0.02, s * (h[0] - e / 2), h[1] + 0.005, z * h[2], 0x6a4a30, { bin: 'top', n: 12 });
        const x = h[0] - 4, z = h[2] - 4, st = underneath(K, x, z, -h[1], 2.4, 4.2, 6, null); st(9, 7.2, HW.prints.TAG.top, 35, 14, 0.3);
        for (const s of [-1, 1]) K.box(3.4, 1.7, 2 * z - 3, s * 19, -h[1] - 0.9, 0, 0xffeed4, { bin: 'top', r: 0.14, g: 2, ao: 0.85 });
        for (const [gx, gz, gr] of [[44, -9, 0.9], [41.6, -6, 0.7], [-8, 24, 0.8]]) K.ball(gr, gx, -h[1] - 0.2, gz, gr > 0.8 ? 0xb8807c : 0x9aa392, { bin: 'crumb', n: 9, sy: 0.5 });   // gum
      } else if (b.look === 'tableleg') { const g = K.bev(h[0] * 2, h[1] * 2 + drop, h[2] * 2, 0.45, 1, rng() * 80, rng() * 40), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const k = 1 - 0.28 * K.step(0.86, -1, p.getY(j) / h[1]); p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); } K.add(g, 0, -drop / 2, 0, c(), { bin: 'top', ao: (x, y) => 0.55 + 0.45 * K.step(0, 7, y) }); K.contact(fl + SH, { margin: 6.5, reach: 6, wide: 0.74, tight: 1, thin: true }); }
      else {
        const thin = h[0] < h[2] ? 0 : 2, W2 = h[2 - thin], P = 0x5f8071, C = (o2) => Object.assign({ bin: 'chair' }, o2), t = h[thin] * 2;
        if (h[1] > 8 && W2 > 8) {                                     // the back: posts with turned finials, a bowed crest, five spindles
          const put = (w, hh, d, a, y, k, r, g) => K.box(thin ? w : d, hh, thin ? d : w, thin ? a : k, y, thin ? k : a, P, C({ r, g }));
          for (const s of [-1, 1]) put(3, h[1] * 2 - 0.4, t * 0.92, s * (W2 - 1.5), -0.2, 0, 0.9, 1);
          put(2 * W2 - 3, h[1] * 0.34, t * 0.6, 0, h[1] * 0.78, 0, 0.7, thin ? 0 : 2); put(2 * W2 - 3, h[1] * 0.14, t * 0.6, 0, -h[1] * 0.42, 0, 0.6, thin ? 0 : 2);
          for (let k = 0; k < 5; k++) { const a = (k - 2) * (2 * W2 - 8) / 5; K.lathe([[0.5, -h[1] * 0.40], [0.55, -h[1] * 0.3], [0.85, 0], [0.55, h[1] * 0.45], [0.5, h[1] * 0.64]], thin ? a : 0, 0, thin ? 0 : a, P, C({ n: 14 })); }
        } else if (h[1] > 3 * Math.max(h[0], h[2])) { const r = Math.min(h[0], h[2]) * 0.98, H = h[1]; K.lathe([[0.05, -H - drop], [r * 0.6, -H - drop], [r * 0.66, -H - drop + 0.2], [r * 0.7, -H + 0.4], [r * 0.8, -H * 0.7], [r * 0.92, -H * 0.35], [r * 0.72, -H * 0.31], [r * 0.72, -H * 0.28], [r, -H * 0.24], [r, -H * 0.18], [r * 0.7, -H * 0.13], [r, 0], [r * 0.95, H * 0.5], [r * 0.75, H * 0.62], [r, H * 0.66], [r, H]], 0, 0, 0, P, C({ n: 22, ao: (x, y) => 0.55 + 0.45 * K.step(0, 7, y) })); K.contact(fl + SH, { margin: 6.5, reach: 6, wide: 0.74, tight: 1, thin: true }); }
        else { const g = K.cushion(h[0] * 2, h[1] * 2, h[2] * 2, Math.min(h[0], h[1], h[2]) * 0.8, 2.2, (p, n) => (n[1] > 0.6 ? -Math.max(0, 1.0 * (1 - Math.pow(p[0] / h[0], 2)) * (1 - Math.pow(p[2] / h[2], 2))) * Math.min(1, h[1] * 0.4) : 0)); K.occ(g, (x, y, z, nx, ny) => (ny < -0.5 ? 0.7 : 1)); K.add(g, 0, 0, 0, P, C());
          const l = h[0] - 2.2, st = underneath(K, l, l, -h[1], 1.6, 4.4, 4, P); st(11, 8, HW.prints.TAG.label, -3, 6.5, 0.05); st(6.5, 5.2, HW.prints.TAG.four, 9, -8.5, -0.5); for (const s of [-1, 1]) K.box(0.9, 0.05, 0.08, -3 + s * 4.6, -h[1] - 0.2, 6.5 + s * 3, 0x9a9890, { bin: 'top', r: 0, ry: 0.4 * s }); }
      }
    });
    // what 58 draws and this file only grounds: the lowest book of each stack (stretched the last few
    // millimetres down to the boards), the box over the straight, the mug
    let card = 0; const ghost = (b, dn, r) => { if (b.q) q.set(b.q.x, b.q.y, b.q.z, b.q.w); else q.identity(); K.base.compose(new T.Vector3(b.c[0], b.c[1], b.c[2]), q, one); K.box(b.h[0] * 2 * r, b.h[1] * 2 + dn, b.h[2] * 2 * r, 0, -dn / 2, 0, 0, { bin: 'ghost', r: 0 }); };
    solids.forEach((b, i) => {
      const o = G.children[i], lo = b.c[1] - b.h[1]; if (b.look === 'mug') { K.at(0, 0, 0); ghost(b, 0, 0.8); K.contact(lo + 0.03, { margin: 4, wide: 0.6 }); return; } if (b.look !== 'book' || lo > 0.01) return;
      const fl = floorAt(b.c[0], b.c[2]), t = b.h[1] * 2; K.at(0, 0, 0); ghost(b, -fl, 0.97); K.contact(fl + SH, { margin: 6, wide: 0.8, tight: 0.7 });
      if (fl < 0 && o && Math.abs(o.position.y - b.c[1]) < 0.01) { o.scale.y = (t - fl) / t; o.position.y += fl / 2; }
    });
    K.at(0, 0, 0); for (const b of solids) if (b.look === 'cardboard') { ghost(b, 0, 1); if (b.label) K.box(b.h[0] * 2, 0.1, b.h[2] * 2, 0, 2.4 - b.c[1], 0, 0, { bin: 'ghost', r: 0 }); card = b; } if (card) K.contact(floorAt(card.c[0], card.c[2]) + SH, { margin: 7, wide: 0.8, tight: 0.9, thin: true });
    // breakfast things, in the largest clear spot on the table: a plate with crusts, knife, jam
    const tb = solids.find((b) => b.look === 'tabletop'), ty = tb.c[1] + tb.h[1], pts = [], mg = solids.filter((b) => b !== tb && b.c[1] > ty - 4); let best = null, bd = 0;
    for (const tr of L.tracks || [L]) { const P = (tr.path || tr).P, N = (tr.path || tr).N; if (P) for (let i = 0; i < N; i += 6) if (P.y[i] > ty - 6 && P.y[i] < ty + 14) pts.push([P.x[i], P.z[i], 3]); } for (const b of mg) pts.push([b.c[0], b.c[2], Math.max(b.h[0], b.h[2])]); for (const b of L.solids || []) if (!b.furniture && b.c && b.h && b.c[1] + b.h[1] > ty && b.c[1] - b.h[1] < ty + 14 && b.h[0] < 60) pts.push([b.c[0], b.c[2], Math.hypot(b.h[0], b.h[2])]);
    for (let x = -tb.h[0] + 15; x <= tb.h[0] - 15; x += 3) for (let z = -tb.h[2] + 15; z <= tb.h[2] - 15; z += 3) { let d = 40; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - tb.c[0] - x, p[1] - tb.c[2] - z) - p[2]); if (d > bd) { bd = d; best = [tb.c[0] + x, tb.c[2] + z]; } }
    if (best && bd > 16) {
      K.at(best[0], ty, best[1], 0.3); const wm = 0xd9cfb4; K.lathe(plate(11.6), 0, 0, 0, wm, { bin: 'glaze', n: 48, tint: china(11.6, rgb(0x31506e)) });
      // two slices of toast, one leant on the other: dark crust, browned face, butter in the middle
      for (const [ax, ay, az, ry, rx, rz] of [[-2.6, 1.75, -0.6, 0.5, 0, 0.02], [1.2, 2.75, -1.4, 0.95, 0.16, -0.2]]) {
        const sl = K.cushion(8.4, 1.15, 8.8, 0.55, 0.42, (p, n) => (Math.abs(n[1]) > 0.5 ? 0.05 * K.noise(p[0] * 3, 1, p[2] * 3) + 0.06 * K.noise(p[0] * 7, 4, p[2] * 7) - 0.10 * K.step(0.6, 1.8, Math.min(4.2 - Math.abs(p[0]), 4.4 - Math.abs(p[2]))) : p[2] < -3 ? 0.35 * Math.cos(p[0] * 0.42) : 0.10 * K.noise(p[0], p[1] * 2, p[2])));
        K.add(sl, ax, ay, az, 0xffffff, { bin: 'crumb', ry, rx, rz, tint: (x, y, z, nx, ny) => { const e = Math.min(4.2 - Math.abs(x), 4.4 - Math.abs(z)), t = K.step(0.25, 0.75, e) * (Math.abs(ny) > 0.4 ? 1 : 0.15), br = 0.5 + 0.5 * K.noise(x * 0.8, 2, z * 0.8) + 0.35 * K.noise(x * 4, 3, z * 4), k = 0.75 + 0.35 * br; return [K.mix(0.17, 0.60 * k, t), K.mix(0.07, 0.35 * k, t), K.mix(0.02, 0.125 * k, t)]; } });
      }
      for (let i = 0; i < 26; i++) { const a = rng() * 6.28, r = rng() * 7, s = 0.1 + rng() * 0.16; K.ball(s, Math.cos(a) * r, 0.96 + s * 0.4, Math.sin(a) * r, i % 2 ? 0x8a5a26 : 0xb98a4a, { bin: 'crumb', n: 5 }); }
      K.box(9.6, 0.14, 1.35, 6.6, 2.75, 5.2, 0xa9a7a0, { bin: 'steel', ry: 0.9, r: 0.06, rz: 0.02, rx: 0.3, order: 'YXZ' }).box(8.6, 0.8, 1.15, 12.3, 2.45, -1.9, 0x5a3a22, { bin: 'top', ry: 0.9, r: 0.35, rz: -0.04 }); K.contact(ty + 0.03, { margin: 3, reach: 4, wide: 0.6 });
    }
    HW.surf.tiles = K.groundTexture(); const g = new T.Group(), M = HW.toy.mats; g.name = 'joinery';
    K.finish(g, { top: HW.surf.table, chair: HW.surf.chair, glaze: HW.surf.china, crumb: M.wax, steel: M.steel }); G.add(g);
  };
})(window.HW);
