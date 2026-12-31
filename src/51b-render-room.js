// 51b-render-room.js - the room around a set that asks for one (set.room). 'living': panelled and
// papered walls, a bookcase with real spines, race posters, a sofa, a glowing lamp and a low
// window. 'kitchen': units, worktop, tiles, a fridge with a child's drawing on it. Everything
// here is seen from the floor and usually a little out of focus, so it is built for silhouette
// and rich mid-dark colour, calmer than the track. Drawn only: no car can reach it. Placed from
// the set's bounds, so the walls always stand clear of the track and its furniture.
// HW.propKit (also used by 51c) collects coloured parts and merges them per material.
(function (HW) {
  const FONT = '"Arial Black", Impact, "Helvetica Neue", Arial, sans-serif';

  // ---- the part kit: vertex-coloured geometry in, one mesh per material out ----
  function kit(rng) {
    const T = window.THREE, X = window.THREEX, bins = {}, V = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
    const base = new T.Matrix4();
    const K = {
      base,                                                       // parent transform for the next parts
      at(x, y, z, ry = 0, s = 1) { base.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s)); return K; },
      add(geo, x, y, z, col, o = {}) {
        let g = geo.index ? geo.toNonIndexed() : geo;
        M.compose(V.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), new T.Vector3(o.sx || 1, o.sy || 1, o.sz || 1));
        g.applyMatrix4(M).applyMatrix4(base);
        const n = g.attributes.position.count, bin = o.bin || 'matte';
        if (!o.tex) g.deleteAttribute('uv');
        const c = new T.Color(col), a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
        g.setAttribute('color', new T.BufferAttribute(a, 3));
        (bins[bin] = bins[bin] || []).push(g);
        return K;
      },
      box(w, h, d, x, y, z, col, o = {}) {
        const r = o.r == null ? Math.min(0.5, w / 5, h / 5, d / 5) : Math.min(o.r, w / 2.01, h / 2.01, d / 2.01);
        return K.add(r > 0.02 ? new X.RoundedBoxGeometry(w, h, d, o.seg || 2, r) : new T.BoxGeometry(w, h, d), x, y, z, col, o);
      },
      cyl(r0, r1, h, x, y, z, col, o = {}) { return K.add(new T.CylinderGeometry(r0, r1, h, o.n || 24, 1, !!o.open), x, y, z, col, o); },
      ball(r, x, y, z, col, o = {}) { return K.add(new T.SphereGeometry(r, 24, 16), x, y, z, col, o); },
      // a tapered tube through points [x,y,z,r]: necks, tails, cables, straws
      limb(pts, col, o = {}) {
        const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), S = o.steps || 20, R = 14;
        const g = new T.TubeGeometry(curve, S, 1, R, false), p = g.attributes.position, c = new T.Vector3();
        for (let i = 0; i <= S; i++) {
          const f = (i / S) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), r = pts[k][3] + (pts[k + 1][3] - pts[k][3]) * (f - k);
          curve.getPointAt(i / S, c);
          for (let j = 0; j <= R; j++) { const n = i * (R + 1) + j; p.setXYZ(n, c.x + (p.getX(n) - c.x) * r, c.y + (p.getY(n) - c.y) * r, c.z + (p.getZ(n) - c.z) * r); }
        }
        g.computeVertexNormals();
        return K.add(g, 0, 0, 0, col, o);
      },
      // a printed panel: uv rect [u0,v0,u1,v1] of a canvas atlas, v up; flip for mirrored rooms
      print(w, h, rect, x, y, z, o = {}) {
        const g = new T.PlaneGeometry(w, h, o.seg || 1, 1), u = g.attributes.uv;
        for (let i = 0; i < u.count; i++) { const f = o.flip ? 1 - u.getX(i) : u.getX(i); u.setXY(i, rect[0] + (rect[2] - rect[0]) * f, rect[1] + (rect[3] - rect[1]) * u.getY(i)); }
        if (o.curl) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getX(i) / w; p.setZ(i, p.getZ(i) + o.curl * t * t * 4); } g.computeVertexNormals(); }
        return K.add(g, x, y, z, 0xffffff, Object.assign({ tex: true, bin: 'print' }, o));
      },
      // soft contact shade on the floor: sells the weight of anything the sun shadow misses
      shade(w, d, x, y, z, o = {}) { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); return K.add(g, x, y, z, 0x000000, Object.assign({ tex: true, bin: 'shade' }, o)); },
      finish(group, mats, cast = true) {
        const std = {
          matte: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }),
          gloss: () => new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.22 }),
          metal: () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.95 }),
          shade: () => new T.MeshBasicMaterial({ map: shadeTex(cast ? 7 : 16), transparent: true, depthWrite: false, opacity: cast ? 0.85 : 0.55, polygonOffset: !cast, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        };
        for (const k in bins) {
          const m = new T.Mesh(X.mergeGeometries(bins[k]), (mats && mats[k]) || std[k]());
          m.name = 'kit-' + k; m.castShadow = cast && k !== 'shade' && k !== 'glow'; m.receiveShadow = k !== 'glow' && k !== 'shade';
          if (k === 'shade') m.renderOrder = 1;
          group.add(m);
        }
      },
    };
    return K;
  }
  // fade = how much of the 64 px edge is falloff: wide under furniture, tight under a small toy
  const shadeMap = {};
  function shadeTex(fade) {
    if (shadeMap[fade]) return shadeMap[fade];
    const c = HW.tex.canvas(64, 64), x = c.getContext('2d'), img = x.createImageData(64, 64);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) {
      const a = Math.min(1, Math.min(i, 63 - i) / fade), b = Math.min(1, Math.min(j, 63 - j) / fade), s = (t) => t * t * (3 - 2 * t);
      img.data[(j * 64 + i) * 4 + 3] = 255 * s(a) * s(b);
    }
    x.putImageData(img, 0, 0);
    return (shadeMap[fade] = HW.tex.three(c));
  }
  HW.propKit = kit;

  // ---- painted surfaces ----
  // one wall bay, 240 cm wide and the full 250 cm tall: paper or plaster above, panelling below
  function wallTexture(rng, kind) {
    const S = 1024, c = HW.tex.canvas(S, S), x = c.getContext('2d'), liv = kind !== 'kitchen', cm = S / 250, px = S / 240;
    x.fillStyle = liv ? '#55675d' : '#a58f6c'; x.fillRect(0, 0, S, S);
    if (liv) {                                                    // striped paper with a small sprig
      for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? 'rgba(20,34,30,0.20)' : 'rgba(210,205,160,0.035)'; x.fillRect(k * 64, 0, 64, S); }
      for (let r = 0; r < 14; r++) for (let k = 0; k < 8; k++) {
        const cx = k * 128 + 32 + (r % 2 ? 64 : 0), cy = r * 54 + 20;
        x.fillStyle = 'rgba(206,186,122,0.30)';
        for (let p = 0; p < 6; p++) { const a = p * Math.PI / 3; x.beginPath(); x.ellipse(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 6, 2.6, a, 0, 7); x.fill(); }
        x.fillRect(cx - 0.8, cy + 10, 1.6, 14);
      }
    }
    for (let k = 0; k < 260; k++) { x.fillStyle = k % 2 ? 'rgba(255,230,180,0.018)' : 'rgba(20,14,8,0.022)'; x.beginPath(); x.arc(rng() * S, rng() * S, 20 + rng() * 90, 0, 7); x.fill(); }
    const top = S - 84 * cm;
    x.fillStyle = liv ? '#a3906f' : '#6f7f70'; x.fillRect(0, top, S, S - top);
    const line = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    line(0, top, S, 3, 'rgba(255,240,205,0.55)'); line(0, top + 14, S, 5, 'rgba(30,18,6,0.45)'); line(0, top - 7, S, 7, 'rgba(12,10,6,0.28)');
    if (liv) for (let k = 0; k < 4; k++) {                        // raised panels, lit from the upper left
      const a = k * 60 * px + 6 * px, w = 48 * px, b = top + 40, h = S - b - 62;
      line(a, b, w, 4, 'rgba(30,18,6,0.5)'); line(a, b, 4, h, 'rgba(30,18,6,0.4)'); line(a, b + h, w, 4, 'rgba(255,240,205,0.5)'); line(a + w, b, 4, h + 4, 'rgba(255,240,205,0.4)');
      line(a + 18, b + 18, w - 36, h - 36, 'rgba(255,236,196,0.10)'); line(a + 18, b + 18, w - 36, 3, 'rgba(255,240,205,0.4)'); line(a + 18, b + h - 21, w - 36, 3, 'rgba(30,18,6,0.35)');
    } else for (let k = 0; k < 24; k++) { line(k * S / 24, top + 20, 3, S, 'rgba(10,16,12,0.42)'); line(k * S / 24 + 3, top + 20, 2, S, 'rgba(230,240,220,0.18)'); }
    const g = x.createLinearGradient(0, S - 130, 0, S); g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, 'rgba(20,10,4,0.38)');
    x.fillStyle = g; x.fillRect(0, S - 130, S, 130);              // grime and shade gathering at the floor
    return c;
  }
  // thirty-two spines in a 1024 x 512 atlas (64 x 256 each): cloth, bands, a printed title
  const CLOTH = ['#5b2622', '#26384a', '#39452f', '#75603a', '#7c3a28', '#26242c', '#8f7c56', '#3d5157', '#a08558', '#4d3c4e', '#1d3a3a', '#8a4b2a', '#c0ad85', '#2e2a22', '#6a2f3a', '#41566b'];
  const TITLES = ['THE SLOW LANE', 'TORQUE & TEA', 'ROOM TEMPERATURE', 'GRAVITY', 'MILD PERIL', 'ATLAS', 'ORANGE ROADS', 'LOOPS', 'KNOTS', 'HOME REPAIR', 'BIRDS', 'TEPID TALES', 'VOLUME IV', 'MOTORS', 'THE LOST WHEEL', 'CARPETS'];
  function spines(rng) {
    const c = HW.tex.canvas(1024, 512), x = c.getContext('2d');
    for (let k = 0; k < 32; k++) {
      const X0 = (k % 16) * 64, Y0 = k < 16 ? 0 : 256, col = CLOTH[(k * 7) % 16], pale = k % 4 === 2, ink = pale ? '#e9dcb8' : (k % 3 ? '#c9a659' : '#d9cba4');
      x.save(); x.beginPath(); x.rect(X0, Y0, 64, 256); x.clip();
      x.fillStyle = col; x.fillRect(X0, Y0, 64, 256);
      for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)'; x.fillRect(X0, Y0 + rng() * 256, 64, 1 + rng() * 3); }
      x.fillStyle = ink;
      if (k % 3 === 0) for (const y of [18, 26, 214, 222]) x.fillRect(X0, Y0 + y, 64, 3);
      else if (k % 3 === 1) { x.fillRect(X0, Y0 + 40, 64, 2); x.fillRect(X0, Y0 + 226, 64, 8); }
      else { x.globalAlpha = 0.9; x.fillRect(X0 + 6, Y0 + 30, 52, 150); x.globalAlpha = 1; x.fillStyle = col; }
      x.translate(X0 + 33, Y0 + 122); x.rotate(Math.PI / 2);
      x.font = `${k % 2 ? '700 25px Georgia, serif' : '900 23px ' + FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(TITLES[(k * 5) % 16], 0, 0, 138);
      x.restore();
      const g = x.createLinearGradient(X0, 0, X0 + 64, 0);        // a rounded back, worn at the head
      g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.35, 'rgba(255,240,210,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      x.fillStyle = g; x.fillRect(X0, Y0, 64, 256);
      x.fillStyle = 'rgba(230,205,160,0.22)'; x.fillRect(X0, Y0, 64, 3); x.fillRect(X0, Y0 + 252, 64, 4);
    }
    return c;
  }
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
  // three posters side by side in a 1536 x 740 atlas
  function posters() {
    const c = HW.tex.canvas(1536, 740), x = c.getContext('2d');
    const P = [
      { sky: ['#1d3340', '#c9622e', '#f0b45a'], t: ['LUKEWARM', '500'], sub: 'FIVE HUNDRED INCHES OF MODERATE SPEED', car: '#b7301c' },
      { sky: ['#e2cf9e', '#d8b777', '#b9803f'], t: ['TEPID', 'GRAND PRIX'], sub: 'LIVING ROOM CIRCUIT  *  MAY 1999', car: '#1f4d4a' },
      { sky: ['#5a1f1c', '#97352a', '#d36b35'], t: ['CRISS CROSS', 'CALAMITY'], sub: 'FOUR WAYS IN  *  NO WAY OUT', car: '#e0b13c' },
    ];
    P.forEach((p, k) => {
      const W = 512, H = 740; x.save(); x.translate(k * W, 0); x.beginPath(); x.rect(0, 0, W, H); x.clip();
      const g = x.createLinearGradient(0, 0, 0, H * 0.75); p.sky.forEach((s, i) => g.addColorStop(i / 2, s)); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const sx = [350, 256, 180][k], sy = [330, 330, 300][k];
      x.fillStyle = k === 1 ? 'rgba(178,58,30,0.92)' : 'rgba(255,221,150,0.92)'; x.beginPath(); x.arc(sx, sy, 105, 0, 7); x.fill();
      x.globalAlpha = 0.16; x.fillStyle = k === 1 ? '#7a3a1c' : '#ffe6b0';
      for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * 900, sy + Math.sin(a) * 900); x.lineTo(sx + Math.cos(a + 0.14) * 900, sy + Math.sin(a + 0.14) * 900); x.fill(); }
      x.globalAlpha = 1;
      x.strokeStyle = '#d9501c'; x.lineWidth = 34; x.beginPath();  // the orange ribbon of track
      if (k === 1) { x.moveTo(-40, 600); x.bezierCurveTo(200, 560, 330, 520, 330, 380); x.arc(250, 370, 100, 0.1, -Math.PI * 1.45, true); x.bezierCurveTo(200, 560, 380, 590, 580, 560); }
      else { x.moveTo(-40, 640); x.bezierCurveTo(140, 600, 240, 540, 580, k ? 470 : 500); }
      x.stroke(); x.strokeStyle = 'rgba(255,210,150,0.55)'; x.lineWidth = 4; x.stroke();
      x.fillStyle = '#1a1414'; x.beginPath(); x.moveTo(0, 640); x.quadraticCurveTo(260, 560, 512, 610); x.lineTo(512, 740); x.lineTo(0, 740); x.fill();
      x.save(); x.translate(250, k === 1 ? 590 : 575); x.rotate(k === 1 ? -0.03 : -0.16); HW.drawCar(x, 0, 0, 3.5, p.car); x.restore();
      x.textAlign = 'center'; x.fillStyle = k === 1 ? '#5c1f16' : '#f6e6bf'; x.font = '900 96px ' + FONT;
      x.fillText(p.t[0], 256, 112, 450); x.font = `900 ${p.t[1].length < 5 ? 170 : 84}px ${FONT}`; x.fillText(p.t[1], p.t[1].length < 5 ? 150 : 256, p.t[1].length < 5 ? 260 : 196, 450);
      x.fillStyle = '#e8d3a0'; x.font = '700 20px Georgia, serif'; x.fillText(p.sub, 256, 700, 450);
      x.strokeStyle = 'rgba(240,222,180,0.9)'; x.lineWidth = 14; x.strokeRect(7, 7, W - 14, H - 14);
      x.restore();
    });
    return c;
  }
  // the low sun outside: glowing sky, a tree line, a neighbour's roof; mullions painted in
  function skyTexture() {
    const c = HW.tex.canvas(512, 470), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 470);
    g.addColorStop(0, '#f3b877'); g.addColorStop(0.5, '#ffd48c'); g.addColorStop(0.8, '#ffe9b8'); x.fillStyle = g; x.fillRect(0, 0, 512, 470);
    const s = x.createRadialGradient(180, 250, 10, 180, 250, 300); s.addColorStop(0, 'rgba(255,255,235,1)'); s.addColorStop(0.2, 'rgba(255,240,190,0.75)'); s.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = s; x.fillRect(0, 0, 512, 470);
    x.fillStyle = 'rgba(150,84,40,0.75)'; for (let k = 0; k < 26; k++) { x.beginPath(); x.arc(k * 21, 440 - (k * 37 % 50), 34, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(110,58,34,0.85)'; x.beginPath(); x.moveTo(330, 470); x.lineTo(330, 390); x.lineTo(410, 335); x.lineTo(490, 390); x.lineTo(490, 470); x.fill();
    return c;
  }
  function tiles() {
    const c = HW.tex.canvas(300, 150), x = c.getContext('2d'); x.fillStyle = '#7d715d'; x.fillRect(0, 0, 300, 150);
    for (let r = 0; r < 4; r++) for (let k = -1; k < 5; k++) { const a = k * 75 + (r % 2 ? 37.5 : 0), b = r * 37.5; x.fillStyle = ['#cfc3a6', '#c7ba9b', '#d5caaf'][(k + r * 2 + 3) % 3]; x.beginPath(); x.roundRect(a + 1.2, b + 1.2, 72.6, 35.1, 3); x.fill(); x.fillStyle = 'rgba(255,255,240,0.3)'; x.fillRect(a + 4, b + 3, 66, 2); }
    return c;
  }
  // the fridge gallery: a drawing of a loop, a shopping list, a photo. 512 x 256
  function fridgeArt() {
    const c = HW.tex.canvas(512, 256), x = c.getContext('2d'); x.fillStyle = '#efe6cf'; x.fillRect(0, 0, 512, 256); HW.crayonLoop(x, 0, 0, 320, 256);
    x.fillStyle = '#e9d27a'; x.fillRect(320, 0, 96, 256); x.fillStyle = '#4a3b25'; x.font = '700 21px "Comic Sans MS", cursive'; ['MILK', 'D CELLS', 'TAPE', 'JUICE', 'D CELLS!'].forEach((t, k) => x.fillText(t, 328, 40 + k * 40, 82));
    x.fillStyle = '#d2673a'; x.fillRect(416, 0, 96, 256); x.fillStyle = '#28505a'; x.fillRect(426, 12, 76, 120); HW.drawCar(x, 464, 110, 0.62, '#e4b440');
    return c;
  }
  // a child's crayon loop, sun and very proud car
  HW.crayonLoop = function (x, X0, Y0, W, H) {
    x.save(); x.beginPath(); x.rect(X0, Y0, W, H); x.clip(); x.translate(X0, Y0); x.scale(W / 320, H / 256);
    x.fillStyle = '#efe6cf'; x.fillRect(0, 0, 320, 256); x.lineCap = 'round';
    const rng = HW.rng(5), scr = (col, w, f) => { x.strokeStyle = col; x.lineWidth = w; for (let p = 0; p < 3; p++) { x.globalAlpha = 0.7; x.beginPath(); for (let i = 0; i <= 40; i++) { const q = f(i / 40), j = () => (rng() - 0.5) * 3.4; x.lineTo(q[0] + j(), q[1] + j()); } x.stroke(); } x.globalAlpha = 1; };
    scr('#4f8a3a', 7, (t) => [10 + t * 300, 226 + Math.sin(t * 40) * 6]);
    scr('#e2581c', 7, (t) => [14 + t * 146, 206 - t * 4]); scr('#e2581c', 7, (t) => [160 + Math.sin(t * 6.28) * 62, 140 + Math.cos(t * 6.28) * 62]); scr('#e2581c', 7, (t) => [160 + t * 146, 202]);
    scr('#e3b02a', 8, (t) => [278 + Math.cos(t * 6.28) * 17, 40 + Math.sin(t * 6.28) * 17]);
    for (let k = 0; k < 8; k++) { const a = k * 0.785; scr('#e3b02a', 4, (t) => [278 + Math.cos(a) * (25 + t * 14), 40 + Math.sin(a) * (25 + t * 14)]); }
    scr('#2f58a6', 8, (t) => [36 + t * 44, 182 - Math.sin(t * 3.14) * 20]); scr('#2f58a6', 9, (t) => [34 + t * 48, 187]); for (const w of [45, 72]) scr('#231d1d', 5, (t) => [w + Math.cos(t * 6.28) * 5, 194 + Math.sin(t * 6.28) * 5]);
    x.fillStyle = '#a8342a'; x.font = '700 34px "Comic Sans MS", cursive'; x.fillText('FAST!!', 26, 52);
    x.restore();
  };

  HW.room = {
    build(scene, L) {
      const kind = (L.set && L.set.room) || 'living';
      if (kind === 'none') return null;
      const T = window.THREE, X = window.THREEX, rng = HW.rng(77), g = new T.Group();
      // walls stand clear of everything the set owns, on the far sides as the opening camera sees
      // it. The room is built in a local frame with its two far walls on x = 0 and z = 0 and the
      // floor running to +x, +z, then placed (and mirrored if need be) at that corner.
      const lo = L.bounds.lo.slice(), hi = L.bounds.hi.slice();
      for (const b of L.solids || []) if (b.furniture) for (const k of [0, 2]) { lo[k] = Math.min(lo[k], b.c[k] - b.h[k]); hi[k] = Math.max(hi[k], b.c[k] + b.h[k]); }
      const v = L.view || {}, cam = v.camera || [0, 0, 1], aim = v.orbit || [0, 0, 0];
      const sx = aim[0] - cam[0] < 0 ? 1 : -1, sz = aim[2] - cam[2] < 0 ? 1 : -1;
      // clearance: room for what stands against each wall plus a margin to walk round
      const [mx, mz] = kind === 'kitchen' ? [75, 95] : [155, 110];
      const cx = sx > 0 ? lo[0] - mx : hi[0] + mx, cz = sz > 0 ? lo[2] - mz : hi[2] + mz;
      const ez = sz > 0 ? hi[2] - cz : cz - lo[2], H = 250, len = 900, F = -0.45;
      g.position.set(cx, 0, cz); g.scale.set(sx, 1, sz);
      const flip = sx * sz < 0;                                   // print must be reversed in a mirrored room

      const wm = HW.tex.three(wallTexture(rng, kind), { repeat: 1 }); wm.repeat.set(len / 240, 1);
      const wallMat = new T.MeshStandardMaterial({ map: wm, roughness: 0.92 });
      const exL = (sx > 0 ? hi[0] - cx : cx - lo[0]) + 300, ezL = ez + 300;
      // the near walls and the ceiling close the room for low and upward views: one-sided planes
      // facing in, so a camera outside the room sees through them
      const wall = (ry, x, z) => { const m = new T.Mesh(new T.PlaneGeometry(len, H), wallMat); m.rotation.y = ry; m.position.set(x, H / 2 + F, z); m.receiveShadow = true; g.add(m); };
      wall(0, len / 2, 0); wall(Math.PI / 2, 0, len / 2); wall(-Math.PI / 2, exL, len / 2); wall(Math.PI, len / 2, ezL);
      const ceil = new T.Mesh(new T.PlaneGeometry(len, len), new T.MeshStandardMaterial({ color: 0xb8a88c, roughness: 0.95 }));
      ceil.rotation.x = Math.PI / 2; ceil.position.set(len / 2, H + F, len / 2); g.add(ceil);

      const K = kit(rng), trim = kind === 'kitchen' ? 0x66755f : 0x96845f;
      K.box(len, 11, 1.8, len / 2, 5.5 + F, 0.9, trim, { r: 0.4 }).box(1.8, 11, len, 0.9, 5.5 + F, len / 2, trim, { r: 0.4 });
      K.shade(len, 14, len / 2, F + 0.06, 5).shade(14, len, 5, F + 0.06, len / 2);

      // the window goes in whichever side wall faces the sun (world -x), so light and glass agree
      const farWin = sx > 0, wz = Math.min(ez, 330), wy = 148, ww = 130, wh = 118, wx = farWin ? 0 : exL, d = farWin ? 1 : -1;
      const glass = new T.Mesh(new T.PlaneGeometry(ww, wh), new T.MeshBasicMaterial({ map: HW.tex.three(skyTexture()), toneMapped: false, fog: false }));
      glass.material.color.setScalar(1.5); glass.rotation.y = d * Math.PI / 2; glass.position.set(wx + d * 0.4, wy, wz); g.add(glass);
      const bar = (w, h, dp, y, z, col = 0xc9b997) => K.box(dp, h, w, wx + d * dp / 2, y, z, col);
      bar(ww + 14, 7, 5, wy + wh / 2 + 3.5, wz); bar(ww + 14, 5, 5, wy - wh / 2 - 2.5, wz); bar(7, wh, 5, wy, wz - ww / 2 - 3.5); bar(7, wh, 5, wy, wz + ww / 2 + 3.5);
      bar(3, wh, 3, wy, wz); bar(ww, 3, 3, wy + 14, wz); bar(ww + 22, 3, 14, wy - wh / 2 - 6, wz);
      const drop = kind === 'kitchen' ? 74 : 212, ctop = wy + wh / 2 + 14;  // curtains: pleats as a wavy sheet
      for (const s of [-1, 1]) {
        const cw = 40, cg = new T.PlaneGeometry(cw, drop, 40, 6), p = cg.attributes.position;
        for (let i = 0; i < p.count; i++) { const u = p.getX(i), t = 0.5 - p.getY(i) / drop; p.setX(i, u * (0.75 + 0.25 * t)); p.setZ(i, Math.sin(u * 1.05) * (1.4 + 1.6 * t)); }
        cg.computeVertexNormals();
        K.add(cg, wx + d * 8, ctop - drop / 2, wz + s * (ww / 2 + 12), kind === 'kitchen' ? 0xa8482e : 0x8a3a26, { ry: d * Math.PI / 2, bin: 'cloth' });
      }
      K.cyl(1.3, 1.3, ww + 76, wx + d * 8, ctop + 1, wz, 0x6d5226, { rx: Math.PI / 2, bin: 'metal' });

      const mats = { cloth: corduroy(T), glow: new T.MeshStandardMaterial({ color: 0xf0d6a4, emissive: 0xffb464, emissiveIntensity: 1.25, side: T.DoubleSide, roughness: 0.9 }) };
      if (kind === 'kitchen') kitchen(K, T, g, mats, F, flip); else livingRoom(K, T, rng, mats, ez, F, flip);
      K.finish(g, mats, false);
      scene.add(g); HW.room.group = g;
      return g;
    },
  };

  // cloth with a fine woven rib, faded out before it can shimmer at a distance
  function corduroy(T) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRib;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRib = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRib;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat rp = vRib.z * 7.0; diffuseColor.rgb *= 1.0 + 0.24 * sin(rp) * (1.0 - smoothstep(0.6, 2.2, fwidth(rp)));');
    };
    return m;
  }

  function framed(K, w, h, rect, x, y, z, o) {
    K.box(w + 5, h + 5, 2.4, x, y, z, o.wood || 0x2c1c12, Object.assign({}, o, { bin: 'gloss' }));
    const lean = o.rx || 0;
    K.print(w, h, rect, x + (o.ry ? 1.3 : 0), y + Math.sin(-lean) * 1.3, z + (o.ry ? 0 : 1.3 * Math.cos(lean)), o);
  }

  // a kitchen run along the north wall, then a fridge at its end
  function kitchen(K, T, g, mats, F, flip) {
    const run = 360, x0 = 2, n = 6, w = run / n, green = 0x35503f, dark = 0x121914, brass = 0xb08a45;
    K.box(run, 10, 50, x0 + run / 2, 5 + F, 25, dark, { r: 0 }).shade(run + 40, 34, x0 + run / 2, F + 0.08, 58).shade(run + 20, 18, x0 + run / 2, F + 0.1, 56);
    for (let k = 0; k < n; k++) {
      const cx = x0 + w * (k + 0.5);
      K.box(w, 76, 56, cx, 48, 29, dark, { r: 0 }).box(w, 70, 32, cx, 190, 16, dark, { r: 0 });
      const slab = (hh, y, z) => { K.box(w - 1, hh, 2, cx, y, z, green, { bin: 'gloss', r: 0.4 }); for (const s of [-1, 1]) K.box(6, hh, 1, cx + s * (w / 2 - 3.6), y, z + 1.2, green, { bin: 'gloss', r: 0.3 }).box(w - 13, 6, 1, cx, y + s * (hh / 2 - 3), z + 1.2, green, { bin: 'gloss', r: 0.3 }); };
      if (k === 3) for (let r = 0; r < 3; r++) { slab(24.6, 22.5 + r * 25.4, 58); K.box(13, 1.3, 1.6, cx, 24 + r * 25.4, 61, brass, { bin: 'metal' }); }
      else { slab(76, 48, 58); K.box(1.4, 12, 1.6, cx + (k % 2 ? -1 : 1) * (w / 2 - 4), 74, 61, brass, { bin: 'metal' }); }
      slab(70, 190, 34); K.box(1.3, 10, 1.5, cx + (k % 2 ? -1 : 1) * (w / 2 - 4), 164, 37, brass, { bin: 'metal' });
    }
    K.box(run + 3, 4, 64, x0 + run / 2, 88, 32, 0x8a6540, { bin: 'gloss', r: 0.8 });
    const tt = HW.tex.three(tiles(), { repeat: 1 }); tt.repeat.set(run / 60, 1);
    const sp = new T.Mesh(new T.PlaneGeometry(run, 65), new T.MeshStandardMaterial({ map: tt, roughness: 0.3 })); sp.position.set(x0 + run / 2, 122, 0.4); g.add(sp);
    // a striped tea towel over a brass rail on the second unit
    const tx = x0 + w * 1.5; K.cyl(0.6, 0.6, 34, tx, 78, 64, brass, { rz: Math.PI / 2, bin: 'metal' });
    K.box(22, 38, 0.8, tx, 59.5, 65, 0xc8b48c, { bin: 'cloth', r: 0.3 }); for (const y of [44, 47, 50, 70]) K.box(22.1, 1.3, 0.9, tx, y, 65, 0xa33a26, { bin: 'cloth', r: 0 });
    // worktop: fruit bowl, toaster, jars, a kettle
    const top = 90, fx = x0 + 232; K.add(new T.SphereGeometry(15, 28, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2), fx, top + 11, 34, 0x35586a, { bin: 'cloth', sy: 0.7 });
    [[-6, 0, 0xb2301f], [5, 3, 0xd57a20], [0, -6, 0x7a8f2c], [2, 6, 0xb2301f], [-3, 6, 0xd57a20]].forEach((a, k) => K.ball(4.6, fx + a[0], top + 12 + (k % 2) * 2.5, 34 + a[1], a[2], { bin: 'gloss' }));
    K.limb([[fx - 9, top + 15, 40, 0.8], [fx, top + 20, 41, 2.1], [fx + 9, top + 14, 40, 0.8]], 0xd9ac2c, { bin: 'gloss' });
    K.box(28, 18, 16, x0 + 300, top + 9, 30, 0x9c2a1c, { bin: 'gloss', r: 4, seg: 4 }).box(20, 0.6, 2.4, x0 + 300, top + 18, 27, 0x111111, { r: 0 }).box(20, 0.6, 2.4, x0 + 300, top + 18, 33, 0x111111, { r: 0 });
    [[20, 0xc4ab7a], [16, 0x9b8c74], [12, 0x6d8078]].forEach((j, k) => K.cyl(5.5, 5.5, j[0], x0 + 70 + k * 15, top + j[0] / 2, 22, j[1], { bin: 'gloss' }).cyl(5.8, 5.8, 2, x0 + 70 + k * 15, top + j[0] + 1, 22, 0x5b3d22));
    // the fridge: rounded, cream, 1950s shoulders, with the gallery held up by magnets
    const rx = x0 + run + 42, cream = 0x9c8c69; K.shade(100, 90, rx, F + 0.12, 36).box(72, 8, 58, rx, 4 + F, 31, 0x111111, { r: 0 }).box(76, 160, 64, rx, 88, 33, cream, { bin: 'gloss', r: 9, seg: 5 });
    K.box(74, 1.2, 65.4, rx, 122, 33.4, 0x3a3226, { r: 0 }).box(2.4, 24, 4, rx - 30, 104, 68, 0xd8d2c4, { bin: 'metal' }).box(2.4, 16, 4, rx - 30, 136, 68, 0xd8d2c4, { bin: 'metal' });
    mats.print = new T.MeshStandardMaterial({ map: HW.tex.three(fridgeArt()), roughness: 0.9 });
    K.print(34, 27, [0, 0, 0.625, 1], rx + 6, 88, 65.4, { flip, rz: -0.05 }).print(9, 24, [0.625, 0, 0.8125, 1], rx + 19, 58, 65.4, { flip, rz: 0.06 }).print(11, 24, [0.8125, 0, 1, 1], rx - 12, 57, 65.4, { flip, rz: 0.08 });
    [[6, 100, 0xb2301f], [-8, 100, 0x2d5b8c], [19, 69, 0xd9a92c], [-12, 68, 0x3b7a46], [22, 140, 0xd57a20], [-6, 146, 0x2d5b8c]].forEach((m) => K.cyl(1.6, 1.8, 1, rx + m[0], m[1], 66, m[2], { rx: Math.PI / 2, bin: 'gloss' }));
  }

  // a living room: bookcase and leaning posters along the north wall, sofa on the side wall
  function livingRoom(K, T, rng, mats, ez, F, flip) {
    const wood = 0x4a2d1a, W = 170, D = 31, HH = 186, x0 = 52, xc = x0 + W / 2;
    mats.spine = new T.MeshStandardMaterial({ map: HW.tex.three(spines(rng)), vertexColors: true, roughness: 0.72 });
    mats.print = new T.MeshStandardMaterial({ map: HW.tex.three(posters()), roughness: 0.55 });
    for (const x of [x0, xc, x0 + W]) K.box(3, HH, D, x, HH / 2 + F, D / 2, wood);
    K.box(W + 8, 4, D + 4, xc, HH + 1, D / 2 + 1, wood).box(W, HH, 1, xc, HH / 2, 0.8, 0x1e120a, { r: 0 }).box(W + 3, 8, D + 1, xc, 4 + F, D / 2, 0x3a2213).shade(W + 40, D + 40, xc, F + 0.09, D / 2);
    const book = (w, h, d, x, y, z, k, o = {}) => {
      const b = new T.BoxGeometry(w, h, d), u = b.attributes.uv, u0 = (k % 16) / 16, v0 = k < 16 ? 0.5 : 0;
      for (let i = 0; i < 24; i++) { const f = i >> 2 === 4 || i >> 2 === 5; const a = flip ? 1 - u.getX(i) : u.getX(i); u.setXY(i, u0 + (f ? 0.003 + a * 0.0565 : 0.02), v0 + (f ? 0.004 + u.getY(i) * 0.49 : 0.2)); }
      K.add(b, x, y, z, 0xcfc6b8, Object.assign({ tex: true, bin: 'spine' }, o));
    };
    const heroes = { '0,0': 'robot', '0,1': 'radio', '1,0': 'globe', '1,1': 'trophy', '2,0': 'plant', '3,1': 'trophy' };
    for (let r = 0; r < 5; r++) for (let b = 0; b < 2; b++) {
      const y = 9 + r * 35.5, a = x0 + 2 + b * W / 2, e = a + W / 2 - 4, hero = heroes[r + ',' + b];
      K.box(W / 2 - 2, 2.2, D - 1, (a + e) / 2, y, D / 2, wood);
      K.box(W / 2 - 3, 6, D - 6, (a + e) / 2, y + 32, D / 2 - 3, 0x120a05, { r: 0 });   // the dark under the next shelf
      let x = a + 0.6; const stop = hero ? e - 30 : e - 9 * rng();
      while (x < stop) {
        const q = rng(), k = Math.floor(rng() * 32), base = y + 1.1;
        if (q < 0.07 && stop - x > 26) { let t = base; for (let i = 0; i < 4; i++) { const th = 2.4 + rng() * 2; book(th, 21 + rng() * 3, 16, x + 12, t + th / 2, 15, Math.floor(rng() * 32), { rz: Math.PI / 2 }); t += th; } x += 25; continue; }
        const w = 2 + rng() * 3.4, h = 18 + rng() * 9;
        if (q > 0.9 && x + h * 0.35 + w < stop) { const l = 0.24; book(w, h, 17, x + w / 2 + h * l * 0.5, base + h / 2 * Math.cos(l) + w * 0.12, 16, k, { rz: l }); x += w + h * l + 0.8; continue; }
        book(w, h, 15 + rng() * 6, x + w / 2, base + h / 2, 14 + rng() * 2.5, k); x += w + 0.12;
      }
      if (hero) shelfHero(K, hero, e - 14, y + 1.1, 17);
    }
    // posters: two hung, one leaning on the skirting where a floor-level camera finds it
    const third = (k) => [k / 3, 0, (k + 1) / 3, 1];
    framed(K, 56, 80, third(1), x0 + W + 52, 146, 2, { flip }); framed(K, 56, 80, third(0), x0 + W + 128, 146, 2, { flip });
    framed(K, 48, 69, third(2), x0 + W + 40, 35.5 + F, 13, { flip, rx: -0.2 }); K.shade(74, 40, x0 + W + 40, F + 0.1, 16);
    framed(K, 50, 72, third(0), 2, 158, ez * 0.32, { flip, ry: Math.PI / 2 }); framed(K, 50, 72, third(1), 2, 158, ez * 0.32 + 74, { flip, ry: Math.PI / 2 });
    // a low record cabinet beyond the poster
    const cx = x0 + W + 150; K.box(104, 44, 40, cx, 32, 21, 0x5a3820, { bin: 'gloss', r: 1 }).box(48, 34, 1.4, cx - 25, 32, 41.4, 0x6d4526, { bin: 'gloss' }).box(48, 34, 1.4, cx + 25, 32, 41.4, 0x6d4526, { bin: 'gloss' }).shade(140, 74, cx, F + 0.08, 24);
    for (const a of [-46, 46]) for (const z of [6, 36]) K.cyl(1.8, 1, 11, cx + a, 5 + F, z, 0x24150c);
    K.ball(1.4, cx - 4, 34, 42.6, 0xb08a45, { bin: 'metal' }).ball(1.4, cx + 4, 34, 42.6, 0xb08a45, { bin: 'metal' }); shelfHero(K, 'radio', cx - 22, 54, 24, 1.35); shelfHero(K, 'plant', cx + 30, 54, 22, 1.5);
    // sofa along the side wall: rust corduroy, plump cushions, a throw over the arm
    const sl = 210, z0 = Math.min(ez, 330) - 130, so = 0x4b2b20, se = 0x57342a, zc = z0 + sl / 2, C = { bin: 'cloth', seg: 4 };
    K.shade(130, sl + 50, 48, F + 0.1, zc).box(82, 24, sl - 10, 48, 24, zc, so, Object.assign({ r: 4 }, C)).box(26, 62, sl, 17, 52, zc, so, Object.assign({ r: 10 }, C));
    for (const z of [z0 + 12, z0 + sl - 12]) K.box(86, 50, 25, 49, 36, z, so, Object.assign({ r: 11 }, C));
    for (let k = 0; k < 3; k++) { const z = z0 + 25 + (k + 0.5) * (sl - 50) / 3; K.box(64, 17, (sl - 52) / 3, 60, 43, z, se, Object.assign({ r: 6 }, C)).box(18, 40, (sl - 54) / 3, 34, 66, z, se, Object.assign({ r: 8, rz: 0.16 }, C)); }
    for (const z of [z0 + 16, z0 + sl - 16]) for (const x of [14, 82]) K.cyl(2.6, 1.8, 13, x, 6 + F, z, 0x1f120a);
    K.box(13, 36, 38, 50, 68, z0 + 40, 0x96742f, Object.assign({ r: 6, rz: 0.35, ry: 0.3 }, C)).box(13, 34, 36, 51, 67, z0 + sl - 44, 0x2f5552, Object.assign({ r: 6, rz: 0.35, ry: -0.3 }, C));
    // the throw drapes over the near arm: a half round on top, straight falls either side
    const drape = (w, x, r, col, fall) => {
      const top = new T.CylinderGeometry(r, r, w, 18, 1, true, 0, Math.PI); top.rotateZ(Math.PI / 2); top.rotateX(-Math.PI / 2);
      const tp = top.attributes.position; let up = 0; for (let i = 0; i < tp.count; i++) up += tp.getY(i); if (up < 0) top.rotateX(Math.PI);
      K.add(top, x, 48.5, z0 + 12, col, { bin: 'cloth' }); for (const k of [-1, 1]) K.box(w, fall, 0.7, x, 48.5 - fall / 2, z0 + 12 + k * r, col, { bin: 'cloth', r: 0.1 });
    };
    drape(42, 62, 13.1, 0x9a8659, 22); for (const a of [-16, -12, 12, 16]) drape(2.2, 62 + a, 13.3, 0x6e2a1c, 22); drape(1.2, 62, 13.3, 0x2f4a48, 22);
    // the lamp in the corner, already on
    K.cyl(13, 15, 3, 26, 1.5 + F, 36, 0x8a6a34, { bin: 'metal' }).cyl(1.2, 1.2, 150, 26, 76, 36, 0x8a6a34, { bin: 'metal' }).cyl(15, 24, 28, 26, 158, 36, 0xffffff, { bin: 'glow', open: true, n: 36 }).shade(46, 46, 26, F + 0.1, 36);
  }

  // things that break up a shelf: strong outlines first, detail second. s scales about the foot
  function shelfHero(K, what, x, y, z, s = 1) {
    const T = window.THREE, b = (w, h, d, a, e, f, c, o = {}) => K.box(w * s, h * s, d * s, x + a * s, y + e * s, z + f * s, c, o), c = (r0, r1, h, a, e, f, col, o = {}) => K.cyl(r0 * s, r1 * s, h * s, x + a * s, y + e * s, z + f * s, col, o);
    if (what === 'trophy') {
      b(9, 4, 9, 0, 2, 0, 0x1c120c, { bin: 'gloss' }); c(1, 3, 5, 0, 6.5, 0, 0xc2963f, { bin: 'metal' }); c(6, 2, 9, 0, 13, 0, 0xc2963f, { bin: 'metal' });
      for (const k of [-1, 1]) K.add(new T.TorusGeometry(3 * s, 0.6 * s, 8, 20), x + k * 6.4 * s, y + 13.5 * s, z, 0xc2963f, { bin: 'metal' });
    } else if (what === 'globe') {
      c(5.5, 6.5, 1.6, 0, 0.8, 0, 0x3a2213, { bin: 'gloss' }); c(0.8, 0.8, 5, 0, 3.5, 0, 0xb08a45, { bin: 'metal' }); K.ball(8.6 * s, x, y + 14 * s, z, 0x27566a, { bin: 'gloss' });
      K.add(new T.TorusGeometry(9.5 * s, 0.4 * s, 8, 40, Math.PI * 1.15), x, y + 14 * s, z, 0xb08a45, { bin: 'metal', rz: -1.9 });
      [[-3, 3, 7, 4], [4, -2, 6.6, 3.2], [2, 5, 6, 2.6], [-4, -4, 5.6, 2.8]].forEach((p) => K.ball(p[3] * s, x + p[0] * s * 0.95, y + (14 + p[1]) * s, z + p[2] * s * 0.78, 0x9a8a4c, { bin: 'gloss', sz: 0.45 }));
    } else if (what === 'robot') {
      const red = 0x8f2f22, tin = 0x9aa3a2; for (const k of [-1, 1]) { b(3.4, 7, 4, k * 2.6, 3.5, 0, tin, { bin: 'metal' }); b(2.2, 8, 2.6, k * 6.4, 11, 0, tin, { bin: 'metal' }); c(1, 1, 0.8, k * 1.8, 20.4, 3.2, 0xe8b84a, { rx: Math.PI / 2, bin: 'gloss' }); }
      b(10, 10, 6, 0, 12, 0, red, { bin: 'gloss' }); b(7.5, 6, 6, 0, 20.2, 0, tin, { bin: 'metal' }); c(0.3, 0.3, 4, 0, 25, 0, tin, { bin: 'metal' }); K.ball(0.9 * s, x, y + 27 * s, z, 0xc2402a, { bin: 'gloss' }); b(6, 4, 0.6, 0, 13, 3.1, 0xd9c48c);
    } else if (what === 'radio') {
      b(27, 15, 8, 0, 7.5, 0, 0x23262a, { bin: 'gloss', r: 1.2 }); for (const k of [-1, 1]) { c(4.6, 4.6, 0.8, k * 8.4, 6.6, 4.1, 0x0c0d0e, { rx: Math.PI / 2 }); c(1.8, 1.8, 1, k * 8.4, 6.6, 4.4, 0x8d9599, { rx: Math.PI / 2, bin: 'metal' }); }
      b(6.6, 5, 0.6, 0, 6, 4.1, 0x5b6264, { bin: 'metal' }); b(23, 1.6, 0.6, 0, 12.8, 4.1, 0xb98f3f, { bin: 'gloss' }); b(24, 1.2, 1.4, 0, 19, 0, 0x8d9599, { bin: 'metal' }); for (const k of [-1, 1]) b(1, 5, 1.4, k * 11.6, 17, 0, 0x8d9599, { bin: 'metal' });
    } else {
      c(5.4, 3.9, 9, 0, 4.5, 0, 0x7d4630); c(5.8, 5.8, 1.8, 0, 9, 0, 0x7d4630);
      for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 5 + (k % 4) * 1.4, h = 13 + (k % 5) * 1.6, X1 = Math.cos(a) * r, Z1 = Math.sin(a) * r * 0.8; K.limb([[x, y + 9 * s, z, 0.4 * s], [x + X1 * 0.6 * s, y + h * s, z + Z1 * 0.6 * s, 1.3 * s], [x + X1 * 1.5 * s, y + (h - 1) * s, z + Z1 * 1.5 * s, 0.1]], k % 2 ? 0x3d5a2e : 0x4d6c36, { steps: 8 }); }
    }
  }
})(window.HW);
