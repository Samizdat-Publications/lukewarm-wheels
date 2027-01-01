// 59-render-race.js - Race Day's hardware (start gate flaps, the light tree, the finish gantry
// with a light per lane, lane numbers) and the physics OVERLAY every set can switch on: the
// forces on each car as arrows and a speed-coloured trail behind it. The arrows are the very
// numbers the integrator used this substep, so the overlay is the model, not an illustration.
(function (HW) {
  const PLACE = [0x33e06b, 0xffd23f, 0xff8a1a, 0xe23a2a];      // lane light colour by finishing place

  function numberCanvas(n) {
    const c = HW.tex.canvas(64, 64), x = c.getContext('2d');
    x.fillStyle = '#f4f1e8'; x.font = '800 italic 50px "Barlow Condensed", "Arial Narrow", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 32, 34);
    return c;
  }

  HW.renderRace = {
    shift: { on: false, u: 1, x: 0, y: 0, W: 0, left: 0 },      // the lens shift, see frameView
    build(scene, sim) {
      const T = window.THREE, X = window.THREEX, L = sim.layout, race = sim.race;
      this.race = race;
      if (!race) return;
      const g = new T.Group();
      const black = HW.plastic.solid({ color: 0x17181b, rough: 0.36, grain: [0.22, 0.22], wear: [0.1, 0.3, 0.2] });
      const flapMat = HW.plastic.solid({ color: 0x17181b, rough: 0.34, grain: [0, 0], wear: [0.14, 0.4, 0.1], local: true });
      const grey = new T.MeshStandardMaterial({ color: 0xa2a7ae, roughness: 0.32, metalness: 1 });
      const W = L.dims.W, wt = L.dims.wallT;
      // start gate: a flap across each lane just ahead of the held car, hinged at the floor
      this.flaps = []; this.nums = [];
      for (const tr of race.lanes) {
        const f = tr.frame(race.holdS + 4.2, {});
        const hinge = new T.Group();
        hinge.position.set(f.px, f.py, f.pz);
        const q = HW.Q.fromBasis({ x: f.rx, y: f.ry, z: f.rz }, { x: f.ux, y: f.uy, z: f.uz }, { x: -f.tx, y: -f.ty, z: -f.tz });
        hinge.quaternion.set(q.x, q.y, q.z, q.w);
        const pivot = new T.Group(); hinge.add(pivot);
        const flap = new T.Mesh(new T.BoxGeometry(W - 0.2, 1.6, 0.18), flapMat);
        flap.position.set(0, 0.8, 0);
        pivot.add(flap);
        g.add(hinge);
        this.flaps.push(pivot);
        // lane number painted on the deck behind the car
        const b = tr.frame(1.4, {});
        const num = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), new T.MeshStandardMaterial({ map: HW.tex.three(numberCanvas(this.flaps.length)), transparent: true, depthWrite: false, roughness: 0.45 }));
        num.position.set(b.px + b.ux * 0.02, b.py + b.uy * 0.02, b.pz + b.uz * 0.02);
        num.lookAt(num.position.x + b.ux, num.position.y + b.uy, num.position.z + b.uz);
        num.receiveShadow = true;
        g.add(num);
        this.nums.push(num.material);
      }
      // the light tree: clipped to the deck beside lane 4, just ahead of the gate
      const f4 = race.lanes[race.lanes.length - 1].frame(race.holdS, {});
      const side = W / 2 + wt + 4;
      const tx = f4.px + f4.rx * side, tz = f4.pz + f4.rz * side;
      const pole = new T.Mesh(new T.CylinderGeometry(0.28, 0.28, 9.4, 14), grey);
      pole.position.set(tx, f4.py + 4.1, tz);
      const arm = new T.Mesh(new X.RoundedBoxGeometry(1.3, 0.9, side - W / 2 - wt + 1.1, 2, 0.2), black);
      arm.position.set(tx - f4.rx * (side - W / 2 - wt - 0.9) / 2, f4.py - 0.5, tz - f4.rz * (side - W / 2 - wt - 0.9) / 2);
      const head = new T.Mesh(new X.RoundedBoxGeometry(2.2, 8.4, 2.2, 2, 0.3), black);
      head.position.set(tx, f4.py + 12, tz);
      g.add(pole, arm, head);
      this.tree = [];
      for (let k = 0; k < 4; k++) {
        const col = k < 3 ? 0xffb020 : 0x2aff6a;
        const m = new T.MeshStandardMaterial({ color: 0x222222, emissive: col, emissiveIntensity: 0, roughness: 0.3 });
        const lamp = new T.Mesh(new T.SphereGeometry(0.75, 16, 12), m);
        lamp.position.set(tx - f4.tx * 1.05, f4.py + 15 - k * 1.95, tz - f4.tz * 1.05);
        g.add(lamp);
        this.tree.push(m);
      }
      // finish gantry over all four lanes, one lamp per lane
      const gl = race.lanes.map((tr) => tr.frame(tr.gates[0].s, {}));
      const a = gl[0], b = gl[gl.length - 1], hgt = 9;
      const ends = [[a.px - a.rx * (W / 2 + 2.5), a.pz - a.rz * (W / 2 + 2.5)], [b.px + b.rx * (W / 2 + 2.5), b.pz + b.rz * (W / 2 + 2.5)]];
      for (const [x, z] of ends) {
        const post = new T.Mesh(new X.RoundedBoxGeometry(0.9, a.py + hgt, 0.9, 2, 0.15), black);
        post.position.set(x, (a.py + hgt) / 2, z);
        g.add(post);
      }
      const span = Math.hypot(ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]);
      const beam = new T.Mesh(new X.RoundedBoxGeometry(span + 1, 1.6, 1.4, 2, 0.2), black);
      beam.position.set((ends[0][0] + ends[1][0]) / 2, a.py + hgt, (ends[0][1] + ends[1][1]) / 2);
      beam.lookAt(ends[1][0], a.py + hgt, ends[1][1]); beam.rotateY(Math.PI / 2);
      g.add(beam);
      this.laneLamps = gl.map((f) => {
        const m = new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3 });
        const lamp = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 0.4, 20), m);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(f.px - f.tx * 0.8, a.py + hgt - 0.1, f.pz - f.tz * 0.8);
        lamp.lookAt(lamp.position.x - f.tx, lamp.position.y, lamp.position.z - f.tz); lamp.rotateX(Math.PI / 2);
        g.add(lamp);
        return m;
      });
      HW.plastic.markAll(g);
      g.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
      scene.add(g);
      this.group = g;
      this.buildFlag(scene);
      // the showroom borrows this camera and wants it centred
      const S = HW.showroom, open = S && S.open;
      if (open) S.open = (...a) => { HW.render.camera.clearViewOffset(); this.shift.on = false; return open.apply(S, a); };
    },

    // The paper flag on the car the player called: HW.renderRace.pick, set by 71-ui-race.js.
    // Unlit, never brighter than paper (so it does not bloom), and always turned to the camera.
    pick: null,
    buildFlag(scene) {
      const T = window.THREE, c = HW.tex.canvas(256, 128), x = c.getContext('2d');
      const cut = () => { x.beginPath(); x.moveTo(6, 8); x.lineTo(250, 8); x.lineTo(216, 64); x.lineTo(250, 120); x.lineTo(6, 120); x.closePath(); };
      const draw = () => {
        x.clearRect(0, 0, 256, 128);
        cut(); x.fillStyle = '#ffc93c'; x.fill();
        x.save(); x.clip();
        x.fillStyle = '#c4141c'; x.fillRect(0, 0, 38, 128);
        x.fillStyle = '#f0604c';
        for (let j = 0; j < 11; j++) for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(10 + i * 11 + (j % 2) * 5.5, 8 + j * 11, 2.6, 0, 7); x.fill(); }
        x.restore();
        cut(); x.lineWidth = 9; x.lineJoin = 'round'; x.strokeStyle = '#14203f'; x.stroke();
        x.fillStyle = '#14203f'; x.font = '400 58px "Racing Sans One", "Arial Black", sans-serif';
        x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('YOURS', 127, 67, 160);
      };
      draw();
      const tex = HW.tex.three(c);
      const paper = new T.Mesh(new T.PlaneGeometry(5.6, 2.8, 12, 1), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.35, side: T.DoubleSide, toneMapped: false, fog: false }));
      paper.geometry.translate(2.75, 0, 0);
      paper.position.y = 5.6;
      const stick = new T.Mesh(new T.CylinderGeometry(0.1, 0.1, 6.9, 8), new T.MeshBasicMaterial({ color: 0xd9bf8a, toneMapped: false, fog: false }));
      stick.position.y = 3.6;
      const f = (this.flag = new T.Group());
      f.add(stick, paper); f.visible = false; f.rotation.order = 'YXZ';
      this.paper = paper; this.stick = stick; this.lift = 1; this.flagT = 0; this.flagPop = 1; this.flagCar = null;
      scene.add(f);
      // the sticker face may arrive after the first draw
      if (document.fonts && document.fonts.load) document.fonts.load('58px "Racing Sans One"').then(() => { draw(); tex.needsUpdate = true; }, () => { /* fallback face stays */ });
    },
    updateFlag(dt) {
      const f = this.flag, car = this.pick, cam = HW.render.camera;
      if (!f) return;
      if (car !== this.flagCar) { this.flagCar = car; this.flagPop = 0; }
      const show = !!car && car.mode !== 'parked' && !(HW.photo && HW.photo.on) && !(HW.title && HW.title.isOpen);
      if (!show) { f.visible = false; return; }
      this.flagT += dt; this.flagPop = Math.min(1, this.flagPop + dt * 3.2);
      const dx = cam.position.x - car.pos.x, dy = cam.position.y - car.pos.y, dz = cam.position.z - car.pos.z;
      const flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy), t = this.flagT;
      f.visible = d > 15;                                    // riding on the car: it would fill the lens
      // hold a readable size from across the room, and stand up with a small overshoot when planted
      const k = HW.math.clamp(d * Math.tan(cam.fov * Math.PI / 360) / 38, 1, 3.4), p = this.flagPop;
      f.scale.setScalar(k * (p < 1 ? 1 - Math.pow(1 - p, 3) * Math.cos(p * 9) : 1));
      f.position.set(car.pos.x, car.pos.y + 1.2 + 0.28 * Math.sin(t * 3), car.pos.z);
      f.rotation.set(-0.7 * Math.max(0, Math.atan2(dy, flat) - 0.45), Math.atan2(dx, dz), 0.05 * Math.sin(t * 2.1));
      // on the gate it stands taller, clear of the light tree; off the gate it comes down
      this.lift += ((car.held ? 1 : 0) - this.lift) * Math.min(1, dt * 5);
      this.paper.position.y = 5.6 + 4.2 * this.lift;
      this.stick.scale.y = 1 + 0.6 * this.lift; this.stick.position.y = 0.15 + 3.45 * this.stick.scale.y;
      const a = this.paper.geometry.attributes.position;     // a slow ripple, stiff at the stick
      for (let i = 0; i < a.count; i++) { const u = a.getX(i); a.setZ(i, 0.05 * u * Math.sin(u * 1.5 - t * 6)); }
      a.needsUpdate = true;
    },

    update(dt, sim) {
      const race = this.race;
      if (!race) return;
      // flaps stand while cars are staged, and fall flat when the gate drops
      const down = race.state === 'running' || race.state === 'done';
      for (const p of this.flaps) p.rotation.x += ((down ? -Math.PI / 2 : 0) - p.rotation.x) * Math.min(1, dt * (down ? 30 : 6));
      this.tree.forEach((m, k) => { const on = k < 3 ? race.lights > k && race.lights < 4 : race.lights === 4 && race.state === 'running'; m.emissiveIntensity = on ? 2.2 : 0; });
      const cur = race.current || [];
      this.laneLamps.forEach((m, lane) => {
        const r = cur.find((x) => x.lane === lane);
        if (r && r.place && race.state !== 'staging') { m.emissive.setHex(PLACE[Math.min(3, r.place - 1)]); m.emissiveIntensity = r.place === 1 ? 3 : 1.4; }
        else m.emissiveIntensity = 0;
      });
      // the number on the picked lane turns sticker yellow
      this.nums.forEach((m, lane) => m.color.setHex(cur.some((r) => r.lane === lane && r.car === this.pick) ? 0xffc93c : 0xffffff));
      this.updateFlag(dt);
      this.frameView(dt);
    },
    // The slip covers part of the picture, so the picture moves over: the strip is framed in the
    // part of the screen that is free. Only the projection shifts; the camera itself is not touched.
    // The title and the showroom set or clear the same lens shift, and the title goes on easing its
    // own out for a while after it has closed: so look at what the lens has, not at what we last asked.
    frameView(dt) {
      const cam = HW.render.camera, W = innerWidth, H = innerHeight, v = cam.view, o = this.shift;
      if (HW.title && HW.title.isOpen) { o.on = false; return; }
      if (HW.photo && HW.photo.on) { o.on = false; if (v && v.enabled) cam.clearViewOffset(); return; }
      // on a desk the slip stands on the left: centre the strip in what is left, small enough to fit
      if (o.W !== W) { const p = document.getElementById('race'); o.left = p ? p.getBoundingClientRect().right : 0; if (o.left) o.W = W; }
      const phone = W <= 720, k = phone ? 1.12 : HW.math.clamp(0.9 * W / Math.max(200, W - o.left), 1.1, 1.45), x = -W * (k - 1) / 2 - (phone ? 0 : o.left / 2 * k), y = -H * (k - 1) / 2 + (phone ? H * 0.225 * k : 0);
      // glide over from the title's shift, together with the camera's own move
      if (!o.on) { o.on = true; o.u = v && v.enabled && !HW.cam.calm ? 0 : 1; o.x = v && v.enabled ? v.offsetX : 0; o.y = v && v.enabled ? v.offsetY : 0; }
      o.u = Math.min(1, o.u + dt / 0.7);
      const e = o.u * o.u * (3 - 2 * o.u), X = o.x + (x - o.x) * e, Y = o.y + (y - o.y) * e, w = W * (1 + (k - 1) * e), h = H * (1 + (k - 1) * e);
      if (v && v.enabled && v.offsetX === X && v.offsetY === Y && v.width === w && v.fullWidth === W && v.fullHeight === H) return;
      cam.setViewOffset(W, H, X, Y, w, h);
    },
  };

  // ------------------------------------------------------------ the physics overlay
  const TRAIL = 90;
  HW.overlay = {
    on: false,
    build(scene, sim) {
      const T = window.THREE;
      this.sim = sim;
      this.group = new T.Group(); this.group.visible = false;
      scene.add(this.group);
      const mk = (hex) => { const a = new T.ArrowHelper(new T.Vector3(0, 1, 0), new T.Vector3(), 1, hex, 0.9, 0.55); a.visible = false; this.group.add(a); return a; };
      this.items = sim.cars.map((car) => {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(TRAIL * 3), 3));
        geo.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(TRAIL * 3), 3));
        geo.setDrawRange(0, 0);
        const line = new T.Line(geo, new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
        line.frustumCulled = false;
        this.group.add(line);
        return { car, line, n: 0, floor: mk(0x33e06b), wall: mk(0xff8a1a), drag: mk(0xe23a2a), push: mk(0xffd23f) };
      });
    },
    set(on) { this.on = on; if (this.group) this.group.visible = on; },
    update(dt, sim) {
      if (!this.on || !this.items) return;
      const T = window.THREE, v = new T.Vector3(), o = new T.Vector3(), col = new T.Color();
      for (const it of this.items) {
        const c = it.car, show = c.mode === 'track' || c.mode === 'free';
        // trail: shift in the newest point, coloured blue (slow) to red (fast)
        const pos = it.line.geometry.attributes.position, cl = it.line.geometry.attributes.color;
        if (show) {
          pos.array.copyWithin(3, 0, (TRAIL - 1) * 3); cl.array.copyWithin(3, 0, (TRAIL - 1) * 3);
          pos.array[0] = c.pos.x; pos.array[1] = c.pos.y + 0.6; pos.array[2] = c.pos.z;
          col.setHSL(0.66 * (1 - HW.math.clamp(c.speed / 450, 0, 1)), 1, 0.55);
          cl.array[0] = col.r; cl.array[1] = col.g; cl.array[2] = col.b;
          it.n = Math.min(TRAIL, it.n + 1);
        } else it.n = 0;
        it.line.geometry.setDrawRange(0, it.n);
        pos.needsUpdate = true; cl.needsUpdate = true;
        const on = c.mode === 'track';
        for (const k of ['floor', 'wall', 'drag', 'push']) it[k].visible = false;
        if (!on) continue;
        // arrows in units of the car's weight: 1 g = 3 cm. Forces along the track (drag, the
        // booster's push) are a few percent of the weight, so they are drawn ten times longer.
        const f = c.frame, W = c.m * HW.units.G, k = 3 / W;
        o.set(c.pos.x + f.ux * 1.2, c.pos.y + f.uy * 1.2, c.pos.z + f.uz * 1.2);
        const arrow = (a, x, y, z, F, gain = 1) => {
          if (!(F * gain > W * 0.05)) return;
          v.set(x, y, z).normalize(); a.position.copy(o); a.setDirection(v); a.setLength(Math.min(18, F * k * gain), 0.9, 0.55); a.visible = true;
        };
        arrow(it.floor, f.ux, f.uy, f.uz, c.Nf);
        if (c.wallSide) arrow(it.wall, -f.rx * c.wallSide, -f.ry * c.wallSide, -f.rz * c.wallSide, c.Nw);
        const sg = c.v >= 0 ? 1 : -1, drag = (c.dragF || 0);
        arrow(it.drag, -f.tx * sg, -f.ty * sg, -f.tz * sg, drag, 10);
        if (c.Fdrive) arrow(it.push, f.tx * Math.sign(c.Fdrive), f.ty * Math.sign(c.Fdrive), f.tz * Math.sign(c.Fdrive), Math.abs(c.Fdrive), 10);
      }
    },
  };
})(window.HW);
