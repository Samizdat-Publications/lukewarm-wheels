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
  const SAY = ['MOTOR: FINE', 'MOTOR: WARM', 'MOTOR: HOT', 'MOTOR: NO'];
  const h = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids); return el; };

  const css = `
  #ui #od { position: absolute; left: 0; right: 0; bottom: calc(100% + 7px); height: 58px; box-sizing: border-box; margin: 0; padding: 0 13px 5px 11px; border: 0; border-radius: var(--r);
    display: grid; grid-template-columns: 112px minmax(0, 1fr) auto; column-gap: 15px; align-items: center; text-align: left; color: var(--ink); background: var(--card); cursor: pointer;
    box-shadow: inset 0 0 0 3px var(--card), inset 0 0 0 4px rgba(20,32,63,.28), 0 1px 0 #a8946b, 0 5px 14px rgba(35,16,4,.30);
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  #ui #od:hover { background: var(--card); } #ui #od:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
  /* the meters' drawer opens above this card, and not because this card was touched */
  #ui.od-on #power .more { bottom: calc(100% + 72px); }
  #ui.od-on #power:has(#od:hover) .more, #ui.od-on #power:has(#od:focus-visible) .more { visibility: hidden; opacity: 0; }
  /* a D cell on its side: steel, red wrapper, copper shoulder, and a nub */
  #od .od-cell { position: relative; height: 36px; margin-right: 7px; border: 2px solid var(--ink); border-radius: 5px; display: grid; place-items: center; color: #fff6e2;
    background: linear-gradient(180deg, rgba(255,255,255,.5) 0, rgba(255,255,255,.12) 26%, transparent 48%, rgba(20,8,4,.34) 100%), linear-gradient(90deg, #b9bcc4 0 8px, #14203f 8px 10px, #d8222b 10px calc(100% - 19px), #14203f calc(100% - 19px) calc(100% - 17px), #e0994a calc(100% - 17px));
    box-shadow: 0 4px 0 var(--ink); transition: transform .07s, box-shadow .07s, filter .3s; }
  #od .od-cell::after { content: ''; position: absolute; left: 100%; top: 9px; width: 6px; height: 14px; background: linear-gradient(180deg, #fff, #9a9ca4); border: 2px solid var(--ink); border-left: 0; border-radius: 0 3px 3px 0; box-shadow: 0 4px 0 var(--ink); }
  #od .od-cell b { font: 400 19px/1 var(--display); letter-spacing: .05em; margin-right: 8px; text-shadow: 0 1px 0 #6d0a10; }
  #od .od-w { display: block; font: 700 13px/1 var(--label); letter-spacing: .05em; white-space: nowrap; margin-bottom: 5px; }
  #od .od-t { display: block; position: relative; height: 11px; border: 1.5px solid var(--ink); border-radius: 2px; background: #fffaf0; overflow: hidden; }
  #od .od-t i { position: absolute; inset: 0; background: linear-gradient(90deg, #5f93b0 0, #ffc93c 38%, #ff6a13 70%, #c4141c 92%); clip-path: inset(0 calc(100% - var(--h, 0%)) 0 0); }
  #od .od-t::after { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(90deg, transparent 0 calc(12.5% - 1px), rgba(20,32,63,.55) calc(12.5% - 1px) 12.5%); }
  #od .od-k { font: 700 12px/1 var(--label); letter-spacing: .07em; padding: 5px 7px; border-radius: 4px; background: var(--ink); color: #fff6e2; box-shadow: 0 2px 0 rgba(20,32,63,.35); }
  #od .od-msg { display: none; font: 700 13px/1.18 var(--label); letter-spacing: .035em; }
  #od.on .od-cell { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); filter: brightness(1.12) saturate(1.1); } #od.on .od-cell::after { box-shadow: 0 1px 0 var(--ink); }
  #od.on .od-k { background: var(--red); transform: translateY(1px); box-shadow: none; }
  #od.hot .od-w { color: #a90f17; } #od.hot .od-t { border-color: var(--red); } #od.hot.on { animation: odShiver .12s linear infinite; }
  #ui #od.trip { cursor: not-allowed; background: var(--flame); box-shadow: inset 0 0 0 3px var(--flame), inset 0 0 0 4px var(--ink), 0 1px 0 #a8946b, 0 5px 14px rgba(35,16,4,.30); }
  #od.trip .od-cell { filter: grayscale(.9) brightness(.82); transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); }
  #od.trip .od-m, #od.trip .od-k { display: none; } #od.trip .od-msg { display: block; grid-column: 2 / 4; }
  #od .od-msg span { display: block; }
  @keyframes odShiver { 0%, 100% { margin-left: 0; } 25% { margin-left: -1px; } 75% { margin-left: 1px; } }
  @media (max-width: 1040px) {
    #ui #od { grid-template-columns: 86px minmax(0, 1fr); column-gap: 12px; padding: 0 11px 5px 9px; } #od .od-k { display: none; } #od .od-cell b { font-size: 16px; margin-right: 7px; }
    #od.trip .od-cell { display: none; } #od.trip .od-msg { grid-column: 1 / 3; text-align: center; }
  }
  @media (max-width: 720px) {
    #ui.od-on #power ~ #launch, #ui.od-on #overlay { bottom: calc(var(--gut) + 296px + var(--sb)); }
    #ui.od-on #challenge, #ui.od-on #trophy-toast, #ui.od-on #replay-badge { bottom: calc(var(--gut) + 302px + var(--sb)); }
  }
  @media (min-width: 721px) { #ui.od-on #power ~ #launch { bottom: calc(var(--gut) + 151px + var(--sb)); } }
  @media (hover: none) { #ui #od { grid-template-columns: 86px minmax(0, 1fr); } #od .od-k { display: none; } }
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
      const el = (O.el = h('button', '', h('span', 'od-cell', h('b', '', 'PUSH')), h('span', 'od-m', O.word, h('span', 'od-t', O.bar)), h('span', 'od-k', 'SHIFT'),
        h('span', 'od-msg', h('span', '', 'CUT-OUT. IT NEEDS A MINUTE.'), h('span', '', 'FOUR SECONDS, REALLY.'))));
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

    tell(head, text, secs) { if (HW.heatUI && HW.heatUI.el && HW.heatUI.tell) HW.heatUI.tell(head, text, secs, '#ffc93c'); },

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
