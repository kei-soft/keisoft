// Lumenmere — vehicles on the road graph and smoke/steam particles
'use strict';
(function (LM) {
  const N = LM.N;
  const DIRS = LM.DIRS;
  const LANE = 0.34;
  // real-world paint mix: [r, g, b, metallic, weight]
  const PAINTS = [
    [0.82, 0.82, 0.80, 0, 16], [0.74, 0.74, 0.71, 1, 8], [0.012, 0.013, 0.015, 1, 10], [0.02, 0.02, 0.022, 0, 6],
    [0.52, 0.53, 0.55, 1, 12], [0.16, 0.17, 0.18, 1, 10], [0.28, 0.29, 0.31, 1, 6], [0.38, 0.015, 0.02, 1, 6],
    [0.03, 0.07, 0.24, 1, 6], [0.02, 0.03, 0.08, 1, 3], [0.42, 0.37, 0.29, 1, 3], [0.04, 0.12, 0.07, 1, 2],
    [0.7, 0.2, 0.02, 0, 2], [0.1, 0.32, 0.45, 1, 2],
  ];
  const PW = PAINTS.reduce((a, p) => a + p[4], 0);
  // everyday vehicle mix: [type index, weight] — sedan, hatchback, SUV, van, truck, motorcycle
  const MIX = [[0, 0.29], [1, 0.18], [2, 0.24], [3, 0.09], [4, 0.1], [9, 0.1]];
  const T_BUS = 5, T_FIRE = 6, T_POLICE = 7, T_AMB = 8, T_MOTO = 9;
  // car-following (intelligent driver model), world units (1 m = CAR_K) and seconds
  const IDM = { A: 0.9, B: 1.6, S0: 0.16, T: 0.85, DMAX: 7 };
  // signal cycle: axis 0 (N-S) green, yellow, all red, axis 1 (E-W) green, yellow, all red
  const SG = 10, SY = 2.6, SR = 1.6, CYCLE = 2 * (SG + SY + SR);
  const MOTO_PAINT = [[0.6, 0.03, 0.03], [0.02, 0.02, 0.02], [0.05, 0.15, 0.55], [0.85, 0.85, 0.85], [0.9, 0.5, 0.02], [0.1, 0.4, 0.12]];
  const BUS_PAINT = [[0.08, 0.42, 0.22], [0.06, 0.25, 0.6], [0.75, 0.12, 0.08], [0.9, 0.6, 0.05]];

  function bez(E, c1, c2, X, t) {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * E[0] + b * c1[0] + c * c2[0] + d * X[0], a * E[1] + b * c1[1] + c * c2[1] + d * X[1]];
  }

  class Traffic {
    constructor() { this.cars = []; this.parts = []; this.list = new LM.InstList(); this.lists = LM.CAR_TYPES.map(() => new LM.InstList()); this.trains = []; this.boats = []; this.trainLists = [new LM.InstList(), new LM.InstList()]; this.boatLists = [new LM.InstList(), new LM.InstList()]; this.trainAcc = 0; this.peds = []; this.pedList = new LM.InstList(); this.pedAcc = 0; this.smokeList = new LM.InstList(); this.rnd = LM.rng(99); this.spawnAcc = 0; this.carId = 0; this.sigList = new LM.InstList(); this.xingList = new LM.InstList(); this.waiting = new Map(); this.xingAt = new Map(); this.bells = []; }

    reset() { this.cars = []; this.parts = []; this.trains = []; this.boats = []; this.peds = []; this.deep = null; }

    roadMask(city, x, z) {
      let m = 0;
      DIRS.forEach(([dx, dz], k) => { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N && city.road[Z * N + X]) m |= 1 << k; });
      return m;
    }

    chooseOut(city, car) {
      if (car.route && car.route.length) {
        const nt = car.route[0], tx = nt % N, tz = (nt / N) | 0;
        for (let k = 0; k < 4; k++) if (car.x + DIRS[k][0] === tx && car.z + DIRS[k][1] === tz) return k;
        car.route = null;
      }
      const m = this.roadMask(city, car.x, car.z);
      const back = (car.din + 2) & 3;
      const opts = [];
      for (let k = 0; k < 4; k++) if ((m >> k) & 1 && k !== back) opts.push(k);
      if (!opts.length) return (m >> back) & 1 ? back : back;
      // prefer going straight a bit
      if (opts.includes(car.din) && this.rnd() < 0.55) return car.din;
      return opts[(this.rnd() * opts.length) | 0];
    }

    setupPath(car) {
      const [cx, cz] = LM.tileCenter(car.x, car.z);
      const di = DIRS[car.din], dout = DIRS[car.dout];
      const ri = [-di[1], di[0]], ro = [-dout[1], dout[0]];
      const E = [cx - di[0] + ri[0] * LANE, cz - di[1] + ri[1] * LANE];
      const X = [cx + dout[0] + ro[0] * LANE, cz + dout[1] + ro[1] * LANE];
      const uturn = car.dout === ((car.din + 2) & 3);
      const straight = car.dout === car.din;
      const k = uturn ? 1.1 : straight ? 0.66 : 0.55;
      car.E = E; car.X = X;
      car.c1 = [E[0] + di[0] * k, E[1] + di[1] * k];
      car.c2 = [X[0] - dout[0] * k, X[1] - dout[1] * k];
      let len = 0, p = E;
      for (let s = 1; s <= 6; s++) { const q = bez(E, car.c1, car.c2, X, s / 6); len += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
      car.len = len;
    }

    junction(city, i) { return this.junc && this.junc[i] === 1; }
    // signal state for a junction tile and an axis (0 N-S, 1 E-W): 2 green, 1 yellow, 0 red; and time left in it
    signal(i, axis) {
      const off = ((i * 2654435761) >>> 0) % 1000 / 1000 * CYCLE;
      let u = (this.sigT + off) % CYCLE;
      if (axis === 1) u = (u + SG + SY + SR) % CYCLE;
      if (u < SG) return [2, SG - u];
      if (u < SG + SY) return [1, SG + SY - u];
      return [0, CYCLE - u];
    }
    walk(i, axis) {
      const [s, left] = this.signal(i, axis);
      if (s !== 2) return 0;
      return left > 4 ? 1 : 2;            // 1 walk, 2 hurry (flashing): don't start crossing
    }

    pickType() {
      let r = this.rnd();
      for (const [ti, w] of MIX) { if (r < w) return ti; r -= w; }
      return 0;
    }
    spawn(city, roadTiles, forced) {
      if (!roadTiles.length) return;
      let i, x, z;
      if (forced && forced.near) {
        // a road tile close to the station the vehicle belongs to
        const [bx, bz] = forced.near;
        for (let k = 0; k < 20; k++) {
          const X = bx + ((this.rnd() * 13) | 0) - 6, Z = bz + ((this.rnd() * 13) | 0) - 6;
          if (X >= 0 && Z >= 0 && X < N && Z < N && city.road[Z * N + X]) { x = X; z = Z; break; }
        }
      }
      if (x === undefined) { i = roadTiles[(this.rnd() * roadTiles.length) | 0]; x = i % N; z = (i / N) | 0; }
      i = z * N + x;
      if (this.junction(city, i)) return null;
      // never appear on a level crossing or right beside one
      if (this.xingAt.size) for (const [dx, dz] of [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]]) if (this.xingAt.has((z + dz) * N + x + dx)) return null;
      const m = this.roadMask(city, x, z);
      if (!m) return null;
      // the direction of travel on entry: the tile behind must be road too
      const opts = [];
      for (let k = 0; k < 4; k++) if ((m >> ((k + 2) & 3)) & 1) opts.push(k);
      if (!opts.length) return null;
      const din = opts[(this.rnd() * opts.length) | 0];
      const type = forced ? forced.type : this.pickType();
      const T = LM.CAR_TYPES[type];
      let paint;
      if (type === T_FIRE) paint = [0.62, 0.03, 0.02, 0];
      else if (type === T_POLICE || type === T_AMB) paint = [0.88, 0.88, 0.86, 0];
      else if (type === T_BUS) paint = BUS_PAINT[(this.rnd() * BUS_PAINT.length) | 0].concat(0);
      else if (type === T_MOTO) paint = MOTO_PAINT[(this.rnd() * MOTO_PAINT.length) | 0].concat(1);
      else if (type === 4) paint = this.rnd() < 0.5 ? [0.85, 0.85, 0.83, 0] : (this.rnd() < 0.5 ? [0.05, 0.14, 0.4, 0] : [0.75, 0.22, 0.03, 0]);
      else { let pr = this.rnd() * PW; paint = PAINTS[0]; for (const p of PAINTS) { if (pr < p[4]) { paint = p; break; } pr -= p[4]; } }
      const L = T.L * LM.CAR_K;
      const t0 = this.rnd();
      // keep clear of anything already on that tile
      const probe = { x, z, din, t: t0 };
      probe.dout = this.chooseOut(city, probe);
      const pd = DIRS[probe.dout], pn = (z + pd[1]) * N + x + pd[0];
      if (pn >= 0 && pn < N * N && this.junc[pn]) probe.t = Math.min(probe.t, 0.35);
      this.setupPath(probe);
      const [sx, sz] = this.posAt(probe);
      for (const o of this.cars) if (Math.abs(o.x - x) <= 2 && Math.abs(o.z - z) <= 2 && o.px !== undefined && Math.hypot(o.px - sx, o.pz - sz) < (o.L + L) / 2 + 0.45) return null;
      const vmax = type === T_BUS ? 2.0 : type === 4 || type === T_FIRE ? 2.1 : type === T_MOTO ? 3.0 : 2.4 + this.rnd() * 0.9;
      const car = {
        id: ++this.carId, x, z, din, t: probe.t, v: 0, vmax, life: (forced ? 60 : 25) + this.rnd() * 50,
        color: paint, metallic: paint[3], type, L, W: T.W * LM.CAR_K, wr: T.wr * LM.CAR_K, len: 0,
        seed: this.rnd(), fade: 0, wa: this.rnd() * 6.28, brake: 0, acc: 0,
        siren: forced && forced.siren, service: forced && forced.service,
      };
      car.dout = probe.dout;
      this.setupPath(car);
      car.px = sx; car.pz = sz;
      this.cars.push(car);
      return car;
    }
    posAt(c) {
      const p = bez(c.E, c.c1, c.c2, c.X, c.t);
      const a = bez(c.E, c.c1, c.c2, c.X, Math.min(1, c.t + 0.02)), b = bez(c.E, c.c1, c.c2, c.X, Math.max(0, c.t - 0.02));
      let hx = a[0] - b[0], hz = a[1] - b[1]; const l = Math.hypot(hx, hz) || 1;
      hx /= l; hz /= l;
      const lat = c.lat || 0;
      if (!lat && !c.latV) return [p[0], p[1], hx, hz];
      // right of the heading is (-hz, hx); a sideways drift also yaws the body a little
      const yaw = LM.clamp((c.latV || 0) / Math.max(c.v || 0, 1.5), -0.12, 0.12);
      const qx = hx - hz * yaw, qz = hz + hx * yaw, ql = Math.hypot(qx, qz);
      return [p[0] - hz * lat, p[1] + hx * lat, qx / ql, qz / ql];
    }

    // shortest road path from the tile a car is about to enter to a target tile (list of tiles, entry first)
    routeTo(city, car, target) {
      const here = car.z * N + car.x;
      if (here === target) return [];
      // first look for a way that never turns round on the spot (a U-turn across a street blocks both lanes);
      // a dead end is the one place a vehicle may turn back
      const fwd = this.routeForward(city, car, target, false) || this.routeForward(city, car, target, true);
      if (fwd) return fwd;
      const d = DIRS[car.dout], sx = car.x + d[0], sz = car.z + d[1];
      const start = (sx >= 0 && sz >= 0 && sx < N && sz < N && city.road[sz * N + sx]) ? sz * N + sx : here;
      const prev = new Int32Array(N * N).fill(-2);
      prev[start] = -1;
      const q = [start];
      for (let h = 0; h < q.length; h++) {
        const i = q[h];
        if (i === target) break;
        const x = i % N, z = (i / N) | 0;
        for (const [dx, dz] of DIRS) {
          const X = x + dx, Z = z + dz;
          if (X < 0 || Z < 0 || X >= N || Z >= N) continue;
          const j = Z * N + X;
          if (!city.road[j] || prev[j] !== -2) continue;
          prev[j] = i; q.push(j);
        }
      }
      if (prev[target] === -2) return null;
      const path = [];
      for (let i = target; i !== -1; i = prev[i]) path.push(i);
      path.reverse();
      if (start === here) path.shift();
      return path;
    }
    routeForward(city, car, target, junctionTurns) {
      const d = DIRS[car.dout], sx = car.x + d[0], sz = car.z + d[1];
      if (sx < 0 || sz < 0 || sx >= N || sz >= N || !city.road[sz * N + sx]) return null;
      const start = sz * N + sx, S0 = start * 4 + car.dout;
      const prev = new Int32Array(N * N * 4).fill(-2);
      prev[S0] = -1;
      const q = [S0];
      let end = -1;
      for (let h = 0; h < q.length; h++) {
        const st = q[h], i = st >> 2, hd = st & 3;
        if (i === target) { end = st; break; }
        const x = i % N, z = (i / N) | 0;
        const m = this.roadMask(city, x, z), back = (hd + 2) & 3;
        const dead = (m & ~(1 << back) & 15) === 0 || (junctionTurns && this.junc[i]);
        for (let k = 0; k < 4; k++) {
          if (!((m >> k) & 1) || (k === back && !dead)) continue;
          const j = (z + DIRS[k][1]) * N + x + DIRS[k][0], sj = j * 4 + k;
          if (prev[sj] !== -2) continue;
          prev[sj] = st; q.push(sj);
        }
      }
      if (end < 0) return null;
      const path = [];
      for (let st = end; st !== -1; st = prev[st]) path.push(st >> 2);
      path.reverse();
      return path;
    }
    busStops(city) {
      if (this.stopVer === city.version && this.stops) return this.stops;
      this.stops = [];
      for (const b of city.buildings.values()) if (b.type === 'busstop') { const road = city.incidentRoad(b); if (road >= 0) this.stops.push({ id: b.id, b, road }); }
      this.stops.sort((a, b) => a.id - b.id);
      this.stopVer = city.version;
      return this.stops;
    }
    // buses go from stop to stop in the order they were built, each starting further along the line
    routeBuses(city) {
      const stops = this.busStops(city);
      if (stops.length < 2) return;
      let k = 0;
      for (const c of this.cars) {
        if (c.type !== T_BUS || c.dying) continue;
        k++;
        if (c.route && c.route.length) continue;
        if (c.atStop) continue;
        if (c.stopIdx === undefined) c.stopIdx = (k * 3) % stops.length;
        const s = stops[c.stopIdx % stops.length];
        const route = this.routeTo(city, c, s.road);
        if (route === null) { c.stopIdx++; continue; }
        c.route = route; c.stopTile = s.road; c.stopId = s.id; c.life = Math.max(c.life, 120);
      }
    }
    dispatch(city) {
      this.routeBuses(city);
      const want = { fire: T_FIRE, crime: T_POLICE, medical: T_AMB };
      for (const inc of city.incidents) {
        if (inc.done) continue;
        if (inc.car && this.cars.some(c => c.id === inc.car && c.inc === inc.id && !c.dying)) continue;
        inc.car = 0;
        const type = want[inc.kind];
        const ix = inc.road % N, iz = (inc.road / N) | 0;
        let best = null, bd = 1e9;
        for (const c of this.cars) {
          if (c.type !== type || c.dying || c.inc) continue;
          const d = Math.abs(c.x - ix) + Math.abs(c.z - iz);
          if (d < bd) { bd = d; best = c; }
        }
        if (!best && city.hasService(inc.svc)) {
          let st = null, sd = 1e9;
          for (const b of city.buildings.values()) if (b.type === inc.svc) { const d = Math.abs(b.x - ix) + Math.abs(b.z - iz); if (d < sd) { sd = d; st = b; } }
          if (st) best = this.spawn(city, this.roadTiles, { type, near: [st.x, st.z], service: inc.svc });
        }
        if (!best) continue;
        const route = this.routeTo(city, best, inc.road);
        if (route === null) { if (!inc.warned) { inc.warned = true; city.msg('inc_noroad', null, 'warn'); } continue; }
        best.inc = inc.id; best.siren = true; best.route = route; best.life = Math.max(best.life, 240); best.plan = null; best.plan2 = null;
        inc.car = best.id;
      }
    }
    // flames, smoke and a floating marker over every open incident; water from a working fire engine
    incidentFx(city, scene, dt, paused) {
      const M = this.incList || (this.incList = new LM.InstList());
      M.clear();
      const col = { fire: [1.0, 0.42, 0.05], crime: [0.15, 0.4, 1.0], medical: [1.0, 0.12, 0.12] };
      const now = performance.now() / 1000;
      for (const inc of city.incidents) {
        if (inc.done) continue;
        const g = scene.cache && scene.cache.get(inc.bid);
        const H = g && g.H ? g.H : 1;
        const [cx, cz] = LM.tileCenter(inc.x + (inc.size - 1) / 2, inc.z + (inc.size - 1) / 2);
        const c = col[inc.kind];
        M.push(cx, H + 0.4 + Math.sin(now * 3 + inc.id) * 0.06, cz, now * 1.5, 0.16, 0.24, 0.16, 0, c[0], c[1], c[2], 7, inc.id * 0.37 % 1, 2.2, 0, LM.K.beacon);
        if (inc.kind === 'fire' && !paused) {
          const k = Math.min(1, 0.4 + inc.age / 30);
          const n = Math.min(6, Math.floor((this.fireAcc = (this.fireAcc || 0) + dt * 30 * k)));
          this.fireAcc -= n;
          for (let j = 0; j < n && this.parts.length < 1200; j++) {
            const r = this.rnd, flame = j % 2 === 0;
            const s = inc.size * 0.7;
            this.parts.push({ x: cx + (r() - 0.5) * s, y: H * (0.5 + r() * 0.5), z: cz + (r() - 0.5) * s, vx: (r() - 0.5) * 0.3, vy: flame ? 0.9 + r() * 0.6 : 0.5 + r() * 0.3, vz: (r() - 0.5) * 0.3,
              age: 0, life: flame ? 0.6 + r() * 0.5 : 5 + r() * 3, s0: flame ? 0.18 + r() * 0.12 : 0.35, type: flame ? 3 : 4, seed: r() });
          }
        }
      }
      // fire engines at work spray water at the building
      if (!paused) for (const c of this.cars) {
        if (c.type !== T_FIRE || !c.atScene || c.v > 0.05) continue;
        const inc = city.incidents.find(n => n.id === c.inc);
        if (!inc) continue;
        const [cx, cz] = LM.tileCenter(inc.x + (inc.size - 1) / 2, inc.z + (inc.size - 1) / 2);
        for (let j = 0; j < 3 && this.parts.length < 1200; j++) {
          const r = this.rnd, dx = cx - c.px, dz = cz - c.pz, l = Math.hypot(dx, dz) || 1;
          this.parts.push({ x: c.px, y: 0.55, z: c.pz, vx: dx / l * 1.5 + (r() - 0.5) * 0.2, vy: 1.6 + r() * 0.5, vz: dz / l * 1.5 + (r() - 0.5) * 0.2, age: 0, life: 0.9, s0: 0.05, type: 2, seed: r() });
        }
      }
    }

    // service vehicles and buses the city keeps on the road
    fleet(city) {
      const want = [];
      let fire = 0, police = 0, clinic = 0;
      for (const b of city.buildings.values()) {
        if (b.type === 'fire' && fire < 6) { fire++; want.push({ type: T_FIRE, near: [b.x, b.z], service: 'fire' }); }
        else if (b.type === 'police' && police < 6) { police++; want.push({ type: T_POLICE, near: [b.x, b.z], service: 'police' }, { type: T_POLICE, near: [b.x, b.z], service: 'police' }); }
        else if (b.type === 'clinic' && clinic < 6) { clinic++; want.push({ type: T_AMB, near: [b.x, b.z], service: 'clinic' }); }
      }
      const buses = city.stats.pop > 600 ? Math.min(14, 1 + Math.floor(city.stats.pop / 1500)) : 0;
      for (let k = 0; k < buses; k++) want.push({ type: T_BUS });
      const have = {};
      for (const c of this.cars) if (!c.dying) have[c.type] = (have[c.type] || 0) + 1;
      const need = {};
      for (const w of want) {
        need[w.type] = (need[w.type] || 0) + 1;
        if ((have[w.type] || 0) < need[w.type]) return w;
      }
      return null;
    }

    update(city, scene, dt, quality, paused) {
      const st = city.stats;
      const maxCars = [70, 160, 280, 420][quality];
      const share = st.pop > 0 ? Math.min(0.35, (st.riders || 0) / st.pop) : 0;
      const target = Math.min(maxCars, Math.floor(st.roads * 0.55), Math.floor((st.pop / 14 + (st.jobsC + st.jobsI) / 22) * (1 - share) + (st.roads > 4 ? 3 : 0)));
      if (city.dirty.roadsTraffic) { this.roadTiles = null; city.dirty.roadsTraffic = false; }
      if (!this.roadTiles || this.roadVer !== city.version) {
        this.roadTiles = [];
        for (let i = 0; i < N * N; i++) if (city.road[i]) this.roadTiles.push(i);
        this.roadVer = city.version;
      }
      const simDt = paused ? 0 : dt;
      if (!paused) {
        this.spawnAcc += dt;
        while (this.spawnAcc > 0.15) { this.spawnAcc -= 0.15; if (this.cars.filter(c => !c.dying).length < target) this.spawn(city, this.roadTiles); }
      }
      this.sigT = (this.sigT || 0) + simDt;
      if (!this.junc || this.juncVer !== city.version) {
        this.junc = new Uint8Array(N * N);
        this.juncTiles = [];
        for (const i of this.roadTiles) {
          const m = this.roadMask(city, i % N, (i / N) | 0);
          let n = 0; for (let k = 0; k < 4; k++) n += (m >> k) & 1;
          if (n >= 3) { this.junc[i] = 1; this.juncTiles.push(i); }
        }
        this.juncVer = city.version;
      }
      if (!paused) {
        this.fleetAcc = (this.fleetAcc || 0) + dt;
        if (this.fleetAcc > 1.2) { this.fleetAcc = 0; const f = this.fleet(city); if (f) this.spawn(city, this.roadTiles, f); }
        this.dispAcc = (this.dispAcc || 0) + dt;
        if (this.dispAcc > 0.5) { this.dispAcc = 0; this.dispatch(city); }
      }
      // poses and a per-tile index of cars and of pedestrians out on a crossing
      const byTile = new Map(), pedTile = new Map();
      for (const c of this.cars) {
        const q = this.posAt(c); c.px = q[0]; c.pz = q[1]; c.hx = q[2]; c.hz = q[3];
        const k = c.z * N + c.x; let a = byTile.get(k); if (!a) byTile.set(k, a = []); a.push(c);
      }
      for (const p of this.peds) if (p.crossing && p.px !== undefined) { const k = p.z * N + p.x; let a = pedTile.get(k); if (!a) pedTile.set(k, a = []); a.push(p); }
      this.byTile = byTile;
      // crossings (one across each arm of a junction): who is on them
      const zonePeds = new Map(), zoneCars = new Set();
      for (const p of this.peds) if (p.crossing && p.zone !== undefined) zonePeds.set(p.zone, (zonePeds.get(p.zone) || 0) + 1);
      for (const c of this.cars) {
        const d = DIRS[c.dout];
        for (const ti of [c.z * N + c.x, (c.z + d[1]) * N + c.x + d[0]]) {
          if (ti < 0 || ti >= N * N || !this.junc[ti]) continue;
          for (let k = 0; k < 4; k++) if (this.carInZone(c, ti, k, 0.04)) zoneCars.add(ti * 4 + k);
        }
      }
      this.zonePeds = zonePeds; this.zoneCars = zoneCars;
      // 1) everyone decides how hard to accelerate from the same snapshot
      const steps = simDt > 0.05 ? 2 : 1, h = simDt / steps;
      for (let st = 0; st < steps; st++) {
        this.claims = new Map(); this.sirenClaims = new Map(); this.longClaims = new Map(); this.claimOwners = new Map(); this.claimer = null;
        this.sirenCars = this.cars.filter(c => c.siren && !c.dying);
        for (const c of this.sirenCars) {
          const ci = c.z * N + c.x, d = DIRS[c.dout], ni = ci + d[1] * N + d[0];
          if (this.junc[ci] || ni < 0 || ni >= N * N || !this.junc[ni] || !c.plan || c.plan.tile !== ni) continue;
          if ((1 - c.t) * c.len - c.L / 2 < 2.6) { let a = this.sirenClaims.get(ni); if (!a) this.sirenClaims.set(ni, a = []); a.push(c.dout * 4 + c.plan.out); }
        }
        for (const c of this.cars) {
          const ci = c.z * N + c.x;
          this.claimer = c;
          if (this.junc[ci]) { this.claim(ci, c.jmove !== undefined ? c.jmove : c.din * 4 + c.dout); continue; }
          // nose already over the line
          const d = DIRS[c.dout], ni = ci + d[1] * N + d[0];
          if (ni >= 0 && ni < N * N && this.junc[ni] && c.plan && c.plan.tile === ni && (1 - c.t) * c.len - c.L / 2 < 0.05) this.claim(ni, c.dout * 4 + c.plan.out);
          // tail still in the junction just left
          if (c.lastJ !== undefined && c.t * c.len < c.L / 2 + 0.05) this.claim(c.lastJ, c.lastJmove);
        }
        this.claimer = null;
        for (const c of this.cars) { this.claimer = c; this.decide(city, c, byTile, pedTile); }
        this.claimer = null;
        // 2) then moves, never further than the free space in front
        for (const c of this.cars) {
          const a = c.acc;
          c.v = Math.max(0, Math.min(c.v0 * 1.05, c.v + a * h));
          let ds = c.v * h;
          if (ds > c.free) { ds = Math.max(0, c.free); c.v = Math.min(c.v, ds / Math.max(h, 1e-4)); }
          c.stopT = c.v < 0.03 ? (c.stopT || 0) + h : 0;
          if (h > 0) c.brake = (a < -0.35 || (c.v < 0.05 && c.free < 0.4)) ? Math.min(1, c.brake + h * 8) : Math.max(0, c.brake - h * 3);
          c.wa = (c.wa + ds / c.wr) % 6.2832;
          {
            const lt = c.latT || 0, lw = c.lat || 0, step = (c.siren ? 0.9 : 0.6) * h;
            const nl = lw + LM.clamp(lt - lw, -step, step);
            c.latV = h > 0 ? (nl - lw) / h : 0; c.lat = Math.abs(nl) < 1e-4 && !lt ? 0 : nl;
          }
          if (c.atStop && c.v < 0.05) {
            c.dwell = (c.dwell || 0) + h;
            if (c.dwell > 0.6) { const w = this.waiting.get(c.stopId) || 0; if (w > 0) { this.waiting.set(c.stopId, 0); this.boarded = (this.boarded || 0) + w; } }
            if (c.dwell > 3.5) { c.dwell = 0; c.atStop = false; c.stopTile = undefined; c.stopIdx = (c.stopIdx || 0) + 1; c.route = null; }
          }
          if (c.atScene && c.v < 0.05) {
            c.work = (c.work || 0) + h;
            const inc = city.incidents.find(n => n.id === c.inc);
            if (inc) inc.working = true;
            if (c.work > (c.type === T_FIRE ? 9 : c.type === T_POLICE ? 5 : 6)) {
              city.resolveIncident(c.inc);
              c.inc = 0; c.siren = false; c.route = null; c.work = 0; c.atScene = false; c.life = 15 + this.rnd() * 25;
            }
          }
          c.t += ds / c.len;
          while (c.t >= 1) {
            const d = DIRS[c.dout];
            const X = c.x + d[0], Z = c.z + d[1];
            if (X < 0 || Z < 0 || X >= N || Z >= N || !city.road[Z * N + X]) { c.t = 0.999; c.dying = true; break; }
            const was = c.z * N + c.x;
            c.lastJ = this.junc[was] ? was : undefined; c.lastJmove = c.jmove;
            c.t -= 1; c.x = X; c.z = Z; c.din = c.dout;
            const pi = Z * N + X;
            while (c.route && c.route.length && c.route[0] === pi) c.route.shift();
            c.dout = c.plan && c.plan.tile === pi ? c.plan.out : this.chooseOut(city, c);
            if (this.junc[pi]) c.jmove = c.din * 4 + c.dout;
            c.plan = null;
            this.setupPath(c);
          }
        }
      }
      const alive = [];
      this.list.clear();
      for (const l of this.lists) l.clear();
      this.siren = 0;
      for (const c of this.cars) {
        c.life -= simDt;
        if (c.life < 0 || this.cars.length > target * 1.25 + 30) c.dying = true;
        c.fade = LM.clamp(c.fade + (c.dying ? -simDt : simDt) * 1.5, 0, 1);
        if (c.dying && c.fade <= 0) continue;
        if (!city.road[c.z * N + c.x]) continue;
        alive.push(c);
        if (c.id === this.hideId) continue;                // the camera sits in this one
        const [px, pz, hx, hz] = this.posAt(c);
        const rot = Math.atan2(hx, hz);
        const land = city.type[c.z * N + c.x] === LM.T_LAND;
        const s = 0.25 + 0.75 * c.fade;
        // indicators: which side of the car the turn is on (local +x or -x)
        let turn = 0;
        if (c.dout !== c.din && c.dout !== ((c.din + 2) & 3)) {
          const d = DIRS[c.dout], cr = Math.cos(rot), sr = Math.sin(rot);
          turn = (d[0] * cr - d[1] * sr) > 0 ? 2 : 4;
        }
        const flags = (c.brake > 0.5 ? 1 : 0) + turn + (c.siren ? 8 : 0);
        if (c.siren && !paused) this.siren = Math.max(this.siren, 1);
        const style = c.type + (c.metallic ? 0.5 : 0);
        const y = land ? 0.012 : 0.03;
        this.lists[c.type].push(px, y, pz, rot, s, s, s, style, c.color[0], c.color[1], c.color[2], c.wa, c.seed, flags, 1, LM.K.car);
        this.list.push(px, y, pz, rot, s, s, s, style, c.color[0], c.color[1], c.color[2], c.wa, c.seed, flags, 1, LM.K.car);
      }
      this.sirens = alive.filter(c => c.siren && !c.dying).map(c => [c.px, c.pz]);
      // congestion: how many slow cars per tile, smoothed, for the overlay and the stats
      this.jamAcc = (this.jamAcc || 0) + dt;
      if (this.jamAcc > 1 && !paused) {
        this.jamAcc = 0;
        const acc = new Float32Array(N * N);
        for (const c of alive) acc[c.z * N + c.x] += (1 - Math.min(1, c.v / (c.vmax * 0.6))) * (c.L / 0.8);
        let sum = 0, n = 0;
        for (const i of this.roadTiles) {
          const v = Math.min(255, acc[i] * 110);
          city.congest[i] = Math.round(city.congest[i] * 0.7 + v * 0.3);
          sum += city.congest[i]; n++;
        }
        city.stats.congestion = n ? sum / n / 255 : 0;
      }
      // people waiting at bus stops; a bus picks them up
      const stops = this.busStops(city);
      if (!paused && stops.length >= 2) for (const s of stops) {
        const w = this.waiting.get(s.id) || 0;
        if (w < 6 && this.rnd() < dt * 0.25 * Math.min(2, (st.riders || 0) / 400 + 0.2)) this.waiting.set(s.id, w + 1);
      }
      this.stopPeds = stops;
      this.buildSignals(city);
      this.cars = alive;
      this.updateTrains(city, simDt, dt, paused);
      this.updateXings(city, simDt, dt);
      this.updatePeds(city, simDt, dt, quality, paused);
      this.updateBoats(city, simDt);
      this.incidentFx(city, scene, dt, paused);

      // particles
      if (!paused) {
        const maxP = [150, 350, 650, 900][quality];
        for (const e of scene.emitters) {
          e.acc = (e.acc || 0) + dt * e.rate * (e.type === 2 ? 10 : 5);
          while (e.acc > 1) {
            e.acc -= 1;
            if (this.parts.length >= maxP) break;
            const r = this.rnd;
            this.parts.push({
              x: e.x + (r() - 0.5) * 0.2, y: e.y, z: e.z + (r() - 0.5) * 0.2,
              vx: (r() - 0.5) * 0.2, vy: e.type === 2 ? 1.6 + r() * 0.6 : 0.7 + r() * 0.4, vz: (r() - 0.5) * 0.2,
              age: 0, life: e.type === 2 ? 0.9 : (e.type === 1 ? 5 + r() * 2 : e.type === 5 ? 4 + r() * 2 : 6 + r() * 3), s0: e.type === 2 ? 0.05 : 0.25 + e.rate * 0.2, type: e.type, seed: r(),
            });
          }
        }
      }
      const wind = [0.45 * LM.windStrength, 0.18 * LM.windStrength];
      const ps = [];
      for (const p of this.parts) {
        p.age += simDt;
        if (p.age > p.life) continue;
        if (p.type === 2) p.vy -= 3.5 * simDt;
        if (p.type === 3) { p.vx *= 1 - simDt * 2; p.vz *= 1 - simDt * 2; }
        p.x += (p.vx + (p.type === 2 ? 0 : wind[0])) * simDt;
        p.y += p.vy * simDt;
        p.z += (p.vz + (p.type === 2 ? 0 : wind[1])) * simDt;
        p.vy *= p.type === 2 ? 1 : (1 - simDt * 0.12);
        ps.push(p);
      }
      this.parts = ps;
      this.smokeList.clear();
      const cam = LM.camPos || [0, 0, 0];
      const sorted = ps.slice().sort((a, b) => ((b.x - cam[0]) ** 2 + (b.y - cam[1]) ** 2 + (b.z - cam[2]) ** 2) - ((a.x - cam[0]) ** 2 + (a.y - cam[1]) ** 2 + (a.z - cam[2]) ** 2));
      for (const p of sorted) {
        const t = p.age / p.life;
        const size = p.type === 2 ? 0.06 : p.type === 3 ? p.s0 * (1 - t * 0.6) : p.s0 + t * (p.type === 1 ? 2.2 : p.type === 4 ? 2.6 : p.type === 5 ? 2.0 : 1.6);
        const a = p.type === 3 ? Math.min(1, p.age * 8) * (1 - t) * 0.9 : Math.min(1, p.age * 2.5) * (1 - t) * (p.type === 1 ? 0.55 : p.type === 2 ? 0.7 : p.type === 4 ? 0.75 : p.type === 5 ? 0.6 : 0.5);
        const col = p.type === 1 ? [0.95, 0.95, 0.96] : p.type === 2 ? [0.85, 0.92, 1.0] : p.type === 3 ? [1.0, 0.45 + 0.3 * (1 - t), 0.08] : p.type === 4 ? [0.12, 0.11, 0.1] : p.type === 5 ? [0.52, 0.45, 0.36] : [0.42, 0.42, 0.44];
        this.smokeList.push(p.x, p.y, p.z, size, a, t, p.seed, 0, col[0], col[1], col[2], p.type === 3 ? 1 : 0, 0, 0, 0, 0);
      }
    }

    // ---------------------------------------------------------------- trains on the rail graph
    railMask(city, i) {
      const x = i % N, z = (i / N) | 0;
      let m = 0;
      DIRS.forEach(([dx, dz], k) => { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < N && Z < N && city.rail[Z * N + X]) m |= 1 << k; });
      return m;
    }
    railPath(c, tile, dead) {
      const x = tile % N, z = (tile / N) | 0;
      const [cx, cz] = LM.tileCenter(x, z);
      const di = DIRS[c.din], dout = DIRS[c.dout];
      const h = LM.TILE / 2;
      if (c.rev) {
        // reversing out of a dead end: centre → entry edge
        c.E = [cx, cz]; c.X = [cx + dout[0] * h, cz + dout[1] * h];
        c.c1 = [cx + dout[0] * h * 0.33, cz + dout[1] * h * 0.33]; c.c2 = [cx + dout[0] * h * 0.66, cz + dout[1] * h * 0.66];
      } else if (dead) {
        c.E = [cx - di[0] * h, cz - di[1] * h]; c.X = [cx, cz];
        c.c1 = [c.E[0] + di[0] * h * 0.33, c.E[1] + di[1] * h * 0.33]; c.c2 = [c.E[0] + di[0] * h * 0.66, c.E[1] + di[1] * h * 0.66];
      } else {
        const E = [cx - di[0] * h, cz - di[1] * h], X = [cx + dout[0] * h, cz + dout[1] * h];
        const k = c.din === c.dout ? h * 0.66 : h * 0.5523;
        c.E = E; c.X = X; c.c1 = [E[0] + di[0] * k, E[1] + di[1] * k]; c.c2 = [X[0] - dout[0] * k, X[1] - dout[1] * k];
      }
      c.dead = !!dead;
      let len = 0, p = c.E;
      for (let s = 1; s <= 8; s++) { const q = bez(c.E, c.c1, c.c2, c.X, s / 8); len += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
      c.len = Math.max(0.05, len);
    }
    dirTo(a, b) { const dx = (b % N) - (a % N), dz = ((b / N) | 0) - ((a / N) | 0); return DIRS.findIndex(([x, z]) => x === dx && z === dz); }
    enterTile(city, tr, c, isHead) {
      let tile = tr.tiles[c.j];
      if (tile === undefined) {
        const prev = tr.tiles[c.j - 1], [dx, dz] = DIRS[c.din];
        tile = prev + dz * N + dx;
        tr.tiles.push(tile);
      }
      c.rev = false;
      if (c.j + 1 < tr.tiles.length) { c.dout = this.dirTo(tile, tr.tiles[c.j + 1]); this.railPath(c, tile, false); return; }
      if (!isHead) { c.dout = c.din; this.railPath(c, tile, true); return; }
      const m = this.railMask(city, tile), back = (c.din + 2) & 3;
      const opts = [];
      for (let k = 0; k < 4; k++) if (((m >> k) & 1) && k !== back) opts.push(k);
      if (!opts.length) { c.dout = c.din; this.railPath(c, tile, true); return; }
      c.dout = opts.includes(c.din) && this.rnd() < 0.7 ? c.din : opts[(this.rnd() * opts.length) | 0];
      const [dx, dz] = DIRS[c.dout];
      tr.tiles.push(tile + dz * N + dx);
      this.railPath(c, tile, false);
    }
    spawnTrain(city, railTiles) {
      for (let tries = 0; tries < 8; tries++) {
        const tile = railTiles[(this.rnd() * railTiles.length) | 0];
        const m = this.railMask(city, tile);
        if (!m) continue;
        const opts = []; for (let k = 0; k < 4; k++) if ((m >> k) & 1) opts.push(k);
        const din = opts[(this.rnd() * opts.length) | 0];
        const liv = [[0.06, 0.2, 0.6], [0.72, 0.08, 0.06], [0.08, 0.38, 0.24], [0.3, 0.32, 0.36]][(this.rnd() * 4) | 0];
        const n = 3 + ((this.rnd() * 2) | 0);
        const tr = { din0: din, tiles: [tile], cars: [], v: 0, vmax: 2.4 + this.rnd() * 0.6, wait: 0, color: liv, seed: this.rnd(), fade: 0, lastStop: -1 };
        for (let k = 0; k < n; k++) {
          const c = { j: 0, t: 0, din, dout: din, delay: k * 1.58, started: k === 0 };
          tr.cars.push(c);
        }
        this.enterTile(city, tr, tr.cars[0], true);
        this.trains.push(tr);
        return;
      }
    }
    reverseTrain(city, tr) {
      for (const c of tr.cars) if (!c.started) { c.started = true; c.j = 0; c.t = 0; c.din = tr.din0; this.enterTile(city, tr, c, false); }
      tr.tiles.reverse();
      const n = tr.tiles.length;
      for (const c of tr.cars) {
        c.j = n - 1 - c.j;
        const E = c.E, c1 = c.c1;
        c.E = c.X; c.X = E; c.c1 = c.c2; c.c2 = c1; c.t = 1 - c.t;
        const din = c.din, dout = c.dout;
        if (c.dead) { c.din = (din + 2) & 3; c.dout = c.din; c.rev = true; c.dead = false; }
        else { c.din = (dout + 2) & 3; c.dout = (din + 2) & 3; c.rev = false; }
      }
      tr.cars.reverse();
    }
    updateTrains(city, simDt, dt, paused) {
      for (const l of this.trainLists) l.clear();
      if (!city.rail) return;
      if (!this.railTiles || this.railVer !== city.version) {
        this.railTiles = [];
        for (let i = 0; i < N * N; i++) if (city.rail[i]) this.railTiles.push(i);
        this.railVer = city.version;
        this.stations = new Map();
        for (const b of city.buildings.values()) if (b.type === 'station') {
          for (let z = b.z - 1; z <= b.z + b.size; z++) for (let x = b.x - 1; x <= b.x + b.size; x++) if (x >= 0 && z >= 0 && x < N && z < N) this.stations.set(z * N + x, b.id);
        }
        // drop trains whose track was removed
        this.trains = this.trains.filter(tr => tr.tiles.every(i => city.rail[i]));
        // level crossings: where an ordinary road runs over the track
        const old = this.xingAt; this.xingAt = new Map();
        for (const i of this.railTiles) if (city.road[i] === 1) {
          const x = i % N, z = (i / N) | 0, [cx, cz] = LM.tileCenter(x, z);
          this.xingAt.set(i, old.get(i) || { i, x, z, cx, cz, closed: false, lightT: 0, down: 0 });
        }
      }
      const R = this.railTiles.length;
      const target = R < 8 ? 0 : Math.min(4, 1 + Math.floor(R / 40));
      if (!paused) {
        this.trainAcc += dt;
        if (this.trainAcc > 3 && this.trains.length < target) { this.trainAcc = 0; this.spawnTrain(city, this.railTiles); }
      }
      while (this.trains.length > target) this.trains.pop();
      for (const tr of this.trains) {
        const head = tr.cars[0];
        tr.fade = Math.min(1, tr.fade + simDt * 1.2);
        // stop at stations and at the end of the line
        let goal = tr.vmax;
        const ht = tr.tiles[head.j];
        const st = this.stations.get(ht);
        if (tr.wait > 0) { tr.wait -= simDt; goal = 0; if (tr.wait <= 0 && tr.revPending) { tr.revPending = false; this.reverseTrain(city, tr); } }
        else if (head.dead) { goal = Math.max(0.15, (1 - head.t) * head.len * 2.2); }
        else if (st !== undefined && st !== tr.lastStop) {
          const rem = (0.5 - head.t) * head.len;
          if (rem <= 0.02) { tr.wait = 4; tr.lastStop = st; goal = 0; } else goal = Math.min(goal, Math.max(0.2, rem * 2.0));
        }
        // something still on a level crossing ahead: stop short of it
        if (this.xingAt.size && this.byTile && head.px !== undefined) {
          for (const xs of this.xingAt.values()) {
            const dx = xs.cx - head.px, dz = xs.cz - head.pz, dist = Math.hypot(dx, dz);
            if (dist > 8 || dx * head.hx + dz * head.hz < 0.3) continue;
            const busy = (this.byTile.get(xs.i) || []).some(o => !o.dying && Math.abs((o.px - xs.cx) * o.hx + (o.pz - xs.cz) * o.hz) < o.L / 2 + 0.55);
            if (busy) goal = Math.min(goal, Math.max(0, (dist - 1.9) * 0.8));
          }
        }
        tr.v = LM.lerp(tr.v, goal, Math.min(1, simDt * (goal < tr.v ? 3 : 0.8)));
        let ds = tr.v * simDt;
        // never let the head run past the buffer stop: the whole train advances by the same distance
        if (head.dead) {
          ds = Math.min(ds, Math.max(0, (1 - head.t) * head.len));
          if ((1 - head.t) * head.len < 0.01 && tr.wait <= 0) { tr.v = 0; ds = 0; head.t = 1; tr.wait = 2.5; tr.revPending = true; }
        }
        tr.cars.forEach((c, k) => {
          if (!c.started) {
            c.delay -= ds;
            if (c.delay > 0) return;
            c.started = true; c.j = 0; c.t = 0; c.din = tr.din0;
            this.enterTile(city, tr, c, false);
            c.t = Math.min(0.99, -c.delay / c.len);
            return;
          }
          c.t += ds / c.len;
          while (c.t >= 1) {
            if (c.dead) {
              c.t = 1;
              if (k === 0 && tr.wait <= 0) { tr.wait = 2.5; tr.revPending = true; }
              break;
            }
            const left = (c.t - 1) * c.len;
            c.j++; c.din = c.dout;
            this.enterTile(city, tr, c, k === 0);
            c.t = left / c.len;
          }
        });
        // trim tiles nobody occupies any more
        const minJ = Math.min(...tr.cars.filter(c => c.started).map(c => c.j));
        if (minJ > 2 && tr.cars.every(c => c.started)) { tr.tiles.splice(0, minJ); tr.cars.forEach(c => { c.j -= minJ; }); }
        // instances
        const n = tr.cars.length;
        tr.cars.forEach((c, k) => {
          if (!c.started) return;
          const p = bez(c.E, c.c1, c.c2, c.X, c.t);
          c.px = p[0]; c.pz = p[1];
          const p2 = bez(c.E, c.c1, c.c2, c.X, Math.min(1, c.t + 0.03)), p1 = bez(c.E, c.c1, c.c2, c.X, Math.max(0, c.t - 0.03));
          let rot = Math.atan2(p2[0] - p1[0], p2[1] - p1[1]);
          { const l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1; c.hx = (p2[0] - p1[0]) / l; c.hz = (p2[1] - p1[1]) / l; }
          const cab = k === 0 || k === n - 1;
          if (k === n - 1) rot += Math.PI;
          const s = 0.3 + 0.7 * tr.fade;
          (cab ? this.trainLists[0] : this.trainLists[1]).push(p[0], 0.03, p[1], rot, s, s, s, 0, tr.color[0], tr.color[1], tr.color[2], 0, tr.seed, cab ? (k === 0 ? 1 : 2) : 0, 1, LM.K.train);
        });
      }
    }



    // level crossings: lights flash when a train is near, then the barriers come down; drawn every frame
    updateXings(city, simDt, dt) {
      const L = this.xingList; L.clear();
      this.bells = [];
      if (!this.xingAt.size) return;
      this.xclock = (this.xclock || 0) + dt;
      const blinkA = (this.xclock * 1.9 | 0) % 2;
      for (const xs of this.xingAt.values()) {
        let near = 1e9;
        for (const tr of this.trains) for (const c of tr.cars) if (c.started && c.px !== undefined) near = Math.min(near, Math.hypot(c.px - xs.cx, c.pz - xs.cz));
        xs.closed = near < 9.5;
        if (xs.closed) { xs.lightT += simDt; if (xs.lightT > 1.3) xs.down = Math.min(1, xs.down + simDt * 0.8); }
        else { xs.lightT = 0; xs.down = Math.max(0, xs.down - simDt * 0.6); }
        const lit = xs.closed || xs.down > 0.02;
        if (lit) this.bells.push([xs.cx, xs.cz]);
        const m = this.roadMask(city, xs.x, xs.z);
        const th = xs.down * Math.PI / 2;
        for (let k = 0; k < 4; k++) {
          if (!((m >> k) & 1)) continue;
          const d = DIRS[k], rx = d[1], rz = -d[0];      // right-hand side of traffic coming in from arm k
          const hx = xs.cx + d[0] * 0.66 + rx * 0.8, hz = xs.cz + d[1] * 0.66 + rz * 0.8;
          const rot = Math.atan2(-d[0], -d[1]);
          // post with red and white bands, lamp board, two red lamps flashing in turn
          L.push(hx, 0.01, hz, rot, 0.06, 0.78, 0.06, 1, 0.8, 0.8, 0.8, 0, 0, 0, 0, LM.K.metal);
          L.push(hx + d[0] * 0.03, 0.56, hz + d[1] * 0.03, rot, 0.3, 0.12, 0.03, 0, 0.05, 0.05, 0.05, 0, 0, 0, 0, LM.K.plain);
          for (const sd of [-1, 1]) {
            const on = lit && ((sd > 0) === (blinkA === 1));
            L.push(hx + d[0] * 0.05 + rx * sd * 0.09, 0.585, hz + d[1] * 0.05 + rz * sd * 0.09, rot, 0.065, 0.065, 0.02, 0, 1.0, 0.08, 0.04, on ? 7 : 0.15, 0, 0, 0, LM.K.beacon);
          }
          // the barrier arm, hinged on the post, swinging down across the lane
          const px = hx - d[0] * 0.05, pz = hz - d[1] * 0.05, py = 0.42, S = 0.062;
          for (let j = 0; j < 12; j++) {
            const r = 0.07 + j * S, ox = -rx * Math.sin(th) * r, oz = -rz * Math.sin(th) * r, oy = Math.cos(th) * r;
            const white = ((j >> 1) & 1) === 0;
            L.push(px + ox, py + oy - S / 2, pz + oz, rot, S, S * 0.8, S, 0, white ? 0.92 : 0.85, white ? 0.92 : 0.1, white ? 0.9 : 0.08, 0, 0, 0, 0, LM.K.plain);
          }
          if (lit) L.push(px - rx * Math.sin(th) * 0.8, py + Math.cos(th) * 0.8 - 0.02, pz - rz * Math.sin(th) * 0.8, rot, 0.04, 0.04, 0.04, 0, 1.0, 0.1, 0.05, (blinkA ? 5 : 0.2), 0, 0, 0, LM.K.beacon);
        }
      }
    }

    // which turning movements through a junction cross or merge (movement = din * 4 + dout)
    conflicts() {
      if (this.conf) return this.conf;
      const pts = [];
      for (let m = 0; m < 16; m++) {
        const c = { x: N >> 1, z: N >> 1, din: m >> 2, dout: m & 3 };
        if (c.dout === ((c.din + 2) & 3)) { pts.push(null); continue; }
        this.setupPath(c);
        const a = []; for (let s = 0; s <= 24; s++) a.push(bez(c.E, c.c1, c.c2, c.X, s / 24));
        pts.push(a);
      }
      const conf = new Uint8Array(256);
      for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
        if (!pts[a] || !pts[b] || (a >> 2) === (b >> 2)) continue;
        let d = 9;
        for (const p of pts[a]) for (const q of pts[b]) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1]));
        conf[a * 16 + b] = d < 0.46 ? 1 : 0;
      }
      return (this.conf = conf);
    }
    // nearest point of b's body that lies in a's path ahead (distance from a's centre), or null
    sees(a, b) {
      let best = null;
      for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) {
        const dx = b.px + b.hx * b.L * f - a.px, dz = b.pz + b.hz * b.L * f - a.pz;
        const ah = dx * a.hx + dz * a.hz;
        if (ah <= 0 || ah > 1.9 + a.L / 2) continue;
        if (Math.abs(dx * a.hz - dz * a.hx) > (a.W + b.W) / 2 + (a.siren || b.siren ? 0.03 : 0.06)) continue;
        if (best === null || ah < best) best = ah;
      }
      return best;
    }
    claim(ti, mv) {
      let a = this.claims.get(ti); if (!a) this.claims.set(ti, a = []); a.push(mv);
      if (this.claimer) { let w = this.claimOwners.get(ti); if (!w) this.claimOwners.set(ti, w = []); w.push([mv, this.claimer]); }
      if (this.claimer && this.claimer.L > 1.2) { let b = this.longClaims.get(ti); if (!b) this.longClaims.set(ti, b = []); b.push(mv); }
    }
    zoneOf(ti, k) {
      const [cx, cz] = LM.tileCenter(ti % N, (ti / N) | 0);
      return [cx + DIRS[k][0] * 0.86, cz + DIRS[k][1] * 0.86];
    }
    inZone(px, pz, ti, k, m) {
      const [zx, zz] = this.zoneOf(ti, k), d = DIRS[k];
      const u = (px - zx) * d[0] + (pz - zz) * d[1], w = -(px - zx) * d[1] + (pz - zz) * d[0];
      return Math.abs(u) < 0.11 + m && Math.abs(w) < 0.64 + m;
    }
    carInZone(c, ti, k, m) {
      for (const f of [-0.5, -0.25, 0, 0.25, 0.5]) if (this.inZone(c.px + c.hx * c.L * f, c.pz + c.hz * c.L * f, ti, k, m + c.W / 2)) return true;
      return false;
    }
    // what is in front of car c, and how hard to brake or accelerate for it
    decide(city, c, byTile, pedTile) {
      const i = c.z * N + c.x;
      const d = DIRS[c.dout];
      const nx = c.x + d[0], nz = c.z + d[1], ni = nz * N + nx;
      const turning = c.dout !== c.din;
      let v0 = c.vmax * (turning ? 0.5 : 1) * (c.siren ? 1.25 : 1);
      if (!turning && city.road[i] === 2) v0 *= c.type === T_BUS || c.type === 4 || c.type === T_FIRE ? 1.45 : 1.75;
      if (c.dying) v0 *= 0.8;
      // sideways place in the lane: sirens drive on the centre line, everyone else makes room
      const inJ = !!this.junc[i];
      let latT = 0;
      // highways have a median barrier with lamp posts on the centre line: there the siren passes on the
      // outside shoulder and everyone else edges toward the median instead
      const hwNear = city.road[i] === 2 || (nx >= 0 && nz >= 0 && nx < N && nz < N && city.road[ni] === 2);
      const pull = hwNear ? -Math.max(0, Math.min(0.1, 0.34 - c.W / 2 - 0.07)) : Math.max(0, Math.min(0.17, 0.66 - c.W / 2 - 0.34));
      if (c.siren) {
        latT = -0.36;
        // another siren coming the other way: both keep to their own lanes so they can pass
        for (const o of this.sirenCars || []) {
          if (o === c || o.hx * c.hx + o.hz * c.hz > -0.5) continue;
          const dx = o.px - c.px, dz = o.pz - c.pz, ah = dx * c.hx + dz * c.hz;
          if (ah > -(o.L + c.L) / 2 - 0.3 && ah < 7 && Math.abs(dx * c.hz - dz * c.hx) < 1.2) latT = 0;
        }
        // oncoming traffic close ahead on the other side: keep to our lane until it has gone by
        for (const tl of [i, ni, ni + d[1] * N + d[0]]) for (const o of (tl >= 0 && tl < N * N ? byTile.get(tl) : null) || []) {
          if (o === c || o.hx * c.hx + o.hz * c.hz > -0.5) continue;
          const dx = o.px - c.px, dz = o.pz - c.pz, ah = dx * c.hx + dz * c.hz;
          if (ah > -0.3 && ah < 2.6 && (dx * c.hz - dz * c.hx) > 0.1 && (o.siren || 0.32 + (o.lat || 0) < (o.W + c.W) / 2 + 0.05)) latT = 0;
        }
      } else if (this.sirenCars && this.sirenCars.length && !inJ && !turning) {
        for (const s of this.sirenCars) {
          const dx = c.px - s.px, dz = c.pz - s.pz;
          if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
          const dot = c.hx * s.hx + c.hz * s.hz, ah = dx * s.hx + dz * s.hz, side = Math.abs(dx * s.hz - dz * s.hx);
          if (dot > 0.5 && ah > -1.4 && ah < 3.6 && side < 0.8) {          // coming up behind: pull over and stop
            latT = pull; v0 = Math.min(v0, c.vmax * (ah < 2 && ah > -0.6 && s.v > 0.15 ? 0.08 : 0.3));
          } else if (dot < -0.5 && ah > -1.4 && ah < 3.6 && side < 1.2) {     // coming towards us: pull over and crawl
            latT = pull; v0 = Math.min(v0, c.vmax * 0.35);
          }
        }
      }
      if (c.siren && hwNear) latT = Math.max(0, Math.min(0.3, 0.86 - 0.34 - c.W / 2));
      if (inJ || turning) latT = 0;
      // line up before a junction or a corner
      if (c.siren && (1 - c.t) * c.len < 1.3 && nx >= 0 && nz >= 0 && nx < N && nz < N) {
        const m = this.roadMask(city, nx, nz);
        if (this.junc[ni] || (m !== 5 && m !== 10)) latT = 0;
      }
      // keep the tail in line until it is out of the junction just crossed
      if (c.siren && c.lastJ !== undefined && c.t * c.len < c.L / 2 + 0.15) latT = Math.max(latT, c.lat || 0);
        // never swing back while alongside a car we are passing
        const db = DIRS[c.din];
        const lw = c.lat || 0, back = Math.abs(latT) < Math.abs(lw) - 1e-3;
        const backIn = (c.siren || lw < -0.02) && latT > lw, backOut = lw > 0.02 && back;   // back from the centre line, or from a highway shoulder
        if (backIn || backOut) for (const tl of [i, ni, i - db[1] * N - db[0]]) for (const o of (tl >= 0 && tl < N * N ? byTile.get(tl) : null) || []) {
          if (o === c || o.hx * c.hx + o.hz * c.hz < 0.1) continue;
          const dx = o.px - c.px, dz = o.pz - c.pz, ah = dx * c.hx + dz * c.hz, side = -(dx * c.hz - dz * c.hx);
          // the car we are passing sits on the side we would swing back toward
          if (Math.abs(ah) < (o.L + c.L) / 2 + 0.12 && (lw < 0 ? side > 0 : side < 0)) { latT = lw; break; }
        }
      c.latT = latT;
      let gap = 1e9, vl = 0;
      const lead = (g, v) => { if (g < gap) { gap = g; vl = v; } };
      const same = byTile.get(i), next = (nx >= 0 && nz >= 0 && nx < N && nz < N) ? byTile.get(ni) : null;
      // a) cars ahead on the same lane path
      if (same && !c.siren) for (const o of same) {
        if (o === c || o.din !== c.din || o.t <= c.t) continue;
        if (o.dout === c.dout || o.t < 0.5) lead((o.t - c.t) * c.len - (o.L + c.L) / 2, o.v);
      }
      // the same lane in but a different way out: once the paths split, check the body itself
      if (next && !c.siren) for (const o of next) if (o.din === c.dout) lead((1 - c.t) * c.len + o.t * o.len - (o.L + c.L) / 2, o.v);
      // b) anything else crossing in front: turning cars, cross traffic inside a junction
      // last resort against a jam: two vehicles that have both stood still for a long time waiting on each other;
      // the one that has waited longer (or the older one) moves on and the other keeps waiting
      // the route as seen from tile b, reached through tile a
      const probeRoute = (r, a, b) => { if (!r) return null; let k = 0; while (k < r.length && (r[k] === a || r[k] === b)) k++; return r.slice(k); };
      const outwaits = (o) => {
        // never for a vehicle ahead going our way: driving into a queue frees nothing
        if (o.hx * c.hx + o.hz * c.hz > 0.5) return false;
        const a = c.stopT || 0, b = o.stopT || 0;
        return a > 15 && b > 3 && (a > b + 0.5 || (Math.abs(a - b) <= 0.5 && c.id < o.id));
      };
      const cone = (o) => {
        const ah = this.sees(c, o);
        if (ah === null) return;
        if (outwaits(o)) return;
        // both see each other: one of them goes first
        if (this.sees(o, c) !== null && !((c.siren || o.siren) && o.hx * c.hx + o.hz * c.hz < -0.5 && !turning && o.din === o.dout)) {
          const pc = (c.siren ? 4 : 0) + (this.junction(city, i) ? 2 : 0), po = (o.siren ? 4 : 0) + (this.junction(city, o.z * N + o.x) ? 2 : 0);
          // going first never means driving into a vehicle that is standing right in the way
          if ((pc > po || (pc === po && c.id < o.id)) && !(o.v < 0.05 && ah - c.L / 2 < 0.3)) return;
        }
        lead(ah - c.L / 2 - 0.05, Math.max(0, o.v * (o.hx * c.hx + o.hz * c.hz)));
      };
      if (same) for (const o of same) if (o !== c && (c.siren || o.din !== c.din || (o.dout !== c.dout && o.t >= 0.5 && o.t > c.t))) cone(o);
      if (next) for (const o of next) if (c.siren || o.din !== c.dout) cone(o);
      const n2x = c.x + d[0] * 2, n2z = c.z + d[1] * 2;
      if (n2x >= 0 && n2z >= 0 && n2x < N && n2z < N) { const l2 = byTile.get(n2z * N + n2x); if (l2) for (const o of l2) cone(o); }
      // c) people on the crossing
      for (const list of [pedTile.get(i), next ? pedTile.get(ni) : null]) if (list) for (const p of list) {
        const dx = p.px - c.px, dz = p.pz - c.pz;
        const ah = dx * c.hx + dz * c.hz;
        if (ah <= 0 || ah > 1.6) continue;
        if (Math.abs(dx * c.hz - dz * c.hx) > c.W / 2 + 0.14) continue;
        if (p.blockedBy === c.id) continue;               // they are waiting for this car to clear
        lead(ah - c.L / 2 - 0.12, 0);
      }
      // e) people on the crossing this car is about to drive over
      const zp = this.zonePeds;
      if (zp && zp.size) {
        const stopFor = (ti, k) => {
          if (!zp.get(ti * 4 + k) || this.carInZone(c, ti, k, 0.02)) return;
          // distance from the front bumper to the edge of the crossing
          const [zx, zz] = this.zoneOf(ti, k), dd = DIRS[k];
          const fx = c.px + c.hx * c.L / 2, fz = c.pz + c.hz * c.L / 2;
          const u = Math.abs((fx - zx) * dd[0] + (fz - zz) * dd[1]) - 0.11, w = Math.abs(-(fx - zx) * dd[1] + (fz - zz) * dd[0]) - 0.64;
          const dz = Math.hypot(Math.max(u, 0), Math.max(w, 0)) - c.W / 2;
          lead(Math.max(dz - 0.06, 0), 0);
        };
        if (this.junc[i]) stopFor(i, c.dout);                     // the crossing on the way out
        else if (this.junc[ni]) stopFor(ni, (c.dout + 2) & 3);    // the crossing on the way in
      }
      // corners: with a long vehicle on one, the other flow waits before it
      if (!this.junc[ni] && next && nx >= 0 && nz >= 0 && nx < N && nz < N) {
        const m = this.roadMask(city, nx, nz);
        if (m !== 5 && m !== 10 && ((m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1)) === 2) {
          // only what is already round the bend counts: one still at the mouth of the corner waits its turn too
          for (const o of next) if (o.din !== c.dout && (o.t >= 0.2 || o.v > 0.05) && (o.L > 0.9 || c.L > 0.9 || c.siren || o.siren) && !outwaits(o)) { lead(Math.max(0, (1 - c.t) * c.len - c.L / 2 - 0.05), 0); break; }
        }
      }
      // d) the signal at the next junction (none once inside one)
      // long vehicles can have the nose at the line while the centre is a tile further back
      let sigTile = -1, extra = 0, chain = false;
      if (this.junc[ni] && !this.junc[i]) sigTile = ni;
      // two junction tiles side by side work as one big crossing: no second light, but the box rule still holds
      else if (this.junc[ni] && this.junc[i]) { sigTile = ni; chain = true; }
      else if (!this.junc[i] && c.L > 1 && next !== undefined) {
        const n2 = ni + d[1] * N + d[0];
        const m = nx >= 0 && nz >= 0 && nx < N && nz < N ? this.roadMask(city, nx, nz) : 0;
        if (n2 >= 0 && n2 < N * N && this.junc[n2] && ((m >> c.dout) & 1) && ((m >> ((c.dout + 2) & 3)) & 1)) { sigTile = n2; extra = 2; }
      }
      if (sigTile >= 0 && c.siren && !chain) {
        const [s] = this.signal(sigTile, c.dout & 1);
        const stop = (1 - c.t) * c.len + extra - c.L / 2;
        if (s !== 2 && stop < 1.6) v0 = Math.min(v0, c.vmax * 0.6);
      }
      if (sigTile >= 0 && !c.siren && !chain) {
        const [s] = this.signal(sigTile, c.dout & 1);
        const stop = (1 - c.t) * c.len + extra - c.L / 2 - 0.05;
        const need = c.v * c.v / (2 * Math.max(stop, 0.01));
        if (stop > -0.1 && ((s === 0 && need < IDM.DMAX) || (s === 1 && need < IDM.B * 1.1))) lead(Math.max(stop, 0), 0);
      }
      // g) level crossings: wait at the line while the lights flash, and never stop on the track
      const xs = this.xingAt.size ? this.xingAt.get(ni) : null;
      if (xs && !this.xingAt.get(i)) {
        const stop = (1 - c.t) * c.len + 0.28 - c.L / 2;
        if (stop > -0.05) {
          let wait = xs.closed || xs.down > 0.05;
          if (!wait) {
            // room on the far side of the track for the whole vehicle
            const m = this.roadMask(city, xs.x, xs.z), back = (c.dout + 2) & 3;
            let od = c.dout;
            if (!((m >> od) & 1)) for (let k = 0; k < 4; k++) if (((m >> k) & 1) && k !== back) od = k;
            const ex = xs.x + DIRS[od][0], ez = xs.z + DIRS[od][1], et = ez * N + ex;
            if (ex >= 0 && ez >= 0 && ex < N && ez < N) {
              // the tail has to clear the track: a slow queue on the far side, or a red light just past it, means wait here
              for (const o of byTile.get(et) || []) if (o.din === od && o.t * o.len - o.L / 2 < c.L + 0.15 && o.v < 1.0) { wait = true; break; }
              if (!wait && this.junc[et] && !c.siren && this.signal(et, od & 1)[0] !== 2) wait = true;
            }
          }
          if (wait && (stop > 0.25 || c.v * c.v / (2 * Math.max(stop, 0.01)) < IDM.DMAX * 1.3)) lead(Math.max(stop, 0), 0);
        }
      }
      // e) the junction box: go in only when nothing already in it, or about to be, crosses our way
      if (sigTile >= 0) {
        const jx = sigTile % N, jz = (sigTile / N) | 0;
        if (!c.plan || c.plan.tile !== sigTile) {
          const probe = { x: jx, z: jz, din: c.dout, route: c.route ? c.route.filter((r, k) => !(k === 0 && r === sigTile)) : null };
          c.plan = { tile: sigTile, out: extra ? c.dout : (c.plan2 && c.plan2.tile === sigTile ? c.plan2.out : this.chooseOut(city, probe)) };
        }
        const mv = c.dout * 4 + c.plan.out;
        const stop = (1 - c.t) * c.len + extra - c.L / 2 - 0.05;
        if (stop < 0.9) {
          const conf = this.conflicts(), held = this.claims.get(sigTile) || [];
          let clash = stop > -0.1 && held.some(o => conf[mv * 16 + o]);
          if (!clash && !c.siren && stop > -0.1) clash = (this.sirenClaims.get(sigTile) || []).some(o => (o >> 2) !== (mv >> 2));
          if (!clash && stop > -0.1) {
            const din = mv >> 2;
            if (c.L > 1.2 || (c.siren && (c.lat || 0) < -0.1)) clash = held.some(o => (o >> 2) !== din);
            if (!clash) clash = (this.longClaims.get(sigTile) || []).some(o => (o >> 2) !== din);
          }
          // and room on the far side, so we don't stop in the middle of the box
          if (!clash && stop > -0.1) {
            const od = DIRS[c.plan.out], ex = jx + od[0], ez = jz + od[1];
            for (const o of byTile.get(ez * N + ex) || []) if (o.din === c.plan.out && o.t * o.len < o.L / 2 + c.L + 0.25 && o.v < 0.4) { clash = true; break; }
          }
          // two vehicles each holding the box the other needs (side-by-side junctions), or a long stand-off:
          // the older one goes, the other keeps waiting
          // two junctions side by side are one box: from outside, the way through the second one must be free too
          let t2 = -1, mv2 = 0;
          if (!clash && !chain && stop > -0.1) {
            const od = DIRS[c.plan.out], ex = jx + od[0], ez = jz + od[1], e2 = ez * N + ex;
            if (ex >= 0 && ez >= 0 && ex < N && ez < N && this.junc[e2]) {
              if (!c.plan2 || c.plan2.tile !== e2) {
                const r = probeRoute(c.route, sigTile, e2);
                c.plan2 = { tile: e2, out: this.chooseOut(city, { x: ex, z: ez, din: c.plan.out, route: r }) };
              }
              t2 = e2; mv2 = c.plan.out * 4 + c.plan2.out;
              const held2 = this.claims.get(e2) || [];
              clash = held2.some(o => conf[mv2 * 16 + o]);
              if (!clash && !c.siren) clash = (this.sirenClaims.get(e2) || []).some(o => (o >> 2) !== (mv2 >> 2));
              if (!clash && c.L > 1.2) clash = held2.some(o => (o >> 2) !== c.plan.out);
              if (!clash) clash = (this.longClaims.get(e2) || []).some(o => (o >> 2) !== c.plan.out);
            }
          }
          if (clash && (chain || (c.stopT || 0) > 15)) {
            const own = (this.claimOwners.get(sigTile) || []).filter(([o, q]) => q !== c && (conf[mv * 16 + o] || ((o >> 2) !== (mv >> 2) && (c.L > 1.2 || q.L > 1.2 || q.siren))));
            if (own.length && own.every(([, q]) => (q.plan && q.plan.tile === i && q.v < 0.05 && c.id < q.id) || outwaits(q))) clash = false;
          }
          if (clash) lead(Math.max(stop, 0), 0);
          else { this.claim(sigTile, mv); if (t2 >= 0) this.claim(t2, mv2); }
        }
      }
      // f) answering a call: pull up in the middle of the tile by the building
      c.atScene = false;
      if (c.inc) {
        const inc = city.incidents.find(n => n.id === c.inc);
        if (!inc) { c.inc = 0; c.siren = false; c.route = null; }
        else if (i === inc.road && (!c.route || !c.route.length)) {
          c.atScene = true;
          lead(Math.max(0, (0.55 - c.t) * c.len), 0);
        }
      }
      c.atStop = false;
      if (c.type === T_BUS && c.stopTile === i && (!c.route || !c.route.length)) {
        c.atStop = true;
        lead(Math.max(0, (0.5 - c.t) * c.len), 0);
      }
      // intelligent driver model
      const v = c.v, s = Math.max(gap, 0.001);
      const ss = IDM.S0 + Math.max(0, v * IDM.T + v * (v - vl) / (2 * Math.sqrt(IDM.A * IDM.B)));
      let a = IDM.A * (1 - Math.pow(v / v0, 4) - (gap < 1e8 ? (ss / s) * (ss / s) : 0));
      if (v > v0) a = Math.min(a, -IDM.B * 0.5);
      c.acc = Math.max(-IDM.DMAX, Math.min(IDM.A, a));
      c.v0 = v0;
      c.free = gap < 1e8 ? Math.max(0, gap - 0.02) : 1e9;
    }

    // signal heads: one pole per approach, at the far right corner, facing the driver
    buildSignals(city) {
      const L = this.sigList || (this.sigList = new LM.InstList());
      L.clear();
      if (!this.juncTiles) return;
      for (const i of this.juncTiles) {
        const x = i % N, z = (i / N) | 0;
        const [cx, cz] = LM.tileCenter(x, z);
        const m = this.roadMask(city, x, z);
        for (let k = 0; k < 4; k++) {
          if (!((m >> k) & 1)) continue;
          const tx = -DIRS[k][0], tz = -DIRS[k][1];         // travel direction of traffic coming from arm k
          const rx = -tz, rz = tx;                           // the side its lane is on
          const px = cx + tx * 0.93 + rx * 0.93, pz = cz + tz * 0.93 + rz * 0.93;
          const rot = Math.atan2(-tx, -tz);
          const [cs] = this.signal(i, k & 1);
          const ws = this.walk(i, (k & 1) ^ 1);
          L.push(px, 0.01, pz, rot, 1, 1, 1, 0, 0.2, 0.2, 0.2, 0, ((i * 7 + k) % 13) / 13, cs, ws, LM.K.signal);
        }
      }
    }

    // ---------------------------------------------------------------- pedestrians on the sidewalks
    pedPath(p) {
      const [cx, cz] = LM.tileCenter(p.x, p.z);
      const di = DIRS[p.din], dout = DIRS[p.dout];
      const ri = [-di[1], di[0]], ro = [-dout[1], dout[0]];
      const E = [cx - di[0] + ri[0] * 0.84 * p.side, cz - di[1] + ri[1] * 0.84 * p.side];
      // turning back: stay on the same pavement, so the walking side swaps
      if (p.dout === ((p.din + 2) & 3)) p.side = -p.side;
      const L = 0.84 * p.side;
      const X = [cx + dout[0] + ro[0] * L, cz + dout[1] + ro[1] * L];
      const k = p.din === p.dout ? 0.66 : 0.55;
      p.E = E; p.X = X; p.c1 = [E[0] + di[0] * k, E[1] + di[1] * k]; p.c2 = [X[0] - dout[0] * k, X[1] - dout[1] * k];
      let len = 0, a = E;
      for (let s = 1; s <= 6; s++) { const q = bez(E, p.c1, p.c2, X, s / 6); len += Math.hypot(q[0] - a[0], q[1] - a[1]); a = q; }
      p.len = Math.max(0.1, len);
    }
    pedRoad(city, x, z) { return x >= 0 && z >= 0 && x < N && z < N && city.road[z * N + x] === 1 && city.type[z * N + x] === LM.T_LAND; }
    pedOut(city, p) {
      const i = p.z * N + p.x;
      if (this.junc && this.junc[i]) {
        // at a junction: cross straight over the side street, or round the near corner; never diagonally
        const di = DIRS[p.din], o = [-di[1] * p.side, di[0] * p.side];
        const near = DIRS.findIndex(d => d[0] === o[0] && d[1] === o[1]);
        const can = (k) => this.pedRoad(city, p.x + DIRS[k][0], p.z + DIRS[k][1]);
        const st = can(p.din), nt = near >= 0 && can(near);
        if (st && nt) return this.rnd() < 0.55 ? p.din : near;
        if (st) return p.din;
        if (nt) return near;
        return (p.din + 2) & 3;
      }
      const opts = [];
      for (let k = 0; k < 4; k++) { const [dx, dz] = DIRS[k]; if (k !== ((p.din + 2) & 3) && this.pedRoad(city, p.x + dx, p.z + dz)) opts.push(k); }
      if (!opts.length) return (p.din + 2) & 3;
      if (opts.includes(p.din) && this.rnd() < 0.6) return p.din;
      return opts[(this.rnd() * opts.length) | 0];
    }
    updatePeds(city, simDt, dt, quality, paused) {
      this.pedList.clear();
      const st = city.stats;
      const target = Math.min([40, 100, 180, 260][quality] || 100, Math.floor(st.pop / 18 + (st.jobsC + st.jobsI) / 50), Math.floor(st.roads * 1.2));
      if (!paused && this.roadTiles && this.roadTiles.length) {
        this.pedAcc += dt;
        while (this.pedAcc > 0.2) {
          this.pedAcc -= 0.2;
          if (this.peds.length >= target) break;
          const i = this.roadTiles[(this.rnd() * this.roadTiles.length) | 0], x = i % N, z = (i / N) | 0;
          if (!this.pedRoad(city, x, z) || this.xingAt.has(i)) continue;
          const opts = []; for (let k = 0; k < 4; k++) { const [dx, dz] = DIRS[k]; if (this.pedRoad(city, x - dx, z - dz)) opts.push(k); }
          const din = opts.length ? opts[(this.rnd() * opts.length) | 0] : 0;
          const winter = LM.seasonNow && LM.seasonNow.snow > 0;
          const pal = winter ? [[0.12, 0.13, 0.15], [0.35, 0.1, 0.1], [0.42, 0.33, 0.22], [0.1, 0.16, 0.3], [0.6, 0.58, 0.55], [0.2, 0.28, 0.2]]
            : [[0.9, 0.9, 0.88], [0.12, 0.25, 0.55], [0.75, 0.2, 0.15], [0.1, 0.1, 0.11], [0.85, 0.7, 0.2], [0.3, 0.55, 0.4], [0.6, 0.45, 0.7], [0.5, 0.5, 0.52]];
          if (this.junc && this.junc[i]) continue;
          const seed = this.rnd(), female = (seed * 5.3) % 1 < 0.5;
          const p = { x, z, din, dout: 0, t: this.rnd(), side: this.rnd() < 0.5 ? 1 : -1, v: 0.32 + this.rnd() * 0.18, life: 30 + this.rnd() * 60, fade: 0,
            seed, female, col: pal[(this.rnd() * pal.length) | 0], s: (female ? 0.9 : 0.97) + this.rnd() * 0.1, pause: 0 };
          p.dout = this.pedOut(city, p);
          this.pedPath(p);
          this.peds.push(p);
        }
      }
      const alive = [];
      for (const p of this.peds) {
        p.life -= simDt;
        if (p.life < 0 || this.peds.length > target * 1.3 + 4) p.dying = true;
        p.fade = LM.clamp(p.fade + (p.dying ? -simDt : simDt) * 1.5, 0, 1);
        if (p.dying && p.fade <= 0) continue;
        if (!this.pedRoad(city, p.x, p.z)) continue;
        // now and then someone stops for a moment
        if (p.pause > 0) p.pause -= simDt;
        else if (simDt > 0 && this.rnd() < simDt * 0.02) p.pause = 1 + this.rnd() * 3;
        let moving = p.pause > 0 ? 0 : 1;
        // crossings: wait at the kerb for the walk signal and for the road to be clear, then go
        const ji = p.z * N + p.x;
        const onCross = this.junc && this.junc[ji] && p.dout === p.din;
        p.waiting = false;
        p.blockedBy = 0;
        if (onCross) {
          const di = DIRS[p.din], o = [-di[1] * p.side, di[0] * p.side];
          p.zone = ji * 4 + DIRS.findIndex(dd => dd[0] === o[0] && dd[1] === o[1]);
        } else p.zone = undefined;
        if (onCross && p.t < 0.08) {
          let ok = this.walk(ji, p.din & 1) === 1 && !(this.zoneCars && this.zoneCars.has(p.zone));
          // a siren close by: wait on the kerb even on a walk signal
          if (ok && this.sirens && p.px !== undefined) for (const q of this.sirens) if (Math.abs(q[0] - p.px) < 2.8 && Math.abs(q[1] - p.pz) < 2.8) { ok = false; break; }
          if (!ok) { moving = 0; p.waiting = true; p.t = Math.min(p.t, 0.05); p.pause = 0; }
          else if (p.pause > 0) { moving = 1; p.pause = 0; }
        } else if (onCross && this.byTile && p.px !== undefined) {
          // halfway over and a car is in the way: wait for it to pass
          const qx = p.px + DIRS[p.din][0] * 0.16, qz = p.pz + DIRS[p.din][1] * 0.16;
          for (const c of this.byTile.get(ji) || []) {
            // is the spot just ahead inside the car's footprint (with a little room)?
            for (const [sx, sz] of [[qx, qz], [p.px, p.pz]]) {
              const dx = sx - c.px, dz = sz - c.pz;
              if (Math.abs(dx * c.hx + dz * c.hz) < c.L / 2 + 0.08 && Math.abs(dx * c.hz - dz * c.hx) < c.W / 2 + 0.08) { p.blockedBy = c.id; break; }
            }
            if (p.blockedBy) break;
          }
        }
        if (onCross && p.t >= 0.04) p.pause = 0, moving = p.waiting || p.blockedBy ? 0 : 1;
        // level crossing: wait before the track while the lights flash (someone already on it walks off)
        if (this.xingAt.size) {
          const xs = this.xingAt.get(ji);
          if (xs && (xs.closed || xs.down > 0.05) && p.t < 0.2) { moving = 0; p.waiting = true; p.pause = 0; }
          else if (xs && p.t >= 0.15 && p.t < 0.85) { p.pause = 0; moving = xs.closed ? 1.8 : 1; }
        }
        p.t += p.v * (onCross && p.t > 0.05 ? 1.25 : 1) * moving * simDt / p.len;
        while (p.t >= 1) {
          const [dx, dz] = DIRS[p.dout];
          if (!this.pedRoad(city, p.x + dx, p.z + dz)) { p.t = 0.999; p.dying = true; break; }
          const left = (p.t - 1) * p.len;
          p.x += dx; p.z += dz; p.din = p.dout; p.dout = this.pedOut(city, p);
          this.pedPath(p);
          p.t = left / p.len;
        }
        alive.push(p);
        const q = bez(p.E, p.c1, p.c2, p.X, p.t);
        const q2 = bez(p.E, p.c1, p.c2, p.X, Math.min(1, p.t + 0.03)), q1 = bez(p.E, p.c1, p.c2, p.X, Math.max(0, p.t - 0.03));
        const rot = Math.atan2(q2[0] - q1[0], q2[1] - q1[1]) || 0;
        p.px = q[0]; p.pz = q[1];
        p.crossing = this.junc && this.junc[p.z * N + p.x] && p.dout === p.din && p.t > 0.03 && p.t < 0.97 && !p.waiting;
        const s = p.s * (0.3 + 0.7 * p.fade);
        const wn = LM.weatherNow, umb = wn && wn.rain > 0.3 && (p.seed * 3.7) % 1 < 0.85 ? 1 : 0;
        this.pedList.push(q[0], 0.012, q[1], rot, s, s, s, 0, p.col[0], p.col[1], p.col[2], umb, p.seed, p.v * 22, moving * (paused ? 0 : 1), LM.K.person);
      }
      this.peds = alive;
      // standing at the shelters
      for (const s of this.stopPeds || []) {
        const w = this.waiting.get(s.id) || 0;
        if (!w) continue;
        const b = s.b, [cx, cz] = LM.tileCenter(b.x, b.z), c = Math.cos(b.rot), sn = Math.sin(b.rot);
        for (let k = 0; k < w; k++) {
          const lx = -0.35 + k * 0.16, lz = 0.5 + (k % 2) * 0.12;
          const seed = (s.id * 7.31 + k * 3.17) % 1;
          const wn = LM.weatherNow, umb = wn && wn.rain > 0.3 && k % 2 === 0 ? 1 : 0;
          const col = [[0.12, 0.25, 0.55], [0.75, 0.2, 0.15], [0.1, 0.1, 0.11], [0.85, 0.7, 0.2], [0.9, 0.9, 0.88]][k % 5];
          this.pedList.push(cx + c * lx + sn * lz, 0.05, cz - sn * lx + c * lz, b.rot, 1, 1, 1, 0, col[0], col[1], col[2], umb, seed, 0, 0, LM.K.person);
        }
      }
    }
    // ---------------------------------------------------------------- boats wandering on open water
    updateBoats(city, simDt) {
      for (const l of this.boatLists) l.clear();
      if (!this.deep) {
        // distance from the shore, in tiles, for every water tile
        const d = new Uint8Array(N * N).fill(0), q = [];
        for (let i = 0; i < N * N; i++) if (city.type[i] === LM.T_WATER) d[i] = 255; else q.push(i);
        for (let h = 0; h < q.length; h++) {
          const i = q[h], x = i % N, z = (i / N) | 0;
          for (const [dx, dz] of DIRS) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; const j = Z * N + X; if (d[j] === 255) { d[j] = d[i] + 1; q.push(j); } }
        }
        this.deep = d;
        this.deepTiles = []; for (let i = 0; i < N * N; i++) if (d[i] >= 3 && d[i] < 255) this.deepTiles.push(i);
      }
      const D = this.deep, T = this.deepTiles;
      const target = Math.min(12, Math.floor(T.length / 35));
      const deepAt = (wx, wz) => { const t = LM.worldToTile(wx, wz); const x = t[0], z = t[1]; return (x < 0 || z < 0 || x >= N || z >= N) ? 0 : D[z * N + x]; };
      const pickTarget = (b) => {
        for (let k = 0; k < 10; k++) {
          const i = T[(this.rnd() * T.length) | 0];
          const [tx, tz] = LM.tileCenter(i % N, (i / N) | 0);
          if (Math.hypot(tx - b.x, tz - b.z) > 40) continue;
          let ok = true;
          for (let s = 1; s < 10; s++) { const f = s / 10; if (deepAt(b.x + (tx - b.x) * f, b.z + (tz - b.z) * f) < 2) { ok = false; break; } }
          if (ok) { b.tx = tx; b.tz = tz; return; }
        }
        b.tx = b.x + Math.sin(b.h) * 3; b.tz = b.z + Math.cos(b.h) * 3;
      };
      while (this.boats.length < target && T.length) {
        const i = T[(this.rnd() * T.length) | 0];
        const [x, z] = LM.tileCenter(i % N, (i / N) | 0);
        const sail = this.rnd() < 0.55;
        const b = { x, z, h: this.rnd() * 6.28, v: 0, vmax: sail ? 0.7 + this.rnd() * 0.4 : 1.2 + this.rnd() * 0.6, sail, seed: this.rnd(),
          color: this.rnd() < 0.6 ? [0.93, 0.93, 0.9] : [[0.1, 0.2, 0.45], [0.7, 0.12, 0.1], [0.1, 0.35, 0.3]][(this.rnd() * 3) | 0], fade: 0 };
        pickTarget(b);
        this.boats.push(b);
      }
      if (this.boats.length > target) this.boats.length = target;
      const tm = performance.now() / 1000;
      for (const b of this.boats) {
        b.fade = Math.min(1, b.fade + simDt);
        const dx = b.tx - b.x, dz = b.tz - b.z, dist = Math.hypot(dx, dz);
        if (dist < 1.5) pickTarget(b);
        const want = Math.atan2(dx, dz);
        let dh = want - b.h; while (dh > Math.PI) dh -= 6.2832; while (dh < -Math.PI) dh += 6.2832;
        b.h += LM.clamp(dh, -0.6 * simDt, 0.6 * simDt);
        b.v = LM.lerp(b.v, b.vmax * (Math.abs(dh) > 1 ? 0.4 : 1), Math.min(1, simDt * 0.5));
        const nx = b.x + Math.sin(b.h) * b.v * simDt, nz = b.z + Math.cos(b.h) * b.v * simDt;
        if (deepAt(nx, nz) >= 1) { b.x = nx; b.z = nz; } else pickTarget(b);
        const bob = Math.sin(tm * 1.3 + b.seed * 20) * 0.015;
        const s = b.fade;
        this.boatLists[b.sail ? 0 : 1].push(b.x, LM.WATER_Y + bob, b.z, b.h, s, s, s, 0, b.color[0], b.color[1], b.color[2], 0, b.seed, 0, 0, LM.K.boat);
      }
    }
  }
  LM.Traffic = Traffic;
  LM.windStrength = 1;
})(window.LM);
