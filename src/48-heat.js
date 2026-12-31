// 48-heat.js - the heat game: a push-your-luck score laid over the simulation. Pure logic, no
// DOM and no THREE, and strictly a reader: it never writes to the sim and never calls sim.rng.
//
// Near misses, clean laps, landed jumps and a slow drip per running car feed an unbanked POT.
// Points are multiplied by the cars running plus half a step per heat level, so a hot pot
// earns faster and banking early costs something. The pot's size sets the level, LUKEWARM to
// BOILING. A hard crash or a car nobody caught burns the lot; bank() makes it safe and starts
// again at LUKEWARM. Left alone, the pot cools.
(function (HW) {
  const LEVELS = ['LUKEWARM', 'WARM', 'TOASTY', 'HOT', 'SCORCHING', 'BOILING'];
  const T = {
    at: [0, 400, 1400, 4000, 9500, 20000],   // pot needed for each level
    nearLens: 1.5,                           // closest approach that counts, in car lengths
    nearMin: 90,                             // cm/s, slower than this is parking
    settle: 0.35,                            // s with no contact before a near miss pays
    cooldown: 0.9,                           // s per pair
    drip: 2,                                 // points per running car per second
    hardHit: 150,                            // cm/s closing speed that burns the pot
    idle: 3.5, cool: 0.045,                  // s of nothing, then this fraction per second
    missed: 0.4,                             // share of the pot a missed jump costs
    minBank: 50,
  };

  const S = (HW.heat = {
    LEVELS, T, level: 0, value: 0, pot: 0, mult: 1, cars: 0, banked: 0, best: 0, canBank: false, active: true,

    init(sim) {
      S.sim = sim;
      S.setId = (sim.layout.set && sim.layout.set.id) || HW.config.set || 'crissCross';
      S.active = !sim.race;                    // Race Day has its own scoreboard
      S.best = load(S.setId);
      S.reset();
      if (S.bound) return;
      S.bound = true;
      const on = (t, f) => HW.bus.on(t, f);
      on('crash', (e) => { spoil(e.a); spoil(e.b); if (e.speed > T.hardHit) S.pendingBust = true; });
      on('bump', (e) => { spoil(e.a); spoil(e.b); });
      on('derail', (e) => { if (e.cause !== 'jump') { spoil(e.car); S.loose.add(e.car); } });
      on('recapture', (e) => S.loose.delete(e.car));
      // the hand only comes for a car that left the lane and stayed out: that one was not caught
      on('retrieve', (e) => { if (S.loose.delete(e.car)) S.pendingBust = true; });
      on('lap', (e) => S.onLap(e));
      on('jump', (e) => S.onJump(e));
      on('raceDone', () => { S.banked += 150; HW.bus.emit('heatAdd', { points: 150, label: 'RACE RUN', kind: 'race' }); });
    },

    reset() {
      S.pot = 0; S.level = 0; S.value = 0; S.mult = 1; S.cars = 0; S.idleT = 0; S.canBank = false; S.banked = 0;
      S.pairs = new Map(); S.waiting = []; S.spoiled = new Map(); S.streak = new Map(); S.loose = new Set();
      S.pendingBust = false; S.lastT = S.sim ? S.sim.time : 0;
    },

    // points before the multiplier; the event carries what actually went into the pot
    add(base, label, kind, pos, car) {
      if (!S.active) return 0;
      const pts = Math.max(1, Math.round(base * S.mult));
      S.pot += pts; S.idleT = 0;
      HW.bus.emit('heatAdd', { points: pts, label, kind, pos, car });
      return pts;
    },

    onLap(e) {
      const n = (S.streak.get(e.car) || 0) + 1;
      S.streak.set(e.car, n);
      // a lap of a long track is worth more than a lap of a short one
      const len = e.car.track ? e.car.track.length : 400;
      const base = HW.math.clamp(len / 60, 4, 30) * (1 + 0.1 * Math.min(n - 1, 10));
      const mile = n % 10 === 0;
      S.add(base + (mile ? 25 : 0), mile ? n + ' CLEAN LAPS' : 'LAP', mile ? 'streak' : 'lap', copy(e.car.pos), e.car);
    },

    onJump(e) {
      if (!e.landed) {
        // long jumps miss often enough that burning everything would end the game: they singe it
        spoil(e.car); S.loose.delete(e.car);
        const lost = Math.round(S.pot * T.missed);
        if (!S.active || lost < 20) return;
        S.pot -= lost;
        HW.bus.emit('heatAdd', { points: -lost, label: 'MISSED IT', kind: 'miss', pos: copy(e.car.pos), car: e.car });
        return;
      }
      // one launcher, one car at a time: each landing has to count for more
      const base = (25 + e.dist * 0.7 + e.air * 90) * (S.sim.layout.launchers.length ? 2.4 : 1);
      S.add(base, e.dist > 90 ? 'BIG AIR' : 'LANDED IT', 'jump', copy(e.car.pos), e.car);
    },

    update(simDt, sim) {
      // the sim clock, not the frame clock: it stands still when the game does
      const dt = sim.time - S.lastT;
      S.lastT = sim.time;
      if (!(dt > 0) || !S.active) return;
      const now = sim.time, run = [];
      for (const c of sim.cars) {
        if ((c.mode === 'track' && Math.abs(c.v) > 25) || (c.mode === 'free' && c.jump)) run.push(c);
        else if (c.mode === 'parked') { S.streak.delete(c); S.loose.delete(c); }
      }
      S.cars = run.length;
      S.mult = Math.max(1, Math.min(5, S.cars)) + 0.5 * S.level;
      if (S.pendingBust) { S.pendingBust = false; S.bust(); }
      near(run, dt, now);
      // near misses that have survived long enough to be sure they missed
      for (let i = S.waiting.length - 1; i >= 0; i--) {
        const w = S.waiting[i];
        if ((S.spoiled.get(w.a) || -1) >= w.t - 0.02 || (S.spoiled.get(w.b) || -1) >= w.t - 0.02) { S.waiting.splice(i, 1); continue; }
        if (now - w.t < T.settle) continue;
        S.waiting.splice(i, 1);
        const label = w.gap < 1 ? 'PAINT SWAP, NEARLY' : w.gap < 3 ? 'CLOSE ONE' : 'NEAR MISS';
        const points = S.add(w.base, label, 'near', w.pos, w.a);
        HW.bus.emit('nearMiss', { a: w.a, b: w.b, pos: w.pos, gap: w.gap, points });
      }
      S.pot += T.drip * S.cars * S.mult * dt;
      S.idleT += dt;
      if (S.idleT > T.idle) S.pot *= Math.exp(-T.cool * dt);
      if (S.pot < 0.5 && !S.cars) S.pot = 0;
      relevel();
    },

    bust() {
      S.streak.clear(); S.waiting.length = 0;
      const lost = Math.round(S.pot), level = S.level;
      S.pot = 0; relevel(true);
      if (lost >= 60) HW.bus.emit('heatBust', { lost, level });
    },

    bank() {
      if (!S.canBank) return false;
      const points = Math.round(S.pot), level = S.level, best = points > S.best;
      S.banked += points; S.pot = 0; S.idleT = 0;
      if (best) { S.best = points; save(S.setId, points); }
      relevel(true);
      HW.bus.emit('heatBank', { points, level, total: S.banked, best });
      return true;
    },
  });

  function relevel(quiet) {
    const prev = S.level;
    let l = 0;
    while (l < 5 && S.pot >= T.at[l + 1]) l++;
    // a little slack on the way down, so a cooling pot does not flicker between two names
    if (l < prev && !quiet && S.pot > T.at[prev] * 0.92) l = prev;
    const lo = T.at[l], hi = l < 5 ? T.at[l + 1] : lo * 2;
    S.level = l;
    S.value = HW.math.clamp((S.pot - lo) / (hi - lo), 0, 1);
    S.canBank = S.active && S.pot >= T.minBank;
    if (l !== prev) HW.bus.emit('heat', { level: l, prev });
  }

  // closest approach of every pair, found inside the frame it happened in
  function near(run, dt, now) {
    for (let i = 0; i < run.length; i++) {
      for (let j = i + 1; j < run.length; j++) {
        const a = run[i], b = run[j], va = a.vel, vb = b.vel;
        const rx = b.pos.x - a.pos.x, ry = b.pos.y - a.pos.y, rz = b.pos.z - a.pos.z;
        const reach = T.nearLens * (a.len + b.len) / 2;
        const r2 = rx * rx + ry * ry + rz * rz;
        if (r2 > 1600) continue;                                   // 40 cm: nothing to see yet
        const wx = vb.x - va.x, wy = vb.y - va.y, wz = vb.z - va.z, w2 = wx * wx + wy * wy + wz * wz;
        if (w2 < T.nearMin * T.nearMin) continue;
        const ts = -(rx * wx + ry * wy + rz * wz) / w2;            // when they were, or will be, closest
        if (ts > 0 || ts < -dt * 1.05) continue;
        const dx = rx + wx * ts, dy = ry + wy * ts, dz = rz + wz * ts, d = Math.hypot(dx, dy, dz);
        if (d > reach) continue;
        const sa = Math.hypot(va.x, va.y, va.z), sb = Math.hypot(vb.x, vb.y, vb.z);
        if (sa < T.nearMin || sb < T.nearMin) continue;
        // nose to tail in one lane is a queue, not a near miss
        if ((va.x * vb.x + va.y * vb.y + va.z * vb.z) / (sa * sb) > 0.8) continue;
        const key = a.id < b.id ? a.id * 1000 + b.id : b.id * 1000 + a.id;
        if (now - (S.pairs.has(key) ? S.pairs.get(key) : -9) < T.cooldown) continue;
        S.pairs.set(key, now);
        const touch = ((a.len + b.len) / 2 + (a.wid + b.wid) / 2) / 2;   // centres at contact, side on
        const gap = Math.max(0, d - touch), tight = 1 - HW.math.clamp(gap / Math.max(1, reach - touch), 0, 1);
        const base = (10 + 26 * tight) * HW.math.clamp(Math.sqrt(w2) / 450, 0.5, 1.5);
        S.waiting.push({ a, b, t: now + ts, gap, base, pos: { x: a.pos.x + va.x * ts + dx / 2, y: a.pos.y + va.y * ts + dy / 2 + 2, z: a.pos.z + va.z * ts + dz / 2 } });
      }
    }
  }

  function spoil(car) { if (S.sim && car) { S.spoiled.set(car, S.sim.time); S.streak.delete(car); } }
  function copy(p) { return { x: p.x, y: p.y + 3, z: p.z }; }
  function load(id) { try { return +localStorage.getItem('hw.heat.' + id) || 0; } catch (e) { return 0; } }
  function save(id, v) { try { localStorage.setItem('hw.heat.' + id, String(v)); } catch (e) { /* storage blocked */ } }
})(window.HW);
