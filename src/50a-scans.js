// 50a-scans.js - photographed materials and the photographed room. The pictures live in
// 50a-scan-assets.js as text; HW.scans.load() decodes them once, before the scene is built, and
// after that everything here is synchronous. If a picture will not decode, a plain grey stands in
// for it and the game carries on.
//
//   HW.scans.tex(name, { srgb, aniso })   a repeating texture, shared
//   HW.scans.normal(name, strength)       a normal map made from a height scan
//   HW.scans.wear()                       r lengthwise scratches, g random scratches, b handprints, a dust
//   HW.scans.room()                       the room gloss reflects, as an equirectangular HDR texture
//   HW.scans.cm(name)                     [width, height] one repeat covers
//   HW.scans.pixels(name, w, h)           ImageData, for painting a scan into another canvas
(function (HW) {
  const img = {}, made = {};
  const S = (HW.scans = {
    src: {}, ready: false,
    cm: (name) => (S.src[name] && S.src[name].cm) || [20, 20],

    load() {
      return Promise.all(Object.keys(S.src).map((k) => new Promise((done) => {
        const im = new Image();
        const end = (ok) => { if (ok && im.naturalWidth) img[k] = im; else console.warn('scan did not decode: ' + k); done(); };
        im.onload = () => end(true); im.onerror = () => end(false);
        im.src = S.src[k].d;
      }))).then(() => { for (const k in S.src) S.src[k].d = null; S.ready = true; });
    },

    canvas(name, w, h) {
      const im = img[name], c = document.createElement('canvas');
      c.width = w || (im ? im.naturalWidth : 8); c.height = h || (im ? im.naturalHeight : 8);
      const x = c.getContext('2d', { willReadFrequently: true });
      if (im) x.drawImage(im, 0, 0, c.width, c.height); else { x.fillStyle = '#808080'; x.fillRect(0, 0, c.width, c.height); }
      return c;
    },
    pixels(name, w, h) { const c = S.canvas(name, w, h); return c.getContext('2d').getImageData(0, 0, c.width, c.height); },

    tex(name, { srgb = false, aniso = 8 } = {}) {
      const k = name + (srgb ? '+s' : '');
      return made[k] || (made[k] = HW.tex.three(S.canvas(name), { srgb, aniso }));
    },
    normal(name, strength = 2) {
      const k = name + '+n' + strength;
      return made[k] || (made[k] = HW.tex.three(HW.tex.normalFrom(S.canvas(name), strength), { srgb: false }));
    },

    wear() {
      if (made.wear) return made.wear;
      const T = window.THREE, N = 1024, out = new Uint8Array(N * N * 4);
      ['scratchAlong', 'scratchAny', 'prints', 'dust'].forEach((name, c) => {
        // the lengthwise scan is half as tall as it is wide: lay it twice, so all four share one scale
        const h = name === 'scratchAlong' ? N / 2 : N, d = S.pixels(name, N, h).data;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[(y * N + x) * 4 + c] = img[name] ? d[((y % h) * N + x) * 4] : 0;
      });
      const t = new T.DataTexture(out, N, N, T.RGBAFormat);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
      t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
      return (made.wear = t);
    },

    // two pictures five stops apart make one with the whole range of a sunlit room
    room() {
      if (made.room || !img.roomLo || !img.roomHi) return made.room || null;
      const T = window.THREE, lo = S.pixels('roomLo'), hi = S.pixels('roomHi', lo.width, lo.height), W = lo.width, H = lo.height;
      const lin = new Float32Array(256), out = new Uint16Array(W * H * 4), half = T.DataUtils.toHalfFloat, one = half(1);
      for (let i = 0; i < 256; i++) { const v = i / 255; lin[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const a = (y * W + x) * 4, b = ((H - 1 - y) * W + x) * 4;
        for (let k = 0; k < 3; k++) {
          const l = lin[lo.data[a + k]], u = lin[hi.data[a + k]] * 32, t = Math.min(1, Math.max(0, (l - 0.75) / 0.2));
          out[b + k] = half(l + (Math.max(u, l) - l) * t);
        }
        out[b + 3] = one;
      }
      const t = new T.DataTexture(out, W, H, T.RGBAFormat, T.HalfFloatType);
      t.mapping = T.EquirectangularReflectionMapping; t.magFilter = t.minFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true;
      return (made.room = t);
    },
  });
})(window.HW);
