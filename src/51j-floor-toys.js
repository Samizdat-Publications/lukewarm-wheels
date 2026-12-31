// 51j-floor-toys.js - HW.toy: the things a kid has left on the rug, each built round 0,0,0 facing +z
// in its own material: rotocast vinyl with a mould seam (duck, dinosaur), lithographed tin worn to
// the metal (robot), beech blocks with printed letters, wax crayons in paper sleeves, dry cells,
// a squeezed juice carton, creased paper, and the set's own corrugated box. 51c places them and
// bakes the contact shade under each. The tin robot also stands on the bookcase (51f).
(function (HW) {
  const uv = (r) => HW.prints.uv(HW.prints.TOY, r), TOY = () => HW.prints.TOY, once = (k, f) => HW.surf.once('toy-' + k, f);
  const std = (o) => new window.THREE.MeshStandardMaterial(o), phys = (o) => new window.THREE.MeshPhysicalMaterial(o);

  const Y = HW.toy = {
    // materials for the floor. (The room's own versions of gloss, matte and metal know about the
    // bookcase and lamp; these do not.)
    mats: {
      vinyl: () => HW.surf.dress(phys({ roughness: 0.48, clearcoat: 0.32, clearcoatRoughness: 0.34, specularIntensity: 0.85 }), 'vinyl', { probe: true,
        wear: 9, pars: 'float seam;',
        color: `seam = exp(-pow(vSt.x / 0.055, 2.0)) * step(abs(vN0.x), 0.75);
          diffuseColor.rgb *= (0.90 + 0.18 * sN(vSt * 0.35)) * mix(vec3(0.55, 0.42, 0.34), vec3(1.0), smoothstep(0.05, 0.8, bake));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.62 + vec3(0.02, 0.014, 0.008), 0.35 * smoothstep(0.35, 0.9, wr.b) + 0.5 * wr.g);
          diffuseColor.rgb *= 1.0 - 0.16 * seam;`,
        rough: 'roughnessFactor = clamp(0.42 + 0.24 * wr.b + 0.2 * wr.g, 0.2, 0.9);',
        normal: 'normal = hump(normal, 0.035 * seam + 0.005 * sN(vSt * 7.0));',
        coat: 'material.clearcoatRoughness = clamp(0.24 + 0.4 * wr.b, 0.1, 0.8);',
        // soft plastic lets a little light round into the shaded side
        glow: 'totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * 0.10 * bake;',
      }),
      tin: () => HW.surf.dress(phys({ roughness: 0.35, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.16 }), 'tin', { probe: true,
        wear: 6.5, pars: 'float bare;',
        color: `bare = clamp(edge * smoothstep(0.30, 0.62, sN(vSt * 2.3) * 0.7 + 0.5 * wr.b) + smoothstep(0.55, 0.85, wr.g) + 0.8 * smoothstep(0.72, 0.80, sN(vSt * 1.4 + 3.0) * 0.8 + 0.35 * wr.b), 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.9 + 0.2 * sN(vSt * 0.7)), mix(vec3(0.42, 0.40, 0.37), vec3(0.20, 0.10, 0.05), smoothstep(0.4, 0.8, sN(vSt * 3.1))), bare);
          diffuseColor.rgb *= mix(0.45, 1.0, smoothstep(0.05, 0.8, bake));`,
        rough: 'roughnessFactor = clamp(0.30 + 0.25 * wr.b + 0.1 * bare, 0.15, 0.9);', metal: 'metalnessFactor = mix(metalnessFactor, 0.95, bare);',
        normal: 'normal = hump(normal, -0.012 * bare + 0.02 * sN(vSt * 0.8));', coat: 'material.clearcoat *= 1.0 - bare; material.clearcoatRoughness = clamp(0.10 + 0.4 * wr.b * wr.b + 0.25 * wr.g, 0.05, 0.8);',
      }),
      steel: () => HW.surf.dress(std({ roughness: 0.32, metalness: 1 }), 'toy-steel', { probe: true, wear: 5, color: 'diffuseColor.rgb *= mix(0.35, 1.0, smoothstep(0.1, 0.9, bake)) * (0.82 + 0.25 * sN(vSt * 1.7)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.07, 0.035), 0.5 * smoothstep(0.5, 0.9, wr.b));', rough: 'roughnessFactor = clamp(0.24 + 0.35 * wr.b + 0.2 * wr.g, 0.12, 0.9);' }),
      plastic: () => HW.surf.dress(phys({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.2 }), 'toy-plastic', { probe: true, wear: 14, color: 'diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.05, 0.8, bake)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + 0.03, 0.6 * wr.r + 0.5 * wr.g + 0.3 * edge);', rough: 'roughnessFactor = clamp(0.36 + 0.25 * wr.b + 0.35 * wr.r, 0.15, 0.9);', coat: 'material.clearcoatRoughness = clamp(0.16 + 0.35 * wr.b + 0.4 * wr.r, 0.05, 0.8);' }),
      beech: () => HW.surf.beech(),
      wax: () => HW.surf.dress(phys({ roughness: 0.55, clearcoat: 0.18, clearcoatRoughness: 0.45 }), 'wax', { probe: true, wear: 5, color: 'diffuseColor.rgb *= (0.85 + 0.3 * sN(vSt * vec2(3.0, 0.8))) * mix(0.55, 1.0, smoothstep(0.05, 0.8, bake)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.7 + 0.10, 0.45 * smoothstep(0.3, 0.8, wr.b));', normal: 'normal = hump(normal, 0.02 * sN(vSt * 3.0));', glow: 'totalEmissiveRadiance += diffuseColor.rgb * 0.05 * bake;' }),
      // corrugated board: the flutes ghost through the liner, fibres, scuffed pale edges, damp marks
      card: () => HW.surf.dress(std({ roughness: 0.95, side: window.THREE.DoubleSide }), 'card', {
        wear: 25, color: `diffuseColor.rgb *= (0.86 + 0.14 * sN(vSt * 0.18) + 0.10 * sN(vSt * vec2(9.0, 1.6)) + 0.03 * sin(vSt.x * 9.4)) * mix(vec3(0.42, 0.34, 0.27), vec3(1.0), smoothstep(0.02, 0.85, bake));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.34, 0.21), clamp(0.35 * edge + 0.35 * wr.g, 0.0, 0.7)); diffuseColor.rgb *= 1.0 - 0.14 * wr.b;`,
        normal: 'float fl = fwidth(vSt.x * 9.4); normal = hump(normal, (0.012 * sin(vSt.x * 9.4) * (1.0 - smoothstep(0.8, 2.4, fl)) + 0.03 * sN(vSt * 0.5)));',
      }),
      // thin printed stock: leaflets, the drawing, labels and the juice carton. uv = toy atlas
      print: () => HW.surf.dress(phys({ roughness: 0.62, clearcoat: 0.10, clearcoatRoughness: 0.3, side: window.THREE.DoubleSide }), 'toy-print', {
        uniforms: { uArt: { value: once('art', () => HW.prints.toys()) } }, pars: 'uniform sampler2D uArt; vec4 w5;',
        color: `diffuseColor.rgb *= texture2D(uArt, vSt).rgb; w5 = texture2D(uWear, vec2(vP.x + vP.y * 0.7, vP.z + vP.y * 0.4) / 13.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.75 + vec3(0.07, 0.055, 0.035), 0.4 * w5.b + 0.6 * w5.g); diffuseColor.rgb *= mix(vec3(0.5, 0.42, 0.35), vec3(1.0), smoothstep(0.05, 0.85, bake));`,
        rough: 'roughnessFactor = clamp(0.62 + 0.25 * w5.b, 0.2, 0.95);', normal: 'normal = hump(normal, 0.02 * sN(vP.xz * 1.3 + vP.y));', glow: 'totalEmissiveRadiance += diffuseColor.rgb * 0.03;',
      }),
      // the box front: printed card gone soft at the corners. uv = the box art, whole
      front: (tex) => HW.surf.dress(phys({ map: tex, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.25 }), 'box-front', {
        pars: 'float rub; vec4 w6;',
        color: `w6 = texture2D(uWear, vSt * vec2(44.0, 27.5) / 24.0); vec2 ed = min(vSt, 1.0 - vSt) * vec2(44.0, 27.5); float nr = min(ed.x, ed.y), cr = length(max(vec2(2.2) - ed, 0.0));
          rub = smoothstep(0.30, 0.0, nr - 0.65 * smoothstep(0.45, 0.9, sN(vSt * vec2(34.0, 21.0))) * w6.b - 0.12 * sN(vSt * 200.0)) * 0.8 + 0.8 * smoothstep(1.7, 2.7, cr + sN(vSt * 60.0) * 0.8);
          // one hard crease where it was stood on
          float cz = abs(vSt.x * 44.0 - 37.0 + (vSt.y * 27.5 - 27.5) * 0.42); rub = max(rub, smoothstep(0.10, 0.0, cz) * step(17.0, vSt.y * 27.5) * 0.75);
          diffuseColor.rgb *= 0.92 + 0.1 * sN(vSt * 9.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.37, 0.27), clamp(rub, 0.0, 0.85)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.32, 0.27), 0.30 * w6.g + 0.08 * w6.b);`,
        rough: 'roughnessFactor = clamp(0.40 + 0.3 * w6.b + 0.5 * rub, 0.2, 0.95);', coat: 'material.clearcoat *= 1.0 - clamp(rub, 0.0, 1.0); material.clearcoatRoughness = clamp(0.16 + 0.4 * w6.b * w6.b + 0.3 * w6.g, 0.08, 0.8);',
        normal: 'normal = hump(normal, 0.05 * sN(vSt * vec2(7.0, 4.0)) - 0.03 * smoothstep(0.2, 0.0, cz) * step(17.0, vSt.y * 27.5));',
      }),
      // ink with nothing under it: letters on the blocks
      ink: () => HW.surf.dress(std({ roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, depthWrite: false }), 'ink', { uniforms: { uArt: { value: once('art', () => HW.prints.toys()) } }, pars: 'uniform sampler2D uArt;', color: 'vec4 nk = texture2D(uArt, vSt); diffuseColor.rgb = nk.rgb * mix(0.5, 1.0, bake); diffuseColor.a = nk.a * 0.93;' }),
    },

    // ---- the set's own box, open, standing on its edge
    box(K) {
      const w = 44, h = 27.5, d = 8, kraft = 0x9a7446, side = 0x1b3245, C = { bin: 'card', r: 0.12 }, t = 0.42, bow = (u, v) => 0.35 * Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 1.15)), low = (x, y) => 0.45 + 0.55 * K.step(0, 5, y);
      const g = K.sheet(12, 8, [1, 1], (u, v) => [(u - 0.5) * w, v * h, d / 2 + bow(u, v)]); K.occ(g, low); K.add(g, 0, 0, 0, 0xffffff, { bin: 'front' });
      const wall = (fn, col, a, b) => { const q = K.sheet(10, 8, [a, b], fn); return q; };
      K.add(K.occ(wall((u, v) => [(u - 0.5) * w, v * h, d / 2 + bow(u, v) - t], 0, w, h), (x, y) => 0.12 + 0.6 * K.step(h - 9, h, y)), 0, 0, 0, kraft, C);
      K.add(K.occ(wall((u, v) => [(0.5 - u) * w, v * h, -d / 2 - bow(u, v) * 0.5], 0, w, h), low), 0, 0, 0, kraft, C).add(K.occ(wall((u, v) => [(0.5 - u) * w, v * h, -d / 2 - bow(u, v) * 0.5 + t], 0, w, h), (x, y) => 0.12 + 0.6 * K.step(h - 9, h, y)), 0, 0, 0, kraft, C);
      for (const s of [-1, 1]) { K.box(t, h, d - 0.1, s * (w / 2 - t / 2), h / 2, 0, side, Object.assign({ ao: (x, y) => 0.45 + 0.55 * K.step(0, 5, y), u: 3 }, C)); K.box(0.06, 9, 4.8, s * (w / 2 + 0.03), 6, 0, 0xb39058, { bin: 'plastic', r: 0 }); }
      K.box(w - 1, 0.3, d - 1, 0, 0.3, 0, 0x1a1009, { bin: 'card', r: 0 });
      // flaps: each hinges on a softened crease and shows its corrugated edge
      const flap = (len, dep, x, y, z, ry, open, out) => { const gm = K.sheet(6, 5, [len, dep], (u, v) => { const a = open + 0.25 * v * v, r = v * dep, wv = 0.25 * Math.sin(u * 5 + len) * v; return [(u - 0.5) * len * (1 - 0.03 * v), Math.cos(a) * r, Math.sin(a) * r + wv]; }); K.add(gm, x, y, z, out, Object.assign({ ry }, C)); const a = open + 0.25; const m = [0, Math.cos(a) * dep, Math.sin(a) * dep + 0.0], s = Math.sin(ry), c = Math.cos(ry); K.print(len * 0.97, t, uv(TOY().flute), x + s * m[2], y + m[1] + t * 0.3, z + c * m[2], { ry, rx: Math.PI / 2 - open - 0.25 + Math.PI / 2 }); };
      flap(w, 8.6, 0, h, -d / 2, Math.PI, 0.9, kraft); flap(d - 0.4, 7.4, -w / 2 + 0.1, h, 0, -Math.PI / 2, 0.72, kraft); flap(d - 0.4, 7.2, w / 2 - 0.1, h, 0, Math.PI / 2, 1.2, kraft);
      K.add(K.sheet(4, 6, [4.8, 9], (u, v) => [-3 + (u - 0.5) * 4.8, h - 1.5 - v * 7 + 0, -d / 2 - 0.45]), 0, 0, 0, 0xb39058, { bin: 'plastic' });
      for (const [a, l] of [[-10, 0.05], [7, -0.09]]) for (const [bw, bh, o] of [[4, 0.3, 0], [0.36, 1.05, 2], [0.36, 1.05, -2]]) K.box(bw, 27, bh, a + o, h - 7, -0.4 + (o ? 0.3 : 0), 0xd94a0a, { bin: 'plastic', r: 0.1, rz: l, rx: -0.03, ao: (x, y) => 0.25 + 0.75 * K.step(h - 6, h + 1, y) });
    },
    // three lengths of spare track, flung down, with two blue connectors; the floors must face up,
    // or you look through them at undersides that lie below the wool and the contact shade
    track(K) {
      const T = window.THREE, strip = (x, y, z, ry, L, bend) => { const pr = [[-2.1, 0.95], [-1.82, 0.95], [-1.8, 0.28], [1.8, 0.28], [1.82, 0.95], [2.1, 0.95], [2.1, 0], [-2.1, 0], [-2.1, 0.95]]; for (let i = 0; i < 8; i++) K.add(K.sheet(1, 14, [4, L], (u, v) => { const a = pr[i], b = pr[i + 1], px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * u, s = (v - 0.5) * L; return [px, py + bend * (4 * (v - 0.5) * (v - 0.5)) * 1.2, -s]; }), x, y, z, 0xd94a0a, { bin: 'plastic', ry }); for (const e of [-1, 1]) K.box(4.2, 0.3, 0.05, x + Math.sin(ry) * e * L / 2, y + 0.14 + bend * 1.2, z + Math.cos(ry) * e * L / 2, 0xd94a0a, { bin: 'plastic', r: 0, ry }); for (const e of [-1, 1]) for (const l of [-1, 1]) K.box(0.28, 0.95, 0.05, x + Math.sin(ry) * e * L / 2 + Math.cos(ry) * l * 1.96, y + 0.475 + bend * 1.2, z + Math.cos(ry) * e * L / 2 - Math.sin(ry) * l * 1.96, 0xd94a0a, { bin: 'plastic', r: 0, ry }); };
      strip(-3.4, 0, 0, 0.12, 30, 0.12); strip(3.5, 0, 1.5, -0.1, 30, 0.3); strip(0.5, 1.25, 0, 0.75, 22, 0.2);
      for (const [x, z, ry] of [[9.4, 9, 0.6], [-10, -8, -0.9]]) K.box(2.4, 0.34, 5, x, 0.17, z, 0x173a94, { bin: 'plastic', ry, r: 0.12 }).box(0.5, 0.18, 1, x, 0.42, z, 0x173a94, { bin: 'plastic', ry, r: 0.05 });
    },
    crayon(K, x, y, z, ry, col, L, roll = 0, tip = 1) {
      const T = window.THREE, r = 0.43, C = new T.Color(col), pale = C.clone().lerp(new T.Color(0xefe6d2), 0.16), rect = uv(TOY().sleeve), at = (s) => [x + Math.sin(ry) * s, y, z + Math.cos(ry) * s], o = { rx: Math.PI / 2, ry: 0, order: 'YXZ', bin: 'wax', n: 18 };
      const put = (g, s, c, b) => { const q = at(s); K.add(g, q[0], q[1], q[2], c, { bin: b, rx: Math.PI / 2, ry, order: 'YXZ' }); };
      const wax = K.scale(new T.LatheGeometry([[0, -L / 2], [r * 0.9, -L / 2 + 0.02], [r * 0.97, -L / 2 + 0.1], [r * 0.97, L / 2 - 1.0], [r * 0.8, L / 2 - 0.92], [r * (0.34 + 0.2 * (1 - tip)), L / 2 - 0.18 * tip], [r * 0.24, L / 2 - 0.06 * tip], [0, L / 2]].map((p) => new T.Vector2(p[0], p[1])), 18), 2.7, L); put(wax, 0, col, 'wax');
      const sl = L - 2.3, g = new T.CylinderGeometry(r * 1.035, r * 1.035, sl, 18, 1, true), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, K.mix(rect[0], rect[2], u.getY(i)), K.mix(rect[1], rect[3], ((1 - u.getX(i) + roll) % 1.0001))); put(g, -0.45, pale, 'print');
    },
    drawing(K) {
      K.add((K.sheet(22, 18, [1, 1], (u, v) => { const x = (u - 0.5) * 28, z = (0.5 - v) * 22, c = Math.max(0, u - 0.80) / 0.2, e = Math.max(0, v - 0.78) / 0.22, f = Math.abs(u - 0.5); return [x - c * c * e * 0.8, 0.16 + 0.22 * Math.max(0, K.noise(u * 3, v * 2.4, 4) + 0.25) + 2.3 * c * c * e * e + 0.8 * Math.pow(Math.max(0, 0.16 - u) / 0.16, 2) * (1 - v) + 0.10 * Math.exp(-f * 40), z + c * e * e * 0.6]; })), 0, 0, 0, 0xffffff, { bin: 'print' }).lastUv(uv(TOY().drawing));
      [[9.4, -13.2, 0.4, 0xb2301f, 8.4], [-6, 13, 1.9, 0x2c5790, 8.4], [2.6, 14.6, 1.3, 0x3f7a35, 5.2], [17.4, 2, 0.1, 0xe0a82a, 8.4], [4, -2, 0.9, 0xd9541c, 7.2]].forEach((c, i) => Y.crayon(K, c[0], i === 4 ? 0.72 : 0.47, c[1], c[2], c[3], c[4], i * 0.37, i % 2 ? 0.4 : 1));
    },
    leaflet(K) {                                                     // folded in four once, and never flat again
      K.add(K.sheet(16, 20, [1, 1], (u, v) => { const x = (u - 0.5) * 14, z = (0.5 - v) * 18, a = Math.abs(u - 0.5) * 2, b = Math.abs(v - 0.5) * 2; return [x, 0.22 + 1.5 * a * a * (0.35 + 0.65 * v) + 0.55 * b * b * (u > 0.5 ? 1 : 0.4) + 0.12 * K.noise(u * 4, v * 5, 2), z]; }), 0, 0, 0, 0xffffff, { bin: 'print' }); K.lastUv(uv(TOY().leaflet));
    },
    cells(K) {
      const T = window.THREE, cell = (x, y, z, ry, lie) => {
        const put = (g, s, col, b) => { const q = lie ? [x + Math.sin(ry) * s, y, z + Math.cos(ry) * s] : [x, y + s, z]; K.add(g, q[0], q[1], q[2], col, { bin: b, rx: lie ? Math.PI / 2 : 0, ry, order: 'YXZ' }); };
        const g = new T.LatheGeometry([[1.45, -2.85], [1.63, -2.82], [1.66, -2.72], [1.66, 2.72], [1.63, 2.82], [1.5, 2.85]].map((p) => new T.Vector2(p[0], p[1])), 32), u = g.attributes.uv, p = g.attributes.position, r = uv(TOY().cell); for (let i = 0; i < u.count; i++) u.setXY(i, K.mix(r[0], r[2], (u.getX(i) * 1.9999) % 1), K.mix(r[1], r[3], K.clamp((p.getY(i) + 2.85) / 5.7, 0.02, 0.98))); put(g, 0, 0xffffff, 'print');
        const L = (pts, c, b) => put(K.scale(new T.LatheGeometry(pts.map((q) => new T.Vector2(q[0], q[1])), 28), 9, 1), 0, c, b); L([[1.5, 2.8], [1.42, 2.9], [1.3, 2.86], [0.62, 2.86], [0.5, 3.2], [0.4, 3.28], [0, 3.3]], 0xc4c0b6, 'steel'); L([[0, -2.92], [1.1, -2.92], [1.3, -2.86], [1.5, -2.88]], 0xb0aca2, 'steel');
      };
      cell(0, 2.92, 0, 0.7, false); cell(5.4, 1.66, 2, 1.1, true); cell(1.6, 1.66, 6.2, 2.4, true);
    },
    blocks(K) {
      const s = 4, cube = (x, y, z, ry, k) => {
        K.box(s, s, s, x, y + s / 2, z, [0xf2e2c8, 0xe8d6ba, 0xfaecd6][k % 3], { ry, r: 0.26, bin: 'beech', g: k % 2, ao: (px, py) => 0.4 + 0.6 * K.step(0, 1.6, py) });
        const m = s - 0.5; for (let f = 0; f < 4; f++) { const a = ry + f * Math.PI / 2; K.print(m, m, uv(TOY().block((k + f * 3) % 8)), x + Math.sin(a) * (s / 2 + 0.012), y + s / 2, z + Math.cos(a) * (s / 2 + 0.012), { ry: a, bin: 'ink', rz: 0 }); }
        K.print(m, m, uv(TOY().block((k + 5) % 8)), x, y + s + 0.012, z, { rx: -Math.PI / 2, rz: ry, bin: 'ink' });
      };
      cube(-4.6, 0, 0, 0.1, 0); cube(0, 0, 0.4, -0.12, 1); cube(4.7, 0, -0.3, 0.2, 2); cube(-2.2, s, 0.1, -0.2, 3); cube(2.4, s, 0, 0.12, 4); cube(0.2, s * 2, 0, 0.35, 5); cube(8, 0, 6.4, 0.7, 7);
    },
    juice(K) {                                                       // squeezed once, folded ears, a bent straw
      const r = uv(TOY().juice), g = K.cushion(5, 11, 3.6, 0.16, 0.5, (p, n) => (Math.abs(n[2]) > 0.6 ? -0.42 * Math.exp(-((p[0] - 0.5) * (p[0] - 0.5) + (p[1] - 1.2) * (p[1] - 1.2)) / 3.4) : 0.05) - (Math.abs(n[0]) > 0.6 ? 0.25 * Math.exp(-Math.pow((p[1] - 1.5) / 2.2, 2)) : 0)), u = g.attributes.uv, p = g.attributes.position, f = g.userData.face;
      for (let i = 0; i < u.count; i++) { const a = Math.abs(f[i]), s = Math.sign(f[i]), v = K.mix(r[1], r[3], K.clamp(p.getY(i) / 11 + 0.5, 0, 1)); if (a === 3) u.setXY(i, K.mix(r[0], r[2], K.clamp(s * p.getX(i) / 5 + 0.5, 0, 1)), v); else if (a === 1) u.setXY(i, r[0] + 0.004, v); else u.setXY(i, r[0] + 0.004, r[3] - 0.02); }
      K.occ(g, (x, y) => 0.4 + 0.6 * K.step(-5.5, -3, y)); K.add(g, 0, 5.5, 0, 0xffffff, { bin: 'print' });
      for (const s of [-1, 1]) { K.add(K.sheet(3, 3, [1, 1], (a, b) => [s * (2.5 + 0.10 + 0.05 * a), 10.9 - a * 1.9, (b - 0.5) * 3.5 * (1 - a * 0.95)]), 0, 0, 0, 0xdedad0, { bin: 'print' }); K.lastUv([r[0] + 0.004, r[3] - 0.03, r[0] + 0.006, r[3] - 0.02]); }
      K.box(4.8, 0.14, 0.9, 0, 11.06, -0.5, 0x7f8f86, { bin: 'plastic', r: 0.04 });
      K.limb([[1.4, 10.4, 0.6, 0.27], [1.5, 13.0, 0.6, 0.27], [1.7, 14.1, 0.65, 0.29], [2.5, 14.9, 0.8, 0.29], [3.4, 15.4, 1.0, 0.27], [5.2, 15.9, 1.3, 0.27]], 0xe9dfc6, { steps: 26, bin: 'plastic' }).cyl(0.17, 0.17, 0.02, 5.22, 15.91, 1.3, 0x1a120c, { bin: 'plastic', rz: -1.3, n: 10 });
    },
    // a green vinyl sauropod, craning to see
    dino(K) {
      // [from, to, how softly it joins what came before], x y z radius; then four legs, mirrored
      const bones = [[[0, 6.6, -4, 2.6], [0, 4.4, -9, 1.35], 2.4], [[0, 4.4, -9, 1.35], [0, 3.6, -13, 0.7], 1], [[0, 3.6, -13, 0.7], [0.6, 5.2, -17, 0.22], 0.6], [[0, 8, 3, 2.3], [0, 12.4, 6.2, 1.5], 2.6], [[0, 12.4, 6.2, 1.5], [0, 17.2, 7.2, 1.15], 1.2]];
      const legs = [-3.6, 2.9].map((f) => [f, [1.9, 5.8, f, 1.9], [2.5, 2.6, f + 0.2, 1.25], [2.55, 0.9, f + 0.3, 1.42]]), cap = K.cap, join = K.join, egg = K.egg, len = K.len;
      const g1 = K.blob((x, y, z) => {
        const a = Math.abs(x); let d = egg(x, y, z, 0, 6.6, -0.6, 3.5, 3.5, 5.4);
        for (let i = 0; i < 5; i++) { const b = bones[i]; d = join(d, cap(x, y, z, b[0], b[1]), b[2]); }
        if (y > 14) { d = join(d, egg(x, y, z, 0, 18.1, 8.4, 1.55, 1.45, 2.2), 1.0); d = join(d, egg(x, y, z, 0, 17.6, 10.1, 1.2, 0.95, 1.25), 0.7); d = join(d, len(a - 1.0, y - 18.9, z - 8.5) - 0.62, 0.4); }
        if (y < 9) for (let i = 0; i < 2; i++) { const l = legs[i], f = l[0]; d = join(d, cap(a, y, z, l[1], l[2]), 1.5); d = join(d, cap(a, y, z, l[2], l[3]), 0.8); if (y < 2.4) for (let t = -0.8; t < 1; t += 0.8) d = join(d, len(a - 2.55 - t, y - 0.55, z - f - 1.55) - 0.46, 0.25); }
        // moulded wrinkles at the joints, and the flat it stands on
        d += 0.05 * Math.sin(y * 4.2 + z * 1.3) * K.step(4.5, 3, y) * K.step(0.8, 2, y); d += 0.055 * Math.sin((y - z * 0.4) * 3.6) * K.step(9, 11, y) * K.step(17, 15.5, y);
        d = Math.max(d, 0.05 - y); return y > 16 && y < 18 ? Math.max(d, -egg(x, y, z, 0, 17.05, 10.6, 1.5, 0.12, 1.5)) : d;
      }, [-5.2, -0.4, -18], [5.2, 20.6, 12.2], 0.68);
      K.occ(g1, (x, y, z, nx, ny) => (0.45 + 0.55 * K.step(0, 4, y)) * (0.55 + 0.45 * K.step(-1, 0.1, ny))); const c = [0.10, 0.20, 0.045], b = [0.36, 0.33, 0.13];
      K.add(g1, 0, 0, 0, 0xffffff, { bin: 'vinyl', tint: (x, y, z, nx, ny) => { const t = K.step(0.0, -0.75, ny) * K.step(2.2, 4, y) * (y < 16.4 ? 1 : 0.6), s = 1 - 0.35 * K.step(0.35, 0.9, ny) * (0.6 + 0.4 * Math.sin(z * 1.9)); return [K.mix(c[0] * s, b[0], t), K.mix(c[1] * s, b[1], t), K.mix(c[2] * s, b[2], t)]; } });
      for (const s of [-1, 1]) K.ball(0.42, s * 1.36, 18.95, 8.9, 0xe9dfc2, { bin: 'vinyl', n: 14 }).ball(0.25, s * 1.60, 19.0, 9.06, 0x0b0a08, { bin: 'plastic', n: 12 }).ball(0.12, s * 0.42, 18.0, 11.22, 0x10140a, { bin: 'vinyl', n: 8 });
      const ridge = [[0, 4.9, -12.4, 0.55], [0, 5.55, -10.6, 0.75], [0, 6.5, -8.6, 0.95], [0, 7.9, -6.4, 1.1], [0, 9.35, -4.2, 1.2], [0, 10.1, -2, 1.25], [0, 10.2, 0.3, 1.15], [0, 10.9, 2.0, 1.0], [0, 12.5, 3.6, 0.85], [0, 14.4, 4.9, 0.7], [0, 16.4, 5.75, 0.6]], lean = [-0.45, -0.5, -0.6, -0.6, -0.45, -0.15, 0.1, -0.7, -0.95, -1.2, -1.3];
      ridge.forEach((p, i) => { const g = K.cushion(p[3] * 0.62, p[3] * 1.9, p[3] * 1.5, p[3] * 0.28, p[3] * 0.3, (q, n) => -Math.max(0, q[1] / p[3] + 0.4) * p[3] * 0.42 * Math.abs(n[2])); K.add(g, 0, p[1], p[2], 0xb8862e, { bin: 'vinyl', rx: lean[i] }); });
    },
    duck(K) {
      const g = K.blob((x, y, z) => {
        const a = Math.abs(x); let d = K.egg(x, y, z, 0, 2.95, -0.3, 3.55, 2.85, 4.6); d = K.join(d, K.egg(x, y, z, 0, 3.6, 1.9, 2.7, 2.5, 2.7), 1.6); d = K.join(d, K.cap(x, y, z, [0, 4.0, -3.2, 1.6], [0, 6.0, -5.6, 0.35]), 1.9);
        d = K.join(d, K.len(x, y - 7.35, z - 1.9) - 2.45, 1.0); d = K.join(d, K.egg(a, y, z, 3.05, 3.75, -0.9, 0.75, 1.5, 2.5), 0.45); d = K.join(d, K.cap(a, y, z, [3.3, 4.1, -2.4, 0.5], [3.1, 4.9, -3.9, 0.22]), 0.6); d = K.join(d, K.cap(x, y, z, [0, 9.6, 1.4, 0.35], [0, 10.2, 0.7, 0.12]), 0.7);
        return Math.max(d + 0.04 * Math.sin(z * 4.5) * K.step(2.9, 3.3, a) * K.step(3.8, 2.6, y), 0.05 - y);
      }, [-4.6, -0.4, -6.6], [4.6, 11, 5.6], 0.58);
      K.occ(g, (x, y, z, nx, ny) => (0.45 + 0.55 * K.step(0, 2.6, y)) * (0.62 + 0.38 * K.step(-1, 0, ny))); K.add(g, 0, 0, 0, 0xe3a21c, { bin: 'vinyl', tint: (x, y, z) => 1 - 0.22 * K.step(3.4, 2.6, y) + 0.05 * K.noise(x, y, z) });
      const bill = K.blob((x, y, z) => K.join(K.egg(x, y, z, 0, 7.05, 4.5, 1.35, 0.5, 1.5), K.egg(x, y, z, 0, 6.45, 4.2, 1.05, 0.36, 1.15), 0.12), [-1.8, 5.6, 2.4], [1.8, 8, 6.4], 0.26); K.add(bill, 0, 0, 0, 0xc9481a, { bin: 'vinyl' });
      for (const k of [-1, 1]) K.ball(0.46, k * 1.32, 8.05, 3.78, 0xf2ead6, { bin: 'vinyl', n: 16, sz: 0.5, ry: k * 0.55 }).ball(0.27, k * 1.43, 8.05, 3.98, 0x0b0a08, { bin: 'plastic', n: 14, sz: 0.5, ry: k * 0.55 });
    },
    // a clockwork tin robot. In the room (flip given) it goes without its printed chest
    robot(K, X = 0, Y0 = 0, Z = 0, s = 1, room) {
      const art = room === undefined, tin = 0x71868c, red = 0x9c2c1c, pale = 0xc9b98a, B = art ? 'tin' : 'gloss', M = art ? 'steel' : 'metal', T = window.THREE;
      const b = (w, h, d, x, y, z, c, o = {}) => K.box(w * s, h * s, d * s, X + x * s, Y0 + y * s, Z + z * s, c, Object.assign({ bin: B, r: 0.3 * s }, o)), c = (r0, r1, h, x, y, z, col, o = {}) => K.cyl(r0 * s, r1 * s, h * s, X + x * s, Y0 + y * s, Z + z * s, col, Object.assign({ bin: B, n: 22 }, o)), ring = (r, t, x, y, z, col, o = {}) => K.add(new T.TorusGeometry(r * s, t * s, 8, 28), X + x * s, Y0 + y * s, Z + z * s, col, Object.assign({ bin: M }, o));
      for (const k of [-1, 1]) {
        b(3.3, 1.7, 5.4, k * 2.2, 0.86, 0.7, red, { r: 0.5 * s, ao: 0.8 }); b(2.7, 3.9, 3.3, k * 2.2, 3.5, 0, tin); for (const y of [2.4, 3.4, 4.4]) b(2.84, 0.22, 3.44, k * 2.2, y, 0, pale, { r: 0.08 * s });
        c(1.15, 1.15, 0.9, k * 4.65, 11.7, 0, pale, { rz: Math.PI / 2 }); b(1.7, 4.1, 2.0, k * 5.7, 10.0, 0.1, tin, { rx: -0.12 }); b(1.6, 3.8, 1.8, k * 5.7, 7.0, 1.5, tin, { rx: -0.75 }); c(1.0, 1.0, 1.75, k * 5.7, 8.4, 0.35, red, { rz: Math.PI / 2 });
        for (const q of [-1, 1]) b(0.45, 1.5, 0.9, k * 5.7 + q * 0.62, 5.6, 3.25, red, { r: 0.18 * s, rx: -0.8, rz: -q * 0.18 });
        c(0.95, 1.05, 0.7, k * 1.45, 16.8, 2.72, 0xe2a430, { rx: Math.PI / 2, bin: art ? 'plastic' : 'gloss' }); ring(1.08, 0.2, k * 1.45, 16.8, 2.95, 0xb8b4aa); c(0.4, 0.4, 0.5, k * 1.45, 16.8, 3.02, 0x1a100a, { rx: Math.PI / 2 }); c(0.8, 0.95, 0.9, k * 3.6, 16.4, 0, red, { rz: Math.PI / 2 });
      }
      b(8.4, 1.2, 5, 0, 6.0, 0, pale); b(8.8, 7.0, 5.4, 0, 10.0, 0, red, { r: 0.45 * s }); b(6.4, 0.8, 4.4, 0, 13.7, 0, pale); b(6.4, 4.6, 5, 0, 16.2, 0, tin, { r: 0.6 * s }); b(5.2, 0.9, 4, 0, 18.7, 0, red, { r: 0.35 * s });
      if (art) K.print(6.6, 5.9, uv(TOY().chest), 0, 10.1, 2.72, {}); else { b(6.6, 5.6, 0.2, 0, 10.1, 2.7, pale, { r: 0.08 }); for (const k of [-1, 1]) c(1.2, 1.2, 0.3, k * 1.5, 11, 2.85, 0x2a2420, { rx: Math.PI / 2 }); }
      for (let i = 0; i < 6; i++) b(0.28, 1.0, 0.16, -1.3 + i * 0.52, 14.75, 2.52, i % 2 ? 0x1c1814 : pale, { r: 0.04 }); for (const [x, y] of [[-3.95, 13.1], [3.95, 13.1], [-3.95, 6.95], [3.95, 6.95]]) K.ball(0.2 * s, X + x * s, Y0 + y * s, Z + 2.7 * s, 0xb8b4aa, { bin: M, n: 8 });
      const sp = []; for (let i = 0; i <= 30; i++) { const a = i * 1.05; sp.push([X + Math.cos(a) * 0.42 * s, Y0 + (19.1 + i * 0.075) * s, Z + Math.sin(a) * 0.42 * s, 0.09 * s]); } K.limb(sp, 0xb0aca2, { bin: M, steps: 120, sides: 5 }).ball(0.62 * s, X, Y0 + 21.8 * s, Z, 0xc2402a, { bin: art ? 'plastic' : 'gloss', n: 18 });
      c(0.3, 0.3, 2, -5.0, 9.4, -1.4, 0xb8b4aa, { rz: Math.PI / 2, bin: M, n: 10 }); for (const k of [-1, 1]) ring(0.72, 0.2, -6.3, 9.4 + k * 0.85, -1.4, 0xb8b4aa, { ry: Math.PI / 2 });
    },
  };
})(window.HW);
