// 75-trophies.js - trophies: small goals across the sets, earned from what the sim already
// reports on the bus (crashes, jumps, laps, races, the challenge), kept in localStorage
// (hw.trophies) with a few lifetime counters. A toast and a chime when one is earned; the
// cabinet (Y, or the trophy button) puts the one closest to done at the top ("next up", with
// its progress), then the shelf of earned ones, then a hint for each one still to get.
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
  const CUP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>';

  // id, name, how (shown locked and unlocked), where (a set id, or '' for anywhere)
  const LIST = [
    ['firstCrash', 'Fender Bender', 'Crash two cars into each other.', ''],
    ['bigHit', 'T-Bone', 'A crash at 250 cm/s or more.', ''],
    ['pileup', 'Pile-Up', 'Three crashes inside two seconds.', ''],
    ['crash100', 'Insurance Nightmare', '100 crashes, all-time.', ''],
    ['fallOff', 'Gravity Wins', 'A car too slow for a loop falls off the top.', ''],
    ['laps50', 'Frequent Flyer', '50 laps or runs, all-time.', ''],
    ['fullHouse', 'Full House', 'All five castings on the track at once.', 'crissCross'],
    ['flat', 'Flat Batteries', 'Run the D cells below 25% charge (Tuning).', 'crissCross'],
    ['fullSend', 'Full Send', 'Fire the launcher at 95% or more.', 'loopLeap'],
    ['whack', 'Hammer Time', 'Get a car hit by a hammer or a paddle wheel.', ''],
    ['landJump', 'Stuck the Landing', 'Land a jump.', ''],
    ['wipeout', 'Wipeout', 'Miss the catch ramp.', ''],
    ['hugeAir', 'Huge Air', 'Land a jump of 60 cm or more.', ''],
    ['race', 'Drag Racer', 'Run a heat on the drag strip.', 'dragStrip'],
    ['photoFinish', 'Photo Finish', 'A heat won by less than 0.02 s.', 'dragStrip'],
    ['champ', 'Knockout Champion', 'See a knockout through to a champion.', 'dragStrip'],
    ['pitCrew', 'Pit Crew', 'Tune a car: a coin, other wheels or new paint.', ''],
    ['cleanPlate', 'Clean Plate', 'Beat the kitchen challenge.', 'kitchenGP'],
    ['onTheClock', 'On the Clock', 'Set a lap record in the kitchen.', 'kitchenGP'],
    ['tourist', 'Tourist', 'Visit all five track sets.', ''],
    ['testDriver', 'Test Driver', 'Play a featured track.', ''],
    ['architect', 'Architect', 'Play a track you made in the Track Builder.', ''],
    ['fork', 'Fork in the Road', 'Send a car through a splitter.', ''],
    ['onboard', 'Hood Ornament', 'Ride along with the Onboard camera.', ''],
    ['replay', 'Instant Replay', 'Watch a replay.', ''],
    ['showroom', 'Window Shopping', 'Visit the Showroom.', ''],
    ['cheese', 'Say Cheese', 'Save a photo in photo mode (P).', ''],
    // heat (48-heat.js) and the timed run
    ['bank1', 'Room Temperature', 'Bank a pot. Any pot.', ''],
    ['bankHot', 'Oven Mitts', 'Bank a pot at HOT or above.', ''],
    ['bankBoil', 'Rolling Boil', 'Bank a pot at BOILING.', ''],
    ['paint', 'Paint Not Included', 'A near miss with less than 1 cm in it.', ''],
    ['five', 'Excuse Me, Pardon Me', 'Five near misses in a row without burning the pot.', ''],
    ['burnt', 'Burnt Toast', 'Lose a pot of more than 5,000. There was a button.', ''],
    ['gold', 'Gold, Plastic', 'Win a gold medal in a timed run.', ''],
  ];
  // how far along a trophy is, for the ones that can be counted: [now, needed, unit]
  const heatPot = (l) => { const H = HW.heat; return H && H.active ? [H.pot, H.T.at[l], 'in the pot'] : null; };
  const PROGRESS = {
    crash100: () => [Y.data.crashes, 100, 'crashes'],
    laps50: () => [Y.data.laps, 50, 'laps'],
    tourist: () => { const r = realSets(); return [r.filter((s) => Y.data.sets[s.id]).length, r.length, 'sets']; },
    five: () => [Y.nearRun, 5, 'in a row'],
    gold: () => { const R = HW.run; return R && R.enabled && R.targets ? [Math.max(R.best, R.score), R.targets()[2], 'in one run'] : null; },
    bankHot: () => heatPot(3),
    bankBoil: () => heatPot(5),
    fullHouse: () => (Y.setId === 'crissCross' ? [Y.sim.cars.filter((c) => c.mode === 'track').length, 5, 'on the track'] : null),
  };
  const realSets = () => Object.values(HW.sets).filter((s) => s && s.id && !s.custom && s.id !== '__test' && s.id !== '__preview');

  const css = `
  #ui #trophies { width: 372px; padding: 0 0 6px; gap: 0; overflow: hidden; }
  #trophies > .row { padding: 9px 9px 9px 16px; margin: 4px 4px 0; border-radius: 3px 3px 0 0; background: radial-gradient(circle, #9d0d14 26%, transparent 30%) 0 0/7px 7px, var(--red); }
  #ui #trophies h3 { color: #fff6e2; } #trophies > .row .lbl { color: #ffe07d; font-size: 15px; font-variant-numeric: tabular-nums; }
  #ui #trophies .close { background: var(--card); border-color: var(--ink); }
  .tnext { position: relative; margin: 14px 14px 4px; padding: 13px 12px 10px; border-radius: 4px; background: var(--flame); border: 1.5px solid var(--ink); display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; align-items: end; }
  .tnext .flag { position: absolute; left: 9px; top: -9px; padding: 3px 7px; border-radius: 3px; background: var(--ink); color: #fff6e2; font: 700 12px/1 var(--label); letter-spacing: .07em; text-transform: uppercase; }
  .tnext b { font: 400 19px/1.1 var(--display); color: var(--ink); } .tnext .of { font: 700 14px/1.1 var(--label); color: var(--ink); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .tnext .how { grid-column: 1 / -1; font: 500 13px/1.3 var(--body); color: #3f3617; }
  .tnext .bar { grid-column: 1 / -1; height: 11px; margin-top: 5px; box-sizing: border-box; border: 1.5px solid var(--ink); border-radius: 3px; background: #fffaf0; overflow: hidden; }
  .tnext .bar i { display: block; height: 100%; background: repeating-linear-gradient(115deg, #ff6a13 0 8px, #c4141c 8px 16px); }
  #ui #trophies .tlist { padding: 4px 14px 8px; gap: 0; flex: 1; min-height: 0; align-content: start; }
  #trophies .tlist > .lbl { padding: 11px 0 6px; }
  #trophies .trow { padding: 7px 8px; } #trophies .trow b { font-size: 16px; }
  #trophies .trow.got { background: #fffaf0; border: 1.5px solid var(--ink); border-radius: 4px; margin-bottom: 5px; }
  #trophies .trow.got .how { color: var(--muted); }
  @media (min-width: 721px) and (min-height: 481px) { #ui #trophies { max-height: calc(100% - 62px - var(--dock, 70px) - 2 * var(--gut) - var(--st)); } }
  /* narrow enough to leave the BANK button in reach */
  @media (min-width: 721px) and (max-width: 1040px) { #ui #trophies { width: 300px; } .tnext { grid-template-columns: 1fr; } .tnext .of { order: 5; margin-top: 3px; } }
  @media (max-width: 720px), (max-height: 480px) { #ui #trophies { width: auto; } }
  /* on a phone it hangs under the heat gauge, over the caption, never over the track */
  @media (max-width: 720px) and (min-height: 481px) { #ui > #trophy-toast { bottom: auto; top: calc(var(--heat-b, 130px) + 38px); left: var(--heat-x, 8px); right: auto; width: var(--heat-w, 340px); max-width: none; padding: 8px 14px 9px 11px; z-index: 4; }
    body.building #ui > #trophy-toast, body.showroom #ui > #trophy-toast, #ui.done > #trophy-toast { top: calc(60px + var(--st)); } }
  /* with the cabinet open the new one is already on the shelf */
  #ui:has(#trophies:not([hidden])) #trophy-toast { display: none; }`;
  const KEY = 'hw.trophies';

  const Y = (HW.trophies = {
    get isOpen() { return !!Y.panel && !Y.panel.hidden; },
    count() { return { got: LIST.filter(([id]) => Y.got[id]).length, all: LIST.length }; },
    init(sim) {
      Y.sim = sim;
      try { Y.data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { Y.data = null; }
      Y.data = Object.assign({ got: {}, crashes: 0, laps: 0, sets: {} }, Y.data || {});
      Y.got = Y.data.got; Y.nearRun = 0;
      const set = sim.layout.set, B = HW.bus, on = (t, f) => B.on(t, (e) => { try { f(e || {}); } catch (err) { console.warn(err); } });

      Y.setId = set.id;

      // where we are
      if (!set.custom) { Y.data.sets[set.id] = 1; Y.save(); }
      if (realSets().every((s) => Y.data.sets[s.id])) Y.earn('tourist');
      if (set.custom) {
        const feat = (HW.builderCodec.FEATURED || []).some((f) => f.code === set.code);
        Y.earn(feat ? 'testDriver' : 'architect');
      }

      // crashes and falls
      let recent = [];
      on('crash', (e) => {
        Y.earn('firstCrash');
        if (e.speed >= 250) Y.earn('bigHit');
        const t = sim.time; recent = recent.filter((x) => t - x < 2); recent.push(t);
        if (recent.length >= 3) Y.earn('pileup');
        Y.data.crashes++; if (Y.data.crashes >= 100) Y.earn('crash100');
        Y.dirty = true;
      });
      on('derail', (e) => { if (e.cause === 'lift') Y.earn('fallOff'); });
      on('lap', () => { Y.data.laps++; if (Y.data.laps >= 50) Y.earn('laps50'); Y.dirty = true; });
      on('launch', (e) => { if (set.id === 'loopLeap' && e.strength >= 0.95) Y.earn('fullSend'); });
      on('whack', () => Y.earn('whack'));
      on('jump', (e) => {
        if (e.landed && e.air > 0.05) { Y.earn('landJump'); if (e.dist >= 60) Y.earn('hugeAir'); }
        else if (!e.landed && e.air > 0.08) Y.earn('wipeout');
      });
      on('raceDone', (e) => {
        Y.earn('race');
        const t = (e.result && e.result.entries || []).map((r) => r.time).filter((x) => x != null).sort((a, b) => a - b);
        if (t.length >= 2 && t[1] - t[0] < 0.02) Y.earn('photoFinish');
      });
      on('raceChampion', () => Y.earn('champ'));
      on('tune', () => Y.earn('pitCrew'));
      on('challenge', (e) => { if (e.state === 'won' && set.id === 'kitchenGP') Y.earn('cleanPlate'); });
      on('lapRecord', () => { if (set.id === 'kitchenGP') Y.earn('onTheClock'); });
      on('split', () => Y.earn('fork'));
      on('camera', (e) => { if (e.mode === 'onboard') Y.earn('onboard'); });
      on('replay', (e) => { if (e.on) Y.earn('replay'); });
      // heat: a hard crash ends a run of near misses even when the pot was too small to report
      on('heatBank', (e) => { Y.earn('bank1'); if (e.level >= 3) Y.earn('bankHot'); if (e.level >= 5) Y.earn('bankBoil'); });
      on('nearMiss', (e) => { if (e.gap < 1) Y.earn('paint'); if (++Y.nearRun >= 5) Y.earn('five'); });
      on('heatBust', (e) => { Y.nearRun = 0; Y.wait(); if (e.lost > 5000) Y.earn('burnt'); });
      on('crash', (e) => {
        const H = HW.heat, lim = H && (Array.isArray(H.T.hardHit) ? H.T.hardHit[H.level] : H.T.hardHit);
        if (!(e.speed <= lim)) Y.nearRun = 0;
      });
      on('whack', () => { Y.nearRun = 0; });
      on('runEnd', (e) => { if (e.medal === 3 || e.medal === 'gold') Y.earn('gold'); });
      // the counters are saved now and then, not on every crash
      setInterval(() => {
        if (Y.dirty) { Y.dirty = false; Y.save(); }
        if (set.id === 'crissCross') {
          if (sim.cars.filter((c) => c.mode === 'track').length >= 5) Y.earn('fullHouse');
          if (sim.power.telemetry().soc < 0.25) Y.earn('flat');
        }
        if (HW.showroom.active) Y.earn('showroom');
        if (Y.isOpen) Y.renderNext();
      }, 500);

      // the cabinet and the toast
      const st = document.createElement('style'); st.id = 'trophy-css'; st.textContent = css; document.head.append(st);
      Y.btn = h('button', { id: 'btn-trophies', class: 'iconbtn', title: 'Trophies (Y)', 'aria-label': 'Trophies', 'data-l': 'Trophies', html: CUP, onclick: () => { HW.ui.toggleTools(false); Y.toggle(); } });
      const bar = document.getElementById('tools');
      if (bar) bar.prepend(Y.btn);
      Y.list = h('div', { class: 'tlist' });
      Y.nextEl = h('div', { class: 'tnext' });
      Y.head = h('span', { class: 'lbl' });
      Y.panel = h('div', { id: 'trophies', class: 'panel', role: 'dialog', 'aria-label': 'Trophies', tabindex: '-1' },
        h('div', { class: 'row' }, h('h3', { text: 'Trophies' }), Y.head, h('button', { class: 'close iconbtn', 'aria-label': 'Close', onclick: () => Y.toggle(false), text: '×' })),
        Y.nextEl, Y.list);
      Y.panel.hidden = true;
      Y.toastEl = h('div', { id: 'trophy-toast', class: 'panel', role: 'status', 'aria-live': 'polite' });
      const root = document.getElementById('ui');
      root.append(Y.panel, Y.toastEl);
    },

    save() { try { localStorage.setItem(KEY, JSON.stringify(Y.data)); } catch (e) { /* storage blocked */ } },
    earn(id) {
      if (Y.got[id]) return;
      const t = LIST.find((x) => x[0] === id);
      if (!t) return;
      Y.got[id] = Date.now();
      Y.save();
      Y.queue = (Y.queue || []).concat([t]);
      if (!Y.showing) Y.next();
      HW.bus.emit('trophy', { id, name: t[1] });
      if (Y.isOpen) Y.render();
    },
    // a prize that has only just gone up when the pot burns comes down and is given again later
    wait() {
      if (!Y.cur || !Y.toastEl.classList.contains('show') || performance.now() - Y.curAt > 2000) return;
      clearTimeout(Y.timer); Y.toastEl.classList.remove('show');
      Y.queue = [Y.cur].concat(Y.queue || []); Y.cur = null;
      Y.timer = setTimeout(() => Y.next(), 400);
    },
    // one toast at a time; several earned together wait their turn
    next() {
      // good news waits until the burnt card has been read
      const H = HW.heatUI;
      if (H && H.hold > 0 && H.el.classList.contains('burnt') && Y.queue && Y.queue.length) { Y.showing = true; Y.timer = setTimeout(() => Y.next(), 400); return; }
      const t = Y.queue && Y.queue.shift();
      if (!t || !Y.toastEl) { Y.showing = false; return; }
      Y.showing = true;
      Y.toastEl.innerHTML = '';
      Y.toastEl.append(h('span', { class: 'cup', html: CUP }), h('div', {}, h('div', { class: 'lbl', text: 'Trophy · ' + Y.count().got + ' / ' + LIST.length }), h('b', { text: t[1] }), h('div', { class: 'how', text: t[2] })));
      Y.toastEl.classList.add('show'); Y.cur = t; Y.curAt = performance.now();
      Y.timer = setTimeout(() => { Y.toastEl.classList.remove('show'); Y.timer = setTimeout(() => Y.next(), 350); }, 3200);
    },
    toggle(force) {
      if (!Y.panel) return;
      if (HW.ui.sheet(Y.panel, force)) Y.render();
    },
    // the locked trophy closest to done; if nothing is under way, the first that can be earned here
    nextUp() {
      let best = null;
      for (const t of LIST) {
        if (Y.got[t[0]] || (t[3] && t[3] !== Y.setId)) continue;
        const p = PROGRESS[t[0]] && PROGRESS[t[0]](), f = p ? Math.min(1, p[0] / p[1]) : 0;
        if (!best || f > best.f) best = { t, p, f };
      }
      return best;
    },
    renderNext() {
      const n = Y.nextUp();
      Y.nextEl.hidden = !n;
      if (!n) return;
      const num = (x) => Math.floor(x).toLocaleString('en-US'), key = n.t[0] + (n.p ? num(n.p[0]) : '');
      if (Y.nextKey === key && Y.nextEl.firstChild) return;
      Y.nextKey = key;
      Y.nextEl.replaceChildren(h('span', { class: 'flag', text: 'Next up' }), h('b', { text: n.t[1] }),
        h('span', { class: 'of', text: n.f > 0 ? num(n.p[0]) + ' / ' + num(n.p[1]) + ' ' + n.p[2] : '' }), h('div', { class: 'how', text: n.t[2] }),
        ...(n.f > 0 ? [h('div', { class: 'bar' }, h('i', { style: 'width:' + (n.f * 100).toFixed(1) + '%' }))] : []));
    },
    render() {
      const c = Y.count(), names = {};
      for (const s of Object.values(HW.sets)) if (s && s.id) names[s.id] = s.name;
      Y.head.textContent = c.got + ' / ' + c.all;
      Y.renderNext();
      const row = ([id, name, how, where]) => h('div', { class: 'trow' + (Y.got[id] ? ' got' : '') },
        h('span', { class: 'cup', html: CUP }),
        h('div', {}, h('b', { text: name }), h('div', { class: 'how', text: how + (where && !Y.got[id] && Y.setId !== where ? '  · ' + names[where] : '') })));
      const got = LIST.filter(([id]) => Y.got[id]).sort((a, b) => Y.got[b[0]] - Y.got[a[0]]), left = LIST.filter(([id]) => !Y.got[id]);
      Y.list.replaceChildren(h('div', { class: 'lbl', text: got.length ? 'On the shelf' : 'The shelf is empty. It dusts easily.' }), ...got.map(row),
        ...(left.length ? [h('div', { class: 'lbl', text: 'Still to get' }), ...left.map(row)] : [h('div', { class: 'lbl', text: 'That is all of them. Well done, probably.' })]));
    },
  });
})(window.HW);
