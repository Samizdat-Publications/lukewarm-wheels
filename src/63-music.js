// 63-music.js - the layered soundtrack: six looped stems that come in as the heat goes up.
//
// The stems (HW.musicAssets, 63b) are 8 bars of the same E minor vamp at 120 BPM. All six run
// all the time, started on one clock tick with the same loop points, so they can never drift:
// "adding the bass" only means opening its gain on a bar line. LUKEWARM is the lounge alone;
// BOILING is everything. A bust drags the whole band down like a stopped tape, then starts
// all six again together from bar one.
//
// Graph: stem -> gain -> mix -> low-pass -> glue compressor -> mood -> duck -> out -> speakers
//        low-pass -> send -> hall -> mood;   stings -> pan -> out (they skip the filter).
// Its own AudioContext (60-audio.js keeps its one private), built only inside a user gesture.
// Every entry point is wrapped: a music failure is silence, never an exception in the game
// loop. It reads the sim and writes nothing back. No assets means no context and no work.
(function (HW) {
  'use strict';
  const P = {
    out: 0.15,                                  // the whole band, -16 dB: just under the rolling cars, far under a crash
    stings: 2.2,                                // the stings sit a little in front of the band
    // target loudness per stem (dB RMS): the files are levelled to these once decoded
    rms: { lounge: -20, bass: -21, drums: -20, guitar: -23, brass: -23, perc: -26 },
    // gain of each stem at each heat level: the lounge steps back as the band arrives
    mix: [
      { lounge: 1 },
      { lounge: 0.95, bass: 0.9 },
      { lounge: 0.62, bass: 1, drums: 0.85 },
      { lounge: 0.55, bass: 1, drums: 0.95, guitar: 0.85 },
      { lounge: 0.5, bass: 1, drums: 1, guitar: 0.9, brass: 0.95 },
      { lounge: 0.5, bass: 1, drums: 1, guitar: 1, brass: 1, perc: 1 },
    ],
    lights: { drums: 0.8, perc: 1 },             // race lights: just the rattle, waiting
    lp: [2600, 5200, 9000, 13000, 16000, 20000],
    sting: { nearMiss: 0.5, bank: 0.85, bust: 0.8, levelUp: 0.7, boil: 0.45 },   // boil: the kettle
    gap: { nearMiss: 0.7, bank: 0.5, bust: 1.2, levelUp: 1.5 },     // s between two of a kind
    combo: [1, 1.189, 1.335, 1.498, 1.335, 1.189], // near misses in a row walk up and down an E minor pentatonic
    stopFor: 0.8, restAfter: 0.35,              // the bust: tape stop, then a breath of nothing
  };
  const STEMS = ['lounge', 'bass', 'drums', 'guitar', 'brass', 'perc'];
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>';
  const ON = ICON + '</svg>', OFF = ICON + '<path d="M3 3l18 18"/></svg>';

  let ctx = null, N = null, broken = false, errors = 0, inited = false, loading = false, gesture = false;
  let enabled = true, volume = 0.8, assets = null, bar = 2, beat = 0.5;
  let t0 = 0;                                   // the context time of bar one of the current start
  let bustEnd = 0, busted = false, cur = null, sleepAt = 0, audible = null, lastTick = 0, combo = 0, comboT = -9;
  const stems = {}, stings = {}, lastSting = {}, buttons = new Set(), played = {};
  const load = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } };
  if (load('hw.music') === '0') enabled = false;
  { const v = parseFloat(load('hw.musicVol')); if (v >= 0 && v <= 1) volume = v; }

  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const quiet = (p) => { if (p && p.catch) p.catch(() => {}); };
  function fail(e) {
    errors++;
    if (errors <= 3) console.warn('[music]', (e && e.message) || e);
    if (errors > 40 && !broken) { broken = true; try { ctx.close(); } catch (_) { /* nothing left to do */ } }
  }
  const safe = (fn) => (...a) => { if (broken) return undefined; try { return fn(...a); } catch (e) { fail(e); return undefined; } };

  // ---------------------------------------------------------------- the graph
  const gainN = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  function hall() {                             // a two second dark tail for slow motion
    const sr = ctx.sampleRate, n = Math.floor(2 * sr), b = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        lp += (0.06 + 0.4 * Math.exp(-t / 0.3)) * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.exp(-t / 0.5) * Math.min(1, t / 0.01);
      }
    }
    return b;
  }
  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { broken = true; return; }
    ctx = new AC({ latencyHint: 'playback' });
    N = { mix: gainN(1), lp: ctx.createBiquadFilter(), glue: ctx.createDynamicsCompressor(), mood: gainN(1), duck: gainN(1), out: gainN(0), send: gainN(0.05), hall: ctx.createConvolver(), sting: gainN(1) };
    N.lp.type = 'lowpass'; N.lp.frequency.value = P.lp[0]; N.lp.Q.value = 0.5;
    const g = N.glue; g.threshold.value = -16; g.knee.value = 12; g.ratio.value = 2; g.attack.value = 0.02; g.release.value = 0.22;
    N.hall.buffer = hall();
    N.mix.connect(N.lp); N.lp.connect(g); g.connect(N.mood); N.mood.connect(N.duck); N.duck.connect(N.out); N.out.connect(ctx.destination);
    N.lp.connect(N.send); N.send.connect(N.hall); N.hall.connect(N.mood); N.sting.connect(N.out); N.sting.gain.value = P.stings;
    document.addEventListener('visibilitychange', tick);
  }
  // build and resume only inside a gesture; keep asking until the browser lets it run
  const onGesture = safe(() => {
    gesture = true;
    if (!HW.musicAssets) return;                // tick() finds the assets later; the next gesture starts them
    if (!ctx) build();
    if (!ctx) return;
    if (wanted() && ctx.state !== 'running') quiet(ctx.resume());
    if (ctx.state === 'running') for (const t of ['pointerdown', 'pointerup', 'keydown']) removeEventListener(t, onGesture, true);
    decode();
  });

  // ---------------------------------------------------------------- the files
  function bytes(b64) {
    const s = atob(b64), n = s.length, a = new Uint8Array(n);
    for (let i = 0; i < n; i++) a[i] = s.charCodeAt(i);
    return a.buffer;
  }
  function level(buf, from, to) {               // RMS and peak of a stretch, read every 7th sample
    let ss = 0, pk = 0, n = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c), b = Math.min(d.length, Math.floor(to * buf.sampleRate));
      for (let i = Math.floor(from * buf.sampleRate); i < b; i += 7) { const x = d[i]; ss += x * x; n++; if (x > pk) pk = x; else if (-x > pk) pk = -x; }
    }
    return { rms: Math.sqrt(ss / Math.max(1, n)), pk };
  }
  // a short file is padded with silence: a clamped loop end would pull that stem out of time
  function atLeast(buf, secs) {
    const n = Math.ceil(secs * buf.sampleRate) + 1;
    if (buf.length >= n) return buf;
    const b = ctx.createBuffer(buf.numberOfChannels, n, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) b.getChannelData(c).set(buf.getChannelData(c));
    return b;
  }
  function decode() {
    if (assets || loading || !ctx || !HW.musicAssets) return;
    loading = true;
    const A = HW.musicAssets, S = A.stems || {}, G = A.stings || {};
    beat = 60 / (A.bpm || 120); bar = beat * 4;
    const from = +A.loopStart || 0, len = +A.loopLen || bar * (A.bars || 8);
    const one = (b64) => Promise.resolve().then(() => ctx.decodeAudioData(bytes(b64)));
    Promise.all([
      ...STEMS.filter((k) => S[k]).map((k) => one(S[k]).then((raw) => {
        const buf = atLeast(raw, from + len), l = level(buf, from, from + len);
        const trim = l.rms > 1e-5 ? clamp(Math.pow(10, P.rms[k] / 20) / l.rms, 0.2, 5) : 1;
        stems[k] = { buf, trim, g: gainN(0), src: null, a: 0, b: 0, s: 0, e: 0 };
        stems[k].g.connect(N.mix);
      }, fail)),
      ...Object.keys(P.sting).filter((k) => G[k]).map((k) => one(G[k]).then((buf) => {
        const l = level(buf, 0, buf.duration);
        stings[k] = { buf, trim: l.pk > 1e-4 ? clamp(0.8 / l.pk, 0.2, 4) : 1 };
      }, fail)),
    ]).then(safe(() => {
      assets = { from, len };
      if (Object.keys(stems).length) begin(ctx.currentTime + 0.12);
      tick();
    }));
  }

  // ---------------------------------------------------------------- transport
  // one start time, one loop, for every stem: this is what keeps them sample-locked
  function begin(at) {
    for (const k in stems) {
      const s = stems[k], src = ctx.createBufferSource();
      src.buffer = s.buf; src.loop = true; src.loopStart = assets.from; src.loopEnd = assets.from + assets.len;
      src.connect(s.g); src.start(at, assets.from);
      s.src = src;
      s.a = s.b = 0; s.s = s.e = at;            // silent until arrange() opens it
    }
    t0 = at; cur = null;
  }
  // the gain is an equal-power ramp a -> b over s..e; the same formula reads it back at any time
  const gainAt = (s, t) => { const u = s.e > s.s ? clamp((t - s.s) / (s.e - s.s), 0, 1) : t >= s.s ? 1 : 0; return Math.sqrt(s.a * s.a + (s.b * s.b - s.a * s.a) * u); };
  function fade(s, to, from, till) {
    const now = ctx.currentTime, p = s.g.gain, v = gainAt(s, now);
    p.cancelScheduledValues(0); p.setValueAtTime(v * s.trim, now);
    s.a = v; s.b = to; s.s = Math.max(from, now + 0.005); s.e = Math.max(till, s.s + 0.03);
    p.setValueAtTime(v * s.trim, s.s);
    for (let i = 1; i <= 12; i++) { const t = s.s + (s.e - s.s) * i / 12; p.linearRampToValueAtTime(gainAt(s, t) * s.trim, t); }
  }
  const gridAfter = (t, q) => t0 + Math.ceil((t - t0) / q - 1e-6) * q;
  // slow = on bar lines over half a bar; quick = on the eighth note (race lights last 1.5 s);
  // fresh = the band has just started, so its first downbeat must be there
  function arrange(mix, quick, fresh) {
    const now = ctx.currentTime, q = quick ? beat / 2 : bar, len = quick ? 0.1 : bar / 2;
    for (const k in stems) {
      const s = stems[k], to = mix[k] || 0, v = gainAt(s, now);
      // already there or on its way (unless its way is a slow one and the lights are on)
      if (Math.abs(s.b - to) < 1e-3 && (!quick || s.e <= now + beat)) continue;
      if (fresh) fade(s, to, now, Math.max(t0, now + 0.08));
      else if (to > 0 && v > 0.02) fade(s, to, now, now + len);   // only a change of balance: no need to wait
      else if (to > v) {                           // arriving: fade up INTO the line, so the downbeat lands whole
        const line = gridAfter(now + Math.min(len, 0.45) + 0.03, q);
        fade(s, to, Math.max(now, line - len), line);
      } else { const line = gridAfter(now + 0.03, q); fade(s, to, line, line + len); }
    }
  }

  // ---------------------------------------------------------------- what should be playing
  function wanted() { return enabled && !document.hidden && !(HW.audio && HW.audio.enabled === false); }
  function scene() {
    // after a bust the band comes back one player a bar, however fast the heat returns
    const cap = busted ? Math.max(0, Math.floor((ctx.currentTime - t0) / bar + 0.6)) : 5;
    if (cap >= 5) busted = false;
    const lv = Math.min(cap, clamp((HW.heat && HW.heat.level) | 0, 0, 5)), race = HW.sim && HW.sim.race, main = HW.main || {};
    const r = { mode: 'play', level: lv, mix: P.mix[lv], lp: P.lp[lv], gain: 1, verb: 0.05, quick: false };
    if ((HW.title && HW.title.isOpen) || (HW.showroom && HW.showroom.active)) {
      r.mode = HW.title && HW.title.isOpen ? 'title' : 'showroom';
      r.mix = P.mix[1]; r.lp = 6000; r.gain = 0.9; r.verb = 0.12;
      return r;
    }
    if (race && (race.state === 'staged' || race.state === 'countdown')) {
      r.mode = 'lights'; r.mix = P.lights; r.lp = 3500; r.quick = true;
    } else if (race && race.state === 'running') {
      r.mode = 'race'; const l = Math.min(cap, Math.max(4, lv)); r.mix = P.mix[l]; r.lp = P.lp[l]; r.quick = true;
    }
    // another room: the band carries on behind a door
    const away = HW.builderUI && HW.builderUI.panel ? 'builder' : HW.photo && HW.photo.on ? 'photo' : HW.replay && HW.replay.active ? 'replay' : main.paused ? 'paused' : null;
    if (away) { r.mode = away; r.lp = 850; r.gain = 0.55; r.verb = 0.14; if (away === 'builder') r.mix = P.mix[1]; }
    else if (HW.config && HW.config.timeScale < 0.6) { r.mode += '+slow'; r.lp = 500; r.verb = 0.5; r.gain = 1.15; }
    return r;
  }
  function aim(p, v, tc) { if (p._hw === v) return; p._hw = v; p.cancelScheduledValues(0); p.setTargetAtTime(v, ctx.currentTime, tc); }

  // called from the frame loop and from a slow timer (the showroom and builder skip the frame loop)
  const tick = safe(() => {
    lastTick = performance.now();
    if (!ctx) return;
    if (!assets) decode();
    const on = wanted();
    if (on !== audible) { audible = on; aim(N.out.gain, on ? P.out * volume * volume / 0.64 : 0, 0.05); sleepAt = on ? 0 : performance.now() + 350; }
    if (on && gesture && ctx.state !== 'running' && ctx.state !== 'closed') quiet(ctx.resume());
    // asleep, the context's clock stops too: the band picks up exactly where it left off
    if (sleepAt && performance.now() > sleepAt) { sleepAt = 0; if (ctx.state === 'running') quiet(ctx.suspend()); }
    if (!assets || !t0) return;
    const now = ctx.currentTime;
    if (now < bustEnd) return;
    if (combo && now - comboT > 4) combo = 0;
    const s = scene(), was = cur;
    if (!was || was.mix !== s.mix) arrange(s.mix, s.quick || (was && was.quick), !was);
    cur = s;
    const sink = was && s.lp < was.lp;
    aim(N.lp.frequency, Math.min(s.lp, ctx.sampleRate * 0.45), sink ? 0.09 : 0.3);
    aim(N.mood.gain, s.gain, 0.15);
    aim(N.send.gain, s.verb, 0.2);
  });

  // ---------------------------------------------------------------- moments
  // the bust: all six rates ride the same ramp, so they stay locked on the way down. Coming back
  // up would leave the bar grid somewhere odd, so they start again together from bar one.
  function bust() {
    if (!assets || !t0 || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime, end = now + P.stopFor, back = end + P.restAfter;
    if (now < bustEnd) return;
    for (const k in stems) {
      const s = stems[k], p = s.src.playbackRate;
      p.setValueAtTime(1, now); p.linearRampToValueAtTime(0.06, end); s.src.stop(end + 0.02);
      const v = gainAt(s, now), g = s.g.gain;   // drop any fade still waiting for its bar line
      g.cancelScheduledValues(0); g.setValueAtTime(v * s.trim, now); g.setValueAtTime(0, end + 0.03);
    }
    const f = N.lp.frequency, m = N.mood.gain;
    f.cancelScheduledValues(0); f.setTargetAtTime(260, now, 0.22); f._hw = 260;
    m.cancelScheduledValues(0); m.setTargetAtTime(0, now + P.stopFor * 0.55, 0.12); m._hw = 0;
    bustEnd = back - 0.1; busted = true;
    begin(back);
  }
  function duckFor(depth, hold) {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime, p = N.duck.gain;
    p.cancelScheduledValues(0); p.setTargetAtTime(depth, now, 0.012); p.setTargetAtTime(1, now + hold, 0.09);
  }
  // left or right on the screen, from the camera's own right vector
  function panOf(pos) {
    const c = HW.render && HW.render.camera;
    if (!c || !pos) return 0;
    const e = c.matrixWorld.elements, x = pos.x - e[12], y = pos.y - e[13], z = pos.z - e[14], d = Math.hypot(x, y, z) || 1;
    const v = (x * e[0] + y * e[1] + z * e[2]) / d;
    return v === v ? clamp(v * 1.2, -0.7, 0.7) : 0;
  }
  const sting = safe((name, o) => {
    const s = stings[name];
    if (!s || !ctx || ctx.state !== 'running' || !wanted()) return false;
    const now = ctx.currentTime;
    if (now - (lastSting[name] == null ? -99 : lastSting[name]) < P.gap[name]) return false;
    lastSting[name] = now; played[name] = (played[name] || 0) + 1;
    // a level up waits for the next eighth note; everything else answers at once
    const at = name === 'levelUp' && t0 && now > t0 ? gridAfter(now + 0.02, beat / 2) : now;
    const src = ctx.createBufferSource(), g = gainN(P.sting[name] * s.trim * ((o && o.gain) || 1));
    src.buffer = s.buf; src.playbackRate.value = (o && o.rate) || 1; src.connect(g);
    let last = g;
    if (ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = panOf(o && o.pos); g.connect(last); }
    last.connect(N.sting); src.start(at);
    src.onended = () => { try { last.disconnect(); g.disconnect(); } catch (e) { /* already gone */ } };
    return true;
  });
  function subscribe() {
    const on = (t, f) => HW.bus.on(t, safe((e) => f(e || {})));
    on('nearMiss', (e) => {
      if (!ctx) return;
      const rate = P.combo[combo % P.combo.length], soft = 1 - 0.1 * Math.min(combo, 5);   // a busy crossing must not nag
      if (sting('nearMiss', { pos: e.pos, rate, gain: soft })) { combo++; comboT = ctx.currentTime; }
    });
    on('heatBank', () => { if (sting('bank')) duckFor(0.7, 0.5); });
    on('heat', (e) => { if (e.level > e.prev && !(e.level === 5 && sting('boil'))) sting('levelUp'); });
    on('heatBust', () => { combo = 0; sting('bust'); bust(); });
    on('crash', () => duckFor(0.5, 0.3));
    for (const t of ['raceLight', 'raceGo', 'raceDone', 'replay']) on(t, () => tick());
  }

  // ---------------------------------------------------------------- controls
  function sync() {
    for (const b of buttons) {
      b.innerHTML = enabled ? ON : OFF; b.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      b.title = enabled ? 'Music: on' : 'Music: off';
    }
  }
  const setEnabled = (on) => { enabled = !!on; save('hw.music', enabled ? '1' : '0'); sync(); tick(); };
  const setVolume = (v) => {
    v = +v; if (!(v >= 0)) return;
    volume = Math.min(1, v); save('hw.musicVol', String(volume)); audible = null; tick();
  };
  // a ready <button>, styled like the other round ones: append it anywhere
  function button() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'iconbtn panel btn-music'; b.setAttribute('aria-label', 'Music');
    b.addEventListener('click', () => setEnabled(!enabled));
    buttons.add(b); sync();
    return b;
  }
  const db = (x) => (x > 1e-4 ? +(20 * Math.log10(x)).toFixed(1) : -80);
  const stats = safe(() => {
    const now = ctx ? ctx.currentTime : 0, run = !!(assets && t0 && now >= t0), pos = run ? (now - t0) / bar : 0, gains = {};
    for (const k in stems) gains[k] = +gainAt(stems[k], now).toFixed(3);
    return {
      state: ctx ? ctx.state : 'none', ready: !!assets, enabled, volume, audible: !!audible, errors, broken,
      level: cur ? cur.level : 0, mode: now < bustEnd ? 'bust' : cur ? cur.mode : 'none',
      active: Object.keys(gains).filter((k) => gains[k] > 0.01), gains, trims: Object.fromEntries(Object.keys(stems).map((k) => [k, db(stems[k].trim)])),
      bar: run ? (Math.floor(pos) % Math.round(assets.len / bar)) + 1 : 0, beat: run ? +((pos % 1) * 4 + 1).toFixed(2) : 0,
      lowpass: N ? Math.round(N.lp.frequency.value) : 0, mood: N ? +N.mood.gain.value.toFixed(3) : 0, duck: N ? +N.duck.gain.value.toFixed(3) : 1,
      reverb: N ? +N.send.gain.value.toFixed(3) : 0, out: N ? +N.out.gain.value.toFixed(3) : 0, stings: Object.assign({}, played),
    };
  });
  // output level, for the balance against the sound effects (dev tool: read it twice, a beat apart)
  const meter = safe(() => {
    if (!ctx) return null;
    if (!N.ana) { N.ana = ctx.createAnalyser(); N.ana.fftSize = 32768; N.out.connect(N.ana); return null; }
    const d = new Float32Array(N.ana.fftSize); N.ana.getFloatTimeDomainData(d);
    let ss = 0, pk = 0; for (const x of d) { ss += x * x; pk = Math.max(pk, Math.abs(x)); }
    return { rmsDb: db(Math.sqrt(ss / d.length)), peakDb: db(pk) };
  });

  // from the start, ahead of the screens' own key handlers: Enter on the title or on START A HEAT
  // stops there, and a gesture nobody passed on is a band that never comes in
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, onGesture, true);

  HW.music = {
    init: safe(() => {
      if (inited) return;
      inited = true; subscribe();
      setInterval(() => { if (performance.now() - lastTick > 150) tick(); }, 200);
    }),
    update: () => { if (ctx && performance.now() - lastTick > 45) tick(); },
    setEnabled: safe(setEnabled), setVolume: safe(setVolume), sting: (name, o) => sting(name, o) || false, button,
    duck: safe((depth, hold) => duckFor(depth, hold)),     // the announcer dips the band while he talks
    get enabled() { return enabled; }, get volume() { return volume; },
    params: P, stats, meter,
  };
})(window.HW);
