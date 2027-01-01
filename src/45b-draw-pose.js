// 45b-draw-pose.js - what the eye sees, as opposed to where the physics is. Drawing only: nothing
// here feeds back into the sim, so the regression stays bit-identical.
//
// 1. The physics moves in steps (1/1920 s in the channel, 1/480 s for a loose car) and a drawn
//    frame falls somewhere between two of them. Every car is shown as it was exactly one rigid-body
//    step ago, between the two poses around that moment, so motion is even at any refresh rate
//    and in any slow motion.
// 2. Where the model has to change a car's pose outright (caught by a lane, lifted to hover, set
//    down) the difference is kept as an offset that dies away in a few hundredths of a second,
//    with the low axle resting on the track: the tail touches, then the nose comes down.
(function (HW) {
  const Q = HW.Q, V = HW.V;
  const conj = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
  // q turned by the rotation vector w*t (world axes)
  function spin(q, w, t, out) {
    const l = Math.hypot(w.x, w.y, w.z), a = l * t;
    if (Math.abs(a) < 1e-7) { out = out || {}; out.x = q.x; out.y = q.y; out.z = q.z; out.w = q.w; return out; }
    const s = Math.sin(a / 2) / l;
    return Q.mul({ x: w.x * s, y: w.y * s, z: w.z * s, w: Math.cos(a / 2) }, q, out);
  }
  const dtP = (sim) => 1 / sim.cfg.physHz;
  const D = (HW.drawPose = {
    // the pose to draw. Called inside a substep it speaks for that substep's end; after the steps of
    // a frame `late` is the time left over that no step has covered yet
    at(car, sim, out, late) {
      const end = late == null ? sim.time + 1 / sim.cfg.substepHz : sim.time, now = end + (late || 0);
      const d = dtP(sim), p = (out.p = out.p || {}), q = (out.q = out.q || {});
      if (car.mode === 'free' && car._p0) {
        const u = (now - car._tPose) / d, a = car._p0, b = car.pos;
        p.x = a.x + (b.x - a.x) * u; p.y = a.y + (b.y - a.y) * u; p.z = a.z + (b.z - a.z) * u;
        Q.slerp(car._q0, car.quat, Math.max(0, Math.min(1, u)), q);
      } else {
        const t = car.mode === 'track' ? now - end - d : 0;
        p.x = car.pos.x + car.vel.x * t; p.y = car.pos.y + car.vel.y * t; p.z = car.pos.z + car.vel.z * t;
        spin(car.quat, car.angVel, t, q);
        // a rolling car can only get across the lane by pointing where it is going
        if (car.mode === 'track' && car._yaw) Q.mul(q, { x: 0, y: -Math.sin(car._yaw / 2), z: 0, w: Math.cos(car._yaw / 2) }, q);
      }
      const e = car._ease;
      if (e) {
        const k = (now - e.t) / e.tau, s = k > 9 ? 0 : (1 + k) * Math.exp(-k);
        if (s < 1e-3) car._ease = null;
        else {
          const r = Q.slerp({ x: 0, y: 0, z: 0, w: 1 }, e.q, s, {});
          Q.mul(q, r, q);
          p.x += e.p.x * s; p.y += e.p.y * s; p.z += e.p.z * s;
          if (car.mode === 'track') {
            // stand on the low axle, not through the floor
            const low = 2 * Math.abs(r.x) * car.entry.wheelbaseCm / 2 + 2 * Math.abs(r.z) * car.wid / 2;
            const f = car.frame, up = (e.p.x * f.ux + e.p.y * f.uy + e.p.z * f.uz) * s, lift = Math.max(0, low - car.h - Math.max(0, up));
            p.x += f.ux * lift; p.y += f.uy * lift; p.z += f.uz * lift;
          }
        }
      }
      return out;
    },
    // the model is about to show `car` somewhere else than `was` (what at() gave just before)
    soften(car, sim, was) {
      car._ease = null;
      const n = D.at(car, sim, {}), dp = V.sub(was.p, n.p), dq = Q.mul(conj(n.q), was.q, {}), far = V.len(dp);
      if (far > 8) return;                                         // really somewhere else: no glide
      if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; }
      car._ease = { p: dp, q: dq, t: sim.time + 1 / sim.cfg.substepHz, tau: Math.min(0.045, 0.016 + 0.012 * far) };
    },
    // a car has just left the channel
    loose(car, sim) {
      const d = dtP(sim);
      car._tPose = sim.time + 1 / sim.cfg.substepHz;
      car._p0 = V.addScaled(car.pos, car.vel, -d); car._q0 = spin(car.quat, car.angVel, -d);
    },
    // before the new Rapier pose is read
    stepped(car, dt) {
      if (!car._p0) { car._p0 = {}; car._q0 = {}; car._tPose = 0; }
      V.copy(car._p0, car.pos); const a = car._q0, b = car.quat; a.x = b.x; a.y = b.y; a.z = b.z; a.w = b.w;
      car._tPose += dt;
    },
    // after the steps of a frame: put the drawn poses into the cars; before the next: take them out
    show(sim, dt) {
      const o = D._o || (D._o = {}), k = 1 - Math.exp(-dt * sim.cfg.timeScale / 0.035);
      for (const c of sim.cars) {
        // heading inside the lane: along its line of travel, as far as its corners find room
        if (c.mode === 'track' && c.track) {
          const W = c.track.W ? c.track.W[c.frame.i] : sim.cfg.laneW, room = Math.max(0, (W - c.wid) / 2 - Math.abs(c.d)) + 0.09;
          const v = Math.abs(c.v) < 60 ? 60 * (c.v < 0 ? -1 : 1) : c.v, lim = Math.min(0.16, room / c.halfLen);
          c._yaw = (c._yaw || 0) + (HW.math.clamp(c.vd / v, -lim, lim) - (c._yaw || 0)) * k;
        } else c._yaw = 0;
        if (c.mode === 'parked') { c._raw = null; continue; }
        D.at(c, sim, o, sim.acc);
        c._raw = { x: c.pos.x, y: c.pos.y, z: c.pos.z, q: { ...c.quat }, sx: o.p.x, sy: o.p.y };
        V.copy(c.pos, o.p); c.quat.x = o.q.x; c.quat.y = o.q.y; c.quat.z = o.q.z; c.quat.w = o.q.w;
      }
    },
    hide(sim) {
      for (const c of sim.cars) {
        const r = c._raw; c._raw = null;
        if (!r || c.pos.x !== r.sx || c.pos.y !== r.sy) continue;      // somebody else has moved it since
        c.pos.x = r.x; c.pos.y = r.y; c.pos.z = r.z; Object.assign(c.quat, r.q);
      }
    },
  });
})(window.HW);
