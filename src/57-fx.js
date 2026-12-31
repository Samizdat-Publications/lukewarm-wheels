// 57-fx.js - particles and light for crashes, landings, launches and near misses, plus the
// instant replay.
// Effects: one pooled, instanced particle batch (one draw call, no allocation once running).
// Every particle is a quad whose shader decides what it is: a hot spark that stretches along
// its path, a soft puff of rug dust, a tumbling chip of paint or paper, a glow, a thin ring,
// or a printed starburst lying flat on the track (the near miss). Colours are premultiplied, so light that adds and paper that covers share the batch.
// A crash also flashes one pooled point light. Everything scales with the closing speed.
// Replay: the sim keeps the last 12 s of car poses at 60 Hz (Sim.snapshot); a replay pauses
// the sim and plays the last few seconds back at half or quarter speed through the
// director's cameras, centred on the most recent crash.
(function (HW) {
  const SPARK = 0, DUST = 1, CHIP = 2, GLOW = 3, RING = 4, BURST = 5;
  const STRIDE = 16;                 // floats per instance in the GPU buffer
  const rnd = HW.rng(571);           // looks only: never the sim's own dice
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const PAPER = [[1, 0.36, 0.05], [0.95, 0.8, 0.18], [0.1, 0.5, 0.75], [0.92, 0.9, 0.84], [0.8, 0.08, 0.1], [0.16, 0.6, 0.36]];

  const VERT = `
    attribute vec4 iPos;   // xyz, kind
    attribute vec4 iDir;   // spark: half streak (world); chip and ring: the way the quad faces
    attribute vec4 iCol;   // rgb, alpha
    attribute vec4 iDat;   // size, spin, age 0..1, seed
    varying vec2 vUv; varying vec4 vCol; varying vec4 vDat; varying float vKind; varying float vY;
    void main() {
      vY = 9.0;
      vUv = position.xy * 2.0; vCol = iCol; vDat = iDat; vKind = iPos.w;
      vec3 p = iPos.xyz;
      vec4 mv;
      if (iPos.w < 0.5) {
        vec4 a = viewMatrix * vec4(p, 1.0);
        vec3 d = (viewMatrix * vec4(iDir.xyz, 0.0)).xyz;
        vec2 ax = length(d.xy) > 1e-4 ? normalize(d.xy) : vec2(1.0, 0.0);
        a.xyz += d * vUv.x;
        a.xy += (vec2(-ax.y, ax.x) * vUv.y + ax * vUv.x) * iDat.x;
        mv = a;
      } else if (iPos.w > 1.5 && iPos.w < 2.5 || iPos.w > 3.5) {
        vec3 n = normalize(iDir.xyz);
        vec3 t = normalize(abs(n.y) < 0.9 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n));
        vec3 b = cross(n, t);
        float c = cos(iDat.y), s = sin(iDat.y);
        vec2 q = vec2(c * vUv.x - s * vUv.y, s * vUv.x + c * vUv.y) * iDat.x;
        if (iPos.w < 2.5) {                       // paper and paint catch the low sun as they turn
          q.y *= 0.62;
          float l = abs(dot(n, normalize(vec3(-95.0, 150.0, 70.0))));
          vCol.rgb *= 0.35 + 1.25 * l * l;
        }
        if (iPos.w > 3.5 && abs(n.y) < 0.9) vY = p.y + t.y * q.x + b.y * q.y;
        mv = viewMatrix * vec4(p + t * q.x + b * q.y, 1.0);
      } else {
        float c = cos(iDat.y), s = sin(iDat.y);
        mv = viewMatrix * vec4(p, 1.0);
        vec2 q = vec2(c * vUv.x - s * vUv.y, s * vUv.x + c * vUv.y) * iDat.x;
        mv.xy += q;
        vY = p.y + dot(viewMatrix[1].xy, q);       // height above the floor: soft sprites melt into it
        mv.z += iPos.w < 1.5 ? 0.6 : 1.5;          // lift soft sprites off the surface they sit on
        vCol.a *= smoothstep(2.0, 9.0, -mv.z);     // a puff on the lens is only fog
      }
      gl_Position = projectionMatrix * mv;
    }`;
  const FRAG = `
    varying vec2 vUv; varying vec4 vCol; varying vec4 vDat; varying float vKind; varying float vY;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      float a = 0.0, cover = 0.0; vec3 col = vCol.rgb;
      float r = length(vUv);
      if (vKind < 0.5) {                            // spark: white-hot head, tapered tail
        float head = smoothstep(-1.0, 0.9, vUv.x);
        // a wire of light, not a leaf: even width, only the tail thins out
        float w = abs(vUv.y) / (0.35 + 0.65 * head);
        a = (1.0 - smoothstep(0.35, 1.0, w)) * (0.12 + 0.88 * head * head) * (1.0 - smoothstep(0.93, 1.0, abs(vUv.x)));
        col = mix(col, vec3(length(col)) * vec3(1.0, 0.86, 0.62), 0.6 * smoothstep(0.6, 0.0, w) * head * head);
      } else if (vKind < 1.5) {                     // dust: a ragged, thinning puff
        float n = n2(vUv * 2.2 + vDat.w * 37.0) * 0.65 + n2(vUv * 5.0 + vDat.w * 91.0) * 0.35;
        a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.9) * smoothstep(1.0, 0.75, r);
        col *= 0.8 + 0.35 * n + 0.12 * vUv.y; cover = 1.0;
      } else if (vKind < 2.5) { a = 1.0; cover = 1.0; }
      else if (vKind < 3.5) { a = max(0.0, 1.0 - r); a = a * a * a; }
      else if (vKind < 4.5) {                       // ring: a crisp thin line, no filled middle
        float e = 0.014 + 0.035 * (1.0 - vDat.z);
        a = smoothstep(1.0, 1.0 - e * 0.4, r) * smoothstep(1.0 - e * 3.0, 1.0 - e * 0.6, r);
      } else {                                      // near miss: ink speed lines and a thin ring
        float t = atan(vUv.y, vUv.x) * 2.2281692, id = floor(t);      // 14 lines round the circle
        float h = h2(vec2(id, floor(vDat.w * 97.0)));
        float r0 = mix(0.34, 0.66, vDat.z), r1 = mix(0.7, 1.0, h);
        float u = clamp((r - r0) / max(0.02, r1 - r0), 0.0, 1.0);
        float w = 0.3 * (1.0 - u) * (1.0 - 0.7 * vDat.z), d = abs(fract(t) - 0.5), k = fwidth(d) + 0.01;
        float line = (1.0 - smoothstep(w - k, w + k, d)) * step(r0, r) * step(r, r1);
        float g = 0.022 * (1.0 - vDat.z) + 0.006, q = fwidth(r) + 0.004;
        float ring = 1.0 - smoothstep(g, g + q, abs(r - r0 + 0.07));
        a = max(line, ring); cover = 1.0;
        col = mix(vCol.rgb, vec3(1.25, 0.5, 0.05), max(u * u, line * smoothstep(0.35, 1.0, d / max(w, 0.01))));
      }
      a *= vCol.a * smoothstep(0.0, 1.6, vY);
      #ifdef DEPTH_ONLY
        if (vKind > 0.5 || a < 0.22) discard;
      #endif
      if (a < 0.003) discard;
      gl_FragColor = vec4(col * a, a * cover);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const FX = (HW.fx = {
    n: 0, max: 0,
    init(scene) {
      const T = window.THREE, q = HW.render.quality;
      FX.scene = scene;
      FX.max = q === 'low' ? 260 : q === 'medium' ? 620 : 1100;
      FX.k = q === 'low' ? 0.35 : q === 'medium' ? 0.65 : 1;
      const N = FX.max;
      // per particle: position, velocity, colour, facing axis and the few numbers its life needs
      FX.P = new Float32Array(N * 24);
      FX.buf = new Float32Array(N * STRIDE);
      const g = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      FX.ib = new T.InstancedInterleavedBuffer(FX.buf, STRIDE, 1);
      FX.ib.setUsage(T.DynamicDrawUsage);
      ['iPos', 'iDir', 'iCol', 'iDat'].forEach((nm, i) => g.setAttribute(nm, new T.InterleavedBufferAttribute(FX.ib, 4, i * 4)));
      g.instanceCount = 0;
      const m = new T.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: T.DoubleSide,
        blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      });
      const mesh = (FX.mesh = new T.Mesh(g, m));
      mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.visible = false;
      // the lens blurs by depth: sparks leave theirs, or it takes them for the wall behind them
      const deep = new T.Mesh(g, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, defines: { DEPTH_ONLY: 1 }, colorWrite: false, depthWrite: true }));
      deep.frustumCulled = false; deep.renderOrder = 21; deep.raycast = () => {};
      mesh.add(deep);
      mesh.isLine2 = true;             // keeps the occlusion pass from drawing it as solid geometry
      mesh.raycast = () => {};
      scene.add(mesh);
      // always in the scene at zero, so no shader is rebuilt at the first crash
      FX.light = new T.PointLight(0xffb060, 0, 70, 2);
      FX.light.position.set(0, 8, 0);
      FX.lightPeak = 0; FX.lightT = 1;
      if (q !== 'low') scene.add(FX.light);

      const on = (n, f) => HW.bus.on(n, (e) => { if (FX.mesh && e) f(e); });
      on('crash', (e) => { FX.lastHit = { t: e.t, a: e.a, b: e.b, pos: { x: e.pos.x, y: e.pos.y, z: e.pos.z }, speed: e.speed }; FX.crash(e); if (HW.cam.kick) HW.cam.kick(Math.min(1, e.speed / 520), e.pos); });
      on('bump', (e) => { if (e.speed > 45) FX.sparks(e.pos, Math.min(0.5, e.speed / 400), 6, null); });
      on('wall', (e) => FX.scrape(e));
      on('land', (e) => { if (e.speed > 26) FX.dustRing(e.car.pos, Math.min(1, e.speed / 130), 7, e.car.vel); });
      on('jump', (e) => { if (e.landed && e.p1) { FX.dustRing(e.p1, Math.min(1, 0.35 + e.air), 12, e.car.vel); if (HW.cam.kick) HW.cam.kick(Math.min(0.5, 0.12 + e.air * 0.5), e.p1); } });
      on('derail', (e) => { if (e.car) FX.sparks(e.car.pos, 0.45, 12, e.car); });
      on('nip', (e) => FX.nip(e));
      on('launch', (e) => FX.launch(e));
      on('whack', (e) => { if (e.pos) { FX.sparks(e.pos, 0.6, 18, e.car); FX.ring(e.pos, 0, 0, 0, 9, 0.28, 1, 0.8, 0.5, 0.7); } });
      on('nearMiss', (e) => FX.nearMiss(e));
      on('record', (e) => FX.confetti(e.car && e.car.pos && e.car.pos.y > -100 ? e.car.pos : null, 90));
      on('heatBank', () => FX.confetti(null, 70));
      on('raceDone', () => FX.confetti(null, 110));
    },

    // one particle; returns its offset in FX.P, or -1 when the pool is full
    // layout: 0-2 pos, 3-5 vel, 6 kind, 7 age, 8 life, 9 size, 10 growth, 11 gravity, 12 drag,
    // 13-15 rgb, 16 alpha, 17 spin, 18 spin rate, 19 streak, 20-22 facing axis, 23 seed
    add(kind, x, y, z, vx, vy, vz, life, size, r, g, b, a) {
      if (FX.n >= FX.max) return -1;
      const P = FX.P, o = FX.n++ * 24;
      P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz;
      P[o + 6] = kind; P[o + 7] = 0; P[o + 8] = life; P[o + 9] = size; P[o + 10] = 0;
      P[o + 11] = 0; P[o + 12] = 0; P[o + 13] = r; P[o + 14] = g; P[o + 15] = b; P[o + 16] = a;
      P[o + 17] = kind === SPARK ? 0 : rnd() * 6.283; P[o + 18] = 0; P[o + 19] = 0.011;
      P[o + 20] = 0; P[o + 21] = 1; P[o + 22] = 0; P[o + 23] = rnd();
      return o;
    },
    tint(car, out) {
      const T = window.THREE;
      FX._c = FX._c || new T.Color();
      FX._c.set((car && ((car.tuned && car.tuned.paint) || (car.entry && car.entry.color))) || 0xffffff);
      out[0] = FX._c.r; out[1] = FX._c.g; out[2] = FX._c.b; return out;
    },
    glow(p, size, life, r, g, b, a) { return FX.add(GLOW, p.x, p.y, p.z, 0, 0, 0, life, size, r, g, b, a); },
    // a ring facing (nx,ny,nz), or the camera when that is all zero
    ring(p, nx, ny, nz, size, life, r, g, b, a) {
      const o = FX.add(RING, p.x, Math.max(0.12, p.y), p.z, 0, 0, 0, life, 1, r, g, b, a);
      if (o < 0) return;
      if (!nx && !ny && !nz) { const c = HW.render.camera.position; nx = c.x - p.x; ny = c.y - p.y; nz = c.z - p.z; }
      FX.P[o + 10] = size; FX.P[o + 20] = nx; FX.P[o + 21] = ny; FX.P[o + 22] = nz;
    },
    sparks(p, k, count, car) {
      const n = Math.max(2, Math.round(count * 1.5 * FX.k)), v = car && car.vel;
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.283), up = R(0.1, 1), sp = R(40, 270) * (0.4 + 0.6 * k), h = Math.sqrt(1 - up * up * 0.8);
        const heat = R(0.75, 1.3);
        const o = FX.add(SPARK, p.x, p.y + 0.8, p.z, Math.cos(a) * h * sp + (v ? v.x * 0.3 : 0), up * sp * 0.75, Math.sin(a) * h * sp + (v ? v.z * 0.3 : 0),
          R(0.18, 0.75) * (0.6 + 0.5 * k), 0.02 + 0.075 * Math.pow(rnd(), 3), 8.5 * heat, 3.6 * heat, 0.6 * heat, 1);
        if (o < 0) return;
        FX.P[o + 11] = 720; FX.P[o + 12] = 1.5; FX.P[o + 19] = R(0.005, 0.019);      // how long the shutter saw it
      }
    },
    chips(p, k, count, car) {
      const c = FX.tint(car, FX._t || (FX._t = [0, 0, 0])), n = Math.round(count * FX.k);
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.283), sp = R(25, 130) * (0.5 + 0.5 * k), bare = rnd() < 0.18;
        const o = FX.add(CHIP, p.x, p.y + 1, p.z, Math.cos(a) * sp, R(50, 190) * (0.5 + 0.5 * k), Math.sin(a) * sp, R(0.7, 1.5), R(0.16, 0.42),
          bare ? 0.7 : c[0], bare ? 0.7 : c[1], bare ? 0.72 : c[2], 1);
        if (o < 0) return;
        FX.P[o + 11] = 800; FX.P[o + 12] = 1.1; FX.P[o + 18] = R(-22, 22);
      }
    },
    dustRing(p, k, count, vel) {
      const n = Math.max(3, Math.round(count * FX.k));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + R(-0.3, 0.3), sp = R(14, 46) * (0.4 + k);
        const o = FX.add(DUST, p.x + Math.cos(a) * 1.4, Math.max(0.3, p.y + 0.4), p.z + Math.sin(a) * 1.4,
          Math.cos(a) * sp + (vel ? vel.x * 0.12 : 0), R(4, 18) * (0.4 + k), Math.sin(a) * sp + (vel ? vel.z * 0.12 : 0), R(0.45, 1), R(1.2, 2.4) * (0.6 + 0.6 * k), 0.5, 0.42, 0.34, 0.11 + 0.1 * k);
        if (o < 0) return;
        FX.P[o + 10] = R(5, 10) * (0.4 + k); FX.P[o + 12] = 3.2; FX.P[o + 18] = R(-1, 1);
      }
    },
    crash(e, quiet) {
      const p = e.pos, k = HW.math.clamp(e.speed / 420, 0.15, 1.5);
      FX.sparks(p, k, 20 + 62 * k, null);
      FX.chips(p, k, 6 + 16 * k, e.a); FX.chips(p, k, 6 + 16 * k, e.b);
      FX.dustRing(p, Math.min(1, k * 0.8), 6 + 10 * k, null);
      FX.glow(p, 7 + 12 * k, 0.13, 5, 3.4, 1.7, 1);
      FX.glow(p, 16 + 24 * k, 0.32, 1.1, 0.42, 0.1, 0.5);
      FX.ring(p, 0, 1, 0, 14 + 24 * k, 0.22 + 0.06 * k, 2, 1.4, 0.8, 0.16);
      FX.flash(p, 1500 * k, 0xffb060);
      if (!quiet) FX.smokeT = 0.7 * k, FX.smokeP = { x: p.x, y: p.y, z: p.z };
    },
    flash(p, peak, col) { FX.light.position.set(p.x, p.y + 4, p.z); FX.light.color.set(col); FX.lightPeak = peak; FX.lightT = 0; },
    // a car rubbing hard along a side wall throws sparks back from the rail
    scrape(e) {
      const c = e.car;
      if (!c || e.speed < 34 || Math.abs(c.v) < 90) return;
      const f = c.frame || {}, s = Math.sign(e.side || 1) * c.wid * 0.5, n = Math.max(1, Math.round(5 * FX.k * Math.min(2, e.speed / 60)));
      for (let i = 0; i < n; i++) {
        const o = FX.add(SPARK, c.pos.x + (f.rx || 0) * s, c.pos.y + (f.ry || 0) * s + 0.7, c.pos.z + (f.rz || 0) * s,
          (f.tx || 0) * c.v * R(0.2, 0.7) + R(-35, 35), (f.ty || 0) * c.v * 0.4 + R(10, 90), (f.tz || 0) * c.v * R(0.2, 0.7) + R(-35, 35), R(0.12, 0.36), R(0.05, 0.11), 4.4, 1.9, 0.35, 1);
        if (o < 0) return;
        FX.P[o + 11] = 700; FX.P[o + 12] = 2;
      }
    },
    // the foam wheels spit a little lint when they grab a car
    nip(e) {
      const c = e.car, f = c && c.frame;
      if (!f || f.rx == null) return;
      for (let s = -1; s <= 1; s += 2) for (let i = 0; i < (FX.k > 0.5 ? 2 : 1); i++) {
        const o = FX.add(DUST, c.pos.x + f.rx * s * 1.7, c.pos.y + 1.2, c.pos.z + f.rz * s * 1.7,
          f.tx * R(20, 90) + f.rx * s * R(10, 30), R(12, 34), f.tz * R(20, 90) + f.rz * s * R(10, 30), R(0.3, 0.55), R(0.6, 1.1), 0.85, 0.78, 0.66, 0.26);
        if (o < 0) return;
        FX.P[o + 10] = R(3, 5); FX.P[o + 12] = 4;
      }
    },
    launch(e) {
      const c = e.car; if (!c) return;
      const k = Math.min(1, (e.strength || 0.5)), f = c.frame || {};
      FX.dustRing(c.pos, 0.4 + 0.6 * k, 12, null);
      FX.ring(c.pos, f.tx || 0, f.ty || 0, f.tz || 0, 12 + 8 * k, 0.26, 2, 1.5, 1, 0.5);
      FX.sparks(c.pos, 0.35 + 0.4 * k, 10 + 14 * k, c);
      if (HW.cam.kick) HW.cam.kick(0.12 + 0.2 * k, c.pos);
    },
    // a close one: a small printed starburst in the plane of the track, gone in 0.3 s, and two
    // puffs off the tyres. Warm ink that covers, not light that glows.
    nearMiss(e) {
      const p = e.pos || (e.a && e.a.pos); if (!p) return;
      // on the running surface: the plane of the car if it is still there, else level
      const A = e.a && e.a.pos, near = A && e.a.mode === 'track' && Math.hypot(p.x - A.x, p.y - A.y, p.z - A.z) < 9;
      const f = (near && e.a.frame) || {}, up = f.ux != null, nx = up ? f.ux : 0, ny = up ? f.uy : 1, nz = up ? f.uz : 0;
      const d = 0.4 - (up ? (p.x - A.x) * nx + (p.y - A.y) * ny + (p.z - A.z) * nz : 2);
      const o = FX.add(BURST, p.x + nx * d, Math.max(0.2, p.y + ny * d), p.z + nz * d, 0, 0, 0, 0.3, 1, 1.3, 1.1, 0.72, 0.95);
      if (o >= 0) { FX.P[o + 10] = 8; FX.P[o + 20] = nx; FX.P[o + 21] = ny; FX.P[o + 22] = nz; }
      FX.dustRing(p, 0.12, 3, null);
    },
    confetti(p, count) {
      const c = HW.cam && HW.cam.controls && HW.cam.controls.target;
      const x = p ? p.x : c ? c.x : 0, y = p ? p.y + 3 : (c ? c.y : 0) + 8, z = p ? p.z : c ? c.z : 0;
      const n = Math.round(count * FX.k);
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.283), sp = R(10, 95), q = PAPER[(rnd() * PAPER.length) | 0];
        const o = FX.add(CHIP, x, y, z, Math.cos(a) * sp, R(90, 250), Math.sin(a) * sp, R(2, 3.6), R(0.55, 1), q[0], q[1], q[2], 1);
        if (o < 0) return;
        FX.P[o + 11] = 150; FX.P[o + 12] = 2.3; FX.P[o + 18] = R(-9, 9); FX.P[o + 19] = 1;   // streak 1: flutters
      }
      if (p) FX.glow(p, 18, 0.4, 1.6, 1, 0.4, 0.6);
    },

    // things that go on while a state lasts: a smoulder after a crash, air streaks in a jump, embers
    ambient(dt) {
      const sim = HW.sim; if (!sim) return;
      FX.acc = Math.min(3, (FX.acc || 0) + dt * 60);
      while (FX.acc >= 1) {
        FX.acc -= 1;
        if (FX.smokeT > 0 && FX.smokeP) {
          FX.smokeT -= 1 / 60;
          if (rnd() < 0.4 * FX.k) { const o = FX.add(DUST, FX.smokeP.x + R(-1.5, 1.5), FX.smokeP.y + 1, FX.smokeP.z + R(-1.5, 1.5), R(-5, 5), R(12, 26), R(-5, 5), R(0.8, 1.4), 1.4, 0.5, 0.45, 0.42, 0.16); if (o >= 0) { FX.P[o + 10] = 5; FX.P[o + 12] = 1.2; FX.P[o + 18] = R(-1, 1); } }
        }
        if (HW.replay.active) continue;
        for (const c of sim.cars) {
          if (!c.jump || c.mode === 'parked' || c.mode === 'retrieving') continue;
          const v = c.vel, sp = Math.hypot(v.x, v.y, v.z); if (sp < 60) continue;
          for (let s = -1; s <= 1; s += 2) {
            const o = FX.add(SPARK, c.pos.x + (v.z / sp) * s * c.wid * 0.6, c.pos.y + R(0.6, 1.6), c.pos.z - (v.x / sp) * s * c.wid * 0.6, v.x * 0.02, v.y * 0.02, v.z * 0.02, 0.3, 0.09, 1.2, 0.95, 0.62, 0.4);
            if (o >= 0) { FX.P[o + 19] = 1; FX.P[o + 12] = -1; }
          }
        }
        const lv = HW.heat ? HW.heat.level || 0 : 0;
        if (lv >= 4 && rnd() < (lv - 3) * 0.3 * FX.k) {
          const c = sim.cars[(rnd() * sim.cars.length) | 0];
          if (c && c.mode === 'track') { const o = FX.add(GLOW, c.pos.x + R(-4, 4), c.pos.y + R(0, 3), c.pos.z + R(-4, 4), R(-8, 8), R(10, 34), R(-8, 8), R(1, 2.2), R(0.5, 0.9), 6, 2, 0.35, 0.9); if (o >= 0) FX.P[o + 12] = 0.6; }
        }
      }
    },

    update(dt) {
      if (!FX.mesh) return;
      const main = HW.main || {}, rp = HW.replay;
      if (rp.active) {
        dt *= rp.stopped() ? 0 : rp.speed;
        // the replay shows the hit again as it passes the moment of impact
        const h = FX.lastHit;
        if (h && rp.t >= h.t && FX.rpT < h.t) FX.crash(h, true);
        FX.rpT = rp.t;
      } else { FX.rpT = Infinity; dt = main.paused ? 0 : dt * (HW.config.timeScale || 1); }
      if (dt > 0) FX.ambient(dt);
      if (FX.lightT < 1) {
        FX.lightT = Math.min(1, FX.lightT + dt / 0.24);
        FX.light.intensity = FX.lightPeak * (1 - FX.lightT) * (1 - FX.lightT);
      }
      const P = FX.P, B = FX.buf;
      for (let i = 0; i < FX.n; i++) {
        const o = i * 24;
        P[o + 7] += dt;
        if (P[o + 7] >= P[o + 8]) {              // dead: the last one takes its place
          FX.n--;
          if (i < FX.n) P.copyWithin(o, FX.n * 24, FX.n * 24 + 24);
          i--; continue;
        }
        const u = P[o + 7] / P[o + 8], kind = P[o + 6], drag = P[o + 12];
        if (drag >= 0) {
          const d = Math.exp(-drag * dt);
          P[o + 3] *= d; P[o + 5] *= d; P[o + 4] = P[o + 4] * d - P[o + 11] * dt;
          if (kind === CHIP && P[o + 19] === 1) { P[o + 3] += Math.sin(P[o + 7] * 7 + P[o + 23] * 40) * 60 * dt; P[o + 5] += Math.cos(P[o + 7] * 6 + P[o + 23] * 70) * 60 * dt; }
          P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
          if (P[o + 1] < 0.1 && P[o + 11] > 0) {  // the floor: sparks skip, chips and paper settle
            P[o + 1] = 0.1; P[o + 4] = Math.abs(P[o + 4]) * (kind === SPARK ? 0.42 : 0.2);
            P[o + 3] *= 0.6; P[o + 5] *= 0.6; P[o + 18] *= 0.5;
          }
        }
        P[o + 17] += P[o + 18] * dt;
        const b = i * STRIDE;
        B[b] = P[o]; B[b + 1] = P[o + 1]; B[b + 2] = P[o + 2]; B[b + 3] = kind;
        let fade = 1, size = P[o + 9], cr = P[o + 13], cg = P[o + 14], cb = P[o + 15];
        if (kind === SPARK) {
          const s = P[o + 19];
          B[b + 4] = P[o + 3] * s; B[b + 5] = P[o + 4] * s; B[b + 6] = P[o + 5] * s;
          const cool = 1 - u; fade = cool; if (drag >= 0) { cg *= 0.35 + 0.65 * cool; cb *= cool; }
        } else if (kind === CHIP) {
          const w = P[o + 17] * 1.3 + P[o + 23] * 6;
          B[b + 4] = Math.sin(w) * 0.9; B[b + 5] = Math.cos(w * 0.8); B[b + 6] = Math.cos(w) * 0.7 + 0.01;
          if (P[o + 1] <= 0.12) { B[b + 4] = 0.05; B[b + 5] = 1; B[b + 6] = 0.05; }
          size *= 1 - Math.max(0, u - 0.85) / 0.15; fade = 1;
        } else if (kind === RING || kind === BURST) {
          const x = 1 - (1 - u) * (1 - u) * (1 - u);
          size = P[o + 10] * (0.12 + 0.88 * x) * 0.5; fade = kind === BURST ? 1 - u * u : (1 - u) * (1 - u);
          B[b + 4] = P[o + 20]; B[b + 5] = P[o + 21]; B[b + 6] = P[o + 22];
        } else if (kind === DUST) { size += P[o + 10] * (1 - (1 - u) * (1 - u)); size *= 0.5; fade = Math.min(1, u * 9) * (1 - u) * (1 - u); }
        else { size *= 0.5; fade = P[o + 8] > 0.9 ? Math.sin(u * 3.14159) * (0.7 + 0.3 * Math.sin(P[o + 7] * 21 + P[o + 23] * 30)) : (1 - u) * (1 - u); }
        if (kind === CHIP) size *= 0.5;
        B[b + 8] = cr; B[b + 9] = cg; B[b + 10] = cb; B[b + 11] = P[o + 16] * fade;
        B[b + 12] = size; B[b + 13] = P[o + 17]; B[b + 14] = u; B[b + 15] = P[o + 23];
      }
      FX.mesh.geometry.instanceCount = FX.n;
      FX.mesh.visible = FX.n > 0;
      if (FX.n) FX.ib.needsUpdate = true;
    },
  });

  // ---------------------------------------------------------------- replay
  const RP = (HW.replay = {
    active: false,
    lastCrash: null,
    init() {
      HW.bus.on('crash', (e) => { if (e.speed > 120) RP.lastCrash = { t: e.t, pos: { ...e.pos }, r: 22 }; });
      // a jump replays round the middle of its flight, framed wide enough for the whole arc
      HW.bus.on('jump', (e) => { if (e.air > 0.1) RP.lastCrash = { t: e.t0 + e.air, pos: { x: (e.p0.x + e.p1.x) / 2, y: Math.max(e.p0.y, e.p1.y), z: (e.p0.z + e.p1.z) / 2 }, r: Math.max(26, e.dist * 0.9) }; });
    },
    available(sim) { return sim.record.buf.length > 90; },
    start(sim, secs = 5, speed = 0.4) {
      if (RP.active || !RP.available(sim) || HW.showroom.active || HW.builderUI.panel) return;
      const buf = sim.record.buf;
      const end = buf[buf.length - 1].t;
      // centre on the last crash if it is recent enough, otherwise the last few seconds
      let t1 = end;
      if (RP.lastCrash && end - RP.lastCrash.t < 10) t1 = Math.min(end, RP.lastCrash.t + 1.6);
      const t0 = Math.max(buf[0].t, t1 - secs);
      RP.frames = buf.filter((f) => f.t >= t0 && f.t <= t1);
      RP.t = t0; RP.t0 = t0; RP.t1 = t1; RP.speed = speed; RP.active = true;
      RP.saved = { mode: HW.cam.mode, car: HW.cam.car, crashCam: HW.cam.crashCam };
      HW.main.hold('replay', true);
      HW.cam.crashCam = false;
      RP.focus = RP.lastCrash && RP.lastCrash.t >= t0 ? RP.lastCrash.pos : null;
      RP.focusR = RP.focus ? RP.lastCrash.r || 22 : 60;
      HW.cam.startBlend();
      HW.bus.emit('replay', { on: true });
    },
    stop() {
      if (!RP.active) return;
      RP.active = false;
      HW.main.hold('replay', false);
      // put every car back where the paused sim really has it
      const sim = HW.sim;
      for (const car of sim.cars) {
        if (car.mode === 'track') HW.trackDynamics.pose(car, car.track || sim.layout.path);
        else if (car.mode === 'free' && sim.fb) HW.freebody.read(sim.fb, car);
        else if (car.mode === 'parked') car.pos.y = -1000;
      }
      HW.cam.crashCam = RP.saved.crashCam;
      if (!(HW.title && HW.title.isOpen)) HW.cam.setMode(RP.saved.mode, RP.saved.car);     // the title has its own view
      HW.bus.emit('replay', { on: false });
    },
    stopped() { return !!(HW.photo && HW.photo.frozen); },     // photo mode's Freeze stops a replay too
    // write the interpolated frame into the cars' poses (the sim is paused; its next step
    // recomputes every pose from its own state, so nothing needs restoring)
    update(dt, sim) {
      if (!RP.active || RP.stopped()) return;
      RP.t += dt * RP.speed;
      if (RP.t >= RP.t1) { RP.stop(); return; }
      const F = RP.frames;
      let i = 0; while (i < F.length - 2 && F[i + 1].t < RP.t) i++;
      const a = F[i], b = F[Math.min(i + 1, F.length - 1)];
      const u = b.t > a.t ? HW.math.clamp((RP.t - a.t) / (b.t - a.t), 0, 1) : 0;
      sim.cars.forEach((car, k) => {
        const A = a.cars[k], B = b.cars[k];
        car._replayVisible = A[8] > 0;
        car.pos.x = A[0] + (B[0] - A[0]) * u; car.pos.y = A[1] + (B[1] - A[1]) * u; car.pos.z = A[2] + (B[2] - A[2]) * u;
        HW.Q.slerp({ x: A[3], y: A[4], z: A[5], w: A[6] }, { x: B[3], y: B[4], z: B[5], w: B[6] }, u, car.quat);
        car._replaySpin = A[7] + (B[7] - A[7]) * u;
        car._replaySeat = (A[9] || 0) + ((B[9] || 0) - (A[9] || 0)) * u;
      });
      sim.power.state.wheelAngle = a.foam + (b.foam - a.foam) * u;
    },
    // camera for the replay: a slow arc around the crash, low and close; with no crash to look
    // at, the whole set as it was framed at the start, drifting a little
    camera(dt) {
      const T = window.THREE, age = RP.t - RP.t0, H = HW.cam.home;
      if (!RP.focus && H) return { pos: H.pos.clone().sub(H.target).applyAxisAngle(new T.Vector3(0, 1, 0), age * 0.02).add(H.target), look: H.target.clone(), up: new T.Vector3(0, 1, 0), fov: 38, near: 0.5 };
      const p = RP.focus || { x: 0, y: 5, z: 0 };
      const a = 0.6 + age * 0.35;
      const r = RP.focusR || 60;
      return { pos: new T.Vector3(p.x + Math.sin(a) * r, p.y + (RP.focus ? 4 + r * 0.25 : 30), p.z + Math.cos(a) * r), look: new T.Vector3(p.x, p.y + 1, p.z), up: new T.Vector3(0, 1, 0), fov: 36, near: 0.2 };
    },
  });
})(window.HW);
