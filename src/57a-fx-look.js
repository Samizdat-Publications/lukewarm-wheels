// 57a-fx-look.js - how a particle is drawn, and where it lands. The particles themselves live in
// 57-fx.js; this file holds their one shader, the picture of a puff, and the height map they
// bounce on.
// Soft particles without a second depth pass: the scene is multisampled, so the depth picture the
// lens uses (R.aoPass, tDepth) is a separate, resolved copy, and while a frame is being drawn it
// still holds the frame before. Each puff is projected with that frame's own camera, so nothing
// swims when the view moves. A car that has moved since would leave its old outline in the dust, so
// each one is handed over as a capsule and its move: what the old picture shows inside the capsule
// is looked up where the car is now.
// Dust carries no light of its own: it is lit by the sun (shadow map and window panes included),
// by the room and by the crash flash, so in the shade it is dim and never lifts the blacks.
(function (HW) {
  const SUN = [-95, 150, 70];

  // the same window the sun light uses, taken from the light shader itself so the two agree
  const windowGLSL = (T) => {
    const s = T.ShaderChunk.shadowmap_pars_fragment, a = s.indexOf('uniform vec4 hwGobo;'), b = s.indexOf('#endif', a);
    return a < 0 || b < 0 ? 'float hwWindow(vec3 p){ return 1.0; }\n' : s.slice(a, b);
  };

  const vert = (T) => windowGLSL(T) + `
    attribute vec4 iPos;   // xyz, kind
    attribute vec4 iDir;   // spark: the streak the shutter saw; chip: the way it faces
    attribute vec4 iCol;   // rgb (a spark: heat), alpha
    attribute vec4 iDat;   // size, spin, age 0..1, seed
    attribute vec4 iVel;   // chip: motion blur, 1 for paper; puff: height of the ground under it
    uniform float high; uniform mat4 sunM; uniform sampler2DShadow tSun;
    uniform vec3 sunDir, sunCol, amb, lens; uniform vec4 flash;
    varying vec4 vUv, vCol, vDat; varying vec3 vSun, vAmb, vW; varying float vKind, vY;
    float sunAt(vec3 w) {
      vec3 c = (sunM * vec4(w, 1.0)).xyz;
      float s = c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0 ? 1.0 : texture(tSun, vec3(c.xy, c.z - 0.001));
      return s * hwWindow((viewMatrix * vec4(w, 1.0)).xyz);
    }
    vec3 flashAt(vec3 w) { vec3 d = w - flash.xyz; return vec3(1.0, 0.72, 0.42) * flash.w / (dot(d, d) + 6.0); }
    void main() {
      vUv = vec4(position.xy * 2.0, 0.0, 0.0); vCol = iCol; vDat = iDat; vKind = iPos.w; vY = 9.0;
      vSun = vAmb = vW = vec3(0.0);
      vec3 p = iPos.xyz; vec4 mv;
      float c = cos(iDat.y), s = sin(iDat.y);
      vec2 turn = vec2(c * vUv.x - s * vUv.y, s * vUv.x + c * vUv.y);
      #ifdef DEPTH_ONLY
        if (vKind > 0.5 && vKind < 1.5 || vKind > 2.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      #endif
      if (vKind < 0.5) {
        // a spark: head at p, tail where it was when the shutter opened. Its width is held between
        // a hair and a few pixels, so a near one never swells into a capsule
        vec3 b = (viewMatrix * vec4(p, 1.0)).xyz, a = b - (viewMatrix * vec4(iDir.xyz, 0.0)).xyz;
        a.z = min(a.z, -0.4); b.z = min(b.z, -0.4);
        vec2 d = b.xy / b.z - a.xy / a.z;
        vec2 ax = length(d) > 1e-5 ? -normalize(d) : vec2(1.0, 0.0);
        mv = vec4(mix(a, b, position.x + 0.5), 1.0);
        float px = projectionMatrix[1][1] * high * 0.5 / -mv.z;
        // out of focus it starts a little wider and fainter, or the lens finds too few bright dots to blur
        float blur = abs(-mv.z - lens.x) / -mv.z * lens.y * high;
        float w = iDat.x * px, wc = clamp(w, 0.65, 0.0016 * high), wb = wc + min(blur * 0.2, 0.003 * high);
        mv.xy += (vec2(-ax.y, ax.x) * vUv.y * (wb + 0.9) + ax * vUv.x * wc) / px;
        vDat.x = wb;
        vDat.y = 2.0 * wc + length(d) * projectionMatrix[1][1] * high * 0.5;
        vCol.a *= min(1.0, 0.4 + 0.6 * w / wc) * wc / wb * smoothstep(5.0, 17.0, -b.z);
      } else if (vKind > 1.5 && vKind < 2.5) {
        // out of focus: bigger, softer and fainter, and past a point it leaves no depth (see DEPTH_ONLY)
        float z = max(0.5, -(viewMatrix * vec4(p, 1.0)).z), blur = abs(z - lens.x) / z * lens.y * high;
        vDat.y = min(4.0, 0.45 * max(0.0, blur - 1.0) / (iDat.x * projectionMatrix[1][1] * high * 0.5 / z));
        turn *= 1.0 + vDat.y;
        #ifdef DEPTH_ONLY
          if (blur > 4.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        #endif
        vec3 n = normalize(iDir.xyz);
        vec3 t = normalize(abs(n.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n));
        vec3 q = (t * turn.x + cross(n, t) * turn.y * (iVel.w > 0.5 ? 0.62 : 1.0)) * iDat.x;
        vY = iVel.w;
        // paint, primer, paper: a real surface in the real light, with a glint as it turns over
        vec3 eye = normalize(cameraPosition - p), f = dot(n, eye) > 0.0 ? n : -n;
        if (iVel.w < 0.5 && dot(n, eye) < 0.0) vCol.rgb = mix(vCol.rgb, vec3(0.2, 0.19, 0.18), 0.85);
        float sl = sunAt(p), nl = dot(f, sunDir);
        float g = pow(max(0.0, dot(f, normalize(sunDir + eye))), 40.0);
        vCol.rgb = vCol.rgb * (amb * (0.75 + 0.25 * f.y) + sunCol * sl * (max(nl, 0.0) + (iVel.w > 0.5 ? 0.35 * max(-nl, 0.0) : 0.0)) + flashAt(p)) + sunCol * sl * g * 0.8;
        float len = length(iVel.xyz);
        q += iVel.xyz * (dot(q, iVel.xyz) < 0.0 ? -0.5 : 0.5);
        vCol.a *= iDat.x / (iDat.x + len * 0.3) / (1.0 + vDat.y * (0.7 + 0.4 * vDat.y));
        mv = viewMatrix * vec4(p + q, 1.0);
      } else {
        // a puff or a glow is a ball, not a card: drawn at the front of the ball, and the shader
        // asks how much of the ball stands in front of whatever is behind it
        mv = viewMatrix * vec4(p, 1.0);
        float z = max(0.01, -mv.z), px = projectionMatrix[1][1] * high * 0.5 / z, deep = iDat.x * 0.75;
        vec3 w = p + (vec4(turn * iDat.x, 0.0, 0.0) * viewMatrix).xyz;
        if (vKind < 1.5) {
          w.y = max(w.y, iVel.x + 0.25);
          vec3 d = normalize(p - cameraPosition), l = (viewMatrix * vec4(sunDir, 0.0)).xyz;
          float ph = 0.5 + 0.5 * dot(d, sunDir);
          vSun = sunCol * sunAt(w) * mix(0.17, 0.75, ph * ph * ph);   // dust scatters light onward, toward a lens that faces the sun
          vAmb = amb + flashAt(w) * 0.3;
          vUv.zw = vec2(c * l.x + s * l.y, c * l.y - s * l.x);       // the sun as the picture of the puff sees it
          vCol.w *= 1.0 - smoothstep(0.32, 0.75, iDat.x * px / high); // never a veil over the whole picture
          vY = w.y - iVel.x;
        }
        mv.xy += turn * iDat.x;
        mv.xyz *= max(0.35, 1.0 - deep / z);
        vCol.a *= smoothstep(3.0, 15.0, z);
        vW = (vec4(mv.xyz, 0.0) * viewMatrix).xyz + cameraPosition;
        vDat.x = deep;
        if (vKind < 1.5) vCol.a = min(vCol.a, 0.9);
      }
      gl_Position = projectionMatrix * mv;
    }`;

  const frag = `
    uniform sampler2D tPuff, tDepth; uniform vec2 seenZ; uniform vec3 seenAt; uniform float soft; uniform mat4 seenVP; uniform vec4 carAt[CARS]; uniform vec3 carLie[CARS], carMove[CARS];
    varying vec4 vUv, vCol, vDat; varying vec3 vSun, vAmb, vW; varying float vKind, vY;
    float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    float far(float d) { return seenZ.x * seenZ.y / (seenZ.y - d * (seenZ.y - seenZ.x)); }
    // the point last frame's picture shows on the way to w, and how far off it and w were
    vec3 behind(vec3 w, out vec2 z) {
      vec4 s = seenVP * vec4(w, 1.0); vec2 u = s.xy / s.w * 0.5 + 0.5;
      float d = u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0 ? 1.0 : textureLod(tDepth, u, 0.0).x;
      z = vec2(far(d), s.w);
      return seenAt + (w - seenAt) * z.x / z.y;
    }
    bool onCar(vec3 p, int i) {
      vec3 d = p - carAt[i].xyz;
      d -= carLie[i] * clamp(dot(d, carLie[i]) / carAt[i].w, -1.0, 1.0);
      return dot(d, d) < 4.6;
    }
    // how much of a ball at this pixel is not buried in what stands behind it
    float clear(float r) {
      float low = smoothstep(0.0, 1.4, vY);          // the ground under it, for want of anything better
      if (soft < 0.5) return low;
      vec2 z; vec3 p = behind(vW, z);
      float h = vDat.x * sqrt(max(0.0, 1.0 - r * r)) + 0.2, k = smoothstep(0.0, 1.0, (z.x - z.y - vDat.x + h) / (2.0 * h));
      for (int i = 0; i < CARS; i++) if (carAt[i].w > 0.0) {
        if (k < 1.0 && onCar(p, i)) k = low;
        vec3 w = vW - carMove[i], d = w - carAt[i].xyz;
        if (dot(d, d) > 90.0) continue;
        vec3 c = behind(w, z);
        if (onCar(c, i)) k = min(k, smoothstep(0.0, 1.0, (z.x - z.y - vDat.x + h) / (2.0 * h)));
      }
      return k;
    }
    void main() {
      vec2 q = vUv.xy; float a = 1.0, cover = 1.0, r = length(q); vec3 col = vCol.rgb;
      if (vKind < 0.5) {                            // spark: white at the head, cooling down the tail
        float t = clamp(q.x * 0.5 + 0.5, 0.0, 1.0), tip = min(1.0, (1.0 - t) * vDat.y / (2.6 * vDat.x));
        float y = q.y * (vDat.x + 0.9) / (vDat.x * (0.6 + 0.4 * t) * (0.12 + 0.88 * sqrt(tip * (2.0 - tip))));
        float line = exp(-1.4 * y * y), T = vCol.r * (0.34 + 0.66 * t * sqrt(t));
        a = line * smoothstep(0.0, 0.3, t) * smoothstep(0.0, 0.5, tip);
        col = vec3(1.0, 0.03 + 0.83 * pow(T, 1.9), 0.62 * T * T * T * T) * (0.15 + 17.0 * T * T * T); cover = 0.0;
      } else if (vKind < 1.5) {                     // a puff: its picture, eaten away as it thins
        vec4 t = texture2D(tPuff, (floor(fract(vDat.w * vec2(7.13, 13.7)) * 2.0) + clamp(q * 0.5 + 0.5, 0.01, 0.99)) * 0.5);
        a = t.r * smoothstep(vDat.z - 0.3, vDat.z + 0.5, t.a * 0.45 + t.r * 0.62) * clear(r);
        float n = dot(t.gb * 2.0 - 1.0, vUv.zw);
        col *= (vAmb + vSun * (1.0 + 0.8 * n));
      } else if (vKind < 2.5) {                     // paper is square, a flake of paint is a shard
        q *= 1.0 + vDat.y;
        float e = 1.0 - max(abs(q.x), abs(q.y));
        if (vY < 0.5) { e = 1.0; for (int i = 0; i < 4; i++) { float k = float(i) + vDat.w * 61.0, an = float(i) * 1.571 + h1(k) * 1.3; e = min(e, 0.35 + 0.5 * h1(k + 9.0) - dot(q, vec2(cos(an), sin(an)))); } }
        a = smoothstep(-vDat.y, vDat.y + fwidth(e) + 0.001, e);
      } else { a = max(0.0, 1.0 - r); a *= a; a = a * a * clear(r); cover = 0.0; }   // a glow
      #ifdef DEPTH_ONLY
        // all of it or none: half a depth comes out of the lens as dots. And none with a surface close
        // behind: the lens sees no difference there, but the occlusion pass would shade it as a solid
        if (a < 0.3 || vCol.a < 0.3 || soft < 0.5 || far(texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).x) < 1.0 / gl_FragCoord.w + 6.0) discard;
      #endif
      a *= vCol.a;
      // a bright glow still shows where it is almost nothing; the odd way round also drops a NaN,
      // which the lens would smear over half the picture
      if (!(a * max(1.0, col.r) >= 0.0015)) discard;
      gl_FragColor = vec4(col * a, a * cover);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;
  // four pictures of a puff in one texture: red how thick it is, green and blue which way its
  // surface leans (so the sun can shade it), alpha the grain it breaks up along as it thins
  function puffs(T) {
    const N = 128, S = N * 2, G = 64, rnd = HW.rng(907), lat = new Float32Array(G * G), px = new Uint8Array(S * S * 4), D = new Float32Array(N * N);
    for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    const noise = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), a = xi & 63, b = yi & 63, c = (a + 1) & 63, d = (b + 1) & 63;
      let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const p = lat[b * G + a], q = lat[d * G + a];
      const lo = p + (lat[b * G + c] - p) * u;
      return lo + (q + (lat[d * G + c] - q) * u - lo) * v;
    };
    const fbm = (x, y, oct) => { let s = 0, a = 0.5, w = 0; for (let k = 0; k < oct; k++) { s += a * noise(x, y); w += a; x = x * 2.03 + 11.7; y = y * 2.03 + 5.3; a *= 0.5; } return s / w; };
    for (let t = 0; t < 4; t++) {
      const ox = 7 + t * 13.1, oy = 3 + t * 17.7;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = (i + 0.5) / N * 2 - 1, y = (j + 0.5) / N * 2 - 1;
        if (x * x + y * y > 0.95) { D[j * N + i] = 0; continue; }
        const wx = fbm(x * 1.7 + ox, y * 1.7 + oy, 2) - 0.5, wy = fbm(x * 1.7 + oy, y * 1.7 - ox, 2) - 0.5;
        const n = fbm(x * 2.9 + ox + wx * 1.1, y * 2.9 + oy + wy * 1.1, 4), r = Math.hypot(x + wx * 0.55, y + wy * 0.55);
        const rim = Math.min(1, Math.max(0, (0.98 - Math.hypot(x, y)) / 0.34)), v = Math.min(1, Math.max(0, 0.84 - r * 0.98 + (n - 0.5) * 1.45));
        D[j * N + i] = v * v * (3 - 2 * v) * rim * rim * (3 - 2 * rim);
      }
      const at = (i, j) => D[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const o = (((t >> 1) * N + j) * S + (t & 1) * N + i) * 4, e = 4;
        const gx = at(i - e, j) - at(i + e, j), gy = at(i, j - e) - at(i, j + e), l = Math.hypot(gx, gy, 0.22);
        px[o] = D[j * N + i] * 255; px[o + 1] = 127.5 + 127.5 * gx / l; px[o + 2] = 127.5 + 127.5 * gy / l;
        px[o + 3] = 255 * Math.min(1, Math.max(0, fbm(i / N * 9 + ox, j / N * 9 + oy, 2) * 1.6 - 0.3));
      }
    }
    const tx = new T.DataTexture(px, S, S, T.RGBAFormat);
    tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
    return tx;
  }

  // What lies under a point: a map of the set seen from above, 1 cm to a cell, three storeys deep.
  // Built once per set from the same layout the track is drawn from; reading it allocates nothing.
  function ground(L) {
    const f = {}, pts = [], LAY = 3;
    for (const ch of L.channels || []) {
      const n = Math.ceil((ch.s1 - ch.s0) / 0.8);
      for (let i = 0; i <= n; i++) {
        const s = ch.s0 + (ch.s1 - ch.s0) * i / n;
        ch.track.frame(s, f);
        if (f.uy > 0.6) pts.push(f.px, f.py, f.pz, f.rx, f.ry, f.rz, (ch.track.widthAt ? ch.track.widthAt(s) : L.dims.W) / 2);
      }
    }
    let x0 = -20, x1 = 20, z0 = -20, z1 = 20;
    for (let i = 0; i < pts.length; i += 7) { x0 = Math.min(x0, pts[i] - 4); x1 = Math.max(x1, pts[i] + 4); z0 = Math.min(z0, pts[i + 2] - 4); z1 = Math.max(z1, pts[i + 2] + 4); }
    const cell = Math.max(1, (x1 - x0) / 700, (z1 - z0) / 700), nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell), d = new Float32Array(nx * nz * LAY);
    const put = (x, y, z) => {
      const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); if (i < 0 || j < 0 || i >= nx || j >= nz || !(y > 0.05)) return;
      for (let o = (j * nx + i) * LAY, k = 0; k < LAY; k++) { if (!d[o + k]) { d[o + k] = y; return; } if (Math.abs(d[o + k] - y) < 1.2) { d[o + k] = Math.max(d[o + k], y); return; } }
    };
    for (let i = 0; i < pts.length; i += 7) for (let r = -pts[i + 6]; r <= pts[i + 6]; r += 0.8) put(pts[i] + pts[i + 3] * r, pts[i + 1] + pts[i + 4] * r, pts[i + 2] + pts[i + 5] * r);
    const slab = (cx, cz, hx, hz, y) => { for (let x = Math.max(x0, cx - hx); x <= Math.min(x1, cx + hx); x += cell) for (let z = Math.max(z0, cz - hz); z <= Math.min(z1, cz + hz); z += cell) put(x, y, z); };
    const H = L.hub;
    if (H) {
      slab(0, 0, H.armW, L.dims.Lh, H.deckH); slab(0, 0, L.dims.Lh, H.armW, H.deckH);
      for (const b of [H.island, ...H.housings, H.battery]) slab(b.c[0], b.c[2], b.h[0], b.h[2], b.c[1] + b.h[1]);
    }
    for (const b of L.solids || []) if (!b.q) slab(b.c[0], b.c[2], b.h[0], b.h[2], b.c[1] + b.h[1]);
    // the highest surface at (x, z) that is not above y; 0 is the floor of the room
    return (x, y, z) => {
      const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell); let best = 0;
      if (i < 0 || j < 0 || i >= nx || j >= nz) return 0;
      for (let o = (j * nx + i) * LAY, k = 0; k < LAY; k++) { const v = d[o + k]; if (v > best && v <= y + 0.35) best = v; }
      return best;
    };
  }

  HW.fxLook = { vert, frag, puffs, ground, SUN };
})(window.HW);
