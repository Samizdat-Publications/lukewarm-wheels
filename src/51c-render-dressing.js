// 51c-render-dressing.js - what a kid leaves on the floor around a track: the set's own box, the
// leaflet, dead batteries, alphabet blocks, crayons on a drawing of a loop, spare orange lengths,
// a juice box, and three toys watching the race. Each prop asks for a spot in the opening camera's
// view (left/right, near/far) and gets the closest one that is clear of every track, solid and
// other prop, and never between that camera and the track. Static, one mesh per material. The props
// themselves are in 51j, the part kit in 51d. Drawn only: nothing here exists for the physics.
(function (HW) {
  const CLEAR = 9.5, FLOOR = -0.45, RUG = [95, 75, 6];               // rug half sizes and its z centre (51)
  const FONT = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';

  // 1024 square: box art on the top 640 rows; small prints below. uv() turns pixels into a rect.
  const uv = (x, y, w, h) => [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024];
  function atlas() {
    const c = HW.tex.canvas(1024, 1024), x = c.getContext('2d'), rect = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    // box front, 1024 x 640
    x.save(); x.beginPath(); x.rect(0, 0, 1024, 640); x.clip();
    const g = x.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, '#0d1c30'); g.addColorStop(0.6, '#1d4654'); g.addColorStop(1, '#3f7a72'); x.fillStyle = g; x.fillRect(0, 0, 1024, 640);
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; x.fillStyle = 'rgba(190,230,200,0.10)'; x.beginPath(); x.moveTo(600, 400); x.lineTo(600 + Math.cos(a) * 1200, 400 + Math.sin(a) * 1200); x.lineTo(600 + Math.cos(a + 0.12) * 1200, 400 + Math.sin(a + 0.12) * 1200); x.fill(); }
    const ribbon = () => { x.beginPath(); x.moveTo(-40, 600); x.bezierCurveTo(260, 600, 520, 640, 770, 560); x.bezierCurveTo(1000, 470, 960, 270, 790, 270); x.bezierCurveTo(620, 270, 600, 470, 770, 550); x.bezierCurveTo(880, 600, 980, 590, 1080, 570); };
    x.lineCap = 'round'; ribbon(); x.lineWidth = 74; x.strokeStyle = '#7d2208'; x.stroke(); x.lineWidth = 60; x.strokeStyle = '#ff6a1a'; x.stroke(); x.lineWidth = 34; x.strokeStyle = '#e2500c'; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#ffd6a0'; x.stroke();
    x.save(); x.translate(330, 585); x.rotate(0.02); HW.drawCar(x, 0, 0, 3.6, '#c9321c'); x.restore(); x.save(); x.translate(925, 365); x.rotate(-1.25); HW.drawCar(x, 0, 0, 1.8, '#f0bf33'); x.restore();
    for (let k = 0; k < 9; k++) rect(20 + k * 9, 505 + k * 9, 120 - k * 8, 4, 'rgba(255,240,200,0.75)');
    x.save(); x.translate(46, 150); x.rotate(-0.06); x.transform(1, 0, -0.16, 1, 0, 0); x.lineJoin = 'round';
    for (const [t, y, s] of [['LUKEWARM', 0, 146], ['WHEELS', 142, 160]]) { x.font = `900 ${s}px ${FONT}`; x.lineWidth = 34; x.strokeStyle = '#160d14'; x.strokeText(t, 0, y, 680); x.lineWidth = 14; x.strokeStyle = '#fff0cb'; x.strokeText(t, 0, y, 680); x.fillStyle = y ? '#ffb52b' : '#e2381c'; x.fillText(t, 0, y, 680); }
    x.restore();
    x.fillStyle = '#ffd44a'; x.beginPath(); for (let k = 0; k < 28; k++) { const a = k * Math.PI / 14, r = k % 2 ? 82 : 66; x.lineTo(925 + Math.cos(a) * r, 105 + Math.sin(a) * r); } x.fill();
    x.fillStyle = '#7a1f12'; x.textAlign = 'center'; x.font = '900 28px ' + FONT; x.fillText('NOW 8%', 925, 97, 118); x.fillText('WARMER!', 925, 128, 124);
    rect(0, 606, 1024, 34, '#160d14'); x.fillStyle = '#f7e3b0'; x.font = '700 21px ' + FONT; x.fillText('MOTORISED TRACK SET   *   AGES 5 TO 99   *   4 D BATTERIES NOT INCLUDED', 512, 631, 980);
    x.strokeStyle = 'rgba(255,240,210,0.35)'; x.lineWidth = 5; x.strokeRect(3, 3, 1018, 634); x.restore();
    // leaflet 0,640 200x256; drawing 200,640 320x256; juice 520,640 128x256; battery 648,640 128x128
    rect(0, 640, 200, 256, '#e6dcc0'); rect(0, 640, 200, 40, '#c63a1c'); x.textAlign = 'center'; x.fillStyle = '#fff2d0'; x.font = '900 22px ' + FONT; x.fillText('INSTRUCTIONS', 100, 668, 180);
    x.strokeStyle = '#3a4a58'; x.lineWidth = 4; for (let k = 0; k < 4; k++) { const a = 52 + (k % 2) * 96, b = 736 + (k >> 1) * 88; x.beginPath(); x.arc(a, b, 26, 0, 7); x.stroke(); x.strokeStyle = '#d9541c'; x.beginPath(); x.moveTo(a - 38, b + 30); x.lineTo(a + 38, b + 30); x.stroke(); x.strokeStyle = '#3a4a58'; x.fillStyle = '#3a4a58'; x.font = '900 17px ' + FONT; x.fillText(k + 1, a - 36, b - 18); }
    HW.crayonLoop(x, 200, 640, 320, 256);
    rect(520, 640, 128, 256, '#2f6b3c'); rect(520, 800, 128, 96, '#d9782a'); x.fillStyle = '#e88f2c'; x.beginPath(); x.arc(584, 790, 46, 0, 7); x.fill(); x.fillStyle = '#ffc861'; x.beginPath(); x.arc(572, 776, 16, 0, 7); x.fill(); x.fillStyle = '#fff2d0'; x.font = '900 44px ' + FONT; x.fillText('TEPID', 584, 694, 116); x.font = '900 24px ' + FONT; x.fillText('ORANGE', 584, 724, 112);
    rect(648, 640, 128, 128, '#191512'); rect(648, 640, 128, 38, '#b9722e'); x.fillStyle = '#f0d9a0'; x.font = '900 34px ' + FONT; x.fillText('MEH-CELL', 712, 722, 120); x.font = '900 24px ' + FONT; x.fillText('D  1.5V', 712, 752, 110);
    // eight block faces, 128 px each: 776..1024 x 640 and the bottom row
    'LUKEWARM'.split('').forEach((t, k) => { const a = k * 128, b = 896, col = ['#a8301f', '#28507c', '#3d6b35', '#b07a1c'][k % 4]; rect(a, b, 128, 128, '#c9a468'); for (let i = 0; i < 9; i++) rect(a, b + i * 15 + (k * 5) % 9, 128, 2, 'rgba(110,66,24,0.14)'); x.strokeStyle = col; x.lineWidth = 9; x.strokeRect(a + 11, b + 11, 106, 106); x.fillStyle = col; x.font = '900 84px ' + FONT; x.fillText(t, a + 64, b + 95, 92); });
    return c;
  }

  const SINK = { box: 0.1, track: 0.06, drawing: 0, leaflet: 0, cells: 0.14, blocks: 0.12, juice: 0.13, dino: 0.15, duck: 0.16, robot: 0.13 };   // how far each settles into the pile
  const SH = 0.09;                                                   // the contact shade's height: just clear of the rug's pile tips (0.05)
  let fresh = false;

  // [what, radius, wanted lateral, wanted depth (view frame, 1 = the edge of the set), facing]
  const WISH = [
    ['box', 24, -1.15, 1.6, 'cam'], ['dino', 10, 0.78, 1.36, 'track'], ['blocks', 11, 1.6, 0.6, 'cam'], ['robot', 7, 0.1, 1.4, 'track'],
    ['track', 18, 1.5, -0.1, 'turn'], ['duck', 6, -1.32, 0.35, 'track'], ['drawing', 18, -1.55, -0.35, 'cam'], ['juice', 5, 1.32, 1.15, 'cam'],
    ['cells', 7, -1.3, 0.85, 'turn'], ['leaflet', 12, 1.35, -0.75, 'cam'],
  ];

  HW.dressing = {
    build(scene, L) {
      if (!L || !L.bounds || (L.set && L.set.room === 'none') || !HW.propKit) return null;
      const T = window.THREE, v = L.view || {}, cam = v.camera || [0, 80, 120], aim = v.orbit || [0, 0, 0], K = HW.propKit(HW.rng(31));
      let fx = aim[0] - cam[0], fz = aim[2] - cam[2]; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
      const rx = -fz, rz = fx;                                      // screen right on the floor
      // everything that must stay clear: track samples every couple of cm, and solid boxes
      const pts = [], boxes = [], ext = [1e9, -1e9, 1e9, -1e9];
      const seen = (x, z) => { const a = (x - cam[0]) * rx + (z - cam[2]) * rz, b = (x - cam[0]) * fx + (z - cam[2]) * fz; ext[0] = Math.min(ext[0], a); ext[1] = Math.max(ext[1], a); ext[2] = Math.min(ext[2], b); ext[3] = Math.max(ext[3], b); };
      const tracks = L.tracks || [L];
      for (const tr of tracks) { const P = (tr.path || tr).P, N = (tr.path || tr).N; if (!P) continue; const st = Math.max(1, Math.round(N / 500)); for (let i = 0; i < N; i += st) { pts.push(P.x[i], P.z[i]); seen(P.x[i], P.z[i]); } }
      for (const b of L.solids || []) if (b.c && b.h && b.c[1] - b.h[1] < 40 && b.h[0] < 200) boxes.push([b.c[0], b.c[2], Math.hypot(b.h[0], b.h[2]) > 40 && !b.q ? b.h[0] : Math.hypot(b.h[0], b.h[2]), Math.hypot(b.h[0], b.h[2]) > 40 && !b.q ? b.h[2] : Math.hypot(b.h[0], b.h[2])]);
      if (HW.room && HW.room.keep) boxes.push(HW.room.keep);
      const bLo = L.bounds.lo, bHi = L.bounds.hi, kitchen = L.set && L.set.room === 'kitchen', M = kitchen ? 26 : 74, step = 4, cells = [];
      for (let x = bLo[0] - M; x <= bHi[0] + M; x += step) for (let z = bLo[2] - M; z <= bHi[2] + M; z += step) {
        let d = 1e9;
        for (let i = 0; i < pts.length; i += 2) { const q = (pts[i] - x) * (pts[i] - x) + (pts[i + 1] - z) * (pts[i + 1] - z); if (q < d) d = q; }
        d = Math.sqrt(d);
        for (const b of boxes) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(x - b[0]) - b[2]), Math.max(0, Math.abs(z - b[1]) - b[3])));
        if (d > CLEAR + 4) cells.push([x, z, d, (x - cam[0]) * rx + (z - cam[2]) * rz, (x - cam[0]) * fx + (z - cam[2]) * fz]);
      }
      const ca = (ext[0] + ext[1]) / 2, cb = (ext[2] + ext[3]) / 2, ha = (ext[1] - ext[0]) / 2, hb = (ext[3] - ext[2]) / 2, placed = [], S0 = Math.min(1, 70 / Math.max(ha, hb));
      for (const [what, r, wa, wb, face] of WISH) {
        // big sets keep their props the same real distance off the edge as small ones
        const off = (w, h) => Math.sign(w) * (Math.abs(w) <= 1 ? Math.abs(w) * h : h + (Math.abs(w) - 1) * h * S0), ta = ca + off(wa, ha), tb = cb + off(wb, hb);
        let best = null, bs = 1e9;
        for (const c of cells) {
          if (c[2] < r + CLEAR) continue;
          if (c[4] < ext[2] + hb * 0.5 && c[3] > ext[0] - r - 4 && c[3] < ext[1] + r + 4) continue;   // in front of the track
          if (c[4] < 62 + r) continue;                                                             // in the lens
          const s = Math.hypot(c[3] - ta, c[4] - tb); if (s >= bs) continue;
          const ex = Math.abs(c[0]) - RUG[0], ez = Math.abs(c[1] - RUG[2]) - RUG[1], e = Math.max(ex, ez);
          if (Math.abs(e) < r && what !== 'box' && Math.abs(e) < 9) continue;                         // no straddling the rug edge
          if (placed.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < p[2] + r + 2)) continue;
          best = c; bs = s; best.on = e < 0; best.e = e;
        }
        if (!best || bs > 90) continue;
        placed.push([best[0], best[1], r]);
        const mx = (bLo[0] + bHi[0]) / 2, mz = (bLo[2] + bHi[2]) / 2;
        const ry = face === 'cam' ? Math.atan2(cam[0] - best[0], cam[2] - best[1]) + wa * 0.12 : face === 'track' ? Math.atan2(mx - best[0], mz - best[1]) : 0.6 + wa;
        const y = best.on || (what === 'box' && best.e < 14) ? 0 : FLOOR;
        K.at(best[0], y - (y ? 0 : SINK[what]), best[1], ry, 1); HW.toy[what](K); K.contact(y + SH, { margin: what === 'box' ? 7 : 3.6, wide: best.on ? 0.68 : 0.5, tight: best.on ? 0.95 : 0.85 });
      }
      const g = new T.Group(); g.name = 'dressing';
      const art = atlas(), front = HW.tex.canvas(1024, 640); front.getContext('2d').drawImage(art, 0, 0);
      HW.surf.tiles = K.groundTexture();
      K.finish(g, Object.assign({}, HW.toy.mats, { front: () => HW.toy.mats.front(HW.tex.three(front)) }));
      scene.add(g); HW.dressing.group = g; HW.dressing.placed = placed; HW.dressing.layout = L; fresh = true;
      return g;
    },
    // the furniture the physics owns is drawn by 58, which is built after this: dress it once
    update() { if (fresh) { fresh = false; if (HW.kitchenTable) HW.kitchenTable(); } },
  };
})(window.HW);
