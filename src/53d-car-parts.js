// 53d-car-parts.js - the pieces that are not the painted casting: a parts bin that merges zinc,
// chrome, plastic and lamps into one mesh and clear plastic into another, the wheels, the
// one-piece moulded cabin, and the base plate with its rivets and axles.
(function (HW) {
  const K = HW.carMesh, P = HW.carPaint, { lerp, clamp, smooth } = K, once = P.once;

  // stuff: colour, roughness, metalness, glow, grain. Chrome on a toy is vacuum plating over
  // plastic: bright, a little soft, never a perfect mirror. Zinc is grey, satin and grainy.
  const STUFF = {
    zinc: ['#a6a8aa', .44, 1, 0, .16], zincB: ['#26272a', .5, .55, 0, .14], steel: ['#b9bbbe', .24, 1, 0, .03], chrome: ['#dcdde0', .1, 1, 0, .025], dull: ['#8d8f93', .34, 1, 0, .05],
    black: ['#101012', .42, 0, 0, .05], dark: ['#060607', .8, 0, 0, 0], cabin: ['#1f1d1c', .55, 0, 0, .06], seat: ['#2a2725', .62, 0, 0, .08],
    tyre: ['#ffffff', .46, 0, 0, .05], tread: ['#18181a', .58, 0, 0, .1], amber: ['#c9660a', .3, 0, .03, 0], bulb: ['#fff3d6', .3, .1, .06, 0],
  };
  const GLASS = { clear: ['#ffffff', .1], red: ['#a00508', .8], amber: ['#d06a08', .72] };

  // ---------------------------------------------------------------- shapes, as plain arrays
  // a box whose edges are one bevel wide but shade as if they were round: 44 triangles
  function box(w, h, d, r = 0.03) {
    r = Math.min(r, w * .49, h * .49, d * .49);
    const p = [], n = [], i = [], S = [w / 2, h / 2, d / 2], id = {};
    for (let a = 0; a < 3; a++) for (const s of [1, -1]) {
      const b = (a + 1) % 3, c = (a + 2) % 3, q = [];
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const t = [0, 0, 0], m = [0, 0, 0], cn = [0, 0, 0]; t[a] = s * S[a]; t[b] = u * (S[b] - r); t[c] = v * (S[c] - r); m[a] = s; cn[a] = s; cn[b] = u; cn[c] = v;
        const k = p.length / 3; p.push(...t); n.push(...m); id[a + ':' + cn] = k; q.push(k);
      }
      if (s > 0) i.push(q[0], q[1], q[2], q[0], q[2], q[3]); else i.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
    if (r <= .003) return { p, n, i };           // too fine to see an edge on
    const tri = (a, b, c) => {
      const v = (k) => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], A = v(a), B = v(b), C = v(c), e = B.map((q, k) => q - A[k]), f = C.map((q, k) => q - A[k]);
      const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      if (x[0] * A[0] + x[1] * A[1] + x[2] * A[2] > 0) i.push(a, b, c); else i.push(a, c, b);
    };
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of [1, -1]) for (const t of [1, -1]) { const v = (ax, w3) => { const q = [0, 0, 0]; q[a] = s; q[b] = t; q[c] = w3; return id[ax + ':' + q]; }; tri(v(a, -1), v(b, -1), v(b, 1)); tri(v(a, -1), v(b, 1), v(a, 1)); } }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) tri(id['0:' + [x, y, z]], id['1:' + [x, y, z]], id['2:' + [x, y, z]]);
    return { p, n, i };
  }
  // turn a profile [radius, height] round the y axis. Corners sharper than about 35 degrees stay
  // sharp unless soft is set. The profile runs bottom to top up the outside
  function lathe(prof, seg = 24, arc = Math.PI * 2, soft = false) {
    const p = [], n = [], i = [], S = [];
    for (let k = 0; k < prof.length - 1; k++) { const dx = prof[k + 1][0] - prof[k][0], dy = prof[k + 1][1] - prof[k][1], l = Math.hypot(dx, dy) || 1; S.push([dy / l, -dx / l]); }
    const mix = (k, side) => { const a = S[k - 1], b = S[k]; if (!a) return b; if (!b) return a; if (!soft && a[0] * b[0] + a[1] * b[1] < .82) return side ? b : a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    for (let k = 0; k < S.length; k++) {
      const o = p.length / 3, A = prof[k], B = prof[k + 1], na = mix(k, 1), nb = mix(k + 1, 0);
      for (let s = 0; s <= seg; s++) { const t = s / seg * arc, c = Math.cos(t), q = Math.sin(t); p.push(A[0] * c, A[1], A[0] * q, B[0] * c, B[1], B[0] * q); n.push(na[0] * c, na[1], na[0] * q, nb[0] * c, nb[1], nb[0] * q); }
      for (let s = 0; s < seg; s++) { const a = o + s * 2; if (A[0] > 1e-5) i.push(a, a + 1, a + 2); if (B[0] > 1e-5) i.push(a + 2, a + 1, a + 3); }
    }
    return { p, n, i };
  }
  const cyl = (r, l, seg = 14, b = .012) => lathe([[0, -l / 2], [r - b, -l / 2], [r, -l / 2 + b], [r, l / 2 - b], [r - b, l / 2], [0, l / 2]], seg);
  const dome = (r, h, seg = 18) => { const q = []; for (let k = 0; k <= 5; k++) { const a = (1 - k / 5) * 1.35; q.push([r * Math.sin(a) / Math.sin(1.35), h * (Math.cos(a) - Math.cos(1.35)) / (1 - Math.cos(1.35))]); } return lathe(q, seg, Math.PI * 2, true); };
  // an open pipe with a wall, along +y, mouth at the top
  const pipe = (r, l, seg = 18, w = .022) => lathe([[r, 0], [r, l - .01], [r - .01, l], [r - w + .006, l], [r - w, l - .01], [r - w, l * .35], [0, l * .35]], seg);
  // sweep a closed section along a path; the section is [side, up] in each path point's own frame
  function sweep(path, section, side) {
    const p = [], n = [], i = [], at = typeof section === 'function' ? section : () => section, m = at(0).length, N = path.length;
    for (let a = 0; a < N; a++) {
      const q = path[a], b = path[Math.min(N - 1, a + 1)], c = path[Math.max(0, a - 1)], t = b.map((v, k) => v - c[k]), lt = Math.hypot(...t); for (let k = 0; k < 3; k++) t[k] /= lt;
      const s = side.slice(), d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2]; for (let k = 0; k < 3; k++) s[k] -= d * t[k]; const ls = Math.hypot(...s); for (let k = 0; k < 3; k++) s[k] /= ls;
      const u = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], sec = at(a / (N - 1));
      for (let k = 0; k < m; k++) { const e = sec[k], f = sec[(k + 1) % m], g = sec[(k + m - 1) % m]; let nx = f[1] - g[1], ny = g[0] - f[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; for (let z = 0; z < 3; z++) { p.push(q[z] + s[z] * e[0] + u[z] * e[1]); n.push(s[z] * nx + u[z] * ny); } }
      if (a) for (let k = 0; k < m; k++) { const x = (a - 1) * m + k, y = (a - 1) * m + (k + 1) % m; i.push(x, y, x + m, y, y + m, x + m); }
    }
    for (const [a, sg] of [[0, -1], [N - 1, 1]]) {
      const o = p.length / 3, b = path[Math.min(N - 1, a + 1)], c = path[Math.max(0, a - 1)], t = b.map((v, k) => v - c[k]), l = Math.hypot(...t);
      if (l > 1e-6) for (let k = 0; k < m; k++) { for (let z = 0; z < 3; z++) { p.push(p[(a * m + k) * 3 + z]); n.push(sg * t[z] / l); } if (k > 1) sg > 0 ? i.push(o, o + k - 1, o + k) : i.push(o, o + k, o + k - 1); }
    }
    return { p, n, i };
  }
  const round = (r, seg = 8, sy = 1) => Array.from({ length: seg }, (_, k) => [Math.cos(k / seg * 6.2832) * r, Math.sin(k / seg * 6.2832) * r * sy]);

  // ---------------------------------------------------------------- the parts bin
  class Bin {
    constructor(k) { this.k = k; this.pos = []; this.nor = []; this.col = []; this.mat = []; this.uv = []; this.idx = []; }
    // o: { x, y, z, rx, ry, rz, or m (a Matrix4) instead; open: 0..1 or fn(x, y, z); uv: fn(x, y, z)
    // in the part's own space; flip: turn it inside out }
    add(kind, g, o = {}) {
      const T = window.THREE, glass = this.k === 4, S = Array.isArray(kind) ? kind : glass ? GLASS[kind] : STUFF[kind], c = once('col-' + S[0] + this.k, () => new T.Color(S[0])), base = this.pos.length / 3;
      const M = o.m || new T.Matrix4().compose(new T.Vector3(o.x || 0, o.y || 0, o.z || 0), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'ZYX')), new T.Vector3(1, 1, 1));
      const e = M.elements, p = g.p, n = g.n, flip = o.flip ? -1 : 1;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2], X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
        this.pos.push(X, Y, Z);
        const a = n[i] * flip, b = n[i + 1] * flip, d = n[i + 2] * flip; this.nor.push(e[0] * a + e[4] * b + e[8] * d, e[1] * a + e[5] * b + e[9] * d, e[2] * a + e[6] * b + e[10] * d);
        const w = o.open == null ? 1 : typeof o.open === 'function' ? o.open(X, Y, Z) : o.open;
        if (glass) this.col.push(c.r, c.g, c.b, S[1]);
        else { this.col.push(c.r * w, c.g * w, c.b * w); this.mat.push(S[1], S[2], S[3], S[4]); const q = o.uv ? o.uv(x, y, z) : null; this.uv.push(q ? q[0] : .001, q ? q[1] : .001); }
      }
      for (let i = 0; i < g.i.length; i += 3) this.idx.push(base + g.i[i], base + g.i[o.flip ? i + 2 : i + 1], base + g.i[o.flip ? i + 1 : i + 2]);
      return this;
    }
    geometry() {
      const T = window.THREE, g = new T.BufferGeometry(), F = T.Float32BufferAttribute;
      g.setAttribute('position', new F(this.pos, 3)); g.setAttribute('normal', new F(this.nor, 3)); g.setAttribute('color', new F(this.col, this.k));
      if (this.k === 3) { g.setAttribute('aMat', new F(this.mat, 4)); g.setAttribute('uv', new F(this.uv, 2)); }
      g.setIndex(this.idx); return g;
    }
  }
  // stand a part on a surface: its +y along n, its +z as near to `along` as it can be
  function stand(p, n, along = [0, 0, 1]) {
    const T = window.THREE, y = new T.Vector3(...n).normalize(), z = new T.Vector3(...along); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new T.Vector3().crossVectors(y, z);
    return new T.Matrix4().makeBasis(x, y, z).setPosition(p[0], p[1], p[2]);
  }

  // ---------------------------------------------------------------- wheels
  // One moulding of hard black plastic: a tread with the mould's parting line round it, a rounded
  // shoulder, a sidewall with printed letters; then the rim, chrome only where the hot foil
  // touches, black in the recesses behind. +x is the outside of the car.
  function wheel(r, w, code) {
    return once('wheel-' + code + r, () => {
      const T = window.THREE, B = new Bin(3), h = w / 2, turn = { rz: -Math.PI / 2 }, R = (l) => l.map(([a, b]) => [a * r, b]);
      B.add('tread', lathe(R([[.6, -h + .02], [.93, -h], [.985, -h + .035], [1, -h + .07], [1, -.01], [1.008, 0], [1, .01], [1, h - .075], [.99, h - .04]]), 28), turn);
      // the sidewall carries the lettering, so it gets its own coordinates in the picture
      B.add('tyre', lathe(R([[.99, h - .04], [.965, h - .014], [.93, h], [.84, h + .005], [.73, h - .008], [.695, h - .03]]), 28), { ...turn, uv: (x, y, z) => [.5 + z / r * .46, .5 + x / r * .46] });
      B.add('chrome', lathe(R([[.695, h - .03], [.688, h - .002], [.665, h + .003], [.64, h - .01], [.61, h - .1]]), 24), { ...turn, open: (x) => lerp(.4, 1, clamp((x - h + .1) / .09, 0, 1)) });
      B.add('black', lathe(R([[.61, h - .1], [.56, h - .125], [0, h - .125]]), 20), { ...turn, open: .5 });
      const bar = (len, wd, r0, a, lean, d, x) => { const m = new T.Matrix4().makeRotationX(a).multiply(new T.Matrix4().makeTranslation(x, (r0 + len / 2) * r, 0)).multiply(new T.Matrix4().makeRotationX(lean)); B.add('chrome', box(d, len * r, wd * r, .018), { m }); };
      if (code === '5DOT') {
        // a dished chrome face with five round holes: black pits with a rolled rim
        B.add('chrome', lathe(R([[.62, h - .075], [.56, h - .05], [.4, h - .03], [.19, h - .03]]), 24, undefined, true), turn);
        for (let i = 0; i < 5; i++) { const a = i * 1.2566 + .3, m = new T.Matrix4().makeTranslation(h - .036, Math.cos(a) * .405 * r, Math.sin(a) * .405 * r).multiply(new T.Matrix4().makeRotationZ(-Math.PI / 2)); B.add('dark', lathe([[.105 * r, .008], [0, .008]], 10), { m }); B.add('chrome', lathe([[.128 * r, 0], [.114 * r, .013], [.1 * r, .004]], 10, Math.PI * 2, true), { m, open: .85 }); }
      } else if (code === 'SB') for (let i = 0; i < 10; i++) bar(.5, .115, .14, i * .6283, .34, .05, h - .055);
      else { const n = code === '5SP' ? 5 : 3; for (let i = 0; i < n; i++) { const a = i * 6.2832 / n; bar(.54, n === 3 ? .27 : .2, .1, a, 0, .06, h - .065); bar(.52, .085, .12, a, 0, .05, h - .04); } }
      B.add('chrome', lathe(R([[.215, h - .1], [.2, h - .012], [.15, h + .004], [.1, h + .002], [.085, h - .008]]), 16), turn);
      B.add('steel', lathe(R([[.085, h - .02], [.075, h + .014], [0, h + .025]]), 10), turn);
      B.add('dark', lathe([[.56 * r, -h + .021], [0, -h + .021]], 16), { ...turn, flip: true });
      const disc = new T.CircleGeometry(.93 * r, 40); disc.rotateY(Math.PI / 2); disc.translate(h + .012, 0, 0);
      return { geo: B.geometry(), disc };
    });
  }
  function sidewall() {
    const S = 512, c = P.canvas(S, S), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2);
    x.fillStyle = '#17171a'; x.beginPath(); x.arc(0, 0, S * .49, 0, 7); x.fill();
    x.font = P.UP(35, 800); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#a8a294';
    for (const o of [0, Math.PI]) [...'LUKEWARM'].forEach((ch, i) => { x.save(); x.rotate(o + (i - 3.5) * .185); x.translate(0, -S * .388); x.scale(1.06, 1); x.fillText(ch, 0, 0); x.restore(); });
    x.strokeStyle = '#2b2b30'; x.lineWidth = 3; for (const q of [.335, .442]) { x.beginPath(); x.arc(0, 0, S * q, 0, 7); x.stroke(); }
    // handling takes the print off in flecks
    const rnd = P.rngOf(19); x.fillStyle = '#17171a'; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, q = S * (.35 + rnd() * .08); x.fillRect(Math.cos(a) * q, Math.sin(a) * q, 1 + rnd() * 3, 1 + rnd() * 2); }
    return c;
  }
  // past the speed the eye can follow, spokes and letters smear into rings: the same rim and the
  // same sidewall, averaged round the axle, with a faint streak left over. Colour, then gloss
  function blurFace() {
    const S = 256, q = S / 2, k = .72, ring = (stops, col) => { const c = P.canvas(S, S), x = c.getContext('2d'), g = x.createRadialGradient(q, q, 0, q, q, q); for (const t of stops) g.addColorStop(t[0], col(t)); x.fillStyle = g; x.beginPath(); x.arc(q, q, q, 0, 7); x.fill(); return [c, x]; };
    const rim = [[0, 205, 1], [.12, 190, 1], [.15, 120, 1], [.28, 140, .97], [.34, 96, .93], [.6, 84, .92], [.85, 70, .93], [.9, 50, .9], [.94, 150, .5], [1, 210, 0]].map(([o, v, a]) => [o * k, Math.min(235, Math.round(v * 1.25)), a]);
    const [c, x] = ring([...rim, [.79, 26, 0], [.835, 26, .9], [.865, 64, 1], [.935, 64, 1], [.965, 26, .95], [1, 26, 0]], ([, v, a]) => `rgba(${v},${v},${v + 3},${a})`);
    const rnd = P.rngOf(7); for (let i = 0; i < 46; i++) { const r = q * k * (.18 + .72 * rnd()), a = rnd() * 6.283; x.strokeStyle = rnd() < .5 ? 'rgba(235,236,240,.10)' : 'rgba(0,0,0,.12)'; x.lineWidth = 1 + rnd() * 3; x.beginPath(); x.arc(q, q, r, a, a + 1 + rnd() * 2.4); x.stroke(); }
    // green is roughness, blue is metal: chrome inside, rubber outside
    return [c, ring([[0, 76, 225], [.71, 76, 225], [.76, 150, 0], [1, 150, 0]], ([, r, m]) => `rgb(0,${r},${m})`)[0]];
  }
  function wheelMats() {
    return once('wheelmats', () => {
      const T = window.THREE, tex = (c) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }, [face, gloss] = blurFace(), rm = new T.CanvasTexture(gloss);
      return { wheel: P.stuffMaterial({ uGround: { value: new T.Color() }, uBox: { value: new T.Vector3(1, 1, 1) }, uSide: { value: 0 } }, { map: tex(sidewall()) }, true), blur: new T.MeshStandardMaterial({ map: tex(face), roughnessMap: rm, metalnessMap: rm, metalness: 1, roughness: 1, transparent: true, depthWrite: false }) };
    });
  }

  // ---------------------------------------------------------------- cabin
  // one black moulding: floor, two bucket seats with bolsters, dash with a cowl, column and wheel
  function cabin(B, sh, tub) {
    const seat = [sh.S.seats || '#4a4744', .6, 0, 0, .08];
    const { W, H, zOf, cab: C } = sh, T = window.THREE, belt = H * C.belt, f = tub.y, sx = W * .16, zs = zOf(lerp(C.b, C.c, tub.seat ?? .5)), top = Math.min(belt + .3, H * .86), len = tub.z1 - tub.z0, mid = (tub.z0 + tub.z1) / 2;
    const deep = (x, y) => clamp(.3 + (y - f) / (belt - f + .12) * .75, .28, 1);
    B.add('cabin', box(tub.x * 2, .06, len, .02), { y: f, z: mid, open: .55 });
    for (const s of [1, -1]) {
      B.add('cabin', box(.05, belt - f, len, .02), { x: s * tub.x, y: (belt + f) / 2 - .03, z: mid, open: deep });
      B.add('cabin', box(tub.x * 2, belt - f, .05, .02), { y: (belt + f) / 2 - .03, z: s > 0 ? tub.z1 : tub.z0, open: deep });
      const h = top - f;
      B.add(seat, box(.4, h * .82, .13, .05), { x: s * sx, y: f + h * .43, z: zs + .2, rx: -.2, open: deep });
      B.add(seat, box(.24, h * .22, .11, .045), { x: s * sx, y: f + h * .92, z: zs + .3, rx: -.2, open: deep });
      for (const q of [1, -1]) B.add(seat, box(.07, h * .6, .17, .03), { x: s * sx + q * .17, y: f + h * .38, z: zs + .13, rx: -.2, open: deep });
      B.add(seat, box(.36, .12, .42, .045), { x: s * sx, y: f + .09, z: zs - .08, open: deep });
    }
    const zd = zOf(lerp(C.a, C.b, .62));
    B.add('cabin', box(tub.x * 1.94, .18, .3, .06), { y: belt - .07, z: zd, open: .85 });
    B.add('cabin', box(.36, .1, .2, .04), { x: -sx, y: belt + .03, z: zd + .06, open: .9 });
    B.add('cabin', box(.17, .2, len * .4, .04), { y: f + .1, z: zd + len * .24, open: .6 });
    const ring = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * 6.2832; ring.push([Math.cos(a) * .125, Math.sin(a) * .125, 0]); }
    // the wheel faces the driver: its axle leans back
    const m = stand([-sx, belt + .03, zd + .27], [0, .42, .9], [0, 1, 0]), q = m.clone().multiply(new T.Matrix4().makeRotationX(-Math.PI / 2));
    B.add('black', sweep(ring, round(.017, 6), [0, 0, 1]), { m: q });
    B.add('black', box(.22, .022, .03, .008), { m: q }); B.add('black', cyl(.02, .2, 6), { m: m.clone().multiply(new T.Matrix4().makeTranslation(0, -.1, 0)) });
  }

  // ---------------------------------------------------------------- base plate
  // A zinc casting as wide as the sill between the wheels and narrow past them, thick enough to
  // show a bright edge under the paint, riveted at both ends, the axles running through it. Past
  // the axles it sweeps up: the tightest loop has an 11 cm radius and would scrape a flat one.
  const rise = (sh, z) => { const a = sh.e.wheelbaseCm / 2, q = Math.max(0, Math.abs(z) - a + .1); return q > 0 ? ((a + q) ** 2 - a * a) / 22 * smooth(0, .3, q) : 0; };
  function base(B, sh, dims) {
    const { W, r, wz, Ra, xInner } = sh, metal = /black/.test(sh.e.base) ? 'zincB' : 'zinc', y0 = dims.y, n = 46, pts = [];
    for (let i = 0; i <= n; i++) {
      const z = lerp(-dims.len / 2, dims.len / 2, i / n) + dims.z; let w = Math.min(W / 2 * sh.wid(sh.xOf(z)) * .925, W / 2 - .1);
      for (const q of wz) w = lerp(Math.min(w, xInner - .05), w, smooth(Ra - .05, Ra + .03, Math.abs(z - q)));
      const e = Math.min(i, n - i) / n * dims.len; w -= e < .12 ? .12 - Math.sqrt(Math.max(0, .0144 - (.12 - e) ** 2)) : 0;
      pts.push([w, z, y0 + rise(sh, z)]);
    }
    // bottom face, rounded edge, side wall; seen from below the letters read across the car
    const uvOf = (x, z) => [.012 + clamp((z - dims.z + dims.len / 2) / dims.len, 0, 1) * .976, clamp(.5 + x / dims.wid, .02, .98)];
    const prof = [[-1, .13, 0], [-1, .025, 0], [-1, 0, .025], [1, 0, .025], [1, .025, 0], [1, .13, 0]];
    const g = { p: [], n: [], i: [] }, m = 6;
    pts.forEach(([w, z, y], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], s = (b[0] - a[0]) / Math.max(.001, b[1] - a[1]), t = (b[2] - a[2]) / Math.max(.001, b[1] - a[1]), l = Math.hypot(1, s);
      for (const [sd, h, inn] of prof) { g.p.push(sd * (w - inn), y + h, z); if (inn) g.n.push(sd * .22, -.97, t); else g.n.push(sd / l, 0, -s / l); }
      if (i) for (let k = 0; k < m - 1; k++) { const o = (i - 1) * m + k; g.i.push(o, o + 1, o + m, o + 1, o + m + 1, o + m); }
    });
    B.add(metal, g, { uv: (x, y, z) => (y < y0 + rise(sh, z) + .02 ? uvOf(-x, z) : [.001, .001]), open: (x, y, z) => (y > y0 + rise(sh, z) + .1 ? .6 : 1) });
    for (const s of [1, -1]) {                       // rivets: the post, spread by the press
      const z = dims.z + s * (dims.len / 2 - .95), y = y0 + rise(sh, z);
      B.add('dull', lathe([[.15, 0], [.145, .022], [.11, .04], [.07, .036], [.045, .016], [0, .012]], 18), { y, z, rx: Math.PI });
      B.add('dark', lathe([[.172, 0], [.15, .002]], 18), { y: y - .001, z, rx: Math.PI });
    }
    for (const z of wz) {
      B.add('steel', cyl(.036, sh.wheelX * 2 + .1, 10), { y: r, z, rz: Math.PI / 2, open: .55 });
      B.add(metal, box(xInner * 1.5, .1, .19, .04), { y: y0 + .035, z });
    }
  }

  HW.carParts = { Bin, STUFF, box, lathe, cyl, dome, pipe, sweep, round, stand, wheel, wheelMats, cabin, base, rise };
})(window.HW);
