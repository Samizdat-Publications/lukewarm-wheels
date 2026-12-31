// 74-showroom.js - the Showroom: one casting at a time on a slowly turning display plinth,
// big enough to see the tampos and the wheels, with its card (what the real toy is, the
// numbers the physics uses) and what it has done in this session, and the tuner (coins,
// wheels, paint) right there. The sim pauses while you look; the same renderer draws a
// small studio scene of its own, the car in front of its own printed card, with a nameplate
// and big arrows under it. Open it from the garage (the Showroom button) or with V.
(function (HW) {
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== '') el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  const HERO = 3.45;                         // nose towards the viewer, three-quarter on
  const css = `
  body.showroom #brand { display: none !important; }
  #ui #showroom { top: calc(var(--gut) + var(--st)); width: 316px; max-height: calc(100% - 2 * var(--gut)); padding: 0 0 12px; gap: 9px; }
  #showroom > .srhead { padding: 7px 8px 7px 16px; margin: 4px 4px 0; border-radius: 3px 3px 0 0; background: radial-gradient(circle, #9d0d14 26%, transparent 30%) 0 0/7px 7px, var(--red); flex-wrap: nowrap; }
  #showroom .srhead b { font: 400 23px/1 var(--display); color: #fff6e2; transform: skewX(-6deg); }
  #ui #showroom .close { width: 34px; height: 34px; font-size: 20px; background: var(--card); border-color: var(--ink); }
  #showroom > :not(.srhead):not(.srplate) { margin-left: 16px; margin-right: 16px; }
  #showroom .facts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  #showroom .facts div { background: #fffaf0; border: 1.5px solid var(--ink); border-radius: 4px; padding: 7px 4px 6px; text-align: center; }
  #showroom .facts b { display: block; font: italic 800 23px/1 var(--label); font-variant-numeric: tabular-nums; } #showroom .facts span { font: 700 12px/1.2 var(--label); color: var(--muted); }
  #showroom select { flex: 1; min-width: 0; } #showroom input[type=color] { border: 1.5px solid var(--ink); border-radius: 4px; height: 32px; }
  #showroom .srgo button { flex: 1; padding: 11px 6px; }
  #showroom summary { font: 700 13px/1 var(--label); letter-spacing: .05em; text-transform: uppercase; color: var(--muted); cursor: pointer; padding: 5px 0; } #showroom details .lbl { margin: 9px 0 4px; }
  #ui #showroom .srplate { position: fixed; left: calc(50% + 158px); bottom: 20px; transform: translateX(-50%); display: flex; gap: 9px; align-items: stretch; }
  #ui #showroom .srplate button { width: 62px; height: 62px; padding: 0; font: 400 34px/1 var(--display); color: var(--ink); background: var(--orange); border: 2px solid var(--ink); border-radius: 8px; box-shadow: inset 0 2px 0 rgba(255,255,255,.45), 0 4px 0 var(--ink); }
  #ui #showroom .srplate button:hover { background: #ff8433; } #ui #showroom .srplate button:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink); }
  #showroom .srname { width: 300px; box-sizing: border-box; display: grid; align-content: center; justify-items: center; gap: 5px; padding: 0 12px; background: var(--flame); border: 2px solid var(--ink); border-radius: 6px; box-shadow: inset 0 0 0 3px var(--flame), inset 0 0 0 4px rgba(20,32,63,.35), 0 4px 0 var(--ink); }
  #ui #showroom .srname h3 { font: 400 25px/1 var(--display); color: var(--ink); white-space: nowrap; } #showroom .srname .lbl { color: #4a3d10; }
  @media (max-width: 1000px) and (min-width: 721px) { #showroom .srname { width: 264px; } }
  @media (max-width: 720px) {
    #ui #showroom { top: auto; width: auto; max-height: 50%; }
    #ui #showroom .srplate { position: static; transform: none; margin: 0 12px; } #ui #showroom .srplate button { width: 52px; height: 52px; flex: none; }
    #showroom .srname { width: auto; flex: 1; min-width: 0; } #ui #showroom .srname h3 { font-size: 20px; }
  }`;
  const S = (HW.showroom = {
    active: false, idx: 0, yaw: HERO, dist: 28, spin: 0.25, best: new Map(),

    init(sim) {
      S.sim = sim;
      HW.bus.on('jump', (e) => { if (e.landed && (!S.best.get(e.car) || e.dist > S.best.get(e.car).dist)) S.best.set(e.car, { dist: e.dist, air: e.air }); });
      // ahead of everyone (capture): while the showroom is up, the letters that drive the game
      // must not reach the set behind it. Tab, Enter and Space still work the card's own buttons.
      addEventListener('keydown', (e) => {
        const k = e.key.toLowerCase(), field = /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
        if (e.ctrlKey || e.metaKey || e.altKey || (HW.builderUI && HW.builderUI.panel) || (HW.title && HW.title.isOpen) || (HW.photo && HW.photo.on)) return;
        if (!S.active) { if (k === 'v' && !field && !e.repeat) S.open(); return; }
        if (k === 'escape' || (k === 'v' && !field && !e.repeat)) S.close();
        else if (!field && k === 'arrowright') S.show(S.idx + 1);
        else if (!field && k === 'arrowleft') S.show(S.idx - 1);
        else if (k === 'm') return;
        e.stopImmediatePropagation();
      }, true);
    },

    // ---------------------------------------------------------------- the studio
    stage() {
      if (S.scene) return;
      const T = window.THREE, X = window.THREEX;
      const sc = new T.Scene();
      sc.environment = HW.render.scene.environment;
      sc.environmentIntensity = 0.45;
      // key from above the viewer's shoulder (the camera stands at +x +z), so the shadow falls on the plinth in view
      const key = new T.DirectionalLight(0xfff1e0, 2.8); key.position.set(-8, 30, 10); key.castShadow = true;
      Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 5, far: 60 });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
      const rim = new T.DirectionalLight(0xdfe8ff, 1.3); rim.position.set(-10, 9, -18);
      const fill = new T.HemisphereLight(0xc9d6ff, 0x3a2414, 0.45);
      sc.add(key, rim, fill);
      // the plinth: warm card stock (light enough to show the car's shadow) with an orange ring
      const plinth = new T.Group();
      const top = new T.Mesh(new T.CylinderGeometry(9, 9.4, 1.2, 96), new T.MeshPhysicalMaterial({ color: 0x9a8a6a, roughness: 0.85 }));
      top.scale.set(0.9, 1, 0.9); top.position.y = -0.6; top.receiveShadow = true;
      const ring = new T.Mesh(new T.TorusGeometry(9.25, 0.18, 12, 128), new T.MeshStandardMaterial({ color: 0xff6a13, emissive: 0xff4a00, emissiveIntensity: 0.6, roughness: 0.4 }));
      ring.scale.set(0.9, 0.9, 1); ring.rotation.x = Math.PI / 2; ring.position.y = -0.02;
      plinth.add(top, ring);
      sc.add(plinth);
      S.plinth = plinth;
      S.scene = sc;
      S.cam = new T.PerspectiveCamera(28, 1, 0.1, 400);
      // drag to turn the plinth, wheel to come closer
      const cv = document.getElementById('stage');
      let drag = null;
      cv.addEventListener('pointerdown', (e) => { if (S.active) drag = { x: e.clientX, yaw: S.yaw }; });
      addEventListener('pointerup', () => { drag = null; });
      addEventListener('pointermove', (e) => { if (S.active && drag) { S.yaw = drag.yaw + (e.clientX - drag.x) * 0.01; S.spin = 0; } });
      cv.addEventListener('wheel', (e) => { if (!S.active) return; S.dist = HW.math.clamp(S.dist * (1 + Math.sign(e.deltaY) * 0.08), 22, 80); e.preventDefault(); }, { passive: false });
    },

    // the card behind the car: navy stock, a sunburst behind the car, halftone at the edges
    card(w, hh, cx, cy) {
      const key = [w, hh, cx].join();
      if (S.cardKey === key) return;
      S.cardKey = key;
      const c = HW.tex.canvas(w, hh), x = c.getContext('2d'), R = Math.hypot(w, hh), r = Math.min(w, hh) * 0.4;
      x.fillStyle = '#14203f'; x.fillRect(0, 0, w, hh);
      x.fillStyle = '#1c2c56';
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a, a + Math.PI / 18); x.fill(); }
      x.fillStyle = '#c4141c'; x.beginPath(); x.arc(cx, cy, r * 1.1, 0, 7); x.fill();
      x.fillStyle = '#ff6a13'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
      x.fillStyle = '#ffc93c';
      for (let py = -r, j = 0; py < r; py += 9, j++) for (let px = -r + (j % 2) * 4.5; px < r; px += 9) {
        const d = Math.hypot(px, py) / r; if (d < 0.96) { x.beginPath(); x.arc(cx + px, cy + py, 4.9 * (1 - d), 0, 7); x.fill(); }
      }
      if (S.scene.background) S.scene.background.dispose();
      S.scene.background = HW.tex.three(c);
    },

    // ---------------------------------------------------------------- open, close, pick
    open(car) {
      if (S.active) return;
      S.stage(); S.panelBuild();
      HW.main.hold('showroom', true);
      S.active = true;
      document.body.classList.add('showroom');
      S.panel.hidden = false;
      const cars = S.sim.cars;
      S.show(car ? cars.indexOf(car) : HW.ui.followed ? cars.indexOf(HW.ui.followed) : S.idx);
    },
    close() {
      if (!S.active) return;
      S.active = false;
      HW.main.hold('showroom', false);
      document.body.classList.remove('showroom');
      S.panel.hidden = true;
    },
    show(i) {
      const cars = S.sim.cars, n = cars.length;
      S.idx = ((i % n) + n) % n;
      const car = cars[S.idx];
      if (S.shown !== car) { S.shown = car; S.yaw = HERO; }
      if (S.model) { S.plinth.remove(S.model); S.model.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      S.model = HW.carModels.build(HW.renderCars.entryOf(car), { quality: 'high' });
      S.model.traverse((o) => { if (o.isMesh) { o.castShadow = o.renderOrder !== 2; } });
      // the car stands on the plinth, scaled up so a 7 cm casting fills the frame
      S.model.scale.setScalar(2);
      S.model.position.set(0, 0, 0);
      S.plinth.add(S.model);
      // a soft contact shadow under the car, as a product shot has
      if (!S.blob) {
        const T = window.THREE, c = HW.tex.canvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 64);
        g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.fillRect(0, 0, 128, 128);
        S.blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: HW.tex.three(c), transparent: true, depthWrite: false }));
        S.blob.rotation.x = -Math.PI / 2; S.blob.position.y = 0.03; S.blob.renderOrder = 1;
        S.plinth.add(S.blob);
      }
      S.blob.scale.set(car.entry.widthCm * 2 * 2.2, car.entry.lengthCm * 2 * 1.4, 1);
      S.spin = S.spin || 0.25;
      S.fill(car);
    },

    // ---------------------------------------------------------------- the card
    panelBuild() {
      if (S.panel) return;
      const W = HW.tune.WHEELS;
      const st = document.createElement('style'); st.id = 'showroom-css'; st.textContent = css; document.head.append(st);
      S.title = h('h3'); S.count = h('span', { class: 'lbl' }); S.sub = h('p', { class: 'sub' }); S.facts = h('div', { class: 'facts' });
      S.specs = h('dl', { class: 'specs' }); S.stats = h('dl', { class: 'specs' });
      S.coins = h('input', { id: 'sr-coins', type: 'range', min: '0', max: '4', step: '1', 'aria-label': 'Coins taped under the base' });
      S.coinsOut = h('output', { for: 'sr-coins' });
      S.wheels = h('select', { id: 'sr-wheels', 'aria-label': 'Wheels' }, Object.entries(W).map(([k, w]) => h('option', { value: k, text: w.name })));
      S.paint = h('input', { id: 'sr-paint', type: 'color', 'aria-label': 'Paint' });
      const car = () => S.sim.cars[S.idx];
      const tuned = (patch, remodel) => { HW.tune.set(S.sim, car(), patch); if (remodel) { HW.renderCars.rebuildModels(S.sim, car()); S.show(S.idx); } else S.fill(car()); };
      S.coins.addEventListener('input', () => tuned({ coins: +S.coins.value }));
      S.wheels.addEventListener('change', () => tuned({ wheels: S.wheels.value }));
      S.paint.addEventListener('change', () => tuned({ paint: S.paint.value }, true));
      S.panel = h('div', { id: 'showroom', class: 'panel', role: 'dialog', 'aria-label': 'Showroom' },
        h('div', { class: 'row srhead' }, h('b', { text: 'Showroom' }), h('button', { class: 'close iconbtn', 'aria-label': 'Close the showroom', onclick: () => S.close(), text: '×' })),
        h('div', { class: 'srplate' }, h('button', { 'aria-label': 'Previous car', title: 'Previous (left arrow)', onclick: () => S.show(S.idx - 1), text: '‹' }),
          h('div', { class: 'srname', 'aria-live': 'polite' }, S.title, S.count), h('button', { 'aria-label': 'Next car', title: 'Next (right arrow)', onclick: () => S.show(S.idx + 1), text: '›' })),
        S.facts, S.sub,
        h('div', { class: 'lbl', text: 'Tune it' }),
        h('div', { class: 'field' }, h('label', { for: 'sr-coins', text: 'Coins under the base' }), S.coinsOut, S.coins),
        h('div', { class: 'row' }, h('label', { for: 'sr-wheels', class: 'lbl2', text: 'Wheels' }), S.wheels, h('label', { for: 'sr-paint', class: 'lbl2', text: 'Paint' }), S.paint),
        h('div', { class: 'row srgo' }, h('button', { onclick: () => tuned({ coins: 0, wheels: car().entry.wheelCode, paint: null }, true) }, 'Back to stock'),
          h('button', { class: 'hot', onclick: () => { const c = car(); S.close(); HW.ui.follow(c); } }, 'Follow it')),
        h('details', {}, h('summary', { text: 'The small print' }), h('div', { class: 'lbl', text: 'The casting' }), S.specs, h('div', { class: 'lbl', text: 'This session' }), S.stats));
      S.panel.hidden = true;
      document.getElementById('ui').append(S.panel);
    },
    fill(car) {
      const e = car.entry, t = HW.tune.of(e), w = HW.tune.WHEELS[t.wheels] || HW.tune.WHEELS[e.wheelCode];
      const dd = (dl, rows) => dl.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { text: v })]));
      S.title.textContent = car.name; S.count.textContent = `No. ${S.idx + 1} of ${S.sim.cars.length}`;
      S.facts.replaceChildren(...[[car.m.toFixed(0) + ' g', 'Mass'], [car.topSpeed ? Math.round(car.topSpeed) : '-', 'Best cm/s'], [car.crashes || 0, 'Crashes']].map(([b, t2]) => h('div', {}, h('b', { text: b }), h('span', { text: t2 }))));
      S.sub.textContent = (e.livery && e.livery.tampo ? e.livery.tampo + '. ' : '') + `${w.name} wheels, ${e.base} base, ${e.tint} glass.`;
      const mph = (v) => Math.round(HW.units.scaleMph(v));
      dd(S.specs, [
        ['Mass', `${car.m.toFixed(1)} g${t.coins ? ` (${e.massG} + ${t.coins} coin${t.coins > 1 ? 's' : ''})` : ''}`],
        ['Size', `${e.lengthCm} × ${e.widthCm} × ${e.heightCm} cm`],
        ['Wheelbase', `${e.wheelbaseCm} cm, track ${e.trackCm} cm`],
        ['Rolling drag', `${car.crr.toFixed(3)} (${w.name})`],
        ['Air drag area', `${car.CdA.toFixed(2)} cm² · ${(car.CdA / car.m * 1000).toFixed(1)} per kg`],
      ]);
      const j = S.best.get(car), runs = HW.ui.runWord || 'laps';
      dd(S.stats, [
        [runs[0].toUpperCase() + runs.slice(1), String(car.laps || 0) + (car.bestLap ? `, best ${car.bestLap.toFixed(2)} s` : '')],
        ['Top speed', car.topSpeed ? `${Math.round(car.topSpeed)} cm/s (${mph(car.topSpeed)} mph at 1:64)` : 'not run yet'],
        ['Crashes', String(car.crashes || 0)],
        ...(j ? [['Best jump', `${Math.round(j.dist)} cm, ${j.air.toFixed(2)} s in the air`]] : []),
      ]);
      S.coins.value = String(t.coins || 0); S.coinsOut.textContent = `${t.coins || 0} × 2.5 g`;
      S.wheels.value = t.wheels || e.wheelCode; S.paint.value = t.paint || e.color;
    },

    // ---------------------------------------------------------------- per frame (sim paused)
    frame(dt) {
      const R = HW.render, cv = R.renderer.domElement;
      const w = cv.clientWidth || innerWidth, hh = cv.clientHeight || innerHeight;
      S.yaw += dt * S.spin;
      if (S.plinth) S.plinth.rotation.y = S.yaw;
      // on wide screens the picture slides right of the card and up off the nameplate; on a
      // phone it moves up into the half the card leaves free
      const wide = w > 720, tall = w / hh < 1, a = S.cam, d = S.dist * (tall ? 1.5 : 1);
      const sx = wide ? 158 : 0, sy = wide ? 26 : Math.round(hh * 0.23);
      a.aspect = w / hh; a.fov = tall ? 40 : 28;
      a.position.set(d * 0.68, d * 0.34, d * 0.68);
      a.lookAt(0, 1.2, 0);
      a.setViewOffset(w, hh, -sx, sy, w, hh);
      S.card(w, hh, w / 2 + sx, hh / 2 - sy);
      R.renderer.render(S.scene, a);
    },
  });
})(window.HW);
