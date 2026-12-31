// 79-overdrive.js - the skill verb: hold SHIFT (or X, or the fifth battery on screen) to push
// the booster. The fiction is a thumb leaning on a spare D cell; the fact is that the pack's
// cell count, HW.config.cells, climbs from its normal 4 towards T.cells, so the same motor
// model spins the same foam wheels faster. No physics code knows about it.
//
// Measured on Criss Cross, 3 cars, eight seeds of 40 s, held all the way (the real thing gets 6 s):
//   cells   foam cm/s   laps   mean lap   hard crashes   cars off   pots burnt
//   4         393        84     1.44 s        6.8          12.5        2.0
//   5.5       538       106     1.13 s        8.5          15.5        2.9
// Faster by a quarter and worse by a quarter; near misses per second stay about the same. At 6
// cells the cars off reach 20. With five cars it is carnage either way and speed even helps.
// The original cell count is put back exactly on release, blur, pause, title, showroom,
// builder, photo mode, replay and cut-out, and is never saved. A set change reloads the page.
//
// Holding heats the motor; at the top the thermal cut-out trips and the control is locked for
// a few seconds. While it is held HW.heat.push is HOLD (48-heat.js pays more for it), else 1.
(function (HW) {
  const T = {
    cells: 5.5,        // D cells' worth of push at full lean
    // the kitchen jumps between two stacks of books: 5.5 throws every car off it (21 laps in 40 s
    // become 2), 4.5 is a sixth off the lap time and a few more cars on the lino
    bySet: { kitchenGP: 4.5, custom: 5 },
    up: 0.45,          // s, time constant of the lean
    heat: 6, cool: 9,  // s from cold to cut-out, and back
    lock: 4,           // s the cut-out holds
    pay: 1.5,          // what HW.heat.push says while it is held
  };
  const SAY = ['MOTOR: FINE', 'MOTOR: WARM', 'MOTOR: HOT', 'CUT-OUT'];
  const h = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids); return el; };

  const css = `
  /* first thing in the power card: a small heading (the motor's mood, the key), then the cell */
  #ui #od { position: relative; order: -1; width: 118px; margin: 0; padding: 0; border: 0; border-radius: 5px; display: block; text-align: left; color: var(--ink); background: none; cursor: pointer;
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  #ui #od:hover { background: none; } #ui #od:active { transform: none; } #ui #od:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; box-shadow: none; }
  /* the meters' drawer opens above this card, and not because the battery was touched */
  #ui.od-on #power:has(#od:hover) .more, #ui.od-on #power:has(#od:focus-visible) .more { visibility: hidden; opacity: 0; }
  #od .od-m { display: flex; align-items: center; justify-content: space-between; height: 15px; margin-bottom: 5px; }
  #od .od-w { font: 700 12px/1 var(--label); letter-spacing: .04em; white-space: nowrap; }
  #od .od-k { font: 700 12px/1 var(--label); letter-spacing: .02em; padding: 1px 4px; border: 1px solid currentColor; border-radius: 3px; opacity: .8; }
  /* a D cell on its side: steel, red wrapper, copper shoulder, and a nub. The wrapper glows from
     the left as the motor heats: that is the meter. */
  #od .od-cell { position: relative; height: 36px; box-sizing: border-box; margin-right: 7px; border: 2px solid var(--ink); border-radius: 5px; display: grid; place-items: center; color: #fff6e2;
    background: linear-gradient(180deg, rgba(255,255,255,.5) 0, rgba(255,255,255,.12) 26%, transparent 48%, rgba(20,8,4,.34) 100%), linear-gradient(90deg, #b9bcc4 0 8px, #14203f 8px 10px, #c41b24 10px calc(100% - 19px), #14203f calc(100% - 19px) calc(100% - 17px), #e0994a calc(100% - 17px));
    box-shadow: 0 3px 0 var(--ink); transition: transform .07s, box-shadow .07s, filter .3s; }
  #od .od-cell::after { content: ''; position: absolute; left: 100%; top: 8px; width: 6px; height: 14px; background: linear-gradient(180deg, #fff, #9a9ca4); border: 2px solid var(--ink); border-left: 0; border-radius: 0 3px 3px 0; box-shadow: 0 3px 0 var(--ink); }
  #od .od-cell b { position: relative; font: 400 19px/1 var(--display); letter-spacing: .05em; margin-right: 8px; text-shadow: 0 1px 0 #6d0a10, 0 0 3px #6d0a10; }
  #od .od-t { position: absolute; left: 10px; right: 19px; top: 0; bottom: 0; overflow: hidden; }
  #od .od-t i { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(255,255,255,.45), transparent 45%, rgba(20,8,4,.25)), linear-gradient(90deg, #ff6a13, #ffb52e); clip-path: inset(0 calc(100% - var(--h, 0%)) 0 0); }
  #od.on .od-cell { transform: translateY(3px); box-shadow: 0 0 0 var(--ink); filter: brightness(1.1) saturate(1.1); } #od.on .od-cell::after { box-shadow: none; }
  #od.on .od-k { background: var(--red); color: #fff6e2; opacity: 1; }
  #od.hot .od-w { color: #a90f17; } #od.hot.on .od-cell { animation: odShiver .12s linear infinite; }
  #ui #od.trip { cursor: not-allowed; }
  #od.trip .od-cell { filter: grayscale(.9) brightness(.82); transform: translateY(3px); box-shadow: none; } #od.trip .od-cell::after { box-shadow: none; }
  #od.trip .od-k { visibility: hidden; } #od.trip .od-w { color: #a90f17; }
  @keyframes odShiver { 0%, 100% { margin-left: 0; } 25% { margin-left: -1px; } 75% { margin-left: 1px; } }
  @media (max-width: 1200px) { #od .od-k { display: none; } }
  @media (max-width: 720px), (max-height: 480px) { #ui #od { width: 106px; } #od .od-m { display: none; } #od .od-cell { height: 44px; } #od .od-cell::after { top: 12px; } }
  @media (max-width: 340px) { #ui #od { width: 82px; } #od .od-cell b { font-size: 16px; } }
  @media (hover: none) { #od .od-k { display: none; } #od .od-cell { height: 44px; } #od .od-cell::after { top: 12px; } }
  @media (prefers-reduced-motion: reduce) { #ui #od, #ui #od * { animation: none !important; transition: none; } }`;

  const O = (HW.overdrive = {
    T, available: false, held: false, on: false, heat: 0, trip: 0, lean: 0, base: null, trips: 0, src: new Set(),

    init(sim, root) {
      O.sim = sim;
      if (HW.heat) HW.heat.push = 1;
      const L = sim.layout;
      O.available = !!(L.boosters && L.boosters.length) && !sim.race;
      O.top = T.bySet[HW.config.set] || T.bySet[L.set && L.set.id] || T.cells;
      const card = document.getElementById('power');
      if (!O.available || !card || !root || O.el) { O.available = O.available && !!O.el; return; }
      const st = document.createElement('style'); st.id = 'od-css'; st.textContent = css; document.head.append(st);
      const touch = window.matchMedia && matchMedia('(hover: none)').matches;
      O.word = h('span', 'od-w', SAY[0]); O.bar = h('i');
      const el = (O.el = h('button', '', h('span', 'od-m', O.word, h('span', 'od-k', 'SHIFT')), h('span', 'od-cell', h('span', 'od-t', O.bar), h('b', '', 'PUSH'))));
      el.id = 'od'; el.type = 'button'; el.title = touch ? 'Hold to lean on a fifth battery' : 'Hold to lean on a fifth battery (Shift or X)';
      el.setAttribute('aria-label', 'Push the booster: hold'); el.setAttribute('aria-pressed', 'false');
      card.append(el); root.classList.add('od-on');
      O.last = {}; O.touch = touch;

      const drop = (k) => { O.src.delete(k); O.sync(); };
      el.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        e.preventDefault();
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
        O.src.add('p' + e.pointerId); O.sync();
      });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, (e) => drop('p' + e.pointerId));
      el.addEventListener('contextmenu', (e) => e.preventDefault());
      // Space or Enter on the focused button hold it too, and do not reach the hub's switch
      el.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); O.src.add('btn'); O.sync(); } });
      el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); drop('btn'); } });
      el.addEventListener('blur', () => drop('btn'));
      const key = (e) => (e.key === 'Shift' ? 'shift' : /^x$/i.test(e.key) ? 'x' : null);
      addEventListener('keydown', (e) => {
        const k = key(e), a = e.target;
        if (!k || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (a && (/INPUT|SELECT|TEXTAREA/.test(a.tagName) || a.isContentEditable))) return;
        O.src.add(k); O.sync();
      });
      addEventListener('keyup', (e) => { const k = key(e); if (k) drop(k); });
      const all = () => { O.src.clear(); O.sync(); };
      addEventListener('blur', all); addEventListener('pagehide', all);
      document.addEventListener('visibilitychange', () => { if (document.hidden) all(); });
      // no frames arrive while the game is paused or another screen is up: put the pack back
      setInterval(() => { if (O.base != null && (!O.open() || performance.now() - O.seen > 900)) O.release(); }, 120);
    },

    // is the game itself running and on screen?
    open() {
      return !((HW.main && HW.main.paused) || (HW.title && HW.title.isOpen) || (HW.showroom && HW.showroom.active) || (HW.builderUI && HW.builderUI.panel) ||
        (HW.photo && HW.photo.on) || (HW.replay && HW.replay.active));
    },

    // something was pressed or let go
    sync() {
      const was = O.held;
      O.held = O.src.size > 0;
      if (!O.held) { O.spent = false; O.release(); }
      else if (!was && O.trip > 0) O.spent = true;           // leaning on a tripped motor does nothing, later too
      if (was !== O.held) O.paint();
    },

    // the exact original cell count, at once; the flywheel does the smoothing
    release() {
      if (O.base != null) { HW.config.cells = O.base; O.base = null; }
      O.lean = 0;
      if (HW.heat && HW.heat.push !== 1) HW.heat.push = 1;
      if (O.on) { O.on = false; HW.bus.emit('overdrive', { state: 'off', heat: O.heat }); O.paint(); }
    },

    update(dt, sim) {
      if (!O.available || !O.el) return;
      O.seen = performance.now();
      const simDt = dt * HW.config.timeScale, live = O.open(), powered = sim.power.state.on;
      if (O.trip > 0) { O.trip -= dt; if (O.trip <= 0) { O.trip = 0; HW.bus.emit('overdrive', { state: 'ready', heat: O.heat }); } }
      const push = O.held && live && powered && !O.spent && !O.trip;
      if (push) {
        if (O.base == null) { O.base = HW.config.cells; O.lean = 0; }
        O.lean += (1 - O.lean) * (1 - Math.exp(-simDt / T.up));
        HW.config.cells = O.base + (O.top - 4) * O.lean;
        if (HW.heat) HW.heat.push = T.pay;
        if (!O.on) { O.on = true; O.used = true; HW.bus.emit('overdrive', { state: 'on', heat: O.heat }); }
        O.heat = Math.min(1, O.heat + simDt / T.heat);
        if (O.heat >= 1) O.cutOut();
      } else {
        O.release();
        O.heat = Math.max(0, O.heat - simDt / T.cool);
        if (O.held && live && !powered && !O.told0) { O.told0 = true; O.tell('SWITCH IS OFF', 'It helps if the booster is on.', 2.6); }
      }
      O.smoke(simDt);
      // one hint, once the game is under way and nobody has found it
      if (!O.used && !O.hinted && live && powered && sim.time > 16 && !(HW.heatUI && HW.heatUI.sayT > 0)) {
        O.hinted = true;
        O.tell(O.touch ? 'HOLD PUSH' : 'HOLD SHIFT', 'to lean on a fifth battery.', 4.5);
      }
      O.paint();
    },

    cutOut() {
      O.heat = 1; O.trip = T.lock; O.spent = true; O.trips++;
      O.release();
      HW.bus.emit('overdrive', { state: 'trip', heat: 1 });
      O.tell('CUT-OUT', 'It needs a minute. Four seconds, really.', 3.4);
      O.puffT = 1.5;
      const p = O.spot();
      if (HW.fx && HW.fx.mesh && HW.fx.sparks) HW.fx.sparks(p, 0.35, 10, null);
      if (HW.cam && HW.cam.kick) HW.cam.kick(0.18, p);
    },

    tell(head, text, secs) { if (HW.heatUI && HW.heatUI.el && HW.heatUI.tell) HW.heatUI.tell(head, text, secs); },

    // where the motor is: the middle of the hub, or the first foam wheel on a set without one
    spot() {
      const L = O.sim.layout, w = L.boosters[0].wheelPos || [0, 4, 0];
      if (L.hub) return { x: 0, y: (L.hub.deckH || 4.5) + 2, z: 0 };
      return Array.isArray(w) ? { x: w[0], y: w[1] + 2, z: w[2] } : { x: w.x, y: w.y + 2, z: w.z };
    },

    // a thread of smoke near the top, a proper puff when it trips (Math.random: only for looks)
    smoke(dt) {
      const F = HW.fx;
      if (!F || !F.mesh || !F.add || !(dt > 0)) return;
      let rate = O.on && O.heat > 0.72 ? 9 : 0, k = 0.5;
      if (O.puffT > 0) { rate = 46 * Math.min(1, O.puffT); k = 1; O.puffT -= dt; }
      if (Math.random() > rate * dt) return;
      const p = O.spot(), r = (a) => (Math.random() * 2 - 1) * a, g = 0.30 + Math.random() * 0.16;
      const o = F.add(1, p.x + r(2.6), p.y, p.z + r(2.6), r(6), 16 + Math.random() * 18 * k, r(6), 1.1 + Math.random() * 0.9, 2 + 1.6 * k, g, g * 0.97, g * 0.94, 0.2 + 0.2 * k);
      if (o >= 0) { F.P[o + 10] = 6 + 5 * k; F.P[o + 12] = 1.1; F.P[o + 18] = r(1.2); }
    },

    paint() {
      if (!O.el) return;
      const L = O.last, set = (k, v, f) => { if (L[k] !== v) { L[k] = v; f(v); } }, C = O.el.classList;
      const hot = O.heat > 0.72, tr = O.trip > 0;
      set('on', O.on, (v) => { C.toggle('on', v); O.el.setAttribute('aria-pressed', String(v)); });
      set('hot', hot && !tr, (v) => C.toggle('hot', v));
      set('trip', tr, (v) => C.toggle('trip', v));
      set('w', tr ? 3 : hot ? 2 : O.heat > 0.34 ? 1 : 0, (v) => { O.word.textContent = SAY[v]; });
      set('h', Math.round(O.heat * 50) * 2, (v) => O.bar.style.setProperty('--h', v + '%'));
    },
  });
})(window.HW);
