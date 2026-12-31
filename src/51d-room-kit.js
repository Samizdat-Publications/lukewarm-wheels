// 51d-room-kit.js - HW.propKit: the part kit the room (51b, 51f, 51g) and the floor toys (51c, 51j) are
// built with. Parts go in with a colour, baked shade and surface coordinates in real centimetres,
// so a scan always lies at its true size with the grain along the board; one mesh per material
// comes out. Shapes: bevelled boards, mitred frames, profiled mouldings, stuffed cushions, tubes,
// lathed parts, and smooth-blended mouldings polygonised from a distance function (blob).
(function (HW) {
  // (Math.hypot is an order of magnitude slower than this, and the mouldings call it a million times)
  const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z), mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // cheap value noise, 3D, -1..1
  const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); x -= i; y -= j; z -= k;
    const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z);
    const a = mix(mix(hash(i, j, k), hash(i + 1, j, k), u), mix(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v);
    const b = mix(mix(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), mix(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v);
    return mix(a, b, w);
  }

  function geometry(P, N, U, I) {
    const T = window.THREE, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    return g;
  }

  // A board with softened edges. The flat faces keep flat normals and the bevels blend between
  // them, which reads as rounded with 44 triangles; a normal that is off axis marks an edge, so
  // the material knows where to wear. uv: cm, u along the grain (axis g, default the longest).
  function bev(w, h, d, r, grain, ou = 0, ov = 0) {
    const s = [w / 2, h / 2, d / 2], P = [], N = [], U = [], I = [];
    const g = grain != null ? grain : w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    const put = (p, n, f) => {
      const a = f === g ? (g + 1) % 3 : g, b = 3 - f - a;
      P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); U.push(p[a] + ou, p[b] + ov + f * 7.3 + (n[f] > 0 ? 3.1 : 0));
      return P.length / 3 - 1;
    };
    const tri = (a, b, c) => {                                       // wind it the way its normals point
      const q = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], A = q(a), B = q(b), C = q(c);
      const nx = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), ny = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), nz = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (nx * (N[a * 3] + N[b * 3] + N[c * 3]) + ny * (N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1]) + nz * (N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2]) < 0) I.push(a, c, b); else I.push(a, b, c);
    };
    // the corner of face f at signs sg, on the face plane, drawn in by r
    const at = (f, sg) => { const p = [0, 0, 0], n = [0, 0, 0]; for (let k = 0; k < 3; k++) p[k] = sg[k] * (k === f ? s[k] : s[k] - r); n[f] = sg[f]; return [p, n]; };
    for (let f = 0; f < 3; f++) for (const e of [-1, 1]) {
      const a = (f + 1) % 3, b = (f + 2) % 3, id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((q) => { const sg = [0, 0, 0]; sg[f] = e; sg[a] = q[0]; sg[b] = q[1]; const c = at(f, sg); return put(c[0], c[1], f); });
      tri(id[0], id[1], id[2]); tri(id[0], id[2], id[3]);
    }
    if (r > 0) {
      for (let f = 0; f < 3; f++) { const f2 = (f + 1) % 3, l = (f + 2) % 3; for (const e of [-1, 1]) for (const e2 of [-1, 1]) {
        const id = []; for (const [q, m] of [[f, -1], [f, 1], [f2, 1], [f2, -1]]) { const sg = [0, 0, 0]; sg[f] = e; sg[f2] = e2; sg[l] = m; const c = at(q, sg); id.push(put(c[0], c[1], f)); }
        tri(id[0], id[1], id[2]); tri(id[0], id[2], id[3]);
      } }
      for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) { const id = [0, 1, 2].map((f) => { const q = at(f, [a, b, c]); return put(q[0], q[1], 0); }); tri(id[0], id[1], id[2]); }
    }
    return geometry(P, N, U, I);
  }

  // A profile [[in, out, shade], ...] run round a rectangle with mitred corners, facing +z (a picture
  // frame, a panel moulding). `in` counts inward from the outer edge, `out` stands off the wall.
  function profileNormals(pr) {
    const seg = []; for (let i = 0; i < pr.length - 1; i++) { const a = pr[i + 1][0] - pr[i][0], b = pr[i + 1][1] - pr[i][1], l = Math.hypot(a, b) || 1; seg.push([-b / l, a / l]); }
    return seg.map((n, i) => [0, 1].map((e) => { const o = seg[i + (e ? 1 : -1)]; if (!o || o[0] * n[0] + o[1] * n[1] < 0.72) return n; const x = n[0] + o[0], y = n[1] + o[1], l = Math.hypot(x, y); return [x / l, y / l]; }));
  }
  function frame(w, h, pr) {
    const P = [], N = [], U = [], I = [], S = [], nn = profileNormals(pr);
    const sides = [[-1, -1, 1, -1, 0, 1], [1, -1, 1, 1, -1, 0], [1, 1, -1, 1, 0, -1], [-1, 1, -1, -1, 1, 0]];   // corner to corner, and the way in
    sides.forEach(([ax, ay, bx, by, ix, iy], k) => {
      let run = 0;
      for (let i = 0; i < pr.length - 1; i++) {
        const len = Math.hypot(pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]), base = P.length / 3;
        for (const [e, cx, cy] of [[0, ax, ay], [0, bx, by], [1, bx, by], [1, ax, ay]]) {
          const q = pr[i + e], n = nn[i][e], x = cx * (w / 2 - q[0]), y = cy * (h / 2 - q[0]);
          P.push(x, y, q[1]); N.push(n[0] * ix, n[0] * iy, n[1]); U.push((ix ? y : x) + k * 17.7, run + e * len + k * 5.3); S.push(q[2] == null ? 1 : q[2]);
        }
        I.push(base, base + 1, base + 2, base, base + 2, base + 3); run += len;
      }
    });
    const g = geometry(P, N, U, I); g.userData.shade = S; return g;
  }
  // a profile [[out, up, shade], ...], listed from the top down, run along +x from 0 to len, facing +z
  function mould(pr, len) {
    const P = [], N = [], U = [], I = [], S = [], nn = profileNormals(pr.map((p) => [p[1], p[0]])); let run = 0;
    for (let i = 0; i < pr.length - 1; i++) {
      const l = Math.hypot(pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]), b = P.length / 3;
      for (const [e, x] of [[0, 0], [0, len], [1, len], [1, 0]]) { const q = pr[i + e], n = nn[i][e]; P.push(x, q[1], q[0]); N.push(0, -n[0], -n[1]); U.push(x, run + e * l); S.push(q[2] == null ? 1 : q[2]); }
      I.push(b, b + 2, b + 1, b, b + 3, b + 2); run += l;
    }
    const g = geometry(P, N, U, I); g.userData.shade = S; return g;
  }

  // A stuffed cushion: a rounded box whose skin is pushed about by `push(p, n, e)` (cm along the
  // normal; e = distance in from the nearest seam). res = cm between vertices.
  // hide = faces nobody can see, left out: -1 -2 -3 for the -x -y -z sides, 1 2 3 for the others.
  function cushion(w, h, d, r, res, push, hide) {
    const H = [w / 2, h / 2, d / 2], P = [], N = [], U = [], I = [], F = [], p = [0, 0, 0], n = [0, 0, 0];
    const surf = (f, e, a, b, out) => {                              // a, b: -1..1 across face f
      const f1 = (f + 1) % 3, f2 = (f + 2) % 3, q = [0, 0, 0]; q[f] = e * H[f]; q[f1] = a * H[f1]; q[f2] = b * H[f2];
      let l = 0; for (let k = 0; k < 3; k++) { p[k] = clamp(q[k], r - H[k], H[k] - r); n[k] = q[k] - p[k]; l += n[k] * n[k]; }
      l = Math.sqrt(l) || 1; for (let k = 0; k < 3; k++) { n[k] /= l; p[k] += n[k] * r; }
      const x = push ? push(p, n, Math.min(H[f1] * (1 - Math.abs(a)), H[f2] * (1 - Math.abs(b)))) : 0;
      out[0] = p[0] + n[0] * x; out[1] = p[1] + n[1] * x; out[2] = p[2] + n[2] * x;
    };
    const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], warp = (t) => Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.45));
    for (let f = 0; f < 3; f++) for (const e of [-1, 1]) {
      if (hide && hide.includes(e * (f + 1))) continue;
      const f1 = (f + 1) % 3, f2 = (f + 2) % 3, na = Math.max(4, Math.round(H[f1] * 2 / res)), nb = Math.max(4, Math.round(H[f2] * 2 / res)), base = P.length / 3;
      for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { surf(f, e, warp(i / na * 2 - 1), warp(j / nb * 2 - 1), A); P.push(A[0], A[1], A[2]); U.push(A[f1] + f * 13.7 + e * 5, A[f2] + f * 9.1); F.push(e * (f + 1)); }
      const O = (i, j) => (base + i * (nb + 1) + j) * 3;
      for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) {      // slope from the neighbours; past an edge, from the skin itself
        const o = O(i, j), a = warp(i / na * 2 - 1), b = warp(j / nb * 2 - 1); let da = 1, db = 1, x1, y1, z1, x2, y2, z2;
        if (i && i < na) { const p1 = O(i - 1, j), p2 = O(i + 1, j); x1 = P[p2] - P[p1]; y1 = P[p2 + 1] - P[p1 + 1]; z1 = P[p2 + 2] - P[p1 + 2]; } else { da = i ? -1 : 1; surf(f, e, a + da * 0.02, b, B); x1 = (B[0] - P[o]) * da; y1 = (B[1] - P[o + 1]) * da; z1 = (B[2] - P[o + 2]) * da; }
        if (j && j < nb) { const p1 = O(i, j - 1), p2 = O(i, j + 1); x2 = P[p2] - P[p1]; y2 = P[p2 + 1] - P[p1 + 1]; z2 = P[p2 + 2] - P[p1 + 2]; } else { db = j ? -1 : 1; surf(f, e, a, b + db * 0.02, C); x2 = (C[0] - P[o]) * db; y2 = (C[1] - P[o + 1]) * db; z2 = (C[2] - P[o + 2]) * db; }
        const nx = (y1 * z2 - z1 * y2) * e, ny = (z1 * x2 - x1 * z2) * e, nz = (x1 * y2 - y1 * x2) * e, l = len(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l);
      }
      for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const q = base + i * (nb + 1) + j, s = q + nb + 1; if (e > 0) I.push(q, s, s + 1, q, s + 1, q + 1); else I.push(q, s + 1, s, q, q + 1, s + 1); }
    }
    const g = geometry(P, N, U, I); g.userData.face = F; g.userData.at = (f, e, a, b) => { const o = [0, 0, 0]; surf(f, e, a, b, o); return o; }; return g;
  }

  // a grid sheet: fn(u, v) -> [x, y, z], u and v 0..1; uv in cm over size [a, b]
  function sheet(nu, nv, size, fn) {
    const P = [], N = [], U = [], I = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv, p = fn(u, v), a = fn(u + 1e-3, v), b = fn(u, v + 1e-3), x1 = a[0] - p[0], y1 = a[1] - p[1], z1 = a[2] - p[2], x2 = b[0] - p[0], y2 = b[1] - p[1], z2 = b[2] - p[2];
      const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2, l = Math.hypot(nx, ny, nz) || 1;
      P.push(p[0], p[1], p[2]); N.push(nx / l, ny / l, nz / l); U.push(u * size[0], v * size[1]);
      if (i < nu && j < nv) { const q = i * (nv + 1) + j; I.push(q, q + nv + 1, q + nv + 2, q, q + nv + 2, q + 1); }
    }
    return geometry(P, N, U, I);
  }

  // Polygonise f(x, y, z) = 0 (negative inside) with surface nets, slide each vertex onto the true
  // surface and take its normal from the gradient: vinyl toys with every joint blended.
  function blob(f, lo, hi, c) {
    const nx = Math.ceil((hi[0] - lo[0]) / c) + 1, ny = Math.ceil((hi[1] - lo[1]) / c) + 1, nz = Math.ceil((hi[2] - lo[2]) / c) + 1, F = new Float32Array(nx * ny * nz);
    // whole blocks that are clearly inside or outside are filled with one sample
    const B = 5, far = c * B * 0.866 * 1.45;
    for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
      const m = f(lo[0] + (i0 + 2) * c, lo[1] + (j0 + 2) * c, lo[2] + (k0 + 2) * c), skip = Math.abs(m) > far, k1 = Math.min(nz, k0 + B), j1 = Math.min(ny, j0 + B), i1 = Math.min(nx, i0 + B);
      for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) F[i + j * nx + k * nx * ny] = skip ? m : f(lo[0] + i * c, lo[1] + j * c, lo[2] + k * c);
    }
    const P = [], N = [], U = [], I = [], id = new Int32Array(nx * ny * nz).fill(-1), sy = nx, sz = nx * ny, off = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
    const ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], e = c * 0.2;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const q = i + j * sy + k * sz; let m = 0; for (let v = 0; v < 8; v++) if (F[q + off[v]] < 0) m |= 1 << v;
      if (!m || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of ed) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const fa = F[q + off[a]], t = fa / (fa - F[q + off[b]]); x += mix(a & 1, b & 1, t); y += mix((a >> 1) & 1, (b >> 1) & 1, t); z += mix(a >> 2, b >> 2, t); n++; }
      x = lo[0] + (i + x / n) * c; y = lo[1] + (j + y / n) * c; z = lo[2] + (k + z / n) * c;
      let gx, gy, gz, l;
      for (let r = 0; r < 1; r++) { const v = f(x, y, z); gx = (f(x + e, y, z) - v) / e; gy = (f(x, y + e, z) - v) / e; gz = (f(x, y, z + e) - v) / e; l = gx * gx + gy * gy + gz * gz || 1; const s = clamp(v / l, -c, c); x -= gx * s; y -= gy * s; z -= gz * s; }
      l = Math.sqrt(l); id[q] = P.length / 3; P.push(x, y, z); N.push(gx / l, gy / l, gz / l); U.push(x, y + z);
    }
    const quad = (a, b, cc, d, fl) => { a = id[a]; b = id[b]; cc = id[cc]; d = id[d]; if (a < 0 || b < 0 || cc < 0 || d < 0) return; if (fl) I.push(a, b, cc, a, cc, d); else I.push(a, cc, b, a, d, cc); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = i + j * sy + k * sz, s = F[q] < 0;
      if (s !== F[q + 1] < 0) quad(q - sy - sz, q - sz, q, q - sy, s);
      if (s !== F[q + sy] < 0) quad(q - 1 - sz, q - 1, q, q - sz, s);
      if (s !== F[q + sz] < 0) quad(q - 1 - sy, q - sy, q, q - 1, s);
    }
    return geometry(P, N, U, I);
  }
  // distance pieces for blob: capsule, ellipsoid, smooth union
  const cap = (x, y, z, a, b) => { const px = x - a[0], py = y - a[1], pz = z - a[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return len(px - bx * h, py - by * h, pz - bz * h) - mix(a[3], b[3], h); };
  const egg = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = len(a, b, c), k1 = len(a / rx, b / ry, c / rz); return k1 < 1e-6 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
  const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

  function kit(rng) {
    const T = window.THREE, bins = {}, V = new T.Vector3(), V1 = new T.Vector3(1, 1, 1), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), base = new T.Matrix4(), NM = new T.Matrix3(), C = new T.Color();
    let mark = {};
    const K = {
      rng, base, len, bev, frame, mould, cushion, sheet, blob, cap, egg, join, noise, mix, clamp, step,
      at(x, y, z, ry = 0, s = 1) { base.compose(V.set(x, y, z), Q.setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s)); mark = {}; for (const k in bins) mark[k] = bins[k].length; return K; },
      // o: bin, rx ry rz (radians), sx sy sz, ao (0..1 or fn(x, y, z, nx, ny, nz) in the final frame),
      // tint: fn(x, y, z, nx, ny, nz) -> multiplier or colour array, in the part's own frame
      add(g, x, y, z, col, o = {}) {
        const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, bin = o.bin || 'matte', c = new Uint16Array(n * 4), sh = g.userData.shade; C.set(col);
        const r = C.r, gg = C.g, b = C.b, tint = o.tint, ao = typeof o.ao === 'function' ? o.ao : null, k = ao || o.ao == null ? 1 : o.ao;
        if (!g.index) { const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; g.setIndex(new T.BufferAttribute(I, 1)); }
        E.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'XYZ');
        M.compose(V.set(x, y, z), Q.setFromEuler(E), o.sx || o.sy || o.sz ? new T.Vector3(o.sx || 1, o.sy || 1, o.sz || 1) : V1).premultiply(base);
        const m = M.elements, q = NM.getNormalMatrix(M).elements;
        let R = clamp(r, 0, 1) * 65535, G = clamp(gg, 0, 1) * 65535, B = clamp(b, 0, 1) * 65535;
        for (let i = 0, j = 0, w = 0; i < n; i++, j += 3, w += 4) {        // colour in the part's own frame, then place it, then shade
          const px = P[j], py = P[j + 1], pz = P[j + 2], nx = N[j], ny = N[j + 1], nz = N[j + 2];
          if (tint) { const t = tint(px, py, pz, nx, ny, nz, r, gg, b); if (t.length) { R = clamp(t[0], 0, 1) * 65535; G = clamp(t[1], 0, 1) * 65535; B = clamp(t[2], 0, 1) * 65535; } else { R = clamp(r * t, 0, 1) * 65535; G = clamp(gg * t, 0, 1) * 65535; B = clamp(b * t, 0, 1) * 65535; } }
          const X = P[j] = m[0] * px + m[4] * py + m[8] * pz + m[12], Y = P[j + 1] = m[1] * px + m[5] * py + m[9] * pz + m[13], Z = P[j + 2] = m[2] * px + m[6] * py + m[10] * pz + m[14];
          let a = q[0] * nx + q[3] * ny + q[6] * nz, d = q[1] * nx + q[4] * ny + q[7] * nz, e = q[2] * nx + q[5] * ny + q[8] * nz; const l = Math.sqrt(a * a + d * d + e * e) || 1; a /= l; d /= l; e /= l; N[j] = a; N[j + 1] = d; N[j + 2] = e;
          c[w] = R; c[w + 1] = G; c[w + 2] = B; c[w + 3] = 65535 * clamp((ao ? ao(X, Y, Z, a, d, e) : k) * (sh ? sh[i] : 1), 0, 1);
        }
        g.setAttribute('color', new T.BufferAttribute(c, 4, true));
        (bins[bin] = bins[bin] || []).push(g);
        return K;
      },
      // a board, bevelled and grained. o.r bevel, o.g grain axis, o.whole: keep one stretch of veneer
      box(w, h, d, x, y, z, col, o = {}) {
        const r = o.r == null ? Math.min(0.3, w / 5, h / 5, d / 5) : Math.min(o.r, w / 2.01, h / 2.01, d / 2.01);
        return K.add(bev(w, h, d, r, o.g, o.u == null ? rng() * 90 : o.u, o.v == null ? rng() * 90 : o.v), x, y, z, col, o);
      },
      // bake shade into a part from its own frame before it is placed: fn(x, y, z, nx, ny, nz) -> 0..1
      occ(g, fn) { const p = g.attributes.position, n = g.attributes.normal, s = []; for (let i = 0; i < p.count; i++) s.push(fn(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i))); g.userData.shade = s; return g; },
      scale(g, a, b) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * a, u.getY(i) * b); return g; },
      cyl(r0, r1, h, x, y, z, col, o = {}) { return K.add(K.scale(new T.CylinderGeometry(r0, r1, h, o.n || 24, o.m || 1, !!o.open), 6.28 * Math.max(r0, r1), h), x, y, z, col, o); },
      ball(r, x, y, z, col, o = {}) { return K.add(K.scale(new T.SphereGeometry(r, o.n || 24, (o.n || 24) * 2 / 3), 6.28 * r, 3.14 * r), x, y, z, col, o); },
      // turned on a lathe: [[radius, height], ...] from the middle of the foot, out, up and back in.
      // Turned wood keeps its grain along the axis
      lathe(pts, x, y, z, col, o = {}) {
        const g = new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), o.n || 32), u = g.attributes.uv, p = g.attributes.position, c = 6.28 * pts[pts.length >> 1][0], along = /wood|oak|top|chair|beech/.test(o.bin);
        for (let i = 0; i < u.count; i++) { const a = u.getX(i) * c, h = p.getY(i); if (along) u.setXY(i, h + 31 + x, a + z); else u.setXY(i, a, h); }
        return K.add(g, x, y, z, col, o);
      },
      // a tapered tube through points [x, y, z, r]: necks, cables, straws, piping. o.at moves it
      limb(pts, col, o = {}) {
        const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])), !!o.closed), S = o.steps || 20, R = o.sides || 12; curve.arcLengthDivisions = Math.min(200, S * 2);
        const g = new T.TubeGeometry(curve, S, 1, R, !!o.closed), p = g.attributes.position, c = new T.Vector3(), L = curve.getLength();
        for (let i = 0; i <= S; i++) {
          const f = (i / S) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(f)), r = pts[k][3] + (pts[k + 1][3] - pts[k][3]) * (f - k);
          curve.getPointAt((i / S) % 1.0000001, c);
          for (let j = 0; j <= R; j++) { const n = i * (R + 1) + j; p.setXYZ(n, c.x + (p.getX(n) - c.x) * r, c.y + (p.getY(n) - c.y) * r, c.z + (p.getZ(n) - c.z) * r); }
        }
        const q = o.at || [0, 0, 0]; return K.add(K.scale(g, L, 6.28 * pts[0][3]), q[0], q[1], q[2], col, o);
      },
      // a printed panel: uv rect [u0, v0, u1, v1] of an atlas, v up; flip for mirrored rooms. warp(u, v) = height
      print(w, h, rect, x, y, z, o = {}) {
        const g = o.warp ? sheet(o.seg || 10, o.seg || 10, [1, 1], (u, v) => [(u - 0.5) * w, (v - 0.5) * h, o.warp(u, v)]) : new T.PlaneGeometry(w, h), u = g.attributes.uv;
        for (let i = 0; i < u.count; i++) { const f = o.flip ? 1 - u.getX(i) : u.getX(i); u.setXY(i, mix(rect[0], rect[2], f), mix(rect[1], rect[3], u.getY(i))); }
        return K.add(g, x, y, z, o.col == null ? 0xffffff : o.col, Object.assign({ bin: 'print' }, o));
      },
      // send the part just added (uv 0..1) to a rect of the atlas
      lastUv(r, bin = 'print') { const u = bins[bin][bins[bin].length - 1].attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, mix(r[0], r[2], u.getX(i)), mix(r[1], r[3], u.getY(i))); return K; },
      // soft shade laid on a floor or (rx: 0) stood against a wall
      shade(w, d, x, y, z, o = {}) { const g = new T.PlaneGeometry(w, d); if (!o.wall) g.rotateX(-Math.PI / 2); return K.add(g, x, y, z, 0x000000, Object.assign({ bin: 'shade' }, o)); },

      // a foot standing on a floor: a hard dark line hugging w by d (round: across), and a wide soft one
      foot(w, d, x, y, z, o = {}) {
        for (const [c, a, up] of [[o.soft || 7, 0.85, 0], [2.4, 1, 0.01], [1.1, 1, 0.02]]) {
          if (o.round) { const g = sheet(28, 1, [1, 1], (u, v) => { const r = w / 2 + (v < 0.5 ? c : -0.3), a2 = u * 6.28319; return [Math.cos(a2) * r, 0, -Math.sin(a2) * r]; }), t = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < t.count; i++) { t.setXY(i, 0.5, i & 1 ? 0.5 : 0); N.setXYZ(i, 0, 1, 0); } K.add(g, x, y + up, z, 0x000000, { bin: 'shade', ao: a }); continue; }
          const cut = (h, i) => [-h - c, -h + 0.25, h - 0.25, h + c][i], g = sheet(3, 3, [1, 1], (u, v) => [cut(w / 2, Math.min(3, Math.floor(u * 3 + 0.01))), 0, -cut(d / 2, Math.min(3, Math.floor(v * 3 + 0.01)))]), t = g.attributes.uv, N = g.attributes.normal;
          for (let i = 0; i < 16; i++) { t.setXY(i, [0, 0.5, 0.5, 1][i >> 2], [0, 0.5, 0.5, 1][i & 3]); N.setXYZ(i, 0, 1, 0); }
          K.add(g, x, y + up, z, 0x000000, { bin: 'shade', ao: a, ry: o.ry });
        }
        return K;
      },

      // Bake the shade under everything added since at(): how close each spot of floor is to the
      // object above it, twice (a hard dark line where they touch, a wide soft one), into a tile
      // of a shared atlas. y = the height the decal lies at.
      contact(y, o = {}) {
        const N = 48, H = new Float32Array(N * N).fill(99), tris = [], reach = o.reach || 5, m = o.margin || 3.4, b = [1e9, -1e9, 1e9, -1e9];
        for (const k in bins) if (k !== 'shade' && k !== 'ground') for (const g of bins[k].slice(mark[k] || 0)) {
          const p = g.attributes.position.array, I = g.index.array;
          for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, c = I[i + 1] * 3, d = I[i + 2] * 3; if (Math.min(p[a + 1], p[c + 1], p[d + 1]) - y > reach) continue; tris.push(p, a, c, d); for (const q of [a, c, d]) { b[0] = Math.min(b[0], p[q]); b[1] = Math.max(b[1], p[q]); b[2] = Math.min(b[2], p[q + 2]); b[3] = Math.max(b[3], p[q + 2]); } }
        }
        b[0] -= m; b[2] -= m; b[1] += m; b[3] += m; const cx = (b[1] - b[0]) / N, cz = (b[3] - b[2]) / N;
        for (let i = 0; i < tris.length; i += 4) {
          const p = tris[i], a = tris[i + 1], c = tris[i + 2], d = tris[i + 3], ax = (p[a] - b[0]) / cx, az = (p[a + 2] - b[2]) / cz, bx = (p[c] - b[0]) / cx, bz = (p[c + 2] - b[2]) / cz, dx = (p[d] - b[0]) / cx, dz = (p[d + 2] - b[2]) / cz;
          const det = (bx - ax) * (dz - az) - (dx - ax) * (bz - az), x1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, dx))), z1 = Math.min(N - 1, Math.floor(Math.max(az, bz, dz)));
          for (let z = Math.max(0, Math.floor(Math.min(az, bz, dz))); z <= z1; z++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, dx))); x <= x1; x++) {
            let h; if (Math.abs(det) < 1e-5) h = Math.min(p[a + 1], p[c + 1], p[d + 1]); else { const u = ((x + 0.5 - ax) * (dz - az) - (dx - ax) * (z + 0.5 - az)) / det, v = ((bx - ax) * (z + 0.5 - az) - (x + 0.5 - ax) * (bz - az)) / det; if (u < -0.08 || v < -0.08 || u + v > 1.08) continue; h = p[a + 1] + u * (p[c + 1] - p[a + 1]) + v * (p[d + 1] - p[a + 1]); }
            if (h < H[z * N + x]) H[z * N + x] = h;
          }
        }
        const blur = (src, sx, sz) => { let a = src; for (const [st, r] of [[1, Math.max(1, Math.round(sx / cx))], [N, Math.max(1, Math.round(sz / cz))]]) for (let pass = 0; pass < 2; pass++) { const out = new Float32Array(N * N); for (let l = 0; l < N; l++) { const o0 = st === 1 ? l * N : l; let s = 0; for (let i = -r; i < N; i++) { if (i + r < N) s += a[o0 + (i + r) * st]; if (i - r - 1 >= 0) s -= a[o0 + (i - r - 1) * st]; if (i >= 0) out[o0 + i * st] = s / (2 * r + 1); } } a = out; } return a; };
        const t = blur(H.map((h) => Math.exp(-Math.max(0, h - y) / 0.45)), 0.3, 0.3), w = blur(H.map((h) => Math.exp(-Math.max(0, h - y) / 2.6)), m * 0.36, m * 0.36), A = new Uint8Array(N * N), k1 = o.tight == null ? 0.95 : o.tight, k2 = o.wide == null ? 0.72 : o.wide;
        if (o.thin) { let q = 0.1; for (const v of w) q = Math.max(q, v); for (let i = 0; i < N * N; i++) w[i] /= q; }   // a leg shades the floor by its height, not by its small foot
        for (let i = 0; i < N * N; i++) { const x = i % N, z = (i / N) | 0, rim = step(0, 5, Math.min(x, z, N - 1 - x, N - 1 - z)); A[i] = 255 * rim * (1 - (1 - k1 * Math.min(1, t[i] * 1.5)) * (1 - k2 * w[i])); }
        const id = (K.tiles = K.tiles || []).push(A) - 1, g = new T.PlaneGeometry(b[1] - b[0], b[3] - b[2]); g.rotateX(-Math.PI / 2);
        const u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (id % 4 + (u.getX(i) * (N - 2) + 1) / N) / 4, ((id >> 2) + ((1 - u.getY(i)) * (N - 2) + 1) / N) / 4);
        const keep = base.clone(); base.identity(); K.add(g, (b[0] + b[1]) / 2, y, (b[2] + b[3]) / 2, 0x000000, { bin: 'ground' }); base.copy(keep);
        return K;
      },
      groundTexture() {
        const N = 48, W = N * 4, out = new Uint8Array(W * W);
        (K.tiles || []).forEach((A, id) => { for (let z = 0; z < N; z++) out.set(A.subarray(z * N, z * N + N), ((id >> 2) * N + z) * W + (id % 4) * N); });
        const t = new T.DataTexture(out, W, W, T.RedFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
      },

      finish(group, mats, cast = true) {
        for (const k in bins) {
          if (k === 'ghost') continue;                               // stand-ins: only there to throw a contact shade
          let nv = 0, ni = 0; for (const g of bins[k]) { nv += g.attributes.position.count; ni += g.index.count; }
          const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), C4 = new Uint16Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
          for (const g of bins[k]) { const a = g.attributes, ix = g.index.array; P.set(a.position.array, v * 3); N.set(a.normal.array, v * 3); U.set(a.uv.array, v * 2); C4.set(a.color.array, v * 4); for (let q = 0; q < ix.length; q++) I[i++] = ix[q] + v; v += a.position.count; }
          const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C4, 4, true)); g.setIndex(new T.BufferAttribute(I, 1));
          const flat = k === 'shade' || k === 'ground' || k === 'ink', mt = (mats && mats[k]) || HW.surf[k], m = new T.Mesh(g, typeof mt === 'function' ? mt() : mt);
          m.name = 'kit-' + k; m.castShadow = cast && !flat && k !== 'glow'; m.receiveShadow = k !== 'glow' && k !== 'shade' && k !== 'ground'; if (flat) m.renderOrder = k === 'ink' ? 2 : 1;
          group.add(m);
        }
      },
    };
    return K;
  }
  HW.propKit = kit;
})(window.HW);
