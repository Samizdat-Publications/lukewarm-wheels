// 57-fx.js - particles and light for crashes, landings, launches and near misses, plus the
// instant replay.
// Effects: one pooled, instanced particle batch (no allocation once running). Every particle is a
// quad whose shader (57a-fx-look) decides what it is: a spark that streaks along its path and cools,
// a puff of dust lit by the sun, a flake of paint or paper, or a glow. Colours are premultiplied, so
// light that adds and dust that covers share the batch. Sparks and flakes bounce on what is under them (HW.fxLook.ground).
// A crash also flashes one pooled point light for a few frames. Everything scales with the closing
// speed; for prefers-reduced-motion the flash is a glimmer and there is half as much of the rest.
// Replay: the sim keeps the last 12 s of car poses at 120 Hz (Sim.snapshot); a replay pauses
// the sim and plays the last few seconds back at half or quarter speed through the
// director's cameras, centred on the most recent crash.
(function (HW) {
  const SPARK = 0, DUST = 1, CHIP = 2, GLOW = 3;
  const STRIDE = 20;                 // floats per instance in the GPU buffer
  const rnd = HW.rng(571);           // looks only: never the sim's own dice
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const PAPER = [[1, 0.36, 0.05], [0.95, 0.8, 0.18], [0.1, 0.5, 0.75], [0.92, 0.9, 0.84], [0.8, 0.08, 0.1], [0.16, 0.6, 0.36]];
  const CARS = 6;                    // cars on the move that the soft edges of dust allow for
  const FLASH = 0.034;               // seconds for the crash light to fall to a third: gone in five frames
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  const FX = (HW.fx = {
    n: 0, max: 0,
    init(scene) {
      const T = window.THREE, q = HW.render.quality, K = HW.fxLook, S = new T.Vector3(...K.SUN).normalize();
      FX.scene = scene;
      FX.max = q === 'low' ? 260 : q === 'medium' ? 620 : 1100;
      FX.calm = calm();
      FX.k = (q === 'low' ? 0.35 : q === 'medium' ? 0.65 : 1) * (FX.calm ? 0.5 : 1);
      const N = FX.max;
      // per particle: position, velocity, colour, facing axis and the few numbers its life needs
      FX.P = new Float32Array(N * 24);
      FX.buf = new Float32Array(N * STRIDE);
      FX.was = new Float32Array(CARS * 3);
      const g = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      FX.ib = new T.InstancedInterleavedBuffer(FX.buf, STRIDE, 1);
      FX.ib.setUsage(T.DynamicDrawUsage);
      FX.range = { start: 0, count: 0 };
      ['iPos', 'iDir', 'iCol', 'iDat', 'iVel'].forEach((nm, i) => g.setAttribute(nm, new T.InterleavedBufferAttribute(FX.ib, 4, i * 4)));
      g.instanceCount = 0;
      const U = (FX.u = {
        tPuff: { value: K.puffs(T) }, tDepth: { value: null }, soft: { value: 0 }, seenVP: { value: new T.Matrix4() }, seenZ: { value: new T.Vector2(1, 2) }, seenAt: { value: new T.Vector3() },
        carAt: { value: new Float32Array(CARS * 4) }, carLie: { value: new Float32Array(CARS * 3) }, carMove: { value: new Float32Array(CARS * 3) }, high: { value: 900 }, lens: { value: new T.Vector3(1, 0, 0) },
        tSun: { value: null }, sunM: { value: HW.render.key.shadow.matrix }, hwGobo: { value: HW.render.gobo }, sunDir: { value: S },
        // what a white card would send back in full sun, and in the shade of this room
        sunCol: { value: new T.Vector3(3, 2.2, 1.36) }, amb: { value: new T.Vector3(0.27, 0.27, 0.31) }, flash: { value: new T.Vector4(0, 0, 0, 0) },
      });
      const src = { uniforms: U, vertexShader: K.vert(T), fragmentShader: '#define CARS ' + CARS + K.frag };
      const m = new T.ShaderMaterial(Object.assign({
        transparent: true, depthWrite: false, side: T.DoubleSide,
        blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      }, src));
      const mesh = (FX.mesh = new T.Mesh(g, m));
      mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.visible = false;
      // the lens blurs by depth: sparks and flakes leave theirs, or it takes them for the wall behind.
      // Transparent, so it comes last: any earlier and a spark would cut its shape out of the dust
      const deep = new T.Mesh(g, new T.ShaderMaterial(Object.assign({ defines: { DEPTH_ONLY: 1 }, transparent: true, colorWrite: false, depthWrite: true, side: T.DoubleSide }, src)));
      deep.frustumCulled = false; deep.renderOrder = 21; deep.raycast = () => {};
      if (q !== 'low') mesh.add(deep); // no lens on low
      mesh.isLine2 = true;             // keeps the occlusion pass from drawing it as solid geometry
      mesh.raycast = () => {};
      mesh.onBeforeRender = FX.bind;
      scene.add(mesh);
      // remember the camera of every finished picture: the depth it left is read in the next one
      scene.onAfterRender = (r, s, cam) => {
        if (cam !== HW.render.camera) return;
        U.seenVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.seenZ.value.set(cam.near, cam.far);
        U.seenAt.value.setFromMatrixPosition(cam.matrixWorld);
        const cars = HW.sim ? HW.sim.cars : [];
        for (let i = 0; i < CARS && i < cars.length; i++) { const p = cars[i].pos, W = FX.was; W[i * 3] = p.x; W[i * 3 + 1] = p.y; W[i * 3 + 2] = p.z; }
      };
      // always in the scene at zero, so no shader is rebuilt at the first crash
      FX.light = new T.PointLight(0xffd9a6, 0, 60, 2);
      FX.light.position.set(0, 8, 0);
      FX.lightPeak = 0; FX.lightT = 1;
      if (q !== 'low') scene.add(FX.light);

      const on = (n, f) => HW.bus.on(n, (e) => { if (FX.mesh && e) f(e); });
      on('crash', (e) => { FX.lastHit = { t: e.t, a: e.a, b: e.b, pos: { x: e.pos.x, y: e.pos.y, z: e.pos.z }, speed: e.speed }; FX.crash(e); if (HW.cam.kick) HW.cam.kick(Math.min(1, e.speed / 520), e.pos); });
      on('bump', (e) => { if (e.speed > 45) FX.sparks(e.pos, Math.min(0.5, e.speed / 400), 5, null); });
      on('wall', (e) => FX.scrape(e));
      on('land', (e) => { if (e.speed > 26) FX.dustRing(e.car.pos, Math.min(1, e.speed / 130), 7, e.car.vel, 1.8); });
      on('jump', (e) => { if (e.landed && e.p1) { FX.dustRing(e.p1, Math.min(1, 0.35 + e.air), 10, e.car.vel, 1.8); if (HW.cam.kick) HW.cam.kick(Math.min(0.5, 0.12 + e.air * 0.5), e.p1); } });
      on('derail', (e) => { if (e.car) FX.sparks(e.car.pos, 0.45, 9, e.car); });
      on('nip', (e) => FX.nip(e));
      on('launch', (e) => FX.launch(e));
      on('whack', (e) => { if (e.pos) { FX.sparks(e.pos, 0.6, 14, e.car); if (e.car) FX.chips(e.pos, 0.6, 5, e.car); FX.dustRing(e.pos, 0.4, 4, null); } });
      on('nearMiss', (e) => FX.nearMiss(e));
      on('record', (e) => FX.confetti(e.car && e.car.pos && e.car.pos.y > -100 ? e.car.pos : null, 90));
      on('heatBank', () => FX.confetti(null, 70));
      on('raceDone', () => FX.confetti(null, 110));
    },
    // just before the batch is drawn: the sun's shadow map, and last frame's depth if it is safe to
    // read (only while the scene is drawn multisampled is that picture not the one being written)
    bind(r) {
      const U = FX.u, t = r.getRenderTarget(), A = HW.render.aoPass, d = A && A.uniforms.tDepth && A.uniforms.tDepth.value, key = HW.render.key.shadow;
      U.soft.value = d && t && t.samples > 0 && t.depthTexture === d ? 1 : 0;
      U.tDepth.value = U.soft.value ? d : null;
      U.tSun.value = (key.map && key.map.depthTexture) || null;
      U.high.value = t ? t.height : r.domElement.height;
      const k = HW.cam || {};
      U.lens.value.set(k.focusDist > 0 ? k.focusDist : 100, 0.032 * Math.min(1, Math.max(0, k.aperture == null ? 0.35 : k.aperture)), 0);
      // each car that has moved: where its middle stood in the last picture, half its length, its move
      const cars = HW.sim ? HW.sim.cars : [], at = U.carAt.value, lie = U.carLie.value, move = U.carMove.value, W = FX.was;
      for (let i = 0; i < CARS; i++) {
        const c = cars[i], j = i * 3, m = i * 4; at[m + 3] = 0;
        if (!c) continue;
        move[j] = c.pos.x - W[j]; move[j + 1] = c.pos.y - W[j + 1]; move[j + 2] = c.pos.z - W[j + 2];
        if (Math.hypot(move[j], move[j + 1], move[j + 2]) < 0.2) continue;
        const q = c.quat, h = c.len * 0.5 - 1;
        at[m] = W[j] + 2 * (q.x * q.y - q.w * q.z); at[m + 1] = W[j + 1] + 1 - 2 * (q.x * q.x + q.z * q.z); at[m + 2] = W[j + 2] + 2 * (q.y * q.z + q.w * q.x);
        at[m + 3] = h * h;
        lie[j] = 2 * (q.x * q.z + q.w * q.y) * h; lie[j + 1] = 2 * (q.y * q.z - q.w * q.x) * h; lie[j + 2] = (1 - 2 * (q.x * q.x + q.y * q.y)) * h;
      }
    },

    // one particle; returns its offset in FX.P, or -1 when the pool is full
    // layout: 0-2 pos, 3-5 vel, 6 kind, 7 age, 8 life, 9 size, 10 growth, 11 gravity, 12 drag,
    // 13-15 rgb (a spark: 13 is its heat, 1 = white), 16 alpha, 17 spin, 18 spin rate, 19 shutter
    // time in s (a flake: 1 = paper), 20-22 facing axis, 23 seed
    add(kind, x, y, z, vx, vy, vz, life, size, r, g, b, a) {
      if (FX.n >= FX.max) return -1;
      const P = FX.P, o = FX.n++ * 24;
      P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz;
      P[o + 6] = kind; P[o + 7] = 0; P[o + 8] = life; P[o + 9] = size; P[o + 10] = 0;
      P[o + 11] = 0; P[o + 12] = 0; P[o + 13] = r; P[o + 14] = g; P[o + 15] = b; P[o + 16] = a;
      P[o + 17] = kind === SPARK ? 0 : rnd() * 6.283; P[o + 18] = 0; P[o + 19] = kind === SPARK ? 0.01 : 0;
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
    // one hot crumb of metal. Most are slow and short-lived; a few go far
    spark(x, y, z, vx, vy, vz, life, heat, wide) {
      const o = FX.add(SPARK, x, y, z, vx, vy, vz, life, wide, heat, 0, 0, 1);
      if (o >= 0) { FX.P[o + 11] = 700; FX.P[o + 12] = 1.6; FX.P[o + 19] = R(0.007, 0.016); }
      return o;
    },
    // a spray of sparks. jx, jy, jz: the way the metal slid, which most of them follow. A third are
    // slow and live longer: those skip along the plastic and go out in sight
    sparks(p, k, count, car, jx, jy, jz) {
      const n = Math.max(2, Math.round(count * FX.k)), v = car && car.vel, jet = jx != null;
      for (let i = 0; i < n; i++) {
        const far = rnd(), near = rnd() < 0.32 ? 0.34 : 1, sp = (50 + 430 * Math.pow(far, 2.4)) * (0.45 + 0.55 * k) * near, a = R(0, 6.283), up = R(0.05, 1), h = Math.sqrt(1 - up * up * 0.8);
        let x = Math.cos(a) * h, y = up * 0.8, z = Math.sin(a) * h;
        if (jet && rnd() < 0.7) { const s = rnd() < 0.72 ? 1 : -1, w = R(0.1, 0.5); x = jx * s + x * w; y = jy + y * R(0.15, 0.9); z = jz * s + z * w; }
        if (FX.spark(p.x, p.y + 0.5, p.z, x * sp + (v ? v.x * 0.3 : 0), y * sp, z * sp + (v ? v.z * 0.3 : 0),
          0.1 + 0.55 * Math.pow(rnd(), 2.2 * near) * (0.5 + 0.5 * k), R(0.72, 1.08), 0.007 + 0.013 * far * rnd()) < 0) return;
      }
    },
    // paint off a car, and with it a few crumbs of dark dirt. It leaves with some of the car's speed
    chips(p, k, count, car) {
      const c = FX.tint(car, FX._t || (FX._t = [0, 0, 0])), n = Math.round(count * FX.k), v = car && car.vel;
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.283), sp = (12 + 95 * rnd() * rnd()) * (0.5 + 0.5 * k), dirt = rnd() < 0.34, big = rnd();
        const o = FX.add(CHIP, p.x + Math.cos(a) * 0.4, p.y + R(0.2, 1.1), p.z + Math.sin(a) * 0.4, Math.cos(a) * sp + (v ? v.x * 0.22 : 0), R(25, 150) * (0.5 + 0.5 * k), Math.sin(a) * sp + (v ? v.z * 0.22 : 0),
          R(1.6, 3.4), dirt ? R(0.06, 0.14) : 0.12 + 0.2 * big * big, dirt ? 0.03 : c[0], dirt ? 0.026 : c[1], dirt ? 0.024 : c[2], 1);
        if (o < 0) return;
        FX.P[o + 11] = 800; FX.P[o + 12] = 1.1; FX.P[o + 18] = R(-26, 26);
      }
    },
    // dust pushed out along the ground. Its colour is how pale the dust is: the light is added later
    dustRing(p, k, count, vel, thick) {
      const n = Math.max(2, Math.round(count * FX.k)), turn = R(0, 6.283);
      for (let i = 0; i < n; i++) {
        const a = turn + (i / n) * 6.283 + R(-0.5, 0.5), sp = R(10, 52) * (0.4 + k);
        const o = FX.add(DUST, p.x + Math.cos(a) * 1.2, Math.max(0.3, p.y + 0.3), p.z + Math.sin(a) * 1.2,
          Math.cos(a) * sp + (vel ? vel.x * 0.12 : 0), R(3, 20) * (0.4 + k), Math.sin(a) * sp + (vel ? vel.z * 0.12 : 0), R(0.4, 1.1), R(1.2, 2.2) * (0.6 + 0.6 * k), 0.66, 0.58, 0.49, (0.12 + 0.12 * k) * R(0.6, 1.2) * (thick || 1));
        if (o < 0) return;
        FX.P[o + 10] = R(2.5, 6.5) * (0.4 + k); FX.P[o + 12] = 3.4; FX.P[o + 18] = R(-0.8, 0.8);
      }
    },
    // two die-cast cars meeting: a white flash that is over in a few frames, sparks thrown along the
    // line the bodies scraped, flakes of both cars' paint, and a little dust shaken out of the seams
    crash(e, quiet) {
      const p = e.pos, k = HW.math.clamp(e.speed / 420, 0.15, 1.5), A = e.a, B = e.b;
      let jx = 1, jz = 0;
      if (A && B && A.pos && B.pos) {
        const nx = B.pos.x - A.pos.x, nz = B.pos.z - A.pos.z, l = Math.hypot(nx, nz) || 1;
        jx = -nz / l; jz = nx / l;
        if (A.vel && B.vel && (A.vel.x - B.vel.x) * jx + (A.vel.z - B.vel.z) * jz < 0) { jx = -jx; jz = -jz; }
      }
      FX.sparks(p, k, 20 + 62 * k, null, jx, 0.12, jz);
      FX.chips(p, k, 6 + 13 * k, A); FX.chips(p, k, 6 + 13 * k, B);
      FX.dustRing(p, Math.min(1, k * 0.7), 4 + 6 * k, null);
      const f = FX.calm ? 0.25 : 1;
      FX.glow(p, 4.5 + 4 * k, 0.085, 10, 7.8, 5, f);
      FX.flash(p, 780 * k * f);
      if (!quiet) FX.smokeT = 0.35 * k, FX.smokeP = { x: p.x, y: p.y, z: p.z };
    },
    flash(p, peak) { FX.light.position.set(p.x, p.y + 2.5, p.z); FX.lightPeak = peak; FX.lightT = 0; },
    // a car rubbing hard along a side wall throws sparks back from the rail
    scrape(e) {
      const c = e.car;
      if (!c || e.speed < 34 || Math.abs(c.v) < 90) return;
      const f = c.frame || {}, s = Math.sign(e.side || 1) * c.wid * 0.5, n = Math.max(1, Math.round(4 * FX.k * Math.min(2, e.speed / 60)));
      for (let i = 0; i < n; i++) if (FX.spark(c.pos.x + (f.rx || 0) * s, c.pos.y + (f.ry || 0) * s + 0.5, c.pos.z + (f.rz || 0) * s,
        (f.tx || 0) * c.v * R(0.15, 0.7) + R(-35, 35), (f.ty || 0) * c.v * 0.4 + R(10, 90), (f.tz || 0) * c.v * R(0.15, 0.7) + R(-35, 35), R(0.08, 0.3), R(0.6, 0.95), R(0.006, 0.012)) < 0) return;
    },
    // the foam wheels spit a little lint when they grab a car
    nip(e) {
      const c = e.car, f = c && c.frame;
      if (!f || f.rx == null) return;
      for (let s = -1; s <= 1; s += 2) for (let i = 0; i < (FX.k > 0.5 ? 2 : 1); i++) {
        const o = FX.add(DUST, c.pos.x + f.rx * s * 1.7, c.pos.y + 1.2, c.pos.z + f.rz * s * 1.7,
          f.tx * R(20, 90) + f.rx * s * R(10, 30), R(12, 34), f.tz * R(20, 90) + f.rz * s * R(10, 30), R(0.3, 0.55), R(0.6, 1.1), 0.8, 0.74, 0.66, 0.2);
        if (o < 0) return;
        FX.P[o + 10] = R(2, 4); FX.P[o + 12] = 4;
      }
    },
    launch(e) {
      const c = e.car; if (!c) return;
      const k = Math.min(1, (e.strength || 0.5)), f = c.frame || {};
      FX.dustRing(c.pos, 0.4 + 0.6 * k, 9, null);
      FX.sparks(c.pos, 0.35 + 0.4 * k, 8 + 10 * k, c, -(f.tx || 0), 0.2, -(f.tz || 0));
      if (HW.cam.kick) HW.cam.kick(0.12 + 0.2 * k, c.pos);
    },
    // a close one: the air between two cars drags the dust along behind both
    nearMiss(e) {
      const p = e.pos || (e.a && e.a.pos); if (!p) return;
      for (const c of [e.a, e.b]) for (let i = 0, v = c && c.vel; v && i < 4 * FX.k; i++) {
        const u = R(0.12, 0.5);
        FX.wisp(p.x + R(-1.2, 1.2), p.y + R(-0.6, 0.6), p.z + R(-1.2, 1.2), v.x * u, v.y * u + R(4, 16), v.z * u, R(0.3, 0.65), 0.9, 3, 0.26);
      }
    },
    confetti(p, count) {
      const c = HW.cam && HW.cam.controls && HW.cam.controls.target;
      const x = p ? p.x : c ? c.x : 0, y = p ? p.y + 3 : (c ? c.y : 0) + 8, z = p ? p.z : c ? c.z : 0;
      const n = Math.round(count * FX.k);
      for (let i = 0; i < n; i++) {
        const a = R(0, 6.283), sp = R(10, 95), q = PAPER[(rnd() * PAPER.length) | 0];
        const o = FX.add(CHIP, x, y, z, Math.cos(a) * sp, R(90, 250), Math.sin(a) * sp, R(2, 3.6), R(0.5, 0.9), q[0], q[1], q[2], 1);
        if (o < 0) return;
        FX.P[o + 11] = 150; FX.P[o + 12] = 2.3; FX.P[o + 18] = R(-9, 9); FX.P[o + 19] = 1;   // 1: paper, it flutters
      }
    },

    // things that go on while a state lasts: dust hanging after a crash, a wake in a jump, embers
    ambient(dt) {
      const sim = HW.sim; if (!sim) return;
      FX.acc = Math.min(3, (FX.acc || 0) + dt * 60);
      while (FX.acc >= 1) {
        FX.acc -= 1;
        if (FX.smokeT > 0 && FX.smokeP) {
          FX.smokeT -= 1 / 60;
          if (rnd() < 0.2 * FX.k) FX.wisp(FX.smokeP.x + R(-1.5, 1.5), FX.smokeP.y + 0.6, FX.smokeP.z + R(-1.5, 1.5), R(-5, 5), R(8, 20), R(-5, 5), R(0.7, 1.3), 1.2, 4, 0.1);
        }
        if (HW.replay.active) continue;
        for (const c of sim.cars) {
          if (!c.jump || c.mode === 'parked' || c.mode === 'retrieving') continue;
          const v = c.vel; if (Math.hypot(v.x, v.y, v.z) < 60) continue;
          if (rnd() < 0.45 * FX.k) FX.wisp(c.pos.x + R(-1, 1), c.pos.y + R(0.1, 0.8), c.pos.z + R(-1, 1), v.x * 0.16 + R(-8, 8), v.y * 0.1 + R(-4, 8), v.z * 0.16 + R(-8, 8), R(0.25, 0.5), 0.6, 1.8, 0.14);
        }
        const lv = HW.heat ? HW.heat.level || 0 : 0;
        if (lv >= 4 && rnd() < (lv - 3) * 0.3 * FX.k) {
          const c = sim.cars[(rnd() * sim.cars.length) | 0];
          if (c && c.mode === 'track') { const o = FX.spark(c.pos.x + R(-3, 3), c.pos.y + R(0, 2), c.pos.z + R(-3, 3), R(-12, 12), R(14, 44), R(-12, 12), R(1, 2.2), R(0.8, 1), R(0.03, 0.06)); if (o >= 0) { FX.P[o + 11] = -16; FX.P[o + 12] = 0.7; } }
        }
      }
    },
    wisp(x, y, z, vx, vy, vz, life, size, grow, a) {
      const o = FX.add(DUST, x, y, z, vx, vy, vz, life, size, 0.66, 0.6, 0.53, a);
      if (o >= 0) { FX.P[o + 10] = grow; FX.P[o + 12] = 1.8; FX.P[o + 18] = R(-1, 1); }
    },

    update(dt) {
      if (!FX.mesh) return;
      const main = HW.main || {}, rp = HW.replay, L = HW.sim && HW.sim.layout;
      if (L && FX.setOf !== L) { FX.setOf = L; FX.under = HW.fxLook.ground(L); }
      if (rp.active) {
        dt *= rp.stopped() ? 0 : rp.speed;
        // the replay shows the hit again as it passes the moment of impact
        const h = FX.lastHit;
        if (h && rp.t >= h.t && FX.rpT < h.t) FX.crash(h, true);
        FX.rpT = rp.t;
      } else { FX.rpT = Infinity; dt = main.paused ? 0 : dt * (HW.config.timeScale || 1); }
      if (dt > 0) FX.ambient(dt);
      if (FX.lightT < 1) {
        FX.lightT = Math.min(1, FX.lightT + dt / (FLASH * 5));
        const I = (FX.light.intensity = FX.lightT < 1 ? FX.lightPeak * Math.exp(-FX.lightT * 5) : 0), q = FX.light.position;
        FX.u.flash.value.set(q.x, q.y, q.z, I * 0.08);
      }
      if (dt > 0) for (let i = 0; i < FX.n; i++) if (FX.step(i * 24, dt)) { FX.n--; if (i < FX.n) FX.P.copyWithin(i * 24, FX.n * 24, FX.n * 24 + 24); i--; }
      // dust first, so sparks and flakes are drawn over it
      let at = 0;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < FX.n; i++) if ((FX.P[i * 24 + 6] === DUST) === !pass) FX.write(i * 24, at++ * STRIDE);
      FX.mesh.geometry.instanceCount = FX.n;
      FX.mesh.visible = FX.n > 0;
      if (FX.n) { FX.range.count = FX.n * STRIDE; FX.ib.updateRanges[0] = FX.range; FX.ib.needsUpdate = true; }
    },

    // move one particle; true when its time is up
    step(o, dt) {
      const P = FX.P, kind = P[o + 6], drag = P[o + 12];
      P[o + 7] += dt;
      if (P[o + 7] >= P[o + 8]) return true;
      P[o + 17] += P[o + 18] * dt;
      const d = Math.exp(-drag * dt), was = P[o + 1];
      P[o + 3] *= d; P[o + 5] *= d; P[o + 4] = P[o + 4] * d - P[o + 11] * dt;
      if (kind === CHIP && P[o + 19] === 1) { P[o + 3] += Math.sin(P[o + 7] * 7 + P[o + 23] * 40) * 60 * dt; P[o + 5] += Math.cos(P[o + 7] * 6 + P[o + 23] * 70) * 60 * dt; }
      P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
      if (P[o + 11] <= 0 || P[o + 4] >= 0) return false;
      const y = (FX.under ? FX.under(P[o], was, P[o + 2]) : 0) + 0.06;
      if (P[o + 1] >= y) return false;
      // it lands. A spark skips, loses heat, and may break in two; a flake turns over once and lies
      const hit = -P[o + 4]; P[o + 1] = y;
      if (kind === SPARK) {
        P[o + 4] = hit * R(0.2, 0.5); P[o + 3] = P[o + 3] * 0.62 + R(-0.12, 0.12) * hit; P[o + 5] = P[o + 5] * 0.62 + R(-0.12, 0.12) * hit;
        P[o + 13] *= 0.84;
        if (hit < 30) return true;
        if (hit > 90 && rnd() < 0.4) FX.spark(P[o], y, P[o + 2], P[o + 3] * R(0.3, 1) + R(-45, 45), hit * R(0.15, 0.5), P[o + 5] * R(0.3, 1) + R(-45, 45), R(0.05, 0.16), P[o + 13] * 0.95, 0.006);
      } else { P[o + 4] = hit > 40 ? hit * R(0.15, 0.35) : 0; P[o + 3] *= 0.5; P[o + 5] *= 0.5; P[o + 18] *= 0.4; }
      return false;
    },

    // one particle as the graphics card wants it
    write(o, b) {
      const P = FX.P, B = FX.buf, kind = P[o + 6], u = P[o + 7] / P[o + 8];
      let fade = 1, size = P[o + 9] * 0.5, heat = P[o + 13];
      B[b] = P[o]; B[b + 1] = P[o + 1]; B[b + 2] = P[o + 2]; B[b + 3] = kind;
      B[b + 4] = P[o + 20]; B[b + 5] = P[o + 21]; B[b + 6] = P[o + 22];
      B[b + 16] = B[b + 17] = B[b + 18] = B[b + 19] = 0;
      if (kind === SPARK) {
        // the shutter cannot have been open longer than the spark has lived, and no streak passes 4 cm
        const v = Math.hypot(P[o + 3], P[o + 4], P[o + 5]), s = Math.min(P[o + 19], P[o + 7], 4 / (v + 1));
        B[b + 4] = P[o + 3] * s; B[b + 5] = P[o + 4] * s; B[b + 6] = P[o + 5] * s;
        size = P[o + 9]; heat *= 1 - 0.62 * u * u; fade = Math.min(1, (1 - u) * 5);
        if (P[o + 11] < 0) { fade *= Math.min(1, u * 8) * (0.7 + 0.3 * Math.sin(P[o + 7] * 21 + P[o + 23] * 30)); }
      } else if (kind === CHIP) {
        const w = P[o + 17] * 1.3 + P[o + 23] * 6, lies = P[o + 4] === 0;
        B[b + 4] = Math.sin(w) * (lies ? 0.45 : 0.9); B[b + 5] = lies ? 1 : Math.cos(w * 0.8); B[b + 6] = Math.cos(w) * (lies ? 0.45 : 0.7) + 0.01;   // it lies curled
        if (P[o + 19] === 1) B[b + 19] = 1; else { B[b + 16] = P[o + 3] * 0.004; B[b + 17] = P[o + 4] * 0.004; B[b + 18] = P[o + 5] * 0.004; }
        fade = Math.min(1, (1 - u) * 6);
      } else if (kind === DUST) {
        size += P[o + 10] * 0.5 * (1 - (1 - u) * (1 - u)); fade = Math.min(1, u * 9) * (1 - u) * (1 - u);
        B[b + 16] = FX.under ? FX.under(P[o], P[o + 1] + 1, P[o + 2]) : 0;
      } else fade = (1 - u) * (1 - u);
      B[b + 8] = heat; B[b + 9] = P[o + 14]; B[b + 10] = P[o + 15]; B[b + 11] = P[o + 16] * fade;
      B[b + 12] = size; B[b + 13] = P[o + 17]; B[b + 14] = u; B[b + 15] = P[o + 23];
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
    available(sim) { return sim.record.buf.length > 180; },
    start(sim, secs = 5, speed = 0.4) {
      if (RP.active || !RP.available(sim) || HW.showroom.active || HW.builderUI.panel) return;
      const buf = sim.record.buf;
      const end = buf[buf.length - 1].t;
      // centre on the last crash if it is recent enough, otherwise the last few seconds
      let t1 = end;
      // a crash from before a reset is not on the tape any more: a replay of it was over at once
      if (RP.lastCrash && (RP.lastCrash.t < buf[0].t + 0.3 || RP.lastCrash.t > end)) RP.lastCrash = null;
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
