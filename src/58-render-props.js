// 58-render-props.js - the working parts of a set, drawn: power booster housings and their
// foam wheels, the launcher plunger, finish arches and the hazards. (The V2791 hub draws
// itself in 54-render-hub.js.) Everything here reads the layout the physics uses, so what
// you see is what the cars hit.
(function (HW) {
  const TRACK_ORANGE = 0xec5c0a;
  const COND = '"Barlow Condensed", "Arial Narrow", sans-serif';

  // Wood with a figure: long grain, cathedral arches, pores, a few knots, optional plank joints.
  // Returns matching colour and bump maps. (lit: base lightness, planks: joints across V)
  function wood(seed, hue, sat, lit, planks) {
    const W = 1024, H = 512, r = HW.rng(seed), cc = HW.tex.canvas(W, H), x = cc.getContext('2d'), hc = HW.tex.canvas(W, H), h = hc.getContext('2d');
    h.fillStyle = '#909090'; h.fillRect(0, 0, W, H);
    const n = planks || 1, ph = H / n;
    for (let p = 0; p < n; p++) {
      const y0 = p * ph, L = lit + (r() - 0.5) * 7;
      x.save(); x.beginPath(); x.rect(0, y0, W, ph); x.clip();
      x.fillStyle = `hsl(${hue + (r() - 0.5) * 5},${sat}%,${L}%)`; x.fillRect(0, y0, W, ph);
      const cy = y0 + ph * (0.3 + r() * 0.4), cx = r() * W;
      for (let i = 0; i < 40; i++) {
        const a = 0.06 + r() * 0.16, dk = r() < 0.75;
        x.strokeStyle = dk ? `hsla(${hue - 6},${sat + 6}%,${L - 18}%,${a})` : `hsla(${hue + 6},${sat}%,${L + 14}%,${a})`;
        x.lineWidth = 0.6 + r() * 2.4;
        const off = (i / 40 - 0.5) * ph * 1.3, bend = Math.exp(-Math.abs(off) / (ph * 0.22)) * ph * 0.3 * Math.sign(off || 1);
        x.beginPath();
        for (let k = 0; k <= W; k += 24) {
          const yy = cy + off + bend * Math.exp(-(((k - cx) / 260) ** 2)) + Math.sin(k * 0.009 + p * 3) * 3 + Math.sin(k * 0.031 + i) * 0.8;
          if (k) x.lineTo(k, yy); else x.moveTo(k, yy);
        }
        x.stroke();
      }
      for (let i = 0; i < 620 / n; i++) {
        const px = r() * W, py = y0 + r() * ph, l = 6 + r() * 26;
        x.fillStyle = `hsla(${hue - 8},${sat}%,${L - 26}%,${0.12 + r() * 0.25})`; x.fillRect(px, py, l, 1);
        h.fillStyle = `rgba(60,60,60,${0.2 + r() * 0.4})`; h.fillRect(px, py, l, 1.2);
      }
      x.restore();
      if (p) { x.fillStyle = 'rgba(30,12,4,.55)'; x.fillRect(0, y0 - 1, W, 2); h.fillStyle = '#303030'; h.fillRect(0, y0 - 1.5, W, 3); }
    }
    return { map: HW.tex.three(cc), normalMap: HW.tex.three(HW.tex.normalFrom(hc, 1.2), { srgb: false }) };
  }

  // Clothbound and paperback covers: muted inks, a title block, a rule, a small device, worn edges.
  // The left strip of the canvas is the spine, the rest is the front board.
  const TITLES = [['THE LONG WAY', 'HOME'], ['ROAD ATLAS', '1999'], ['SMALL ENGINE', 'REPAIR'], ['THE PAPER', 'MOON'], ['HOUSE PLANTS', 'A to Z'], ['WINTER', 'HARBOUR'], ['BREAD', '& SALT'], ['A HISTORY', 'OF GLUE'], ['THE LAST', 'GARAGE'], ['BIRDS OF', 'THE COAST']];
  const INKS = [['#7c2f24', '#ecd9b0'], ['#1f3d4a', '#e4c987'], ['#c29a45', '#3a2212'], ['#38482f', '#eadfbe'], ['#5f6f7c', '#f0e2c4'], ['#22283f', '#d9a441'], ['#8a4b2a', '#f3e3c3'], ['#4f2436', '#e2bf8e']];
  function bookCanvas(hue) {
    const c = HW.tex.canvas(512, 640), x = c.getContext('2d'), r = HW.rng(1 + Math.floor(hue * 99991));
    const [ink, foil] = INKS[Math.floor(r() * INKS.length)], [t1, t2] = TITLES[Math.floor(r() * TITLES.length)];
    x.fillStyle = ink; x.fillRect(0, 0, 512, 640);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; if (i % 2) x.fillRect(r() * 512, r() * 640, 14, 1); else x.fillRect(r() * 512, r() * 640, 1, 14); }
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(30, 0, 5, 640);                  // the hinge
    x.strokeStyle = foil; x.lineWidth = 4; x.strokeRect(66, 32, 412, 576); x.lineWidth = 1.5; x.strokeRect(76, 42, 392, 556);
    x.fillStyle = foil; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 60px Georgia, "Times New Roman", serif'; x.fillText(t1, 272, 150, 360); x.fillText(t2, 272, 222, 360);
    x.fillRect(222, 270, 100, 3);
    x.save(); x.translate(272, 390);
    const kind = Math.floor(r() * 3);
    if (kind === 0) for (let k = 0; k < 16; k++) { x.rotate(Math.PI / 8); x.fillRect(-2, 34, 4, k % 2 ? 40 : 62); }
    else if (kind === 1) for (let k = 0; k < 4; k++) { x.lineWidth = 5; x.strokeStyle = foil; x.beginPath(); x.arc(0, 30, 22 + k * 20, Math.PI, 0); x.stroke(); }
    else { x.rotate(Math.PI / 4); x.fillRect(-46, -46, 92, 92); x.fillStyle = ink; x.fillRect(-32, -32, 64, 64); }
    x.restore();
    x.fillStyle = foil; x.font = '600 28px Georgia, "Times New Roman", serif'; x.fillText(['M. HOLLIS', 'R. A. PENN', 'J. OKAFOR', 'E. LINDQVIST'][Math.floor(r() * 4)], 272, 552);
    x.strokeStyle = 'rgba(255,245,225,.3)'; x.lineWidth = 5; x.strokeRect(1, 1, 510, 638);
    return { canvas: c, ink };
  }
  function pagesCanvas() {
    const c = HW.tex.canvas(256, 64), x = c.getContext('2d'), r = HW.rng(31);
    x.fillStyle = '#e9ddc0'; x.fillRect(0, 0, 256, 64);
    for (let y = 0; y < 64; y += 1.5) { x.fillStyle = `rgba(${r() < 0.5 ? '120,95,55' : '255,250,235'},${0.1 + r() * 0.35})`; x.fillRect(0, y, 256, 0.8); }
    return c;
  }
  // corrugated card: faint flutes, a printed mark, scuffs
  function cardCanvas() {
    const c = HW.tex.canvas(512, 512), x = c.getContext('2d'), r = HW.rng(88);
    x.fillStyle = '#b98f5c'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 8) { x.fillStyle = 'rgba(90,55,20,.09)'; x.fillRect(i, 0, 3, 512); }
    for (let i = 0; i < 900; i++) { x.fillStyle = r() < 0.5 ? 'rgba(70,40,15,.12)' : 'rgba(255,235,200,.12)'; x.fillRect(r() * 512, r() * 512, 2 + r() * 12, 1); }
    x.fillStyle = 'rgba(60,30,14,.75)'; x.textAlign = 'center'; x.font = '800 62px ' + COND; x.fillText('THIS WAY UP', 256, 400);
    for (const k of [176, 336]) { x.beginPath(); x.moveTo(k, 190); x.lineTo(k + 44, 250); x.lineTo(k + 16, 250); x.lineTo(k + 16, 330); x.lineTo(k - 16, 330); x.lineTo(k - 16, 250); x.lineTo(k - 44, 250); x.fill(); }
    return c;
  }
  // the sticker on a booster housing: hazard edge, name, chevrons that point down the track
  function boostCanvas() {
    const c = HW.tex.canvas(512, 160), x = c.getContext('2d');
    x.fillStyle = '#fff3da'; x.beginPath(); x.roundRect(2, 2, 508, 156, 26); x.fill();
    x.save(); x.beginPath(); x.roundRect(12, 12, 488, 136, 18); x.clip(); x.fillStyle = '#12246b'; x.fillRect(0, 0, 512, 160);
    x.fillStyle = '#ffc21a'; for (let k = -2; k < 20; k++) { x.beginPath(); x.moveTo(k * 32, 148); x.lineTo(k * 32 + 16, 148); x.lineTo(k * 32 + 30, 122); x.lineTo(k * 32 + 14, 122); x.fill(); }
    x.transform(1, 0, -0.2, 1, 24, 0); x.font = '900 78px "Racing Sans One", "Arial Black", Impact, sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#fffaf0'; x.fillText('BOOST', 34, 72, 290);
    x.fillStyle = '#ff5a10'; for (let k = 0; k < 3; k++) { const a = 350 + k * 40; x.beginPath(); x.moveTo(a, 34); x.lineTo(a + 18, 34); x.lineTo(a + 44, 70); x.lineTo(a + 18, 106); x.lineTo(a, 106); x.lineTo(a + 26, 70); x.fill(); }
    x.restore();
    return c;
  }

  function checkerCanvas(text) {
    const c = HW.tex.canvas(512, 96), x = c.getContext('2d');
    for (let i = 0; i < 32; i++) for (let j = 0; j < 6; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f4f1e8'; x.fillRect(i * 16, j * 16, 16, 16); }
    x.fillStyle = 'rgba(12,12,12,.82)'; x.fillRect(96, 18, 320, 60);
    x.font = '700 46px "Barlow Condensed", "Arial Narrow", sans-serif'; x.fillStyle = '#ffd23f'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 256, 50);
    return c;
  }

  HW.renderProps = {
    build(scene, sim) {
      const T = window.THREE, X = window.THREEX, L = sim.layout;
      const g = new T.Group();
      const red = HW.renderTrack.worn(new T.MeshPhysicalMaterial({ color: 0xba1019, roughness: 0.46, clearcoat: 0.12, clearcoatRoughness: 0.4, specularIntensity: 0.4, envMapIntensity: 0.5 }), [0.3, 0.4, 0.1], [0.62, 0.27, 0.23]);
      // the wear is looked up by world position, so a part that swings keeps a plain shell
      const strike = new T.MeshPhysicalMaterial({ color: 0xba1019, roughness: 0.46, clearcoat: 0.12, clearcoatRoughness: 0.4, specularIntensity: 0.4, envMapIntensity: 0.5 });
      const blue = new T.MeshPhysicalMaterial({ color: HW.renderTrack.BLUE || 0x142f86, roughness: 0.42, clearcoat: 0.3 });
      const black = new T.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.6 });
      const grey = new T.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.6 });
      const orange = new T.MeshPhysicalMaterial({ color: TRACK_ORANGE, roughness: 0.38, clearcoat: 0.18 });
      const yellow = new T.MeshPhysicalMaterial({ color: 0xffb80c, roughness: 0.38, clearcoat: 0.4 });
      const place = (m, b) => { m.position.set(b.c[0], b.c[1], b.c[2]); if (b.q) m.quaternion.set(b.q.x, b.q.y, b.q.z, b.q.w); return m; };

      // furniture: the room the set is built through (37-furniture.js places it)
      // painted only when a set has furniture, so the other sets do not pay for it
      const furnished = (L.solids || []).some((b) => b.furniture);
      const FURN = !furnished ? {} : {
        tabletop: new T.MeshPhysicalMaterial(Object.assign({ roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.7 }, wood(5, 26, 40, 35, 5))),
        tableleg: new T.MeshPhysicalMaterial(Object.assign({ roughness: 0.52, clearcoat: 0.2 }, wood(6, 23, 34, 27, 1))),
        // milk paint over wood: the grain still reads through it
        chair: HW.renderTrack.worn(new T.MeshPhysicalMaterial({ color: 0x55786a, roughness: 0.58, clearcoat: 0.12 }), [0.35, 1, 0.12], [0.42, 0.27, 0.14], [0.42, 0.72]),
        cardboard: new T.MeshStandardMaterial({ map: HW.tex.three(cardCanvas()), roughness: 0.94 }),
        tape: new T.MeshPhysicalMaterial({ color: 0xb98a48, roughness: 0.3, clearcoat: 0.4 }),
        pages: new T.MeshStandardMaterial({ map: HW.tex.three(pagesCanvas()), roughness: 0.9 }),
        mug: new T.MeshPhysicalMaterial({ color: 0xefe8da, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.12, side: T.DoubleSide }),
        glaze: new T.MeshPhysicalMaterial({ color: 0x1f4a6b, roughness: 0.22, clearcoat: 0.7 }),
        coffee: new T.MeshStandardMaterial({ color: 0x241108, roughness: 0.12 }),
      };
      if (furnished) FURN.chair.normalMap = FURN.tableleg.normalMap;
      // grain runs along a board, whichever way the box lies: turn the UVs so U follows the long side
      const boardUV = (geo, b, scale) => {
        const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, h = b.h;
        const ax = h[0] >= h[1] && h[0] >= h[2] ? 0 : h[1] >= h[2] ? 1 : 2, q = [0, 0, 0];
        for (let i = 0; i < P.count; i++) {
          q[0] = P.getX(i); q[1] = P.getY(i); q[2] = P.getZ(i);
          const n = [Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))], face = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2;
          let v = [0, 1, 2].find((k) => k !== ax && k !== face);
          U.setXY(i, q[face === ax ? (ax + 1) % 3 : ax] / scale, q[v] / (scale * 0.5));
        }
        return geo;
      };
      // furniture is turned and slatted here; the solid the cars hit stays the plain box
      const shade = HW.rng(23), tint = (mat) => { const c = mat.clone(); c.onBeforeCompile = mat.onBeforeCompile; c.customProgramCacheKey = mat.customProgramCacheKey; c.color.multiplyScalar(0.94 + shade() * 0.12); return c; };
      const plank = (w, h, l, rad) => new X.RoundedBoxGeometry(w, h, l, 3, Math.min(rad, w * 0.45, h * 0.45, l * 0.45));
      const joinery = (b) => {
        const h = b.h, mat = tint(FURN[b.look] || FURN.chair), thin = h[0] < h[2] ? 0 : 2, wide = 2 - thin;
        if (b.look === 'chair' && h[1] > 8 && h[wide] > 8) {        // the back: two posts, a crest rail, two slats
          const grp = new T.Group(), t = h[thin] * 2, pw = 3.4, W2 = h[wide];
          const put = (w, hh, d, along, y) => { const geo = thin ? plank(w, hh, d, 0.8) : plank(d, hh, w, 0.8), q = new T.Mesh(boardUV(geo, { h: thin ? [w, hh, d] : [d, hh, w] }, 40), mat); q.position.set(thin ? along : 0, y, thin ? 0 : along); grp.add(q); };
          for (const sg of [-1, 1]) put(pw, h[1] * 2, t, sg * (W2 - pw / 2), 0);
          for (const [y, hh] of [[0.78, 0.3], [0.2, 0.2], [-0.34, 0.2]]) put(2 * W2 - pw, h[1] * hh, t * 0.62, 0, h[1] * y);
          return grp;
        }
        const geo = boardUV(plank(h[0] * 2, h[1] * 2, h[2] * 2, 1.2), b, b.look === 'tabletop' ? 80 : 40);
        if (h[1] > 3 * Math.max(h[0], h[2])) {                        // a leg tapers to its foot
          const P = geo.attributes.position;
          for (let i = 0; i < P.count; i++) { const k = 1 - 0.18 * (0.5 - P.getY(i) / (2 * h[1])); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); }
        }
        return new T.Mesh(geo, mat);
      };
      for (const b of L.solids || []) {
        if (!b.furniture) continue;
        let m;
        if (b.look === 'book') {
          // a page block between two boards that overhang it, and a rounded spine on the left
          const bk = bookCanvas(b.hue), w = b.h[0] * 2, t = b.h[1] * 2, l = b.h[2] * 2, bd = Math.min(0.22, t * 0.16);
          const front = new T.MeshPhysicalMaterial({ map: HW.tex.three(bk.canvas), roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5 });
          const cloth = new T.MeshStandardMaterial({ color: bk.ink, roughness: 0.75 });
          m = new T.Group();
          const block = new T.Mesh(new T.BoxGeometry(w - 0.7, t - 2 * bd, l - 0.8), FURN.pages); block.position.x = 0.05;
          const top = new T.Mesh(new X.RoundedBoxGeometry(w, bd, l, 2, bd * 0.4), cloth); top.position.y = b.h[1] - bd / 2;
          const bot = top.clone(); bot.position.y = -top.position.y;
          const art = new T.Mesh(new T.PlaneGeometry(w - 0.12, l - 0.12), front); art.rotation.x = -Math.PI / 2; art.position.y = b.h[1] + 0.006;
          const spine = new T.Mesh(new T.CylinderGeometry(t / 2, t / 2, l, 20, 1, false, Math.PI, Math.PI), cloth);
          spine.rotation.x = Math.PI / 2; spine.scale.x = 0.28; spine.position.x = -w / 2 + 0.12;
          m.add(block, top, bot, art, spine);
        } else if (b.look === 'mug') {
          m = new T.Group();
          const R = b.h[0], H = b.h[1], V = (p, q) => new T.Vector2(p, q);
          const cup = new T.Mesh(new T.LatheGeometry([V(0.01, -H + 0.25), V(R * 0.7, -H + 0.25), V(R * 0.74, -H), V(R * 0.84, -H), V(R * 0.95, -H + 0.5), V(R, -H * 0.4), V(R, H - 0.18), V(R - 0.1, H - 0.03), V(R - 0.25, H), V(R - 0.38, H - 0.06), V(R - 0.42, H - 0.3), V(R - 0.42, -H + 0.8), V(0.01, -H + 0.6)], 48), FURN.mug);
          const base = new T.Mesh(new T.CylinderGeometry(R + 0.015, R + 0.015, H * 0.5, 48, 1, true), FURN.glaze); base.position.y = H * 0.1;
          const coffee = new T.Mesh(new T.CircleGeometry(R - 0.42, 32), FURN.coffee); coffee.rotation.x = -Math.PI / 2; coffee.position.y = H * 0.7;
          const handle = new T.Mesh(new T.TorusGeometry(H * 0.45, 0.42, 14, 30, Math.PI), FURN.mug); handle.rotation.z = -Math.PI / 2; handle.position.x = R - 0.1;
          m.add(cup, base, coffee, handle);
        } else if (b.look !== 'cardboard') {
          m = joinery(b);
        } else {
          m = new T.Mesh(new X.RoundedBoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, 2, 0.05), FURN.cardboard);
          if (b.label) {
            const tape = new T.Mesh(new T.BoxGeometry(3.2, 0.06, b.h[2] * 2 + 0.2), FURN.tape);
            tape.position.y = b.h[1] + 0.03;
            m.add(tape);
          }
        }
        g.add(place(m, b));
      }

      // booster housings, decks and foam wheels
      const boostMat = new T.MeshPhysicalMaterial({ map: HW.tex.three(boostCanvas()), transparent: true, roughness: 0.4, clearcoat: 0.3 });
      for (const b of L.solids || []) {
        if (b.kind === 'housing') {
          // red shell on a blue skirt, a screw in each outer corner, a sticker on the outer edge
          const hs = new T.Group(), top = b.h[1], S = HW.renderHub.foamKit().steel;
          hs.add(new T.Mesh(new X.RoundedBoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, 4, 0.25), red));
          const skirt = new T.Mesh(new X.RoundedBoxGeometry(b.h[0] * 2 + 0.16, 0.34, b.h[2] * 2 + 0.16, 2, 0.1), blue); skirt.position.y = -top + 0.17; hs.add(skirt);
          for (const ax of [-1, 1]) for (const az of [-1, 1]) {
            const sc = new T.Mesh(new T.CylinderGeometry(0.2, 0.23, 0.08, 14), S); sc.position.set(ax * (b.h[0] - 0.45), top + 0.03, az * (b.h[2] - 0.45)); hs.add(sc);
          }
          const tag = new T.Mesh(new T.PlaneGeometry(Math.min(3.8, b.h[0] * 1.5), Math.min(3.8, b.h[0] * 1.5) * 160 / 512), boostMat);
          tag.rotation.x = -Math.PI / 2; tag.position.set(0, top + 0.012, b.h[2] - 0.75); hs.add(tag);
          g.add(place(hs, b));
        } else if (b.kind === 'boosterDeck') {
          g.add(place(new T.Mesh(new T.BoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2), orange), b));
        }
      }
      this.wheels = [];
      for (const w of L.wheels) {
        if (!w.track) continue;                                   // hub wheels belong to the hub
        const base = new T.Group(), piv = HW.renderHub.boosterWheel(L.foamR);
        base.position.set(w.pos[0], w.pos[1], w.pos[2]);
        if (w.axis) base.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(w.axis[0], w.axis[1], w.axis[2]));
        piv.position.y = 0.05;
        base.add(piv);
        piv.userData.spin = w.spin || 1;
        g.add(base);
        this.wheels.push(piv);
      }

      // launchers: a plunger rod and knob behind the rest position
      this.plungers = [];
      for (const ln of L.launchers) {
        const f = ln.track.frame(0, {});
        const q = HW.Q.fromBasis({ x: f.rx, y: f.ry, z: f.rz }, { x: f.ux, y: f.uy, z: f.uz }, { x: -f.tx, y: -f.ty, z: -f.tz });
        const grp = new T.Group();
        grp.position.set(f.px, f.py, f.pz); grp.quaternion.set(q.x, q.y, q.z, q.w);
        const body = new T.Mesh(new X.RoundedBoxGeometry(5.4, 2.2, 6, 3, 0.3), red);        // the launcher box behind the lane
        body.position.set(0, 1.0, 3.2);
        const head = new T.Mesh(new X.RoundedBoxGeometry(2.4, 0.9, 0.6, 2, 0.12), black);  // pushes the car's tail
        head.position.set(0, 0.55, 0);
        const rod = new T.Mesh(new T.CylinderGeometry(0.22, 0.22, 7, 10), grey);
        rod.rotation.x = Math.PI / 2; rod.position.set(0, 0.8, 3.5);
        const knob = new T.Mesh(new T.SphereGeometry(0.9, 16, 12), yellow);
        knob.position.set(0, 0.8, 7.2);
        const collar = new T.Mesh(new T.CylinderGeometry(0.5, 0.62, 0.5, 18), blue); collar.rotation.x = Math.PI / 2; collar.position.set(0, 0.8, 6.4);
        const slider = new T.Group(); slider.add(head, rod, knob, collar);
        const plinth = new T.Mesh(new X.RoundedBoxGeometry(5.7, 0.4, 6.3, 2, 0.12), blue); plinth.position.set(0, 0.1, 3.2);
        const tag = new T.Mesh(new T.PlaneGeometry(4.2, 4.2 * 160 / 512), boostMat); tag.rotation.x = -Math.PI / 2; tag.position.set(0, 2.112, 4.6);
        for (let k = 0; k < 4; k++) { const rb = new T.Mesh(new X.RoundedBoxGeometry(4.2, 0.16, 0.2, 2, 0.06), red); rb.position.set(0, 2.13, 1 + k * 0.55); grp.add(rb); }
        grp.add(body, plinth, tag, slider);
        g.add(grp);
        this.plungers.push({ ln, slider, restZ: -(ln.s - 3.5) });
      }

      // finish arches over every finish gate
      const banner = new T.MeshBasicMaterial({ map: HW.tex.three(checkerCanvas('FINISH'), { srgb: true }), side: T.DoubleSide });
      for (const tr of L.tracks) for (const gt of tr.gates) {
        if (gt.kind !== 'finish') continue;
        const f = tr.frame(gt.s, {}), w = L.dims.W / 2 + L.dims.wallT + 1.2, hgt = 7;
        for (const sg of [-1, 1]) {
          const post = new T.Mesh(new X.RoundedBoxGeometry(0.7, hgt, 0.7, 2, 0.15), blue);
          post.position.set(f.px + f.rx * w * sg, f.py + hgt / 2 - 0.2, f.pz + f.rz * w * sg);
          g.add(post);
        }
        const plate = new T.Mesh(new T.PlaneGeometry(2 * w + 0.7, (2 * w + 0.7) * 96 / 512 * 1.6), banner);
        plate.position.set(f.px, f.py + hgt - 0.6, f.pz);
        plate.lookAt(plate.position.x - f.tx, plate.position.y, plate.position.z - f.tz);
        g.add(plate);
      }

      // hazards: a frame holding the pivot, and the moving arm + head (updated every frame)
      this.hazards = [];
      for (const hz of L.hazards) {
        const grp = new T.Group();
        const p = hz.pivot;
        if (hz.type === 'hammer') {
          const f = hz.track.frame(hz.s, {}), w = L.dims.W / 2 + 3.2;
          for (const sg of [-1, 1]) {
            const post = new T.Mesh(new X.RoundedBoxGeometry(0.8, p[1] + 0.6, 0.8, 2, 0.15), blue);
            const foot = new T.Mesh(new X.RoundedBoxGeometry(2.6, 0.5, 4.2, 2, 0.18), blue);
            foot.position.set(p[0] + f.rx * w * sg, 0.27, p[2] + f.rz * w * sg); grp.add(foot);
            post.position.set(p[0] + f.rx * w * sg, (p[1] + 0.6) / 2, p[2] + f.rz * w * sg);
            grp.add(post);
          }
          const bar = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 2 * w + 0.8, 12), grey);
          bar.position.set(p[0], p[1], p[2]);
          bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(f.rx, f.ry, f.rz));
          grp.add(bar);
        } else {
          const hub = new T.Mesh(new T.CylinderGeometry(0.7, 0.9, p[1] + 0.8, 16), black);
          hub.position.set(p[0], (p[1] + 0.8) / 2, p[2]);
          grp.add(hub);
        }
        // the moving part, in the hazard box's own axes (a0 = axis, a1 = arm, a2)
        const mover = new T.Group();
        const head = new T.Mesh(new X.RoundedBoxGeometry(hz.half[0] * 2, hz.half[1] * 2, hz.half[2] * 2, 2, 0.2), hz.type === 'hammer' ? strike : yellow);
        mover.add(head);
        if (hz.type === 'hammer') {
          const arm = new T.Mesh(new T.BoxGeometry(0.35, hz.armLen - hz.half[1], 0.35), grey);
          arm.position.y = -(hz.armLen - hz.half[1]) / 2 - hz.half[1];
          mover.add(arm);
          // striking faces and a warning band round the head
          const band = new T.Mesh(new X.RoundedBoxGeometry(hz.half[0] * 2 + 0.08, hz.half[1] * 0.5, hz.half[2] * 2 + 0.08, 2, 0.06), yellow);
          mover.add(band);
        }
        grp.add(mover);
        g.add(grp);
        this.hazards.push({ hz, mover });
      }

      g.traverse((o) => { if (o.isMesh && o.material !== banner) { o.castShadow = true; o.receiveShadow = true; } });
      scene.add(g);
      this.group = g;
      this.update(0, sim);                                      // movers start where the physics has them
      return g;
    },

    update(dt, sim) {
      const a = sim.power.state.wheelAngle;
      const fast = Math.abs(sim.power.omegaW || 0) > 25;
      for (const piv of this.wheels || []) { piv.rotation.y = -a * piv.userData.spin; HW.renderHub.setSpin(piv, fast); }
      for (const p of this.plungers || []) p.slider.position.z = p.restZ + (p.ln.pull || 0);
      for (const { hz, mover } of this.hazards || []) {
        const b = hz.box;
        if (!b) continue;
        mover.position.set(b.c.x, b.c.y, b.c.z);
        mover.quaternion.set(b.q.x, b.q.y, b.q.z, b.q.w);
      }
    },
  };
})(window.HW);
