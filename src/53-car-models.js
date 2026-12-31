// 53-car-models.js - the five 1999 castings, built procedurally to collector quality.
//
// Each body is one smooth skin: a half section (sill, waist, fender crown, bonnet) drawn as a
// spline and swept nose to tail, closed at both ends, with arches, lamps and intakes cut into it
// (53b-car-mesh.js) so every opening has a rolled lip. The glasshouse is a second skin with its
// windows cut out, a tinted insert just inside it and a moulded cabin behind. Paint, ink and shut
// lines share one atlas per car in real centimetres (53c-car-paint.js); wheels, base and cabin
// come from 53d-car-parts.js, and what makes each casting itself from 53e-car-details.js.
//
// Conventions (the renderer and physics rely on them): centimetres; y = 0 is where the
// wheels touch; x = 0 is the centreline; z = 0 is mid-wheelbase; forward is -Z.
(function (HW) {
  const K = HW.carMesh, { clamp, lerp, smooth } = K;

  // ---------------------------------------------------------------- the castings
  // x is a fraction of length from the nose, heights are fractions of total height, widths of
  // half width. top = bonnet and deck centreline, sh = shoulder (fender crown), bot = sill.
  // cap = how far the nose and tail roll over, nose/tail = [plan sweep, lean] in cm.
  // cab: a/b = windscreen foot and head, c/d = backlight head and foot, belt = where it meets
  // the body, wb/wr = half widths at belt and roof, tail = roof height at c, bow = how far the
  // screens wrap round. win = side windows. sharp = which section corners are creases.
  const SHAPES = {
    porsche959: {      // rally supercar: round nose, haunches, long fastback, hoop wing
      top: [[0, .45], [.03, .5], [.1, .55], [.2, .585], [.3, .62], [.6, .66], [.8, .64], [.93, .58], [1, .5]],
      sh: [[0, .47], [.04, .56], [.12, .67], [.2, .68], [.34, .6], [.6, .63], [.8, .72], [.92, .67], [1, .54]],
      bot: [[0, .17], [.06, .13], [.94, .13], [1, .22]],
      wid: [[0, .95], [.03, .99], [.07, 1], [.2, .99], [.36, .9], [.62, .9], [.78, 1], [.92, 1], [.98, .98], [1, .96]],
      cap: [.14, .13], nose: [.5, .16], tail: [.24, .14],
      cab: { a: .3, b: .45, c: .6, d: .895, belt: .6, wb: .8, wr: .56, tail: .97, bow: [.4, .3] }, hood: .5, crown: .05, seats: '#5b5d63',
      win: [[.3, .56], [.575, .72]],
    },
    aeroflash: {       // jet-age streamliner: needle nose, bubble canopy, dorsal fin
      top: [[0, .36], [.06, .45], [.16, .55], [.32, .6], [.6, .62], [.82, .6], [1, .5]],
      sh: [[0, .38], [.05, .52], [.13, .77], [.22, .77], [.42, .56], [.6, .6], [.8, .8], [.9, .79], [1, .58]],
      bot: [[0, .22], [.05, .15], [.94, .15], [1, .24]],
      wid: [[0, .84], [.03, .92], [.08, .99], [.16, .99], [.3, .86], [.46, .74], [.6, .8], [.78, 1], [.92, 1], [1, .92]],
      cap: [.15, .14], nose: [.42, .1], tail: [.3, .1],
      cab: { a: .32, b: .46, c: .55, d: .82, belt: .56, wb: .64, wr: .3, tail: .99, bow: [.62, .5] }, hood: .44, crown: .09, seats: '#8a8578',
      win: [[.32, .505], [.52, .72]],
    },
    fordgt90: {        // sharp hypercar: flat planes, cab forward, triangular tail
      top: [[0, .43], [.08, .52], [.22, .6], [.3, .64], [.6, .7], [.86, .73], [1, .7]],
      sh: [[0, .46], [.05, .6], [.1, .78], [.2, .78], [.34, .64], [.6, .68], [.76, .8], [1, .76]],
      bot: [[0, .19], [.05, .13], [.93, .13], [1, .3]],
      wid: [[0, .95], [.05, 1], [.1, 1], [.24, .97], [.42, .86], [.6, .9], [.74, 1], [1, .97]],
      cap: [.08, .06], nose: [.62, .12], tail: [.06, .12],
      cab: { a: .25, b: .43, c: .55, d: .86, belt: .62, wb: .78, wr: .46, tail: .98, bow: [.42, .2] }, hood: .52, crown: .02, seats: '#4a4744',
      win: [[.25, .6]], sharp: [4, 6, 9],
    },
    chevystocker: {    // stock-car coupe: slab sides, three-box, tall roof, blade spoiler
      top: [[0, .5], [.05, .57], [.3, .62], [.76, .64], [.96, .64], [1, .6]],
      sh: [[0, .47], [.04, .58], [.12, .665], [.22, .665], [.5, .62], [.8, .67], [.94, .66], [1, .6]],
      bot: [[0, .17], [.05, .1], [.95, .12], [1, .18]],
      wid: [[0, .95], [.03, .99], [.08, 1], [.24, 1], [.36, .97], [.68, .97], [.8, 1], [.95, .98], [1, .95]],
      cap: [.11, .09], nose: [.24, .14], tail: [.1, .1],
      cab: { a: .32, b: .45, c: .65, d: .8, belt: .61, wb: .87, wr: .64, tail: .99, bow: [.26, .18] }, hood: .62, crown: .03,
      win: [[.32, .575], [.595, .74]],
    },
    chevy1500: {       // stepside pickup: square nose, upright cab, open bed, side pipes
      top: [[0, .5], [.03, .56], [.28, .6], [.58, .6], [1, .6]],
      sh: [[0, .5], [.03, .57], [.1, .6], [.58, .59], [1, .59]],
      bot: [[0, .19], [.04, .15], [.95, .16], [1, .2]],
      wid: [[0, .97], [.025, .99], [.08, 1], [.24, 1], [.34, .95], [.575, .95], [.63, .86], [.68, .9], [.76, 1], [.9, 1], [.96, .92], [1, .88]],
      cap: [.09, .06], nose: [.13, .07], tail: [.03, .02],
      cab: { a: .27, b: .37, c: .53, d: .575, belt: .58, wb: .9, wr: .72, tail: .99, bow: [.14, .05] }, hood: .7, crown: .025, seats: '#8a6a45',
      win: [[.27, .56]], bed: { x0: .592, x1: .982, w: .72, floor: .36 },
    },
  };

  function shapeOf(e) {
    const S = SHAPES[e.id] || SHAPES.fordgt90, L = e.lengthCm, W = e.widthCm, H = e.heightCm, r = e.wheelRadiusCm, C = S.cab;
    const top = K.curve(S.top), shd = K.curve(S.sh), bot = K.curve(S.bot), wid = K.curve(S.wid);
    const zOf = (x) => -L / 2 + x * L, xOf = (z) => (z + L / 2) / L;
    const wz = [-e.wheelbaseCm / 2, e.wheelbaseCm / 2], Ra = r + 0.065, tireW = 0.4;
    const wheelX = W / 2 - tireW / 2 - 0.03, xInner = W / 2 - tireW - 0.09;
    const archY = (z) => { let y = 0; for (const w of wz) { const d = z - w; if (Math.abs(d) < Ra) y = Math.max(y, r + Math.sqrt(Ra * Ra - d * d)); } return y; };
    // inside a wheel arch (negative) seen from the side: a round top on straight legs
    const arch = (y, z) => { const d = Math.min(Math.abs(z - wz[0]), Math.abs(z - wz[1])); return y > r ? Math.hypot(d, y - r) - Ra : d - Ra; };
    // the fender crown has to clear the tyre: a soft dome over each wheel
    const crownOver = (z) => { let y = 0; for (const w of wz) y = Math.max(y, r + Ra + .13 - (z - w) ** 2 * .85); return y; };
    const over = (a, b, k = .07) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.max(a, b) + h * h * k / 4; };
    // nothing may hang into the floor of the tightest loop (see carParts.rise)
    const sill = (x) => Math.max(H * bot(x), HW.carParts.rise({ e }, zOf(x)) + .055);

    // half section, sill to bonnet centreline, as spline control points [lateral, height]
    function half(x) {
      const w = W / 2 * wid(x), z = zOf(x) + warp(zOf(x), w * .9, H * .6), yb = sill(x), lift = crownOver(z), yT = H * top(x), yS = over(H * shd(x), lift), hw = Math.min(w * .8, W / 2 * S.hood), ym = lerp(yb, yS, .6);
      const p = [[w * .9, yb + .035], [w * .955, yb], [w * .985, yb + .055], [w * .972, lerp(yb, ym, .55)], [w * 1.006, ym], [w * .998, lerp(ym, yS, .55)], [w * .962, yS - .045], [w * .86, yS + .01], [lerp(w * .84, hw, .55), over(lerp(yS, yT, .5), lift + .035)], [hw, over(yT, lift - .17)], [hw * .5, yT + S.crown * .75], [0, yT + S.crown]];
      if (S.sharp) for (const i of S.sharp.slice().reverse()) p.splice(i, 0, [p[i][0], p[i][1]]);
      return p;
    }
    // how far a point near either end is swept back round the plan, and leaned over
    function warp(z, lat, y) {
      const q = smooth(.24 * L, 0, z + L / 2), t = smooth(.24 * L, 0, L / 2 - z), k = Math.min(1, Math.abs(lat) / (W / 2)), u = clamp((y / H - .3) * 2.2, 0, 1);
      return q * (S.nose[0] * k * k * k + S.nose[1] * u * u) - t * (S.tail[0] * k * k * k + S.tail[1] * u * u);
    }

    // the glasshouse
    const belt = H * C.belt, rough = (x) => (x <= C.a || x >= C.d ? C.belt : x < C.b ? lerp(C.belt, 1, Math.pow((x - C.a) / (C.b - C.a), .86)) : x < C.c ? lerp(1, C.tail, Math.pow((x - C.b) / (C.c - C.b), 2)) : lerp(C.tail, C.belt, Math.pow((x - C.c) / (C.d - C.c), C.d - C.c > .2 ? 1.25 : 1)));
    const tab = new Float64Array(401), sg = Math.min(.014, (C.d - C.c) * .14); for (let i = 0; i <= 400; i++) { let s = 0, n = 0; for (let j = -5; j <= 5; j++) { const g = Math.exp(-j * j / 8); s += g * rough(i / 400 + j * sg / 2.5); n += g; } tab[i] = s / n; }
    const roofH = (x) => { const f = clamp(x, 0, 1) * 400, i = Math.min(399, Math.floor(f)); return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
    const y0 = belt - .09, cabW = (y) => W / 2 * lerp(C.wb, C.wr, Math.pow(clamp((y - y0) / (H - y0), 0, 1), 1.3));
    const roofY = (x) => Math.max(y0 + .02, H * roofH(x) - .034);
    const bowOf = (x) => C.bow[0] * smooth(lerp(C.b, C.c, .5), C.a, x) - C.bow[1] * smooth(lerp(C.b, C.c, .5), C.d, x);
    const wbelt = W / 2 * C.wb, bent = (x, lat) => zOf(x) + bowOf(x) * (lat / wbelt) ** 2;
    function cabHalf(x) {
      const y1 = roofY(x), at = (t) => [cabW(lerp(y0, y1, t)), lerp(y0, y1, t)], e1 = cabW(y1);
      return [[wbelt + .07, y0 - .02], [wbelt + .015, y0 + Math.min(.04, (y1 - y0) * .2)], at(.3), at(.6), [cabW(lerp(y0, y1, .88)) + .004, lerp(y0, y1, .9)], [e1 - .035, y1 - .004], [e1 * .82, y1 + .014], [e1 * .42, y1 + .03], [0, y1 + .034]];
    }
    // which station a point of the glasshouse came from, once the bow is undone
    const station = (z, lat) => { let x = xOf(z); for (let i = 0; i < 3; i++) x = xOf(z - bowOf(x) * (lat / wbelt) ** 2); return x; };
    return { e, S, L, W, H, r, top, shd, bot, wid, sill, zOf, xOf, wz, Ra, tireW, wheelX, xInner, archY, arch, half, warp, cab: C, belt, roofH, roofY, cabW, wbelt, bent, bowOf, station, cabHalf };
  }

  // ---------------------------------------------------------------- the skins
  // the body: rings open out from a point low on the nose, roll over the cap, run down the car and
  // close to a point again at the tail. skin.view says which picture of the atlas a cell belongs to
  function bodySkin(sh, hi) {
    const { S, L, H } = sh, R = [], caps = hi ? [90, 68, 46, 24] : [90, 45], [r0, r1] = S.cap;
    for (const s of hi ? [0, .4, .76] : [0, .6]) R.push([0, 90, s]);
    for (const a of caps) R.push([r0 * (1 - Math.sin(a * Math.PI / 180)) / L, a, 1]);
    const a = R.length - Math.ceil(caps.length / 2), n = hi ? (S.sharp ? 36 : 40) : 26, x0 = r0 / L, x1 = 1 - r1 / L;
    for (let i = 0; i <= n; i++) { const t = i / n; R.push([lerp(x0, x1, t - Math.sin(t * Math.PI * 2) * .045), 0, 1]); }
    const b = R.length + Math.floor(caps.length / 2);
    for (const q of caps.slice().reverse()) R.push([1 - r1 * (1 - Math.sin(q * Math.PI / 180)) / L, q, 1]);
    for (const s of hi ? [.76, .4, 0] : [.6, 0]) R.push([1, 90, s]);
    const secs = R.map(([x, ang, s]) => {
      const h = K.spline(sh.half(x), hi ? [1, 1, 2, 2, 2] : 1), z = sh.zOf(x), t = 1 - Math.cos(ang * Math.PI / 180), rc = x < .5 ? r0 : r1, w = h.reduce((m, p) => Math.max(m, p[0]), 0), lo = sh.sill(x), up = h[h.length - 1][1], yc = (lo + up) / 2, sy = 1 - Math.min(.65, 2 * rc / Math.max(.01, up - lo)) * t, sx = 1 - rc * t / w, y0 = yc + (lo - yc) * sy;
      return h.map((p) => { const lat = p[0] * sx * s, y = y0 + (yc + (p[1] - yc) * sy - y0) * s; return [lat, y, z + sh.warp(z, lat, y)]; });
    });
    const m = secs[0].length, nv = 2 * m - 1, skin = K.grid(R.length, nv, (i, j) => { const p = secs[i][j < m ? j : nv - 1 - j]; return [j < m ? -p[0] : p[0], p[1], p[2]]; });
    // the shoulder column, where the side pictures meet the plan view
    let k = 0; const mid = secs[Math.floor(R.length * .5)]; for (let j = 1; j < m; j++) { const dy = mid[j][1] - mid[j - 1][1], dx = mid[j - 1][0] - mid[j][0]; if (mid[j][1] > H * .45 && dx > dy) { k = j; break; } }
    skin.view = (i, j) => (i < a ? 3 : i > b ? 4 : j < k ? 1 : j > nv - 1 - k ? 2 : 0);
    return skin;
  }

  function cabSkin(sh, hi) {
    const { cab: C } = sh, n = hi ? 27 : 18, per = hi ? 2 : 1, lo = C.a - .012, up = C.d + .012, secs = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(lo, up, t - Math.sin(t * Math.PI * 2) * .03); secs.push(K.spline(sh.cabHalf(x), per).map((p) => [p[0], p[1], sh.bent(x, p[0])])); }
    const m = secs[0].length, nv = 2 * m - 1, skin = K.grid(n + 1, nv, (i, j) => { const p = secs[i][j < m ? j : nv - 1 - j]; return [j < m ? -p[0] : p[0], p[1], p[2]]; });
    const k = per * 5; skin.view = (i, j) => (j < k ? 1 : j > nv - 1 - k ? 2 : 0);
    return skin;
  }

  // the windows, as one distance: negative in the glass
  function windowsOf(sh) {
    const { S, H, cab: C, zOf } = sh, N = 200, arc = [0], X = (i) => lerp(C.a - .02, C.d + .02, i / N), P = .085;
    for (let i = 1; i <= N; i++) arc.push(arc[i - 1] + Math.hypot(zOf(X(i)) - zOf(X(i - 1)), sh.roofY(X(i)) - sh.roofY(X(i - 1))));
    const sOf = (x) => { const f = clamp((x - C.a + .02) / (C.d - C.a + .04), 0, 1) * N, i = Math.min(N - 1, Math.floor(f)); return arc[i] + (arc[i + 1] - arc[i]) * (f - i); };
    const low = (x) => Math.max(sh.belt, H * sh.top(x), H * sh.shd(x) - .02) + .055;
    // where the screen comes up to height y, from either end
    const find = (from, to, y) => { for (let i = 0; i <= 300; i++) { const x = lerp(from, to, i / 300); if (sh.roofY(x) >= y(x)) return x; } return to; };
    const screen = (x0, x1) => { const w = (x) => sh.cabW(sh.roofY(x)) - P, k = 6, pts = []; for (let i = 0; i <= k; i++) { const x = lerp(x0, x1, i / k); pts.push([w(x), sOf(x)]); } return K.poly2(pts.concat(pts.slice().reverse().map((p) => [-p[0], p[1]])), .07); };
    const f0 = find(C.a, C.b, (x) => low(x) + .01), f1 = find(C.a, C.b + .03, () => H - .034 - .075), front = screen(f0, f1);
    const r0 = find(C.d, C.c - .03, () => H * C.tail - .034 - .085), r1 = find(C.d, C.c, (x) => low(x) + .02), rear = screen(r1, r0);
    const zm = zOf((C.b + C.c) / 2);
    const sides = S.win.map(([a, b]) => {
      const lo = [], up = [];
      for (let i = 0; i <= 24; i++) { const x = lerp(a, b, i / 24), h = Math.min(sh.roofY(x) - .105, H - .034 - .115), l = low(x); if (h < l + .02) continue; const s = (y) => sh.bent(x, sh.cabW(y)); lo.push([s(l) + (x < C.b ? .07 : 0) - (x > C.c ? .05 : 0), l]); up.push([s(h) + (x < C.b ? .07 : 0) - (x > C.c ? .05 : 0), h]); }
      return K.poly2(lo.concat(up.reverse()), .055);
    });
    // the side glass only counts out on the wall itself, so the screens and it can share one distance
    return (x, y, z) => {
      const out = sh.cabW(y) - .07 - Math.abs(x); let d = (z < zm ? front : rear)(x, sOf(sh.station(z, x)));
      if (out < .3) for (const f of sides) d = Math.min(d, Math.max(out, f(z, y)));
      return d;
    };
  }

  // ---------------------------------------------------------------- build
  const TINT = { clear: ['#5d6a70', .2], blue: ['#0f2f6e', .52], smoke: ['#17181b', .6], black: ['#040405', .97] };
  function build(e, opts = {}) {
    const T = window.THREE, P = HW.carParts, sh = shapeOf(e), { L, W, H, cab: C, zOf } = sh, hi = opts.quality !== 'low';
    const dims = { len: L * .885, wid: W * .96, y: H * sh.S.bot[1][1] - .02, z: 0 }, M = HW.carPaint.of(e, sh, dims);
    const g = new T.Group(), B = new P.Bin(3), G = new P.Bin(4), skin = bodySkin(sh, hi), painted = [skin];

    // ---- what is cut out of the body: arches, then whatever the casting's own details ask for
    const pits = [], hit = (o, d) => K.hit(skin, o, d);
    const ctx = {
      sh, B, G, hi, P,
      front: (x, y) => hit([x, y, -L], [0, 0, 1]), rear: (x, y) => hit([x, y, L], [0, 0, -1]), side: (s, y, z) => hit([s * W, y, z], [-s, 0, 0]), above: (x, z) => hit([x, H * 2, z], [0, -1, 0]),
      through: (p, d) => { const l = Math.hypot(...d), u = d.map((v) => v / l); return hit(p.map((v, k) => v - u[k] * 3), u); },
      // a recess at a point of the skin; shape(x, up) is negative inside. Returns the frame it sits in
      pit(h, shape, depth = .06, along = [0, 1, 0], dir) {
        const m = P.stand(h.p, h.n, along), q = m.elements;
        pits.push({ depth, dir: dir || [-h.n[0], -h.n[1], -h.n[2]], f: (x, y, z) => { const a = x - q[12], b = y - q[13], c = z - q[14]; if (Math.abs(a * q[4] + b * q[5] + c * q[6]) > .15) return 9; return shape(a * q[0] + b * q[1] + c * q[2], a * q[8] + b * q[9] + c * q[10]); } });
        return m;
      },
      // a painted part that is not the skin: it wears the body colour and nothing else
      paint(geo, o = {}) {
        const m = o.m || new T.Matrix4().compose(new T.Vector3(o.x || 0, o.y || 0, o.z || 0), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'ZYX')), new T.Vector3(1, 1, 1)), q = m.elements, n = geo.p.length / 3, out = { P: [], N: [], F: [], G: [], I: geo.i.slice(), view: () => 5 };
        for (let i = 0; i < n * 3; i += 3) { const [a, b, c] = [geo.p[i], geo.p[i + 1], geo.p[i + 2]], [u, v, w] = [geo.n[i], geo.n[i + 1], geo.n[i + 2]]; for (let k = 0; k < 3; k++) { out.P.push(q[k] * a + q[4 + k] * b + q[8 + k] * c + q[12 + k]); out.N.push(q[k] * u + q[4 + k] * v + q[8 + k] * w); } out.F.push(1, o.edge ?? .3); out.G.push(0, 0); }
        painted.push(out);
      },
    };
    HW.carDetails[e.id] && HW.carDetails[e.id](ctx);
    K.cut(skin, (x, y, z) => Math.max(sh.arch(y, z), W / 2 - .42 - Math.abs(x)), { R: .03, h: .06, passes: hi ? 1 : 0, D: .15, dir: (x) => [-Math.sign(x), 0, 0] });
    if (pits.length) {
      let b = null; const f = (x, y, z) => { let d = 9; for (const p of pits) { const q = p.f(x, y, z); if (q < d) { d = q; b = p; } } return d; };
      K.cut(skin, f, { R: .018, h: hi ? .045 : .09, passes: hi ? 3 : 1, tol: .008, D: (x, y, z) => (f(x, y, z), b.depth), dir: (x, y, z) => (f(x, y, z), b.dir) });
    }
    // the skin under the glasshouse is open, or the cabin could not be seen
    let xe = C.d; while (xe > C.c && sh.roofY(xe) < H * Math.max(sh.top(xe), sh.shd(xe)) + .05) xe -= .004;
    const za = zOf(C.a) + .16, zd = zOf(xe) - .1, hole = (x, y, z, nx, ny) => (ny < .25 || y < H * .4 ? 9 : K.box2(x, zOf(sh.station(z, x)) - (za + zd) / 2, sh.wbelt - .1, (zd - za) / 2, .15));
    K.cut(skin, hole, { R: 0, passes: 0 });

    // ---- glasshouse, and the clear insert that fills it from inside
    const cabin = cabSkin(sh, hi), glassy = K.inset(K.copy(cabin), .04), win = windowsOf(sh);
    K.cut(cabin, win, { R: .02, D: .045, h: .05, passes: hi ? 2 : 0, open: [.85, .45] }); painted.push(cabin);
    K.cut(glassy, (x, y, z) => .06 - win(x, y, z), { R: 0, passes: 0 });
    { const used = new Map(), q = { p: [], n: [], i: [] }; for (const v of glassy.I) { let n = used.get(v); if (n === undefined) { n = q.p.length / 3; used.set(v, n); for (let k = 0; k < 3; k++) { q.p.push(glassy.P[v * 3 + k]); q.n.push(glassy.N[v * 3 + k]); } } q.i.push(n); } G.add(TINT[e.tint] || TINT.clear, q); }

    // ---- what sits under and inside
    const tub = { x: sh.wbelt - .13, y: H * sh.S.bot[1][1] + .16, z0: zOf(C.a) + .3, z1: Math.min(zOf(lerp(C.b, C.c, .5)) + .62, zOf(C.d) - .12) };
    if (e.tint !== 'black') { P.cabin(B, sh, tub); if (zOf(C.d) - tub.z1 > .3) B.add('cabin', P.box(tub.x * 2, .05, zOf(C.d) - tub.z1, .02), { y: sh.belt - .1, z: (zOf(C.d) + tub.z1) / 2, open: .55 }); }
    else B.add('dark', P.box(tub.x * 2, .05, zOf(C.d) - zOf(C.a) - .2, .02), { y: sh.belt - .06, z: (zOf(C.a) + zOf(C.d)) / 2 });
    P.base(B, sh, dims);
    for (const z of sh.wz) for (const s of [1, -1]) {          // wheel wells: a dark drum behind each arch
      const x1 = W / 2 - .13, x0 = W / 2 - .46, q = new T.Matrix4().makeBasis(new T.Vector3(0, 0, s), new T.Vector3(s, 0, 0), new T.Vector3(0, 1, 0)).setPosition(s * x1, sh.r, z);
      B.add('dark', P.lathe([[0, x0 - x1], [sh.Ra + .02, x0 - x1], [sh.Ra + .02, 0]], 18, Math.PI), { m: q, flip: true });
    }

    const mesh = (geo, mat) => { const m = new T.Mesh(geo, mat); g.add(m); return m; };
    const A = M.livery.atlas, blank = [A.w / 2 / A.w, 1 - (A.top[3] + H / 2) * HW.carPaint.PX / A.h];
    const body = mesh(K.geometry(painted, (i, j, m) => m.view(i, j), (v, x, y, z) => (v === 5 ? [blank[0] + z * .012, blank[1] + (x - y) * .012, z * 1.1 + 2, x + y * .9] : A.uv(v, x, y, z))), M.paint);
    const trim = mesh(B.geometry(), M.trim), glass = mesh(G.geometry(), M.glass); glass.renderOrder = 1;

    // wheels: [front-left, front-right, rear-left, rear-right]
    const wg = P.wheel(sh.r, sh.tireW, e.wheelCode), wm = P.wheelMats(), wheels = [], spokes = [], discs = [];
    for (const z of sh.wz) for (const s of [-1, 1]) {
      const pivot = new T.Group(), inner = new T.Group(); pivot.position.set(s * sh.wheelX, sh.r, z); if (s < 0) inner.rotation.y = Math.PI;
      const sp = new T.Mesh(wg.geo, wm.wheel), dc = new T.Mesh(wg.disc, wm.blur); dc.visible = false;
      inner.add(sp, dc); pivot.add(inner); g.add(pivot); wheels.push(pivot); spokes.push(sp); discs.push(dc);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o !== glass && !discs.includes(o); o.receiveShadow = true; } });
    // what the paint mirrors from below: 55-render-cars.js keeps it up to date, a stand is grey
    const around = { ground: new T.Color(.1, .095, .09), side: 0 }, set = () => { M.place.uGround.value.copy(around.ground); M.place.uSide.value = around.side; };
    body.onBeforeRender = trim.onBeforeRender = glass.onBeforeRender = set;
    Object.assign(g.userData, { wheels, body, around, parts: { cabin: body, glass, spokes, discs, fast: false }, dims: { length: L, width: W, height: H } });
    return g;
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
    const sh = shapeOf(e), lv = HW.carPaint.of(e, sh, { len: sh.L * .885, wid: sh.W * .96 }).livery, c = HW.carPaint.canvas(256, 128), x = c.getContext('2d'), sc = 232 / sh.L, ox = 12, gy = 112, { H, L, cab: C } = sh, k = HW.carPaint.PX;
    const PX = (f) => ox + f * L * sc, PY = (y) => gy - y * sc, line = [];
    for (let i = 0; i <= 80; i++) { const f = i / 80; let y = Math.max(sh.top(f), sh.shd(f)) * H; if (f > C.a && f < C.d) y = Math.max(y, sh.roofH(f) * H); line.push([PX(f), PY(y)]); }
    x.save(); x.beginPath(); line.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
    for (let i = 80; i >= 0; i--) { const f = i / 80; x.lineTo(PX(f), PY(Math.max(sh.bot(f) * H, sh.archY(sh.zOf(f))))); }
    x.closePath(); x.clip();
    x.fillStyle = lv.paint; x.fillRect(0, 0, 256, 128);
    x.drawImage(lv.ink, 0, lv.atlas.top[1] * k, L * k, H * k, ox, PY(H), L * sc, H * sc);
    // glass, inset from the roof line
    x.beginPath(); for (let i = 0; i <= 20; i++) { const f = lerp(C.a + .05, lerp(C.c, C.d, .4), i / 20), y = Math.max(C.belt * H + .03, sh.roofH(f) * H - .15); i ? x.lineTo(PX(f), PY(y)) : x.moveTo(PX(f), PY(y)); }
    x.lineTo(PX(lerp(C.c, C.d, .4)), PY(C.belt * H + .03)); x.lineTo(PX(C.a + .05), PY(C.belt * H + .03)); x.closePath();
    const gl = x.createLinearGradient(0, PY(H), 0, PY(C.belt * H)); gl.addColorStop(0, '#8fa6c2'); gl.addColorStop(1, '#141b26'); x.fillStyle = gl; x.fill();
    const sd = x.createLinearGradient(0, PY(H), 0, gy); sd.addColorStop(0, 'rgba(255,255,255,.4)'); sd.addColorStop(.45, 'rgba(255,255,255,0)'); sd.addColorStop(1, 'rgba(0,0,0,.35)'); x.fillStyle = sd; x.fillRect(0, 0, 256, 128); x.restore();
    for (const z of sh.wz) for (const [q, col] of [[1, '#121214'], [.66, '#dfe3ea'], [.56, '#2a2b2f'], [.2, '#dfe3ea']]) { x.beginPath(); x.arc(PX(sh.xOf(z)), PY(sh.r), sh.r * sc * q, 0, 7); x.fillStyle = col; x.fill(); }
    return c;
  }

  Object.assign(HW.carModels || (HW.carModels = {}), { build, setWheelSpin, thumbnail, shapeOf, livery: (e) => HW.carPaint.livery(e) });
})(window.HW);
