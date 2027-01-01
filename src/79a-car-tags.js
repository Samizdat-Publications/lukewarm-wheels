// 79a-car-tags.js - on the big sets the whole track is in the picture and a car is a few pixels.
// A small numbered flag (the garage's number, a dab of the car's paint) stands over any running car
// too small to find, and goes as soon as the car can be seen by itself. Interface only: it lives in
// the reward stickers' layer, so whatever hides those hides these.
(function (HW) {
  const NEAR = 46, FAR = 34;          // px of car length: above the first no flag, below the second a full one
  const css = `
  .ctag { position: absolute; left: 0; top: 0; display: none; will-change: transform; width: 20px; height: 18px; margin: -30px 0 0 -10px; border-radius: 4px; background: #f3e6c8; color: #14203f;
    box-shadow: 0 0 0 1.5px #14203f, 0 3px 5px rgba(35,16,4,.35); font: 700 14px/18px var(--label); text-align: center; border-bottom: 3px solid var(--p, #888); }
  .ctag::after { content: ''; position: absolute; left: 50%; top: calc(100% + 4.5px); width: 1.5px; height: 7px; margin-left: -.75px; background: #14203f; }
  .ctag.me { background: #ffc93c; }`;
  const G = (HW.carTags = {
    init(sim) {
      const layer = HW.heatUI && HW.heatUI.layer;
      if (!layer) return;
      const st = document.createElement('style'); st.textContent = css; document.head.append(st);
      G.v = new window.THREE.Vector3();
      G.list = sim.cars.map((car, i) => { const el = document.createElement('div'); el.className = 'ctag'; el.textContent = i + 1; layer.prepend(el); return { car, el, on: false, o: -1, me: false, p: '' }; });
    },
    update() {
      if (!G.list) return;
      const cam = HW.render.camera, W = innerWidth, H = innerHeight, mode = HW.cam.mode;
      const wide = mode !== 'chase' && mode !== 'onboard' && !(HW.replay && HW.replay.active);
      const f = H / 2 / Math.tan(cam.fov * Math.PI / 360), top = HW.heatUI.box ? HW.heatUI.box.b : 90;
      for (const t of G.list) {
        const c = t.car, out = wide && (c.mode === 'track' || c.mode === 'free');
        let o = 0;
        if (out) {
          G.v.set(c.pos.x, c.pos.y + c.hgt * 0.5, c.pos.z).applyMatrix4(cam.matrixWorldInverse);
          const px = G.v.z < -1 ? c.len * f / -G.v.z : 1e9;
          o = HW.math.clamp((NEAR - px) / (NEAR - FAR), 0, 1);
          if (o > 0) {
            G.v.applyMatrix4(cam.projectionMatrix);
            const x = (G.v.x + 1) / 2 * W, y = (1 - G.v.y) / 2 * H;
            if (x < 12 || x > W - 12 || y < top + 34 || y > H - 12) o = 0;
            else t.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          }
        }
        if (t.on !== o > 0) { t.on = o > 0; t.el.style.display = t.on ? 'block' : 'none'; }
        if (!t.on) continue;
        o = Math.round(o * 20) / 20; if (o !== t.o) t.el.style.opacity = t.o = o;
        const me = HW.ui.followed === c, p = (c.tuned && c.tuned.paint) || c.entry.color;
        if (me !== t.me) { t.me = me; t.el.classList.toggle('me', me); }
        if (p !== t.p) { t.p = p; t.el.style.setProperty('--p', typeof p === 'number' ? '#' + p.toString(16).padStart(6, '0') : p); }
      }
    },
  });
})(window.HW);
