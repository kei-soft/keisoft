// Lumenmere — physically based atmosphere (Rayleigh + Mie + ozone, single scattering).
// The same model runs in GLSL (SH.skyLutFS) to fill a sky look-up texture each frame;
// this JS copy gives the sunlight colour and the sky ambient for the lighting rig.
'use strict';
(function (LM) {
  const RP = 6371, RA = 6431;                                  // km
  const KR = [5.802e-3, 13.558e-3, 33.1e-3];                    // Rayleigh scattering /km
  const KM = 3.996e-3, KMX = 4.44e-3;                           // Mie scattering / extinction /km
  const KO = [0.650e-3, 1.881e-3, 0.085e-3];                    // ozone absorption /km
  const HR = 8, HM = 1.2, G = 0.8, H0 = 0.2;
  const SUN_I = 20;
  LM.ATM = { RP, RA, KR, KM, KMX, KO, HR, HM, G, H0, SUN_I };

  function rsi(r0, rd, sr) {
    const b = rd[0] * r0[0] + rd[1] * r0[1] + rd[2] * r0[2];
    const c = r0[0] * r0[0] + r0[1] * r0[1] + r0[2] * r0[2] - sr * sr;
    const d = b * b - c;
    if (d < 0) return [1e5, -1e5];
    const q = Math.sqrt(d);
    return [-b - q, -b + q];
  }
  function dens(h) { return [Math.exp(-h / HR), Math.exp(-h / HM), Math.max(0, 1 - Math.abs(h - 25) / 15)]; }

  // transmittance from point P (km, planet centred) toward direction s
  function trans(P, s, steps) {
    const L = rsi(P, s, RA)[1], st = L / steps;
    const a = [0, 0, 0];
    for (let j = 0; j < steps; j++) {
      const t = (j + 0.5) * st;
      const Q = [P[0] + s[0] * t, P[1] + s[1] * t, P[2] + s[2] * t];
      const h = Math.hypot(Q[0], Q[1], Q[2]) - RP;
      if (h < 0) return [0, 0, 0];
      const d = dens(h);
      for (let k = 0; k < 3; k++) a[k] += (KR[k] * d[0] + KMX * d[1] + KO[k] * d[2]) * st;
    }
    return a.map(x => Math.exp(-x));
  }

  // sky radiance seen along r with the sun in direction s
  function sky(r, s, IS, JS) {
    IS = IS || 12; JS = JS || 4;
    const r0 = [0, RP + H0, 0];
    let tmax = rsi(r0, r, RA)[1];
    const g = rsi(r0, r, RP);
    if (g[0] > 0) tmax = Math.min(tmax, g[0]);
    const mu = r[0] * s[0] + r[1] * s[1] + r[2] * s[2], mm = mu * mu, gg = G * G;
    const pR = 3 / (16 * Math.PI) * (1 + mm);
    const pM = 3 / (8 * Math.PI) * ((1 - gg) * (mm + 1)) / (Math.pow(1 + gg - 2 * mu * G, 1.5) * (2 + gg));
    const L = [0, 0, 0], od = [0, 0, 0];
    let tp = 0;
    for (let i = 0; i < IS; i++) {
      const t1 = tmax * Math.pow((i + 1) / IS, 2), tm = (tp + t1) / 2, dt = t1 - tp;
      tp = t1;
      const P = [r0[0] + r[0] * tm, r0[1] + r[1] * tm, r0[2] + r[2] * tm];
      const h = Math.hypot(P[0], P[1], P[2]) - RP;
      const d = dens(h);
      for (let k = 0; k < 3; k++) od[k] += (KR[k] * d[0] + KMX * d[1] + KO[k] * d[2]) * dt * 0.5;
      const ts = trans(P, s, JS);
      for (let k = 0; k < 3; k++) L[k] += (pR * KR[k] * d[0] + pM * KM * d[1]) * dt * ts[k] * Math.exp(-od[k]);
      for (let k = 0; k < 3; k++) od[k] += (KR[k] * d[0] + KMX * d[1] + KO[k] * d[2]) * dt * 0.5;
    }
    return L.map(x => x * SUN_I);
  }

  LM.atmosSky = sky;
  LM.sunTransmittance = (s) => trans([0, RP + H0, 0], s, 16);
  // average sky radiance over the upper hemisphere (cheap 9-direction estimate)
  LM.skyAmbient = (s) => {
    const out = [0, 0, 0];
    const dirs = [[0, 1, 0]];
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; dirs.push([Math.cos(a) * 0.9, 0.42, Math.sin(a) * 0.9]); }
    dirs.forEach((d, i) => { const n = LM.v3.norm(d); const c = sky(n, s, 8, 3); const w = i === 0 ? 0.3 : 0.7 / 8; for (let k = 0; k < 3; k++) out[k] += c[k] * w; });
    return out;
  };
})(window.LM);
