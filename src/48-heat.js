// 48-heat.js - the heat game: a push-your-luck score laid over the simulation. Pure logic, no
// DOM and no THREE, and strictly a reader: it never writes to the sim and never calls sim.rng.
//
// Near misses, clean laps, landed jumps and a slow drip per running car feed an unbanked POT.
// Points are multiplied by the cars running plus half a step per heat level, so a hot pot
// earns faster and banking early costs something. The pot's size sets the level, LUKEWARM to
// BOILING. A hard crash or a car nobody caught burns the lot; bank() makes it safe and starts
// again at LUKEWARM, and from TOASTY up it pays a bonus for nerve. Left alone, the pot cools. From HOT up the pot is touchy: a knock it would
// have shrugged off when lukewarm spills some of it, and it takes less of a crash to lose it all.
//
// HW.heat.push (1, or 1.5 while the overdrive is held) multiplies everything earned.
(function (HW) {
  const LEVELS = ['LUKEWARM', 'WARM', 'TOASTY', 'HOT', 'SCORCHING', 'BOILING'];
  const T = {
    at: [0, 400, 1400, 4000, 9500, 20000],   // pot needed for each level
    nearLens: 1.5,                           // closest approach that counts, in car lengths
    nearMin: 90,                             // cm/s, slower than this is parking
    settle: 0.35,                            // s with no contact before a near miss pays
    cooldown: 0.9,                           // s per pair
    drip: 2,                                 // points per running car per second
    hardHit: [150, 150, 150, 135, 115, 95],  // cm/s closing speed that burns the pot, by level
    knock: 45, spill: [0, 0, 0, 0.1, 0.16, 0.22], spillGap: 1.2,   // cm/s, share lost, s between
    idle: 3.5, cool: 0.045,                  // s of nothing, then this fraction per second
    missed: 0.4,                             // share of the pot a missed jump costs
    minBank: 50,
    nerve: [1, 1, 1.3, 1.8, 2.4, 3],         // what a pot is worth in the bank, by level
  };
  // Measured with five cars and nobody banking: the Kitchen's book jump is a hop nobody
  // misses, so it pays like one, and what goes wrong there is a shunt, so a hot pot minds shunts. Loop & Leap throws one car at a time at a gap that eats two in
  // five, so a landing pays more and a miss or a tumble costs part of the pot, not all of it. Drop
  // & Jump tumbles all day: the same, or no pot there would ever get HOT.
  const SETS = {
    kitchenGP: { jump: 0.22, lap: 0.7, drip: 0.6, frail: 0.6 },
    dropJump: { fall: 0.3, missed: 0.25 },
    loopLeap: { jump: 4.2, lap: 2, missed: 0.15, fall: 0.35, dodge: 3 },
  };

  const S = (HW.heat = {
    LEVELS, T, level: 0, value: 0, pot: 0, mult: 1, cars: 0, push: 1, banked: 0, best: 0, canBank: false, active: true,

    init(sim) {
      S.sim = sim;
      S.setId = (sim.layout.set && sim.layout.set.id) || HW.config.set || 'crissCross';
      S.active = !sim.race;                    // Race Day has its own scoreboard, and pays straight in
      S.pay = Object.assign({ jump: 1, lap: 1, missed: T.missed, fall: 1, dodge: 1, drip: 1, frail: 1 }, SETS[S.setId]);
      S.best = load(S.setId);
      S.reset();
      if (S.bound) return;
      S.bound = true;
      const on = (t, f) => HW.bus.on(t, f);
      on('crash', (e) => { spoil(e.a); spoil(e.b); S.knocked(e); });
      on('bump', (e) => { spoil(e.a); spoil(e.b); S.knocked(e, true); });
      on('whack', (e) => { spoil(e.car); S.loose.delete(e.car); S.pendingBust = true; });
      on('derail', (e) => { if (e.cause !== 'jump') { spoil(e.car); S.loose.add(e.car); } });
      on('recapture', (e) => S.loose.delete(e.car));
      // the hand only comes for a car that left the lane and stayed out: that one was not caught
      on('retrieve', (e) => { if (S.loose.delete(e.car)) { if (S.pay.fall < 1) S.lose(S.pay.fall, 'FELL OFF', 'miss', copy(e.car.pos), e.car); else S.pendingBust = true; } });
      on('lap', (e) => S.onLap(e));
      on('jump', (e) => S.onJump(e));
      on('raceDone', (e) => S.onRace(e));
    },

    reset() {
      S.pot = 0; S.level = 0; S.value = 0; S.mult = 1; S.cars = 0; S.push = 1; S.idleT = 0; S.spillT = -9; S.canBank = false; S.banked = 0;
      S.pairs = new Map(); S.paidAt = new Map(); S.waiting = []; S.spoiled = new Map(); S.streak = new Map(); S.loose = new Set(); S.rel = new Map();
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

    // part of the pot gone, and said out loud where it happened
    lose(share, label, kind, pos, car) {
      const lost = Math.round(S.pot * share);
      if (!S.active || lost < 20) return 0;
      S.pot -= lost;
      HW.bus.emit('heatAdd', { points: -lost, label, kind, pos, car });
      return lost;
    },

    // two cars touched: hard enough burns the lot, and a hot pot spills at much less
    // (a shunt from behind only burns it where the set says so: elsewhere cars queue at the brake)
    knocked(e, shunt) {
      if (!S.active) return;
      if ((!shunt || (S.level > 2 && S.pay.frail < 1)) && e.speed > T.hardHit[S.level] * (S.level > 2 ? S.pay.frail : 1)) { S.pendingBust = true; return; }
      if (e.speed < T.knock * S.pay.frail || !T.spill[S.level] || S.sim.time - S.spillT < T.spillGap) return;
      S.spillT = S.sim.time;
      S.lose(T.spill[S.level], 'SPILLED SOME', 'spill', copy(e.pos || e.a.pos), e.a);
    },

    // a drag race cannot be banked or lost: it pays on the line, and closer finishes pay more
    onRace(e) {
      if (S.active) return;
      const t = ((e.result && e.result.entries) || []).map((r) => r.time).filter((x) => x != null).sort((a, b) => a - b);
      const gap = t.length > 1 ? t[1] - t[0] : 9, photo = gap < 0.02;
      const points = Math.round(150 + 350 * HW.math.clamp(1 - gap / 0.12, 0, 1)), best = points > S.best;
      S.banked += points;
      if (best) { S.best = points; save(S.setId, points); }
      HW.bus.emit('heatAdd', { points, label: photo ? 'PHOTO FINISH' : gap < 0.12 ? 'CLOSE RACE' : 'RACE RUN', kind: 'race', gap, total: S.banked, best });
    },

    onLap(e) {
      const n = (S.streak.get(e.car) || 0) + 1;
      S.streak.set(e.car, n);
      // a lap of a long track is worth more than a lap of a short one
      const len = e.car.track ? e.car.track.length : 400;
      const base = S.pay.lap * HW.math.clamp(len / 60, 4, 30) * (1 + 0.1 * Math.min(n - 1, 10));
      const mile = n % 10 === 0;
      S.add(base + (mile ? 25 : 0), mile ? n + ' CLEAN LAPS' : 'LAP', mile ? 'streak' : 'lap', copy(e.car.pos), e.car);
    },

    onJump(e) {
      if (!e.landed) {
        // long jumps miss often enough that burning everything would end the game: they singe it
        spoil(e.car); S.loose.delete(e.car);
        S.lose(S.pay.missed, 'MISSED IT', 'miss', copy(e.car.pos), e.car);
        return;
      }
      const base = (25 + e.dist * 0.7 + e.air * 90) * (SETS[S.setId] ? S.pay.jump : S.sim.layout.launchers.length ? 2.4 : 1);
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
      if (!(S.push > 0 && S.push <= 4)) S.push = 1;                // missing, or not a number: no push
      S.mult = (Math.max(1, Math.min(5, S.cars)) + 0.5 * S.level) * S.push;
      if (S.pendingBust) { S.pendingBust = false; S.bust(); }
      near(run, dt, now);
      dodge(run, now);
      // near misses that have survived long enough to be sure they missed
      for (let i = S.waiting.length - 1; i >= 0; i--) {
        const w = S.waiting[i];
        if ((S.spoiled.get(w.a) || -1) >= w.t - 0.02 || (S.spoiled.get(w.b) || -1) >= w.t - 0.02) { S.waiting.splice(i, 1); continue; }
        if (now - w.t < T.settle) continue;
        S.waiting.splice(i, 1);
        if (w.label) { S.add(w.base, w.label, 'dodge', w.pos, w.a); continue; }
        // one car between two others is two near misses at once: the second says so
        const thread = [w.a, w.b].some((c) => Math.abs(w.t - (S.paidAt.has(c) ? S.paidAt.get(c) : -9)) < 0.07);
        S.paidAt.set(w.a, w.t); S.paidAt.set(w.b, w.t);
        const label = thread ? 'THREADED IT' : w.gap < 1 ? 'PAINT SWAP, NEARLY' : w.gap < 3 ? 'CLOSE ONE' : 'NEAR MISS';
        const points = S.add(w.base, label, 'near', w.pos, w.a);
        HW.bus.emit('nearMiss', { a: w.a, b: w.b, pos: w.pos, gap: w.gap, points });
      }
      S.pot += T.drip * S.pay.drip * S.cars * S.mult * dt;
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
      const level = S.level, nerve = T.nerve[level], points = Math.round(S.pot * nerve), best = points > S.best;
      S.banked += points; S.pot = 0; S.idleT = 0;
      if (best) { S.best = points; save(S.setId, points); }
      relevel(true);
      HW.bus.emit('heatBank', { points, level, nerve, total: S.banked, best });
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

  // a car going under a swinging hammer (or past a paddle) that did not have its name on it: paid
  // by how close the head was when the car went through. A whack in the next 0.35 s voids it.
  function dodge(run, now) {
    for (const hz of S.sim.layout.hazards || []) {
      for (const c of run) {
        if (c.mode !== 'track' || c.track !== hz.track) { S.rel.delete(c); continue; }
        const rel = c.s - hz.s, was = S.rel.get(c);
        S.rel.set(c, rel);
        if (was == null || was >= 0 || rel < 0 || rel > 40 || !hz.box || !hz.box.c.x) continue;
        const f = c.frame, dx = hz.box.c.x - c.pos.x, dy = hz.box.c.y - c.pos.y, dz = hz.box.c.z - c.pos.z;
        const side = f && f.rx != null ? Math.abs(dx * f.rx + dy * f.ry + dz * f.rz) : Math.hypot(dx, dz);
        const gap = Math.max(0, side - hz.half[2] - c.wid / 2), tight = 1 - HW.math.clamp(gap / 7, 0, 1);
        S.waiting.push({ a: c, b: c, t: now, gap, base: S.pay.dodge * (14 + 40 * tight), pos: copy(c.pos),
          label: tight > 0.6 ? 'HAMMER, NEARLY' : 'DUCKED IT' });
      }
    }
  }

  function spoil(car) { if (S.sim && car) { S.spoiled.set(car, S.sim.time); S.streak.delete(car); } }
  function copy(p) { return { x: p.x, y: p.y + 3, z: p.z }; }
  function load(id) { try { return +localStorage.getItem('hw.heat.' + id) || 0; } catch (e) { return 0; } }
  function save(id, v) { try { localStorage.setItem('hw.heat.' + id, String(v)); } catch (e) { /* storage blocked */ } }
})(window.HW);
