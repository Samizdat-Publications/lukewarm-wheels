// 51i-room-prints.js - HW.prints: everything in the room that came off a press or out of a crayon
// box: the wallpaper's damask, thirty book spines, the race posters with a strip of small fronts
// (radio, clock, globe, snapshots) below them, and the printed parts of the floor toys. Also
// HW.drawCar and HW.crayonLoop, the two drawings other files borrow.
(function (HW) {
  const FONT = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif', SERIF = 'Georgia, "Times New Roman", serif';
  const speck = (x, X, Y, W, H, n, a, rng, dark = '40,26,12', light = '255,246,224') => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${i % 2 ? dark : light},${rng() * a})`; const s = 0.6 + rng() * 1.6; x.fillRect(X + rng() * W, Y + rng() * H, s * (1 + rng() * 2), s); } };

  // a toy car in profile, for posters and packaging: x, y is the ground under its middle
  HW.drawCar = function (x, cx, cy, s, body, dark = '#1a1214') {
    x.save(); x.translate(cx, cy); x.scale(s, s);
    x.fillStyle = body; x.beginPath(); x.moveTo(-50, -8); x.quadraticCurveTo(-54, -22, -44, -24); x.lineTo(-22, -26); x.quadraticCurveTo(-8, -42, 8, -41); x.quadraticCurveTo(20, -40, 28, -25);
    x.quadraticCurveTo(50, -22, 54, -10); x.lineTo(52, -6); x.lineTo(-48, -6); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(-52, -24); x.lineTo(-50, -36); x.lineTo(-36, -36); x.lineTo(-40, -23); x.fill();
    x.fillStyle = dark; x.beginPath(); x.moveTo(-14, -26); x.quadraticCurveTo(-4, -37, 7, -37); x.quadraticCurveTo(16, -36, 22, -25); x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)'; x.fillRect(-46, -20, 90, 2.4);
    for (const w of [-30, 32]) { x.fillStyle = dark; x.beginPath(); x.arc(w, -8, 10.5, 0, 7); x.fill(); x.fillStyle = '#e8d9b0'; x.beginPath(); x.arc(w, -8, 5.4, 0, 7); x.fill(); x.fillStyle = dark; x.beginPath(); x.arc(w, -8, 2, 0, 7); x.fill(); }
    x.restore();
  };

  // A child's wax-crayon loop, sun and very proud car. Wax skips over the tooth of the paper, so
  // each line is a bundle of thin broken strokes with the paper showing through.
  HW.crayonLoop = function (x, X0, Y0, W, H) {
    x.save(); x.beginPath(); x.rect(X0, Y0, W, H); x.clip(); x.translate(X0, Y0); x.scale(W / 320, H / 256);
    x.fillStyle = '#ece4d0'; x.fillRect(0, 0, 320, 256); x.lineCap = 'round';
    const rng = HW.rng(5);
    const scr = (col, w, f, n = 60) => {
      x.strokeStyle = col;
      for (let p = 0; p < 9; p++) {
        const a = rng() * 6.28, r = Math.sqrt(rng()) * w * 0.5, ox = Math.cos(a) * r, oy = Math.sin(a) * r, ph = rng() * 9; x.lineWidth = w * (0.18 + rng() * 0.16); x.globalAlpha = 0.35 + rng() * 0.45; x.setLineDash([3 + rng() * 14, 0.4 + rng() * 1.8]); x.beginPath();
        for (let i = 0; i <= n; i++) { const q = f(i / n); x.lineTo(q[0] + ox + Math.sin(i * 0.31 + ph) * 0.7, q[1] + oy + Math.cos(i * 0.27 + ph) * 0.7); } x.stroke();
      }
      x.globalAlpha = 1; x.setLineDash([]);
    };
    const circ = (cx, cy, r) => (t) => [cx + Math.sin(t * 6.6) * r * (1 + 0.03 * Math.sin(t * 17)), cy + Math.cos(t * 6.6) * r * (1 + 0.03 * Math.cos(t * 13))];
    for (let k = 0; k < 4; k++) scr('#4f8a3a', 6, (t) => [8 + t * 304, 226 + k * 7 + Math.sin(t * 30 + k) * 3]);
    scr('#de5a20', 7, (t) => [12 + t * 150, 208 - t * 5 + Math.sin(t * 5) * 2]); scr('#de5a20', 7, circ(162, 140, 63), 90); scr('#de5a20', 7, (t) => [160 + t * 148, 203 + Math.sin(t * 6) * 2.4]);
    for (let r = 4; r < 19; r += 4) scr('#e6b32c', 6, circ(278, 42, r));
    for (let k = 0; k < 9; k++) { const a = k * 0.698; scr('#e6b32c', 3.4, (t) => [278 + Math.cos(a) * (24 + t * 15), 42 + Math.sin(a) * (24 + t * 15)], 8); }
    for (let k = 0; k < 4; k++) scr('#2f58a6', 5.5, (t) => [36 + t * 46, 189 - k * 5 - Math.sin(t * 3.14) * (k > 1 ? 9 : 2)], 20);
    for (const w of [47, 73]) scr('#26201f', 4.6, circ(w, 195, 5), 20);
    scr('#c4392c', 3.6, (t) => [96 - t * 60, 170 + Math.sin(t * 20) * 3], 20);
    const L = (pts) => { for (let i = 0; i < pts.length - 1; i++) scr('#a8342a', 3.4, (t) => [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t], 8); };
    // F A S T !, printed by a careful hand
    L([[24, 56], [23, 28], [41, 27]]); L([[24, 41], [36, 41]]); L([[47, 57], [56, 28], [66, 56]]); L([[51, 46], [61, 46]]);
    scr('#a8342a', 3.4, (t) => [82 - Math.sin(t * 6.1 + 0.6) * 7, 29 + t * 27], 24); L([[96, 28], [115, 27]]); L([[105, 28], [106, 56]]); L([[124, 27], [123, 46]]); L([[123, 55], [123.4, 56]]); L([[133, 26], [131, 46]]); L([[131, 55], [131.4, 56]]);
    speck(x, 0, 0, 320, 256, 700, 0.10, rng); x.restore();
  };

  HW.prints = {
    // the damask, as an amount of ink: 53 x 64 cm, half-dropped by the material
    wallpaper() {
      const T = window.THREE, N = 512, c = HW.tex.canvas(N, N), x = c.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = 'round';
      const leaf = (px, py, a, l, w, bend) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.9 + bend, l, bend); x.bezierCurveTo(l * 0.7, w * 0.5 + bend, l * 0.3, w * 0.7, 0, 0); x.fill(); x.globalCompositeOperation = 'destination-out'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(l * 0.12, 0); x.quadraticCurveTo(l * 0.5, -w * 0.1 + bend * 0.2, l * 0.85, bend * 0.8); x.stroke(); x.globalCompositeOperation = 'source-over'; x.restore(); };
      const motif = (cx, cy) => { for (const s of [-1, 1]) {
        x.save(); x.translate(cx, cy); x.scale(s, 1);
        leaf(2, 96, -1.05, 74, 17, -16); leaf(2, 78, -0.52, 84, 17, -22); leaf(3, 44, -0.80, 74, 15, -20); leaf(4, 14, -1.02, 66, 13, -18); leaf(2, -30, -1.25, 58, 11, -12); leaf(3, 104, 0.25, 52, 12, 14);
        x.beginPath(); x.moveTo(0, -46); x.bezierCurveTo(26, -22, 30, 14, 0, 40); x.fill();
        x.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 4; k++) { x.lineWidth = 2; x.beginPath(); x.moveTo(0, -24 + k * 15); x.quadraticCurveTo(9, -20 + k * 15, 14 - k, -32 + k * 14); x.stroke(); } x.globalCompositeOperation = 'source-over';
        // the ogee that ties one motif to the next
        x.lineWidth = 5; x.beginPath(); x.moveTo(0, -128); x.bezierCurveTo(18, -96, 122, -58, 128, 0); x.bezierCurveTo(122, 58, 18, 96, 0, 128); x.stroke(); x.lineWidth = 1.6; x.beginPath(); x.moveTo(0, -114); x.bezierCurveTo(20, -88, 110, -50, 116, 0); x.bezierCurveTo(110, 50, 20, 88, 0, 114); x.stroke();
        for (let k = 1; k < 8; k++) { const t = k / 8, bx = 3 * (1 - t) * (1 - t) * t * 18 + 3 * (1 - t) * t * t * 122 + t * t * t * 128; x.beginPath(); x.arc(bx + 6, -128 * (1 - t) * (1 - t) * (1 - t) - 3 * (1 - t) * (1 - t) * t * 96 - 3 * (1 - t) * t * t * 58, 2.6, 0, 7); x.fill(); }
        x.restore();
      } };
      for (const a of [0, 256, 512]) for (const b of [0, 256, 512]) motif(a, b);
      for (const a of [128, 384]) for (const b of [128, 384]) motif(a, b);
      return HW.surf.tune(new T.CanvasTexture(c));
    },

    // thirty spines, 80 x 320 each, fifteen across and two down; the last column is page edges.
    // the bottom 24 rows of a spine are plain binding, for its boards
    spines() {
      const c = HW.tex.canvas(1280, 640), x = c.getContext('2d'), rng = HW.rng(19), W = 80, H = 320;
      const INK = ['#5a2a24', '#27394a', '#3d4a34', '#7a6238', '#6e3a2a', '#2b2830', '#8d7c58', '#3c5258', '#a08a5c', '#4b3a48', '#22403e', '#82492c', '#b9a980', '#352f26', '#63303a', '#46586a', '#9a3a26', '#c9b98e', '#2f4b6a', '#6a6f52', '#b06c30', '#cfc4a6', '#40302a', '#54707a', '#8a2f2a', '#ddd2b4', '#5d5a40', '#a85c3c', '#203248', '#747c74'];
      const TT = [['THE SLOW LANE', 'HOLLIS'], ['TORQUE AND TEA', 'PENN'], ['Room Temperature', 'Okafor'], ['GRAVITY', 'LIND'], ['Mild Peril', 'M. Dace'], ['WORLD ATLAS', '1986'], ['ORANGE ROADS', 'Vol. II'], ['Loops', 'E. Marsh'], ['KNOTS & SPLICES', ''], ['HOME REPAIR', 'ILLUSTRATED'], ['Garden Birds', 'Finch'], ['Tepid Tales', 'anon.'], ['ENCYCLOPEDIA', 'A - C'], ['MOTORS', 'and how to mend them'], ['The Lost Wheel', 'Brandt'], ['CARPETS', 'of the World'], ['BREAD', ''], ['Winter Harbour', 'Sorley'], ['HOUSE PLANTS', 'A to Z'], ['A HISTORY OF GLUE', 'Pask'], ['ENCYCLOPEDIA', 'D - G'], ['Paper Moon', 'V. Hart'], ['SMALL ENGINES', '3rd ed.'], ['THE LAST GARAGE', 'Quill'], ['ENCYCLOPEDIA', 'H - L'], ['Summer, Mostly', 'A. Bell'], ['ROAD ATLAS', '1998'], ['Chess for Two', ''], ['ENCYCLOPEDIA', 'M - R'], ['The Long Way Home', 'Ito']];
      for (let k = 0; k < 30; k++) {
        const X = (k % 15) * W, Y = k < 15 ? 0 : H, enc = TT[k][0] === 'ENCYCLOPEDIA', kind = enc ? 0 : [1, 2, 3][(k * 7 + (k >> 2)) % 3], col = enc ? '#4a241c' : INK[k], lum = parseInt(col.slice(1, 3), 16) + parseInt(col.slice(3, 5), 16) + parseInt(col.slice(5, 7), 16), pale = lum > 380;
        x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip(); x.translate(X, Y);
        x.fillStyle = col; x.fillRect(0, 0, W, H);
        const foil = pale ? '#3a2a1c' : kind === 1 ? '#c7a55c' : ['#e6d9b6', '#d8b968', '#cfd2c4'][k % 3]; x.fillStyle = foil;
        if (kind === 0) for (const y of [26, 74, 122, 214, 262]) { x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, y + 6, W, 3); x.fillStyle = 'rgba(255,220,170,.16)'; x.fillRect(0, y - 3, W, 5); x.fillStyle = foil; x.fillRect(0, y - 7, W, 1.5); x.fillRect(0, y + 11, W, 1.5); }
        else if (kind === 1) { x.fillRect(0, 22, W, 2); x.fillRect(0, 28, W, 5); x.fillRect(0, 262, W, 5); x.fillRect(0, 270, W, 2); }
        else if (kind === 2) { x.fillStyle = INK[(k * 11 + 4) % 30]; x.fillRect(0, 0, W, 66); x.fillStyle = foil; x.fillRect(0, 66, W, 2); }
        else { x.globalAlpha = 0.92; x.fillStyle = '#e4d8b8'; x.fillRect(8, 40, W - 16, 150); x.globalAlpha = 1; }
        const onLabel = kind === 3; x.fillStyle = onLabel ? '#2c211a' : foil; x.textAlign = 'center'; x.textBaseline = 'middle';
        if (kind === 0) { x.font = '700 9px ' + SERIF; x.fillText('ENCYCLOPEDIA', W / 2, 98, 66); x.font = '700 21px ' + SERIF; x.fillText(TT[k][1], W / 2, 168, 66); }
        else {
          x.save(); x.translate(W / 2, onLabel ? 115 : kind === 2 ? 158 : 140); x.rotate(Math.PI / 2); const cap = TT[k][0] === TT[k][0].toUpperCase(); x.font = (cap ? '700 27px ' : 'italic 700 30px ') + (k % 4 === 1 ? '"Arial Narrow", Arial, sans-serif' : SERIF); x.fillText(TT[k][0], 0, 1, onLabel ? 138 : 172); x.restore();
          x.font = '600 11px ' + SERIF; x.fillStyle = foil; if (TT[k][1]) x.fillText(TT[k][1], W / 2, kind === 1 ? 246 : 252, 68); x.beginPath(); x.arc(W / 2, 280, 6, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(W / 2, 280, 3.4, 0, 7); x.fill();
        }
        if (k % 4 === 2) for (let i = 0; i < 3; i++) { x.fillStyle = 'rgba(244,232,204,.35)'; x.fillRect(16 + rng() * 48, 0, 1 + rng(), H); }     // a paperback's cracked back
        const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(238,220,180,.30)'); g.addColorStop(0.05, 'rgba(238,220,180,.04)'); g.addColorStop(0.88, 'rgba(238,220,180,0)'); g.addColorStop(0.925, 'rgba(238,220,180,.24)'); x.fillStyle = g; x.fillRect(0, 0, W, 296);
        speck(x, 0, 0, W, H, 120, 0.22, rng); x.fillStyle = col; x.fillRect(0, 298, W, 22); x.restore();
      }
      x.fillStyle = '#d3c39c'; x.fillRect(1200, 0, 80, 640); for (let y = 0; y < 640; y += 1.7) { x.fillStyle = `rgba(${rng() < 0.6 ? '104,80,46' : '255,248,226'},${0.08 + rng() * 0.36})`; x.fillRect(1200, y, 80, 0.9); }
      return HW.tex.three(c);
    },

    // three posters, 464 x 670 each, and a strip of small fronts under them. rects are pixels
    P: { size: [1536, 1024], poster: (k) => [k * 464, 0, 464, 670], radio: [0, 680, 640, 344], globe: [648, 684, 512, 256], snapA: [1172, 684, 170, 230], snapB: [1350, 684, 180, 130], clock: [1394, 820, 140, 140] },
    uv(P, r, pad = 1) { const [W, H] = P.size; return [(r[0] + pad) / W, 1 - (r[1] + r[3] - pad) / H, (r[0] + r[2] - pad) / W, 1 - (r[1] + pad) / H]; },
    posters() {
      const c = HW.tex.canvas(1536, 1024), x = c.getContext('2d'), rng = HW.rng(3), P = HW.prints.P;
      const S = [
        { sky: ['#1d3340', '#b95a2e', '#e3aa58'], t: ['LUKEWARM', '500'], sub: 'FIVE HUNDRED INCHES OF MODERATE SPEED', car: '#a92f1e' },
        { sky: ['#ddcb9d', '#d3b277', '#b57d42'], t: ['TEPID', 'GRAND PRIX'], sub: 'LIVING ROOM CIRCUIT  *  MAY 1999', car: '#234b48' },
        { sky: ['#54201e', '#8f362b', '#c96a3a'], t: ['CRISS CROSS', 'CALAMITY'], sub: 'FOUR WAYS IN  *  NO WAY OUT', car: '#d8ab42' },
      ];
      S.forEach((p, k) => {
        const W = 512, H = 740; x.save(); x.translate(k * 464, 0); x.scale(464 / 512, 670 / 740); x.beginPath(); x.rect(0, 0, W, H); x.clip();
        const g = x.createLinearGradient(0, 0, 0, H * 0.75); p.sky.forEach((s, i) => g.addColorStop(i / 2, s)); x.fillStyle = g; x.fillRect(0, 0, W, H);
        const sx = [350, 256, 180][k], sy = [330, 330, 300][k];
        x.globalAlpha = 0.16; x.fillStyle = k === 1 ? '#7a3a1c' : '#ffe6b0';
        for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * 900, sy + Math.sin(a) * 900); x.lineTo(sx + Math.cos(a + 0.14) * 900, sy + Math.sin(a + 0.14) * 900); x.fill(); }
        x.globalAlpha = 1; x.fillStyle = k === 1 ? '#ab3f22' : '#f3d598'; x.beginPath(); x.arc(sx, sy, 105, 0, 7); x.fill();
        // a halftone fall of shade across the sun and the far hills
        x.fillStyle = k === 1 ? 'rgba(94,30,16,.5)' : 'rgba(196,110,52,.5)'; for (let i = 0; i < 26; i++) for (let j = 0; j < 26; j++) { const a = sx - 104 + i * 8 + (j % 2) * 4, b = sy - 104 + j * 8, r = 3.4 * Math.max(0, (b - sy + 60) / 170); if (r > 0.3 && Math.hypot(a - sx, b - sy) < 101) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } }
        x.fillStyle = ['#7c3b28', '#8d5f37', '#6d2622'][k]; x.beginPath(); x.moveTo(0, 520); for (let i = 0; i <= 16; i++) x.lineTo(i * 32, 486 + Math.sin(i * 1.3 + k) * 22 + Math.sin(i * 2.9) * 9); x.lineTo(512, 740); x.lineTo(0, 740); x.fill();
        const road = () => { x.beginPath(); if (k === 1) { x.moveTo(-40, 600); x.bezierCurveTo(200, 560, 330, 520, 330, 380); x.arc(250, 370, 100, 0.1, -Math.PI * 1.45, true); x.bezierCurveTo(200, 560, 380, 590, 580, 560); } else { x.moveTo(-40, 640); x.bezierCurveTo(140, 600, 240, 540, 580, k ? 470 : 500); } };
        x.lineJoin = 'round'; road(); x.strokeStyle = '#8a3212'; x.lineWidth = 40; x.stroke(); road(); x.strokeStyle = '#d0551f'; x.lineWidth = 32; x.stroke(); road(); x.strokeStyle = 'rgba(255,206,150,0.55)'; x.lineWidth = 3; x.stroke();
        x.fillStyle = '#1c1615'; x.beginPath(); x.moveTo(0, 640); x.quadraticCurveTo(260, 560, 512, 610); x.lineTo(512, 740); x.lineTo(0, 740); x.fill();
        x.save(); x.translate(250, k === 1 ? 590 : 575); x.rotate(k === 1 ? -0.03 : -0.16); x.fillStyle = 'rgba(20,10,8,.45)'; x.beginPath(); x.ellipse(6, 4, 190, 12, 0, 0, 7); x.fill(); HW.drawCar(x, 0, 0, 3.5, p.car); x.restore();
        x.textAlign = 'center'; x.fillStyle = k === 1 ? '#5c241a' : '#f0dfb8'; x.font = '900 96px ' + FONT;
        const five = p.t[1].length < 5; x.fillText(p.t[0], 256, 112, 440); x.font = `900 ${five ? 170 : 84}px ${FONT}`; x.fillText(p.t[1], five ? 176 : 256, five ? 260 : 196, 440);
        x.fillStyle = '#dcc794'; x.font = '700 20px ' + SERIF; x.fillText(p.sub, 256, 700, 440);
        x.strokeStyle = '#e6d9b8'; x.lineWidth = 34; x.strokeRect(5, 5, W - 10, H - 10); speck(x, 0, 0, W, H, 800, 0.16, rng); x.restore();
      });
      // the radio: grilles, a dial, a cassette door
      const [rx, ry, rw, rh] = P.radio; x.save(); x.translate(rx, ry); x.beginPath(); x.rect(0, 0, rw, rh); x.clip(); x.fillStyle = '#24262a'; x.fillRect(0, 0, rw, rh); x.fillStyle = '#33363b'; x.fillRect(10, 10, rw - 20, 76);
      x.fillStyle = '#c8b98a'; x.fillRect(30, 24, 420, 34); x.fillStyle = '#2a211a'; x.font = '700 13px Arial, sans-serif'; [88, 92, 96, 100, 104, 108].forEach((f, i) => { x.fillText(f, 60 + i * 64, 40); }); for (let i = 0; i < 80; i++) x.fillRect(40 + i * 5, 46, 1, i % 5 ? 4 : 8); x.fillStyle = '#d23b1e'; x.fillRect(262, 22, 3, 38);
      for (let i = 0; i < 4; i++) { x.fillStyle = '#8c9094'; x.fillRect(474 + i * 38, 26, 28, 30); x.fillStyle = '#5a5e62'; x.fillRect(474 + i * 38, 50, 28, 6); } x.fillStyle = '#9ea2a5'; x.font = '700 15px Arial, sans-serif'; x.fillText('AMBLE  SR-40   STEREO', 34, 78);
      for (const a of [128, 512]) { x.fillStyle = '#0e0f11'; x.beginPath(); x.arc(a, 214, 112, 0, 7); x.fill(); x.fillStyle = '#4a4e53'; for (let r = 0; r < 14; r++) for (let q = 0; q < Math.max(1, r * 6); q++) { const an = q / Math.max(1, r * 6) * 6.283; x.beginPath(); x.arc(a + Math.cos(an) * r * 7.6, 214 + Math.sin(an) * r * 7.6, 2, 0, 7); x.fill(); } x.strokeStyle = '#7d8186'; x.lineWidth = 7; x.beginPath(); x.arc(a, 214, 110, 0, 7); x.stroke(); x.fillStyle = '#6f7378'; x.beginPath(); x.arc(a, 214, 20, 0, 7); x.fill(); }
      x.fillStyle = '#3f4349'; x.fillRect(250, 112, 140, 206); x.fillStyle = '#15171a'; x.fillRect(262, 124, 116, 104); x.fillStyle = '#d9cba6'; x.fillRect(272, 140, 96, 34); x.fillStyle = '#c4532a'; x.fillRect(272, 140, 96, 7); x.fillStyle = '#e8e4da'; for (const a of [298, 342]) { x.beginPath(); x.arc(a, 196, 11, 0, 7); x.fill(); } for (let i = 0; i < 5; i++) { x.fillStyle = '#92969a'; x.fillRect(256 + i * 26, 244, 23, 26); } x.restore();
      if (HW.scans.canvas) { const [gx, gy, gw, gh] = P.globe; x.drawImage(HW.scans.canvas('globe', gw, gh), gx, gy); }
      // two snapshots of the garden and a small clock
      const pic = HW.scans.canvas('garden', 512, 444); for (const [r, sx, sy, sw, sh] of [[P.snapA, 40, 150, 200, 270], [P.snapB, 250, 170, 240, 174]]) { x.fillStyle = '#ece3cd'; x.fillRect(...r); x.drawImage(pic, sx, sy, sw, sh, r[0] + 12, r[1] + 12, r[2] - 24, r[3] - 24); x.fillStyle = 'rgba(60,30,20,.16)'; x.fillRect(r[0] + 12, r[1] + 12, r[2] - 24, r[3] - 24); }
      { const r = P.snapA; for (const [a, h, col] of [[66, 74, '#8b3a2a'], [100, 54, '#33526e']]) { x.fillStyle = '#5a3a2a'; x.beginPath(); x.arc(r[0] + a, r[1] + 206 - h, 10, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.ellipse(r[0] + a, r[1] + 214 - h * 0.45, 14, h * 0.42, 0, 0, 7); x.fill(); } }
      const [ax, ay, aw] = P.clock; x.save(); x.translate(ax + aw / 2, ay + aw / 2); x.fillStyle = '#e4d8bb'; x.fillRect(-aw / 2, -aw / 2, aw, aw); x.fillStyle = '#2a211a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 15px ' + SERIF; for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; x.fillText(i, Math.sin(a) * 50, -Math.cos(a) * 50); } for (const [a, l, w] of [[5.55, 28, 5], [2.4, 42, 3]]) { x.save(); x.rotate(a); x.fillRect(-w / 2, -l, w, l + 6); x.restore(); } x.restore();
      return HW.tex.three(c);
    },

    // the floor toys' paper, card and ink. Transparent where only ink lies (the blocks, the robot)
    TOY: { size: [1024, 512], drawing: [0, 0, 448, 352], leaflet: [452, 0, 256, 330], juice: [712, 0, 160, 352], cell: [876, 0, 146, 150], sleeve: [876, 154, 146, 60], chest: [876, 218, 146, 130], flute: [0, 356, 448, 24], block: (k) => [k * 128, 384, 128, 128] },
    toys() {
      const c = HW.tex.canvas(1024, 512), x = c.getContext('2d'), rng = HW.rng(9), A = HW.prints.TOY, rect = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
      HW.crayonLoop(x, 0, 0, 448, 352);
      { const [a, b, w, h] = A.leaflet; rect(a, b, w, h, '#e2d9c0'); rect(a + 10, b + 10, w - 20, 44, '#b73d22'); x.textAlign = 'center'; x.fillStyle = '#f6e8c6'; x.font = '900 25px ' + FONT; x.fillText('INSTRUCTIONS', a + w / 2, b + 41, 210);
        for (let k = 0; k < 4; k++) { const p = a + 66 + (k % 2) * 124, q = b + 116 + (k >> 1) * 92; x.strokeStyle = '#3f4a52'; x.lineWidth = 1.5; x.strokeRect(p - 54, q - 46, 108, 82); x.lineWidth = 4; x.strokeStyle = '#c95a28'; x.beginPath(); if (k % 3) x.arc(p + 6, q - 6, 25, 0.5, 6.7); else { x.moveTo(p - 40, q + 18); x.quadraticCurveTo(p, q + 16, p + 44, q - 28); } x.stroke(); x.beginPath(); x.moveTo(p - 40, q + 22); x.lineTo(p + 44, q + 22); x.stroke(); x.fillStyle = '#33404a'; x.font = '900 17px ' + FONT; x.fillText(k + 1, p - 42, q - 28); }
        x.fillStyle = 'rgba(50,46,40,.6)'; for (let i = 0; i < 9; i++) x.fillRect(a + 14, b + 262 + i * 6.6, i % 4 === 3 ? 130 : 226, 2.2); speck(x, a, b, w, h, 400, 0.12, rng); }
      { const [a, b, w, h] = A.juice; const g = x.createLinearGradient(0, b, 0, b + h); g.addColorStop(0, '#2a6038'); g.addColorStop(0.55, '#35713f'); g.addColorStop(1, '#234f30'); x.fillStyle = g; x.fillRect(a, b, w, h); x.fillStyle = '#c96f2a'; x.beginPath(); x.moveTo(a, b + 260); x.bezierCurveTo(a + 50, b + 222, a + 90, b + 290, a + w, b + 244); x.lineTo(a + w, b + h); x.lineTo(a, b + h); x.fill();
        const o = x.createRadialGradient(a + 66, b + 196, 6, a + 80, b + 214, 60); o.addColorStop(0, '#f2b45c'); o.addColorStop(0.7, '#df8428'); o.addColorStop(1, '#b85c18'); x.fillStyle = o; x.beginPath(); x.arc(a + 80, b + 212, 54, 0, 7); x.fill(); x.fillStyle = 'rgba(120,56,10,.35)'; for (let i = 0; i < 90; i++) { const an = rng() * 6.28, r = Math.sqrt(rng()) * 50; x.fillRect(a + 80 + Math.cos(an) * r, b + 212 + Math.sin(an) * r, 1.6, 1.6); } x.fillStyle = '#3f7a35'; x.beginPath(); x.ellipse(a + 100, b + 156, 24, 9, -0.5, 0, 7); x.fill();
        x.textAlign = 'center'; x.fillStyle = '#f2e6c8'; x.font = '900 52px ' + FONT; x.fillText('TEPID', a + 80, b + 76, 140); x.font = '900 25px ' + FONT; x.fillText('ORANGE', a + 80, b + 108, 130); x.font = '700 11px Arial, sans-serif'; x.fillText('JUICE DRINK  8%', a + 80, b + 130, 130); x.fillText('250 ml', a + 124, b + h - 12); }
      { const [a, b, w, h] = A.cell; rect(a, b, w, h, '#191614'); rect(a, b, w, 44, '#a9682c'); rect(a, b + 42, w, 4, '#d9c28c'); x.fillStyle = '#e2cd98'; x.font = '900 32px ' + FONT; x.fillText('MEH-CELL', a + 73, b + 88, 134); x.font = '700 14px Arial, sans-serif'; x.fillText('HEAVY-ISH DUTY', a + 73, b + 110, 130); x.font = '900 18px ' + FONT; x.fillText('D  1.5 V   +', a + 73, b + 136, 120); }
      { const [a, b, w, h] = A.sleeve; rect(a, b, w, h, '#f4efe4'); rect(a, b + 5, w, 5, '#1d1b1a'); rect(a, b + h - 10, w, 5, '#1d1b1a'); x.strokeStyle = '#1d1b1a'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= w; i += 2) x.lineTo(a + i, b + 15 + Math.sin(i * 0.26) * 2.4); x.stroke(); x.fillStyle = '#1d1b1a'; x.font = '900 20px ' + FONT; x.fillText('WARM WAX', a + 73, b + 41, 124); }
      { const [a, b, w, h] = A.chest; rect(a, b, w, h, '#cbb98a'); x.strokeStyle = '#2b2520'; x.lineWidth = 3; x.strokeRect(a + 4, b + 4, w - 8, h - 8); for (const [p, q, r, an] of [[40, 40, 24, 0.7], [104, 40, 24, 2.4]]) { x.fillStyle = '#efe5c8'; x.beginPath(); x.arc(a + p, b + q, r, 0, 7); x.fill(); x.stroke(); x.lineWidth = 1.4; for (let i = 0; i < 9; i++) { const t = 2.6 + i * 0.52; x.beginPath(); x.moveTo(a + p + Math.cos(t) * r * 0.72, b + q + Math.sin(t) * r * 0.72); x.lineTo(a + p + Math.cos(t) * r * 0.9, b + q + Math.sin(t) * r * 0.9); x.stroke(); } x.strokeStyle = '#a8301f'; x.lineWidth = 3; x.beginPath(); x.moveTo(a + p, b + q); x.lineTo(a + p - Math.cos(an) * 17, b + q - Math.sin(an) * 17); x.stroke(); x.strokeStyle = '#2b2520'; }
        for (let i = 0; i < 5; i++) { x.fillStyle = ['#a8301f', '#d9a02a', '#2c5790', '#3f7a35', '#e8dcc0'][i]; x.beginPath(); x.arc(a + 21 + i * 26, b + 84, 8, 0, 7); x.fill(); x.lineWidth = 1.6; x.stroke(); } x.fillStyle = '#2b2520'; x.font = '900 17px ' + FONT; x.fillText('MODEL 98.6', a + 73, b + 117, 124); }
      { const [a, b, w, h] = A.flute; rect(a, b, w, h, '#a57c4c'); x.strokeStyle = '#6b4722'; x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= w; i += 2) x.lineTo(a + i, b + h / 2 + Math.sin(i * 0.28) * 7); x.stroke(); rect(a, b, w, 3, '#c49a64'); rect(a, b + h - 3, w, 3, '#c49a64'); }
      'LUKEWARM'.split('').forEach((t, k) => { const [a, b] = A.block(k), col = ['#a5301f', '#2a4f78', '#3d6a36', '#ad7a20'][k % 4]; x.fillStyle = x.strokeStyle = col; x.lineWidth = 8; x.beginPath(); x.roundRect(a + 9, b + 9, 110, 110, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.roundRect(a + 18, b + 18, 92, 92, 4); x.stroke(); x.font = '900 80px ' + (k % 2 ? 'Georgia, serif' : FONT); x.textAlign = 'center'; x.fillText(t, a + 64, b + 93, 84); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(0,0,0,${rng()})`; const s = rng() * 2.6; x.fillRect(a + rng() * 128, b + rng() * 128, s * (1 + rng() * 3), s); } x.globalCompositeOperation = 'source-over'; });
      return HW.tex.three(c);
    },

    // under the kitchen chair and table: the maker's paper label, and two pencilled marks on clear
    TAG: { size: [512, 256], label: [0, 0, 352, 256], four: [356, 4, 150, 120], top: [356, 132, 150, 120] },
    tag() {
      const c = HW.tex.canvas(512, 256), x = c.getContext('2d'), rng = HW.rng(31), t = (s, y, f, w = 316) => { x.font = f; x.fillText(s, 176, y, w); };
      x.fillStyle = '#c9b182'; x.fillRect(0, 0, 352, 256); x.strokeStyle = x.fillStyle = '#4a2418'; x.lineWidth = 5; x.strokeRect(12, 12, 328, 232); x.lineWidth = 1.5; x.strokeRect(20, 20, 312, 216);
      x.textAlign = 'center'; t('HALFHEART & SONS', 62, '900 29px ' + SERIF); t('MAKERS OF ADEQUATE KITCHEN CHAIRS', 86, '700 14px Arial, sans-serif'); x.fillRect(56, 98, 240, 3);
      t('MODEL 98.6', 138, '900 34px ' + FONT); t('DO NOT STAND ON SEAT', 168, '700 18px Arial, sans-serif'); t('INSPECTED BY', 206, '700 12px Arial, sans-serif', 90);
      x.save(); x.translate(262, 206); x.rotate(-0.16); x.strokeStyle = x.fillStyle = 'rgba(40,56,120,.8)'; x.lineWidth = 3; x.beginPath(); x.ellipse(0, 0, 32, 20, 0, 0, 7); x.stroke(); x.font = '900 24px ' + FONT; x.fillText('7', 0, 9); x.restore();
      x.fillStyle = 'rgba(96,62,24,.16)'; for (const [a, b, r] of [[20, 250, 90], [340, 20, 70], [120, 120, 46]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } speck(x, 0, 0, 352, 256, 900, 0.16, rng);
      x.globalCompositeOperation = 'destination-out'; for (const [a, b, r] of [[352, 256, 26], [0, 0, 9], [352, 0, 7], [150, 258, 8], [-3, 160, 9]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); } x.globalCompositeOperation = 'source-over';
      x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#2f2a28'; x.lineWidth = 6; const line = (...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
      line([400, 18], [378, 70], [440, 64]); line([428, 28], [416, 112]); x.beginPath(); x.ellipse(420, 66, 58, 52, 0.2, 0.4, 6.4); x.stroke();
      line([366, 160], [410, 152]); line([388, 156], [392, 206]); x.beginPath(); x.ellipse(434, 182, 15, 22, 0.1, 0, 6.4); x.stroke(); line([466, 208], [462, 156]); x.beginPath(); x.arc(472, 170, 15, -1.6, 1.7); x.stroke(); line([370, 234], [488, 222]);
      return HW.tex.three(c);
    },

    // the fridge gallery: the drawing again, a shopping list, a snapshot. 512 x 256
    fridge() {
      const c = HW.tex.canvas(512, 256), x = c.getContext('2d'); HW.crayonLoop(x, 0, 0, 320, 256);
      x.fillStyle = '#e2cc80'; x.fillRect(320, 0, 96, 256); x.strokeStyle = 'rgba(60,80,140,.35)'; x.lineWidth = 1; for (let i = 1; i < 12; i++) { x.beginPath(); x.moveTo(320, i * 21); x.lineTo(416, i * 21); x.stroke(); }
      x.fillStyle = '#33405e'; x.font = 'italic 600 21px "Segoe Print", "Bradley Hand", Georgia, cursive'; ['milk', 'D cells', 'tape', 'juice', 'D cells!!'].forEach((t, k) => x.fillText(t, 330, 40 + k * 42, 80));
      x.fillStyle = '#ece3cd'; x.fillRect(416, 0, 96, 256); if (HW.scans.canvas) x.drawImage(HW.scans.canvas('garden', 512, 444), 150, 120, 200, 300, 424, 8, 80, 240);
      return HW.tex.three(c);
    },
  };
})(window.HW);
