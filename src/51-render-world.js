// 51-render-world.js - the ground everything stands on: an oak floor laid board by board in the
// shader from one photographed veneer (nothing tiles), a hand-tufted indigo race-circuit rug whose
// pile is a photographed carpet turned back into relief (shell layers near the camera), its
// stitched binding and fringe, and dust in the window light. Also HW.tex, the canvas-texture
// helpers the other render files use. The scans come from 50a-scans.js.
(function (HW) {
  const tex = (HW.tex = {
    canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
    // height canvas (grey) -> tangent-space normal map canvas
    normalFrom(hc, strength) {
      const w = hc.width, h = hc.height;
      const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
      const out = tex.canvas(w, h), ctx = out.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
      const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
        const l = Math.hypot(dx, dy, 1);
        const i = (y * w + x) * 4;
        d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return out;
    },
    three(canvas, { repeat = 1, srgb = true, aniso = 8 } = {}) {
      const T = window.THREE;
      const t = new T.CanvasTexture(canvas);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(repeat, repeat);
      t.anisotropy = aniso;
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      return t;
    },
  });

  // ---------------------------------------------------------------- oak floor
  // One photographed strip of oak veneer, 91 x 23 cm, that wraps both ways. The boards themselves
  // are laid by the shader: each board takes its own random window of this strip, so no two match
  // and nothing tiles when the room is seen from above.
  const WORLD_VARYING = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoomPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoomPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  };
  const NOISE = `
    float rHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float rNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(rHash(i), rHash(i + vec2(1,0)), f.x), mix(rHash(i + vec2(0,1)), rHash(i + vec2(1,1)), f.x), f.y); }`;

  function oakMaterial() {
    const T = window.THREE;
    const grain = HW.scans.tex('oak', { srgb: true, aniso: 12 });
    // oil gone amber with age, under a varnish that hands and socks have dulled in places
    const m = new T.MeshPhysicalMaterial({ color: 0xb29468, roughness: 0.52, metalness: 0, clearcoat: 0.42, clearcoatRoughness: 0.2, specularIntensity: 0.5 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uGrain = { value: grain }; s.uniforms.uWear = { value: HW.scans.wear() };
      WORLD_VARYING(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vRoomPos; uniform sampler2D uGrain, uWear; ${NOISE}
          const float BW = 11.0;   // board width, cm
          vec2 oakSeam; float oakId, oakLum, oakFade, oakPore; vec4 oakWear;`)
        .replace('#include <map_fragment>', `
          vec2 op = vRoomPos.xz;
          float row = floor(op.y / BW), rr = rHash(vec2(row, 7.0));
          float len = 88.0 + 46.0 * rr, along = op.x + rr * 311.0;
          float brd = floor(along / len);
          vec2 inB = vec2(along - brd * len, op.y - row * BW);
          oakId = rHash(vec2(row * 3.1 + 11.0, brd * 5.7 + 3.0));
          float id2 = rHash(vec2(brd + 91.0, row + 17.0));
          // explicit gradients: the jump in uv between boards must not pick a tiny mip
          vec2 gs = vec2(1.0 / 91.5, 1.0 / 22.9);
          vec2 guv = op * gs + vec2(oakId * 7.31, id2 * 5.17);
          vec2 gdx = dFdx(op) * gs, gdy = dFdy(op) * gs;
          vec3 oak = textureGrad(uGrain, guv, gdx, gdy).rgb;
          oakLum = dot(oak, vec3(0.33));
          // honest board-to-board variation: a little value, a breath of hue
          oak *= 0.80 + 0.36 * oakId;
          oak = mix(oak * vec3(0.96, 0.96, 0.95), oak * vec3(1.04, 0.95, 0.84), id2);
          oak *= 0.92 + 0.16 * rNoise(op * 0.021);
          // signed distance to the long seam (y) and the butt joint (x)
          vec2 dE = min(inB, vec2(len, BW) - inB);
          vec2 sgn = vec2(inB.x < len * 0.5 ? 1.0 : -1.0, inB.y < BW * 0.5 ? 1.0 : -1.0);
          vec2 px = max(fwidth(op), vec2(0.004));
          vec2 gap = 1.0 - smoothstep(vec2(0.045), vec2(0.045) + px * 1.2, dE);
          gap *= clamp(vec2(0.10) / px, 0.0, 1.0);
          oakFade = clamp(0.25 / max(px.x, px.y), 0.0, 1.0);
          oakSeam = (1.0 - smoothstep(0.02, 0.17, dE)) * sgn * oakFade;
          oak *= 1.0 - 0.34 * (1.0 - smoothstep(0.0, 0.6, min(dE.x, dE.y))) * oakFade;
          // open pores and pale scuffs, only where a pixel is fine enough to hold them
          float fine = 1.0 - smoothstep(0.012, 0.03, px.y);   // a pore is 0.3 mm: gone before it can sparkle
          oakPore = smoothstep(0.66, 0.86, rNoise(vec2(op.x * 2.6 + oakId * 91.0, op.y * 34.0))) * fine;
          oakWear = textureGrad(uWear, op / 31.0 + vec2(oakId, id2) * 0.37, dFdx(op) / 31.0, dFdy(op) / 31.0);
          oakWear = mix(vec4(0.08, 0.08, 0.3, 0.08), oakWear, oakFade);      // from afar only the average is left
          oak *= 1.0 - 0.38 * oakPore;
          oak = mix(oak, oak * 1.3 + 0.01, oakWear.g * 0.35 * oakFade);          // fine scratches show pale wood
          oak = mix(oak, vec3(0.30, 0.27, 0.23), oakWear.a * 0.22 * oakFade);      // crumbs and lint
          oak = mix(oak, vec3(0.022, 0.012, 0.006), max(gap.x, gap.y) * 0.9);
          diffuseColor.rgb *= oak;`)
        .replace('#include <roughnessmap_fragment>', `
          float roughnessFactor = roughness + 0.10 * (oakId - 0.5) + 0.7 * (0.27 - oakLum) + 0.12 * (rNoise(vRoomPos.xz * 0.07) - 0.5) + 0.2 * oakPore + 0.12 * oakWear.b;
          roughnessFactor = clamp(roughnessFactor, 0.3, 0.9);`)
        // the varnish itself: smeared, scratched, worn dull along the walkways, gone in the seams
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
          float dull = rNoise(vRoomPos.xz * 0.018 + 5.0);
          material.clearcoatRoughness = clamp(0.12 + 0.24 * dull + 0.30 * oakWear.b * oakWear.b + 0.25 * oakWear.g + 0.35 * oakWear.a, 0.08, 0.8);
          material.clearcoat *= 1.0 - 0.8 * smoothstep(0.1, 0.6, max(abs(oakSeam.x), abs(oakSeam.y)));`)
        .replace('#include <normal_fragment_maps>', `
          // bevels lean away from the seam; the open grain is a shallow furrow
          vec3 oakN = vec3(-oakSeam.x * 0.45, 1.0, -oakSeam.y * 0.45);
          float gl2 = dot(textureGrad(uGrain, guv + vec2(0.0, 1.5 / 512.0), gdx, gdy).rgb, vec3(0.33));
          oakN.z += (gl2 - oakLum) * 1.1 * oakFade;
          oakN.xz += (vec2(rNoise(vRoomPos.xz * 0.11), rNoise(vRoomPos.zx * 0.11 + 40.0)) - 0.5) * 0.022;
          normal = normalize((viewMatrix * vec4(normalize(oakN), 0.0)).xyz);`);
      HW.probe.use(s);
    };
    return m;
  }

  // ---------------------------------------------------------------- the rug
  // A hand-tufted "race circuit" rug: an indigo field, and a sweep of blue speed stripes that
  // comes in off the left edge, takes one big right-hand turn round the set and leaves again,
  // with a single camel-gold pinstripe. Colour on one canvas, pile height on a smaller one
  // (the grooves carved between colours are shorn wool, so they are height, not ink).
  const RW = 190, RH = 150, RX = 0, RZ = 6, PILE = 0.3, TOP = 0.05;
  const STRIPES = [                                       // [outer radius, inner radius, colour]
    [64, 52, '#263c70'], [50.6, 48.9, '#b08548'], [47.4, 39.4, '#36548a'], [38, 33, '#233766'], [31.6, 29.8, '#3a588c'],
  ];
  function rugCanvases(rng) {
    const w = 2048, k = w / RW, h = Math.round(RH * k), k2 = 1024 / RW;
    const col = tex.canvas(w, h), hgt = tex.canvas(1024, Math.round(RH * k2));
    const c = col.getContext('2d'), g = hgt.getContext('2d');
    c.scale(k, k); g.scale(k2, k2);
    const cx = 121, cy = RH / 2;
    c.fillStyle = '#1a2447'; c.fillRect(0, 0, RW, RH);
    g.fillStyle = '#fff'; g.fillRect(0, 0, RW, RH);
    const uturn = (x, r) => { x.beginPath(); x.moveTo(-6, cy - r); x.lineTo(cx, cy - r); x.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2); x.lineTo(-6, cy + r); };
    const carve = (path, wd) => {
      path(c); c.strokeStyle = 'rgba(7,10,26,0.62)'; c.lineWidth = wd; c.stroke();
      path(g); g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = wd * 1.1; g.stroke();
    };
    // a darker bed for the stripes, then the stripes (the field stays plain: it reads as shadow)
    uturn(c, 47); c.strokeStyle = '#171f40'; c.lineWidth = 37; c.stroke();
    for (const [ro, ri, colr] of STRIPES) {
      uturn(c, (ro + ri) / 2); c.strokeStyle = colr; c.lineWidth = ro - ri; c.stroke();
      carve((x) => uturn(x, ro), 0.34); carve((x) => uturn(x, ri), 0.34);
    }
    // a quiet frame: one darker band, carved, inside the binding
    const frame = (inset, wd, st) => { c.strokeStyle = st; c.lineWidth = wd; c.strokeRect(inset, inset, RW - 2 * inset, RH - 2 * inset); };
    frame(1.7, 3.4, '#121935');
    carve((x) => { x.beginPath(); x.rect(3.5, 3.5, RW - 7, RH - 7); }, 0.34);
    // hand-dyed yarn never takes the colour evenly: faint bands across the weft (abrash)
    for (let y = 0; y < RH;) {
      const t = 0.4 + rng() * 2.6;
      c.fillStyle = rng() < 0.5 ? `rgba(0,0,12,${rng() * 0.027})` : `rgba(150,175,255,${rng() * 0.014})`;
      c.fillRect(0, y, RW, t); y += t;
    }
    // where it has been brushed one way or the other, the nap turns lighter or darker
    for (let i = 0; i < 26; i++) {
      const bx = rng() * RW, by = rng() * RH, br = 10 + rng() * 24, light = rng() < 0.5;
      const gr = c.createRadialGradient(bx, by, br * 0.2, bx, by, br), a = 0.015 + rng() * 0.018;
      gr.addColorStop(0, light ? `rgba(140,165,235,${a})` : `rgba(0,0,14,${a * 1.7})`); gr.addColorStop(1, light ? 'rgba(140,165,235,0)' : 'rgba(0,0,14,0)');
      c.fillStyle = gr; c.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    return { col, hgt };
  }

  // The photographed pile in one texture: r brightness (1 = average), g height, ba the slope of the
  // surface toward +X and +Z, in the relief's true proportions (20 cm of carpet, PILE deep).
  const SCAN = 20;
  function pileTexture() {
    const T = window.THREE, P = HW.scans.pixels('pile'), H = HW.scans.pixels('pileH', P.width, P.height), w = P.width, h = P.height;
    const out = new Uint8Array(w * h * 4), hd = H.data, k = PILE / (SCAN / w) / 2 / 255;
    let mean = 0;
    for (let i = 0; i < w * h; i++) mean += P.data[i * 4];
    mean /= w * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, at = (a, b) => hd[(((b + h) % h) * w + ((a + w) % w)) * 4];
      out[i] = Math.min(255, P.data[i] / mean * 100);
      out[i + 1] = hd[i];
      out[i + 2] = 128 + 127 * Math.max(-1, Math.min(1, (at(x - 1, y) - at(x + 1, y)) * k));
      out[i + 3] = 128 + 127 * Math.max(-1, Math.min(1, (at(x, y - 1) - at(x, y + 1)) * k));
    }
    const t = new T.DataTexture(out, w, h, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 12; t.needsUpdate = true;
    return t;
  }

  // Every layer of the rug, base and pile, uses this one material recipe, so near and far match.
  // Close to the camera each shell keeps only the wool that reaches its height, which gives the
  // tufts real parallax; the base is the pile seen from further off, and the shadow at the roots.
  function rugMaterial(map, hgt, pile, layer) {
    const T = window.THREE;
    const m = new T.MeshStandardMaterial({ map, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
    m.customProgramCacheKey = () => 'rug3' + (layer ? 'shell' : 'base');
    const reach = (m.userData.reach = { value: new T.Vector4(0, 0, 0, 80) });     // the part of the rug this layer is drawn on
    m.onBeforeCompile = (s) => {
      s.uniforms.uCut = { value: hgt }; s.uniforms.uPile = { value: pile }; s.uniforms.uH = { value: layer }; s.uniforms.uReach = reach;
      WORLD_VARYING(s);
      if (layer) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uReach;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>
          vec2 in_ = clamp(position.xy, uReach.xy - uReach.z, uReach.xy + uReach.z); vMapUv = in_ / vec2(${(RW - 0.3).toFixed(1)}, ${(RH - 0.3).toFixed(1)}) + 0.5;`)
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(in_, 0.0);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vRoomPos; uniform sampler2D uCut, uPile; uniform float uH; uniform vec4 uReach; ${NOISE}
          // the scan covers 20 cm: two copies, shifted differently from place to place, trade places
          // along the tufts' own outlines, so no patch of carpet is ever seen twice
          vec4 pileAt(vec2 p, vec2 dx, vec2 dy, float pick){
            float l = floor(pick), f = pick - l;
            vec4 a = textureGrad(uPile, p + sin(vec2(3.0, 7.0) * l), dx, dy), b = textureGrad(uPile, p + sin(vec2(3.0, 7.0) * (l + 1.0)), dx, dy);
            return mix(a, b, smoothstep(0.35, 0.65, f + (b.g - a.g) * 0.35));
          }
          vec4 wool;`)
        .replace('#include <map_fragment>', `
          float camD = distance(cameraPosition, vRoomPos);
          float nearK = 1.0 - smoothstep(40.0, 80.0, camD);
          ${layer ? 'if (nearK <= 0.0 || camD > uReach.w * (0.84 + 0.16 * rHash(gl_FragCoord.xy + uH * 13.0))) discard;' : ''}
          // a stripe is dyed tuft by tuft: its edge wanders with them, a millimetre or two either way
          vec2 mdx = dFdx(vMapUv), mdy = dFdy(vMapUv), wob = vec2(rNoise(vRoomPos.xz * 1.25), rNoise(vRoomPos.zx * 1.25 + 17.0)) - 0.5;
          wob = wob * 0.20 + (vec2(rNoise(vRoomPos.xz * 3.7 + 5.0), rNoise(vRoomPos.zx * 3.7 + 31.0)) - 0.5) * 0.30;
          vec2 mapAt = vMapUv + wob / vec2(${RW.toFixed(1)}, ${RH.toFixed(1)});
          float cut = textureGrad(uCut, mapAt, mdx, mdy).r;
          vec2 pp = vRoomPos.xz / ${SCAN.toFixed(1)}, pdx = dFdx(pp), pdy = dFdy(pp);
          float pick = rNoise(vRoomPos.xz * 0.055) * 7.0;
          wool = pileAt(pp, pdx, pdy, pick);
          float tall = wool.g * mix(0.4, 1.0, cut);
          ${layer ? `// a tuft's edge is a brush of fibres: fray it, or the layers show as contour lines
          float fray = rHash(floor(vRoomPos.xz * 95.0) + uH * 7.0) + rHash(gl_FragCoord.xy + uH * 31.0) - 1.0;
          if (tall * nearK < uH + fray * 0.085) discard;` : ''}
          diffuseColor *= textureGrad(map, mapAt, mdx, mdy);
          // the yarn's own light and shade, darker at the roots, with slow drifts of dye
          float shade = wool.r * 2.55;
          shade = mix(shade, 1.0, 0.18) * mix(0.62, 1.16, smoothstep(0.05, 0.75, tall));
          // tufts lean over one another: a short look toward the sun finds the ones in the way
          float hs = textureGrad(uPile, pp + sin(vec2(3.0, 7.0) * floor(pick + 0.5)) + vec2(-0.0115, 0.0085), pdx, pdy).g;
          shade *= 1.0 - 0.42 * clamp((hs - wool.g) * 1.9, 0.0, 1.0);
          float drift = 0.91 + 0.18 * rNoise(vRoomPos.xz * 0.35) * (0.6 + 0.8 * rNoise(vRoomPos.xz * 0.06));
          diffuseColor.rgb *= shade * drift;
          // several dye lots are twisted into one yarn
          float strand = rNoise(vRoomPos.xz * vec2(5.1, 6.3)) - 0.5;
          diffuseColor.rgb *= 1.0 + vec3(0.30, 0.08, -0.14) * strand;
          // dyed wool is never as pure as ink: pull the colour in
          diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.02, 1.0, 1.02), diffuseColor.rgb, 0.70);
          // low sun is orange and would grey the indigo out: the blue yarns are dyed to survive it
          diffuseColor.rgb *= diffuseColor.b > diffuseColor.r ? vec3(0.80, 0.88, 0.97) : vec3(1.0);
          // wool catches light along its tips when you look across it
          float graze = pow(1.0 - abs(normalize(cameraPosition - vRoomPos).y), 3.0);
          diffuseColor.rgb += diffuseColor.rgb * vec3(0.9, 0.95, 1.1) * graze * 0.25 * smoothstep(0.2, 0.8, tall);`)
        .replace('#include <normal_fragment_maps>', `
          vec2 lean = (wool.ba - 0.50196) * 2.0;
          normal = normalize((viewMatrix * vec4(normalize(vec3(lean.x, 0.85, lean.y)), 0.0)).xyz);`)
        // no gloss on wool: a full-strength Fresnel edge greys the indigo at low angles
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = 0.0; material.specularColorBlended = vec3(0.0);');
    };
    return m;
  }

  // the binding: a rolled, whip-stitched edge, stitches 2.6 mm apart
  function stitchTile() {
    const c = tex.canvas(64, 64), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 64, 0);
    g.addColorStop(0, '#3a3a3a'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#3a3a3a');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return c;
  }
  function binding(group) {
    const T = window.THREE, x = RW / 2, z = RH / 2, r = 1.3, sh = new T.Path();
    sh.moveTo(-x + r, -z); sh.lineTo(x - r, -z); sh.absarc(x - r, -z + r, r, -Math.PI / 2, 0); sh.lineTo(x, z - r); sh.absarc(x - r, z - r, r, 0, Math.PI / 2);
    sh.lineTo(-x + r, z); sh.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI); sh.lineTo(-x, -z + r); sh.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5);
    const pts = [];
    for (const p of sh.getPoints(8)) { const v = new T.Vector3(p.x, 0, p.y); if (!pts.length || pts[pts.length - 1].distanceTo(v) > 0.01) pts.push(v); }
    if (pts[0].distanceTo(pts[pts.length - 1]) < 0.05) pts.pop();
    // straight segments between the points: a Catmull curve would bow the long sides
    const path = new T.CurvePath();
    for (let i = 0; i < pts.length; i++) path.add(new T.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
    const geo = new T.TubeGeometry(path, 420, 0.29, 8, true);
    const st = tex.three(stitchTile());
    st.repeat.set(Math.round((RW + RH) * 2 / 0.26), 1);
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x2a3d72, map: st, bumpMap: st, bumpScale: 1.2, roughness: 0.95 }));
    m.position.set(RX, -0.2, RZ); m.castShadow = m.receiveShadow = true;
    group.add(m);
  }

  // fringe on the two short ends: knotted hanks of undyed wool, splayed on the boards
  function fringe(group, rng) {
    const T = window.THREE, P = [], N = [], I = [], C = [];
    const strand = (pts, r0, r1, shade) => {
      const base = P.length / 3, seg = 3;
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, r = r0 + (r1 - r0) * i / (pts.length - 1);
        for (let q = 0; q < seg; q++) {
          const an = q / seg * Math.PI * 2, u = Math.cos(an), v = Math.sin(an);
          N.push(-dz / l * u, v, dx / l * u); P.push(p[0] - dz / l * u * r, p[1] + v * r, p[2] + dx / l * u * r); C.push(shade, shade, shade);
        }
      });
      for (let i = 0; i < pts.length - 1; i++) for (let q = 0; q < seg; q++) {
        const a = base + i * seg + q, b = base + i * seg + (q + 1) % seg; I.push(a, a + seg, b, b, a + seg, b + seg);
      }
    };
    strand([[-0.1, 0.24, 0], [0.35, 0.2, 0], [0.62, 0.17, 0]], 0.13, 0.11, 0.95);
    strand([[0.5, 0.17, 0], [0.7, 0.18, 0], [0.92, 0.15, 0]], 0.2, 0.19, 0.82);     // the knot
    const n = HW.render.quality === 'low' ? 3 : 4;      // bends per thread: 264 hanks of 13 threads add up
    for (let k = 0; k < 13; k++) {
      const s = (k - 6) / 6, w = 0.16 + rng() * 0.3, len = 3.3 + rng() * 1.1, ph = rng() * 6, pts = [];
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push([0.8 + t * len, 0.14 * (1 - t) + 0.055 + (k % 2) * 0.05, s * (0.08 + t * 0.44) + Math.sin(t * 6.5 + ph) * w * t]); }
      strand(pts, 0.058, 0.034, 0.8 + rng() * 0.25);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const per = 132, im = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: 0xcdbb98, vertexColors: true, roughness: 1, side: T.DoubleSide }), per * 2);
    const o = new T.Object3D(), tint = new T.Color();
    for (let i = 0; i < per * 2; i++) {
      const right = i < per, n = i % per;
      o.position.set(RX + (right ? 1 : -1) * RW / 2, -0.45, RZ - RH / 2 + 1.4 + n * (RH - 2.8) / (per - 1));
      o.rotation.set(0, (right ? 0 : Math.PI) + (rng() - 0.5) * 0.34, 0);
      o.scale.set(0.86 + rng() * 0.26, 1, 0.85 + rng() * 0.4);
      o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, tint.setRGB(1, 0.97 + rng() * 0.05, 0.92 + rng() * 0.1).multiplyScalar(0.66 + rng() * 0.36));
    }
    im.receiveShadow = true;
    group.add(im);
  }

  // ---------------------------------------------------------------- dust in the sun
  // All motion is in the vertex shader. The CPU only hands over where the four fastest cars
  // are and how hard they are pushing air, eased so a car's wake lingers for a second.
  function dustMotes(group, rng) {
    const T = window.THREE, n = 620, P = new Float32Array(n * 3), A = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      P[i * 3] = (rng() - 0.5) * 170; P[i * 3 + 1] = 1 + Math.pow(rng(), 1.4) * 62; P[i * 3 + 2] = 6 + (rng() - 0.5) * 140;
      A[i * 3] = rng(); A[i * 3 + 1] = rng(); A[i * 3 + 2] = rng();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('aRnd', new T.BufferAttribute(A, 3));
    const wake = [0, 1, 2, 3].map(() => new T.Vector4(0, -99, 0, 0));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uWake: { value: wake }, uFocus: { value: 80 }, uPx: { value: 1000 }, uGobo: { value: (HW.render && HW.render.gobo) || new Float32Array([0, 0, 1, 1]) } },
      vertexShader: `
        attribute vec3 aRnd; uniform float uT, uFocus, uPx; uniform vec4 uWake[4], uGobo; varying float vA;
        void main(){
          vec3 p = position; float t = uT * (0.10 + 0.12 * aRnd.x);
          p += vec3(sin(t + aRnd.y * 40.0) * 5.0 + uT * 0.35, sin(t * 0.8 + aRnd.z * 40.0) * 3.0, cos(t * 0.9 + aRnd.x * 40.0) * 5.0);
          p.x = mod(p.x + 85.0, 170.0) - 85.0;
          for (int i = 0; i < 4; i++) {
            vec3 d = p - uWake[i].xyz; float k = uWake[i].w * exp(-dot(d, d) / 160.0);
            p += k * (normalize(d + 0.001) * 3.4 + vec3(sin(uT * 5.0 + aRnd.x * 30.0), 1.6, cos(uT * 4.3 + aRnd.y * 30.0)) * 1.5);
          }
          p.y = max(p.y, 0.6);
          // slide down the sun ray to the floor: lit only where that ray came through the panes
          vec2 q = p.xz + vec2(95.0, -70.0) / 150.0 * p.y;
          // (the same window the sun light uses, HW.render.gobo, so motes and panes agree)
          q = (q - uGobo.xy) / uGobo.z;
          float s = mod(q.y + q.x * 0.7368 + 101.0, 202.0) - 101.0;
          float beam = (1.0 - smoothstep(64.0, 72.0, abs(s))) * smoothstep(-70.0, -62.0, q.x) * (1.0 - smoothstep(70.0, 78.0, q.x));
          beam *= 1.0 - 0.8 * (1.0 - smoothstep(1.0, 3.4, min(abs(abs(s) - 23.8), min(abs(q.x - 25.7), abs(q.x + 20.4)))));
          beam = max(beam, 1.0 - uGobo.w);
          vec4 mv = viewMatrix * vec4(p, 1.0); float dist = max(-mv.z, 0.1);
          // out of focus a mote swells and thins, like the disc a macro lens makes of it
          float coc = clamp(abs(dist - uFocus) / uFocus, 0.0, 1.6);
          float size = (0.06 + 0.10 * aRnd.y * aRnd.y) * (1.0 + 5.0 * coc);
          // forward scatter: brightest looking toward the light
          float fwd = 0.35 + 0.65 * pow(clamp(dot(normalize(p - cameraPosition), normalize(vec3(-95.0, 150.0, 70.0))) * 0.5 + 0.5, 0.0, 1.0), 2.0);
          float tw = 0.55 + 0.45 * sin(uT * (0.8 + aRnd.z * 1.7) + aRnd.x * 50.0);
          float sz = size * uPx / dist;
          vA = beam * fwd * tw * 2.4 / (1.0 + 9.0 * coc * coc) * smoothstep(3.0, 9.0, dist) * min(1.0, sz * sz / 7.0);      // a far mote fades: it never becomes one lit pixel
          gl_PointSize = clamp(sz, 3.4, 34.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = vA * (1.0 - smoothstep(0.1, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, a); }`,
    });
    const pts = new T.Points(g, m);
    pts.frustumCulled = false; pts.renderOrder = 5;
    group.add(pts);
    return { pts, m, wake };
  }

  HW.world = {
    build(scene) {
      const T = window.THREE, rng = HW.rng(4242), group = new T.Group();

      const size = 1400;
      const floor = new T.Mesh(new T.PlaneGeometry(size, size), oakMaterial());
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.45;
      floor.receiveShadow = true;
      group.add(floor);

      // rug: 190 x 150 cm. The physics floor is y = 0; the pile stands a hair proud of it, so
      // whatever rests on the rug sinks into the wool a fraction instead of hovering over it.
      const rc = rugCanvases(rng);
      const map = tex.three(rc.col, { repeat: 1, aniso: 12 }), hgt = tex.three(rc.hgt, { repeat: 1, srgb: false }), pile = pileTexture();
      const geo = new T.PlaneGeometry(RW - 0.3, RH - 0.3);
      const lay = (k, y) => {
        const m = new T.Mesh(geo, rugMaterial(map, hgt, pile, k));
        m.rotation.x = -Math.PI / 2; m.position.set(RX, y, RZ); m.receiveShadow = true;
        group.add(m); return m;
      };
      const base = lay(0, TOP - PILE);
      const shells = [], L = 14;
      // Drawn from the tips down, so the depth test spares the layers beneath, and after everything
      // solid: drawn first, the wool behind the hub was lit fourteen times over and then painted out
      // (the crash camera took three and a half times as long). The boards under the rug come last.
      for (let i = L; i >= 1; i--) { const m = lay(i / L, TOP - PILE + PILE * i / L); m.renderOrder = 1 + L - i; m.userData.i = i; shells.push(m); }
      base.renderOrder = L + 1; floor.renderOrder = L + 2;
      binding(group);
      fringe(group, rng);
      const dust = dustMotes(group, rng);

      scene.add(group);
      let ink = null;                      // the dye at (x, z), 0..1 sRGB, or null off the rug
      const rugPixels = (x, z) => {
        const u = (x - RX) / (RW - 0.6) + 0.5, v = (z - RZ) / (RH - 0.6) + 0.5, w = rc.col.width, h = rc.col.height;
        if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return null;
        ink = ink || rc.col.getContext('2d').getImageData(0, 0, w, h).data;
        const i = (Math.floor(v * h) * w + Math.floor(u * w)) * 4;
        return [ink[i] / 255, ink[i + 1] / 255, ink[i + 2] / 255];
      };
      Object.assign(HW.world, { group, floor, rug: base, shells, dust, rugPixels });
      return group;
    },

    // once a frame: which pile layers are worth drawing, and the dust
    update(dt, sim) {
      const W = HW.world, R = HW.render;
      if (!W.shells) return;
      const cam = R.camera, p = cam.position, q = R.quality;
      const dx = Math.max(0, Math.abs(p.x - RX) - RW / 2), dz = Math.max(0, Math.abs(p.z - RZ) - RH / 2);
      const near = Math.hypot(dx, p.y, dz) < 80, step = q === 'high' ? 1 : q === 'medium' ? 2 : 4;
      // The layers are 0.2 mm apart, finer than a pixel from a hand's length away. Up close all of them are
      // drawn; further off every second, then every fourth, each only on the patch of rug in its reach
      for (const s of W.shells) {
        const n = 14 - s.userData.i, R = n % 2 ? 24 : n % 4 ? 46 : 80, h = Math.max(0, p.y);
        s.visible = near && n % step === 0 && h < R;
        if (s.visible) s.material.userData.reach.value.set(p.x - RX, RZ - p.z, Math.sqrt(R * R - h * h), R);
      }
      const D = W.dust;
      D.pts.visible = q !== 'low';
      if (!D.pts.visible) return;
      const u = D.m.uniforms, d = Math.min(dt || 0, 0.1);
      u.uT.value += d;
      const f = HW.cam && HW.cam.focusDist;
      u.uFocus.value += ((f > 1 ? f : Math.max(8, p.length())) - u.uFocus.value) * Math.min(1, d * 6);
      u.uPx.value = R.renderer.domElement.height * 0.5 * cam.projectionMatrix.elements[5];
      const cars = sim && sim.cars;
      if (!cars) return;
      for (let i = 0; i < 4; i++) {
        const w = D.wake[i], c = cars[i];
        const v = c && c.pos && c.vel ? Math.min(1, Math.hypot(c.vel.x, c.vel.y, c.vel.z) / 250) : 0;
        if (v > 0.05) { const e = Math.min(1, d * 9); if (w.y < -50) w.set(c.pos.x, c.pos.y, c.pos.z, 0); w.x += (c.pos.x - w.x) * e; w.y += (c.pos.y - w.y) * e; w.z += (c.pos.z - w.z) * e; }
        w.w += (v - w.w) * Math.min(1, d * (v > w.w ? 8 : 0.9));
      }
    },
  };
})(window.HW);
