// Lumenmere — turns city state into instance buffers (procedural architecture)
'use strict';
(function (LM) {
  const N = LM.N, TILE = LM.TILE;
  const K = { plain: 0, bld: 1, tree: 3, car: 4, lamp: 5, beacon: 6, metal: 7, solar: 8, decal: 9, pool: 10, summer: 11, scaffold: 12, crane: 13, train: 14, boat: 16, person: 17, signal: 18, wheel: 19, funnel: 20, plane: 21, ship: 22, flood: 23, seats: 24 };
  LM.K = K;
  const STRIDE = 16;

  // ---------------------------------------------------------------- palettes
  const PAL = {
    R: [[0.78, 0.70, 0.56], [0.82, 0.81, 0.78], [0.72, 0.45, 0.33], [0.56, 0.66, 0.74], [0.58, 0.64, 0.52], [0.80, 0.62, 0.48], [0.68, 0.70, 0.66]],
    brick: [[0.50, 0.24, 0.17], [0.58, 0.33, 0.22], [0.42, 0.25, 0.20]],
    roof: [[0.42, 0.13, 0.09], [0.21, 0.23, 0.27], [0.34, 0.21, 0.13], [0.14, 0.32, 0.33], [0.30, 0.30, 0.32]],
    glass: [[0.26, 0.46, 0.62], [0.22, 0.38, 0.32], [0.55, 0.46, 0.30], [0.32, 0.33, 0.40], [0.18, 0.30, 0.48], [0.50, 0.52, 0.56]],
    concrete: [[0.62, 0.61, 0.58], [0.72, 0.70, 0.66], [0.52, 0.53, 0.55], [0.80, 0.78, 0.74]],
    I: [[0.52, 0.52, 0.50], [0.46, 0.52, 0.47], [0.58, 0.47, 0.36], [0.42, 0.44, 0.50], [0.62, 0.60, 0.52]],
    car: [[0.75, 0.05, 0.04], [0.85, 0.85, 0.86], [0.05, 0.06, 0.07], [0.12, 0.25, 0.6], [0.45, 0.47, 0.5], [0.9, 0.6, 0.05], [0.1, 0.35, 0.2], [0.6, 0.62, 0.66]],
    leaf: [[0.20, 0.38, 0.10], [0.26, 0.42, 0.12], [0.16, 0.30, 0.09], [0.40, 0.42, 0.12], [0.30, 0.45, 0.16]],
    conifer: [[0.08, 0.22, 0.10], [0.10, 0.26, 0.12], [0.12, 0.24, 0.09]],
  };
  const pick = (arr, r) => arr[Math.floor(r() * arr.length) % arr.length];

  // part: [mesh, x, y, z, rot, sx, sy, sz, style, color, emis, kind, p1, lit]
  function P(mesh, x, y, z, rot, sx, sy, sz, style, color, emis, kind, p1, lit) {
    return { mesh, x, y, z, rot: rot || 0, sx, sy, sz, style: style || 0, color, emis: emis || 0, kind: kind || 0, p1: p1 || 0, lit: lit === undefined ? 0.8 : lit };
  }

  // ---------------------------------------------------------------- architecture generators (local units, footprint centred at 0)
  function genR(b, r) {
    const parts = [], smoke = [];
    const L = b.level;
    if (L === 1) {
      const floors = r() < 0.55 ? 1 : 2, w = 0.95 + r() * 0.35, d = 0.85 + r() * 0.3, h = floors * 0.42;
      const col = pick(PAL.R, r), roof = pick(PAL.roof, r);
      const ox = (r() - 0.5) * 0.2, oz = -0.1 + (r() - 0.5) * 0.1;
      parts.push(P('box', ox, 0, oz, 0, w, h, d, 5, col, 0, K.bld, 0, 0.75));
      const rr = r() < 0.5 ? 0 : Math.PI / 2;
      parts.push(P('gable', ox, h, oz, rr, (rr ? d : w) + 0.12, 0.38 + r() * 0.12, (rr ? w : d) + 0.12, 0, roof, 0, K.plain));
      if (r() < 0.5) parts.push(P('box', ox + w * 0.3, h, oz - d * 0.2, 0, 0.1, 0.42, 0.1, 0, [0.4, 0.3, 0.26], 0, K.plain));
      if (r() < 0.7) parts.push(P('treeD', 0.62 * (r() < 0.5 ? -1 : 1), 0, 0.6, r() * 6, 0.5, 0.6 + r() * 0.2, 0.5, 0, pick(PAL.leaf, r), 0, K.tree, r()));
      // little garage / shed
      if (r() < 0.4) parts.push(P('box', -ox - 0.55, 0, 0.45, 0, 0.42, 0.32, 0.45, 0, [0.7, 0.68, 0.64], 0, K.plain));
    } else if (L === 2) {
      const floors = 3 + Math.floor(r() * 2), w = 1.35 + r() * 0.3, d = 1.15 + r() * 0.35, h = floors * 0.33;
      const brick = r() < 0.4;
      parts.push(P('box', 0, 0, -0.05, 0, w, h, d, brick ? 4 : 0, brick ? pick(PAL.brick, r) : pick(PAL.R, r), 0, K.bld, 0, 0.85));
      parts.push(P('box', (r() - 0.5) * 0.4, h, (r() - 0.5) * 0.3, 0, 0.35, 0.2, 0.3, 0, [0.6, 0.6, 0.58], 0, K.plain));
      if (r() < 0.6) parts.push(P('treeD', 0.75, 0, 0.75, r() * 6, 0.5, 0.65, 0.5, 0, pick(PAL.leaf, r), 0, K.tree, r()));
    } else if (L === 3) {
      const floors = 6 + Math.floor(r() * 6), w = 1.45 + r() * 0.25, d = 1.45 + r() * 0.25, h = floors * 0.33;
      const brick = r() < 0.3;
      const col = brick ? pick(PAL.brick, r) : pick(PAL.R, r);
      const st = brick ? 4 : 0;
      if (r() < 0.5) {
        const h1 = Math.round(floors * 0.65) * 0.33;
        parts.push(P('box', 0, 0, 0, 0, w, h1, d, st, col, 0, K.bld, 0, 0.9));
        parts.push(P('box', 0.08, h1, -0.08, 0, w * 0.72, h - h1, d * 0.72, st, col, 0, K.bld, 0, 0.9));
      } else parts.push(P('box', 0, 0, 0, 0, w, h, d, st, col, 0, K.bld, 0, 0.9));
      parts.push(P('cyl', -w * 0.22, h, d * 0.15, 0, 0.32, 0.38, 0.32, 0, [0.5, 0.45, 0.4], 0, K.metal));
      parts.push(P('box', w * 0.2, h, -d * 0.1, 0, 0.3, 0.25, 0.28, 0, [0.62, 0.62, 0.6], 0, K.plain));
    } else {
      const floors = 18 + Math.floor(r() * 16), h = floors * 0.33, w = 2.3 + r() * 0.5;
      const glassy = r() < 0.45;
      const col = glassy ? pick(PAL.glass, r) : pick(PAL.R, r);
      parts.push(P('box', 0, 0, 0, 0, 3.4, 0.66, 3.2, 1, pick(PAL.concrete, r), 0, K.bld, 1, 1));
      parts.push(P('box', 0, 0.66, 0, 0, w, h * 0.78, w * 0.9, glassy ? 2 : 0, col, 0, K.bld, 0, 0.9));
      parts.push(P('box', 0, 0.66 + h * 0.78, 0, 0, w * 0.75, h * 0.22, w * 0.68, glassy ? 2 : 0, col, 0, K.bld, 0, 0.9));
      const top = 0.66 + h;
      parts.push(P('box', 0, top, 0, 0, w * 0.5, 0.35, w * 0.45, 0, [0.55, 0.55, 0.55], 0, K.plain));
      parts.push(P('cyl', 0, top + 0.35, 0, 0, 0.05, 1.2, 0.05, 0, [0.6, 0.6, 0.6], 0, K.metal));
      parts.push(P('box', 0, top + 1.55, 0, 0, 0.12, 0.12, 0.12, 0, [1, 0.1, 0.05], 6, K.beacon, 0.6));
      for (let k = 0; k < 3; k++) parts.push(P('treeD', -1.45 + k * 1.45, 0, 1.65, r() * 6, 0.45, 0.6, 0.45, 0, pick(PAL.leaf, r), 0, K.tree, r()));
    }
    return { parts, smoke };
  }

  function genC(b, r) {
    const parts = [], smoke = [];
    const L = b.level;
    const sc = 0.5 + 0.5 * Math.cos(6.2831 * (r() + 0)), sc2 = 0.5 + 0.5 * Math.cos(6.2831 * (r() + 0.33)), sc3 = 0.5 + 0.5 * Math.cos(6.2831 * (r() + 0.67));
    const signC = [sc, sc2, sc3];
    if (L === 1) {
      const floors = 1 + Math.floor(r() * 2), w = 1.35 + r() * 0.3, d = 1.1 + r() * 0.3, h = floors * 0.36;
      parts.push(P('box', 0, 0, -0.1, 0, w, h, d, 1, pick(PAL.concrete, r), 0, K.bld, 1, 1));
      parts.push(P('box', 0, 0.24, -0.1 + d / 2 + 0.12, 0, w * 0.9, 0.04, 0.26, 0, signC.map(v => v * 0.8), 0, K.plain));
      parts.push(P('box', 0, h, -0.1, 0, w * 0.6, 0.18, 0.05, 0, signC, 2.5, K.plain));
    } else if (L === 2) {
      const floors = 4 + Math.floor(r() * 3), w = 1.5 + r() * 0.2, d = 1.4 + r() * 0.25, h = floors * 0.34;
      parts.push(P('box', 0, 0, 0, 0, w, h, d, 1, pick(r() < 0.5 ? PAL.glass : PAL.concrete, r), 0, K.bld, 1, 0.9));
      parts.push(P('box', 0, h, 0, 0, w * 0.4, 0.22, d * 0.4, 0, [0.55, 0.55, 0.55], 0, K.plain));
      parts.push(P('box', 0, h + 0.22, d * 0.2 + 0.03, 0, w * 0.6, 0.22, 0.04, 0, signC, 3.0, K.plain));
    } else if (L === 3) {
      const floors = 9 + Math.floor(r() * 8), w = 1.55 + r() * 0.2, h = floors * 0.31;
      const st = r() < 0.6 ? 2 : 1;
      const col = pick(PAL.glass, r);
      parts.push(P('box', 0, 0, 0, 0, 1.75, 0.34, 1.75, 1, pick(PAL.concrete, r), 0, K.bld, 1, 1));
      parts.push(P('box', 0, 0.34, 0, 0, w, h, w, st, col, 0, K.bld, 0, 0.95));
      parts.push(P('box', 0, 0.34 + h, 0, 0, w * 0.55, 0.3, w * 0.55, 0, [0.5, 0.5, 0.52], 0, K.plain));
      parts.push(P('box', 0, 0.34 + h - 0.05, 0, 0, w + 0.02, 0.06, w + 0.02, 0, signC, 1.5, K.beacon, 0));
    } else {
      const floors = 28 + Math.floor(r() * 22), h = floors * 0.3, w = 2.4 + r() * 0.4;
      const col = pick(PAL.glass, r);
      const podium = pick(PAL.concrete, r);
      parts.push(P('box', 0, 0, 0, 0, 3.5, 1.0, 3.5, 1, podium, 0, K.bld, 1, 1));
      const h1 = h * 0.6, h2 = h * 0.28, h3 = h * 0.12;
      parts.push(P('box', 0, 1.0, 0, 0, w, h1, w, 2, col, 0, K.bld, 0, 0.95));
      parts.push(P('box', 0, 1.0 + h1, 0, 0, w * 0.82, h2, w * 0.82, 2, col, 0, K.bld, 0, 0.95));
      parts.push(P('box', 0, 1.0 + h1 + h2, 0, 0, w * 0.6, h3, w * 0.6, 2, col, 0, K.bld, 0, 0.95));
      const top = 1.0 + h;
      parts.push(P('box', 0, 1.0 + h1 - 0.06, 0, 0, w + 0.03, 0.08, w + 0.03, 0, signC, 2.2, K.beacon, 0));
      parts.push(P('box', 0, top - 0.06, 0, 0, w * 0.6 + 0.03, 0.08, w * 0.6 + 0.03, 0, signC, 3.0, K.beacon, 0));
      parts.push(P('cone', 0, top, 0, 0, 0.3, 2.4 + r() * 1.5, 0.3, 0, [0.7, 0.72, 0.75], 0, K.metal));
      parts.push(P('box', 0, top + 2.2, 0, 0, 0.1, 0.1, 0.1, 0, [1, 0.12, 0.05], 7, K.beacon, 0.5));
    }
    return { parts, smoke };
  }

  function genI(b, r) {
    const parts = [], smoke = [];
    const L = b.level;
    const col = pick(PAL.I, r);
    if (L === 1) {
      const w = 1.4 + r() * 0.25, d = 1.1 + r() * 0.3, h = 0.6;
      parts.push(P('box', 0, 0, -0.1, 0, w, h, d, 3, col, 0, K.bld, 0, 0.5));
      parts.push(P('gable', 0, h, -0.1, 0, w + 0.06, 0.28, d + 0.06, 0, [0.35, 0.37, 0.4], 0, K.metal));
      for (let k = 0; k < 3; k++) parts.push(P('box', -0.6 + k * 0.28, 0, 0.72, r(), 0.22, 0.18, 0.22, 0, [0.55, 0.42, 0.25], 0, K.plain));
    } else if (L === 2) {
      const w = 1.7, d = 1.45, h = 0.85;
      parts.push(P('box', 0, 0, -0.1, 0, w, h, d, 3, col, 0, K.bld, 0, 0.6));
      for (let k = 0; k < 3; k++) parts.push(P('gable', -w / 3 + k * w / 3, h, -0.1, Math.PI / 2, d, 0.3, w / 3, 0, [0.32, 0.34, 0.38], 0, K.metal));
      parts.push(P('cyl', 0.6, 0, 0.55, 0, 0.22, 2.4, 0.22, 1, [0.8, 0.8, 0.8], 0, K.metal));
      smoke.push([0.6, 2.45, 0.55, 0.55]);
    } else {
      parts.push(P('box', -0.2, 0, -0.2, 0, 1.4, 1.1, 1.4, 3, col, 0, K.bld, 0, 0.7));
      parts.push(P('cyl', 0.55, 0, 0.5, 0, 0.6, 1.0, 0.6, 0, [0.75, 0.76, 0.74], 0, K.metal));
      parts.push(P('cyl', 0.55, 0, -0.4, 0, 0.5, 0.8, 0.5, 0, [0.7, 0.72, 0.7], 0, K.metal));
      parts.push(P('cyl', -0.7, 0, 0.65, 0, 0.24, 3.2, 0.24, 1, [0.8, 0.8, 0.8], 0, K.metal));
      parts.push(P('cyl', -0.35, 0, 0.7, 0, 0.18, 2.6, 0.18, 1, [0.8, 0.8, 0.8], 0, K.metal));
      parts.push(P('box', -0.7, 3.2, 0.65, 0, 0.06, 0.06, 0.06, 0, [1, 0.1, 0.05], 5, K.beacon, 0.7));
      smoke.push([-0.7, 3.25, 0.65, 0.8], [-0.35, 2.65, 0.7, 0.6]);
    }
    return { parts, smoke };
  }

  function genService(b, r) {
    const parts = [], smoke = [];
    const t = b.type;
    if (t === 'power') {
      parts.push(P('box', -0.5, 0, 0.6, 0, 2.6, 1.5, 1.6, 3, [0.55, 0.55, 0.52], 0, K.bld, 0, 0.6));
      parts.push(P('cooling', 1.0, 0, -0.95, 0, 2.6, 3.2, 2.6, 0, [0.66, 0.65, 0.62], 0, K.plain));
      parts.push(P('cyl', -1.3, 0, -1.1, 0, 0.4, 5.2, 0.4, 1, [0.8, 0.8, 0.8], 0, K.metal));
      parts.push(P('box', -1.3, 5.2, -1.1, 0, 0.1, 0.1, 0.1, 0, [1, 0.1, 0.05], 6, K.beacon, 0.8));
      parts.push(P('box', -0.2, 0, -0.9, 0, 0.9, 0.6, 0.7, 3, [0.45, 0.47, 0.5], 0, K.bld, 0, 0.4));
      smoke.push([-1.3, 5.25, -1.1, 1.2, 0]);
      smoke.push([1.0, 3.1, -0.95, 1.6, 1]);
    } else if (t === 'solar') {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) parts.push(P('panel', -1.3 + i * 1.25, 0, -1.25 + j * 1.15, 0, 1.15, 1, 1.0, 0, [0.6, 0.6, 0.6], 0, K.solar));
      parts.push(P('box', 1.55, 0, 1.55, 0, 0.5, 0.45, 0.5, 0, [0.75, 0.75, 0.72], 0, K.plain));
    } else if (t === 'water') {
      parts.push(P('box', -0.6, 0, 0.5, 0, 1.6, 0.9, 1.3, 4, pick(PAL.brick, r), 0, K.bld, 0, 0.5));
      parts.push(P('gable', -0.6, 0.9, 0.5, 0, 1.7, 0.45, 1.4, 0, [0.22, 0.25, 0.3], 0, K.plain));
      parts.push(P('cyl', 0.85, 0, -0.8, 0, 1.3, 1.3, 1.3, 0, [0.72, 0.78, 0.82], 0, K.metal));
      parts.push(P('cyl', -0.8, 0, -0.95, 0, 1.0, 1.0, 1.0, 0, [0.72, 0.78, 0.82], 0, K.metal));
      parts.push(P('box', 0.05, 0.25, -0.85, 0, 0.9, 0.12, 0.12, 0, [0.4, 0.42, 0.45], 0, K.metal));
      parts.push(P('box', 0.85, 0.2, 0.2, 0, 0.12, 0.12, 0.9, 0, [0.4, 0.42, 0.45], 0, K.metal));
    } else if (t === 'police') {
      parts.push(P('box', 0, 0, -0.2, 0, 3.0, 1.0, 2.2, 1, [0.78, 0.8, 0.86], 0, K.bld, 0, 0.9));
      parts.push(P('box', 0, 0.62, -0.2 + 1.11, 0, 3.0, 0.1, 0.02, 0, [0.1, 0.3, 0.85], 1.5, K.plain));
      parts.push(P('box', -0.9, 1.0, -0.2, 0, 0.25, 0.12, 0.25, 0, [0.15, 0.35, 1.0], 8, K.beacon, 1.3));
      parts.push(P('box', 0.9, 1.0, -0.2, 0, 0.25, 0.12, 0.25, 0, [1.0, 0.12, 0.1], 8, K.beacon, 1.1));
      parts.push(P('cyl', 1.6, 0, 1.4, 0, 0.05, 2.2, 0.05, 0, [0.7, 0.7, 0.7], 0, K.metal));
      parts.push(P('box', 1.85, 1.8, 1.4, 0, 0.45, 0.3, 0.02, 0, [0.2, 0.4, 0.8], 0, K.plain));
      parts.push(P('car', -0.8, 0, 1.4, Math.PI / 2, 1, 1, 1, 0, [0.9, 0.9, 0.95], 0, K.car, 0, 0));
      parts.push(P('car', 0.2, 0, 1.4, Math.PI / 2, 1, 1, 1, 0, [0.1, 0.12, 0.2], 0, K.car, 0, 0));
    } else if (t === 'fire') {
      const brick = [0.58, 0.2, 0.13];
      parts.push(P('box', -0.3, 0, -0.1, 0, 2.6, 0.95, 2.4, 4, brick, 0, K.bld, 0, 0.8));
      parts.push(P('box', 1.35, 0, -0.6, 0, 0.7, 2.4, 0.7, 4, brick, 0, K.bld, 0, 0.6));
      for (let k = 0; k < 3; k++) parts.push(P('box', -1.1 + k * 0.8, 0, 1.11, 0, 0.62, 0.62, 0.02, 0, [0.85, 0.82, 0.75], 0.4, K.plain));
      parts.push(P('box', 1.35, 2.4, -0.6, 0, 0.2, 0.14, 0.2, 0, [1.0, 0.15, 0.05], 8, K.beacon, 0.9));
    } else if (t === 'clinic') {
      parts.push(P('box', 0, 0, -0.3, 0, 3.2, 1.65, 2.2, 1, [0.86, 0.88, 0.9], 0, K.bld, 0, 1));
      parts.push(P('box', 0.4, 1.65, -0.3, 0, 1.6, 0.66, 1.4, 2, [0.4, 0.65, 0.7], 0, K.bld, 0, 1));
      parts.push(P('box', -1.0, 1.25, 0.81, 0, 0.42, 0.12, 0.04, 0, [0.1, 0.95, 0.65], 6, K.beacon));
      parts.push(P('box', -1.0, 1.1, 0.81, 0, 0.12, 0.42, 0.04, 0, [0.1, 0.95, 0.65], 6, K.beacon));
      parts.push(P('quad', 0.4, 2.32, -0.3, 0, 1.2, 1, 1.0, 1, [0.6, 0.6, 0.6], 0, K.decal));
      parts.push(P('car', 1.2, 0, 1.35, Math.PI / 2, 1, 1, 1.15, 0, [0.95, 0.95, 0.95], 0, K.car, 0, 0));
    } else if (t === 'school') {
      const c = [0.78, 0.58, 0.38];
      parts.push(P('quad', 0, 0.035, 0, 0, 3.8, 1, 3.8, 1, [0.6, 0.6, 0.6], 0, K.decal));
      parts.push(P('box', 0, 0, -1.2, 0, 3.4, 0.95, 1.1, 4, c, 0, K.bld, 0, 0.6));
      parts.push(P('box', -1.15, 0, 0.3, 0, 1.1, 0.95, 2.0, 4, c, 0, K.bld, 0, 0.6));
      parts.push(P('gable', 0, 0.95, -1.2, 0, 3.5, 0.4, 1.2, 0, [0.3, 0.2, 0.15], 0, K.plain));
      parts.push(P('gable', -1.15, 0.95, 0.3, Math.PI / 2, 2.1, 0.4, 1.2, 0, [0.3, 0.2, 0.15], 0, K.plain));
      parts.push(P('cyl', 1.3, 0, 1.3, 0, 0.05, 2.2, 0.05, 0, [0.7, 0.7, 0.7], 0, K.metal));
      parts.push(P('box', 1.55, 1.8, 1.3, 0, 0.45, 0.3, 0.02, 0, [0.95, 0.75, 0.1], 0, K.plain));
      parts.push(P('treeD', 0.6, 0, 0.9, 1, 0.6, 0.7, 0.6, 0, pick(PAL.leaf, r), 0, K.tree, 0.3));
    } else if (t === 'park') {
      parts.push(P('quad', 0, 0.035, 0, 0, 1.92, 1, 1.92, 0, [0.3, 0.5, 0.2], 0, K.decal));
      for (let k = 0; k < 3; k++) {
        const a = r() * 6.28, d = 0.45 + r() * 0.3;
        const con = r() >= 0.75;
        parts.push(P(con ? 'treeC' : 'treeD', Math.cos(a) * d, 0, Math.sin(a) * d, r() * 6, 0.6, 0.6 + r() * 0.35, 0.6, con ? 2 : 0, con ? pick(PAL.conifer, r) : pick(PAL.leaf, r), 0, K.tree, r()));
      }
      parts.push(P('box', 0.15, 0, 0.1, 0.4, 0.32, 0.1, 0.1, 0, [0.4, 0.28, 0.18], 0, K.plain));
    } else if (t === 'plaza') {
      parts.push(P('quad', 0, 0.035, 0, 0, 3.9, 1, 3.9, 1, [0.6, 0.6, 0.6], 0, K.decal));
      parts.push(P('cyl', 0, 0, 0, 0, 1.5, 0.22, 1.5, 0, [0.66, 0.64, 0.6], 0, K.plain));
      parts.push(P('cyl', 0, 0, 0, 0, 1.32, 0.24, 1.32, 0, [0.2, 0.5, 0.7], 0, K.pool));
      parts.push(P('cyl', 0, 0, 0, 0, 0.25, 0.9, 0.25, 0, [0.7, 0.68, 0.64], 0, K.plain));
      parts.push(P('cyl', 0, 0.9, 0, 0, 0.6, 0.08, 0.6, 0, [0.7, 0.68, 0.64], 0, K.plain));
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * 6.283 + 0.3;
        parts.push(P('treeD', Math.cos(a) * 1.45, 0, Math.sin(a) * 1.45, r() * 6, 0.55, 0.7, 0.55, 0, pick(PAL.leaf, r), 0, K.tree, r()));
      }
      smoke.push([0, 1.0, 0, 0.3, 2]);
      parts.push(P('treeC', 1.42, 0, -1.42, 0, 0.75, 1.5, 0.75, 2, [0.07, 0.24, 0.1], 0, K.tree, 0.5));
      parts.push(P('box', 1.42, 1.93, -1.42, 0.78, 0.13, 0.13, 0.13, 3, [1.0, 0.82, 0.3], 7, K.beacon));
    } else if (t === 'station') {
      // passenger station: hall with an arched roof, platform canopy along the tracks side (+z)
      const wall = [0.82, 0.78, 0.7];
      parts.push(P('box', 0, 0, -0.75, 0, 3.4, 1.15, 1.7, 4, wall, 0, K.bld, 0, 0.9));
      parts.push(P('cyl', 0, 1.0, -0.75, Math.PI / 2, 1.55, 0.6, 3.3, 0, [0.35, 0.5, 0.62], 0, K.metal));
      parts.push(P('box', 0, 1.15, -0.75, 0, 3.5, 0.06, 1.8, 0, [0.6, 0.58, 0.55], 0, K.plain));
      parts.push(P('box', 0, 0, 0.85, 0, 3.8, 0.16, 1.1, 0, [0.62, 0.6, 0.57], 0, K.plain));
      for (let k = 0; k < 4; k++) parts.push(P('cyl', -1.5 + k, 0.16, 0.85, 0, 0.07, 0.7, 0.07, 0, [0.5, 0.52, 0.55], 0, K.metal));
      parts.push(P('box', 0, 0.86, 0.85, 0, 3.8, 0.05, 1.15, 0, [0.85, 0.85, 0.85], 0, K.metal));
      parts.push(P('box', 0, 0.75, 0.31, 0, 0.6, 0.18, 0.04, 0, [0.15, 0.4, 0.8], 2, K.plain));
      parts.push(P('cyl', -1.4, 1.15, -0.75, 0, 0.3, 1.0, 0.3, 4, wall, 0, K.bld, 0, 0.4));
      parts.push(P('box', -1.4, 1.95, -0.6, 0, 0.26, 0.26, 0.02, 0, [0.95, 0.93, 0.85], 1.2, K.plain));
    } else if (t === 'busstop') {
      // bus shelter at the kerb (+z faces the road): roof, glass back, bench, lit advert, stop sign
      parts.push(P('box', 0, 0, 0.35, 0, 1.9, 0.04, 1.25, 0, [0.62, 0.6, 0.57], 0, K.plain));
      parts.push(P('box', 0, 0.62, 0.42, 0, 1.05, 0.04, 0.42, 0, [0.18, 0.2, 0.22], 0, K.metal));
      parts.push(P('box', 0, 0.06, 0.23, 0, 1.0, 0.56, 0.02, 0, [0.45, 0.6, 0.7], 0, K.metal));
      [-0.5, 0.5].forEach(x => parts.push(P('cyl', x, 0.04, 0.6, 0, 0.035, 0.6, 0.035, 0, [0.3, 0.32, 0.35], 0, K.metal)));
      parts.push(P('box', 0.1, 0.14, 0.32, 0, 0.62, 0.035, 0.14, 0, [0.45, 0.3, 0.18], 0, K.plain));
      parts.push(P('box', -0.5, 0.1, 0.42, 0, 0.02, 0.46, 0.3, 0, [0.95, 0.92, 0.85], 1.6, K.plain));
      parts.push(P('cyl', 0.78, 0.04, 0.82, 0, 0.03, 0.78, 0.03, 0, [0.6, 0.62, 0.65], 0, K.metal));
      parts.push(P('box', 0.78, 0.7, 0.82, 0, 0.2, 0.2, 0.02, 0, [0.1, 0.35, 0.85], 1.4, K.plain));
      parts.push(P('treeD', -0.75, 0.04, -0.55, r() * 6, 0.45, 0.55, 0.45, 0, pick(PAL.leaf, r), 0, K.tree, r()));
    } else if (t === 'museum') {
      // classical museum: stepped plinth, portico of columns, pediment, domed hall behind
      const stone = [0.86, 0.83, 0.76];
      parts.push(P('box', 0, 0, 0, 0, 3.7, 0.12, 3.2, 0, [0.7, 0.68, 0.64], 0, K.plain));
      parts.push(P('box', 0, 0.12, -0.1, 0, 3.4, 0.1, 2.9, 0, [0.76, 0.74, 0.7], 0, K.plain));
      parts.push(P('box', 0, 0.22, -0.45, 0, 3.1, 1.25, 1.9, 0, stone, 0, K.plain));
      for (let k = 0; k < 6; k++) parts.push(P('cyl', -1.25 + k * 0.5, 0.22, 0.88, 0, 0.18, 1.12, 0.18, 0, [0.93, 0.91, 0.86], 0, K.plain));
      parts.push(P('box', 0, 1.34, 0.72, 0, 3.1, 0.2, 0.75, 0, stone, 0, K.plain));
      parts.push(P('gable', 0, 1.54, 0.72, Math.PI / 2, 0.75, 0.42, 3.1, 0, [0.9, 0.88, 0.82], 0, K.plain));
      parts.push(P('box', 0, 1.47, -0.45, 0, 3.15, 0.08, 1.95, 0, [0.7, 0.68, 0.64], 0, K.plain));
      parts.push(P('cyl', 0, 1.47, -0.55, 0, 1.2, 0.32, 1.2, 0, stone, 0, K.plain));
      parts.push(P('dome', 0, 1.79, -0.55, 0, 1.26, 0.7, 1.26, 0, [0.42, 0.62, 0.55], 0, K.metal));
      parts.push(P('box', 0, 0.22, 0.42, 0, 0.6, 0.85, 0.03, 0, [0.25, 0.2, 0.15], 0.3, K.plain));
      for (const x of [-1.6, 1.6]) parts.push(P('box', x, 0.5, 0.52, 0, 0.3, 0.75, 0.03, 0, [0.7, 0.12, 0.12], 0.25, K.plain));
      parts.push(P('treeC', -1.6, 0.12, -1.35, 0, 0.5, 1.1, 0.5, 2, [0.08, 0.25, 0.12], 0, K.tree, r()));
      parts.push(P('treeC', 1.6, 0.12, -1.35, 0, 0.5, 1.1, 0.5, 2, [0.08, 0.25, 0.12], 0, K.tree, r()));
    } else if (t === 'ferris') {
      // observation wheel on an A-frame, cabins stay level as it turns
      parts.push(P('box', 0, 0, 0, 0, 3.7, 0.1, 3.0, 0, [0.6, 0.58, 0.55], 0, K.plain));
      parts.push(P('ferrisStand', 0, 0.1, 0, 0, 1.9, 1.75, 1.0, 0, [0.9, 0.9, 0.92], 0, K.plain));
      parts.push(P('ferris', 0, 1.85, 0, 0, 1.6, 1.6, 1.6, 0, [0.95, 0.95, 0.97], 0, K.wheel, 0.11, 0.9));
      parts.push(P('ferrisCar', 0, 1.85, 0, 0, 1.6, 1.6, 1.6, 0, [0.9, 0.2, 0.2], 0, K.wheel, 0.11, 0.9));
      parts.push(P('box', 1.3, 0.1, 1.05, 0, 0.6, 0.45, 0.45, 0, [0.95, 0.85, 0.6], 0, K.plain));
      parts.push(P('box', 1.3, 0.55, 1.05, 0, 0.7, 0.06, 0.55, 0, [0.85, 0.2, 0.2], 0, K.plain));
      for (let k = 0; k < 5; k++) parts.push(P('lamp', -1.6 + k * 0.4, 0.1, 1.35, 0, 0.6, 0.6, 0.6, 0, [0.2, 0.2, 0.22], 0, K.lamp));
    } else if (t === 'stadium') {
      // oval stadium: outer wall, stepped stands, striped pitch, four floodlight masts
      const W = 2.8, D = 2.3, H = 1.25;
      parts.push(P('box', 0, 0, 0, 0, 5.9, 0.05, 4.9, 0, [0.62, 0.6, 0.57], 0, K.plain));
      parts.push(P('bowl', 0, 0.02, 0, 0, W, H, D, 0, pick([[0.85, 0.15, 0.15], [0.12, 0.35, 0.8], [0.95, 0.7, 0.1]], r), 0, K.seats));
      parts.push(P('box', 0, 0.05, 0, 0, 2.5, 0.04, 1.7, 0, [0.22, 0.55, 0.2], 0, K.plain));
      for (let k = 0; k < 4; k++) parts.push(P('box', -0.9 + k * 0.6, 0.055, 0, 0, 0.3, 0.04, 1.7, 0, [0.27, 0.62, 0.24], 0, K.plain));
      parts.push(P('box', 0, 0.062, 0, 0, 0.025, 0.04, 1.5, 0, [0.95, 0.95, 0.95], 0, K.plain));
      for (const z of [-0.75, 0.75]) parts.push(P('box', 0, 0.062, z, 0, 2.3, 0.04, 0.025, 0, [0.95, 0.95, 0.95], 0, K.plain));
      for (const x of [-1.15, 1.15]) parts.push(P('box', x, 0.062, 0, 0, 0.025, 0.04, 1.5, 0, [0.95, 0.95, 0.95], 0, K.plain));
      for (const x of [-1.17, 1.17]) parts.push(P('box', x, 0.06, 0, 0, 0.05, 0.2, 0.4, 0, [0.95, 0.95, 0.95], 0, K.plain));
      for (const [x, z] of [[-2.55, -2.05], [2.55, -2.05], [-2.55, 2.05], [2.55, 2.05]]) {
        parts.push(P('cyl', x, 0, z, 0, 0.1, 3.1, 0.1, 0, [0.6, 0.62, 0.65], 0, K.metal));
        parts.push(P('box', x * 0.97, 3.05, z * 0.97, Math.atan2(-x, -z), 0.6, 0.32, 0.08, 0, [1.0, 0.97, 0.88], 3, K.plain));
      }
    } else if (t === 'airport') {
      // runway on the far side, apron and terminal toward the road, control tower, hangar
      const zr = -1.9;
      parts.push(P('box', 0, 0, 0, 0, 7.9, 0.03, 7.9, 0, [0.42, 0.5, 0.36], 0, K.plain));
      parts.push(P('box', 0, 0.03, zr, 0, 7.7, 0.03, 1.15, 0, [0.16, 0.16, 0.17], 0, K.plain));
      for (let k = 0; k < 11; k++) parts.push(P('box', -3.0 + k * 0.6, 0.062, zr, 0, 0.32, 0.01, 0.05, 0, [0.95, 0.95, 0.92], 0, K.plain));
      for (const x of [-3.62, 3.62]) for (let k = 0; k < 6; k++) parts.push(P('box', x, 0.062, zr - 0.42 + k * 0.17, 0, 0.3, 0.01, 0.07, 0, [0.95, 0.95, 0.92], 0, K.plain));
      for (let k = 0; k < 10; k++) for (const dz of [-0.6, 0.6]) parts.push(P('box', -3.6 + k * 0.8, 0.03, zr + dz, 0, 0.05, 0.05, 0.05, 0, [1.0, 0.85, 0.5], 4, K.plain));
      parts.push(P('box', 2.75, 0.03, -0.75, 0, 0.55, 0.03, 1.6, 0, [0.22, 0.22, 0.23], 0, K.plain));
      parts.push(P('box', 0.0, 0.03, 0.55, 0, 6.6, 0.03, 1.7, 0, [0.5, 0.5, 0.5], 0, K.plain));
      parts.push(P('box', -0.4, 0.03, 2.55, 0, 4.4, 0.85, 1.0, 2, [0.75, 0.8, 0.86], 0, K.bld, 0, 0.9));
      parts.push(P('box', -0.4, 0.88, 2.55, 0, 4.6, 0.08, 1.2, 0, [0.92, 0.92, 0.93], 0, K.plain));
      for (const x of [-1.8, 0.4]) parts.push(P('box', x, 0.35, 1.75, 0, 0.18, 0.16, 0.65, 0, [0.7, 0.72, 0.75], 0, K.metal));
      parts.push(P('plane', -1.8, 0.03, 0.55, 0, 1, 1, 1, 0, pick([[0.1, 0.25, 0.6], [0.75, 0.1, 0.12], [0.1, 0.5, 0.4]], r), 0, K.plane, 0, 0.8));
      parts.push(P('plane', 0.4, 0.03, 0.55, 0, 1, 1, 1, 0, pick([[0.9, 0.55, 0.1], [0.3, 0.15, 0.5], [0.1, 0.25, 0.6]], r), 0, K.plane, 0, 0.8));
      parts.push(P('cyl', 3.2, 0.03, 2.75, 0, 0.36, 2.4, 0.36, 0, [0.85, 0.85, 0.85], 0, K.plain));
      parts.push(P('cyl', 3.2, 2.43, 2.75, 0, 0.78, 0.45, 0.78, 2, [0.3, 0.45, 0.55], 0, K.bld, 0, 0.9));
      parts.push(P('cyl', 3.2, 2.88, 2.75, 0, 0.86, 0.08, 0.86, 0, [0.9, 0.9, 0.9], 0, K.plain));
      parts.push(P('box', 3.2, 2.96, 2.75, 0, 0.08, 0.12, 0.08, 0, [0.2, 1.0, 0.4], 7, K.beacon, 1.0));
      parts.push(P('box', -3.15, 0.03, 0.75, 0, 1.4, 0.8, 1.1, 3, [0.6, 0.62, 0.66], 0, K.bld, 0, 0.5));
      parts.push(P('gable', -3.15, 0.83, 0.75, 0, 1.45, 0.3, 1.15, 0, [0.5, 0.52, 0.56], 0, K.plain));
      for (let k = 0; k < 4; k++) parts.push(P('lamp', -2.4 + k * 1.6, 0.03, 1.45, 0, 0.7, 0.7, 0.7, 0, [0.2, 0.2, 0.22], 0, K.lamp));
    } else if (t === 'harbor') {
      // container port: concrete yard, pier out over the water (+z), two gantry cranes, stacks, warehouse
      parts.push(P('box', 0, 0, 0, 0, 3.95, 0.14, 3.95, 0, [0.6, 0.6, 0.58], 0, K.plain));
      parts.push(P('box', 1.25, -0.5, 3.6, 0, 1.0, 0.64, 3.4, 0, [0.58, 0.58, 0.56], 0, K.plain));
      for (let k = 0; k < 6; k++) parts.push(P('cyl', 1.65, 0.14, 2.2 + k * 0.55, 0, 0.07, 0.08, 0.07, 0, [0.15, 0.15, 0.15], 0, K.metal));
      for (const z of [2.7, 4.3]) {
        const col = z < 3 ? [0.85, 0.3, 0.1] : [0.15, 0.4, 0.75];
        for (const x of [0.9, 1.6]) for (const dz of [-0.3, 0.3]) parts.push(P('box', x, 0.14, z + dz, 0, 0.09, 1.75, 0.09, 0, col, 0, K.metal));
        parts.push(P('box', 0.55, 1.85, z, 0, 2.6, 0.14, 0.7, 0, col, 0, K.metal));
        parts.push(P('box', 0.2, 1.62, z, 0, 0.3, 0.22, 0.4, 0, [0.85, 0.85, 0.8], 0, K.plain));
      }
      const cc = [[0.7, 0.15, 0.1], [0.1, 0.3, 0.6], [0.9, 0.6, 0.1], [0.25, 0.5, 0.3], [0.85, 0.85, 0.85]];
      for (let row = 0; row < 3; row++) for (let k = 0; k < 4; k++) {
        const h = 1 + ((r() * 3) | 0);
        for (let j = 0; j < h; j++) parts.push(P('box', -1.5 + k * 0.62, 0.14 + j * 0.26, 0.2 + row * 0.42, 0, 0.58, 0.25, 0.36, 0, cc[(r() * cc.length) | 0], 0, K.plain));
      }
      parts.push(P('box', -0.9, 0.14, -1.25, 0, 1.9, 0.75, 1.1, 3, [0.62, 0.6, 0.56], 0, K.bld, 0, 0.5));
      parts.push(P('gable', -0.9, 0.89, -1.25, 0, 1.95, 0.32, 1.15, 0, [0.35, 0.4, 0.45], 0, K.plain));
      parts.push(P('box', 1.2, 0.14, -1.3, 0, 0.9, 0.9, 0.8, 1, [0.8, 0.82, 0.85], 0, K.bld, 0, 0.8));
    } else if (t === 'port') {
      // big container port: 4x4 tiles, quay along the water (+z) with ship-to-shore gantry cranes, a box yard, sheds
      parts.push(P('box', 0, 0, 0, 0, 7.95, 0.14, 7.95, 0, [0.58, 0.58, 0.56], 0, K.plain));
      parts.push(P('box', 0, -0.5, 4.6, 0, 7.95, 0.64, 1.25, 0, [0.55, 0.55, 0.53], 0, K.plain));
      for (let k = 0; k < 10; k++) parts.push(P('cyl', -3.6 + k * 0.8, 0.14, 5.12, 0, 0.08, 0.09, 0.08, 0, [0.12, 0.12, 0.12], 0, K.metal));
      for (const rz of [3.35, 4.95]) parts.push(P('box', 0, 0.14, rz, 0, 7.9, 0.015, 0.05, 0, [0.35, 0.35, 0.37], 0, K.metal));
      const craneC = [[0.15, 0.38, 0.72], [0.92, 0.92, 0.9], [0.15, 0.38, 0.72]];
      [-2.7, 0, 2.7].forEach((cx, k) => {
        const col = craneC[k];
        for (const lx of [-0.38, 0.38]) for (const lz of [3.35, 4.95]) parts.push(P('box', cx + lx, 0.14, lz, 0, 0.12, 2.7, 0.12, 0, col, 0, K.metal));
        for (const lz of [3.35, 4.95]) parts.push(P('box', cx, 1.2, lz, 0, 0.9, 0.1, 0.1, 0, col, 0, K.metal));
        for (const lx of [-0.38, 0.38]) parts.push(P('box', cx + lx, 2.84, 5.0, 0, 0.1, 0.16, 5.4, 0, col, 0, K.metal));      // boom out over the water and back over the yard
        parts.push(P('box', cx, 2.84, 2.75, 0, 0.86, 0.5, 0.9, 0, [0.88, 0.88, 0.86], 0, K.plain));                          // machinery house
        for (const lx of [-0.38, 0.38]) parts.push(P('box', cx + lx, 3.0, 3.6, 0, 0.08, 1.1, 0.08, 0, col, 0, K.metal));      // A-frame
        parts.push(P('box', cx, 2.6, 5.3 - k * 0.4, 0, 0.5, 0.22, 0.4, 0, [0.85, 0.75, 0.15], 0, K.metal));                   // trolley with cab
        parts.push(P('box', cx, 4.05, 3.6, 0, 0.12, 0.12, 0.12, 0, [1, 0.1, 0.05], 6, K.beacon, 0.6));
      });
      // the box yard: rows of stacks one to four high, with a yard gantry over each block
      const cc = [[0.7, 0.15, 0.1], [0.1, 0.3, 0.6], [0.9, 0.6, 0.1], [0.25, 0.5, 0.3], [0.85, 0.85, 0.85], [0.45, 0.2, 0.5], [0.2, 0.55, 0.65]];
      for (const bx0 of [-3.3, -0.2]) for (const bz0 of [-1.6, 0.9]) {
        for (let row = 0; row < 4; row++) for (let k = 0; k < 5; k++) {
          const h = 1 + ((r() * 4) | 0);
          for (let j = 0; j < h; j++) parts.push(P('box', bx0 + k * 0.62, 0.14 + j * 0.26, bz0 + row * 0.4, 0, 0.58, 0.25, 0.36, 0, cc[(r() * cc.length) | 0], 0, K.plain));
        }
        const gx = bx0 + 1.24, gz = bz0 + 0.6;
        for (const lx of [-1.6, 1.6]) for (const lz of [-0.75, 0.75]) parts.push(P('box', gx + lx, 0.14, gz + lz, 0, 0.08, 1.35, 0.08, 0, [0.95, 0.72, 0.1], 0, K.metal));
        for (const lz of [-0.75, 0.75]) parts.push(P('box', gx, 1.45, gz + lz, 0, 3.3, 0.12, 0.1, 0, [0.95, 0.72, 0.1], 0, K.metal));
      }
      // sheds, gate house, control tower, light masts
      parts.push(P('box', -2.3, 0.14, -3.2, 0, 3.2, 0.95, 1.3, 3, [0.62, 0.6, 0.56], 0, K.bld, 0, 0.5));
      parts.push(P('gable', -2.3, 1.09, -3.2, 0, 3.25, 0.34, 1.35, 0, [0.35, 0.42, 0.5], 0, K.plain));
      parts.push(P('box', 1.2, 0.14, -3.3, 0, 1.6, 0.6, 0.9, 1, [0.82, 0.83, 0.86], 0, K.bld, 0, 0.8));
      parts.push(P('box', 3.2, 0.14, -3.2, 0, 0.8, 2.4, 0.8, 1, [0.85, 0.86, 0.88], 0, K.bld, 0, 0.8));
      parts.push(P('box', 3.2, 2.54, -3.2, 0, 1.0, 0.5, 1.0, 0, [0.2, 0.35, 0.45], 0, K.metal));
      for (const [lx, lz] of [[-3.7, -0.1], [3.7, -0.1], [-3.7, 2.9], [3.7, 2.9]]) {
        parts.push(P('cyl', lx, 0.14, lz, 0, 0.09, 3.3, 0.09, 0, [0.55, 0.56, 0.58], 0, K.metal));
        parts.push(P('box', lx, 3.42, lz, 0, 0.42, 0.1, 0.18, 0, [1.0, 0.85, 0.6], 4, K.beacon));
      }
    } else if (t === 'tower') {
      parts.push(P('cyl', 0, 0, 0, 0, 0.9, 0.3, 0.9, 0, [0.6, 0.6, 0.6], 0, K.plain));
      parts.push(P('cyl', 0, 0, 0, 0, 0.42, 8.5, 0.42, 0, [0.78, 0.77, 0.74], 0, K.plain));
      parts.push(P('cyl', 0, 6.6, 0, 0, 1.5, 0.9, 1.5, 0, [0.3, 0.45, 0.55], 0, K.metal));
      parts.push(P('cyl', 0, 7.0, 0, 0, 1.56, 0.12, 1.56, 0, [1.0, 0.75, 0.45], 5, K.beacon));
      parts.push(P('cyl', 0, 7.5, 0, 0, 1.0, 0.4, 1.0, 0, [0.6, 0.62, 0.65], 0, K.metal));
      parts.push(P('cone', 0, 8.5, 0, 0, 0.18, 2.6, 0.18, 0, [0.75, 0.75, 0.78], 0, K.metal));
      parts.push(P('box', 0, 11.05, 0, 0, 0.1, 0.1, 0.1, 0, [1, 0.1, 0.05], 8, K.beacon, 0.6));
    }
    return { parts, smoke };
  }

  // real-world clutter on top of the massing: plinths, parapets, roof plant, balconies, garden fences
  function dress(g, b) {
    const r = LM.rng((b.seed * 7919 + b.level * 31) | 0);
    const add = [];
    const dark = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    for (const p of g.parts) {
      if (p.kind !== K.bld || p.mesh !== 'box' || p.rot) continue;
      const house = p.style === 5, ind = p.style === 3;
      const top = p.y + p.sy, hw = p.sx / 2, hd = p.sz / 2;
      if (p.y < 0.01 && !house) add.push(P('box', p.x, 0, p.z, 0, p.sx + 0.05, 0.1, p.sz + 0.05, 0, [0.5, 0.49, 0.46], 0, K.plain));
      if (!house && !ind) {
        const pc = dark(p.color, 0.8), t = 0.035, ph = 0.07;
        add.push(P('box', p.x, top, p.z + hd - t / 2, 0, p.sx, ph, t, 0, pc, 0, K.plain));
        add.push(P('box', p.x, top, p.z - hd + t / 2, 0, p.sx, ph, t, 0, pc, 0, K.plain));
        add.push(P('box', p.x + hw - t / 2, top, p.z, 0, t, ph, p.sz - 2 * t, 0, pc, 0, K.plain));
        add.push(P('box', p.x - hw + t / 2, top, p.z, 0, t, ph, p.sz - 2 * t, 0, pc, 0, K.plain));
        // cornice: a thin projecting band just under the parapet
        add.push(P('box', p.x, top - 0.05, p.z, 0, p.sx + 0.04, 0.035, p.sz + 0.04, 0, dark(p.color, 0.92), 0, K.plain));
      }
      // roof plant on big flat roofs
      if (!house && p.sx * p.sz > 1.1 && p.sy > 0.6) {
        const n = 2 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++) {
          const ax = p.x + (r() - 0.5) * (p.sx - 0.4), az = p.z + (r() - 0.5) * (p.sz - 0.4);
          add.push(P('box', ax, top, az, 0, 0.16, 0.09, 0.12, 0, [0.62, 0.63, 0.64], 0, K.metal));
          add.push(P('cyl', ax + 0.03, top + 0.09, az, 0, 0.07, 0.015, 0.07, 0, [0.25, 0.26, 0.27], 0, K.metal));
        }
        if (r() < 0.6) add.push(P('box', p.x + (r() - 0.5) * 0.3, top, p.z + (r() - 0.5) * 0.3, 0, 0.3, 0.2, 0.26, 0, dark(p.color, 0.85), 0, K.plain));
        for (let k = 0; k < 2; k++) add.push(P('cyl', p.x + (r() - 0.5) * (p.sx - 0.3), top, p.z + (r() - 0.5) * (p.sz - 0.3), 0, 0.035, 0.14, 0.035, 0, [0.5, 0.5, 0.5], 0, K.metal));
      }
      // balconies on residential blocks (street side and back)
      if (b.type === 'R' && (p.style === 0 || p.style === 4) && p.sy > 0.9 && p.sy < 5) {
        const fh = 0.33, floors = Math.floor(p.sy / fh);
        const glassRail = r() < 0.5;
        for (const side of [1, -1]) for (let f = 1; f < floors; f++) for (const ox of [-0.27, 0.27]) {
          const y = p.y + f * fh, zf = p.z + side * (hd + 0.05);
          add.push(P('box', p.x + ox * p.sx, y, zf, 0, p.sx * 0.3, 0.02, 0.1, 0, [0.7, 0.69, 0.66], 0, K.plain));
          add.push(P('box', p.x + ox * p.sx, y + 0.02, zf + side * 0.045, 0, p.sx * 0.3, 0.08, 0.01, 0, glassRail ? [0.25, 0.32, 0.36] : [0.18, 0.18, 0.19], 0, K.metal));
        }
      }
      // garden fence round small houses
      if (house) {
        const fz = 0.92, fc = r() < 0.5 ? [0.85, 0.84, 0.8] : [0.2, 0.32, 0.14];
        add.push(P('box', -0.48, 0, fz, 0, 0.9, 0.09, 0.03, 0, fc, 0, K.plain));
        add.push(P('box', 0.72, 0, fz, 0, 0.5, 0.09, 0.03, 0, fc, 0, K.plain));
      }
    }
    g.parts.push(...add);
    return g;
  }

  function genRuin(b, r) {
    const parts = [], smoke = [];
    const S = b.size * TILE * 0.42;
    const grey = [[0.52, 0.5, 0.47], [0.45, 0.42, 0.38], [0.6, 0.56, 0.5]];
    const brick = [[0.55, 0.32, 0.24], [0.6, 0.55, 0.48], [0.35, 0.33, 0.31]];
    for (let k = 0; k < 4 + b.size * 4; k++) {
      const x = (r() - 0.5) * S * 1.6, z = (r() - 0.5) * S * 1.6, w = 0.3 + r() * 0.5 * b.size;
      parts.push(P('cone', x, 0, z, r() * 6, w * 1.3, 0.3 + r() * (0.35 + 0.2 * Math.min(3, b.level)), w * 1.2, 0, pick(r() < 0.5 ? grey : brick, r), 0, K.plain));
    }
    // standing pieces of the old facade, windows and all
    for (let k = 0; k < 1 + Math.min(2, b.level); k++) {
      const x = (r() - 0.5) * S, z = (r() - 0.5) * S, h = 0.5 + r() * 0.5 * Math.min(4, b.level + 1);
      parts.push(P('box', x, 0, z, r() * 3, 0.5 + r() * 0.7, h, 0.12, 1, [0.72, 0.68, 0.62], 0, K.bld, 0, 0));
    }
    for (let k = 0; k < 2 + b.size * 2; k++) {
      const x = (r() - 0.5) * S * 1.5, z = (r() - 0.5) * S * 1.5;
      parts.push(P('box', x, 0, z, r() * 3, 0.15 + r() * 0.4, 0.1 + r() * 0.25, 0.12 + r() * 0.5, 0, pick(grey, r), 0, K.plain));
    }
    // a broken wall stub and a bent beam
    parts.push(P('box', -S * 0.4, 0, -S * 0.3, 0, S * 0.8, 0.25 + 0.25 * Math.min(3, b.level), 0.12, 4, [0.62, 0.58, 0.52], 0, K.plain));
    parts.push(P('box', S * 0.3, 0, S * 0.2, 0.6, 0.06, 0.4 + r() * 0.4, 0.06, 0, [0.45, 0.25, 0.15], 0, K.metal));
    parts.push(P('box', 0, 0, S * 0.6, 0, S * 1.6, 0.5, 0.04, 0, [0.95, 0.75, 0.1], 0, K.plain));
    if ((b.ruinT || 0) < 1) smoke.push([0, 0.3, 0, 1.0, 5]);
    return { parts, smoke };
  }

  function genBuilding(b) {
    if (b.ruin) return genRuin(b, LM.rng((b.seed * 977) | 0));
    const r = LM.rng((b.seed * 1000 + b.level * 77 + b.size * 13) | 0);
    if (b.type === 'R') return dress(genR(b, r), b);
    if (b.type === 'C') return dress(genC(b, r), b);
    if (b.type === 'I') return dress(genI(b, r), b);
    return genService(b, r);
  }
  LM.genBuilding = genBuilding;

  // ---------------------------------------------------------------- instance lists
  class InstList {
    constructor() { this.arr = new Float32Array(STRIDE * 256); this.n = 0; }
    clear() { this.n = 0; }
    push(x, y, z, rot, sx, sy, sz, style, r, g, b, emis, seed, p1, lit, kind) {
      if ((this.n + 1) * STRIDE > this.arr.length) { const a = new Float32Array(this.arr.length * 2); a.set(this.arr); this.arr = a; }
      const o = this.n * STRIDE, A = this.arr;
      A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = rot;
      A[o + 4] = sx; A[o + 5] = sy; A[o + 6] = sz; A[o + 7] = style;
      A[o + 8] = r; A[o + 9] = g; A[o + 10] = b; A[o + 11] = emis;
      A[o + 12] = seed; A[o + 13] = p1; A[o + 14] = lit; A[o + 15] = kind;
      this.n++;
    }
  }
  LM.InstList = InstList;
  const MESHES = ['box', 'gable', 'cyl', 'cone', 'cooling', 'treeD', 'treeC', 'car', 'lamp', 'panel', 'quad', 'palm', 'umbrella', 'crane', 'pole', 'ferris', 'ferrisCar', 'ferrisStand', 'bowl', 'dome', 'plane'];
  LM.OBJ_MESHES = MESHES;

  class Scene {
    constructor() {
      this.lists = {};
      MESHES.forEach(m => this.lists[m] = new InstList());
      this.roads = new InstList();
      this.emitters = [];
      this.data = new Uint8Array(N * N * 4);
      this.preview = new Uint8Array(N * N);
      this.animating = false;
      this.growing = false;
      this.cache = new Map();
    }

    rebuild(city, now) {
      for (const m in this.lists) this.lists[m].clear();
      this.roads.clear();
      this.emitters = [];
      this.animating = false;
      const world = city.world;
      // buildings
      const seen = new Set();
      for (const b of city.buildings.values()) {
        seen.add(b.id);
        const key = b.type + b.level + ':' + b.size + ':' + b.variant + (b.ruin ? ':R' + Math.min(1, b.ruinT || 0) : '');
        let g = this.cache.get(b.id);
        if (!g || g.key !== key) {
          const upgrade = !!g;
          g = genBuilding(b); g.key = key; this.cache.set(b.id, g);
          g.H = 0.5; for (const p of g.parts) if (p.kind === K.bld || p.kind === K.plain) g.H = Math.max(g.H, p.y + p.sy);
          if (upgrade && b.level >= 2 && b.born !== -2) g.cons = now;
        }
        // big or upgraded buildings go up behind scaffolding with a tower crane first
        if (g.cons === undefined) g.cons = (b.born === -1 && (b.level >= 2 || b.size >= 2) && !LM.SERVICE.includes(b.type)) ? now : -1;
        if (g.cons >= 0) {
          let H = 0.5;
          for (const p of g.parts) if (p.kind === K.bld || p.kind === K.plain) H = Math.max(H, p.y + p.sy);
          const dur = 4 + Math.min(8, H * 0.9);
          const pr = (now - g.cons) / dur;
          if (pr < 1) {
            this.animating = true;
            const [cx, cz] = [(b.x + b.size / 2 - N / 2) * TILE, (b.z + b.size / 2 - N / 2) * TILE];
            const fw = b.size * TILE * 0.8, hh = Math.max(0.3, H * Math.min(1, 0.08 + pr * 1.05));
            this.lists.box.push(cx, 0, cz, b.rot, fw, hh, fw, 0, 0.12, 0.2, 0.55, 0, b.seed, 0, 0, K.scaffold);
            if (H > 1.2) {
              const mx = cx + fw * 0.62, mz = cz - fw * 0.62, mh = Math.max(hh, H) + 0.9;
              this.lists.box.push(mx, 0, mz, 0, 0.14, mh, 0.14, 1, 0.95, 0.78, 0.1, 0, b.seed, 0, 0, K.crane);
              this.lists.crane.push(mx, mh, mz, b.seed * 6.28, 1, 1, 1, 0, 0.95, 0.78, 0.1, 0, b.seed, 0.25 + (b.seed % 0.2), 0, K.crane);
            }
            continue;
          }
          g.cons = -1; b.born = now;
        }
        if (b.born === -1) b.born = now;
        const age = b.born < 0 ? 99 : now - b.born;
        const t = LM.clamp(age / 1.4, 0, 1);
        if (t < 1) { this.animating = true; this.growing = true; }
        const e = t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) + Math.sin(t * Math.PI) * 0.06;
        const [cx, cz] = [(b.x + b.size / 2 - N / 2) * TILE, (b.z + b.size / 2 - N / 2) * TILE];
        const c = Math.cos(b.rot), s = Math.sin(b.rot);
        const occ = b.type === 'R' || b.type === 'C' || b.type === 'I' ? (b.powered ? 1 : 0.06) : (b.powered ? 1 : 0.1);
        for (const p of g.parts) {
          const wx = cx + c * p.x + s * p.z, wz = cz - s * p.x + c * p.z;
          const isBld = p.kind === K.bld || p.kind === K.plain || p.kind === K.metal;
          const ey = isBld ? e : Math.min(1, e * 1.3);
          let emis = p.emis;
          if ((p.kind === K.beacon || p.kind === K.plain) && !b.powered) emis *= 0.0;
          this.lists[p.mesh].push(wx, p.y * ey, wz, b.rot + p.rot, p.sx, Math.max(0.001, p.sy * ey), p.sz, p.style,
            p.color[0], p.color[1], p.color[2], emis, (b.seed * 0.618 + p.x * 3.1 + p.y) % 1, p.p1, p.lit * occ, p.kind);
        }
        if (t >= 1) for (const sm of g.smoke) {
          if (!b.powered && b.type !== 'plaza' && !b.ruin) continue;
          this.emitters.push({ x: cx + c * sm[0] + s * sm[2], y: sm[1], z: cz - s * sm[0] + c * sm[2], rate: sm[3], type: sm[4] || 0 });
        }
      }
      for (const id of this.cache.keys()) if (!seen.has(id)) this.cache.delete(id);

      // roads, bridges, lamps, trees
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        const i = z * N + x;
        const [wx, wz] = LM.tileCenter(x, z);
        if (city.road[i]) {
          let mask = 0;
          LM.DIRS.forEach(([dx, dz], k) => { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N && city.road[Z * N + X]) mask |= 1 << k; });
          const land = city.type[i] === LM.T_LAND, hw = city.road[i] === 2;
          const ry = land ? 0.012 : 0.03;
          // a level crossing: the road shader lays the track flush into the road
          let rmask = 0;
          if (!hw && city.rail && city.rail[i]) LM.DIRS.forEach(([dx, dz], k) => { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N && city.rail[Z * N + X]) rmask |= 1 << k; });
          this.roads.push(wx, ry, wz, 0, 1, 1, 1, 0, 0, 0, 0, 0, mask, LM.hash2(x, z, 3), hw ? 2 : (city.rail && city.rail[i] ? 3 : 0), rmask || (city.rail && city.rail[i] ? 5 : 0));
          if (hw) {
            // median barrier, guard rails and twin lamps on the straights
            const ns = mask === 5 || mask === 1 || mask === 4, ew = mask === 10 || mask === 2 || mask === 8;
            if (ns || ew) {
              const bx = ns ? 0.075 : TILE, bz = ns ? TILE : 0.075;
              this.lists.box.push(wx, ry, wz, 0, bx, 0.1, bz, 0, 0.66, 0.65, 0.62, 0, 0.2, 0, 0, K.plain);
              for (const sd of [-1, 1]) {
                const gx = ns ? wx + sd * 0.93 : wx, gz = ns ? wz : wz + sd * 0.93;
                this.lists.box.push(gx, ry + 0.035, gz, 0, ns ? 0.03 : TILE, 0.055, ns ? TILE : 0.03, 0, 0.72, 0.73, 0.75, 0, 0, 0, 0, K.metal);
              }
              if (((x + z) & 1) === 0) for (const sd of [-1, 1]) {
                const rot = ns ? (sd > 0 ? 0 : Math.PI) : (sd > 0 ? -Math.PI / 2 : Math.PI / 2);
                this.lists.lamp.push(wx, ry + 0.1, wz, rot, 1.25, 1.25, 1.25, 0, 0.2, 0.2, 0.2, 0, 0, 0, 0, K.lamp);
              }
            }
          }
          if (!land) {
            const deep = hw ? 0.62 : 0.34;
            this.lists.box.push(wx, 0.02 - deep, wz, 0, TILE, deep, TILE, 0, 0.55, 0.54, 0.52, 0, 0.3, 0, 0, K.plain);
            const gh = world.ground(wx, wz);
            if (gh < 0.02 - deep - 0.08 && (hw || ((x + z) & 1) === 0)) {
              const top = 0.02 - deep;
              if (hw) {
                // twin columns with a cap beam
                const ns = (mask & 5) && !(mask & 10);
                for (const sd of [-0.55, 0.55]) this.lists.cyl.push(wx + (ns ? sd : 0), gh, wz + (ns ? 0 : sd), 0, 0.42, top - gh, 0.42, 0, 0.56, 0.55, 0.53, 0, 0.1, 0, 0, K.plain);
                this.lists.box.push(wx, top - 0.18, wz, 0, ns ? 1.9 : 0.5, 0.18, ns ? 0.5 : 1.9, 0, 0.5, 0.49, 0.47, 0, 0.2, 0, 0, K.plain);
              } else this.lists.cyl.push(wx, gh, wz, 0, 0.5, top - gh, 0.5, 0, 0.5, 0.5, 0.48, 0, 0.1, 0, 0, K.plain);
            }
            // railings
            if (!(mask & 2) || !(mask & 8)) { } // EW ends: no rail
            if ((mask & 5) && !(mask & 10)) { this.lists.box.push(wx - 0.96, 0.03, wz, 0, 0.06, 0.18, TILE, 0, 0.7, 0.7, 0.7, 0, 0, 0, 0, K.metal); this.lists.box.push(wx + 0.96, 0.03, wz, 0, 0.06, 0.18, TILE, 0, 0.7, 0.7, 0.7, 0, 0, 0, 0, K.metal); }
            if ((mask & 10) && !(mask & 5)) { this.lists.box.push(wx, 0.03, wz - 0.96, 0, TILE, 0.18, 0.06, 0, 0.7, 0.7, 0.7, 0, 0, 0, 0, K.metal); this.lists.box.push(wx, 0.03, wz + 0.96, 0, TILE, 0.18, 0.06, 0, 0.7, 0.7, 0.7, 0, 0, 0, 0, K.metal); }
          }
          if (((x + z) & 1) === 0) {
            // lamp at a sidewalk corner not crossed by an arm
            const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
            const cr = corners[(x * 3 + z) & 3];
            const lx = wx + cr[0] * 0.84, lz = wz + cr[1] * 0.84;
            const rot = Math.atan2(cr[1], -cr[0]);
            this.lists.lamp.push(lx, land ? 0.01 : 0.03, lz, rot, 1, 1, 1, 0, 0.2, 0.2, 0.2, 0, 0, 0, 0, K.lamp);
          }
        }
        const tc = city.tree[i];
        if (tc && !city.road[i] && !city.bld[i]) {
          for (let k = 0; k < tc; k++) {
            const h1 = LM.hash2(x * 3 + k, z * 5 + k, 11), h2 = LM.hash2(x * 7 + k, z * 2 + k, 12), h3 = LM.hash2(x + k * 9, z, 13);
            const px = wx + (h1 - 0.5) * 1.5, pz = wz + (h2 - 0.5) * 1.5;
            const gy = world.ground(px, pz);
            if (gy < LM.WATER_Y + 0.1) continue;
            const con = gy > 2.5 ? h3 < 0.75 : h3 < 0.25;
            const sc = 0.85 + h3 * 0.6;
            const col = con ? PAL.conifer[(h1 * 3) | 0] : PAL.leaf[(h2 * 5) | 0];
            this.lists[con ? 'treeC' : 'treeD'].push(px, gy - 0.02, pz, h1 * 6.28, sc, sc * (con ? 1.4 : 1.1), sc, con ? 1 : 0, col[0], col[1], col[2], 0, h2, 0, 0, K.tree);
          }
        }
      }
      // railways: track tiles drawn by the road shader (rail flag), catenary masts
      if (city.rail) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        const i = z * N + x;
        if (!city.rail[i] || city.road[i]) continue;   // crossings are drawn with the road
        const [wx, wz] = LM.tileCenter(x, z);
        let mask = 0;
        LM.DIRS.forEach(([dx, dz], k) => { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N && city.rail[Z * N + X]) mask |= 1 << k; });
        const wet = city.type[i] === LM.T_WATER;
        const gy = wet ? 0.034 : 0.016;
        this.roads.push(wx, gy, wz, 0, 1, 1, 1, 0, 0, 0, 0, 0, mask, LM.hash2(x, z, 5), 1, 0);
        if (wet) {
          // rail bridge: deck, a pier on every other span, low parapets
          this.lists.box.push(wx, -0.3, wz, 0, 1.15, 0.33, 1.15, 0, 0.5, 0.48, 0.46, 0, 0.3, 0, 0, K.plain);
          const gh = world.ground(wx, wz);
          if (gh < -0.4 && ((x + z) & 1) === 0) this.lists.cyl.push(wx, gh, wz, 0, 0.44, -0.3 - gh, 0.44, 0, 0.5, 0.49, 0.47, 0, 0.1, 0, 0, K.plain);
          const ns = (mask & 5) && !(mask & 10);
          for (const sd of [-0.56, 0.56]) this.lists.box.push(wx + (ns ? sd : 0), 0.03, wz + (ns ? 0 : sd), 0, ns ? 0.04 : TILE, 0.07, ns ? TILE : 0.04, 0, 0.6, 0.6, 0.58, 0, 0, 0, 0, K.plain);
        }
        if ((x + z) & 1) continue;
        if (mask === 5 || mask === 1 || mask === 4) this.lists.pole.push(wx - 0.62, gy, wz, 0, 1, 1, 1, 0, 0.42, 0.44, 0.46, 0, 0, 0, 0, K.metal);
        else if (mask === 10 || mask === 2 || mask === 8) this.lists.pole.push(wx, gy, wz - 0.62, -Math.PI / 2, 1, 1, 1, 0, 0.42, 0.44, 0.46, 0, 0, 0, 0, K.metal);
      }
      // beaches: palms, parasols, boardwalks, lifeguard huts and the odd pier (kept clear around harbors)
      const dockClear = new Uint8Array(N * N);
      for (const hb of city.buildings.values()) {
        if (hb.type !== 'harbor' && hb.type !== 'port') continue;
        for (let z = hb.z - 3; z <= hb.z + hb.size + 2; z++) for (let x = hb.x - 3; x <= hb.x + hb.size + 2; x++) if (x >= 0 && z >= 0 && x < N && z < N) dockClear[z * N + x] = 1;
      }
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        const i = z * N + x;
        if (city.type[i] !== LM.T_SHORE || city.road[i] || city.bld[i] || dockClear[i] || (city.rail && city.rail[i])) continue;
        const [wx, wz] = LM.tileCenter(x, z);
        const nb = LM.DIRS.map(([dx, dz]) => { const X = x + dx, Z = z + dz; return (X >= 0 && Z >= 0 && X < N && Z < N) ? city.type[Z * N + X] : LM.T_WATER; });
        const h1 = LM.hash2(x, z, 41), h2 = LM.hash2(x, z, 42), h3 = LM.hash2(x, z, 43), h4 = LM.hash2(x, z, 44);
        const nearWater = nb.includes(LM.T_WATER);
        const np = h1 < 0.55 ? 1 + (h2 < 0.4 ? 1 : 0) : 0;
        for (let k = 0; k < np; k++) {
          const a = LM.hash2(x + k * 7, z, 45), d = LM.hash2(x, z + k * 7, 46);
          const px = wx + (a - 0.5) * 1.6, pz = wz + (d - 0.5) * 1.6, gy = world.ground(px, pz);
          if (gy < LM.WATER_Y + 0.08) continue;
          this.lists.palm.push(px, gy - 0.02, pz, a * 6.28, 0.9 + d * 0.4, 0.9 + d * 0.5, 0.9 + d * 0.4, 1, 0.22, 0.42, 0.1, 0, d, 0, 2, K.tree);
        }
        if (nearWater && h2 < 0.5) {
          const cols = [[0.95, 0.2, 0.15], [0.1, 0.45, 0.9], [0.98, 0.75, 0.1], [0.15, 0.7, 0.55], [0.95, 0.4, 0.6]];
          const nu = 1 + ((h3 * 3) | 0);
          for (let k = 0; k < nu; k++) {
            const a = LM.hash2(x + k * 3, z + 1, 47), d = LM.hash2(x + 2, z + k * 3, 48);
            const px = wx + (a - 0.5) * 1.5, pz = wz + (d - 0.5) * 1.5, gy = world.ground(px, pz);
            if (gy < LM.WATER_Y + 0.05) continue;
            const c = cols[((a * 17) | 0) % cols.length];
            this.lists.umbrella.push(px, gy, pz, d * 6.28, 1, 1, 1, 0, c[0], c[1], c[2], 0, a, 0, 0, K.summer);
          }
        }
        if (h4 < 0.05 && nearWater) {
          const gy = world.ground(wx, wz);
          const c = [0.95, 0.95, 0.92];
          for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) this.lists.box.push(wx + dx, gy, wz + dz, 0, 0.04, 0.55, 0.04, 0, 0.85, 0.85, 0.82, 0, 0, 0, 0, K.plain);
          this.lists.box.push(wx, gy + 0.55, wz, h3 * 6.28, 0.55, 0.32, 0.55, 0, 0.2, 0.55, 0.85, 0, 0, 0, 0, K.plain);
          this.lists.gable.push(wx, gy + 0.87, wz, h3 * 6.28, 0.62, 0.18, 0.62, 0, 0.92, 0.2, 0.15, 0, 0, 0, 0, K.plain);
          void c;
        }
        // boardwalk where the sand meets land
        nb.forEach((t, k) => {
          if (t !== LM.T_LAND) return;
          const [dx, dz] = LM.DIRS[k];
          const ex = wx + dx * 0.78, ez = wz + dz * 0.78, gy = Math.max(world.ground(ex, ez), LM.WATER_Y + 0.2);
          this.lists.box.push(ex, gy - 0.03, ez, 0, dx ? 0.45 : TILE, 0.08, dz ? 0.45 : TILE, 2, 0.55, 0.4, 0.26, 0, 0, 0, 0, K.decal);
        });
        // occasional pier out over the water
        const wd = nb.findIndex(t => t === LM.T_WATER);
        if (h3 > 0.965 && wd >= 0) {
          const [dx, dz] = LM.DIRS[wd];
          const len = 3.2 + h1 * 2.5, deckY = LM.WATER_Y + 0.28;
          const cx = wx + dx * (len / 2 + 0.3), cz = wz + dz * (len / 2 + 0.3);
          this.lists.box.push(cx, deckY, cz, 0, dx ? len : 0.5, 0.06, dz ? len : 0.5, 2, 0.5, 0.36, 0.22, 0, 0, 0, 0, K.decal);
          for (let s = 0; s <= len; s += 0.8) for (const o of [-0.22, 0.22]) {
            const px = wx + dx * (s + 0.3) + (dz ? o : 0), pz = wz + dz * (s + 0.3) + (dx ? o : 0);
            this.lists.cyl.push(px, LM.WATER_Y - 0.6, pz, 0, 0.06, 0.9, 0.06, 0, 0.3, 0.24, 0.18, 0, 0, 0, 0, K.plain);
          }
          const ex = wx + dx * (len + 0.1), ez = wz + dz * (len + 0.1);
          this.lists.box.push(ex, deckY + 0.06, ez, 0, 0.42, 0.3, 0.42, 5, 0.9, 0.88, 0.8, 0, h2, 0, 0.6, K.bld);
          this.lists.gable.push(ex, deckY + 0.36, ez, dx ? Math.PI / 2 : 0, 0.48, 0.16, 0.48, 0, 0.2, 0.45, 0.75, 0, 0, 0, 0, K.plain);
        }
      }
      // forested margin: decorate the land outside the playable area once
      if (!this.margin) this.margin = this.buildMargin(world);
      const ml = this.margin;
      for (const t of ml) this.lists[t[0]].push(t[1], t[2], t[3], t[4], t[5], t[6], t[5], t[0] === 'treeC' ? 1 : 0, t[7], t[8], t[9], 0, t[10], 0, 0, K.tree);
    }

    buildMargin(world) {
      const out = [];
      const M = 20;
      for (let z = -M; z < N + M; z++) for (let x = -M; x < N + M; x++) {
        if (x >= 0 && z >= 0 && x < N && z < N) continue;
        const d = LM.fbm(x * 0.09 + 40, z * 0.09 + 40, world.seed + 5, 4);
        if (d < 0.5) continue;
        const cnt = d > 0.6 ? 2 : 1;
        for (let k = 0; k < cnt; k++) {
          const h1 = LM.hash2(x * 3 + k, z * 5 + k, 21), h2 = LM.hash2(x * 7 + k, z * 2 + k, 22), h3 = LM.hash2(x + k * 9, z, 23);
          const [wx, wz] = LM.tileCenter(x, z);
          const px = wx + (h1 - 0.5) * 1.6, pz = wz + (h2 - 0.5) * 1.6;
          const gy = world.ground(px, pz);
          if (gy < LM.WATER_Y + 0.15) continue;
          const con = h3 < 0.55;
          const sc = 0.9 + h3 * 0.6;
          const col = con ? PAL.conifer[(h1 * 3) | 0] : PAL.leaf[(h2 * 5) | 0];
          out.push([con ? 'treeC' : 'treeD', px, gy - 0.02, pz, h1 * 6.28, sc, sc * (con ? 1.4 : 1.1), col[0], col[1], col[2], h2]);
        }
      }
      return out;
    }

    // per-tile data texture (zone/road/terrain bits, overlay value, utility flags, preview)
    buildData(city, overlay, now) {
      const D = this.data;
      for (let i = 0; i < N * N; i++) {
        const t = city.type[i];
        let r = city.zone[i] | (city.road[i] ? 4 : 0) | (t === LM.T_WATER ? 8 : 0) | (t === LM.T_HILL ? 16 : 0);
        const b = city.bld[i] && city.buildings.get(city.bld[i]);
        let bb = (city.power[i] ? 1 : 0) | (city.water[i] ? 2 : 0);
        if (b) {
          const svc = LM.SERVICE.includes(b.type);
          if (b.type === 'park' || b.type === 'plaza') r |= 32;
          else if (svc) r |= 64;
          else {
            bb |= 4;
            if (!b.powered && b.born >= -1 && now - b.born > 3) bb |= 8;
            if (b.type !== 'R' || b.level >= 3) bb |= 16;
          }
          // a building has power or water only if the supply reached it: pipes and lines can reach
          // a tile while the plant has nothing left to give, so the tile's own reach is not enough
          const park = b.type === 'park' || b.type === 'plaza' || b.type === 'busstop';
          bb &= ~3;
          if (b.powered) bb |= 1;
          if (b.watered) bb |= 2;
          // the same buildings the map's "go to places lacking it" counts
          if (!park && !b.ruin) {
            if (!b.powered) bb |= 64;
            if (!b.watered && !svc && b.level >= 2) bb |= 32;
          }
        }
        // the other maps: 0 = fine ... 0.85 = where the jump button counts a problem ... 1 = worst
        const bad = (v, thr, worst) => v <= thr ? 0.84 * Math.max(0, v) / thr : 0.85 + 0.15 * Math.min(1, (v - thr) / Math.max(1, worst - thr));
        let g = 0;
        if (overlay === 3) g = bad(255 - city.value[i], 255 - 60, 255);
        else if (overlay === 4) g = bad(city.poll[i], 45, 255);
        else if (overlay === 5) g = bad(city.crime[i], 140, 255);
        else if (overlay === 6) g = bad(255 - city.serv[i], 255 - 70, 255);
        else if (overlay === 7) g = bad(city.congest[i], 140, 255);
        g = Math.round(g * 255);
        D[i * 4] = r; D[i * 4 + 1] = g; D[i * 4 + 2] = bb; D[i * 4 + 3] = this.preview[i];
      }
    }
  }
  LM.Scene = Scene;
})(window.LM);
