// Lumenmere — procedural meshes. Vertex layout: pos(3) normal(3) uv(3: u, v, material id)
'use strict';
(function (LM) {
  function Builder() { this.v = []; this.i = []; }
  Builder.prototype.vert = function (p, n, u, v, m) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, m); return this.v.length / 9 - 1; };
  Builder.prototype.quad = function (a, b, c, d, n, m, uvs) {
    uvs = uvs || [[0, 0], [1, 0], [1, 1], [0, 1]];
    const i0 = this.vert(a, n, uvs[0][0], uvs[0][1], m), i1 = this.vert(b, n, uvs[1][0], uvs[1][1], m);
    const i2 = this.vert(c, n, uvs[2][0], uvs[2][1], m), i3 = this.vert(d, n, uvs[3][0], uvs[3][1], m);
    this.i.push(i0, i1, i2, i0, i2, i3);
  };
  Builder.prototype.tri = function (a, b, c, n, m) {
    const i0 = this.vert(a, n, 0, 0, m), i1 = this.vert(b, n, 1, 0, m), i2 = this.vert(c, n, 0.5, 1, m);
    this.i.push(i0, i1, i2);
  };
  // axis aligned box, counter-clockwise outward faces
  Builder.prototype.box = function (cx, y0, cz, sx, sy, sz, mSide, mTop, opts) {
    opts = opts || {};
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, y1 = y0 + sy;
    const mt = mTop === undefined ? mSide : mTop;
    const ms = (k) => (opts.faces && opts.faces[k] !== undefined) ? opts.faces[k] : mSide;
    // +z (front)
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], ms('pz'));
    // -z
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], ms('nz'));
    // +x
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], ms('px'));
    // -x
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], ms('nx'));
    // top
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], mt);
    if (opts.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], mSide);
  };
  Builder.prototype.cylinder = function (cx, y0, cz, r, h, seg, mSide, mTop, rTop) {
    rTop = rTop === undefined ? r : rTop;
    const slope = (r - rTop) / h;
    for (let s = 0; s < seg; s++) {
      const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const n0 = LM.v3.norm([c0, slope, s0]), n1 = LM.v3.norm([c1, slope, s1]);
      const i0 = this.vert([cx + c0 * r, y0, cz + s0 * r], n0, s / seg, 0, mSide);
      const i1 = this.vert([cx + c1 * r, y0, cz + s1 * r], n1, (s + 1) / seg, 0, mSide);
      const i2 = this.vert([cx + c1 * rTop, y0 + h, cz + s1 * rTop], n1, (s + 1) / seg, 1, mSide);
      const i3 = this.vert([cx + c0 * rTop, y0 + h, cz + s0 * rTop], n0, s / seg, 1, mSide);
      this.i.push(i0, i2, i1, i0, i3, i2);
      if (mTop !== null && mTop !== undefined && rTop > 0) {
        const t0 = this.vert([cx, y0 + h, cz], [0, 1, 0], 0.5, 0.5, mTop);
        const t1 = this.vert([cx + c0 * rTop, y0 + h, cz + s0 * rTop], [0, 1, 0], 0, 0, mTop);
        const t2 = this.vert([cx + c1 * rTop, y0 + h, cz + s1 * rTop], [0, 1, 0], 1, 0, mTop);
        this.i.push(t0, t2, t1);
      }
    }
  };
  Builder.prototype.blob = function (cx, cy, cz, rx, ry, rz, m, seed, rings, segs) {
    rings = rings || 6; segs = segs || 9;
    const base = this.v.length / 9;
    const rnd = LM.rng(seed || 1);
    const jit = [];
    for (let r = 0; r <= rings; r++) for (let s = 0; s <= segs; s++) {
      const key = s === segs ? r * (segs + 1) : -1;
      jit.push(key >= 0 ? jit[key] : 0.82 + rnd() * 0.3);
    }
    for (let r = 0; r <= rings; r++) {
      const th = r / rings * Math.PI;
      for (let s = 0; s <= segs; s++) {
        const ph = s / segs * Math.PI * 2;
        const j = (r === 0 || r === rings) ? 0.9 : jit[r * (segs + 1) + s];
        const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
        const p = [cx + nx * rx * j, cy + ny * ry * j, cz + nz * rz * j];
        this.vert(p, LM.v3.norm([nx / rx, ny / ry, nz / rz]), s / segs, (ny + 1) * 0.5, m);
      }
    }
    for (let r = 0; r < rings; r++) for (let s = 0; s < segs; s++) {
      const a = base + r * (segs + 1) + s, b = a + segs + 1;
      this.i.push(a, a + 1, b, a + 1, b + 1, b);
    }
  };
  Builder.prototype.lathe = function (prof, seg, m) {
    const base = this.v.length / 9;
    for (let k = 0; k < prof.length; k++) {
      const [r, y] = prof[k];
      const pk = prof[Math.max(k - 1, 0)], nk = prof[Math.min(k + 1, prof.length - 1)];
      const dr = nk[0] - pk[0], dy = nk[1] - pk[1];
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        const n = LM.v3.norm([c * dy, -dr, sn * dy]);
        this.vert([c * r, y, sn * r], n, s / seg, y, m);
      }
    }
    for (let k = 0; k < prof.length - 1; k++) for (let s = 0; s < seg; s++) {
      const a = base + k * (seg + 1) + s, b = a + seg + 1;
      this.i.push(a, b, a + 1, a + 1, b, b + 1);
    }
  };
  // quad and triangle that wind themselves to face the given normal (the shader flips back-facing normals)
  Builder.prototype.quadN = function (a, b, c, d, n, m, uvs) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) this.quad(d, c, b, a, n, m, uvs ? [uvs[3], uvs[2], uvs[1], uvs[0]] : undefined);
    else this.quad(a, b, c, d, n, m, uvs);
  };
  Builder.prototype.triN = function (a, b, c, n, m) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) this.tri(a, c, b, n, m); else this.tri(a, b, c, n, m);
  };
  Builder.prototype.data = function () { return { v: new Float32Array(this.v), i: this.i }; };

  const MESH = {};
  MESH.box = () => { const b = new Builder(); b.box(0, 0, 0, 1, 1, 1, 0, 1); return b.data(); };
  MESH.gable = () => {
    const b = new Builder();
    const n1 = LM.v3.norm([0, 0.5, 1]), n2 = LM.v3.norm([0, 0.5, -1]);
    b.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0], [-0.5, 1, 0], n1, 3);
    b.quad([0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, 0], [0.5, 1, 0], n2, 3);
    b.tri([0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, 0], [1, 0, 0], 0);
    b.tri([-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0], [-1, 0, 0], 0);
    return b.data();
  };
  MESH.cyl = () => { const b = new Builder(); b.cylinder(0, 0, 0, 0.5, 1, 14, 0, 1); return b.data(); };
  MESH.cone = () => { const b = new Builder(); b.cylinder(0, 0, 0, 0.5, 1, 10, 0, null, 0.0); return b.data(); };
  MESH.cooling = () => {
    const b = new Builder();
    const prof = [];
    for (let k = 0; k <= 10; k++) { const y = k / 10; prof.push([0.5 - 0.22 * Math.sin(Math.min(y / 0.75, 1) * Math.PI * 0.5) + 0.07 * Math.max(0, (y - 0.75) / 0.25), y]); }
    b.lathe(prof, 20, 0);
    // dark inner throat
    b.cylinder(0, 0.96, 0, prof[10][0] * 0.97, 0.001, 20, 4, 4);
    return b.data();
  };
  // tapered tube between two points (branches)
  Builder.prototype.tube = function (p0, p1, r0, r1, seg, m) {
    const d = LM.v3.norm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
    const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const a = LM.v3.norm(LM.v3.cross(d, up)), bb = LM.v3.cross(d, a);
    for (let s = 0; s < seg; s++) {
      const t0 = s / seg * Math.PI * 2, t1 = (s + 1) / seg * Math.PI * 2;
      const n0 = [a[0] * Math.cos(t0) + bb[0] * Math.sin(t0), a[1] * Math.cos(t0) + bb[1] * Math.sin(t0), a[2] * Math.cos(t0) + bb[2] * Math.sin(t0)];
      const n1 = [a[0] * Math.cos(t1) + bb[0] * Math.sin(t1), a[1] * Math.cos(t1) + bb[1] * Math.sin(t1), a[2] * Math.cos(t1) + bb[2] * Math.sin(t1)];
      const P = (p, n, r) => [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r];
      const i0 = this.vert(P(p0, n0, r0), n0, 0, 0, m), i1 = this.vert(P(p0, n1, r0), n1, 1, 0, m);
      const i2 = this.vert(P(p1, n1, r1), n1, 1, 1, m), i3 = this.vert(P(p1, n0, r1), n0, 0, 1, m);
      this.i.push(i0, i1, i2, i0, i2, i3);
    }
  };
  // foliage normals bent toward the canopy shape, height in canopy stored in uv.y (soft, volumetric shading)
  function canopyPass(b, from, cx, cy, cz, y0, y1, bend) {
    for (let v = from; v < b.v.length / 9; v++) {
      const o = v * 9;
      if (b.v[o + 8] !== 0) continue;
      const dx = b.v[o] - cx, dy = (b.v[o + 1] - cy) * 1.3, dz = b.v[o + 2] - cz;
      const cn = LM.v3.norm([dx, dy, dz]);
      const n = LM.v3.norm([b.v[o + 3] * (1 - bend) + cn[0] * bend, b.v[o + 4] * (1 - bend) + cn[1] * bend, b.v[o + 5] * (1 - bend) + cn[2] * bend]);
      b.v[o + 3] = n[0]; b.v[o + 4] = n[1]; b.v[o + 5] = n[2];
      b.v[o + 7] = Math.min(1, Math.max(0, (b.v[o + 1] - y0) / (y1 - y0)));
    }
  }
  MESH.treeD = (detail) => {
    const b = new Builder();
    if (detail !== undefined && detail < 1) {
      b.cylinder(0, 0, 0, 0.06, 0.55, 6, 2, null, 0.04);
      const f = b.v.length / 9;
      b.blob(0, 0.85, 0, 0.42, 0.38, 0.42, 0, 3);
      b.blob(0.18, 1.05, 0.06, 0.26, 0.24, 0.26, 0, 7, 5, 7);
      b.blob(-0.16, 0.98, -0.12, 0.24, 0.22, 0.24, 0, 11, 5, 7);
      canopyPass(b, f, 0, 0.92, 0, 0.5, 1.3, 0.5);
      return b.data();
    }
    // trunk splitting into three limbs
    b.cylinder(0, 0, 0, 0.055, 0.5, 7, 2, null, 0.04);
    const limbs = [[0.2, 0.92, 0.05], [-0.16, 0.95, 0.14], [0.02, 1.02, -0.2]];
    for (const l of limbs) b.tube([0, 0.48, 0], l, 0.035, 0.015, 5, 2);
    const f = b.v.length / 9;
    // crown: clumps on a dome, each clump a lumpy blob
    const rnd = LM.rng(77);
    const clumps = [[0, 0.95, 0, 0.36]];
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2 + rnd() * 0.4, el = 0.25 + rnd() * 0.9;
      const R = 0.3 + rnd() * 0.08;
      clumps.push([Math.cos(a) * Math.cos(el) * R, 0.95 + Math.sin(el) * R * 0.85, Math.sin(a) * Math.cos(el) * R, 0.17 + rnd() * 0.07]);
    }
    clumps.push([0.02, 1.27, 0.0, 0.2]);
    clumps.forEach((c, k) => b.blob(c[0], c[1], c[2], c[3], c[3] * 0.85, c[3], 0, 13 + k * 7, 4, 7));
    canopyPass(b, f, 0, 0.95, 0, 0.55, 1.45, 0.6);
    return b.data();
  };
  MESH.treeC = (detail) => {
    const b = new Builder();
    if (detail !== undefined && detail < 1) {
      b.cylinder(0, 0, 0, 0.05, 0.4, 6, 2, null, 0.03);
      const f = b.v.length / 9;
      b.cylinder(0, 0.25, 0, 0.38, 0.55, 9, 0, 0, 0.0);
      b.cylinder(0, 0.55, 0, 0.30, 0.50, 9, 0, 0, 0.0);
      b.cylinder(0, 0.85, 0, 0.21, 0.45, 9, 0, 0, 0.0);
      canopyPass(b, f, 0, 0.7, 0, 0.25, 1.3, 0.25);
      return b.data();
    }
    b.cylinder(0, 0, 0, 0.045, 1.25, 7, 2, null, 0.012);
    const f = b.v.length / 9;
    // drooping tiers with ragged rims
    const tiers = 7, seg = 14;
    for (let t = 0; t < tiers; t++) {
      const u = t / (tiers - 1);
      const y = 0.22 + u * 0.98, R = 0.42 * (1 - u * 0.78) + 0.03, h = 0.26 - u * 0.08;
      const base = b.v.length / 9;
      const top = b.vert([0, y + h, 0], [0, 1, 0], 0.5, 1, 0);
      for (let s = 0; s <= seg; s++) {
        const a = s / seg * Math.PI * 2 + t * 0.7;
        const rr = R * (s % 2 ? 0.78 : 1.0) * (0.92 + 0.16 * Math.sin(a * 3 + t));
        const droop = s % 2 ? 0.0 : 0.05;
        const p = [Math.cos(a) * rr, y - droop, Math.sin(a) * rr];
        const mid = [Math.cos(a) * rr * 0.55, y + h * 0.5, Math.sin(a) * rr * 0.55];
        b.vert(mid, LM.v3.norm([Math.cos(a), 0.9, Math.sin(a)]), s / seg, 0.6, 0);
        b.vert(p, LM.v3.norm([Math.cos(a), 0.35, Math.sin(a)]), s / seg, 0, 0);
      }
      for (let s = 0; s < seg; s++) {
        const m0 = base + 1 + s * 2, e0 = m0 + 1, m1 = m0 + 2, e1 = m0 + 3;
        b.i.push(top, m1, m0, m0, m1, e1, m0, e1, e0);
      }
      // underside so the tier reads from below
      const ub = b.vert([0, y + 0.02, 0], [0, -1, 0], 0.5, 0, 0);
      for (let s = 0; s < seg; s++) b.i.push(ub, base + 2 + s * 2, base + 4 + s * 2);
    }
    canopyPass(b, f, 0, 0.7, 0, 0.2, 1.45, 0.3);
    return b.data();
  };
  // ---------------------------------------------------------------- vehicles
  // Lofted body: lower body (mat 0, uv = wheel-arch distance, panel-seam distance) and
  // greenhouse (mat 6, uv = signed distance to window glass, top flag). Wheels: tyre mat 4, rim mat 5.
  function keyAt(keys, z) {
    if (z <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (z <= b[0]) { const t = (z - a[0]) / (b[0] - a[0]); const sm = t * t * (3 - 2 * t); return a[1] + (b[1] - a[1]) * (t * 0.4 + sm * 0.6); }
    }
    return keys[keys.length - 1][1];
  }
  function gridNormals(rows) {
    const R = rows.length, C = rows[0].length, out = [];
    for (let i = 0; i < R; i++) {
      const row = [];
      for (let j = 0; j < C; j++) {
        const a = rows[i][Math.max(0, j - 1)], b = rows[i][Math.min(C - 1, j + 1)];
        const c = rows[Math.max(0, i - 1)][j], d = rows[Math.min(R - 1, i + 1)][j];
        const du = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], dv = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
        let n = LM.v3.cross(du, dv);
        const l = Math.hypot(n[0], n[1], n[2]);
        if (l < 1e-9) n = [0, 0, rows[i][j][2] >= 0 ? 1 : -1]; else n = [n[0] / l, n[1] / l, n[2] / l];
        row.push(n);
      }
      out.push(row);
    }
    return out;
  }
  function addGrid(b, rows, uvs, mat) {
    const nrm = gridNormals(rows), R = rows.length, C = rows[0].length, base = b.v.length / 9;
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) b.vert(rows[i][j], nrm[i][j], uvs[i][j][0], uvs[i][j][1], mat);
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const a = base + i * C + j, c = a + C;
      b.i.push(a, c, c + 1, a, c + 1, a + 1);
    }
  }
  function wheel(b, cx, cy, cz, r, w, side, seg) {
    const xo = cx + side * w / 2, xi = cx - side * w / 2, rr = r * 0.68;
    // profile from inner tread edge round the shoulder to the rim face: [x, radius, nx, nr, mat]
    const prof = [
      [xi, r * 0.93, -side * 0.7, 0.7, 4], [xi + side * w * 0.12, r, 0, 1, 4], [xo - side * w * 0.12, r, 0, 1, 4],
      [xo, r * 0.92, side * 0.75, 0.66, 4], [xo + side * 0.004, r * 0.8, side, 0.1, 4], [xo, rr * 1.02, side, -0.1, 4],
    ];
    const rim = [[xo - side * 0.004, rr, 1.0], [xo - side * 0.012, rr * 0.9, 0.9], [xo - side * 0.03, rr * 0.75, 0.75], [xo - side * 0.034, rr * 0.3, 0.3], [xo - side * 0.022, rr * 0.12, 0.12], [xo - side * 0.02, 0.0005, 0.0]];
    const ang = (k) => k / seg * Math.PI * 2;
    const base = b.v.length / 9;
    for (let k = 0; k <= seg; k++) {
      const a = ang(k), ca = Math.cos(a), sa = Math.sin(a);
      for (const p of prof) {
        const n = LM.v3.norm([p[2], p[3] * ca, p[3] * sa]);
        b.vert([p[0], cy + p[1] * ca, cz + p[1] * sa], n, p[1] / r, k / seg, 4);
      }
    }
    const P = prof.length;
    for (let k = 0; k < seg; k++) for (let j = 0; j < P - 1; j++) { const a = base + k * P + j, c = a + P; b.i.push(a, c, c + 1, a, c + 1, a + 1); }
    const rb = b.v.length / 9;
    for (let k = 0; k <= seg; k++) {
      const a = ang(k), ca = Math.cos(a), sa = Math.sin(a);
      for (const p of rim) b.vert([p[0], cy + p[1] * ca, cz + p[1] * sa], [side, 0, 0], ca * p[2], sa * p[2], 5);
    }
    const Q = rim.length;
    for (let k = 0; k < seg; k++) for (let j = 0; j < Q - 1; j++) { const a = rb + k * Q + j, c = a + Q; b.i.push(a, c, c + 1, a, c + 1, a + 1); }
  }
  function boxM(b, cx, y0, cz, sx, sy, sz, m) { b.box(cx, y0, cz, sx, sy, sz, m, m, { bottom: true }); }

  // motorcycle with its rider. mats: 4 tyres, 5 rims, 12 paint, 13 black parts, 14 rider, 15 helmet, 16 chrome, 17 head lamp, 18 tail lamp
  function motoMesh(T, detail) {
    const K = LM.CAR_K, b = new Builder();
    const seg = detail >= 1 ? 18 : 10;
    T.ax.forEach((a) => [1, -1].forEach((sd) => {
      const sB = b.v.length / 9;
      wheel(b, sd * 0.03, T.wr, a, T.wr, 0.06, sd, seg);
      for (let v = sB; v < b.v.length / 9; v++) { b.v[v * 9] *= K; b.v[v * 9 + 1] *= K; b.v[v * 9 + 2] *= K; }
    }));
    const sB = b.v.length / 9;
    boxM(b, 0, 0.52, 0.12, 0.22, 0.22, 0.6, 12);          // tank
    boxM(b, 0, 0.62, 0.52, 0.3, 0.38, 0.16, 12);          // front fairing
    boxM(b, 0, 0.8, 0.6, 0.13, 0.08, 0.04, 17);           // head lamp
    boxM(b, 0, 0.74, -0.32, 0.24, 0.08, 0.55, 13);        // seat
    boxM(b, 0, 0.24, 0.08, 0.26, 0.3, 0.42, 13);          // engine
    boxM(b, 0.15, 0.24, -0.38, 0.07, 0.07, 0.62, 16);     // exhaust
    [1, -1].forEach(sd => boxM(b, sd * 0.045, 0.3, 0.66, 0.035, 0.55, 0.035, 16));   // fork
    boxM(b, 0, 1.0, 0.44, 0.68, 0.03, 0.03, 13);          // bars
    boxM(b, 0, 0.66, -0.66, 0.18, 0.08, 0.16, 12);        // tail
    boxM(b, 0, 0.69, -0.745, 0.12, 0.04, 0.02, 18);       // tail lamp
    boxM(b, 0, 0.6, 0.72, 0.14, 0.04, 0.3, 12);           // front mudguard
    // rider
    [1, -1].forEach(sd => {
      boxM(b, sd * 0.13, 0.7, -0.08, 0.11, 0.13, 0.46, 14);   // thigh
      boxM(b, sd * 0.16, 0.26, 0.13, 0.1, 0.46, 0.11, 14);    // shin
      boxM(b, sd * 0.16, 0.2, 0.2, 0.1, 0.07, 0.2, 13);       // boot
      boxM(b, sd * 0.2, 1.06, 0.12, 0.08, 0.08, 0.42, 14);    // arm
    });
    boxM(b, 0, 0.8, -0.2, 0.38, 0.52, 0.26, 14);          // torso
    b.blob(0, 1.46, -0.08, 0.14, 0.15, 0.16, 15, 2, 6, 9); // helmet
    for (let v = sB; v < b.v.length / 9; v++) { b.v[v * 9] *= K; b.v[v * 9 + 1] *= K; b.v[v * 9 + 2] *= K; }
    return b.data();
  }

  MESH.vehicle = (ti, detail) => {
    const T = LM.CAR_TYPES[ti], K = LM.CAR_K, b = new Builder();
    detail = detail || 1;
    if (T.moto) return motoMesh(T, detail);
    const z0 = T.z0 !== undefined ? T.z0 : -T.L / 2, z1 = T.z1 !== undefined ? T.z1 : T.L / 2;
    const zc = (z0 + z1) / 2, half = (z1 - z0) / 2, hw = T.W / 2;
    const plan = (z) => { const u = Math.min(1, Math.abs(z - zc) / half); return hw * Math.pow(Math.max(0, 1 - Math.pow(u, T.p)), 1 / T.p); };
    const deck = (z) => keyAt(T.deck, z), bot = (z) => keyAt(T.bot, z);
    // stations along the length
    const step = 0.09 / detail;
    let zs = [];
    for (let z = z0; z <= z1 + 1e-6; z += step) zs.push(z);
    for (let k = 1; k <= 6; k++) { const d = half * Math.pow(0.5, k + 1); zs.push(z0 + d, z1 - d); }
    zs.push(z0, z1);
    const g = T.gh;
    const brk = [g.zr0, g.zRR, g.zRF, g.zf0, ...T.seams, ...T.topSeams];
    T.pillars.forEach(([pz, ph]) => brk.push(pz - ph, pz, pz + ph));
    T.ax.forEach((a) => [-1.12, -0.95, -0.7, -0.35, 0, 0.35, 0.7, 0.95, 1.12].forEach((f) => brk.push(a + f * (T.wr + 0.06))));
    brk.forEach((z) => { if (z > z0 && z < z1) zs.push(z); });
    zs.sort((a, c) => a - c);
    zs = zs.filter((z, i) => i === 0 || z - zs[i - 1] > 0.006 / detail);
    const archD = (z, y) => { let d = 9; for (const a of T.ax) d = Math.min(d, Math.hypot(z - a, y - T.wr) - (T.wr + 0.07)); return d; };
    const seamD = (z, list) => { let d = 9; for (const s of list) d = Math.min(d, Math.abs(z - s)); return d; };

    // lower body: closed ring, bottom centre → right side → top centre → left side → bottom centre
    const rows = [], uvs = [];
    for (const z of zs) {
      const w = plan(z), y0 = bot(z), yd = deck(z), ys = yd - Math.min(0.09, (yd - y0) * 0.25);
      const half_ = [
        [0, y0 + 0.01, 'b'], [w * 0.9, y0, 's'], [w * 0.985, y0 + (ys - y0) * 0.14, 's'], [w, y0 + (ys - y0) * 0.55, 's'],
        [w * 0.99, ys, 's'], [w * 0.93, yd - 0.022, 't'], [w * 0.6, yd - 0.004, 't'], [0, yd + 0.012, 't'],
      ];
      const ring = [], ru = [];
      const tw = T.wr * 0.62;
      const push = (x, y, role) => {
        let ad = 9;
        if (role === 's') {
          ad = archD(z, y);
          // wheel wells: pull the side skin in behind the tyre so the wheel shows
          const k = Math.min(1, Math.max(0, -ad / 0.05));
          const ins = k * k * (3 - 2 * k) * (tw + 0.07);
          x = Math.sign(x) * Math.max(0, Math.abs(x) - ins);
        }
        ring.push([x * K, y * K, z * K]);
        if (role === 's') ru.push([ad, (y > y0 + 0.05 && y < ys + 0.01 && ad > 0.03) ? seamD(z, T.seams) : 9]);
        else if (role === 't') ru.push([9, seamD(z, T.topSeams)]);
        else ru.push([9, 9]);
      };
      for (const p of half_) push(p[0], p[1], p[2]);
      for (let k = half_.length - 2; k >= 0; k--) push(-half_[k][0], half_[k][1], half_[k][2]);
      rows.push(ring); uvs.push(ru);
    }
    addGrid(b, rows, uvs, 0);

    // greenhouse
    const shape = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 1.7);
    const top = (z) => {
      const yb = deck(z) - 0.02;
      let t = 1;
      if (z > g.zRF) t = (g.zf0 - z) / (g.zf0 - g.zRF);
      else if (z < g.zRR) t = (z - g.zr0) / (g.zRR - g.zr0);
      const roof = g.roof - 0.025 * Math.pow((z - (g.zRF + g.zRR) / 2) / ((g.zRF - g.zRR) / 2 + 0.3), 2);
      return { yb, y: yb + (roof - yb) * shape(t), t: shape(t) };
    };
    const ghZ = zs.filter((z) => z >= g.zr0 - 1e-6 && z <= g.zf0 + 1e-6);
    if (ghZ[0] > g.zr0 + 1e-4) ghZ.unshift(g.zr0);
    if (ghZ[ghZ.length - 1] < g.zf0 - 1e-4) ghZ.push(g.zf0);
    const grows = [], guvs = [];
    const midZ = (g.zRF + g.zRR) / 2;
    for (const z of ghZ) {
      const w = plan(z), gb = w * g.gb, gt = w * g.gt, tp = top(z);
      const hS = Math.max(0.0005, tp.y - tp.yb);
      const slope = (top(z + 0.01).y - top(z - 0.01).y) / 0.02, cosT = 1 / Math.sqrt(1 + slope * slope);
      const crown = 0.04 * tp.t;
      const sideG = (ts) => {
        const h = ts * hS;
        let gg = Math.min(h - 0.05, (hS - h) * cosT - (z > midZ ? g.tpF : g.tpR));
        for (const [pz, ph] of T.pillars) gg = Math.min(gg, Math.abs(z - pz) - ph);
        return gg;
      };
      const topG = (x) => {
        const lat = gt - Math.abs(x);
        if (z > g.zRF) return Math.min(g.zf0 - z - 0.04, z - g.zRF - 0.06, lat - 0.06);
        if (z < g.zRR) return Math.min(z - g.zr0 - 0.04, g.zRR - z - 0.07, lat - 0.08);
        return -Math.min(g.zRF - z, z - g.zRR) - 0.02;
      };
      const half_ = [];
      [0, 0.12, 0.5, 0.88].forEach((ts) => half_.push([gb + (gt - gb) * Math.pow(ts, 1.2), tp.yb + hS * ts, sideG(ts), 0]));
      half_.push([gt, tp.y, Math.min(sideG(1), topG(gt)), 0.5]);
      half_.push([gt * 0.75, tp.y + crown * 0.55, topG(gt * 0.75), 1]);
      half_.push([gt * 0.4, tp.y + crown * 0.9, topG(gt * 0.4), 1]);
      half_.push([0, tp.y + crown, topG(0), 1]);
      const ring = [], ru = [];
      for (const p of half_) { ring.push([p[0] * K, p[1] * K, z * K]); ru.push([p[2], p[3]]); }
      for (let k = half_.length - 2; k >= 0; k--) { const p = half_[k]; ring.push([-p[0] * K, p[1] * K, z * K]); ru.push([p[2], p[3]]); }
      grows.push(ring); guvs.push(ru);
    }
    addGrid(b, grows, guvs, 6);

    // wheels
    const seg = detail >= 1 ? 22 : 12;
    const tw = T.wr * 0.62;
    T.ax.forEach((a) => [1, -1].forEach((sd) => {
      const pw = (a > z0 && a < z1) ? plan(a) : hw * 0.98;
      const xc = sd * (pw - tw / 2 - 0.012);
      const sB = b.v.length / 9;
      wheel(b, xc, T.wr, a, T.wr, tw, sd, seg);
      for (let v = sB; v < b.v.length / 9; v++) { b.v[v * 9] *= K; b.v[v * 9 + 1] *= K; b.v[v * 9 + 2] *= K; }
    }));
    // small parts in metres, scaled after
    const sB = b.v.length / 9;
    const mz = T.mirror, mw = plan(mz);
    [1, -1].forEach((sd) => {
      boxM(b, sd * (mw + 0.08), T.belt + 0.03, mz, 0.08, 0.13, 0.19, 7);
      boxM(b, sd * (mw - 0.0), T.belt + 0.06, mz + 0.03, 0.09, 0.04, 0.06, 7);
      for (const hz of T.handles) boxM(b, sd * (plan(hz) + 0.004), T.belt - 0.15, hz, 0.022, 0.035, 0.16, 9);
    });
    if (!T.box && !T.noFin) boxM(b, 0, g.roof + 0.01, g.zRR + 0.18, 0.06, 0.05, 0.16, 7);            // roof antenna fin
    if (T.lightbar) {
      // emergency light bar across the roof (on the cab for the fire engine)
      const lz = T.box ? (g.zRR + g.zRF) / 2 : (g.zRR + g.zRF) / 2 + 0.1, lw = plan(lz) * g.gt * 1.6;
      boxM(b, 0, g.roof + 0.005, lz, lw, 0.045, 0.3, 13);
      boxM(b, 0, g.roof + 0.05, lz, lw - 0.04, 0.11, 0.24, 10);
    }
    if (T.ladder && T.box) {
      // turntable ladder on the body: two rails with rungs, resting on a bracket over the cab
      const X = T.box, y = X.y1 + 0.18, za = X.z0 + 0.4, zb = T.z1 - 0.9;
      boxM(b, 0, X.y1, za + 0.55, 1.1, 0.2, 1.1, 11);
      [1, -1].forEach(sd => boxM(b, sd * 0.36, y, (za + zb) / 2, 0.06, 0.12, zb - za, 11));
      for (let z = za + 0.2; z < zb - 0.1; z += 0.36) boxM(b, 0, y + 0.03, z, 0.68, 0.035, 0.035, 11);
      boxM(b, 0, X.y1 - 0.02, zb - 0.2, 0.9, 0.22, 0.12, 13);
      [1, -1].forEach(sd => boxM(b, sd * (X.hw + 0.02), X.y1 - 0.45, (X.z0 + X.z1) / 2, 0.03, 0.06, X.z1 - X.z0 - 0.2, 11));  // hand rails
    }
    if (T.rails) [1, -1].forEach((sd) => boxM(b, sd * plan(midZ) * g.gt * 0.8, g.roof + 0.03, midZ - 0.05, 0.04, 0.05, (g.zRF - g.zRR) + 0.4, 4));
    if (T.box) {
      const X = T.box;
      boxM(b, 0, X.y0, (X.z0 + X.z1) / 2, X.hw * 2, X.y1 - X.y0, X.z1 - X.z0, 8);
      boxM(b, 0, 0.55, (X.z0 + 0.1 + T.z0) / 2, 0.9, 0.5, T.z0 - X.z0 - 0.1, 4);
      [1, -1].forEach((sd) => {
        boxM(b, sd * 0.85, 0.45, 0.2, 0.06, 0.12, 1.6, 4);                 // side guard
        boxM(b, sd * 0.62, 0.55, T.z0 + 0.25, 0.32, 0.4, 0.55, 7);         // fuel / battery box
      });
      boxM(b, 0, 0.42, X.z0 + 0.06, X.hw * 1.9, 0.14, 0.1, 4);             // rear underrun bar
    }
    for (let v = sB; v < b.v.length / 9; v++) { b.v[v * 9] *= K; b.v[v * 9 + 1] *= K; b.v[v * 9 + 2] *= K; }
    return b.data();
  };
  MESH.car = () => MESH.vehicle(0, 1);

  // ---------------------------------------------------------------- beach, construction, rail and water craft
  MESH.palm = () => {
    const b = new Builder();
    // curved trunk: stacked tapering rings leaning along +x
    let px = 0, py = 0;
    const segs = 7, H = 1.7;
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs, t1 = (k + 1) / segs;
      const x0 = 0.28 * t0 * t0, x1 = 0.28 * t1 * t1;
      const r0 = 0.065 - 0.025 * t0, r1 = 0.065 - 0.025 * t1;
      const y0 = H * t0, y1 = H * t1;
      for (let s = 0; s < 7; s++) {
        const a0 = s / 7 * Math.PI * 2, a1 = (s + 1) / 7 * Math.PI * 2;
        const P = (x, y, r, a) => [x + Math.cos(a) * r, y, Math.sin(a) * r];
        b.quad(P(x0, y0, r0, a0), P(x0, y0, r0, a1), P(x1, y1, r1, a1), P(x1, y1, r1, a0), LM.v3.norm([Math.cos((a0 + a1) / 2), 0.15, Math.sin((a0 + a1) / 2)]), 2, [[0, t0], [1, t0], [1, t1], [0, t1]]);
      }
      px = x1; py = y1;
    }
    // fronds: arched strips
    const nf = 9;
    for (let f = 0; f < nf; f++) {
      const a = f / nf * Math.PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a);
      const len = 0.75 + 0.15 * Math.sin(f * 2.3), droop = 0.55 + 0.2 * Math.cos(f * 1.7);
      const pts = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([px + ca * len * t, py + 0.12 * Math.sin(t * Math.PI) - droop * t * t, sa * len * t, 0.11 * Math.sin(Math.min(1, t * 1.3) * Math.PI) + 0.02]); }
      for (let k = 0; k < 6; k++) {
        const A = pts[k], B = pts[k + 1];
        const P = (p, s) => [p[0] - sa * p[3] * s, p[1], p[2] + ca * p[3] * s];
        b.quad(P(A, -1), P(A, 1), P(B, 1), P(B, -1), [0, 1, 0], 0, [[0, 0.9], [1, 0.9], [1, 0.95], [0, 0.95]]);
      }
    }
    // coconuts
    b.blob(px + 0.03, py - 0.05, 0.03, 0.05, 0.05, 0.05, 2, 5, 4, 6);
    return b.data();
  };
  MESH.umbrella = () => {
    const b = new Builder();
    b.cylinder(0, 0, 0, 0.012, 0.62, 5, 2, null);
    const seg = 12, R = 0.36;
    for (let s = 0; s < seg; s++) {
      const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
      b.tri([0, 0.68, 0], [Math.cos(a1) * R, 0.56, Math.sin(a1) * R], [Math.cos(a0) * R, 0.56, Math.sin(a0) * R], [0, 1, 0], 1);
    }
    // towel / lounger under it
    b.box(0.32, 0, 0.05, 0.2, 0.01, 0.42, 0, 0);
    return b.data();
  };
  MESH.crane = () => {
    // jib assembly that sits on top of a mast; origin is the slewing ring
    const b = new Builder();
    b.box(0, 0, 0, 0.14, 0.14, 0.14, 3, 3);              // slewing ring
    b.box(0, 0.12, 0.08, 0.12, 0.1, 0.1, 0, 0);           // cab
    b.box(0, 0.16, 1.05, 0.1, 0.1, 2.3, 1, 1);            // jib (lattice)
    b.box(0, 0.16, -0.55, 0.12, 0.08, 0.9, 1, 1);         // counter jib
    b.box(0, 0.08, -0.85, 0.18, 0.12, 0.25, 3, 3);        // counterweight
    b.box(0, 0.26, 0, 0.05, 0.32, 0.05, 1, 1);            // apex
    b.box(0, -0.6, 1.6, 0.008, 0.76, 0.008, 3, 3);        // hoist cable
    b.box(0, -0.66, 1.6, 0.06, 0.06, 0.06, 3, 3);         // hook block
    return b.data();
  };
  MESH.pole = () => {
    // catenary mast with cantilever arm over the track (+x)
    const b = new Builder();
    b.box(0, 0, 0, 0.05, 1.05, 0.05, 0, 0);
    b.box(0.32, 0.95, 0, 0.64, 0.025, 0.025, 0, 0);
    b.box(0.66, 0.82, 0, 0.015, 0.14, 0.015, 0, 0);
    return b.data();
  };
  MESH.boat0 = () => {
    // sailboat, bow at +z
    const b = new Builder();
    const hull = [[-0.22, 0.0], [-0.2, 0.09], [0.12, 0.12], [0.22, 0.0]];
    b.loft && 0;
    for (let k = 0; k < 8; k++) {
      const z0 = -0.42 + k * 0.1, z1 = z0 + 0.1;
      const w = (z) => 0.14 * Math.sqrt(Math.max(0, 1 - Math.pow((z + 0.02) / 0.46, 4))) * (z > 0.15 ? 1 - (z - 0.15) / 0.36 * 0.9 : 1);
      const d = (z) => 0.08 + 0.03 * (z > 0 ? z : 0);
      const w0 = w(z0), w1 = w(z1);
      // sides
      b.quad([w0, 0.1, z0], [w1, 0.1, z1], [w1 * 0.35, -d(z1), z1], [w0 * 0.35, -d(z0), z0], [1, -0.3, 0], 0);
      b.quad([-w0 * 0.35, -d(z0), z0], [-w1 * 0.35, -d(z1), z1], [-w1, 0.1, z1], [-w0, 0.1, z0], [-1, -0.3, 0], 0);
      // deck
      b.quad([-w0, 0.1, z0], [-w1, 0.1, z1], [w1, 0.1, z1], [w0, 0.1, z0], [0, 1, 0], 1);
    }
    b.box(0, 0.1, -0.1, 0.13, 0.07, 0.22, 2, 2);          // cabin
    b.cylinder(0, 0.1, 0.05, 0.008, 1.0, 5, 3, null);     // mast
    // sails (double sided)
    const sail = (p0, p1, p2) => { b.tri(p0, p1, p2, [1, 0, 0], 4); b.tri(p0, p2, p1, [-1, 0, 0], 4); };
    sail([0, 0.16, 0.04], [0, 1.08, 0.04], [0, 0.18, -0.36]);
    sail([0, 0.14, 0.07], [0, 0.95, 0.07], [0, 0.12, 0.4]);
    return b.data();
  };
  MESH.boat1 = () => {
    // motor launch, bow at +z
    const b = new Builder();
    for (let k = 0; k < 8; k++) {
      const z0 = -0.36 + k * 0.09, z1 = z0 + 0.09;
      const w = (z) => 0.13 * (z > 0.1 ? 1 - Math.pow((z - 0.1) / 0.26, 1.6) * 0.92 : 1);
      const w0 = w(z0), w1 = w(z1);
      b.quad([w0, 0.09, z0], [w1, 0.09, z1], [w1 * 0.4, -0.06, z1], [w0 * 0.4, -0.06, z0], [1, -0.4, 0], 0);
      b.quad([-w0 * 0.4, -0.06, z0], [-w1 * 0.4, -0.06, z1], [-w1, 0.09, z1], [-w0, 0.09, z0], [-1, -0.4, 0], 0);
      b.quad([-w0, 0.09, z0], [-w1, 0.09, z1], [w1, 0.09, z1], [w0, 0.09, z0], [0, 1, 0], 1);
    }
    b.quad([-0.13, -0.06, -0.36], [0.13, -0.06, -0.36], [0.13, 0.09, -0.36], [-0.13, 0.09, -0.36], [0, 0, -1], 0);
    b.box(0, 0.09, -0.02, 0.18, 0.12, 0.24, 2, 2);         // cabin
    b.box(0, 0.21, -0.06, 0.2, 0.015, 0.2, 0, 0);          // roof
    return b.data();
  };
  // train cars, length along z (units). cab car has a sloped nose at +z
  function trainBody(cab) {
    const b = new Builder();
    const L = 1.5, W = 0.29, H = 0.36, y0 = 0.1;
    const zb = -L / 2, zf = L / 2 - (cab ? 0.28 : 0);
    b.box(0, y0, (zb + zf) / 2, W, H, zf - zb, 0, 0);       // body
    // rounded roof
    const rs = 6;
    for (let s = 0; s < rs; s++) {
      const a0 = s / rs * Math.PI, a1 = (s + 1) / rs * Math.PI;
      const P = (a, z) => [Math.cos(a) * W / 2, y0 + H + Math.sin(a) * 0.045, z];
      b.quad(P(a1, zb), P(a0, zb), P(a0, zf), P(a1, zf), LM.v3.norm([Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2) * 2, 0]), 5);
    }
    if (cab) {
      // nose: slanted windscreen and rounded lower front
      const z2 = L / 2;
      b.quad([W / 2, y0, zf], [W / 2, y0, z2 - 0.02], [W / 2, y0 + H * 0.55, z2], [W / 2, y0 + H, zf], [1, 0, 0], 0);
      b.quad([-W / 2, y0, z2 - 0.02], [-W / 2, y0, zf], [-W / 2, y0 + H, zf], [-W / 2, y0 + H * 0.55, z2], [-1, 0, 0], 0);
      b.quad([-W / 2, y0 + H * 0.55, z2], [W / 2, y0 + H * 0.55, z2], [W / 2, y0 + H, zf], [-W / 2, y0 + H, zf], LM.v3.norm([0, 0.45, 0.8]), 6);
      b.quad([-W / 2, y0, z2 - 0.02], [W / 2, y0, z2 - 0.02], [W / 2, y0 + H * 0.55, z2], [-W / 2, y0 + H * 0.55, z2], [0, 0.1, 1], 7);
      b.quad([-W / 2, y0 + H, zf], [W / 2, y0 + H, zf], [W / 2, y0 + H + 0.045, zf - 0.02], [-W / 2, y0 + H + 0.045, zf - 0.02], [0, 0.5, 0.8], 5);
      b.box(0, y0 + H + 0.04, -0.2, 0.1, 0.03, 0.4, 4, 4);   // pantograph base
      b.box(0, y0 + H + 0.12, -0.2, 0.18, 0.012, 0.02, 4, 4); // pantograph head
    }
    // bogies and skirts
    [-L / 2 + 0.28, L / 2 - 0.3].forEach((z) => b.box(0, 0.0, z, 0.24, 0.1, 0.32, 4, 4));
    b.box(0, 0.06, 0, W * 0.9, 0.05, L - 0.3, 4, 4);
    return b.data();
  }
  // pedestrian, ~1.75 m tall at CAR_K scale. mats: 0 torso, 1/2 legs, 3/4 arms, 5 head, 6 hair, 7 shoes
  MESH.person = () => {
    const b = new Builder();
    b.box(-0.021, 0.012, 0, 0.026, 0.132, 0.03, 1, 1);
    b.box(0.021, 0.012, 0, 0.026, 0.132, 0.03, 2, 2);
    b.box(-0.021, 0.0, 0.006, 0.028, 0.014, 0.042, 7, 7);
    b.box(0.021, 0.0, 0.006, 0.028, 0.014, 0.042, 7, 7);
    b.box(0, 0.138, 0, 0.076, 0.112, 0.044, 0, 0);
    b.box(0, 0.244, 0, 0.022, 0.016, 0.022, 5, 5);
    b.box(-0.049, 0.155, 0, 0.019, 0.098, 0.022, 3, 3);
    b.box(0.049, 0.155, 0, 0.019, 0.098, 0.022, 4, 4);
    b.blob(0, 0.278, 0.002, 0.021, 0.026, 0.023, 5, 3, 5, 7);
    b.blob(0, 0.29, -0.004, 0.022, 0.017, 0.023, 6, 9, 4, 7);
    b.box(0, 0.228, -0.016, 0.046, 0.066, 0.022, 8, 8);           // long hair (women)
    // skirt: a short flared tube from the waist
    const sk = 10, y0 = 0.078, y1 = 0.15;
    for (let k = 0; k < sk; k++) {
      const a0 = k / sk * 6.2832, a1 = (k + 1) / sk * 6.2832;
      const p = (a, r, y, rz) => [Math.cos(a) * r, y, Math.sin(a) * rz];
      const am = (a0 + a1) / 2, n = [Math.cos(am), 0.3, Math.sin(am)];
      b.quad(p(a1, 0.06, y0, 0.04), p(a0, 0.06, y0, 0.04), p(a0, 0.043, y1, 0.026), p(a1, 0.043, y1, 0.026), n, 9);
    }
    // umbrella (only shown in the rain): shaft from the hand, eight-panel canopy
    b.box(0.052, 0.2, 0.02, 0.006, 0.16, 0.006, 10, 10);
    const ux = 0.04, uy = 0.36, uz = 0.01, ur = 0.095;
    for (let k = 0; k < 8; k++) {
      const a0 = k / 8 * 6.2832, a1 = (k + 1) / 8 * 6.2832;
      const P = (a, r, y) => [ux + Math.cos(a) * r, y, uz + Math.sin(a) * r];
      const am = (a0 + a1) / 2;
      b.tri(P(a1, ur, uy - 0.03), P(a0, ur, uy - 0.03), [ux, uy + 0.012, uz], [Math.cos(am) * 0.4, 1, Math.sin(am) * 0.4], 11);
      b.tri(P(a0, ur, uy - 0.03), P(a1, ur, uy - 0.03), [ux, uy + 0.008, uz], [0, -1, 0], 11);
    }
    return b.data();
  };
  // traffic signal: pole, mast arm, a three-lamp head facing +z, and a walk signal facing -x
  MESH.signal = () => {
    const b = new Builder();
    b.box(0, 0, 0, 0.03, 0.95, 0.03, 0, 0);
    b.box(-0.27, 0.9, 0, 0.54, 0.024, 0.024, 0, 0);
    b.box(-0.5, 0.76, 0, 0.06, 0.17, 0.05, 1, 1);
    b.box(-0.5, 0.93, 0.012, 0.07, 0.012, 0.03, 1, 1);
    [[0.885, 2], [0.825, 3], [0.765, 4]].forEach(([y, mm]) => b.box(-0.5, y, 0.027, 0.038, 0.04, 0.006, mm, mm));
    b.box(-0.036, 0.34, 0, 0.04, 0.11, 0.05, 5, 5);
    b.box(-0.058, 0.4, 0, 0.006, 0.04, 0.034, 6, 6);
    b.box(-0.058, 0.35, 0, 0.006, 0.04, 0.034, 7, 7);
    return b.data();
  };
  MESH.trainCab = () => trainBody(true);
  MESH.trainCoach = () => trainBody(false);
  MESH.lamp = () => {
    const b = new Builder();
    b.cylinder(0, 0, 0, 0.035, 2.3, 6, 0, 0, 0.025);
    b.box(0.25, 2.27, 0, 0.5, 0.04, 0.05, 0, 0);
    b.box(0.5, 2.2, 0, 0.18, 0.06, 0.12, 0, 0, { faces: {} });
    b.box(0.5, 2.17, 0, 0.14, 0.03, 0.09, 2, 2);
    return b.data();
  };
  MESH.panel = () => {
    const b = new Builder();
    b.box(-0.35, 0, 0, 0.03, 0.22, 0.03, 0); b.box(0.35, 0, 0, 0.03, 0.22, 0.03, 0);
    // tilted slab (rotate around x by 25deg)
    const a = 25 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const P = (x, y, z) => [x, 0.25 + y * c - z * s, y * s + z * c];
    const nt = [0, c, s];
    b.quad(P(-0.48, 0.02, 0.42), P(0.48, 0.02, 0.42), P(0.48, 0.02, -0.42), P(-0.48, 0.02, -0.42), nt, 1);
    b.quad(P(-0.48, 0, -0.42), P(0.48, 0, -0.42), P(0.48, 0, 0.42), P(-0.48, 0, 0.42), [0, -c, -s], 0);
    return b.data();
  };
  MESH.quad = () => {
    const b = new Builder();
    b.quad([-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], [-0.5, 0, -0.5], [0, 1, 0], 0);
    return b.data();
  };
  MESH.billboard = () => {
    const b = new Builder();
    b.quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], [0, 0, 1], 0);
    return b.data();
  };
  MESH.water = () => {
    const b = new Builder(), S = 2400;
    b.quad([-S, 0, S], [S, 0, S], [S, 0, -S], [-S, 0, -S], [0, 1, 0], 0);
    return b.data();
  };

  // ---------------------------------------------------------------- helpers for the new set pieces
  // square-section beam between two points
  function beam(b, p0, p1, w, m, uv) {
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(d[0], d[1], d[2]) || 1;
    const f = [d[0] / L, d[1] / L, d[2] / L];
    const up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let r = [f[1] * up[2] - f[2] * up[1], f[2] * up[0] - f[0] * up[2], f[0] * up[1] - f[1] * up[0]];
    const rl = Math.hypot(r[0], r[1], r[2]); r = [r[0] / rl, r[1] / rl, r[2] / rl];
    const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    const h = w / 2, cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const P = (p, k) => [p[0] + (r[0] * cs[k][0] + u[0] * cs[k][1]) * h, p[1] + (r[1] * cs[k][0] + u[1] * cs[k][1]) * h, p[2] + (r[2] * cs[k][0] + u[2] * cs[k][1]) * h];
    const nrm = [[-u[0], -u[1], -u[2]], [r[0], r[1], r[2]], [u[0], u[1], u[2]], [-r[0], -r[1], -r[2]]];
    const U = uv || [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; b.quadN(P(p0, k), P(p0, k2), P(p1, k2), P(p1, k), nrm[k], m, U); }
  }
  // tube along z: rings at zs with radius rs (and vertical squash), centred at height cy
  function tube(b, zs, rs, seg, m, cy, sq, cx) {
    sq = sq || 1; cx = cx || 0;
    for (let k = 0; k < zs.length - 1; k++) for (let s = 0; s < seg; s++) {
      const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
      const p = (a, z, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * sq, z];
      const n0 = [Math.cos(a0), Math.sin(a0) / sq, 0], n1 = [Math.cos(a1), Math.sin(a1) / sq, 0];
      const i0 = b.vert(p(a0, zs[k], rs[k]), n0, 0, 0, m), i1 = b.vert(p(a1, zs[k], rs[k]), n1, 1, 0, m);
      const i2 = b.vert(p(a1, zs[k + 1], rs[k + 1]), n1, 1, 1, m), i3 = b.vert(p(a0, zs[k + 1], rs[k + 1]), n0, 0, 1, m);
      b.i.push(i0, i1, i2, i0, i2, i3);
    }
  }
  // flat polygon (x,z points, counter-clockwise from above) extruded from y0 to y1
  function slab(b, pts, y0, y1, m) {
    const n = pts.length;
    for (let k = 1; k < n - 1; k++) {
      b.triN([pts[0][0], y1, pts[0][1]], [pts[k + 1][0], y1, pts[k + 1][1]], [pts[k][0], y1, pts[k][1]], [0, 1, 0], m);
      b.triN([pts[0][0], y0, pts[0][1]], [pts[k][0], y0, pts[k][1]], [pts[k + 1][0], y0, pts[k + 1][1]], [0, -1, 0], m);
    }
    for (let k = 0; k < n; k++) {
      const a = pts[k], c = pts[(k + 1) % n], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
      b.quadN([a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], [dz / l, 0, -dx / l], m);
    }
  }
  // airliner, nose at +z, wheels at y = 0. Materials: 0 body, 2 tail, 3 metal
  MESH.plane = () => {
    const b = new Builder(), cy = 0.34;
    tube(b, [-1.12, -0.95, -0.7, 0.7, 0.95, 1.08, 1.13], [0.02, 0.1, 0.16, 0.16, 0.14, 0.08, 0.0], 12, 0, cy, 1.05);
    // wings, slightly swept, low on the body
    const wing = (sg) => slab(b, sg > 0 ? [[0.12, 0.28], [1.12, -0.18], [1.12, -0.32], [0.12, -0.12]] : [[-0.12, -0.12], [-1.12, -0.32], [-1.12, -0.18], [-0.12, 0.28]], cy - 0.1, cy - 0.07, 0);
    wing(1); wing(-1);
    // tailplane and fin
    slab(b, [[0.05, -0.82], [0.48, -1.06], [0.48, -1.12], [0.05, -1.02]], cy + 0.02, cy + 0.04, 0);
    slab(b, [[-0.05, -1.02], [-0.48, -1.12], [-0.48, -1.06], [-0.05, -0.82]], cy + 0.02, cy + 0.04, 0);
    for (const sx of [-1, 1]) b.quadN([0, cy + 0.12, -0.78], [0, cy + 0.12, -1.1], [0, cy + 0.62, -1.18], [0, cy + 0.62, -1.02], [sx, 0, 0], 2);
    // engines under the wings
    for (const x of [-0.5, 0.5]) tube(b, [-0.12, -0.08, 0.22, 0.26], [0.06, 0.085, 0.085, 0.07], 10, 3, cy - 0.17, 1, x);
    // gear
    for (const [x, z] of [[0, 0.8], [-0.16, -0.05], [0.16, -0.05]]) { b.box(x, 0, z, 0.05, cy - 0.12, 0.05, 3, 3); b.box(x, 0, z, 0.07, 0.07, 0.09, 3, 3); }
    return b.data();
  };
  // helicopter, nose at +z, skids at y = 0. Materials: 2 body (instance colour), 3 metal, 4 canopy glass, 5 navigation lights
  MESH.heli = () => {
    const b = new Builder(), cy = 0.3;
    tube(b, [-0.2, -0.12, 0.08, 0.28], [0.06, 0.17, 0.2, 0.19], 12, 2, cy, 0.95);
    tube(b, [0.28, 0.42, 0.55, 0.62], [0.19, 0.16, 0.1, 0.02], 12, 4, cy + 0.01, 0.95);
    tube(b, [-0.18, -0.55, -0.92], [0.07, 0.045, 0.03], 8, 2, cy + 0.06, 1);
    for (const sx of [-1, 1]) b.quadN([0, cy + 0.05, -0.8], [0, cy + 0.05, -0.97], [0, cy + 0.3, -1.0], [0, cy + 0.26, -0.9], [sx, 0, 0], 2);
    slab(b, [[-0.16, -0.78], [0.16, -0.78], [0.16, -0.84], [-0.16, -0.84]], cy + 0.05, cy + 0.07, 2);
    b.box(0.03, cy + 0.08, -0.95, 0.02, 0.2, 0.05, 3, 3);
    for (const sx of [-0.17, 0.17]) {
      b.box(sx, 0.0, 0.02, 0.025, 0.025, 0.72, 3, 3);
      for (const z of [-0.12, 0.18]) b.box(sx * 0.8, 0.02, z, 0.02, cy - 0.12, 0.02, 3, 3);
    }
    b.box(0, cy + 0.18, 0.02, 0.06, 0.12, 0.06, 3, 3);
    b.box(0, cy + 0.17, 0.12, 0.26, 0.06, 0.24, 2, 2);
    for (const [x, z] of [[-0.19, 0.05], [0.19, 0.05], [0, -0.98]]) b.box(x, cy + 0.02, z, 0.03, 0.03, 0.03, 5, 5);
    return b.data();
  };
  // container ship, bow at +z, waterline at y = 0. Materials: 0 hull, 1 containers, 2 bridge, 3 deck
  MESH.ship = () => {
    const b = new Builder();
    const half = (z) => 0.3 * (z > 1.1 ? Math.max(0.05, 1 - Math.pow((z - 1.1) / 0.72, 1.7)) : z < -1.6 ? 0.9 : 1);
    const zs = []; for (let z = -1.8; z <= 1.81; z += 0.15) zs.push(Math.min(1.8, z));
    for (let k = 0; k < zs.length - 1; k++) {
      const z0 = zs[k], z1 = zs[k + 1], w0 = half(z0), w1 = half(z1);
      for (const sx of [-1, 1]) {
        const q = sx > 0 ? (A, B, C, D) => b.quadN(A, B, C, D, [1, -0.1, 0], 0) : (A, B, C, D) => b.quadN(D, C, B, A, [-1, -0.1, 0], 0);
        q([sx * w0, -0.22, z0], [sx * w1, -0.22, z1], [sx * w1 * 1.02, 0.26, z1], [sx * w0 * 1.02, 0.26, z0]);
      }
      b.quadN([-w0, 0.26, z0], [-w1, 0.26, z1], [w1, 0.26, z1], [w0, 0.26, z0], [0, 1, 0], 3);
    }
    b.quadN([-0.27, -0.22, -1.8], [0.27, -0.22, -1.8], [0.28, 0.26, -1.8], [-0.28, 0.26, -1.8], [0, 0, -1], 0);
    // container stacks, three wide, one to three high
    const rnd = LM.rng(71);
    for (let z = -0.95; z < 1.05; z += 0.42) for (let x = -1; x <= 1; x++) {
      const h = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < h; k++) b.box(x * 0.17, 0.26 + k * 0.13, z, 0.16, 0.125, 0.4, 1, 1);
    }
    // bridge house at the stern, funnel behind it
    b.box(0, 0.26, -1.45, 0.52, 0.52, 0.3, 2, 2);
    b.box(0, 0.78, -1.42, 0.62, 0.05, 0.24, 2, 2);
    b.box(0, 0.26, -1.68, 0.16, 0.66, 0.14, 3, 3);
    return b.data();
  };
  // observation wheel in the x-y plane, hub at the origin, axle along z. Rim lights are material 1
  MESH.ferris = () => {
    const b = new Builder(), R = 1, S = 16;
    for (const z of [-0.09, 0.09]) for (let k = 0; k < S; k++) {
      const a0 = k / S * Math.PI * 2, a1 = (k + 1) / S * Math.PI * 2;
      beam(b, [Math.cos(a0) * R, Math.sin(a0) * R, z], [Math.cos(a1) * R, Math.sin(a1) * R, z], 0.035, 1);
      beam(b, [Math.cos(a0) * R * 0.55, Math.sin(a0) * R * 0.55, z], [Math.cos(a1) * R * 0.55, Math.sin(a1) * R * 0.55, z], 0.02, 0);
      beam(b, [0, 0, z * 0.6], [Math.cos(a0) * R, Math.sin(a0) * R, z], 0.016, 0);
    }
    for (let k = 0; k < S; k++) { const a = k / S * Math.PI * 2; beam(b, [Math.cos(a) * R, Math.sin(a) * R, -0.1], [Math.cos(a) * R, Math.sin(a) * R, 0.1], 0.025, 0); }
    beam(b, [0, 0, -0.16], [0, 0, 0.16], 0.09, 0);
    return b.data();
  };
  // its cabins: every vertex carries its hanging point in uv so the shader keeps cabins upright
  MESH.ferrisCar = () => {
    const b = new Builder(), R = 1, S = 16;
    for (let k = 0; k < S; k++) {
      const a = k / S * Math.PI * 2, cx = Math.cos(a) * R, cy = Math.sin(a) * R;
      const B = new Builder();
      B.box(cx, cy - 0.21, 0, 0.13, 0.16, 0.12, 5, 5, { bottom: true });
      B.box(cx, cy - 0.05, 0, 0.15, 0.025, 0.14, 5, 5);
      beam(B, [cx, cy - 0.05, 0], [cx, cy, 0], 0.012, 5);
      const base = b.v.length / 9;
      for (let j = 0; j < B.v.length; j += 9) { b.v.push(B.v[j], B.v[j + 1], B.v[j + 2], B.v[j + 3], B.v[j + 4], B.v[j + 5], cx, cy, 5); }
      for (const ix of B.i) b.i.push(base + ix);
    }
    return b.data();
  };
  // stadium stands: stepped rings rising outward, unit radius, height 1. Material 4 seats, 0 concrete
  MESH.bowl = () => {
    const b = new Builder(), seg = 40, steps = 9;
    for (let k = 0; k < steps; k++) {
      const r0 = 0.6 + k * 0.4 / steps, r1 = 0.6 + (k + 1) * 0.4 / steps, y0 = 0.08 + k * 0.92 / steps, y1 = 0.08 + (k + 1) * 0.92 / steps;
      for (let s = 0; s < seg; s++) {
        const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        // riser faces the pitch, tread faces up
        b.quadN([c1 * r0, y0, s1 * r0], [c0 * r0, y0, s0 * r0], [c0 * r0, y1, s0 * r0], [c1 * r0, y1, s1 * r0], [-(c0 + c1) / 2, 0, -(s0 + s1) / 2], 0);
        b.quadN([c1 * r0, y1, s1 * r0], [c0 * r0, y1, s0 * r0], [c0 * r1, y1, s0 * r1], [c1 * r1, y1, s1 * r1], [0, 1, 0], 4, [[s / seg, k], [s / seg, k], [s / seg, k], [s / seg, k]]);
      }
    }
    // outer wall with a lip on top
    for (let s = 0; s < seg; s++) {
      const a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const n = [(c0 + c1) / 2, 0, (s0 + s1) / 2];
      b.quadN([c0, 0, s0], [c1, 0, s1], [c1, 1.06, s1], [c0, 1.06, s0], n, 0);
      b.quadN([c0, 1.06, s0], [c1, 1.06, s1], [c1 * 0.97, 1.06, s1 * 0.97], [c0 * 0.97, 1.06, s0 * 0.97], [0, 1, 0], 0);
      b.quadN([c0 * 0.97, 1.06, s0 * 0.97], [c1 * 0.97, 1.06, s1 * 0.97], [c1 * 0.97, 1.0, s1 * 0.97], [c0 * 0.97, 1.0, s0 * 0.97], [-n[0], 0, -n[2]], 0);
    }
    return b.data();
  };
  // tornado funnel, unit height, narrow at the ground
  MESH.funnel = () => {
    const b = new Builder(), seg = 18, rings = 14;
    const rad = (t) => 0.05 + 0.55 * Math.pow(t, 1.7) + 0.04 * Math.sin(t * 19.0);
    for (let k = 0; k < rings; k++) for (let s = 0; s < seg; s++) {
      const t0 = k / rings, t1 = (k + 1) / rings, a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
      const P = (a, t) => [Math.cos(a) * rad(t), t, Math.sin(a) * rad(t)];
      b.quadN(P(a1, t0), P(a0, t0), P(a0, t1), P(a1, t1), [(Math.cos(a0) + Math.cos(a1)) / 2, 0.2, (Math.sin(a0) + Math.sin(a1)) / 2], 0, [[s / seg, t0], [s / seg, t0], [s / seg, t1], [s / seg, t1]]);
    }
    return b.data();
  };
  // half dome, unit radius and height
  MESH.dome = () => {
    const b = new Builder(), seg = 20, rings = 6;
    for (let k = 0; k < rings; k++) for (let s = 0; s < seg; s++) {
      const t0 = k / rings * Math.PI / 2, t1 = (k + 1) / rings * Math.PI / 2, a0 = s / seg * Math.PI * 2, a1 = (s + 1) / seg * Math.PI * 2;
      const P = (a, t) => [Math.cos(a) * Math.cos(t) * 0.5, Math.sin(t), Math.sin(a) * Math.cos(t) * 0.5];
      const n = [Math.cos((a0 + a1) / 2) * Math.cos((t0 + t1) / 2), Math.sin((t0 + t1) / 2), Math.sin((a0 + a1) / 2) * Math.cos((t0 + t1) / 2)];
      b.quadN(P(a0, t0), P(a1, t0), P(a1, t1), P(a0, t1), n, 0);
    }
    return b.data();
  };
  // A-frame stand for the observation wheel: legs from the ground to a hub at y = 1, at z = +-0.3
  MESH.ferrisStand = () => {
    const b = new Builder();
    for (const z of [-0.3, 0.3]) {
      beam(b, [-0.62, 0, z], [0, 1, z * 0.55], 0.05, 0);
      beam(b, [0.62, 0, z], [0, 1, z * 0.55], 0.05, 0);
      beam(b, [-0.36, 0.42, z * 0.8], [0.36, 0.42, z * 0.8], 0.03, 0);
    }
    beam(b, [-0.62, 0.02, -0.3], [-0.62, 0.02, 0.3], 0.04, 0);
    beam(b, [0.62, 0.02, -0.3], [0.62, 0.02, 0.3], 0.04, 0);
    return b.data();
  };
  LM.MESH = MESH;
  LM.Builder = Builder;
})(window.LM);
