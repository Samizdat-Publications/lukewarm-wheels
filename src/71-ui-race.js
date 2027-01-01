// 71-ui-race.js - the Race Day slip (which car is yours, the lights, who won, the streak and
// "why it won" as the hint for the next pick), the set's challenge slip, the car tuner, and the
// physics overlay's readout (g-load and an energy bar for the followed car). On a phone the slip
// keeps to the question and the lanes: RACE is the sticker in the dock, the rest is under More.
(function (HW) {
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== '') el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const STATE = { idle: 'Ready to stage', staging: 'Staging the cars', staged: 'On the gate', countdown: 'Get set', running: 'GO', done: 'Results' };
  const LOSS = [['roll', 'axles', '#e23a2a'], ['air', 'air', '#4aa3ff'], ['wall', 'wall', '#ff8a1a'], ['side', 'scrub', '#b36bff'], ['impact', 'joints', '#8d949c']];

  // the number keys that work in this heat: '1 to 4', or '1, 2, 4 or 5' when the rotation skips one
  const keys = (n) => { n = n.sort(); const l = n[n.length - 1]; return l - n[0] === n.length - 1 && n.length > 2 ? n[0] + ' to ' + l : n.slice(0, -1).join(', ') + (n.length > 1 ? ' or ' : '') + l; };

  // ------------------------------------------------------------ the call slip: look and copy
  const CSS = `
  #ui #race { width: 348px; gap: 8px; padding: 0 13px; }
  #race .head { display: flex; align-items: center; gap: 8px; margin: 0 -13px; padding: 8px 10px 8px 13px; border-radius: var(--r) var(--r) 0 0; color: #fff6e2;
    background: radial-gradient(circle, rgba(255,214,120,.30) 1.2px, transparent 1.6px) 0 0 / 6px 6px, var(--red); }
  #race .head b { font: 400 20px/1 var(--display); letter-spacing: .02em; }
  #race .ask { margin: 2px 0 0; font: 400 22px/1.05 var(--display); text-wrap: balance; } #race .ask.good { color: #1c6b35; } #race .ask.bad { color: var(--red); }
  #race .line { margin: -4px 0 0; font: 600 15px/1.25 var(--label); color: var(--muted); } #race .line:empty { display: none; }
  #race .lanes { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
  #ui #race .lane { position: relative; display: grid; grid-template-columns: 50px minmax(0, 1fr); column-gap: 6px; align-content: center; height: 56px; padding: 3px 4px 3px 5px; text-align: left; text-transform: none; letter-spacing: 0;
    background: #fffaf0; border: 2px solid var(--ink); border-radius: 6px; box-shadow: 0 2px 0 rgba(20,32,63,.35); transition: transform .12s, background .12s; }
  #race .lane canvas { grid-row: 1 / 3; width: 50px; height: 25px; align-self: center; margin-top: 8px; }
  #race .lane .nm { align-self: end; font: 700 15px/1 var(--label); text-wrap: balance; }
  #race .lane .pay { font: 600 13px/1.15 var(--label); color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
  #race .lane .k { position: absolute; left: 5px; top: 4px; font: italic 800 13px/1 var(--label); }
  #ui #race .lane.mine { background: var(--flame); transform: translateY(-2px) rotate(-1deg); box-shadow: 0 4px 0 var(--ink); } #race .lane.mine .pay { color: var(--ink); }
  #race .lane.mine::after { content: 'YOURS'; position: absolute; right: -5px; top: -8px; padding: 3px 6px; border-radius: 3px; background: var(--red); color: #fff6e2; font: 700 12px/1 var(--label); letter-spacing: .05em; transform: rotate(5deg); }
  #race[data-st="countdown"] .lane:not(.mine), #race[data-st="running"] .lane:not(.mine) { opacity: .72; }
  #race[data-st="countdown"] .lane, #race[data-st="running"] .lane { pointer-events: none; }
  #race[data-st="done"] .lanes, #race:not([data-st="done"]) .board { display: none; }
  #race .board li.mine .nm::after { content: 'yours'; margin-left: 6px; padding: 1px 5px; border-radius: 3px; background: var(--red); color: #fff6e2; font: 700 12px/1.2 var(--label); }
  #race .why .lead { font: 700 12px/1 var(--label); letter-spacing: .06em; text-transform: uppercase; color: var(--hi); }
  #race .score { display: flex; justify-content: space-between; font: 600 13px/1 var(--label); color: var(--muted); } #race .score b { font: italic 800 17px/1 var(--label); color: var(--ink); font-variant-numeric: tabular-nums; margin-left: 3px; }
  #race .foot { position: sticky; bottom: 0; margin: 0 -13px; padding: 7px 13px 11px; display: grid; gap: 9px; background: var(--card); border-radius: 0 0 var(--r) var(--r); box-shadow: inset 3px 0 var(--card), inset -3px 0 var(--card), inset 0 -3px var(--card), inset 4px 0 var(--line), inset -4px 0 var(--line), inset 0 -4px var(--line); }
  #ui #race #btn-race { width: 100%; height: 50px; border: 2px solid var(--ink); border-radius: 8px; font: 400 26px/1 var(--display); letter-spacing: .04em; box-shadow: inset 0 2px 0 rgba(255,255,255,.4), 0 4px 0 var(--ink); transition: transform .08s, box-shadow .08s; }
  #ui #race #btn-race:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); }
  #ui #race #btn-race:disabled { background: var(--card-2); color: #6d6350; border-color: #a89b7e; box-shadow: none; cursor: default; }
  #ui #race #btn-race kbd { position: absolute; right: 12px; top: 50%; margin: -9px 0 0; opacity: .85; } #ui #race #btn-race { position: relative; } #ui #race #btn-race:disabled kbd { display: none; } @media (hover: none) { #ui #race #btn-race kbd { display: none; } }
  #race.shake { animation: raceShake .4s linear; }
  @keyframes raceShake { 20% { margin-left: -8px; } 45% { margin-left: 7px; } 70% { margin-left: -4px; } }
  #race-call { position: absolute; left: calc(50% + 118px); top: calc(126px + var(--st)); width: min(560px, calc(100% - 520px)); transform: translateX(-50%); text-align: center; pointer-events: none !important; z-index: 4; opacity: 0; transition: opacity .18s; }
  #race-call.show { opacity: 1; }
  #race-call .big { display: inline-block; padding: 9px 22px 11px; border-radius: 9px; background: var(--flame); color: var(--ink); font: 400 36px/1.02 var(--display); text-wrap: balance; transform: rotate(-1.5deg); box-shadow: 0 0 0 4px var(--card), 0 0 0 6px var(--ink), 0 9px 20px rgba(35,16,4,.4); }
  #race-call.count .big { min-width: 74px; font-size: 92px; line-height: .95; } #race-call.go .big { background: #1c6b35; color: #fff6e2; } #race-call.bad .big { background: var(--red); color: #fff6e2; }
  #race-call .sub { display: inline-block; margin-top: 9px; padding: 6px 13px 7px; border-radius: 5px; background: var(--ink); color: #fff6e2; font: 600 17px/1.2 var(--label); } #race-call .sub:empty { display: none; }
  #race-call.pop .big { animation: racePop .3s cubic-bezier(.2,1.6,.4,1); } @keyframes racePop { 0% { transform: scale(1.7) rotate(4deg); } }
  body.building #race-call { display: none; }
  @media (max-width: 720px), (max-height: 480px) {
    /* the slip lies on the dock; RACE is the dock's sticker, and a running race shows its head only */
    #ui #race { left: calc(var(--gut) + env(safe-area-inset-left, 0px)); right: calc(var(--gut) + env(safe-area-inset-right, 0px)); width: auto; max-width: 480px; margin: 0 auto; top: auto; bottom: calc(var(--dock, 100px) + var(--gut) + 8px + var(--sb)); max-height: calc(100% - var(--dock, 100px) - 90px); gap: 5px; padding-bottom: 9px; }
    #race .head { padding: 6px 10px 6px 13px; } #race .head b { font-size: 18px; } #race .ask { font-size: 19px; } #race .line { font-size: 14px; } #race .foot { display: none; }
    #race .lanes { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
    #ui #race .lane { display: flex; flex-direction: column; align-items: center; justify-content: flex-start; height: 84px; padding: 6px 2px 4px; gap: 1px; text-align: center; } #race .lane canvas { flex: none; width: 50px; height: 25px; margin: 0; } #race .lane .nm { flex: 1; align-self: center; display: grid; align-content: center; font-size: 14px; line-height: .95; } #race .lane .pay { flex: none; }
    #race .lane .pay .ln, #race .board .loss, #race .board .pb, #race .why { display: none; } #race .board li { padding: 2px 6px; }
    #race[data-st="countdown"] > :not(.head), #race[data-st="running"] > :not(.head) { display: none; } #ui #race[data-st="countdown"], #ui #race[data-st="running"] { padding-bottom: 0; } #race[data-st="countdown"] .head, #race[data-st="running"] .head { border-radius: var(--r); }
    #race-call { left: 50%; top: calc(104px + var(--st)); width: calc(100% - 28px); } #race-call .big { font-size: 27px; padding: 8px 16px 9px; } #race-call.count .big { font-size: 72px; } #race-call .sub { font-size: 15px; }
  }
  /* the dock's RACE sticker, cut from the same sheet as START A HEAT */
  #ui #actions #btn-race2 { align-items: center; justify-content: center; height: 50px; min-width: 132px; margin: 0 0 2px; padding: 0 16px; border: 2px solid var(--ink); border-radius: 8px; font: 400 23px/1 var(--display); letter-spacing: .03em; box-shadow: inset 0 0 0 2px rgba(255,246,226,.85), 0 4px 0 var(--ink); }
  @media (max-height: 480px) { #ui #race { left: calc(var(--gut) + env(safe-area-inset-left, 0px)); right: auto; margin: 0; width: 344px; } #race-call { left: calc(50% + 150px); top: calc(62px + var(--st)); width: 380px; } }
  @media (prefers-reduced-motion: reduce) { #race, #race *, #race-call * { animation: none !important; transition: none !important; } }`;
  // [headline, line]; {me} is the car that was picked, {won} the winner, {gap} how far behind it was
  const SAY = {
    right: [['YOU CALLED IT', 'Nobody else was in the room, but still.'], ['YOU CALLED IT', 'Write it down. Nobody else will.'], ['CORRECT', 'Somewhere, a small trophy is not being made.'], ['THAT WAS YOUR CAR', 'The {me} looked pleased. It is die-cast.'], ['WELL SPOTTED', 'You may be insufferable until bedtime.']],
    long: [['NOBODY SAW THAT COMING', 'Except you. Act normal.'], ['YOU CALLED IT', 'Against the evidence, the odds and the car.']],
    wrong: [['IT WAS NEVER GOING TO BE THAT ONE', 'The {me} finished {gap} behind. It had a nice time.'], ['NOT THAT ONE', 'The {me} was also there.'], ['WRONG CAR, RIGHT TRACK', 'It was the {won}. It did not make a fuss.'], ['A BRAVE CHOICE', 'Brave is the word we use. {gap} behind.'], ['NO', 'The {won}, as it turns out.']],
    near: [['SO NEARLY', 'The {me} lost by {gap}. Blink and it won.'], ['ROBBED, SLIGHTLY', '{gap}. You could not fit a decal in that.']],
    last: [['LAST', 'Somebody had to be. The {me} volunteered.'], ['IT WAS NEVER GOING TO BE THAT ONE', 'The {me} enjoyed the view of the others.']],
    dnf: [['YOURS IS STILL OUT THERE', 'The {me} did not finish. It has other interests.'], ['TECHNICALLY UNBEATEN', 'The {me} never reached the line, so who can say.']],
    none: [['NOBODY ASKED YOU', 'You did not pick one. Very safe. It was the {won}.'], ['THE {won}', 'You had no opinion, and it shows.']],
    nobody: [['NOBODY WINS', 'Not one car reached the line. Gravity is looking into it.']],
  };
  const NOTED = ['Noted.', 'Bold.', 'If you say so.', 'A choice was made.', 'It has been told.'];
  const ORD = ['', '1st', '2nd', '3rd', '4th', '5th'];

  const R = (HW.uiRace = {
    init(sim, root) {
      R.sim = sim;
      R.buildOverlay(root);
      R.buildTuner(root);
      if (sim.challenge) R.buildChallenge(root, sim.challenge);
      if (sim.race) R.buildRace(root, sim.race);
    },

    // ---------------------------------------------------------------- which one is yours?
    buildRace(root, race) {
      document.head.append(h('style', { id: 'race-css', text: CSS }));
      race.auto = false;                       // the player drops the gate; Auto is for watching
      Object.assign(R, { mine: null, form: new Map(), streak: 0, points: 0, best: 0, armed: false, dared: false, judged: false, wait: 0, begun: false, said: Math.floor(Math.random() * 60), callT: 0, tiles: [] });
      try { R.best = +localStorage.getItem('hw.race.streak') || 0; } catch (e) { /* storage blocked */ }
      R.state = h('span', { class: 'chip', text: STATE.idle });
      R.tree = [0, 1, 2, 3].map((k) => h('i', { class: 'lamp ' + (k < 3 ? 'amber' : 'green') }));
      R.ask = h('p', { class: 'ask', text: 'Which one is yours?', 'aria-live': 'polite' });
      R.line = h('p', { class: 'line' });
      R.lanes = h('div', { class: 'lanes', role: 'group', 'aria-label': 'Pick a car' });
      R.board = h('ol', { class: 'board' });
      R.why = h('div', { class: 'why' });
      R.tour = h('div', { class: 'tour' });
      R.score = h('div', { class: 'score' });
      R.btn = h('button', { id: 'btn-race', class: 'hot', onclick: () => R.race(), title: 'Drop the gate, or set up the next heat (G or Enter)' }, (R.word = h('span', { text: 'RACE' })), h('kbd', { 'aria-hidden': 'true', text: 'G' }));
      const auto = h('input', { id: 'race-auto', type: 'checkbox' }); auto.checked = race.auto;
      auto.addEventListener('change', () => { race.auto = auto.checked; });
      R.panel = h('div', { id: 'race', class: 'panel', 'data-st': 'idle' },
        h('div', { class: 'head' }, h('b', { text: 'Race Day' }), R.state, h('span', { class: 'tree' }, R.tree)),
        R.ask, R.line, R.lanes, R.board, R.why, R.tour,
        h('div', { class: 'foot' }, R.score, R.btn,
          R.extra = h('div', { class: 'row' },
            h('button', { id: 'btn-ko', onclick: () => { HW.ui.toggleMore(false); race.knockout(); }, title: 'Knockout: the slowest car in each heat is out' }, 'Knockout'),
            h('button', { id: 'btn-tune2', onclick: () => { HW.ui.toggleMore(false); R.toggleTuner(); }, title: 'Tune a car' }, 'Tuner'),
            h('label', { class: 'check', for: 'race-auto', title: 'Run heat after heat without being asked' }, auto, 'Auto'))));
      R.callBig = h('span', { class: 'big' }); R.callSub = h('span', { class: 'sub' });
      R.callEl = h('div', { id: 'race-call', role: 'status' }, R.callBig, h('br'), R.callSub);
      root.append(R.callEl, R.panel);
      // on a phone the knockout, the tuner and Auto are under More
      const small = matchMedia('(max-width: 720px), (max-height: 480px)'), foot = R.btn.parentNode, more = document.getElementById('more-menu');
      const move = () => { if (small.matches && more) more.append(...R.extra.childNodes); else for (const id of ['btn-ko', 'btn-tune2', 'race-auto']) { const e = document.getElementById(id); if (e) R.extra.append(e.closest('label') || e); } };
      foot.append(R.extra); move(); small.addEventListener('change', move);
      R.showScore();
      const on = (t, f) => HW.bus.on(t, f);
      on('raceStage', () => R.deal());
      on('raceLight', (e) => { if (e.n < 4) R.call(String(4 - e.n), '', 'count', 0.7); });
      on('raceGo', () => R.call('GO', '', 'count go', 0.8));
      on('raceCross', (e) => R.cross(e.entry));
      on('raceDone', (e) => { R.judge(e.result); R.showResult(e.result); });
      on('raceChampion', (e) => { R.tour.replaceChildren(h('b', { text: 'Champion: ' + e.car.name })); });
      // While the slip is open, following a car (its garage tile, a tap on the car itself) is
      // picking it, and never steals the camera from the start line.
      R.follow = HW.ui.follow;
      HW.ui.follow = (car, silent) => (R.open() && !silent ? R.pick(car) : R.follow.call(HW.ui, car, silent));
      addEventListener('keydown', (e) => {
        const a = document.activeElement, k = e.key.toLowerCase();
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) || !R.playing()) return;
        if (k >= '1' && k <= '5' && k.length === 1) {
          const car = R.sim.cars[+k - 1];
          // a parked car is not in this heat: the key must not drop it on the strip
          if (car && (R.open() || car.mode === 'parked')) { e.stopImmediatePropagation(); R.pick(car); }
        } else if (k === 'g' || (k === 'enter' && !(a && a.closest && a.closest('button, a, [role="button"]')))) R.race();
      }, true);
      const cv = document.getElementById('stage');
      let dn = null;
      cv.addEventListener('pointerdown', (e) => { dn = { x: e.clientX, y: e.clientY, t: performance.now() }; });
      cv.addEventListener('pointerup', (e) => {
        if (!dn || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 8 || performance.now() - dn.t > 500 || !R.open() || !R.playing()) return;
        const r = R.laneAt(e.clientX, e.clientY);
        if (r) R.pick(r.car);
      });
    },

    playing() { return !((HW.title && HW.title.isOpen) || (HW.showroom && HW.showroom.active) || (HW.builderUI && HW.builderUI.panel) || (HW.photo && HW.photo.on)); },
    open() { const r = R.sim.race, s = r && r.state; return s === 'staging' || s === 'staged'; },

    // the chance of winning this heat. Before anyone has raced, from what can be read off the car:
    // its wheels, its weight and its shape. Then from this session's results, which weigh more the
    // more of them there are. How its own axles roll is never shown: that is what the bet is about.
    chance(car) {
      const race = R.sim.race, cur = (race.current || []).map((r) => r.car);
      if (!cur.includes(car)) return 0.25;
      const share = (w) => { const all = cur.reduce((a, c) => a + w(c), 0); return (c) => w(c) / all; };
      const drag = (c) => c.crr + 0.5 * R.sim.cfg.airRho * c.CdA / c.m * 60;      // as a slope: air at a strip's middling speed
      const paper = share((c) => Math.exp(-drag(c) * 400));
      const form = (c) => { const f = R.form.get(c) || { w: 0, n: 0 }; return (f.w + 3 * paper(c)) / (f.n + 3); };
      return share(form)(car);
    },
    pays(car) { return HW.math.clamp(Math.round(5 / R.chance(car)) * 10, 60, 900); },

    // a new heat: one tile per lane, in the order the lanes lie on the floor
    deal() {
      const race = R.sim.race, cur = [...race.current].sort((a, b) => a.lane - b.lane);
      const keep = R.mine && cur.some((r) => r.car === R.mine) && (race.auto || !R.judged) ? R.mine : null;
      R.judged = false; R.dared = false; R.armed = false; R.mine = null;
      if (HW.renderRace) HW.renderRace.pick = null;
      R.tiles = cur.map((r) => {
        let pic = null;
        try { pic = HW.ui.pic(r.car.entry, 50); } catch (e) { /* the name will do */ }
        const pay = h('span', { class: 'pay' }, h('span', { class: 'ln', text: `L${r.lane + 1} · ` }), `pays ${R.pays(r.car)}`);
        return { car: r.car, pay, el: h('button', { class: 'lane', type: 'button', 'aria-pressed': 'false', title: 'Call it for the ' + r.name, onclick: () => R.pick(r.car) },
          pic, h('span', { class: 'nm', text: r.name }), pay, h('span', { class: 'k', 'aria-hidden': 'true', text: String(R.sim.cars.indexOf(r.car) + 1) })) };
      });
      R.lanes.replaceChildren(...R.tiles.map((t) => t.el));
      R.ask.className = 'ask'; R.ask.textContent = 'Which one is yours?';
      const last = race.last && race.last.why.lines;
      R.line.textContent = last ? '' : 'Tap a lane, a car, or press ' + keys(cur.map((r) => R.sim.cars.indexOf(r.car) + 1)) + '.';
      R.why.replaceChildren(...(last ? [h('p', { class: 'lead', text: 'From the last heat' }), h('p', { text: last[1] || last[0] })] : []));
      if (keep) R.pick(keep);
    },

    pick(car) {
      if (!R.open()) return false;
      if (!R.sim.race.current.some((r) => r.car === car)) { R.line.textContent = `The ${car.name} is sitting this one out. It asked to.`; return false; }
      R.mine = car;
      if (HW.renderRace) HW.renderRace.pick = car;
      for (const t of R.tiles) { t.el.classList.toggle('mine', t.car === car); t.el.setAttribute('aria-pressed', t.car === car ? 'true' : 'false'); }
      R.ask.textContent = 'The ' + car.name + '. ' + NOTED[R.said++ % NOTED.length];
      R.line.textContent = `Pays ${R.pays(car)} if it wins.`;
      R.follow.call(HW.ui, car, true);
      HW.bus.emit('racePick', { car, pays: R.pays(car) });
      return true;
    },

    // the lane nearest a tap on the scene, within a fingertip
    laneAt(px, py) {
      const race = R.sim.race, v = new window.THREE.Vector3();
      let best = null, bd = 28;
      for (const r of race.current) {
        const tr = race.lanes[r.lane];
        let a = null;
        for (let s = 0; s <= tr.length; s += 5) {
          const f = tr.frame(Math.min(s, tr.length - 0.01), {});
          v.set(f.px, f.py, f.pz).project(HW.render.camera);
          const b = v.z > 1 ? null : { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
          if (a && b) {
            const ex = b.x - a.x, ey = b.y - a.y, u = HW.math.clamp(((px - a.x) * ex + (py - a.y) * ey) / (ex * ex + ey * ey || 1), 0, 1);
            const d = Math.hypot(a.x + ex * u - px, a.y + ey * u - py);
            if (d < bd) { bd = d; best = r; }
          }
          a = b;
        }
      }
      return best;
    },

    // the one big button (also G and Enter)
    race() {
      const race = R.sim.race, s = race.state;
      if (s === 'idle' || s === 'done') { race.next(); return; }
      if (!R.open()) return;
      if (!R.mine && !R.dared) {
        R.dared = true; R.line.textContent = 'Pick one first. Or press again and just watch.';
        R.panel.classList.add('shake'); setTimeout(() => R.panel.classList.remove('shake'), 420);
        return;
      }
      R.armed = true;                          // still staging: the lights start once they are all on the gate
    },

    call(big, sub, cls, secs) {
      R.callBig.textContent = big; R.callSub.textContent = sub || '';
      R.callEl.className = 'show ' + (cls || '');
      R.callT = secs;
      requestAnimationFrame(() => R.callEl.classList.add('pop'));
    },

    cross(r) {
      const t = R.tiles.find((x) => x.car === r.car);
      if (t) t.pay.textContent = `${ORD[r.place]} · ${r.time.toFixed(2)} s`;
      if (r.place === 1) R.call(r.name, `First across, ${r.time.toFixed(3)} s`, 'first', 3);
    },

    // was it that one? Streak, points (paid at the odds before this heat), and something to say
    judge(res) {
      const done = res.entries.filter((r) => r.time != null).sort((a, b) => a.time - b.time), W = done[0];
      const me = R.mine && res.entries.find((r) => r.car === R.mine), right = !!(me && W && me === W);
      const pays = me ? R.pays(me.car) : 0, p = me ? R.chance(me.car) : 0;
      for (const r of res.entries) { const f = R.form.get(r.car) || { w: 0, n: 0 }; f.n++; if (r === W) f.w++; R.form.set(r.car, f); }
      const gap = me && W && me.time != null ? me.time - W.time : 0;
      const kind = !W ? 'nobody' : !me ? 'none' : right ? (p < 0.16 ? 'long' : 'right') : me.time == null ? 'dnf' : gap < 0.03 ? 'near' : me === done[done.length - 1] && done.length > 2 ? 'last' : 'wrong';
      const fill = (s) => s.replace(/\{me\}/g, me ? me.name : '').replace(/\{won\}/g, W ? W.name : '').replace(/\{gap\}/g, gap < 1 ? Math.max(1, Math.round(gap * 1000)) + ' ms' : gap.toFixed(2) + ' s');
      const pair = SAY[kind][R.said++ % SAY[kind].length], head = fill(pair[0]).toUpperCase(), line = fill(pair[1]);
      if (right) {
        R.streak++; R.points += pays;
        if (R.streak > R.best) { R.best = R.streak; try { localStorage.setItem('hw.race.streak', String(R.best)); } catch (e) { /* storage blocked */ } }
        HW.bus.emit('heatAdd', { points: pays, label: 'CALLED IT', kind: 'race', pos: { x: me.car.pos.x, y: me.car.pos.y + 3, z: me.car.pos.z }, car: me.car });
      } else if (me && W) R.streak = 0;
      R.judged = true;
      const more = right ? `+${pays}` + (R.streak > 1 ? ` · ${R.streak} in a row. ` : ' points. ') : '';
      R.ask.className = 'ask ' + (right ? 'good' : me ? 'bad' : ''); R.ask.textContent = head;
      R.line.textContent = more + line;
      const lead = W && me && !right && !line.includes(W.name) ? W.name + ' won. ' : '';
      R.call(head, lead + more + line, right ? 'go' : me ? 'bad' : '', 4.5);
      R.showScore();
      HW.bus.emit('raceCall', { car: me ? me.car : null, right, points: right ? pays : 0, streak: R.streak, best: R.best });
    },
    showScore() {
      const cell = (label, n) => h('span', {}, label, h('b', { text: String(n) }));
      R.score.replaceChildren(cell('Streak', R.streak), cell('Best', R.best), cell('Points', R.points.toLocaleString('en-US')));
    },

    showResult(res) {
      const race = R.sim.race, fmtMph = (v) => Math.round(HW.units.scaleMph(v));
      R.board.innerHTML = '';
      const rows = [...res.entries].sort((a, b) => (a.time == null ? 1e9 : a.time) - (b.time == null ? 1e9 : b.time));
      for (const r of rows) {
        const lost = LOSS.map(([k, , col]) => `<i style="width:${Math.max(0, r.lostPct ? r.lostPct[k] : 0) * 2}px;background:${col}"></i>`).join('');
        R.board.append(h('li', { class: (r.place === 1 ? 'win' : '') + (r.car === R.mine ? ' mine' : '') },
          h('span', { class: 'dot', style: 'background:' + ((r.car.tuned && r.car.tuned.paint) || r.car.entry.color) }),
          h('span', { class: 'nm', text: r.name }),
          h('span', { class: 'ln', text: 'L' + (r.lane + 1) }),
          h('span', { class: 't', text: r.time != null ? r.time.toFixed(3) + ' s' : 'DNF' }),
          h('span', { class: 'v', title: r.time != null ? fmtMph(r.v) + ' mph at 1:64' : '', text: r.time != null ? Math.round(r.v) + ' cm/s' : '' }),
          r.pb ? h('span', { class: 'pb', text: 'PB' }) : '',
          h('span', { class: 'loss', html: lost, title: 'Energy lost from the drop: axles, air, wall, scrub, joints' })));
      }
      R.why.replaceChildren(h('p', { class: 'lead', text: 'Why it won' }), ...res.why.lines.map((l) => h('p', { text: l })));
      const T = race.tourney;
      if (T && !T.champion) R.tour.textContent = `Knockout round ${T.round}: out so far ${T.out.map((c) => c.name).join(', ') || 'nobody'}.`;
      else if (!T) R.tour.textContent = '';
    },

    update(dt, sim) {
      const race = sim.race;
      if (race) {
        const s = race.state;
        if (!R.begun) { R.wait += dt; if (R.wait > 0.9) { R.begun = true; if (HW.config.autoStart && s === 'idle') race.stage(); } }
        if (R.armed && s === 'staged' && race.t > 0.15) { R.armed = false; race.start(); }
        const st = race.tourney && s === 'staging' ? `Knockout round ${race.tourney.round}` : STATE[s] || s;
        if (R.state.textContent !== st) R.state.textContent = st;
        const cls = 'chip ' + (s === 'running' ? 'running' : s === 'done' ? 'incoming' : 'parked');
        if (R.state.className !== cls) R.state.className = cls;
        if (R.panel.dataset.st !== s) R.panel.dataset.st = s;
        const word = s === 'done' ? 'AGAIN' : s === 'running' ? 'RACING' : s === 'countdown' ? 'GET SET' : R.armed ? 'HOLD ON' : 'RACE';
        if (R.word.textContent !== word) { R.word.textContent = word; R.btn.disabled = s === 'running' || s === 'countdown'; }
        R.tree.forEach((el, k) => el.classList.toggle('on', k < 3 ? race.lights > k && race.lights < 4 : race.lights === 4 && s === 'running'));
        if (R.callT > 0) { R.callT -= dt; if (R.callT <= 0) R.callEl.classList.remove('show', 'pop'); }
      }
      R.updateOverlay(sim);
      const ch = sim.challenge;
      if (ch && ch.state === 'running') { const t = ch.t0 == null ? 'Drop the cars in with Add car (A).' : `${ch.done.size} of ${ch.need} done · laps ${ch.cars.map((c) => ch.lapsOf(c)).join(' ')} · none lost · ${ch.elapsed.toFixed(1)} s`; if (R._cht !== t) { R._cht = t; R.chSt.textContent = t; } }
    },

    // ---------------------------------------------------------------- the set's challenge
    buildChallenge(root, ch) {
      const words = (id) => String(id).replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase();
      const ask = `${ch.need} cars, ${ch.laps} laps each, none lost`;
      R.chSt = h('p', { class: 'st', text: 'Press Start, then Add car (A). Too close together and they meet on the table.' });
      R.chRec = h('p', { class: 'rec' });
      const showRec = () => { R.chRec.textContent = (ch.record ? `Lap record ${ch.record.time.toFixed(2)} s · ${ch.record.car}` : 'No lap record yet') + (ch.best ? ` · best challenge ${ch.best.time.toFixed(1)} s` : ''); };
      showRec();
      R.chBtn = h('button', { onclick: () => ch.start() }, 'Start');
      R.chEl = h('div', { id: 'challenge', class: 'quiet', role: 'group', 'aria-label': 'Challenge' },
        h('div', { class: 'row' }, h('span', { class: 'lbl', text: 'Challenge' }), h('span', { class: 'sum', text: ask }), R.chBtn), R.chSt, R.chRec);
      root.append(R.chEl);
      // on a phone the slip only shows while it is under way, so More can start it
      const more = document.getElementById('more-menu');
      if (more) more.prepend(h('button', { id: 'btn-challenge2', class: 'phone', title: ask, onclick: () => { HW.ui.toggleMore(false); ch.start(); } }, 'Challenge'));
      R.ch = ch;
      const bus = R.sim.bus;
      bus.on('lapRecord', () => { showRec(); R.chRec.textContent = 'New lap record! ' + R.chRec.textContent; });
      bus.on('challenge', (e) => {
        R.chSt.className = 'st ' + e.state;
        // open while it runs, and for a while after it ends
        clearTimeout(R.chT); R.chEl.classList.add('live'); R.chBtn.textContent = e.state === 'running' ? 'Restart' : 'Start';
        if (e.state !== 'running') R.chT = setTimeout(() => R.chEl.classList.remove('live'), 9000);
        if (e.state === 'won') { R.chSt.textContent = `Done: ${ch.need} cars × ${ch.laps} laps in ${ch.took.toFixed(1)} s, none lost!` + (ch.newBest ? ' Best yet.' : ''); showRec(); }
        else if (e.state === 'lost') R.chSt.textContent = `Lost the ${ch.lost.car.name} at the ${words(ch.lost.where)}. Try again?`;
      });
    },

    // ---------------------------------------------------------------- tuner
    buildTuner(root) {
      const sim = R.sim, W = HW.tune.WHEELS;
      const pick = h('select', { id: 'tune-car', 'aria-label': 'Car to tune' }, sim.cars.map((c, i) => h('option', { value: String(i), text: c.name })));
      const coins = h('input', { id: 'tune-coins', type: 'range', min: '0', max: '4', step: '1' });
      const coinsOut = h('output', { for: 'tune-coins' });
      const wheels = h('select', { id: 'tune-wheels' }, Object.entries(W).map(([k, w]) => h('option', { value: k, text: `${w.name} (rolling ${w.crr.toFixed(3)})` })));
      const paint = h('input', { id: 'tune-paint', type: 'color' });
      const stats = h('div', { class: 'hint' });
      const car = () => sim.cars[+pick.value];
      const show = () => {
        const c = car(), t = HW.tune.of(c.entry);
        coins.value = String(t.coins || 0); coinsOut.textContent = `${t.coins || 0} × 2.5 g`;
        wheels.value = t.wheels || c.entry.wheelCode;
        paint.value = t.paint || c.entry.color;
        stats.textContent = `${c.m.toFixed(1)} g · rolling ${c.crr.toFixed(3)} · frontal area × drag ${(c.CdA).toFixed(2)} cm² · air drag per gram ${(c.CdA / c.m * 1000).toFixed(1)}`;
      };
      pick.addEventListener('change', show);
      coins.addEventListener('input', () => { HW.tune.set(sim, car(), { coins: +coins.value }); show(); });
      wheels.addEventListener('change', () => { HW.tune.set(sim, car(), { wheels: wheels.value }); show(); });
      paint.addEventListener('change', () => { HW.tune.set(sim, car(), { paint: paint.value }); HW.renderCars.rebuildModels(sim, car()); show(); });
      const stock = h('button', { onclick: () => { HW.tune.set(sim, car(), { coins: 0, wheels: car().entry.wheelCode, paint: null }); HW.renderCars.rebuildModels(sim, car()); show(); } }, 'Stock');
      const close = h('button', { class: 'close', 'aria-label': 'Close', onclick: () => R.toggleTuner(false), text: '×' });
      R.tuner = h('div', { id: 'tuner', class: 'panel', role: 'dialog', 'aria-label': 'Car tuner', tabindex: '-1' }, close,
        h('h3', { text: 'Tuner' }),
        h('div', { class: 'field' }, h('label', { for: 'tune-car', text: 'Car' }), pick),
        h('div', { class: 'field' }, h('label', { for: 'tune-coins', text: 'Coins under the base' }), coinsOut, coins,
          h('div', { class: 'hint', text: 'Mass does not change how fast gravity pulls a car, but it makes air drag matter less.' })),
        h('div', { class: 'field' }, h('label', { for: 'tune-wheels', text: 'Wheels' }), wheels,
          h('div', { class: 'hint', text: 'Rolling resistance is most of what a car loses on a gravity strip.' })),
        h('div', { class: 'field' }, h('label', { for: 'tune-paint', text: 'Paint' }), paint, stock),
        stats);
      R.tuner.hidden = true;
      root.append(R.tuner);
      R.tunerShow = show;
    },
    toggleTuner(on) { if (HW.ui.sheet(R.tuner, on)) R.tunerShow(); },

    // ---------------------------------------------------------------- overlay readout
    buildOverlay(root) {
      R.ov = { g: h('span', { class: 'num', text: '-' }), name: h('span', { class: 'lbl', text: '' }), bar: h('div', { class: 'ebar' }), key: h('div', { class: 'ekey' }) };
      R.ov.key.innerHTML = [['kinetic', '#33e06b'], ['height', '#ffd23f'], ...LOSS.map(([, l, c]) => [l, c])].map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')
        + '<span class="arrows">arrows: green floor, orange wall (1 g = 3 cm); red drag, yellow push (x10)</span>';
      R.ovPanel = h('div', { id: 'overlay', class: 'panel' }, h('div', { class: 'row' }, h('span', { class: 'lbl', text: 'Forces' }), R.ov.name), h('div', { class: 'row' }, h('span', { class: 'lbl', text: 'Floor' }), R.ov.g, h('span', { class: 'unit', text: 'g' })), R.ov.bar, R.ov.key);
      R.ovPanel.hidden = true;
      (HW.ui.dr || root).prepend(R.ovPanel);     // over the speed tag, in the dock's right hand
    },
    toggleOverlay(on) {
      const v = on == null ? !HW.overlay.on : on;
      HW.overlay.set(v); R.ovPanel.hidden = !v;
      const b = document.getElementById('btn-forces'); if (b) b.setAttribute('aria-pressed', v ? 'true' : 'false');
    },
    updateOverlay(sim) {
      if (!HW.overlay.on) return;
      let car = HW.ui.followed && HW.ui.followed.mode === 'track' ? HW.ui.followed : null;
      if (!car) car = sim.cars.filter((c) => c.mode === 'track').sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
      if (!car) { R.ov.name.textContent = 'no car on track'; return; }
      R.ov.name.textContent = car.name;
      R.ov.g.textContent = (car.Nf / (car.m * HW.units.G)).toFixed(2);
      // energy since the car was put on the track: where it went
      const E = car.energy, KE = 0.5 * car.m * car.v * car.v, lo = sim.layout.bounds ? sim.layout.bounds.lo[1] : 0;
      const PE = car.m * HW.units.G * Math.max(0, car.pos.y - lo);
      const parts = [KE, PE, ...LOSS.map(([k]) => Math.max(0, E[k] || 0))], tot = parts.reduce((a, b) => a + b, 0) || 1;
      const cols = ['#33e06b', '#ffd23f', ...LOSS.map(([, , c]) => c)];
      R.ov.bar.innerHTML = parts.map((p, i) => `<i style="width:${(100 * p / tot).toFixed(1)}%;background:${cols[i]}"></i>`).join('');
    },
  });
})(window.HW);
