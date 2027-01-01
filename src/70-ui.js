// 70-ui.js - the HUD, printed on cardstock: the set's name plate (which is the set picker), the
// camera button, the garage strip (five castings that slide open for names and laps), the dock
// (power, the verbs with a More menu, the speed tag), crash banner, tuning drawer and help.
// What folds: camera, tools (phone), garage, More. One tray is open at a time; a tap outside or
// Escape closes it. Plain DOM; every control has an id; state lives in the sim and config, the
// UI only mirrors it, and only writes to the page when a value has changed.
(function (HW) {
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const ICON = {
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    tools: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/></svg>',
  };
  const svg = (d) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const CAM = {
    orbit: svg('<circle cx="12" cy="12" r="3.2" fill="currentColor"/><path d="M20.5 9.5C22 14 17 17.5 11 16.8 5.500 16.200 2 13 3.200 10.200 4 8.300 7 7.200 10.500 7.200M20.500 9.500l-3.700.6M20.500 9.500l1 3.600"/>'),
    chase: svg('<path d="M3 16v-3l3-1 2.500-4h7L18 12l3 1v3z"/><circle cx="7.500" cy="16.500" r="2" fill="currentColor"/><circle cx="16.500" cy="16.500" r="2" fill="currentColor"/>'),
    onboard: svg('<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="1.800" fill="currentColor"/><path d="M3.700 11h6.500M13.800 11h6.500M12 14v6.300"/>'),
    top: svg('<path d="M4 8.500V4h4.500M15.500 4H20v4.500M20 15.500V20h-4.500M8.500 20H4v-4.500"/><path d="M12 8.500v7M8.500 12h7"/>'),
    director: svg('<path d="M4 10h16v10H4zM4 10l-.7-3.700L18.800 3l.8 3.600z"/><path d="m8.500 5.300 2 3.200M13.500 4.200l2 3.200"/>'),
  };
  // write only what changed: the HUD refreshes ten times a second and most of it stands still
  const put = (el, v) => { if (el._v !== v) { el._v = v; el.textContent = v; } };
  const fill = (el, f) => { const v = Math.round(Math.max(0, Math.min(1, f)) * 200) / 200; if (el._f !== v) { el._f = v; el.style.transform = 'scaleX(' + v + ')'; } };
  // a car's picture at twice its size on the page: the 256 px drawing is halved in steps, because
  // one big jump down leaves every edge jagged
  const pic = (entry, w) => {
    let c = HW.carModels.thumbnail(entry);
    const to = w * Math.max(2, Math.ceil(window.devicePixelRatio || 1));
    while (c.width > to) {
      const n = document.createElement('canvas'), x = n.getContext('2d');
      n.width = Math.max(to, c.width >> 1); n.height = Math.round(n.width * c.height / c.width);
      x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n;
    }
    return c;
  };
  const CALL = 1.8;
  const CRASH_WORDS = ['AS EXPECTED', 'AFTER YOU', 'NO GIVE WAY', 'IT BUFFS OUT', 'MINOR SCRATCH', 'BOTH AT ONCE'];
  const MISS_WORDS = ['NEARLY', 'NOT QUITE', 'GRAVITY WINS', 'SO CLOSE'];

  const U = (HW.ui = {
    followed: null,
    units: 'kmh',
    pic, callT: 0,
    init(sim) {
      const root = document.getElementById('ui');
      U.sim = sim;
      try { U.units = localStorage.getItem('hw.units') || 'kmh'; } catch (e) { /* storage blocked */ }

      const L = sim.layout, set = L.set;
      U.runWord = L.start.track.closed ? 'laps' : 'runs';
      // the set picker: each set is its own page state, so switching reloads (#s.<id>)
      const pick = h('select', { id: 'set-pick', 'aria-label': 'Track set' },
        Object.values(HW.sets).map((st) => h('option', { value: st.id, text: st.name })));
      pick.value = set.id;
      pick.addEventListener('change', () => { location.hash = 's.' + pick.value; location.reload(); });
      root.append(h('div', { id: 'brand' },
        h('button', { id: 'btn-menu', class: 'quiet', title: 'Menu: sets, featured tracks, trophies (Esc)', 'aria-label': 'Menu', onclick: () => HW.title && HW.title.open() }, h('span', { class: 'burger', 'aria-hidden': 'true' })),
        // the title plate is the set picker: the select lies over it, unseen, so the name is said once
        h('div', { class: 'plate' }, h('div', { class: 'logo', title: 'Change the track set', html: '<b>' + U.logoHtml(set.name) + '</b>' }), pick),
        h('button', { id: 'btn-build', class: 'quiet', title: 'Track Builder', onclick: () => HW.builderUI.open() }, 'Build')));

      // the camera: one button that says which one is on, over a tray of the five
      U.modes = [['orbit', 'Orbit'], ['chase', 'Chase'], ['onboard', 'Onboard'], ['top', 'Top'], ['director', 'Director']];
      U.camBtns = {};
      U.camTray = h('div', { id: 'cam-tray', class: 'seg panel', role: 'group', 'aria-label': 'Camera' },
        U.modes.map(([m, label]) => (U.camBtns[m] = h('button', { id: 'cam-' + m, 'aria-pressed': 'false', title: label + ' camera (C cycles)', 'aria-label': label + ' camera', html: CAM[m] + '<span>' + label + '</span>', onclick: () => { U.setCam(m); U.toggleCams(false); U.camBtn.focus({ preventScroll: true }); } }))));
      U.camTray.hidden = true;
      U.camBtn = h('button', { id: 'btn-cams', class: 'quiet', title: 'Camera (C cycles)', 'aria-expanded': 'false', 'aria-controls': 'cam-tray', onclick: () => U.toggleCams() });
      U.showCam('orbit');
      // the rest: one strip of icons, or on a phone a tray of them with their names (data-l)
      const tool = (id, name, title, html, fn) => h('button', { id, class: 'iconbtn', title, 'aria-label': name, 'data-l': name, html, onclick: fn });
      U.soundBtn = tool('btn-sound', 'Sound', 'Sound (M)', ICON.mute, () => U.toggleSound());
      const music = HW.music && HW.music.button ? HW.music.button() : '';
      if (music) { music.classList.remove('panel'); music.dataset.l = 'Music'; }
      const pickTool = (fn) => () => { U.toggleTools(false); fn(); };
      U.tools = h('div', { id: 'tools', class: 'quiet', role: 'group', 'aria-label': 'Tools' }, U.soundBtn, music,
        (U.gearBtn = tool('btn-tune', 'Tuning', 'Tuning (T)', ICON.gear, pickTool(() => U.toggleDrawer()))),
        (U.helpBtn = tool('btn-help', 'How it works', 'How it works (H)', ICON.help, pickTool(() => U.toggleHelp()))));
      U.toolsBtn = h('button', { id: 'btn-tools', class: 'quiet', title: 'Trophies, sound, tuning, help', 'aria-label': 'Tools', 'aria-expanded': 'false', 'aria-controls': 'tools', html: ICON.tools, onclick: () => U.toggleTools() });
      root.append(h('div', { id: 'cambar' }, h('div', { id: 'cams' }, U.camBtn, U.camTray), U.tools, U.toolsBtn));

      // garage
      U.rows = new Map();
      const list = h('div', { class: 'list' });
      for (const car of sim.cars) {
        let thumb;
        try { thumb = pic(car.entry, 50); } catch (e) { thumb = null; }
        if (!thumb) { thumb = HW.tex.canvas(128, 64); const x = thumb.getContext('2d'); x.fillStyle = car.entry.color; x.beginPath(); x.roundRect(8, 18, 112, 30, 12); x.fill(); x.fillStyle = '#111'; x.beginPath(); x.arc(34, 50, 9, 0, 7); x.arc(94, 50, 9, 0, 7); x.fill(); }
        thumb.classList.add('thumb');
        const chip = h('span', { class: 'dot' });
        const meta = h('div', { class: 'meta', text: '' });
        const act = h('button', { class: 'act', title: 'Drop in / pick up', 'aria-label': 'Drop ' + car.name + ' in', text: '+', onclick: () => U.toggleCar(car) });
        const who = h('button', { class: 'who', 'aria-label': 'Follow ' + car.name, title: car.name, onclick: () => U.follow(car) },
          h('span', { class: 'key', 'aria-hidden': 'true', text: String(sim.cars.indexOf(car) + 1) }), chip, h('span', { class: 'pic' }, thumb),
          h('span', { class: 'info' }, h('div', { class: 'name', text: car.name }), meta));
        const row = h('div', { class: 'carrow off', id: 'car-' + car.entry.id }, who, act);
        U.rows.set(car, { row, chip, meta, act, who });
        list.append(row);
      }
      U.crashNum = h('span', { class: 'num', text: '0' });
      U.garage = h('div', { id: 'garage', class: 'quiet', role: 'group', 'aria-label': 'Garage' },
        (U.garageBtn = h('button', { class: 'title', 'aria-expanded': 'false', title: 'Names, laps and the drop-in buttons', onclick: () => U.toggleGarage() }, 'Cars', h('span', { class: 'cr' }, 'Crashes ', U.crashNum))),
        list,
        h('button', { id: 'btn-showroom', onclick: () => HW.showroom.open(), title: 'Look at the cars up close, and tune them (V)' }, 'Showroom'));
      root.append(U.garage);
      // the dock: power, verbs, speed
      U.dl = h('div', { class: 'dl' }); U.dr = h('div', { class: 'dr' });
      U.dock = h('div', { id: 'dock' }, U.dl, U.dr);
      root.append(U.dock);
      // its height, for whatever hangs above it
      const fit = () => { if (U.dock.offsetHeight) root.style.setProperty('--dock', U.dock.offsetHeight + 'px'); U.fitDock(); };
      if (window.ResizeObserver) new ResizeObserver(fit).observe(U.dock);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => U.fitDock());

      // power panel
      U.switchEl = h('button', { id: 'switch', class: 'switch', role: 'switch', 'aria-checked': 'false', 'aria-label': 'Booster on/off (Space)', onclick: () => U.toggleSwitch() }, h('i'));
      const gauge = (id, label, unit, cls) => {
        const num = h('span', { class: 'num', id: 'g-' + id, text: '--' });
        const bar = h('i');
        return { el: h('div', { class: 'gauge' + (cls ? ' ' + cls : '') }, h('div', { class: 'lbl', text: label }), h('div', { class: 'rd' }, num, h('span', { class: 'unit', text: unit })), h('div', { class: 'bar' }, bar)), num, bar };
      };
      U.g = { volt: gauge('volt', 'Volts', 'V'), amp: gauge('amp', 'Current', 'A'), rpm: gauge('rpm', 'Motor', 'rpm'), foam: gauge('foam', 'Wheel speed', 'cm/s', 'foam'), soc: gauge('soc', 'Battery', '%', 'cells'), load: gauge('load', 'Nips busy', '/8') };
      U.nNips = L.boosters.length;
      U.g.load.el.querySelector('.unit').textContent = '/' + U.nNips;
      if (U.nNips) U.dl.append(h('div', { id: 'power', class: 'quiet' },
        h('div', { class: 'sw' }, h('div', { class: 'lbl' }, 'Booster', h('kbd', { 'aria-hidden': 'true', text: 'Space' })), U.switchEl), U.g.soc.el,
        h('div', { class: 'more panel' }, U.g.volt.el, U.g.amp.el, U.g.rpm.el, U.g.foam.el, U.g.load.el)));

      // the spring launcher: strength, random shots, fire
      U.ln = L.launchers[0] || null;
      if (U.ln) {
        const ln = U.ln;
        const out = h('output', { for: 'ln-str', text: Math.round(ln.strength * 100) + '%' });
        const rng = h('input', { id: 'ln-str', type: 'range', min: '30', max: '100', step: '1', value: String(Math.round(ln.strength * 100)), 'aria-label': 'Launch strength' });
        rng.addEventListener('input', () => { ln.strength = +rng.value / 100; out.textContent = rng.value + '%'; ln.vary = false; vary.checked = false; });
        const vary = h('input', { id: 'ln-vary', type: 'checkbox' }); vary.checked = ln.vary;
        vary.addEventListener('change', () => { ln.vary = vary.checked; });
        const auto = h('input', { id: 'ln-auto', type: 'checkbox' }); auto.checked = ln.auto;
        auto.addEventListener('change', () => { ln.auto = auto.checked; });
        U.lnReady = h('span', { class: 'chip', text: 'empty' });
        U.lnLast = h('div', { class: 'last', text: 'No shot yet' });
        // one line (loaded or not, and Fire); the arrow opens the pull and the two checks
        const more = h('button', { id: 'ln-more', 'aria-expanded': 'false', 'aria-label': 'Launcher settings', title: 'Pull, random and auto-fire', onclick: () => { more.setAttribute('aria-expanded', String(U.lnEl.classList.toggle('open'))); } });
        U.dock.classList.add('ln');
        U.dock.prepend((U.lnEl = h('div', { id: 'launch', class: 'quiet' },
          h('div', { class: 'row' }, h('span', { class: 'lbl', text: 'Launcher' }), U.lnReady, h('button', { id: 'btn-fire', onclick: () => U.fire(), title: 'Fire the launcher (F)' }, 'Fire', h('kbd', { 'aria-hidden': 'true', text: 'F' })), more),
          h('div', { class: 'row fold' }, h('label', { for: 'ln-str', class: 'lbl', text: 'Pull' }), rng, out),
          h('div', { class: 'row fold' }, h('label', { class: 'check', for: 'ln-vary' }, vary, 'Random'), h('label', { class: 'check', for: 'ln-auto' }, auto, 'Auto-fire')),
          h('div', { class: 'fold' }, U.lnLast))));
        HW.bus.on('launch', (e) => {
          const pct = Math.round(e.strength * 100);
          U.lnLast.textContent = e.car.name + ' · ' + pct + '% · ' + Math.round(e.speed) + ' cm/s';
          if (ln.vary) { rng.value = String(pct); out.textContent = pct + '%'; }
        });
      }

      // the verbs (a race strip stages its own cars, so it has no add / line up / nudge)
      const racing = !!sim.race;
      const key = (k) => h('kbd', { 'aria-hidden': 'true', text: k });
      // More: what you want once a session. Picking anything closes it, except a toggle. A phone
      // has no room for slow-mo and replay in the strip, so they live here on one (class phone).
      const item = (id, label, k, title, fn, cls) => h('button', { id, title, class: cls || '', onclick: () => { fn(); if (id !== 'btn-forces') U.toggleMore(false); } }, label, k ? key(k) : null);
      U.more = h('div', { id: 'more-menu', class: 'panel', role: 'group', 'aria-label': 'More actions' },
        (U.slowBtn2 = item('btn-slow2', 'Slow-mo', '', 'Slow motion', () => U.toggleSlow(), 'phone')),
        (U.replayBtn2 = item('btn-replay2', 'Replay', '', 'Instant replay of the last crash', () => U.toggleReplay(), 'phone')),
        racing ? null : item('btn-lineup', 'Line up all five', 'L', 'Line up all five (L)', () => sim.lineUpAll()),
        racing ? null : item('btn-nudge', 'Nudge stalled', 'N', 'Flick stalled cars (N)', () => sim.nudge()),
        item('btn-build2', 'Track Builder', '', 'Build a track of your own', () => HW.builderUI.open(), 'narrow'),
        item('btn-forces', 'Show forces', 'O', 'Show the forces on each car (O)', () => HW.uiRace.toggleOverlay()),
        item('btn-photo', 'Photo mode', 'P', 'Hide everything and frame a shot (P)', () => HW.photo && HW.photo.toggle()),
        item('btn-showroom2', 'Showroom', 'V', 'Look at the cars up close (V)', () => HW.showroom.open()),
        item('btn-reset', 'Clear track', '', 'Take every car off the track', () => U.reset()));
      U.more.hidden = true;
      U.more.querySelector('#btn-forces').setAttribute('aria-pressed', 'false');
      U.moreBtn = h('button', { id: 'btn-more', 'aria-expanded': 'false', 'aria-controls': 'more-menu', onclick: () => U.toggleMore() }, 'More');
      U.slowBtn = h('button', { id: 'btn-slow', onclick: () => U.toggleSlow(), title: 'Slow motion (S)' }, 'Slow-mo', key('S'));
      U.carsBtn = h('button', { id: 'btn-cars', 'aria-expanded': 'false', title: 'Your cars', onclick: () => U.toggleGarage() }, 'Cars', (U.carsN = h('span', { class: 'n', text: '0' })));
      // on a phone the race slip has no RACE button of its own: it is the sticker in the dock
      U.actions = h('div', { id: 'actions', role: 'toolbar', 'aria-label': 'Actions' },
        racing ? (U.raceBtn = h('button', { id: 'btn-race2', class: 'hot phone', onclick: () => { U.firstGesture(); HW.uiRace.race(); }, title: 'Line them up and drop the gate (G)' }, (U.raceLbl = h('span', { text: 'RACE' })))) : null,
        h('div', { class: 'verbs quiet' },
          racing ? null : (U.addBtn = h('button', { id: 'btn-add', onclick: () => U.addCar(), title: 'Drop the next car in (A)' }, 'Add car', key('A'))),
          U.slowBtn,
          (U.replayBtn = h('button', { id: 'btn-replay', onclick: () => U.toggleReplay(), title: 'Instant replay of the last crash (R)' }, 'Replay', key('R'))),
          U.carsBtn, U.moreBtn), U.more);
      U.dl.after(U.actions);
      addEventListener('pointerdown', (e) => {
        const out = (...els) => !els.some((el) => el.contains(e.target));
        if (!U.more.hidden && out(U.more, U.moreBtn)) U.toggleMore(false);
        if (!U.camTray.hidden && out(U.camTray, U.camBtn)) U.toggleCams(false);
        if (U.tools.classList.contains('open') && out(U.tools, U.toolsBtn)) U.toggleTools(false);
        if (U.garage.classList.contains('open') && out(U.garage, U.carsBtn)) U.toggleGarage(false);
      });
      U.replayBadge = h('button', { id: 'replay-badge' }, h('span', { class: 'dot' }), 'Replay. Back to live');
      U.replayBadge.hidden = true;
      U.replayBadge.addEventListener('click', () => HW.replay.stop());
      root.append(U.replayBadge);
      HW.bus.on('replay', (e) => { U.replayBadge.hidden = !e.on; for (const b of [U.replayBtn, U.replayBtn2]) b.classList.toggle('hot', e.on); });
      const mark = (on) => { for (const b of [U.replayBtn, U.replayBtn2]) b.classList.toggle('fresh', on); };
      const fresh = () => { mark(true); clearTimeout(U._rpT); U._rpT = setTimeout(mark, 6000, false); };
      HW.bus.on('crash', fresh);
      HW.bus.on('jump', (e) => { if (e.air > 0.2) fresh(); });

      // speedometer
      U.speedBig = h('div', { class: 'big', }, (U.speedNum = h('span', { text: '0' })), h('small', { text: 'cm/s' }));
      U.speedScale = h('div', { class: 'scale', text: '' });
      U.speedName = h('div', { class: 'lbl', text: 'Fastest car' });
      // sets with a jump: the last jump and the set's longest landed one
      U.jumpLine = h('div', { class: 'jumps' });
      U.jumpLine.hidden = !sim.layout.tracks.some((t) => t.endLink && t.endLink.kind === 'fly');
      try { U.bestJump = JSON.parse(localStorage.getItem('hw.jump.' + sim.layout.id) || 'null'); } catch (e) { U.bestJump = null; }
      U.showJumps(null);
      U.dr.append(h('div', { id: 'speedo', class: 'quiet' }, U.speedName, U.speedBig, U.speedScale, U.jumpLine));

      // crash banner
      U.toastWord = h('div', { class: 'word', text: 'CRASH!' });
      U.toastWho = h('div', { class: 'who', text: '' });
      U.toast = h('div', { id: 'toast', 'aria-live': 'polite' }, U.toastWord, U.toastWho);
      root.append(U.toast);

      U.hint = h('div', { id: 'hint', class: 'panel', text: racing ? 'RACE lines them up and drops the gate. Click a car to call it yours.'
        : 'Click a car to follow it.' + (U.nNips ? ' Space works the booster.' : '') + ' Crashed cars get carried back to START.' });
      root.append(U.hint);
      setTimeout(() => { U.hint.hidden = true; }, 9000);

      U.buildDrawer(root);
      U.buildHelp(root);

      // events
      HW.bus.on('crash', (e) => U.onCrash(e));
      HW.bus.on('jump', (e) => U.onJump(e));
      HW.bus.on('switch', () => U.syncSwitch());
      HW.bus.on('camera', (e) => U.showCam(e.mode));
      addEventListener('keydown', (e) => U.onKey(e));
      U.syncSwitch();
    },

    // ---------------------------------------------------------------- actions
    firstGesture() { if (!U._audioStarted && HW.audio && HW.audio.init) { U._audioStarted = true; try { HW.audio.init(); U.syncSound(); } catch (e) { console.warn(e); } } },
    toggleSwitch() { U.firstGesture(); U.sim.setSwitch(!U.sim.power.state.on); },
    syncSwitch() { if (U.switchEl) U.switchEl.setAttribute('aria-checked', U.sim.power.state.on ? 'true' : 'false'); },
    setCam(m) {
      U.firstGesture();
      const car = U.followed || U.sim.cars.find((c) => c.mode === 'track');
      if ((m === 'chase' || m === 'onboard') && car && !U.followed) U.follow(car, true);
      HW.cam.setMode(m, (m === 'chase' || m === 'onboard') ? (U.followed || car) : undefined);
      U.showCam(m);
    },
    showCam(m) {
      const md = U.modes.find((x) => x[0] === m);
      if (!md || U._cam === m) return;
      U._cam = m;
      for (const [k, b] of Object.entries(U.camBtns)) b.setAttribute('aria-pressed', k === m ? 'true' : 'false');
      U.camBtn.innerHTML = CAM[m] + '<span class="t">' + md[1] + '</span>'; U.camBtn.setAttribute('aria-label', 'Camera: ' + md[1]);
    },
    follow(car, silent) {
      U.firstGesture();
      U.followed = car;
      for (const [c, r] of U.rows) r.row.classList.toggle('followed', c === car);
      if (!silent && (HW.cam.mode === 'orbit' || HW.cam.mode === 'top' || HW.cam.mode === 'director')) U.setCam('chase');
      else HW.cam.car = car;
    },
    toggleCar(car) {
      U.firstGesture();
      if (car.mode === 'parked') { if (!U.sim.power.state.on) U.sim.setSwitch(true); U.sim.launch(car); }
      else U.sim.park(car);
    },
    addCar() {
      U.firstGesture();
      const car = U.sim.cars.find((c) => c.mode === 'parked' && !U.sim.queue.some((q) => q.car === c));
      if (!car) return;
      if (!U.sim.power.state.on) U.sim.setSwitch(true);
      U.sim.launch(car);
    },
    toggleReplay() { U.firstGesture(); if (HW.replay.active) HW.replay.stop(); else HW.replay.start(U.sim); },
    toggleSlow() { U.firstGesture(); HW.main.setSlow(!HW.main.slow); for (const b of [U.slowBtn, U.slowBtn2]) { b.setAttribute('aria-pressed', HW.main.slow ? 'true' : 'false'); b.classList.toggle('hot', HW.main.slow); } },
    // our lettering is narrow: if it did not load, the stand-in can push the last button off a phone
    fitDock() {
      const a = U.actions; if (!a) return;
      a.classList.remove('tight');
      if (U.moreBtn.getBoundingClientRect().right > innerWidth - 4) a.classList.add('tight');
    },
    reset() { U.sim.reset(); if (HW.run && HW.run.restock) HW.run.restock(U.sim); for (const [, r] of U.rows) r.row.classList.remove('followed'); U.followed = null; if (HW.cam.mode !== 'orbit' && HW.cam.mode !== 'top' && HW.cam.mode !== 'director') U.setCam('orbit'); },
    toggleSound() {
      if (!HW.audio) return;
      if (!U._audioStarted) { U.firstGesture(); return; }
      HW.audio.setEnabled(!HW.audio.enabled);
      U.syncSound();
    },
    syncSound() { const on = HW.audio && HW.audio.enabled; U.soundBtn.innerHTML = on ? ICON.sound : ICON.mute; U.soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); },
    // the trays: opening one closes the others
    tray(name, on) {
      const say = (b, v) => b.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (on) for (const k of ['more', 'cams', 'tools', 'garage']) if (k !== name) U.tray(k, false);
      if (name === 'more') { U.more.hidden = !on; say(U.moreBtn, on); }
      else if (name === 'cams') { U.camTray.hidden = !on; say(U.camBtn, on); }
      else if (name === 'tools') { U.tools.classList.toggle('open', on); say(U.toolsBtn, on); }
      else { U.garage.classList.toggle('open', on); say(U.carsBtn, on); say(U.garageBtn, on); }
    },
    toggleMore(force) { U.tray('more', force != null ? force : U.more.hidden); },
    toggleCams(force) { U.tray('cams', force != null ? force : U.camTray.hidden); },
    toggleTools(force) { U.tray('tools', force != null ? force : !U.tools.classList.contains('open')); },
    toggleGarage(force) { U.tray('garage', force != null ? force : !U.garage.classList.contains('open')); },
    // the sheets (help, tuning, trophies, the tuner): one at a time. A sheet takes the focus with
    // it when it opens and gives it back when it closes.
    sheets() { return [U.help, U.drawer, HW.trophies && HW.trophies.panel, HW.uiRace.tuner].filter((d) => d && !d.hidden); },
    sheet(d, force) {
      const on = force != null ? !!force : d.hidden;
      if (on === !d.hidden) return on;
      if (on) for (const o of U.sheets()) U.sheet(o, false);
      const a = document.activeElement;
      if (on) { d._back = a && a !== document.body ? a : null; d.hidden = false; d.focus({ preventScroll: true }); }
      else { const had = d.contains(a); d.hidden = true; if (had) (d._back && d._back.offsetWidth ? d._back : document.getElementById('stage')).focus({ preventScroll: true }); }
      return on;
    },
    toggleDrawer(force) { U.sheet(U.drawer, force); },
    toggleHelp(force) { U.sheet(U.help, force); },

    onKey(e) {
      const f = e.target, k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;      // Ctrl+C is the browser's, not the camera's
      // a ticked box or a slider keeps the focus: the letters still belong to the game
      if (f && (/SELECT|TEXTAREA/.test(f.tagName) || (f.tagName === 'INPUT' && (k === ' ' || !/^(checkbox|range)$/.test(f.type))))) return;
      if (HW.title && HW.title.isOpen) return;
      // the builder types pieces with letters; only Escape reaches the game while it is open
      if (HW.builderUI && HW.builderUI.panel && k !== 'escape') return;
      if (k === ' ') { if (e.target && e.target.tagName === 'BUTTON' && e.target.matches(':focus-visible')) return; e.preventDefault(); U.toggleSwitch(); }
      else if (k >= '1' && k <= '5') { const c = U.sim.cars[+k - 1]; if (c) { if (c.mode === 'parked') U.toggleCar(c); U.follow(c); } }
      else if (k === 'c') { const order = ['orbit', 'chase', 'onboard', 'top', 'director']; U.setCam(order[(order.indexOf(HW.cam.mode) + 1) % order.length]); }
      else if (k === 's') U.toggleSlow();
      else if (k === 'n') U.sim.nudge();
      else if (k === 'f') U.fire();
      else if (k === 'o') HW.uiRace.toggleOverlay();
      else if (k === 'r') U.toggleReplay();
      else if (k === 'a' && !U.sim.race) U.addCar();
      else if (k === 'l' && !U.sim.race) U.sim.lineUpAll();
      else if (k === 'm') U.toggleSound();
      else if (k === 't') U.toggleDrawer();
      else if (k === 'h' || k === '?') U.toggleHelp();
      else if (k === 'p' && HW.photo) HW.photo.toggle();
      else if (k === 'y' && HW.trophies) HW.trophies.toggle();
      else if (k === 'escape') {
        // Escape closes what is open; with nothing open it brings up the title screen
        const tray = !U.more.hidden ? U.moreBtn : !U.camTray.hidden ? U.camBtn : U.tools.classList.contains('open') ? U.toolsBtn : U.garage.classList.contains('open') ? (U.carsBtn.offsetWidth ? U.carsBtn : U.garageBtn) : null;
        if (tray) { U.tray('more', false); U.tray('cams', false); U.tray('tools', false); U.tray('garage', false); tray.focus({ preventScroll: true }); return; }
        const open = U.sheets(), any = open.length || HW.replay.active || (HW.photo && HW.photo.on);
        for (const d of open) U.sheet(d, false);
        if (HW.replay.active) HW.replay.stop();
        if (HW.photo && HW.photo.on) HW.photo.toggle(false);
        if (!any && !HW.showroom.active && !(HW.builderUI && HW.builderUI.panel) && HW.title) HW.title.open();
      }
    },

    fire() {
      const ln = U.ln;
      if (!ln) return;
      if (ln.car) HW.stunts.fire(U.sim, ln, ln.vary ? null : ln.strength);
      else if (!U.sim.cars.some((c) => c.mode === 'retrieving' || U.sim.queue.some((q) => q.car === c))) U.addCar();
    },

    // 'Criss Cross Calamity' -> 'Criss Cross <span>Calamity</span>' (the last word in flame)
    logoHtml(name) {
      const w = String(name).split(' '), last = w.pop();
      return (w.length ? w.join(' ') + ' ' : '') + '<span>' + last + '</span>';
    },

    onCrash(e) {
      U.crashNum.textContent = String(U.sim.crashCount);
      if (e.speed < 150) return;
      U.flash(CRASH_WORDS[Math.floor(Math.random() * CRASH_WORDS.length)], e.a.name + '  ×  ' + e.b.name + '  ·  ' + Math.round(e.speed) + ' cm/s', '', e.pos || e.a.pos);
    },
    // the call: solid for CALL seconds of the game's own frames, then gone. `pos` is what it is
    // about: the call hangs under the gauge, or beside or below that if it would lie on the cars
    flash(word, who, cls, pos) {
      if (cls === 'air' && U.calling()) return;       // nobody cheers a jump over a crash
      U.toastWord.textContent = word;
      U.toastWho.textContent = who;
      U.toast.className = ''; U.toast.style.left = U.toast.style.top = '';
      void U.toast.offsetWidth;                     // one forced layout a crash, to restart the slap
      U.toast.className = 'show' + (cls ? ' ' + cls : '');
      U.callT = CALL; U.callAt = pos ? { x: pos.x, y: pos.y, z: pos.z } : null;
      U._toastAt = performance.now();
    },
    calling() { return U.callT > 0 && !U.toast.classList.contains('air'); },
    seat(at) {
      const W = innerWidth, H = innerHeight, v = (U._v = U._v || new window.THREE.Vector3()).set(at.x, at.y, at.z).project(HW.render.camera);
      if (v.z > 1) return;
      const T = U.toast, w = T.offsetWidth * 1.06, hh = T.offsetHeight + 24, top = T.offsetTop - 12, x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
      const near = Math.min(110, W * 0.12), hit = (cx, cy) => Math.abs(x - cx) < w / 2 + near && y > cy - near && y < cy + hh + near;
      if (!hit(W / 2, top)) return;
      const side = x > W / 2 ? w / 2 + 24 : W - w / 2 - (W > 720 ? 104 : 24), low = H - U.dock.offsetHeight - hh - 40;
      if (!hit(side, top) && w < W * 0.6) T.style.left = Math.round(side) + 'px';
      else if (low > top + hh && !hit(W / 2, low)) T.style.top = Math.round(low) + 'px';
    },

    // a jump from a lip: airtime and distance from the lip to the first touch
    onJump(e) {
      const fmtJ = (j) => `${j.air.toFixed(2)} s · ${Math.round(j.dist)} cm`;
      U.lastJump = { air: e.air, dist: e.dist, landed: e.landed, car: e.car.name };
      let record = false;
      if (e.landed && e.air > 0.05 && (!U.bestJump || e.dist > U.bestJump.dist)) {
        record = !!U.bestJump;                        // the very first jump is not news
        U.bestJump = { dist: e.dist, air: e.air, car: e.car.name };
        try { localStorage.setItem('hw.jump.' + U.sim.layout.id, JSON.stringify(U.bestJump)); } catch (err) { /* blocked */ }
      }
      U.showJumps();
      // the banner only for news: a record, a wipeout, or a big one (and never back to back)
      const quiet = U._toastAt && performance.now() - U._toastAt < 3500;
      if (record) { U.flash('RECORD JUMP!', e.car.name + '  ·  ' + fmtJ(e), 'air', e.car.pos); HW.bus.emit('record', { kind: 'jump', car: e.car }); }
      else if (quiet) return;
      else if (!e.landed && e.air > 0.08) U.flash(MISS_WORDS[Math.floor(Math.random() * MISS_WORDS.length)], e.car.name + ' missed the catch', '', e.car.pos);
      else if (e.landed && e.air > 0.24) U.flash(e.dist > 65 ? 'HUGE AIR!' : 'BIG AIR!', e.car.name + '  ·  ' + fmtJ(e), 'air', e.car.pos);
    },
    showJumps() {
      const l = U.lastJump, b = U.bestJump;
      U.jumpLine.textContent = (l ? `${l.car}: ${l.landed ? 'jumped' : 'missed at'} ${Math.round(l.dist)} cm` : 'No jumps yet') +
        (b ? `  ·  best ${Math.round(b.dist)} cm` : '');
    },

    // ---------------------------------------------------------------- tuning drawer
    buildDrawer(root) {
      const cfg = HW.config;
      const fields = [
        ['charge', 'Battery charge', 0.02, 1, 0.01, (v) => Math.round(v * 100) + '%', 'Tired batteries sag under load: weaker launches, cars that miss the loops.', (v) => U.sim.power.setCharge(v)],
        ['motorR', 'Motor winding', 0.5, 2.5, 0.05, (v) => v.toFixed(2) + ' Ω', 'Lower resistance = a stronger motor that bogs less when several cars launch at once.'],
        ['foamMu', 'Foam grip', 0.3, 1.3, 0.05, (v) => v.toFixed(2), 'Friction between the foam booster wheels and the cars.'],
        ['foamK', 'Foam squeeze', 0.4e6, 2.2e6, 0.05e6, (v) => (v * 0.45 / 1e5).toFixed(1) + ' N', 'How hard a 2.45 cm wide car is pinched against the wall (force at 4.5 mm squeeze).'],
        ['muWall', 'Wall friction', 0.02, 0.45, 0.01, (v) => v.toFixed(2), 'Die-cast sliding on plastic. It is what slows cars in the banked sweeps.'],
        ['crrScale', 'Rolling resistance', 0.3, 3, 0.05, (v) => '×' + v.toFixed(2), 'Axle drag of every car. Crank it up to watch cars run out of energy.'],
        ['jointLoss', 'Track joints', 0, 0.02, 0.001, (v) => (v * 100).toFixed(1) + '%', 'Speed lost clacking over each joint between track pieces. More = more chaos.'],
        ['foamJitter', 'Uneven foam', 0, 0.1, 0.005, (v) => '±' + (v * 100).toFixed(1) + '%', 'A worn foam tyre grips each pass a little differently, so cars drift out of step and meet at the #.'],
        ['timeScale', 'Sim speed', 0.05, 1, 0.05, (v) => '×' + v.toFixed(2), 'Slow the whole world down.'],
      ];
      const body = [h('h3', { text: 'Tuning' }), h('button', { class: 'close', 'aria-label': 'Close', onclick: () => U.toggleDrawer(false), text: '\u00d7' })];
      U.fieldEls = [];
      for (const [key, label, min, max, step, fmt, hint, onset] of fields) {
        const out = h('output', { for: 'f-' + key, text: fmt(cfg[key]) });
        const inp = h('input', { id: 'f-' + key, type: 'range', min: String(min), max: String(max), step: String(step), value: String(cfg[key]) });
        inp.addEventListener('input', () => { const v = +inp.value; cfg[key] = v; out.textContent = fmt(v); if (onset) onset(v); });
        U.fieldEls.push({ key, inp, out, fmt });
        body.push(h('div', { class: 'field' }, h('label', { for: 'f-' + key, text: label }), out, inp, h('div', { class: 'hint', text: hint })));
      }
      const check = (id, label, get, set) => {
        const c = h('input', { id, type: 'checkbox' }); c.checked = get();
        (U.checks = U.checks || []).push(() => { c.checked = get(); });
        c.addEventListener('change', () => set(c.checked));
        return h('label', { class: 'check', for: id }, c, label);
      };
      body.push(check('c-retrieve', 'Carry crashed cars back to START', () => cfg.autoRetrieve, (v) => { cfg.autoRetrieve = v; }));
      body.push(check('c-nudge', 'Flick stalled cars automatically', () => cfg.autoNudge, (v) => { cfg.autoNudge = v; }));
      body.push(check('c-crashcam', 'Slow-motion crash cam (Director)', () => HW.cam.crashCam, (v) => { HW.cam.crashCam = v; }));
      const qsel = h('select', { id: 's-quality' }, ['high', 'medium', 'low'].map((q) => h('option', { value: q, text: q[0].toUpperCase() + q.slice(1) })));
      qsel.value = HW.render.quality;
      qsel.addEventListener('change', () => HW.render.setQuality(qsel.value));
      const usel = h('select', { id: 's-units' }, [['kmh', 'km/h'], ['mph', 'mph']].map(([v, t]) => h('option', { value: v, text: t })));
      usel.value = U.units;
      usel.addEventListener('change', () => { U.units = usel.value; try { localStorage.setItem('hw.units', U.units); } catch (e) { /* blocked */ } });
      body.push(h('div', { class: 'field' }, h('label', { for: 's-quality', text: 'Graphics' }), qsel));
      body.push(h('div', { class: 'field' }, h('label', { for: 's-units', text: 'Scale speed' }), usel));
      body.push(h('button', { id: 'btn-defaults', onclick: () => U.defaults() }, 'Restore defaults'));
      U.drawer = h('div', { id: 'drawer', class: 'panel', role: 'dialog', 'aria-label': 'Tuning', tabindex: '-1' }, body);
      U.drawer.hidden = true;
      root.append(U.drawer);
    },
    defaults() {
      const keep = HW.config.charge;
      HW.config.reset();
      U.sim.power.setCharge(1);
      for (const f of U.fieldEls) { f.inp.value = String(HW.config[f.key]); f.out.textContent = f.fmt(HW.config[f.key]); }
      for (const f of U.checks || []) f();
      void keep;
    },

    buildHelp(root) {
      const close = h('button', { class: 'close', 'aria-label': 'Close', onclick: () => U.toggleHelp(false), text: '×' });
      U.help = h('div', { id: 'help', class: 'panel', role: 'dialog', 'aria-label': 'How it works', tabindex: '-1' }, close,
        h('h3', { text: 'How it works' }),
        h('p', { html: U.sim.layout.set.blurb || '' }),
        U.sim.race ? h('ul', {},
          h('li', { html: '<b>RACE</b> (G) lines the cars up and drops the gate. Gravity does the rest; it is not paid extra.' }),
          h('li', { html: 'The slip shows where each car lost its time. The <b>Showroom</b> (V) fits coins, wheels and paint, which is where you argue with it.' }))
        : h('ul', {},
          h('li', { html: '<b>Heat.</b> Near misses, clean laps and landed jumps go in the pot. More cars and a hotter pot pay more. Left alone, it cools.' }),
          h('li', { html: '<b>Bank</b> (B) keeps the pot and starts you again at lukewarm. The hotter it is the more it pays: x1.3 at toasty, x1.8 at hot, x3 at boiling. A hard crash burns whatever you did not bank. That is the whole decision.' }),
          h('li', { html: '<b>Timed run.</b> Ninety seconds, and only banked points count. At the buzzer an unbanked pot pays half, which is generous.' }),
          U.nNips ? h('li', { html: '<b>Overdrive.</b> Hold SHIFT to lean a spare battery on the booster. Faster laps, about a quarter more crashes. It runs out, then sulks.' }) : ''),
        h('h4', { text: 'What is real' }),
        U.sim.layout.hub ? h('p', { html: 'Four D cells, one motor, four foam wheels: <b>eight pushes a lap</b>. Every car in the foam slows the same motor. Point at the booster card for the meters.' }) : '',
        h('p', { html: 'A car on the track obeys gravity, friction and air. Too slow over the top of a loop and it <b>falls off</b>, because nothing is holding it. Off the track it tumbles as a loose object until it lands in a lane or a hand carries it back.' }),
        U.jumpLine && !U.jumpLine.hidden ? h('p', { html: 'Jumps are measured from the lip to the first touch. The sticker keeps this set\u2019s best.' }) : '',
        h('h4', { text: 'Keys' }),
        h('div', { class: 'keys' }, [['1-5', U.sim.race ? 'Pick from the gate' : 'Follow a car'], ['C', 'Next camera'], ['S', 'Slow-mo'], ['R', 'Replay']]
          .concat(U.sim.race ? [['G', 'Race']] : [['A', 'Add car'], ['L', 'Line up all'], ['B', 'Bank'], ['N', 'Nudge stalled']])
          .concat(U.nNips ? [['Space', 'Booster'], ['Shift', 'Overdrive']] : []).concat(U.ln ? [['F', 'Fire']] : [])
          .concat([['O', 'Forces'], ['P', 'Photo'], ['V', 'Showroom'], ['Y', 'Trophies'], ['T', 'Tuning'], ['M', 'Sound'], ['H', 'This help'], ['Esc', 'Close, then menu']])
          .map(([k, t]) => h('span', {}, h('kbd', { text: k }), t))));
      if (HW.voice && HW.voice.button) U.help.append(HW.voice.button());
      U.help.hidden = true;
      root.append(U.help);
    },

    // ---------------------------------------------------------------- per-frame
    update(dt, sim) {
      U._t = (U._t || 0) + dt;
      if (U.callT > 0) {
        if (U.callAt) { U.seat(U.callAt); U.callAt = null; }          // the camera has had its cut by now
        U.callT -= dt; if (U.callT <= 0) U.toast.classList.remove('show');
      }
      const tel = sim.power.telemetry();
      const g = U.g;
      const busy = sim.cars.filter((c) => c.mode === 'track' && c.inNip).length;
      fill(g.volt.bar, tel.V / 6.5); fill(g.amp.bar, tel.I / 5); fill(g.rpm.bar, tel.rpmMotor / 17000);
      fill(g.foam.bar, tel.foamSpeed / 450); fill(g.soc.bar, tel.soc); fill(g.load.bar, busy / Math.max(1, U.nNips));
      if (U._t < 0.1) return;
      U._t = 0;
      put(g.volt.num, tel.V.toFixed(2)); put(g.amp.num, tel.I.toFixed(2)); put(g.rpm.num, Math.round(tel.rpmMotor).toLocaleString('en-US'));
      put(g.foam.num, String(Math.round(tel.foamSpeed))); put(g.soc.num, String(Math.round(tel.soc * 100))); put(g.load.num, String(busy));
      put(U.crashNum, String(sim.crashCount));
      const low = tel.soc < 0.35; if (U._low !== low) { U._low = low; g.soc.el.classList.toggle('low', low); }
      if (U.ln) { const st = U.ln.car ? 'loaded' : 'empty'; if (U.lnReady._v !== st) { put(U.lnReady, st); U.lnReady.className = 'chip ' + (U.ln.car ? 'running' : 'parked'); U.lnEl.classList.toggle('loaded', !!U.ln.car); } }
      let out = 0;
      for (const [car, r] of U.rows) {
        if (car.mode !== 'parked' || sim.queue.some((q) => q.car === car)) out++;
        const parked = car.mode === 'parked', st = parked ? 'garage' : car.status;
        if (r.st !== st) {
          r.st = st;
          const word = st === 'retrieving' ? 'being carried back' : st;
          r.chip.className = 'dot ' + st; r.row.classList.toggle('off', parked);
          r.who.setAttribute('aria-label', 'Follow ' + car.name + ', ' + word); r.who.title = car.name + ', ' + word;
          put(r.act, parked ? '+' : '−'); r.act.setAttribute('aria-label', (parked ? 'Drop in ' : 'Pick up ') + car.name);
        }
        put(r.meta, parked ? car.entry.massG + ' g, in the garage' : car.laps + ' ' + U.runWord + (car.bestLap ? ' · best ' + car.bestLap.toFixed(2) + ' s' : ''));
      }
      put(U.carsN, String(out));
      const full = out >= U.rows.size;
      if (U.addBtn && U._full !== full) { U._full = full; U.addBtn.disabled = full; U.addBtn.title = full ? 'All five are out' : 'Drop the next car in (A)'; }
      // speed tag: the followed car, or the fastest one on the track
      let car = U.followed && U.followed.mode !== 'parked' ? U.followed : null;
      if (!car) for (const c of sim.cars) if (c.mode === 'track' && (!car || Math.abs(c.v) > Math.abs(car.v))) car = c;
      if (U.raceBtn && HW.uiRace.word) put(U.raceLbl, HW.uiRace.word.textContent);
      if (U._lead !== car) { U._lead = car; for (const [c, r] of U.rows) r.row.classList.toggle('lead', c === car); }
      if (car) {
        const v = car.speed;
        put(U.speedName, (sim.cars.indexOf(car) + 1) + ' · ' + car.name); put(U.speedNum, String(Math.round(v)));
        put(U.speedScale, U.units === 'mph' ? Math.round(HW.units.scaleMph(v)) + ' mph at 1:64' : Math.round(HW.units.scaleKmh(v)) + ' km/h at 1:64');
      } else { put(U.speedName, 'No cars running'); put(U.speedNum, '0'); put(U.speedScale, sim.race ? 'Press RACE. They will not push themselves.' : 'Add a car to start'); }
      if (U._idle !== !car) { U._idle = !car; U.speedScale.classList.toggle('say', !car); }
    },
  });
})(window.HW);
