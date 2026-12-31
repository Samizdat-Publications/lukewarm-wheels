// 76-photo.js - photo mode (P): the HUD goes away, the camera stays free (drag to orbit, or
// follow a car), time can be frozen, and Save writes the canvas to a PNG. The canvas is read
// straight after a render in the same task, so it works without preserveDrawingBuffer.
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

  // a viewfinder: four corners at the edge of what is saved (the whole canvas), so it reads as
  // a camera and not as a missing HUD
  const css = `
  #photobar { gap: 7px; padding: 10px 11px 10px 10px; }
  #photobar .lbl { align-self: stretch; display: flex; align-items: center; padding: 0 12px; border-radius: 3px; color: #fff6e2; font-size: 14px; background: radial-gradient(circle, #9d0d14 26%, transparent 30%) 0 0/7px 7px, var(--red); }
  #photobar button { height: 38px; padding: 0 14px; border-color: var(--ink); }
  #ui ~ #photobar button[aria-pressed="true"] { background: var(--ink); color: #fff6e2; }
  #photobar.flash { box-shadow: 0 0 0 4px #fff, 0 0 0 100vmax rgba(255,255,255,.55); }
  .photocrop { position: fixed; inset: 10px; pointer-events: none; display: none; z-index: 19; --c: #fff6e2;
    background: linear-gradient(var(--c) 0 0) 0 0/34px 3px, linear-gradient(var(--c) 0 0) 0 0/3px 34px, linear-gradient(var(--c) 0 0) 100% 0/34px 3px, linear-gradient(var(--c) 0 0) 100% 0/3px 34px,
      linear-gradient(var(--c) 0 0) 0 100%/34px 3px, linear-gradient(var(--c) 0 0) 0 100%/3px 34px, linear-gradient(var(--c) 0 0) 100% 100%/34px 3px, linear-gradient(var(--c) 0 0) 100% 100%/3px 34px;
    background-repeat: no-repeat; filter: drop-shadow(0 1px 2px rgba(20,8,0,.7)); }
  body.photo .photocrop { display: block; }
  @media (max-width: 384px) { #photobar .lbl { display: none; } }
  @media (prefers-reduced-motion: reduce) { #photobar.flash { box-shadow: 0 0 0 4px #fff; } }`;

  const P = (HW.photo = {
    on: false, n: 0,
    init(sim) {
      P.sim = sim;
      P.freezeBtn = h('button', { 'aria-pressed': 'false', onclick: () => P.freeze(), title: 'Stop time (F)' }, 'Freeze');
      P.bar = h('div', { id: 'photobar', class: 'panel', role: 'toolbar', 'aria-label': 'Photo mode' },
        h('span', { class: 'lbl', text: 'Drag to frame' }),
        P.freezeBtn,
        h('button', { class: 'hot', onclick: () => P.save(), title: 'Save a PNG (Enter)' }, 'Save photo'),
        h('button', { onclick: () => P.toggle(false), title: 'Back to the game (P or Esc)' }, 'Done'));
      P.bar.hidden = true;
      const st = document.createElement('style'); st.id = 'photo-css'; st.textContent = css; document.head.append(st);
      document.body.append(h('div', { class: 'photocrop', 'aria-hidden': 'true' }), P.bar);
      addEventListener('keydown', (e) => {
        if (!P.on || e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
        const k = e.key.toLowerCase();
        if (k === 'f') { e.stopImmediatePropagation(); if (!e.repeat) P.freeze(); }
        else if (k === 'enter' && !document.activeElement.matches('#photobar button:focus-visible')) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) P.save(); }
      }, true);
    },
    toggle(force) {
      if (HW.showroom.active && !P.on) return;           // it has the picture, and its card would vanish
      P.on = force != null ? !!force : !P.on;
      document.body.classList.toggle('photo', P.on);
      P.bar.hidden = !P.on;
      if (!P.on && P.frozen) P.freeze(false);
      HW.ui.firstGesture();
    },
    freeze(force) {
      P.frozen = force != null ? !!force : !P.frozen;
      HW.main.hold('photo', P.frozen);
      P.freezeBtn.setAttribute('aria-pressed', P.frozen ? 'true' : 'false');
    },
    save() {
      const cv = document.getElementById('stage');
      let url;
      try { HW.render.render(0); url = cv.toDataURL('image/png'); } catch (e) { console.warn(e); return; }
      const name = 'lukewarm-wheels-' + (P.sim.layout.set.id || 'track') + '-' + (++P.n) + '.png';
      const a = h('a', { href: url, download: name });
      document.body.append(a); a.click(); a.remove();
      if (HW.trophies) HW.trophies.earn('cheese');
      P.bar.classList.add('flash'); setTimeout(() => P.bar.classList.remove('flash'), 300);
    },
  });
})(window.HW);
