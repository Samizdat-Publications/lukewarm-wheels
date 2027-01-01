// 52d-rug-contact.js - wool pushed up against whatever stands on the rug. A foot set down on pile
// never meets it in a clean line: the tufts it did not flatten lean out from under the edge and
// overlap it. One mesh of single fibres, each dyed from the rug's own pixels where it is rooted.
//   HW.rugContact.ring(points)     a closed outline on the floor, [[x, z], ...], in cm
//   HW.rugContact.foot(x, z, w, d) the same for a square foot
//   HW.rugContact.build(scene)     draws everything collected so far (once per layout)
(function (HW) {
  'use strict';
  let rings = [];
  const rNear = (x, z) => 0.5 + 0.5 * Math.sin(x * 2.9 + 1.7 * Math.sin(z * 1.3)) * Math.sin(z * 3.1 + 1.1);      // some stretches pushed up higher
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));

  HW.rugContact = {
    ring(points) { if (!HW.rugContact.mesh) rings.push(points); },      // the builder's previews stand on nothing
    foot(x, z, w, d) { const a = w / 2, b = d / 2; HW.rugContact.ring([[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]]); },

    build(scene) {
      const T = window.THREE, rug = HW.world.rugPixels, todo = rings;
      rings = [];
      if (!rug || !todo.length) return null;
      const rng = HW.rng ? HW.rng(4711) : Math.random, pos = [], nor = [], col = [];
      for (const pts of todo) {
        let area = 0;
        for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
        const side = area > 0 ? 1 : -1;                      // which way is out
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
          if (len < 1e-4) continue;
          const tx = dx / len, tz = dz / len, ox = tz * side, oz = -tx * side, n = Math.max(1, Math.round(len / 0.045));
          for (let k = 0; k < n; k++) {
            const t = (k + rng()) / n * len, off = 0.02 + rng() * rng() * 0.26, x = a[0] + tx * t + ox * off, z = a[1] + tz * t + oz * off;
            const c = rug(x, z);
            if (!c) continue;                                // bare boards here
            // some lean back on to the foot, most fall away from it; those further out lie lower
            const h = (0.09 + 0.18 * rng() + 0.09 * rNear(x, z)) * (1 - off * 1.5), lean = (rng() - 0.35) * 0.14, drift = (rng() - 0.5) * 0.16, w = 0.045 + rng() * 0.04;
            const px = x + ox * lean + tx * drift, pz = z + oz * lean + tz * drift, turn = (rng() - 0.5) * 1.6;
            const wx = (tx + ox * turn) * w, wz = (tz + oz * turn) * w, y0 = -0.06;
            // a tuft, not a thorn: it is still half its width at the top
            const y1 = 0.05 + h, a0 = [x - wx, y0, z - wz], a1 = [x + wx, y0, z + wz], a2 = [px + wx * 0.45, y1, pz + wz * 0.45], a3 = [px - wx * 0.55, y1 - h * 0.18, pz - wz * 0.55];
            pos.push(...a0, ...a1, ...a2, ...a0, ...a2, ...a3);
            for (let v = 0; v < 6; v++) nor.push(ox * 0.35, 0.94, oz * 0.35);
            const s = 0.62 + rng() * 0.7, r = lin(c[0]), g = lin(c[1]), bl = lin(c[2]), l = r * 0.2126 + g * 0.7152 + bl * 0.0722;
            const mix = (v, d) => (l + (v - l) * 0.92) * d * s, blue = bl > r;
            const o = [mix(r, blue ? 0.8 : 1), mix(g, blue ? 0.88 : 1), mix(bl, blue ? 0.97 : 1)];
            for (const q of [0.4, 0.4, 1.02, 0.4, 1.02, 0.9]) col.push(o[0] * q, o[1] * q, o[2] * q);      // dark at the root
          }
        }
      }
      if (!pos.length) return null;
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.8, side: T.DoubleSide });
      m.customProgramCacheKey = () => 'rug-fibre';
      m.onBeforeCompile = (s) => {
        // wool shades by the light over the rug, not by which way a fibre happens to face; no gloss
        s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularF90 = 0.0; material.specularColorBlended = vec3(0.0);');
      };
      const mesh = new T.Mesh(g, m);
      mesh.receiveShadow = true; mesh.name = 'rug:fibres';
      scene.add(mesh);
      return (HW.rugContact.mesh = mesh);
    },
  };
})(window.HW);
