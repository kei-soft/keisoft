// Lumenmere — city simulation: zones, growth, utilities, services, land value, budget
'use strict';
(function (LM) {
  const N = LM.N;
  const MONTH_LEN = 8;      // game seconds per month at speed 1
  const DAY_LEN = 160;      // game seconds per day/night cycle at speed 1
  const TICK = 0.25;

  // tool / building catalogue
  const CAT = {
    road: { cost: 12, bridge: 70 },
    highway: { cost: 40, bridge: 150, up: 28 },
    rail: { cost: 22, bridge: 95 },
    level: { cost: 30, perH: 45 },
    fill: { cost: 60, water: 180 },
    dig: { cost: 140 },
    station: { size: 2, cost: 3200, upkeep: 40, r: 12, cov: 'transit' },
    busstop: { size: 1, cost: 150, upkeep: 4, r: 7, cov: 'transit', amt: 0.7 },
    res: { cost: 4, zone: 1 }, com: { cost: 4, zone: 2 }, ind: { cost: 4, zone: 3 },
    power: { size: 2, cost: 4000, upkeep: 60, power: 1800, poll: 110, pollR: 9 },
    solar: { size: 2, cost: 6500, upkeep: 35, power: 900 },
    water: { size: 2, cost: 2200, upkeep: 35, water: 1500 },
    police: { size: 2, cost: 1800, upkeep: 45, r: 13, cov: 'police' },
    fire: { size: 2, cost: 1800, upkeep: 45, r: 13, cov: 'fire' },
    clinic: { size: 2, cost: 3000, upkeep: 70, r: 15, cov: 'health' },
    school: { size: 2, cost: 2500, upkeep: 55, r: 15, cov: 'edu' },
    park: { size: 1, cost: 150, upkeep: 3, r: 5, cov: 'park', amt: 0.7 },
    plaza: { size: 2, cost: 900, upkeep: 12, r: 8, cov: 'park', amt: 1 },
    tower: { size: 1, cost: 6000, upkeep: 30, r: 16, cov: 'landmark', tour: 70 },
    museum: { size: 2, cost: 9000, upkeep: 55, r: 15, cov: 'landmark', tour: 110 },
    ferris: { size: 2, cost: 7000, upkeep: 40, r: 14, cov: 'landmark', tour: 90 },
    stadium: { size: 3, cost: 14000, upkeep: 90, r: 18, cov: 'landmark', amt: 1.2, tour: 150 },
    harbor: { size: 2, cost: 16000, upkeep: 80, tour: 25, trade: 1 },
    port: { size: 4, cost: 60000, upkeep: 320, tour: 15, trade: 4 },
    airport: { size: 4, cost: 30000, upkeep: 160, poll: 60, pollR: 7, tour: 60, air: 1 },
    tree: { cost: 8 },
    bulldoze: { cost: 6 },
  };
  LM.CAT = CAT;

  // growth stages: reach the population to move up; each step pays a grant and opens new tools
  const STAGES = [
    { pop: 0, reward: 0, open: ['inspect', 'road', 'bulldoze', 'level', 'fill', 'dig', 'res', 'com', 'ind', 'power', 'water', 'park', 'tree'] },
    { pop: 150, reward: 3000, open: ['police', 'fire', 'busstop'] },
    { pop: 500, reward: 5000, open: ['clinic', 'school', 'plaza'] },
    { pop: 1500, reward: 8000, open: ['rail', 'station', 'solar', 'museum', 'harbor'] },
    { pop: 3000, reward: 12000, open: ['highway', 'ferris', 'stadium', 'port'] },
    { pop: 6000, reward: 20000, open: ['tower', 'airport'] },
    { pop: 12000, reward: 30000, open: [] },
    { pop: 25000, reward: 50000, open: [] },
    { pop: 50000, reward: 80000, open: [] },
  ];
  LM.STAGES = STAGES;
  // side goals inside a stage, each paid once per stage
  const GOALS = [
    { id: 'g_happy', ok: (c, st) => c.stats.happy >= 55 + st * 3, n: (c, st) => 55 + st * 3, reward: (st) => 1000 + st * 600 },
    { id: 'g_balance', ok: (c) => c.month > 0 && c.stats.income > c.stats.expense, reward: (st) => 800 + st * 500 },
    { id: 'g_utils', ok: (c) => c.stats.pop > 0 && c.stats.unpowered === 0 && c.stats.unwatered === 0, reward: (st) => 600 + st * 400 },
    { id: 'g_safety', ok: (c, st) => st >= 1 && (c.incStats.handled - (c.goalBase || 0)) >= 3 + st, n: (c, st) => 3 + st, reward: (st) => 1200 + st * 500, from: 1 },
  ];
  LM.GOALS = GOALS;
  const SERVICE = ['power', 'solar', 'water', 'police', 'fire', 'clinic', 'school', 'park', 'plaza', 'tower', 'station', 'busstop', 'museum', 'ferris', 'stadium', 'harbor', 'port', 'airport'];
  // city policies: each costs money every month and changes how the city behaves
  const POLICIES = [
    { id: 'p_freebus', cost: (c) => 60 + (c.stats.stops || 0) * 14 },
    { id: 'p_recycle', cost: (c) => 40 + c.stats.pop * 0.04 },
    { id: 'p_patrol', cost: (c) => 40 + c.stats.pop * 0.03 },
    { id: 'p_saving', cost: (c) => 30 + c.stats.pop * 0.02 },
    { id: 'p_promo', cost: () => 280 },
    { id: 'p_prep', cost: (c) => 40 + c.stats.pop * 0.025 },
  ];
  LM.POLICIES = POLICIES;
  const RUIN_TYPES = ['R', 'C', 'I'].concat(SERVICE);
  const POP = { R: [0, 10, 36, 95, 460], C: [0, 8, 26, 72, 340], I: [0, 14, 42, 96] };
  const VALUE_REQ = [0, 0, 62, 100, 140], VALUE_REQ_I = [0, 0, 0, 0];
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W

  class City {
    constructor(seed) { this.reset(seed || (Math.random() * 1e6) | 0); }

    reset(seed) {
      this.seed = seed;
      this.world = LM.makeWorld(seed);
      const S = N * N;
      this.type = this.world.type;
      this.road = new Uint8Array(S);
      this.rail = new Uint8Array(S);
      this.zone = new Uint8Array(S);
      this.bld = new Int32Array(S);
      this.tree = new Uint8Array(this.world.trees);
      this.power = new Uint8Array(S);
      this.water = new Uint8Array(S);
      this.value = new Uint8Array(S);
      this.poll = new Uint8Array(S);
      this.crime = new Uint8Array(S);
      this.serv = new Uint8Array(S);
      this.roadDist = new Uint8Array(S).fill(9);
      this.cov = { police: new Float32Array(S), fire: new Float32Array(S), health: new Float32Array(S), edu: new Float32Array(S), park: new Float32Array(S), landmark: new Float32Array(S), transit: new Float32Array(S) };
      this.buildings = new Map();
      this.nextId = 1;
      this.money = 30000;
      this.loans = [];
      this.leveled = [];   // old saves: tiles cut flat
      this.terra = [];     // terrain edits in order: tile * 4 + (0 level, 1 fill, 2 dig)
      this.month = 0;
      this.monthAcc = 0;
      this.tickAcc = 0;
      this.slowAcc = 0;
      this.tod = 0.30;
      this.todMode = 'cycle';
      this.tax = { R: 9, C: 9, I: 9 };
      this.funding = 100;
      this.demand = { R: 0.9, C: 0.4, I: 0.6 };
      this.stats = { pop: 0, jobsC: 0, jobsI: 0, happy: 60, income: 0, expense: 0, powerCap: 0, powerUsed: 0, waterCap: 0, waterUsed: 0, roads: 0, bridges: 0, unpowered: 0, unwatered: 0 };
      this.history = [];
      this.milestone = 0;
      this.stage = 0; this.goalsDone = 0; this.goalBase = 0; this.sandbox = false; this.goalAcc = 0;
      this.incidents = []; this.incId = 0; this.incAcc = 0; this.incPenalty = 0;
      this.incStats = { handled: 0, lost: 0 };
      this.congest = new Uint8Array(S);
      this.policies = {};
      this.disasterMode = 1; this.disaster = null; this.disAcc = 0; this.shake = 0; this.floodWater = null; this.disStats = { count: 0, ruined: 0, rebuilt: 0 }; this.lastDisaster = null;
      this.riders = 0;
      this.events = [];
      this.zoneList = [];
      this.dirty = { util: true, cov: true, maps: true, geo: true, data: true, zones: true, roads: true };
      this.version = 0;
      this.computeRoadDist();
      this.computeMaps();
    }

    idx(x, z) { return z * N + x; }
    inside(x, z) { return x >= 0 && z >= 0 && x < N && z < N; }
    msg(key, vars, kind) { this.events.push({ key, vars, kind: kind || 'info' }); }
    touch(...k) { k.forEach(n => this.dirty[n] = true); this.version++; }

    // ---------------------------------------------------------------- queries
    toolCost(tool, tiles) {
      const c = CAT[tool];
      if (!c) return 0;
      if (tool === 'road') {
        let s = 0;
        for (const [x, z] of tiles) { const i = this.idx(x, z); if (this.road[i]) continue; s += (this.type[i] === LM.T_LAND ? c.cost : c.bridge); }
        return s;
      }
      if (tool === 'highway') {
        let s = 0;
        for (const [x, z] of tiles) { const i = this.idx(x, z); if (this.road[i] === 2 || !this.tileOk('highway', x, z)) continue; s += this.road[i] ? c.up : (this.type[i] === LM.T_LAND ? c.cost : c.bridge); }
        return s;
      }
      if (tool === 'fill') { let s = 0; for (const [x, z] of tiles) if (this.tileOk('fill', x, z)) s += this.type[this.idx(x, z)] === LM.T_WATER ? c.water : c.cost; return s; }
      if (tool === 'dig') { let s = 0; for (const [x, z] of tiles) if (this.tileOk('dig', x, z)) s += c.cost; return s; }
      if (tool === 'level') { let s = 0; for (const [x, z] of tiles) if (this.tileOk('level', x, z)) s += c.cost + Math.round(this.world.tileRelief(x, z) * c.perH); return s; }
      if (tool === 'rail') { let s = 0; for (const [x, z] of tiles) { const i = this.idx(x, z); if (!this.rail[i] && this.tileOk('rail', x, z)) s += this.type[i] === LM.T_WATER ? c.bridge : c.cost; } return s; }
      if (c.size) return c.cost;
      if (tool === 'bulldoze') {
        let s = 0;
        for (const [x, z] of tiles) { const i = this.idx(x, z); if (this.road[i] || this.rail[i] || this.bld[i] || this.zone[i] || this.tree[i]) s += c.cost; }
        return s;
      }
      return c.cost * tiles.length;
    }

    canPlace(tool, x, z) {
      const c = CAT[tool], s = c.size || 1;
      const harbor = tool === 'harbor' || tool === 'port';
      if (harbor && this.waterSide(x, z, s) < 0) return false;
      for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) {
        const X = x + dx, Z = z + dz;
        if (!this.inside(X, Z)) return false;
        const i = this.idx(X, Z);
        if ((this.type[i] !== LM.T_LAND && !(harbor && this.type[i] === LM.T_SHORE)) || this.road[i] || this.rail[i]) return false;
        const b = this.bld[i] && this.buildings.get(this.bld[i]);
        if (b && SERVICE.includes(b.type)) return false;
      }
      return true;
    }

    tileOk(tool, x, z) {
      if (!this.inside(x, z)) return false;
      const i = this.idx(x, z), t = this.type[i];
      if (tool === 'level') return (t === LM.T_HILL || t === LM.T_SHORE) && !this.road[i] && !this.rail[i] && !this.bld[i];
      if (tool === 'fill') return (t === LM.T_WATER || t === LM.T_SHORE) && !this.road[i] && !this.rail[i] && !this.bld[i];
      if (tool === 'dig') return (t === LM.T_LAND || t === LM.T_SHORE) && !this.road[i] && !this.rail[i] && !this.bld[i];
      if (tool === 'rail') {
        if (this.rail[i]) return true;
        if (t === LM.T_HILL) return false;
        if (this.road[i]) return this.road[i] === 1 && t === LM.T_LAND && this.nb(this.road, x, z) <= 2;
        const b = this.bld[i] && this.buildings.get(this.bld[i]);
        return !(b && SERVICE.includes(b.type));
      }
      if (tool === 'highway') {
        if (this.road[i]) return true;
        if (this.rail[i] || t === LM.T_HILL) return false;
        const b = this.bld[i] && this.buildings.get(this.bld[i]);
        return !(b && SERVICE.includes(b.type));
      }
      if (tool === 'road') {
        if (this.road[i]) return true;
        if (this.rail[i]) return t === LM.T_LAND && this.nb(this.rail, x, z) <= 2 && !this.stationAt(x, z);
        if (t === LM.T_HILL) return false;
        const b = this.bld[i] && this.buildings.get(this.bld[i]);
        return !(b && SERVICE.includes(b.type));
      }
      if (tool === 'res' || tool === 'com' || tool === 'ind') return t === LM.T_LAND && !this.road[i] && !this.rail[i] && !(this.bld[i] && SERVICE.includes(this.buildings.get(this.bld[i]).type));
      if (tool === 'tree') return t !== LM.T_WATER && !this.road[i] && !this.rail[i] && !this.bld[i];
      if (tool === 'bulldoze') return true;
      return this.canPlace(tool, x, z);
    }

    // ---------------------------------------------------------------- edits
    apply(tool, tiles) {
      if (!this.unlocked(tool)) { this.msg('locked', { n: LM.fmtNum(this.unlockPop(tool)) }, 'warn'); return false; }
      const cost = this.toolCost(tool, tiles);
      // demolition always works, even in debt, so costly buildings can be removed to cut upkeep
      if (cost > this.money && tool !== 'bulldoze') { this.msg(this.money < 0 ? 'nomoney_debt' : 'nomoney', null, 'warn'); return false; }
      let done = 0, xing = 0;
      if (tool === 'road') {
        for (const [x, z] of tiles) {
          if (!this.tileOk('road', x, z)) continue;
          const i = this.idx(x, z);
          if (this.road[i]) continue;
          this.clearTile(i, true);
          this.road[i] = 1; this.zone[i] = 0; this.tree[i] = 0;
          done++;
          if (this.rail[i]) xing++;
        }
        if (done) this.touch('util', 'geo', 'data', 'roads', 'zones');
        if (xing) { this.touch('rails'); this.msg('xing_made', null, 'info'); }
      } else if (tool === 'highway') {
        for (const [x, z] of tiles) {
          if (!this.tileOk('highway', x, z)) continue;
          const i = this.idx(x, z);
          if (this.road[i] === 2) continue;
          if (!this.road[i]) this.clearTile(i, true);
          this.road[i] = 2; this.zone[i] = 0; this.tree[i] = 0;
          done++;
        }
        if (done) this.touch('util', 'geo', 'data', 'roads', 'zones');
      } else if (tool === 'level') {
        for (const [x, z] of tiles) {
          if (!this.tileOk('level', x, z)) continue;
          const i = this.idx(x, z);
          this.world.flattenTile(x, z);
          this.tree[i] = 0;
          this.terra.push(i * 4);
          done++;
        }
        if (done) { this.touch('util', 'geo', 'data', 'zones', 'cov', 'maps', 'terrain'); this.computeRoadDist(); }
      } else if (tool === 'fill' || tool === 'dig') {
        for (const [x, z] of tiles) {
          if (!this.tileOk(tool, x, z)) continue;
          const i = this.idx(x, z);
          this.world.editTile(x, z, tool);
          this.tree[i] = 0; if (tool === 'dig') this.zone[i] = 0;
          this.terra.push(i * 4 + (tool === 'fill' ? 1 : 2));
          done++;
        }
        if (done) { this.touch('util', 'geo', 'data', 'zones', 'cov', 'maps', 'terrain'); this.computeRoadDist(); }
      } else if (tool === 'rail') {
        for (const [x, z] of tiles) {
          if (!this.tileOk('rail', x, z)) continue;
          const i = this.idx(x, z);
          if (this.rail[i]) continue;
          this.clearTile(i, false);
          this.rail[i] = 1; done++;
          if (this.road[i]) xing++;
        }
        if (done) this.touch('util', 'geo', 'data', 'zones', 'rails');
        if (xing) { this.touch('roads'); this.msg('xing_made', null, 'info'); }
      } else if (CAT[tool] && CAT[tool].zone) {
        const zv = CAT[tool].zone;
        for (const [x, z] of tiles) {
          if (!this.tileOk(tool, x, z)) continue;
          const i = this.idx(x, z);
          if (this.zone[i] === zv) continue;
          if (this.bld[i]) this.removeBuilding(this.bld[i]);
          this.zone[i] = zv; this.tree[i] = 0; done++;
        }
        if (done) this.touch('util', 'geo', 'data', 'zones');
      } else if (tool === 'tree') {
        for (const [x, z] of tiles) {
          if (!this.tileOk('tree', x, z)) continue;
          const i = this.idx(x, z);
          if (this.tree[i] >= 3) continue;
          this.tree[i] = Math.min(3, this.tree[i] + 2); done++;
        }
        if (done) this.touch('geo', 'maps');
      } else if (tool === 'bulldoze') {
        for (const [x, z] of tiles) {
          if (!this.inside(x, z)) continue;
          const i = this.idx(x, z);
          if (this.bld[i]) { this.removeBuilding(this.bld[i]); done++; }
          if (this.road[i]) { this.road[i] = 0; done++; }
          if (this.rail[i]) { this.rail[i] = 0; done++; this.touch('rails'); }
          if (this.zone[i]) { this.zone[i] = 0; done++; }
          if (this.tree[i]) { this.tree[i] = 0; done++; }
        }
        if (done) this.touch('util', 'geo', 'data', 'roads', 'zones', 'cov', 'maps');
      } else if (CAT[tool] && CAT[tool].size) {
        const [x, z] = tiles[0];
        if (!this.canPlace(tool, x, z)) { this.msg((tool === 'harbor' || tool === 'port') && this.waterSide(x, z, CAT[tool].size) < 0 ? 'harbor_water' : 'cantbuild', null, 'warn'); return false; }
        const s = CAT[tool].size;
        for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) this.clearTile(this.idx(x + dx, z + dz), false);
        const b = this.addBuilding(tool, x, z, s, 1);
        if (this.nearRoad(x, z, s) > 3) this.msg('needroad', null, 'warn');
        done = b ? 1 : 0;
        this.touch('util', 'geo', 'data', 'cov', 'maps');
      }
      if (!done) return false;
      this.money -= cost;
      if (tool === 'road' || tool === 'bulldoze') this.computeRoadDist();
      return true;
    }

    // how many of the four neighbours are set in a tile layer
    nb(arr, x, z) { let n = 0; for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const X = x + dx, Z = z + dz; if (this.inside(X, Z) && arr[this.idx(X, Z)]) n++; } return n; }
    stationAt(x, z) { for (const b of this.buildings.values()) if (b.type === 'station' && x >= b.x - 1 && z >= b.z - 1 && x <= b.x + b.size && z <= b.z + b.size) return true; return false; }
    isCrossing(i) { return this.road[i] === 1 && this.rail[i] === 1; }

    clearTile(i, keepZone) {
      if (this.bld[i]) this.removeBuilding(this.bld[i]);
      if (!keepZone) this.zone[i] = 0;
      this.tree[i] = 0;
    }

    // which side of a footprint opens on water deep enough for ships: 0 S(+z) 1 E(+x) 2 N(-z) 3 W(-x), or -1
    waterSide(x, z, s) {
      const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]];
      let best = -1, bn = 0;
      sides.forEach(([dx, dz], k) => {
        let n = 0;
        for (let t = 0; t < s; t++) for (let d = 1; d <= 2; d++) {
          const X = dx > 0 ? x + s - 1 + d : dx < 0 ? x - d : x + t, Z = dz > 0 ? z + s - 1 + d : dz < 0 ? z - d : z + t;
          if (this.inside(X, Z) && this.type[this.idx(X, Z)] === LM.T_WATER) n += d;
        }
        if (n > bn) { bn = n; best = k; }
      });
      return bn >= s + 1 ? best : -1;
    }
    // every side of a harbor footprint with enough open water in front of it (0 S, 1 E, 2 N, 3 W)
    waterSides(x, z, s) {
      const out = [];
      [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([dx, dz], k) => {
        let n = 0;
        for (let t = 0; t < s; t++) for (let d = 1; d <= 2; d++) {
          const X = dx > 0 ? x + s - 1 + d : dx < 0 ? x - d : x + t, Z = dz > 0 ? z + s - 1 + d : dz < 0 ? z - d : z + t;
          if (this.inside(X, Z) && this.type[this.idx(X, Z)] === LM.T_WATER) n += d;
        }
        if (n >= s + 1) out.push(k);
      });
      return out;
    }
    // the turn a new building actually gets: harbors only face a side with water
    buildRot(type, x, z, size, want) {
      if (type === 'harbor' || type === 'port') {
        const sides = this.waterSides(x, z, size), ws = this.waterSide(x, z, size);
        if (want != null) { const k = ((Math.round(LM.wrapAngle(want) / (Math.PI / 2)) % 4) + 4) % 4; if (sides.includes(k)) return [0, Math.PI / 2, Math.PI, -Math.PI / 2][k]; }
        return ws >= 0 ? [0, Math.PI / 2, Math.PI, -Math.PI / 2][ws] : 0;
      }
      let r = want != null ? want : this.facing(x, z, size);
      if (type === 'airport') r = Math.round(r / Math.PI) * Math.PI;
      return r;
    }
    // the next turn from cur; harbors skip sides without water (returns cur when there is no other)
    nextRot(type, x, z, size, cur) {
      if (type === 'harbor' || type === 'port') {
        const sides = this.waterSides(x, z, size);
        const k = ((Math.round(LM.wrapAngle(cur) / (Math.PI / 2)) % 4) + 4) % 4;
        for (let j = 1; j <= 4; j++) if (sides.includes((k + j) % 4)) return [0, Math.PI / 2, Math.PI, -Math.PI / 2][(k + j) % 4];
        return cur;
      }
      return LM.wrapAngle(cur + this.rotStep(type));
    }

    nearRoad(x, z, s) {
      let best = 9;
      for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) best = Math.min(best, this.roadDist[this.idx(x + dx, z + dz)]);
      return best;
    }

    // buildings with a front (an entrance, platforms, a gate) the player may turn; harbors face the water
    rotatable(type) { return LM.SERVICE.includes(type); }
    rotStep(type) { return type === 'airport' ? Math.PI : Math.PI / 2; }
    rotateBuilding(b) {
      if (!b || !this.rotatable(b.type)) return false;
      const r = this.nextRot(b.type, b.x, b.z, b.size, b.rot);
      if (Math.abs(LM.wrapAngle(r - b.rot)) < 0.01) return false;   // a harbor with water on one side only
      b.rot = r; b.manualRot = true;
      this.touch('geo', 'data');
      return true;
    }
    // places on the current map that lack something, in clusters, the biggest first: {x, z, n}
    problemSpots(mode) {
      const pts = [];
      const add = (x, z, w) => pts.push([x, z, w || 1]);
      for (const b of this.buildings.values()) {
        if (b.ruin) continue;
        const i = this.idx(b.x, b.z), svc = LM.SERVICE.includes(b.type), park = b.type === 'park' || b.type === 'plaza';
        if (park || b.type === 'busstop') continue;
        if ((mode === 0 || mode === 1) && !b.powered) add(b.x, b.z);
        if ((mode === 0 || mode === 2) && !b.watered && !svc && b.level >= 2) add(b.x, b.z);   // small homes manage without mains water
        if (svc) continue;
        // every building the map paints red (the same limits as Scene.buildData's colour scale)
        if (mode === 3 && this.value[i] < 60) add(b.x, b.z);
        if (mode === 4 && this.poll[i] > 45) add(b.x, b.z);
        if (mode === 5 && this.crime[i] > 140) add(b.x, b.z);
        if (mode === 6 && this.serv[i] < 70) add(b.x, b.z);
      }
      if (mode === 7) for (let i = 0; i < N * N; i++) if (this.road[i] && this.congest[i] > 140) add(i % N, (i / N) | 0);
      // group into 6x6-tile cells and aim at the middle of each group
      const cells = new Map();
      for (const [x, z, w] of pts) {
        const k = ((z / 6) | 0) * 100 + ((x / 6) | 0);
        let c = cells.get(k); if (!c) cells.set(k, c = { sx: 0, sz: 0, n: 0 });
        c.sx += x * w; c.sz += z * w; c.n += w;
      }
      return [...cells.values()].map(c => ({ x: Math.round(c.sx / c.n), z: Math.round(c.sz / c.n), n: c.n })).sort((a, b) => b.n - a.n);
    }

    facing(x, z, s) {
      // rotation so local +z faces an adjacent road (S, E, N, W preference by availability)
      const cands = [];
      for (let k = 0; k < s; k++) {
        if (this.inside(x + k, z + s) && this.road[this.idx(x + k, z + s)]) cands.push(0);
        if (this.inside(x + s, z + k) && this.road[this.idx(x + s, z + k)]) cands.push(Math.PI / 2);
        if (this.inside(x + k, z - 1) && this.road[this.idx(x + k, z - 1)]) cands.push(Math.PI);
        if (this.inside(x - 1, z + k) && this.road[this.idx(x - 1, z + k)]) cands.push(-Math.PI / 2);
      }
      if (!cands.length) return [0, Math.PI / 2, Math.PI, -Math.PI / 2][(x * 7 + z * 3) & 3];
      return cands[(x * 13 + z * 5) % cands.length];
    }

    addBuilding(type, x, z, size, level) {
      const id = this.nextId++;
      const b = { id, type, x, z, size, level, seed: LM.hash2(x, z, id) * 1000, rot: (this.placeRot != null && this.rotatable(type)) ? this.placeRot : this.facing(x, z, size), born: -1, powered: false, watered: false, noPow: 0, pop: 0, jobs: 0 };
      if (type === 'water') {
        let near = 9;
        for (let dz = -1; dz <= size; dz++) for (let dx = -1; dx <= size; dx++) if (this.inside(x + dx, z + dz)) near = Math.min(near, this.world.waterDist[this.idx(x + dx, z + dz)]);
        b.nearWater = near <= 2;
      }
      b.rot = this.buildRot(type, x, z, size, (this.placeRot != null && this.rotatable(type)) ? this.placeRot : (type === 'harbor' || type === 'port') ? null : b.rot);   // harbors face the water, airports keep the runway along x
      if (this.placeRot != null && this.rotatable(type)) b.manualRot = true;
      this.setLevel(b, level);
      this.buildings.set(id, b);
      for (let dz = 0; dz < size; dz++) for (let dx = 0; dx < size; dx++) this.bld[this.idx(x + dx, z + dz)] = id;
      return b;
    }

    setLevel(b, level) {
      b.level = level;
      const t = b.type;
      if (t === 'R') { b.pop = POP.R[level]; b.jobs = 0; }
      else if (t === 'C') { b.pop = 0; b.jobs = POP.C[level]; }
      else if (t === 'I') { b.pop = 0; b.jobs = POP.I[level]; }
      b.powerUse = t === 'R' ? [0, 4, 9, 20, 70][level] : t === 'C' ? [0, 6, 14, 30, 90][level] : t === 'I' ? [0, 12, 26, 48][level] : t === 'airport' ? 60 : t === 'stadium' ? 40 : t === 'harbor' ? 30 : t === 'port' ? 90 : 10;
      if (this.policies && this.policies.p_saving) b.powerUse = Math.ceil(b.powerUse * 0.85);
      b.waterUse = Math.ceil(b.powerUse * 0.8);
      if (b.ruin) { b.powerUse = 0; b.waterUse = 0; b.pop = 0; b.jobs = 0; }
      b.born = -1; // scene stamps construction time
      b.variant = (b.seed * 7) | 0;
    }

    removeBuilding(id) {
      const b = this.buildings.get(id);
      if (!b) return;
      for (let dz = 0; dz < b.size; dz++) for (let dx = 0; dx < b.size; dx++) {
        const i = this.idx(b.x + dx, b.z + dz);
        if (this.bld[i] === id) this.bld[i] = 0;
      }
      this.buildings.delete(id);
      const svc = SERVICE.includes(b.type);
      this.touch('geo', 'data', 'util', 'maps');
      if (svc) this.touch('cov');
    }

    // ---------------------------------------------------------------- analysis passes
    computeRoadDist() {
      const S = N * N, q = [];
      this.roadDist.fill(9);
      let roads = 0, bridges = 0, highways = 0;
      for (let i = 0; i < S; i++) if (this.road[i]) {
        roads++; if (this.type[i] !== LM.T_LAND) bridges++;
        if (this.road[i] === 2) { highways++; continue; }   // no driveways off a highway
        this.roadDist[i] = 0; q.push(i);
      }
      for (let i = 0; i < S; i++) if (this.road[i] === 2) this.roadDist[i] = 0;
      for (let k = 0; k < q.length; k++) {
        const i = q[k], d = this.roadDist[i];
        if (d >= 4) continue;
        const x = i % N, z = (i / N) | 0;
        for (const [dx, dz] of DIRS) {
          const X = x + dx, Z = z + dz;
          if (!this.inside(X, Z)) continue;
          const j = this.idx(X, Z);
          if (this.roadDist[j] > d + 1) { this.roadDist[j] = d + 1; q.push(j); }
        }
      }
      this.stats.roads = roads; this.stats.bridges = bridges; this.stats.highways = highways;
    }

    conducts(i) { return this.road[i] || this.bld[i] || this.zone[i]; }

    flood(kind) {
      // kind: 'power' | 'water'
      const out = kind === 'power' ? this.power : this.water;
      out.fill(0);
      let cap = 0, used = 0;
      const q = [];
      const seen = new Set();
      for (const b of this.buildings.values()) {
        let c = 0;
        if (b.ruin) continue;
        if (kind === 'power' && (b.type === 'power' || b.type === 'solar')) c = CAT[b.type].power;
        if (kind === 'water' && b.type === 'water') c = b.nearWater ? CAT.water.water : 600;
        if (!c) continue;
        cap += c;
        for (let dz = 0; dz < b.size; dz++) for (let dx = 0; dx < b.size; dx++) { const i = this.idx(b.x + dx, b.z + dz); out[i] = 1; q.push(i); }
      }
      const flag = kind === 'power' ? 'powered' : 'watered';
      for (const b of this.buildings.values()) b[flag] = false;
      for (let k = 0; k < q.length; k++) {
        const i = q[k];
        const id = this.bld[i];
        if (id && !seen.has(id)) {
          seen.add(id);
          const b = this.buildings.get(id);
          const need = kind === 'power' ? b.powerUse : b.waterUse;
          if ((kind === 'power' && (b.type === 'power' || b.type === 'solar')) || (kind === 'water' && b.type === 'water')) b[flag] = true;
          else if (used + need <= cap) { used += need; b[flag] = true; }
        }
        const x = i % N, z = (i / N) | 0;
        for (const [dx, dz] of DIRS) {
          const X = x + dx, Z = z + dz;
          if (!this.inside(X, Z)) continue;
          const j = this.idx(X, Z);
          if (out[j] || !this.conducts(j)) continue;
          out[j] = 1; q.push(j);
        }
      }
      // buildings on power plants need no water; power plants count as powered
      for (const b of this.buildings.values()) {
        if (kind === 'water' && (b.type === 'power' || b.type === 'solar' || b.type === 'park' || b.type === 'tower')) b.watered = true;
        if (kind === 'power' && (b.type === 'park' || b.type === 'plaza')) b.powered = true;
      }
      if (kind === 'power') { this.stats.powerCap = cap; this.stats.powerUsed = used; }
      else { this.stats.waterCap = cap; this.stats.waterUsed = used; }
    }

    computeUtilities() {
      this.flood('power');
      this.flood('water');
      let up = 0, uw = 0;
      for (const b of this.buildings.values()) {
        if (b.ruin) continue;
        if (b.type === 'R' || b.type === 'C' || b.type === 'I') { if (!b.powered) up++; if (!b.watered && b.level >= 2) uw++; }
      }
      this.stats.unpowered = up; this.stats.unwatered = uw;
      this.dirty.util = false;
      this.dirty.data = true;
    }

    computeCoverage() {
      const S = N * N;
      for (const k in this.cov) this.cov[k].fill(0);
      for (const b of this.buildings.values()) {
        const c = CAT[b.type];
        if (!c || !c.cov || b.ruin) continue;
        const arr = this.cov[c.cov], amt = c.amt || 1;
        const cx = b.x + b.size / 2, cz = b.z + b.size / 2, r = c.r;
        const live = (b.powered || c.cov === 'park' || c.cov === 'landmark' || c.cov === 'transit') ? 1 : 0.3;
        for (let z = Math.max(0, Math.floor(cz - r)); z < Math.min(N, Math.ceil(cz + r)); z++)
          for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(N, Math.ceil(cx + r)); x++) {
            const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
            if (d > r) continue;
            const v = amt * live * (1 - Math.pow(d / r, 2) * 0.7);
            const i = z * N + x;
            arr[i] = Math.min(1.5, arr[i] + v * (arr[i] > 0 ? 0.35 : 1));
          }
      }
      this.dirty.cov = false;
      void S;
    }

    computeMaps() {
      const S = N * N, f = this.funding / 100;
      const poll = new Float32Array(S);
      const stamp = (cx, cz, r, amt) => {
        for (let z = Math.max(0, Math.floor(cz - r)); z < Math.min(N, Math.ceil(cz + r)); z++)
          for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(N, Math.ceil(cx + r)); x++) {
            const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz);
            if (d < r) poll[z * N + x] += amt * (1 - d / r);
          }
      };
      for (const b of this.buildings.values()) {
        const pk = this.policies.p_recycle ? 0.72 : 1;
        if (b.ruin) continue;
        if (b.type === 'I') stamp(b.x + 0.5, b.z + 0.5, 2.5 + b.level, (8 + b.level * 12) * pk);
        else if (b.type === 'power') stamp(b.x + 1, b.z + 1, CAT.power.pollR, CAT.power.poll * pk);
        else if (b.type === 'airport') stamp(b.x + 2, b.z + 2, CAT.airport.pollR, CAT.airport.poll);
        else if (b.type === 'C' && b.level >= 3) stamp(b.x + b.size / 2, b.z + b.size / 2, 3, 10);
      }
      // traffic pollution scaled with city size
      const traffic = Math.min(30, this.stats.pop / 400);
      for (let i = 0; i < S; i++) {
        let p = poll[i] + (this.road[i] ? traffic : 0) - this.tree[i] * 9 - this.cov.park[i] * 12;
        this.poll[i] = LM.clamp(p, 0, 255) | 0;
      }
      for (let i = 0; i < S; i++) {
        const b = this.bld[i] && this.buildings.get(this.bld[i]);
        const dens = b ? (b.type === 'R' || b.type === 'C' || b.type === 'I' ? b.level : 1) : 0;
        const police = Math.min(1, this.cov.police[i] * f);
        let cr = (dens ? 22 + dens * 18 : (this.zone[i] || this.road[i] ? 10 : 2)) * (1 - 0.85 * police) * (this.policies.p_patrol ? 0.75 : 1);
        this.crime[i] = LM.clamp(cr * 2, 0, 255) | 0;
        const svc = (Math.min(1, this.cov.police[i]) + Math.min(1, this.cov.fire[i]) + Math.min(1, this.cov.health[i]) + Math.min(1, this.cov.edu[i])) / 4 * f;
        this.serv[i] = LM.clamp(svc * 255, 0, 255) | 0;
        const wd = this.world.waterDist[i];
        let v = 52 + (wd <= 6 ? (7 - wd) * 7 : 0) + Math.min(1, this.cov.park[i]) * 40 + Math.min(1, this.cov.landmark[i]) * 30 + Math.min(1, this.cov.transit[i]) * 22 +
          svc * 45 - this.poll[i] * 0.55 - this.crime[i] * 0.12 + (this.roadDist[i] <= 2 ? 8 : 0);
        if (this.type[i] !== LM.T_LAND) v = 30;
        this.value[i] = LM.clamp(v, 0, 255) | 0;
      }
      this.dirty.maps = false;
      this.dirty.data = true;
    }

    computeStats() {
      let pop = 0, jc = 0, ji = 0, hs = 0, hw = 0, resCap = 0;
      const f = this.funding / 100;
      for (const b of this.buildings.values()) {
        if (b.ruin) continue;
        if (b.type === 'R') {
          pop += b.pop; resCap += b.pop;
          const i = this.idx(b.x, b.z);
          let h = 56 + (Math.min(1, this.cov.police[i]) + Math.min(1, this.cov.fire[i]) + Math.min(1, this.cov.health[i]) + Math.min(1, this.cov.edu[i])) * 6 * f +
            Math.min(1, this.cov.park[i]) * 10 + Math.min(1, this.cov.landmark[i]) * 6 - this.poll[i] * 0.22 - this.crime[i] * 0.06 -
            (b.powered ? 0 : 25) - (b.watered || b.level < 2 ? 0 : 15);
          hs += h * b.pop; hw += b.pop;
        } else if (b.type === 'C') jc += b.jobs;
        else if (b.type === 'I') ji += b.jobs;
      }
      const workers = pop * 0.55, jobs = jc + ji;
      const unemp = workers > 0 ? Math.max(0, (workers - jobs) / workers) : 0;
      let happy = hw > 0 ? hs / hw : 62;
      happy -= (this.tax.R - 9) * 2.2 + (this.tax.C - 9) * 0.6 + (this.tax.I - 9) * 0.6;
      happy -= unemp * 45;
      happy -= this.incPenalty;
      // public transport: residents near a bus stop or station leave the car at home
      let stops = 0, rails = 0;
      for (const b of this.buildings.values()) { if (b.type === 'busstop') stops++; else if (b.type === 'station') rails++; }
      let riders = 0;
      const freebus = !!this.policies.p_freebus;
      if (stops >= 2 || rails >= 2) for (const b of this.buildings.values()) if (b.type === 'R' && !b.ruin) riders += b.pop * Math.min(1, this.cov.transit[this.idx(b.x, b.z)]) * (freebus ? 0.48 : 0.3);
      this.riders = Math.round(riders); this.stats.riders = this.riders; this.stats.stops = stops;
      happy += Math.min(freebus ? 6 : 4, pop > 0 ? riders / pop * 14 : 0);
      if (this.policies.p_recycle) happy += 1;
      if (this.policies.p_saving) happy -= 0.5;
      // visitors: landmarks, beaches, an airport and a happy city draw them; they spend in shops
      let attr = 0, air = false, port = false, tradeCap = 0;
      for (const b of this.buildings.values()) {
        const cb = CAT[b.type];
        if (!cb || b.ruin) continue;
        if (cb.tour) attr += cb.tour * (b.powered || b.type === 'tower' ? 1 : 0.4);
        if (cb.air && b.powered) air = true;
        if (cb.trade && b.powered) { port = true; tradeCap += cb.trade; }
      }
      if (this.shoreN === undefined) { let n = 0; for (let i = 0; i < N * N; i++) if (this.type[i] === LM.T_SHORE) n++; this.shoreN = n; }
      if (pop > 200) attr += Math.min(120, this.shoreN * 0.6);
      let tourists = attr * (0.5 + LM.clamp(happy, 0, 100) / 100) * (this.policies.p_promo ? 1.4 : 1) * (air ? 1.35 : 1) * Math.min(1, pop / 900 + 0.25);
      if (this.disaster) tourists *= 0.5;
      this.stats.tourists = Math.round(tourists);
      this.stats.tourInc = tourists * 0.9;
      // trade: industry ships goods out, shops and homes bring goods in; each berth handles so many boxes a month
      const exp = Math.min(tradeCap * 900, ji * 0.6), imp = Math.min(tradeCap * 700, pop * 0.08 + jc * 0.3);
      this.stats.exports = Math.round(exp); this.stats.imports = Math.round(imp); this.stats.tradeCap = tradeCap;
      this.stats.tradeInc = tradeCap ? exp * 0.8 + imp * 0.3 + tradeCap * 60 : 0;
      this.stats.air = air; this.stats.port = port;
      happy -= (this.ruinCount || 0) > 0 ? Math.min(8, this.ruinCount * 0.6) : 0;
      happy -= (this.stats.congestion || 0) * 6;
      happy = LM.clamp(happy, 0, 100);
      Object.assign(this.stats, { pop, jobsC: jc, jobsI: ji, happy, unemp, workers });
      // demand
      const tr = (t) => (t - 9) * 0.065;
      const tgtR = LM.clamp(((jobs * 1.3 + 60) - workers) / Math.max(60, workers * 0.35), -1, 1) - tr(this.tax.R) + (happy - 55) * 0.006;
      const tgtC = LM.clamp(((pop + tourists * 0.35) * 0.32 + 12 - jc) / Math.max(24, jc * 0.45 + 12), -1, 1) - tr(this.tax.C) + (air ? 0.1 : 0);
      const tgtI = LM.clamp((workers * 0.55 + 30 - ji) / Math.max(30, ji * 0.45 + 12), -1, 1) - tr(this.tax.I) + (port ? 0.1 + Math.min(0.15, (this.stats.tradeCap || 0) * 0.03) : 0);
      const k = 0.12;
      this.demand.R = LM.clamp(LM.lerp(this.demand.R, tgtR, k), -1, 1);
      this.demand.C = LM.clamp(LM.lerp(this.demand.C, tgtC, k), -1, 1);
      this.demand.I = LM.clamp(LM.lerp(this.demand.I, tgtI, k), -1, 1);
    }

    rebuildZoneList() {
      this.zoneList = [];
      for (let i = 0; i < N * N; i++) if (this.zone[i]) this.zoneList.push(i);
      this.dirty.zones = false;
    }

    // ---------------------------------------------------------------- growth
    growthTick(rnd) {
      if (this.dirty.zones) this.rebuildZoneList();
      const L = this.zoneList.length;
      if (!L) return;
      const samples = Math.min(L, 4 + Math.ceil(L * 0.035));
      const pCap = this.stats.powerCap - this.stats.powerUsed, wCap = this.stats.waterCap - this.stats.waterUsed;
      for (let s = 0; s < samples; s++) {
        const i = this.zoneList[(rnd() * L) | 0];
        const zt = this.zone[i];
        if (!zt) continue;
        const T = ' RCI'[zt];
        const x = i % N, z = (i / N) | 0;
        const dem = this.demand[T];
        const id = this.bld[i];
        const b = id && this.buildings.get(id);
        if (b && (b.type !== T || b.ruin)) continue;
        if (!b) {
          if (this.roadDist[i] > 3 || dem < 0.03) continue;
          if (!this.power[i] || pCap < 6) continue;
          if (rnd() > 0.12 + dem * 0.55) continue;
          const nb = this.addBuilding(T, x, z, 1, 1);
          void nb;
          this.touch('geo', 'data', 'util');
          continue;
        }
        // decline
        if (!b.powered) {
          b.noPow += TICK * 4;
          if (b.noPow > 30 && rnd() < 0.08) { this.downgrade(b); continue; }
          continue;
        } else b.noPow = 0;
        if (dem < -0.45 && rnd() < 0.015) { this.downgrade(b); continue; }
        // upgrade
        const maxL = T === 'I' ? 3 : 4;
        if (b.level >= maxL || b.size > 1) continue;
        const next = b.level + 1;
        const v = this.value[i];
        if (v < (T === 'I' ? VALUE_REQ_I : VALUE_REQ)[next] || dem < 0.08) continue;
        if (next >= 2 && !(b.watered && wCap > 10)) continue;
        if (T === 'I' && next === 3 && this.cov.edu[i] < 0.15) continue;
        if (pCap < 20) continue;
        if (rnd() > 0.05 + dem * 0.22) continue;
        if (next === 4) { this.tryTower(b, T); continue; }
        this.setLevel(b, next);
        this.touch('geo', 'data', 'util');
      }
    }

    downgrade(b) {
      if (b.level <= 1) this.removeBuilding(b.id);
      else if (b.size > 1) {
        const { x, z, type } = b;
        this.removeBuilding(b.id);
        for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) this.addBuilding(type, x + dx, z + dz, 1, 3);
      } else this.setLevel(b, b.level - 1);
      this.touch('geo', 'data', 'util');
    }

    tryTower(b, T) {
      const zt = ' RCI'.indexOf(T);
      const opts = [[0, 0], [-1, 0], [0, -1], [-1, -1]];
      for (const [ox, oz] of opts) {
        const x0 = b.x + ox, z0 = b.z + oz;
        let ok = true;
        for (let dz = 0; dz < 2 && ok; dz++) for (let dx = 0; dx < 2 && ok; dx++) {
          const X = x0 + dx, Z = z0 + dz;
          if (!this.inside(X, Z)) { ok = false; break; }
          const i = this.idx(X, Z);
          if (this.zone[i] !== zt || this.road[i]) { ok = false; break; }
          const o = this.bld[i] && this.buildings.get(this.bld[i]);
          if (o && (o.size > 1 || o.level < 2)) ok = false;
          if (this.value[i] < VALUE_REQ[4] - 10) ok = false;
        }
        if (!ok) continue;
        for (let dz = 0; dz < 2; dz++) for (let dx = 0; dx < 2; dx++) {
          const i = this.idx(x0 + dx, z0 + dz);
          if (this.bld[i]) this.removeBuilding(this.bld[i]);
        }
        this.addBuilding(T, x0, z0, 2, 4);
        this.touch('geo', 'data', 'util');
        return true;
      }
      return false;
    }

    // ---------------------------------------------------------------- time
    step(dt, speed, rnd) {
      const mul = [0, 1, 3, 8][speed] || 0;
      const g = dt * mul;
      if (this.todMode === 'cycle') this.tod = (this.tod + g / DAY_LEN) % 1;
      else if (this.todMode === 'day') this.tod = LM.lerp(this.tod, 0.5, Math.min(1, dt * 2));
      else this.tod = LM.lerp(this.tod, 0.98, Math.min(1, dt * 2));
      if (!mul) {
        if (this.dirty.util) this.computeUtilities();
        if (this.dirty.cov) this.computeCoverage();
        if (this.dirty.maps) this.computeMaps();
        return;
      }
      this.goalAcc += dt;
      if (this.goalAcc > 2) { this.goalAcc = 0; this.checkGoals(); }
      this.tickAcc += g;
      let n = 0;
      while (this.tickAcc >= TICK && n < 12) {
        this.tickAcc -= TICK; n++;
        if (this.dirty.util) this.computeUtilities();
        this.growthTick(rnd);
      }
      if (n >= 12) this.tickAcc = 0;
      this.slowAcc += g;
      if (this.slowAcc > 1.5 || this.dirty.cov) {
        this.slowAcc = 0;
        this.computeUtilities();
        if (this.dirty.cov) this.computeCoverage();
        this.computeMaps();
        this.computeStats();
      }
      this.monthAcc += g;
      while (this.monthAcc >= MONTH_LEN) { this.monthAcc -= MONTH_LEN; this.endMonth(); }
    }

    budgetPreview() {
      const s = this.stats, f = this.funding / 100;
      const income = s.pop * this.tax.R * 0.021 + s.jobsC * this.tax.C * 0.03 + s.jobsI * this.tax.I * 0.026;
      let upkeep = 0;
      for (const b of this.buildings.values()) { const c = CAT[b.type]; if (c && c.upkeep && !b.ruin) upkeep += c.upkeep * ((b.type === 'power' || b.type === 'solar' || b.type === 'water') ? 1 : f); }
      const roads = (s.roads - s.bridges) * 0.4 + s.bridges * 1.6 + (s.highways || 0) * 0.9;
      let loans = 0;
      for (const l of this.loans) loans += Math.min(l.pay, l.left);
      let policy = 0;
      for (const p of POLICIES) if (this.policies[p.id]) policy += p.cost(this);
      const rebuild = this.rebuildCostMonthly();
      const tour = s.tourInc || 0, trade = s.tradeInc || 0;
      return { income: income + tour + trade, tax: income, tour, trade, upkeep, roads, loans, policy, rebuild, expense: upkeep + roads + loans + policy + rebuild };
    }

    endMonth() {
      this.computeStats();
      this.stats.shipCalls = this.shipCalls || 0; this.shipCalls = 0;
      const bp = this.budgetPreview();
      this.money += bp.income - bp.expense;
      this.stats.income = bp.income; this.stats.expense = bp.expense;
      this.checkGoals();
      this.rebuildMonth();
      this.maybeDisaster();
      for (const l of this.loans) l.left = Math.max(0, l.left - l.pay);
      const before = this.loans.length;
      this.loans = this.loans.filter(l => l.left > 0.5);
      if (this.loans.length < before) this.msg('loan_paid', null, 'good');
      if (this.money < 0 && this.month % 2 === 0) this.msg('debt', null, 'warn');
      this.stats.income = bp.income; this.stats.expense = bp.expense;
      this.month++;
      this.incPenalty *= 0.6;
      this.history.push({ m: this.month, pop: this.stats.pop, money: this.money, happy: this.stats.happy, income: bp.income, expense: bp.expense, riders: this.riders || 0, tourists: this.stats.tourists || 0 });
      if (this.history.length > 120) this.history.shift();
      const ms = [100, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];
      while (this.milestone < ms.length && this.stats.pop >= ms[this.milestone]) { this.msg('milestone', { n: ms[this.milestone].toLocaleString() }, 'good'); this.milestone++; }
      if (this.stats.unpowered > 3 && this.month % 3 === 0) this.msg('nopower', null, 'warn');
      else if (this.stats.unwatered > 3 && this.month % 3 === 1) this.msg('nowater', null, 'warn');
    }

    // ---------------------------------------------------------------- growth stages and goals
    unlocked(tool) {
      if (this.sandbox || !CAT[tool] && tool !== 'inspect') return true;
      for (let k = 0; k <= this.stage && k < STAGES.length; k++) if (STAGES[k].open.includes(tool)) return true;
      return !STAGES.some(st => st.open.includes(tool));
    }
    unlockPop(tool) { const st = STAGES.find(st => st.open.includes(tool)); return st ? st.pop : 0; }
    goalList() {
      const st = this.stage;
      return GOALS.filter(g => !g.from || st >= g.from).map((g, k) => ({ id: g.id, n: g.n ? g.n(this, st) : 0, reward: g.reward(st), done: !!(this.goalsDone & (1 << GOALS.indexOf(g))) }));
    }
    checkGoals() {
      // stage up
      while (this.stage + 1 < STAGES.length && this.stats.pop >= STAGES[this.stage + 1].pop) {
        this.stage++;
        const st = STAGES[this.stage];
        this.money += st.reward;
        this.goalsDone = 0; this.goalBase = this.incStats.handled;
        this.msg(st.open.length ? 'stage_up' : 'stage_up2', { name: LM.t('stage_' + this.stage), m: LM.fmtMoney(st.reward), tools: st.open.map(t => LM.t('t_' + t)).join(', ') }, 'good');
        this.stageNew = st.open.slice();
      }
      // side goals
      GOALS.forEach((g, k) => {
        if (this.goalsDone & (1 << k)) return;
        if (g.from && this.stage < g.from) return;
        if (g.ok(this, this.stage)) { this.goalsDone |= 1 << k; const r = g.reward(this.stage); this.money += r; this.msg('goal_done', { g: LM.t(g.id, { n: g.n ? g.n(this, this.stage) : 0 }), m: LM.fmtMoney(r) }, 'good'); }
      });
    }

    // ---------------------------------------------------------------- incidents: fires, crimes, people taken ill
    // Generated and timed in real seconds (the vehicles that answer them drive in real time too).
    hasService(type) { for (const b of this.buildings.values()) if (b.type === type) return true; return false; }
    incidentRoad(b) {
      let best = -1, bd = 99;
      for (let z = b.z - 2; z < b.z + b.size + 2; z++) for (let x = b.x - 2; x < b.x + b.size + 2; x++) {
        if (!this.inside(x, z) || !this.road[this.idx(x, z)]) continue;
        const d = Math.max(b.x - x, x - (b.x + b.size - 1), 0) + Math.max(b.z - z, z - (b.z + b.size - 1), 0);
        if (d < bd) { bd = d; best = this.idx(x, z); }
      }
      return best;
    }
    updateIncidents(dt, speed, rnd) {
      const mul = [0, 1, 1.6, 2.4][speed] || 0;
      if (!mul) return;
      const live = this.incidents.filter(n => !n.done);
      this.incAcc += dt * mul;
      if (this.incAcc > 7) {
        this.incAcc = 0;
        const list = [...this.buildings.values()].filter(b => (b.type === 'R' || b.type === 'C' || b.type === 'I') && !b.ruin);
        const chance = Math.min(0.55, list.length / 140) * (this.stats.pop > 150 ? 1 : 0);
        if (live.length < 5 && list.length && rnd() < chance) {
          const b = list[(rnd() * list.length) | 0], i = this.idx(b.x, b.z);
          const fireW = (b.type === 'I' ? 0.5 : 0.22) * (1.2 - Math.min(1, this.cov.fire[i]));
          const crimeW = (0.12 + this.crime[i] / 255) * (1.2 - Math.min(1, this.cov.police[i])) * (b.type === 'I' ? 0.5 : 1);
          const medW = (b.type === 'R' ? 0.45 : 0.2) * (1.2 - Math.min(1, this.cov.health[i]));
          let r = rnd() * (fireW + crimeW + medW);
          const kind = (r -= fireW) < 0 ? 'fire' : (r -= crimeW) < 0 ? 'crime' : 'medical';
          const road = this.incidentRoad(b);
          if (road >= 0 && !live.some(n => n.bid === b.id)) {
            const svc = kind === 'fire' ? 'fire' : kind === 'crime' ? 'police' : 'clinic';
            const n = { id: ++this.incId, kind, bid: b.id, x: b.x, z: b.z, size: b.size, road, age: 0, limit: kind === 'fire' ? 75 : kind === 'crime' ? 60 : 70, svc, done: false };
            this.incidents.push(n);
            const at = { at: [b.x, b.z, b.size], inc: n.id };
            this.msg('inc_' + kind, at, 'warn');
            if (!this.hasService(svc)) this.msg('inc_no_' + svc, at, 'warn');
          }
        }
      }
      for (const n of this.incidents) {
        if (n.done) continue;
        if (!this.buildings.has(n.bid)) { n.done = true; continue; }
        n.age += dt * (n.working ? 0.25 : 1);
        if (n.age > n.limit) {
          n.done = true; n.lost = true; this.incStats.lost++;
          const at = { at: [n.x, n.z, n.size] };
          if (n.kind === 'fire') { this.removeBuilding(n.bid); this.computeRoadDist(); this.msg('inc_fire_lost', at, 'warn'); this.incPenalty += 3; }
          else { this.msg('inc_' + n.kind + '_lost', at, 'warn'); this.incPenalty += 2; }
        }
      }
      this.incidents = this.incidents.filter(n => !n.done);
    }
    resolveIncident(id) {
      const n = this.incidents.find(x => x.id === id);
      if (!n || n.done) return;
      n.done = true; this.incStats.handled++;
      this.msg('inc_' + n.kind + '_ok', { at: [n.x, n.z, n.size] }, 'good');
      this.incidents = this.incidents.filter(x => !x.done);
    }

    // ---------------------------------------------------------------- policies
    togglePolicy(id) {
      if (!POLICIES.some(p => p.id === id)) return;
      this.policies[id] = !this.policies[id];
      if (!this.policies[id]) delete this.policies[id];
      if (id === 'p_saving') for (const b of this.buildings.values()) { const r = b.ruin; this.setLevel(b, b.level); b.born = -2; b.ruin = r; }
      this.touch('maps', 'util', 'cov');
      this.computeStats();
    }
    policyCost(id) { const p = POLICIES.find(p => p.id === id); return p ? p.cost(this) : 0; }

    // ---------------------------------------------------------------- disasters and rebuilding
    // A disaster runs in real seconds; buildings it breaks become ruins that crews rebuild month by month.
    countRuins() { let n = 0; for (const b of this.buildings.values()) if (b.ruin) n++; this.ruinCount = n; return n; }
    ruinBuilding(b) {
      if (b.ruin) return false;
      b.ruin = true; b.ruinT = 0;
      this.setLevel(b, b.level); b.born = -2;
      this.disStats.ruined++;
      this.touch('geo', 'data', 'util', 'maps', 'cov');
      return true;
    }
    ruinNeed(b) {
      const i = this.idx(b.x, b.z);
      let need = 3 + (b.size > 1 ? 1 : 0) + (b.level >= 3 ? 1 : 0);
      if (this.cov.fire[i] > 0.4) need -= 1;
      if (this.policies.p_prep) need = Math.ceil(need * 0.6);
      return Math.max(1, need);
    }
    rebuildPrice(b) { return Math.round((b.size * b.size) * (120 + b.level * 90) * (LM.SERVICE.includes(b.type) ? 2.5 : 1)); }
    rebuildCostMonthly() {
      let s = 0;
      for (const b of this.buildings.values()) if (b.ruin) s += this.rebuildPrice(b) / this.ruinNeed(b) * 0.5;
      return s;
    }
    restore(b) {
      b.ruin = false; b.ruinT = 0;
      this.setLevel(b, b.level);   // born -1: big ones go up behind scaffolding again
      this.disStats.rebuilt++;
      this.touch('geo', 'data', 'util', 'maps', 'cov');
    }
    rebuildMonth() {
      let done = 0;
      for (const b of this.buildings.values()) {
        if (!b.ruin) continue;
        b.ruinT = (b.ruinT || 0) + 1;
        if (b.ruinT >= this.ruinNeed(b)) { this.restore(b); done++; }
      }
      if (done) this.msg('rebuilt', { n: done }, 'good');
      this.countRuins();
    }
    rebuildAllPrice() { let s = 0; for (const b of this.buildings.values()) if (b.ruin) s += this.rebuildPrice(b); return s; }
    rebuildAll() {
      const cost = this.rebuildAllPrice();
      if (!cost) return false;
      if (cost > this.money) { this.msg(this.money < 0 ? 'nomoney_debt' : 'nomoney', null, 'warn'); return false; }
      this.money -= cost;
      let n = 0;
      for (const b of this.buildings.values()) if (b.ruin) { this.restore(b); n++; }
      this.countRuins();
      this.msg('rebuilt', { n }, 'good');
      return true;
    }
    maybeDisaster() {
      if (!this.disasterMode || this.disaster || this.stats.pop < 500 || this.month < 6) return;
      const p = this.disasterMode === 2 ? 0.09 : 0.025;
      const r = LM.hash2(this.month, this.seed % 977, 17);
      if (r < p) this.startDisaster(['quake', 'flood', 'tornado'][Math.floor(LM.hash2(this.month, 5, this.seed % 31) * 3) % 3]);
    }
    hits(b, chance, rnd) { return rnd() < chance * (this.policies.p_prep ? 0.6 : 1); }
    startDisaster(kind, rnd) {
      if (this.disaster) return false;
      rnd = rnd || LM.rng((this.month * 131 + this.seed) | 0);
      const blds = [...this.buildings.values()];
      if (!blds.length) return false;
      const d = { kind, t: 0, hit: 0 };
      const pick = blds[(rnd() * blds.length) | 0];
      if (kind === 'quake') {
        d.x = pick.x; d.z = pick.z; d.r = 11 + rnd() * 6; d.dur = 7; this.shake = 7;
        for (const b of blds) {
          const dd = Math.hypot(b.x + b.size / 2 - d.x, b.z + b.size / 2 - d.z);
          if (dd > d.r) continue;
          const tall = (b.type === 'R' || b.type === 'C') && b.level >= 3 ? 1.3 : 1;
          if (this.hits(b, 0.42 * (1 - dd / d.r) * tall, rnd) && this.ruinBuilding(b)) d.hit++;
        }
      } else if (kind === 'flood') {
        // the shore nearest a random building floods; low land within a few tiles of water goes under
        let best = null, bd = 1e9;
        for (let k = 0; k < 400; k++) {
          const i = (rnd() * N * N) | 0;
          if (this.type[i] !== LM.T_WATER) continue;
          const x = i % N, z = (i / N) | 0, dd = Math.hypot(x - pick.x, z - pick.z);
          if (dd < bd) { bd = dd; best = [x, z]; }
        }
        if (!best) return false;
        d.x = best[0]; d.z = best[1]; d.r = 12 + rnd() * 5; d.dur = 45;
        d.tiles = [];
        for (let z = Math.max(0, Math.floor(d.z - d.r)); z < Math.min(N, d.z + d.r); z++) for (let x = Math.max(0, Math.floor(d.x - d.r)); x < Math.min(N, d.x + d.r); x++) {
          const i = this.idx(x, z);
          if (this.type[i] === LM.T_WATER || this.type[i] === LM.T_HILL) continue;
          const wd = this.world.waterDist[i], dd = Math.hypot(x - d.x, z - d.z);
          if (dd > d.r || wd > 3 + (dd < d.r * 0.5 ? 1 : 0)) continue;
          d.tiles.push(i);
        }
        const seen = new Set();
        for (const i of d.tiles) {
          const b = this.bld[i] && this.buildings.get(this.bld[i]);
          if (!b || seen.has(b.id)) continue;
          seen.add(b.id);
          if (this.hits(b, 0.5 - this.world.waterDist[i] * 0.08, rnd) && this.ruinBuilding(b)) d.hit++;
        }
        this.floodWater = { tiles: d.tiles, t: 0, dur: d.dur };
      } else {
        // a tornado crosses the map from one edge, wandering; it breaks what it passes over
        const side = (rnd() * 4) | 0, along = 10 + rnd() * (N - 20);
        const P0 = [[along, -2], [N + 2, along], [along, N + 2], [-2, along]][side];
        const toward = [pick.x + 0.5, pick.z + 0.5];
        d.x = P0[0]; d.z = P0[1];
        d.h = Math.atan2(toward[0] - d.x, toward[1] - d.z);
        d.v = 1.7; d.dur = 80; d.r = 1.5; d.seen = {};
      }
      this.disaster = d;
      this.disStats.count++;
      this.lastDisaster = { kind, month: this.month };
      const at = { at: [LM.clamp(Math.round(d.x), 0, N - 1), LM.clamp(Math.round(d.z), 0, N - 1), 1] };
      this.msg('dis_' + kind, at, 'warn');
      this.countRuins();
      return true;
    }
    updateDisaster(dt, speed, rnd) {
      this.shake = Math.max(0, this.shake - dt);
      if (this.floodWater) { this.floodWater.t += dt * (speed ? 1 : 0); if (this.floodWater.t > this.floodWater.dur + 12) this.floodWater = null; }
      const d = this.disaster;
      if (!d || !speed) return;
      d.t += dt;
      if (d.kind === 'tornado') {
        d.h += (rnd() - 0.5) * dt * 0.9;
        d.x += Math.sin(d.h) * d.v * dt; d.z += Math.cos(d.h) * d.v * dt;
        const x0 = Math.floor(d.x - d.r), z0 = Math.floor(d.z - d.r);
        for (let z = z0; z <= z0 + 3; z++) for (let x = x0; x <= x0 + 3; x++) {
          if (!this.inside(x, z) || Math.hypot(x + 0.5 - d.x, z + 0.5 - d.z) > d.r) continue;
          const i = this.idx(x, z);
          if (this.tree[i]) { this.tree[i] = 0; this.touch('geo'); }
          const b = this.bld[i] && this.buildings.get(this.bld[i]);
          if (!b || d.seen[b.id]) continue;
          d.seen[b.id] = 1;
          if (this.hits(b, 0.75, rnd) && this.ruinBuilding(b)) d.hit++;
        }
        if (d.x < -6 || d.z < -6 || d.x > N + 6 || d.z > N + 6) d.t = d.dur;
      }
      if (d.t >= d.dur) {
        this.countRuins();
        this.msg('dis_over', { n: d.hit }, d.hit ? 'warn' : 'good');
        this.disaster = null;
      }
    }

    // emergency loan: paid out now, repaid with 10% interest over 24 months
    loanOffer() { return { amount: 15000, months: 24, total: 16500, max: 3 }; }
    takeLoan() {
      const o = this.loanOffer();
      if (this.loans.length >= o.max) { this.msg('loan_max', null, 'warn'); return false; }
      this.money += o.amount;
      this.loans.push({ left: o.total, pay: o.total / o.months });
      this.msg('loan_taken', { n: LM.fmtMoney(o.amount) }, 'good');
      return true;
    }
    loanLeft() { return this.loans.reduce((a, l) => a + l.left, 0); }

    dateString() {
      const y = 2040 + Math.floor(this.month / 12), m = (this.month % 12) + 1;
      return LM.lang === 'ko' ? `${y}년 ${m}월` : `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`;
    }
    clockString() {
      const mins = Math.floor(this.tod * 24 * 60);
      return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
    }

    // ---------------------------------------------------------------- save / load
    serialize() {
      const enc = (a) => { let s = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
      return JSON.stringify({
        v: 1, seed: this.seed, money: this.money, loans: this.loans, leveled: this.leveled, terra: this.terra, month: this.month, tod: this.tod, tax: this.tax, funding: this.funding, milestone: this.milestone, stage: this.stage, goalsDone: this.goalsDone, goalBase: this.goalBase, sandbox: this.sandbox, incStats: this.incStats, policies: this.policies, disasterMode: this.disasterMode, disStats: this.disStats,
        road: enc(this.road), rail: enc(this.rail), zone: enc(this.zone), tree: enc(this.tree), nextId: this.nextId,
        b: [...this.buildings.values()].map(b => b.ruin ? [b.id, b.type, b.x, b.z, b.size, b.level, b.rot, 1, b.ruinT || 0, b.manualRot ? 1 : 0] : [b.id, b.type, b.x, b.z, b.size, b.level, b.rot, 0, 0, b.manualRot ? 1 : 0]),
      });
    }
    static deserialize(str) {
      const o = JSON.parse(str);
      const dec = (s, T) => { const bin = atob(s); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
      const c = new City(o.seed);
      if (o.leveled) { for (const i of o.leveled) c.world.flattenTile(i % N, (i / N) | 0); c.leveled = o.leveled.slice(); }
      if (o.terra) {
        for (const v of o.terra) { const i = v >> 2, op = v & 3, x = i % N, z = (i / N) | 0; if (op === 0) c.world.flattenTile(x, z); else c.world.editTile(x, z, op === 1 ? 'fill' : 'dig'); }
        c.terra = o.terra.slice();
      }
      c.money = o.money; c.loans = o.loans || []; c.month = o.month; c.tod = o.tod; c.tax = o.tax; c.funding = o.funding; c.milestone = o.milestone || 0;
      c.road = dec(o.road, Uint8Array); c.zone = dec(o.zone, Uint8Array); c.tree = dec(o.tree, Uint8Array);
      if (o.rail) c.rail = dec(o.rail, Uint8Array);
      c.bld.fill(0); c.buildings.clear();
      if (o.policies) c.policies = o.policies;
      if (o.disasterMode !== undefined) c.disasterMode = o.disasterMode;
      if (o.disStats) c.disStats = o.disStats;
      for (const [id, type, x, z, size, level, rot, ruin, ruinT, man] of o.b) {
        c.nextId = id;
        const b = c.addBuilding(type, x, z, size, level);
        b.rot = rot; b.born = -2; if (man) b.manualRot = true;
        if (ruin) { b.ruin = true; b.ruinT = ruinT || 0; c.setLevel(b, level); b.born = -2; }
      }
      c.countRuins();
      c.nextId = Math.max(c.nextId + 1, o.nextId || 0);
      c.computeRoadDist();
      c.touch('util', 'cov', 'maps', 'geo', 'data', 'zones', 'roads');
      c.computeUtilities(); c.computeCoverage(); c.computeMaps(); c.computeStats();
      if (o.incStats) c.incStats = o.incStats;
      c.sandbox = !!o.sandbox;
      if (o.stage !== undefined) { c.stage = o.stage; c.goalsDone = o.goalsDone || 0; c.goalBase = o.goalBase || 0; }
      else {
        // a city saved before stages existed: place it at the stage its population has reached, with no grants
        const pop = (o.b || []).length ? c.stats.pop : 0;
        c.stage = 0; while (c.stage + 1 < STAGES.length && pop >= STAGES[c.stage + 1].pop) c.stage++;
        // and keep every tool it already built with
        if (c.stage < STAGES.length - 1) for (const b of c.buildings.values()) if (!c.unlocked(b.type)) { c.sandbox = false; c.stage = Math.max(c.stage, STAGES.findIndex(st => st.open.includes(b.type))); }
        if ([...c.rail].some(v => v) && !c.unlocked('rail')) c.stage = Math.max(c.stage, 3);
      }
      return c;
    }
  }
  LM.City = City;
  LM.RUIN_TYPES = RUIN_TYPES;
  LM.SERVICE = SERVICE;
  LM.DIRS = DIRS;
})(window.LM);
