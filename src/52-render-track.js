// 52-render-track.js - the orange track, drawn as injection-moulded translucent plastic (thin
// walls glow when the sun is behind them, polished wheel lanes, ribs, an embossed logo and arrow
// on every piece). The channel profile is swept
// along every channel of every track (a prop such as the V2791 hub draws its own lanes),
// piece joints with their connector clips, end buffers, and the TRACK SUPPORT towers /
// sweep blocks from layout.supports (one lattice tower mould in deep blue, which flatters orange).
(function (HW) {
  const TRACK_ORANGE = 0xec5c0a, FRAME_BLUE = 0x142f86;
  const PIECE = 30.5;              // cm of track one repeat of the moulding texture covers
  // rows of the moulding texture: the floor takes most of it, every other face shares the plain strip
  const FLOOR_V = 0.86, WALL_V0 = 0.9, WALL_V1 = 0.98;
  // how much light each part of the profile lets through (floor, wall, lip, outer, under, ...)
  const THIN = [0.45, 1, 1, 1, 0.4, 1, 1, 1], LIP = [1, 1, 1.12, 1, 0.9, 1, 1.12, 1];

  // Cross-section in the frame's (R, U) plane: running surface at U = 0. Each part is a
  // strip with its own normals (hard edges between parts, like moulded plastic).
  function profile(d) {
    const a = d.W / 2, t = d.wallT, h = d.wallH, f = d.floorT, r = 0.06;
    const P = [];
    // part: list of [r, u, nr, nu, v]
    const part = (pts) => P.push(pts);
    const floorPts = [];
    for (let k = 0; k <= 6; k++) { const x = -a + (2 * a * k) / 6; floorPts.push([x, 0, 0, 1]); }
    part(floorPts);                                                     // running surface
    part([[a, 0, -1, 0], [a, h - r, -1, 0]]);                           // right wall, inner face
    part([[a, h - r, -1, 0], [a + r * 0.3, h - r * 0.3, -0.7, 0.7], [a + t / 2, h, 0, 1], [a + t - r * 0.3, h - r * 0.3, 0.7, 0.7], [a + t, h - r, 1, 0]]); // rounded lip
    part([[a + t, h - r, 1, 0], [a + t, -f, 1, 0]]);                   // right wall, outer face
    part([[a + t, -f, 0, -1], [-a - t, -f, 0, -1]]);                    // underside
    part([[-a - t, -f, -1, 0], [-a - t, h - r, -1, 0]]);               // left wall, outer face
    part([[-a - t, h - r, -1, 0], [-a - t + r * 0.3, h - r * 0.3, -0.7, 0.7], [-a - t / 2, h, 0, 1], [-a - r * 0.3, h - r * 0.3, 0.7, 0.7], [-a, h - r, 1, 0]]);
    part([[-a, h - r, 1, 0], [-a, 0, 1, 0]]);                           // left wall, inner face
    // v coordinate: cumulative length around the profile
    let acc = 0, prev = null;
    for (const pts of P) for (const q of pts) { if (prev) acc += Math.hypot(q[0] - prev[0], q[1] - prev[1]); q.push(acc); prev = q; }
    return P;
  }

  // Sweep the profile over [s0, s1] with extra rings hugging each joint so seams are crisp.
  function sweep(path, s0, s1, prof, joints, step, profAt) {
    const T = window.THREE;
    const ss = [];
    const n = Math.max(2, Math.ceil((s1 - s0) / step));
    for (let k = 0; k <= n; k++) ss.push(s0 + (s1 - s0) * k / n);
    for (const j of joints) if (j > s0 + 0.2 && j < s1 - 0.2) ss.push(j - 0.07, j, j + 0.07);
    ss.sort((a, b) => a - b);
    const nearJoint = (s) => joints.some((j) => Math.abs(s - j) < 0.035);
    const pos = [], nor = [], uv = [], col = [], thin = [], idx = [];
    // distance from the joint behind each ring, so the logo sits at the same place on every piece
    const along = ss.map((s) => { let j0 = s0; for (const j of joints) if (j <= s + 1e-6 && j > j0) j0 = j; return s - j0; });
    const f = {};
    let base = 0;
    // a funnel changes width along its length: one profile per ring
    const rings = profAt ? ss.map((s) => profAt(s)) : null;
    for (let pi = 0; pi < prof.length; pi++) {
      const m = prof[pi].length;
      for (let i = 0; i < ss.length; i++) {
        path.frame(ss[i], f);
        // a seam is a dark line on the walls and floor, and a stress-whitened nick on the lips
        const shade = (nearJoint(ss[i]) ? (pi === 2 || pi === 6 ? 1.3 : 0.38) : 1) * LIP[pi], pts = rings ? rings[i][pi] : prof[pi];
        const half = Math.abs(pts[0][0]) || 1;
        for (const [r, u, nr, nu, v] of pts) {
          pos.push(f.px + f.rx * r + f.ux * u, f.py + f.ry * r + f.uy * u, f.pz + f.rz * r + f.uz * u);
          const nx = f.rx * nr + f.ux * nu, ny = f.ry * nr + f.uy * nu, nz = f.rz * nr + f.uz * nu, l = Math.hypot(nx, ny, nz) || 1;
          nor.push(nx / l, ny / l, nz / l);
          uv.push(along[i] / PIECE, pi === 0 ? (r / half * 0.5 + 0.5) * FLOOR_V : WALL_V0 + (WALL_V1 - WALL_V0) * ((v * 0.6) % 1));
          thin.push(THIN[pi]);
          col.push(shade, shade, shade);
        }
        if (i > 0) {
          const a0 = base + (i - 1) * m, b0 = base + i * m;
          for (let k = 0; k < m - 1; k++) {
            idx.push(a0 + k, a0 + k + 1, b0 + k, a0 + k + 1, b0 + k + 1, b0 + k);      // counter-clockwise from outside
          }
        }
      }
      base += ss.length * m;
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setAttribute('aThin', new T.Float32BufferAttribute(thin, 1));
    g.setIndex(idx);
    return g;
  }

  // The moulding, painted three times on one layout: height (for the normal map), colour (scuffs,
  // polished lanes) and roughness. U runs along a piece, V across the floor.
  let maps = null;
  function mouldMaps() {
    if (maps) return maps;
    const T = window.THREE, S = 2048, H = 256, F = H * FLOOR_V, rng = HW.rng(77);
    const mk = (bg) => { const c = HW.tex.canvas(S, H), x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, S, H); return [c, x]; };
    const [hc, hx] = mk('#808080'), [cc, cx] = mk('#f4f4f4'), [rc, rx] = mk('#8c8c8c');
    // canvas y runs down and V runs up: everything on the floor is drawn from the bottom edge
    const Y = (t) => H - t * F;
    // two shallow ribs, each a lit shoulder with a soft foot
    for (const t of [0.33, 0.67]) {
      const g = hx.createLinearGradient(0, Y(t) - 7, 0, Y(t) + 7);
      g.addColorStop(0, '#808080'); g.addColorStop(0.35, '#d8d8d8'); g.addColorStop(0.65, '#d8d8d8'); g.addColorStop(1, '#808080');
      hx.fillStyle = g; hx.fillRect(26, Y(t) - 7, S - 52, 14);
    }
    // wheel lanes: thousands of passes polish the plastic either side of the middle
    for (const t of [0.2, 0.8]) {
      const g = rx.createLinearGradient(0, Y(t) - 24, 0, Y(t) + 24);
      g.addColorStop(0, 'rgba(70,70,70,0)'); g.addColorStop(0.5, 'rgba(70,70,70,.8)'); g.addColorStop(1, 'rgba(70,70,70,0)');
      rx.fillStyle = g; rx.fillRect(0, Y(t) - 24, S, 48);
      const k = cx.createLinearGradient(0, Y(t) - 24, 0, Y(t) + 24);
      k.addColorStop(0, 'rgba(120,70,50,0)'); k.addColorStop(0.5, 'rgba(120,70,50,.16)'); k.addColorStop(1, 'rgba(120,70,50,0)');
      cx.fillStyle = k; cx.fillRect(0, Y(t) - 24, S, 48);
    }
    // tyre marks: a grey streak down each wheel lane, laid by many passes that never quite agree
    for (const t of [0.17, 0.23, 0.77, 0.83]) for (let k = 0; k < 9; k++) {
      const x0 = rng() * S * 0.8, l = S * (0.2 + rng() * 0.6), y = Y(t) + (rng() - 0.5) * 9;
      cx.strokeStyle = `rgba(58,50,52,${0.07 + rng() * 0.09})`; cx.lineWidth = 2.5 + rng() * 5;
      cx.beginPath(); cx.moveTo(x0, y); cx.quadraticCurveTo(x0 + l / 2, y + (rng() - 0.5) * 12, x0 + l, y + (rng() - 0.5) * 6); cx.stroke();
    }
    // gloss is never even: broad cloudy patches break up the highlight
    for (let i = 0; i < 150; i++) {
      const x0 = rng() * S, y = rng() * H, r = 14 + rng() * 46, g = rx.createRadialGradient(x0, y, 0, x0, y, r), v = rng() < 0.5 ? 60 : 200;
      g.addColorStop(0, `rgba(${v},${v},${v},.26)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); rx.fillStyle = g; rx.fillRect(x0 - r, y - r, 2 * r, 2 * r);
    }
    // ejector pins leave a faint ring wherever they pushed the piece out of its mould
    for (const x0 of [150, 1010, 1330, 1890]) for (const t of [0.5]) {
      hx.strokeStyle = '#4c4c4c'; hx.lineWidth = 2.5; hx.beginPath(); hx.arc(x0, Y(t), 15, 0, 6.3); hx.stroke();
      cx.strokeStyle = 'rgba(110,40,16,.3)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(x0, Y(t), 15, 0, 6.3); cx.stroke();
    }
    // scuffs run with the track, because that is the way the cars go
    for (let i = 0; i < 260; i++) {
      const y = Y(rng()), x0 = rng() * S, l = 20 + rng() * rng() * 420, a = 0.05 + rng() * 0.16, light = rng() < 0.55;
      cx.strokeStyle = light ? `rgba(255,255,255,${a * 2})` : `rgba(80,30,20,${a})`;
      rx.strokeStyle = `rgba(210,210,210,${a * 2})`;
      cx.lineWidth = rx.lineWidth = 0.5 + rng() * 1.2;
      const dy = (rng() - 0.5) * 6;
      for (const x of [cx, rx]) { x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + l, y + dy); x.stroke(); }
    }
    // raised logo and a direction arrow between the ribs, one of each per piece
    hx.save(); hx.translate(560, Y(0.5)); hx.transform(1, 0, -0.2, 1, 0, 0);
    hx.font = '900 42px "Arial Black", Impact, sans-serif'; hx.textAlign = 'center'; hx.textBaseline = 'middle';
    hx.fillStyle = '#e8e8e8'; hx.fillText('LUKEWARM', 0, 2); hx.restore();
    cx.save(); cx.translate(560, Y(0.5)); cx.transform(1, 0, -0.2, 1, 0, 0);
    cx.font = '900 42px "Arial Black", Impact, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillStyle = 'rgba(150,50,20,.2)'; cx.fillText('LUKEWARM', 1, 4); cx.fillStyle = '#ffffff'; cx.fillText('LUKEWARM', 0, 2); cx.restore();
    for (const [x, col] of [[hx, '#e8e8e8'], [cx, '#ffffff']]) {
      x.fillStyle = col;
      for (let k = 0; k < 3; k++) {
        const ax = 1480 + k * 40, y = Y(0.5);
        x.beginPath(); x.moveTo(ax, y - 24); x.lineTo(ax + 16, y - 24); x.lineTo(ax + 40, y); x.lineTo(ax + 16, y + 24); x.lineTo(ax, y + 24); x.lineTo(ax + 24, y); x.closePath(); x.fill();
      }
    }
    // the ends of a piece sink a little into the seam, and collect dirt there
    for (const [x0, x1] of [[0, 26], [S, S - 26]]) {
      const g = cx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(70,20,10,.4)'); g.addColorStop(1, 'rgba(70,20,10,0)');
      cx.fillStyle = g; cx.fillRect(Math.min(x0, x1), 0, 26, H);
    }
    const an = (t) => { t.anisotropy = 8; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; return t; };
    maps = {
      map: an(HW.tex.three(cc, { srgb: true })),
      normalMap: an(HW.tex.three(HW.tex.normalFrom(hc, 1.6), { srgb: false })),
      roughnessMap: an(HW.tex.three(rc, { srgb: false })),
    };
    return maps;
  }

  // Translucent toy plastic. Two changes to the stock shader: sunlight from behind a thin wall
  // comes through it, deeper and redder than it went in, and reflections take the colour of the
  // plastic, which is what stops a flat floor from greying out at a grazing angle.
  function trackMaterial(vertexColors) {
    const T = window.THREE;
    const m = new T.MeshPhysicalMaterial(Object.assign({
      color: TRACK_ORANGE, roughness: 0.78, metalness: 0, vertexColors,
      normalScale: new T.Vector2(1.5, 1.5), specularIntensity: 0.5, envMapIntensity: 0.55,
    }, mouldMaps()));
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aThin;\nvarying float vThin;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin = aThin;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vThin;')
        // moulded detail smaller than a pixel only sparkles: fade seams and ribs out by cm per pixel
        .replace('#include <color_fragment>', `float lwFar = smoothstep(0.06, 0.2, length(fwidth(vViewPosition)));
          #ifdef USE_COLOR
            diffuseColor.rgb *= mix(vColor.rgb, vec3(1.0), lwFar);
          #endif`)
        .replace('#include <normal_fragment_maps>', `vec3 lwFlat = normal;
          #include <normal_fragment_maps>
          normal = normalize(mix(normal, lwFlat, lwFar * 0.9));`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          vec3 deep = diffuseColor.rgb * vec3(1.0, 0.72, 0.5);
          #if NUM_DIR_LIGHTS > 0
            float thru = max(0.0, -dot(normal, directionalLights[0].direction));
            float into = pow(max(0.0, dot(-normalize(vViewPosition) * -1.0, -directionalLights[0].direction)), 3.0);
            reflectedLight.directDiffuse += directionalLights[0].color * deep * vThin * thru * (0.2 + 0.2 * into);
          #endif
          reflectedLight.indirectDiffuse += deep * 0.05 * (0.4 + vThin);
          reflectedLight.directSpecular *= vec3(1.0, 0.74, 0.5);
          reflectedLight.indirectSpecular *= vec3(0.8, 0.42, 0.2);`);
    };
    m.customProgramCacheKey = () => 'lw-track-3';
    return m;
  }

  // Wear for solid plastic and painted wood: one tiling canvas (red = scratches, green = gloss,
  // blue = dust and chips) looked up by world position, so a shell needs no UVs of its own.
  let wearTex = null;
  function wearMap() {
    if (wearTex) return wearTex;
    const T = window.THREE, S = 512, r = HW.rng(313), c = HW.tex.canvas(S, S), x = c.getContext('2d');
    x.fillStyle = 'rgb(0,60,50)'; x.fillRect(0, 0, S, S); x.globalCompositeOperation = 'lighter';
    const tile = (fn) => { for (const a of [0, S]) for (const b of [0, S]) { x.save(); x.translate(-a, -b); fn(); x.restore(); } };
    for (let i = 0; i < 90; i++) {
      const px = r() * S, py = r() * S, R = 20 + r() * 70, col = r() < 0.5 ? '0,120,0' : '0,0,120';
      tile(() => { const g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, `rgba(${col},.42)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(px - R, py - R, 2 * R, 2 * R); });
    }
    for (let i = 0; i < 170; i++) {
      const px = r() * S, py = r() * S, a = r() * 6.3, l = 6 + r() * r() * 110, w = 0.5 + r() * 1.1, k = 0.2 + r() * 0.6;
      tile(() => { x.strokeStyle = `rgba(255,70,0,${k})`; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l * 0.5); x.stroke(); });
    }
    wearTex = HW.tex.three(c, { srgb: false }); wearTex.wrapS = wearTex.wrapT = T.RepeatWrapping; wearTex.anisotropy = 4;
    return wearTex;
  }
  // k: [scratches on flat faces, wear on rounded edges, dust on top]; pale: what shows underneath
  function worn(m, k, pale, gloss) {
    const T = window.THREE, u = { uWear: { value: null }, uWearK: { value: new T.Vector3(...k) }, uPale: { value: new T.Color(...pale) }, uGloss: { value: new T.Vector2(...(gloss || [0.33, 0.62])) } };
    m.onBeforeCompile = (sh) => {
      u.uWear.value = wearMap(); Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP;\nvarying vec3 vWearN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWearP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWearN = mat3(modelMatrix) * objectNormal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP;\nvarying vec3 vWearN;\nuniform sampler2D uWear;\nuniform vec3 uWearK, uPale;\nuniform vec2 uGloss;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 wn = normalize(vWearN), wa = abs(wn);
          vec4 wear = texture2D(uWear, (wa.y > 0.6 ? vWearP.xz : (wa.x > wa.z ? vWearP.zy : vWearP.xy)) / 15.0);
          float rim = smoothstep(0.05, 0.22, 1.0 - max(wa.x, max(wa.y, wa.z)));
          diffuseColor.rgb *= 0.88 + 0.3 * wear.b;
          diffuseColor.rgb = mix(diffuseColor.rgb, uPale, clamp(wear.r * uWearK.x + rim * uWearK.y * smoothstep(0.2, 0.42, wear.b + 0.4 * wear.r), 0.0, 0.8));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.39, 0.33), uWearK.z * smoothstep(0.7, 1.0, wn.y) * (0.5 + wear.b));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(uGloss.x, uGloss.y, clamp(wear.g * 1.5 - 0.2, 0.0, 1.0));');
    };
    m.customProgramCacheKey = () => 'lw-worn-1';
    return m;
  }

  // Straight square-section struts written into one geometry: a lattice tower is a few hundred of
  // them, far too many to make as separate meshes even for a moment.
  function strutter() {
    const T = window.THREE, box = new T.BoxGeometry(1, 1, 1).toNonIndexed();
    const bp = box.attributes.position.array, bn = box.attributes.normal.array, bu = box.attributes.uv.array;
    const pos = [], nor = [], uv = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), d = new T.Vector3(), v = new T.Vector3();
    return {
      add(ax, ay, az, bx, by, bz, w, t) {
        d.set(bx - ax, by - ay, bz - az); const len = d.length(); if (len < 1e-3) return;
        q.setFromUnitVectors(up, d.divideScalar(len));
        for (let i = 0; i < bp.length; i += 3) {
          v.set(bp[i] * w, bp[i + 1] * len, bp[i + 2] * (t || w)).applyQuaternion(q);
          pos.push(v.x + (ax + bx) / 2, v.y + (ay + by) / 2, v.z + (az + bz) / 2);
          v.set(bn[i], bn[i + 1], bn[i + 2]).applyQuaternion(q); nor.push(v.x, v.y, v.z);
          uv.push(bu[(i / 3) * 2], bu[(i / 3) * 2 + 1]);
        }
      },
      mesh(mat) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        return pos.length ? new T.Mesh(g, mat) : null;
      },
    };
  }

  // Bake a group of static meshes into one mesh per material: hundreds of tower rungs and clips
  // were each a draw call (the kitchen drew ~1300 a frame). Same look, same shadows.
  function bake(group) {
    const T = window.THREE, bins = new Map();
    group.updateMatrixWorld(true);
    group.traverse((o) => {
      if (!o.isMesh) return;
      let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') geo.deleteAttribute(k);
      geo.applyMatrix4(o.matrixWorld);
      if (!bins.has(o.material)) bins.set(o.material, []);
      bins.get(o.material).push(geo);
    });
    const out = new T.Group();
    for (const [mat, list] of bins) {
      const m = new T.Mesh(window.THREEX.mergeGeometries(list), mat);
      m.castShadow = true; m.receiveShadow = true;
      out.add(m);
      for (const gg of list) gg.dispose();
    }
    return out;
  }

  HW.renderTrack = {
    materials: null, trackMaterial, worn, bake, PIECE, FLOOR_V,
    ORANGE: TRACK_ORANGE, BLUE: FRAME_BLUE,
    build(scene, L) {
      const group = this.buildGroup(L);
      scene.add(group);
      this.group = group;
      return group;
    },

    // the whole track as one group, not yet in a scene (the Track Builder previews with it)
    buildGroup(L) {
      const T = window.THREE, d = { W: L.dims.W, wallT: L.dims.wallT, wallH: L.dims.wallH, floorT: L.dims.floorT };
      const mat = trackMaterial(true);
      this.materials = { track: mat };
      const group = new T.Group();
      const prof = profile(d);
      for (const ch of L.channels) {
        const tr = ch.track;
        const profAt = tr.W ? (s) => profile({ W: tr.widthAt(s), wallT: d.wallT, wallH: d.wallH, floorT: d.floorT }) : null;
        const geo = sweep(tr, ch.s0, ch.s1, prof, tr.joints, 0.35, profAt);
        const mesh = new T.Mesh(geo, mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.name = 'track-' + ch.track.id + '-' + ch.name;
        group.add(mesh);
      }
      // connector clips under every joint between two moulded pieces
      const clipMat = new T.MeshPhysicalMaterial({ color: FRAME_BLUE, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.35 });
      // a cuff that cradles the joint: a sole plate, a cheek up each outer wall, and a grip rib
      const RB = window.THREEX.RoundedBoxGeometry, cuffs = new Map();
      const cuffGeo = (W) => {
        const key = W.toFixed(2);
        if (!cuffs.has(key)) {
          const out = W / 2 + d.wallT, parts = [];
          const add = (w, h, l, x, y, z) => { const g0 = new RB(w, h, l, 2, Math.min(w, h) * 0.3); g0.translate(x, y, z); parts.push(g0); };
          // the sole hangs clear of the floor, so a banked or curving piece never cuts through it
          add(2 * out + 0.44, 0.2, 1.7, 0, -d.floorT - 0.24, 0);
          for (const sg of [-1, 1]) {
            add(0.2, d.wallH * 0.62 + d.floorT + 0.3, 1.7, sg * (out + 0.13), (d.wallH * 0.62 - d.floorT - 0.3) / 2, 0);
            for (const z of [-0.5, 0, 0.5]) add(0.12, 0.42, 0.16, sg * (out + 0.24), 0.12, z);
          }
          cuffs.set(key, window.THREEX.mergeGeometries(parts));
        }
        return cuffs.get(key);
      };
      const f = {}, clips = new T.Group();
      for (const tr of L.tracks) for (const js of tr.clips) {
        tr.frame(js, f);
        const clip = new T.Mesh(cuffGeo(tr.W ? tr.widthAt(js) : d.W), clipMat);
        clip.position.set(f.px, f.py, f.pz);
        const q = HW.Q.fromBasis({ x: f.rx, y: f.ry, z: f.rz }, { x: f.ux, y: f.uy, z: f.uz }, { x: -f.tx, y: -f.ty, z: -f.tz });
        clip.quaternion.set(q.x, q.y, q.z, q.w);
        clips.add(clip);
      }
      if (clips.children.length) group.add(bake(clips));
      // end buffers and other solid blocks (the same boxes Rapier collides with)
      const bufMat = new T.MeshPhysicalMaterial({ color: 0xd81e1e, roughness: 0.4, clearcoat: 0.4 });
      for (const b of L.solids || []) {
        if (b.kind !== 'buffer') continue;
        const m = new T.Mesh(new window.THREEX.RoundedBoxGeometry(b.h[0] * 2, b.h[1] * 2, b.h[2] * 2, 2, 0.1), bufMat);
        m.position.set(b.c[0], b.c[1], b.c[2]);
        if (b.q) m.quaternion.set(b.q.x, b.q.y, b.q.z, b.q.w);
        m.castShadow = true; m.receiveShadow = true;
        group.add(m);
      }
      group.add(this.buildSupports(L));
      return group;
    },

    // TRACK SUPPORT towers (ladder posts on a foot) and stepped sweep blocks
    buildSupports(L) {
      const T = window.THREE, X = window.THREEX;
      const g = new T.Group();
      const mat = new T.MeshPhysicalMaterial({ color: FRAME_BLUE, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 });
      const dark = new T.MeshStandardMaterial({ color: 0x14204a, roughness: 0.75 });
      const st = strutter();
      for (const sp of L.supports) {
        if (sp.kind === 'post') {
          const h = sp.top;
          // a standing tower has its foot on the floor; a hanging one clamps under the seat
          const y0 = sp.hang != null ? sp.hang : 0, dn = sp.hang != null ? -1 : 1;
          const put = (w, hh, y) => { const m = new T.Mesh(new X.RoundedBoxGeometry(w, hh, w, 3, Math.min(0.2, hh * 0.4)), mat); m.position.set(sp.x, y0 + dn * y, sp.z); g.add(m); };
          put(6.2, 0.42, 0.27); put(4.4, 0.36, 0.62); put(3.1, 0.4, 0.95);        // a stepped foot
          for (const ax of [-1, 1]) for (const az of [-1, 1]) {
            const pad = new T.Mesh(new T.CylinderGeometry(0.55, 0.6, 0.12, 14), dark);
            pad.position.set(sp.x + ax * 2.3, y0 + dn * 0.06, sp.z + az * 2.3);
            const cap = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 0.14, 14), mat);
            cap.position.set(sp.x + ax * 2.4, y0 + dn * 0.53, sp.z + az * 2.4);
            g.add(pad, cap);
          }
          // four tapering legs, braced in alternating diagonals with a ring at every bay
          const yb = 1.05, len = Math.abs(h - y0) - yb;
          if (len > 0.4) {
            const wAt = (t) => 1.12 - 0.5 * t, bays = Math.max(1, Math.round(len / 2.7));
            const P = (t, i) => { const w = wAt(t), sx = i === 0 || i === 3 ? -1 : 1, sz = i < 2 ? -1 : 1; return [sp.x + sx * w, y0 + dn * (yb + len * t), sp.z + sz * w]; };
            for (let i = 0; i < 4; i++) st.add(...P(0, i), ...P(1, i), 0.36);
            for (let k = 0; k < bays; k++) {
              const t0 = k / bays, t1 = (k + 1) / bays;
              for (let i = 0; i < 4; i++) {
                const j = (i + 1) % 4, flip = (k + i) % 2;
                st.add(...P(t0, flip ? j : i), ...P(t1, flip ? i : j), 0.2);
                st.add(...P(t1, i), ...P(t1, j), 0.24);
              }
            }
          }
          // head of the tower and a bracket reaching across to grip the channel
          const head = new T.Mesh(new X.RoundedBoxGeometry(1.8, 1.0, 1.8, 2, 0.2), mat);
          head.position.set(sp.x, h - (sp.clip ? 0 : 0.4), sp.z);    // a free-standing head sits just under the floor
          g.add(head);
          if (sp.clip) {
            const a = new T.Vector3(sp.x, h, sp.z), b = new T.Vector3(sp.clip[0], sp.clip[1], sp.clip[2]);
            const len = a.distanceTo(b) + 0.6;
            const arm = new T.Mesh(new X.RoundedBoxGeometry(0.9, 0.5, len, 2, 0.12), mat);
            arm.position.copy(a).lerp(b, 0.5);
            arm.lookAt(b);
            g.add(arm);
          }
        } else if (sp.kind === 'bracket') {
          // a collar round a table leg and a strut out to the spiral channel
          const collar = new T.Mesh(new X.RoundedBoxGeometry(5.6, 1.4, 5.6, 2, 0.25), mat);
          collar.position.set(sp.leg[0], sp.a[1], sp.leg[1]);
          const a = new T.Vector3(...sp.a), b = new T.Vector3(...sp.b);
          const arm = new T.Mesh(new X.RoundedBoxGeometry(0.9, 0.5, a.distanceTo(b) + 0.6, 2, 0.12), mat);
          arm.position.copy(a).lerp(b, 0.5);
          arm.lookAt(b);
          g.add(collar, arm);
        } else {
          const h = Math.max(0.3, sp.top);
          for (let k = 0; k < 3; k++) {
            const w = 4.4 - k * 1.1;
            const step = new T.Mesh(new X.RoundedBoxGeometry(w, h / 3 + 0.01, 3.4, 2, 0.1), mat);
            step.position.set(sp.x, h / 6 + (k * h) / 3, sp.z);
            g.add(step);
          }
        }
      }
      const lattice = st.mesh(mat);
      if (lattice) g.add(lattice);
      return bake(g);
    },
  };
})(window.HW);
