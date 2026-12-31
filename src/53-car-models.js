// 53-car-models.js - the five 1999 castings, built procedurally to collector quality.
//
// Each body is a loft of hard-edged half sections (sill, waist crease, fender crown, bonnet
// valley) swept nose to tail; anything outboard of the wheel wells is lifted onto a circular
// arch, so the wheels sit INSIDE the body. The glasshouse is a painted shell whose windows are
// cut by an alpha map, with tinted glass just inside it and seats behind. Paint, tampos and
// panel lines share one atlas per car, projected from the side and from above in real
// centimetres, so graphics are placed with a ruler and never smear.
//
// Conventions (the renderer and physics rely on them): centimetres; y = 0 is where the
// wheels touch; x = 0 is the centreline; z = 0 is mid-wheelbase; forward is -Z.
(function (HW) {
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  // piecewise cubic through [x, value] knots, x in 0..1 (monotone tangents: no overshoot,
  // which is what made the old bodies look inflated)
  function curve(k) {
    const n = k.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return (x) => {
      if (x <= k[0][0]) return k[0][1];
      if (x >= k[n - 1][0]) return k[n - 1][1];
      let i = 0; while (x > k[i + 1][0]) i++;
      const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
  }
  const cache = { mat: {}, geo: {}, tex: {} };
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, srgb = true) {
    const T = window.THREE, t = new T.CanvasTexture(c);
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // ---------------------------------------------------------------- the castings
  // x is a fraction of length from the nose, heights are fractions of total height, widths of
  // half width. top = bonnet and deck centreline, sh = shoulder (fender crown), bot = sill.
  // cab: a/b = windscreen foot and head, c/d = backlight head and foot, belt = where it meets
  // the body, wb/wr = half widths at belt and roof, tail = roof height at c.
  const SHAPES = {
    porsche959: {      // rally supercar: round nose, haunches, long fastback, hoop wing
      top: [[0, .36], [.03, .45], [.1, .53], [.2, .58], [.3, .62], [.6, .66], [.8, .64], [.93, .58], [1, .46]],
      sh: [[0, .36], [.04, .5], [.12, .66], [.2, .67], [.34, .6], [.6, .63], [.8, .71], [.92, .66], [1, .48]],
      bot: [[0, .2], [.06, .13], [.94, .13], [1, .22]],
      wid: [[0, .7], [.03, .86], [.1, .97], [.2, .97], [.36, .9], [.62, .9], [.78, 1], [.92, 1], [.98, .9], [1, .84]],
      cap: [.12, .09],
      cab: { a: .3, b: .45, c: .6, d: .93, belt: .6, wb: .8, wr: .56, tail: .97 }, hood: .5, crown: .05,
    },
    aeroflash: {       // jet-age streamliner: needle nose, bubble canopy, dorsal fin
      top: [[0, .3], [.06, .42], [.16, .54], [.32, .6], [.6, .62], [.82, .6], [1, .44]],
      sh: [[0, .3], [.05, .48], [.13, .76], [.22, .76], [.42, .56], [.6, .6], [.8, .79], [.9, .79], [1, .5]],
      bot: [[0, .2], [.05, .14], [.94, .14], [1, .24]],
      wid: [[0, .38], [.03, .62], [.09, .9], [.16, .97], [.3, .86], [.46, .74], [.6, .8], [.78, 1], [.92, 1], [1, .74]],
      cap: [.16, .12],
      cab: { a: .34, b: .47, c: .56, d: .8, belt: .56, wb: .62, wr: .36, tail: .99 }, hood: .44, crown: .07,
    },
    fordgt90: {        // sharp hypercar: flat planes, cab forward, triangular tail
      top: [[0, .38], [.08, .5], [.22, .6], [.3, .64], [.6, .7], [.86, .73], [1, .7]],
      sh: [[0, .38], [.05, .56], [.1, .78], [.2, .78], [.34, .64], [.6, .68], [.76, .8], [1, .76]],
      bot: [[0, .16], [.05, .12], [.93, .12], [1, .3]],
      wid: [[0, .72], [.05, .93], [.1, .98], [.24, .96], [.42, .86], [.6, .9], [.74, 1], [1, .95]],
      cap: [.09, .08],
      cab: { a: .25, b: .43, c: .55, d: .86, belt: .62, wb: .78, wr: .46, tail: .98 }, hood: .52, crown: .02,
    },
    chevystocker: {    // stock-car coupe: slab sides, three-box, tall roof, blade spoiler
      top: [[0, .5], [.05, .57], [.3, .62], [.76, .64], [.96, .64], [1, .6]],
      sh: [[0, .46], [.04, .58], [.12, .665], [.22, .665], [.5, .62], [.8, .67], [.94, .66], [1, .6]],
      bot: [[0, .1], [.04, .09], [.95, .11], [1, .18]],
      wid: [[0, .84], [.03, .95], [.08, 1], [.24, 1], [.36, .97], [.68, .97], [.8, 1], [.95, .98], [1, .92]],
      cap: [.1, .08],
      cab: { a: .32, b: .45, c: .65, d: .8, belt: .61, wb: .87, wr: .64, tail: .99 }, hood: .62, crown: .025,
    },
    chevy1500: {       // stepside pickup: square nose, upright cab, open bed, side pipes
      top: [[0, .5], [.03, .56], [.28, .6], [.58, .6], [1, .6]],
      sh: [[0, .5], [.03, .57], [.1, .59], [.58, .59], [1, .59]],
      bot: [[0, .17], [.04, .14], [.95, .15], [1, .2]],
      wid: [[0, .9], [.025, .97], [.08, 1], [.24, 1], [.34, .95], [.66, .95], [.76, 1], [.94, 1], [1, .95]],
      cap: [.06, .05],
      cab: { a: .27, b: .37, c: .53, d: .575, belt: .58, wb: .9, wr: .72, tail: .99 }, hood: .7, crown: .02,
      bed: { x0: .6, x1: .975, floor: .4 },
    },
  };

  function shapeOf(e) {
    const S = SHAPES[e.id] || SHAPES.fordgt90, L = e.lengthCm, W = e.widthCm, H = e.heightCm, r = e.wheelRadiusCm;
    const top = curve(S.top), shd = curve(S.sh), bot = curve(S.bot), wid = curve(S.wid);
    const zOf = (x) => -L / 2 + x * L, xOf = (z) => (z + L / 2) / L;
    const wz = [-e.wheelbaseCm / 2, e.wheelbaseCm / 2], Ra = r + 0.065, tireW = 0.4;
    const wheelX = W / 2 - tireW / 2 - 0.03, xInner = W / 2 - tireW - 0.09;
    const archY = (z) => { let y = 0; for (const w of wz) { const d = z - w; if (Math.abs(d) < Ra) y = Math.max(y, r + Math.sqrt(Ra * Ra - d * d)); } return y; };
    // half section from the bottom centre up to the bonnet centreline, [lateral, height]
    function half(x) {
      const z = zOf(x), w = W / 2 * wid(x), yb = H * bot(x), ay = archY(z);
      const yT = H * top(x), yS = Math.max(H * shd(x), ay ? ay + 0.09 : 0);
      const inBed = S.bed && x > S.bed.x0 && x < S.bed.x1;
      const hw = Math.min(w * 0.8, W / 2 * S.hood), ym = lerp(yb, yS, 0.6);
      const p = [[0, yb], [Math.min(xInner, w * .7), yb], [w * .93, yb], [w * .975, yb + .05], [w * .955, lerp(yb, ym, .55)], [w, ym], [w * .992, lerp(ym, yS, .5)], [w * .965, yS - .06], [w * .92, yS - .012], [w * .84, yS]];
      if (inBed) { const f = H * S.bed.floor; p.push([w * .8, yS], [w * .795, f], [w * .4, f], [0, f]); }
      else p.push([lerp(w * .84, hw, .55), lerp(yS, yT, .5)], [hw, yT], [hw * .5, yT + S.crown * .75], [0, yT + S.crown]);
      if (ay) for (const q of p) if (q[0] > xInner - 1e-6 && q[1] < ay) q[1] = ay;
      // the last millimetre of nose and tail rolls over in a quarter round, like a casting
      const R0 = (S.cap || [.1, .08])[x < .5 ? 0 : 1], d = Math.min(x, 1 - x) * L;
      if (d < R0) {
        const t = 1 - Math.sqrt(Math.max(0, 1 - (1 - d / R0) ** 2)), yc = (yb + yT) / 2, sy = 1 - Math.min(.65, 2 * R0 / Math.max(.01, yT - yb)) * t, sx = 1 - R0 * t / w;
        for (const q of p) { q[0] *= sx; q[1] = yc + (q[1] - yc) * sy; }
      }
      return p;
    }
    // the glasshouse: planar sides leaning in, raked screens, a crowned roof
    const C = S.cab;
    const roofH = (x) => (x < C.b ? lerp(C.belt, 1, Math.pow((x - C.a) / (C.b - C.a), .86)) : x < C.c ? lerp(1, C.tail, Math.pow((x - C.b) / (C.c - C.b), 2)) : lerp(C.tail, C.belt, Math.pow((x - C.c) / (C.d - C.c), C.d - C.c > .2 ? 1.25 : 1)));
    function cabHalf(x, inset) {
      const y0 = H * C.belt - .06, y1 = Math.max(y0 + .01, H * roofH(x) - inset - .035), f = clamp((y1 - y0) / (H - y0), 0, 1);
      const wAt = (t) => W / 2 * lerp(C.wb, C.wr, Math.pow(t, 1.25)) - inset, p = [];
      for (let k = 0; k <= 5; k++) p.push([wAt(f * k / 5), lerp(y0, y1, k / 5) - (k === 5 ? .025 * f : 0)]);
      const e1 = p[5][0];
      p.push([e1 - .05, y1 + .004], [e1 * .5, y1 + .028], [0, y1 + .035]);
      return p;
    }
    return { S, L, W, H, r, top, shd, bot, wid, zOf, xOf, wz, Ra, tireW, wheelX, xInner, archY, half, cabHalf, cab: C, roofH };
  }

  // ---------------------------------------------------------------- geometry plumbing
  // Loft mirrored half sections into triangle soup; normals are smoothed only across edges
  // softer than the crease angle, so shoulders and arches stay crisp in the highlights.
  function loft(xs, zOf, section, crease = 0.8) {
    const secs = xs.map((x) => { const h = section(x); return h.map((p) => [p[0], p[1]]).concat(h.slice(1, -1).reverse().map((p) => [-p[0], p[1]])); });
    const M = secs[0].length, pos = [];
    const v = (i, j) => [secs[i][j % M][0], secs[i][j % M][1], zOf(xs[i])];
    const tri = (a, b, c) => pos.push(...a, ...b, ...c);
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < M; j++) { const a = v(i, j), b = v(i, j + 1), c = v(i + 1, j), d = v(i + 1, j + 1); tri(a, b, c); tri(b, d, c); }
    for (const i of [0, xs.length - 1]) {      // caps: rungs across mirrored points
      const h = (M + 2) / 2;
      for (let j = 0; j < h - 1; j++) {
        const a = v(i, j), b = v(i, j + 1), a2 = [-a[0], a[1], a[2]], b2 = [-b[0], b[1], b[2]];
        if (i === 0) { tri(a, a2, b); tri(a2, b2, b); } else { tri(a, b, a2); tri(a2, b, b2); }
      }
    }
    return soup(pos, crease);
  }
  function soup(pos, crease) {
    const T = window.THREE, out = [], fn = [], n = pos.length / 9, at = new Map(), key = (i) => Math.round(pos[i] * 2000) + ',' + Math.round(pos[i + 1] * 2000) + ',' + Math.round(pos[i + 2] * 2000);
    const P = [];
    for (let t = 0; t < n; t++) {
      const o = t * 9, ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2], bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z);
      if (l < 1e-6) continue;
      for (let k = 0; k < 9; k++) P.push(pos[o + k]);
      fn.push([x, y, z, l]);
    }
    pos = P;
    for (let t = 0; t < fn.length; t++) for (let k = 0; k < 3; k++) { const q = key(t * 9 + k * 3); (at.get(q) || at.set(q, []).get(q)).push(t); }
    const cs = Math.cos(crease);
    for (let t = 0; t < fn.length; t++) for (let k = 0; k < 3; k++) {
      const f = fn[t]; let x = 0, y = 0, z = 0;
      for (const u of at.get(key(t * 9 + k * 3))) { const g = fn[u]; if ((f[0] * g[0] + f[1] * g[1] + f[2] * g[2]) / (f[3] * g[3]) > cs) { x += g[0]; y += g[1]; z += g[2]; } }
      const l = Math.hypot(x, y, z) || 1; out.push(x / l, y / l, z / l);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(out, 3));
    return g;
  }
  // concatenate geometries (all made non-indexed) so a car is a handful of draw calls
  function merge(list) {
    const T = window.THREE, a = { position: [], normal: [], uv: [], uv1: [] };
    for (let g of list) {
      if (g.index) g = g.toNonIndexed();
      const n = g.attributes.position.count;
      for (const k of ['position', 'normal', 'uv', 'uv1']) {
        const s = k[0] === 'u' ? 2 : 3, at = g.attributes[k];
        if (at) for (let i = 0; i < n * s; i++) a[k].push(at.array[i]); else for (let i = 0; i < n * s; i++) a[k].push(0);
      }
    }
    const g = new T.BufferGeometry();
    for (const k in a) g.setAttribute(k, new T.Float32BufferAttribute(a[k], k[0] === 'u' ? 2 : 3));
    return g;
  }
  // point a whole geometry at one texel, so parts of different stuff can share a draw call
  function texel(g, u, v) {
    const n = g.attributes.position.count, a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a[i * 2] = u; a[i * 2 + 1] = v; }
    g.setAttribute('uv', new window.THREE.BufferAttribute(a, 2)); return g;
  }
  // split a soup in two by a test on each triangle's centroid and normal
  function split(g, test) {
    const T = window.THREE, p = g.attributes.position.array, n = g.attributes.normal.array, o = [[[], []], [[], []]];
    for (let i = 0; i < p.length; i += 9) {
      const k = test((p[i] + p[i + 3] + p[i + 6]) / 3, (p[i + 1] + p[i + 4] + p[i + 7]) / 3, (p[i + 2] + p[i + 5] + p[i + 8]) / 3, n[i + 1], n[i]) ? 1 : 0;
      for (let j = 0; j < 9; j++) { o[k][0].push(p[i + j]); o[k][1].push(n[i + j]); }
    }
    return o.map(([a, b]) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(a, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(b, 3)); return q; });
  }

  // ---------------------------------------------------------------- the paint atlas
  // A square canvas: the plan view on top, then the left side, then the right side, all at
  // the same pixels per centimetre.
  const TW = 1536;
  const rows = (sh) => { const k = TW / sh.L; return { k, top: sh.W / 2 * k, left: sh.W * k, right: (sh.W + sh.H) * k }; };
  function project(g, sh) {
    const T = window.THREE, R = rows(sh), p = g.attributes.position.array, n = g.attributes.normal.array, uv = [], uv1 = [];
    for (let i = 0; i < p.length; i += 9) {
      const nx = n[i] + n[i + 3] + n[i + 6], ny = Math.abs(n[i + 1] + n[i + 4] + n[i + 7]), side = Math.abs(nx) > ny * .7;
      for (let j = 0; j < 9; j += 3) {
        const x = p[i + j], y = p[i + j + 1], s = p[i + j + 2] + sh.L / 2; let u = s * R.k, v = R.top - x * R.k;
        if (side) { if (nx > 0) u = TW - u; v = (nx > 0 ? R.right : R.left) + clamp(sh.H - y, .01, sh.H - .01) * R.k; }
        uv.push(clamp(u, 2, TW - 2) / TW, 1 - v / TW); uv1.push(s * 1.1, (side ? y : x) * 1.1);
      }
    }
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('uv1', new T.Float32BufferAttribute(uv1, 2));
    return g;
  }
  const FONT = (px, w = 800) => `italic ${w} ${px}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`;
  // the truck's catalogue orange is the track's own orange: it wears burnt copper instead
  // (a colour picked in the showroom still wins)
  const paintOf = (e) => (e.id === 'chevy1500' && e.color === '#f26a1b' ? '#8f360d' : e.color);
  function livery(e) {
    const sh = shapeOf(e), S = sh.S, C = sh.cab, R = rows(sh), k = R.k, { L, H, W } = sh, c = canvas(TW, TW), a = canvas(TW / 2, TW / 2), x = c.getContext('2d'), ax = a.getContext('2d');
    ax.scale(.5, .5); ax.fillStyle = '#fff'; ax.fillRect(0, 0, TW, TW);
    x.fillStyle = paintOf(e); x.fillRect(0, 0, TW, TW);
    const [c1, c2, c3] = [...e.livery.colors, '#111111'], belt = C.belt * H, dark = 'rgba(8,6,10,.78)', lite = 'rgba(255,255,255,.28)';
    const path = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
    // an engraved line: a dark groove with a lit lower lip
    const groove = (pts, close, w = .028) => { x.lineJoin = 'round'; x.lineWidth = w * k; x.strokeStyle = lite; path(x, pts.map((p) => [p[0] + 1.6, p[1] + 2.4]), close); x.stroke(); x.strokeStyle = dark; path(x, pts, close); x.stroke(); };
    const text = (t, px, py, size, fill, line, rot = 0, weight = 800) => { x.save(); x.translate(px, py); x.rotate(rot); x.font = FONT(size * k, weight); x.textAlign = 'center'; x.textBaseline = 'middle'; if (line) { x.lineJoin = 'round'; x.lineWidth = size * k * .16; x.strokeStyle = line; x.strokeText(t, 0, 0); } x.fillStyle = fill; x.fillText(t, 0, 0); x.restore(); };
    const window_ = (pts) => { ax.fillStyle = '#000'; path(ax, pts, true); ax.fill(); x.lineJoin = 'round'; x.lineWidth = .075 * k; x.strokeStyle = '#0b0b0d'; path(x, pts, true); x.stroke(); };
    const id = e.id;
    // ---- both sides; P maps (cm from the nose, cm up) to pixels
    for (const m of [1, -1]) {
      const row = m > 0 ? R.left : R.right, P = (s, y) => [m > 0 ? s * k : TW - s * k, row + (H - y) * k], F = (f, y) => P(f * L, y);
      x.save(); x.beginPath(); x.rect(0, row, TW, H * k); x.clip();
      const poly = (pts, col) => { x.fillStyle = col; path(x, pts.map((q) => F(q[0], q[1])), true); x.fill(); };
      const T_ = (t, f, y, size, fill, line, w) => { const q = F(f, y); text(t, q[0], q[1], size, fill, line, 0, w); };
      const mid = H * .4;
      if (id === 'porsche959') {
        poly([[0, .42], [1, .5], [1, .62], [0, .5]], c1); poly([[0, .52], [1, .65], [1, .69], [0, .55]], c2);
        T_('959', .47, .78, .5, c1, c3); T_('TWIN TURBO', .66, .8, .16, c2); T_('OCTANE 88', .36, .36, .11, c2); T_('DAKAR TEST TEAM', .56, .36, .11, c2);
      } else if (id === 'aeroflash') {
        poly([[0, .4], [.4, .5], [1, .74], [1, .84], [.4, .6], [0, .48]], c3); poly([[.1, .36], [.5, .44], [1, .6], [1, .7], [.4, .48], [.1, .4]], c2);
        const q = F(.5, .56); x.fillStyle = c3; x.beginPath(); x.arc(q[0], q[1], .29 * k, 0, 7); x.fill(); x.lineWidth = .04 * k; x.strokeStyle = c1; x.stroke(); T_('3', .5, .54, .5, c1); T_('AEROFLASH', .66, .4, .15, c3); T_('JET FUEL', .36, .36, .1, c3);
      } else if (id === 'fordgt90') {
        poly([[.28, .3], [.42, .3], [.6, 1.1], [.5, 1.1]], c3); poly([[.44, .3], [.48, .3], [.65, 1.1], [.62, 1.1]], c1); poly([[0, .34], [.3, .34], [.3, .4], [0, .4]], c1);
        T_('15', .55, .6, .5, c2, c1); T_('QUAD TURBO V12', .68, .3, .1, c3); T_('GT-90', .35, .72, .17, c2, c3);
      } else if (id === 'chevystocker') {
        poly([[0, .3], [.3, .34], [1, .62], [1, 1.02], [.3, .52], [0, .48]], c1); poly([[0, .52], [.3, .57], [1, 1.07], [1, 1.13], [.3, .64], [0, .57]], c2); poly([[0, .24], [1, .24], [1, .29], [0, .29]], c3);
        T_('4777', .49, .8, .6, c2, c3); T_('STOCKER', .8, .4, .15, c2); ['GRIP', 'PISTON PETE', 'SPARKO', 'LUBE 40'].forEach((t, i) => T_(t, .29 + (i & 1) * .085, .36 + (i >> 1) * .11, .085, i & 1 ? '#ffe14a' : c2));
      } else {
        poly([[0, .72], [1, .72], [1, .86], [0, .86]], c2); poly([[.3, .38], [1, .46], [1, .68], [.4, .68]], c1);
        const q = F(.46, 1.0); x.fillStyle = c2; x.beginPath(); x.ellipse(q[0], q[1], .52 * k, .27 * k, 0, 0, 7); x.fill(); x.lineWidth = .05 * k; x.strokeStyle = c1; x.stroke(); T_('1500', .46, .98, .42, c1); T_('SPORT TRUCK', .66, .6, .15, c2);
      }
      // grime and soft occlusion toward the sill
      const g = x.createLinearGradient(0, row + (H - H * .42) * k, 0, row + (H - .2) * k); g.addColorStop(0, 'rgba(10,0,0,0)'); g.addColorStop(1, 'rgba(10,2,8,.42)'); x.fillStyle = g; x.fillRect(0, row, TW, H * k);
      // shut lines: doors, handle, fuel cap, bumper joins
      const d0 = Math.max(C.a + .045, .27), d1 = id === 'chevy1500' ? .56 : Math.min(C.c + .03, .67);
      groove([F(d0 + .01, belt), F(d0 - .005, mid), F(d0 + .01, .34), F(d1 - .03, .34), F(d1, mid), F(d1, belt)]);
      if (id !== 'chevystocker') { const h = F(d1 - .035, belt - .13); x.fillStyle = '#17171a'; x.fillRect(h[0] - .11 * k, h[1], .22 * k, .05 * k); }
      for (const f of [.045, .955]) groove([F(f, .2), F(f, belt)]);
      { const q = F(d1 + .05, belt - .05); x.beginPath(); x.arc(q[0], q[1], .075 * k, 0, 7); x.strokeStyle = dark; x.lineWidth = .025 * k; x.stroke(); }
      // side windows: follow the roof line, split by the B pillar
      const sill = (f) => Math.max(belt, sh.shd(f) * H) + .055, cut = (f0, f1) => { const pts = []; for (let i = 0; i <= 14; i++) { const f = lerp(f0, f1, i / 14); pts.push(F(f, Math.max(sill(f), sh.roofH(f) * H - .15))); } for (let i = 14; i >= 0; i--) { const f = lerp(f0, f1, i / 14); pts.push(F(f, sill(f))); } window_(pts); };
      const pb = lerp(C.b, C.c, id === 'chevy1500' ? .97 : .82), f0 = C.a + .05;
      if (id === 'chevy1500') cut(f0, pb); else { cut(f0, pb - .008); cut(pb + .012, lerp(C.c, C.d, id === 'chevystocker' ? .45 : .42)); }
      x.restore();
    }
    // ---- from above; Q maps (fraction from the nose, cm to the right) to pixels
    const Q = (f, lat) => [f * TW, R.top - lat * k], up = -Math.PI / 2;
    x.save(); x.beginPath(); x.rect(0, 0, TW, W * k); x.clip();
    const strip = (f0, f1, l0, l1, col) => { x.fillStyle = col; const p = Q(f0, l1); x.fillRect(p[0], p[1], (f1 - f0) * TW, (l1 - l0) * k); };
    if (id === 'porsche959') { strip(0, 1, .1, .3, c1); strip(0, 1, -.3, -.1, c1); strip(0, 1, .33, .37, c2); strip(0, 1, -.37, -.33, c2); }
    if (id === 'aeroflash') { strip(0, 1, .2, .28, c3); strip(0, 1, -.28, -.2, c3); strip(0, 1, .32, .4, c2); strip(0, 1, -.4, -.32, c2); }
    if (id === 'fordgt90') { x.fillStyle = c3; path(x, [Q(0, .5), Q(.26, .1), Q(.26, -.1), Q(0, -.5)], true); x.fill(); x.fillStyle = c1; path(x, [Q(0, .3), Q(.24, .04), Q(.24, -.04), Q(0, -.3)], true); x.fill(); }
    if (id === 'chevystocker') { strip(0, 1, .22, .52, c1); strip(0, 1, -.52, -.22, c1); strip(0, 1, .55, .59, c2); strip(0, 1, -.59, -.55, c2); }
    if (id === 'chevy1500') { strip(0, .6, .3, .66, c1); strip(0, .6, -.66, -.3, c1); }
    const num = { porsche959: '959', aeroflash: '3', fordgt90: '15', chevystocker: '47', chevy1500: '15' }[id] || e.livery.text;
    const hf = Q(.2, 0), rf = Q((C.b + C.c) / 2, 0);
    if (id === 'aeroflash') { x.fillStyle = c3; x.beginPath(); x.arc(hf[0], hf[1], .34 * k, 0, 7); x.fill(); }
    text(num, hf[0], hf[1], id === 'porsche959' ? .4 : .55, id === 'aeroflash' ? c1 : c3, id === 'aeroflash' ? null : id === 'fordgt90' ? c1 : c2, up);
    text(num, rf[0], rf[1], .5, id === 'porsche959' ? c2 : '#ffffff', id === 'porsche959' ? c3 : c1, up);
    const hw = W / 2 * S.hood - .02;
    groove([Q(.06, hw), Q(C.a - .01, hw), Q(C.a - .01, -hw), Q(.06, -hw)], true);
    if (!S.bed) { groove([Q(C.d + .012, hw), Q(.975, hw), Q(.975, -hw), Q(C.d + .012, -hw)], true); }
    // screens, drawn as trapeziums that follow the lean of the sides
    const wT = W / 2 * C.wr - .09, wB = W / 2 * C.wb - .13;
    window_([Q(C.a + .016, wB), Q(C.b - .012, wT), Q(C.b - .012, -wT), Q(C.a + .016, -wB)]);
    if (id === 'fordgt90' || id === 'porsche959') { const f = lerp(C.c, C.d, .62), w = lerp(wT, wB, .45); window_([Q(C.c + .02, wT), Q(f, w), Q(f, -w), Q(C.c + .02, -wT)]); for (let i = 0; i < 6; i++) { const q = lerp(f + .02, .95, i / 5); x.fillStyle = '#0c0c0e'; const p = Q(q, w * .8); x.fillRect(p[0], p[1], .06 * k, w * 1.6 * k); } }
    else window_([Q(C.c + .012, wT), Q(C.d - .014, wB), Q(C.d - .014, -wB), Q(C.c + .012, -wT)]);
    x.restore();
    // handled edges: a few bright nicks where the paint has worn through
    const rng = HW.rng(id.length * 977 + 5), rnd = () => (typeof rng === 'function' ? rng() : rng.next());
    for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(225,226,230,${.25 + .5 * rnd()})`; const s = rnd() < .5 ? .03 : .955; x.fillRect((s + rnd() * .02) * TW, rnd() * TW, 1 + 3 * rnd(), 1 + 5 * rnd()); }
    return { body: c, alpha: a, decals: [] };
  }

  // ---------------------------------------------------------------- materials
  const shared = (name, make) => cache.mat[name] || (cache.mat[name] = make());
  // metal flake: tiny facets with random tilts, sitting under a smooth clearcoat
  function flake() {
    if (cache.tex.flake) return cache.tex.flake;
    const T = window.THREE, S = 256, c = canvas(S, S), x = c.getContext('2d'), im = x.createImageData(S, S), rng = HW.rng(53), rnd = () => (typeof rng === 'function' ? rng() : rng.next());
    for (let i = 0; i < S * S * 4; i += 4) { const on = rnd() < .5 ? 1 : .25; im.data[i] = 128 + (rnd() - .5) * 200 * on; im.data[i + 1] = 128 + (rnd() - .5) * 200 * on; im.data[i + 2] = 235; im.data[i + 3] = 255; }
    x.putImageData(im, 0, 0);
    const t = tex(c, false); t.wrapS = t.wrapT = T.RepeatWrapping; t.channel = 1; return (cache.tex.flake = t);
  }
  const TINT = { clear: 0x31404a, blue: 0x173a78, smoke: 0x23262b, black: 0x050506 };
  function mats(e) {
    const T = window.THREE, k = e.id + e.color;
    if (cache.mat[k]) return cache.mat[k];
    const lv = livery(e), silver = e.id === 'porsche959', P = { color: silver ? 0xd2d4da : 0xffffff, metalness: silver ? .62 : .58, roughness: .35, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.75, normalMap: flake(), normalScale: new T.Vector2(.2, .2) };
    const map = tex(lv.body), am = tex(lv.alpha, false);
    const std = (o) => () => new T.MeshStandardMaterial(o);
    return (cache.mat[k] = {
      livery: lv, paint: new T.MeshPhysicalMaterial({ map, ...P }),
      shell: new T.MeshPhysicalMaterial({ map, alphaMap: am, alphaTest: .5, side: T.DoubleSide, ...P }),
      glass: new T.MeshPhysicalMaterial({ color: TINT[e.tint] || TINT.clear, transparent: true, opacity: e.tint === 'black' ? .94 : .5, metalness: .1, roughness: .03, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.6, depthWrite: false }),
      trim: shared('trim', trimMat), wheel: shared('wheel', wheelMat),
      blur: shared('blur', () => new T.MeshStandardMaterial({ map: tex(blurFace()), metalness: .75, roughness: .28, transparent: true })),
      emboss: shared('emboss-' + e.id, () => { const c = canvas(512, 96), x = c.getContext('2d'); x.font = '700 46px "Barlow Condensed", Arial, sans-serif'; x.textAlign = 'center'; for (const [o, f] of [[2, 'rgba(0,0,0,.7)'], [-1, 'rgba(255,255,255,.8)'], [0, '#8f949c']]) { x.fillStyle = f; x.fillText(e.name.toUpperCase() + '  1:64', 256 + o, 44 + o); x.fillText('LUKEWARM WHEELS 1999', 256 + o, 88 + o); } return new T.MeshStandardMaterial({ map: tex(c), transparent: true, metalness: .7, roughness: .4, depthWrite: false }); }),
    });
  }
  // every bare-metal, rubber, lamp and cabin part of a car is one mesh that reads this strip:
  // colour, roughness (g) with metalness (b), and glow
  const STUFF = { base: ['#b9bdc4', .3, .95], baseB: ['#1b1c1f', .4, .7], chrome: ['#e8e8e8', .08, 1], head: ['#fffaf0', .06, 0, '#a89468'], tail: ['#c40812', .15, 0, '#ff1408'], dark: ['#0c0c0f', .6, 0], seat: ['#35322f', .8, 0] };
  const CELL = Object.keys(STUFF);
  function trimMat() {
    const T = window.THREE, cs = [0, 1, 2].map(() => canvas(128, 16)), xs = cs.map((c) => c.getContext('2d'));
    CELL.forEach((k, i) => { const [c, r, m, e] = STUFF[k]; [c, `rgb(255,${Math.round(r * 255)},${Math.round(m * 255)})`, e || '#000'].forEach((f, j) => { xs[j].fillStyle = f; xs[j].fillRect(i * 16, 0, 16, 16); }); });
    const rm = tex(cs[1], false);
    return new T.MeshStandardMaterial({ map: tex(cs[0]), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: tex(cs[2]), emissiveIntensity: .45, envMapIntensity: 1.4 });
  }
  function wheelMat() {
    const c = canvas(64, 64), x = c.getContext('2d'); x.fillStyle = 'rgb(255,107,0)'; x.fillRect(0, 0, 64, 64); x.fillStyle = 'rgb(255,20,255)'; x.fillRect(0, 59, 5, 5);
    const rm = tex(c, false);
    return new window.THREE.MeshStandardMaterial({ map: tex(sidewall()), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, envMapIntensity: 1.4 });
  }
  function sidewall() {
    const S = 512, c = canvas(S, S), x = c.getContext('2d'); x.fillStyle = '#131315'; x.fillRect(0, 0, S, S); x.fillStyle = '#e8e8e8'; x.fillRect(0, S - 40, 40, 40); x.translate(S / 2, S / 2);
    x.strokeStyle = '#26262a'; x.lineWidth = 3; for (const r of [.7, .95]) { x.beginPath(); x.arc(0, 0, S / 2 * r, 0, 7); x.stroke(); }
    x.font = '800 48px "Barlow Condensed", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#e6e2d6';
    for (const o of [0, Math.PI]) [...'LUKEWARM'].forEach((ch, i) => { x.save(); x.rotate(o + (i - 3.5) * .2); x.translate(0, -S / 2 * .825); x.fillText(ch, 0, 0); x.restore(); });
    return c;
  }
  function blurFace() {
    const S = 128, c = canvas(S, S), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [o, v, a] of [[0, 240, 1], [.2, 230, 1], [.26, 90, .8], [.5, 150, .6], [.8, 190, .7], [.86, 240, .9], [1, 220, .9]]) g.addColorStop(o, `rgba(${v},${v},${v + 6},${a})`);
    x.fillStyle = g; x.beginPath(); x.arc(64, 64, 64, 0, 7); x.fill(); return c;
  }

  // ---------------------------------------------------------------- wheels
  function wheelGeos(r, w, code) {
    const T = window.THREE, key = code + r;
    if (cache.geo[key]) return cache.geo[key];
    const hw = w / 2, V = (l) => l.map(([a, b]) => new T.Vector2(a * r, b)), lathe = (l, n) => { const g = new T.LatheGeometry(V(l), n); g.rotateZ(-Math.PI / 2); return g; };
    const tyre = lathe([[.62, -hw], [.93, -hw], [.985, -hw + .03], [1, -hw + .07], [1, hw - .07], [.985, hw - .03], [.94, hw]], 28);
    const side = new T.RingGeometry(.66 * r, .95 * r, 28, 1); side.rotateY(Math.PI / 2); side.translate(hw, 0, 0);
    const back = new T.CircleGeometry(.66 * r, 20); back.rotateY(Math.PI / 2); back.translate(hw - .13, 0, 0);
    const back2 = new T.CircleGeometry(.95 * r, 16); back2.rotateY(-Math.PI / 2); back2.translate(-hw, 0, 0);
    // a stepped chrome lip, a dished well, and spokes standing proud of a dark centre
    const ch = [lathe([[.58, hw - .12], [.61, hw - .01], [.68, hw + .012], [.7, hw - .004]], 28), lathe([[.17, hw - .1], [.16, hw + .01], [.09, hw + .035], [0, hw + .04]], 14)];
    const bar = (len, wd, r0, a, lean = 0, d = .06) => { const g = new T.BoxGeometry(d, len * r, wd * r); g.rotateX(lean); g.translate(hw - .05, (r0 + len / 2) * r, 0); g.rotateX(a); ch.push(g); };
    if (code === '5DOT') { const dish = lathe([[.6, hw - .1], [.4, hw - .045], [.12, hw - .05]], 24); for (let i = 0; i < 5; i++) { const g = new T.CylinderGeometry(.1 * r, .115 * r, .05, 10); g.rotateZ(-Math.PI / 2); const a = i * 1.2566; g.translate(hw - .02, Math.cos(a) * .38 * r, Math.sin(a) * .38 * r); ch.push(g); } back.copy(merge([back, dish])); }
    else if (code === 'SB') for (let i = 0; i < 10; i++) bar(.5, .13, .12, i * .6283, .32, .05);
    else { const n = code === '5SP' ? 5 : 3; for (let i = 0; i < n; i++) { bar(.52, .24, .1, i * 6.2832 / n); bar(.52, .09, .1, i * 6.2832 / n, 0, .1); } }
    const disc = new T.CircleGeometry(.66 * r, 28); disc.rotateY(Math.PI / 2); disc.translate(hw - .02, 0, 0);
    return (cache.geo[key] = { wheel: merge([texel(tyre, .5, .5), side, texel(back, .5, .5), texel(back2, .5, .5), texel(merge(ch), .03, .03)]), disc });
  }

  // ---------------------------------------------------------------- build
  function build(e, opts = {}) {
    const T = window.THREE, X = window.THREEX, sh = shapeOf(e), M = mats(e), { S, L, W, H, cab: C } = sh, hi = opts.quality !== 'low', id = e.id;
    const g = new T.Group(), parts = {};
    const add = (mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { geo.rotateX(rx); geo.rotateY(ry); geo.rotateZ(rz); geo.translate(x, y, z); (parts[mat] || (parts[mat] = [])).push(geo); };
    const box = (w, h, d, r = .03) => (hi && Math.min(w, h, d) > .085 ? new X.RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new T.BoxGeometry(w, h, d));
    const cyl = (r, l, n = 12, r2 = r) => new T.CylinderGeometry(r, r2, l, n);
    const both = (fn) => { fn(1); fn(-1); };
    // stations: even along the car, plus cosine-spaced ones hugging both arches
    const xs = []; const n = hi ? 32 : 20; for (let i = 0; i <= n; i++) xs.push(i / n);
    for (const w of sh.wz) { const m = hi ? 14 : 9; for (let i = 0; i <= m; i++) xs.push(sh.xOf(w - Math.cos(Math.PI * i / m) * sh.Ra * .9999)); xs.push(sh.xOf(w - sh.Ra - .004), sh.xOf(w + sh.Ra + .004)); }
    for (const a of [.076, .293, .617, 1]) xs.push(a * (S.cap || [.1])[0] / L, 1 - a * (S.cap || [.1, .08])[1] / L); if (S.bed) xs.push(S.bed.x0 - .003, S.bed.x0 + .003, S.bed.x1 - .003, S.bed.x1 + .003);
    const st = xs.filter((x) => x >= 0 && x <= 1).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 2e-4);
    const [painted, under] = split(loft(st, sh.zOf, sh.half), (x, y, z, ny, nx) => {
      const f = sh.xOf(z);
      // the whole wheel well is black, ends included, or the paint glows behind the tyre
      if (ny < .3 && Math.abs(x) > sh.xInner - .3) for (const w of sh.wz) if (Math.abs(z - w) < sh.Ra + .01 && Math.abs(nx) < .6 && (y < sh.r || Math.hypot(z - w, y - sh.r) < sh.Ra + .015)) return true;
      if (S.bed && f > S.bed.x0 && f < S.bed.x1 && y < H * .56 && Math.abs(x) < W / 2 * .83 && ny > -.5) return true;
      if (!S.bed && f > C.a + .03 && f < lerp(C.c, C.d, .7) && Math.abs(x) < W / 2 * S.hood && ny > .5) return true;
      return ny < -.6 || (Math.abs(x) < sh.xInner + .02 && y < sh.archY(z) + .01 && ny < .5 && Math.abs(z) < L * .46);
    });
    const mesh = (geo, mat) => { const m = new T.Mesh(geo, mat); g.add(m); return m; };
    const body = mesh(project(painted, sh), M.paint);
    add('dark', under);
    const cx = []; const cn = hi ? 26 : 14; for (let i = 0; i <= cn; i++) cx.push(lerp(C.a, C.d, i / cn)); cx.push(C.b, C.c); cx.sort((a, b) => a - b);
    const cabin = mesh(project(loft(cx.filter((x, i) => !i || x - cx[i - 1] > 1e-4), sh.zOf, (x) => sh.cabHalf(x, 0), .55), sh), M.shell);
    const glass = mesh(loft(cx.filter((x, i) => !i || x - cx[i - 1] > 1e-4), sh.zOf, (x) => sh.cabHalf(x, .022), .55), M.glass); glass.renderOrder = 1;
    // cockpit: two seats, dash, wheel, roll hoop
    const belt = H * C.belt, sx = W * .15, sz = sh.zOf(lerp(C.b, C.c, .6));
    both((s) => { add('seat', box(.42, .34, .12), s * sx, belt + .12, sz + .16, -.25); add('seat', box(.42, .1, .4), s * sx, belt, sz - .05); });
    add('dark', box(W * .6, .12, .2), 0, belt + .03, sh.zOf(lerp(C.a, C.b, .75)));
    add('seat', new T.TorusGeometry(.11, .018, 5, 14), -sx, belt + .12, sh.zOf(lerp(C.a, C.b, .95)), -.35);
    // base plate, rivets and axles
    const yb = H * S.bot[1][1];
    add('base', box(sh.xInner * 2 - .04, .1, L * .86, .04), 0, yb, 0); add('base', box(W * .84, .07, e.wheelbaseCm - sh.Ra * 2 - .12), 0, yb + .01, 0);
    both((s) => add('chrome', cyl(.1, .05), 0, yb - .055, s * L * .36));
    for (const z of sh.wz) add('chrome', cyl(.035, sh.wheelX * 2, 8), 0, sh.r, z, 0, 0, Math.PI / 2);
    // front and rear faces: z and half width of the body at a station
    const zf = sh.zOf(0), zr = sh.zOf(1), wF = W / 2 * sh.wid(0), wR = W / 2 * sh.wid(1), tF = H * sh.top(0), tR = H * sh.top(1), bF = H * sh.bot(0), bR = H * sh.bot(1);
    const lampRound = (x, y, z, r, tilt = 0) => { add('chrome', cyl(r * 1.18, .07, 18), x, y, z, Math.PI / 2 - tilt); const l = new T.SphereGeometry(r, 16, 8, 0, 6.2832, 0, 1.3); l.scale(1, .5, 1); add('head', l, x, y + Math.sin(tilt) * .02, z - .025, -Math.PI / 2 - tilt + Math.PI * 0); };
    const pipe = (x, y, z, r = .07, l = .2) => { add('chrome', new T.CylinderGeometry(r, r, l, 14, 1, true), x, y, z, Math.PI / 2); add('chrome', new T.TorusGeometry(r, .012, 6, 14), x, y, z + l / 2); add('dark', new T.CircleGeometry(r * .95, 12), x, y, z + l / 2 - .04); };
    const mirrors = (mat, y = belt + .1) => both((s) => { const x = s * (W / 2 * C.wb + .1), z = sh.zOf(C.a + .06); add(mat, box(.2, .12, .1), x, y, z); add('chrome', new T.PlaneGeometry(.15, .08), x, y, z + .052); });
    if (id === 'porsche959') {
      both((s) => { lampRound(s * wF * .92, H * .54, zf + .3, .145, .75); add('tail', box(wR * .7, .1, .05), s * wR * .5, tR - .08, zr + .005); add('head', box(.24, .06, .04), s * wF * .55, bF + .16, zf - .005); add('dark', box(.02, .16, .4), s * W * .478, H * .42, sh.zOf(.72)); });
      add('dark', box(wF * .8, .1, .04), 0, bF + .05, zf - .005); add('tail', box(wR * .5, .05, .04), 0, tR - .08, zr + .005); mirrors('plain');
      const wy = H * .82, z = sh.zOf(.94); add('plain', box(W * .84, .05, .36), 0, wy, z + .02, -.08); both((s) => add('plain', box(.06, wy - H * .56, .3), s * W * .4, (wy + H * .56) / 2, z, .18)); both((s) => pipe(s * .5, bR + .04, zr));
    } else if (id === 'aeroflash') {
      add('dark', new T.CircleGeometry(.17, 20), 0, H * .27, zf - .012, 0, Math.PI); add('chrome', new T.TorusGeometry(.17, .03, 8, 22), 0, H * .27, zf - .01); add('chrome', new T.ConeGeometry(.07, .16, 14), 0, H * .27, zf - .04, -Math.PI / 2);
      both((s) => { lampRound(s * W * .36, H * .58, sh.zOf(.045), .11, .5); add('tail', cyl(.085, .1, 16), s * W * .36, H * .6, sh.zOf(.992), Math.PI / 2); add('chrome', new T.TorusGeometry(.09, .018, 6, 18), s * W * .36, H * .6, sh.zOf(1) + .005); });
      const f = new T.Shape(); f.moveTo(0, 0); f.lineTo(1.75, .52); f.lineTo(2.0, .5); f.lineTo(1.85, -.1); f.lineTo(0, -.1); const fg = new T.ExtrudeGeometry(f, { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 }); fg.translate(0, 0, -.025); add('plain', fg, 0, H * .62, sh.zOf(.72), 0, -Math.PI / 2);
      pipe(0, H * .32, zr + .02, .2, .24); add('tail', new T.CircleGeometry(.09, 14), 0, H * .32, zr + .03);
    } else if (id === 'fordgt90') {
      both((s) => { add('head', box(.42, .045, .06), s * wF * .68, H * .45, zf + .05, 0, s * -.35, s * .2); add('chrome', box(.46, .09, .05), s * wF * .68, H * .45, zf + .08, 0, s * -.35, s * .2); add('dark', box(.03, .24, .5), s * W * .455, H * .5, sh.zOf(.66), 0, s * -.1); add('tail', box(wR * .8, .05, .04), s * wR * .5, tR - .08, zr + .01); add('dark', box(.5, .16, .05), s * wF * .55, bF + .1, zf + .0); });
      add('dark', box(wR * 1.5, .22, .04), 0, H * .46, zr + .005);
      for (const [x, y] of [[-.15, .42], [.15, .42], [0, .57], [0, .27]]) pipe(x, H * y, zr + .04, .085, .16);
      add('dark', box(W * .8, .05, .3), 0, bR - .06, zr - .08); mirrors('dark');
    } else if (id === 'chevystocker') {
      add('dark', box(wF * 1.3, .16, .04), 0, H * .3, zf - .005); add('plain', box(W * .9, .06, .26), 0, .16, zf + .04);
      both((s) => { add('head', box(.46, .13, .05), s * wF * .66, H * .43, zf - .0, 0, 0, 0); add('chrome', box(.5, .17, .04), s * wF * .66, H * .43, zf + .008); add('tail', box(.55, .14, .05), s * wR * .6, H * .5, zr + .005); pipe(s * .55, .24, zr); });
      add('plain', box(W * .88, .24, .04), 0, H * .7, sh.zOf(.985), -.42);                       // blade spoiler
      add('chrome', box(.75, .05, .66), 0, H * .635, sh.zOf(.2)); add('chrome', box(.36, .2, .52), 0, H * .7, sh.zOf(.2)); add('dark', box(.32, .11, .02), 0, H * .72, sh.zOf(.2) - .265);   // blower and scoop
      both((s) => { for (let i = 0; i < 4; i++) add('chrome', cyl(.035, .2, 8), s * .33, H * .66, sh.zOf(.2) + (i - 1.5) * .14, 0, 0, s * -.8); });
    } else {
      add('chrome', box(wF * 1.86, .2, .14), 0, H * .2, zf - .02); add('chrome', box(wR * 1.86, .18, .12), 0, H * .2, zr + .02);
      add('chrome', box(wF * 1.8, .4, .05), 0, H * .405, zf - .0); add('dark', box(wF * 1.02, .32, .05), 0, H * .405, zf - .012);
      for (const y of [-.09, .0, .09]) add('chrome', box(wF * 1.02, .025, .05), 0, H * .405 + y, zf - .022);
      both((s) => { add('head', box(.3, .22, .05), s * wF * .74, H * .425, zf - .015); add('tail', box(.12, .34, .05), s * wR * .86, H * .44, zr + .008); add('chrome', cyl(.075, 1.7, 12), s * (W / 2 - .06), .32, -.02, Math.PI / 2); });
      groovedBed(add, box, sh); mirrors('chrome', belt + .16);
      add('chrome', new T.TorusGeometry(W * .33, .045, 8, 22, Math.PI), 0, H * .58, sh.zOf(.63)); both((s) => lampRound(s * .32, H * .58 + W * .33, sh.zOf(.63) - .06, .085));
      add('dark', box(.62, .1, .5), 0, H * .625, sh.zOf(.17)); add('plain', box(.72, .09, .56), 0, H * .62, sh.zOf(.175));
    }
    // two draw calls for all of it: painted parts join the body, the rest is one trim mesh
    if (parts.plain) body.geometry = merge([body.geometry, ...parts.plain.map((q) => texel(q, .5, 3 / TW))]);
    delete parts.plain;
    const cell = (k) => (CELL.indexOf(k === 'base' && /black/.test(e.base) ? 'baseB' : k) + .5) / 8;
    mesh(merge(Object.keys(parts).flatMap((k) => parts[k].map((q) => texel(q, cell(k), .5)))), M.trim);
    const em = mesh(new T.PlaneGeometry(2.6, .5), M.emboss); em.rotation.set(Math.PI / 2, 0, Math.PI / 2); em.position.y = yb - .056; em.renderOrder = 2;
    // wheels: [front-left, front-right, rear-left, rear-right]
    const wg = wheelGeos(sh.r, sh.tireW, e.wheelCode), wheels = [], spokes = [], discs = [];
    for (const z of sh.wz) for (const s of [-1, 1]) {
      const pivot = new T.Group(), inner = new T.Group(); pivot.position.set(s * sh.wheelX, sh.r, z); if (s < 0) inner.rotation.y = Math.PI;
      const sp = new T.Mesh(wg.wheel, M.wheel), dc = new T.Mesh(wg.disc, M.blur); dc.visible = false;
      inner.add(sp, dc);
      pivot.add(inner); g.add(pivot); wheels.push(pivot); spokes.push(sp); discs.push(dc);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.renderOrder !== 2 && o !== glass; o.receiveShadow = true; } });
    Object.assign(g.userData, { wheels, body, parts: { cabin, glass, spokes, discs, fast: false }, dims: { length: L, width: W, height: H } });
    return g;
  }
  // pickup bed: ribbed liner and chrome rails
  function groovedBed(add, box, sh) {
    const B = sh.S.bed, len = (B.x1 - B.x0) * sh.L, zc = sh.zOf((B.x0 + B.x1) / 2), y = sh.H * B.floor;
    for (let i = -4; i <= 4; i++) add('seat', box(.07, .03, len * .95, .01), i * .19, y + .012, zc);
    for (const s of [1, -1]) add('chrome', box(.05, .05, len * .9, .02), s * sh.W / 2 * .8, sh.H * .605, zc);
  }

  // past this speed the eye cannot follow the spokes: swap them for a smeared disc
  function setWheelSpin(group, angle, angularSpeed) {
    const ws = group.userData.wheels, p = group.userData.parts;
    if (!ws) return;
    for (const w of ws) w.rotation.x = -angle;
    const fast = Math.abs(angularSpeed || 0) > 70;
    if (p && p.discs && p.fast !== fast) { p.fast = fast; for (const d of p.discs) d.visible = fast; }
  }

  // side-view icon for the roster, cut from the car's own atlas and profiles
  function thumbnail(e) {
    const sh = shapeOf(e), M = mats(e), c = canvas(256, 128), x = c.getContext('2d'), sc = 232 / sh.L, ox = 12, gy = 112, { H, L, cab: C } = sh, R = rows(sh);
    const PX = (f) => ox + f * L * sc, PY = (y) => gy - y * sc, line = [];
    for (let i = 0; i <= 80; i++) { const f = i / 80; let y = Math.max(sh.top(f), sh.shd(f)) * H; if (f > C.a && f < C.d) y = Math.max(y, sh.roofH(f) * H); line.push([PX(f), PY(y)]); }
    x.save(); x.beginPath(); line.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
    for (let i = 80; i >= 0; i--) { const f = i / 80; x.lineTo(PX(f), PY(Math.max(sh.bot(f) * H, sh.archY(sh.zOf(f))))); }
    x.closePath(); x.clip();
    x.drawImage(M.livery.body, 0, R.left, TW, H * R.k, ox, PY(H), L * sc, H * sc);
    // glass, inset from the roof line
    x.beginPath(); for (let i = 0; i <= 20; i++) { const f = lerp(C.a + .05, lerp(C.c, C.d, .4), i / 20), y = Math.max(C.belt * H + .03, sh.roofH(f) * H - .15); i ? x.lineTo(PX(f), PY(y)) : x.moveTo(PX(f), PY(y)); }
    x.lineTo(PX(lerp(C.c, C.d, .4)), PY(C.belt * H + .03)); x.lineTo(PX(C.a + .05), PY(C.belt * H + .03)); x.closePath();
    const gl = x.createLinearGradient(0, PY(H), 0, PY(C.belt * H)); gl.addColorStop(0, '#8fa6c2'); gl.addColorStop(1, '#141b26'); x.fillStyle = gl; x.fill();
    const sd = x.createLinearGradient(0, PY(H), 0, gy); sd.addColorStop(0, 'rgba(255,255,255,.4)'); sd.addColorStop(.45, 'rgba(255,255,255,0)'); sd.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = sd; x.fillRect(0, 0, 256, 128); x.restore();
    for (const z of sh.wz) for (const [q, col] of [[1, '#121214'], [.66, '#dfe3ea'], [.56, '#2a2b2f'], [.2, '#dfe3ea']]) { x.beginPath(); x.arc(PX(sh.xOf(z)), PY(sh.r), sh.r * sc * q, 0, 7); x.fillStyle = col; x.fill(); }
    return c;
  }

  Object.assign(HW.carModels || (HW.carModels = {}), { build, setWheelSpin, thumbnail, shapeOf, livery, loft });
})(window.HW);
