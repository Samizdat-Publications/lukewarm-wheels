// 65-cues.js - small mechanical sounds for the timed heat and the overdrive: a wind-up kitchen
// timer (three beats, ticking for the last ten seconds, a bell) and the motor's cut-out switch.
// All synthesised, no assets. Listens to the bus and touches nothing; follows the sound toggle.
(function (HW) {
  'use strict';
  let ctx = null, out = null, noise = null, broken = false;
  const played = {}, VOL = 0.32;
  const safe = (f) => (...a) => { try { return f(...a); } catch (e) { broken = true; console.warn('[cues]', e && e.message); } };
  const ready = () => !broken && ctx && ctx.state === 'running' && !document.hidden && !(HW.audio && HW.audio.enabled === false);

  const wake = safe(() => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { broken = true; return; }
      ctx = new AC(); out = ctx.createGain(); out.gain.value = VOL; out.connect(ctx.destination);
      noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.25), ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    else for (const t of ['pointerdown', 'keydown']) removeEventListener(t, wake, true);
  });

  // one struck thing: a partial that decays, optionally bending down in pitch
  function ring(f, at, len, vol, bend) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(f, at); if (bend) o.frequency.exponentialRampToValueAtTime(f * bend, at + len);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.02);
  }
  // one scrape or click: a short band of noise
  function hit(f, q, at, len, vol) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(b); b.connect(g); g.connect(out); s.start(at); s.stop(at + len + 0.02);
  }
  const CUE = {
    beat(t) { hit(1900, 5, t, 0.05, 1.1); ring(620, t, 0.13, 0.5, 0.86); },
    go(t) { hit(2600, 4, t, 0.06, 1.2); ring(1240, t, 0.5, 0.4); ring(1865, t, 0.32, 0.18); },
    // the clockwork: a tick and its quieter tock, brisker at the very end
    tick(t, left) { hit(3300, 9, t, 0.03, 1.5); hit(2300, 9, t + 0.5, 0.03, 0.8); if (left <= 3) { hit(3000, 9, t + 0.25, 0.03, 0.8); hit(2300, 9, t + 0.75, 0.03, 0.8); } },
    // a two-cup bell with its hammer rattling between them for most of a second
    bell(t) { for (let i = 0; i < 15; i++) { const f = i % 2 ? 2510 : 2390, v = i > 11 ? 0.2 : 0.3; ring(f, t + i * 0.058, i > 13 ? 1.5 : 0.4, v); ring(f * 2.41, t + i * 0.058, 0.16, v * 0.35); } },
    trip(t) { hit(900, 2, t, 0.09, 1.8); ring(170, t, 0.16, 1.1, 0.5); ring(230, t + 0.05, 1.0, 0.3, 0.22); },
    ready(t) { hit(2100, 6, t, 0.04, 0.9); ring(880, t, 0.1, 0.25); },
  };
  const play = safe((k, x) => { if (!ready()) return; played[k] = (played[k] || 0) + 1; CUE[k](ctx.currentTime + 0.01, x); });

  // from the start, ahead of the screens' own key handlers: Enter on START A HEAT stops there
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, wake, true);

  HW.cues = {
    init() {
      HW.bus.on('sound', (e) => { if (out) out.gain.value = e.on ? VOL : 0; });    // a mute also cuts a bell short
      HW.bus.on('runCount', (e) => play(e.n > 0 ? 'beat' : 'go'));
      HW.bus.on('runTick', (e) => play('tick', e.left));
      HW.bus.on('runEnd', () => play('bell'));
      HW.bus.on('overdrive', (e) => { if (e.state === 'trip' || e.state === 'ready') play(e.state); });
    },
    play,
    stats: () => ({ state: ctx ? ctx.state : 'none', played: Object.assign({}, played), broken }),
  };
})(window.HW);
