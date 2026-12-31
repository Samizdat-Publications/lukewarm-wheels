// 78-run-ui.js - the HEAT on screen (logic: 49-heat-run.js): the START sticker in the dock (the
// one orange thing while nothing is running); during a heat a tear-off stub under the gauge with
// the oven timer, the banked score and the next medal; three beats in the middle; and a results
// card off the back of a blister pack. #ui gets the class 'live' while the clock runs and 'done'
// while the results are up, so the rest of the HUD can step back. All its CSS is injected here.
(function (HW) {
  const h = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids); return el; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const plural = (n, one, many) => fmt(n) + ' ' + (n === 1 ? one : many);
  // room temperature, then the three medals: sticker colour, shade, and the reading on it
  const LOOK = [['#b9d0dc', '#33698a', '70'], ['#e0a066', '#8a4a16', '98'], ['#d5dbe2', '#4d5a6b', '110'], ['#ffc93c', '#a84a00', '140']];
  const HOLD = 0.9;     // s the results ignore Enter, so a last-second bank does not start a new run

  const css = `
  #run { position: absolute; left: var(--heat-x, 8px); top: calc(var(--heat-y, 94px) - 1px); width: var(--heat-w, 340px); z-index: 5; user-select: none; }
  #run[hidden], #run-go[hidden], #run-card[hidden], #run-beat[hidden], body.building #run, body.building #run-card, body.building #run-beat { display: none !important; }
  /* START: the dock's sticker */
  #ui #run-go { position: relative; display: grid; grid-template-columns: auto auto; align-items: center; column-gap: 10px; height: 54px; margin: 0 2px 2px; padding: 0 14px 0 7px; text-align: left; cursor: pointer; color: var(--ink);
    background: radial-gradient(circle, rgba(196,60,0,.34) 28%, transparent 32%) 0 0/6px 6px, linear-gradient(180deg, #ff8c3a, var(--orange)); border: 2px solid var(--ink); border-radius: 8px;
    box-shadow: inset 0 0 0 2px rgba(255,246,226,.85), 0 4px 0 var(--ink), 0 9px 18px rgba(35,16,4,.32); transform: rotate(-1deg); transition: transform .1s, box-shadow .1s, filter .15s; }
  #ui #run-go:hover { filter: brightness(1.07); background: radial-gradient(circle, rgba(196,60,0,.34) 28%, transparent 32%) 0 0/6px 6px, linear-gradient(180deg, #ff9a4c, #ff7a26); transform: rotate(0deg) scale(1.02); }
  #ui #run-go:active { transform: translateY(3px); box-shadow: inset 0 0 0 2px rgba(255,246,226,.85), 0 1px 0 var(--ink); }
  #ui #run-go:focus-visible, #ui #run-card button:focus-visible { outline: 3px solid var(--blue); outline-offset: 3px; }
  #run-go .t { font: 800 16px/1 var(--label); letter-spacing: -.01em; font-variant-numeric: tabular-nums; background: var(--card); border: 2px solid var(--ink); border-radius: 50%; width: 40px; height: 40px; box-sizing: border-box; display: grid; place-content: center; }
  #run-go .w { font: 400 20px/1 var(--display); letter-spacing: .02em; white-space: nowrap; }
  #run-go .s { display: flex; gap: 7px; align-items: center; margin-top: 4px; font: 700 13px/1 var(--label); letter-spacing: .02em; white-space: nowrap; }
  #run-go .k, #run-card .k { font: 700 12px/1 var(--label); letter-spacing: .06em; padding: 2px 6px; border-radius: 4px; background: var(--ink); color: #fff6e2; }
  /* the stub: same card as the gauge, a row of perforations between them */
  #run .clock { position: relative; height: 47px; box-sizing: border-box; display: grid; grid-template-columns: 82px auto minmax(0, 1fr) 24px; column-gap: 10px; align-items: center; padding: 1px 5px 0 7px; border-radius: 0 0 7px 7px; color: var(--ink); background: var(--card);
    box-shadow: 0 1px 0 #a8946b, 0 6px 12px rgba(35,16,4,.30); }
  #run .clock::before { content: ''; position: absolute; left: 7px; right: 7px; top: -1px; height: 4px; background: radial-gradient(circle, rgba(20,32,63,.62) 1.5px, transparent 2px) 0 0/8px 4px; }
  #run .clock[hidden] { display: none; }
  #ui.live #heat { border-radius: 7px 7px 0 0; } #ui.live #heat .over { display: none !important; }
  #run .tm { position: relative; height: 34px; border-radius: 5px; border: 2px solid var(--ink); box-sizing: border-box; overflow: hidden; display: grid; place-content: center; background: radial-gradient(circle, #8f0b12 28%, transparent 32%) 0 0/6px 6px, var(--red); }
  #run .tm b { position: relative; font: 800 27px/1 var(--label); font-variant-numeric: tabular-nums; color: #fff6e2; text-shadow: 0 2px 0 #7d0a10; }
  #run .tm i { position: absolute; left: 0; bottom: 0; width: 100%; height: 4px; background: var(--flame); transform-origin: left; }
  #run .lbl2, #run-card .lbl2 { font: 700 12px/1 var(--label); letter-spacing: .07em; color: #5a5242; }
  #run .sc { font: 800 23px/.95 var(--label); font-variant-numeric: tabular-nums; transform-origin: left center; margin-top: 2px; }
  #run .bar { position: relative; height: 9px; border-radius: 5px; background: #d9c8a3; box-shadow: inset 0 0 0 1.5px var(--ink); overflow: hidden; }
  #run .bar i { position: absolute; left: 0; top: 0; bottom: 0; width: 100%; transform-origin: left; transform: scaleX(0); transition: transform .25s; }
  #run .bar .pot { background: repeating-linear-gradient(115deg, #ffc93c 0 4px, #f7edd8 4px 8px); } #run .bar .got { background: #1c6b35; }
  #run .aim { font: 700 13px/1 var(--label); letter-spacing: .01em; margin-bottom: 5px; white-space: nowrap; }
  #ui #run .quit { position: relative; width: 24px; height: 34px; min-width: 0; padding: 0; border: 0; background: none; box-shadow: none; color: #5a5242; font: 700 24px/1 var(--label); cursor: pointer; }
  #ui #run .quit::before { content: ''; position: absolute; inset: -5px -8px -5px -12px; }
  #run.paid .sc { animation: runPaid .5s ease-out; }
  #run.hurry .clock { background: #ffd9cf; } #run.hurry .tm { animation: runShake .16s linear infinite; } #run.hurry .tm b { color: #ffd65e; }
  @keyframes runPaid { 30% { transform: scale(1.18); color: #1c6b35; } }
  @keyframes runShake { 25% { transform: translate(-2px,1px) rotate(-2deg); } 75% { transform: translate(2px,-1px) rotate(2deg); } }
  #run-beat { position: absolute; left: 50%; top: 46%; z-index: 5; pointer-events: none !important; transform: translate(-50%,-50%); }
  #run-beat span { display: grid; place-content: center; min-width: 150px; height: 150px; padding: 0 26px; box-sizing: border-box; border-radius: 80px; font: 400 96px/1 var(--display); color: var(--ink); background: #ffc93c; border: 4px solid var(--ink); white-space: nowrap;
    box-shadow: inset 0 0 0 5px #fff6e2, 0 10px 26px rgba(35,16,4,.4); animation: runBeat .8s cubic-bezier(.2,1.5,.4,1) both; }
  #run-beat span.goes { font-size: 46px; height: 92px; background: var(--orange); }
  @keyframes runBeat { 0% { transform: scale(1.9) rotate(9deg); opacity: 0; } 28% { transform: rotate(-5deg); opacity: 1; } 80% { transform: rotate(-5deg); opacity: 1; } 100% { transform: scale(.86) rotate(-5deg); opacity: 0; } }
  #run-card { position: absolute; left: 50%; top: 50%; z-index: 6; width: 372px; max-width: calc(100vw - 20px); max-height: calc(100vh - 20px); max-height: calc(100dvh - 20px); overflow: auto; box-sizing: border-box; transform: translate(-50%,-50%) rotate(-.7deg); color: var(--ink); background: var(--card); border-radius: 12px; text-align: center;
    box-shadow: inset 0 0 0 4px var(--card), inset 0 0 0 5.5px var(--ink), 0 2px 0 #a8946b, 0 22px 60px rgba(35,16,4,.5); animation: runIn .42s cubic-bezier(.2,1.3,.4,1); }
  @keyframes runIn { 0% { transform: translate(-50%,-30%) rotate(5deg); opacity: 0; } }
  #run-card .hd { position: relative; margin: 6px 6px 0; padding: 25px 14px 10px; border-radius: 7px 7px 0 0; color: #fff6e2; background: radial-gradient(circle, #8f0b12 30%, transparent 34%) 0 0/7px 7px, var(--red); }
  #run-card .hd::before { content: ''; position: absolute; left: 50%; top: 8px; width: 62px; height: 10px; margin-left: -31px; border-radius: 6px; background: rgba(35,16,4,.62); box-shadow: 0 1px 0 rgba(255,246,226,.5); }
  #run-card h2 { margin: 0; font: 400 27px/1 var(--display); letter-spacing: .02em; } #run-card .set { font: 700 14px/1.2 var(--label); letter-spacing: .05em; margin-top: 3px; }
  #run-card .bd { display: grid; grid-template-columns: 142px 1fr; align-items: center; text-align: left; gap: 4px 12px; padding: 12px 18px 0 14px; }
  #run-card .slot { width: 142px; height: 142px; border-radius: 50%; display: grid; place-content: center; box-shadow: inset 0 0 0 2px rgba(20,32,63,.2); }
  #run-card .slot svg { width: 150px; height: 150px; margin: -4px; opacity: 0; display: block; filter: drop-shadow(0 4px 5px rgba(35,16,4,.35)); } #run-card .slot.on svg { opacity: 1; transform: rotate(-8deg); animation: runSlap .4s cubic-bezier(.3,1.5,.5,1); }
  @keyframes runSlap { 0% { transform: scale(2.3) rotate(22deg); opacity: 0; } }
  #run-card .big { font: 800 56px/.95 var(--label); font-variant-numeric: tabular-nums; } #run-card .bst { font: 700 16px/1.2 var(--label); letter-spacing: .03em; min-height: 32px; margin-top: 5px; }
  #run-card .bst b { display: inline-block; padding: 4px 9px; background: #ffc93c; border: 2px solid var(--ink); border-radius: 4px; font: 400 15px/1 var(--display); transform: rotate(-2deg); }
  #run-card .say { margin: 9px 20px 0; font: 600 18px/1.25 var(--label); text-wrap: balance; } #run-card:focus { outline: none; } #run-card .nxt { margin: 7px 18px 0; padding: 8px 10px; background: #fffaf0; border: 1.5px dashed rgba(20,32,63,.5); border-radius: 5px; font: 700 17px/1.2 var(--label); }
  #run-card .sts { margin: 9px 18px 0; font: 600 14px/1.35 var(--label); color: #5a5242; }
  #run-card .bt { display: flex; gap: 9px; padding: 13px 18px 20px; }
  #ui #run-card .bt button { flex: 1 1 0; height: 48px; font: 400 18px/1 var(--display); border: 2px solid var(--ink); border-radius: 7px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; white-space: nowrap; color: var(--ink); background: #fffaf0; padding: 0 8px; }
  #ui #run-card .bt .again { background: linear-gradient(180deg, #ff8c3a, var(--orange)); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 4px 0 var(--ink); } #ui #run-card .bt .again:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); }
  @media (max-width: 1200px) { #ui #run-go .k { display: none; } }
  @media (max-width: 720px), (max-height: 480px) {
    #ui #run-go { height: 50px; margin: 0 0 2px; padding: 0 10px 0 6px; column-gap: 8px; transform: none; } #run-go .t { width: 36px; height: 36px; font-size: 14px; } #run-go .w { font-size: 18px; }
    #run-go .s { display: none; } #run .clock { height: 44px; grid-template-columns: 74px auto minmax(0, 1fr) 24px; column-gap: 9px; } #run .tm b { font-size: 25px; }
    #run-beat span { min-width: 112px; height: 112px; font-size: 70px; } #run-beat span.goes { font-size: 34px; height: 74px; }
  }
  @media (max-height: 520px) { #run-card { width: 500px; } #run-card .hd { padding: 20px 12px 6px; } #run-card .set, #run-card .sts { display: none; } #run-card .bd { grid-template-columns: 130px 1fr; padding-top: 6px; } #run-card .slot { width: 130px; height: 130px; margin: -4px 0; } #run-card .slot svg { width: 138px; height: 138px; } #run-card .say { margin-top: 4px; font-size: 16px; } #run-card .bt { padding: 9px 18px 14px; } #run-card .big { font-size: 44px; } }
  @media (hover: none) { #ui #run-go .k, #run-card .k { display: none; } #ui #run .quit::before { inset: -5px -5px -5px -15px; } }
  @media (prefers-reduced-motion: reduce) { #run, #run *, #run-go, #run-card, #run-card * { animation: none !important; transition: none !important; } #run-beat span { animation: none; } }`;

  // a thermometer reading on a starburst: the medal, as a sticker
  function medalSvg(m) {
    const [fill, ink, deg] = LOOK[m], pts = [];
    for (let i = 0; i < 40; i++) { const a = i * Math.PI / 20, r = i % 2 ? 62 : 71; pts.push((75 + r * Math.sin(a)).toFixed(1) + ',' + (75 - r * Math.cos(a)).toFixed(1)); }
    const name = HW.run.MEDALS[m].name, two = name.split(' ');
    return `<svg viewBox="0 0 150 150" aria-hidden="true"><polygon points="${pts.join(' ')}" fill="${fill}" stroke="#14203f" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="75" cy="75" r="55" fill="#fff6e2" stroke="${ink}" stroke-width="2.5"/>
      <text x="75" y="70" text-anchor="middle" style="font:800 44px var(--label)" fill="${ink}">${deg}\u00b0</text>
      <path d="M8 79 H142 L134 95 L142 111 H8 L16 95 Z" fill="#c4141c" stroke="#14203f" stroke-width="3" stroke-linejoin="round"/>
      <text x="75" y="${two.length > 1 ? 101 : 103}" text-anchor="middle" style="font:400 ${two.length > 1 ? 13 : 22}px var(--display)" fill="#fff6e2">${name}</text></svg>`;
  }
  const U = (HW.runUI = {
    init(sim, root) {
      const R = HW.run;
      if (!R || !R.start || !root || U.el) return;
      const st = document.createElement('style'); st.id = 'run-css'; st.textContent = css; document.head.append(st);
      const btn = (cls, fn, ...kids) => { const b = h('button', cls, ...kids); b.type = 'button'; b.addEventListener('click', () => { b.blur(); fn(); }); return b; };
      U.goKey = h('span', 'k', 'ENTER'); U.goSub = h('span', '', '');
      U.root = root;
      U.go = btn('go', U.start, h('span', 't', '1:30'), h('span', '', h('div', 'w', 'START A HEAT'), h('div', 's', U.goSub, U.goKey)));
      U.go.title = 'Ninety seconds. Only what you bank counts.';
      U.go.id = 'run-go';
      const dock = document.getElementById('actions'); if (dock) dock.prepend(U.go);
      U.arc = h('i'); U.secs = h('b', '', '1:30');
      U.sc = h('div', 'sc', '0'); U.got = h('i', 'got'); U.potBar = h('i', 'pot'); U.aim = h('div', 'aim');
      const quit = btn('quit', () => R.stop(), '\u00d7'); quit.title = 'Give up this heat'; quit.setAttribute('aria-label', 'Give up this heat');
      U.clock = h('div', 'clock', h('div', 'tm', U.arc, U.secs), h('div', '', h('div', 'lbl2', 'BANKED'), U.sc), h('div', '', U.aim, h('div', 'bar', U.potBar, U.got)), quit);
      U.el = h('div', '', U.clock); U.el.id = 'run';
      U.beat = h('div'); U.beat.id = 'run-beat'; U.beat.hidden = true; U.beat.setAttribute('aria-live', 'assertive');
      U.slot = h('div', 'slot'); U.big = h('div', 'big', '0'); U.bst = h('div', 'bst'); U.sayEl = h('p', 'say'); U.nxt = h('div', 'nxt'); U.sts = h('div', 'sts');
      const title = h('h2', '', 'TIME. OVEN OFF.'); title.id = 'run-card-t';
      U.card = h('div', '', h('div', 'hd', title, h('div', 'set', (sim.layout.set && sim.layout.set.name) || '')), h('div', 'bd', U.slot, h('div', '', h('div', 'lbl2', 'BANKED'), U.big, U.bst)), U.sayEl, U.nxt, U.sts,
        h('div', 'bt', btn('again', U.again, 'AGAIN', h('span', 'k', 'ENTER')), btn('keep', () => R.stop(), 'KEEP PLAYING')));
      U.card.id = 'run-card'; U.card.hidden = true; U.card.tabIndex = -1; U.card.setAttribute('role', 'dialog'); U.card.setAttribute('aria-labelledby', 'run-card-t');
      root.append(U.el, U.beat, U.card);
      Object.assign(U, { last: {}, beatT: 0, guard: 0, age: 0 });

      HW.bus.on('runCount', (e) => U.showBeat(e.n > 0 ? String(e.n) : 'GO, GENTLY', e.n === 0));
      HW.bus.on('runEnd', (e) => U.results(e));
      HW.bus.on('runStop', () => { U.beatT = 0; U.beat.hidden = true; });
      // a second tap on Enter just after a bank or a burn was not a request for a heat
      HW.bus.on('heatBust', () => { U.guard = 1.5; });
      HW.bus.on('heatBank', () => { U.guard = 1.5; if (R.state !== 'running') return; U.el.classList.remove('paid'); void U.el.offsetWidth; U.el.classList.add('paid'); });
      // ahead of the BANK key (77): the results own Enter and Escape while they are up
      addEventListener('keydown', U.onKey, true);
    },

    open() { return !HW.heatUI || !HW.heatUI.open || HW.heatUI.open(); },
    // Enter starts a heat only when it would do nothing else
    enterFree() { const a = document.activeElement; return U.guard <= 0 && !HW.heat.canBank && (!a || a === document.body || a.id === 'stage'); },
    start() { if (U.open()) HW.run.start(); },
    again() { if (U.age < HOLD) return; HW.run.stop(); HW.run.start(); },

    onKey(e) {
      const R = HW.run, enter = e.key === 'Enter';
      if (!R.enabled || (!enter && e.key !== 'Escape') || e.ctrlKey || e.metaKey || e.altKey || !U.open()) return;
      if (HW.ui.sheets().length) return;                       // help or the cabinet is on top: its keys first
      if (R.state === 'done') {
        const a = document.activeElement;
        if (enter && U.age >= HOLD && a && a.tagName === 'BUTTON' && !a.classList.contains('again')) return;      // that button's own Enter
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.repeat) return;
        if (enter) U.again(); else R.stop();
      } else if (enter && !e.repeat && R.state === 'idle' && U.enterFree()) { e.preventDefault(); e.stopImmediatePropagation(); U.start(); }
    },

    showBeat(text, go) { U.beat.replaceChildren(h('span', go ? 'goes' : '', text)); U.beat.hidden = false; U.beatT = 0.8; },

    results(e) {
      const R = HW.run, n = R.next(e.score);
      Object.assign(U, { age: 0, final: e });
      U.slot.className = 'slot'; U.slot.innerHTML = medalSvg(e.medal); U.big.textContent = '0'; U.bst.replaceChildren('\u00a0');
      U.sayEl.textContent = R.MEDALS[e.medal].say + (e.bell > 0 ? ' Saved by the bell: ' + fmt(e.bell) + ', at half price.' : '');
      U.nxt.textContent = n.medal > e.medal ? fmt(n.need) + ' more for ' + n.name + '.' : e.isBest ? 'Nothing left to beat but this.' : fmt(n.need + 1) + ' more to beat your best.';
      U.sts.textContent = [plural(R.near, 'near miss', 'near misses'), plural(R.laps, 'lap', 'laps'), R.jumps ? plural(R.jumps, 'jump landed', 'jumps landed') : '', R.busts ? plural(R.busts, 'pot burnt', 'pots burnt') : 'nothing burnt', 'biggest bank ' + fmt(R.bigBank)].filter(Boolean).join(', ') + '.';
    },

    set(key, v, fn) { if (U.last[key] !== v) { U.last[key] = v; fn(v); } },

    update(dt) {
      if (!U.el) return;
      const R = HW.run, s = R.state, live = s === 'running' || s === 'countdown';
      U.set('off', !R.enabled || s === 'done', (v) => { U.el.hidden = v; U.go.hidden = v; });
      U.set('card', R.enabled && s === 'done', (v) => { U.card.hidden = !v; if (v) U.card.focus({ preventScroll: true }); });
      if (!R.enabled) return;
      if (U.guard > 0) U.guard -= dt;
      if (U.beatT > 0) { U.beatT -= dt; if (U.beatT <= 0) U.beat.hidden = true; }
      U.set('done', s === 'done', (v) => { U.root.classList.toggle('done', v); });
      // the stub hangs from the gauge: tell the gauge how long it is, for what hangs below
      U.set('live', live, (v) => { U.go.hidden = v || s === 'done'; U.clock.hidden = !v; U.root.classList.toggle('live', v); if (HW.heatUI && HW.heatUI.el) { HW.heatUI.deck = v ? U.clock.offsetHeight - 1 : 0; HW.heatUI.placeT = 0; } });
      if (s === 'idle') {
        U.set('key', U.enterFree(), (v) => { U.goKey.style.visibility = v ? '' : 'hidden'; });
        U.set('sub', R.best ? 'BEST ' + fmt(R.best) + (R.bestMedal ? ', ' + R.MEDALS[R.bestMedal].name : '') : 'BANK WHAT YOU CAN', (v) => { U.goSub.textContent = v; });
      } else if (live) {
        const left = Math.ceil(R.left), n = R.next(R.score), span = Math.max(1, n.at - n.from), clamp = (x) => Math.max(0, Math.min(1, x)).toFixed(3);
        U.set('secs', left, (v) => { U.secs.textContent = Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'); U.arc.style.transform = `scaleX(${(v / R.SECS).toFixed(3)})`; });
        U.set('hurry', s === 'running' && left <= 10, (v) => U.el.classList.toggle('hurry', v));
        U.set('sc', fmt(R.score), (v) => { U.sc.textContent = v; });
        U.set('got', clamp((R.score - n.from) / span), (v) => { U.got.style.transform = `scaleX(${v})`; });
        U.set('pot', clamp((R.score + HW.heat.pot - n.from) / span), (v) => { U.potBar.style.transform = `scaleX(${v})`; });
        U.set('aim', n.medal > R.medal ? n.name + ' at ' + fmt(n.at) : n.need > 0 ? 'BEST ' + fmt(n.at) : 'HOT. Showing off.', (v) => { U.aim.textContent = v; });
      } else if (s === 'done' && U.final) {
        U.age += dt;
        const u = Math.min(1, U.age / 1.1);
        U.set('big', fmt(U.final.score * (1 - Math.pow(1 - u, 3))), (v) => { U.big.textContent = v; });
        if (u >= 1 && !U.slot.classList.contains('on')) {
          U.slot.classList.add('on');
          if (U.final.isBest) U.bst.replaceChildren(h('b', '', 'NEW BEST')); else U.bst.textContent = 'BEST ' + fmt(U.final.best);
        }
      }
    },
  });
})(window.HW);
