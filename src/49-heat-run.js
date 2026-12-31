// 49-heat-run.js - a HEAT: ninety seconds on the clock, and only what is banked counts. The
// goal laid over the heat game (48-heat.js). Pure logic, no DOM and no THREE, and a reader of
// the sim: it may flick the booster on and queue cars, as the HUD does, and nothing else.
//
// idle -> countdown (three beats) -> running (90 real seconds) -> done. At the buzzer whatever
// is still in the pot pays half. Bus: runCount {n}, runStart {set, secs}, runTick {left} for the
// last ten seconds, runEnd {score, medal, best, isBest, bell}, runStop.
(function (HW) {
  const MEDALS = [
    { id: 'none', name: 'ROOM TEMPERATURE', say: 'The cars had a nice time.' },
    { id: 'bronze', name: 'LUKEWARM', say: 'Exactly as advertised.' },
    { id: 'silver', name: 'WARM', say: 'Somebody open a window.' },
    { id: 'gold', name: 'HOT', say: 'The manual has no page for this.' },
  ];
  // [bronze, silver, gold], measured on 90 s bot runs, 2 to 5 cars, four seeds each, without the
  // overdrive: bronze is a bot that hardly looks, silver a bot that banks small and often, gold
  // just above the best bot run of all. Measure again if 48-heat.js pays differently.
  const TARGETS = {
    crissCross: [6000, 20000, 35000],
    dropJump: [4000, 12000, 24000],
    loopLeap: [6000, 20000, 45000],
    kitchenGP: [4000, 7000, 13000],            // three cars left alone make 3240 there, and 4300 if anyone banks
    other: [4000, 12000, 25000],               // Track Builder tracks: a guess, not measured
  };
  const SECS = 90, BEATS = 3, BEAT = 0.8, MINCARS = 2, TOPUP = 3;

  const R = (HW.run = {
    MEDALS, SECS, BEATS, state: 'idle', enabled: false, left: SECS, count: 0, score: 0, medal: 0, best: 0, bestMedal: 0,
    isBest: false, bell: 0, near: 0, laps: 0, jumps: 0, busts: 0, bigBank: 0,

    init(sim) {
      R.sim = sim;
      R.setId = (sim.layout.set && sim.layout.set.id) || HW.config.set || 'crissCross';
      R.enabled = !!HW.heat && !sim.race;          // Race Day keeps its own score
      R.best = load('hw.run.' + R.setId); R.bestMedal = Math.min(3, load('hw.medal.' + R.setId));
      R.state = 'idle'; clear();
      if (R.bound) return;
      R.bound = true;
      const on = (t, f) => HW.bus.on(t, (e) => { if (R.state === 'running') f(e); });
      on('heatBank', (e) => { R.score += e.points; if (e.points > R.bigBank) R.bigBank = e.points; R.medal = R.medalFor(R.score); });
      on('nearMiss', () => R.near++);
      on('lap', () => R.laps++);
      on('jump', (e) => { if (e.landed) R.jumps++; });
      on('heatBust', () => R.busts++);
    },

    targets(id) { return TARGETS[id || R.setId] || TARGETS.other; },
    medalFor(score, id) { const t = R.targets(id); let m = 0; while (m < 3 && score >= t[m]) m++; return m; },
    // what to beat next: the next medal up, or past gold, your own best
    next(score) {
      const t = R.targets(), m = R.medalFor(score);
      return m < 3 ? { medal: m + 1, name: MEDALS[m + 1].name, at: t[m], from: m ? t[m - 1] : 0, need: t[m] - score } : { medal: 3, name: 'YOUR BEST', at: Math.max(R.best, score), from: t[2], need: Math.max(0, R.best - score) };
    },

    start() {
      if (!R.enabled || R.state === 'countdown' || R.state === 'running') return false;
      clear(); fairStart(R.sim); cool();
      R.state = 'countdown'; R.count = BEATS; R.t = 0;
      HW.bus.emit('runCount', { n: BEATS });
      return true;
    },

    stop() {
      if (R.state === 'idle') return;
      const was = R.state;
      R.state = 'idle'; clear();
      if (was !== 'done') HW.bus.emit('runStop', {});
    },

    // dt is real seconds, unpaused frames only
    update(dt) {
      if (!R.enabled || R.state === 'idle' || R.state === 'done') return;
      if (HW.title && HW.title.isOpen) { R.stop(); return; }
      if (R.state === 'countdown') {
        HW.heat.reset();                            // nothing counts until the clock does
        R.t += dt;
        const n = BEATS - Math.floor(R.t / BEAT);
        if (n === R.count) return;
        R.count = Math.max(0, n);
        HW.bus.emit('runCount', { n: R.count });
        if (R.count > 0) return;
        R.state = 'running'; R.left = SECS;
        HW.bus.emit('runStart', { set: R.setId, secs: SECS });
        return;
      }
      const before = Math.ceil(R.left);
      R.left = Math.max(0, R.left - dt);
      const now = Math.ceil(R.left);
      if (now !== before && now <= 10 && now > 0) HW.bus.emit('runTick', { left: now });
      if (R.left <= 0) finish();
    },
  });

  function clear() { Object.assign(R, { left: SECS, count: 0, score: 0, medal: 0, isBest: false, bell: 0, near: 0, laps: 0, jumps: 0, busts: 0, bigBank: 0, t: 0 }); }

  function finish() {
    R.bell = Math.round(HW.heat.pot / 2);          // saved by the bell, at half price
    R.score += R.bell;
    R.medal = R.medalFor(R.score);
    R.isBest = R.score > R.best;
    R.prevBest = R.best;
    if (R.isBest) { R.best = R.score; save('hw.run.' + R.setId, R.best); }
    if (R.medal > R.bestMedal) { R.bestMedal = R.medal; save('hw.medal.' + R.setId, R.medal); }
    R.state = 'done';
    cool();
    HW.bus.emit('runEnd', { score: R.score, medal: R.medal, best: R.best, isBest: R.isBest, bell: R.bell, name: MEDALS[R.medal].name });
  }

  // empty the pot, and say so to whoever is watching the level
  function cool() {
    const prev = HW.heat.level;
    HW.heat.reset();
    if (prev) HW.bus.emit('heat', { level: 0, prev });
  }

  // the track was cleared by hand with the clock running: send the cars out again
  HW.run.restock = (sim) => { if (HW.run.state === 'running') fairStart(sim); };

  // booster on; with fewer than two cars out, top up to the three the boot starts with
  function fairStart(sim) {
    if (!sim.power.state.on) sim.setSwitch(true);
    const queued = (c) => sim.queue.some((q) => q.car === c);
    let out = sim.cars.filter((c) => c.mode !== 'parked' || queued(c)).length, k = 0;
    const every = (sim.layout.set && sim.layout.set.autoStart && sim.layout.set.autoStart.every) || 0.9;
    if (out >= MINCARS) return;
    for (const car of sim.cars) {
      if (out >= TOPUP) break;
      if (car.mode !== 'parked' || queued(car)) continue;
      sim.queue.push({ car, at: sim.time + 0.3 + every * k++ }); out++;
    }
  }

  function load(k) { try { return Math.max(0, +localStorage.getItem(k) || 0); } catch (e) { return 0; } }
  function save(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* storage blocked */ } }
})(window.HW);
