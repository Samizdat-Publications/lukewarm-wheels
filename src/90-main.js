// 90-main.js - boot and the frame loop. Waits for three.js and Rapier (loaded by the module
// script in index.html), builds the sim, the scene and the HUD, then runs: fixed-step
// physics inside sim.update, render, UI and audio once per frame. Clicking a car follows
// it; clicking the hub's slide switch toggles the booster.
(function (HW) {
  const main = (HW.main = { slow: false, slowT: 0, paused: false });

  // which set: #s.<id> in the URL (an artifact passes only a bare #token)
  const tok = (location.hash || '').slice(1);
  main.bootToken = tok;
  if (tok.startsWith('s.') && Object.keys(HW.sets).includes(tok.slice(2))) HW.config.set = tok.slice(2);
  // a Track Builder code: the link carries the whole track (null if it is damaged)
  if (tok.startsWith('t.')) { const set = HW.builderUI.safeSet(tok.slice(2)); if (set) { HW.sets.custom = set; HW.config.set = 'custom'; } }
  main.badLink = /^[st]\./.test(tok) && !HW.config.set;
  // Back, or a new link pasted over this one, changes only the hash: load what it asks for
  addEventListener('hashchange', () => { if (location.hash.slice(1) !== tok) location.reload(); });
  const bootSet = HW.sets[HW.config.set || 'crissCross'];
  try {
    const bs = document.getElementById('boot-sub');
    if (bs && bootSet) bs.textContent = bootSet.name + ' · warming the booster to room temperature';
    document.title = bootSet.name + ' · Lukewarm Wheels';
  } catch (e) { /* no DOM (node) */ }

  function boot() {
    const T = window.THREE;
    const canvas = document.getElementById('stage');
    let q = 'high';
    try { q = localStorage.getItem('hw.quality') || q; } catch (e) { /* storage blocked */ }
    // a laptop iGPU or a phone gets medium to start with
    if (/Mobi|Android/i.test(navigator.userAgent) && q === 'high') q = 'medium';
    if (!['low', 'medium', 'high'].includes(q)) q = 'medium';
    HW.render.quality = q;
    HW.render.init(canvas);
    const sim = (HW.sim = makeSim());
    HW.render.fitShadows(sim.layout.bounds, sim.layout.solids);
    HW.world.build(HW.render.scene);
    HW.room.build(HW.render.scene, sim.layout);
    if (HW.dressing) HW.dressing.build(HW.render.scene, sim.layout);
    HW.probe.take(HW.room.group, sim.layout.bounds.centre);      // before the track stands in the way
    HW.renderTrack.build(HW.render.scene, sim.layout);
    HW.renderHub.build(HW.render.scene, sim.layout);
    HW.rugContact.build(HW.render.scene);
    HW.renderProps.build(HW.render.scene, sim);
    HW.renderRace.build(HW.render.scene, sim);
    HW.renderCars.build(HW.render.scene, sim);
    HW.cam.init(HW.render.camera, canvas, sim.layout.view);
    HW.fx.init(HW.render.scene);
    HW.replay.init();
    HW.ui.init(sim);
    HW.overlay.build(HW.render.scene, sim);
    HW.uiRace.init(sim, document.getElementById('ui'));
    HW.showroom.init(sim);
    if (HW.trophies) HW.trophies.init(sim);
    if (HW.photo) HW.photo.init(sim);
    HW.title.init(sim);
    if (HW.heat) HW.heat.init(sim);
    if (HW.heatUI) HW.heatUI.init(sim, document.getElementById('ui'));
    if (HW.overdrive) HW.overdrive.init(sim, document.getElementById('ui'));
    if (HW.carTags) HW.carTags.init(sim);
    if (HW.run) HW.run.init(sim);
    if (HW.runUI) HW.runUI.init(sim, document.getElementById('ui'));
    if (HW.music && HW.music.init) HW.music.init(sim);
    if (HW.voice) HW.voice.init();
    if (HW.cues) HW.cues.init();
    setupPicking(canvas, sim);
    if (main.badLink) HW.ui.hint.textContent = 'That link is damaged and does not build, so here is the first set instead.';

    // open running: booster on, a few cars dropped in one after another (a race strip stages its own)
    if (HW.config.autoStart && !sim.race) {
      sim.setSwitch(true);
      const as = sim.layout.set.autoStart || { cars: 3, every: 0.9 };
      let k = 0;
      for (const car of sim.cars.slice(0, as.cars)) sim.queue.push({ car, at: 0.8 + as.every * k++ });
    }
    document.getElementById('boot').classList.add('gone');
    main.last = performance.now();
    requestAnimationFrame(frame);
  }

  // a track that decodes can still fail to build (runs in an impossible order): play set 1 instead
  function makeSim() {
    const make = () => new HW.Sim({ RAPIER: window.RAPIER || null });
    if (HW.config.set !== 'custom') return make();
    try { return make(); } catch (e) { console.warn('[link]', e && e.message); HW.config.set = null; main.badLink = true; return make(); }
  }

  // The world stands still while anyone holds it: the replay, a frozen photo, the showroom, the
  // builder. Each lets go of its own hold only, so closing one never sets another one's cars off.
  const holds = new Set();
  main.hold = (who, on) => { if (on) holds.add(who); else holds.delete(who); main.paused = holds.size > 0; };

  main.setSlow = (on) => { main.slow = on; HW.config.timeScale = main.slowBefore = on ? 0.25 : 1; };
  // temporary slow motion (crash cam); restores whatever was set before. Not in a timed heat:
  // its ninety seconds are real ones, and a cinematic must not eat them
  main.slowmo = (scale, secs) => {
    if (main.slowmoT > 0 || (HW.run && HW.run.state === 'running')) return;
    main.slowBefore = HW.config.timeScale;
    HW.config.timeScale = Math.min(HW.config.timeScale, scale);
    main.slowmoT = secs;
  };

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - main.last) / 1000;
    main.last = now;
    if (!(dt > 0)) return;
    HW.govern.frame(dt);      // first: a change of resolution clears the canvas, and this frame refills it
    main.step(Math.min(dt, 0.1));
  }

  // one frame of everything (also driven by hand from tests, where rAF may be throttled)
  main.step = (dt) => {
    const sim = HW.sim;
    if (HW.showroom.active) { HW.showroom.frame(dt); hear(dt, sim); return; }
    // the Track Builder shows only its preview: the set and its cars stay hidden and still
    if (HW.builderUI && HW.builderUI.panel) { HW.cam.update(dt, sim); HW.render.render(dt); hear(dt, sim); return; }
    if (main.slowmoT > 0) { main.slowmoT -= dt; if (main.slowmoT <= 0) HW.config.timeScale = main.slow ? 0.25 : main.slowBefore || 1; }
    if (HW.overdrive && !main.paused) HW.overdrive.update(dt, sim);
    if (!main.paused) sim.update(dt);
    HW.replay.update(dt, sim);
    if (HW.heat && !main.paused) HW.heat.update(dt * HW.config.timeScale, sim);
    if (HW.run && !main.paused) HW.run.update(dt, sim);
    HW.fx.update(dt);
    if (HW.world.update) HW.world.update(dt, sim);
    if (HW.dressing && HW.dressing.update) HW.dressing.update(dt, sim);
    HW.renderHub.update(dt, sim);
    HW.renderProps.update(dt, sim);
    HW.renderRace.update(dt, sim);
    HW.overlay.update(dt, sim);
    HW.renderCars.update(dt, sim, HW.ui.followed);
    HW.cam.update(dt, sim);
    HW.render.render(dt);
    HW.ui.update(dt, sim);
    HW.uiRace.update(dt, sim);
    if (HW.heatUI) HW.heatUI.update(dt, sim);
    if (HW.carTags) HW.carTags.update();
    if (HW.runUI) HW.runUI.update(dt, sim);
    if (HW.music && HW.music.update) { try { HW.music.update(dt, sim); } catch (e) { /* music must never stop the game */ } }
    hear(dt, sim);
  };

  // every frame, also behind the showroom and the builder: the sound has to be told that the
  // cars stand still, or the motor and the wheels hold their last note
  function hear(dt, sim) {
    if (!HW.audio || !HW.audio.update) return;
    try {
      const c = HW.render.camera;
      const fwd = new window.THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), up = new window.THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
      HW.audio.update(dt, sim, { pos: c.position, fwd, up });
    } catch (e) { /* audio must never stop the game */ }
  }

  // dev server only: step by hand and save the canvas (tools/serve.mjs writes docs/screenshots/)
  if (typeof location !== 'undefined' && location.hostname === 'localhost') {
    window.__run = (secs, dt = 1 / 60) => { for (let i = Math.round(secs / dt); i > 0; i--) main.step(dt); return HW.sim.time; };
    window.__shot = async (name) => {
      main.step(1 / 60);
      const r = await fetch('/__shot?name=' + encodeURIComponent(name), { method: 'POST', body: document.getElementById('stage').toDataURL('image/png') });
      return r.status;
    };
    window.__look = (pos, target) => { HW.cam.setMode('orbit'); HW.cam.blend = null; HW.cam.controls.autoRotate = false; HW.cam.controls.target.set(...target); HW.cam.camera.position.set(...pos); HW.cam.controls.update(); };
  }

  function setupPicking(canvas, sim) {
    const T = window.THREE, ray = new T.Raycaster(), ndc = new T.Vector2();
    let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; HW.ui.firstGesture(); });
    canvas.addEventListener('pointerup', (e) => {
      // the showroom and the builder draw on the same canvas: the set behind them is not there
      if (HW.showroom.active || (HW.builderUI && HW.builderUI.panel)) return;
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || performance.now() - down.t > 500) return;
      const r = canvas.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, HW.render.camera);
      const targets = [];
      for (const it of HW.renderCars.items) if (it.model.visible) targets.push(it.model);
      if (HW.renderHub.switchKnob) targets.push(HW.renderHub.switchKnob);
      const hits = ray.intersectObjects(targets, true);
      if (!hits.length) return;
      let o = hits[0].object;
      if (o && o === HW.renderHub.switchKnob) { HW.ui.toggleSwitch(); return; }
      while (o && !o.userData.car) o = o.parent;
      if (o && o.userData.car) HW.ui.follow(o.userData.car);
    });
  }

  // Any first press starts the game's sound, not only the ones with a button behind them. This
  // listens before the screens do, because Enter on the title or on START A HEAT stops there.
  // (The sound button and its key do it themselves: there the first press means "on".)
  const wake = (e) => {
    if (!HW.sim || e.key === 'Escape' || /^m$/i.test(e.key || '') || (e.target.closest && e.target.closest('#btn-sound'))) return;
    for (const t of ['pointerdown', 'keydown']) removeEventListener(t, wake, true);
    HW.ui.firstGesture();
  };
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake, true);

  // the photographed materials decode first (a few tens of milliseconds), then the scene is built
  function start() {
    const scans = HW.scans ? HW.scans.load() : Promise.resolve();
    scans.then(boot).catch((e) => {
      console.error(e);
      const el = document.getElementById('boot-err');
      if (el) { el.hidden = false; el.textContent = 'Something broke while building the scene:\n' + (e && e.stack || e); }
    });
  }
  if (window.__hwLibsReady) start();
  else addEventListener('hw:libs-ready', start, { once: true });
})(window.HW);
