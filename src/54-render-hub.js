// 54-render-hub.js - the red V2791 hub: plus-shaped body, orange lane floors forming the #,
// lane walls, four foam booster wheels (spoked yellow caps, all turning clockwise seen
// from above), the idler gear under a clear dome, and the battery box with its working
// ON/OFF slide switch and its running light. The foam wheel is shared with the add-on boosters
// (boosterWheel). Geometry comes from layout.hub, which the Rapier colliders use too.
(function (HW) {
  function roundedRectShape(T, x0, y0, x1, y1, r) {
    const s = new T.Shape();
    s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
    s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    return s;
  }
  // plus outline with rounded outer corners and filleted inner corners (x right, y = -z world)
  function plusShape(T, a, L, ro, ri) {
    const s = new T.Shape();
    s.moveTo(-a + ro, L);
    s.lineTo(a - ro, L); s.quadraticCurveTo(a, L, a, L - ro);
    s.lineTo(a, a + ri); s.quadraticCurveTo(a, a, a + ri, a);
    s.lineTo(L - ro, a); s.quadraticCurveTo(L, a, L, a - ro);
    s.lineTo(L, -a + ro); s.quadraticCurveTo(L, -a, L - ro, -a);
    s.lineTo(a + ri, -a); s.quadraticCurveTo(a, -a, a, -a - ri);
    s.lineTo(a, -L + ro); s.quadraticCurveTo(a, -L, a - ro, -L);
    s.lineTo(-a + ro, -L); s.quadraticCurveTo(-a, -L, -a, -L + ro);
    s.lineTo(-a, -a - ri); s.quadraticCurveTo(-a, -a, -a - ri, -a);
    s.lineTo(-L + ro, -a); s.quadraticCurveTo(-L, -a, -L, -a + ro);
    s.lineTo(-L, a - ro); s.quadraticCurveTo(-L, a, -L + ro, a);
    s.lineTo(-a - ri, a); s.quadraticCurveTo(-a, a, -a, a + ri);
    s.lineTo(-a, L - ro); s.quadraticCurveTo(-a, L, -a + ro, L);
    return s;
  }

  // the cap while it spins: spokes smear into concentric bands
  function smearCanvas() {
    const S = 256, c = HW.tex.canvas(S, S), x = c.getContext('2d');
    const g = x.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
    for (const [k, col] of [[0, '#7a5a08'], [0.2, '#c08d10'], [0.3, '#b07f10'], [0.72, '#c4930f'], [0.8, '#f0b40a'], [0.97, '#ffc928'], [1, '#a87a06']]) g.addColorStop(k, col);
    x.fillStyle = g; x.fillRect(0, 0, S, S);
    return c;
  }

  // foam: open cells of many sizes pressed into a flat height field, plus a mottled colour where
  // the surface is worn, which is also what lets the eye see the wheel turning
  let foamKit = null;
  function foam() {
    if (foamKit) return foamKit;
    const T = window.THREE, S = 512, H = 128, rng = HW.rng(4242);
    const hc = HW.tex.canvas(S, H), h = hc.getContext('2d'), cc = HW.tex.canvas(S, H), c = cc.getContext('2d');
    h.fillStyle = '#b0b0b0'; h.fillRect(0, 0, S, H); c.fillStyle = '#4a4b50'; c.fillRect(0, 0, S, H);
    for (let i = 0; i < 60; i++) {
      const x = rng() * S, y = rng() * H, r = 10 + rng() * 34, g = c.createRadialGradient(x, y, 0, x, y, r), l = rng() < 0.6;
      g.addColorStop(0, l ? 'rgba(122,118,112,.28)' : 'rgba(20,20,24,.35)'); g.addColorStop(1, 'rgba(80,80,80,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 5200; i++) {
      const x = rng() * S, y = rng() * H, r = 0.7 + rng() * rng() * 2.6;
      h.fillStyle = `rgba(20,20,20,${0.35 + rng() * 0.5})`; h.beginPath(); h.arc(x, y, r, 0, 6.3); h.fill();
      c.fillStyle = `rgba(14,14,18,${0.2 + rng() * 0.4})`; c.beginPath(); c.arc(x, y, r * 0.9, 0, 6.3); c.fill();
    }
    const mat = new T.MeshStandardMaterial({ map: HW.tex.three(cc), normalMap: HW.tex.three(HW.tex.normalFrom(hc, 2.2), { srgb: false }), normalScale: new T.Vector2(1.1, 1.1), roughness: 1, envMapIntensity: 0.4 });
    mat.map.repeat.set(3, 1); mat.normalMap.repeat.set(3, 1);
    foamKit = {
      foam: mat,
      rubber: new T.MeshStandardMaterial({ color: 0x1d1e21, roughness: 0.7 }),
      cap: new T.MeshPhysicalMaterial({ color: 0xffb80c, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
      well: new T.MeshStandardMaterial({ color: 0x3a2a08, roughness: 0.85 }),
      steel: new T.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.28, metalness: 0.9 }),
      smear: new T.MeshPhysicalMaterial({ map: HW.tex.three(smearCanvas()), roughness: 0.4, clearcoat: 0.3 }),
    };
    return foamKit;
  }

  // One booster wheel, standing on y = 0: a foam tyre with worn shoulders, a moulded yellow cap
  // with five spokes over a dark well, a steel axle. spokes / smear swap with speed.
  function boosterWheel(fr) {
    const T = window.THREE, X = window.THREEX, M = foam(), piv = new T.Group();
    const V = (a, b) => new T.Vector2(a, b), R = fr * 0.68;
    const tyre = new T.Mesh(new T.LatheGeometry([V(0.01, 0), V(fr - 0.24, 0), V(fr - 0.07, 0.07), V(fr, 0.24), V(fr, 0.62), V(fr, 1.06), V(fr - 0.07, 1.23), V(fr - 0.24, 1.3), V(R + 0.06, 1.3), V(R, 1.24), V(R, 0.9)], 56), M.foam);
    const well = new T.Mesh(new T.CylinderGeometry(R, R, 0.1, 36), M.well); well.position.y = 1.0;
    const parts = [];
    const ring = new T.LatheGeometry([V(R * 0.84, 1.04), V(R * 0.84, 1.33), V(R * 0.88, 1.39), V(R * 0.98, 1.39), V(R * 1.03, 1.33), V(R * 1.03, 1.2)], 48);
    parts.push(ring.toNonIndexed());
    for (let k = 0; k < 5; k++) {
      const sp = new X.RoundedBoxGeometry(R * 0.72, 0.26, R * 0.24, 2, 0.08);
      sp.translate(R * 0.5, 1.2, 0); sp.rotateY((k * Math.PI * 2) / 5);
      parts.push(sp.index ? sp.toNonIndexed() : sp);
    }
    const boss = new T.LatheGeometry([V(R * 0.34, 1.05), V(R * 0.32, 1.42), V(R * 0.26, 1.48), V(0.001, 1.48)], 28);
    parts.push(boss.toNonIndexed());
    const spokes = new T.Mesh(X.mergeGeometries(parts), M.cap);
    const smear = new T.Group();
    const disc = new T.Mesh(new T.CircleGeometry(R * 0.9, 40), M.smear); disc.rotation.x = -Math.PI / 2; disc.position.y = 1.31;
    const rim = new T.Mesh(ring, M.cap), hub = new T.Mesh(boss, M.cap);
    smear.add(disc, rim, hub); smear.visible = false;
    const axle = new T.Mesh(new T.CylinderGeometry(R * 0.11, R * 0.11, 0.3, 14), M.steel); axle.position.y = 1.5;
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
    boosterWheel, setSpin, foamKit: foam,

    build(scene, L) {
      if (!L.hub) { this.switchKnob = null; return; }
      const T = window.THREE, X = window.THREEX, hub = L.hub, h0 = hub.deckH, { p, Lh, W } = L.dims;
      const g = new T.Group();
      // a shell that has been round the house: scratched on its shoulders, dusty on top, uneven gloss
      const red = HW.renderTrack.worn(new T.MeshPhysicalMaterial({ color: 0xbe1219, roughness: 0.4, clearcoat: 0.22, clearcoatRoughness: 0.3, specularIntensity: 0.6 }), [0.3, 0.4, 0.1], [0.62, 0.27, 0.23]);
      const darkRed = new T.MeshPhysicalMaterial({ color: 0x8e0c12, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
      const black = new T.MeshPhysicalMaterial({ color: 0x17181c, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
      const grey = new T.MeshPhysicalMaterial({ color: 0x9aa0aa, roughness: 0.35, clearcoat: 0.4 });
      const orange = HW.renderTrack.trackMaterial(false);
      this.mats = { red, black, grey, orange };

      // body: extruded plus, top face at the lane deck
      const bev = 0.35;
      const body = new T.Mesh(new T.ExtrudeGeometry(plusShape(T, hub.armW - bev, Lh - bev, 1.6, 1.8), { depth: h0 - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 4, curveSegments: 10 }), red);
      body.rotation.x = -Math.PI / 2; body.position.y = bev;
      g.add(body);
      // a darker skirt line near the floor, and four rubber feet
      const skirt = new T.Mesh(new T.ExtrudeGeometry(plusShape(T, hub.armW + 0.05, Lh + 0.05, 1.7, 1.7), { depth: 0.5, bevelEnabled: false, curveSegments: 10 }), darkRed);
      skirt.rotation.x = -Math.PI / 2; skirt.position.y = 0;
      g.add(skirt);
      // moulding lines: a raised belt with a dark parting groove above and below it
      for (const [y, dd, off, m] of [[1.05, 0.08, 0.03, darkRed], [1.13, 0.5, 0.09, red], [1.63, 0.08, 0.03, darkRed]]) {
        const belt = new T.Mesh(new T.ExtrudeGeometry(plusShape(T, hub.armW + off, Lh + off, 1.7, 1.7), { depth: dd, bevelEnabled: false, curveSegments: 10 }), m);
        belt.rotation.x = -Math.PI / 2; belt.position.y = y; g.add(belt);
      }

      // lane floors: the # in track orange (C/D and A/B at a hair's different height)
      for (const k of ['C', 'D', 'A', 'B']) {
        const ln = L.lanes[k], ns = ln.dir[2] !== 0;
        // the same moulding texture as the track, running along the lane from its middle outwards
        const geo = new T.PlaneGeometry(W + 0.02, 2 * Lh), uv = geo.attributes.uv, RT = HW.renderTrack;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 2 * Lh / RT.PIECE + (ns ? 0.04 : 0.55), uv.getX(i) * RT.FLOOR_V);
        geo.rotateX(-Math.PI / 2); if (!ns) geo.rotateY(Math.PI / 2);
        const m = new T.Mesh(geo, orange);
        m.position.set(ns ? ln.from[0] : 0, h0 + (ns ? 0.004 : 0.008), ns ? 0 : ln.from[2]);
        g.add(m);
      }
      // walls (merged into one mesh)
      const wallGeos = hub.walls.map((b) => {
        const geo = new X.RoundedBoxGeometry(b.h[0] * 2, b.h[1] * 2 + 0.3, b.h[2] * 2, 2, 0.06);
        geo.translate(b.c[0], b.c[1] - 0.15, b.c[2]);
        return geo;
      });
      const walls = new T.Mesh(X.mergeGeometries(wallGeos), red);
      g.add(walls);

      // centre island with the idler gear under a clear dome
      const isl = hub.island;
      const islMesh = new T.Mesh(new X.RoundedBoxGeometry(isl.h[0] * 2, isl.h[1] * 2, isl.h[2] * 2, 3, 0.25), red);
      islMesh.position.set(isl.c[0], isl.c[1], isl.c[2]);
      g.add(islMesh);
      const gear = new T.Mesh(new T.ExtrudeGeometry(gearShape(T, 0.95, 0.78, 14), { depth: 0.25, bevelEnabled: false }), new T.MeshStandardMaterial({ color: 0xbdb8ad, roughness: 0.55 }));
      gear.rotation.x = -Math.PI / 2; gear.position.set(0, isl.c[1] + isl.h[1] + 0.02, 0);
      const gearPivot = new T.Group(); gearPivot.add(gear); g.add(gearPivot);
      gear.position.set(0, 0, 0); gearPivot.position.set(0, isl.c[1] + isl.h[1] + 0.02, 0);
      const dome = new T.Mesh(new T.SphereGeometry(1.15, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new T.MeshPhysicalMaterial({ color: 0xdfe8ff, roughness: 0.18, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false, envMapIntensity: 0.3 }));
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
      const box = new T.Mesh(new X.RoundedBoxGeometry(bb.h[0] * 2, bb.h[1] * 2, bb.h[2] * 2, 4, 0.45), red);
      box.position.set(bb.c[0], bb.c[1], bb.c[2]);
      g.add(box);
      const lidTex = HW.tex.three(logoCanvas(), { srgb: true });
      const lid = new T.Mesh(new T.PlaneGeometry(bb.h[0] * 1.9, bb.h[0] * 0.95), new T.MeshPhysicalMaterial({ map: lidTex, transparent: true, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.25 }));
      lid.rotation.x = -Math.PI / 2; lid.rotation.z = Math.PI / 4;
      lid.position.set(bb.c[0], bb.c[1] + bb.h[1] + 0.01, bb.c[2]);
      g.add(lid);
      // screws in the lid corners, a grooved battery door on the north face, vents low on the east
      const top = bb.c[1] + bb.h[1], details = new T.Group();
      const add = (geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); details.add(m); return m; };
      const steel = foam().steel, screw = new T.CylinderGeometry(0.26, 0.3, 0.1, 18), cross = new T.BoxGeometry(0.34, 0.03, 0.07);
      for (const ax of [-1, 1]) for (const az of [-1, 1]) {
        const x = bb.c[0] + ax * (bb.h[0] - 0.75), z = bb.c[2] + az * (bb.h[2] - 0.75);
        add(new T.CylinderGeometry(0.42, 0.42, 0.03, 20), darkRed, x, top + 0.005, z);
        add(screw, steel, x, top + 0.04, z);
        add(cross, black, x, top + 0.09, z).rotation.y = ax + az * 0.6; add(cross, black, x, top + 0.09, z).rotation.y = ax + az * 0.6 + Math.PI / 2;
      }
      const east = bb.c[0] + bb.h[0], north = bb.c[2] - bb.h[2];
      add(new X.RoundedBoxGeometry(bb.h[0] * 1.56, bb.h[1] * 1.36, 0.12, 2, 0.05), darkRed, bb.c[0], bb.c[1], north);
      add(new X.RoundedBoxGeometry(bb.h[0] * 1.48, bb.h[1] * 1.28, 0.24, 2, 0.1), red, bb.c[0], bb.c[1], north - 0.02);
      for (let k = 0; k < 5; k++) add(new X.RoundedBoxGeometry(bb.h[0] * 0.6, 0.13, 0.14, 2, 0.05), darkRed, bb.c[0], bb.c[1] + bb.h[1] * 0.42 - k * 0.3, north - 0.16);
      for (let k = 0; k < 4; k++) add(new X.RoundedBoxGeometry(0.1, 0.16, bb.h[2] * 1.3, 2, 0.04), black, east, 1.35 - k * 0.32 + 0.6, bb.c[2]);
      g.add(HW.renderTrack.bake(details));

      // switch on the open east face (the arm hides the south one): a bezel, a deep slot, a chunky
      // ribbed knob and a running light, built facing +z in a group of its own
      const sw = new T.Group(), south = 0, sy = 0;
      sw.position.set(east, 3.7, bb.c[2]); sw.rotation.y = Math.PI / 2; g.add(sw);
      const bezel = new T.Mesh(new X.RoundedBoxGeometry(4.3, 1.75, 0.24, 3, 0.11), black);
      bezel.position.set(0, sy, south + 0.04); bezel.userData.pick = 'switch';
      const slot = new T.Mesh(new X.RoundedBoxGeometry(3.7, 1.15, 0.1, 2, 0.04), new T.MeshStandardMaterial({ color: 0x050506, roughness: 0.95 }));
      slot.position.set(0, sy, south + 0.13); slot.userData.pick = 'switch';
      const kg = [new X.RoundedBoxGeometry(1.75, 1.0, 0.44, 3, 0.12)];
      for (let k = -2; k <= 2; k++) { const rg = new X.RoundedBoxGeometry(0.13, 0.8, 0.2, 2, 0.05); rg.translate(k * 0.28, 0, 0.26); kg.push(rg); }
      const knob = new T.Mesh(X.mergeGeometries(kg), foam().cap);
      knob.name = 'switchKnob';
      knob.position.set(-0.9, sy, south + 0.36);
      knob.userData.pick = 'switch';
      sw.add(bezel, slot, knob);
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
      const start = new T.Mesh(new T.PlaneGeometry(W * 0.8, W * 1.6), new T.MeshBasicMaterial({ map: HW.tex.three(startCanvas()), transparent: true, depthWrite: false }));
      start.rotation.x = -Math.PI / 2;
      start.position.set(f.px, h0 + 0.02, f.pz + 1.2);
      g.add(start);

      g.traverse((o) => { if (o.isMesh && o !== dome && o !== start && o !== label && o !== lid && o !== lamp) { o.castShadow = true; o.receiveShadow = true; } });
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
