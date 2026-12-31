// 53b-car-mesh.js - the small surface kernel the castings are made with. No three.js until the
// very last step, so it is quick: everything is plain arrays.
//
// A skin is a grid of points with true normals (measured on the grid, not averaged off facets).
// Openings (wheel arches, windows, lamp buckets, grilles) are cut into it by a signed distance:
// the edges near the cut are split finer, the skin is clipped along the line, and the rim gets a
// rolled lip and a wall going in, which is what gives a casting its slightly fat edges.
//
// A mesh here is { P: xyz, N: normal, F: [openness, edge], G: [ring, column], I: triangles }.
// Openness is 1 out in the open and 0 deep in a recess; edge is 1 on a sharp outside corner,
// where handling wears the paint off.
(function (HW) {
  const K = (HW.carMesh = {});
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  Object.assign(K, { clamp, lerp, smooth });

  // a profile through [x, value] knots, x in 0..1: monotone cubic (no overshoot), then blurred a
  // little so the curvature is continuous too and a reflection runs across the knots without a kink
  K.curve = (k, soft = 0.014) => {
    const n = k.length, d = [], m = [], S = 200, tab = new Float64Array(S + 1);
    for (let i = 0; i < n - 1; i++) d.push((k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    const at = (x) => {
      if (x <= 0) return k[0][1] + x * m[0];
      if (x >= 1) return k[n - 1][1] + (x - 1) * m[n - 1];
      let i = 0; while (i < n - 2 && x > k[i + 1][0]) i++;
      const h = k[i + 1][0] - k[i][0], t = (x - k[i][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * k[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * k[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
    for (let i = 0; i <= S; i++) { let s = 0, w = 0; for (let j = -4; j <= 4; j++) { const g = Math.exp(-j * j / 5); s += g * at(i / S + j * soft / 2.5); w += g; } tab[i] = s / w; }
    return (x) => { const f = clamp(x, 0, 1) * S, i = Math.min(S - 1, Math.floor(f)); return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
  };

  // uniform cubic B-spline through a half section that ends on the centreline: curvature is
  // continuous, corners are as tight as the control points are close, and it mirrors cleanly.
  // per = points per span, a number or a list (the last one repeats)
  K.spline = (c, per) => {
    const n = c.length, out = [], at = (i) => (i < 0 ? [2 * c[0][0] - c[1][0], 2 * c[0][1] - c[1][1]] : i >= n ? [-c[2 * n - 2 - i][0], c[2 * n - 2 - i][1]] : c[i]);
    for (let i = 0; i < n - 1; i++) for (let j = 0, m = per.length ? per[Math.min(i, per.length - 1)] : per; j < m; j++) {
      const t = j / m, a = at(i - 1), b = at(i), d = at(i + 1), e = at(i + 2), t2 = t * t, t3 = t2 * t;
      const w0 = (1 - 3 * t + 3 * t2 - t3) / 6, w1 = (4 - 6 * t2 + 3 * t3) / 6, w2 = (1 + 3 * t + 3 * t2 - 3 * t3) / 6, w3 = t3 / 6;
      out.push([w0 * a[0] + w1 * b[0] + w2 * d[0] + w3 * e[0], w0 * a[1] + w1 * b[1] + w2 * d[1] + w3 * e[1]]);
    }
    const y = (2 * at(n - 2)[1] + 4 * c[n - 1][1]) / 6;
    out.push([0, y]);
    return out;
  };

  // rows x columns of points from fn(i, j) => [x, y, z]; seen from outside, rows run nose to tail
  // and columns run from the car's left to its right
  K.grid = (nu, nv, fn) => {
    const P = new Array(nu * nv * 3), N = new Array(nu * nv * 3), F = new Array(nu * nv * 2), G = new Array(nu * nv * 2), I = [];
    for (let i = 0, o = 0; i < nu; i++) for (let j = 0; j < nv; j++, o++) { const p = fn(i, j); P[o * 3] = p[0]; P[o * 3 + 1] = p[1]; P[o * 3 + 2] = p[2]; G[o * 2] = i; G[o * 2 + 1] = j; }
    // slope through three uneven points, one axis at a time: [slope vector, bend towards the normal]
    const T = [0, 0, 0], L = [0, 0];
    const slope = (o, a, b) => {
      let hx = 0, hy = 0;
      for (let k = 0; k < 3; k++) { hx += (P[o * 3 + k] - P[a * 3 + k]) ** 2; hy += (P[b * 3 + k] - P[o * 3 + k]) ** 2; }
      hx = Math.sqrt(hx); hy = Math.sqrt(hy);
      const p = hy < 1e-6 ? 1 : hx > 1e-6 ? hy / hx : 0, q = hx < 1e-6 ? 1 : hy > 1e-6 ? hx / hy : 0;
      for (let k = 0; k < 3; k++) T[k] = (P[o * 3 + k] - P[a * 3 + k]) * p + (P[b * 3 + k] - P[o * 3 + k]) * q;
      L[0] = hx; L[1] = hy;
      return Math.hypot(T[0], T[1], T[2]);
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const o = i * nv + j, ia = i > 0 ? o - nv : o, ib = i < nu - 1 ? o + nv : o, ja = j > 0 ? o - 1 : o, jb = j < nv - 1 ? o + 1 : o;
      const lu = slope(o, ia, ib), ux = T[0], uy = T[1], uz = T[2], hu = L[0] + L[1];
      const lv = slope(o, ja, jb), vx = T[0], vy = T[1], vz = T[2], hv = L[0] + L[1];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
      if (l < 1e-9 || lu < 1e-7 || lv < 1e-7) { x = 0; y = 0; z = i < nu / 2 ? -1 : 1; l = 1; }
      N[o * 3] = x / l; N[o * 3 + 1] = y / l; N[o * 3 + 2] = z / l;
      F[o * 2] = 1; F[o * 2 + 1] = hu + hv;
    }
    // how fast the normal turns away on the convex side: 1/radius
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const o = i * nv + j; let k = 0;
      for (const b of [i > 0 ? o - nv : -1, i < nu - 1 ? o + nv : -1, j > 0 ? o - 1 : -1, j < nv - 1 ? o + 1 : -1]) {
        if (b < 0) continue;
        let s = 0, l = 0;
        for (let c = 0; c < 3; c++) { const d = P[b * 3 + c] - P[o * 3 + c]; s += d * (N[b * 3 + c] - N[o * 3 + c]); l += d * d; }
        if (l > 1e-6) k = Math.max(k, s / l);
      }
      F[o * 2 + 1] = smooth(8, 22, k);
    }
    for (let i = 0; i < nu - 1; i++) for (let j = 0; j < nv - 1; j++) { const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1; I.push(a, c, b, b, c, d); }
    return { P, N, F, G, I };
  };

  // a new point between a and b, bowed out along the two normals as the true surface would be
  function between(m, a, b, t) {
    const { P, N, F, G } = m, n = P.length / 3, s = 1 - t;
    let w1 = 0, w2 = 0;
    for (let k = 0; k < 3; k++) { const d = P[b * 3 + k] - P[a * 3 + k]; w1 += d * N[a * 3 + k]; w2 -= d * N[b * 3 + k]; }
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) {
      P.push(P[a * 3 + k] * s + P[b * 3 + k] * t - s * s * t * w1 * N[a * 3 + k] - s * t * t * w2 * N[b * 3 + k]);
      const v = N[a * 3 + k] * s + N[b * 3 + k] * t; if (k === 0) x = v; else if (k === 1) y = v; else z = v;
    }
    const l = Math.hypot(x, y, z) || 1; N.push(x / l, y / l, z / l);
    F.push(F[a * 2] * s + F[b * 2] * t, F[a * 2 + 1] * s + F[b * 2 + 1] * t);
    G.push(G[a * 2] * s + G[b * 2] * t, G[a * 2 + 1] * s + G[b * 2 + 1] * t);
    return n;
  }

  // split every edge want(a, b) asks for. The answer belongs to the edge, so the two triangles
  // that share it always agree and no crack can open
  K.refine = (m, want) => {
    const mid = new Map(), out = [], I = m.I;
    const M = (a, b) => { if (!want(a, b)) return -1; const k = a < b ? a * 2097152 + b : b * 2097152 + a; let v = mid.get(k); if (v === undefined) mid.set(k, (v = between(m, a, b, 0.5))); return v; };
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2], x = M(a, b), y = M(b, c), z = M(c, a);
      const n = (x >= 0) + (y >= 0) + (z >= 0);
      if (!n) out.push(a, b, c);
      else if (n === 3) out.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else if (n === 1) { if (x >= 0) out.push(a, x, c, x, b, c); else if (y >= 0) out.push(a, b, y, a, y, c); else out.push(a, b, z, z, b, c); }
      else if (x < 0) out.push(a, b, y, a, y, z, z, y, c);
      else if (y < 0) out.push(a, x, z, x, b, c, x, c, z);
      else out.push(x, b, y, a, x, y, a, y, c);
    }
    m.I = out;
  };

  // Remove everything where sdf < 0. o.R is the radius of the rolled lip, o.D how deep the wall
  // behind it goes, o.dir which way (default: straight in), o.h the finest edge near the line.
  // o.tol is how far off the line may be. o.R = 0 is a bare cut, for joins nobody sees.
  K.cut = (m, sdf, o = {}) => {
    const R = o.R ?? 0.025, D = o.D ?? 0.07, h = o.h ?? 0.07, tol = o.tol ?? 0.008, P = m.P, N = m.N, S = [];
    const f = (v) => { let s = S[v]; if (s === undefined) { s = sdf(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) - R; if (Math.abs(s) < 1e-5) s = 1e-5; S[v] = s; } return s; };
    // split only where a straight cut across the edge would miss the line: corners, tight curves and
    // openings narrower than a cell. Straight runs keep the skin's own cells
    for (let pass = 0; pass < (o.passes ?? 2); pass++) K.refine(m, (a, b) => {
      const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], l = Math.hypot(ax - bx, ay - by, az - bz);
      if (l < h) return false;
      const p = f(a), q = f(b); if (Math.min(Math.abs(p), Math.abs(q)) > l) return false;
      const c = sdf((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, N[a * 3], N[a * 3 + 1], N[a * 3 + 2]) - R;
      return Math.min(Math.abs(p), Math.abs(q), Math.abs(c)) < l * .4 && Math.abs(c - (p + q) / 2) > tol;
    });
    const I = m.I, out = [], cross = new Map(), rim = [];
    const X = (a, b) => {
      const k = a < b ? a * 2097152 + b : b * 2097152 + a; let v = cross.get(k);
      if (v === undefined) { v = a < b ? between(m, a, b, f(a) / (f(a) - f(b))) : between(m, b, a, f(b) / (f(b) - f(a))); S[v] = 0; cross.set(k, v); }
      return v;
    };
    for (let t = 0; t < I.length; t += 3) {
      let a = I[t], b = I[t + 1], c = I[t + 2]; const pa = f(a) > 0, pb = f(b) > 0, pc = f(c) > 0, n = pa + pb + pc;
      if (n === 3) out.push(a, b, c);
      else if (n === 1) { while (f(a) <= 0) { const q = a; a = b; b = c; c = q; } const x = X(a, b), y = X(a, c); out.push(a, x, y); rim.push(x, y); }
      else if (n === 2) { while (f(a) > 0) { const q = a; a = b; b = c; c = q; } const x = X(a, b), y = X(a, c); out.push(x, b, c, x, c, y); rim.push(y, x); }
    }
    m.I = out;
    if (!R || !rim.length) return m;
    // the lip: a quarter round (one facet, shaded round), then the wall
    const ring = new Map(), e = 0.004, g0 = o.open ?? [0.7, 0.14];
    const lip = (v) => {
      let r = ring.get(v); if (r) return r;
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2];
      let gx = sdf(x + e, y, z, nx, ny, nz) - sdf(x - e, y, z, nx, ny, nz), gy = sdf(x, y + e, z, nx, ny, nz) - sdf(x, y - e, z, nx, ny, nz), gz = sdf(x, y, z + e, nx, ny, nz) - sdf(x, y, z - e, nx, ny, nz);
      const d = gx * nx + gy * ny + gz * nz; gx -= d * nx; gy -= d * ny; gz -= d * nz;
      let l = Math.hypot(gx, gy, gz); if (l < 1e-5) { gx = ny; gy = -nx; gz = 0; l = Math.hypot(gx, gy) || 1; } gx /= l; gy /= l; gz /= l;
      const w = o.dir ? o.dir(x, y, z, nx, ny, nz) : [-nx, -ny, -nz], deep = typeof D === 'function' ? D(x, y, z) : D, n = P.length / 3, G = m.G, F = m.F, u = G[v * 2], c = G[v * 2 + 1];
      const put = (a, b, q, na, nb, open, edge) => { P.push(x - gx * a - nx * b + w[0] * q, y - gy * a - ny * b + w[1] * q, z - gz * a - nz * b + w[2] * q); const ax = nx * na - gx * nb, ay = ny * na - gy * nb, az = nz * na - gz * nb, k = Math.hypot(ax, ay, az) || 1; N.push(ax / k, ay / k, az / k); F.push(open, edge); G.push(u, c); };
      put(R, R, 0, 0, 1, g0[0], 0.6); put(R, R, deep, 0, 1, g0[1], 0);
      F[v * 2 + 1] = Math.max(F[v * 2 + 1], 0.85);
      ring.set(v, (r = [v, n, n + 1])); return r;
    };
    for (let i = 0; i < rim.length; i += 2) { const a = lip(rim[i]), b = lip(rim[i + 1]); for (let k = 0; k < 2; k++) m.I.push(b[k], a[k], a[k + 1], b[k], a[k + 1], b[k + 1]); }
    return m;
  };

  // keep only the part where test(x, y, z) is true, whole triangles, no lip (used for backs of glass)
  K.copy = (m) => ({ P: m.P.slice(), N: m.N.slice(), F: m.F.slice(), G: m.G.slice(), I: m.I.slice() });
  // move the skin in along its own normals
  K.inset = (m, d) => { for (let i = 0; i < m.P.length; i++) m.P[i] -= m.N[i] * d; return m; };

  // first hit of a ray: { p, n } or null. Lamps and badges are set down on the skin with this
  K.hit = (m, o, d) => {
    const { P, N, I } = m; let best = 1e9, r = null;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
      const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-9) continue;
      const tx = o[0] - P[a], ty = o[1] - P[a + 1], tz = o[2] - P[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < 0 || u + v > 1) continue;
      const s = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (s > 1e-4 && s < best) { best = s; const w = 1 - u - v; r = { p: [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s], n: [N[a] * w + N[b] * u + N[c] * v, N[a + 1] * w + N[b + 1] * u + N[c + 1] * v, N[a + 2] * w + N[b + 2] * u + N[c + 2] * v] }; }
    }
    return r;
  };

  // ---------------------------------------------------------------- distances
  // rounded box, half size hw x hh, corner radius r
  K.box2 = (x, y, hw, hh, r = 0) => { const a = Math.abs(x) - hw + r, b = Math.abs(y) - hh + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
  // polygon with rounded corners (points in order, either way round), as a function of (x, y)
  K.poly2 = (pts, r = 0) => {
    const n = pts.length, X = Float64Array.from(pts, (p) => p[0]), Y = Float64Array.from(pts, (p) => p[1]), inside = (x, y) => {
      let d = 1e9, s = 1;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const ex = X[j] - X[i], ey = Y[j] - Y[i], wx = x - X[i], wy = y - Y[i], q = (wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), t = q < 0 ? 0 : q > 1 ? 1 : q;
        const bx = wx - ex * t, by = wy - ey * t, l = bx * bx + by * by; if (l < d) d = l;
        const c1 = y >= Y[i], c2 = y < Y[j], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
      }
      return s * Math.sqrt(d);
    };
    if (!r) return inside;
    // corners rounded by a smooth step of the distance: good to a few hundredths, which is plenty
    return (x, y) => { const d = inside(x, y); if (d < -r * 1.5 || d > r * 1.5) return d; let s = 0; for (let k = 0; k < 6; k++) s += inside(x + Math.cos(k * 1.0472) * r * 0.62, y + Math.sin(k * 1.0472) * r * 0.62); return s / 6; };
  };

  // ---------------------------------------------------------------- out to three.js
  // where(t) names the picture a triangle belongs to from its mean ring and column, uv(k, x, y, z)
  // gives [u, v, across cm, along cm] in it. A point on a seam is written once per picture.
  K.geometry = (list, where, uv) => {
    const T = window.THREE, pos = [], nor = [], tx = [], cm = [], fx = [], idx = [];
    for (const m of list) {
      const { P, N, F, G, I } = m, at = new Int32Array(P.length / 3 * 8).fill(-1);
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2], k = where((G[a * 2] + G[b * 2] + G[c * 2]) / 3, (G[a * 2 + 1] + G[b * 2 + 1] + G[c * 2 + 1]) / 3, m, a, b, c);
        for (const v of [a, b, c]) {
          const q = v * 8 + k; let n = at[q];
          if (n < 0) {
            n = pos.length / 3; at[q] = n;
            const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], w = uv(k, x, y, z);
            pos.push(x, y, z); nor.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); tx.push(w[0], w[1]); cm.push(w[2], w[3]); fx.push(F[v * 2], F[v * 2 + 1]);
          }
          idx.push(n);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(tx, 2)); g.setAttribute('aCm', new T.Float32BufferAttribute(cm, 2)); g.setAttribute('aFx', new T.Float32BufferAttribute(fx, 2));
    g.setIndex(idx);
    return g;
  };
})(window.HW);
