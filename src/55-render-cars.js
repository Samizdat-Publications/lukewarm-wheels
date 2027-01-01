// 55-render-cars.js - one visual per simulated car: pose, wheel spin, visibility, and what
// goes with a moving toy: a soft contact shadow under every car, tail-light and paint ribbons
// behind the fast ones, a wind-up tin helicopter that winches a crashed car back to START HERE,
// and a soft marker under the car the camera is following. Models come from HW.carModels
// (53-car-models.js); a placeholder is used until that file exists.
(function (HW) {
  function placeholder(T, e) {
    const g = new T.Group();
    const X = window.THREEX;
    const paint = new T.MeshPhysicalMaterial({ color: e.color, roughness: 0.3, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06 });
    const body = new T.Mesh(new X.RoundedBoxGeometry(e.widthCm * 0.96, e.heightCm * 0.62, e.lengthCm, 3, 0.35), paint);
    body.position.y = 0.22 + e.heightCm * 0.31;
    const cabin = new T.Mesh(new X.RoundedBoxGeometry(e.widthCm * 0.78, e.heightCm * 0.42, e.lengthCm * 0.42, 3, 0.3),
      new T.MeshPhysicalMaterial({ color: 0x223044, roughness: 0.08, metalness: 0.2, clearcoat: 1 }));
    cabin.position.set(0, 0.22 + e.heightCm * 0.72, e.lengthCm * 0.05);
    g.add(body, cabin);
    const wg = new T.CylinderGeometry(e.wheelRadiusCm, e.wheelRadiusCm, 0.55, 18);
    wg.rotateZ(Math.PI / 2);
    const wm = new T.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
    const wheels = [];
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const w = new T.Group();
      w.position.set(x * e.trackCm / 2, e.wheelRadiusCm, z * e.wheelbaseCm / 2);
      const m = new T.Mesh(wg, wm);
      const hub = new T.Mesh(new T.BoxGeometry(0.58, e.wheelRadiusCm * 1.2, 0.16), new T.MeshStandardMaterial({ color: 0xcccccc, metalness: 1, roughness: 0.2 }));
      w.add(m, hub);
      g.add(w); wheels.push(w);
    }
    g.userData.wheels = wheels; g.userData.body = body; g.userData.isPlaceholder = true;
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  // ------------------------------------------------------------ the tin helicopter
  // Body, rotor, tail rotor, key and grabber are separate meshes because they move; the rest is
  // one merged, vertex-coloured mesh. Nose towards -Z, belly hook at the origin.
  const HELIS = 4, CABLE = 6.5;
  function heliParts(T) {
    const X = window.THREEX;
    const part = (g, col, m) => {
      if (g.index) g = g.toNonIndexed();
      if (m) g.applyMatrix4(m);
      g.deleteAttribute('uv');
      const c = new T.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(a, 3));
      return g;
    };
    const at = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
    const TEAL = 0x0f7f86, CREAM = 0xf3e3bd, RED = 0xc3201c, STEEL = 0xb8bcc2, BRASS = 0xc9973a;
    // egg body: teal below the waist, cream above, painted by height
    const egg = part(new T.SphereGeometry(1, 28, 18), TEAL, at(0, 1.9, 0, 0, 0, 0, 1.55, 1.6, 2.5));
    const p = egg.attributes.position, k = egg.attributes.color, cr = new T.Color(CREAM), rd = new T.Color(RED);
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, c = y > 2.15 ? cr : y > 1.82 ? rd : null;
      if (c) for (let j = i; j < i + 3; j++) k.setXYZ(j, c.r, c.g, c.b);
    }
    const body = [
      egg,
      part(new T.CylinderGeometry(0.2, 0.62, 5, 12), TEAL, at(0, 2.35, 4.2, Math.PI / 2 - 0.05)),
      part(new T.BoxGeometry(0.14, 1.9, 1.1), RED, at(0, 3.2, 6.5, -0.35)),
      part(new T.BoxGeometry(2.2, 0.12, 0.7), CREAM, at(0, 2.5, 5.9)),
      part(new T.CylinderGeometry(0.42, 0.7, 0.5, 14), RED, at(0, 3.6, 0)),
      part(new T.CylinderGeometry(0.14, 0.14, 1.1, 8), STEEL, at(0, 4.1, 0)),
      part(new T.CylinderGeometry(0.5, 0.5, 0.5, 14), BRASS, at(0, 0.25, 0)),
    ];
    for (const s of [-1, 1]) {
      body.push(part(new T.CapsuleGeometry(0.13, 4.2, 4, 8), STEEL, at(s * 1.35, -0.55, -0.2, Math.PI / 2)));
      for (const z of [-1.3, 1]) body.push(part(new T.CylinderGeometry(0.08, 0.08, 1.4, 6), STEEL, at(s * 1.15, 0.05, z, 0, 0, s * 0.3)));
      body.push(part(new T.SphereGeometry(0.16, 8, 6), BRASS, at(s * 1.5, 2, -0.6)));
    }
    const key = [part(new T.CylinderGeometry(0.1, 0.1, 1, 8), BRASS, at(0, 0, 0.5, Math.PI / 2))];
    for (const s of [-1, 1]) key.push(part(new T.TorusGeometry(0.42, 0.13, 6, 14), BRASS, at(s * 0.48, 0, 1.1)));
    const rotor = [part(new T.CylinderGeometry(0.34, 0.34, 0.24, 12), RED)];
    for (let i = 0; i < 2; i++) {
      rotor.push(part(new T.BoxGeometry(5.6, 0.07, 0.62), CREAM, at(i ? -2.9 : 2.9, 0, 0, i ? 0.12 : -0.12)));
      rotor.push(part(new T.BoxGeometry(0.7, 0.09, 0.64), RED, at(i ? -5.4 : 5.4, 0, 0, i ? 0.12 : -0.12)));
    }
    const tail = [part(new T.BoxGeometry(0.06, 2.3, 0.26), CREAM), part(new T.CylinderGeometry(0.14, 0.14, 0.2, 8), RED, at(0, 0, 0, 0, 0, Math.PI / 2))];
    const claw = [part(new T.CylinderGeometry(0.34, 0.5, 0.5, 12), RED, at(0, 0.55, 0)), part(new T.SphereGeometry(0.3, 10, 8), BRASS, at(0, 0.95, 0))];
    // one finger, hinged at its top: out along +X, then hooked down round the car
    const finger = [part(new T.CapsuleGeometry(0.11, 1.25, 3, 7), STEEL, at(0.68, -0.14, 0, 0, 0, Math.PI / 2 - 0.22)), part(new T.CapsuleGeometry(0.11, 1.2, 3, 7), STEEL, at(1.42, -0.88, 0, 0, 0, -0.16)), part(new T.SphereGeometry(0.17, 8, 6), RED, at(1.32, -1.5, 0))];
    const m = (l) => X.mergeGeometries(l);
    return { body: m(body), key: m(key), rotor: m(rotor), tail: m(tail), claw: m(claw), finger: m(finger) };
  }
  function buildHelis(T, root) {
    const G = heliParts(T), list = [];
    const tin = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.18 });
    const glass = new T.MeshPhysicalMaterial({ color: 0x9fd0dc, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false });
    const cord = new T.MeshStandardMaterial({ color: 0x2b2622, roughness: 0.9 });
    // the blur of the blades: two soft sweeps on a disc
    const c = HW.tex.canvas(256, 256), x = c.getContext('2d');
    x.translate(128, 128);
    for (let i = 0; i < 90; i++) for (let s = 0; s < 2; s++) { x.fillStyle = 'rgba(250,236,205,' + (0.055 * (1 - i / 90)) + ')'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 124, s * Math.PI - i * 0.017, s * Math.PI + 0.07); x.fill(); }
    x.strokeStyle = 'rgba(205,40,30,0.35)'; x.lineWidth = 9; x.beginPath(); x.arc(0, 0, 118, 0, 6.3); x.stroke();
    const blur = new T.MeshBasicMaterial({ map: HW.tex.three(c), transparent: true, depthWrite: false, side: T.DoubleSide, opacity: 0.75 });
    const disc = new T.PlaneGeometry(12, 12); disc.rotateX(-Math.PI / 2);
    const bubble = new T.SphereGeometry(1, 20, 14), cyl = new T.CylinderGeometry(0.055, 0.055, 1, 6);
    const mesh = (g, m, parent, sh = true) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = sh; o.raycast = () => {}; parent.add(o); return o; };
    for (let i = 0; i < HELIS; i++) {
      const ship = new T.Group(), grab = new T.Group();
      mesh(G.body, tin, ship);
      const b = mesh(bubble, glass, ship, false); b.position.set(0, 2.3, -1.05); b.scale.set(1.4, 1.35, 1.75);
      const rotor = mesh(G.rotor, tin, ship); rotor.position.y = 4.6;
      const dsc = mesh(disc, blur, ship, false); dsc.position.y = 4.66; dsc.isLine2 = true;
      const tail = mesh(G.tail, tin, ship); tail.position.set(0.24, 3.3, 6.7);
      const key = mesh(G.key, tin, ship); key.position.set(0, 2.6, 2.1); key.rotation.x = -0.5;
      mesh(G.claw, tin, grab);
      const fingers = [];
      for (let k = 0; k < 3; k++) { const yaw = new T.Group(); yaw.rotation.y = (k / 3) * Math.PI * 2 + 0.52; grab.add(yaw); const f = mesh(G.finger, tin, yaw); f.position.y = 0.4; fingers.push(f); }
      const cable = mesh(cyl, cord, root);
      ship.visible = grab.visible = cable.visible = false;
      root.add(ship, grab);
      list.push({ ship, grab, cable, rotor, dsc, tail, key, fingers, car: null, away: 0, near: 0, yaw: 0, t: i * 2.1, vx: 0, vz: 0, lx: 0, ly: 0, lz: 0, hx: 0, hy: 0, hz: 0, grip: 0 });
    }
    return list;
  }

  // ------------------------------------------------------------ ribbons
  // Three camera-facing strips per car (two tail lights and the body colour), all in one mesh.
  // A strip follows the last quarter second of the car's path; the shader widens it.
  const SEG = 16, LIFE = 0.25, RIB = 3;
  function buildRibbons(T, root, items) {
    const n = items.length * RIB, V = n * SEG * 2;
    const g = new T.BufferGeometry();
    const pos = new Float32Array(V * 3), tan = new Float32Array(V * 4), col = new Float32Array(V * 4), idx = [];
    for (let r = 0; r < n; r++) for (let s = 0; s < SEG - 1; s++) { const a = (r * SEG + s) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const mk = (arr, k) => { const b = new T.BufferAttribute(arr, k); b.setUsage(T.DynamicDrawUsage); return b; };
    g.setAttribute('position', mk(pos, 3)); g.setAttribute('aTan', mk(tan, 4)); g.setAttribute('aCol', mk(col, 4));
    g.setIndex(idx);
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 aTan; attribute vec4 aCol; varying vec4 vC; varying float vS;
        void main() { vec4 mv = viewMatrix * vec4(position, 1.0); vec3 t = (viewMatrix * vec4(aTan.xyz, 0.0)).xyz;
          vec3 sd = cross(t, mv.xyz); float l = length(sd); sd = l > 1e-4 ? sd / l : vec3(0.0);
          mv.xyz += sd * aTan.w; vS = sign(aTan.w); vC = aCol;
          // seen from behind, along its own length, a trail would pile up into two solid bars
          vC.a *= smoothstep(0.12, 0.55, l / max(1e-4, length(t) * length(mv.xyz)));
          vC.a *= smoothstep(16.0, 44.0, -mv.z);      // and close to the lens it would veil the tyres of the car it follows
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vC; varying float vS;
        void main() { float e = 1.0 - vS * vS; gl_FragColor = vec4(vC.rgb, vC.a * e * e);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 15; mesh.isLine2 = true; mesh.raycast = () => {};
    root.add(mesh);
    return { mesh, pos, tan, col, hist: items.map(() => ({ n: 0, acc: 0, d: new Float32Array(SEG * 7) })) };
  }

  const FEET = 64;                   // room for the shadows under trestle feet, in the same draw call
  const _c = { m: null }, rnd = HW.rng(811);
  // what a car's paint mirrors from below: the orange channel it runs in, or the floor
  function surround(m, c) {
    const a = m.userData.around; if (!a) return;
    if (c.mode === 'track') { a.ground.setRGB(0.38, 0.088, 0.013); a.side = 0.95; } else { a.ground.setRGB(0.05, 0.05, 0.065); a.side = 0; }
  }

  HW.renderCars = {
    surround,
    items: [],
    build(scene, sim) {
      const T = window.THREE;
      this.scene = scene;
      this.items = sim.cars.map((car) => {
        let model = null;
        try { if (HW.carModels) model = HW.carModels.build(this.entryOf(car), { quality: HW.render.quality === 'low' ? 'low' : 'high' }); }
        catch (e) { console.error('[cars] model failed for', car.name, e); }
        if (!model) model = placeholder(T, car.entry);
        model.visible = false;
        model.userData.car = car;
        model.traverse((o) => { o.userData.carId = car.id; });
        scene.add(model);
        return { car, model, spin: 0 };
      });
      // everything that goes with a car but is not the car lives in one group
      const root = (this.root = new T.Group());
      scene.add(root);
      const blob = HW.tex.canvas(128, 128), bx = blob.getContext('2d'), im = bx.createImageData(128, 128);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        // a rounded box with a wide soft edge, darkest right under the chassis, and a tight dark
        // pool where each tyre touches (the plane is 1.75 widths by 1.3 lengths of the car)
        const ux = Math.abs(x - 63.5) / 63.5, uy = Math.abs(y - 63.5) / 63.5, qx = Math.max(0, ux - 0.42) / 0.58, qy = Math.max(0, uy - 0.6) / 0.4;
        const d = Math.min(1, Math.hypot(qx, qy)), a = (1 - d) * (1 - d) * (1 + 2 * d), t = Math.hypot((ux - 0.465) / 0.17, (uy - 0.54) / 0.12), k = t < 1 ? (1 - t * t) * (1 - t * t) : 0;
        im.data[(y * 128 + x) * 4 + 3] = 205 * a + (250 - 205 * a) * k * 0.9;
      }
      bx.putImageData(im, 0, 0);
      // bent along its length to follow the floor: a flat one dips under it in a loop and ends in a cut
      const plane = new T.PlaneGeometry(1, 1, 1, 10); plane.rotateX(-Math.PI / 2);
      this.bend = new T.InstancedBufferAttribute(new Float32Array(this.items.length + FEET), 1); plane.setAttribute('bend', this.bend);
      this.blobs = new T.InstancedMesh(plane, new T.MeshBasicMaterial({ map: HW.tex.three(blob), color: 0x140a08, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), this.items.length + FEET);
      this.blobs.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bend;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += bend * position.z * position.z;'); };
      this.blobs.frustumCulled = false; this.blobs.renderOrder = 2; this.blobs.isLine2 = true; this.blobs.raycast = () => {};
      root.add(this.blobs);
      this.feetOf = null;
      this.helis = buildHelis(T, root);
      this.rib = buildRibbons(T, root, this.items);
      _c.m = new T.Matrix4(); _c.p = new T.Vector3(); _c.q = new T.Quaternion(); _c.s = new T.Vector3(); _c.a = new T.Vector3(); _c.b = new T.Vector3(); _c.u = new T.Vector3(0, 1, 0); _c.col = new T.Color();
      // the Track Builder hides each car through model.visible and ring.visible: the "ring" is
      // now a handle on the whole group
      const handle = { get visible() { return root.visible; }, set visible(v) { if (!v) root.visible = false; } };
      for (const it of this.items) it.ring = handle;
      // follow marker
      const mk = HW.tex.canvas(128, 128), mx = mk.getContext('2d');
      mx.strokeStyle = 'rgba(255,201,60,0.9)'; mx.lineWidth = 7; mx.beginPath(); mx.arc(64, 64, 54, 0, Math.PI * 2); mx.stroke();
      this.marker = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ map: HW.tex.three(mk), transparent: true, depthWrite: false, opacity: 0.8 }));
      this.marker.visible = false;
      this.marker.rotation.x = -Math.PI / 2;
      scene.add(this.marker);
    },

    // a car's catalog entry, repainted if the tuner gave it a paint job (the model's caches
    // key on id + colour, so the two paints never mix)
    entryOf(car) {
      const p = car.tuned && car.tuned.paint;
      return p ? Object.assign({}, car.entry, { color: p }) : car.entry;
    },

    // replace placeholders once real models are available (hot reload during development),
    // or one car's model after a paint job
    rebuildModels(sim, only) {
      if (!HW.carModels) return;
      for (const it of this.items) {
        if (only && it.car !== only) continue;
        const m = HW.carModels.build(this.entryOf(it.car), {});
        m.userData.car = it.car; m.traverse((o) => { o.userData.carId = it.car.id; });
        m.visible = it.model.visible; m.position.copy(it.model.position); m.quaternion.copy(it.model.quaternion);
        this.scene.remove(it.model); this.scene.add(m); it.model = m;
      }
    },

    update(dt, sim, followed) {
      if (this.root) this.root.visible = true;
      // the game's own clock: slow motion slows the wheels, and a pause stops them
      const live = HW.replay && HW.replay.active ? dt * (HW.replay.speed || 1) : HW.main && HW.main.paused ? 0 : dt * (HW.config.timeScale || 1);
      let k = 0;
      for (const it of this.items) {
        const c = it.car, m = it.model;
        const replay = HW.replay && HW.replay.active;
        m.visible = replay ? !!c._replayVisible : c.mode !== 'parked';
        this.blob(k++, c, m.visible);
        if (!m.visible) continue;
        surround(m, c);
        m.quaternion.set(c.quat.x, c.quat.y, c.quat.z, c.quat.w);
        _c.a.set(0, 1, 0).applyQuaternion(m.quaternion);
        m.position.set(c.pos.x, c.pos.y, c.pos.z).addScaledVector(_c.a, replay ? c._replaySeat || 0 : HW.trackDynamics.seat(c));
        // wheels: on the track they roll with the car; free, they keep their spin and slow
        let w;
        if (replay) { w = ((c._replaySpin || 0) - (it.lastReplaySpin ?? c._replaySpin ?? 0)) / Math.max(dt, 1e-4); it.lastReplaySpin = c._replaySpin; it.spin = c._replaySpin || 0; }
        else {
          it.lastReplaySpin = undefined;
          if (c.mode === 'track') w = c.v / c.entry.wheelRadiusCm * (c.reversed ? -1 : 1);
          else {
            // loose: on its wheels they turn with the floor; in the air, or on its roof, they run down
            const v = c.vel, y = _c.a.y; _c.b.set(0, 0, -1).applyQuaternion(m.quaternion);
            const down = y > 0.9 && Math.abs(v.y) < 12, roll = (v.x * _c.b.x + v.y * _c.b.y + v.z * _c.b.z) / c.entry.wheelRadiusCm;
            w = (it.w || 0) + ((down ? roll : 0) - (it.w || 0)) * (1 - Math.exp(-live * (down ? 30 : 1.5)));
          }
          it.spin += w * live;
        }
        it.w = w;
        if (HW.carModels && HW.carModels.setWheelSpin && m.userData.wheels && !m.userData.isPlaceholder) HW.carModels.setWheelSpin(m, it.spin, Math.abs(w));
        else if (m.userData.wheels) for (const wh of m.userData.wheels) wh.rotation.x = -it.spin;
      }
      if (this.feetOf !== sim.layout) this.feet(sim.layout);
      this.blobs.instanceMatrix.needsUpdate = true;
      this.fly(live, sim);
      this.ribbons(live);
      const fc = followed && followed.mode !== 'parked' ? followed : null;
      // it helps to find a stray car from across the room; close up it would only be paint on the rug
      const far = fc && fc.mode !== 'track' ? HW.math.clamp((HW.render.camera.position.distanceTo(fc.pos) - 45) / 45, 0, 1) : 0;
      this.marker.visible = far > 0;
      if (far > 0) { this.marker.position.set(fc.pos.x, 0.06, fc.pos.z); this.marker.material.opacity = 0.8 * far; }
    },

    // the contact shadow: on the running surface under a car on the track (it shrinks as the car
    // lifts), flat on the floor under a loose one
    blob(i, c, on) {
      let lift = 0;
      _c.q.set(c.quat.x, c.quat.y, c.quat.z, c.quat.w);
      if (on && c.mode === 'track') {
        _c.a.set(0, 1, 0).applyQuaternion(_c.q);
        lift = Math.max(0, c.h || 0);
        _c.p.set(c.pos.x, c.pos.y, c.pos.z).addScaledVector(_c.a, 0.07 - lift);
      } else if (on) {
        _c.a.set(0, 0, -1).applyQuaternion(_c.q);
        lift = Math.max(0, c.pos.y - 0.5);
        _c.p.set(c.pos.x, 0.08, c.pos.z);
        _c.q.setFromAxisAngle(_c.u, Math.atan2(-_c.a.x, -_c.a.z));
      }
      const k = on ? Math.max(0, 1 - lift / 12) : 0;
      _c.s.set(c.wid * 1.75 * k, 1, c.len * 1.3 * k);
      this.blobs.setMatrixAt(i, _c.m.compose(_c.p, _c.q, _c.s));
      // the seat is the rise of the floor over half a wheelbase; the plane is 1.3 car lengths long
      const seat = HW.replay && HW.replay.active ? c._replaySeat || 0 : HW.trackDynamics.seat(c), z = c.len * 1.3 / (c.entry.wheelbaseCm / 2);
      this.bend.array[i] = seat * z * z; this.bend.needsUpdate = true;
    },

    // a soft shadow on the floor under every standing trestle, so it does not look pasted on
    feet(L) {
      this.feetOf = L;
      let i = this.items.length;
      const end = i + FEET;
      _c.q.identity(); _c.s.set(10, 1, 10);
      for (const sp of (L && L.supports) || []) {
        if (sp.kind !== 'post' || sp.hang != null || i >= end) continue;
        this.blobs.setMatrixAt(i++, _c.m.compose(_c.p.set(sp.x, 0.08, sp.z), _c.q, _c.s));
      }
      this.blobs.count = i;
    },

    // the helicopters: one is called as soon as a crashed car lies still, hooks it, carries it
    // along the path the sim gives the car, and climbs away when it lets go
    fly(dt, sim) {
      const replay = HW.replay && HW.replay.active, H = this.helis, M = HW.math;
      for (const c of sim.cars) {
        const wants = !replay && (c.mode === 'retrieving' || (c.mode === 'free' && c.restT > 0.12 && sim.cfg.autoRetrieve));
        if (!wants) continue;
        let h = null;
        for (const x of H) if (x.car === c) { h = x; break; }
        if (!h) { for (const x of H) if (!x.car) { h = x; if (!x.away) break; } if (!h) continue; h.car = c; h.near = 0; h.away = 0; h.grip = 0; h.lx = c.pos.x; h.lz = c.pos.z; h.vx = h.vz = 0; }
      }
      for (const h of H) {
        const c = h.car;
        if (replay) { h.ship.visible = h.grab.visible = h.cable.visible = false; continue; }
        if (c && c.mode !== 'retrieving' && !(c.mode === 'free' && c.restT > 0.02)) { h.car = null; h.away = 0.0001; }
        const on = !!h.car || h.away > 0;
        h.ship.visible = h.grab.visible = h.cable.visible = on;
        if (!on || dt <= 0) continue;
        h.t += dt;
        const carry = !!h.car && c.mode === 'retrieving';
        if (h.car) {
          // the grabber sits on whichever side of the car is up
          _c.q.set(c.quat.x, c.quat.y, c.quat.z, c.quat.w);
          const e = c.entry, uy = _c.a.set(0, 1, 0).applyQuaternion(_c.q).y, cy = c.pos.y + uy * e.heightCm * 0.5, cx = c.pos.x + _c.a.x * e.heightCm * 0.5, cz = c.pos.z + _c.a.z * e.heightCm * 0.5;
          const ry = _c.a.set(1, 0, 0).applyQuaternion(_c.q).y, fy = _c.a.set(0, 0, 1).applyQuaternion(_c.q).y;
          const top = cy + Math.abs(uy) * e.heightCm * 0.5 + Math.abs(ry) * e.widthCm * 0.42 + Math.abs(fy) * e.lengthCm * 0.42;
          h.near = Math.min(1, h.near + dt / (carry ? 0.28 : 0.7));
          h.grip = carry ? Math.min(1, h.grip + dt * 7) : 0;
          const vx = (cx - h.lx) / dt, vz = (cz - h.lz) / dt, k = 1 - Math.exp(-dt * 9);
          h.vx += (M.clamp(vx, -160, 160) - h.vx) * k; h.vz += (M.clamp(vz, -160, 160) - h.vz) * k;
          h.lx = cx; h.lz = cz;
          const n = 1 - Math.pow(1 - h.near, 3);
          h.hx = cx; h.hz = cz; h.hy = top + 0.15 + (1 - n) * 34;
          if (HW.fx && HW.fx.add && c.pos.y < 9 && rnd() < dt * 14 * (HW.fx.k || 0)) {
            const a = rnd() * 6.28, o = HW.fx.add(1, cx + Math.cos(a) * 4, 0.6, cz + Math.sin(a) * 4, Math.cos(a) * 42, 4, Math.sin(a) * 42, 0.6, 1, 0.62, 0.5, 0.38, 0.16);
            if (o >= 0) { HW.fx.P[o + 10] = 6; HW.fx.P[o + 12] = 2.5; }
          }
        } else {
          h.away += dt; h.grip = Math.max(0, h.grip - dt * 8);
          h.vx += (-34 - h.vx) * dt * 2; h.vz += (-70 - h.vz) * dt * 2;
          h.hx += h.vx * dt * Math.min(1, h.away * 2); h.hz += h.vz * dt * Math.min(1, h.away * 2); h.hy += (10 + 95 * h.away) * dt;
          if (h.away > 1.5) { h.away = 0; h.ship.visible = h.grab.visible = h.cable.visible = false; continue; }
        }
        const sp = Math.hypot(h.vx, h.vz);
        // the ship leads its load a little; tilt, bob and sway sell the weight
        const sx = h.hx + h.vx * 0.018 + Math.sin(h.t * 2.3) * 0.3, sz = h.hz + h.vz * 0.018 + Math.cos(h.t * 1.9) * 0.3, sy = h.hy + CABLE + Math.sin(h.t * 5.2) * 0.35;
        if (sp > 12) { let d = Math.atan2(-h.vx, -h.vz) - h.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); h.yaw += d * (1 - Math.exp(-dt * 5)); }
        h.ship.position.set(sx, sy, sz);
        h.ship.rotation.set(-Math.min(0.32, sp * 0.0028) + Math.sin(h.t * 3.1) * 0.03, h.yaw, Math.sin(h.t * 2.7) * 0.05, 'YXZ');
        h.rotor.rotation.y = h.t * 31; h.dsc.rotation.y = h.t * 9; h.tail.rotation.x = h.t * 43; h.key.rotation.z = h.t * 2.4;
        h.grab.position.set(h.hx, h.hy, h.hz); h.grab.rotation.y = h.yaw;
        // riding on the roof, the lens is where the claw closes: a red cone would fill the picture
        h.grab.visible = h.cable.visible = HW.render.camera.position.distanceTo(_c.a.set(h.hx, h.hy + 0.4, h.hz)) > 3.2;
        h.ship.visible = HW.render.camera.position.distanceTo(_c.a.set(sx, sy + 3, sz)) > 8.5;      // nor its rotor
        const open = 0.62 * (1 - h.grip);
        for (const f of h.fingers) f.rotation.z = open;
        _c.a.set(sx - h.hx, sy - h.hy - 1, sz - h.hz);
        const len = _c.a.length();
        h.cable.position.set((sx + h.hx) / 2, (sy + h.hy + 1) / 2, (sz + h.hz) / 2);
        h.cable.scale.y = len; h.cable.quaternion.setFromUnitVectors(_c.u, _c.a.divideScalar(len));
      }
    },

    // write each car's recent path into the ribbon mesh
    ribbons(dt) {
      const R = this.rib, low = HW.render.quality === 'low';
      R.mesh.visible = !low;
      if (low || dt <= 0) return;
      const heat = HW.heat ? HW.heat.level || 0 : 0, P = R.pos, N = R.tan, C = R.col;
      let any = false;
      this.items.forEach((it, k) => {
        const c = it.car, h = R.hist[k], D = h.d;
        const on = it.model.visible && c.mode !== 'retrieving' && c.mode !== 'parked';
        _c.q.set(c.quat.x, c.quat.y, c.quat.z, c.quat.w);
        const z = c.len * 0.47;
        _c.a.set(0, c.hgt * 0.48, z).applyQuaternion(_c.q);
        const x = c.pos.x + _c.a.x, y = c.pos.y + _c.a.y, w = c.pos.z + _c.a.z;
        _c.a.set(1, 0, 0).applyQuaternion(_c.q);
        // a jump in the path (a car put down somewhere else) starts a new ribbon
        if (!on || (h.n && Math.hypot(D[0] - x, D[1] - y, D[2] - w) > 40)) h.n = 0;
        for (let i = 0; i < h.n; i++) D[i * 7 + 6] += dt;
        h.acc += dt;
        if (on) {
          if (h.n < 2 || h.acc >= LIFE / (SEG - 2)) { D.copyWithin(7, 0, (SEG - 1) * 7); h.n = Math.min(SEG, h.n + 1); h.acc = 0; }
          D[0] = x; D[1] = y; D[2] = w; D[3] = _c.a.x; D[4] = _c.a.y; D[5] = _c.a.z; D[6] = 0;
        }
        const last = Math.max(0, h.n - 1), sp = h.n > 1 ? Math.hypot(D[0] - D[last * 7], D[1] - D[last * 7 + 1], D[2] - D[last * 7 + 2]) / Math.max(0.02, D[last * 7 + 6]) : 0;
        const k0 = HW.math.clamp((sp - 90) / 170, 0, 1) * (0.55 + 0.16 * heat);
        _c.col.set((c.tuned && c.tuned.paint) || c.entry.color);
        if (k0 > 0) any = true;
        for (let r = 0; r < RIB; r++) {
          const side = r === 0 ? -1 : r === 1 ? 1 : 0, wide = r === 2 ? c.wid * 0.46 : 0.34;
          for (let s = 0; s < SEG; s++) {
            const i = Math.min(s, last) * 7, j = Math.min(s + 1, last) * 7, b = Math.max(0, Math.min(s, last) - (j === i ? 1 : 0)) * 7;
            const f = Math.max(0, 1 - D[i + 6] / LIFE), al = k0 * f * f * (r === 2 ? 0.2 : 0.34), off = side * c.wid * 0.34;
            for (let e = 0; e < 2; e++) {
              const v = ((k * RIB + r) * SEG + s) * 2 + e, v3 = v * 3, v4 = v * 4;
              P[v3] = D[i] + D[i + 3] * off; P[v3 + 1] = D[i + 1] + D[i + 4] * off; P[v3 + 2] = D[i + 2] + D[i + 5] * off;
              N[v4] = D[b] - D[j]; N[v4 + 1] = D[b + 1] - D[j + 1]; N[v4 + 2] = D[b + 2] - D[j + 2]; N[v4 + 3] = (e ? 1 : -1) * wide * (0.35 + 0.65 * f);
              C[v4] = r === 2 ? _c.col.r * 1.5 : 3.2; C[v4 + 1] = r === 2 ? _c.col.g * 1.5 : 0.28 + 0.14 * heat; C[v4 + 2] = r === 2 ? _c.col.b * 1.5 : 0.08; C[v4 + 3] = al;
            }
          }
        }
      });
      R.mesh.visible = any;
      const A = R.mesh.geometry.attributes;
      A.position.needsUpdate = A.aTan.needsUpdate = A.aCol.needsUpdate = true;
    },

    modelOf(car) { const it = this.items.find((i) => i.car === car); return it && it.model; },
  };
})(window.HW);
