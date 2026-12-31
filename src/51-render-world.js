// 51-render-world.js - the ground everything stands on: a satin oak floor laid board by board
// in the shader (nothing tiles), a hand-tufted indigo race-circuit rug with real pile (shell
// layers near the camera), its stitched binding and fringe, and dust in the window light. Also
// HW.tex, the canvas-texture helpers the other render files use. No image files anywhere.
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
  // One long strip of oak grain, 100 x 16 cm, that wraps both ways. The boards themselves are
  // laid by the shader: each board takes its own random window of this strip, so no two match
  // and nothing tiles when the room is seen from above. RGB = colour, A is unused.
  function grainStrip(rng) {
    const w = 2048, h = 512, c = tex.canvas(w, h), x = c.getContext('2d');
    x.fillStyle = '#a87b4c'; x.fillRect(0, 0, w, h);
    const TAU = Math.PI * 2;
    const line = (gy, amp, f, ph, style, lw) => {
      // whole numbers of waves per strip, so the ends meet
      for (const oy of [0, gy < 30 ? h : gy > h - 30 ? -h : null]) {
        if (oy === null) continue;
        x.strokeStyle = style; x.lineWidth = lw; x.beginPath();
        for (let t = 0; t <= w; t += 32) {
          const y = gy + oy + Math.sin(t / w * TAU * f + ph) * amp + Math.sin(t / w * TAU * (f * 2 + 1) + ph * 2.3) * amp * 0.35;
          if (t) x.lineTo(t, y); else x.moveTo(t, y);
        }
        x.stroke();
      }
    };
    // broad soft figure, then growth rings, then hair-fine pores
    for (let k = 0; k < 46; k++) line(rng() * h, 5 + rng() * 9, 1 + (rng() * 2 | 0), rng() * TAU, rng() < 0.55 ? 'rgba(96,56,26,0.10)' : 'rgba(208,160,104,0.10)', 8 + rng() * 26);
    for (let k = 0; k < 170; k++) line(rng() * h, 2 + rng() * 7, 1 + (rng() * 3 | 0), rng() * TAU, `rgba(${70 + rng() * 26 | 0},${38 + rng() * 14 | 0},${16 + rng() * 8 | 0},${0.06 + rng() * 0.17})`, 0.8 + rng() * 3.4);
    for (let k = 0; k < 4200; k++) {
      const px = rng() * w, py = rng() * h, l = 8 + rng() * 54;
      x.fillStyle = rng() < 0.7 ? `rgba(58,30,12,${0.14 + rng() * 0.3})` : `rgba(222,178,124,${0.08 + rng() * 0.16})`;
      x.fillRect(px, py, l, 0.8 + rng() * 0.9);
    }
    // medullary flecks: the pale dashes that say oak
    for (let k = 0; k < 240; k++) {
      x.fillStyle = `rgba(226,184,130,${0.07 + rng() * 0.12})`;
      x.beginPath(); x.ellipse(rng() * w, rng() * h, 5 + rng() * 14, 1 + rng() * 1.6, (rng() - 0.5) * 0.5, 0, TAU); x.fill();
    }
    return c;
  }

  const WORLD_VARYING = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoomPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRoomPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  };
  const NOISE = `
    float rHash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float rNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(rHash(i), rHash(i + vec2(1,0)), f.x), mix(rHash(i + vec2(0,1)), rHash(i + vec2(1,1)), f.x), f.y); }`;

  function oakMaterial(rng) {
    const T = window.THREE;
    const grain = tex.three(grainStrip(rng), { repeat: 1, aniso: 12 });
    const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, clearcoat: 0.22, clearcoatRoughness: 0.38, specularIntensity: 0.5 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uGrain = { value: grain };
      WORLD_VARYING(s);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vRoomPos; uniform sampler2D uGrain; ${NOISE}
          const float BW = 11.0;   // board width, cm
          vec2 oakSeam; float oakId, oakLum, oakFade, oakPore, oakScuff;`)
        .replace('#include <map_fragment>', `
          vec2 op = vRoomPos.xz;
          float row = floor(op.y / BW), rr = rHash(vec2(row, 7.0));
          float len = 88.0 + 46.0 * rr, along = op.x + rr * 311.0;
          float brd = floor(along / len);
          vec2 inB = vec2(along - brd * len, op.y - row * BW);
          oakId = rHash(vec2(row * 3.1 + 11.0, brd * 5.7 + 3.0));
          float id2 = rHash(vec2(brd + 91.0, row + 17.0));
          // explicit gradients: the jump in uv between boards must not pick a tiny mip
          vec2 gs = vec2(1.0 / 100.0, 1.0 / 16.0);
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
          oakScuff = smoothstep(0.74, 0.92, rNoise(vec2(dot(op, vec2(0.8, 0.6)) * 0.35, dot(op, vec2(-0.6, 0.8)) * 7.0))) * smoothstep(0.45, 0.75, rNoise(op * 0.09 + 13.0)) * oakFade;
          oak *= 1.0 - 0.42 * oakPore; oak = mix(oak, oak * 1.25 + 0.012, oakScuff * 0.5);
          oak = mix(oak, vec3(0.022, 0.012, 0.006), max(gap.x, gap.y) * 0.9);
          diffuseColor.rgb *= oak;`)
        .replace('#include <roughnessmap_fragment>', `
          float roughnessFactor = roughness + 0.10 * (oakId - 0.5) + 0.9 * (0.14 - oakLum) + 0.12 * (rNoise(vRoomPos.xz * 0.07) - 0.5) + 0.2 * oakPore + 0.22 * oakScuff;
          roughnessFactor = clamp(roughnessFactor, 0.3, 0.9);`)
        .replace('#include <normal_fragment_maps>', `
          // bevels lean away from the seam; the open grain is a shallow furrow
          vec3 oakN = vec3(-oakSeam.x * 0.45, 1.0, -oakSeam.y * 0.45);
          float gl2 = dot(textureGrad(uGrain, guv + vec2(0.0, 1.5 / 512.0), gdx, gdy).rgb, vec3(0.33));
          oakN.z += (gl2 - oakLum) * 1.5 * oakFade;
          oakN.xz += (vec2(rNoise(vRoomPos.xz * 0.11), rNoise(vRoomPos.zx * 0.11 + 40.0)) - 0.5) * 0.022;
          normal = normalize((viewMatrix * vec4(normalize(oakN), 0.0)).xyz);`);
    };
    return m;
  }

  // ---------------------------------------------------------------- the rug
  // A hand-tufted "race circuit" rug: an indigo field, and a sweep of blue speed stripes that
  // comes in off the left edge, takes one big right-hand turn round the set and leaves again,
  // with a single camel-gold pinstripe. Colour on one canvas, pile height on a smaller one
  // (the grooves carved between colours are shorn wool, so they are height, not ink).
  const RW = 190, RH = 150, RX = 0, RZ = 6, PILE = 0.15, TOP = 0.05;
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

  // Every layer of the rug, base and pile, uses this one material recipe, so near and far
  // match. The base stands in for the pile at a distance (dark between tufts, a soft sheen);
  // up close the shells grow out of it and it becomes the shadow at the roots.
  function rugMaterial(map, hgt, layer) {
    const T = window.THREE;
    const m = new T.MeshStandardMaterial({ map, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
    m.customProgramCacheKey = () => 'rug' + (layer ? 'shell' : 'base');
    m.onBeforeCompile = (s) => {
      s.uniforms.uPile = { value: hgt }; s.uniforms.uH = { value: layer };
      WORLD_VARYING(s);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vRoomPos; uniform sampler2D uPile; uniform float uH; ${NOISE}
          const float TF = 0.10;    // one tuft, cm
          // distance to the nearest tuft (x), its own random height (y) and shade (z)
          vec3 tuft(vec2 p, float h){
            vec2 q = p / TF; q.x += 0.5 * mod(floor(q.y), 2.0);
            vec2 id = floor(q), f = fract(q) - 0.5;
            float r1 = rHash(id), r2 = rHash(id + 57.0), r3 = rHash(id + 113.0);
            vec2 lean = (vec2(r1, r2) - 0.5) * (0.44 + 0.5 * h) + vec2(0.16, 0.07) * h;
            // the cut end of a tuft is a brush of fibres, not a bead: fray its outline
            float fray = rHash(floor(p / (TF * 0.17) + h * 3.0));
            return vec3(length(f - lean) + (fray - 0.5) * 0.34, r3, 0.5 * r1 + 0.5 * fray);
          }
          // the hand-tufted loops, 3 mm apart: offset from the loop's middle (xy), its shade (z)
          const float LP = 0.30;
          vec3 loopAt(vec2 p){
            vec2 q = p / LP; q.x += 0.5 * mod(floor(q.y), 2.0);
            vec2 id = floor(q); float a = rHash(id + 211.0), b = rHash(id + 307.0);
            return vec3(fract(q) - 0.5 - (vec2(a, b) - 0.5) * 0.3, a);
          }
          vec3 lp; float lpVis;`)
        .replace('#include <map_fragment>', `
          float camD = distance(cameraPosition, vRoomPos);
          float nearK = 1.0 - smoothstep(34.0, 72.0, camD);
          float cut = texture2D(uPile, vMapUv).r;
          lp = loopAt(vRoomPos.xz);
          lpVis = smoothstep(1.3, 3.6, 2.0 * LP / (fwidth(vRoomPos.x) + fwidth(vRoomPos.z)));   // gone before it can shimmer
          vec3 tf;
          ${layer ? `
          if (nearK <= 0.0) discard;
          tf = tuft(vRoomPos.xz, uH);
          float tall = (0.62 + 0.38 * tf.y) * mix(0.28, 1.0, cut) * nearK * (1.0 - 0.9 * dot(lp.xy, lp.xy));
          if (uH > tall || tf.x > 0.56 - 0.30 * uH * uH) discard;
          ` : 'tf = tuft(vRoomPos.xz, 0.0);'}
          #include <map_fragment>
          // two scales of heather: single yarns up close, clumps at arm's length
          float heather = 0.90 + 0.20 * rNoise(vRoomPos.xz * 1.9) * (0.6 + 0.4 * rNoise(vRoomPos.xz * 0.35));
          diffuseColor.rgb *= heather * (1.0 + 0.16 * (lp.z - 0.5) * lpVis);
          // low sun is orange and would grey the indigo out: the blue yarns are dyed to survive it
          diffuseColor.rgb *= diffuseColor.b > diffuseColor.r ? vec3(0.76, 0.87, 0.99) : vec3(1.0);
          ${layer ? 'diffuseColor.rgb *= mix(0.36, 1.12, uH) * (0.76 + 0.48 * tf.z);'
                  : `float px2 = fwidth(vRoomPos.x) + fwidth(vRoomPos.z);
          float vis = smoothstep(1.6, 4.5, 2.0 * TF / px2);   // gone before it can shimmer
          float nub = mix(1.0, 0.72 + 0.56 * (1.0 - smoothstep(0.05, 0.6, tf.x)), vis);
          diffuseColor.rgb *= mix(nub * (1.0 + 0.24 * (tf.z - 0.5) * vis) * (1.0 - 0.5 * smoothstep(0.08, 0.34, dot(lp.xy, lp.xy)) * lpVis), 0.42, nearK);`}
          // wool catches light along its tips when you look across it
          float graze = pow(1.0 - abs(normalize(cameraPosition - vRoomPos).y), 3.0);
          diffuseColor.rgb += diffuseColor.rgb * vec3(0.7, 0.9, 1.3) * graze * 0.2 ${layer ? '* uH' : '* (1.0 - nearK * 0.8)'};`)
        // each loop is a little dome: this is what gives the rug its scale in the sun
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(lp.x, 0.0, lp.y, 0.0)).xyz * 0.9 * lpVis);')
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
    for (let k = 0; k < 13; k++) {
      const s = (k - 6) / 6, w = 0.16 + rng() * 0.3, len = 3.3 + rng() * 1.1, ph = rng() * 6, pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push([0.8 + t * len, 0.14 * (1 - t) + 0.055 + (k % 2) * 0.05, s * (0.08 + t * 0.44) + Math.sin(t * 6.5 + ph) * w * t]); }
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
      im.setColorAt(i, tint.setScalar(0.86 + rng() * 0.16));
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
          vA = beam * fwd * tw * 2.4 / (1.0 + 9.0 * coc * coc) * smoothstep(3.0, 9.0, dist) * min(1.0, sz / 1.5);
          gl_PointSize = clamp(sz, 1.5, 34.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = vA * (1.0 - smoothstep(0.35, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, a); }`,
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
      const floor = new T.Mesh(new T.PlaneGeometry(size, size), oakMaterial(rng));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -0.45;
      floor.receiveShadow = true;
      group.add(floor);

      // rug: 190 x 150 cm. The physics floor is y = 0; the pile stands a hair proud of it, so
      // whatever rests on the rug sinks into the wool a fraction instead of hovering over it.
      const rc = rugCanvases(rng);
      const map = tex.three(rc.col, { repeat: 1, aniso: 12 }), hgt = tex.three(rc.hgt, { repeat: 1, srgb: false });
      const geo = new T.PlaneGeometry(RW - 0.3, RH - 0.3);
      const lay = (k, y) => {
        const m = new T.Mesh(geo, rugMaterial(map, hgt, k));
        m.rotation.x = -Math.PI / 2; m.position.set(RX, y, RZ); m.receiveShadow = true;
        group.add(m); return m;
      };
      const base = lay(0, TOP - PILE);
      const shells = [], L = 11;
      // drawn from the tips down, so the depth test spares the layers beneath
      for (let i = L; i >= 1; i--) { const m = lay(i / L, TOP - PILE + PILE * i / L); m.renderOrder = -1 - i; m.userData.i = i; shells.push(m); }
      base.renderOrder = 0;
      binding(group);
      fringe(group, rng);
      const dust = dustMotes(group, rng);

      scene.add(group);
      Object.assign(HW.world, { group, floor, rug: base, shells, dust });
      return group;
    },

    // once a frame: which pile layers are worth drawing, and the dust
    update(dt, sim) {
      const W = HW.world, R = HW.render;
      if (!W.shells) return;
      const cam = R.camera, p = cam.position, q = R.quality;
      const dx = Math.max(0, Math.abs(p.x - RX) - RW / 2), dz = Math.max(0, Math.abs(p.z - RZ) - RH / 2);
      const near = Math.hypot(dx, p.y, dz) < 72, step = q === 'high' ? 1 : q === 'medium' ? 2 : 4;
      for (const s of W.shells) s.visible = near && (11 - s.userData.i) % step === 0;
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
