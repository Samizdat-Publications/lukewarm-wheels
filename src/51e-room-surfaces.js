// 51e-room-surfaces.js - HW.surf: what everything in the room and on the rug is made of. Each
// material takes the scans at their real size (uv is in centimetres, see 51d), breaks its gloss up
// with the photographed wear mask, darkens and dirties its creases from the shade baked into each
// vertex, and wears pale where an edge has been rubbed. The whole room also gets two lights
// worked out in the shader: the depth of the bookcase's shelves, and the lamp in the corner.
(function (HW) {
  const NOISE = `
    float sH(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float sN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sH(i), sH(i + vec2(1,0)), f.x), mix(sH(i + vec2(0,1)), sH(i + vec2(1,1)), f.x), f.y); }
    // relief from a height in cm, by its change across the screen (dh = that change along x and y)
    vec3 hump(vec3 N, vec2 dh){ vec3 P = -vViewPosition, a = dFdx(P), b = dFdy(P), r1 = cross(b, N), r2 = cross(N, a); float d = dot(a, r1);
      vec3 g = (dh.x * r1 + dh.y * r2) * sign(d) / max(abs(d), 1e-9); float l = length(g); return normalize(N - g * min(1.0, 0.9 / max(l, 1e-6))); }
    vec3 hump(vec3 N, float h){ return hump(N, vec2(dFdx(h), dFdy(h))); }`;
  // Sunlight thrown back up off the floor: how much of the lit window pattern (hwGobo, 50) lies
  // under a point, blurred more the higher it is. Falls on what faces down, and a little on the rest
  const BOUNCE = `
    vec3 upGlow(vec3 p, vec3 n){
      float dn = max(0.0, 0.10 - n.y) / 1.10, lit = 0.35, gl = 0.0, hi = smoothstep(60.0, 160.0, p.y);
      #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if (hwGobo.w > 0.0) {
          vec2 q = (p.xz - hwGobo.xy) / hwGobo.z; float w = 16.0 + 0.62 * p.y / hwGobo.z, s = abs(mod(q.y + q.x * 0.7368 + 80.0, 160.0) - 80.0);
          lit = smoothstep(-56.0 - w, -56.0 + w, q.x) * (1.0 - smoothstep(62.0 - w, 62.0 + w, q.x)) * mix(1.0 - smoothstep(57.0 - w, 57.0 + w, s), 0.68, smoothstep(30.0, 90.0, w));
          // and the shape of the window itself, mirrored by the varnish and softened on its way up
          vec2 f = p.xz - vec2(0.6333, -0.4667) * p.y, g = (f - hwGobo.xy) / hwGobo.z, e = abs(f - vec2(0.0, 6.0)) - vec2(95.0, 75.0); float u = abs(mod(g.y + g.x * 0.7368 + 80.0, 160.0) - 80.0);
          gl = hi * smoothstep(-70.0, -42.0, g.x) * (1.0 - smoothstep(48.0, 76.0, g.x)) * (1.0 - smoothstep(44.0, 70.0, u)) * (1.0 - 0.45 * (1.0 - smoothstep(3.0, 17.0, abs(g.x + 17.0)))) * (1.0 - 0.35 * (1.0 - smoothstep(3.0, 15.0, abs(u - 19.0)))) * smoothstep(-6.0, 16.0, max(e.x, e.y));
        }
      #endif
      vec2 r = abs(p.xz - vec2(0.0, 6.0)) - vec2(95.0, 75.0); float rug = 1.0 - smoothstep(-14.0, 14.0, max(r.x, r.y));
      return dn * (mix(mix(vec3(1.0, 0.60, 0.33), vec3(0.42, 0.40, 0.46), rug), vec3(0.90, 0.78, 0.60), hi) * (0.10 + lit) / (1.0 + p.y * p.y / 26000.0) + vec3(0.30, 0.225, 0.14) * gl);
    }`;
  // how open to the room, and to the low sun, a point inside the bookcase is
  const SHELF = `
    uniform vec4 uCase, uLamp, uRoom, uPane; uniform vec3 uLo, uHi, uSun;
    void shelf(vec3 p, inout float ak, inout float sk){
      if (p.x < uCase.x || p.x > uCase.y || p.z > uCase.z - 0.1 || p.y > uCase.w || p.y < 10.0) return;
      float d = uCase.z - p.z, y = p.y - 10.1, b = max(0.0, y - floor(y / 35.5) * 35.5), t = max(0.0, 33.3 - b), hw = (uCase.y - uCase.x) * 0.5;
      float l = mod(p.x - uCase.x, hw), r = hw - l;
      float v = 0.5 * (t / sqrt(t * t + d * d + 0.01) + b / sqrt(b * b + d * d + 0.01)), h = 0.5 * (l / sqrt(l * l + d * d + 0.01) + r / sqrt(r * r + d * d + 0.01));
      ak *= mix(0.045, 1.0, pow(clamp(v * h, 0.0, 1.0), 1.7));
      sk *= smoothstep(-0.5, 2.5, t - d * 2.143) * smoothstep(-0.5, 2.0, (uRoom.x > 0.0 ? r : l) - d * 1.357);
    }
    // a mirror inside the bookcase sees the room only if the reflected ray gets out at the front
    float mouth(vec3 p, vec3 r){
      if (p.x < uCase.x || p.x > uCase.y || p.z > uCase.z - 0.1 || p.y > uCase.w || p.y < 10.0) return 1.0;
      if (r.z <= 0.001) return 0.08;
      float k = (uCase.z - p.z) / r.z, hw = (uCase.y - uCase.x) * 0.5, y = p.y - 10.1;
      vec2 a = vec2(mod(p.x - uCase.x, hw), max(0.0, y - floor(y / 35.5) * 35.5)) + r.xy * k, c = min(a, vec2(hw, 33.3) - a);
      return mix(0.08, 1.0, smoothstep(-1.5, 1.5, min(c.x, c.y)));
    }
    // the shadow of one big box (bookcase, wall cupboards) on whatever stands behind it
    void bulk(vec3 p, inout float sk){
      if (all(greaterThan(p, uLo - 0.4)) && all(lessThan(p, uHi + 0.4))) return;
      vec3 a = (uLo - p) / uSun, b = (uHi - p) / uSun, lo = min(a, b), hi = max(a, b);
      sk *= 1.0 - smoothstep(0.0, 9.0, min(hi.x, min(hi.y, hi.z)) - max(max(lo.x, lo.y), max(lo.z, 0.0)));
      // the sun comes in at the window and nowhere else: not through the wall under the sill, nor
      // onto the backs and undersides of what stands below it, nor through the south wall
      float dw = abs(p.x - uRoom.y);
      sk *= (dw < 82.0 ? smoothstep(87.5, 89.8, p.y) : smoothstep(84.0, 94.0, p.y + dw / abs(uSun.x) * uSun.y)) * smoothstep(3.0, 26.0, uRoom.z - p.z);
    }
    // how much of the window a mirror at p, looking along r, would really see: near that wall the
    // photographed room it reflects is much too far away
    float glint(vec3 p, vec3 r){
      float s = p.x - uRoom.y; if (r.x * s >= 0.0) return 1.0;
      vec2 h = abs(p.zy + r.zy * abs(s) / max(abs(r.x), 1e-3) - uPane.yz);
      return mix(mix(0.10, 0.38, (1.0 - smoothstep(48.0, 92.0, h.x)) * (1.0 - smoothstep(44.0, 82.0, h.y))), 1.0, smoothstep(70.0, 230.0, abs(s)));
    }`;

  // Wrap a standard or physical material: p.color, p.rough, p.metal, p.normal, p.coat, p.glow are
  // GLSL run at the matching point; they see vP and vN0 (the part's own frame), vSt (uv, cm), bake
  // (baked shade), edge (0 flat, 1 on a bevel), wr (scratch along u, scratches, prints, dust), and
  // may lower openK (sky light) or sunK (sun light). probe: mirror the real room (50d). far: 1 where a bevel is thinner than a pixel.
  const shared = { uCase: { value: null }, uLamp: { value: null }, uRoom: { value: null }, uPane: { value: null }, uLo: { value: null }, uHi: { value: null }, uSun: { value: null } };
  function dress(m, key, p) {
    const T = window.THREE;
    if (!shared.uCase.value) { shared.uCase.value = new T.Vector4(); shared.uLamp.value = new T.Vector4(); shared.uRoom.value = new T.Vector4(1, 1, 1, 1); shared.uPane.value = new T.Vector4(); for (const k of ['uLo', 'uHi', 'uSun']) shared[k].value = new T.Vector3(1, 1, 1); }
    m.vertexColors = p.plain ? false : true;
    m.customProgramCacheKey = () => 'room-' + key;
    m.userData.tex = Object.fromEntries(Object.entries(p.uniforms || {}).map((e) => [e[0], e[1].value]));
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uWear: { value: HW.scans.wear() } }, p.uniforms || {});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN0; varying vec2 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN0 = normal; vSt = uv;');
      const lights = window.THREE.ShaderChunk.lights_fragment_begin.replace('hwWindow( geometryPosition )', 'hwWindow( geometryPosition ) * sunK');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vP, vN0; varying vec2 vSt; uniform sampler2D uWear;')
        .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${NOISE}${BOUNCE}${p.inRoom ? SHELF : ''}\n${p.pars || ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float bake = ${p.plain ? '1.0' : 'vColor.a'}, openK = 1.0, sunK = 1.0; vec3 aN = abs(vN0) / max(length(vN0), 1e-4); vec3 px3 = fwidth(vP); float far = smoothstep(0.10, 0.42, max(px3.x, max(px3.y, px3.z))); float edge = smoothstep(0.02, 0.3, 1.0 - max(aN.x, max(aN.y, aN.z)));
          vec4 wr = texture2D(uWear, vSt / ${(p.wear || 21).toFixed(1)});
          ${p.inRoom ? 'shelf(vP, openK, sunK); bulk(vP, sunK);' : ''}\n${p.color || ''}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (p.rough || ''))
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (p.metal || ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (p.normal || ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (p.glow || ''))
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n${p.coat || ''}
          #ifdef USE_CLEARCOAT
            material.clearcoatRoughness = min(1.0, material.clearcoatRoughness + geometryRoughness); material.clearcoat *= 1.0 - edge * far;
          #endif`)
        .replace('#include <lights_fragment_begin>', lights)
        .replace('#include <aomap_fragment>', `
          float ak = bake * openK, gl = 1.0;
          reflectedLight.indirectDiffuse += BRDF_Lambert(material.diffuseColor) * ${(p.up || 1.5).toFixed(2)} * upGlow((vec4(geometryPosition, 0.0) * viewMatrix).xyz + cameraPosition, inverseTransformDirection(normal, viewMatrix));
          ${p.inRoom ? 'vec3 mr = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix) * vec3(uRoom.x, 1.0, uRoom.w); gl = glint(vP, mr) * mouth(vP, mr);' : ''}
          gl *= mix(1.0, smoothstep(0.03, 0.2, dot(nonPerturbedNormal, geometryViewDir)), far);   // a sliver seen edge on is no mirror
          reflectedLight.indirectDiffuse *= pow(vec3(ak), vec3(0.92, 1.0, 1.07)); reflectedLight.indirectSpecular *= ak * ak * gl * (1.0 - 0.85 * edge * far);
          reflectedLight.directDiffuse *= mix(0.45, 1.0, smoothstep(0.1, 0.7, bake)); reflectedLight.directSpecular *= smoothstep(0.1, 0.7, bake) * gl * (1.0 - 0.85 * edge * far);
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= ak * ak * gl; clearcoatSpecularDirect *= smoothstep(0.1, 0.7, bake) * gl;
          #endif
          ${p.inRoom ? `vec3 lv = uLamp.xyz - vP; float l2 = dot(lv, lv); lv /= sqrt(l2);
          reflectedLight.indirectDiffuse += BRDF_Lambert(material.diffuseColor) * vec3(1.0, 0.60, 0.27) * uLamp.w * openK * mix(0.4, 1.0, bake) * max(0.0, dot(lv, vN0) * 0.8 + 0.2) * (0.3 + 0.7 * smoothstep(0.35, 0.9, abs(lv.y))) * 900.0 / (l2 + 500.0);` : ''}`);
      // gloss from the room that is there: the loft is endlessly far off, so the edge of its window ran
      // straight down a cupboard door and on over the tiles behind. Posters keep it: glass wants a window
      if (p.probe || (p.inRoom && p.probe !== false)) HW.probe.use(s, !p.probe);
    };
    return m;
  }

  const made = {}, once = (k, f) => made[k] || (made[k] = f());
  // a scan at the size the room needs, straight from a canvas: reading pixels back would cost more
  // than everything else in the room put together
  const scan = (name, N, srgb) => once('s-' + name, () => { const T = window.THREE, t = new T.CanvasTexture(HW.scans.canvas(name, N, N)); if (srgb) t.colorSpace = T.SRGBColorSpace; return tune(t); });
  const tune = (t) => { const T = window.THREE; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  const std = (o) => new window.THREE.MeshStandardMaterial(o), phys = (o) => new window.THREE.MeshPhysicalMaterial(o);

  // varnished boards from a scan of veneer. scan: walnut or oak; size: what one repeat covers
  function wood(key, scan, size, inRoom, o) {
    return dress(phys({ roughness: 0.5, clearcoat: o.coat, clearcoatRoughness: 0.2, specularIntensity: 0.7 }), key, {
      inRoom, wear: 27, uniforms: Object.assign({ uWood: { value: HW.scans.tex(scan, { srgb: true, aniso: 8 }) } }, o.tag ? { uTag: { value: once('tag', () => HW.prints.tag()) } } : {}), pars: 'uniform sampler2D uWood; float wLum, wEdge, raw; vec2 wUv;' + (o.tag ? 'uniform sampler2D uTag;' : ''),
      color: `wUv = vSt / vec2(${size[0].toFixed(1)}, ${size[1].toFixed(1)});
        vec3 wd = texture2D(uWood, wUv).rgb; wLum = dot(wd, vec3(0.33));
        diffuseColor.rgb *= wd * ${o.gain.toFixed(2)};
        // no board takes the stain evenly: long drifts of tone, darker where hands never polish it
        diffuseColor.rgb *= 0.82 + 0.36 * sN(vSt * vec2(0.022, 0.09) + 3.7);
        diffuseColor.rgb *= mix(vec3(0.46, 0.38, 0.32), vec3(1.0), smoothstep(0.1, 0.8, bake));
        wEdge = edge * smoothstep(0.32, 0.72, sN(vSt * vec2(0.35, 1.1)) * 0.75 + 0.6 * wr.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.7 + vec3(0.030, 0.017, 0.008), wEdge * ${o.worn.toFixed(2)});
        diffuseColor.rgb += vec3(0.05, 0.034, 0.02) * wr.g * 0.18;
        // dust settles on whatever faces up
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.26, 0.21), smoothstep(0.7, 1.0, vN0.y) * (0.05 + 0.06 * wr.a));
        raw = smoothstep(0.6, 0.9, -vN0.y);                          // nobody varnishes the underside
        ${o.tag ? `// uv far to the left is the maker's label or a pencil mark, cut out of its own small picture
        vec4 tg = texture2D(uTag, vSt + vec2(200.0, 0.0));
        if (vSt.x < -100.0) { if (tg.a < 0.45) discard; diffuseColor.rgb = tg.rgb * mix(0.55, 1.0, smoothstep(0.1, 0.8, bake)); wLum = 0.1; wEdge = 0.0; raw = 1.0; }` : ''}`,
      rough: 'roughnessFactor = clamp(0.42 + 0.9 * (0.16 - wLum) + 0.16 * wr.b + 0.2 * wEdge + 0.35 * raw, 0.25, 0.95);',
      normal: 'vec2 wx = dFdx(wUv), wy = dFdy(wUv); normal = hump(normal, vec2(texture2D(uWood, wUv + wx).g, texture2D(uWood, wUv + wy).g) * 0.05 - texture2D(uWood, wUv).g * 0.05);',
      coat: 'material.clearcoatRoughness = clamp(0.13 + 0.16 * sN(vSt * 0.045) + 0.34 * wr.b * wr.b + 0.22 * wr.g + 0.3 * wr.a, 0.07, 0.8); material.clearcoat *= (1.0 - 0.75 * wEdge) * (1.0 - raw);',
    });
  }

  function paint(key, inRoom) {
    return dress(phys({ roughness: 0.42, clearcoat: inRoom ? 0.12 : 0.05, clearcoatRoughness: 0.35, specularIntensity: inRoom ? 1 : 0.5 }), key, {
      inRoom, wear: 33, pars: 'float brush, chip;',
      color: `brush = texture2D(uWear, vec2(vSt.x / 70.0, vSt.y / 7.0)).r;
        diffuseColor.rgb *= 0.90 + 0.16 * sN(vec2(vP.x + vP.z, vP.y) * 0.018) + 0.05 * sN(vec2(vSt.x * 0.12, vSt.y * 2.2));
        diffuseColor.rgb *= mix(vec3(0.42, 0.33, 0.24), vec3(1.0), smoothstep(0.1, 0.85, bake));
        float low = smoothstep(34.0, 1.0, vP.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.075, 0.05), low * (0.10 + 0.30 * wr.g + 0.22 * smoothstep(0.45, 0.8, sN(vSt * 0.11))));
        chip = smoothstep(0.66, 0.74, sN(vSt * vec2(0.55, 1.4) + 5.0) * 0.7 + 0.45 * wr.b * (0.35 + low)) * (0.25 * low + edge);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.23, 0.15, 0.085), clamp(chip, 0.0, 0.85));
        openK *= mix(0.62, 1.0, 1.0 - exp(-max(0.0, vP.y) / 13.0));`,
      rough: 'roughnessFactor = clamp(0.40 + 0.18 * wr.b + 0.07 * brush + 0.3 * chip, 0.25, 0.95);',
      normal: 'normal = hump(normal, brush * 0.003 - chip * 0.02);',
      coat: 'material.clearcoat *= 1.0 - chip;',
    });
  }

  HW.surf = {
    dress, NOISE, shared, once, tune,
    // placed once by the room: the bookcase (x0, x1, depth, height), the lamp (xyz, strength), which
    // way the room is mirrored, the box that throws a shadow on the north wall, the window's wall and
    // the south one, and the middle of the glass (x, z, y, 1)
    place(kase, lamp, sx, sz, lo, hi, wallX, wallZ, pane) { dress(std({}), 'none', {}); shared.uCase.value.set(...kase); shared.uLamp.value.set(...lamp); shared.uRoom.value.set(sx, wallX, wallZ, sz); shared.uPane.value.set(...pane); shared.uLo.value.set(...lo); shared.uHi.value.set(...hi); shared.uSun.value.set(-95 * sx, 150, 70 * sz).normalize(); },

    wood: () => wood('walnut', 'walnut', [40, 20], true, { gain: 1.0, coat: 0.42, worn: 0.75 }),
    oak: () => wood('oak-room', 'oak', [91.5, 22.9], true, { gain: 0.95, coat: 0.45, worn: 0.4 }),
    beech: () => wood('beech-toy', 'oak', [91.5, 22.9], false, { gain: 1.0, coat: 0.22, worn: 0.2 }),
    table: () => wood('oak-table', 'oak', [91.5, 22.9], false, { gain: 1.0, coat: 0.26, worn: 0.45, tag: true }),

    // full-grain leather with twenty years of sitting on it
    leather: () => dress(phys({ roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.42, specularIntensity: 0.7 }), 'leather', {
      inRoom: true, wear: 38, uniforms: { uHide: { value: scan('leather', 512, true) }, uHideH: { value: scan('leatherH', 512) } }, pars: 'uniform sampler2D uHide, uHideH; float worn, lH; vec2 lUv;',
      color: `lUv = vSt / 40.0; vec3 hd = texture2D(uHide, lUv).rgb; lH = texture2D(uHideH, lUv).r;
        diffuseColor.rgb *= mix(hd, vec3(dot(hd, vec3(0.45, 0.4, 0.15))) * vec3(1.55, 0.95, 0.62), 0.55) * 4.2;
        diffuseColor.rgb *= 0.80 + 0.38 * sN(vSt * 0.035) + 0.10 * (sN(vSt * 0.16) - 0.5);
        // the dye rubs off where it is sat on and lingers in the creases
        worn = smoothstep(0.80, 1.0, bake) * smoothstep(0.35, 0.8, sN(vSt * 0.06 + 9.0) * 0.8 + 0.35 * wr.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 1.42, 1.25) + vec3(0.018, 0.010, 0.005), worn * 0.55);
        diffuseColor.rgb *= mix(vec3(0.40, 0.32, 0.27), vec3(1.0), smoothstep(0.05, 0.75, bake));
        diffuseColor.rgb *= 0.80 + 0.36 * lH;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.10, 0.06), wr.g * 0.22);`,
      rough: 'roughnessFactor = clamp(0.46 - 0.10 * worn + 0.16 * wr.b + 0.18 * (1.0 - lH), 0.25, 0.9);',
      normal: 'vec2 lx = dFdx(lUv), ly = dFdy(lUv); normal = hump(normal, (vec2(texture2D(uHideH, lUv + lx).r, texture2D(uHideH, lUv + ly).r) - lH) * 0.075);',
      coat: 'material.clearcoatRoughness = clamp(0.36 + 0.25 * wr.b + 0.2 * sN(vSt * 0.08), 0.1, 0.8); material.clearcoat *= 0.35 + 0.65 * lH; clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, 0.6));',
    }),

    // wool and cotton: a photographed twill, dyed by the vertex colour
    cloth: () => dress(std({ roughness: 1, side: window.THREE.DoubleSide, envMapIntensity: 0.8 }), 'cloth', {
      inRoom: true, uniforms: { uWeave: { value: scan('wool', 512) } }, pars: 'uniform sampler2D uWeave; float wv;',
      color: `wv = texture2D(uWeave, vSt / 14.0).r; diffuseColor.rgb *= (0.55 + 0.95 * wv) * (0.88 + 0.24 * sN(vSt * 0.05));
        diffuseColor.rgb *= mix(vec3(0.45), vec3(1.0), smoothstep(0.05, 0.8, bake)); if (abs(vP.x - uPane.x) < 27.0) sunK = 0.0;`,
      normal: 'vec2 cu = vSt / 14.0, cx = dFdx(cu), cy = dFdy(cu); normal = hump(normal, (vec2(texture2D(uWeave, cu + cx).r, texture2D(uWeave, cu + cy).r) - wv) * 0.05);',
      // a curtain in front of the glass lets the evening through, less where the pleat is edge on
      glow: `if (uPane.w > 0.0 && abs(vP.x - uPane.x) < 27.0) {
          vec2 q = (vP.zy - uPane.yz) / vec2(65.0, 59.0); float in1 = (1.0 - smoothstep(0.70, 1.55, abs(q.x))) * (1.0 - smoothstep(0.75, 1.15, abs(q.y)));
          totalEmissiveRadiance += diffuseColor.rgb * (0.22 * step(abs(q.x), 1.7) + vec3(1.0, 0.72, 0.45) * 2.3 * in1 * (0.22 + 0.78 * aN.x * aN.x)) * uPane.w * (0.7 + 0.6 * wv);
        }`,
    }),

    // oil paint on wood: brush drag, grime in the mouldings, kicks and chips low down
    paint: () => paint('paint', true),
    chair: () => paint('paint-chair', false),

    // block-printed paper hung in drops: pattern in satin ink, seams, fading, tea-brown edges
    paper: () => dress(std({ roughness: 0.92 }), 'paper', {
      inRoom: true, wear: 47, uniforms: { uInk: { value: once('ink', () => HW.prints.wallpaper()) }, uGround: { value: new window.THREE.Color(0x5a6150) }, uInkC: { value: new window.THREE.Color(0x70725a) } },
      pars: 'uniform sampler2D uInk; uniform vec3 uGround, uInkC; float ink;',
      color: `float dr = floor(vSt.x / 53.0), sx = vSt.x - dr * 53.0; vec2 pu = vec2(vSt.x, vSt.y + mod(dr, 2.0) * 32.0) / vec2(53.0, 64.0);
        ink = textureGrad(uInk, pu, dFdx(vSt / vec2(53.0, 64.0)), dFdy(vSt / vec2(53.0, 64.0))).r;
        diffuseColor.rgb *= mix(uGround, uInkC, ink * (0.80 + 0.2 * sN(vSt * 0.4)));
        // no two rolls match, the sun has had a go, and there is a fine join every 53 cm
        diffuseColor.rgb *= 0.95 + 0.09 * sH(vec2(dr, 3.0));
        float fade = sN(vSt * 0.011 + 7.0); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.03, 0.80) + 0.012, fade * 0.55);
        float jo = min(sx, 53.0 - sx), pw = fwidth(vSt.x);
        diffuseColor.rgb *= 1.0 - 0.38 * (1.0 - smoothstep(0.04, 0.06 + pw, jo)) * clamp(0.16 / pw, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.10, 0.06), 0.16 * smoothstep(0.5, 0.95, wr.b) + 0.05 * wr.g);
        float c1 = min(vP.y - 88.0, 216.0 - vP.y);
        diffuseColor.rgb *= mix(vec3(0.72, 0.66, 0.55), vec3(1.0), 1.0 - exp(-max(0.0, c1) / 6.0));
        openK *= mix(0.72, 1.0, 1.0 - exp(-max(0.0, 250.0 - vP.y) / 30.0));`,
      rough: 'roughnessFactor = 0.92 - 0.30 * ink;',
      normal: 'normal = hump(normal, ink * 0.012 + 0.02 * exp(-jo * 3.0) + 0.006 * sN(vSt * 9.0));',
    }),
    // distempered plaster. Overhead it shows its age: the laths grin through as faint stripes, roller
    // laps, old hairline cracks that have been filled, and one tea-coloured ring from a leak upstairs
    plaster: () => dress(std({ roughness: 0.95 }), 'plaster', {
      inRoom: true, up: 3.4, pars: 'float crk;',
      color: `diffuseColor.rgb *= 0.90 + 0.14 * sN(vSt * 0.02) + 0.05 * sN(vSt * 0.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.07), 0.10 * wr.b); diffuseColor.rgb *= mix(vec3(0.6, 0.5, 0.4), vec3(1.0), smoothstep(0.1, 0.9, bake));
        crk = 0.0;
        if (vN0.y < -0.9) {
          vec2 c = vP.xz, cw = c + 7.0 * vec2(sN(c * 0.045), sN(c.yx * 0.045 + 9.0)) + 1.6 * vec2(sN(c * 0.31), sN(c.yx * 0.31 + 4.0)); float pw = fwidth(c.x) + fwidth(c.y);
          // cracks run where a slow noise crosses its middle, and only over part of the ceiling
          float n1 = sN(cw * 0.0072 + 3.3) - 0.5, d1 = abs(n1) / max(length(vec2(dFdx(n1), dFdy(n1))), 1e-7) * pw * 0.5, where = smoothstep(0.42, 0.66, sN(c * 0.011 + 21.0));
          float n2 = sN(cw.yx * 0.013 + 47.0) - 0.5, d2 = abs(n2) / max(length(vec2(dFdx(n2), dFdy(n2))), 1e-7) * pw * 0.5, wh2 = smoothstep(0.55, 0.72, sN(c * 0.013 + 60.0));
          float w = 0.16 + pw * 0.5; crk = clamp((1.0 - smoothstep(w, w * 2.2, d1)) * where + (1.0 - smoothstep(w, w * 2.2, d2)) * wh2 * 0.7, 0.0, 1.0) * clamp(0.5 / w, 0.25, 1.0);
          float fill = max((1.0 - smoothstep(1.5, 5.0, d1)) * where, (1.0 - smoothstep(1.5, 4.0, d2)) * wh2);
          diffuseColor.rgb *= 1.0 + 0.09 * fill * sN(c * 0.6);
          // the joists stay warmer and cleaner than the plaster between them; the roller went the other way
          diffuseColor.rgb *= 0.975 + 0.04 * smoothstep(0.24, 0.44, abs(fract(c.x / 40.6 + 0.10 * sN(c * 0.012)) - 0.5)) * sN(c * vec2(0.02, 0.006) + 5.0) + 0.05 * (sN(vec2(floor(c.y / 23.0 + 0.10 * sN(c * vec2(0.09, 0.02))), 5.0)) - 0.5);
          // soot over the years gathers above the lamp and in the far corners
          float sq = sN(c * 0.009 + 71.0) * 0.6 + 0.4 * sN(c * 0.034); diffuseColor.rgb *= mix(vec3(0.88, 0.85, 0.78), vec3(1.03, 1.03, 1.0), smoothstep(0.22, 0.72, sq));
          vec2 lk = c - vec2(uPane.x + (uPane.x > 10.0 ? -150.0 : 150.0), uPane.z - 104.0); float a = atan(lk.y, lk.x), rr = length(lk) + 6.0 * sN(vec2(a * 2.2, 1.0)) + 4.0 * sN(vec2(a * 6.0, 7.0));
          float ring = exp(-pow((rr - 34.0) / 1.5, 2.0)) + 0.55 * exp(-pow((rr - 25.0) / 1.2, 2.0)) * sN(lk * 0.09) + 0.22 * (1.0 - smoothstep(20.0, 34.0, rr));
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.50, 0.30), clamp(ring, 0.0, 1.0) * 0.55);
          diffuseColor.rgb *= 1.0 - 0.62 * crk;
        } else if (uCase.x > 1e3 && vP.y > 88.0 && vP.y < 214.0) {
          // the kitchen is papered: a sprig between pairs of thin lines, hung in drops, rubbed thin
          float fw = max(fwidth(vSt.x), fwidth(vSt.y)), id = floor(vSt.x / 13.25), lx = vSt.x - (id + 0.5) * 13.25, aa = 0.10 + fw * 0.6;
          vec2 q = vec2(lx, mod(vSt.y + mod(id, 2.0) * 8.5, 17.0) - 8.5); q.x -= 0.45 * sin(q.y * 0.7);
          float ln = 1.0 - smoothstep(0.10, 0.10 + aa, abs(abs(abs(lx) - 6.1) - 0.32)), sp = (1.0 - smoothstep(0.09, 0.09 + aa, abs(q.x))) * step(abs(q.y + 0.4), 3.4), dot3 = 0.0; vec2 a = vec2(abs(q.x), q.y);
          for (int i = 0; i < 3; i++) { vec2 l = a - vec2(1.35, -1.9 + 1.9 * float(i)); l = vec2(l.x * 0.82 + l.y * 0.57, l.y * 0.82 - l.x * 0.57) / vec2(1.5 - 0.22 * float(i), 0.52); sp = max(sp, 1.0 - smoothstep(1.0 - aa, 1.0 + aa, length(l))); }
          dot3 = 1.0 - smoothstep(0.75, 0.75 + aa, length(q - vec2(0.0, 3.7)));
          float worn = (0.62 + 0.38 * sN(vSt * 0.33)) * (0.75 + 0.25 * sN(vSt * 0.028 + 4.0)) * clamp(1.1 / (0.6 + fw), 0.35, 1.0);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.64, 0.52), sp * worn); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.86, 0.50, 0.38), max(dot3, 0.6 * ln) * worn);
          float dr = floor(vSt.x / 53.0), jo = min(vSt.x - dr * 53.0, 53.0 - vSt.x + dr * 53.0); diffuseColor.rgb *= (0.955 + 0.08 * sH(vec2(dr, 3.0))) * (1.0 - 0.3 * (1.0 - smoothstep(0.05, 0.08 + fw, jo)) * clamp(0.2 / fw, 0.0, 1.0));
        }`,
      normal: 'normal = hump(normal, 0.05 * sN(vSt * 0.9) + 0.02 * sN(vSt * 3.1) - 0.03 * crk);',
    }),

    // moulded things: bakelite, glaze, plastic. Gloss dulls where it is handled
    gloss: (inRoom = true) => dress(phys({ roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.14 }), inRoom ? 'gloss' : 'china', {
      inRoom, wear: 15,
      color: 'diffuseColor.rgb *= mix(vec3(0.5), vec3(1.0), smoothstep(0.05, 0.8, bake)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.26, 0.21), smoothstep(0.7, 1.0, vN0.y) * (0.03 + 0.12 * wr.a)); diffuseColor.rgb += 0.05 * wr.g;',
      rough: 'roughnessFactor = clamp(0.30 + 0.22 * wr.b + 0.15 * wr.g, 0.1, 0.9);', coat: 'material.clearcoatRoughness = clamp(0.08 + 0.26 * wr.b * wr.b + 0.2 * wr.g, 0.05, 0.8);',
    }),
    china: () => HW.surf.gloss(false),
    matte: () => dress(std({ roughness: 0.85 }), 'matte', { inRoom: true, color: 'diffuseColor.rgb *= (0.88 + 0.22 * sN(vSt * 0.5)) * mix(vec3(0.5), vec3(1.0), smoothstep(0.05, 0.8, bake)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.26, 0.21), 0.15 * wr.a);' }),
    metal: () => dress(std({ roughness: 0.3, metalness: 1 }), 'metal', {
      inRoom: true, wear: 13, color: 'diffuseColor.rgb *= mix(0.35, 1.0, smoothstep(0.1, 0.9, bake)) * (0.8 + 0.3 * sN(vSt * 0.4)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.07, 0.04), 0.45 * smoothstep(0.45, 0.9, wr.b));',
      rough: 'roughnessFactor = clamp(0.20 + 0.34 * wr.b + 0.25 * wr.g, 0.1, 0.9);',
    }),

    // printed cloth and paper on the shelves
    spine: () => dress(std({ roughness: 0.8 }), 'spine', {
      inRoom: true, uniforms: { uArt: { value: once('spines', () => HW.prints.spines()) }, uWeave: { value: scan('wool', 512) } }, pars: 'uniform sampler2D uArt, uWeave; float wv;',
      color: `vec3 art = texture2D(uArt, vSt).rgb; vec2 sp = vec2(vP.x + vP.z, vP.y) / 5.0; wv = texture2D(uWeave, sp).r;
        diffuseColor.rgb *= art * (0.80 + 0.4 * wv); vec4 w2 = texture2D(uWear, sp * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.28, 0.20), 0.16 * w2.b + 0.25 * w2.g);
        diffuseColor.rgb *= mix(vec3(0.35, 0.29, 0.24), vec3(1.0), smoothstep(0.05, 0.85, bake));`,
      rough: 'roughnessFactor = 0.82 - 0.28 * smoothstep(0.2, 0.6, dot(art, vec3(0.33))) + 0.1 * wv;', normal: 'normal = hump(normal, wv * 0.012);',
    }),
    // posters under glass (v above the strip) and the lithographed fronts and globe below it
    print: () => dress(phys({ roughness: 0.75, clearcoat: 1, clearcoatRoughness: 0.05 }), 'print', {
      inRoom: true, probe: false, uniforms: { uArt: { value: once('posters', () => HW.prints.posters()) } }, pars: 'uniform sampler2D uArt;',
      color: `diffuseColor.rgb *= texture2D(uArt, vSt).rgb; vec4 w3 = texture2D(uWear, vec2(vP.x + vP.z, vP.y) / 41.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.02, 0.96, 0.82) + 0.01, sN(vP.xy * 0.05 + vP.z)); diffuseColor.rgb *= mix(vec3(0.5), vec3(1.0), smoothstep(0.1, 0.9, bake));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.31, 0.27), 0.045 + 0.03 * w3.b + 0.025 * w3.a);`,
      coat: 'material.clearcoatRoughness = clamp(0.05 + 0.13 * w3.b * w3.b + 0.05 * w3.a, 0.05, 0.6); material.clearcoat = 0.85;',
    }),
    glow: () => dress(std({ roughness: 0.9, side: window.THREE.DoubleSide, color: 0xd8c39a }), 'shade', {
      inRoom: true, glow: 'float gy = (vP.y - 158.0) / 14.0; totalEmissiveRadiance += vec3(1.0, 0.62, 0.30) * (0.55 + 1.9 * exp(-gy * gy * 2.2)) * (0.86 + 0.14 * sin(vSt.x * 2.6)) * 0.95;',
    }),

    // ---- flat things
    shade: () => flat(1, 0.62), ground: () => flat(2, 1), ink: null,
  };
  function flat(kind, opacity) {
    const T = window.THREE, m = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true, opacity, polygonOffset: kind === 1, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const tile = HW.surf.tiles;                                      // the kit that has just baked them
    m.customProgramCacheKey = () => 'flat-' + kind;
    m.onBeforeCompile = (s) => {
      if (kind === 2) s.uniforms.uTile = { value: tile };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSt; uniform sampler2D uTile;')
        .replace('#include <color_fragment>', kind === 2 ? 'diffuseColor = vec4(0.004, 0.003, 0.005, texture2D(uTile, vSt).r);' : 'vec2 fe = smoothstep(vec2(0.0), vec2(0.42), 0.5 - abs(vSt - 0.5)); diffuseColor = vec4(vec3(0.006, 0.004, 0.003), opacity * vColor.a * fe.x * fe.y);');
    };
    return m;
  }
})(window.HW);
