// Lumenmere — procedural sound: city ambience, waves, wind, birds, trains, construction,
// a slow generative score and small UI sounds. Everything is synthesised with Web Audio;
// there are no sound files. Starts on the first tap or key press (browser rule).
'use strict';
(function (LM) {
  const VOLS = [0, 0.3, 0.6, 1];
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  class Audio {
    constructor() {
      this.opts = { vol: 2, music: true, amb: true };
      this.ctx = null; this.started = false;
      this.t = 0; this.acc = 0; this.evAcc = 0;
      this.env = { city: 0, water: 0, trees: 0, wind: 0, traffic: 0, train: 0, cons: 0, night: 0, snow: 0, zoom: 1 };
      this.rnd = LM.rng(4242);
      const go = () => this.start();
      ['pointerdown', 'keydown', 'touchend'].forEach(e => window.addEventListener(e, go, { passive: true }));
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) this.ctx.suspend(); else if (this.opts.vol > 0) this.ctx.resume();
      });
    }

    set(o) {
      Object.assign(this.opts, o || {});
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(VOLS[this.opts.vol] || 0, now, 0.3);
      this.musicBus.gain.setTargetAtTime(this.opts.music ? 0.55 : 0, now, 0.8);
      this.ambBus.gain.setTargetAtTime(this.opts.amb ? 1 : 0, now, 0.5);
      if (this.opts.vol > 0 && this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
    }

    start() {
      if (this.started) { if (this.ctx && this.ctx.state === 'suspended' && this.opts.vol > 0 && !document.hidden) this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.started = true;
      try { this.build(new AC()); } catch (e) { console.warn('audio', e); this.ctx = null; }
    }

    // ------------------------------------------------------------------ graph
    build(ctx) {
      this.ctx = ctx;
      const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
      this.master = g(0);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
      this.master.connect(comp); comp.connect(ctx.destination);
      this.ambBus = g(0); this.ambBus.connect(this.master);
      this.musicBus = g(0); this.sfxBus = g(0.7); this.sfxBus.connect(this.master);

      // shared reverb (a decaying noise impulse)
      const len = (ctx.sampleRate * 3.2) | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      this.verb = ctx.createConvolver(); this.verb.buffer = ir;
      const wet = g(0.42); this.verb.connect(wet); wet.connect(this.master);
      this.musicBus.connect(this.master); this.musicBus.connect(this.verb);
      this.ambVerb = g(0.12); this.ambBus.connect(this.ambVerb); this.ambVerb.connect(this.verb);

      // white and brown noise beds
      const nl = ctx.sampleRate * 4;
      const wb = ctx.createBuffer(1, nl, ctx.sampleRate), bb = ctx.createBuffer(1, nl, ctx.sampleRate);
      const w = wb.getChannelData(0), b = bb.getChannelData(0);
      let last = 0;
      for (let i = 0; i < nl; i++) { w[i] = Math.random() * 2 - 1; last = (last + 0.02 * w[i]) / 1.02; b[i] = last * 3.5; }
      this.white = wb; this.brown = bb;
      const bed = (buf, type, f, q, rate) => {
        const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); s.playbackRate.value = rate || 1;
        const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
        const gn = g(0); s.connect(fl); fl.connect(gn); gn.connect(this.ambBus); s.start(0, Math.random() * 3);
        return { g: gn, f: fl };
      };
      this.hum = bed(this.brown, 'lowpass', 260, 0.5);
      this.road = bed(this.white, 'bandpass', 850, 0.6);
      this.waves = bed(this.brown, 'lowpass', 900, 0.4, 0.8);
      this.surf = bed(this.white, 'highpass', 2600, 0.3);
      this.wind = bed(this.white, 'bandpass', 420, 1.6);
      this.rumble = bed(this.brown, 'lowpass', 140, 0.8);
      this.rain = bed(this.white, 'bandpass', 2400, 0.35);
      this.rainLow = bed(this.brown, 'lowpass', 600, 0.4, 1.3);

      // score state
      this.nextBar = ctx.currentTime + 1.5; this.bar = 0;
      this.set();
    }

    // ------------------------------------------------------------------ one-shots
    tone(t, f, dur, { type = 'sine', gain = 0.2, attack = 0.005, bus, filter, slideTo, detune = 0 } = {}) {
      const ctx = this.ctx, o = ctx.createOscillator(), gn = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(gain, t + attack);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let src = o;
      if (filter) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filter; o.connect(fl); src = fl; }
      src.connect(gn); gn.connect(bus || this.ambBus);
      o.start(t); o.stop(t + dur + 0.05);
    }
    noise(t, dur, { type = 'bandpass', f = 1000, f2, q = 1, gain = 0.2, attack = 0.01, bus, brown } = {}) {
      const ctx = this.ctx, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), gn = ctx.createGain();
      s.buffer = brown ? this.brown : this.white;
      fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
      if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
      gn.gain.setValueAtTime(0.0001, t);
      gn.gain.exponentialRampToValueAtTime(gain, t + attack);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(gn); gn.connect(bus || this.ambBus);
      s.start(t, Math.random() * 3); s.stop(t + dur + 0.05);
    }
    bird(t) {
      const base = 2200 + this.rnd() * 1800, n = 2 + ((this.rnd() * 4) | 0), kind = this.rnd();
      for (let i = 0; i < n; i++) {
        const tt = t + i * (0.09 + this.rnd() * 0.06);
        if (kind < 0.5) this.tone(tt, base, 0.07, { gain: 0.035, slideTo: base * 1.45 });
        else this.tone(tt, base * 1.3, 0.11, { gain: 0.03, slideTo: base * 0.8 });
      }
    }
    gull(t) { this.tone(t, 1300, 0.35, { type: 'sawtooth', gain: 0.012, filter: 2200, slideTo: 900 }); this.tone(t + 0.4, 1250, 0.3, { type: 'sawtooth', gain: 0.01, filter: 2200, slideTo: 880 }); }
    cricket(t) { for (let i = 0; i < 6; i++) this.tone(t + i * 0.045, 4400 + this.rnd() * 300, 0.03, { gain: 0.012 }); }
    carPass(t) { const up = this.rnd() < 0.5; this.noise(t, 1.6, { f: up ? 500 : 1400, f2: up ? 1400 : 500, q: 0.9, gain: 0.05, attack: 0.7 }); }
    horn(t) { [329.6, 415.3].forEach(f => this.tone(t, f, 1.1, { type: 'square', gain: 0.018, attack: 0.05, filter: 1400 })); }
    clank(t) {
      const f = 700 + this.rnd() * 900;
      this.tone(t, f, 0.35, { type: 'triangle', gain: 0.04 }); this.tone(t, f * 2.76, 0.2, { gain: 0.02 });
      this.noise(t, 0.08, { type: 'highpass', f: 2500, gain: 0.04, attack: 0.002 });
    }

    thunder(delay, loud) {
      if (!this.ctx || this.ctx.state !== 'running' || !this.opts.amb) return;
      const t = this.ctx.currentTime + delay;
      if (loud > 0.6) this.noise(t, 0.35, { type: 'highpass', f: 1800, gain: 0.12 * loud, attack: 0.003 });
      this.noise(t + 0.05, 3.2, { type: 'lowpass', f: 320, f2: 60, gain: 0.55 * loud, attack: 0.15, brown: true });
      this.noise(t + 0.4, 2.4, { type: 'lowpass', f: 180, f2: 50, gain: 0.35 * loud, attack: 0.3, brown: true });
    }
    // a disaster begins: warning tones, then the quake's rumble
    disaster(kind) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + 0.02, B = this.sfxBus;
      for (let k = 0; k < 3; k++) { this.tone(t + k * 0.5, 660, 0.22, { type: 'triangle', gain: 0.07, bus: B }); this.tone(t + k * 0.5 + 0.24, 494, 0.22, { type: 'triangle', gain: 0.07, bus: B }); }
      if (kind === 'quake' && this.opts.amb) {
        this.noise(t, 6.5, { type: 'lowpass', f: 140, f2: 45, gain: 0.7, attack: 0.4, brown: true });
        for (let k = 0; k < 6; k++) this.noise(t + 0.4 + k * 0.9 + this.rnd() * 0.4, 0.6, { type: 'lowpass', f: 900, f2: 150, gain: 0.18, attack: 0.01, brown: true });
      }
    }
    // the tornado's roar, louder the closer the camera is
    roar(near) {
      if (!this.ctx || this.ctx.state !== 'running' || !this.opts.amb) return;
      const t = this.ctx.currentTime + 0.01;
      this.noise(t, 1.9, { type: 'bandpass', f: 260, f2: 420, q: 0.6, gain: 0.08 + 0.3 * near, attack: 0.5, brown: true });
    }
    // ------------------------------------------------------------------ UI sounds
    ui(kind) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime + 0.01, B = this.sfxBus;
      if (kind === 'build') { this.tone(t, 523.3, 0.18, { gain: 0.12, bus: B }); this.tone(t + 0.06, 784, 0.25, { gain: 0.09, bus: B }); this.noise(t, 0.05, { f: 3000, gain: 0.05, bus: B, attack: 0.002 }); }
      else if (kind === 'demolish') { this.noise(t, 0.5, { type: 'lowpass', f: 1800, f2: 120, gain: 0.3, bus: B, brown: true, attack: 0.005 }); this.noise(t + 0.05, 0.25, { f: 900, q: 2, gain: 0.08, bus: B }); }
      else if (kind === 'fail') { this.tone(t, 220, 0.14, { type: 'triangle', gain: 0.1, bus: B }); this.tone(t + 0.13, 175, 0.2, { type: 'triangle', gain: 0.1, bus: B }); }
      else if (kind === 'click') this.tone(t, 1200, 0.05, { gain: 0.04, bus: B });
      else if (kind === 'coin') { this.tone(t, 988, 0.12, { gain: 0.07, bus: B }); this.tone(t + 0.08, 1319, 0.3, { gain: 0.07, bus: B }); }
    }

    // ------------------------------------------------------------------ what the camera hears
    listen(city, cam, scene, traffic) {
      const N = LM.N, T = LM.TILE;
      const tx = Math.floor(cam.target[0] / T + N / 2), tz = Math.floor(cam.target[2] / T + N / 2);
      const R = LM.clamp(Math.round(cam.dist / T * 0.45), 3, 14), step = Math.max(1, Math.round(R / 5));
      let n = 0, bld = 0, road = 0, water = 0, tree = 0;
      for (let z = tz - R; z <= tz + R; z += step) for (let x = tx - R; x <= tx + R; x += step) {
        n++;
        if (x < 0 || z < 0 || x >= N || z >= N) { water++; continue; }
        const i = z * N + x;
        if (city.type[i] === LM.T_WATER) water++;
        if (city.bld[i]) bld++;
        if (city.road[i]) road++;
        if (city.tree[i]) tree++;
      }
      const near = (list, k) => {
        let best = 1e9;
        if (!list) return best;
        for (let i = 0; i < list.n; i++) { const a = list.arr, o = i * 16; best = Math.min(best, Math.hypot(a[o] - cam.target[0], a[o + 2] - cam.target[2])); }
        return best;
      };
      const close = LM.clamp(1 - (cam.dist - 15) / 260, 0, 1);
      const sea = LM.seasonNow || { snow: 0, autumn: 0 };
      const tod = city.tod;
      const night = (tod < 0.24 || tod > 0.78) ? 1 : (tod < 0.3 ? (0.3 - tod) / 0.06 : (tod > 0.72 ? (tod - 0.72) / 0.06 : 0));
      const e = this.env;
      e.city = bld / n; e.road = road / n; e.water = water / n; e.trees = tree / n; e.zoom = close;
      e.wind = LM.clamp(cam.dist / 300, 0.1, 1); e.night = night; e.snow = sea.snow; e.autumn = sea.autumn;
      e.traffic = Math.min(1, traffic.cars.length / 60) * Math.min(1, e.road * 4);
      const dTrain = near(traffic.trainLists[0]), dCons = near(scene.lists && scene.lists.crane);
      e.train = LM.clamp(1 - dTrain / (cam.dist * 0.6 + 20), 0, 1);
      e.cons = LM.clamp(1 - dCons / (cam.dist * 0.5 + 15), 0, 1);
      let ds = 1e9;
      for (const s of traffic.sirens || []) ds = Math.min(ds, Math.hypot(s[0] - cam.target[0], s[1] - cam.target[2]));
      e.siren = LM.clamp(1 - ds / (cam.dist * 0.7 + 12), 0, 1);
      let db = 1e9;
      for (const b of traffic.bells || []) db = Math.min(db, Math.hypot(b[0] - cam.target[0], b[1] - cam.target[2]));
      e.bell = LM.clamp(1 - db / (cam.dist * 0.5 + 10), 0, 1);
      // helicopters: the nearest one's rotor thump
      e.heli = 0;
      for (const h of traffic.helis || []) e.heli = Math.max(e.heli, LM.clamp(1 - Math.hypot(h.x - cam.target[0], h.z - cam.target[2], (h.y - cam.target[1]) * 0.5) / (cam.dist * 0.7 + 22), 0, 1));
      // stadium crowds: how loud the nearest one is, plus any goal roar or whistle since the last look
      e.crowd = 0; e.roar = 0;
      for (const c of traffic.crowds || []) {
        const near = LM.clamp(1 - Math.hypot(c[0] - cam.target[0], c[1] - cam.target[2]) / (cam.dist * 0.8 + 18), 0, 1);
        if (near * c[2] > e.crowd) { e.crowd = near * c[2]; e.roar = c[3] * near; }
        if (c[4]) { if (near > 0.05) this.whistle(this.ctx.currentTime + 0.05, c[4], near); if (c[5]) c[5].whistle = 0; }
      }
      e.paused = 0;
    }

    update(dt, city, cam, scene, traffic, paused) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const d = city.disaster;
      if (d && d.kind === 'tornado' && !paused) {
        this.roarAcc = (this.roarAcc || 0) - dt;
        if (this.roarAcc <= 0) {
          this.roarAcc = 1.5;
          const wx = (d.x - LM.N / 2) * LM.TILE, wz = (d.z - LM.N / 2) * LM.TILE;
          this.roar(LM.clamp(1 - Math.hypot(cam.target[0] - wx, cam.target[2] - wz) / 60, 0, 1) * LM.clamp(60 / cam.dist, 0.3, 1));
        }
      }
      this.acc += dt;
      if (this.acc > 0.25) { this.acc = 0; this.listen(city, cam, scene, traffic); this.mix(paused); }
      this.events(dt, paused);
      this.score();
    }

    mix(paused) {
      const e = this.env, now = this.ctx.currentTime, k = 0.6;
      const set = (node, v) => node.g.gain.setTargetAtTime(v, now, k);
      const nearC = 0.35 + 0.65 * e.zoom, act = paused ? 0.4 : 1;
      set(this.hum, (0.06 + e.city * 0.5) * (0.5 + 0.5 * nearC) * (1 - 0.35 * e.night) * act);
      set(this.road, e.traffic * 0.11 * nearC * (1 - 0.5 * e.night) * act);
      const swell = 0.55 + 0.45 * Math.sin(now * 2 * Math.PI / 7.5) * Math.sin(now * 2 * Math.PI / 19 + 1);
      set(this.waves, e.water * 0.5 * swell * (0.4 + 0.6 * nearC));
      set(this.surf, e.water * 0.05 * swell * swell * nearC);
      this.wind.f.frequency.setTargetAtTime(320 + 260 * Math.sin(now * 0.31) + 140 * Math.sin(now * 0.07), now, 1);
      set(this.wind, (0.02 + e.wind * 0.09 + e.snow * 0.05) * (0.6 + 0.4 * Math.sin(now * 0.23)));
      set(this.rumble, e.train * 0.35 * act);
      const w = LM.weatherNow || { rain: 0, wind: 0.25 };
      set(this.rain, w.rain * 0.16 * (0.7 + 0.3 * e.zoom));
      set(this.rainLow, w.rain * 0.22);
      this.wind.g.gain.setTargetAtTime((0.02 + e.wind * 0.09 + e.snow * 0.05 + w.wind * 0.1) * (0.6 + 0.4 * Math.sin(now * 0.23)), now, k);
    }

    events(dt, paused) {
      this.evAcc += dt;
      if (this.evAcc < 0.2) return;
      const s = this.evAcc; this.evAcc = 0;
      if (!this.opts.amb) return;
      const e = this.env, t = this.ctx.currentTime + 0.05, R = () => this.rnd();
      const day = 1 - e.night, warm = 1 - e.snow;
      const dry = 1 - Math.min(1, ((LM.weatherNow && LM.weatherNow.rain) || 0) * 1.5);
      if (R() < s * e.trees * 1.6 * day * (0.25 + 0.75 * warm) * (0.3 + e.zoom) * dry) this.bird(t);
      if (R() < s * e.water * 0.06 * day * e.zoom) this.gull(t);
      if (R() < s * e.night * warm * (1 - e.autumn * 0.6) * (e.trees + 0.2) * 2.5) this.cricket(t);
      if (!paused) {
        if (R() < s * e.traffic * e.zoom * 1.4) this.carPass(t);
        if (R() < s * e.train * 0.05) this.horn(t);
        if (R() < s * e.cons * 1.2) this.clank(t);
        if (e.bell > 0.02 && this.ctx.currentTime > (this.bellNext || 0)) {
          // level-crossing bell: a quick bright ding twice a second
          this.bellNext = this.ctx.currentTime + 0.52;
          const g = 0.01 + 0.04 * e.bell * e.bell;
          this.tone(t, 1480, 0.28, { type: 'triangle', gain: g, attack: 0.003 });
          this.tone(t, 2960, 0.12, { gain: g * 0.35, attack: 0.002 });
        }
        if (e.heli > 0.02) {
          // rotor: low thumps about nine a second, across the time since the last look
          const g = 0.01 + 0.06 * e.heli * e.heli;
          for (let k = 0, n = Math.round(s / 0.11); k < n; k++) this.noise(t + k * 0.11, 0.09, { f: 95 + R() * 20, q: 1.1, gain: g, attack: 0.008 });
        }
        if (e.crowd > 0.02) {
          // a crowd murmur that swells into a roar after a goal
          const g = (0.006 + 0.03 * e.crowd) * (1 + e.roar * 3.5);
          if (R() < s * 4) this.noise(t, 0.6 + R() * 0.5, { f: 520 + R() * 500 + e.roar * 400, q: 0.7, gain: g, attack: 0.15 });
          if (e.roar > 0.6 && R() < s * 2) this.noise(t, 1.2, { f: 1400, q: 0.5, gain: g * 0.6, attack: 0.05 });
        }
        if (e.siren > 0.02 && this.ctx.currentTime > (this.sirenNext || 0)) {
          // two-tone wail, louder the closer the vehicle is
          this.sirenNext = this.ctx.currentTime + 1.3;
          const g = 0.012 + 0.05 * e.siren * e.siren;
          this.tone(t, 640, 0.62, { type: 'triangle', gain: g, attack: 0.08, slideTo: 1250 });
          this.tone(t + 0.65, 1250, 0.62, { type: 'triangle', gain: g, attack: 0.05, slideTo: 640 });
        }
      }
    }

    // referee's whistle: 1 a goal, 2 kick-off, 3 the final whistle (three blasts)
    whistle(t, kind, near) {
      if (!this.opts.amb) return;
      const g = 0.012 + 0.05 * near, blasts = kind === 3 ? 3 : 1;
      for (let k = 0; k < blasts; k++) {
        const t0 = t + k * 0.45, len = kind === 3 && k === 2 ? 0.75 : 0.32;
        this.tone(t0, 2900, len, { type: 'square', gain: g * 0.35, attack: 0.01, filter: 3800 });
        this.tone(t0, 3020, len, { type: 'sine', gain: g * 0.5, attack: 0.01 });
      }
    }

    // ------------------------------------------------------------------ generative score
    score() {
      if (!this.opts.music) return;
      const ctx = this.ctx;
      while (this.nextBar < ctx.currentTime + 0.6) { this.playBar(this.nextBar, this.bar++); this.nextBar += this.barLen; }
    }
    get barLen() { return 4.8 + this.env.night * 1.6; }
    playBar(t, i) {
      const e = this.env, R = () => this.rnd();
      // two progressions: daytime (F G Em Am) and night/winter (Cmaj9 Am9 Fmaj7 G6)
      const day = [[53, 57, 60, 64], [55, 59, 62, 64], [52, 55, 59, 62], [57, 60, 64, 67]];
      const calm = [[48, 55, 59, 62], [45, 52, 55, 59], [53, 57, 60, 64], [55, 59, 62, 64]];
      const prog = e.night > 0.5 || e.snow > 0.5 ? calm : day;
      const ch = prog[i % 4], len = this.barLen, B = this.musicBus;
      const cut = 700 + (1 - e.night) * 900;
      // pad: detuned triangles, slow swell
      ch.forEach((n, k) => {
        const f = midi(n);
        [-7, 7].forEach(d => this.tone(t, f, len + 1.6, { type: 'triangle', gain: 0.018 - k * 0.002, attack: 1.4, bus: B, filter: cut, detune: d }));
      });
      // bass
      this.tone(t, midi(ch[0] - 12), len * 0.9, { gain: 0.05, attack: 0.3, bus: B, filter: 400 });
      // sparse bell melody from a pentatonic over the chord
      const pent = [72, 74, 76, 79, 81, 84];
      const beats = Math.round(len / 1.2), dens = 0.35 - e.night * 0.15;
      for (let b = 0; b < beats; b++) {
        if (R() > dens) continue;
        const n = pent[(R() * pent.length) | 0] - (e.night > 0.5 ? 12 : 0);
        const tt = t + b * (len / beats) + R() * 0.08;
        this.tone(tt, midi(n), 2.2, { gain: 0.035, attack: 0.004, bus: B });
        this.tone(tt, midi(n) * 3.01, 0.8, { gain: 0.006, attack: 0.002, bus: B });
      }
      // winter: soft sleigh bells now and then
      if (e.snow > 0.5 && i % 2 === 1) {
        for (let b = 0; b < 8; b++) {
          if (R() < 0.35) continue;
          const tt = t + b * len / 8;
          [2637, 3951, 5274].forEach((f, k) => this.tone(tt + k * 0.012, f * (0.98 + R() * 0.04), 0.25, { gain: 0.006, attack: 0.002, bus: B }));
        }
      }
    }
  }
  LM.Audio = Audio;
})(window.LM = window.LM || {});
