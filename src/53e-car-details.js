// 53e-car-details.js - what makes each casting itself: lamps, grilles, intakes, pipes, wings,
// bumpers. Every lamp and intake is a recess cut into the skin at the point a ray finds, with its
// own parts set down inside it, so nothing floats and nothing is just painted on.
(function (HW) {
  const K = HW.carMesh, P = HW.carParts, { box, lathe, cyl, dome, pipe, sweep, round } = P, both = (f) => { f(1); f(-1); };
  // a place inside a recess: along x, out of the skin (y), up (z)
  const loc = (m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const T = window.THREE; return m.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1))); };
  const slot = (hw, hh, r = .03) => (x, y) => K.box2(x, y, hw, hh, r), disc = (r) => (x, y) => Math.hypot(x, y) - r;

  // a round lamp: plated bowl, a bulb, a domed lens a hair proud of the paint
  function lampRound(c, h, r, kind = 'clear') {
    const m = c.pit(h, disc(r + .02), .1);
    c.B.add('chrome', lathe([[r + .004, .0], [r * .92, -.03], [r * .6, -.085], [0, -.1]].map(([a, b]) => [a, b]), 20, Math.PI * 2, true), { m, flip: true, open: .8 });
    c.B.add('chrome', lathe([[r + .024, -.11], [r + .024, .002], [r + .012, .014], [r - .006, .006], [r - .012, -.02]], 20), { m });
    if (kind === 'clear') c.B.add('bulb', dome(r * .24, r * .3, 11), { m: loc(m, 0, -.085) });
    c.G.add(kind, dome(r - .004, r * .3, 18), { m: loc(m, 0, 0) });
  }
  // an oblong one
  function lampBox(c, h, hw, hh, kind = 'clear', o = {}) {
    const m = c.pit(h, slot(hw, hh, o.r ?? .035), .075, o.along);
    c.B.add('chrome', box(hw * 2, .02, hh * 2, .005), { m: loc(m, 0, -.07), open: .75 });
    if (kind === 'clear') for (const x of hw > hh * 2 ? [-hw * .45, hw * .45] : [0]) c.B.add('bulb', dome(Math.min(hw, hh) * .5, .03, 11), { m: loc(m, x, -.062) });
    // a lens is thick at its edge; ribs moulded in the back of it catch the light
    c.G.add(kind, box(hw * 2 - .03, .035, hh * 2 - Math.min(.03, hh * .4), .012), { m: loc(m, 0, -.012) });
    if (hw > .1) for (let i = 1; i < 6; i++) c.B.add('dull', box(.007, .01, hh * 1.9, 0), { m: loc(m, hw * (i / 3 - 1), -.055) });
    return m;
  }
  // a dark opening, with bars across it if n is given
  function vent(c, h, shape, depth, w, up, bars = 0, kind = 'chrome', along) {
    const m = c.pit(h, shape, depth, along);
    c.B.add('dark', box(w * 2, .02, up * 2, .004), { m: loc(m, 0, -depth + .008) });
    for (let i = 0; i < bars; i++) c.B.add(kind, box(w * 2 - .02, .03, .024, .009), { m: loc(m, 0, -depth * .45, up * ((i + 1) / (bars + 1) * 2 - 1)), open: .9 });
    return m;
  }
  const tail = (c, x, y, z, r, l = .2, kind = 'chrome') => c.B.add(kind, pipe(r, l, 18), { x, y, z: z - .05, rx: Math.PI / 2, open: (X, Y, Z) => (Math.hypot(X - x, Y - y) < r - .014 ? .3 : 1) });
  // a strip that follows the skin round the nose or tail: it takes its line from the skin at `at`
  function bumper(c, face, y, half, sec, off = .05, n = 14, at = y) {
    const path = []; for (let i = 0; i <= n; i++) { const x = half * (i / n * 2 - 1), h = face(x, at); if (h) path.push([h.p[0] + h.n[0] * off, y, h.p[2] + h.n[2] * off]); }
    return sweep(path, sec, [0, 1, 0]);
  }
  // grille bars bow with the nose instead of standing off it at the ends
  const bars = (c, y, half, up, n) => { for (let i = 0; i < n; i++) c.B.add('chrome', bumper(c, c.front, y + up * ((i + 1) / (n + 1) * 2 - 1), half, rounded(.03, .024, .008, 2), -.03, 8, y), { open: .9 }); };
  const rounded = (w, h, r = .03, k = 3) => { const q = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i < k; i++) { const a = (a0 + i / (k - 1)) * Math.PI / 2; q.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r]); } return q; };
  // a pressed bumper is crowned, so it gathers the whole room into a bright line and a dark one
  const crowned = (w, h, n = 14) => { const q = []; for (let i = 0; i < n; i++) { const a = (i + .5) / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); q.push([Math.sign(c) * Math.pow(Math.abs(c), .75) * w / 2, Math.sign(s) * Math.pow(Math.abs(s), .75) * h / 2]); } return q; };
  function mirrors(c, kind) {
    const { sh, B } = c, z = sh.zOf(sh.cab.a) + sh.cab.bow[0] + .24, y = Math.max(sh.belt, sh.H * sh.shd(sh.xOf(z))) + .15;
    both((s) => {
      const x = s * (sh.cabW(y) + .13), g = box(.2, .125, .1, .045), o = { x, y, z, ry: s * -.12 };
      if (kind) B.add(kind, g, o); else c.paint(g, o);
      B.add('chrome', box(.155, .085, .012, .004), { x, y, z: z + .05, ry: s * -.12 });
      B.add('black', box(.12, .035, .05, .012), { x: s * (sh.cabW(y) + .02), y: y - .06, z: z - .005, rz: s * .5 });
    });
  }

  HW.carDetails = {
    // rally supercar: laid-back round lamps, slim intakes, a full-width red strip, the hoop wing
    porsche959(c) {
      const { sh, B } = c, { W, H, zOf } = sh, zr = zOf(1);
      both((s) => {
        lampRound(c, c.through([s * W * .335, H * .56, zOf(.075)], [0, -.62, .78]), .15);
        vent(c, c.front(s * W * .235, H * .325), slot(.16, .036, .03), .1, .17, .05);
        lampBox(c, c.front(s * W * .365, H * .335), .07, .03, 'amber', { r: .025 });
        vent(c, c.side(s, H * .45, zOf(.735)), (x, y) => K.box2(x + y * .3 * s, y, .055, .15, .05), .13, .16, .19);
        tail(c, s * .46, H * .235, zr - .1, .062, .2);
      });
      vent(c, c.front(0, H * .325), slot(.17, .036, .03), .1, .18, .05);
      c.pit(c.rear(0, H * .415), slot(W * .37, .042, .04), .06); B.add('dull', bumper(c, c.rear, H * .415, W * .38, rounded(.12, .02, .005, 2), -.05));
      c.G.add('red', bumper(c, c.rear, H * .415, W * .365, rounded(.062, .03, .012), -.008));
      // the wing: one hoop, uprights and blade in a single sweep, thin edge to the back
      const foil = (chord, th) => { const q = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832, x = Math.cos(a); q.push([x * chord / 2, Math.sin(a) * th / 2 * (1 - x * .55)]); } return q; };
      const path = [], z0 = zOf(.925), wy = H * .85, hw = W * .44, r = .16, foot = H * .56;
      for (let i = 0; i <= 3; i++) path.push([-hw + .03 - i * .01, foot + (wy - r - foot) * i / 3, z0 + i * .035]);
      for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2; path.push([-hw + r - Math.cos(a) * r, wy - r + Math.sin(a) * r, z0 + .11 + i * .004]); }
      const q = path.slice().reverse().map((p) => [-p[0], p[1], p[2]]);
      c.paint(sweep(path.concat([[0, wy + .012, z0 + .13]], q), foil(.36, .06), [0, -.05, 1]), { edge: .55 });
      mirrors(c);
    },
    // jet-age streamliner: the nose ring with its cone, round lamps in the pontoons, fin, jet pipe
    aeroflash(c) {
      const { sh, B } = c, { W, H, zOf } = sh, zf = zOf(0), zr = zOf(1), y = H * .3 + .1, yr = H * .345 + .07;
      const ring = lathe([[.13, -.14], [.185, -.12], [.215, -.04], [.21, .03], [.19, .06], [.165, .055], [.15, .01], [.145, -.1]], 28, Math.PI * 2, true);
      B.add('chrome', ring, { y, z: zf + .02, rx: -Math.PI / 2 });
      B.add('dark', cyl(.15, .03, 20), { y, z: zf + .07, rx: Math.PI / 2 });
      B.add('steel', lathe([[.085, -.06], [.075, .0], [.045, .06], [.015, .1], [0, .106]], 18, Math.PI * 2, true), { y, z: zf + .02, rx: -Math.PI / 2 });
      for (let i = 0; i < 6; i++) B.add('dull', box(.01, .06, .02, 0), { m: new window.THREE.Matrix4().makeTranslation(0, y, zf + .035).multiply(new window.THREE.Matrix4().makeRotationZ(i * 1.0472)).multiply(new window.THREE.Matrix4().makeTranslation(0, .11, 0)), open: .7 });
      both((s) => {
        lampRound(c, c.through([s * W * .335, H * .53, zOf(.08)], [0, -.45, .89]), .115);
        lampRound(c, c.rear(s * W * .335, H * .5), .085, 'red');
        vent(c, c.side(s, H * .36, zOf(.655)), slot(.16, .05, .045), .12, .17, .06, 0, 'chrome');
      });
      // the fin rises out of the back of the canopy, thins towards the back and is cut away under it
      const path = [], n = 16, z0 = zOf(.7), len = 1.95; for (let i = 0; i <= n; i++) path.push([0, H * .57, z0 + len * i / n]);
      const fin = (t) => { const h = .03 + .74 * Math.pow(Math.min(t, .82), 1.35) - (t > .82 ? Math.pow((t - .82) / .18, 2.2) * .34 : 0), w = .05 * (1 - t * .72); return [[-w, 0], [-w * .8, h * .5], [-w * .6, h - .02], [-w * .25, h], [w * .25, h], [w * .6, h - .02], [w * .8, h * .5], [w, 0]].reverse(); };
      c.paint(sweep(path, fin, [1, 0, 0]), { edge: .5 });
      B.add('dull', lathe([[.235, -.12], [.23, .06], [.215, .12], [.2, .125], [.185, .1], [.17, -.08]], 28), { y: yr, z: zr - .02, rx: Math.PI / 2, open: (X, Y) => (Math.hypot(X, Y - yr) < .19 ? .35 : 1) });
      B.add('dark', cyl(.18, .02, 20), { y: yr, z: zr - .05, rx: Math.PI / 2 }); B.add('steel', lathe([[.1, -.08], [.08, .02], [.04, .1], [0, .12]], 16, Math.PI * 2, true), { y: yr, z: zr, rx: Math.PI / 2, open: .7 });
    },
    // sharp hypercar: knife-slit lamps, deep side intakes, four pipes in a triangle
    fordgt90(c) {
      const { sh, B } = c, { W, H, zOf } = sh, zr = zOf(1);
      both((s) => {
        lampBox(c, c.through([s * W * .3, H * .5, zOf(.055)], [0, -.35, .94]), .2, .04, 'clear', { r: .025, along: [s * -.22, 1, 0] });
        vent(c, c.front(s * W * .275, H * .315), slot(.17, .034, .02), .1, .18, .05, 0);
        vent(c, c.side(s, H * .46, zOf(.655)), (() => { const f = K.poly2([[-.24, -.1], [.2, -.17], [.2, .17]].map(([a, b]) => [a * -s, b]), .03); return (x, y) => f(x, y); })(), .16, .25, .2, 0);
        lampBox(c, c.rear(s * W * .32, H * .64), .24, .03, 'red', { r: .02 });
      });
      const m = vent(c, c.rear(0, H * .455), slot(W * .36, .13, .03), .08, W * .37, .14);
      for (let i = -7; i <= 7; i++) B.add('black', box(.012, .02, .27, 0), { m: loc(m, i * .115, -.05) });
      for (let i = -1; i <= 1; i++) B.add('black', box(W * .73, .02, .012, 0), { m: loc(m, 0, -.052, i * .07) });
      for (const [x, y] of [[-.16, .42], [.16, .42], [0, .53], [0, .315]]) tail(c, x, H * y, zr - .07, .078, .2);
      B.add('black', box(W * .74, .05, .24, .015), { y: H * .28, z: zr - .14, rx: -.12 });
      mirrors(c, 'black');
    },
    // stock car: oblong lamps, barred grille, air dam, a blower through the bonnet, blade spoiler
    chevystocker(c) {
      const { sh, B } = c, { W, H, zOf } = sh, zr = zOf(1), gy = H * .305;
      vent(c, c.front(0, gy), slot(W * .27, .082, .03), .1, W * .28, .09); bars(c, gy, W * .262, .09, 3);
      both((s) => {
        lampBox(c, c.front(s * W * .335, H * .42), .19, .062);
        lampBox(c, c.rear(s * W * .3, H * .47), .27, .062, 'red');
        tail(c, s * .5, .37, zr - .1, .065, .2);
      });
      c.paint(bumper(c, c.front, H * .19, W * .43, rounded(.045, .14, .018), 0, 14, H * .275), { edge: .5 });
      { const p = c.above(0, zOf(.955)); c.paint(box(W * .86, .27, .035, .014), { y: p.p[1] + .1, z: p.p[2], rx: .42, edge: .6 }); both((s) => B.add('black', box(.02, .16, .13, .006), { x: s * W * .3, y: p.p[1] + .05, z: p.p[2] - .06 })); }
      const z = zOf(.19), q = c.above(0, z).p[1];
      B.add('black', box(.62, .05, .72, .02), { y: q + .01, z }); B.add('chrome', box(.34, .15, .5, .03), { y: q + .1, z });
      for (let i = 0; i < 6; i++) B.add('dull', box(.35, .012, .03, 0), { y: q + .178, z: z - .2 + i * .08 });
      B.add('chrome', box(.4, .13, .36, .045), { y: q + .24, z: z - .03 }); B.add('dark', box(.33, .08, .02, .008), { y: q + .24, z: z - .213 });
      both((s) => { for (let i = 0; i < 4; i++) B.add('steel', pipe(.032, .16, 10, .01), { x: s * .23, y: q + .02, z: z - .21 + i * .14, rz: s * -.75 }); B.add('dull', box(.09, .09, .56, .02), { x: s * .24, y: q + .045, z }); });
    },
    // stepside pickup: chrome bumpers, barred grille, ribbed bed, roll bar with lamps, side pipes
    chevy1500(c) {
      const { sh, B } = c, { S, W, H, L, zOf } = sh, zr = zOf(1), bed = S.bed, gy = H * .36;
      vent(c, c.front(0, gy), slot(W * .265, .13, .025), .09, W * .275, .14); bars(c, gy, W * .258, .14, 3);
      B.add('chrome', box(W * .54, .03, .035, .01), { m: P.stand(c.front(0, gy).p, [0, 0, -1], [0, 1, 0]) });
      both((s) => {
        lampBox(c, c.front(s * W * .355, gy), .145, .11);
        lampBox(c, c.rear(s * W * .385, H * .44), .05, .15, 'red', { r: .02 });
        B.add('chrome', sweep([[s * (W / 2 - .13), .36, -1.72], [s * (W / 2 - .06), .33, -1.55], [s * (W / 2 - .045), .33, 0], [s * (W / 2 - .045), .33, 1.55], [s * (W / 2 - .02), .33, 1.72]], round(.062, 10), [1, 0, 0]));
        for (let i = 0; i < 9; i++) B.add('dark', box(.012, .025, .09, 0), { x: s * (W / 2 + .018), y: .335, z: -.9 + i * .22 });
      });
      B.add('chrome', bumper(c, c.front, H * .215, W * .455, crowned(.16, .15), .035, 14, H * .27));
      B.add('chrome', bumper(c, c.rear, H * .215, W * .42, crowned(.15, .15), .035, 14, H * .27));
      B.add('black', box(.4, .1, .02, .006), { y: H * .215, z: zr + .08 });
      // the bed: straight walls down to a ribbed floor
      const z0 = zOf(bed.x0), z1 = zOf(bed.x1), zc = (z0 + z1) / 2, hw = W / 2 * bed.w, hl = (z1 - z0) / 2, fl = H * bed.floor;
      const h = c.above(0, zc); c.pit({ p: [0, h.p[1], zc], n: [0, 1, 0] }, (x, z) => K.box2(x, z, hw, hl, .05), h.p[1] - fl, [0, 0, 1], [0, -1, 0]);
      const dim = (x, y, z) => K.lerp(.55, 1, K.smooth(0, .4, Math.min(hw - Math.abs(x), hl - Math.abs(z - zc)))) * K.lerp(.8, 1, K.smooth(fl, fl + .3, y));
      B.add('seat', box(hw * 2 + .06, .04, hl * 2 + .06, .01), { y: fl, z: zc, open: dim });
      for (let i = -5; i <= 5; i++) B.add('seat', box(.075, .035, hl * 2 - .1, .012), { x: i * .152, y: fl + .026, z: zc, open: dim });
      both((s) => { const x = s * (hw + .06); B.add('chrome', sweep([[x, h.p[1] - .02, z0 + .16], [x, h.p[1] + .05, z0 + .2], [x, h.p[1] + .05, z1 - .2], [x, h.p[1] - .02, z1 - .16]], round(.022, 8), [1, 0, 0])); });
      // roll bar
      const path = [], rb = W * .3, by = H * .93, bz = z0 + .24; for (let i = 0; i <= 3; i++) path.push([-rb, fl + (by - .16 - fl) * i / 3, bz]); for (let i = 1; i <= 5; i++) { const a = i / 5 * Math.PI / 2; path.push([-rb + .16 - Math.cos(a) * .16, by - .16 + Math.sin(a) * .16, bz]); }
      B.add('chrome', sweep(path.concat(path.slice().reverse().map((p) => [-p[0], p[1], p[2]])), round(.042, 10), [0, 0, 1]));
      both((s) => { B.add('chrome', sweep([[s * rb, by - .22, bz], [s * rb, fl + .02, bz + .7]], round(.032, 8), [1, 0, 0])); const x = s * .3; B.add('black', lathe([[0, -.09], [.05, -.085], [.095, -.03], [.1, .02], [.086, .024]], 18), { x, y: by + .1, z: bz, rx: -Math.PI / 2 }); B.add('bulb', cyl(.088, .01, 16), { x, y: by + .1, z: bz - .012, rx: Math.PI / 2 }); c.G.add('clear', dome(.09, .025, 16), { x, y: by + .1, z: bz - .018, rx: -Math.PI / 2 }); });
      // a scoop on the bonnet, open to the front
      { const z = zOf(.165), q = c.above(0, z).p[1]; c.paint(box(.66, .14, .62, .055), { y: q + .02, z, rx: .05, edge: .5 }); B.add('dark', box(.54, .07, .02, .008), { y: q + .05, z: z - .315 }); }
      mirrors(c, 'chrome');
    },
  };
})(window.HW);
