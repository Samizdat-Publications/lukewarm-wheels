// 73-title.js - the title screen and the first minute. The live set runs, bright, behind a logo
// drawn like a die-cast package badge; the track sets hang along the bottom as blister packs on
// a peg rail (mouse, touch, wheel, arrow keys), and one button plays the pack that is picked.
// Featured builder tracks are a second rack on the same rail. It opens on a bare link (no #s. or
// #t. token) and again with Escape or the menu button. Picking a set reloads with its token;
// picking the set already running just closes the screen. The coach at the bottom of the file
// shows three small cards, once, the first time somebody plays from here.
(function (HW) {
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue;
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== '') el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const store = (area, k, v) => { try { if (v === undefined) return window[area].getItem(k); window[area].setItem(k, v); } catch (e) { /* storage blocked */ } return null; };
  const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const phone = () => innerWidth <= 720;

  // one dry line and a card colour for each pack
  const PACK = {
    crissCross: ['Four lanes. One middle. No give way.', '#e8430f', '#ffb21c'],
    dropJump: ['Gravity is included. Landing is not.', '#1467c8', '#6fd0ff'],
    loopLeap: ['There is a hammer. Nobody has asked why.', '#7a2fc0', '#ff8ad0'],
    dragStrip: ['Four cars go down a hill. One wins.', '#0f8a5a', '#d6f04a'],
    kitchenGP: ['Dinner is at six. Clear the table by then.', '#c81f4b', '#ffd05a'],
  };
  const FEAT_LINE = {
    commute: 'Same loop every morning. Bring a coffee.', lanes: 'Left or right. Neither is quicker.', hammer: 'Timing helps. So does luck.',
    beltway: 'Four corners, eight boosters, no exits.', leap: 'The landing is over there somewhere.', tower: 'It is mostly down.',
  };
  const FEAT = [['#d9531a', '#ffc93c'], ['#1a6fb8', '#8fe0ff'], ['#8a3bb0', '#ffa0dc'], ['#17876b', '#e2f26a'], ['#bf2a50', '#ffcf6b'], ['#40509c', '#ffb067']];

  // the badge: a flame plaque with thickness, then two lines of lettering with their own
  const FLAME = 'M128 66C250 26 470 12 634 40C660 112 640 206 582 262C430 296 250 300 128 276C92 294 52 300 8 296C44 276 66 256 74 234C50 240 26 238 2 226C36 214 56 196 64 172C46 172 30 166 14 150C46 144 70 128 82 104C70 96 60 84 54 66C82 76 106 76 128 66Z';
  const solid = (n, dx, dy, mk) => Array.from({ length: n }, (_, i) => mk((n - i) * dx, (n - i) * dy)).join('');
  const word = (txt, x, y, size, len, fill, hi) => {
    const t = (a) => `<text x="${x}" y="${y}" font-size="${size}" textLength="${len}" lengthAdjust="spacingAndGlyphs" ${a}>${txt}</text>`;
    return solid(7, 1.1, 1.7, (dx, dy) => `<g transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})">${t('fill="#3a0d02" stroke="#3a0d02" stroke-width="13"')}</g>`)
      + t('fill="#4a1203" stroke="#4a1203" stroke-width="13"') + t(`fill="url(#${fill})"`) + t(`fill="url(#${hi})"`);
  };
  const LOGO = `<svg viewBox="-4 0 676 330" role="img" aria-label="Lukewarm Wheels">
    <defs>
      <linearGradient id="tl-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a2e"/><stop offset=".48" stop-color="#fb5c10"/><stop offset="1" stop-color="#cf2a08"/></linearGradient>
      <linearGradient id="tl-cream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffdf2"/><stop offset=".6" stop-color="#ffefc9"/><stop offset="1" stop-color="#f6cf8b"/></linearGradient>
      <linearGradient id="tl-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff08a"/><stop offset=".55" stop-color="#ffc62e"/><stop offset="1" stop-color="#ff9310"/></linearGradient>
      <linearGradient id="tl-hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".42" stop-color="#fff" stop-opacity=".12"/><stop offset=".43" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="tl-sheen" x1="0" y1="0" x2="1" y2=".25"><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".28"/><stop offset=".52" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <g class="plaque">
      ${solid(9, 1, 1.7, (x, y) => `<path d="${FLAME}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" fill="#5a1303" stroke="#5a1303" stroke-width="16" stroke-linejoin="round"/>`)}
      <path d="${FLAME}" fill="#fff1cf" stroke="#fff1cf" stroke-width="16" stroke-linejoin="round"/>
      <path d="${FLAME}" fill="url(#tl-body)" stroke="#8e1d04" stroke-width="4" stroke-linejoin="round"/>
      <path d="${FLAME}" fill="url(#tl-sheen)"/>
      <path d="M150 262C270 284 430 280 566 246" fill="none" stroke="#ffc93c" stroke-width="5" stroke-linecap="round" opacity=".9"/>
    </g>
    <g font-family="'Racing Sans One','Arial Black',Impact,sans-serif" stroke-linejoin="round" transform="translate(28 0) skewX(-7)">
      ${word('Lukewarm', 104, 158, 128, 510, 'tl-cream', 'tl-hi')}
      ${word('Wheels', 216, 246, 104, 350, 'tl-gold', 'tl-hi')}
    </g>
    <g transform="translate(116 222) rotate(-10)"><circle r="37" cx="2" cy="4" fill="#3a0d02"/><circle r="37" fill="#fff1cf"/><circle r="31" fill="#17306f"/>
      <text text-anchor="middle" y="-6" font-family="'Barlow Condensed',sans-serif" font-weight="700" font-size="12" letter-spacing="1.5" fill="#ffd66b">SCALE</text>
      <text text-anchor="middle" y="17" font-family="'Racing Sans One',sans-serif" font-size="25" fill="#fff6dd">1:64</text></g>
  </svg>`;

  const CSS = `
  #title { overflow: hidden; color: #fff6e2; user-select: none; -webkit-user-select: none; }
  #title .shade { position: absolute; inset: 0; background: linear-gradient(96deg, rgba(9,13,36,.88) 0%, rgba(9,13,36,.74) 24%, rgba(9,13,36,.5) 36%, rgba(9,13,36,0) 52%), linear-gradient(0deg, rgba(12,9,20,.84) 0%, rgba(12,9,20,.42) 26%, rgba(12,9,20,0) 44%); }
  #title .wrap { position: absolute; inset: 0; display: block; padding: 0; margin: 0; max-width: none; min-height: 0; }
  #title .head { position: absolute; left: clamp(20px, 3.6vw, 60px); top: clamp(14px, 4vh, 44px); width: min(39vw, 68vh, 640px); }
  #title .badge { margin: 0; line-height: 0; transform: rotate(-3deg); transform-origin: 20% 60%; filter: drop-shadow(0 16px 20px rgba(0,0,0,.45)); }
  #title .badge svg { width: 100%; height: auto; overflow: visible; }
  #title .pitch { margin: clamp(8px, 2vh, 20px) 0 0 6px; max-width: 26em; font: 600 clamp(15px, 1.35vw, 20px)/1.4 var(--body); color: #fff3d8; text-shadow: 0 1px 10px rgba(20,6,0,.8); }
  #title .cta { display: flex; align-items: center; gap: 18px; margin: clamp(12px, 2.4vh, 24px) 0 0 6px; flex-wrap: nowrap; }
  #title #title-go { position: relative; display: grid; gap: 4px; text-align: left; padding: 13px 58px 14px 22px; border: 0; border-radius: 12px; cursor: pointer; color: #2b0a00; background: linear-gradient(180deg, #ffe07a, #ffb91f 52%, #ff9410); box-shadow: inset 0 2px 0 rgba(255,255,255,.7), 0 6px 0 #9a3a04, 0 14px 26px rgba(0,0,0,.42); transform: skewX(-7deg); transition: transform .12s, box-shadow .12s, filter .15s; min-width: 238px; }
  #title #title-go > * { transform: skewX(7deg); }
  #title #title-go b { font: 400 30px/1 var(--display); letter-spacing: 0; text-transform: none; }
  #title #title-go small { font: 700 13px/1 var(--label); letter-spacing: .06em; text-transform: none; white-space: nowrap; }
  #title #title-go::after { content: ''; position: absolute; right: 22px; top: 50%; margin-top: -11px; border: 11px solid transparent; border-left: 18px solid #2b0a00; border-right: 0; }
  #title #title-go:hover { filter: brightness(1.06); }
  #title #title-go:active { transform: skewX(-7deg) translateY(4px); box-shadow: inset 0 2px 0 rgba(255,255,255,.7), 0 2px 0 #9a3a04, 0 6px 12px rgba(0,0,0,.4); }
  #title #title-go:focus-visible { outline: 3px solid #fff6e2; outline-offset: 4px; }
  /* small buttons are printed card, like the packs and the HUD */
  #title .txt { background: #fff6e2; border: 2px solid #17306f; border-radius: 6px; min-height: 40px; padding: 8px 13px; color: #2b0a00; font: 700 15px/1 var(--label); letter-spacing: .02em; text-transform: none; cursor: pointer; white-space: nowrap; box-shadow: 0 3px 0 #17306f, 0 8px 14px rgba(0,0,0,.35); transition: transform .12s, box-shadow .12s; }
  #title .txt:hover { color: #2b0a00; background: #ffe39a; }
  #title .txt:active { transform: translateY(2px); box-shadow: 0 1px 0 #17306f, 0 3px 6px rgba(0,0,0,.35); }
  #title .txt:focus-visible { outline: 3px solid #ffc93c; outline-offset: 3px; }
  #title .side { position: absolute; right: clamp(10px, 2.4vw, 36px); top: clamp(10px, 2.6vh, 26px); display: flex; gap: 10px; }
  #title .shelf { position: absolute; left: 0; right: 0; bottom: 0; }
  #title .shelfbar { display: flex; align-items: center; justify-content: space-between; padding: 0 clamp(16px, 3.6vw, 60px); margin-bottom: 2px; }
  #title .shelfbar h2 { margin: 0; font: 700 17px/1 var(--label); letter-spacing: .02em; color: #fff3d8; text-shadow: 0 1px 6px rgba(20,6,0,.9); }
  @media (min-width: 721px) { #title .shelfbar { justify-content: flex-end; } #title .shelfbar h2 { display: none; } /* a paper tag on a string over the rail */
    #title .shelfbar .txt { position: relative; z-index: 1; margin-bottom: 0; min-height: 38px; padding: 8px 16px 8px 32px; border-radius: 6px 6px 6px 18px; transform: rotate(-1.5deg); }
    #title .shelfbar .txt::before { content: ''; position: absolute; left: 12px; top: 50%; width: 9px; height: 9px; margin-top: -5px; border-radius: 50%; background: #241009; box-shadow: 0 0 0 2px #e8b04a; } }
  /* the rail: a steel bar the packs hang from, drawn behind the scroller */
  #title .shelf .bar { position: absolute; left: 0; right: 0; top: 52px; height: 10px; background: linear-gradient(180deg, #fbf3e2, #b9a992 38%, #6b5a49 72%, #3c2f26); box-shadow: 0 6px 10px rgba(0,0,0,.45); }
  #title .rack { position: relative; display: flex; gap: clamp(12px, 1.5vw, 24px); align-items: flex-start; overflow-x: auto; overflow-y: hidden; scrollbar-width: none; padding: 4px clamp(16px, 3.6vw, 60px) 28px; scroll-snap-type: x proximity; touch-action: pan-x; }
  #title .rack::-webkit-scrollbar { display: none; }
  #title .pack { --a: #e8430f; --b: #ffb21c; position: relative; flex: 1 0 196px; max-width: 262px; height: clamp(206px, 32vh, 268px); margin-top: 18px; padding: 0; border: 0; border-radius: 10px; cursor: pointer; text-align: left; letter-spacing: 0; text-transform: none; scroll-snap-align: center; color: #2a0d03; display: flex; flex-direction: column; background: #fff3d6; box-shadow: 0 10px 18px rgba(0,0,0,.4); transform-origin: 50% 8px; transform: rotate(var(--tilt, 0deg)); transition: transform .28s cubic-bezier(.3,1.5,.5,1), box-shadow .2s; }
  #title .pack:hover { background: #fff3d6; }
  #title .pack.sel { transform: translateY(-7px) scale(1.035); box-shadow: 0 0 0 4px #ffc93c, 0 22px 34px rgba(0,0,0,.5); z-index: 2; }
  #title .pack:focus-visible { outline: 3px solid #fff; outline-offset: 6px; }
  #title .pack .top { position: relative; flex: none; height: 40px; border-radius: 10px 10px 0 0; background: radial-gradient(120% 200% at 0 100%, var(--b) 0 22%, transparent 23%), radial-gradient(90% 180% at 24% 112%, var(--b) 0 20%, transparent 21%), linear-gradient(180deg, color-mix(in srgb, var(--a) 82%, #fff), var(--a)); }
  /* the euro hole, with the peg through it */
  #title .pack .top::before { content: ''; position: absolute; left: 50%; top: 8px; width: 38px; height: 11px; margin-left: -19px; border-radius: 6px; background: #241009; box-shadow: inset 0 2px 3px #000, 0 1px 0 rgba(255,255,255,.4); }
  #title .pack .top::after { content: ''; position: absolute; left: 50%; top: -9px; width: 9px; height: 25px; margin-left: -4px; border-radius: 3px 3px 5px 5px; background: linear-gradient(90deg, #8d7d6c, #fffaf0 42%, #6e5d4c); box-shadow: 0 2px 3px rgba(0,0,0,.45); }
  #title .pack .mini { position: absolute; right: 9px; bottom: 5px; font: 400 11px/.86 var(--display); color: #fff6e2; transform: skewX(-7deg); text-align: right; }
  /* the blister: a moulded lip, then the picture under clear plastic */
  #title .pack .art { position: relative; flex: 1 1 0; min-height: 0; aspect-ratio: auto; margin: 8px 9px 0; border-radius: 12px; overflow: hidden; background: linear-gradient(135deg, var(--b), var(--a)); border: 3px solid rgba(255,255,255,.95); box-shadow: 0 0 0 1px rgba(80,30,8,.25), 0 4px 8px rgba(70,25,5,.38); }
  #title .pack .art img { width: 100%; height: 100%; object-fit: cover; display: block; filter: saturate(1.1) brightness(1.1); }
  #title .pack .art::after { content: ''; position: absolute; inset: 0; border-radius: 9px; background: linear-gradient(112deg, rgba(255,255,255,.2) 0 7%, rgba(255,255,255,.05) 20%, transparent 21% 72%, rgba(255,255,255,.1) 73% 78%, transparent 79%); box-shadow: inset 0 3px 5px rgba(255,255,255,.75), inset 0 -7px 10px rgba(50,15,0,.3); }
  #title .pack .art .ph { display: grid; place-items: center; height: 100%; font: 400 40px var(--display); color: #fff3d6; }
  #title .pack .nm { flex: none; padding: 9px 10px 0 11px; font: 400 19px/1 var(--display); color: #35100a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  #title .pack .tg { flex: none; min-height: 30px; padding: 4px 10px 9px 11px; font: 600 13px/1.16 var(--label); letter-spacing: 0; color: #6d3f28; }
  #title .pack .best { position: absolute; right: -7px; top: 48px; z-index: 1; padding: 6px 10px 5px; border-radius: 4px; background: #ffd22e; color: #35100a; font: 700 12px/1 var(--label); transform: rotate(5deg); box-shadow: 0 3px 5px rgba(0,0,0,.35); }
  #title .pack .best b { font: 400 16px/1 var(--display); }
  #title .fine { position: absolute; left: 0; right: 0; bottom: calc(5px + env(safe-area-inset-bottom, 0px)); margin: 0; max-width: none; text-align: center; font: 500 12px/1.2 var(--body); color: rgba(255,243,216,.82); }
  @media (prefers-reduced-motion: no-preference) {
    #title.in .badge { animation: tl-stamp .6s cubic-bezier(.2,1.3,.4,1) both; }
    #title.in .pack { animation: tl-hang .7s cubic-bezier(.3,1.3,.5,1) backwards; animation-delay: calc(var(--i) * 60ms + 120ms); }
    @keyframes tl-stamp { from { transform: rotate(-9deg) scale(1.22); opacity: 0; } }
    @keyframes tl-hang { from { transform: translateY(60%) rotate(5deg); opacity: 0; } }
  }
  @media (prefers-reduced-motion: reduce) { #title * { transition: none !important; } }
  @media (max-width: 720px) {
    #title .shade { background: linear-gradient(180deg, rgba(24,9,3,.5) 0%, rgba(24,9,3,.1) 30%, rgba(24,9,3,0) 44%, rgba(20,8,3,.35) 58%, rgba(20,8,3,.9) 100%); }
    #title .head { position: static; width: auto; }
    #title .badge { position: absolute; left: 14px; right: 14px; top: calc(58px + env(safe-area-inset-top, 0px)); width: auto; }
    #title .pitch, #title .side .opt { display: none; }
    #title .fine { display: block; }
    #title .side { background: none; padding: 0; left: 6px; right: 6px; top: calc(6px + env(safe-area-inset-top, 0px)); justify-content: space-between; }
    #title .side .txt { min-height: 44px; }
    #title .shelf { bottom: calc(112px + env(safe-area-inset-bottom, 0px)); }
    #title .cta { position: absolute; left: 20px; right: 20px; bottom: calc(34px + env(safe-area-inset-bottom, 0px)); margin: 0; z-index: 3; }
    #title .cta .txt { display: none; }
    #title #title-go { width: 100%; }
    #title .rack { gap: 16px; padding: 4px calc(50vw - 105px) 14px; scroll-snap-type: x mandatory; }
    #title .pack { flex: 0 0 210px; height: 236px; }
    #title .pack:not(.sel) { filter: brightness(.82); }
  }
  @media (max-height: 560px) {
    #title .pitch, #title .fine { display: none; }
    #title .pack { height: 158px; } #title .pack .tg { display: none; } #title .pack .nm { padding-bottom: 9px; }
    #title .head { width: min(36vw, 62vh); }
  }
  #coach { position: absolute; z-index: 12; width: max-content; max-width: min(270px, calc(100vw - 24px)); display: flex; align-items: center; gap: 10px; padding: 10px 6px 10px 12px; border-radius: 10px; background: #fff3d6; color: #35100a; box-shadow: 0 10px 24px rgba(0,0,0,.45), inset 0 -4px 0 #ffb21c; font: 700 17px/1.15 var(--label); transition: opacity .2s; }
  #coach::after { content: ''; position: absolute; left: var(--px, 50%); margin-left: -9px; border: 9px solid transparent; }
  #coach.above::after { top: 100%; border-top-color: #ffb21c; border-bottom: 0; }
  #coach.below::after { bottom: 100%; border-bottom-color: #fff3d6; border-top: 0; }
  #coach.free::after { display: none; }
  #coach kbd { flex: none; min-width: 18px; padding: 6px 8px; text-align: center; border-radius: 6px; background: #35100a; color: #ffd24d; font: 400 18px/1 var(--display); box-shadow: 0 3px 0 #a5562c; }
  #coach button { flex: none; width: 36px; height: 36px; padding: 0; border: 0; background: none; color: #8a5a40; font: 700 20px/1 var(--label); }
  #coach button:hover { color: #35100a; }`;

  const T = (HW.title = {
    isOpen: false,
    init(sim) {
      T.sim = sim;
      document.head.append(h('style', { id: 'title-css', text: CSS }));
      const set = sim.layout.set;
      const cur = (T.cur = set.custom ? 't.' + set.code : 's.' + set.id);
      const sets = Object.values(HW.sets).filter((s) => s && s.id && !s.custom && s.id !== '__test');
      const feats = (HW.builderCodec && HW.builderCodec.FEATURED) || [];
      T.racks = {
        sets: sets.map((s) => { const p = PACK[s.id] || [s.tag || '', '#e8430f', '#ffb21c']; return { tok: 's.' + s.id, id: s.id, name: s.name, line: p[0], a: p[1], b: p[2], thumb: s.id }; }),
        feats: feats.map((f, i) => ({ tok: 't.' + f.code, id: f.id, name: f.name, line: FEAT_LINE[f.id] || f.tag, a: FEAT[i % 6][0], b: FEAT[i % 6][1], thumb: 'f-' + f.id })),
      };
      // a shared track is nobody's stock pack, so it hangs first on the sets rail
      if (set.custom) {
        const f = T.racks.feats.find((x) => x.tok === cur);
        T.racks.sets.unshift(f || { tok: cur, id: 'custom', name: set.name, line: 'Built by hand. Possibly yours.', a: '#40509c', b: '#ffb067', thumb: '' });
      }

      T.goName = h('small');
      T.rack = h('div', { class: 'rack', role: 'group', 'aria-label': 'Track sets' });
      T.shelfName = h('h2');
      T.swap = h('button', { class: 'txt', onclick: () => T.show(T.which === 'sets' ? 'feats' : 'sets') });
      T.trophyLine = h('button', { class: 'txt opt', onclick: () => { T.close(); if (HW.trophies && HW.trophies.toggle) HW.trophies.toggle(); } });
      T.el = h('div', { id: 'title', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Lukewarm Wheels' },
        h('div', { class: 'shade' }),
        h('div', { class: 'wrap' },
          h('div', { class: 'head' },
            h('h1', { class: 'badge', html: LOGO }),
            h('p', { class: 'pitch', text: 'Orange plastic track, taken far too seriously. Every crash is simulated, and most are your fault.' }),
            h('div', { class: 'cta' },
              h('button', { id: 'title-go', onclick: () => T.go(T.pick) }, h('b', { text: 'Play' }), T.goName),
              h('button', { class: 'txt', onclick: () => { T.close(); HW.ui.toggleHelp(true); } }, 'How it works'))),
          h('div', { class: 'side' }, T.trophyLine,
            h('button', { class: 'txt', onclick: () => { T.close(); HW.showroom.open(); } }, 'Showroom'),
            h('button', { class: 'txt', onclick: () => { T.close(); HW.builderUI.open(); } }, 'Track Builder')),
          h('p', { class: 'fine', text: 'A parody. Not affiliated with any toy company.' }),
          h('div', { class: 'shelf' }, h('div', { class: 'shelfbar' }, T.shelfName, T.swap), h('div', { class: 'bar' }), T.rack)));
      T.el.hidden = true;
      T.show('sets');
      document.body.append(T.el);

      // a wheel over the rail pages it sideways; on a phone the pack in the middle is the pick
      T.rack.addEventListener('wheel', (e) => {
        const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX, now = performance.now();
        e.preventDefault();
        if (Math.abs(d) < 4 || now - (T.wheelT || 0) < 170) return;
        T.wheelT = now; T.step(d > 0 ? 1 : -1);
      }, { passive: false });
      let settle = 0;
      T.rack.addEventListener('scroll', () => {
        clearTimeout(settle);
        settle = setTimeout(() => {
          if (!T.isOpen || !phone()) return;
          const mid = innerWidth / 2;
          let best = 0, bd = 1e9;
          T.packs.forEach((p, i) => { const r = p.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
          T.select(best, true);
        }, 90);
      }, { passive: true });
      addEventListener('resize', () => { if (T.isOpen) { T.frame(1); T.reveal(); } });
      addEventListener('keydown', (e) => {
        if (!T.isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
        const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1, PageUp: -1, PageDown: 1 }[e.key];
        if (e.key === 'Escape') { if (T.which === 'feats') T.show('sets'); else T.close(); }
        else if (step) T.step(step);
        else if (e.key === 'Home') T.select(0);
        else if (e.key === 'End') T.select(T.packs.length - 1);
        else {
          // Enter works from anywhere; on a focused button the browser's own click does it. The
          // bank key must not reach the game from here.
          const onBtn = document.activeElement && document.activeElement.tagName === 'BUTTON';
          if (e.key === 'Enter' && !onBtn) { e.preventDefault(); T.go(T.pick); }
          if (e.key === 'Enter' || e.key === 'b' || e.key === 'B') e.stopImmediatePropagation();
          return;
        }
        e.preventDefault(); e.stopImmediatePropagation();
      }, true);
      // a bare link opens on the title screen; a set or track token goes straight in
      if (!HW.main.bootToken) T.open();
      else if (store('sessionStorage', 'hw.fromTitle')) {
        try { sessionStorage.removeItem('hw.fromTitle'); } catch (e) { /* blocked */ }
        coach.start();
      }
    },

    // best banked pot for a set. The heat module keeps one per set in storage, and is not awake
    // yet when the title first opens, so storage is read first.
    bestFor(id) {
      const kept = +store('localStorage', 'hw.heat.' + id) || 0;
      const live = HW.heat && T.sim.layout.set.id === id && typeof HW.heat.best === 'number' ? HW.heat.best : 0;
      return Math.max(kept, live);
    },
    go(i) {
      const it = T.items[i];
      if (!it || it.tok === T.cur) { T.close(); return; }
      store('sessionStorage', 'hw.fromTitle', '1');
      location.hash = it.tok; location.reload();
    },
    // hang one rack of packs on the rail: the sets, or the featured builder tracks
    show(which) {
      T.which = which;
      T.items = T.racks[which];
      T.shelfName.textContent = which === 'sets' ? 'Pick a set' : 'Built from stock pieces';
      T.rack.setAttribute('aria-label', T.shelfName.textContent);
      T.swap.textContent = which === 'sets' ? 'Featured tracks' : 'Back to the sets';
      T.packs = T.items.map((it, i) => {
        const src = HW.thumbs && HW.thumbs[it.thumb], best = Math.round(T.bestFor(it.id));
        const el = h('button', { class: 'pack', 'aria-label': 'Play ' + it.name + '. ' + it.line,
          style: `--a:${it.a};--b:${it.b};--i:${i};--tilt:${[-0.8, 0.5, -0.3, 0.9, -0.6, 0.4][i % 6]}deg`,
          // a mouse picks by hovering and plays with one click; a finger picks first, then plays
          onpointerenter: (e) => { if (e.pointerType === 'mouse') T.select(i, true); },
          onfocus: () => { if (el.matches(':focus-visible')) T.select(i); },
          onclick: () => { if (T.pick === i) T.go(i); else T.select(i); } },
          h('span', { class: 'top' }, h('span', { class: 'mini', html: 'Lukewarm<br>Wheels' })),
          best > 0 ? h('span', { class: 'best' }, 'Best ', h('b', { text: best.toLocaleString('en-US') })) : '',
          h('span', { class: 'art' }, src ? h('img', { src, alt: '', decoding: 'async', draggable: 'false' }) : h('span', { class: 'ph', text: it.name[0] })),
          h('span', { class: 'nm', text: it.name }), h('span', { class: 'tg', text: it.line }));
        return el;
      });
      T.rack.replaceChildren(...T.packs);
      T.pick = -1;
      T.select(Math.max(0, T.items.findIndex((x) => x.tok === T.cur)));
    },
    step(d) { T.select(HW.math.clamp(T.pick + d, 0, T.packs.length - 1)); },
    select(i, quiet) {
      if (i !== T.pick) {
        if (T.packs[T.pick]) T.packs[T.pick].classList.remove('sel');
        T.pick = i;
        T.packs[i].classList.add('sel');
        T.goName.textContent = T.items[i].name;
      }
      if (!quiet) T.reveal();
    },
    reveal() {
      const p = T.packs[T.pick];
      if (!p || !T.isOpen) return;
      T.rack.scrollTo({ left: p.offsetLeft + p.offsetWidth / 2 - T.rack.clientWidth / 2, behavior: still() || !T.shown ? 'auto' : 'smooth' });
    },

    // the picture behind: a low, slow turntable, with the lens shifted so the set sits clear of
    // the logo and the rail. k: 1 = fully shifted, 0 = the game's own framing.
    frame(k) {
      const cam = HW.cam.camera;
      if (!cam || !cam.setViewOffset) return;
      if (!(k > 0)) { if (cam.view) cam.clearViewOffset(); return; }
      const W = innerWidth, H = innerHeight;
      const sx = phone() ? 0 : -0.2, sy = 0.125;
      cam.setViewOffset(W, H, sx * W * k, sy * H * k, W, H);
    },
    pose() {
      const C = HW.cam, v = C.view || {}, o = v.orbit || [0, 6, 4], c = v.camera || [-18, 78, 112];
      const dx = c[0] - o[0], dy = c[1] - o[1], dz = c[2] - o[2];
      const flat = Math.hypot(dx, dz) || 1, d = Math.hypot(dx, dy, dz) * (phone() ? 1.1 : 1.03), el = 0.4;
      C.blend = null;
      C.camera.position.set(o[0] + dx / flat * d * Math.cos(el), o[1] + d * Math.sin(el), o[2] + dz / flat * d * Math.cos(el));
      C.controls.target.set(o[0], o[1], o[2]);
      C.controls.autoRotate = !still();
      C.controls.update();
    },

    open() {
      if (T.isOpen || !T.el || HW.showroom.active || (HW.builderUI && HW.builderUI.panel)) return;
      T.isOpen = true;
      coach.stop();
      T.el.hidden = false;
      document.body.classList.add('titled');
      if (HW.trophies) { const c = HW.trophies.count(); T.trophyLine.textContent = c.got + ' of ' + c.all + ' trophies'; }
      const C = HW.cam;
      T.camBefore = C.mode;
      T.poseBefore = C.mode === 'orbit' ? { p: C.camera.position.clone(), t: C.controls.target.clone(), spin: C.controls.autoRotate } : null;
      if (C.mode !== 'orbit') C.setMode('orbit');
      T.pose(); T.frame(1);
      T.shown = false; T.show('sets'); T.reveal(); T.shown = true;
      T.el.classList.add('in');
      clearTimeout(T.inT); T.inT = setTimeout(() => T.el.classList.remove('in'), 1500);
      setTimeout(() => { const b = document.getElementById('title-go'); if (b && T.isOpen) b.focus({ preventScroll: true }); }, 30);
    },
    close() {
      if (!T.isOpen) return;
      T.isOpen = false;
      T.el.hidden = true;
      document.body.classList.remove('titled');
      HW.ui.firstGesture();
      const C = HW.cam;
      // glide from the title's framing to the one the player had
      if (T.camBefore && T.camBefore !== 'orbit') HW.ui.setCam(T.camBefore);
      else if (T.poseBefore) { C.startBlend(); C.camera.position.copy(T.poseBefore.p); C.controls.target.copy(T.poseBefore.t); C.controls.autoRotate = T.poseBefore.spin; C.controls.update(); }
      if (still()) T.frame(0);
      else {
        const t0 = performance.now();
        const ease = () => { if (T.isOpen) return; const k = 1 - (performance.now() - t0) / 600; T.frame(k > 0 ? k * k * (3 - 2 * k) : 0); if (k > 0) requestAnimationFrame(ease); };
        requestAnimationFrame(ease);
        setTimeout(() => { if (!T.isOpen) T.frame(0); }, 750);   // even if frames are throttled
      }
      const st = document.getElementById('stage'); if (st) st.focus();
      coach.start();
    },
    toggle() { if (T.isOpen) T.close(); else T.open(); },
  });

  // ---------------------------------------------------------------- the coach
  // Three cards, one at a time, each beside the thing it talks about. A card goes when the player
  // does what it says, or after a while; a step already done is never shown.
  const see = (sel) => { for (const s of sel) for (const e of document.querySelectorAll(s)) { const r = e.getBoundingClientRect(); if (r.width > 4 && r.height > 4) return r; } return null; };
  const STEPS = [
    { key: 'A', tap: 'Tap', text: 'adds a car', touch: 'Add car puts one more on the track', at: ['#btn-add'], secs: 14 },
    { text: 'Near misses heat the pot', at: ['#heat'], secs: 16 },
    { key: 'B', text: 'banks it before the crash', touch: 'Bank it before the crash', at: ['#heat button', '#heat'], secs: 16 },
  ];
  const coach = (T.coach = {
    i: -1, done: [false, false, false], el: null, wired: false,
    start() {
      if (coach.i >= 0 || store('localStorage', 'hw.coached') || !document.getElementById('btn-add')) return;
      if (!coach.wired) {
        coach.wired = true;
        // the set drops its own first cars, so "dropped" only counts after the player asked for one
        let asked = -1e9;
        const ask = (e) => { if (e.type === 'keydown' ? /^[al]$/i.test(e.key) : e.target.closest && e.target.closest('#btn-add, #btn-lineup, .carrow button')) asked = performance.now(); };
        addEventListener('keydown', ask, true); addEventListener('click', ask, true);
        HW.bus.on('dropped', () => { if (performance.now() - asked < 6000) coach.did(0); });
        HW.bus.on('nearMiss', () => coach.did(1));
        HW.bus.on('heatBank', () => coach.did(2));
      }
      coach.i = 0;
      clearTimeout(coach.t); coach.t = setTimeout(coach.show, 1600);
    },
    did(k) {
      coach.done[k] = true;
      if (coach.i === k && coach.el) coach.next();
    },
    next() { coach.hide(); coach.i++; clearTimeout(coach.t); coach.t = setTimeout(coach.show, 500); },
    show() {
      while (coach.i < STEPS.length && coach.done[coach.i]) coach.i++;
      const s = STEPS[coach.i];
      if (!s) { coach.finish(); return; }
      const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
      coach.el = h('div', { id: 'coach', role: 'status' }, s.key && !touch ? h('kbd', { text: s.key }) : '', h('span', { text: touch && s.touch ? s.touch : s.text }),
        h('button', { 'aria-label': 'Dismiss tips', onclick: () => coach.finish() }, '×'));
      document.getElementById('ui').append(coach.el);
      coach.place();
      coach.tick = setInterval(coach.place, 400);
      clearTimeout(coach.t); coach.t = setTimeout(coach.next, s.secs * 1000);
    },
    place() {
      const el = coach.el, s = STEPS[coach.i];
      if (!el || !s) return;
      const r = see(s.at), w = el.offsetWidth, hh = el.offsetHeight, gap = 14;
      let x, y, cls = 'free', px = 0;
      if (!r) { x = (innerWidth - w) / 2; y = innerHeight * 0.24; }
      else {
        const cx = r.left + r.width / 2;
        x = Math.max(12, Math.min(innerWidth - w - 12, cx - w / 2)); px = Math.max(16, Math.min(w - 16, cx - x));
        const say = r.top < innerHeight * 0.4 && (see(['#heat-say']) || see(['#heat']));   // clear of the gauge and its caption
        if (r.top > innerHeight * 0.4) { y = r.top - hh - gap; cls = 'above'; } else { y = Math.max(r.bottom, say && s !== STEPS[0] ? say.bottom : 0) + gap; cls = 'below'; }
      }
      const key = [x | 0, y | 0, cls, px | 0].join();
      if (key === coach.key) return;
      coach.key = key;
      el.className = cls; el.style.left = (x | 0) + 'px'; el.style.top = (y | 0) + 'px'; el.style.setProperty('--px', (px | 0) + 'px');
    },
    hide() { clearInterval(coach.tick); clearTimeout(coach.t); if (coach.el) coach.el.remove(); coach.el = null; coach.key = ''; },
    stop() { coach.hide(); coach.i = -1; },
    finish() { coach.hide(); coach.i = STEPS.length; store('localStorage', 'hw.coached', '1'); },
  });
})(window.HW);
