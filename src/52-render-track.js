// 52-render-track.js - the shape of the orange track: one moulded channel swept along every piece of
// every track (a prop such as the V2791 hub draws its own lanes), its rolled piece ends, connector
// clips, end buffers, and the TRACK SUPPORT towers / sweep blocks from layout.supports (one lattice
// tower mould in deep blue, which flatters orange). What the plastic looks like is in
// 52b-track-plastic.js (orange, lets light through) and 52c-solid-plastic.js (everything else).
(function (HW) {
  const TRACK_ORANGE = 0xe25a12, FRAME_BLUE = 0x173a94;
  const END = 0.065, SINK = 0.034;               // cm: how far the end of a moulded piece rolls over into the joint

  // Cross-section in the frame's (R, U) plane: running surface at U = 0. One closed, smooth line
  // from the middle of the underside round to where it began: rounded lips, a small radius where
  // floor meets wall, and two rails underneath that a connector slides between.
  // A point is [r, u, nr, nu]; the order makes forward x along point outward (front faces).
  function profile(d) {
    const a = d.W / 2, t = d.wallT, h = d.wallH, f = d.floorT, b = t / 2, q = 0.09, e = 0.04, K = Math.SQRT1_2;
    const side = [];
    side.push([a + t - e, -f, 0, -1], [a + t - e + e * K, -f + e - e * K, K, -K], [a + t, -f + e, 1, 0]);
    for (let k = 0; k <= 6; k++) { const g = (k / 6) * Math.PI; side.push([a + b + b * Math.cos(g), h - b + b * Math.sin(g), Math.cos(g), Math.sin(g)]); }
    for (let k = 0; k <= 3; k++) { const g = (k / 3) * Math.PI / 2; side.push([a - q + q * Math.cos(g), q - q * Math.sin(g), -Math.cos(g), Math.sin(g)]); }
    const skin = [[0, -f, 0, -1], ...side, [a * 0.5, 0, 0, 1], [0, 0, 0, 1], [-a * 0.5, 0, 0, 1]];
    for (let k = side.length - 1; k >= 0; k--) { const p = side[k]; skin.push([-p[0], p[1], -p[2], p[3]]); }
    skin.push([0, -f, 0, -1]);
    const P = [skin];
    for (const c of [-0.78, 0.78]) {
      const w = 0.06, y = -f - 0.12;
      P.push([[c - w, -f, -1, 0], [c - w, y, -1, 0]], [[c - w, y, 0, -1], [c + w, y, 0, -1]], [[c + w, y, 1, 0], [c + w, -f, 1, 0]]);
    }
    let acc = 0, prev = null;
    for (const pts of P) for (const p of pts) { if (prev) acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); p.push(acc); prev = p; }
    return P;
  }

  // Where to put rings along one piece: both rolled ends, and in between as often as the track turns
  function ringsOf(path, s0, s1) {
    const L = s1 - s0, f = {}, out = [0, END, END * 2];
    path.frame(s0 + END * 2, f);
    let last = END * 2, tx = f.tx, ty = f.ty, tz = f.tz, rx = f.rx, ry = f.ry, rz = f.rz;
    for (let d = last + 0.15; d < L - END * 2 - 0.1; d += 0.15) {
      path.frame(s0 + d, f);
      const bend = Math.hypot(f.tx - tx, f.ty - ty, f.tz - tz) + Math.hypot(f.rx - rx, f.ry - ry, f.rz - rz);
      if (bend > 0.05 || d - last > 1.7) { out.push(d); last = d; tx = f.tx; ty = f.ty; tz = f.tz; rx = f.rx; ry = f.ry; rz = f.rz; }
    }
    out.push(L - END * 2, L - END, L);
    return out;
  }

  // Sweep the profile over [s0, s1], one moulded piece at a time. Neighbours never line up exactly,
  // so each piece sits a hair off its place. o: { joints, clips, profAt, W, key }
  function sweep(path, s0, s1, prof, o) {
    const T = window.THREE, cuts = [s0, ...o.joints.filter((j) => j > s0 + 0.5 && j < s1 - 0.5), s1];
    const pos = [], nor = [], aP = [], aQ = [], aR = [], aU = [], idx = [], f = {}, g0 = {}, g1 = {};
    const hash = HW.rng(9001 + (o.key || 0) * 131);
    let base = 0;
    for (let pc = 0; pc < cuts.length - 1; pc++) {
      const p0 = cuts[pc], p1 = cuts[pc + 1], L = p1 - p0, ds = ringsOf(path, p0, p1), seed = hash();
      const flags = (o.clips.some((c) => Math.abs(c - p0) < 0.4) ? 1 : 0) + (o.clips.some((c) => Math.abs(c - p1) < 0.4) ? 2 : 0);
      const du = (hash() - 0.5) * 0.024, dr = (hash() - 0.5) * 0.04;
      const rings = ds.map((d) => {
        const s = p0 + d, e = Math.min(d, L - d), at = d < L / 2 ? -1 : 1;
        path.frame(s, f); path.frame(s - 0.25, g0); path.frame(s + 0.25, g1);
        const bend = ((g1.tx - g0.tx) * f.ux + (g1.ty - g0.ty) * f.uy + (g1.tz - g0.tz) * f.uz) / 0.5;
        return { d, s, sink: e < END / 2 ? SINK : 0, tilt: at * (e < END / 2 ? 0.85 : e < END * 1.5 ? 0.4 : 0), bend, W: o.profAt ? path.widthAt(s) : o.W,
          prof: o.profAt ? o.profAt(s) : prof, f: Object.assign({}, f) };
      });
      const put = (r, p, nx, ny, nz) => {
        const q = r.f, x = p[0] + dr - p[2] * r.sink, y = p[1] + du - p[3] * r.sink;
        pos.push(q.px + q.rx * x + q.ux * y, q.py + q.ry * x + q.uy * y, q.pz + q.rz * x + q.uz * y);
        const l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l);
        aP.push(p[0], p[1], r.s, p[4]); aQ.push(r.d, L - r.d, seed, flags);
        aR.push(q.rx, q.ry, q.rz, r.W / 2); aU.push(q.ux, q.uy, q.uz, r.bend);
      };
      for (let pi = 0; pi < prof.length; pi++) {
        const m = prof[pi].length;
        for (const r of rings) for (const p of r.prof[pi]) {
          const q = r.f, k = r.tilt;
          put(r, p, q.rx * p[2] + q.ux * p[3] + q.tx * k, q.ry * p[2] + q.uy * p[3] + q.ty * k, q.rz * p[2] + q.uz * p[3] + q.tz * k);
        }
        for (let i = 1; i < rings.length; i++) for (let k = 0; k < m - 1; k++) {
          const a0 = base + (i - 1) * m + k, b0 = a0 + m;
          idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
        }
        base += rings.length * m;
      }
      // an end that nothing joins is cut square: close it, or you look into a hollow shell
      for (const [r, open, sg] of [[rings[0], pc === 0, -1], [rings[rings.length - 1], pc === cuts.length - 2, 1]]) {
        if (!open) continue;
        const pts = r.prof[0].slice(0, -1), tri = T.ShapeUtils.triangulateShape(pts.map((p) => new T.Vector2(p[0], p[1])), []);
        for (const p of pts) put(r, p, r.f.tx * sg, r.f.ty * sg, r.f.tz * sg);
        // right x up points backward, so a counterclockwise triangle faces the start of the piece
        for (const [i, j, k] of tri) { const A = pts[i], B = pts[j], C = pts[k], ccw = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0; if (ccw === (sg < 0)) idx.push(base + i, base + j, base + k); else idx.push(base + i, base + k, base + j); }
        base += pts.length;
      }
    }
    const g = new T.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    set('position', pos, 3); set('normal', nor, 3); set('aProf', aP, 4); set('aPiece', aQ, 4); set('aRight', aR, 4); set('aUp', aU, 4);
    g.setIndex(idx);
    return g;
  }

  // One straight lane floor with no walls of its own (the hub's): the same plastic, the same data.
  // from, to: [x, y, z]; W: width
  function laneFloor(from, to, W, seed) {
    const T = window.THREE, dx = to[0] - from[0], dz = to[2] - from[2], L = Math.hypot(dx, dz), tx = dx / L, tz = dz / L, rx = -tz, rz = tx;
    const pos = [], nor = [], aP = [], aQ = [], aR = [], aU = [], idx = [], N = 5;
    for (let i = 0; i <= 1; i++) for (let k = 0; k < N; k++) {
      const r = W / 2 - (W * k) / (N - 1), s = i * L;
      pos.push(from[0] + tx * s + rx * r, from[1], from[2] + tz * s + rz * r); nor.push(0, 1, 0);
      aP.push(r, 0, s, r); aQ.push(s, L - s, seed, 0); aR.push(rx, 0, rz, W / 2); aU.push(0, 1, 0, 0);
      if (i && k < N - 1) idx.push(k, k + N, k + 1, k + 1, k + N, k + N + 1);
    }
    const g = new T.BufferGeometry(), set = (n, a, k) => g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    set('position', pos, 3); set('normal', nor, 3); set('aProf', aP, 4); set('aPiece', aQ, 4); set('aRight', aR, 4); set('aUp', aU, 4);
    g.setIndex(idx);
    return g;
  }

  // Bake a group of static meshes into one mesh per material: hundreds of tower rungs and clips
  // were each a draw call (the kitchen drew ~1300 a frame). Same look, same shadows.
  function bake(group) {
    const T = window.THREE, bins = new Map();
    group.updateMatrixWorld(true);
    HW.plastic.markAll(group);
    group.traverse((o) => {
      if (!o.isMesh) return;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
      geo.applyMatrix4(o.matrixWorld);
      if (!bins.has(o.material)) bins.set(o.material, []);
      bins.get(o.material).push(geo);
    });
    const out = new T.Group();
    for (const [mat, list] of bins) {
      const m = new T.Mesh(HW.plastic.merge(list), mat);
      m.castShadow = true; m.receiveShadow = true;
      out.add(m);
      for (const gg of list) gg.dispose();
    }
    return out;
  }

  HW.renderTrack = {
    materials: null, bake, laneFloor,
    ORANGE: TRACK_ORANGE, BLUE: FRAME_BLUE,
    build(scene, L) {
      const group = this.buildGroup(L);
      scene.add(group);
      this.group = group;
      return group;
    },

    // the whole track as one group, not yet in a scene (the Track Builder previews with it)
    buildGroup(L) {
      const T = window.THREE, d = { W: L.dims.W, wallT: L.dims.wallT, wallH: L.dims.wallH, floorT: L.dims.floorT };
      const mat = HW.trackPlastic.material({ chan: [d.wallH, d.wallT, d.floorT] }), PL = HW.plastic;
      this.materials = { track: mat };
      const group = new T.Group();
      const prof = profile(d);
      L.channels.forEach((ch, key) => {
        const tr = ch.track;
        const profAt = tr.W ? (s) => profile({ W: tr.widthAt(s), wallT: d.wallT, wallH: d.wallH, floorT: d.floorT }) : null;
        const mesh = new T.Mesh(sweep(tr, ch.s0, ch.s1, prof, { joints: tr.joints, clips: tr.clips || [], profAt, W: d.W, key }), mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.onBeforeRender = mat.userData.sync;
        mesh.name = 'track-' + ch.track.id + '-' + ch.name;
        group.add(mesh);
      });
      // connector clips under every joint between two moulded pieces
      const clipMat = PL.solid({ color: FRAME_BLUE, rough: 0.36, grain: [0.22, 0.22], wear: [0.08, 0.4, 0.15], seed: 0.71 });
      // a cuff that cradles the joint: a sole plate, a cheek up each outer wall, and grip ribs
      const cuffs = new Map();
      const cuffGeo = (W) => {
        const key = W.toFixed(2);
        if (!cuffs.has(key)) {
          const out = W / 2 + d.wallT, parts = [];
          const add = (w, h, l, x, y, z, r) => { const g0 = PL.box(w, h, l, r || 0.07); g0.translate(x, y, z); parts.push(g0); };
          // the sole hangs clear of the floor, so a banked or curving piece never cuts through it
          add(2 * out + 0.44, 0.2, 1.7, 0, -d.floorT - 0.24, 0);
          add(1.1, 0.1, 1.2, 0, -d.floorT - 0.36, 0, 0.045);
          for (const sg of [-1, 1]) {
            add(0.2, d.wallH * 0.62 + d.floorT + 0.3, 1.7, sg * (out + 0.13), (d.wallH * 0.62 - d.floorT - 0.3) / 2, 0);
            for (const z of [-0.5, 0, 0.5]) add(0.12, 0.42, 0.16, sg * (out + 0.24), 0.12, z, 0.05);
          }
          cuffs.set(key, PL.merge(parts));
        }
        return cuffs.get(key);
      };
      const f = {}, clips = new T.Group();
      for (const tr of L.tracks) for (const js of tr.clips) {
        tr.frame(js, f);
        const clip = new T.Mesh(cuffGeo(tr.W ? tr.widthAt(js) : d.W), clipMat);
        clip.position.set(f.px, f.py, f.pz);
        const q = HW.Q.fromBasis({ x: f.rx, y: f.ry, z: f.rz }, { x: f.ux, y: f.uy, z: f.uz }, { x: -f.tx, y: -f.ty, z: -f.tz });
        clip.quaternion.set(q.x, q.y, q.z, q.w);
        clips.add(clip);
      }
      if (clips.children.length) group.add(bake(clips));
      // end buffers and other solid blocks (the same boxes Rapier collides with)
      const bufMat = PL.solid({ color: 0xb5161c, rough: 0.56, grain: [0.12, 0.12] });      // satin: a glossy flat face mirrored the whole window, in pink
      for (const b of L.solids || []) {
        if (b.kind !== 'buffer') continue;
        const m = new T.Mesh(PL.box(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, 0.16), bufMat);
        m.position.set(b.c[0], b.c[1], b.c[2]);
        if (b.q) m.quaternion.set(b.q.x, b.q.y, b.q.z, b.q.w);
        m.castShadow = true; m.receiveShadow = true;
        group.add(m);
      }
      group.add(this.buildSupports(L));
      return group;
    },

    // TRACK SUPPORT towers (ladder posts on a foot) and stepped sweep blocks
    buildSupports(L) {
      const T = window.THREE, PL = HW.plastic;
      const g = new T.Group();
      const mat = PL.solid({ color: FRAME_BLUE, rough: 0.36, grain: [0.3, 0.22], wear: [0.08, 0.35, 0.3], ledges: [0.42, 0.78, 1.14] });
      const dark = new T.MeshStandardMaterial({ color: 0x14204a, roughness: 0.75 });
      const st = PL.strutter();
      // where a pin pushed the part out of its mould: a coin-shaped mark, just proud of the skin
      const pin = PL.drum(0.27, 0.27, 0.03, 0.014, 12), mark = (x, y, z) => { const m = new T.Mesh(pin, mat); m.position.set(x, y, z); g.add(m); };
      for (const sp of L.supports) {
        if (sp.kind === 'post') {
          const h = sp.top;
          // a standing tower has its foot on the floor; a hanging one clamps under the seat
          const y0 = sp.hang != null ? sp.hang : 0, dn = sp.hang != null ? -1 : 1;
          const put = (w, hh, y) => { const m = new T.Mesh(PL.box(w, hh, w, 0.13), mat); m.position.set(sp.x, y0 + dn * y, sp.z); g.add(m); };
          put(6.2, 0.66, 0.15); put(4.4, 0.36, 0.62); put(3.1, 0.4, 0.95);        // a stepped foot
          if (sp.hang == null) HW.rugContact.foot(sp.x, sp.z, 6.2, 6.2);
          for (const ax of [-1, 1]) for (const az of [-1, 1]) {
            const pad = new T.Mesh(new T.CylinderGeometry(0.55, 0.6, 0.12, 14), dark);
            pad.position.set(sp.x + ax * 2.3, y0 + dn * 0.06, sp.z + az * 2.3);
            const cap = new T.Mesh(PL.drum(0.42, 0.5, 0.14, 0.05, 16), mat);
            cap.position.set(sp.x + ax * 2.4, y0 + dn * 0.53, sp.z + az * 2.4);
            g.add(pad, cap);
            mark(sp.x + ax * 1.83, y0 + dn * 0.795, sp.z - az * 0.5);
          }
          // four tapering legs, braced in alternating diagonals with a ring at every bay
          // under a slope the flat top came up through the lane on its high side: there the legs stop
          // lower and the head tips to the floor it carries, as the real ones do
          const fr = !sp.clip && sp.track ? sp.track.frame(sp.s, {}) : null, steep = fr ? Math.sqrt(Math.max(0, 1 - fr.uy * fr.uy)) / Math.max(fr.uy, 0.4) : 0;
          const yb = 1.05, len = Math.abs(h - y0) - yb - Math.min(0.7, steep);
          if (len > 0.4) {
            const wAt = (t) => 1.12 - 0.5 * t, bays = Math.max(1, Math.round(len / 2.7));
            const P = (t, i) => { const w = wAt(t), sx = i === 0 || i === 3 ? -1 : 1, sz = i < 2 ? -1 : 1; return [sp.x + sx * w, y0 + dn * (yb + len * t), sp.z + sz * w]; };
            for (let i = 0; i < 4; i++) st.add(...P(0, i), ...P(1, i), 0.36);
            for (let k = 0; k < bays; k++) {
              const t0 = k / bays, t1 = (k + 1) / bays;
              for (let i = 0; i < 4; i++) {
                const j = (i + 1) % 4, flip = (k + i) % 2;
                st.add(...P(t0, flip ? j : i), ...P(t1, flip ? i : j), 0.2);
                st.add(...P(t1, i), ...P(t1, j), 0.24);
              }
            }
          }
          // head of the tower and a bracket reaching across to grip the channel
          const head = new T.Mesh(PL.box(1.8, 1.0, 1.8, 0.16), mat);
          head.position.set(sp.x, h - (sp.clip ? 0 : 0.4), sp.z);    // a free-standing head sits just under the floor
          if (fr) { const q = HW.Q.fromTo({ x: 0, y: 1, z: 0 }, { x: fr.ux, y: fr.uy, z: fr.uz }); head.quaternion.set(q.x, q.y, q.z, q.w); head.position.y -= 0.12 * steep; }
          g.add(head);
          if (sp.clip) {
            const a = new T.Vector3(sp.x, h, sp.z), b = new T.Vector3(sp.clip[0], sp.clip[1], sp.clip[2]);
            const len = a.distanceTo(b) + 0.6;
            const arm = new T.Mesh(PL.box(0.9, 0.5, len, 0.1), mat);
            arm.position.copy(a).lerp(b, 0.5);
            arm.lookAt(b);
            g.add(arm);
          }
        } else if (sp.kind === 'bracket') {
          // a collar round a table leg and a strut out to the spiral channel
          const collar = new T.Mesh(PL.box(5.6, 1.4, 5.6, 0.2), mat);
          collar.position.set(sp.leg[0], sp.a[1], sp.leg[1]);
          const a = new T.Vector3(...sp.a), b = new T.Vector3(...sp.b);
          const arm = new T.Mesh(PL.box(0.9, 0.5, a.distanceTo(b) + 0.6, 0.1), mat);
          arm.position.copy(a).lerp(b, 0.5);
          arm.lookAt(b);
          g.add(collar, arm);
        } else {
          const h = Math.max(0.3, sp.top);
          HW.rugContact.foot(sp.x, sp.z, 4.4, 3.4);
          for (let k = 0; k < 3; k++) {
            const w = 4.4 - k * 1.1;
            const step = new T.Mesh(PL.box(w, h / 3 + 0.01, 3.4, 0.09), mat);
            step.position.set(sp.x, h / 6 + (k * h) / 3, sp.z);
            g.add(step);
            if (k < 2) for (const ax of [-1, 1]) mark(sp.x + ax * (w / 2 - 0.29), ((k + 1) * h) / 3 + 0.008, sp.z + 1.1);
          }
        }
      }
      const lattice = st.mesh(mat);
      if (lattice) g.add(lattice);
      return bake(g);
    },
  };
})(window.HW);
