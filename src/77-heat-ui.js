// 77-heat-ui.js - the oven dial: what HW.heat (48-heat.js) knows, at a glance. A cream enamel
// thermostat with a needle, the level's name, the unbanked pot, the multiplier and a fat BANK
// button (B or Enter). Points pop up where they were earned, projected from the 3D position.
//
// All its CSS is injected here. It lives inside #ui, so the title and photo mode hide it with
// the rest. The DOM is only written when a value changes, and layout is only measured on
// resize, on a new set of buttons, or once a second at most.
(function (HW) {
  const h = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids); return el; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const COL = ['#8fb4c9', '#e9c46a', '#f6a53a', '#ff7a1c', '#ff4a1f', '#ff2440'];
  // the same six, dark enough to read on cream card
  const INK = ['#33698a', '#8a5c00', '#a84a00', '#c23a00', '#c4141c', '#a3001e'];
  const SAY = ['', 'Like a car seat in May.', 'Butter would melt, slowly.', 'Do not touch the track.', 'Somebody should bank this.', 'The manual stops here.'];
  const NPOP = 12;

  const css = `
  #heat { --hc: #33698a; position: absolute; left: 0; top: 0; width: 324px; height: 82px; box-sizing: border-box; padding: 0 9px 0 6px; z-index: 4;
    display: grid; grid-template-columns: 94px 1fr auto; column-gap: 7px; align-items: center; contain: layout style; user-select: none;
    border-radius: 7px; color: var(--ink);
    background: var(--card);
    box-shadow: inset 0 0 0 3px var(--card), inset 0 0 0 4px rgba(20,32,63,.28), inset 0 0 var(--toast, 0px) rgba(214,88,10,.62), 0 1px 0 #a8946b, 0 5px 14px rgba(35,16,4,.32); transition: box-shadow .6s; }
  /* the card toasts from the edges in as the pot heats up */
  #heat.l2 { --toast: 12px; } #heat.l3 { --toast: 20px; } #heat.l4 { --toast: 32px; } #heat.l5 { --toast: 48px; }
  #heat[hidden], body.building #heat, body.building #heat-pops, body.building #heat-say { display: none !important; }
  #heat svg { display: block; width: 94px; height: 72px; overflow: visible; }
  #heat .zone { opacity: .34; transition: opacity .3s; } #heat .zone.on { opacity: 1; }
  #heat .mid { min-width: 0; }
  #heat .name { font: 400 17px/1 var(--display); letter-spacing: .02em; color: var(--hc); white-space: nowrap; transform-origin: left center; transition: color .4s; }
  #heat .pot { font: 800 32px/.98 var(--label); font-variant-numeric: tabular-nums; letter-spacing: .005em; white-space: nowrap; transform-origin: left center; margin-top: 2px; }
  #heat .safe { font: 600 11px/1.1 var(--label); letter-spacing: .06em; color: #5a5242; white-space: nowrap; font-variant-numeric: tabular-nums; margin-top: 2px; }
  
  #heat button { position: relative; width: 74px; height: 62px; padding: 0; border: 2px solid var(--ink); border-radius: 8px; box-sizing: border-box; display: grid; align-content: center; justify-items: center; gap: 5px; cursor: pointer;
    color: var(--ink); background: linear-gradient(180deg, #ffd65e, #ffb52e); box-shadow: inset 0 2px 0 rgba(255,255,255,.65), 0 4px 0 var(--ink); transition: transform .08s, box-shadow .08s, filter .25s, opacity .25s; }
  #heat button .w { font: 400 21px/1 var(--display); letter-spacing: .03em; }
  #heat button .k { font: 700 11px/1 var(--label); letter-spacing: .08em; padding: 3px 8px; border-radius: 4px; background: var(--ink); color: #fff6e2; }
  #heat button:active, #heat button.hit { transform: translateY(3px); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 1px 0 var(--ink); }
  #heat button:disabled { background: var(--card-2); color: #857a62; border-color: #a89b7e; box-shadow: none; opacity: 1; cursor: default; } #heat button:disabled .k { background: #a89b7e; }
  #heat.l3 button:not(:disabled), #heat.l4 button:not(:disabled) { background: linear-gradient(180deg, #ff9a3f, #ff6a13); } #heat.l5 button:not(:disabled) { background: linear-gradient(180deg, #ec3a2c, #c4141c); color: #fff6e2; }
  #heat button:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
  #heat.l3 button:not(:disabled), #heat.l4 button:not(:disabled), #heat.l5 button:not(:disabled) { animation: heatThrob 1s ease-in-out infinite; }
  #heat.l5 button:not(:disabled) { animation-duration: .5s; }
  #heat.up { animation: heatUp .55s cubic-bezier(.2,1.5,.4,1); } #heat.up .name { animation: heatName .6s cubic-bezier(.2,1.6,.4,1); }
  #heat.bust { animation: heatShake .45s linear; } #heat.bust .pot { animation: heatBurn 1.1s ease-in forwards; color: #c4141c; }
  #heat.bank .safe { animation: heatSafe .7s .25s ease-out; } #heat.bank .pot { animation: heatDrop .45s ease-in; }
  #heat.add .pot { animation: heatAdd .18s ease-out; }
  @keyframes heatThrob { 50% { filter: brightness(1.18) saturate(1.1); } }
  @keyframes heatUp { 40% { box-shadow: 0 0 0 3px var(--hc), 0 0 46px var(--hc); } }
  @keyframes heatName { 0% { transform: scale(1); } 35% { transform: scale(1.5) rotate(-3deg); } 100% { transform: none; } }
  @keyframes heatAdd { 40% { transform: scale(1.09); } }
  @keyframes heatShake { 20% { margin-left: -9px; } 40% { margin-left: 8px; } 60% { margin-left: -5px; } 80% { margin-left: 3px; } }
  @keyframes heatBurn { 0% { transform: scale(1.12); } 25% { transform: none; filter: none; opacity: 1; } 100% { transform: translateY(24px) skewX(-10deg) scaleY(.55); filter: blur(3px) grayscale(1); opacity: 0; } }
  @keyframes heatDrop { 100% { transform: translateY(17px) scale(.36); color: #1c6b35; opacity: .5; } }
  @keyframes heatSafe { 25% { color: #1c6b35; transform: scale(1.12); } }
  #heat .safe { transform-origin: left center; }
  #heat-say { position: absolute; left: 0; top: 0; width: 324px; text-align: center; pointer-events: none !important; opacity: 0; transition: opacity .2s; z-index: 4; }
  #heat-say span { display: inline-block; padding: 5px 13px 6px; border-radius: 0 0 5px 5px; background: var(--ink); color: #fff6e2; font: 600 14px/1.15 var(--label); letter-spacing: .035em; font-variant-numeric: tabular-nums; }
  #heat-say span b { font: 400 16px/1 var(--display); margin-right: 7px; color: var(--hc, #ffc93c); }
  #heat-say.show { opacity: 1; }
  #heat-pops { position: absolute; inset: 0; overflow: hidden; pointer-events: none !important; z-index: 3; contain: strict; }
  .hpop { position: absolute; left: 0; top: 0; opacity: 0; will-change: transform, opacity; text-align: center; white-space: nowrap; color: #ffd25a; }
  .hpop b { display: block; font: 400 30px/1 var(--display); text-shadow: 0 2px 0 #5c1800, 0 0 3px #5c1800, 0 3px 12px rgba(0,0,0,.55); }
  .hpop i { display: block; font: 700 13px/1.1 var(--label); letter-spacing: .1em; color: #fff3dc; text-shadow: 0 1px 2px #2a0d00, 0 0 8px rgba(0,0,0,.8); }
  .hpop.lap b { font-size: 17px; color: #ffeccb; } .hpop.lap i { display: none; }
  .hpop.miss b { color: #ff6a4a; }
  .hpop.tight b { font-size: 38px; color: #ff8b2e; }
  @media (max-width: 480px) {
    #heat { width: 318px; height: 74px; grid-template-columns: 82px 1fr auto; column-gap: 7px; } #heat svg { width: 82px; height: 63px; }
    #heat .pot { font-size: 28px; } #heat button { width: 70px; height: 56px; } #heat-say { width: 318px; }
  }
  /* no keys on a touch screen: the word gets the whole button */
  @media (hover: none) { #heat button .k { display: none; } }
  @media (prefers-reduced-motion: reduce) { #heat, #heat * { animation: none !important; } }`;

  // the dial: six enamel zones over 200 degrees, a needle that hangs a little behind the truth
  const A0 = -100, SPAN = 200, R = 37, CX = 50, CY = 47;
  const pt = (a, r) => { const t = (a - 90) * Math.PI / 180; return (CX + r * Math.cos(t)).toFixed(2) + ' ' + (CY + r * Math.sin(t)).toFixed(2); };
  function dialSvg() {
    let z = '', ticks = '';
    for (let i = 0; i < 6; i++) {
      const a = A0 + SPAN * i / 6 + 1.6, b = A0 + SPAN * (i + 1) / 6 - 1.6;
      z += `<path class="zone" d="M${pt(a, 34)} A34 34 0 0 1 ${pt(b, 34)}" fill="none" stroke="${['#5f93b0', '#e0ac2b', '#f08c1a', '#f2600d', '#dd3311', '#b80f2c'][i]}" stroke-width="7"/>`;
    }
    for (let i = 0; i <= 12; i++) { const a = A0 + SPAN * i / 12; ticks += `<path d="M${pt(a, 28)} L${pt(a, i % 2 ? 26 : 23.5)}" stroke="#4a2a1c" stroke-width="${i % 2 ? 0.9 : 1.6}"/>`; }
    return `<svg viewBox="0 0 100 76" aria-hidden="true">
      <defs><radialGradient id="hd-face" cx=".4" cy=".25" r=".9"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#fbf3e0"/><stop offset="1" stop-color="#e6d3aa"/></radialGradient>
      <linearGradient id="hd-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbfbfb"/><stop offset=".45" stop-color="#8d8f96"/><stop offset=".55" stop-color="#5c5e66"/><stop offset="1" stop-color="#d5d7dc"/></linearGradient>
      <clipPath id="hd-clip"><rect x="0" y="0" width="100" height="65"/></clipPath></defs>
      <g clip-path="url(#hd-clip)"><circle cx="50" cy="47" r="45" fill="#14203f"/><circle cx="50" cy="47" r="43.6" fill="url(#hd-rim)"/><circle cx="50" cy="47" r="40.5" fill="url(#hd-face)"/></g>
      <path d="M9 65 H91" stroke="#14203f" stroke-width="3" stroke-linecap="round"/>
      ${z}${ticks}
      <g class="needle"><path d="M48.3 50 L49.4 15 L50.6 15 L51.7 50 Z" fill="#c4160c"/><path d="M48.6 47 L51.4 47 L51 57 L49 57 Z" fill="#8c0f08"/></g>
      <circle cx="50" cy="47" r="5.4" fill="#2b1a16"/><circle cx="48.7" cy="45.5" r="1.8" fill="#8a6a5c"/>
      <rect x="35" y="55" width="30" height="16" rx="8" fill="#14203f" stroke="#f7edd8" stroke-width="1.2"/>
      <text class="mult" x="50" y="67" text-anchor="middle" style="font:700 12.5px var(--label)" fill="#ffd873">x1</text>
    </svg>`;
  }

  const U = (HW.heatUI = {
    init(sim, root) {
      if (!HW.heat || !root || U.el) return;
      U.sim = sim;
      const st = document.createElement('style'); st.id = 'heat-css'; st.textContent = css; document.head.append(st);
      const el = (U.el = h('div')); el.id = 'heat'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Heat');
      const dial = h('div', 'dial'); dial.innerHTML = dialSvg();
      U.needle = dial.querySelector('.needle'); U.multEl = dial.querySelector('.mult'); U.zones = [...dial.querySelectorAll('.zone')];
      U.name = h('div', 'name', 'LUKEWARM'); U.potEl = h('div', 'pot', '0'); U.safe = h('div', 'safe');
      U.btn = h('button', '', h('span', 'w', 'BANK'), h('span', 'k', 'B'));
      U.btn.type = 'button'; U.btn.title = 'Bank the pot (B or Enter). A crash burns whatever is not banked.'; U.btn.disabled = true;
      U.btn.addEventListener('click', () => U.bank());
      el.append(dial, h('div', 'mid', U.name, U.potEl, U.safe), U.btn);
      U.say = h('div'); U.say.id = 'heat-say'; U.say.setAttribute('aria-live', 'polite');
      U.layer = h('div'); U.layer.id = 'heat-pops'; U.layer.setAttribute('aria-hidden', 'true');
      U.pops = [];
      for (let i = 0; i < NPOP; i++) { const b = h('b'), i2 = h('i'), p = h('div', 'hpop', b, i2); U.layer.append(p); U.pops.push({ el: p, b, i: i2, t: -1, pos: { x: 0, y: 0, z: 0 } }); }
      root.append(U.layer, U.say, el);
      Object.assign(U, { ang: A0, vel: 0, shown: 0, total: 0, last: {}, hold: 0, sayT: 0, placeT: 0, lapT: 0, told: false });
      U.v = new window.THREE.Vector3();

      const on = (t, f) => HW.bus.on(t, f);
      on('heatAdd', (e) => U.pop(e));
      on('heat', (e) => { if (e.level > e.prev && e.level > 0) { U.kick('up'); U.tell(HW.heat.LEVELS[e.level], SAY[e.level], 2.4, COL[e.level]); } });
      on('heatBust', (e) => { U.kick('bust', 1100); U.hold = 1.05; U.set('pot', U.potEl, '-' + fmt(e.lost)); U.tell('BURNT: -' + fmt(e.lost), e.level > 2 ? 'You had a button for that.' : 'Nobody saw.', 2.8, '#ff6a4a'); });
      on('heatBank', (e) => { U.kick('bank', 950); U.hold = 0.42; U.set('pot', U.potEl, fmt(e.points)); U.tell('BANKED ' + fmt(e.points), e.best ? 'Best on this set.' : 'Safe. Back to lukewarm.', 2.4, '#7dffb0'); });
      addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase(), a = document.activeElement;
        if ((k !== 'b' && k !== 'enter') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !U.open()) return;
        if (a && (/INPUT|SELECT|TEXTAREA/.test(a.tagName) || a.isContentEditable)) return;
        // Enter on a focused button belongs to that button
        if (k === 'enter' && a && a !== U.btn && a.closest && a.closest('button, a, [role="button"]')) return;
        if (U.bank()) e.preventDefault();
      });
      addEventListener('resize', () => { U.placeT = 0; });
      U.place();
    },

    // is the game itself on screen (not the title, the builder, the showroom or photo mode)?
    open() {
      return !((HW.title && HW.title.isOpen) || (HW.showroom && HW.showroom.active) || (HW.builderUI && HW.builderUI.panel) || (HW.photo && HW.photo.on));
    },

    bank() {
      if (!HW.heat.bank()) return false;
      U.btn.classList.add('hit'); setTimeout(() => U.btn.classList.remove('hit'), 140);
      return true;
    },

    set(key, el, v) { if (U.last[key] !== v) { U.last[key] = v; el.textContent = v; } },

    // restart a one-shot CSS animation; two frames apart, so no forced layout
    kick(cls, ms = 620) {
      const L = U.el.classList;
      if (cls === 'bust' || cls === 'bank') L.remove('up', 'add', 'bust', 'bank');
      L.add(cls);
      clearTimeout(U['k_' + cls]); U['k_' + cls] = setTimeout(() => L.remove(cls), ms);
    },

    tell(head, text, secs, col) {
      U.say.replaceChildren(h('span', '', h('b', '', head), text));
      U.say.style.setProperty('--hc', col || '#ffc93c');
      U.say.classList.add('show'); U.sayT = secs;
    },

    pop(e) {
      if (e.kind !== 'lap') U.kick('add', 190);
      if (!e.pos) return;
      const now = performance.now();
      // lap money arrives several times a second: show a trickle of it, small
      if (e.kind === 'lap') { if (now - U.lapT < 450) return; U.lapT = now; }
      let p = U.pops.find((q) => q.t < 0);
      if (!p) p = U.pops.reduce((a, b) => (b.t > a.t ? b : a));
      p.t = 0; p.pos.x = e.pos.x; p.pos.y = e.pos.y; p.pos.z = e.pos.z;
      p.life = e.kind === 'lap' ? 0.8 : 1.35;
      p.b.textContent = (e.points < 0 ? '-' : '+') + fmt(Math.abs(e.points)); p.i.textContent = e.label || '';
      p.el.className = 'hpop ' + (e.kind || '') + (/PAINT|BIG/.test(e.label || '') ? ' tight' : '');
    },

    // top centre if the brand and the camera bar leave room, else the first clear row below them
    place() {
      U.placeT = 1;
      const W = innerWidth, w = U.el.offsetWidth, hgt = U.el.offsetHeight;
      if (!w) return;
      const box = (id) => { const e = document.getElementById(id), r = e && e.getBoundingClientRect(); return r && r.width ? r : null; };
      const br = box('brand'), cb = box('cambar'), ga = box('garage');
      const lo = br ? br.right + 8 : 8, hi = cb ? cb.left - 8 : W - 8;
      let x = (W - w) / 2, y = 10;
      if (hi - lo >= w) x = Math.max(lo, Math.min(hi - w, x));
      else {
        const hits = (r) => r && r.left < x + w + 8 && r.right > x - 8;
        if (cb && hits(cb)) y = Math.max(y, cb.bottom + 8);
        if (br && hits(br)) y = Math.max(y, br.bottom + 8);
        // beside the garage rather than over it
        if (ga && W > 720 && hits(ga)) x = Math.max(8, ga.left - 10 - w);
      }
      const key = Math.round(x) + ',' + Math.round(y);
      if (key === U.last.place) return;
      U.last.place = key;
      U.el.style.transform = ''; U.el.style.left = Math.round(x) + 'px'; U.el.style.top = Math.round(y) + 'px';
      U.say.style.left = Math.round(x) + 'px'; U.say.style.top = Math.round(y + hgt) + 'px';
    },

    update(dt, sim) {
      if (!U.el) return;
      const H = HW.heat, L = U.last;
      const show = !!H.active;
      if (L.show !== show) { L.show = show; U.el.hidden = !show; U.placeT = 0; }
      if (show) {
        U.placeT -= dt; if (U.placeT <= 0) U.place();
        // the needle: a stiff, slightly underdamped spring, with a shiver near the top
        const want = A0 + SPAN * (H.level + H.value) / 6 + (H.level >= 4 ? Math.sin(sim.time * 47) * (H.level - 3) * 0.9 : 0);
        const d = Math.min(dt, 0.033);
        U.vel += ((want - U.ang) * 90 - U.vel * 11) * d; U.ang += U.vel * d;
        U.ang = Math.max(A0 - 4, Math.min(A0 + SPAN + 4, U.ang));
        const a = U.ang.toFixed(1);
        if (a !== L.ang) { L.ang = a; U.needle.setAttribute('transform', `rotate(${a} ${CX} ${CY})`); }
        if (L.level !== H.level) {
          if (L.level != null) U.el.classList.remove('l' + L.level);
          L.level = H.level; U.el.classList.add('l' + H.level);
          U.el.style.setProperty('--hc', INK[H.level]); U.name.textContent = H.LEVELS[H.level];
          U.zones.forEach((z, i) => z.classList.toggle('on', i <= H.level));
        }
        U.set('mult', U.multEl, 'x' + (H.mult % 1 ? H.mult.toFixed(1) : H.mult));
        if (U.hold > 0) { U.hold -= dt; if (U.hold <= 0) U.shown = 0; }
        else {
          U.shown += (H.pot - U.shown) * Math.min(1, dt * 11);
          if (Math.abs(H.pot - U.shown) < 1) U.shown = H.pot;
          U.set('pot', U.potEl, fmt(U.shown));
        }
        U.total += (H.banked - U.total) * Math.min(1, dt * 6);
        if (Math.abs(H.banked - U.total) < 1) U.total = H.banked;
        const s = H.banked ? 'SAFE ' + fmt(U.total) : H.best ? 'BEST ' + fmt(H.best) : 'NOT BANKED YET';
        U.set('safe', U.safe, s);
        if (L.can !== H.canBank) {
          L.can = H.canBank; U.btn.disabled = !H.canBank;
        }
        if (!U.told && H.pot > 250 && U.open()) { U.told = true; U.tell('BANK IT', 'or let it ride. A crash burns the lot.', 4.5); }
        if (U.sayT > 0) { U.sayT -= dt; if (U.sayT <= 0) U.say.classList.remove('show'); }
      }
      U.rise(dt);
    },

    // the pops: pinned to where they happened, rising in screen space
    rise(dt) {
      const cam = HW.render.camera, W = innerWidth, Ht = innerHeight;
      for (const p of U.pops) {
        if (p.t < 0) continue;
        p.t += dt;
        const u = p.t / p.life;
        U.v.set(p.pos.x, p.pos.y, p.pos.z).project(cam);
        if (u >= 1 || U.v.z > 1) { p.t = -1; p.el.style.opacity = '0'; continue; }
        const x = Math.max(70, Math.min(W - 70, (U.v.x + 1) / 2 * W)), y = Math.max(130, Math.min(Ht - 60, (1 - U.v.y) / 2 * Ht)) - 64 * (1 - (1 - u) * (1 - u));
        const k = u < 0.12 ? 0.5 + 5.4 * u : Math.max(1, 1.15 - (u - 0.12) * 1.4);
        p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${k.toFixed(2)})`;
        p.el.style.opacity = (u < 0.65 ? 1 : (1 - u) / 0.35).toFixed(2);
      }
    },
  });
})(window.HW);
