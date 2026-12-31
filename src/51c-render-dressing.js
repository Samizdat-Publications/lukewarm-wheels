// 51c-render-dressing.js - what a kid leaves on the floor around a track: the set's own box, the
// leaflet, dead batteries, alphabet blocks, crayons on a drawing of a loop, spare orange lengths,
// a juice box, and three toys watching the race. Each prop asks for a spot in the opening camera's
// view (left/right, near/far) and gets the closest one that is clear of every track, solid and
// other prop, and never between that camera and the track. Static, one mesh per material; the
// part kit lives in 51b. Drawn only: nothing here exists for the physics.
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

  const SH = 0.09;                                                   // contact shade height: just clear of the rug's pile tips (0.05)
  const S = {};                                                     // the props, each built round 0,0,0 facing +z
  S.box = (K) => {
    const w = 44, h = 27.5, d = 8, card = 0x8d6b42, side = 0x14283a;
    K.shade(w + 5, d + 3, 0, SH, 0.3);
    K.box(w, h, 0.4, 0, h / 2, d / 2, side, { r: 0 }).box(w, h, 0.4, 0, h / 2, -d / 2, card, { r: 0 }).box(0.4, h, d, -w / 2, h / 2, 0, side, { r: 0 }).box(0.4, h, d, w / 2, h / 2, 0, side, { r: 0 }).box(w, 0.4, d, 0, 0.25, 0, card, { r: 0 }).box(w - 0.8, 0.3, d - 0.8, 0, h - 5, 0, 0x1a0f08, { r: 0 });
    K.print(w, h, uv(0, 0, 1024, 640), 0, h / 2, d / 2 + 0.24);
    K.box(w, 0.35, 9, 0, h + 3.2, -d / 2 - 3, card, { r: 0, rx: 0.8 }).box(7, 0.35, d - 0.6, -w / 2 - 2.6, h + 1.8, 0, card, { r: 0, rz: -0.65 }).box(7, 0.35, d - 0.6, w / 2 + 2.9, h + 1.0, 0, card, { r: 0, rz: -0.36 });
    for (const a of [-9, 8]) { K.box(3.9, 26, 0.35, a, h - 7, -0.6, 0xa83a0a, { r: 0, rz: a * 0.016 }); }   // spare track poking out
  };
  S.track = (K) => {
    const strip = (x, y, z, ry, rx, L) => { const c = Math.cos(ry), s = Math.sin(ry); K.box(4, 0.3, L, x, y, z, 0xd94a0a, { r: 0.1, ry, rx }); for (const k of [-1, 1]) K.box(0.35, 1, L, x + c * 2 * k, y + 0.35, z - s * 2 * k, 0xdd4e0c, { r: 0.12, ry, rx }); };
    strip(-3.4, 0.2, 0, 0.12, 0, 30); strip(3.5, 0.2, 1.5, -0.1, 0, 30); strip(0.5, 1.75, 0, 0.75, 0, 22); K.shade(5.4, 32, -3.4, SH, 0, { ry: 0.12 }).shade(5.4, 32, 3.5, SH, 1.5, { ry: -0.1 });
    K.box(2.4, 0.35, 5, 9.4, 0.2, 9, 0x2a3d63, { bin: 'gloss', ry: 0.6 }).box(2.4, 0.35, 5, -10, 0.2, -8, 0x2a3d63, { bin: 'gloss', ry: -0.9 });
  };
  S.drawing = (K) => {
    K.print(28, 22, uv(200, 640, 320, 256), 0, 0.17, 0, { rx: -Math.PI / 2 }).shade(29.4, 23.4, 0, SH, 0.2);
    [[9, -13, 0.4, 0xb2301f], [-6, 13, 1.9, 0x2c5790], [2, 14.5, 1.3, 0x3f7a35], [16.5, 2, 0.1, 0xd9a02a], [4, -2, 0.9, 0xd9541c]].forEach((c) => { K.cyl(0.42, 0.42, 6.6, c[0], 0.55, c[1], c[3], { rx: Math.PI / 2, ry: 0, rz: c[2], n: 12 }); });
  };
  S.leaflet = (K) => { K.print(14, 18, uv(0, 640, 200, 256), 0, 0.17, 0, { rx: -Math.PI / 2, curl: 1.4, seg: 8 }).shade(16, 19.6, 0, SH, 0.3); };
  S.cells = (K) => {
    const T = window.THREE, wrap = (x, y, z, o) => { const g = new T.CylinderGeometry(1.66, 1.66, 5.7, 24, 1, true), u = g.attributes.uv, r = uv(648, 640, 128, 128); for (let i = 0; i < u.count; i++) u.setXY(i, r[0] + (r[2] - r[0]) * ((u.getX(i) * 2) % 1.0001), r[1] + (r[3] - r[1]) * u.getY(i)); K.add(g, x, y, z, 0xffffff, Object.assign({ tex: true, bin: 'print' }, o)); };
    wrap(0, 2.9, 0, {}); K.cyl(1.6, 1.6, 0.2, 0, 5.8, 0, 0xb9b6ae, { bin: 'metal' }).cyl(0.55, 0.55, 0.5, 0, 6, 0, 0xd2cec4, { bin: 'metal' }).shade(4.4, 4.4, 0, SH, 0);
    for (const [x, z, a] of [[5.2, 2, 0.5], [2, 6, 1.7]]) { wrap(x, 1.66, z, { rz: Math.PI / 2, ry: a }); for (const k of [-1, 1]) K.cyl(1.6, 1.6, 0.2, x + Math.cos(a) * 2.9 * k, 1.66, z - Math.sin(a) * 2.9 * k, 0xb9b6ae, { bin: 'metal', rz: Math.PI / 2, ry: a }); K.shade(6.6, 3.4, x, SH, z, { ry: a }); }
  };
  S.blocks = (K) => {
    const s = 4, cube = (x, y, z, ry, k) => { K.box(s, s, s, x, y + s / 2, z, 0xb08a50, { ry, r: 0.25 }); for (let f = 0; f < 4; f++) { const a = ry + f * Math.PI / 2; K.print(s - 0.3, s - 0.3, uv(((k + f * 3) % 8) * 128, 896, 128, 128), x + Math.sin(a) * (s / 2 + 0.02), y + s / 2, z + Math.cos(a) * (s / 2 + 0.02), { ry: a }); } K.print(s - 0.3, s - 0.3, uv(((k + 5) % 8) * 128, 896, 128, 128), x, y + s + 0.02, z, { rx: -Math.PI / 2, rz: ry }); };
    cube(-4.6, 0, 0, 0.1, 0); cube(0, 0, 0.4, -0.12, 1); cube(4.7, 0, -0.3, 0.2, 2); cube(-2.2, s, 0.1, -0.2, 3); cube(2.4, s, 0, 0.12, 4); cube(0.2, s * 2, 0, 0.35, 5); cube(8, 0, 6.4, 0.7, 7); K.shade(14.8, 5.4, 0, SH, 0).shade(5, 5, 8, SH, 6.4, { ry: 0.7 });
  };
  S.juice = (K) => { K.box(5, 11, 3.6, 0, 5.5, 0, 0x2f6b3c, { bin: 'gloss', r: 0.15 }); for (const k of [0, 1]) K.print(4.8, 10.8, uv(520, 640, 128, 256), 0, 5.5, k ? -1.83 : 1.83, { ry: k * Math.PI }); K.limb([[1.4, 10.6, 0, 0.26], [1.6, 13.6, 0, 0.26], [2.6, 15, 0.4, 0.26], [4.2, 15.7, 0.8, 0.26]], 0xe6dcc0, { steps: 12 }).shade(6.2, 4.8, 0, SH, 0); };
  S.dino = (K) => {                                                 // a green vinyl sauropod, craning to see
    const c = 0x4c6b34, o = { bin: 'gloss' }; K.shade(9.6, 10.4, 0, SH, 0.2);
    const T = window.THREE, SP = [[0, 5.6, -15, 0.15], [0, 3.6, -10, 0.9], [0, 5.2, -5.4, 2.2], [0, 6.6, -1, 3.7], [0, 7, 2.4, 3.1], [0, 9.8, 5.6, 1.7], [0, 14, 6.8, 1.2], [0, 17.4, 7.4, 1.15]]; K.limb(SP, c, { bin: 'gloss', steps: 40 });
    K.ball(1.7, 0, 18, 8.4, c, { bin: 'gloss', sz: 1.45, sy: 0.85 });
    for (const a of [-1, 1]) { for (const z of [-3.2, 3]) K.limb([[a * 1.9, 6, z, 1.7], [a * 2.5, 3, z, 1.25], [a * 2.5, 0.1, z + 0.3, 1.45]], c, { bin: 'gloss', steps: 8 }); K.ball(0.36, a * 1.35, 18.6, 9, 0x0c0c0a, o); }
    // back spikes, rooted on the same curve and radius the body is swept from, so none can float
    const cv = new T.CatmullRomCurve3(SP.map((p) => new T.Vector3(p[0], p[1], p[2])));
    for (let k = 0; k < 9; k++) {
      const t = 0.3 + k * 0.045, p = cv.getPointAt(t), q = cv.getTangentAt(t), f = t * (SP.length - 1), i = Math.floor(f), r = SP[i][3] + (SP[i + 1][3] - SP[i][3]) * (f - i) + 0.35;
      K.cyl(0.05, 0.6, 1.5, 0, p.y + q.z * r, p.z - q.y * r, 0xb8862e, { n: 8, sx: 0.5, rx: -Math.atan2(q.y, q.z) });
    }
  };
  S.duck = (K) => {
    const y = 0xd9a11e, o = { bin: 'gloss' }; K.shade(6.6, 8.6, 0, SH, 0); K.ball(3.6, 0, 3, 0, y, { bin: 'gloss', sz: 1.3, sy: 0.86 }).ball(2.5, 0, 7.2, 2, y, o).limb([[0, 4, -3.4, 1.9], [0, 5.2, -5, 0.9], [0, 6.4, -5.9, 0.15]], y, { bin: 'gloss', steps: 10 });
    K.ball(1.25, 0, 6.8, 4.5, 0xc4501a, { bin: 'gloss', sy: 0.42, sz: 1.1 }); for (const k of [-1, 1]) K.ball(0.4, k * 1.25, 8, 4, 0x0c0c0a, o).ball(2.2, k * 3, 3.6, -0.6, 0xc99318, { bin: 'gloss', sx: 0.42, sz: 1.2, sy: 0.75 });
  };
  S.robot = (K) => {
    const tin = 0x7f9299, red = 0x9a2d1e, m = { bin: 'metal' }, o = { bin: 'gloss' }; K.shade(8.8, 5.6, 0, SH, 0.2);
    for (const k of [-1, 1]) K.box(3.2, 5.4, 4.6, k * 2.2, 2.7, 0.2, tin, m).box(1.8, 6.4, 2.2, k * 5.4, 9, 0.6, tin, Object.assign({ rx: -0.35 }, m)).box(2.2, 1.8, 2.6, k * 5.4, 5.6, 1.9, red, o).cyl(0.95, 0.95, 0.6, k * 1.5, 16.4, 2.6, 0xf0b23a, { bin: 'gloss', rx: Math.PI / 2 }).cyl(0.7, 0.7, 1, k * 3.8, 16, 0, red, { bin: 'gloss', rz: Math.PI / 2 });
    K.box(8.6, 8, 5.4, 0, 9.4, 0, red, o).box(6.4, 5, 5, 0, 16, 0, tin, m).box(5.4, 3.6, 0.4, 0, 10.2, 2.8, 0xcbb684).box(3.6, 0.7, 0.3, 0, 14.4, 2.6, 0x1a1a1a).cyl(0.18, 0.18, 2.6, 0, 19.6, 0, tin, m).ball(0.6, 0, 21, 0, 0xc2402a, o); for (const k of [-1.5, 0, 1.5]) K.cyl(0.5, 0.5, 0.4, k, 7.2, 2.8, [0xd9a02a, 0x2c5790, 0x3f7a35][(k + 1.5) / 1.5], { bin: 'gloss', rx: Math.PI / 2 });
  };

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
          best = c; bs = s; best.on = e < 0;
        }
        if (!best || bs > 90) continue;
        placed.push([best[0], best[1], r]);
        const mx = (bLo[0] + bHi[0]) / 2, mz = (bLo[2] + bHi[2]) / 2;
        const ry = face === 'cam' ? Math.atan2(cam[0] - best[0], cam[2] - best[1]) + wa * 0.12 : face === 'track' ? Math.atan2(mx - best[0], mz - best[1]) : 0.6 + wa;
        K.at(best[0], best.on ? 0 : FLOOR, best[1], ry, 1); S[what](K);
      }
      const g = new T.Group(); g.name = 'dressing';
      K.finish(g, { print: new T.MeshStandardMaterial({ map: HW.tex.three(atlas()), roughness: 0.6, side: T.DoubleSide }) });
      scene.add(g); HW.dressing.group = g; HW.dressing.placed = placed;
      return g;
    },
    update() {},
  };
})(window.HW);
