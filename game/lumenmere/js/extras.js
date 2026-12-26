// Lumenmere — moving set pieces: airliners at airports, container ships at harbors, tornado funnels and flood water
'use strict';
(function (LM) {
  const N = LM.N, TILE = LM.TILE, K = LM.K;
  const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  // local airport/harbor coordinates (footprint centre, +z toward the front) to world
  function toWorld(b, lx, lz) {
    const cx = (b.x + b.size / 2 - N / 2) * TILE, cz = (b.z + b.size / 2 - N / 2) * TILE;
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    return [cx + c * lx + s * lz, cz - s * lx + c * lz];
  }
  const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const ease = (t) => t * t * (3 - 2 * t);

  // one airliner's day at an airport, as timed legs in the airport's own frame (runway along x at z = -1.9)
  const ZR = -1.9;
  const FLIGHT = [
    { t: 14, from: [-36, 7.5, ZR], to: [-3.3, 0, ZR], pitch: 0.05, gear: 1 },        // final approach from the west
    { t: 6, from: [-3.3, 0, ZR], to: [2.4, 0, ZR], pitch: 0.0, brake: 1 },            // landing roll
    { t: 4, path: [[2.4, ZR], [2.75, -1.3], [2.75, -0.2], [2.6, 0.55]] },              // taxi to the free gate
    { t: 14, hold: [2.6, 0.55], yaw: 0 },                                               // at the gate, nose to the terminal
    { t: 4, path: [[2.6, 0.55], [2.75, -0.4], [2.75, -1.3], [2.2, ZR]], reverseStart: 1 }, // push back and taxi out
    { t: 6, path: [[2.2, ZR], [-1.5, ZR], [-3.4, ZR]] },                                // back-track along the runway
    { t: 2, hold: [-3.4, ZR], yaw: Math.PI / 2 },                                       // turn round at the threshold
    { t: 6, from: [-3.4, 0, ZR], to: [1.6, 0, ZR], pitch: 0.0, accel: 1 },             // take-off roll
    { t: 12, from: [1.6, 0, ZR], to: [36, 10, ZR], pitch: 0.2, climb: 1 },             // climb out to the east
    { t: 8, gone: 1 },
  ];
  const FLIGHT_T = FLIGHT.reduce((a, l) => a + l.t, 0);
  // stadium games: club names (string keys) and kit colours, and an 11-player shape for the home side (attacking +x)
  const MATCH_TEAMS = ['club_0', 'club_1', 'club_2', 'club_3', 'club_4', 'club_5'];
  const MATCH_TEAMS_COL = [[0.85, 0.12, 0.12], [0.12, 0.3, 0.85], [0.98, 0.78, 0.1], [0.1, 0.6, 0.3], [0.95, 0.95, 0.95], [0.5, 0.15, 0.6]];
  const FORM = [[-1.05, 0], [-0.7, -0.5], [-0.7, -0.17], [-0.7, 0.17], [-0.7, 0.5], [-0.3, -0.45], [-0.3, 0], [-0.3, 0.45], [0.15, -0.4], [0.2, 0], [0.15, 0.4]];
  const MATCH_LEN = 95;

  class Extras {
    constructor() { this.reset(); }
    reset() {
      this.planeList = new LM.InstList(); this.shipList = new LM.InstList(); this.funnelList = new LM.InstList(); this.floodList = new LM.InstList();
      this.planes = new Map(); this.ships = new Map(); this.routes = new Map(); this.rnd = LM.rng(4242); this.dustAcc = 0;
      this.matches = new Map(); this.crowds = [];
      this.heliList = new LM.InstList(); this.helis = []; this.over = null; this.overAcc = 25;
    }
    lists() { return [this.planeList, this.shipList, this.funnelList, this.floodList]; }

    update(city, traffic, dt, paused) {
      const simDt = paused ? 0 : dt;
      this.planeList.clear(); this.shipList.clear(); this.funnelList.clear(); this.floodList.clear();
      const ports = [], fields = [], bigs = [], stads = [];
      for (const b of city.buildings.values()) {
        if (b.ruin || !b.powered) continue;
        if (b.type === 'airport') fields.push(b); else if (b.type === 'harbor') ports.push(b); else if (b.type === 'port') bigs.push(b); else if (b.type === 'stadium') stads.push(b);
      }
      this.updateMatches(city, stads, traffic, simDt, paused);
      this.updateAir(city, traffic, simDt, paused);
      this.updatePlanes(fields, simDt);
      this.updateShips(city, ports, simDt);
      this.updateBigShips(city, bigs, simDt);
      this.updateDisaster(city, traffic, dt, paused);
    }

    // ------------------------------------------------------------ helicopters and airliners passing over
    // a police helicopter circles the city and hangs over open incidents; with a clinic, an air ambulance answers
    // medical calls and waits over the clinic; now and then an airliner crosses the sky high up
    updateAir(city, traffic, simDt, paused) {
      this.heliList.clear();
      const pop = city.stats.pop || 0, R = this.rnd;
      const clinics = []; let cx = 0, cz = 0, nb = 0;
      for (const b of city.buildings.values()) {
        if (b.type === 'clinic' && !b.ruin) clinics.push(b);
        if (b.type === 'C' || b.type === 'R') { cx += b.x; cz += b.z; nb++; }
      }
      const home = nb ? [(cx / nb - N / 2) * TILE, (cz / nb - N / 2) * TILE] : [0, 0];
      const want = [];
      if (pop > 600) want.push('police');
      if (pop > 1200 && clinics.length) want.push('medic');
      this.helis = this.helis.filter(h => want.includes(h.role));
      for (const role of want) if (!this.helis.some(h => h.role === role)) {
        const a = R() * Math.PI * 2, r = N * TILE * 0.7;
        this.helis.push({ role, x: Math.cos(a) * r, z: Math.sin(a) * r, y: 16, vx: 0, vz: 0, yaw: 0, ang: R() * 6.28, rotor: 0, seed: R(), task: null, hold: 0 });
      }
      const taken = new Set(this.helis.map(h => h.task && h.task.id));
      for (const h of this.helis) {
        // what to do: answer an open incident, else circle home (the city centre, or the clinic)
        if (h.task && (h.task.done || !city.incidents.includes(h.task))) { h.task = null; h.hold = 0; }
        if (!h.task) for (const n of city.incidents) {
          if (n.done || taken.has(n.id)) continue;
          if (h.role === 'medic' ? n.kind !== 'medical' : n.kind === 'medical') continue;
          h.task = n; taken.add(n.id); break;
        }
        let ox, oz, rad, alt;
        if (h.task) { [ox, oz] = LM.tileCenter(h.task.x + ((h.task.size || 1) - 1) / 2, h.task.z + ((h.task.size || 1) - 1) / 2); rad = h.role === 'medic' ? 2.5 : 6; alt = h.role === 'medic' ? 7 : 11; }
        else if (h.role === 'medic') { const c = clinics[0]; [ox, oz] = LM.tileCenter(c.x + (c.size - 1) / 2, c.z + (c.size - 1) / 2); rad = 3.5; alt = 9; }
        else { ox = home[0]; oz = home[1]; rad = 16; alt = 15; }
        if (!simDt) { this.drawHeli(h, traffic, paused); continue; }
        // fly toward a point that runs round the circle, turning to face the way it goes
        h.ang += simDt * 3.2 / Math.max(rad, 2);
        const px = ox + Math.cos(h.ang) * rad, pz = oz + Math.sin(h.ang) * rad;
        const dx = px - h.x, dz = pz - h.z, d = Math.hypot(dx, dz) || 1;
        const vmax = d > 12 ? 7 : 4, tvx = dx / d * Math.min(vmax, d * 0.9), tvz = dz / d * Math.min(vmax, d * 0.9);
        const k = Math.min(1, simDt * 1.2);
        h.vx += (tvx - h.vx) * k; h.vz += (tvz - h.vz) * k;
        h.x += h.vx * simDt; h.z += h.vz * simDt;
        h.y += (alt - h.y) * Math.min(1, simDt * 0.5);
        const sp = Math.hypot(h.vx, h.vz);
        if (sp > 0.3) h.yaw += wrap(Math.atan2(h.vx, h.vz) - h.yaw) * Math.min(1, simDt * 2.5);
        h.pitch = -Math.min(0.22, sp * 0.035);
        this.drawHeli(h, traffic, paused);
      }
      traffic.helis = this.helis;
      // an airliner passing high over the city every minute or two
      if (pop > 300) {
        if (!this.over) {
          this.overAcc -= simDt;
          if (this.overAcc <= 0) {
            const a = R() * Math.PI * 2, r = N * TILE * 1.3, off = (R() - 0.5) * N * TILE * 0.6;
            const sx = Math.cos(a) * r - Math.sin(a) * off, sz = Math.sin(a) * r + Math.cos(a) * off;
            this.over = { x: sx, z: sz, dx: -Math.cos(a), dz: -Math.sin(a), y: 34 + R() * 10, left: r * 2, color: [[0.1, 0.25, 0.6], [0.75, 0.1, 0.12], [0.1, 0.5, 0.4], [0.9, 0.55, 0.1]][(R() * 4) | 0] };
          }
        } else {
          const o = this.over, v = 11;
          o.x += o.dx * v * simDt; o.z += o.dz * v * simDt; o.left -= v * simDt;
          this.planeList.push(o.x, o.y, o.z, Math.atan2(o.dx, o.dz), 1.3, 1.3, 1.3, 0, o.color[0], o.color[1], o.color[2], 0, 0.5, 0, 0.8, K.plane);
          if (o.left <= 0) { this.over = null; this.overAcc = 60 + R() * 70; }
        }
      }
    }
    drawHeli(h, traffic, paused) {
      const col = h.role === 'medic' ? [0.85, 0.12, 0.1] : [0.1, 0.2, 0.5];
      this.heliList.push(h.x, h.y, h.z, h.yaw, 1.3, 1.3, 1.3, 0, col[0], col[1], col[2], 0, h.seed, h.pitch || 0, 0.8, K.plane);
      // main rotor: two long blades spinning on the mast, drawn as thin boxes
      if (!paused) h.rotor += 0.9;
      const box = traffic.xingList;
      if (box) for (const a of [h.rotor, h.rotor + Math.PI / 2]) box.push(h.x, h.y + 0.62 * 1.3, h.z, a, 0.05, 0.012, 1.7, 0, 0.12, 0.12, 0.13, 0, 0, 0, 0, K.plain);
    }

    // ------------------------------------------------------------ stadium matches
    // now and then a stadium holds a game: the crowd fills the stands, two teams play on the pitch,
    // goals bring a roar, and the club's ticket money comes in at the final whistle
    startMatch(city, b) {
      const m = this.matches.get(b.id) || {};
      if (m.st === 'pre' || m.st === 'play') return false;
      const R = this.rnd, T = MATCH_TEAMS, a = (R() * T.length) | 0, h = (a + 1 + ((R() * (T.length - 1)) | 0)) % T.length;
      Object.assign(m, { st: 'pre', t: 0, home: a, away: h, score: [0, 0], ball: [0, 0], bv: [0, 0], kick: 1, roar: 0, fill: m.fill || 0, players: [] });
      for (let side = 0; side < 2; side++) for (let k = 0; k < 11; k++) {
        const f = FORM[k], sx = side ? -1 : 1;
        m.players.push({ side, k, hx: f[0] * sx, hz: f[1], x: LM.clamp(f[0] * sx * 1.15, -1.1, 1.1), z: LM.clamp(f[1] * 1.3, -0.7, 0.7), v: 0, yaw: 0, seed: R() });
      }
      this.matches.set(b.id, m);
      city.msg('match_start', { a: LM.t(T[a]), b: LM.t(T[h]), at: [b.x, b.z, b.size] });
      return true;
    }
    matchOf(b) { const m = this.matches.get(b.id); return m && (m.st === 'pre' || m.st === 'play' || m.st === 'post') ? m : null; }
    updateMatches(city, stads, traffic, simDt, paused) {
      this.crowds = [];
      const live = new Set(stads.map(b => b.id));
      for (const id of [...this.matches.keys()]) if (!live.has(id)) this.matches.delete(id);
      const R = this.rnd;
      for (const b of stads) {
        let m = this.matches.get(b.id);
        if (!m) { m = { st: 'idle', next: 40 + R() * 140, fill: 0 }; this.matches.set(b.id, m); }
        if (m.st === 'idle') {
          m.next -= simDt;
          if (m.next <= 0) this.startMatch(city, b);
        } else {
          m.t += simDt;
          if (m.st === 'pre' && m.t > 14) { m.st = 'play'; m.t = 0; m.whistle = 2; }
          else if (m.st === 'play' && m.t > MATCH_LEN) {
            m.st = 'post'; m.t = 0; m.whistle = 3;
            const gate = 900 + Math.round(city.stats.pop * 0.15);
            city.money += gate; city.matchIncome = (city.matchIncome || 0) + gate;
            city.msg('match_end', { a: LM.t(MATCH_TEAMS[m.home]), b: LM.t(MATCH_TEAMS[m.away]), s: m.score[0] + ' : ' + m.score[1], m: LM.fmtMoney(gate), at: [b.x, b.z, b.size] }, 'good');
          } else if (m.st === 'post' && m.t > 16) { m.st = 'idle'; m.next = 160 + R() * 220; }
          if (m.st === 'play') this.playMatch(m, simDt);
        }
        // the stands fill before kick-off and empty after the whistle
        const want = m.st === 'pre' ? Math.min(1, m.t / 12) : m.st === 'play' ? 1 : m.st === 'post' ? Math.max(0, 1 - m.t / 14) : 0;
        m.fill += (want - m.fill) * Math.min(1, simDt * 2 + (paused ? 0 : 0.02));
        if (m.roar > 0) m.roar = Math.max(0, m.roar - simDt * 0.25);
        b.matchOn = m.st === 'pre' || m.st === 'play' || m.st === 'post';
        this.drawMatch(b, m, traffic, paused);
        if (m.fill > 0.05) {
          const [wx, wz] = toWorld(b, 0, 0);
          this.crowds.push([wx, wz, m.fill, m.roar, m.whistle || 0, m]);   // the sound clears the whistle once played
        }
      }
      traffic.crowds = this.crowds;
    }
    playMatch(m, dt) {
      if (!dt) return;
      const R = this.rnd, B = m.ball, V = m.bv;
      // ball rolls and slows; a goal when it crosses a goal line between the posts
      B[0] += V[0] * dt; B[1] += V[1] * dt;
      const fr = Math.exp(-dt * 0.9); V[0] *= fr; V[1] *= fr;
      if (Math.abs(B[1]) > 0.72) { B[1] = Math.sign(B[1]) * 0.72; V[1] *= -0.5; }
      if (Math.abs(B[0]) > 1.13) {
        const side = B[0] > 0 ? 0 : 1;   // home attacks +x
        const keeper = m.players.find(p => !p.k && p.side !== side);
        const saved = keeper && Math.abs(keeper.z - B[1]) < 0.15 && R() < 0.55;
        if (Math.abs(B[1]) < 0.2 && m.kick <= 0.4 && !saved) {
          m.score[side]++; m.roar = 1; m.whistle = 1;
          B[0] = 0; B[1] = 0; V[0] = 0; V[1] = 0; m.kick = 1.6;
          for (const p of m.players) { p.x = LM.clamp(p.hx * 1.15, -1.1, 1.1); p.z = LM.clamp(p.hz * 1.3, -0.7, 0.7); }
        } else { B[0] = Math.sign(B[0]) * 1.13; V[0] *= -0.4; }
      }
      m.kick -= dt;
      // the nearest player of each side runs for the ball, the rest hold shape shifted toward it
      const near = [null, null], nd = [9, 9];
      for (const p of m.players) { const d = Math.hypot(p.x - B[0], p.z - B[1]); if (p.k && d < nd[p.side]) { nd[p.side] = d; near[p.side] = p; } }
      const order = R() < 0.5 ? m.players : m.players.slice().reverse();   // neither side always gets the first touch
      for (const p of order) {
        let tx, tz;
        if (p === near[0] || p === near[1]) { tx = B[0]; tz = B[1]; }
        else if (!p.k) { const gx = p.side ? -1.08 : 1.08; tx = -gx; tz = LM.clamp(B[1] * 0.5, -0.18, 0.18); }
        else { tx = p.hx + B[0] * 0.55; tz = p.hz + (B[1] - p.hz) * 0.25; }
        tx = LM.clamp(tx, -1.12, 1.12); tz = LM.clamp(tz, -0.72, 0.72);
        const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), sp = (p === near[0] || p === near[1]) ? 0.42 : 0.24;
        const step = Math.min(d, sp * dt);
        if (d > 1e-4) { p.x += dx / d * step; p.z += dz / d * step; p.yaw = Math.atan2(dx, dz); }
        p.v = d > 0.02 ? sp : 0;
        // a touch: pass or shoot toward the other goal
        if (d < 0.05 && m.kick <= 0 && (p === near[0] || p === near[1])) {
          const gx = p.side ? -1.15 : 1.15, toGoal = Math.abs(gx - B[0]);
          const shoot = toGoal < 0.5 && R() < 0.35;
          const ax = shoot ? gx : B[0] + (gx > 0 ? 1 : -1) * (0.25 + R() * 0.45), az = shoot ? (R() - 0.5) * 0.36 : (R() - 0.5) * 1.1;
          const ddx = ax - B[0], ddz = az - B[1], L = Math.hypot(ddx, ddz) || 1, pow = shoot ? 1.5 : 0.55 + R() * 0.35;
          V[0] = ddx / L * pow; V[1] = ddz / L * pow;
          m.kick = 0.45 + R() * 0.5;
        }
      }
    }
    drawMatch(b, m, traffic, paused) {
      const list = traffic.pedList, box = traffic.xingList;
      if (!list || m.fill < 0.02) return;
      const T = MATCH_TEAMS_COL, ca = T[m.home % T.length], cb = T[m.away % T.length];
      // crowd on the stand treads, in both clubs' colours with plain clothes between, bouncing after a goal
      const W = 2.8, H = 1.25, D = 2.3, tm = performance.now() / 1000;
      let n = 0;
      for (let k = 0; k < 8; k++) {
        const r = 0.6 + (k + 0.5) * 0.4 / 9, y = 0.02 + H * (0.08 + (k + 1) * 0.92 / 9), seats = 22 + k * 2;
        for (let s = 0; s < seats; s++) {
          const h = ((b.seed * 13.1 + k * 7.7 + s * 3.3) % 1 + 1) % 1;
          if (h > m.fill) continue;
          const a = (s + (k & 1) * 0.5) / seats * Math.PI * 2, lx = Math.cos(a) * r * W, lz = Math.sin(a) * r * D;
          const [wx, wz] = toWorld(b, lx, lz);
          const col = h < 0.35 ? ca : h < 0.6 ? cb : [[0.85, 0.85, 0.82], [0.2, 0.22, 0.26], [0.55, 0.3, 0.2]][((h * 97) | 0) % 3];
          const jump = m.roar > 0 && !paused ? Math.max(0, Math.sin(tm * 9 + h * 20)) * 0.05 * m.roar : 0;
          list.push(wx, y + jump, wz, b.rot + Math.atan2(-lx, -lz), 0.82, 0.82, 0.82, 0, col[0], col[1], col[2], 0, h, 0, 0, K.person);
          n++;
        }
      }
      if (m.st !== 'play' && m.st !== 'post') return;
      // players, keepers in their own colour, and the ball
      for (const p of m.players) {
        const c = !p.k ? [0.15, 0.15, 0.16] : p.side ? cb : ca;
        const [wx, wz] = toWorld(b, p.x, p.z);
        list.push(wx, 0.07, wz, b.rot + p.yaw, 0.7, 0.7, 0.7, 0, c[0], c[1], c[2], 0, p.seed, p.v * 30, p.v > 0 && !paused ? 1 : 0, K.person);
      }
      if (box && m.st === 'play') {
        const [bx, bz] = toWorld(b, m.ball[0], m.ball[1]);
        box.push(bx, 0.075, bz, 0, 0.035, 0.035, 0.035, 0, 0.97, 0.97, 0.95, 0, 0, 0, 0, K.plain);
      }
    }

    // ------------------------------------------------------------ airliners
    updatePlanes(fields, simDt) {
      const live = new Set();
      for (const b of fields) {
        live.add(b.id);
        let p = this.planes.get(b.id);
        if (!p) { p = { t: (b.seed * 13.7) % FLIGHT_T, yaw: Math.PI / 2, color: [[0.1, 0.25, 0.6], [0.75, 0.1, 0.12], [0.1, 0.5, 0.4], [0.9, 0.55, 0.1]][(b.seed * 7 | 0) % 4] }; this.planes.set(b.id, p); }
        p.t = (p.t + simDt) % FLIGHT_T;
        let t = p.t, leg = FLIGHT[0];
        for (const l of FLIGHT) { if (t < l.t) { leg = l; break; } t -= l.t; }
        const f = t / leg.t;
        if (leg.gone) continue;
        let x, y = 0, z, want = null, pitch = 0;
        if (leg.from) {
          const g = leg.brake ? 1 - (1 - f) * (1 - f) : leg.accel ? f * f : leg.climb ? f * f * 0.6 + f * 0.4 : f;
          x = leg.from[0] + (leg.to[0] - leg.from[0]) * g; y = leg.from[1] + (leg.to[1] - leg.from[1]) * (leg.climb ? f * f : g); z = leg.from[2] + (leg.to[2] - leg.from[2]) * g;
          want = Math.PI / 2;
          pitch = leg.climb ? Math.min(0.2, f * 1.2) * 1 : leg.accel ? Math.max(0, (f - 0.82) * 1.2) : leg.pitch;
          if (leg.gear && f > 0.92) pitch = 0.08;
        } else if (leg.hold) {
          [x, z] = leg.hold; want = leg.yaw;
        } else {
          const P = leg.path, segs = P.length - 1, u = ease(f) * segs, k = Math.min(segs - 1, Math.floor(u)), v = u - k;
          x = P[k][0] + (P[k + 1][0] - P[k][0]) * v; z = P[k][1] + (P[k + 1][1] - P[k][1]) * v;
          const dx = P[k + 1][0] - P[k][0], dz = P[k + 1][1] - P[k][1];
          want = Math.atan2(dx, dz);
          if (leg.reverseStart && k === 0) want = wrap(want + Math.PI);
        }
        p.yaw += wrap(want - p.yaw) * Math.min(1, simDt * 2.5);
        const [wx, wz] = toWorld(b, x, z);
        this.planeList.push(wx, 0.03 + y, wz, b.rot + p.yaw, 1, 1, 1, 0, p.color[0], p.color[1], p.color[2], 0, b.seed, pitch, 0.8, K.plane);
      }
      for (const id of [...this.planes.keys()]) if (!live.has(id)) this.planes.delete(id);
    }

    // ------------------------------------------------------------ container ships
    // a route is the chain of water tiles from the open sea (map edge, or the farthest reachable water) to the berth
    route(city, b, berth) {
      const be = berth || [0.4, 4.2];
      const key = b.x + ',' + b.z + ':' + (city.leveled ? city.leveled.length : 0) + '/' + (city.terra ? city.terra.length : 0) + ':' + be.join(',') + ':' + b.rot.toFixed(2);
      let r = this.routes.get(b.id);
      if (r && r.key === key) return r.pts;
      const [bx, bz] = toWorld(b, be[0], be[1]);
      const [tx, tz] = LM.worldToTile(bx, bz);
      const T = city.type, dist = new Int32Array(N * N).fill(-1), q = [];
      // start from the nearest water tile to the berth
      let start = -1, sd = 1e9;
      for (let z = Math.max(0, tz - 4); z <= Math.min(N - 1, tz + 4); z++) for (let x = Math.max(0, tx - 4); x <= Math.min(N - 1, tx + 4); x++) {
        const i = z * N + x;
        if (T[i] !== LM.T_WATER) continue;
        const d = Math.hypot(x - tx, z - tz);
        if (d < sd) { sd = d; start = i; }
      }
      if (start < 0) { this.routes.set(b.id, { key, pts: null }); return null; }
      dist[start] = 0; q.push(start);
      for (let h = 0; h < q.length; h++) {
        const i = q[h], x = i % N, z = (i / N) | 0;
        for (const [dx, dz] of D4) {
          const X = x + dx, Z = z + dz;
          if (X < 0 || Z < 0 || X >= N || Z >= N) continue;
          const j = Z * N + X;
          if (dist[j] >= 0 || T[j] !== LM.T_WATER) continue;
          dist[j] = dist[i] + 1; q.push(j);
        }
      }
      // the sea end: a reachable edge tile, else the farthest reachable tile
      // the sea end: the nearest reachable edge tile, else the farthest reachable water
      let far = -1;
      for (const i of q) {
        const x = i % N, z = (i / N) | 0;
        if ((x === 0 || z === 0 || x === N - 1 || z === N - 1) && (far < 0 || dist[i] < dist[far])) far = i;
      }
      let lake = false;
      if (far < 0) { lake = true; far = start; for (const i of q) if (dist[i] > dist[far]) far = i; }
      if (lake && dist[far] < 6) { this.routes.set(b.id, { key, pts: null }); return null; }
      // walk down the distance field, preferring tiles away from the shore
      const pts = [];
      let i = far;
      const sea = LM.tileCenter(i % N, (i / N) | 0);
      // start well outside the map when the route begins at the edge
      const ex = i % N, ez = (i / N) | 0;
      if (ex === 0 || ez === 0 || ex === N - 1 || ez === N - 1) pts.push([sea[0] + (ex === 0 ? -30 : ex === N - 1 ? 30 : 0), sea[1] + (ez === 0 ? -30 : ez === N - 1 ? 30 : 0)]);
      while (i !== start) {
        pts.push(LM.tileCenter(i % N, (i / N) | 0));
        const x = i % N, z = (i / N) | 0;
        let best = i;
        for (const [dx, dz] of D4) {
          const X = x + dx, Z = z + dz;
          if (X < 0 || Z < 0 || X >= N || Z >= N) continue;
          const j = Z * N + X;
          if (dist[j] >= 0 && dist[j] < dist[best]) best = j;
        }
        if (best === i) break;
        i = best;
      }
      pts.push([bx, bz]);
      // smooth the staircase a little
      for (let it = 0; it < 3; it++) for (let k = 1; k < pts.length - 1; k++) pts[k] = [(pts[k - 1][0] + pts[k][0] * 2 + pts[k + 1][0]) / 4, (pts[k - 1][1] + pts[k][1] * 2 + pts[k + 1][1]) / 4];
      let L = 0; const cum = [0];
      for (let k = 1; k < pts.length; k++) { L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); cum.push(L); }
      const out = { pts, cum, L };
      this.routes.set(b.id, { key, pts: out });
      return out;
    }
    at(route, s) {
      const { pts, cum } = route;
      s = LM.clamp(s, 0, route.L);
      let k = 1; while (k < cum.length - 1 && cum[k] < s) k++;
      const f = (s - cum[k - 1]) / Math.max(1e-6, cum[k] - cum[k - 1]);
      return [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f, Math.atan2(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])];
    }
    // big container ships at the port: two on the run, one at the quay at a time, the next waits off the berth
    updateBigShips(city, ports, simDt) {
      const tm = performance.now() / 1000;
      const COLS = [[0.12, 0.2, 0.35], [0.55, 0.1, 0.08], [0.1, 0.3, 0.25], [0.2, 0.2, 0.22], [0.15, 0.32, 0.55], [0.6, 0.45, 0.12]];
      for (const b of ports) {
        const r = this.route(city, b, [0, 5.75]);
        if (!r) continue;
        let set = this.ships.get(b.id);
        if (!set || !set.big || set.rot !== b.rot) {
          set = { big: true, rot: b.rot, list: [0, 1].map(k => ({ st: k ? 'gap' : 'in', s: 0, v: 0, wait: k ? 22 : 0, yaw: 0, color: COLS[((b.seed * 7 | 0) + k * 3) % COLS.length] })) };
          this.ships.set(b.id, set);
        }
        const vmax = 1.9;
        const atBerth = set.list.some(sh => sh.st === 'dock');
        set.list.forEach((sh, k) => {
          const other = set.list[1 - k];
          if (sh.st === 'in') {
            const left = r.L - sh.s;
            // the quay is taken, or the other ship is nearer in: drop speed and wait about two ship lengths off
            const outNear = other.st === 'out' && other.s > sh.s - 4;
            const hold = (atBerth || outNear || (other.st === 'in' && other.s > sh.s)) && left < 16;
            const goal = hold ? 0 : Math.min(vmax, Math.max(0.2, left * 0.3));
            sh.v = LM.lerp(sh.v, goal, Math.min(1, simDt * (goal < sh.v ? 0.8 : 0.4)));
            if (hold) sh.v = Math.min(sh.v, Math.max(0, (left - 12) * 0.5));
            sh.s += sh.v * simDt;
            // waiting: stand off to one side of the channel so the ship coming out can pass
            sh.off = LM.lerp(sh.off || 0, hold ? 2.6 : 0, Math.min(1, simDt * 0.25));
            if (left < 0.2 && !atBerth) { sh.st = 'dock'; sh.wait = 34; sh.v = 0; city.shipCalls = (city.shipCalls || 0) + 1; }
          } else if (sh.st === 'dock') {
            sh.wait -= simDt;
            if (sh.wait <= 0) sh.st = 'out';
          } else if (sh.st === 'out') {
            sh.v = Math.min(vmax, sh.v + simDt * 0.25);
            sh.s -= sh.v * simDt;
            if (sh.s <= 0) { sh.st = 'gap'; sh.wait = 12 + this.rnd() * 18; }
          } else if (sh.st === 'gap') {
            sh.wait -= simDt;
            if (sh.wait <= 0) { sh.st = 'in'; sh.s = 0; sh.v = vmax; sh.yaw = 0; sh.off = 0; sh.color = COLS[(this.rnd() * COLS.length) | 0]; }
            return;
          }
          let [x, z, h] = this.at(r, sh.s);
          if (sh.off) { x += Math.cos(h) * sh.off; z -= Math.sin(h) * sh.off; }
          const berth = b.rot + Math.PI / 2;
          let want = sh.st === 'out' ? wrap(h + Math.PI) : h;
          if (sh.st === 'dock' || (sh.st === 'in' && r.L - sh.s < 6)) want = berth;
          if (sh.yaw === 0 && sh.s < 0.5) sh.yaw = want;
          sh.yaw += wrap(want - sh.yaw) * Math.min(1, simDt * 0.5);
          const bob = Math.sin(tm * 0.7 + b.seed * 9 + k * 2) * 0.025;
          this.shipList.push(x, LM.WATER_Y + bob, z, sh.yaw, 1.7, 1.5, 1.9, 0, sh.color[0], sh.color[1], sh.color[2], 0, b.seed + k * 0.37, 0, 0.7, K.ship);
        });
      }
    }

    updateShips(city, ports, simDt) {
      const live = new Set(), tm = performance.now() / 1000;
      for (const b of ports) {
        live.add(b.id);
        const r = this.route(city, b);
        if (!r) continue;
        let sh = this.ships.get(b.id);
        if (!sh || sh.rot !== b.rot) { sh = { rot: b.rot, st: 'in', s: 0, wait: 0, v: 0, color: [[0.12, 0.2, 0.35], [0.55, 0.1, 0.08], [0.1, 0.3, 0.25], [0.2, 0.2, 0.22]][(b.seed * 5 | 0) % 4], yaw: 0 }; this.ships.set(b.id, sh); }
        const vmax = 2.2;
        if (sh.st === 'in') {
          const left = r.L - sh.s;
          sh.v = Math.min(vmax, Math.max(0.25, left * 0.35), sh.v + simDt * 0.6);
          sh.s += sh.v * simDt;
          if (left < 0.15) { sh.st = 'dock'; sh.wait = 25; sh.v = 0; }
        } else if (sh.st === 'dock') {
          sh.wait -= simDt;
          if (sh.wait <= 0) { sh.st = 'out'; }
        } else if (sh.st === 'out') {
          sh.v = Math.min(vmax, sh.v + simDt * 0.4);
          sh.s -= sh.v * simDt;
          if (sh.s <= 0) { sh.st = 'gap'; sh.wait = 10 + (b.seed * 10) % 10; }
        } else if (sh.st === 'gap') {
          sh.wait -= simDt;
          if (sh.wait <= 0) { sh.st = 'in'; sh.s = 0; sh.v = vmax; sh.color = [[0.12, 0.2, 0.35], [0.55, 0.1, 0.08], [0.1, 0.3, 0.25], [0.2, 0.2, 0.22]][(this.rnd() * 4) | 0]; }
          continue;
        }
        const [x, z, h] = this.at(r, sh.s);
        // bow toward where it is going: inbound along the route, outbound the other way; at the berth along the pier
        const berth = b.rot + Math.PI;
        let want = sh.st === 'out' ? wrap(h + Math.PI) : h;
        if (sh.st === 'dock' || (sh.st === 'in' && r.L - sh.s < 3)) want = berth;
        if (sh.yaw === 0 && sh.s < 0.5) sh.yaw = want;
        sh.yaw += wrap(want - sh.yaw) * Math.min(1, simDt * 0.8);
        const bob = Math.sin(tm * 0.9 + b.seed * 9) * 0.02;
        this.shipList.push(x, LM.WATER_Y + bob, z, sh.yaw, 1, 1, 1, 0, sh.color[0], sh.color[1], sh.color[2], 0, b.seed, 0, 0.7, K.ship);
      }
      for (const id of [...this.ships.keys()]) if (!live.has(id) && !(this.ships.get(id).big && city.buildings.has(id))) this.ships.delete(id);
    }

    // ------------------------------------------------------------ tornado funnel, flood water, dust
    updateDisaster(city, traffic, dt, paused) {
      const d = city.disaster, r = this.rnd;
      if (d && d.kind === 'tornado') {
        const [wx, wz] = [(d.x - N / 2) * TILE, (d.z - N / 2) * TILE];
        const grow = Math.min(1, d.t / 3) * Math.min(1, (d.dur - d.t) / 3);
        this.funnelList.push(wx, 0, wz, 0, 2.6 * grow + 0.01, 11 * grow + 0.01, 2.6 * grow + 0.01, 0, 0.4, 0.38, 0.36, 0, 0.3, 0, 0, K.funnel);
        if (!paused) {
          this.dustAcc += dt * 40;
          while (this.dustAcc > 1 && traffic.parts.length < 1400) {
            this.dustAcc -= 1;
            const a = r() * 6.28, rr = 0.6 + r() * 1.6;
            traffic.parts.push({ x: wx + Math.cos(a) * rr, y: 0.2 + r() * 1.5, z: wz + Math.sin(a) * rr, vx: -Math.sin(a) * 3, vy: 1.5 + r() * 2, vz: Math.cos(a) * 3, age: 0, life: 2 + r() * 2, s0: 0.4 + r() * 0.4, type: 5, seed: r() });
          }
        }
      }
      if (d && d.kind === 'quake' && !paused && d.t < 4) {
        // dust from every building that came down
        for (const b of city.buildings.values()) {
          if (!b.ruin || (b.ruinT || 0) > 0 || r() > dt * 3) continue;
          const [cx, cz] = LM.tileCenter(b.x + (b.size - 1) / 2, b.z + (b.size - 1) / 2);
          for (let k = 0; k < 3 && traffic.parts.length < 1400; k++) traffic.parts.push({ x: cx + (r() - 0.5) * b.size * 2, y: 0.3, z: cz + (r() - 0.5) * b.size * 2, vx: (r() - 0.5) * 0.8, vy: 0.6 + r() * 0.6, vz: (r() - 0.5) * 0.8, age: 0, life: 4 + r() * 2, s0: 0.6, type: 5, seed: r() });
        }
      }
      const fl = city.floodWater;
      if (fl) {
        // water rises over 6 s, stays, then drains away over the last 12 s
        const up = Math.min(1, fl.t / 6), down = LM.clamp((fl.dur + 12 - fl.t) / 12, 0, 1);
        const lvl = 0.3 * up * down;
        if (lvl > 0.005) for (const i of fl.tiles) {
          const [wx, wz] = LM.tileCenter(i % N, (i / N) | 0);
          this.floodList.push(wx, lvl, wz, 0, TILE * 1.02, 1, TILE * 1.02, 0, 0.2, 0.18, 0.13, 0, (i * 0.37) % 1, 0, 0.8, K.flood);
        }
      }
    }
  }
  LM.Extras = Extras;
})(window.LM);
