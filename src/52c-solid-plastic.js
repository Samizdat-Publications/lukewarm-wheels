// 52c-solid-plastic.js - everything on the set that is moulded but does not let light through: the
// red hub, blue towers and clips, yellow caps, black switch. One material recipe, looked up by
// position so no part needs a layout of its own, plus the shapes it wants: boxes, struts and shells
// with rounded edges that remember where their edges are (kept in uv.x, free because the material
// never uses uv).
//
//   HW.plastic.solid({ color, pale, rough, grain: [sides, top], wear: [scratches, edges, dust], ledges: [y, y, y], local })
//   HW.plastic.box(w, h, l, radius)       a rounded box, edges marked
//   HW.plastic.mark(geometry, axis)       mark the edges of any other shape (axis: 'y' for turned parts);
//                                         markAll(group) does it for every solid part left unmarked
//   HW.plastic.shell(outline, rings)      a wall swept round a closed outline, smooth round its corners
//   HW.plastic.painted(material, ...)     wear for painted wood (chairs), laid over any material
//
// Cost per pixel: 2 texture reads (wear, mould grain); no clearcoat, so one reflection, not two.
(function (HW) {
  const VARY = 'varying vec3 vPp, vPn; varying float vPe;';
  const PARS = `
${VARY}
uniform sampler2D uWear, uGrain;
uniform vec3 uK, uPale, uLedge; uniform vec4 uSkin;    // sides grain, top grain, roughness, seed
float pRough, pFine; vec3 pBump; vec4 pW;`;
  const SURFACE = `
  vec3 wn = normalize(vPn), wa = abs(wn), dX = dFdx(vPp), dY = dFdy(vPp);
  // the wear is projected along whichever axis the face looks down; explicit slopes keep the seam clean
  vec2 pp, pX, pY; vec3 eU, eV;
  if (wa.y >= wa.x && wa.y >= wa.z) { pp = vPp.xz; pX = dX.xz; pY = dY.xz; eU = vec3(1, 0, 0); eV = vec3(0, 0, 1); }
  else if (wa.x > wa.z) { pp = vPp.zy; pX = dX.zy; pY = dY.zy; eU = vec3(0, 0, 1); eV = vec3(0, 1, 0); }
  else { pp = vPp.xy; pX = dX.xy; pY = dY.xy; eU = vec3(1, 0, 0); eV = vec3(0, 1, 0); }
  float pxc = max(length(dX), length(dY));               // cm per pixel
  pFine = 1.0 - smoothstep(0.015, 0.07, pxc);
  float grainK = mix(uSkin.x, uSkin.y, smoothstep(0.7, 0.95, wn.y)) * (1.0 - 0.8 * vPe);
  pW = textureGrad(uWear, pp / 15.0 + uSkin.w, pX / 15.0, pY / 15.0);
  vec3 gr = textureGrad(uGrain, pp / 2.3 + uSkin.w, pX / 2.3, pY / 2.3).xyz * 2.0 - 1.0;
  float grainFar = 1.0 - smoothstep(0.012, 0.045, pxc);
  // sink marks: a thick wall cools slowly and pulls its skin in, so big flat faces are never flat
  vec2 sink = vec2(sin(pp.x * 0.83 + 1.3 * sin(pp.y * 0.41 + uSkin.w * 9.0)), sin(pp.y * 1.07 + 1.2 * sin(pp.x * 0.37 + uSkin.w * 5.0)));
  pBump = eU * (gr.x * grainK * grainFar + sink.x * 0.010) + eV * (gr.y * grainK * grainFar + sink.y * 0.010);
  vec3 col = diffuseColor.rgb * (0.94 + 0.12 * pW.b);
  float hair = pW.g * pFine, deep = smoothstep(0.45, 0.95, pW.g) * pFine;
  col = mix(col, uPale, clamp(deep * uK.x, 0.0, 0.5));
  col = mix(col, uPale, vPe * smoothstep(0.55, 1.25, pW.g + 0.9 * pW.a + 0.6 * pW.b) * uK.y * (0.35 + 0.65 * pFine));
  col *= 1.0 + 0.10 * vPe;
  // dust settles on top and gathers where a wall stands on a deck
  float top = smoothstep(0.6, 1.0, wn.y);
  vec3 rise = vec3(vPp.y) - uLedge;
  vec3 fall = step(vec3(-0.02), rise) * exp(-max(rise, 0.0) / 0.11);
  float ledge = max(fall.x, max(fall.y, fall.z)) * (1.0 - top);
  col = mix(col, vec3(0.30, 0.255, 0.21) * 0.6 + col * 0.4, clamp(top * uK.z * (0.22 + 0.45 * pW.a + 0.35 * pW.b), 0.0, 0.5));
  col = mix(col, vec3(0.10, 0.075, 0.06), clamp(ledge * (0.28 + 0.5 * pW.a), 0.0, 0.7));
  diffuseColor.rgb = col;
  pRough = uSkin.z + 0.16 * grainK * 1.6 + 0.24 * pW.b * pW.b + 0.15 * hair + 0.26 * pW.a * (0.4 + top) + 0.3 * ledge - 0.07 * vPe
    + 0.4 * smoothstep(0.05, 0.25, pxc);                 // a glint thinner than a pixel is a flicker, not a glint`;
  // what the lower half of the room really is: the rug
  const GROUND = `
  {
    vec3 sky = (irradiance + iblIrradiance) * RECIPROCAL_PI;
    vec3 rw = (vec4(reflect(-geometryViewDir, normal), 0.0) * viewMatrix).xyz; float down = rw.y;
    radiance = mix(radiance, vec3(0.055, 0.06, 0.08) * sky, smoothstep(0.02, -0.3, down) * 0.85);
    radiance += vec3(1.0, 0.86, 0.70) * 26.0 * hwSash(cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, rw, material.roughness, length(fwidth(rw))) * (1.0 - smoothstep(110.0, 230.0, vViewPosition.z));      // across the room a strut is a pixel
  }`;

  let grain = null;
  const grainMap = () => grain || (grain = HW.scans.normal('leatherH', 2.5));

  function solid({ color, pale, rough = 0.34, grain: g = [0.18, 0.18], wear = [0.1, 0.35, 0.25], ledges = [], local = false, seed = 0.13 }) {
    const T = window.THREE, base = new T.Color(color);
    // scratched plastic goes pale in its own hue, not white
    const p = pale ? new T.Color(...pale) : base.clone().lerp(new T.Color(1, 0.96, 0.92), 0.32);
    const u = { uWear: { value: null }, uGrain: { value: null }, uK: { value: new T.Vector3(...wear) }, uPale: { value: p },
      uLedge: { value: new T.Vector3(ledges[0] ?? 1e4, ledges[1] ?? 1e4, ledges[2] ?? 1e4) }, uSkin: { value: new T.Vector4(g[0], g[1], rough, seed) } };
    const m = new T.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0 });
    m.userData.solid = true;
    m.onBeforeCompile = (sh) => {
      u.uWear.value = HW.scans.wear(); u.uGrain.value = grainMap();
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VARY)
        .replace('#include <project_vertex>', `#include <project_vertex>\nvPp = ${local ? 'transformed' : '(modelMatrix * vec4(transformed, 1.0)).xyz'}; vPn = ${local ? 'objectNormal' : 'mat3(modelMatrix) * objectNormal'}; vPe = uv.x;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS + HW.probe.WINDOW)
        .replace('#include <color_fragment>', SURFACE)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(pRough, 0.14, 0.95);')
        // a part that moves keeps its wear but not its relief: the bump would need the part's own axes
        .replace('#include <normal_fragment_maps>', local ? '' : 'normal = normalize(normal + (viewMatrix * vec4(pBump, 0.0)).xyz);')
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + GROUND);
      HW.probe.use(sh);
    };
    m.customProgramCacheKey = () => 'lw-solid-7' + (local ? 'L' : '');
    return m;
  }

  // edges marked in uv.x: 0 on a flat face, 1 on the roundest part of a bevel
  function mark(geo, axis) {
    const N = geo.attributes.normal, T = window.THREE, uv = new Float32Array(N.count * 2);
    for (let i = 0; i < N.count; i++) {
      const x = Math.abs(N.getX(i)), y = Math.abs(N.getY(i)), z = Math.abs(N.getZ(i));
      const second = axis === 'none' ? 0 : axis === 'y' ? Math.min(y, Math.hypot(x, z)) : x + y + z - Math.max(x, y, z) - Math.min(x, y, z);
      uv[i * 2] = HW.math.clamp((second - 0.08) / 0.45, 0, 1);
    }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); geo.userData.marked = true;
    return geo;
  }
  // several marked parts as one geometry, their marks kept
  function merge(list) {
    const g = window.THREEX.mergeGeometries(list.map((p) => (p.index ? p.toNonIndexed() : p)));
    g.userData.marked = true;
    return g;
  }
  // mark every solid part of a group that has not been marked where it was made
  function markAll(group) {
    group.traverse((o) => { if (o.isMesh && o.material.userData.solid && !o.geometry.userData.marked) mark(o.geometry, /Cylinder|Lathe/.test(o.geometry.type) ? 'y' : /Sphere|Torus/.test(o.geometry.type) ? 'none' : ''); });
  }
  // a bevel under a millimetre or so is rounded by its normals alone: one step, a fifth of the triangles
  const box = (w, h, l, r = 0.12, seg = r > 0.17 ? 3 : r > 0.13 ? 2 : 1) => mark(new window.THREEX.RoundedBoxGeometry(w, h, l, seg, Math.min(r, w * 0.49, h * 0.49, l * 0.49)));
  const drum = (r0, r1, h, bev = 0.05, seg = 24) => {        // a turned part with rounded rims, standing on its centre
    const T = window.THREE, V = (a, b) => new T.Vector2(a, b), K = 0.3, y = h / 2;
    return mark(new T.LatheGeometry([V(0.0001, -y), V(r1 - bev, -y), V(r1 - bev * K, -y + bev * K), V(r1, -y + bev), V(r0, y - bev), V(r0 - bev * K, y - bev * K), V(r0 - bev, y), V(0.0001, y)], seg), 'y');
  };

  // Struts of a lattice, written into one geometry: hundreds of them, far too many to be meshes even
  // for a moment. Each is a square bar whose four long edges are rounded by their normals.
  function strutter() {
    const T = window.THREE, pos = [], nor = [], uv = [], q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), d = new T.Vector3(), v = new T.Vector3(), n = new T.Vector3();
    const F = [[1, 0], [0, 1], [-1, 0], [0, -1]];              // the four faces, going round
    return {
      add(ax, ay, az, bx, by, bz, w, t) {
        d.set(bx - ax, by - ay, bz - az); const len = d.length(); if (len < 1e-3) return;
        q.setFromUnitVectors(up, d.divideScalar(len));
        const x = w / 2, z = (t || w) / 2, r = Math.min(x, z) * 0.36, ring = [];
        for (let k = 0; k < 4; k++) {
          const [c, s] = F[k], a = [c * x + s * (x - r), s * z - c * (z - r)], b = [c * x - s * (x - r), s * z + c * (z - r)];
          ring.push([a, F[k], 0.35], [b, F[k], 0.35]);
        }
        const vert = ([p, m, e], y) => {
          v.set(p[0], y, p[1]).applyQuaternion(q); pos.push(v.x + (ax + bx) / 2, v.y + (ay + by) / 2, v.z + (az + bz) / 2);
          n.set(m[0], 0, m[1]).applyQuaternion(q); nor.push(n.x, n.y, n.z); uv.push(e, 0);
        };
        for (let k = 0; k < 8; k++) {
          const a = ring[k], b = ring[(k + 1) % 8];
          for (const [p, y] of [[a, -len / 2], [a, len / 2], [b, -len / 2], [b, -len / 2], [a, len / 2], [b, len / 2]]) vert(p, y);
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

  // A closed outline as points with true normals: straight runs and exact arcs.
  // corners: [x, z, radius]; a corner that turns the other way (an inside corner) is filleted.
  function outline(corners, seg = 9) {
    const out = [], n = corners.length;
    for (let i = 0; i < n; i++) {
      const [x, z, r] = corners[i], a = corners[(i + n - 1) % n], b = corners[(i + 1) % n];
      const ux = Math.sign(x - a[0]), uz = Math.sign(z - a[1]), vx = Math.sign(b[0] - x), vz = Math.sign(b[1] - z);
      const turn = ux * vz - uz * vx;                          // which way the outline bends here
      const cx = x - ux * r + vx * r, cz = z - uz * r + vz * r;
      for (let k = 0; k <= seg; k++) {
        const g = (k / seg) * Math.PI / 2, c = Math.cos(g), s = Math.sin(g);
        // from the end of the incoming run to the start of the outgoing one, round the arc's centre
        const px = cx - vx * r * c + ux * r * s, pz = cz - vz * r * c + uz * r * s;
        const o = turn > 0 ? 1 : -1;
        out.push([px, pz, ((px - cx) / r) * o, ((pz - cz) / r) * o]);
      }
    }
    return out;
  }
  // rings: [outset, y, normal out, normal up], from the bottom to the top. area > 0: outline is
  // counterclockwise in (x, z) seen from below; the sign is worked out here.
  function shell(line, rings) {
    const T = window.THREE, n = line.length, pos = [], nor = [], uv = [], idx = [];
    let area = 0;
    for (let i = 0; i < n; i++) { const a = line[i], b = line[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    for (const [o, y, no, nu] of rings) for (let i = 0; i <= n; i++) {
      const [x, z, nx, nz] = line[i % n], l = Math.hypot(no, nu) || 1;
      pos.push(x + nx * o, y, z + nz * o); nor.push(nx * no / l, nu / l, nz * no / l);
      uv.push(HW.math.clamp((Math.min(Math.abs(no), Math.abs(nu)) / l - 0.08) / 0.45, 0, 1), 0);
    }
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) {
      const a = k * (n + 1) + i, b = a + 1, c = a + n + 1, e = c + 1;
      if (area > 0) idx.push(a, c, b, b, c, e); else idx.push(a, b, c, b, e, c);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  // the flat lid of a shell: the outline, filled, at height y
  function lid(line, y, outset = 0) {
    const T = window.THREE, pts = line.map(([x, z, nx, nz]) => new T.Vector2(x + nx * outset, z + nz * outset)), tri = T.ShapeUtils.triangulateShape(pts, []);
    const pos = [], nor = [], idx = [];
    for (const p of pts) { pos.push(p.x, y, p.y); nor.push(0, 1, 0); }
    for (const [i, j, k] of tri) { const A = pts[i], B = pts[j], C = pts[k], ccw = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) > 0; if (ccw) idx.push(i, k, j); else idx.push(i, j, k); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pts.length * 2), 2)); g.setIndex(idx);
    return g;
  }

  // Wear for painted wood: chips on the rounded edges, dust on top, uneven gloss, over any material.
  // k: [scratches on flat faces, wear on rounded edges, dust on top]; pale: what shows underneath
  function painted(m, k, pale, gloss) {
    const T = window.THREE, u = { uWear: { value: null }, uWearK: { value: new T.Vector3(...k) }, uPale: { value: new T.Color(...pale) }, uGloss: { value: new T.Vector2(...(gloss || [0.33, 0.62])) } };
    m.onBeforeCompile = (sh) => {
      u.uWear.value = HW.scans.wear(); Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP;\nvarying vec3 vWearN;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWearP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWearN = mat3(modelMatrix) * objectNormal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWearP;\nvarying vec3 vWearN;\nuniform sampler2D uWear;\nuniform vec3 uWearK, uPale;\nuniform vec2 uGloss;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 wn = normalize(vWearN), wa = abs(wn);
          vec4 wear = texture2D(uWear, (wa.y > 0.6 ? vWearP.xz : (wa.x > wa.z ? vWearP.zy : vWearP.xy)) / 18.0);
          float rim = smoothstep(0.05, 0.22, 1.0 - max(wa.x, max(wa.y, wa.z)));
          diffuseColor.rgb *= 0.90 + 0.22 * wear.b;
          diffuseColor.rgb = mix(diffuseColor.rgb, uPale, clamp(wear.g * uWearK.x + rim * uWearK.y * smoothstep(0.3, 0.6, wear.b * 0.8 + wear.a + 0.4 * wear.g), 0.0, 0.8));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.44, 0.39, 0.33), uWearK.z * smoothstep(0.7, 1.0, wn.y) * (0.4 + wear.a));`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(uGloss.x, uGloss.y, clamp(wear.b * 1.4 + wear.a, 0.0, 1.0));');
    };
    m.customProgramCacheKey = () => 'lw-worn-2';
    return m;
  }

  HW.plastic = { solid, mark, markAll, merge, box, drum, strutter, outline, shell, lid, painted };
})(window.HW);
