// 51b-render-room.js - the house around the set: a corner of a living room (or, for the Kitchen
// Table set, a kitchen) with a skirting board, panelled dado, papered walls, picture rail and a
// ceiling, and a window on the side the sun comes from with a real garden behind the glass. The
// walls stand off behind the track as the opening camera sees it. Drawn only: the physics owns
// the table, the chair, the books and the bin, and nothing here is solid. Everything is built from
// the part kit (51d) and the surfaces (51e) into one mesh per material; the furniture itself is
// in 51f (living room) and 51g (kitchen), the printed artwork in 51i.
(function (HW) {
  const F = -0.45, H = 250, DADO = 88, RAIL = 216;                   // floor, ceiling, top of the panelling, picture rail
  // mouldings: [out from the wall, up, shade] in cm
  const SKIRT = [[0.0, 16.2, 0.9], [0.5, 16.0], [0.75, 15.5], [0.8, 14.9], [1.5, 14.3, 0.75], [1.9, 13.4], [1.95, 12.6], [1.5, 12.0, 0.6], [1.5, 11.7, 0.7], [1.9, 11.5], [2.0, 6], [2.0, 0.9, 0.8], [2.0, 0, 0.35]];
  const CHAIR = [[0, 6.2, 0.8], [2.4, 6.0], [2.9, 5.5], [2.9, 4.8], [2.3, 4.2, 0.7], [1.7, 3.2, 0.6], [1.9, 2.4], [1.9, 1.7], [1.0, 1.0, 0.6], [0.6, 0.2, 0.7], [0, 0, 0.5]];
  const PICT = [[0, 5, 0.7], [1.6, 4.9], [2.2, 4.4], [2.2, 3.8], [1.4, 2.8, 0.6], [1.1, 1.6, 0.6], [1.5, 0.9], [1.1, 0.2, 0.6], [0, 0, 0.4]];
  const PANEL = [[0, 0, 0.55], [0, 0.7, 0.8], [0.5, 1.15], [1.1, 1.0], [1.5, 0.5, 0.65], [1.9, 0.6], [2.3, 0.25, 0.7], [2.5, 0, 0.5]];
  const COVE = [[0, 8, 0.5], [6.5, 8, 0.7], [6.3, 7], [4.2, 5.9, 0.85], [2.4, 4.2, 0.85], [1.4, 1.8, 0.85], [1.4, 0.8], [0, 0.6, 0.6]];

  // a panelled door in its architrave, shut, facing back into the room from the south wall
  function door(K, x, z, F, col) {
    const P = { bin: 'paint' }, b = (w, h, dp, a, y, off, o) => K.box(w, h, dp, a, y, off, col, Object.assign({}, P, o)); K.at(x, F, z, Math.PI);
    b(100, 212, 5, 0, 106, 0.6, { r: 0, ao: 0.22 }); b(83.4, 202, 1, 0, 101.6, 2.9, { r: 0.2, g: 1 });
    for (const s of [-1, 1]) b(11, 212, 6, s * 47.6, 106, 1.6, { r: 0.9, g: 1 }); b(106.2, 11, 6.4, 0, 208.6, 1.6, { r: 0.9 });
    const pr = [[0, 0.1, 0.5], [0.3, 0.9], [1.3, 0.7], [2.1, -0.6, 0.4], [2.5, -0.8, 0.55]];
    for (const s of [-1, 1]) for (const [h, y] of [[62, 42], [84, 128], [16, 188]]) K.add(K.frame(31, h, pr), s * 19, y, 3.4, col, P).add(new window.THREE.PlaneGeometry(26.4, h - 4.6), s * 19, y, 3.46, col, { bin: 'paint', ao: 0.8 });
    K.lathe([[2.6, 0], [2.7, 0.4], [1, 0.9], [0.9, 3], [2.4, 4], [3, 5.4], [2.4, 6.8], [0, 7.3]], -36, 98, 3.4, 0x8d6f38, { rx: Math.PI / 2, bin: 'metal', n: 22 }).box(3, 7, 0.4, -36, 88, 3.6, 0x8d6f38, { bin: 'metal' });
    K.box(8.4, 8.4, 0.9, -66, 126, 0.8, 0xc9c0a6, { bin: 'gloss', r: 0.35 }).box(1.1, 2.2, 1.4, -66, 126, 1.6, 0xb9b096, { bin: 'gloss', r: 0.3 });
    K.shade(112, 16, 0, 0.1, 9).at(0, 0, 0);
  }
  // a cast iron radiator under the window, its pipe and valve
  function radiator(K, x, z, d, F) {
    const c = 0xaba189, P = { bin: 'paint', n: 10 }; K.at(x, F, z, d * Math.PI / 2);
    for (let i = 0; i < 15; i++) { const a = (i - 7) * 5.6; for (const q of [6.4, 10.4, 14.4]) K.cyl(1.45, 1.45, 52, a, 38, q, c, Object.assign({ ao: (px, y) => 0.45 + 0.35 * K.step(12, 40, y) }, P)); K.box(5, 7.4, 12.6, a, 65.4, 10.4, c, { bin: 'paint', r: 2 }).box(5, 7.4, 12.6, a, 13.4, 10.4, c, { bin: 'paint', r: 2, ao: 0.55 }); }
    for (const s of [-1, 1]) K.box(3.4, 10, 3.4, s * 36.4, 5, 10.4, c, { bin: 'paint', r: 0.8, ao: 0.4 }); K.limb([[42, 13, 10.4, 1.1], [48, 13, 10.4, 1.1], [49.6, 11, 10.4, 1.1], [49.6, 0, 10.4, 1.1]], c, { bin: 'paint', steps: 16, sides: 10 }).cyl(1.9, 1.9, 5, 49.6, 14.6, 10.4, 0x8d6f38, { bin: 'metal', n: 14 });
    K.shade(104, 34, 0, 0.1, 11).shade(98, 78, 0, 39, 0.3, { wall: true, ao: 0.7 }).at(0, 0, 0);
  }

  HW.room = {
    build(scene, L) {
      const T = window.THREE, kind = L.set ? L.set.room || 'living' : 'living';
      const old = scene.getObjectByName('room'); if (old) scene.remove(old);
      if (kind === 'none' || !L.bounds) return null;
      const g = new T.Group(), rng = HW.rng(21), kitchen = kind === 'kitchen'; g.name = 'room';
      const lo = L.bounds.lo.slice(), hi = L.bounds.hi.slice();
      for (const b of L.solids || []) if (b.furniture) for (const k of [0, 2]) { lo[k] = Math.min(lo[k], b.c[k] - b.h[k]); hi[k] = Math.max(hi[k], b.c[k] + b.h[k]); }
      const v = L.view || {}, cam = v.camera || [0, 0, 1], aim = v.orbit || [0, 0, 0];
      const sx = aim[0] - cam[0] < 0 ? 1 : -1, sz = aim[2] - cam[2] < 0 ? 1 : -1;
      // clearance: room for what stands against each wall plus a margin to walk round
      const [mx, mz] = kitchen ? [75, 95] : [155, 110];
      const cx = sx > 0 ? lo[0] - mx : hi[0] + mx, cz = sz > 0 ? lo[2] - mz : hi[2] + mz;
      const ez = sz > 0 ? hi[2] - cz : cz - lo[2];
      g.position.set(cx, 0, cz); g.scale.set(sx, 1, sz);
      const flip = sx * sz < 0;                                   // print must be reversed in a mirrored room
      const exL = (sx > 0 ? hi[0] - cx : cx - lo[0]) + 300, ezL = ez + 300;
      const farWin = sx > 0, wz = Math.min(ez, 330), wy = 148, ww = 130, wh = 118, wx = farWin ? 0 : exL, d = farWin ? 1 : -1;

      const surf = HW.surf, lamp = kitchen ? [0, 0, 0, 0] : [26, 158, 36, 1];
      if (kitchen) surf.place([1e4, 1e4, 0, 0], lamp, sx, sz, [2, 154, 0], [362, 226, 34], wx, ezL, [wx, wz, wy, 1]); else surf.place([52, 222, 31, 186], lamp, sx, sz, [50, 0, 0], [224, 190, 37], wx, ezL, [wx, wz, wy, 1]);
      HW.room.sink = null;
      surf.pane = new T.Vector4(wx, wz, wy, 1); HW.probe.sash(cx + sx * wx, wy, cz + sz * wz);
      const K = HW.propKit(rng); K.size = [exL, ezL]; const trim = kitchen ? 0x7b8168 : 0xa79a7c;

      // The four walls: [length, turn, start corner, which way along]. Planes facing in, so a
      // camera outside the room sees through them. u runs along each wall from its start.
      const walls = [[exL, 0, 0, 0, 1, 0], [ezL, Math.PI / 2, 0, ezL, 0, -1], [ezL, -Math.PI / 2, exL, 0, 0, 1], [exL, Math.PI, exL, ezL, -1, 0]];
      const corner = (x, z) => { let k = 1; for (const q of [x, z, exL - x, ezL - z]) k *= q < 0.1 ? 1 : 1 - 0.55 * Math.exp(-q / 16); return k; };
      const pane = (w, a, b, y0, y1, bin, col) => {                  // one stretch of wall, a..b along it
        const [, ry, px, pz, ux, uz] = w, n = Math.max(1, Math.round((b - a) / 12)), gm = new T.PlaneGeometry(b - a, y1 - y0, n, 1), u = gm.attributes.uv, m = (a + b) / 2;
        for (let i = 0; i < u.count; i++) u.setXY(i, a + u.getX(i) * (b - a), y0 + u.getY(i) * (y1 - y0));
        K.add(gm, px + ux * m, (y0 + y1) / 2 + F, pz + uz * m, col, { ry, bin, ao: (x, y, z) => corner(x, z) });
      };
      walls.forEach((w, k) => {
        const [len, ry, px, pz, ux, uz] = w, win = (k === 1 && farWin) || (k === 2 && !farWin), up = kitchen ? 'plaster' : 'paper', wall = kitchen ? 0xa99a72 : 0xffffff;
        if (win) {                                                   // leave a hole for the window
          const c = k === 1 ? ezL - wz : wz, a = c - ww / 2, b = c + ww / 2, y1 = wy + wh / 2 - F;
          pane(w, 0, a, DADO, RAIL, up, wall); pane(w, b, len, DADO, RAIL, up, wall); pane(w, a, b, y1, RAIL, up, wall);
        } else pane(w, 0, len, DADO, RAIL, up, wall);
        pane(w, 0, len, 0, DADO, 'paint', trim); pane(w, 0, len, RAIL, H, 'plaster', kitchen ? 0xb3a684 : 0xb5a888);
        for (const [pr, y, bin, col] of [[SKIRT, F, 'paint', trim], [CHAIR, DADO - 4, 'paint', trim], [PICT, RAIL - 2, 'paint', trim], [COVE, H + F - 8, 'plaster', 0xb5a888]]) K.add(K.mould(pr, len), px, y, pz, col, { ry, bin });
        const n = Math.round(len / 78), step = len / n;              // the panelling
        for (let i = 0; i < n; i++) K.add(K.frame(step - 13, 54, PANEL), px + ux * step * (i + 0.5), 50 + F, pz + uz * step * (i + 0.5), trim, { ry, bin: 'paint' });
      });
      { const c = new T.PlaneGeometry(exL, ezL, 12, 12); K.add(K.scale(c, exL, ezL), exL / 2, H + F, ezL / 2, 0xe4ece4, { rx: Math.PI / 2, bin: 'plaster', ao: (x, y, z) => corner(x, z) * (0.80 + 0.20 * Math.exp(-Math.hypot(x - wx, z - wz) / 260)) });
        // a plaster rose with a pendant on a twisted flex
        const px = exL * 0.55, pz = ezL * 0.5; K.lathe([[0, -4], [3, -4], [4, -3.2], [9, -2.8], [10, -1.6], [17, -1.4], [18, -2.6], [21, -2.8], [22.5, -1.4], [27, -1.2], [28.4, 0]], px, H + F, pz, 0xe4dac2, { bin: 'plaster', n: 48, ao: 0.72 }).cyl(0.35, 0.35, 34, px, H + F - 20, pz, 0x6a5a40, { bin: 'cloth', n: 8 });
        K.lathe([[2.4, 0], [9, -1.6], [16, -6], [20, -13], [20.4, -13.2], [20.2, -12.4], [16.6, -5.4], [9.4, -1], [2.6, 0.8], [0, 1]], px, H + F - 36, pz, kitchen ? 0x3d5c50 : 0xc9bd9c, { bin: 'gloss', n: 40 }).lathe([[0, 1], [2.4, 0.4], [2.6, -3], [3.6, -6], [3, -9.4], [0, -10.6]].reverse(), px, H + F - 37, pz, 0xe0d8c4, { bin: 'gloss', n: 20 }); }
      K.shade(exL, 13, exL / 2, F + 0.06, 5).shade(13, ezL, 5, F + 0.06, ezL / 2).shade(exL, 13, exL / 2, F + 0.06, ezL - 5).shade(13, ezL, exL - 5, F + 0.06, ezL / 2);

      // The window: a deep reveal, a casement with glazing bars, a sill, and the garden standing a
      // few metres off, so it slides behind the bars as the camera moves
      const gt = HW.scans.tex('garden', { srgb: true }); gt.wrapS = gt.wrapT = T.MirroredRepeatWrapping;
      const gg = new T.PlaneGeometry(1500, 900), gu = gg.attributes.uv; for (let i = 0; i < 4; i++) gu.setXY(i, 0.5 + (gu.getX(i) - 0.5) * 1500 / 420, 0.56 + (gu.getY(i) - 0.5) * 900 / 364);
      const out = new T.Mesh(gg, new T.MeshBasicMaterial({ map: gt, toneMapped: false, fog: false })); out.material.color.setRGB(2.5, 2.3, 2.0); out.rotation.y = d * Math.PI / 2; out.position.set(wx - d * 190, wy + 8, wz); out.name = 'garden'; g.add(out);
      const bar = (dep, h, w, off, y, z, o) => K.box(dep, h, w, wx + d * off, y, z, kitchen ? 0xb7ae95 : 0xb3a689, Object.assign({ bin: 'paint', r: 0.35 }, o)), wt = wy + wh / 2, wb = wy - wh / 2;
      for (const s of [-1, 1]) { bar(12, wh, 2, -5, wy, wz + s * (ww / 2 + 1), { ao: 0.7 }); bar(3, wh - 4, 5, -6, wy, wz + s * (ww / 2 - 2.5)); bar(2.6, wh - 12, 4, -5.5, wy, wz + s * 2.4); }
      bar(12, 2, ww + 4, -5, wt + 1, wz, { ao: 0.6 }); for (const y of [wt - 2.5, wb + 3]) bar(3, y > wy ? 5 : 6, ww - 9, -6, y, wz); for (const y of [wy + 20, wy - 20]) bar(2, 1.8, ww - 8, -5.6, y, wz, { r: 0.2 });
      const arch = [[0, 0, 0.5], [0, 1.6], [0.7, 2.2], [2, 2.2], [2.6, 1.7, 0.7], [5, 1.5], [6.2, 1.5], [6.6, 1.1, 0.6], [7.4, 0.9], [7.6, 0, 0.6]];
      K.add(K.frame(ww + 15, wh + 15, arch), wx, wy, wz, kitchen ? 0xb7ae95 : 0xb3a689, { ry: d * Math.PI / 2, bin: 'paint' });
      bar(20, 3, ww + 24, 4, wb - 2.5, wz, { r: 0.9 }); bar(3, 5, ww + 16, 2, wb - 6.5, wz, { r: 0.7, ao: 0.6 });
      K.box(2.6, 9, 1.6, wx + d * -3, wy - 6, wz - 1, 0xa98a4a, { bin: 'metal', r: 0.5 });

      // curtains on rings: pinched at the heading, opening into deep soft pleats
      const drop = kitchen ? 78 : 214, ctop = wt + 15, rod = kitchen ? 11 : 18.5, red = kitchen ? 0x9a5a40 : 0x84402f;
      for (const s of [-1, 1]) {
        const cw = kitchen ? 30 : 44, n = kitchen ? 7 : 8, sd = 5 + s * 2, prof = [];
        const cg = K.sheet(n * 16, 20, [cw * 2.3, drop], (u, t) => {
          const ph = u * n * 6.2832 + 0.9 * K.noise(u * 3 + sd, t * 1.4, 2), a = (0.7 + 3.3 * Math.pow(t, 0.55)) * (0.75 + 0.5 * K.noise(u * n * 0.5 + 9, sd, 1)), tie = 1;
          return [(u - 0.5) * cw * (0.86 + 0.16 * t) * tie + Math.cos(ph) * 1.0 * t, -t * drop + (t > 0.98 ? 0 : 0), Math.sin(ph) * a + 0.8 * K.noise(u * 9, t * 5, sd)];
        });
        const p = cg.attributes.position; for (let i = 0; i < p.count; i++) prof.push(0.3 + 0.7 * K.step(-3.2, 2.4, p.getZ(i))); cg.userData.shade = prof;
        K.add(cg, wx + d * rod, ctop, wz + s * (ww / 2 + (kitchen ? 6 : 12)), red, { ry: d * Math.PI / 2, bin: 'cloth' });
        for (let i = 0; i < n; i++) K.add(new T.TorusGeometry(2.1, 0.28, 6, 18), wx + d * rod, ctop + 1.6, wz + s * (ww / 2 + (kitchen ? 6 : 12)) + (i + 0.5 - n / 2) * cw * 0.86 / n, 0x9c7a3a, { bin: 'metal', ry: 0.2 });
      }
      K.cyl(1.2, 1.2, ww + 84, wx + d * rod, ctop + 2.6, wz, 0x9c7a3a, { rx: Math.PI / 2, bin: 'metal' }); for (const s of [-1, 1]) K.ball(2.6, wx + d * rod, ctop + 2.6, wz + s * (ww / 2 + 43), 0x9c7a3a, { bin: 'metal', n: 16 }).box(rod, 1.6, 1.6, wx + d * rod / 2, ctop + 2.2, wz + s * (ww / 2 + 36), 0x9c7a3a, { bin: 'metal' });

      door(K, exL * 0.45, ezL - 0.4, F, kitchen ? 0x8f947c : 0xb3a689);
      if (!kitchen) radiator(K, wx + d * 1.5, wz, d, F);
      const mats = {};
      if (kitchen) HW.kitchen(K, g, mats, F, flip); else HW.livingRoom(K, mats, { ez, F, flip, rng });
      K.finish(g, mats, false);
      if (HW.room.sink) { const q = HW.room.sink; HW.room.keep = [cx + sx * q[2] / 2, cz + sz * q[1], q[2] / 2, q[3]]; } else HW.room.keep = null;   // what the floor toys must stand clear of
      scene.add(g); HW.room.group = g;
      return g;
    },
  };
})(window.HW);
