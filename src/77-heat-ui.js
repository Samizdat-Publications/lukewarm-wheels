// 77-heat-ui.js - the oven dial: what HW.heat (48-heat.js) knows, at a glance. A cream enamel
// thermostat with a needle, the level's name, the unbanked pot, the multiplier and a fat BANK
// button (B or Enter). It is the loudest thing in the HUD; during a heat the clock hangs from it
// as a stub (78-run-ui.js, which sets U.deck to the stub's height). Points pop up beside where
// they were earned, as little printed stickers: never on top of the car that earned them.
//
// All its CSS is injected here. It lives inside #ui, so the title and photo mode hide it with
// the rest. The DOM is only written when a value changes, and layout is only measured on
// resize, on a new set of buttons, or once a second at most.
(function (HW) {
  const h = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids); return el; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  // the same six, dark enough to read on cream card
  const INK = ['#33698a', '#8a5c00', '#a84a00', '#c23a00', '#c4141c', '#a3001e'];
  const SAY = ['', 'Like a car seat in May.', 'Butter would soften. Eventually.', 'A grown-up has looked up.', 'That smell is the carpet.', 'The grown-up is now standing.'];
  const SAFE = ['Banked at room temperature.', 'Safe. Sensible, even.', 'Safe. Back to lukewarm.', 'Safe. That took nerve.', 'Safe. The curtains survived.', 'Safe. Nobody will believe you.'];
  const LOST = ['Nobody saw.', 'Nobody saw.', 'It was only toasty.', 'You had a button for that.', 'The button was right there.', 'We will not speak of this one.'];
  const NPOP = 12, SIDE = [0, 104, -104, 208, -208, 128, -128];

  const css = `
  #heat { --hc: #33698a; position: absolute; left: 0; top: 0; width: 340px; height: 82px; box-sizing: border-box; padding: 0 9px 0 6px; z-index: 4;
    display: grid; grid-template-columns: 94px 1fr auto; column-gap: 7px; align-items: center; contain: layout style; user-select: none;
    border-radius: 7px; color: var(--ink);
    background: var(--card);
    box-shadow: inset 0 0 0 3px var(--card), inset 0 0 0 4px rgba(20,32,63,.28), inset 0 0 var(--toast, 0px) rgba(214,88,10,.62), 0 1px 0 #a8946b, 0 5px 14px rgba(35,16,4,.32); transition: box-shadow .6s; }
  /* the card toasts from the edges in as the pot heats up */
  #heat.l2 { --toast: 12px; } #heat.l3 { --toast: 20px; } #heat.l4 { --toast: 32px; } #heat.l5 { --toast: 48px; }
  /* LUKEWARM is a little let down; SCORCHING chars at the edges; BOILING is off the hob */
  #heat.l0 { filter: saturate(.7); } #heat.l0 .name { transform: rotate(1.8deg) translateY(1px); }
  #heat.l4 { background: radial-gradient(75% 105% at 50% 46%, transparent 60%, rgba(150,62,8,.5) 82%, rgba(44,16,5,.92) 104%), #f8dfae; }
  #heat.l5 { color: #fff6e2; background: radial-gradient(circle, rgba(110,0,18,.6) 29%, transparent 33%) 0 0/7px 7px, linear-gradient(180deg, #ff6a13, #d8191c 58%, #a3001e);
    box-shadow: inset 0 0 0 3px var(--ink), inset 0 0 0 5px #ffd65e, 0 1px 0 #5c0010, 0 5px 18px rgba(190,20,10,.6); animation: heatLid .34s linear infinite; }
  #heat.l5 .name { text-shadow: 0 2px 0 #5c0010; } #heat.l5 .pot { text-shadow: 0 2px 0 #5c0010; } #heat.l5 .safe { color: #ffe1ae; }
  #heat .over { position: absolute; left: 10px; right: 10px; top: calc(100% - 3px); height: 17px; display: none; pointer-events: none; }
  #heat svg.drip { width: 100%; height: 17px; } #heat .drip path { transform-origin: 50% 0; animation: heatDrip 1.5s ease-in-out infinite alternate; } #heat .drip path:nth-child(2) { animation-duration: 1.05s; }
  #heat.l5 .over { display: block; }
  #heat .puff { position: absolute; width: 34px; height: 25px; opacity: 0; display: none; pointer-events: none; --dx: -30px; } #heat svg.cloud { width: 34px; height: 25px; }
  #heat .puff.r { --dx: 30px; } #heat.l5 .puff, #heat.l4 .puff.s { display: block; animation: heatPuff 1.35s ease-out infinite; } #heat.l4 .puff { animation-duration: 2.1s !important; }
  :is(#heat, #heat-say, #run) { scale: var(--ui-z, 1); transform-origin: 0 0; }
  #heat[hidden], body.building #heat, body.building #heat-pops, body.building #heat-say { display: none !important; }
  #heat svg { display: block; width: 94px; height: 72px; overflow: visible; }
  #heat .zone { opacity: .34; transition: opacity .3s; } #heat .zone.on { opacity: 1; }
  #heat .mid { min-width: 0; }
  #heat .name { font: 400 17px/1 var(--display); letter-spacing: .02em; color: var(--hc); white-space: nowrap; transform-origin: left center; }
  #heat .pot { font: 800 32px/.98 var(--label); font-variant-numeric: tabular-nums; letter-spacing: .005em; white-space: nowrap; transform-origin: left center; margin-top: 2px; }
  #heat .safe { font: 600 13px/1.1 var(--label); letter-spacing: .03em; color: #5a5242; white-space: nowrap; font-variant-numeric: tabular-nums; margin-top: 2px; }
  #heat button { position: relative; width: 78px; height: 62px; padding: 0; border: 2px solid var(--ink); border-radius: 8px; box-sizing: border-box; display: grid; align-content: center; justify-items: center; gap: 5px; cursor: pointer;
    color: var(--ink); background: linear-gradient(180deg, #ffd65e, #ffb52e); box-shadow: inset 0 2px 0 rgba(255,255,255,.65), 0 4px 0 var(--ink); transition: transform .08s, box-shadow .08s, filter .25s, opacity .25s; }
  #heat button .w { font: 400 21px/1 var(--display); letter-spacing: .03em; }
  #heat button .k { font: 700 12px/1 var(--label); letter-spacing: .08em; padding: 3px 8px; border-radius: 4px; background: var(--ink); color: #fff6e2; }
  #heat button:active, #heat button.hit { transform: translateY(3px); box-shadow: inset 0 2px 0 rgba(255,255,255,.5), 0 1px 0 var(--ink); }
  #heat button:disabled { background: var(--card-2); color: #6d6350; border-color: #a89b7e; box-shadow: none; opacity: 1; cursor: default; } #heat button .f { display: none; font: 700 13px/1 var(--label); letter-spacing: .03em; padding: 2px 0 1px; } #heat button:disabled .f { display: block; } #heat button:disabled .k { display: none; }
  #heat.l3 button:not(:disabled), #heat.l4 button:not(:disabled) { background: linear-gradient(180deg, #ff9a3f, #ff6a13); } #heat.l5 button:not(:disabled) { background: linear-gradient(180deg, #ec3a2c, #c4141c); color: #fff6e2; }
  #heat button:focus-visible { outline: 3px solid var(--blue); outline-offset: 2px; }
  #heat.l3 button:not(:disabled), #heat.l4 button:not(:disabled), #heat.l5 button:not(:disabled) { animation: heatThrob 1s ease-in-out infinite; }
  #heat.l5 button:not(:disabled) { animation-duration: .5s; }
  #heat.up { animation: heatUp .55s cubic-bezier(.2,1.5,.4,1); } #heat.up .name { animation: heatName .6s cubic-bezier(.2,1.6,.4,1); }
  #heat.bank { animation: heatGlow .9s ease-out; } #heat.bank :is(.name, .safe) { color: #1c6b35; } #heat.lose .pot { animation: heatLose .4s linear; color: #c4141c; }
  #heat.bank .strip b { animation: heatSafe .7s .25s ease-out; } #heat.bank .pot { animation: heatDrop .45s ease-in; }
  /* burnt: the whole card is charred, at once and for as long as it says so (U.hold). What was
     banked is on the stub or the strip below, and that stays clean */
  #heat.burnt { color: #f0dcb4; filter: none; background: radial-gradient(60% 90% at 30% 40%, #57483c, #2a211c 70%, #17110e); box-shadow: inset 0 0 0 3px #17110e, inset 0 0 14px 3px rgba(255,96,20,.8), 0 5px 14px rgba(0,0,0,.5); animation: none; }
  #heat.burnt.bust { animation: heatShake .45s linear; }
  #heat.burnt .name { color: #ff9a5c; font-size: 20px; transform: none; text-shadow: none; } #heat.burnt .pot { color: #ff6a4a; animation: none; text-shadow: none; } #heat.burnt .safe { color: #e2cda2; }
  #heat.burnt .dial { filter: grayscale(.75) sepia(.6) brightness(.5); } #heat.burnt .zone { opacity: .25; } #heat.burnt :is(.over, .puff, .badge, .mult) { display: none; }
  #heat.burnt button:is(:disabled, :not(:disabled)) { background: #3a2f27; color: #a8967a; border-color: #17110e; box-shadow: none; animation: none; } #heat.burnt button :is(.k, .f) { visibility: hidden; }
  #heat.add .pot { animation: heatAdd .18s ease-out; }
  /* what is banked, for good: a strip torn from the same card, there from the first bank on. In a
     heat the clock's stub says it instead */
  #heat .strip { position: absolute; left: 0; right: 0; top: calc(100% - 1px); height: 25px; box-sizing: border-box; display: none; align-items: center; justify-content: space-between; padding: 2px 12px 0; border-radius: 0 0 7px 7px; color: #5a5242; background: var(--card); box-shadow: 0 1px 0 #a8946b, 0 5px 10px rgba(35,16,4,.28);
    font: 700 13px/1 var(--label); letter-spacing: .04em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  #heat .strip::before { content: ''; position: absolute; left: 7px; right: 7px; top: -1px; height: 4px; background: radial-gradient(circle, rgba(20,32,63,.62) 1.5px, transparent 2px) 0 0/8px 4px; }
  #heat .strip b { display: inline-block; margin-left: 6px; font: 800 19px/1 var(--label); letter-spacing: 0; color: #1c6b35; transform-origin: left center; }
  #heat.has { border-radius: 7px 7px 0 0; } #heat.has .strip { display: flex; } #heat.has .over { top: calc(100% + 21px); } #ui.live #heat .strip { display: none; }
  @keyframes heatLid { 0%, 100% { transform: rotate(-.5deg); } 25% { transform: translate(1px,-2px) rotate(.7deg); } 50% { transform: translate(-1px,0) rotate(-.8deg); } 75% { transform: translate(1px,-1px) rotate(.4deg); } }
  @keyframes heatDrip { from { transform: scaleY(.45); } to { transform: scaleY(1); } }
  @keyframes heatPuff { 0% { opacity: 0; transform: scale(.35); } 22% { opacity: 1; } 100% { opacity: 0; transform: translate(var(--dx), -44px) scale(1.5); } }
  @keyframes heatGlow { 25% { box-shadow: 0 0 0 4px #2fa354, 0 0 44px #7dffb0; } }
  @keyframes heatLose { 25% { transform: translateX(-5px); } 50% { transform: translateX(5px); } 75% { transform: translateX(-3px); } }
  @keyframes heatSlap { 0% { opacity: 0; transform: translate(-50%,-50%) scale(2.1) rotate(-22deg); } 14% { opacity: 1; transform: translate(-50%,-50%) scale(.94) rotate(-8deg); } 22%, 78% { opacity: 1; transform: translate(-50%,-50%) scale(1) rotate(-8deg); } 100% { opacity: 0; transform: translate(-50%,-90%) scale(.7) rotate(-4deg); } }
  /* the sticker for a bank worth the paper. A burn has none: the card and the crash call say it */
  #heat-stamp { position: absolute; left: 50%; top: calc(var(--heat-b, 96px) + 140px); width: 210px; height: 210px; display: none; transform: translate(-50%,-50%) rotate(-8deg); text-align: center; }
  #heat-stamp.on { display: grid; place-content: center; } #heat-stamp.sm { width: 158px; height: 158px; }
  #heat-stamp svg { position: absolute; inset: 0; width: 100%; height: 100%; filter: drop-shadow(0 6px 8px rgba(35,16,4,.45)); }
  #heat-stamp b, #heat-stamp i { position: relative; display: block; } #heat-stamp i { font: 800 17px/1 var(--label); letter-spacing: .1em; color: var(--red); }
  #heat-stamp b { font: 400 50px/1 var(--display); color: var(--ink); transform: skewX(-6deg); } #heat-stamp.sm b { font-size: 36px; } #heat-stamp.sm i { font-size: 14px; }
  #heat-stamp.bank { animation: heatSlap 1.5s ease-out both; }
  @keyframes heatThrob { 50% { filter: brightness(1.18) saturate(1.1); } }
  @keyframes heatUp { 40% { box-shadow: 0 0 0 3px var(--hc), 0 0 46px var(--hc); } }
  @keyframes heatName { 0% { transform: scale(1); } 35% { transform: scale(1.5) rotate(-3deg); } 100% { transform: none; } }
  @keyframes heatAdd { 40% { transform: scale(1.09); } }
  @keyframes heatShake { 20% { margin-left: -9px; } 40% { margin-left: 8px; } 60% { margin-left: -5px; } 80% { margin-left: 3px; } }
  @keyframes heatDrop { 100% { transform: translateY(17px) scale(.36); color: #1c6b35; opacity: .5; } }
  @keyframes heatSafe { 25% { transform: scale(1.3); } }
  #heat-say { position: absolute; left: var(--heat-x, 0); top: var(--heat-b, 96px); width: var(--heat-w, 340px); text-align: center; pointer-events: none !important; opacity: 0; transform: translateY(-7px); transition: opacity .16s, transform .2s ease-out; z-index: 2; }
  #heat-say span { display: inline-block; padding: 5px 12px 6px; border-radius: 0 0 6px 6px; background: var(--card); color: var(--ink); font: 600 14px/1.15 var(--label); letter-spacing: .02em; font-variant-numeric: tabular-nums; box-shadow: inset 0 0 0 1px rgba(20,32,63,.2), 0 4px 9px rgba(35,16,4,.26); }
  #heat-say span b { font: 400 16px/1 var(--display); margin-right: 7px; color: var(--hc, #a84a00); }
  #heat-say span b:empty { display: none; }
  #heat-say.show { opacity: 1; transform: none; } #heat-say.burnt span { color: #f0dcb4; background: #2a211c; box-shadow: 0 4px 9px rgba(35,16,4,.3); }
  #heat-pops { position: absolute; inset: 0; overflow: hidden; pointer-events: none !important; z-index: 1; contain: strict; }
  #heat-say.boil:not(.live) span { margin-top: 14px; border-radius: 6px; }
  /* a pop is a die-cut sticker: cream margin, ink line, the number in print and a ribbon for the
     reason. The tail points at the spot. It is never drawn smaller than it can be read. */
  .hpop { position: absolute; left: 0; top: 0; display: none; will-change: transform; text-align: center; white-space: nowrap; --f: #ffc93c; --n: #14203f; --g: #c4141c; }
  .hpop.on { display: block; } #heat-pops:has(#heat-stamp.on) .hpop, #ui:has(#toast.show) .hpop { display: none; }
  .hpop b { position: relative; display: block; width: max-content; margin: 0 auto; padding: 4px 13px 9px 11px; border-radius: 7px; font: 400 25px/1 var(--display); letter-spacing: .01em; color: var(--n);
    background: radial-gradient(circle, rgba(196,60,0,.30) 27%, transparent 31%) 0 0/6px 6px, var(--f); box-shadow: inset 0 0 0 1.5px #14203f, 0 0 0 3px #fff6e2, 0 0 0 4.5px #14203f, 0 7px 10px rgba(35,16,4,.38); }
  .hpop b::after { content: ''; position: absolute; left: 50%; bottom: -19px; margin-left: calc(-6px + var(--tx, 0px)); transform: skewX(var(--ts, 0deg)); transform-origin: 50% 0; border: 6px solid transparent; border-top: 9px solid #14203f; border-bottom: 0; }
  .hpop i { position: relative; z-index: 1; display: block; width: max-content; margin: -8px auto 0; padding: 3px 8px 4px; border-radius: 3px; font: 700 13px/1 var(--label); letter-spacing: .04em; color: #fff6e2; background: var(--g); box-shadow: 0 0 0 1.5px #14203f; transform: rotate(2.5deg); }
  .hpop i:empty { display: none; }
  /* small change: a lap is a paper tab with no ribbon */
  .hpop.lap b { padding: 3px 8px 4px; font-size: 15px; border-radius: 4px; background: #fff6e2; box-shadow: 0 0 0 1.5px #14203f, 0 3px 6px rgba(35,16,4,.3); } .hpop.lap i, .hpop.lap b::after { display: none; }
  /* under a centimetre, or a big jump: a red burst behind it */
  .hpop svg { position: absolute; left: 50%; top: 50%; width: 132px; height: 92px; margin: -46px 0 0 -66px; display: none; overflow: visible; filter: drop-shadow(0 5px 6px rgba(35,16,4,.35)); }
  .hpop.tight svg { display: block; } .hpop.tight { --f: #fff6e2; --n: #c4141c; --g: #14203f; } .hpop.tight b { font-size: 31px; box-shadow: inset 0 0 0 1.5px #14203f; } .hpop.tight b::after { bottom: -30px; border-top-width: 13px; }
  .hpop.jump { --f: #8fb7ff; --g: #24469f; } .hpop.dodge { --f: #ff9a4c; }
  .hpop.miss, .hpop.spill { --f: #2f2620; --n: #ff8a68; --g: #6d6350; } .hpop.miss b, .hpop.spill b { background: var(--f); }
  @media (max-width: 720px), (max-height: 480px) {
    #heat { width: min(344px, calc(100vw - 16px)); height: 68px; grid-template-columns: 80px 1fr auto; } #heat svg:not(.cloud):not(.drip) { width: 80px; height: 61px; }
    #heat .name { font-size: 15px; } #heat .pot { font-size: 25px; line-height: .95; } #heat .safe { font-size: 12px; } #heat svg .mult { font-size: 15.5px !important; } #heat button { width: 84px; height: 52px; } #heat button .w { font-size: 22px; }
    .hpop b { font-size: 21px; padding: 3px 11px 8px 9px; } .hpop.tight b { font-size: 25px; } .hpop svg { width: 108px; height: 76px; margin: -38px 0 0 -54px; } #heat-stamp, #heat-stamp.sm { width: 140px; height: 140px; } #heat-stamp b, #heat-stamp.sm b { font-size: 32px; } #heat-stamp i, #heat-stamp.sm i { font-size: 14px; }
    #heat-stamp { top: calc(var(--heat-b, 96px) + 112px); }
  }
  @media (max-width: 480px) and (max-height: 700px) { #heat { width: min(312px, calc(100vw - 16px)); height: 62px; grid-template-columns: 74px 1fr auto; } #heat svg:not(.cloud):not(.drip) { width: 74px; height: 56px; } #heat .pot { font-size: 23px; } #heat button { width: 80px; height: 48px; } #heat svg .mult { font-size: 16.5px !important; } }
  /* on a phone the trophy card has the place under the gauge: the stamp waits below it */
  @media (max-width: 720px) and (min-height: 481px) { #heat-stamp { transition: top .3s; } #ui:has(#trophy-toast.show) #heat-stamp { top: calc(var(--heat-b, 96px) + 192px); } }
  @media (max-height: 480px) { #heat-stamp, #heat-stamp.sm { top: calc(var(--heat-b, 96px) + 84px); } #heat-stamp { width: 124px; height: 124px; } }
  @media (max-height: 380px) { #heat-stamp, #heat-stamp.sm { top: calc(var(--heat-b, 96px) + 68px); } #heat-stamp { width: 104px; height: 104px; } }
  /* no keys on a touch screen: the word gets the whole button */
  @media (hover: none) { #heat button .k { display: none; } }
  @media (prefers-reduced-motion: reduce) { #heat, #heat *, #heat-stamp, #heat-say { animation: none !important; transition: none !important; } #heat.l5 .puff, #heat.l4 .puff.s { opacity: .9; } }`;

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
      <rect class="badge" x="30" y="52" width="40" height="20" rx="10" fill="#14203f" stroke="#f7edd8" stroke-width="1.2"/>
      <text class="mult" x="50" y="67" text-anchor="middle" style="font:700 17px var(--label)" fill="#ffd873">x1</text>
    </svg>`;
  }

  // boiling over: what runs down the front, and cartoon steam out of both sides
  const DRIP = '<svg class="drip" viewBox="0 0 300 17" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H300V3Q290 4 288 11 284 18 280 9 278 4 262 4 236 4 230 6 226 13 221 6 214 3 150 4 96 5 90 8 85 16 79 8 74 4 40 4 30 5 26 14 20 17 16 8 12 4 0 3Z" fill="#a3001e" stroke="#14203f" stroke-width="1.5"/><path d="M40 0H262Q256 2 252 9 247 13 243 5 200 2 128 3 122 4 118 12 112 12 109 4 60 2 40 0Z" fill="#e8301c"/></svg>';
  const spikes = Array.from({ length: 28 }, (_, i) => { const a = i * Math.PI / 14, r = i % 2 ? 0.74 : 1; return (66 + 64 * r * Math.sin(a)).toFixed(1) + ',' + (46 - 44 * r * Math.cos(a)).toFixed(1); }).join(' ');
  const BANG = `<svg viewBox="0 0 132 92" aria-hidden="true"><polygon points="${spikes}" fill="#ffc93c" stroke="#fff6e2" stroke-width="7" stroke-linejoin="round"/><polygon points="${spikes}" fill="#e8301c" stroke="#14203f" stroke-width="2" stroke-linejoin="round"/></svg>`;
  const CLOUD = '<svg class="cloud" viewBox="0 0 34 25" aria-hidden="true"><path d="M9 22a6.500 6.500 0 0 1-1-12.900 8 8 0 0 1 14.500-2.600A7.200 7.200 0 0 1 26 22Z" fill="#fffaf0" stroke="#14203f" stroke-width="2"/></svg>';
  const burst = (n, a, b) => Array.from({ length: n * 2 }, (_, i) => { const t = i * Math.PI / n, q = i % 2 ? b : a; return (100 + q * Math.cos(t)).toFixed(1) + ',' + (100 + q * Math.sin(t)).toFixed(1); }).join(' ');
  const STAR = `<svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${burst(16, 98, 80)}" fill="#14203f"/><polygon points="${burst(16, 92, 75)}" fill="#ffc93c"/><circle cx="100" cy="100" r="66" fill="none" stroke="#fff6e2" stroke-width="3"/></svg>`;

  const U = (HW.heatUI = {
    init(sim, root) {
      if (!HW.heat || !root || U.el) return;
      U.sim = sim;
      const st = document.createElement('style'); st.id = 'heat-css'; st.textContent = css; document.head.append(st);
      const el = (U.el = h('div')); el.id = 'heat'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Heat');
      const dial = h('div', 'dial'); dial.innerHTML = dialSvg();
      U.needle = dial.querySelector('.needle'); U.multEl = dial.querySelector('.mult'); U.zones = [...dial.querySelectorAll('.zone')];
      U.badge = dial.querySelector('.badge');
      const over = h('div', 'over'); over.innerHTML = DRIP; el.append(over);
      [['l s', 'left:-22px;top:30px', 0], ['r s', 'right:-22px;top:26px', .5], ['l', 'left:-20px;top:52px', .7], ['r', 'right:-20px;top:50px', .2], ['l', 'left:-24px;top:8px', 1.05], ['r', 'right:-24px;top:4px', .95]].forEach(([c, st2, d]) => {
        const p = h('div', 'puff ' + c); p.style.cssText = st2 + ';animation-delay:-' + d + 's'; p.innerHTML = CLOUD; el.append(p); });
      U.stampEl = h('div'); U.stampEl.id = 'heat-stamp'; U.stampEl.innerHTML = STAR; U.stampN = h('b'); U.stampT = h('i'); U.stampEl.append(U.stampT, U.stampN);
      U.name = h('div', 'name', 'LUKEWARM'); U.potEl = h('div', 'pot', '0'); U.safe = h('div', 'safe');
      U.stripN = h('b', '', '0'); U.stripB = h('span'); U.strip = h('div', 'strip', h('span', '', 'BANKED', U.stripN), U.stripB);
      U.btn = h('button', '', h('span', 'w', 'BANK'), h('span', 'k', 'B'), h('span', 'f', 'FROM ' + HW.heat.T.minBank));
      U.btn.type = 'button'; U.btn.title = 'Bank the pot (B or Enter), from ' + HW.heat.T.minBank + ' points up. The hotter it is, the more it pays: HOT banks at x' + HW.heat.T.nerve[3] + '. A crash burns whatever is not banked.'; U.btn.disabled = true;
      U.btn.addEventListener('click', () => U.bank());
      el.append(dial, h('div', 'mid', U.name, U.potEl, U.safe), U.btn, U.strip);
      U.say = h('div'); U.say.id = 'heat-say'; U.say.setAttribute('aria-live', 'polite');
      U.layer = h('div'); U.layer.id = 'heat-pops'; U.layer.setAttribute('aria-hidden', 'true');
      U.pops = [];
      for (let i = 0; i < NPOP; i++) { const b = h('b'), i2 = h('i'), p = h('div', 'hpop'); p.innerHTML = BANG; p.append(b, i2); U.layer.append(p); U.pops.push({ el: p, b, i: i2, t: -1, tilt: i % 2 ? 3.5 : -4, x: 0, y: 0, dx: null, pos: { x: 0, y: 0, z: 0 } }); }
      U.layer.append(U.stampEl);
      root.append(U.layer, U.say, el);
      Object.assign(U, { ang: A0, vel: 0, shown: 0, total: 0, last: {}, hold: 0, sayT: 0, placeT: 0, lapT: 0, told: false, flash: '', hush: 0, z: 1, deck: 0, box: { x: 0, w: 340, b: 96, d: 600 }, still: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) });
      U.v = new window.THREE.Vector3();

      const on = (t, f) => HW.bus.on(t, f);
      on('heatAdd', (e) => U.pop(e));
      // the gauge says the level itself, so the caption only adds the aside
      on('heat', (e) => { if (e.level > e.prev && e.level > 0) { U.kick('up'); if (!U.el.classList.contains('burnt')) U.tell('', SAY[e.level], 2.4); } });
      // rewards come off the picture the moment anything is hit, and wait until the noise is over
      on('crash', (e) => U.clear(e.speed >= 150 ? 1.6 : 0.4));
      // a burn: the card chars on the spot and says what went, once. A crash call is already up, or
      // for a big pot that went some other way (a hammer, a car on the floor) there is one now
      on('heatBust', (e) => {
        U.clear(1.7); U.dress(0); U.kick('bust', 460);
        if (HW.ui.callT > 0 && !HW.ui.calling()) HW.ui.callT = 0.01;      // no cheer hangs over a loss
        U.el.classList.add('burnt'); U.hold = 1.9; U.flash = 'BURNT';
        U.set('name', U.name, 'BURNT'); U.set('pot', U.potEl, '-' + fmt(e.lost)); U.set('safe', U.safe, 'IT WAS NOT BANKED');
        if (e.level > 1 && !HW.ui.calling()) { HW.ui.flash('UP IN SMOKE!', LOST[e.level]); U.say.classList.remove('show'); U.sayT = 0; }
        else U.tell('', LOST[e.level], 2.2, '', true);
      });
      on('heatBank', (e) => { U.kick('bank', 950); U.hold = 0.6; U.flash = 'BANKED'; U.el.classList.remove('burnt'); U.set('pot', U.potEl, fmt(e.points)); U.tell(e.nerve > 1 ? 'x' + e.nerve + ' FOR NERVE' : e.level > 0 ? '' : 'BANKED ' + fmt(e.points), e.best ? 'Best bank on this set. ' + (e.level > 3 ? 'Tell no one.' : 'So far.') : SAFE[e.level], 2.6, '#1c6b35'); if (e.level > 0) U.stamp('bank' + (e.level < 3 ? ' sm' : ''), e.best ? 'NEW BEST' : 'SAFE', fmt(e.points), 1500); });
      addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase(), a = document.activeElement;
        if ((k !== 'b' && k !== 'enter') || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !U.open() || (HW.run && HW.run.state === 'done')) return;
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

    // the big sticker in the middle of the picture
    stamp(cls, word, n, ms) {
      const E = U.stampEl; clearTimeout(U.k_stamp); E.className = '';
      U.stampT.textContent = word; U.stampN.textContent = n;
      void E.offsetWidth;                          // one forced layout a bank, to restart the slap
      E.className = 'on ' + cls; U.k_stamp = setTimeout(() => { E.className = ''; }, ms);
    },

    // the coach says "bank it" itself, so the caption keeps quiet for the rest of that visit
    coached() {
      const c = document.getElementById('coach'), k = HW.title && HW.title.coach;
      return !!((c && c.offsetWidth) || (k && k.i >= 0 && k.i < 3));
    },

    tell(head, text, secs, col, burnt) {
      if (!HW.heat.active) U.place();
      U.say.replaceChildren(h('span', '', h('b', '', head), text));
      U.say.style.setProperty('--hc', col || '#a84a00');
      U.say.classList.toggle('burnt', !!burnt); U.say.classList.add('show'); U.sayT = secs;
    },

    // take the reward stickers off, and keep new ones off for a while (the pot still gets the points)
    clear(secs) {
      for (const p of U.pops) if (p.t >= 0 && p.good) { p.t = -1; p.el.className = 'hpop'; }
      U.hush = Math.max(U.hush, secs);
    },

    // the card in the clothes of one level
    dress(l) {
      const L = U.last;
      if (L.level === l) return;
      if (L.level != null) U.el.classList.remove('l' + L.level);
      L.level = l; U.el.classList.add('l' + l);
      U.el.style.setProperty('--hc', l === 5 ? '#ffe27a' : INK[l]); U.el.dataset.level = l; U.say.classList.toggle('boil', l === 5 && !U.deck);
      U.zones.forEach((z, i) => z.classList.toggle('on', i <= l));
    },

    pop(e) {
      if (e.kind === 'race') { U.tell(e.label + ' +' + fmt(e.points), e.best ? 'Best yet. Paid straight in.' : 'Paid straight in. ' + fmt(e.total) + ' so far.', 3.2); return; }
      if (e.kind !== 'lap') U.kick(e.points < 0 ? 'lose' : 'add', e.points < 0 ? 420 : 190);
      if (!e.pos || (U.hush > 0 && e.points > 0)) return;
      const now = performance.now();
      // lap money arrives several times a second: show a trickle of it, small
      if (e.kind === 'lap') { if (now - U.lapT < 450) return; U.lapT = now; }
      let p = U.pops.find((q) => q.t < 0);
      if (!p) p = U.pops.reduce((a, b) => (b.t > a.t ? b : a));
      // a phone has room for one at a time: the newest wins, and lap money keeps quiet
      if (innerWidth <= 720 || innerHeight <= 480) {
        if (e.kind === 'lap' && U.pops.some((q) => q.t >= 0)) return;
        for (const q of U.pops) if (q !== p && q.t >= 0) q.t = q.life;
      }
      p.t = 0; p.dx = null; p.el.style.opacity = p.o = 1; p.pos.x = e.pos.x; p.pos.y = e.pos.y; p.pos.z = e.pos.z;
      p.life = e.kind === 'lap' ? 0.8 : 1.35;
      p.b.textContent = (e.points < 0 ? '-' : '+') + fmt(Math.abs(e.points)); p.i.textContent = e.label || '';
      p.lap = e.kind === 'lap'; p.good = e.points > 0; p.big = e.points > 0 && /PAINT|BIG|NEARLY/.test(e.label || '');
      p.el.className = 'hpop on ' + (e.kind || '') + (p.big ? ' tight' : ''); p.tip = null;
    },

    // top centre if the plate and the camera button leave room, else the first clear row below them
    place() {
      U.placeT = 1;
      const z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-z')) || 1;      // panels are drawn larger on a big monitor
      const W = innerWidth, on = HW.heat.active, w = z * (U.el.offsetWidth || (on ? 0 : 340)), hgt = z * U.el.offsetHeight;
      if (!w) return;
      const box = (id) => { const e = document.getElementById(id), r = e && e.getBoundingClientRect(); return r && r.width ? r : null; };
      const br = box('brand'), cb = box('cambar'), lo = br ? br.right + 8 : 8, hi = cb ? cb.left - 8 : W - 8;
      const top = br ? br.top : 12;
      let x = (W - w) / 2, y = top;
      if (hi - lo >= w) x = Math.max(lo, Math.min(hi - w, x));
      else y = Math.max(br ? br.bottom : 0, cb ? cb.top + 44 : 0) + 8;
      const dk = document.getElementById('dock'), deck = z * (on ? U.deck || (U.last.has ? 24 : 0) : 0);
      U.z = Math.max(1, Math.min(1.3, W / 1280));
      Object.assign(U.box, { x: x + w / 2, w, b: y + hgt + deck, d: innerHeight - z * (dk ? dk.offsetHeight : 70) - 16 });
      const key = [Math.round(x), Math.round(y), w, hgt, deck].join();
      if (key === U.last.place) return;
      U.last.place = key;
      U.el.style.left = Math.round(x) + 'px'; U.el.style.top = Math.round(y) + 'px';
      // for whatever hangs from the gauge: the stub (at --heat-y), then the caption and the banners
      const R = document.documentElement.style, put = (k, v) => R.setProperty(k, Math.round(v) + 'px');
      put('--heat-y', y + hgt); put('--heat-b', y + hgt + deck); put('--heat-x', x); put('--heat-w', w / z);
    },

    update(dt, sim) {
      if (!U.el) return;
      const H = HW.heat, L = U.last;
      const show = !!H.active;
      if (L.show !== show) { L.show = show; U.el.hidden = !show; U.placeT = 0; }
      if (show) {
        U.placeT -= dt; if (U.placeT <= 0) U.place();
        // the needle: a stiff, slightly underdamped spring, with a shiver near the top
        // BOILING pins it against the stop, where it trembles
        const pin = H.level === 5 && U.hold <= 0;
        const want = pin ? A0 + SPAN + 2 + Math.sin(sim.time * 53) * 5 : A0 + SPAN * (H.level + H.value) / 6 + (H.level === 4 ? Math.sin(sim.time * 47) * 1.4 : 0);
        const d = Math.min(dt, 0.033);
        U.vel += ((want - U.ang) * 90 - U.vel * 11) * d; U.ang += U.vel * d;
        U.ang = Math.max(A0 - 4, Math.min(A0 + SPAN + 4, U.ang));
        const a = U.ang.toFixed(1);
        if (a !== L.ang) { L.ang = a; U.needle.setAttribute('transform', `rotate(${a} ${CX} ${CY})`); }
        U.dress(H.level);
        const push = H.push > 1;
        U.set('mult', U.multEl, 'x' + (H.mult % 1 ? H.mult.toFixed(1) : H.mult) + (push ? ' PUSH' : ''));
        if (L.push !== push) {
          L.push = push;
          for (const [k, v] of Object.entries(push ? { x: 18, width: 64, fill: '#ff6a13' } : { x: 35, width: 30, fill: '#14203f' })) U.badge.setAttribute(k, v);
          U.multEl.setAttribute('fill', push ? '#fff6e2' : '#ffd873');
        }
        U.set('name', U.name, U.hold > 0 && U.flash ? U.flash : H.LEVELS[H.level]);
        const said = U.hold > 0 && U.flash;
        if (U.hold > 0) { U.hold -= dt; if (U.hold <= 0) { U.shown = 0; U.el.classList.remove('burnt'); } }
        else {
          U.shown += (H.pot - U.shown) * Math.min(1, dt * 11);
          if (Math.abs(H.pot - U.shown) < 1) U.shown = H.pot;
          U.set('pot', U.potEl, fmt(U.shown));
        }
        U.total += (H.banked - U.total) * Math.min(1, dt * 6);
        if (Math.abs(H.banked - U.total) < 1) U.total = H.banked;
        U.set('safe', U.safe, said === 'BURNT' ? 'IT WAS NOT BANKED' : said ? 'SAFE. ALL YOURS' : H.T.nerve[H.level] > 1 ? 'BANKS AT x' + H.T.nerve[H.level] : H.pot >= 1 ? 'NOT BANKED YET' : 'NOTHING TO BANK');
        // the strip: from the first bank on
        const has = H.banked > 0;
        if (L.has !== has) { L.has = has; U.el.classList.toggle('has', has); U.placeT = 0; }
        if (has) { U.set('banked', U.stripN, fmt(U.total)); U.set('best', U.stripB, H.best ? 'BEST BANK ' + fmt(H.best) : ''); }
        if (L.can !== H.canBank) {
          L.can = H.canBank; U.btn.disabled = !H.canBank;
        }
        if (!U.told && U.coached()) U.told = true;
        if (!U.told && H.pot > 250 && !(U.hold > 0) && U.open()) { U.told = true; U.tell('BANK IT', 'or let it ride. A crash burns the lot.', 4.5); }
      }
      if (U.hush > 0) U.hush -= dt;
      if (U.sayT > 0) { U.sayT -= dt; if (U.sayT <= 0) U.say.classList.remove('show'); }
      U.rise(dt);
    },

    // put pop p at x, y, kept inside the window, clear of the gauge above it and the dock below
    at(p, x, y) {
      const m = U.box, z = U.z, top = Math.abs((p.x = Math.max(74 * z, Math.min(innerWidth - 74 * z, x))) - m.x) < m.w / 2 + 70 * z ? m.b + (p.lap ? 16 : p.big ? 80 : 60) * z : 96 * z;
      p.y = Math.max(top, Math.min(m.d - 34 * z, y));
    },
    // the pop that p lies on, if any: bursts are bigger, and one already peeling does not count
    hits(p, k) {
      k *= U.z;
      for (const q of U.pops) {
        if (q === p || q.t < 0 || q.dx == null || q.t >= q.life * 0.86) continue;
        const big = p.big || q.big, small = p.lap && q.lap;
        if (Math.abs(q.x - p.x) < (big ? 124 : small ? 60 : 102) * k && Math.abs(q.y - p.y) < (big ? 84 : small ? 30 : 62) * k) return q;
      }
      return null;
    },

    // the pops: pinned beside where they happened and rising a little; slapped on, then peeled off
    rise(dt) {
      const cam = HW.render.camera, W = innerWidth, Ht = innerHeight, still = U.still;
      for (const p of U.pops) {
        if (p.t < 0) continue;
        p.t += dt;
        const u = p.t / p.life;
        U.v.set(p.pos.x, p.pos.y, p.pos.z).project(cam);
        if (u >= 1 || U.v.z > 1) { p.t = -1; p.el.className = 'hpop'; continue; }
        // above the spot by the tail's length, so the car stays in view under it
        // (it slaps on, then climbs well clear: most are earned on the crossing, the one spot to watch)
        const lap = p.lap, g0 = Math.max(0, Math.min(1, (p.t - 0.2) / 0.32)), climb = lap ? 0 : Math.min(120, Ht * 0.12) * (still ? 1 : g0 * g0 * (3 - 2 * g0));
        const up = (lap ? 26 : p.big ? 60 : 47) * U.z + climb, lift = still ? 0 : (lap ? 16 : 14) * (1 - (1 - u) * (1 - u));
        const sx = (U.v.x + 1) / 2 * W, sy = (1 - U.v.y) / 2 * Ht;
        // a new one takes the first free place beside its spot; with none free, or if the camera
        // slides two together later, the older one is peeled off early
        if (p.dx == null) {
          p.dx = 0;
          for (const d of SIDE) { U.at(p, sx + d * U.z, sy - up - lift); if (!U.hits(p, 1)) { p.dx = d * U.z; break; } }
        }
        U.at(p, sx + p.dx, sy - up - lift);
        const q = p.t < p.life * 0.86 && U.hits(p, 0.92);
        if (q) { const o = q.t > p.t ? q : p; o.t = o.life * 0.86; }
        const x = p.x;
        // a sticker moved aside still points at its spot: the tail slides along the edge and leans
        if (!lap) {
          const off = (sx - x) / U.z, tip = Math.round(off / 4) * 4;
          if (tip !== p.tip) {
            p.tip = tip;
            const half = Math.max(0, p.b.offsetWidth / 2 - 13), tx = Math.max(-half, Math.min(half, off)), rest = Math.max(-26, Math.min(26, off - tx));
            p.b.style.setProperty('--tx', tx.toFixed(0) + 'px'); p.b.style.setProperty('--ts', (-Math.atan2(rest, 14) * 57.3).toFixed(0) + 'deg');
          }
        }
        let k = 1, a = p.tilt, y = p.y, o = 1;
        if (!still) {
          if (p.t < 0.1) { k = 1.5 - 5.6 * p.t; a *= 3 - 26 * p.t; } else if (p.t < 0.2) { k = 0.94 + 0.6 * (p.t - 0.1); a *= 0.4 + 6 * (p.t - 0.1); }
          // peeled: up, over and out, at a size that can still be read
          if (u > 0.86) { const g = (u - 0.86) / 0.14; k = 1 - 0.12 * g; a += 14 * g * (a < 0 ? -1 : 1); y -= 16 * g; o = 1 - g * g; }
        }
        if (p.o !== o) p.el.style.opacity = p.o = o;
        p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) rotate(${a.toFixed(1)}deg) scale(${(k * U.z).toFixed(3)})`;
      }
    },
  });
})(window.HW);
