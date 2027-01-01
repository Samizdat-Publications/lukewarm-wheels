// 53c-car-paint.js - what the castings wear: the printed graphics, the moulded relief (shut lines,
// louvres, handles, letters) and the materials.
//
// One atlas per car at a fixed scale, five views of it in real centimetres: from above, the left
// side, the right side, the nose and the tail. The colour picture holds only the INK, on nothing:
// the paint under it is the material's own colour, so ink can have its own gloss. The second
// picture holds the relief as a normal (rg) and how closed-in each point is (b).
//
// The paint shader stacks what a real one has: bare zinc, metallic lacquer with flake, ink, a
// gloss coat with orange peel, then prints, scratches, dust, and chips on the handled edges.
(function (HW) {
  const K = HW.carMesh, { lerp, clamp } = K, PX = 208, RELIEF = 0.58, IMPERIAL = 0.055;   // atlas pixels per cm, relief scale, cm of depth from black to white
  const cache = {};
  const once = (k, make) => cache[k] || (cache[k] = make());
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
  const rngOf = (n) => { const r = HW.rng(n); return typeof r === 'function' ? r : () => r.next(); };
  const FONT = (px, w = 800) => `italic ${w} ${px}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`;
  const UP = (px, w = 700) => `${w} ${px}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;

  // the truck's catalogue orange is the track's own orange: it wears burnt copper instead, and the
  // green and purple are candy over metal, so they start deeper than their catalogue chip
  // (a colour picked in the showroom still wins)
  const DEEP = { chevy1500: ['#f26a1b', '#a03c0c'], aeroflash: ['#149c46', '#0f9a40'], chevystocker: ['#6a2bbf', '#5d1fb4'], porsche959: ['#b9bcc2', '#b4b8bf'], fordgt90: ['#f5c400', '#f2b900'] };
  const paintOf = (e) => (DEEP[e.id] && e.color === DEEP[e.id][0] ? DEEP[e.id][1] : e.color);

  // ---------------------------------------------------------------- the atlas
  // view: 0 above, 1 left, 2 right, 3 nose, 4 tail
  function atlas(sh) {
    const { L, W, H } = sh, w = Math.round(Math.max(L, 2 * W + 0.1) * PX), h = Math.round((W + 3 * H) * PX), top = [0, W, W + H, W + 2 * H, W + 2 * H];
    return {
      w, h, top,
      uv(v, x, y, z) {
        const s = clamp(z + L / 2, 0.012, L - 0.012), b = clamp(H - y, 0.012, H - 0.012); let a, c;
        if (v === 0) { a = s; c = clamp(W / 2 - x, 0.012, W - 0.012); }
        else if (v === 1) { a = s; c = top[1] + b; } else if (v === 2) { a = w / PX - s; c = top[2] + b; }
        else if (v === 3) { a = clamp(W / 2 - x, 0.012, W - 0.012); c = top[3] + b; } else { a = w / PX - clamp(W / 2 - x, 0.012, W - 0.012); c = top[4] + b; }
        // flake and wear are laid on in centimetres too, a different piece of them for each view, and
        // seen from above they lean with the height, or they would smear down a wall such as the bed's
        const up = v === 0 ? y : 0;
        return [a * PX / w, 1 - c * PX / h, a + v * 3.7 + up * 0.6, c + v * 1.9 + up * 0.8];
      },
    };
  }

  function livery(e, sh = HW.carModels.shapeOf(e)) {
    const { S, L, W, H, cab: C } = sh, A = atlas(sh), id = e.id, k = PX, TW = A.w, bg = paintOf(e);
    const ink = canvas(A.w, A.h), x = ink.getContext('2d'), rel = canvas(A.w * RELIEF, A.h * RELIEF), r = rel.getContext('2d', { willReadFrequently: true });
    r.fillStyle = '#808080'; r.fillRect(0, 0, rel.width, rel.height); r.scale(RELIEF, RELIEF); r.lineJoin = r.lineCap = 'round'; x.lineJoin = 'round';
    const [c1, c2, c3] = [...e.livery.colors, '#111111'], belt = C.belt * H, mid = H * 0.4;
    const path = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); };
    // relief strokes: a shut line is a soft-shouldered channel, a rib the same thing standing up
    const line = (pts, close, w, tones) => { path(r, pts, close); tones.forEach((t, i) => { r.strokeStyle = `rgb(${t},${t},${t})`; r.lineWidth = Math.max(1.5, w * k * (1 - i * 0.3)); r.stroke(); }); };
    const groove = (pts, close, w = 0.038) => line(pts, close, w, [116, 90, 58, 40]);
    const rib = (pts, close, w = 0.05) => line(pts, close, w, [140, 160, 182, 198]);
    const pad = (g, pts, tone) => { path(g, pts, true); g.fillStyle = tone; g.fill(); };
    const text = (g, t, px, py, size, fill, edge, rot = 0, font = FONT(size * k)) => { g.save(); g.translate(px, py); g.rotate(rot); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; if (edge) { g.lineJoin = 'round'; g.lineWidth = size * k * 0.17; g.strokeStyle = edge; g.strokeText(t, 0, 0); } g.fillStyle = fill; g.fillText(t, 0, 0); g.restore(); };
    // letters cast in the metal: a soft wide pass, then the face
    const cast = (t, px, py, size, up = 1, rot = 0) => { for (const [dw, v] of [[0.05, 24], [0, 60]]) { const c = `rgb(${128 + up * v},${128 + up * v},${128 + up * v})`; text(r, t, px, py, size, c, dw ? c : null, rot, UP(size * k, 800)); } };

    // ---- both sides; F maps (fraction from the nose, cm up) to pixels
    for (const m of [1, -1]) {
      const row = (m > 0 ? A.top[1] : A.top[2]) * k, P = (s, y) => [m > 0 ? s * k : TW - s * k, row + (H - y) * k], F = (f, y) => P(f * L, y);
      for (const g of [x, r]) { g.save(); g.beginPath(); g.rect(0, row, TW, H * k); g.clip(); }
      const poly = (pts, col) => pad(x, pts.map((q) => F(q[0], q[1])), col), T_ = (t, f, y, size, fill, edge) => { const q = F(f, y); text(x, t, q[0], q[1], size, fill, edge); };
      const ring = (f, y, a, b, fill, edge, lw) => { const q = F(f, y); x.beginPath(); x.ellipse(q[0], q[1], a * k, b * k, 0, 0, 7); x.fillStyle = fill; x.fill(); if (edge) { x.lineWidth = lw * k; x.strokeStyle = edge; x.stroke(); } };
      if (id === 'porsche959') {
        poly([[0, .42], [1, .5], [1, .62], [0, .5]], c1); poly([[0, .52], [1, .65], [1, .69], [0, .55]], c2);
        T_('959', .47, .8, .46, c1, c3); T_('TWIN TURBO', .47, .5, .11, c2); T_('OCTANE 88', .345, .385, .08, c2); T_('DAKAR TEST TEAM', .6, .385, .08, c2);
      } else if (id === 'aeroflash') {
        poly([[0, .4], [.4, .5], [1, .74], [1, .84], [.4, .6], [0, .48]], c3); poly([[.1, .36], [.5, .44], [1, .6], [1, .7], [.4, .48], [.1, .4]], c2);
        ring(.5, .56, .27, .27, c3, c1, .035); T_('3', .5, .54, .46, c1); T_('AEROFLASH', .645, .4, .14, c3); T_('JET FUEL', .36, .36, .09, c3);
      } else if (id === 'fordgt90') {
        poly([[.28, .3], [.42, .3], [.6, 1.1], [.5, 1.1]], c3); poly([[.44, .3], [.48, .3], [.65, 1.1], [.62, 1.1]], c1); poly([[0, .34], [.3, .34], [.3, .4], [0, .4]], c1);
        T_('15', .56, .6, .46, c2, c1); T_('QUAD TURBO V12', .675, .375, .085, c3); T_('GT-90', .36, .74, .16, c2, c3);
      } else if (id === 'chevystocker') {
        poly([[0, .3], [.3, .34], [1, .62], [1, 1.02], [.3, .52], [0, .48]], c1); poly([[0, .52], [.3, .57], [1, 1.07], [1, 1.13], [.3, .64], [0, .57]], c2); poly([[0, .24], [1, .24], [1, .29], [0, .29]], c3);
        T_('4777', .49, .82, .54, c2, c3); T_('STOCKER', .72, .38, .13, c2); ['GRIP', 'PISTON PETE', 'SPARKO', 'LUBE 40'].forEach((t, i) => T_(t, .305 + (i & 1) * .085, .37 + (i >> 1) * .1, .078, i & 1 ? '#ffe14a' : c2));
      } else {
        poly([[0, .7], [1, .7], [1, .82], [0, .82]], c2); poly([[.3, .38], [.72, .42], [.72, .66], [.4, .66]], c1);
        ring(.46, .98, .46, .235, c2, c1, .04); T_('1500', .46, .965, .36, c1); T_('SPORT TRUCK', .635, .56, .12, c2);
      }
      // shut lines: doors, sill, fuel cap
      const d0 = Math.max(C.a + .045, .27), d1 = id === 'chevy1500' ? .56 : Math.min(C.c + .03, .67), top = Math.max(belt, H * sh.shd((d0 + d1) / 2)) + .02;
      const corner = .09 / L;
      groove([F(d0 + .004, top), F(d0 - .004, mid + .1), F(d0 + .012, .42), F(d0 + .012 + corner, .33), F(d1 - .02 - corner, .33), F(d1 - .012, .42), F(d1, mid + .1), F(d1 + .002, top)]);
      if (id !== 'chevystocker') {                 // a handle with a scoop behind it
        const h = F(d1 - .036, top - .17); pad(r, [[h[0] - .12 * k, h[1] - .035 * k], [h[0] + .12 * k, h[1] - .035 * k], [h[0] + .1 * k, h[1] + .05 * k], [h[0] - .1 * k, h[1] + .05 * k]], '#4a4a4a'); rib([[h[0] - .1 * k, h[1] - .012 * k], [h[0] + .1 * k, h[1] - .012 * k]], false, .055);
      }
      if (id !== 'fordgt90') { const q = F(d1 + .055, top - .1); r.beginPath(); r.arc(q[0], q[1], .07 * k, 0, 7); for (const [t, w] of [[100, .045], [40, .022]]) { r.strokeStyle = `rgb(${t},${t},${t})`; r.lineWidth = w * k; r.stroke(); } }
      if (id === 'chevy1500') { groove([F(.585, top), F(.585, .3)]); rib([F(.1, H * .5), F(.56, H * .5)], false, .06); }
      else groove([F(.03, .3), F(.97, .3)], false, .035);
      if (id === 'porsche959') for (let i = 0; i < 4; i++) groove([F(.735 + i * .012, H * .5 + .12), F(.728 + i * .012, H * .5 - .1)], false, .045);
      if (id === 'aeroflash') for (let i = 0; i < 3; i++) rib([F(.33, .5 + i * .085), F(.42, .5 + i * .085)], false, .05);
      // road grime along the sill
      const g = x.createLinearGradient(0, row + (H - .55) * k, 0, row + (H - .16) * k); g.addColorStop(0, 'rgba(30,20,12,0)'); g.addColorStop(1, 'rgba(30,20,12,.34)'); x.fillStyle = g; x.fillRect(0, row, TW, H * k);
      for (const c of [x, r]) c.restore();
    }

    // ---- from above; Q maps (fraction from the nose, cm to the right) to pixels
    const Q = (f, lat) => [f * L * k, (W / 2 - lat) * k], up = -Math.PI / 2;
    for (const g of [x, r]) { g.save(); g.beginPath(); g.rect(0, 0, TW, W * k); g.clip(); }
    const strip = (f0, f1, l0, l1, col) => { x.fillStyle = col; const p = Q(f0, l1); x.fillRect(p[0], p[1], (f1 - f0) * L * k, (l1 - l0) * k); };
    const pair = (f0, f1, a, b, col) => { strip(f0, f1, a, b, col); strip(f0, f1, -b, -a, col); };
    if (id === 'porsche959') { pair(0, 1, .1, .3, c1); pair(0, 1, .33, .365, c2); }
    if (id === 'aeroflash') { pair(0, 1, .2, .28, c3); pair(0, 1, .32, .4, c2); }
    if (id === 'fordgt90') { pad(x, [Q(0, .5), Q(.26, .1), Q(.26, -.1), Q(0, -.5)], c3); pad(x, [Q(0, .3), Q(.24, .04), Q(.24, -.04), Q(0, -.3)], c1); }
    if (id === 'chevystocker') { pair(0, 1, .22, .52, c1); pair(0, 1, .55, .585, c2); }
    if (id === 'chevy1500') pair(0, .578, .3, .66, c1);
    const num = { porsche959: '959', aeroflash: '3', fordgt90: '15', chevystocker: '47', chevy1500: '15' }[id] || e.livery.text;
    const hf = Q(id === 'aeroflash' ? .2 : .19, 0), rf = Q((C.b + C.c) / 2, 0);
    if (id === 'aeroflash') { x.fillStyle = c3; x.beginPath(); x.arc(hf[0], hf[1], .31 * k, 0, 7); x.fill(); }
    if (id !== 'chevystocker') text(x, num, hf[0], hf[1], id === 'porsche959' ? .36 : .5, id === 'aeroflash' ? c1 : id === 'fordgt90' ? c2 : c3, id === 'aeroflash' ? null : id === 'fordgt90' ? c1 : c2, up);
    text(x, num, rf[0], rf[1], .46, id === 'porsche959' ? c2 : '#f4f2ea', id === 'porsche959' ? c3 : c1, up);
    // bonnet and boot lids, with the corners the mould cutter leaves
    const hw = W / 2 * S.hood - .02, lid = (f0, f1, w, w2 = w) => { const q = .1 / L; groove([Q(f0 + q, w), Q(f1 - q, w2), Q(f1, w2 - .1), Q(f1, .1 - w2), Q(f1 - q, -w2), Q(f0 + q, -w), Q(f0, .1 - w), Q(f0, w - .1)], true); };
    lid(id === 'fordgt90' ? .1 : .055, C.a - .012, id === 'aeroflash' ? hw * .8 : hw * .92, hw);
    if (!S.bed && id !== 'porsche959') lid(C.d + .012, .965, hw, hw * .95);
    // louvres: each slat dips in and snaps back out
    const slats = (f0, f1, n, w, w2 = w) => { for (let i = 0; i < n; i++) { const f = lerp(f0, f1, i / (n - 1)), v = lerp(w, w2, i / (n - 1)), a = Q(f, v), d = .1 * k, g = r.createLinearGradient(a[0], 0, a[0] + d, 0); g.addColorStop(0, '#0c0c0c'); g.addColorStop(.25, '#141414'); g.addColorStop(1, '#808080'); r.fillStyle = g; r.fillRect(a[0], a[1], d, v * 2 * k); } };
    if (id === 'porsche959') slats(.908, .956, 4, .42);
    if (id === 'fordgt90') slats(C.d - .055, .955, 7, .6, .7);
    if (id === 'aeroflash') { slats(.875, .945, 4, .22); rib([Q(.1, .03), Q(C.a - .03, .03)], false, .05); }
    if (id === 'chevystocker') { for (const s of [1, -1]) { groove([Q(.34, s * .56), Q(.37, s * .3)], false, .05); const q = Q(.075, s * .6); r.fillStyle = '#d8d8d8'; r.beginPath(); r.arc(q[0], q[1], .05 * k, 0, 7); r.fill(); } slats(C.d + .03, C.d + .06, 2, .4); }
    for (const c of [x, r]) c.restore();

    // ---- nose and tail; E maps (cm to the viewer's right, cm up) to pixels
    for (const m of [3, 4]) {
      const cx = m === 3 ? W / 2 * k : TW - W / 2 * k, row = A.top[m] * k, E = (a, y) => [cx + a * k, row + (H - y) * k];
      for (const g of [x, r]) { g.save(); g.beginPath(); g.rect(cx - W / 2 * k, row, W * k, H * k); g.clip(); }
      const bar = (a, b, col) => { for (const s of [1, -1]) pad(x, [E(s * a, 0), E(s * b, 0), E(s * b, H), E(s * a, H)], col); }, band = (y0, y1, col) => pad(x, [E(-W, y0), E(W, y0), E(W, y1), E(-W, y1)], col);
      if (id === 'porsche959') { band(m === 3 ? .42 : .5, m === 3 ? .5 : .62, c1); if (m === 3) { bar(.1, .3, c1); bar(.33, .365, c2); } }
      if (id === 'aeroflash') { bar(.2, .28, c3); bar(.32, .4, c2); }
      if (id === 'fordgt90' && m === 3) { pad(x, [E(-.5, 0), E(.5, 0), E(.5, H), E(-.5, H)], c3); pad(x, [E(-.3, 0), E(.3, 0), E(.3, H), E(-.3, H)], c1); }
      if (id === 'chevystocker') { bar(.22, .52, c1); bar(.55, .585, c2); }
      if (id === 'chevy1500') { band(.7, .82, c2); if (m === 3) bar(.3, .66, c1); else { const q = E(0, H * .455); cast('LUKEWARM', q[0], q[1], .26); groove([E(-.93, H * .6), E(-.93, .56), E(.93, .56), E(.93, H * .6)], false); } }
      if (m === 4 && id !== 'chevy1500' && id !== 'fordgt90') { const p = [E(-.3, .3), E(.3, .3), E(.3, .46), E(-.3, .46)]; pad(x, p, '#ece8da'); groove(p, true, .03); const q = E(0, .375); text(x, { porsche959: 'TEPID 1', aeroflash: 'LW 003', chevystocker: 'WARM 47' }[id] || 'LW 99', q[0], q[1], .13, '#1a2440', null, 0, UP(.13 * k)); }
      for (const c of [x, r]) c.restore();
    }
    return { ink, rel, atlas: A, paint: bg, body: null };
  }

  // relief picture -> normal in rg, openness in b. Most of it is flat, so whole words are compared
  // first and only the drawn parts are worked out
  function relief(c, scale) {
    const T = window.THREE, w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4), k = scale / 255 / 2;
    const S = new Uint32Array(d.buffer, d.byteOffset, w * h), FLAT = new Uint32Array(new Uint8Array([128, 128, 128, 255]).buffer)[0];
    new Uint32Array(out.buffer).fill(new Uint32Array(new Uint8Array([128, 128, 255, 255]).buffer)[0]);
    for (let y = 0, i = 0; y < h; y++) {
      let o = (h - 1 - y) * w * 4;            // bottom row first, as canvas textures are
      const ya = y > 0 ? -w * 4 : 0, yb = y < h - 1 ? w * 4 : 0;
      for (let x = 0; x < w; x++, i += 4, o += 4) {
        const j = i >> 2; if (S[j] === FLAT && S[j - 1] === FLAT && S[j + 1] === FLAT && S[j + (yb >> 2)] === FLAT && S[j + (ya >> 2)] === FLAT) continue;
        const v = d[i];
        const gx = (d[i + (x < w - 1 ? 4 : 0)] - d[i - (x > 0 ? 4 : 0)]) * k, gy = (d[i + yb] - d[i + ya]) * k;
        if (gx || gy) { const l = 127 / Math.sqrt(1 + gx * gx + gy * gy); out[o] = 128 - gx * l; out[o + 1] = 128 + gy * l; } else { out[o] = out[o + 1] = 128; }
        out[o + 2] = v < 128 ? 255 - (128 - v) * 1.55 : 255; out[o + 3] = 255;
      }
    }
    const t = new T.DataTexture(out, w, h, T.RGBAFormat);
    t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  }

  // ---------------------------------------------------------------- shared small textures
  // rg: metal flake, a random lean per texel; ba: slow orange peel, a height field's slope
  function micro() {
    return once('micro', () => {
      const T = window.THREE, S = 256, out = new Uint8Array(S * S * 4), rnd = rngOf(53), H = new Float32Array(S * S);
      for (const [n, a] of [[16, 1], [28, .8], [50, .35]]) {
        const g = Float32Array.from({ length: n * n }, () => rnd() * 2 - 1), at = (i, j) => g[((j + n) % n) * n + ((i + n) % n)];
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v); let s = 0;
          const cu = [0, 1, 2, 3].map((q) => { const t = Math.abs(u - (i - 1 + q)); return t < 1 ? 2 / 3 - t * t + t * t * t / 2 : t < 2 ? (2 - t) ** 3 / 6 : 0; }), cv = [0, 1, 2, 3].map((q) => { const t = Math.abs(v - (j - 1 + q)); return t < 1 ? 2 / 3 - t * t + t * t * t / 2 : t < 2 ? (2 - t) ** 3 / 6 : 0; });
          for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) s += at(i - 1 + c, j - 1 + b) * cu[c] * cv[b];
          H[y * S + x] += s * a;
        }
      }
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4, on = rnd() < .4 ? 1 : .22, h = (a, b) => H[((b + S) % S) * S + ((a + S) % S)];
        out[i] = 128 + (rnd() - .5) * 250 * on; out[i + 1] = 128 + (rnd() - .5) * 250 * on;
        out[i + 2] = 128 + 900 * (h(x + 1, y) - h(x - 1, y)) * .5; out[i + 3] = 128 + 900 * (h(x, y + 1) - h(x, y - 1)) * .5;
      }
      const t = new T.DataTexture(out, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
      return t;
    });
  }
  const wear = () => (HW.scans && HW.scans.wear ? HW.scans.wear() : once('nowear', () => { const T = window.THREE, t = new T.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; }));

  const NOISE = `
    float cHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float cNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cHash(i), cHash(i + vec2(1, 0)), f.x), mix(cHash(i + vec2(0, 1)), cHash(i + vec2(1, 1)), f.x), f.y); }`;
  // What the car stands on, mirrored in its lower half: no picture of the room knows about the
  // orange track a few millimetres away. The ray is followed to the ground in the car's own space;
  // under the car it is dark, beyond it shows uGround. uSide is how far up the walls of the channel go.
  const GROUND = `
    uniform vec3 uGround; uniform vec3 uBox; uniform float uSide; uniform mat3 normalMatrix; varying vec3 vObj;
    vec4 groundSeen(vec3 dirV, float blur){
      vec3 d = normalize(dirV * normalMatrix);
      float t = max(vObj.y, 0.02) / max(-d.y, 0.02);
      vec2 q = abs(vObj.xz + d.xz * t) - uBox.xy;
      float clear = smoothstep(-0.25, 0.7 + blur * 2.0, max(q.x, q.y));
      // the channel wall: a ray leaving sideways meets it before it can climb over
      float climb = vObj.y + d.y * max(uBox.z - abs(vObj.x), 0.0) / max(abs(d.x), 0.05);
      float wall = uSide * (1.0 - smoothstep(uSide - 0.12, uSide + 0.12, climb)) * smoothstep(0.1, 0.45, abs(d.x));
      float down = 1.0 - smoothstep(-0.05 - blur * 0.5, 0.03 + blur * 0.4, d.y);
      return vec4(uGround * mix(0.06, 1.0, max(clear, wall * step(0.0, d.y))), max(down, clamp(wall, 0.0, 1.0)));
    }`;
  // The window, seen in a polished skin. `n` mirrors, `blur` is its roughness, `blocked` what the
  // ground or the channel hides. Lacquer on a curve shows it as one crisp bright shape: without it
  // the paint had a soft sheen all over and read as bare plastic.
  const SASH = `
    ${HW.probe.WINDOW}
    float sashSeen(vec3 n, float blur, float blocked){
      vec3 rw = (vec4(reflect(-normalize(vViewPosition), n), 0.0) * viewMatrix).xyz;
      // at a shallow angle a skin mirrors nearly all of it, more than the lens can hold: a roof went white
      float flat_ = 1.0 - saturate(dot(n, normalize(vViewPosition)));
      return hwSash(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, rw, blur, min(length(fwidth(rw)), 1.2)) * (1.0 - blocked) * (1.0 - 0.86 * smoothstep(0.35, 0.9, flat_));
    }
    // a skin that turns within a pixel mirrors a spread of the room, not one lucky glint of it:
    // that was the white speckle on wheels and edges
    float calmed(float rough, vec3 n){
      vec3 a = dFdx(n), b = dFdy(n);
      return sqrt(sqrt(rough * rough * rough * rough + min(0.5 * (dot(a, a) + dot(b, b)), 0.22)));
    }`;
  const sashAt = () => { if (!HW.probe.at.value) HW.probe.sash(); return { hwSashAt: HW.probe.at }; };
  const VARY = (s, more, set) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; ' + more).replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; ' + set); };
  // everything the shaders need to know about where the car is, shared by its three materials
  const placeOf = (sh) => ({ uGround: { value: new window.THREE.Color(0.2, 0.12, 0.07) }, uBox: { value: new window.THREE.Vector3(sh.W / 2 - 0.05, sh.L / 2, 2.1) }, uSide: { value: 0 } });

  function paintMaterial(e, sh, lv, place) {
    const T = window.THREE, silver = e.id === 'porsche959', candy = { aeroflash: 1.1, chevystocker: 1, chevy1500: .9 }[e.id] || 0;
    const map = new T.CanvasTexture(lv.ink); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; map.premultiplyAlpha = true;
    const m = new T.MeshPhysicalMaterial({ map, normalMap: relief(lv.rel, IMPERIAL * PX * RELIEF), color: lv.paint, metalness: silver || candy ? .85 : .2, roughness: silver || candy ? .34 : .4, clearcoat: 1, clearcoatRoughness: .05, side: T.DoubleSide });
    m.customProgramCacheKey = () => 'carpaint';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, place, sashAt(), { uWear: { value: wear() }, uMicro: { value: micro() }, uCar: { value: new T.Vector4((sh.L * 7.31 + sh.W * 3.7) % 1, candy, silver ? .12 : candy ? .25 : .08, .5) } });
      VARY(s, 'attribute vec2 aCm, aFx; varying vec2 vCm, vFx; varying float vUpO;', 'vCm = aCm; vFx = aFx; vUpO = normal.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D uWear, uMicro; uniform vec4 uCar; varying vec2 vCm, vFx; varying float vUpO; ${NOISE} ${GROUND} ${SASH}
          vec4 cPack, cWear; float cInk, cChip, cDust, cNear, cOpen; vec3 cCoatN, cSkinN;`)
        .replace('#include <map_fragment>', `
          vec4 inkC = texture2D(map, vMapUv); cPack = texture2D(normalMap, vNormalMapUv); cInk = inkC.a;
          float cPx = max(length(dFdx(vCm)), length(dFdy(vCm)));            // cm in one pixel
          cNear = 1.0 - smoothstep(0.012, 0.05, cPx);
          cWear = texture2D(uWear, vCm * 0.105 + uCar.x);
          // paint wears off the high edges where it has been handled, in patches, down to bare zinc
          float patchy = cNoise(vCm * 1.1 + uCar.x * 40.0), bite = 0.62 * cNoise(vCm * 13.0) + 0.38 * cNoise(vCm * 41.0);
          float loss = vFx.y * (0.12 + 0.72 * patchy * patchy) + 0.62 * bite - 0.98 + 0.05 * cWear.g;
          cChip = smoothstep(0.0, 0.035, loss) * (1.0 - smoothstep(0.02, 0.06, cPx)) * step(0.3, vFx.x);
          float lipD = smoothstep(-0.03, 0.0, loss) * (1.0 - cChip) * vFx.y;
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - cInk) + inkC.rgb, vec3(0.60, 0.60, 0.61), cChip) * (1.0 - 0.35 * lipD);
          cOpen = cPack.b * vFx.x;
          // dust lies on what faces up and gathers in the corners
          cDust = clamp(cWear.a * (0.25 + 0.75 * smoothstep(0.0, 0.8, vUpO)) + 0.35 * (1.0 - cPack.b) * cNoise(vCm * 7.0), 0.0, 1.0) * mix(0.5, 1.0, cNear);
          if (!gl_FrontFacing) { diffuseColor.rgb *= 0.35; cChip = 0.0; cDust = 0.0; cOpen *= 0.4; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.55, cInk), 0.46, cChip); roughnessFactor = mix(roughnessFactor, 0.8, cDust * 0.2);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness * (1.0 - cInk), 0.45, cChip) * (1.0 - 0.25 * cDust); if (!gl_FrontFacing) metalnessFactor = 0.0;')
        .replace('#include <normal_fragment_maps>', `
          vec2 rel = (cPack.xy - 0.50196) * 2.0; vec4 mf = texture2D(uMicro, vCm * 0.85), mp = texture2D(uMicro, vCm * 0.42 + 0.3);
          vec2 peel = (mp.ba - 0.50196) * 2.0, flk = (mf.rg - 0.50196) * 2.0;
          normal = normalize(tbn * vec3(rel + flk * uCar.z * cNear * (1.0 - cInk) * (1.0 - cChip) + peel * 0.35 * cChip, sqrt(max(0.05, 1.0 - dot(rel, rel)))));
          cSkinN = normalize(tbn * vec3(rel * 0.6 + peel * 0.006, 1.0));       // the lacquer without its orange peel: an edge this sharp would fray on it
          cCoatN = normalize(tbn * vec3(rel + peel * uCar.w * 0.09 * mix(1.0, 1.6, cInk), sqrt(max(0.05, 1.0 - dot(rel, rel)))));`)
        .replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal = cCoatN;')
        .replace('#include <lights_physical_fragment>', `
          // candy: light crosses the tinted lacquer at a slant near the outline and comes out deeper
          float cNV = saturate(dot(normal, normalize(vViewPosition)));
          diffuseColor.rgb = mix(pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 + 0.55 * uCar.y * (1.0 - cNV))), diffuseColor.rgb, max(cInk, cChip));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.36, 0.30), cDust * 0.16);
          #include <lights_physical_fragment>
          material.clearcoat = clearcoat * (1.0 - cChip) * (1.0 - 0.45 * cInk) * (1.0 - 0.3 * cDust);
          material.clearcoatRoughness = clamp(material.clearcoatRoughness + 0.09 * cWear.b * cWear.b + 0.08 * cWear.g + 0.04 * cWear.r + 0.13 * cInk, 0.0525, 0.7);
          material.clearcoatRoughness = calmed(material.clearcoatRoughness, cCoatN); material.roughness = calmed(material.roughness, normal);
          if (!gl_FrontFacing) material.clearcoat = 0.0;`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          { vec3 vd = normalize(vViewPosition);
            vec4 gs = groundSeen(reflect(-vd, clearcoatNormal), material.clearcoatRoughness); clearcoatRadiance = mix(clearcoatRadiance, gs.rgb, gs.a);
            // pale walls and lampshades came out of the photograph no brighter than paper: gloss lives on
            // the difference. The panes themselves are bright enough and stay as they are
            float hot = dot(clearcoatRadiance, vec3(0.3333)); clearcoatRadiance *= 1.0 + 1.1 * smoothstep(0.2, 0.9, hot) * (1.0 - smoothstep(1.0, 2.6, hot));
            clearcoatRadiance += vec3(1.0, 0.89, 0.75) * 20.0 * sashSeen(cSkinN, material.clearcoatRoughness * 0.8, gs.a);
            gs = groundSeen(reflect(-vd, normal), roughnessFactor); radiance = mix(radiance, gs.rgb, gs.a * 0.85);
            iblIrradiance += uGround * RECIPROCAL_PI * 2.2 * (1.0 - smoothstep(-0.9, 0.35, vUpO)) * smoothstep(-0.1, 0.35, vObj.y); }`)
        .replace('#include <aomap_fragment>', `
          float cAo = cOpen, cLit = mix(0.25, 1.0, smoothstep(0.1, 0.7, cOpen));
          reflectedLight.indirectDiffuse *= cAo; reflectedLight.indirectSpecular *= cAo * cAo; reflectedLight.directDiffuse *= cLit; reflectedLight.directSpecular *= cLit * 0.5;
          clearcoatSpecularIndirect *= cAo * cAo; clearcoatSpecularDirect *= cLit * 0.55;`);
    };
    return m;
  }

  // ---------------------------------------------------------------- everything that is not paint
  // zinc, chrome, hard plastic, rubber, lamps: one program. Colour comes with the vertex (closed-in
  // parts already darkened), aMat holds roughness, metalness, glow and how grainy the casting is.
  function stuffMaterial(place, opts = {}, turns = false) {
    const T = window.THREE, m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...opts });
    if (turns) m.defines.TURNS = 1;
    m.customProgramCacheKey = () => 'carstuff';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, place, sashAt(), { uWear: { value: wear() }, uMicro: { value: micro() } });
      VARY(s, 'attribute vec4 aMat; varying vec4 vMat;', 'vMat = aMat;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D uWear, uMicro; varying vec4 vMat; ${GROUND} ${SASH} vec4 sWear;`)
        .replace('#include <roughnessmap_fragment>', `
          vec2 sCm = vObj.xz + vObj.y * vec2(0.63, 0.41);
          sWear = texture2D(uWear, sCm * 0.14 + 0.37);
          float roughnessFactor = clamp(vMat.x + (0.18 * sWear.b * sWear.b + 0.16 * sWear.g + 0.2 * sWear.a) * (1.0 - vMat.x) * (0.8 - 0.5 * vMat.y), 0.04, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.27, 0.22) * dot(vColor.rgb, vec3(0.5)) + diffuseColor.rgb * 0.4, sWear.a * 0.16 * (1.0 - 0.8 * vMat.y * (1.0 - vMat.x)));`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y * (1.0 - 0.25 * sWear.a * vMat.x);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (vMat.w > 0.0) { vec4 g1 = texture2D(uMicro, sCm * 0.9), g2 = texture2D(uMicro, sCm.yx * 0.33); normal = normalize(normal + normalMatrix * vec3(g1.b - 0.5 + (g1.r - 0.5) * 0.35, g2.a - 0.5, g1.a - 0.5 + (g1.g - 0.5) * 0.35) * vMat.w); }
          roughnessFactor = calmed(roughnessFactor, normal);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vMat.z;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #ifndef TURNS          // a wheel's own space spins, so it cannot know where the ground is
          { vec4 gs = groundSeen(reflect(-normalize(vViewPosition), normal), roughnessFactor); radiance = mix(radiance, gs.rgb, gs.a); }
          #endif`);
    };
    return m;
  }

  // Tinted plastic: what is behind it shows through the tint, and its gloss lies on top of that at
  // full strength (three's own transparency would fade the reflection along with the tint).
  function glassMaterial(place) {
    const T = window.THREE, m = new T.MeshPhysicalMaterial({ vertexColors: true, transparent: true, premultipliedAlpha: true, depthWrite: false, roughness: .045, metalness: 0, ior: 1.62 });
    m.customProgramCacheKey = () => 'carglass';
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, place, sashAt(), { uWear: { value: wear() } });
      VARY(s, '', '');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D uWear; ${GROUND} ${SASH} vec4 sWear;`)
        .replace('#include <roughnessmap_fragment>', 'sWear = texture2D(uWear, (vObj.xz + vObj.y * vec2(0.5, 0.8)) * 0.12 + 0.11);\nfloat roughnessFactor = roughness + 0.14 * sWear.b * sWear.b + 0.10 * sWear.g;')
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          { vec4 gs = groundSeen(reflect(-normalize(vViewPosition), normal), roughnessFactor); radiance = mix(radiance, gs.rgb, gs.a) + vec3(1.0, 0.89, 0.75) * 16.0 * sashSeen(normal, roughnessFactor, gs.a); }`)
        .replace('#include <opaque_fragment>', `
          float gA = clamp(diffuseColor.a + sWear.a * 0.25 + sWear.g * 0.05, 0.0, 1.0);
          vec3 gSpec = outgoingLight - totalDiffuse; float gF = clamp(dot(gSpec, vec3(0.3333)) * 0.25, 0.0, 0.5);
          gl_FragColor = vec4(totalDiffuse * gA + gSpec, 1.0 - (1.0 - gA) * (1.0 - gF));`)
        .replace('#include <premultiplied_alpha_fragment>', '');
    };
    return m;
  }

  // the underside's lettering, ribs and mould marks, cast in relief; the first pixels stay flat for
  // every part that has no lettering
  function baseTexture(e, sh, len, wid) {
    return once('base-' + e.id, () => {
      const k = 118, c = canvas(len * k + 8, wid * k), r = c.getContext('2d', { willReadFrequently: true }), cx = c.width / 2 + 4, cy = c.height / 2;
      r.fillStyle = '#808080'; r.fillRect(0, 0, c.width, c.height); r.textAlign = 'center'; r.textBaseline = 'middle';
      const put = (t, x, y, size, w = 700) => { r.font = UP(size * k, w); r.lineJoin = 'round'; r.lineWidth = .03 * k; r.strokeStyle = '#989898'; r.strokeText(t, x, y); r.fillStyle = '#cfcfcf'; r.fillText(t, x, y); };
      put({ porsche959: 'TEPID 959', aeroflash: 'AEROFLASH', fordgt90: 'GT-90', chevystocker: 'STOCKER 4777', chevy1500: 'PICKUP 1500' }[e.id] || e.name.toUpperCase(), cx, cy - .42 * k, .27, 800); put('LUKEWARM WHEELS', cx, cy, .3, 800); put('MADE AT ROOM TEMPERATURE   1:64', cx, cy + .34 * k, .15); put('© 1999   CASTING ' + String(e.massG * 7 + 100), cx, cy + .56 * k, .13);
      r.strokeStyle = '#5e5e5e'; r.lineWidth = .035 * k; r.strokeRect(12, 4, c.width - 20, c.height - 8);
      // ejector pin marks and stiffening ribs at both ends
      for (const s of [-1, 1]) {
        r.lineWidth = .02 * k; for (const y of [-.55, .55]) { r.beginPath(); r.arc(cx + s * 1.62 * k, cy + y * k, .085 * k, 0, 7); r.stroke(); }
        r.fillStyle = '#b4b4b4'; for (let i = 0; i < 4; i++) r.fillRect(cx + s * (len / 2 - .28 - i * .13) * k, cy - .42 * k, .05 * k, .84 * k);
      }
      return relief(c, IMPERIAL * 1.3 * k);
    });
  }

  HW.carPaint = {
    PX, canvas, once, cache, rngOf, UP, paintOf, livery, baseTexture, placeOf,
    // a car's materials, cached per casting and colour. The three share one set of "place" uniforms
    of(e, sh, base) {
      return once(e.id + e.color, () => {
        const lv = livery(e, sh), place = placeOf(sh);
        const M = { livery: lv, place, paint: paintMaterial(e, sh, lv, place), glass: glassMaterial(place), trim: stuffMaterial(place, { normalMap: baseTexture(e, sh, base.len, base.wid) }) };
        lv.rel = null;
        return M;
      });
    },
    stuffMaterial,
  };
})(window.HW);
