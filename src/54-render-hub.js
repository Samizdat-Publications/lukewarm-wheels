// 54-render-hub.js - the red V2791 hub: plus-shaped body, orange lane floors forming the #,
// lane walls, four foam booster wheels (spoked yellow caps, all turning clockwise seen
// from above), the idler gear under a clear dome, and the battery box with its working
// ON/OFF slide switch and its running light. The foam wheel is shared with the add-on boosters
// (boosterWheel). Geometry comes from layout.hub, which the Rapier colliders use too.
(function (HW) {
  const RED = 0xb3141b;
  // plus outline: outer corners rounded ro, inner corners filleted ri, anticlockwise in (x, z)
  const plus = (a, L, ro, ri) => HW.plastic.outline([[L, -a, ro], [L, a, ro], [a, a, ri], [a, L, ro], [-a, L, ro], [-a, a, ri], [-L, a, ro], [-L, -a, ro], [-a, -a, ri], [-a, -L, ro], [a, -L, ro], [a, -a, ri]]);

  // the cap while it spins: spokes smear into concentric bands
  function smearCanvas() {
    const S = 256, c = HW.tex.canvas(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
    for (const [k, col] of [[0, '#7a5a08'], [0.2, '#c08d10'], [0.3, '#b07f10'], [0.72, '#c4930f'], [0.8, '#f0b40a'], [0.97, '#ffc928'], [1, '#a87a06']]) g.addColorStop(k, col);
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }

  // Closed-cell foam: a fine even grain, no big holes. One canvas goes once round the tyre and from
  // its foot, up the tread and in over the shoulder (V = cm along that path), so wear can sit where the
  // cars really rub: a band of tread pressed smooth and stained orange by plastic dust.
  const FOAM_V = 3.2;                                  // cm of path the canvas covers
  let foamKit = null;
  function foam() {
    if (foamKit) return foamKit;
    const T = window.THREE, S = 2048, H = 384, rng = HW.rng(4242), k = H / FOAM_V;
    const mk = (bg) => { const c = HW.tex.canvas(S, H), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = bg; x.fillRect(0, 0, S, H); return [c, x]; };
    const [hc, h] = mk('#a0a0a0'), [cc, c] = mk('#3a3a3d'), [rc, r] = mk('#f4f4f4');
    const Y = (cm) => H - cm * k;
    const blob = (x, px, py, rad, col, a, sx) => { for (const o of [-S, 0, S]) { if (px + o + rad * sx < 0 || px + o - rad * sx > S) continue; x.save(); x.translate(px + o, py); x.scale(sx, 1); const g = x.createRadialGradient(0, 0, 0, 0, 0, rad); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(-rad, -rad, 2 * rad, 2 * rad); x.restore(); } };
    // the block of foam was never one even grey, and it has faded where light reaches it
    for (let i = 0; i < 90; i++) blob(c, rng() * S, rng() * H, 20 + rng() * 60, rng() < 0.6 ? '92,90,90' : '26,26,29', 0.10 + rng() * 0.12, 1.6);
    // the rubbed band: pressed flat, shinier, stained
    for (let i = 0; i < 150; i++) {
      const px = rng() * S, py = Y(FOAM_FOOT + 0.62 + (rng() + rng() - 1) * 0.42), rad = 10 + rng() * 22;
      blob(c, px, py, rad, rng() < 0.75 ? '176,74,26' : '30,26,26', 0.06 + rng() * 0.13, 5); blob(r, px, py, rad * 1.2, '120,120,120', 0.16 + rng() * 0.2, 5); blob(h, px, py, rad, '176,176,176', 0.2, 5);
    }
    // cells, 0.1 to 0.3 mm across: thousands of faint pits, each with a lit far lip
    const img = h.getImageData(0, 0, S, H), d = img.data, ci = c.getImageData(0, 0, S, H), e = ci.data;
    for (let i = 0; i < 62000; i++) {
      const px = Math.floor(rng() * S), py = Math.floor(rng() * H), dp = 18 + rng() * 46, big = rng() < 0.35;
      for (let y = 0; y <= (big ? 1 : 0); y++) for (let x = 0; x <= (big ? 1 : 0); x++) {
        const o = (((py + y) % H) * S + ((px + x) % S)) * 4;
        for (let q = 0; q < 3; q++) { d[o + q] = Math.max(0, d[o + q] - dp); e[o + q] = Math.max(0, e[o + q] - dp * 0.32); }
      }
    }
    h.putImageData(img, 0, 0); c.putImageData(ci, 0, 0);
    // a few nicks where a car's bumper has bitten
    for (let i = 0; i < 26; i++) { const px = rng() * S, py = Y(FOAM_FOOT + 0.15 + rng() * 1.0), l = 6 + rng() * 26; for (const [x, col] of [[h, 'rgba(30,30,30,.7)'], [c, 'rgba(14,14,16,.6)']]) { x.strokeStyle = col; x.lineWidth = 1 + rng() * 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + l, py + (rng() - 0.5) * 8); x.stroke(); } }
    const PL = HW.plastic, clampV = (t) => { t.wrapT = T.ClampToEdgeWrapping; return t; };
    foamKit = {
      foam: new T.MeshStandardMaterial({ map: clampV(HW.tex.three(cc)), normalMap: clampV(HW.tex.three(HW.tex.normalFrom(hc, 1.5), { srgb: false })), roughnessMap: clampV(HW.tex.three(rc, { srgb: false })), normalScale: new T.Vector2(0.8, 0.8), roughness: 1 }),
      rubber: new T.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.7 }),
      cap: PL.solid({ color: 0xe9a312, rough: 0.27, grain: [0, 0], wear: [0.12, 0.35, 0.2], local: true }),
      well: new T.MeshStandardMaterial({ color: 0x2e2107, roughness: 0.85 }),
      steel: new T.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.3, metalness: 1 }),
      smear: new T.MeshPhysicalMaterial({ map: HW.tex.three(smearCanvas()), roughness: 0.32 }),
    };
    return foamKit;
  }
  const FOAM_FOOT = 0.11;                              // cm of path before the tread starts (the rounded foot)

  // One booster wheel, standing on y = 0: a foam tyre with worn shoulders, a moulded yellow cap
  // with five spokes over a dark well, a steel axle. spokes / smear swap with speed.
  function boosterWheel(fr) {
    const T = window.THREE, X = window.THREEX, PL = HW.plastic, M = foam(), piv = new T.Group();
    const V = (a, b) => new T.Vector2(a, b), R = fr * 0.68;
    // foot, tread (barely barrelled: foam wears most in the middle), shoulder, top, and down into the cap
    const prof = [V(fr - 0.2, 0), V(fr - 0.06, 0.05), V(fr, 0.2), V(fr - 0.012, 0.42), V(fr - 0.02, 0.65), V(fr - 0.012, 0.88), V(fr - 0.004, 1.08), V(fr - 0.05, 1.2), V(fr - 0.14, 1.27), V(fr - 0.28, 1.3), V((fr + R) / 2, 1.3), V(R + 0.05, 1.3), V(R, 1.25), V(R, 0.9)];
    const tg = new T.LatheGeometry(prof, 72), uv = tg.attributes.uv, m = prof.length, run = [0];
    for (let k = 1; k < m; k++) run.push(run[k - 1] + prof[k].distanceTo(prof[k - 1]));
    for (let i = 0; i < uv.count; i++) uv.setY(i, run[i % m] / FOAM_V);
    const tyre = new T.Mesh(tg, M.foam);
    const well = new T.Mesh(new T.CylinderGeometry(R, R, 0.1, 36), M.well); well.position.y = 1.0;
    const parts = [];
    const lathe = (pts, n) => PL.mark(new T.LatheGeometry(pts, n), 'y').toNonIndexed();
    const ring = lathe([V(R * 0.84, 1.04), V(R * 0.84, 1.31), V(R * 0.85, 1.35), V(R * 0.88, 1.38), V(R * 0.98, 1.38), V(R * 1.01, 1.35), V(R * 1.02, 1.31), V(R * 1.02, 1.2)], 56);
    parts.push(ring);
    for (let k = 0; k < 5; k++) {
      const sp = PL.box(R * 0.72, 0.26, R * 0.24, 0.07);
      sp.translate(R * 0.5, 1.2, 0); sp.rotateY((k * Math.PI * 2) / 5);
      parts.push(sp.index ? sp.toNonIndexed() : sp);
    }
    const boss = lathe([V(R * 0.35, 1.05), V(R * 0.33, 1.38), V(R * 0.315, 1.43), V(R * 0.28, 1.46), V(R * 0.17, 1.46), V(R * 0.15, 1.43), V(R * 0.15, 1.36), V(0.001, 1.36)], 32);
    parts.push(boss);
    const spokes = new T.Mesh(X.mergeGeometries(parts), M.cap);
    const smear = new T.Group();
    const disc = new T.Mesh(new T.CircleGeometry(R * 0.9, 40), M.smear); disc.rotation.x = -Math.PI / 2; disc.position.y = 1.31;
    const rim = new T.Mesh(ring, M.cap), hub = new T.Mesh(boss, M.cap);
    smear.add(disc, rim, hub); smear.visible = false;
    // the steel pin the wheel turns on, its end domed by the hammer that set it
    const axle = new T.Mesh(new T.LatheGeometry([V(R * 0.085, 1.3), V(R * 0.085, 1.53), V(R * 0.075, 1.565), V(R * 0.045, 1.59), V(0.001, 1.6)], 18), M.steel);
    piv.add(tyre, well, spokes, smear, axle);
    piv.userData.spokes = spokes; piv.userData.smear = smear;
    return piv;
  }
  function setSpin(piv, fast) {
    const u = piv.userData;
    if (u.smear.visible === fast) return;
    u.smear.visible = fast; u.spokes.visible = !fast;
  }

  function gearShape(T, rOut, rIn, teeth) {
    const s = new T.Shape();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2, a1 = ((i + 0.25) / teeth) * Math.PI * 2, a2 = ((i + 0.5) / teeth) * Math.PI * 2, a3 = ((i + 0.75) / teeth) * Math.PI * 2;
      const pts = [[rIn, a0], [rOut, a1], [rOut, a2], [rIn, a3]];
      pts.forEach(([r, a], k) => { const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i === 0 && k === 0) s.moveTo(px, py); else s.lineTo(px, py); });
    }
    const hole = new T.Path(); hole.absarc(0, 0, rIn * 0.25, 0, Math.PI * 2, true); s.holes.push(hole);
    return s;
  }

  // the lid sticker: die-cut cream border, flame swoosh, halftone, the small print toys carry
  function logoCanvas() {
    const c = HW.tex.canvas(1024, 512), x = c.getContext('2d');
    const rr = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
    x.fillStyle = '#fff3da'; rr(4, 4, 1016, 504, 54); x.fill();
    x.save(); rr(22, 22, 980, 468, 42); x.clip();
    const bg = x.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#142a78'); bg.addColorStop(1, '#0b1747'); x.fillStyle = bg; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = 'rgba(90,140,255,.22)';
    for (let i = 0; i < 52; i++) for (let j = 0; j < 12; j++) { const r = 7 * (1 - j / 12); x.beginPath(); x.arc(i * 20 + (j % 2) * 10, 30 + j * 18, r, 0, 6.3); x.fill(); }
    const flame = (dy, cols, k) => {
      const g = x.createLinearGradient(40, 0, 960, 0); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); x.fillStyle = g;
      x.beginPath(); x.moveTo(30, 372 + dy); x.bezierCurveTo(170, 130 * k + dy, 560, 40 * k + dy, 1010, 74 + dy);
      x.bezierCurveTo(800, 110 + dy, 700, 140 + dy, 650, 176 + dy); x.bezierCurveTo(800, 150 + dy, 900, 172 + dy, 990, 210 + dy);
      x.bezierCurveTo(760, 240 + dy, 520, 330 + dy, 420, 420 + dy); x.bezierCurveTo(290, 380 + dy, 160, 390 + dy, 30, 372 + dy); x.fill();
    };
    flame(0, ['#ffca28', '#ff6a00', '#e0180c'], 1); flame(26, ['#fff2a0', '#ffc21a', '#ff8a10'], 1.35);
    x.save(); x.translate(512, 288); x.transform(1, 0, -0.2, 1, 0, 0);
    x.font = '900 96px "Racing Sans One", "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.lineWidth = 30; x.strokeStyle = '#0a1238'; x.strokeText('LUKEWARM WHEELS', 0, 6, 860);
    x.lineWidth = 12; x.strokeStyle = '#d8170e'; x.strokeText('LUKEWARM WHEELS', 0, 0, 860);
    x.fillStyle = '#fffaf0'; x.fillText('LUKEWARM WHEELS', 0, 0, 860); x.restore();
    x.font = '700 50px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillStyle = '#ffd84a'; x.textAlign = 'center';
    x.fillText('CRISS CROSS CALAMITY', 512, 420);
    x.font = '600 21px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillStyle = 'rgba(255,255,255,.75)';
    x.fillText('MOTORIZED BOOSTER SET   4 x D BATTERIES   AGES 5+   MAY CONTAIN COLLISIONS', 512, 464);
    x.restore();
    const r = HW.rng(9); x.strokeStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 26; i++) { x.lineWidth = 0.6 + r(); const a = r() * 1000, b = r() * 500; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 60 * r() - 30, b + 40 * r() - 20); x.stroke(); }
    return c;
  }

  function startCanvas() {
    const c = HW.tex.canvas(128, 256), x = c.getContext('2d');
    x.clearRect(0, 0, 128, 256);
    x.fillStyle = 'rgba(255,248,230,0.92)';
    for (let k = 0; k < 3; k++) {
      const y = 40 + k * 46;
      x.beginPath(); x.moveTo(20, y + 34); x.lineTo(64, y); x.lineTo(108, y + 34); x.lineTo(108, y + 50); x.lineTo(64, y + 16); x.lineTo(20, y + 50); x.closePath(); x.fill();
    }
    x.save(); x.translate(64, 222); x.font = '800 30px "Barlow Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('START', 0, 0); x.restore();
    return c;
  }

  HW.renderHub = {
    boosterWheel, setSpin, foamKit: foam, RED,

    build(scene, L) {
      if (!L.hub) { this.switchKnob = null; return; }
      const T = window.THREE, X = window.THREEX, hub = L.hub, h0 = hub.deckH, { p, Lh, W } = L.dims;
      const g = new T.Group();
      const PL = HW.plastic, RT = HW.renderTrack;
      // red moulding: fine texture on the sides, a polished deck, dust along the foot of every wall
      const red = PL.solid({ color: RED, rough: 0.25, grain: [0.26, 0.05], wear: [0.16, 0.4, 0.3], ledges: [h0, 1.62] });
      const darkRed = PL.solid({ color: 0x7d0c11, rough: 0.4, grain: [0.3, 0.3] });
      const black = PL.solid({ color: 0x17181b, rough: 0.34, grain: [0.22, 0.22], wear: [0.1, 0.3, 0.2] });
      const orange = HW.trackPlastic.material({ side: 0xa81218, chan: [L.dims.wallH, L.dims.wallT, 0.2] });
      this.mats = { red, black, orange };

      // The body: a tray and a shell that meet at a parting line, one smooth skin round every corner.
      // The shell leans in a little toward the top (or it would never have left its mould).
      const line = plus(hub.armW, Lh, 1.5, 1.7), bev = 0.24, lean = 0.05, rings = [
        [-0.1, 0.1, 0.6, -1], [0, 0.13, 1, -1], [0.05, 0.22, 1, 0], [0.05, 1.42, 1, 0], [0.035, 1.47, 1, 0.8], [0.0, 1.495, 0.5, 1],
        [-0.05, 1.51, 1, 0.3], [-0.05, 1.55, 1, -0.3], [-0.01, 1.565, 0.6, -1], [0.0, 1.6, 1, -0.3], [0.0, 1.66, 1, 0.02], [-lean, h0 - bev, 1, 0.03]];
      for (let k = 1; k <= 5; k++) { const a = (k / 5) * Math.PI / 2; rings.push([-lean - bev + bev * Math.cos(a), h0 - bev + bev * Math.sin(a), Math.cos(a), Math.sin(a)]); }
      g.add(new T.Mesh(X.mergeGeometries([PL.shell(line, rings), PL.lid(line, h0, -lean - bev)]), red));

      // lane floors: the # in track orange (C/D and A/B at a hair's different height)
      ['C', 'D', 'A', 'B'].forEach((k, i) => {
        const ln = L.lanes[k], y = h0 + (i < 2 ? 0.004 : 0.008);
        g.add(new T.Mesh(RT.laneFloor([ln.from[0], y, ln.from[2]], [ln.to[0], y, ln.to[2]], W + 0.02, 0.17 + i * 0.21), orange));
      });
      // walls (merged into one mesh)
      const wallGeos = hub.walls.map((b) => {
        const geo = PL.box(b.h[0] * 2, b.h[1] * 2 + 0.3, b.h[2] * 2, 0.05);
        geo.translate(b.c[0], b.c[1] - 0.15, b.c[2]);
        return geo;
      });
      const walls = new T.Mesh(X.mergeGeometries(wallGeos), red);
      g.add(walls);

      // centre island with the idler gear under a clear dome
      const isl = hub.island;
      const islMesh = new T.Mesh(PL.box(isl.h[0] * 2, isl.h[1] * 2, isl.h[2] * 2, 0.18, 4), red);
      islMesh.position.set(isl.c[0], isl.c[1], isl.c[2]);
      g.add(islMesh);
      const gg = new T.ExtrudeGeometry(gearShape(T, 0.93, 0.76, 14), { depth: 0.19, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); gg.rotateX(-Math.PI / 2);
      const gear = new T.Mesh(PL.mark(gg, 'y'), PL.solid({ color: 0xc9c2b0, rough: 0.42, grain: [0, 0], wear: [0.1, 0.1, 0.35], local: true }));
      const gearPivot = new T.Group(); gearPivot.add(gear); g.add(gearPivot);
      gear.position.set(0, 0, 0); gearPivot.position.set(0, isl.c[1] + isl.h[1] + 0.02, 0);
      const dome = new T.Mesh(new T.SphereGeometry(1.15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new T.MeshPhysicalMaterial({ color: 0xdfe8ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }));
      dome.position.set(0, isl.c[1] + isl.h[1], 0);
      dome.scale.y = 0.55;
      g.add(dome);

      // booster modules
      this.wheels = [];
      for (const w of L.wheels) {
        const pivot = boosterWheel(L.foamR);
        pivot.position.set(w.pos[0], h0 + 0.05, w.pos[2]);
        g.add(pivot);
        this.wheels.push(pivot);
      }

      // battery / motor box with the logo and the ON/OFF slide switch
      const bb = hub.battery;
      const box = new T.Mesh(PL.box(bb.h[0] * 2, bb.h[1] * 2, bb.h[2] * 2, 0.34, 5), red);
      box.position.set(bb.c[0], bb.c[1], bb.c[2]);
      g.add(box);
      const lidTex = HW.tex.three(logoCanvas(), { srgb: true });
      const lid = new T.Mesh(new T.PlaneGeometry(bb.h[0] * 1.9, bb.h[0] * 0.95), new T.MeshPhysicalMaterial({ map: lidTex, transparent: true, roughness: 0.3 }));
      lid.rotation.x = -Math.PI / 2; lid.rotation.z = Math.PI / 4;
      lid.position.set(bb.c[0], bb.c[1] + bb.h[1] + 0.01, bb.c[2]);
      g.add(lid);
      // screws in the lid corners, a grooved battery door on the north face, vents low on the east
      const top = bb.c[1] + bb.h[1], details = new T.Group();
      const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); details.add(m); return m; };
      // a screw: a collar moulded round the hole, the dark recess, a pan head with a cross in it
      const steel = foam().steel, collar = PL.mark(new T.LatheGeometry([[0.62, 0], [0.62, 0.05], [0.59, 0.09], [0.53, 0.1], [0.47, 0.1], [0.43, 0.07], [0.42, 0]].map(([a, y]) => new T.Vector2(a, y)), 30), 'y');
      const hole = new T.CircleGeometry(0.43, 24).rotateX(-Math.PI / 2), head = PL.drum(0.27, 0.33, 0.1, 0.05, 24), slot = new T.BoxGeometry(0.34, 0.03, 0.06), pit = new T.MeshStandardMaterial({ color: 0x1a0304, roughness: 0.9 });
      const screw = (x, y, z, turn) => {
        add(collar, red, x, y - 0.01, z); add(hole, pit, x, y + 0.012, z); add(head, steel, x, y + 0.045, z);
        for (const k of [0, Math.PI / 2]) add(slot, pit, x, y + 0.09, z).rotation.y = turn + k;
      };
      for (const ax of [-1, 1]) for (const az of [-1, 1]) screw(bb.c[0] + ax * (bb.h[0] - 0.85), top, bb.c[2] + az * (bb.h[2] - 0.85), ax + az * 0.6);
      // one at the end of each arm, on the strip between its two lanes, where a screwdriver reaches
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dz], i) => screw(dx * (Lh - 1.15), h0, dz * (Lh - 1.15), i * 1.3));
      const east = bb.c[0] + bb.h[0], north = bb.c[2] - bb.h[2];
      add(PL.box(bb.h[0] * 1.56, bb.h[1] * 1.36, 0.12, 0.05), darkRed, bb.c[0], bb.c[1], north);
      add(PL.box(bb.h[0] * 1.5, bb.h[1] * 1.3, 0.24, 0.09), red, bb.c[0], bb.c[1], north - 0.02);
      for (let k = 0; k < 5; k++) add(PL.box(bb.h[0] * 0.6, 0.13, 0.14, 0.05), red, bb.c[0], bb.c[1] + bb.h[1] * 0.42 - k * 0.3, north - 0.16);
      for (let k = 0; k < 4; k++) add(PL.box(0.1, 0.16, bb.h[2] * 1.3, 0.04), black, east, 1.35 - k * 0.32 + 0.6, bb.c[2]);
      g.add(RT.bake(details));

      // switch on the open east face (the arm hides the south one): a bezel, a deep slot, a chunky
      // ribbed knob and a running light, built facing +z in a group of its own
      const sw = new T.Group(), south = 0, sy = 0;
      sw.position.set(east, 3.7, bb.c[2]); sw.rotation.y = Math.PI / 2; g.add(sw);
      const bezel = new T.Mesh(PL.box(4.3, 1.75, 0.24, 0.1), black);
      bezel.position.set(0, sy, south + 0.04); bezel.userData.pick = 'switch';
      const track = new T.Mesh(PL.box(3.7, 1.15, 0.1, 0.04), new T.MeshStandardMaterial({ color: 0x050506, roughness: 0.95 }));
      track.position.set(0, sy, south + 0.13); track.userData.pick = 'switch';
      const kg = [PL.box(1.75, 1.0, 0.44, 0.1)];
      for (let k = -2; k <= 2; k++) { const rg = PL.box(0.13, 0.8, 0.2, 0.05); rg.translate(k * 0.28, 0, 0.26); kg.push(rg); }
      const knob = new T.Mesh(X.mergeGeometries(kg), foam().cap);
      knob.name = 'switchKnob';
      knob.position.set(-0.9, sy, south + 0.36);
      knob.userData.pick = 'switch';
      sw.add(bezel, track, knob);
      this.lampMat = new T.MeshStandardMaterial({ color: 0x3a0f0c, emissive: 0x4dff6a, emissiveIntensity: 0, roughness: 0.25 });
      const lampRing = new T.Mesh(new T.TorusGeometry(0.3, 0.08, 8, 22), steel), lamp = new T.Mesh(new T.SphereGeometry(0.27, 18, 12), this.lampMat);
      lampRing.position.set(0, sy + 1.75, south + 0.02); lamp.position.copy(lampRing.position); lamp.scale.z = 0.7;
      sw.add(lampRing, lamp);
      const lab = HW.tex.canvas(512, 128), lx = lab.getContext('2d');
      lx.font = '800 84px "Barlow Condensed", "Arial Narrow", sans-serif'; lx.fillStyle = '#fff3e0'; lx.textBaseline = 'middle';
      lx.fillText('OFF', 24, 66); lx.textAlign = 'right'; lx.fillText('ON', 488, 66);
      const label = new T.Mesh(new T.PlaneGeometry(4.4, 1.1), new T.MeshStandardMaterial({ map: HW.tex.three(lab), transparent: true, roughness: 0.6 }));
      label.position.set(0, sy + 1.72, south + 0.015);
      sw.add(label);
      this.switchKnob = knob; this.switchBase = 0;

      // START HERE on lane C, south arm
      const f = L.path.frame(L.startS, {});
      const start = new T.Mesh(new T.PlaneGeometry(W * 0.8, W * 1.6), new T.MeshStandardMaterial({ map: HW.tex.three(startCanvas()), transparent: true, depthWrite: false, roughness: 0.5 }));
      start.rotation.x = -Math.PI / 2;
      start.position.set(f.px, h0 + 0.02, f.pz + 1.2);
      g.add(start);

      PL.markAll(g);
      g.traverse((o) => { if (o.isMesh) { o.receiveShadow = o !== dome && o !== lamp; o.castShadow = o.receiveShadow && o !== start && o !== label && o !== lid; } });
      this.gearPivot = gearPivot;
      this.group = g;
      scene.add(g);
      return g;
    },

    update(dt, sim) {
      if (!this.switchKnob) return;
      const st = sim.power.state, a = st.wheelAngle, w = sim.power.omegaW;
      for (const piv of this.wheels) piv.rotation.y = -a;          // clockwise seen from above
      this.gearPivot.rotation.y = a;                                // the idler turns the other way
      // spokes smear once the wheel turns faster than the eye can follow
      const fast = Math.abs(w) > 25;
      for (const piv of this.wheels) setSpin(piv, fast);
      // the running light brightens with the motor, not just with the switch
      this.lampMat.emissiveIntensity = st.on ? 1.2 + Math.min(1, Math.abs(w) / 40) * 1.6 : 0;
      // slide switch
      const target = this.switchBase + (st.on ? 0.9 : -0.9);
      this.switchKnob.position.x += (target - this.switchKnob.position.x) * Math.min(1, dt * 18);
    },
  };
})(window.HW);
