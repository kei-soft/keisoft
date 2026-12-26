// Lumenmere — procedural island terrain (heightfield, tile classes, mesh)
'use strict';
(function (LM) {
  const N = 80, TILE = 2, WATER_Y = -0.35, RES = 2, MARGIN = 22;
  LM.N = N; LM.TILE = TILE; LM.WATER_Y = WATER_Y;
  LM.T_LAND = 0; LM.T_WATER = 1; LM.T_HILL = 2; LM.T_SHORE = 3;

  function makeWorld(seed) {
    const rnd = LM.rng(seed * 7919 + 13);
    const lakes = [];
    const nl = 1 + Math.floor(rnd() * 2);
    for (let i = 0; i < nl; i++) lakes.push({ x: N * (0.2 + rnd() * 0.35), z: N * (0.2 + rnd() * 0.6), r: 4 + rnd() * 5 });
    const rPhase = rnd() * 10, rBase = 0.6 + rnd() * 0.2, rAmp = 0.1 + rnd() * 0.08;
    const riverOn = rnd() < 0.85;

    // g: continuous "landness" field in tile coordinates
    function g(tx, tz) {
      const base = LM.fbm(tx * 0.045 + 100, tz * 0.045 + 100, seed, 5);
      let v = 0.27 + (base - 0.5) * 1.7;
      const nx = tx / N - 0.5, nz = tz / N - 0.5;
      const qx = Math.max(Math.abs(nx) - 0.41, 0), qz = Math.max(Math.abs(nz) - 0.41, 0);
      const out = Math.hypot(qx, qz) * N;
      v -= out * 0.045 + LM.fbm(tx * 0.1, tz * 0.1, seed + 3, 3) * out * 0.02;
      if (riverOn) {
        const rx = N * (rBase + rAmp * Math.sin(tz * 0.055 + rPhase) + 0.05 * Math.sin(tz * 0.14 + rPhase * 2));
        const dr = Math.abs(tx - rx);
        v -= LM.smooth(3.0, 0.9, dr) * 0.75;
      }
      for (const l of lakes) {
        const d = Math.hypot(tx - l.x, tz - l.z) + (LM.noise2(tx * 0.3, tz * 0.3, seed + 9) - 0.5) * 3;
        v -= LM.smooth(l.r, l.r * 0.35, d) * 0.75;
      }
      return v;
    }
    function hOf(gv) {
      if (gv < 0) return -2.6 * LM.smooth(0, -0.2, gv);
      if (gv < 0.46) return 0;
      const t = LM.smooth(0.46, 1.05, gv);
      return 12 * Math.pow(t, 1.25);
    }
    const height = (tx, tz) => hOf(g(tx, tz));

    // vertex grid
    const VW = (N + MARGIN * 2) * RES + 1;
    const hv = new Float32Array(VW * VW);
    for (let j = 0; j < VW; j++) for (let i = 0; i < VW; i++) {
      const tx = i / RES - MARGIN, tz = j / RES - MARGIN;
      hv[j * VW + i] = height(tx, tz);
    }
    const hAtV = (i, j) => hv[LM.clamp(j, 0, VW - 1) * VW + LM.clamp(i, 0, VW - 1)];
    // ground height at world x,z (bilinear on vertex grid)
    function ground(x, z) {
      const fx = (x / TILE + N / 2 + MARGIN) * RES, fz = (z / TILE + N / 2 + MARGIN) * RES;
      const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
      return LM.lerp(LM.lerp(hAtV(i, j), hAtV(i + 1, j), u), LM.lerp(hAtV(i, j + 1), hAtV(i + 1, j + 1), u), v);
    }

    // tile classes
    const type = new Uint8Array(N * N);
    const classify = (x, z) => {
      let mn = 1e9, mx = -1e9;
      for (let b = 0; b <= RES; b++) for (let a = 0; a <= RES; a++) {
        const h = hAtV((x + MARGIN) * RES + a, (z + MARGIN) * RES + b);
        mn = Math.min(mn, h); mx = Math.max(mx, h);
      }
      const c = hAtV((x + MARGIN) * RES + 1, (z + MARGIN) * RES + 1);
      if (mx < 0.03 && mn > -0.03) return LM.T_LAND;
      if (c < WATER_Y - 0.15) return LM.T_WATER;
      if (mx < 0.06 && mn > -3) return LM.T_SHORE;
      return LM.T_HILL;
    };
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      let mn = 1e9, mx = -1e9;
      for (let b = 0; b <= RES; b++) for (let a = 0; a <= RES; a++) {
        const h = hAtV((x + MARGIN) * RES + a, (z + MARGIN) * RES + b);
        mn = Math.min(mn, h); mx = Math.max(mx, h);
      }
      const c = hAtV((x + MARGIN) * RES + 1, (z + MARGIN) * RES + 1);
      let t;
      if (mx < 0.03 && mn > -0.03) t = LM.T_LAND;
      else if (c < WATER_Y - 0.15) t = LM.T_WATER;
      else if (mx < 0.06 && mn > -3) t = LM.T_SHORE;
      else t = LM.T_HILL;
      type[z * N + x] = t;
    }
    // distance to water (tiles, capped)
    const waterDist = new Uint8Array(N * N).fill(255);
    const q = [];
    for (let i = 0; i < N * N; i++) if (type[i] === LM.T_WATER) { waterDist[i] = 0; q.push(i); }
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % N, z = (i / N) | 0, d = waterDist[i];
      if (d >= 12) continue;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) return;
        const j = nz * N + nx;
        if (waterDist[j] > d + 1) { waterDist[j] = d + 1; q.push(j); }
      });
    }
    // natural forest
    const trees = new Uint8Array(N * N);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const i = z * N + x, t = type[i];
      if (t === LM.T_WATER) continue;
      const f = LM.fbm(x * 0.09 + 40, z * 0.09 + 40, seed + 5, 4) + (t === LM.T_HILL ? 0.12 : 0);
      if (f > 0.56) trees[i] = Math.min(3, 1 + Math.floor((f - 0.56) * 18));
      else if (LM.hash2(x, z, seed) < 0.03) trees[i] = 1;
    }

    // mesh
    const verts = new Float32Array(VW * VW * 9);
    const fillVerts = (j0, j1, i0, i1) => {
    for (let j = Math.max(0, j0); j < Math.min(VW, j1); j++) for (let i = Math.max(0, i0); i < Math.min(VW, i1); i++) {
      const k = (j * VW + i) * 9;
      const x = (i / RES - MARGIN - N / 2) * TILE, z = (j / RES - MARGIN - N / 2) * TILE;
      const hx = hAtV(i + 1, j) - hAtV(i - 1, j), hz = hAtV(i, j + 1) - hAtV(i, j - 1);
      const n = LM.v3.norm([-hx, 2 * TILE / RES, -hz]);
      verts[k] = x; verts[k + 1] = hv[j * VW + i]; verts[k + 2] = z;
      verts[k + 3] = n[0]; verts[k + 4] = n[1]; verts[k + 5] = n[2];
      verts[k + 6] = i / RES; verts[k + 7] = j / RES; verts[k + 8] = 0;
    }
    };
    fillVerts(0, VW, 0, VW);
    // terrain editing: cut a tile down to the flat building level (hills) or fill it up to it (beach sand)
    const tileRange = (x, z) => [(x + MARGIN) * RES, (z + MARGIN) * RES];
    function tileRelief(x, z) {
      const [i0, j0] = tileRange(x, z);
      let s = 0;
      for (let b = 0; b <= RES; b++) for (let a = 0; a <= RES; a++) s += Math.abs(hAtV(i0 + a, j0 + b));
      return s / ((RES + 1) * (RES + 1));
    }
    function flattenTile(x, z) {
      const [i0, j0] = tileRange(x, z);
      for (let b = 0; b <= RES; b++) for (let a = 0; a <= RES; a++) hv[(j0 + b) * VW + i0 + a] = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Z = z + dz;
        if (X >= 0 && Z >= 0 && X < N && Z < N && type[Z * N + X] !== LM.T_WATER) type[Z * N + X] = classify(X, Z);
      }
      fillVerts(j0 - 2, j0 + RES + 3, i0 - 2, i0 + RES + 3);
    }
    // landfill and digging: raise a water or sand tile to the flat building level, or sink a land tile below the water
    const DEEP = -2.6;
    function waterDistAll() {
      waterDist.fill(255);
      const q2 = [];
      for (let i = 0; i < N * N; i++) if (type[i] === LM.T_WATER) { waterDist[i] = 0; q2.push(i); }
      for (let k = 0; k < q2.length; k++) {
        const i = q2[k], x = i % N, z = (i / N) | 0, d = waterDist[i];
        if (d >= 12) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
          const j = nz * N + nx;
          if (waterDist[j] > d + 1) { waterDist[j] = d + 1; q2.push(j); }
        }
      }
    }
    // a grid vertex may sink only when every tile touching it is water (so a lone pond keeps its banks)
    function vertexWet(vi, vj) {
      const xs = [Math.floor(vi / RES) - MARGIN], zs = [Math.floor(vj / RES) - MARGIN];
      if (vi % RES === 0) xs.push(xs[0] - 1);
      if (vj % RES === 0) zs.push(zs[0] - 1);
      for (const X of xs) for (const Z of zs) {
        if (X < 0 || Z < 0 || X >= N || Z >= N) { if (hv[vj * VW + vi] > WATER_Y) return false; continue; }
        if (type[Z * N + X] !== LM.T_WATER) return false;
      }
      return true;
    }
    function editTile(x, z, mode) {
      const [i0, j0] = tileRange(x, z);
      if (mode === 'fill') {
        for (let b = 0; b <= RES; b++) for (let a = 0; a <= RES; a++) hv[(j0 + b) * VW + i0 + a] = 0;
      } else {
        type[z * N + x] = LM.T_WATER; trees[z * N + x] = 0;
        for (let b = 0; b <= RES; b++) for (let a = 0; a <= RES; a++) {
          const vi = i0 + a, vj = j0 + b, inner = a > 0 && a < RES && b > 0 && b < RES;
          if (inner || vertexWet(vi, vj)) hv[vj * VW + vi] = Math.min(hv[vj * VW + vi], DEEP);
        }
      }
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Z = z + dz;
        if (X >= 0 && Z >= 0 && X < N && Z < N) type[Z * N + X] = classify(X, Z);
      }
      if (mode === 'fill') trees[z * N + x] = 0;
      waterDistAll();
      fillVerts(j0 - 2, j0 + RES + 3, i0 - 2, i0 + RES + 3);
    }
    const idx = [];
    for (let j = 0; j < VW - 1; j++) for (let i = 0; i < VW - 1; i++) {
      const a = j * VW + i, b = a + 1, c = a + VW, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    let land = 0, water = 0, hill = 0;
    for (let i = 0; i < N * N; i++) { if (type[i] === 0) land++; else if (type[i] === 1) water++; else hill++; }
    // distant mountain ring across the sea (drawn with the terrain shader: grass foot, rock, snow caps)
    const mv = [], mi = [];
    const SEG = 180, ROWS = 16, R0 = 300, R1 = 600;
    const mh = (ang, r) => {
      const u = (r - R0) / (R1 - R0);
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.7);
      const ax = Math.cos(ang) * 6, az = Math.sin(ang) * 6;
      const amp = 18 + 70 * Math.pow(LM.fbm(ax + 50, az + 50, seed + 31, 3), 1.6);
      const n = LM.fbm(ax * 2.2 + r * 0.012, az * 2.2 + r * 0.012, seed + 37, 5);
      const ridge = 1 - Math.abs(n * 2 - 1);
      return -3 + env * amp * (0.35 + 0.9 * ridge * ridge);
    };
    const mp = (k, j) => { const ang = k / SEG * Math.PI * 2, r = R0 + (R1 - R0) * j / ROWS; return [Math.cos(ang) * r, mh(ang, r), Math.sin(ang) * r]; };
    for (let k = 0; k <= SEG; k++) for (let j = 0; j <= ROWS; j++) {
      const p = mp(k, j), a1 = mp(k + 1, j), a0 = mp(k - 1, j), b1 = mp(k, Math.min(ROWS, j + 1)), b0 = mp(k, Math.max(0, j - 1));
      const du = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], dv = [b1[0] - b0[0], b1[1] - b0[1], b1[2] - b0[2]];
      let n = LM.v3.norm(LM.v3.cross(dv, du));
      if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
      mv.push(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0, 0);
    }
    for (let k = 0; k < SEG; k++) for (let j = 0; j < ROWS; j++) {
      const a = k * (ROWS + 1) + j, b = a + ROWS + 1;
      mi.push(a, b, b + 1, a, b + 1, a + 1);
    }
    return { seed, N, type, waterDist, trees, ground, flattenTile, editTile, tileRelief, mesh: { v: verts, i: idx }, mountains: { v: mv, i: mi }, stats: { land, water, hill } };
  }
  LM.makeWorld = makeWorld;
  LM.tileCenter = (x, z) => [(x + 0.5 - N / 2) * TILE, (z + 0.5 - N / 2) * TILE];
  LM.worldToTile = (wx, wz) => [Math.floor(wx / TILE + N / 2), Math.floor(wz / TILE + N / 2)];
})(window.LM);
