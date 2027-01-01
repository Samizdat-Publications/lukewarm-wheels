// 56-camera.js - the film crew: a few tiny cameras on the floor around the set.
//   orbit    free orbit around the set (default), after an opening swoop up from rug level
//   chase    low and close behind a car, looking down the track it is about to drive
//   onboard  roof camera: rides the car, upside down through the loops
//   top      plan view, like the instruction sheet's diagram
//   director cuts between shots built from the set's own geometry (see makeShots), each cut
//            timed so a car is about to enter the frame, plus slow-motion crash and jump cams
// Every frame it also writes C.focusDist (cm) and C.aperture (0..1) for the depth of field, and
// adds the shake asked for with C.kick(). The shake is taken off again before the next frame is
// worked out, so it can never drift the camera or fight OrbitControls.
(function (HW) {
  const V = HW.V, M = HW.math;
  const ease = (u) => { u = M.clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
  const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
  // smooth, band-limited wobble in about -1..1 (for hands and for shake)
  const wob = (t, k) => Math.sin(t * 1.7 + k) * 0.5 + Math.sin(t * 2.9 + k * 2.3) * 0.3 + Math.sin(t * 5.1 + k * 4.1) * 0.2;
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  // In portrait the horizontal field shrinks; widen the vertical one so the set still fits.
  const aspect = () => (HW.render && HW.render.camera && HW.render.camera.aspect) || 1.6;
  const fit = (fov) => {
    const a = aspect();
    if (a >= 1.25) return fov;
    const k = Math.min(2.2, Math.pow(1.25 / a, 0.85));
    return 2 * Math.atan(Math.tan(fov * Math.PI / 360) * k) * 180 / Math.PI;
  };

  // ------------------------------------------------ where a camera may stand
  // The track centrelines in a hash grid, the furniture as boxes and the room as limits.
  let G = null;
  const CELL = 8, key = (a, b, c) => (a + 512) * 1048576 + (b + 512) * 1024 + (c + 512);
  function geometry(L) {
    if (G && G.L === L) return G;
    G = { L, cells: new Map(), boxes: [] };
    for (const t of L.tracks) for (let i = 0; i < t.N; i += 5) {
      const x = t.P.x[i], y = t.P.y[i], z = t.P.z[i], k = key(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL));
      let c = G.cells.get(k); if (!c) G.cells.set(k, c = []);
      c.push(x, y, z);
    }
    for (const b of L.solids || []) { const q = b.q; G.boxes.push({ c: b.c, h: b.h, q: q ? { x: -q.x, y: -q.y, z: -q.z, w: q.w } : null }); }
    for (const s of L.supports || []) if (s.kind === 'post') G.boxes.push({ c: [s.x, s.top / 2, s.z], h: [1.2, s.top / 2, 1.2], q: null });
    // the booster hub is a solid red block up to its deck
    if (L.view && L.view.cross) G.boxes.push({ c: [0, 2.3, 0], h: [19, 2.4, 19], q: null });
    // the two built walls stand on the far sides of the opening view (51b): keep well off them
    const lo = L.bounds.lo.slice(), hi = L.bounds.hi.slice(), v = L.view || {}, cam = v.camera || [0, 0, 1], aim = v.orbit || [0, 0, 0];
    for (const b of L.solids || []) if (b.furniture) for (const k of [0, 2]) { lo[k] = Math.min(lo[k], b.c[k] - b.h[k]); hi[k] = Math.max(hi[k], b.c[k] + b.h[k]); }
    const near = 60, far = L.bounds.radius * 3 + 60, sx = aim[0] < cam[0], sz = aim[2] < cam[2];
    const kitchen = L.set && /kitchen/i.test(L.set.id + (L.set.room || ''));
    const n = kitchen ? 10 : near;
    G.lo = [lo[0] - (sx ? n : far), 0.9, lo[2] - (sz ? n : far)]; G.hi = [hi[0] + (sx ? far : n), 230, hi[2] + (sz ? far : n)];
    return G;
  }
  // distance from a point to the nearest track centreline or box face, looked for up to CELL cm
  function room(x, y, z) {
    let d2 = CELL * CELL;
    const a = Math.floor(x / CELL), b = Math.floor(y / CELL), c = Math.floor(z / CELL);
    for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (let k = c - 1; k <= c + 1; k++) {
      const q = G.cells.get(key(i, j, k));
      if (q) for (let n = 0; n < q.length; n += 3) { const u = q[n] - x, v = q[n + 1] - y, w = q[n + 2] - z, e = u * u + v * v + w * w; if (e < d2) d2 = e; }
    }
    // a centreline is 4 cm inside the outside of its walls; a box is its own surface
    return Math.min(Math.sqrt(d2) - 3.6, boxRoom(x, y, z));
  }
  function boxRoom(x, y, z) {
    let d = CELL;
    for (const b of G.boxes) {
      let u = x - b.c[0], v = y - b.c[1], w = z - b.c[2];
      if (Math.abs(u) + Math.abs(w) > b.h[0] + b.h[1] + b.h[2] + 40) continue;
      if (b.q) { const r = HW.Q.rotate(b.q, { x: u, y: v, z: w }); u = r.x; v = r.y; w = r.z; }
      const e = Math.max(Math.abs(u) - b.h[0], Math.abs(v) - b.h[1], Math.abs(w) - b.h[2]);
      if (e < d) d = e;
    }
    return d;
  }
  const inRoom = (p) => p.x > G.lo[0] && p.x < G.hi[0] && p.z > G.lo[2] && p.z < G.hi[2] && p.y > 0.9;
  // how much of the line from the lens to the subject is clear, 0..1 (the last 5 cm is subject)
  function sight(p, q, tracksToo) {
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, D = Math.hypot(dx, dy, dz), n = Math.min(60, Math.ceil(D / 2.5));
    let bad = 0, all = 0;
    for (let i = 1; i < n; i++) {
      const u = i / n; if (D * (1 - u) < 6) break;
      all++;
      const x = p.x + dx * u, y = p.y + dy * u, z = p.z + dz * u;
      if (tracksToo ? room(x, y, z) < -1.4 : boxRoom(x, y, z) < 0) bad++;
    }
    return all ? 1 - bad / all : 1;
  }

  // ------------------------------------------------ the shot list
  // Each shot: { name, size ('macro' | 'mid' | 'wide' | 'ride'), tr, s (where on which track a car
  // has to be for the shot to pay off), pose(t, car, D) }. Positions are searched, not typed in:
  // many candidate stands are scored for clearance, line of sight and what is behind the subject.
  function makeShots(L) {
    const T = window.THREE, g = geometry(L), out = [], b = L.bounds, R = b.radius;
    const mid = new T.Vector3(b.centre[0], Math.min(b.centre[1], 14), b.centre[2]);
    const at = (t, i, r = 0, u = 0, f = 0) => {
      i = t.closed ? ((i % t.N) + t.N) % t.N : M.clamp(i, 0, t.N - 1);
      return new T.Vector3(t.P.x[i] + t.R.x[i] * r + t.U.x[i] * u + t.T.x[i] * f, t.P.y[i] + t.R.y[i] * r + t.U.y[i] * u + t.T.y[i] * f, t.P.z[i] + t.R.z[i] * r + t.U.z[i] * u + t.T.z[i] * f);
    };
    const best = (list, need, tracksToo) => {
      let win = null;
      for (const c of list) {
        if (!inRoom(c.p)) continue;
        const cl = room(c.p.x, c.p.y, c.p.z); if (cl < need) continue;
        const vis = sight(c.p, c.q, tracksToo); if (vis < 0.8) continue;
        // the set itself should be what is behind the subject, never bare wall
        const to = c.q.clone().sub(c.p).normalize(), in_ = mid.clone().sub(c.p).normalize();
        const sc = vis * 7 + to.dot(in_) * 2 + Math.min(cl, 5) * 0.1 + (c.k || 0);
        if (!win || sc > win.sc) { win = c; win.sc = sc; }
      }
      return win;
    };
    const Z = (t) => t.length;
    // a planted camera: looks at `aim`, gives way to the car as it comes through, creeps by `drift`
    const planted = (o) => Object.assign(o, {
      pose(t, car, D) {
        const w = M.clamp(t / 6, 0, 1);
        D.pos.copy(o.p); if (o.drift) D.pos.addScaledVector(o.drift, w);
        const gap = car ? Math.hypot(car.pos.x - o.q.x, car.pos.y - o.q.y, car.pos.z - o.q.z) : 1e9, near = Math.max(0, 1 - gap / (o.reach || 28));
        D.look.copy(o.q);
        // someone stands behind this camera: it pans with the car from well before the framed spot to
        // well after it, a little late and never with a jerk. Looking only at the spot, it showed bare
        // track for most of the shot
        if (gap < 110) { const e = (0.72 + 0.4 * (o.follow || 0.5)) * M.clamp((110 - gap) / 45, 0, 1); D.look.x += (car.pos.x - o.q.x) * e; D.look.y += (car.pos.y + 1 - o.q.y) * e; D.look.z += (car.pos.z - o.q.z) * e; }
        if (!o.pan || t < (o.panT || 0) || t < 0.03) o.pan = D.look.clone(); else o.pan.lerp(D.look, 1 - Math.exp(-11 * (t - o.panT)));
        o.panT = t; D.look.copy(o.pan);
        D.focus.copy(o.q); if (near > 0.05) { D.focus.set(car.pos.x, car.pos.y + 0.6, car.pos.z); D.pull = 14; }
        D.fov = o.fov; D.ap = o.ap; D.hand = o.hand == null ? 1 : o.hand; D.soft = 26;      // the pan above is the easing
      },
    });

    let low = 1e9; for (const t of L.tracks) for (let i = 0; i < t.N; i += 5) low = Math.min(low, t.P.y[i]);
    // 1. rug-level macro: lens beside a low straight, cars rush out of the blur and past it
    for (const side of [-1, 1]) {
      const c = [];
      for (const t of L.tracks) for (let i = 120; i < t.N - 40; i += 14) {
        if (t.U.y[i] < (L.view.cross ? 0.7 : 0.93) || Math.abs(t.T.y[i]) > 0.16 || t.P.y[i] > low + 10) continue;
        const p = at(t, i, side * 6.4); p.y = t.P.y[i] + 3;
        if (L.view.cross && Math.hypot(p.x, p.z) < 21) continue;                       // the hub's walls would fill the lens
        c.push({ p, q: at(t, i - 85, 0, 1), t, i, k: -Math.abs(1 - t.U.y[i - 85]) * 2 });
      }
      const w = best(c, 1.2, false);
      if (w) out.push(planted({ name: 'macro' + side, size: 'macro', tr: w.t, s: w.i * w.t.ds, p: w.p, q: w.q, fov: 44, ap: 1, follow: 0.55 }));
    }
    // 2. inside a loop, looking up and out as a car comes over the top
    for (const t of L.tracks) {
      for (let i = 0; i < t.N; i++) {
        if (t.U.y[i] > -0.45) continue;
        let j = i, top = i; while (j < t.N && t.U.y[j] < -0.3) { if (t.P.y[j] > t.P.y[top]) top = j; j++; }
        let bot = t.P.y[top]; for (let k = Math.max(0, top - 220); k < Math.min(t.N, top + 220); k++) bot = Math.min(bot, t.P.y[k]);
        const h = t.P.y[top] - bot; i = j + 100;
        if (h < 9) continue;
        const c = [];
        for (const r of [-13, -10, -7, 7, 10, 13]) for (const u of [0.5, 0.7, 0.85]) for (const f of [-8, 0, 8]) {
          // shoot towards the middle of the set, not out at the wallpaper
          const p = at(t, top, r, h * u, f), q = at(t, top, 0, 1.5), a = q.clone().sub(p).setY(0).normalize(), m = mid.clone().sub(q).setY(0).normalize();
          c.push({ p, q, t, i: top, k: a.dot(m) * 3 - u });
        }
        const w = best(c, 1.4, false);
        if (w) out.push(planted({ name: 'loop' + out.length, size: 'mid', tr: t, s: top * t.ds, p: w.p, q: w.q, fov: 52, ap: 0.75, follow: 0.6, reach: 20, drift: w.q.clone().sub(w.p).multiplyScalar(0.12) }));
      }
    }
    // 3. long lens: far away and low, the whole set stacked up behind one stretch of track
    {
      const c = [];
      for (const t of L.tracks) for (let i = 60; i < t.N; i += Math.ceil(t.N / 14)) for (let a = 0; a < 12; a++) {
        const q = at(t, i, 0, 1), an = a * Math.PI / 6, d = 95 + (a % 3) * 22;
        const p = new T.Vector3(q.x + Math.sin(an) * d, q.y + 7 + (a % 2) * 7, q.z + Math.cos(an) * d);
        const al = Math.abs((p.x - q.x) * t.T.x[i] + (p.z - q.z) * t.T.z[i]) / d;     // along the track stacks best
        c.push({ p, q, t, i, k: al * 1.6 });
      }
      const w = best(c, 4, true);
      if (w) { const d = w.p.distanceTo(w.q); out.push(planted({ name: 'tele', size: 'mid', tr: w.t, s: w.i * w.t.ds, p: w.p, q: w.q, fov: 2 * Math.atan(14 / d) * 57.3, ap: 0.85, follow: 0.85, reach: 45 })); }
    }
    // 4. the crossing from bumper height
    if (L.view.cross) {
      const q = new T.Vector3(...L.view.cross.centre), c = [];
      for (let a = 0; a < 24; a++) for (const r of [17, 21, 25]) for (const y of [5, 6.5, 8.5]) c.push({ p: new T.Vector3(q.x + Math.sin(a * Math.PI / 12) * r, q.y + y, q.z + Math.cos(a * Math.PI / 12) * r), q, k: -Math.abs(y - 6.5) * 0.15 - r * 0.02 + Math.cos(a * Math.PI / 12 - Math.atan2(L.view.camera[0], L.view.camera[2])) * 1.5 });
      const w = best(c, 0.8, false);
      if (w) { const t = L.tracks[0]; let n = 0, m = 1e9; for (let i = 0; i < t.N; i += 3) { const e = at(t, i).distanceTo(q); if (e < m) { m = e; n = i; } } out.push(planted({ name: 'crossing', size: 'macro', tr: t, s: n * t.ds, p: w.p, q, fov: 42, ap: 0.9, follow: 0.35, drift: q.clone().sub(w.p).multiplyScalar(0.12) })); }
    }
    // 5. over the lip: under and ahead of the end of a ramp, the car flies over the lens
    for (const t of L.tracks) {
      if (t.closed || t.endLink || (t.spec && t.spec.end === 'stop')) continue;
      const q = at(t, t.N - 1, 0, 1), c = [], e = t.N - 1;
      for (const f of [16, 24, 34]) for (const r of [-16, -10, 10, 16]) for (const y of [-5, -1, 3]) { const p = at(t, e, r, 0, 0); p.x += t.T.x[e] * f; p.z += t.T.z[e] * f; p.y = Math.max(1.6, t.P.y[e] + y); c.push({ p, q }); }
      const w = best(c, 1.5, true);
      if (w) out.push(planted({ name: 'lip' + out.length, size: 'mid', tr: t, s: e * t.ds - 4, p: w.p, q: w.q, fov: 46, ap: 0.7, follow: 0.95, reach: 60 }));
    }
    // 6. between two towers (or two table legs of track), looking through at the set
    {
      const posts = L.supports.filter((s) => s.kind === 'post' && s.top > 6), c = [];
      for (let i = 0; i < posts.length; i++) for (let j = i + 1; j < posts.length; j++) {
        const A = posts[i], B = posts[j], d = Math.hypot(A.x - B.x, A.z - B.z); if (d < 8) continue;
        const mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, nx = -(A.z - B.z) / d, nz = (A.x - B.x) / d;
        for (const sg of [-1, 1]) for (const o of [0.25, 0.6, 1]) for (const y of [4, 9, 14]) c.push({ p: new T.Vector3(mx + nx * sg * d * o, y, mz + nz * sg * d * o), q: new T.Vector3(mx, Math.min(A.top, B.top) * 0.45 + 2, mz), k: -Math.abs(o - 0.6) });
      }
      const w = best(c, 1.5, false);
      if (w) out.push(planted({ name: 'towers', size: 'mid', p: w.p, q: w.q, fov: 48, ap: 0.5, follow: 0.6, reach: 60, drift: w.q.clone().sub(w.p).multiplyScalar(0.18).setY(1) }));
    }
    // 7. outside a banked bend, low, the car sweeping round the frame
    {
      const c = [];
      for (const t of L.tracks) for (let i = 100; i < t.N - 60; i += 16) {
        if (t.U.y[i] > 0.86 || t.U.y[i] < 0.2) continue;
        for (const r of [-1, 1]) for (const d of [15, 21]) { const p = at(t, i, 0); p.x += t.R.x[i] * r * d; p.z += t.R.z[i] * r * d; p.y = Math.max(5, t.P.y[i] + 6); c.push({ p, q: at(t, i - 25, 0, 1), t, i }); }
      }
      const w = best(c, 1.8, true);
      if (w) out.push(planted({ name: 'bank', size: 'mid', tr: w.t, s: w.i * w.t.ds, p: w.p, q: w.q, fov: 40, ap: 0.85, follow: 0.8, reach: 34 }));
    }
    // 8. the crane: starts on the rug behind the set's edge and rises until the whole set is there
    const ring = (h0, h1, r0, r1, a) => ({ a0: a, r0, r1, h0, h1 });
    const wide = (name, o, extra) => Object.assign({ name, size: 'wide', pose(t, car, D) {
      const u = ease(t / 6.5), r = M.lerp(o.r0, o.r1, u), a = o.a0 + t * 0.05;
      D.pos.set(mid.x + Math.sin(a) * r, M.lerp(o.h0, o.h1, u), mid.z + Math.cos(a) * r);
      D.pos.x = M.clamp(D.pos.x, g.lo[0], g.hi[0]); D.pos.z = M.clamp(D.pos.z, g.lo[2], g.hi[2]);
      stand(D.pos, 2);
      D.look.copy(mid); D.look.y = M.lerp(mid.y * 0.9, mid.y * 0.6, u); D.focus.copy(D.look); D.fov = 36; D.ap = 0.5; D.hand = 0.5;
    } }, extra);
    const vc = L.view.camera || [0, 0, 1], a0 = Math.atan2(vc[0] - mid.x, vc[2] - mid.z);
    out.push(wide('crane', ring(3, R * 0.75, R * 1.55, R * 1.75, a0 - 0.5)), wide('wide', ring(R * 0.62, R * 0.5, R * 1.9, R * 1.55, a0 + 0.35)));
    // 9. straight down, turning: the set as a diagram that moves
    out.push({ name: 'spin', size: 'wide', pose(t, car, D) { const a = a0 + 0.4 + t * 0.09, h = Math.min(215, R * 2.55 - t * R * 0.03) / (aspect() < 1.25 ? 1 : 1.05); D.pos.set(mid.x, h, mid.z); D.look.set(mid.x, 0, mid.z); D.up.set(Math.sin(a), 0, Math.cos(a)); D.focus.copy(D.look); D.fov = h > 210 ? 46 : 38; D.ap = 0.3; D.hand = 0.3; } });
    // 10. a locked pan: the operator stands still and keeps one car in the middle of the frame
    {
      const c = [];
      for (let a = 0; a < 24; a++) for (const f of [0.55, 0.8, 1.05]) for (const y of [7, 14, 22]) { const p = new T.Vector3(mid.x + Math.sin(a * Math.PI / 12) * R * f, y, mid.z + Math.cos(a * Math.PI / 12) * R * f); c.push({ p, q: mid, k: -Math.abs(f - 0.8) + Math.cos(a * Math.PI / 12 - a0) * 0.5 }); }
      const w = best(c, 5, false);
      if (w) out.push({ name: 'pan', size: 'mid', ride: true, pose(t, car, D) { D.pos.copy(w.p); D.look.copy(mid); if (car) D.look.set(car.pos.x, car.pos.y + 1, car.pos.z); D.focus.copy(D.look); const d = D.pos.distanceTo(D.look); D.fov = M.clamp(2 * Math.atan((9 + d * 0.06) / d) * 57.3, 14, 46); D.ap = 0.8; D.soft = 7; } });
    }
    // 11, 12, 13. moving with a car: chase, roof, and a dolly running level with the door
    out.push({ name: 'chase', size: 'ride', ride: true, mode: 'chase' }, { name: 'onboard', size: 'ride', ride: true, mode: 'onboard' });
    out.push({ name: 'dolly', size: 'ride', ride: true, pose(t, car, D) {
      const X = C.dolly;
      if (!X.dir) X.dir = new T.Vector3(0, 0, -1);
      if (t < 0.03) X.dir.set(car.vel.x, 0, car.vel.z).normalize();
      if (Math.hypot(car.vel.x, car.vel.z) > 40) X.dir.lerp(D.tmp.set(car.vel.x, 0, car.vel.z).normalize(), 0.06).normalize();
      D.look.set(car.pos.x + X.dir.x * 2, car.pos.y + 1, car.pos.z + X.dir.z * 2);
      D.pos.set(car.pos.x - X.dir.z * 15 + X.dir.x * 5, car.pos.y + 3.4, car.pos.z + X.dir.x * 15 + X.dir.z * 5);
      stand(D.pos, 1.5); D.focus.copy(D.look); D.fov = 40; D.ap = 0.9;
      D.rigid = true; D.turn = 16;       // eased, it trailed by 18 cm at speed and the car drove out of the picture
    } });
    return out;
  }
  // lift a moving camera out of anything it would pass through, and keep it in the room
  function stand(p, need) {
    p.x = M.clamp(p.x, G.lo[0], G.hi[0]); p.z = M.clamp(p.z, G.lo[2], G.hi[2]); p.y = Math.max(p.y, 1.4);
    for (let n = 0; n < 14 && room(p.x, p.y, p.z) < need; n++) p.y += 1.5;
  }

  const C = (HW.cam = {
    mode: 'orbit', car: null, crashCam: true, focusDist: 120, aperture: 0.35, trauma: 0,
    init(camera, dom, view) {
      const T = window.THREE, X = window.THREEX, v3 = () => new T.Vector3();
      C.camera = camera;
      C.view = view || { look: [0, 7, 0], wide: [118, 62], wide2: [92, 38], cross: null, orbit: [0, 6, 4], bound: 40 };
      C.controls = new X.OrbitControls(camera, dom);
      C.controls.target.set(...C.view.orbit);
      if (C.view.camera) camera.position.set(...C.view.camera);
      C.controls.enableDamping = true; C.controls.dampingFactor = 0.055;
      C.controls.minDistance = 7; C.controls.maxDistance = 320;
      C.controls.maxPolarAngle = Math.PI * 0.492;
      C.controls.zoomSpeed = 0.8; C.controls.rotateSpeed = 0.75;
      C.calm = calm();
      // a slow turntable until the viewer takes the camera
      C.controls.autoRotate = !C.calm && !C.view.open; C.controls.autoRotateSpeed = 0.35;      // a start line is watched from a tripod
      C.controls.addEventListener('start', () => { C.controls.autoRotate = false; });
      C.blend = null;
      C.tmp = { p: v3(), q: new T.Quaternion(), m: new T.Matrix4(), look: v3(), up: new T.Vector3(0, 1, 0), f: v3(), u: v3(), a: v3(), e: new T.Euler() };
      C.D = { pos: v3(), look: v3(), up: v3(), focus: v3(), tmp: v3(), fov: 40, near: 0.3, ap: 0.5 };
      C.chase = { pos: null, dir: new T.Vector3(0, 0, -1), up: new T.Vector3(0, 1, 0), ahead: v3(), lift: 0 };
      C.dolly = {};
      C.dir = { shot: null, t: 0, len: 0, idx: 0, log: [] };
      C.base = { p: v3(), q: new T.Quaternion() }; C.shown = { p: v3(), q: new T.Quaternion() }; C.shaken = false;
      C.orb = { p: v3(), q: new T.Quaternion() };
      C.crash = null; C.jump = null; C.lastJumpCam = -1e9; C.clock = 0;
      C.frameSet();
      HW.bus.on('crash', (e) => C.onCrash(e));
      HW.bus.on('derail', (e) => { if (e.cause === 'jump') C.onJump(e); });
      const stop = () => C.endIntro(true);
      if (typeof addEventListener === 'function') for (const n of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(n, stop, { passive: true, capture: true });
      if (!C.calm) C.startIntro();
    },

    // the opening view: from the side the set asks for, a little lower, and just far enough back
    // that the track's bounding box takes up about 70 percent of the frame
    frameSet() {
      const L = HW.sim && HW.sim.layout, T = window.THREE;
      if (!L || !L.bounds) return;
      geometry(L);
      const own = C.view.open;
      if (own && (aspect() >= 0.9 || own.tall)) {            // the set knows its own best view
        const [p, q] = aspect() < 0.9 ? own.tall : [own.from, own.at];
        C.home = { pos: new T.Vector3(...p), target: new T.Vector3(...q) };
        C.camera.position.copy(C.home.pos); C.controls.target.copy(C.home.target); C.camera.lookAt(C.home.target);
        return;
      }
      const b = L.bounds, t = new T.Vector3(b.centre[0], b.centre[1] * 0.6, b.centre[2]);
      const from = new T.Vector3(...(C.view.camera || [0, 60, 120])).sub(t); let pitch = 0.35;
      // square on, a long thin set is a ribbon across a room: look down it from one corner, low,
      // so the near end is big and the rest falls away behind it (never past the walls' side)
      const wx = b.hi[0] - b.lo[0], wz = b.hi[2] - b.lo[2], flat = Math.hypot(from.x, from.z);
      if (Math.max(wx, wz) > Math.min(wx, wz) * 1.6) {
        const a = 42 * Math.PI / 180, long = Math.cos(a) * flat, side = Math.sin(a) * flat, sx = from.x < 0 ? -1 : 1, sz = from.z < 0 ? -1 : 1;
        from.x = sx * (wx > wz ? long : side); from.z = sz * (wx > wz ? side : long); pitch = 0.235;
      }
      from.y = Math.min(from.y * 0.8, flat * pitch);
      // upright on a phone the width decides the distance: look further down on it, to use the height
      if (aspect() < 0.9) from.y = flat * Math.max(pitch, 0.66);
      from.normalize();
      const right = new T.Vector3(from.z, 0, -from.x).normalize(), up = new T.Vector3().crossVectors(from, right), v = new T.Vector3();
      const ty = Math.tan(fit(38) * Math.PI / 360), tx = ty * aspect();
      let far = b.radius * 2.4;
      // project the track itself, slide it to the middle of the frame, close in until it fills it
      for (let n = 0; n < 30; n++) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, a0 = far, a1 = far, b0 = far, b1 = far;
        for (const tr of L.tracks) for (let i = 0; i < tr.N; i += 25) for (let g = 0; g < 2; g++) {
          v.set(tr.P.x[i], g ? 0 : tr.P.y[i] + 2, tr.P.z[i]).sub(t);
          const z = Math.max(5, far - v.dot(from)), x = v.dot(right) / (z * tx), y = v.dot(up) / (z * ty);
          if (x < x0) { x0 = x; a0 = z; } if (x > x1) { x1 = x; a1 = z; } if (y < y0) { y0 = y; b0 = z; } if (y > y1) { y1 = y; b1 = z; }
        }
        // a slide moves the near end of the set across the frame faster than the far end: allow for
        // the depth of whichever points are at the edges, or a set seen end-on never settles
        t.addScaledVector(right, ((x0 + x1) / 2 + 0.04) * tx * 1.4 / (1 / a0 + 1 / a1)).addScaledVector(up, ((y0 + y1) / 2 + 0.1) * ty * 1.4 / (1 / b0 + 1 / b1));
        far = M.clamp(far * Math.pow(Math.max((x1 - x0) / 1.64, (y1 - y0) / 1.45), 0.5), 40, 315);
      }
      // the frame's centre line may pass above the floor or below it: orbit a point near the set
      // (the lens stays where the fit put it: only the point it turns about comes nearer)
      if (t.y < 2) { const k = Math.min((2 - t.y) / from.y, far * 0.6); t.addScaledVector(from, k); far -= k; }
      C.home = { pos: t.clone().addScaledVector(from, far), target: t };
      C.camera.position.copy(C.home.pos); C.controls.target.copy(t); C.camera.lookAt(t);
    },

    // the first few seconds: from the rug beside the launcher or hub, up to the opening view
    startIntro() {
      if (!C.home) return;
      const T = window.THREE, H = C.home, L = HW.sim.layout, t = L.tracks[0];
      const q = L.set && L.set.id === 'crissCross' ? new T.Vector3(0, 5, 0) : new T.Vector3(t.P.x[0], t.P.y[0] + 1, t.P.z[0]);
      const out = H.pos.clone().sub(q).setY(0).normalize(), a = q.clone().addScaledVector(out, 26 + Math.min(20, L.bounds.radius * 0.15));
      a.x -= out.z * 14; a.z += out.x * 14; a.y = Math.max(3, q.y * 0.7);
      stand(a, 2);
      C.intro = { t: 0, dur: 3.7, a, q };
      C.camera.position.copy(a); C.camera.lookAt(q); C.shaken = false; C.last = null;
    },
    endIntro(blend) {
      if (!C.intro) return;
      C.intro = null;
      if (blend) { C.startBlend(); C.orb.p.copy(C.home.pos); C.camera.lookAt(C.controls.target); }
    },

    reopen() { C.pending = false; C.blend = null; C.frameSet(); C.controls.autoRotate = !C.calm && !C.view.open; if (!C.calm) C.startIntro(); },

    // shake: strength 0..1, weaker with distance from pos (an {x,y,z} or an array)
    kick(strength, pos) {
      if (C.calm || !C.camera) return;
      let k = M.clamp(strength || 0, 0, 1);
      if (pos) { const c = C.camera.position, x = pos.x == null ? pos[0] : pos.x, y = pos.y == null ? pos[1] : pos.y, z = pos.z == null ? pos[2] : pos.z, d = Math.hypot(c.x - x, c.y - y, c.z - z); k *= 1 / (1 + (d / 70) * (d / 70)); }
      C.trauma = Math.min(1, C.trauma + k);
    },

    // a stand near p for looking at p: clear of everything, seeing it, the set behind it
    standNear(p, dists, highs, out) {
      const L = HW.sim.layout; geometry(L);
      const c = L.bounds.centre, hx = C.home.pos.x - c[0], hz = C.home.pos.z - c[2], hl = Math.hypot(hx, hz) || 1; let win = -1e9;
      const T = C.tmp;
      for (const r of dists) for (const h of highs) for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8;
        T.p.set(p.x + Math.sin(a) * r, Math.max(1.8, p.y + h), p.z + Math.cos(a) * r);
        if (!inRoom(T.p)) continue;
        const cl = room(T.p.x, T.p.y, T.p.z); if (cl < 1.2) continue;
        const dx = c[0] - p.x, dz = c[2] - p.z, dl = Math.hypot(dx, dz) + 20;
        // (and from the side the set was dressed for, or what is behind a crash is a bare wall)
        const s = sight(T.p, p, true) * 4 + (Math.sin(a) * hx + Math.cos(a) * hz) / hl * 0.55 - (Math.sin(a) * dx + Math.cos(a) * dz) / dl - h * 0.02 - T.p.distanceTo(C.camera.position) * 0.002;
        if (s > win) { win = s; out.copy(T.p); }
      }
      if (win === -1e9) out.set(p.x + dists[0] * 0.8, p.y + 14, p.z + dists[0] * 0.8);
      return out;
    },

    // Director: a car leaving a lip gets a side-on tracking shot in slow motion (not every
    // jump: at most one every 11 s of sim time, so the cut stays an event)
    onJump(e) {
      const sim = HW.sim, car = e.car;
      if (!C.crashCam || C.mode !== 'director' || C.crash || C.jump || sim.time - C.lastJumpCam < 11 || C.dir.t < 2.6) return;
      const T = window.THREE, p = car.pos, v = car.vel, hl = Math.hypot(v.x, v.z) || 1;
      const reach = Math.min(70, Math.max(18, hl * 0.12));        // about half the flight
      const mid = new T.Vector3(p.x + v.x / hl * reach, p.y, p.z + v.z / hl * reach);
      const pos = C.standNear(mid, [Math.max(26, reach * 0.85), Math.max(36, reach * 1.2)], [-4, 1, 6], new T.Vector3());
      C.jump = { car, real: 0, dur: 2.8, camPos: pos, look: new T.Vector3(p.x, p.y + 1, p.z) };
      C.lastJumpCam = sim.time; C.cut = true;
      HW.main && HW.main.slowmo && HW.main.slowmo(0.25, 1.9);
    },

    setMode(mode, car) {
      if (car !== undefined) C.car = car;
      // the title screen opens over the swoop: keep it for when the title closes
      if (C.intro) { C.pending = !!(HW.title && HW.title.isOpen); C.endIntro(false); C.camera.position.copy(C.home.pos); C.camera.lookAt(C.controls.target); }
      if (mode === C.mode && car === undefined) return;
      C.startBlend();
      C.mode = mode;
      C.controls.enabled = mode === 'orbit';
      C.controls.autoRotate = false;
      if (mode === 'orbit') {
        if (C.pending) { C.reopen(); HW.bus.emit('camera', { mode, car: C.car }); return; }
        // orbit around wherever we were looking
        const fwd = new window.THREE.Vector3(0, 0, -1).applyQuaternion(C.camera.quaternion);
        C.controls.target.copy(C.camera.position).addScaledVector(fwd, M.clamp(C.focusDist, 20, 90));
        const B = C.view.bound, o = C.view.orbit;
        C.controls.target.y = M.clamp(C.controls.target.y, 2, Math.max(20, o[1] * 2));
        C.controls.target.x = M.clamp(C.controls.target.x, o[0] - B, o[0] + B); C.controls.target.z = M.clamp(C.controls.target.z, o[2] - B, o[2] + B);
        C.orb.p.copy(C.camera.position);
      }
      if (mode === 'director') { C.dir.shot = null; }
      C.chase.pos = null;
      HW.bus.emit('camera', { mode, car: C.car });
    },

    startBlend(dur) {
      C.blend = { t: 0, dur: dur || 0.9, p: C.camera.position.clone(), q: C.camera.quaternion.clone(), fov: C.camera.fov };
      if (C.orb) C.orb.p.copy(C.camera.position);
    },

    onCrash(e) {
      if (!C.crashCam || !(C.mode === 'director' || C.mode === 'orbit' && C.autoCrash) || e.speed < 170) return;
      if (C.crash || C.intro || C.mode === 'director' && C.dir.t < 2.6 || HW.sim.time - (C.lastCrashCam == null ? -9 : C.lastCrashCam) < 4) return;
      const T = window.THREE, pos = V.clone(e.pos);
      C.crash = { real: 0, pos, dur: 2.8, a: e.a, camPos: C.standNear(pos, [17, 22], [2.5, 5, 9], new T.Vector3()), back: C.camera.position.clone() };
      C.lastCrashCam = HW.sim.time; C.jump = null; C.cut = true;
      HW.main && HW.main.slowmo && HW.main.slowmo(0.22, 1.6);
    },

    // desired camera pose for the current mode -> {pos, look, up, fov, near} (null: orbit)
    desired(dt, sim) {
      if (HW.replay && HW.replay.active) return HW.replay.camera(dt);
      let car = C.car && C.car.mode !== 'parked' ? C.car : null;
      // the car it followed was picked up, or none was out yet: take the next one that runs
      if (!car && (C.mode === 'chase' || C.mode === 'onboard')) {
        car = sim.cars.find((c) => c.mode === 'track') || null;
        if (car) { C.startBlend(); C.chase.pos = null; HW.ui.follow(car, true); }
      }
      const D = C.D;
      D.up.set(0, 1, 0); D.near = 0.3; D.rigid = false; D.soft = 0; D.hand = 0; D.ap = 0.5; D.pull = 5; D.turn = 0;
      if (C.crash) {
        const K = C.crash; K.real += dt;
        if (K.real > K.dur) { C.crash = null; C.after(); }
        else {
          // creep in on the wreck; the focus starts behind it and pulls on to it
          const u = ease(K.real / K.dur), f = K.a && K.a.mode !== 'parked' ? K.a.pos : K.pos, d = Math.hypot(f.x - K.pos.x, f.y - K.pos.y, f.z - K.pos.z), w = d < 22 ? 0.4 : 0;
          D.look.set(M.lerp(K.pos.x, f.x, w), M.lerp(K.pos.y, f.y, w) + 0.8, M.lerp(K.pos.z, f.z, w));
          D.pos.copy(K.camPos).lerp(D.look, u * 0.24); D.focus.copy(D.look);
          D.fov = 36 - u * 5; D.ap = 1; D.hand = 1.4; D.near = 0.2; D.soft = 6; D.pull = 3.2; if (K.real < 0.12) D.rack = 2.2;
          return D;
        }
      }
      if (C.jump) {
        const J = C.jump, c = J.car; J.real += dt;
        if (J.real > J.dur || c.mode === 'parked') { C.jump = null; C.after(); }
        else {
          D.tmp.set(c.pos.x, c.pos.y + 0.8, c.pos.z); J.look.lerp(D.tmp, damp(9, dt));
          const u = ease(J.real / J.dur), d = J.camPos.distanceTo(J.look);
          D.look.copy(J.look); D.pos.copy(J.camPos).lerp(J.look, u * 0.12); D.focus.copy(D.tmp);
          D.fov = M.clamp(2 * Math.atan(11 / d) * 57.3, 20, 42) - u * 2; D.ap = 0.9; D.hand = 1; D.rigid = true;
          return D;
        }
      }
      if (C.mode === 'director') return C.director(dt, sim);
      return C.ride(C.mode, car, dt);
    },
    // after a crash or jump cam: straight to a fresh shot in the director, glide back in orbit
    after() { C.dir.shot = null; if (C.mode !== 'director') C.startBlend(1.4); },

    // the car the camera keeps pace with right now, if any (50e leaves it sharp)
    riding() {
      const d = C.dir, car = C.mode === 'chase' || C.mode === 'onboard' ? C.car : C.mode === 'director' && d && d.shot && d.shot.ride ? d.car : null;
      return car && !C.blend && !C.intro && car.mode !== 'parked' ? car : null;
    },

    ride(mode, car, dt) {
      const D = C.D, X = C.tmp;
      if ((mode === 'chase' || mode === 'onboard') && !car) return null;
      if (mode === 'onboard' && car.mode !== 'track' && car.mode !== 'retrieving') mode = 'chase';
      if (mode === 'orbit') return null;
      if (mode === 'top') {
        // plan view over the set's middle, high enough for its whole footprint
        const o = HW.sim.layout.bounds, w = Math.max((o.hi[0] - o.lo[0]) / aspect(), o.hi[2] - o.lo[2]) + 14, h = Math.max(90, w / 2 / Math.tan(18 * Math.PI / 180) * 1.12) + o.hi[1] * 0.5;
        D.pos.set(o.centre[0], h, o.centre[2] + 0.01); D.look.set(o.centre[0], 0, o.centre[2]); D.up.set(0, 0, -1); D.focus.copy(D.look); D.fov = 36; D.near = 1; D.ap = 0.12;
        return D;
      }
      const speed = Math.hypot(car.vel.x, car.vel.y, car.vel.z), fast = M.clamp(speed / 320, 0, 1);
      X.q.set(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
      X.f.set(0, 0, -1).applyQuaternion(X.q); X.u.set(0, 1, 0).applyQuaternion(X.q);
      X.a.set(car.pos.x, car.pos.y, car.pos.z);
      if (mode === 'onboard') {
        // taped to the roof just behind the windscreen, tipped down so the bonnet is in frame;
        // it buzzes with speed, a few hundredths of a centimetre
        const e = car.entry, t = C.clock * 9, k = C.calm ? 0 : fast * 0.035;
        D.pos.copy(X.a).addScaledVector(X.u, e.heightCm * 1.16 + 0.55 + wob(t, 1) * k).addScaledVector(X.f, -e.lengthCm * 0.12);
        D.look.copy(D.pos).addScaledVector(X.f, 20).addScaledVector(X.u, -2 + wob(t, 7) * k * 5);
        // close enough to the bonnet that the room melts, open little enough that the road does not
        let ahead = 11;
        for (const o of HW.sim.cars) {
          if (o === car || o.mode === 'parked') continue;
          D.tmp.set(o.pos.x, o.pos.y, o.pos.z).sub(D.pos); const d = D.tmp.length();
          if (d < 45 && D.tmp.dot(X.f) > d * 0.8) ahead = Math.min(ahead, Math.max(6, d));
        }
        D.up.copy(X.u); D.focus.copy(D.pos).addScaledVector(X.f, ahead); D.fov = 66 + fast * 12; D.near = 0.05; D.rigid = true; D.ap = 0.15; D.pull = 8;
        return D;
      }
      // chase: the car is carried rigidly, only the DIRECTION behind it is lazy. (Lagging the
      // position at 250 cm/s is what used to leave the camera half a metre back.)
      const H = C.chase, L = HW.sim.layout; geometry(L);
      if (!H.pos) { H.pos = X.a.clone(); H.dir.copy(speed > 30 ? D.tmp.set(car.vel.x, car.vel.y, car.vel.z).normalize() : X.f); H.up.set(0, 1, 0); H.ahead.set(0, 0, 0); H.lift = 0; }
      if (speed > 25) H.dir.lerp(D.tmp.set(car.vel.x, car.vel.y, car.vel.z).multiplyScalar(1 / speed), damp(5.5, dt));
      if (H.dir.lengthSq() < 0.01) H.dir.copy(X.f); H.dir.normalize();
      H.pos.lerp(X.a, damp(26, dt)); if (H.pos.distanceToSquared(X.a) > 900) H.pos.copy(X.a);
      // look down the track: the point the car reaches in about a fifth of a second
      const tr = car.track || L.path || L.tracks[0];
      D.tmp.copy(H.dir).multiplyScalar(8);
      if (car.mode === 'track' && tr) {
        let i = Math.round((car.s + (car.v < 0 ? -1 : 1) * (6 + fast * 16)) / tr.ds); i = tr.closed ? ((i % tr.N) + tr.N) % tr.N : M.clamp(i, 0, tr.N - 1);
        D.tmp.set(tr.P.x[i] - X.a.x, tr.P.y[i] - X.a.y, tr.P.z[i] - X.a.z).clampLength(0, 13);
      }
      H.ahead.lerp(D.tmp, damp(6, dt));
      // lean with the banking, but only part of the way and never past the horizon
      D.tmp.set(0, 1, 0); if (car.mode === 'track' && X.u.y > 0) D.tmp.addScaledVector(X.u, 0.7);
      H.up.lerp(D.tmp.normalize(), damp(4.5, dt)).normalize();
      X.f.copy(H.dir); X.f.y *= 0.3; if (Math.hypot(X.f.x, X.f.z) < 0.15) X.f.set(H.ahead.x || 0.1, 0, H.ahead.z); X.f.normalize();
      D.pos.copy(H.pos).addScaledVector(X.f, -(12.5 + fast * 2.5)); D.pos.y += 4.6;
      D.pos.x = M.clamp(D.pos.x, G.lo[0], G.hi[0]); D.pos.z = M.clamp(D.pos.z, G.lo[2], G.hi[2]); D.pos.y = Math.max(D.pos.y, 1.8);
      // anything in the way lifts the camera over it, smoothly; if that is not enough yet, at once
      let up = 0; while (up < 18 && room(D.pos.x, D.pos.y + up, D.pos.z) < 0.6) up += 1;
      H.lift += (up - H.lift) * damp(up > H.lift ? 16 : 3, dt);
      D.pos.y += H.lift; if (room(D.pos.x, D.pos.y, D.pos.z) < -1.5) { D.pos.y += up - H.lift; H.lift = up; }
      D.look.copy(H.pos).addScaledVector(H.ahead, 0.62); D.look.y += 1.6;
      D.up.copy(H.up); D.turn = 22;
      // on the track the camera stands in the channel the car has just come through, over the
      // track's own floor: close behind and a little above it everywhere, loops included
      if (car.mode === 'track' && tr) {
        const go = car.v < 0 ? -1 : 1;
        C.onTrack(tr, car.s - go * (9.6 + fast * 1.0), 3.3, D.pos, D.up);
        let n = 0; while (n++ < 5 && boxRoom(D.pos.x, D.pos.y, D.pos.z) < 0.4) D.pos.addScaledVector(D.up, 0.8);
        // the car low in the frame and the road ahead above it; a loop curls up ahead by itself
        const F = car.frame, curl = F && F.kx != null ? M.clamp((F.kx * F.ux + F.ky * F.uy + F.kz * F.uz) / 0.06, 0, 1) : 0;
        H.curl = (H.curl || 0) + (curl - (H.curl || 0)) * damp(5, dt);
        C.onTrack(tr, car.s + go * (2.9 + 0.9 * H.curl), 2.2 - 1.1 * H.curl, D.look, null);
        // on the flat, lean only part of the way with the banking; in a loop, go all the way round
        const flat = M.clamp((D.up.y - 0.35) / 0.4, 0, 1) * 0.45; D.up.y += flat; D.up.normalize(); H.up.copy(D.up);
        D.turn = 90;
      }
      D.focus.copy(X.a); D.fov = 43 + fast * 11; D.near = 0.15; D.ap = 0.26; D.pull = 40; D.rigid = true; D.hand = 0.2 + fast * 0.25;
      return D;
    },

    // a point h above the floor of a track at arc length s (run on straight past an open end)
    onTrack(t, s, h, out, up) {
      let f = s / t.ds, over = 0;
      if (t.closed) f = ((f % t.N) + t.N) % t.N; else { const c = M.clamp(f, 0, t.N - 1.001); over = (f - c) * t.ds; f = c; }
      const i = Math.floor(f) % t.N, j = t.closed ? (i + 1) % t.N : Math.min(i + 1, t.N - 1), w = f - Math.floor(f), P = t.P, U = t.U, F = t.T;
      const ux = M.lerp(U.x[i], U.x[j], w), uy = M.lerp(U.y[i], U.y[j], w), uz = M.lerp(U.z[i], U.z[j], w);
      out.set(M.lerp(P.x[i], P.x[j], w) + ux * h + F.x[i] * over, M.lerp(P.y[i], P.y[j], w) + uy * h + F.y[i] * over, M.lerp(P.z[i], P.z[j], w) + uz * h + F.z[i] * over);
      if (up) up.set(ux, uy, uz);
      return out;
    },
    // what an orbit view is about: the followed car, else the car that looks biggest in the
    // middle of the frame, else whatever is being orbited. Returns the distance to focus at.
    heroDist(cam, sim) {
      const v = C.D.tmp; let win = null, far = 1e9;
      cam.updateMatrixWorld();
      for (const c of (sim && sim.cars) || []) {
        if (c.mode === 'parked') continue;
        const d = cam.position.distanceTo(v.set(c.pos.x, c.pos.y, c.pos.z));
        v.applyMatrix4(cam.matrixWorldInverse); if (v.z > -1) continue;
        v.applyMatrix4(cam.projectionMatrix);
        if (Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.8) continue;
        const e = d * (c === C.car ? 0.4 : 1) * (c === C.hero ? 0.85 : 1);      // keep the one it has
        if (e < far) { far = e; win = c; C.heroD = d; }
      }
      C.hero = win;
      return win ? C.heroD : cam.position.distanceTo(C.controls.target);
    },

    // the auto-director: pick a shot that a car is about to enter, hold it until the car has gone
    director(dt, sim) {
      const d = C.dir, D = C.D, L = sim.layout;
      if (!d.shots || d.L !== L) { d.shots = makeShots(L); d.L = L; d.log = []; }
      d.t += dt;
      const run = (c) => c.mode === 'track' && Math.abs(c.v) > 25;
      const lost = d.shot && d.shot.ride && (!d.car || /parked|held|retrieving/.test(d.car.mode) || !run(d.car) && d.t > 2 && sim.cars.some(run));
      // a shot with nothing in it is over: the car has gone by, or never came
      const rides = d.shot && (d.shot.mode || d.shot.name === 'dolly');
      d.bare = rides || C.readable(sim) ? 0 : (d.bare || 0) + dt;
      const bare = d.bare > 0.4 && d.t > (d.shot && d.shot.tr ? Math.max(0.9, (d.eta || 0) + 0.35) : 1) && sim.cars.some(run);
      if (!d.shot || lost && d.t > 0.6 || bare || d.t > Math.max(3.4, d.due + 1.4)) { C.nextShot(sim, run, lost || bare, bare); d.bare = 0; }
      if (d.shot.tr || !d.shot.ride) {
        // planted cameras watch whichever running car is nearest to what they are framed on
        const q = d.shot.q; let m = 1e9;
        if (q) for (const c of sim.cars) if (c.mode === 'track' || c.mode === 'free') { const e = Math.hypot(c.pos.x - q.x, c.pos.y - q.y, c.pos.z - q.z) - (c === d.car ? 30 : 0); if (e < m) { m = e; d.near = c; } }
        if (m === 1e9) d.near = null; d.car = d.near;
      }
      if (d.shot.mode) return C.ride(d.shot.mode, d.car, dt) || C.D;
      D.hand = 1; d.shot.pose(d.t, d.car, D);
      return D;
    },
    // is any car in the picture, big enough to be what the picture is about, and not behind the track?
    readable(sim) {
      const cam = C.camera, v = C.tmp.p; cam.updateMatrixWorld();
      for (const c of sim.cars) {
        if (c.mode === 'parked') continue;
        const d = cam.position.distanceTo(v.set(c.pos.x, c.pos.y, c.pos.z)); v.project(cam);
        if (v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.9 && 7 / (2 * d * Math.tan(cam.fov * Math.PI / 360)) > 0.05 && sight(cam.position, c.pos, true) > 0.97) return true;
      }
      return false;
    },
    nextShot(sim, run, force, bare) {
      const d = C.dir, runners = sim.cars.filter(run), sprawl = M.clamp((sim.layout.bounds.radius - 80) / 60, 0, 1);      // three metres of track: from afar the cars are specks
      let win = null;
      for (const s of d.shots) {
        const ago = d.log.lastIndexOf(s.name), old = ago < 0 ? 12 : d.log.length - ago;
        if (old < Math.min(5, d.shots.length - 3) || s.ride && !runners.length) continue;
        let score = Math.min(old, 12) * 0.35 + Math.random() * 2 - (d.shot && s.size === d.shot.size ? 2.5 : 0), due = s.ride ? 3 + Math.random() * 2 : 4.6 + Math.random(), car = null, soon = 0;
        if (s.size === 'wide') score += !runners.length ? 2 : bare ? -4 : d.log.length % 5 === 2 ? 5 - sprawl * 3.5 : -1.2 - sprawl * 2;   // every fifth shot shows where we are
        if (s.size === 'ride') score += sprawl * 2.5 + (bare ? 2 : 0);
        if (s.tr) {
          let eta = 1e9;
          for (const c of runners) {
            if ((c.track || sim.layout.path) !== s.tr) continue;
            let g = (s.s - c.s) * Math.sign(c.v); if (s.tr.closed && g < 0) g += s.tr.length;
            const t = g / Math.abs(c.v); if (t > 0.1 && t < eta) { eta = t; car = c; }
          }
          // cut to it as the car comes into reach, not while the track is still empty
          if (eta < 0.55) { score += 4; due = eta + 1.6; soon = eta; } else { if (runners.length || d.shot && d.t < 6.5 && !force) continue; score -= 2; due = 3; }
        }
        if (!win || score > win.score) win = { s, score, due, car, soon };
      }
      if (!win) { if (d.shot && !force && d.t < 7) return; win = { s: d.shots.find((s) => s.name === 'crane'), due: 4, car: null }; }
      d.shot = win.s; d.t = 0; d.due = win.due; d.eta = win.soon; d.idx++; d.near = null;
      d.log.push(win.s.name); if (d.log.length > 40) d.log.shift();
      if (win.s.ride) { d.car = runners[Math.floor(Math.random() * runners.length)]; C.chase.pos = null; } else d.car = win.car;
      if (!C.blend || C.blend.t > 0.05) C.cut = true;
    },

    update(dt, sim) {
      const cam = C.camera, X = C.tmp; C.clock += dt;
      // The title opened over the opening flight: put the flight away, and play it from the start
      // when the title closes (the title would hand back the pose it found, down on the rug).
      const titled = !!(HW.title && HW.title.isOpen);
      // behind the title the camera sways a few degrees and comes back: a full turn would carry the
      // set behind the badge and the box in front of everything
      C.swayT = titled ? (C.swayT || 0) + dt : 0;
      C.controls.autoRotateSpeed = titled ? 0.35 * Math.cos(C.swayT * 0.24) : 0.35;
      if (titled && C.intro) { C.pending = true; C.endIntro(false); C.orb.p.copy(cam.position); }
      if (!titled && C.pending && C.mode === 'orbit') C.reopen();
      // take last frame's shake off again, unless someone else has moved the camera since
      const mine = C.last && cam.position.distanceToSquared(C.shown.p) < 1e-8;
      if (mine && C.shaken) { cam.position.copy(C.base.p); cam.quaternion.copy(C.base.q); }
      if (!mine && C.last) { if (C.intro) C.endIntro(false); C.orb.p.copy(cam.position); }
      let focus, ap, pull = 5, hand = 0;
      if (C.intro) {
        const I = C.intro; I.t += dt;
        const u = ease(I.t / I.dur), v = ease(I.t / I.dur * 1.15);
        // out along the rug first, then up: the height comes in later than the distance
        cam.position.lerpVectors(I.a, C.home.pos, u); cam.position.y = M.lerp(I.a.y, C.home.pos.y, u * u); stand(cam.position, 1.5);
        X.look.lerpVectors(I.q, C.controls.target, v); cam.up.set(0, 1, 0); cam.lookAt(X.look);
        cam.fov = fit(M.lerp(46, 38, u)); cam.near = 0.3; cam.updateProjectionMatrix();
        focus = cam.position.distanceTo(X.look); ap = M.lerp(0.7, 0.52, u); pull = 9; hand = (1 - u) * 0.6;
        if (I.t >= I.dur) { C.intro = null; C.orb.p.copy(cam.position); }
      } else {
        const des = C.desired(dt, sim);
        if (C.mode !== 'orbit') C.controls.enabled = !des;      // nobody to ride with: the view is the viewer's
        if (!des) {
          // orbit mode: OrbitControls owns the camera; a blend plays over its pose, not into it
          if (C.blend) cam.position.copy(C.orb.p);
          C.controls.update(dt);
          C.orb.p.copy(cam.position);
          if (C.blend) C.applyBlend(dt, null);
          const want = fit(38);
          if (!C.blend && (Math.abs(cam.fov - want) > 0.05 || cam.near !== 0.5)) { cam.fov = want; cam.near = 0.5; cam.updateProjectionMatrix(); }
          // up close the lens follows a car; from across the rug it holds the set and lets the room go
          const whole = cam.position.distanceTo(C.controls.target), wide = M.clamp((whole - 50) / 45, 0, 1);
          // focus a third of the way in, as a photographer would: the near end of the track stays crisp
          const b = sim.layout.bounds, p = cam.position, out = (i, v) => Math.max(b.lo[i] - v, 0, v - b.hi[i]);
          const near = Math.hypot(out(0, p.x), out(1, p.y), out(2, p.z));
          focus = M.lerp(C.heroDist(cam, sim), Math.min(whole, Math.max(40, near * 1.42)), wide); ap = M.lerp(0.42, 0.52 * M.clamp(62 / b.radius, 0.45, 1), wide); pull = 9;      // a long set needs a smaller opening
        } else {
          X.m.lookAt(des.pos, des.look, des.up); X.q.setFromRotationMatrix(X.m);
          const fov = fit(des.fov); let k = damp(6, dt);
          if (C.cut) { C.blend = null; cam.position.copy(des.pos); cam.quaternion.copy(X.q); k = 1; }
          else if (C.blend) C.applyBlend(dt, { pos: des.pos, q: X.q, fov });
          else if (des.rigid) { cam.position.copy(des.pos); if (C.mode === 'top') cam.quaternion.copy(X.q); else cam.quaternion.slerp(X.q, damp(des.turn || (des.near < 0.1 ? 38 : 22), dt)); }
          else { cam.position.lerp(des.pos, damp(14, dt)); cam.quaternion.slerp(X.q, damp(des.soft || 9, dt)); }
          if (!C.blend && (Math.abs(cam.fov - fov) > 0.01 || cam.near !== des.near)) { cam.fov = M.lerp(cam.fov, fov, k); cam.near = des.near; cam.updateProjectionMatrix(); }
          focus = cam.position.distanceTo(des.focus || des.look); ap = des.ap == null ? 0.6 : des.ap; hand = des.hand || 0; pull = des.pull || 5;
          if (C.cut) { C.focusDist = focus * (des.rack || 1.35); C.aperture = ap; C.cut = false; des.rack = 0; }
        }
      }
      C.focusDist += (Math.max(2, focus) - C.focusDist) * damp(pull, dt);
      C.aperture += (ap - C.aperture) * damp(5, dt);
      C.shake(dt, C.calm ? 0 : hand);
    },

    // the hand on the camera, plus whatever the last kick left: rotation mostly, a little position
    shake(dt, hand) {
      const cam = C.camera, X = C.tmp, t = C.clock;
      C.base.p.copy(cam.position); C.base.q.copy(cam.quaternion);
      C.trauma = Math.max(0, C.trauma - dt * 1.5);
      const k = C.trauma * C.trauma, w = cam.fov / 40;          // a long lens magnifies the hand: scale it back
      C.shaken = k > 1e-4 || hand > 0;
      if (C.shaken) {
        const h = hand * 0.0034 * w, r = k * 0.055 * w, s = t * 7;
        X.e.set(wob(t, 3) * h + wob(s, 11) * r, wob(t, 9) * h + wob(s, 23) * r, wob(t, 17) * h * 0.6 + wob(s, 31) * r * 1.2);
        X.q.setFromEuler(X.e); cam.quaternion.multiply(X.q);
        const p = Math.min(0.9, C.focusDist * 0.012) * k + hand * 0.03;
        cam.position.x += wob(s * 0.9, 41) * p * (k > 1e-4 ? 1 : 0.4); cam.position.y += wob(s * 0.9, 53) * p * (k > 1e-4 ? 1 : 0.4);
        cam.position.y = Math.max(cam.position.y, 0.8);
      }
      C.shown.p.copy(cam.position); C.last = true;
    },

    applyBlend(dt, target) {
      const cam = C.camera, b = C.blend;
      b.t += dt;
      const u = M.clamp(b.t / b.dur, 0, 1), e = ease(u), X = C.tmp;
      const tq = target ? target.q : cam.quaternion, fov = target ? target.fov : fit(38);
      // blending into orbit: OrbitControls' pose, just computed on the camera, is the target
      X.p.copy(target ? target.pos : cam.position);
      C.orb.q.copy(b.q).slerp(tq, e);
      cam.position.copy(b.p).lerp(X.p, e); cam.quaternion.copy(C.orb.q);
      cam.fov = M.lerp(b.fov, fov, e); cam.updateProjectionMatrix();
      if (u >= 1) C.blend = null;
    },
  });
  C.makeShots = makeShots; C.clearance = (p) => { geometry(HW.sim.layout); return room(p.x, p.y, p.z); };
})(window.HW);
