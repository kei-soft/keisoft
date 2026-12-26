// Lumenmere — weather: clear, cloudy, rain, thunderstorm, fog, snow, blizzard.
// Picks the next weather by season, blends every quantity smoothly, and drives lightning.
'use strict';
(function (LM) {
  const KINDS = {
    clear:    { cloud: 0.05, rain: 0, snow: 0, fog: 0,    wind: 0.25 },
    cloudy:   { cloud: 0.65, rain: 0, snow: 0, fog: 0.05, wind: 0.45 },
    rain:     { cloud: 0.85, rain: 0.7, snow: 0, fog: 0.15, wind: 0.55 },
    storm:    { cloud: 1.0, rain: 1.0, snow: 0, fog: 0.2,  wind: 1.0 },
    fog:      { cloud: 0.55, rain: 0, snow: 0, fog: 1.0,  wind: 0.1 },
    snow:     { cloud: 0.75, rain: 0, snow: 0.7, fog: 0.15, wind: 0.35 },
    blizzard: { cloud: 1.0, rain: 0, snow: 1.0, fog: 0.55, wind: 1.0 },
  };
  const WARM = [['clear', 0.36], ['cloudy', 0.2], ['rain', 0.2], ['storm', 0.1], ['fog', 0.14]];
  const COLD = [['clear', 0.28], ['cloudy', 0.2], ['snow', 0.32], ['blizzard', 0.1], ['fog', 0.1]];

  class Weather {
    constructor() {
      this.mode = 'auto';
      this.kind = 'clear'; this.timer = 40;
      this.v = { cloud: 0.05, rain: 0, snow: 0, fog: 0, wind: 0.25, wet: 0, flash: 0 };
      this.rnd = LM.rng(777);
      this.boltT = 8;
      this.onThunder = null;
    }
    set(mode) { this.mode = mode; if (mode !== 'auto') { this.kind = mode; } else this.timer = 0; }
    pick(winter) {
      const list = winter ? COLD : WARM;
      let r = this.rnd();
      for (const [k, w] of list) { if (r < w) return k; r -= w; }
      return 'clear';
    }
    update(dt, season, paused) {
      const winter = season && season.snow > 0.5;
      if (this.mode === 'auto') {
        this.timer -= dt;
        if (this.timer <= 0) {
          let k = this.pick(winter);
          if (k === this.kind) k = this.pick(winter);
          this.kind = k; this.timer = 55 + this.rnd() * 85;
        }
        // a warm weather left over from summer turns to its winter cousin and the other way round
        if (winter && (this.kind === 'rain' || this.kind === 'storm')) this.kind = this.kind === 'rain' ? 'snow' : 'blizzard';
        if (!winter && (this.kind === 'snow' || this.kind === 'blizzard')) this.kind = this.kind === 'snow' ? 'rain' : 'storm';
      }
      // a disaster can bring its own storm for a while (forced), without changing the chosen weather
      const kind = this.forced || this.kind;
      const tgt = KINDS[kind] || KINDS.clear, v = this.v, k = 1 - Math.exp(-dt / 6);
      for (const key of ['cloud', 'rain', 'snow', 'fog', 'wind']) v[key] += (tgt[key] - v[key]) * k;
      // roads get wet quickly in rain and dry slowly afterwards
      v.wet += ((v.rain > 0.15 ? Math.min(1, v.rain * 1.3) : 0) - v.wet) * (1 - Math.exp(-dt / (v.rain > v.wet ? 8 : 40)));
      // lightning in a thunderstorm: one or two quick flashes, thunder follows
      v.flash = Math.max(0, v.flash - dt * 5);
      if (kind === 'storm' && v.rain > 0.6 && !paused) {
        this.boltT -= dt;
        if (this.boltT <= 0) {
          this.boltT = 5 + this.rnd() * 11;
          v.flash = 1;
          this.second = 0.12 + this.rnd() * 0.12;
          const dist = this.rnd();
          if (this.onThunder) this.onThunder(0.4 + dist * 2.5, 1 - dist * 0.7);
        }
        if (this.second !== undefined) { this.second -= dt; if (this.second <= 0) { v.flash = Math.max(v.flash, 0.7); this.second = undefined; } }
      }
      LM.weatherNow = v;
      LM.windStrength = 0.6 + v.wind * 1.6;
      return v;
    }
    label() { return LM.t('w_' + (this.forced || this.kind)); }
  }
  LM.Weather = Weather;
})(window.LM = window.LM || {});
