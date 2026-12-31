// 50c-govern.js - keeps the picture smooth on whatever machine it lands on.
// First it lowers the resolution in small steps, which hardly shows under a lens that blurs most of
// the frame anyway; only when that is not enough does it drop a whole quality level. With room to
// spare it climbs back. If fewer pixels do not help (a display capped at 30, a browser saving
// battery), the graphics card is not the problem and full resolution comes back for good.
// Nothing here is saved: only the player's own choice in Settings is.
(function (HW) {
  const STEPS = [1, 0.86, 0.74, 0.62], WINDOW = 1.2;
  const G = (HW.govern = {
    fps: 0, step: 0, age: 0, t: 0, n: 0, good: 0, from: 0, since: 0, tried: -1, rest: 0, long: 0, done: false,

    // called once per drawn frame with the real time since the last one, in seconds
    frame(dt) {
      G.age += dt;
      G.long = dt > 1 ? G.long + 1 : 0;
      // not start-up (textures, shader compiles), not a hidden tab, not one long hiccup
      if (G.done || G.age < 4 || (G.long && G.long < 3) || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) { G.t = G.n = 0; return; }
      G.t += dt; G.n++;
      if (G.t < WINDOW) return;
      const fps = (G.fps = G.n / G.t);
      G.t = G.n = 0; G.rest = Math.max(0, G.rest - WINDOW);
      if (fps < 48) {
        G.good = 0;
        if (G.tried >= 0 && G.step <= G.tried) { G.rest = 90; G.tried = -1; }      // the last climb was too much
        if (!G.from) { G.from = fps; G.since = 0; }
        if (++G.since > 3 && fps < G.from * 1.1 && fps > 24) { G.done = true; G.go(0); return; }
        if (G.step < STEPS.length - 1) G.go(Math.min(STEPS.length - 1, G.step + (fps < 26 ? 2 : 1)));
        else if (fps < 34) {
          const next = { high: 'medium', medium: 'low' }[HW.render.quality];
          if (next) { G.from = 0; HW.render.setQuality(next, true); G.go(1); } else G.done = true;
        }
        return;
      }
      G.from = 0;
      if (fps > 56 && G.step > 0 && !G.rest) { if (++G.good >= 5) { G.good = 0; G.tried = G.step - 1; G.go(G.step - 1); } } else G.good = 0;
    },
    go(step) {
      if (step === G.step && HW.render.scale === STEPS[step]) return;
      G.step = step; HW.render.scale = STEPS[step]; HW.render.resize();
    },
    // the player picked a level: start again from its full resolution
    reset() { Object.assign(G, { step: 0, age: 2, t: 0, n: 0, good: 0, from: 0, since: 0, tried: -1, rest: 0, done: false }); HW.render.scale = 1; },
  });
})(window.HW);
