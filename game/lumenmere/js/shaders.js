// Lumenmere — all GLSL (ES 3.00) shader sources. Hand-written; no engine.
'use strict';
(function (LM) {
  const SH = {};

  // ---------------------------------------------------------------- vehicle types (metres; meshes are scaled by CAR_K)
  LM.CAR_K = 0.17;
  LM.CAR_TYPES = [
    { id: 'sedan', L: 4.75, W: 1.84, wr: 0.33, ax: [1.42, -1.40], p: 5,
      deck: [[-2.375, 0.86], [-2.22, 0.99], [-1.62, 1.02], [-1.0, 0.99], [0.8, 0.97], [1.0, 0.94], [2.0, 0.81], [2.375, 0.74]],
      bot: [[-2.375, 0.42], [-2.0, 0.24], [-1.7, 0.16], [1.8, 0.16], [2.15, 0.24], [2.375, 0.33]],
      gh: { zr0: -1.62, zRR: -0.95, zRF: 0.05, zf0: 0.85, roof: 1.44, gb: 0.88, gt: 0.64, tpF: 0.07, tpR: 0.12 },
      pillars: [[-0.35, 0.05]], seams: [1.0, -0.35, -1.18], topSeams: [0.95, -1.66],
      head: 0.74, tail: 0.93, plateF: 0.42, plateR: 0.72, belt: 0.98, handles: [-0.15, -0.98], mirror: 0.68 },
    { id: 'hatch', L: 4.25, W: 1.80, wr: 0.32, ax: [1.33, -1.32], p: 5,
      deck: [[-2.125, 0.95], [-2.0, 1.0], [-1.0, 0.98], [0.75, 0.97], [0.95, 0.93], [1.8, 0.80], [2.125, 0.72]],
      bot: [[-2.125, 0.45], [-1.85, 0.22], [-1.6, 0.16], [1.6, 0.16], [1.95, 0.24], [2.125, 0.36]],
      gh: { zr0: -2.06, zRR: -1.72, zRF: 0.0, zf0: 0.80, roof: 1.47, gb: 0.88, gt: 0.66, tpF: 0.07, tpR: 0.16 },
      pillars: [[-0.38, 0.05]], seams: [0.95, -0.38, -1.2], topSeams: [0.9],
      head: 0.76, tail: 0.98, plateF: 0.42, plateR: 0.62, belt: 0.98, handles: [-0.18, -1.0], mirror: 0.64 },
    { id: 'suv', L: 4.70, W: 1.90, wr: 0.37, ax: [1.40, -1.40], p: 5,
      deck: [[-2.35, 1.05], [-2.2, 1.12], [-1.0, 1.13], [0.85, 1.12], [1.05, 1.08], [2.0, 0.98], [2.35, 0.88]],
      bot: [[-2.35, 0.50], [-2.0, 0.30], [-1.75, 0.22], [1.75, 0.22], [2.1, 0.32], [2.35, 0.45]],
      gh: { zr0: -2.27, zRR: -2.0, zRF: 0.15, zf0: 0.95, roof: 1.72, gb: 0.88, gt: 0.72, tpF: 0.075, tpR: 0.11 },
      pillars: [[-0.30, 0.055], [-1.42, 0.07]], seams: [1.05, -0.30, -1.38], topSeams: [1.0],
      head: 0.92, tail: 1.08, plateF: 0.52, plateR: 0.72, belt: 1.12, handles: [-0.12, -1.18], mirror: 0.78, rails: 1 },
    { id: 'van', L: 5.10, W: 1.95, wr: 0.34, ax: [1.55, -1.55], p: 5,
      deck: [[-2.55, 1.0], [-2.4, 1.06], [-1.0, 1.06], [1.4, 1.05], [1.6, 1.0], [2.25, 0.90], [2.55, 0.82]],
      bot: [[-2.55, 0.46], [-2.2, 0.22], [-1.95, 0.16], [1.95, 0.16], [2.3, 0.25], [2.55, 0.38]],
      gh: { zr0: -2.49, zRR: -2.25, zRF: 0.55, zf0: 1.45, roof: 1.90, gb: 0.90, gt: 0.78, tpF: 0.08, tpR: 0.10 },
      pillars: [[0.25, 0.05], [-1.10, 0.05]], seams: [1.55, 0.25, -1.15], topSeams: [1.5],
      head: 0.90, tail: 1.15, plateF: 0.46, plateR: 0.75, belt: 1.05, handles: [0.45, 0.05], mirror: 1.28 },
    { id: 'truck', L: 6.8, W: 2.10, wr: 0.45, ax: [2.35, -1.75], p: 8, z0: 1.05, z1: 3.4,
      deck: [[1.05, 1.50], [2.9, 1.50], [3.1, 1.42], [3.4, 1.30]],
      bot: [[1.05, 0.62], [3.1, 0.50], [3.4, 0.62]],
      gh: { zr0: 1.11, zRR: 1.20, zRF: 2.75, zf0: 3.15, roof: 2.55, gb: 0.95, gt: 0.88, tpF: 0.09, tpR: 0.1 },
      pillars: [[1.45, 0.30]], seams: [2.95, 1.6], topSeams: [],
      head: 0.88, tail: 1.18, plateF: 0.55, plateR: 0.62, belt: 1.5, handles: [1.75], mirror: 3.0,
      box: { z0: -3.4, z1: 0.98, y0: 1.05, y1: 3.35, hw: 1.15 } },
    { id: 'bus', L: 11.4, W: 2.5, wr: 0.5, ax: [3.95, -2.95], p: 12, noFin: 1,
      deck: [[-5.7, 1.3], [-5.6, 1.42], [5.5, 1.42], [5.7, 1.25]],
      bot: [[-5.7, 0.55], [-5.45, 0.34], [5.45, 0.34], [5.7, 0.55]],
      gh: { zr0: -5.68, zRR: -5.58, zRF: 5.42, zf0: 5.68, roof: 3.05, gb: 0.995, gt: 0.975, tpF: 0.16, tpR: 0.2 },
      pillars: [[-4.35, 0.07], [-3.0, 0.07], [-1.65, 0.07], [-0.3, 0.07], [1.05, 0.07], [2.4, 0.07], [3.75, 0.07]],
      seams: [5.0, 4.1, -0.25, -1.2], topSeams: [],
      head: 0.78, tail: 1.05, plateF: 0.5, plateR: 0.58, belt: 1.42, handles: [], mirror: 5.55 },
    { id: 'fire', L: 8.6, W: 2.45, wr: 0.5, ax: [2.9, -2.4], p: 8, z0: 1.6, z1: 4.3, noFin: 1, ladder: 1, lightbar: 1,
      deck: [[1.6, 1.7], [3.8, 1.7], [4.05, 1.6], [4.3, 1.42]],
      bot: [[1.6, 0.68], [4.0, 0.55], [4.3, 0.7]],
      gh: { zr0: 1.66, zRR: 1.76, zRF: 3.55, zf0: 4.0, roof: 2.95, gb: 0.96, gt: 0.9, tpF: 0.09, tpR: 0.1 },
      pillars: [[2.62, 0.12]], seams: [3.7, 2.66, 1.8], topSeams: [],
      head: 0.95, tail: 1.2, plateF: 0.6, plateR: 0.6, belt: 1.7, handles: [3.0, 2.1], mirror: 3.85,
      box: { z0: -4.3, z1: 1.55, y0: 0.95, y1: 2.85, hw: 1.22 } },
    { id: 'police', L: 4.85, W: 1.86, wr: 0.34, ax: [1.45, -1.42], p: 5, lightbar: 1, noFin: 1,
      deck: [[-2.425, 0.86], [-2.27, 0.99], [-1.66, 1.02], [-1.0, 0.99], [0.82, 0.97], [1.02, 0.94], [2.05, 0.81], [2.425, 0.74]],
      bot: [[-2.425, 0.42], [-2.05, 0.24], [-1.75, 0.16], [1.85, 0.16], [2.2, 0.24], [2.425, 0.33]],
      gh: { zr0: -1.66, zRR: -0.97, zRF: 0.05, zf0: 0.87, roof: 1.45, gb: 0.88, gt: 0.64, tpF: 0.07, tpR: 0.12 },
      pillars: [[-0.35, 0.05]], seams: [1.02, -0.35, -1.2], topSeams: [0.97, -1.7],
      head: 0.74, tail: 0.93, plateF: 0.42, plateR: 0.72, belt: 0.98, handles: [-0.15, -1.0], mirror: 0.7 },
    { id: 'ambulance', L: 5.6, W: 2.05, wr: 0.36, ax: [1.75, -1.65], p: 6, lightbar: 1, noFin: 1,
      deck: [[-2.8, 1.05], [-2.7, 1.12], [-1.0, 1.12], [1.55, 1.1], [1.75, 1.04], [2.4, 0.92], [2.8, 0.84]],
      bot: [[-2.8, 0.5], [-2.45, 0.26], [-2.15, 0.2], [2.15, 0.2], [2.5, 0.28], [2.8, 0.4]],
      gh: { zr0: -2.76, zRR: -2.62, zRF: 0.7, zf0: 1.62, roof: 2.45, gb: 0.95, gt: 0.86, tpF: 0.08, tpR: 0.1 },
      pillars: [[0.35, 0.06], [-1.35, 1.25]], seams: [1.7, 0.35, -0.7], topSeams: [1.6],
      head: 0.92, tail: 1.2, plateF: 0.48, plateR: 0.78, belt: 1.12, handles: [0.55, -0.5], mirror: 1.4 },
    { id: 'moto', L: 2.1, W: 0.75, wr: 0.3, ax: [0.7, -0.68], p: 4, moto: 1, noFin: 1,
      deck: [[-1.05, 0.8], [1.05, 0.8]], bot: [[-1.05, 0.3], [1.05, 0.3]],
      gh: { zr0: 0, zRR: 0, zRF: 0, zf0: 0, roof: 1, gb: 1, gt: 1, tpF: 0, tpR: 0 },
      pillars: [], seams: [], topSeams: [],
      head: 0.86, tail: 0.77, plateF: 0.5, plateR: 0.62, belt: 0.9, handles: [], mirror: 0.45 },
  ];
  // GLSL table: carDims = (half length, half width, head light y, tail light y), carDims2 = (front plate y, rear plate y, belt y, wheel radius)
  (function () {
    const f = (v) => v.toFixed(3);
    let a = 'vec4 carDims(int t){\n', b = 'vec4 carDims2(int t){\n';
    LM.CAR_TYPES.forEach((c, i) => {
      a += `  if (t == ${i}) return vec4(${f(c.L / 2)}, ${f(c.W / 2)}, ${f(c.head)}, ${f(c.tail)});\n`;
      b += `  if (t == ${i}) return vec4(${f(c.plateF)}, ${f(c.plateR)}, ${f(c.belt)}, ${f(c.wr)});\n`;
    });
    a += '  return vec4(2.375, 0.92, 0.74, 0.93);\n}\n'; b += '  return vec4(0.42, 0.72, 0.98, 0.33);\n}\n';
    SH.carGLSL = `#define CARK ${LM.CAR_K.toFixed(3)}\n` + a + b;
  })();

  // ---------------------------------------------------------------- shared by VS + FS
  SH.common = `
#ifndef ENC
#define ENC 1.0
#endif
#define PI 3.14159265
#define TILE 2.0
uniform mat4 uViewProj;
uniform mat4 uView;
uniform mat4 uProj;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uNight;
uniform vec4 uFlood0;
uniform vec4 uFlood1;
uniform vec4 uFlood2;
uniform vec4 uFlood3;   // stadium floodlights: x, z, reach, strength (0 = none)
uniform vec3 uLightDir;
uniform vec3 uLightColor;
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uAmbSky;
uniform vec3 uAmbGround;
uniform float uFogDensity;
uniform float uMapN;
uniform float uWaterY;
uniform float uWind;
uniform sampler2D uNoise;
uniform float uSnow;
uniform float uAutumn;
uniform float uVivid;
uniform float uWet;
uniform float uCloud;
uniform float uFlash;

#ifdef GL1
bool bitOn(int v, int b){ return mod(floor(float(v)/float(b)), 2.0) > 0.5; }
int lowBits(int v, int m){ return int(mod(float(v), float(m + 1)) + 0.5); }
#else
bool bitOn(int v, int b){ return (v & b) != 0; }
int lowBits(int v, int m){ return v & m; }
#endif
float hash11(float p){ p = fract(p*0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz)*p3.zy); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f*f*(3.0 - 2.0*f);
  return textureLod(uNoise, (i + f + 0.5)/256.0, 0.0).r;
}
float fbm(vec2 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++){ s += a*vnoise(p); p = p*2.03 + vec2(17.1, 9.7); a *= 0.5; }
  return s/0.9375;
}
`;

  // ---------------------------------------------------------------- fragment-only library
  SH.fragLib = `
#ifdef GL1
uniform sampler2D uShadowMap;
#else
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp sampler2DShadow;
#else
precision mediump sampler2DShadow;
#endif
uniform sampler2DShadow uShadowMap;
#endif
uniform mat4 uShadowMat;
uniform float uShadowTexel;
uniform float uShadowOn;
uniform float uCityGlow;
uniform float uEnvScale;
uniform sampler2D uData;
uniform sampler2D uSkyLUT;
uniform vec4 uOverlayCfg; // x = overlay mode, y = grid on, z = blink phase

vec2 diskAt(int i, int n){
  float t = (float(i) + 0.5)/float(n);
  float a = float(i)*2.39996323;
  return vec2(cos(a), sin(a))*sqrt(t);
}
float unpackD(vec4 c){ return dot(c, vec4(1.0, 1.0/255.0, 1.0/65025.0, 1.0/16581375.0)); }
vec4 packD(float v){
  vec4 e = fract(vec4(1.0, 255.0, 65025.0, 16581375.0)*v);
  return e - e.yzww*vec4(1.0/255.0, 1.0/255.0, 1.0/255.0, 0.0);
}

#ifndef SHADOW_TAPS
#define SHADOW_TAPS 8
#endif

float shadowAt(vec3 wp, vec3 n){
  if (uShadowOn < 0.5) return 1.0;
  float ndl = dot(n, uLightDir);
  vec3 p = wp + n*(0.05 + 0.08*(1.0 - abs(ndl)));
  vec4 s = uShadowMat*vec4(p, 1.0);
  vec3 c = s.xyz/s.w*0.5 + 0.5;
  if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float ang = hash12(gl_FragCoord.xy + fract(uTime)*37.0)*6.2831853;
  float ca = cos(ang), sa = sin(ang);
  mat2 rot = mat2(ca, sa, -sa, ca);
  float sum = 0.0;
  for (int i = 0; i < SHADOW_TAPS; i++){
    vec2 o = rot*diskAt(i, SHADOW_TAPS)*uShadowTexel*2.2;
#ifdef GL1
    sum += step(c.z - 0.0012, unpackD(texture(uShadowMap, c.xy + o)));
#else
    sum += texture(uShadowMap, vec3(c.xy + o, c.z - 0.0006));
#endif
  }
  return sum/float(SHADOW_TAPS);
}

float cloudShadow(vec3 p){
#ifdef LITE
  return 1.0;
#endif
  vec2 q = (p.xz + uLightDir.xz/max(uLightDir.y, 0.15)*60.0)*0.012 + uTime*vec2(0.012, 0.004)*1.2*6.0;
  float n = fbm(q*1.0);
  return mix(1.0, 0.55, smoothstep(0.5 - 0.3*uCloud, 0.78 - 0.2*uCloud, n)*(1.0 - uNight));
}

// physically based sky from the per-frame look-up texture (see skyLutFS), plus night sky and city glow
vec2 skyLutUV(vec3 d){
  float e = asin(clamp(d.y, -1.0, 1.0));
  float v = 0.5 + 0.5*sign(e)*sqrt(abs(e)/1.5707963);
  return vec2(atan(d.z, d.x)/6.2831853 + 0.5, v);
}
vec3 skyBase(vec3 d){
  vec3 q = d;
  if (q.y < 0.0) q = normalize(vec3(q.x, 0.0, q.z) + vec3(0.0, 0.01, 0.0));
  vec4 t = texture(uSkyLUT, skyLutUV(q));
  vec3 c = t.rgb*t.rgb*16.0;
  float y = max(d.y, 0.0);
  float hz = pow(1.0 - y, 5.0);
  c += mix(vec3(0.0035, 0.006, 0.016), vec3(0.014, 0.02, 0.042), hz)*uNight;
  c += vec3(1.0, 0.45, 0.18)*uCityGlow*uNight*pow(1.0 - y, 10.0)*0.5;
  if (d.y < 0.0) c *= mix(1.0, 0.45, smoothstep(0.0, -0.3, d.y));
  return c;
}

vec3 skyFull(vec3 d){
  vec3 c = skyBase(d);
  float sh = uSunDir.y;
  float day = smoothstep(-0.12, 0.3, sh);
  float cs = dot(d, uSunDir);
  c += vec3(1.0, 0.92, 0.75)*smoothstep(0.99955, 0.99985, cs)*70.0*step(-0.04, sh);
  float cm = dot(d, uMoonDir);
  float moonDisk = smoothstep(0.99935, 0.99962, cm);
  vec2 mq = (d.xz - uMoonDir.xz)*900.0;
  float crater = 0.75 + 0.25*vnoise(mq*0.7 + 3.0);
  c += vec3(0.78, 0.86, 1.0)*moonDisk*crater*3.5*uNight;
  c += vec3(0.25, 0.35, 0.6)*pow(max(cm, 0.0), 40.0)*0.25*uNight;
  if (d.y > 0.0){
    vec3 sd = d*280.0;
    vec3 cell = floor(sd);
    float h = hash12(cell.xy + cell.z*17.13);
    float st = step(0.9965, h)*smoothstep(0.45, 0.0, length(fract(sd) - 0.5));
    float tw = 0.65 + 0.35*sin(uTime*2.5 + h*90.0);
    c += mix(vec3(1.0, 0.85, 0.7), vec3(0.7, 0.85, 1.0), fract(h*31.0))*st*tw*uNight*4.0*smoothstep(0.0, 0.25, d.y);
    // milky band
    float band = exp(-pow(dot(d, normalize(vec3(0.3, 0.5, 0.8)))*3.0, 2.0));
    c += vec3(0.08, 0.09, 0.14)*band*fbm(d.xz*6.0/(d.y + 0.3))*uNight*0.6;
    // aurora curtains on winter nights
    if (uSnow > 0.01 && uNight > 0.05){
      vec2 ap = d.xz/(d.y + 0.25);
      float f = ap.x*0.55 + ap.y*0.25 + sin(ap.y*1.1 + uTime*0.03)*0.7 + (vnoise(ap*0.8 + uTime*0.015) - 0.5)*1.6;
      float rib = exp(-pow((f - 0.9)*2.2, 2.0)) + 0.6*exp(-pow((f + 0.6)*3.0, 2.0));
      float rays = 0.55 + 0.45*vnoise(vec2(f*26.0, uTime*0.25));
      float hgt = smoothstep(0.04, 0.22, d.y)*(1.0 - smoothstep(0.45, 0.85, d.y));
      vec3 ac = mix(vec3(0.1, 1.0, 0.45), vec3(0.55, 0.2, 0.95), smoothstep(0.2, 0.6, d.y));
      c += ac*rib*rays*hgt*uNight*uSnow*0.55;
    }
  }
  if (d.y > 0.0){
    vec2 cp = d.xz/(d.y + 0.12)*1.6 + uTime*vec2(0.010, 0.004);
    float n = fbm(cp*1.3);
    float n2 = fbm(cp*3.1 + 7.0);
    float cov = smoothstep(0.46 - 0.42*uCloud, 0.82 - 0.3*uCloud, n*0.8 + n2*0.25);
    float dens = cov*smoothstep(0.0, 0.18, d.y);
    vec3 sunTint = mix(vec3(1.0, 0.55, 0.3), vec3(1.0), smoothstep(0.0, 0.4, sh));
    float lit = 0.55 + 0.45*smoothstep(0.3, 0.9, n2);
    vec3 cl = skyBase(vec3(0.0, 1.0, 0.0))*1.4 + uLightColor*0.22*lit*sunTint*(day + 0.05);
    cl = mix(cl, vec3(0.03, 0.035, 0.05) + vec3(0.25, 0.12, 0.05)*uCityGlow*0.6, uNight*0.85);
    c = mix(c, cl, dens*0.92);
    // overcast: a flat grey lid, lit from inside by lightning
    vec3 grey = skyBase(vec3(0.0, 1.0, 0.0))*0.9 + vec3(0.12)*day*(1.0 - uNight) + vec3(0.01)*uNight;
    c = mix(c, grey*(0.75 + 0.25*n), uCloud*uCloud*0.75*smoothstep(-0.02, 0.1, d.y));
    c += vec3(0.75, 0.8, 1.0)*uFlash*3.0*(0.5 + n)*smoothstep(0.0, 0.2, d.y);
  }
  return c;
}

// seasonal snow cover on up-facing surfaces, broken up by drifts
#define SNOWC vec3(0.86, 0.90, 0.96)
float snowCover(vec3 N, vec3 wp){
  if (uSnow < 0.01) return 0.0;
  float n = vnoise(wp.xz*2.7)*0.6 + vnoise(wp.xz*9.0)*0.4;
  return uSnow*smoothstep(0.42, 0.78, N.y + (n - 0.5)*0.4);
}
vec3 applyFog(vec3 col, vec3 p){
  vec3 v = p - uCamPos;
  float dist = length(v);
  float hf = exp(-max(p.y - uWaterY, 0.0)*0.035);
  float f = 1.0 - exp(-dist*uFogDensity*hf);
  vec3 fc = skyBase(normalize(vec3(v.x, max(v.y*0.2, 0.01)*0.5 + 0.02, v.z)));
  return mix(col, fc, clamp(f, 0.0, 1.0));
}

float D_GGX(float NoH, float a){ float a2 = a*a; float d = NoH*NoH*(a2 - 1.0) + 1.0; return a2/(PI*d*d + 1e-6); }
float V_Smith(float NoV, float NoL, float a){ float k = a*0.5; return 0.25/((NoV*(1.0 - k) + k)*(NoL*(1.0 - k) + k)); }
vec3 F_Schlick(vec3 f0, float VoH){ return f0 + (1.0 - f0)*pow(1.0 - VoH, 5.0); }
vec2 envBRDF(float r, float NoV){
  const vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022);
  const vec4 c1 = vec4(1.0, 0.0425, 1.04, -0.04);
  vec4 r4 = r*c0 + c1;
  float a004 = min(r4.x*r4.x, exp2(-9.28*NoV))*r4.x + r4.y;
  return vec2(-1.04, 1.04)*a004 + r4.zw;
}

vec3 shadeDirect(vec3 N, vec3 V, vec3 L, vec3 alb, float rough, float metal, vec3 lc){
  vec3 H = normalize(V + L);
  float NoL = max(dot(N, L), 0.0);
  if (NoL <= 0.0) return vec3(0.0);
  float NoV = max(dot(N, V), 1e-3), NoH = max(dot(N, H), 0.0), VoH = max(dot(V, H), 0.0);
  float a = max(rough*rough, 0.003);
  vec3 f0 = mix(vec3(0.04), alb, metal);
  vec3 F = F_Schlick(f0, VoH);
  vec3 spec = D_GGX(NoH, a)*V_Smith(NoV, NoL, a)*F;
  vec3 diff = (1.0 - F)*(1.0 - metal)*alb/PI;
  return (diff + spec)*lc*NoL;
}

vec3 shadeAmbient(vec3 N, vec3 V, vec3 alb, float rough, float metal){
  float NoV = max(dot(N, V), 1e-3);
  vec3 f0 = mix(vec3(0.04), alb, metal);
  vec3 irr = mix(uAmbGround, uAmbSky, N.y*0.5 + 0.5);
  vec3 R = reflect(-V, N);
#ifdef LITE
  vec3 env = mix(uAmbSky*1.5, uAmbSky*2.2 + uLightColor*0.05, clamp(R.y, 0.0, 1.0))*uEnvScale;
#else
  vec3 env = skyBase(normalize(vec3(R.x, abs(R.y) + 0.02, R.z)))*uEnvScale;
#endif
  env = mix(env, irr, rough*rough);
  if (R.y < 0.0) env = mix(env, uAmbGround*1.2, 0.7);
  vec2 ab = envBRDF(rough, NoV);
  return (1.0 - metal)*alb*irr + env*(f0*ab.x + ab.y);
}

ivec4 tileAt(ivec2 t){
  int n = int(uMapN);
  if (t.x < 0 || t.y < 0 || t.x >= n || t.y >= n) return ivec4(8, 0, 0, 0);
#ifdef GL1
  return ivec4(texture(uData, (vec2(t) + 0.5)/uMapN)*255.0 + 0.5);
#else
  return ivec4(texelFetch(uData, t, 0)*255.0 + 0.5);
#endif
}
vec2 tileCoord(vec3 p){ return p.xz/TILE + uMapN*0.5; }

// warm street lamps on alternate road tiles (diffuse irradiance)
// a stadium's four masts light the pitch and the stands like one big cool-white lamp hung over the middle
vec3 floodLight(vec3 p, vec3 N, vec4 f){
  if (f.w <= 0.0) return vec3(0.0);
  vec2 d = p.xz - f.xy;
  float r = length(d);
  if (r > f.z) return vec3(0.0);
  vec3 L = normalize(vec3(-d.x, 4.2 - p.y, -d.y));
  float reach = 1.0 - smoothstep(f.z*0.7, f.z, r);
  return vec3(0.92, 0.95, 1.0)*reach*(0.25 + 0.75*max(dot(N, L), 0.0))*f.w*1.1;
}
vec3 streetLight(vec3 p, vec3 N){
  if (uNight < 0.02) return vec3(0.0);
  vec2 tp = tileCoord(p);
  ivec2 b = ivec2(floor(tp - 0.5));
  vec3 sum = vec3(0.0);
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++){
    ivec2 t = b + ivec2(i, j);
    if (bitOn(t.x + t.y, 1)) continue;
    ivec4 d = tileAt(t);
    if (!bitOn(d.r, 4)) continue;
    vec3 lp = vec3((float(t.x) + 0.5 - uMapN*0.5)*TILE, 2.3, (float(t.y) + 0.5 - uMapN*0.5)*TILE);
    vec3 L = lp - p;
    float dd = dot(L, L);
    float d1 = sqrt(dd);
    float att = smoothstep(5.2, 1.0, d1)/(1.0 + dd*0.25);
    sum += vec3(1.0, 0.68, 0.36)*att*max(dot(N, L/d1), 0.0)*5.5;
  }
  sum += floodLight(p, N, uFlood0) + floodLight(p, N, uFlood1) + floodLight(p, N, uFlood2) + floodLight(p, N, uFlood3);
  return sum*uNight;
}

vec3 heat(float t){
  t = clamp(t, 0.0, 1.0);
  return mix(mix(vec3(0.1, 0.45, 1.0), vec3(0.15, 0.95, 0.45), smoothstep(0.0, 0.5, t)), vec3(1.0, 0.25, 0.1), smoothstep(0.5, 1.0, t));
}

// overlay + cursor tint for ground-level things; returns rgb tint + alpha
vec4 overlayTint(ivec4 d, vec2 f){
  vec4 o = vec4(0.0);
  int mode = int(uOverlayCfg.x + 0.5);
  if (mode > 0 && !bitOn(d.r, 8)){
    float v = float(d.g)/255.0;
    if (mode == 1 || mode == 2){
      // strong red: a building that lacks it (what the jump button counts); colour: supplied;
      // faint red: an empty zoned tile the lines or pipes don't reach yet
      bool lack = bitOn(d.b, mode == 1 ? 64 : 32);
      bool has = bitOn(d.b, mode == 1 ? 1 : 2);
      bool zoned = !bitOn(d.b, 4) && !bitOn(d.r, 64) && lowBits(d.r, 3) != 0;
      if (lack) o = vec4(1.0, 0.12, 0.08, 0.6);
      else if (has) o = vec4(mode == 1 ? vec3(1.0, 0.85, 0.15) : vec3(0.2, 0.7, 1.0), 0.45);
      else if (zoned) o = vec4(1.0, 0.3, 0.2, 0.22);
    } else {
      o = vec4(heat(v), 0.5);
    }
  }
  int a = d.a;
  if (a > 0){
    float edge = max(abs(f.x - 0.5), abs(f.y - 0.5));
    vec3 cc = a == 1 ? vec3(0.35, 1.0, 0.55) : (a == 2 ? vec3(1.0, 0.2, 0.15) : vec3(1.0, 0.92, 0.6));
    float pulse = 0.75 + 0.25*sin(uTime*6.0);
    o.rgb = mix(o.rgb, cc, 0.85);
    o.a = max(o.a, (0.32 + 0.5*smoothstep(0.38, 0.5, edge))*pulse);
  }
  return o;
}
`;

  // ---------------------------------------------------------------- instanced objects (buildings, trees, cars, props)
  SH.objectVS = `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_uv;
in vec4 i_posRot; in vec4 i_scale; in vec4 i_color; in vec4 i_param;
out vec3 vWorld; out vec3 vNormal; out vec3 vLocal; out vec3 vObjN; out vec3 vUV;
out vec4 vColor; out vec4 vParam; out float vStyle; out vec3 vScale; out float vRot;
void main(){
  vec3 lp = a_pos*i_scale.xyz;
  vec3 nr = a_nrm;
  int kind = int(i_param.w + 0.5);
  if (kind == 19){
    // observation wheel turns about its axle; cabins only move their hanging point and stay level
    float ang = uTime*i_param.y + i_param.x*6.0;
    float ca = cos(ang), sa = sin(ang);
    if (a_uv.z > 4.5){
      vec2 c0 = a_uv.xy*i_scale.xy;
      lp.xy += vec2(ca*c0.x - sa*c0.y, sa*c0.x + ca*c0.y) - c0;
    } else {
      lp.xy = vec2(ca*lp.x - sa*lp.y, sa*lp.x + ca*lp.y);
      nr.xy = vec2(ca*nr.x - sa*nr.y, sa*nr.x + ca*nr.y);
    }
  }
  if (kind == 20){
    // tornado: the funnel spins and its column snakes
    float tw = uTime*6.0 - a_pos.y*5.0;
    float ct = cos(tw), st = sin(tw);
    lp.xz = vec2(ct*lp.x - st*lp.z, st*lp.x + ct*lp.z);
    nr.xz = vec2(ct*nr.x - st*nr.z, st*nr.x + ct*nr.z);
    lp.x += sin(uTime*0.9 + a_pos.y*2.4)*a_pos.y*i_scale.x*0.35;
    lp.z += cos(uTime*0.7 + a_pos.y*1.9)*a_pos.y*i_scale.x*0.25;
  }
  if (kind == 21){
    // aircraft pitch about the main gear, nose up for positive angles
    float pa = i_param.y, cp = cos(pa), sp = sin(pa);
    lp.yz = vec2(cp*lp.y + sp*lp.z, -sp*lp.y + cp*lp.z);
    nr.yz = vec2(cp*nr.y + sp*nr.z, -sp*nr.y + cp*nr.z);
  }
  if (kind == 3 && a_uv.z < 0.5){
    float h = max(a_pos.y - 0.3, 0.0);
    float w = sin(uTime*1.7 + i_param.x*40.0 + i_posRot.x*0.3)*0.5 + sin(uTime*2.9 + i_posRot.z*0.4)*0.25;
    lp.xz += vec2(w, w*0.6)*h*0.06*uWind*i_scale.y;
  }
  if (kind == 11) lp *= 1.0 - step(0.5, uSnow);
  if (kind == 3 && i_param.z > 1.5) lp *= 1.0 - step(0.5, uSnow);   // palms leave for the winter
  if (kind == 17){
    // walk cycle: legs swing about the hips, arms about the shoulders, body bobs
    int pm = int(a_uv.z + 0.5);
    float ph = uTime*i_param.y + i_param.x*40.0;
    float sw = sin(ph)*0.55*i_param.z;
    float ang = 0.0, py = 0.0;
    if (pm == 1 || pm == 7 && a_pos.x < 0.0){ ang = sw; py = 0.145; }
    else if (pm == 2 || pm == 7){ ang = -sw; py = 0.145; }
    else if (pm == 3){ ang = -sw*0.8; py = 0.25; }
    else if (pm == 4){ ang = sw*0.8; py = 0.25; }
    if (ang != 0.0){
      float cy = cos(ang), sy = sin(ang);
      vec2 q = vec2(lp.y - py*i_scale.y, lp.z);
      lp.y = py*i_scale.y + q.x*cy - q.y*sy; lp.z = q.x*sy + q.y*cy;
    }
    lp.y += abs(cos(ph))*0.006*i_param.z*i_scale.y;
    // women and men: shoulders, long hair, skirts
    bool fem = fract(i_param.x*5.3) < 0.5;
    bool skirt = fem && fract(i_param.x*11.1) < 0.45;
    if (pm == 0 || pm == 3 || pm == 4) lp.x *= fem ? 0.86 : 1.07;
    if ((pm == 8 && !fem) || (pm == 9 && !skirt) || (pm >= 10 && i_color.a < 0.5)) lp = vec3(0.0);
  }
  float rotY = i_posRot.w;
  if (kind == 13 && i_param.y > 0.0) rotY += sin(uTime*i_param.y + i_param.x*6.0)*1.3;
  float c = cos(rotY), s = sin(rotY);
  vec2 rxz = vec2(c*lp.x + s*lp.z, -s*lp.x + c*lp.z);
  vec3 wp = vec3(rxz.x, lp.y, rxz.y) + i_posRot.xyz;
  vec3 n = normalize(nr/max(i_scale.xyz, vec3(1e-3)));
  vec2 nxz = vec2(c*n.x + s*n.z, -s*n.x + c*n.z);
  vNormal = vec3(nxz.x, n.y, nxz.y);
  vWorld = wp; vLocal = lp; vObjN = a_nrm; vUV = a_uv;
  vColor = i_color; vParam = i_param; vStyle = i_scale.w; vScale = i_scale.xyz; vRot = rotY;
  gl_Position = uViewProj*vec4(wp, 1.0);
}
`;

  SH.objectFS = `
in vec3 vWorld; in vec3 vNormal; in vec3 vLocal; in vec3 vObjN; in vec3 vUV;
in vec4 vColor; in vec4 vParam; in float vStyle; in vec3 vScale; in float vRot;
#ifdef SHADOW
#ifdef GL1
void main(){ gl_FragColor = packD(gl_FragCoord.z); }
#else
void main(){}
#endif
#else
layout(location = 0) out vec4 oDirect;
layout(location = 1) out vec4 oAmbient;
uniform float uRefl;
uniform float uClipY;

float boxMask(vec2 p, vec2 lo, vec2 hi, vec2 aa){
  vec2 a = smoothstep(lo - aa, lo + aa, p);
  vec2 b = 1.0 - smoothstep(hi - aa, hi + aa, p);
  return a.x*a.y*b.x*b.y;
}

// interior mapping: trace the view ray into a box room behind the window
vec4 room(vec2 q, vec3 r, float rw, float rh, float h){
  float D = rh*1.4 + 0.12;
  vec3 p0 = vec3(q.x*rw, q.y*rh, 0.0);
  r.z = max(r.z, 0.03);
  float tx = r.x > 0.0 ? (rw - p0.x)/max(r.x, 1e-4) : p0.x/max(-r.x, 1e-4);
  float ty = r.y > 0.0 ? (rh - p0.y)/max(r.y, 1e-4) : p0.y/max(-r.y, 1e-4);
  float tz = D/r.z;
  float t = min(min(tx, ty), tz);
  vec3 hp = p0 + r*t;
  vec3 wallC = mix(vec3(0.80, 0.74, 0.64), vec3(0.62, 0.68, 0.76), fract(h*7.13));
  vec3 c;
  if (t == tz){
    c = wallC;
    float fx = hp.x/rw;
    if (hp.y < rh*0.34 && abs(fx - fract(h*3.7)*0.5 - 0.25) < 0.2) c = mix(vec3(0.28, 0.2, 0.15), vec3(0.32, 0.34, 0.42), fract(h*11.0));
    else if (hp.y > rh*0.48 && hp.y < rh*0.74 && abs(fx - 0.62) < 0.1) c = mix(vec3(0.62, 0.32, 0.2), vec3(0.22, 0.42, 0.62), fract(h*5.3));
  } else if (t == tx){
    c = wallC*0.8;
    if (hp.y < rh*0.7 && hp.z > D*0.55 && fract(h*13.0) > 0.5) c = vec3(0.3, 0.22, 0.14);
  } else if (r.y < 0.0){
    vec3 fl = mix(vec3(0.36, 0.23, 0.13), vec3(0.47, 0.44, 0.40), step(0.6, fract(h*3.1)));
    c = fl*(0.86 + 0.14*(0.5 + 0.5*sin(hp.x*44.0))*0.5 + 0.07);
  } else {
    c = vec3(0.88, 0.87, 0.84);
  }
  return vec4(c*(1.0 - 0.5*hp.z/D), hp.y/rh);
}

void main(){
  if (uRefl > 0.5 && vWorld.y < uClipY) discard;
  int kind = int(vParam.w + 0.5);
  int mat = int(vUV.z + 0.5);
  int style = int(vStyle + 0.5);
  float seed = vParam.x;
  vec3 N = normalize(vNormal);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorld);
  vec3 alb = vColor.rgb;
  float rough = 0.75, metal = 0.0, occ = 1.0, trans = 0.0, coat = 0.0;
  vec3 emis = vec3(0.0);
  float nightW = smoothstep(0.15, 0.75, uNight);

  if (kind == 1){
    // ---------------- building facade / roof
    // the seed arrives through an interpolated varying, which can differ by a hair from pixel to pixel;
    // hashed per window that hair flips windows on and off in single pixels, so snap it first
    seed = floor(seed*8.0 + 0.5)*0.125;
    if (mat == 1 || abs(vObjN.y) > 0.5){
      vec2 rp = vLocal.xz;
      float n = vnoise(rp*7.0 + seed*50.0);
      alb = mix(vec3(0.30, 0.31, 0.32), vColor.rgb*0.6, 0.35)*(0.82 + 0.3*n);
      float edgeD = min(vScale.x*0.5 - abs(rp.x), vScale.z*0.5 - abs(rp.y));
      float par = 1.0 - smoothstep(0.04, 0.07, edgeD);
      alb = mix(alb, vColor.rgb*0.9, par*0.8);
      rough = 0.92;
      // roof tiles of houses (style 5 uses gable mesh, mat 3 handled below)
    } else {
      float u = abs(vObjN.x) > 0.5 ? vLocal.z*sign(vObjN.x) : -vLocal.x*sign(vObjN.z);
      float faceW = abs(vObjN.x) > 0.5 ? vScale.z : vScale.x;
      float y = vLocal.y;
      float floorH = style == 5 ? 0.42 : (style == 3 ? 0.55 : (style == 2 ? 0.30 : 0.33));
      float fy = y/floorH;
      float flo = floor(fy);
      float faceId = floor(vObjN.x*1.5 + vObjN.z*2.5 + 3.0);
      vec2 aa = vec2(fwidth(u), fwidth(fy))*1.2 + 1e-4;
      float winMask = 0.0, frame = 0.0;
      float cr = cos(vRot), sr = sin(vRot);
      vec3 tl = abs(vObjN.x) > 0.5 ? vec3(0.0, 0.0, sign(vObjN.x)) : vec3(-sign(vObjN.z), 0.0, 0.0);
      vec3 Tw = vec3(cr*tl.x + sr*tl.z, 0.0, -sr*tl.x + cr*tl.z);
      vec3 UP = vec3(0.0, 1.0, 0.0);
      vec2 wlo = vec2(0.0), whi = vec2(1.0);
      float cw = 0.5;
#ifndef LITE
      // floor slab ledges catch the light
      float ledge = 1.0 - smoothstep(0.0, 0.06, fract(fy));
      if (style != 3) N = normalize(N + UP*ledge*0.9);
#endif
      vec2 cell; vec2 cid;
      float baseRough = 0.85;
      float wallN = vnoise(vec2(u, y)*9.0 + seed*31.0);
      if (style == 0 || style == 5 || style == 4){
        float ww = style == 4 ? 0.42 : 0.48;
        float cu = (u + faceW*0.5)/ww;
        cell = vec2(fract(cu), fract(fy)); cid = vec2(floor(cu), flo);
        aa = vec2(fwidth(cu), fwidth(fy))*1.2 + 1e-4;
        vec2 lo = style == 4 ? vec2(0.28, 0.18) : vec2(0.24, 0.30);
        vec2 hi = style == 4 ? vec2(0.72, 0.86) : vec2(0.76, 0.82);
        winMask = boxMask(cell, lo, hi, aa);
        frame = boxMask(cell, lo - 0.05, hi + 0.05, aa) - winMask;
        wlo = lo; whi = hi; cw = ww;
#ifndef LITE
        // recessed windows: jambs, lintel and sill with their own normals
        float jl = boxMask(cell, lo, vec2(lo.x + 0.06, hi.y), aa);
        float jr = boxMask(cell, vec2(hi.x - 0.06, lo.y), hi, aa);
        float lin = boxMask(cell, vec2(lo.x, hi.y - 0.07), hi, aa);
        float sill = boxMask(cell, vec2(lo.x - 0.05, lo.y - 0.07), vec2(hi.x + 0.05, lo.y), aa);
        float reveal = max(max(jl, jr), lin);
        winMask *= 1.0 - reveal;
        // a light window frame: centre mullion and a transom near the top, as real casements have
        float mx0 = (lo.x + hi.x)*0.5, ty0 = lo.y + (hi.y - lo.y)*0.7;
        float mullion = (1.0 - smoothstep(0.012, 0.012 + aa.x*1.5, abs(cell.x - mx0)))*step(lo.y, cell.y)*step(cell.y, hi.y);
        float transom = (1.0 - smoothstep(0.012, 0.012 + aa.y*1.5, abs(cell.y - ty0)))*step(lo.x, cell.x)*step(cell.x, hi.x);
        float wframe = max(mullion, transom)*winMask;
        winMask *= 1.0 - wframe;
        alb = mix(alb, style == 4 ? vec3(0.92, 0.9, 0.86) : vec3(0.82, 0.83, 0.84), wframe);
        N = normalize(N + Tw*(jl - jr)*1.3 - UP*lin*1.3 + UP*sill*1.7);
        alb = mix(alb, alb*0.82, reveal);
        alb = mix(alb, vec3(0.76, 0.74, 0.70), sill*0.65);
        wlo = lo + vec2(0.06, 0.0); whi = hi - vec2(0.06, 0.07);
#endif
        if (style == 4){ // brick
          vec2 bp = vec2(u*9.0 + floor(y*18.0)*0.5, y*18.0);
          float mortar = max(smoothstep(0.88, 0.95, fract(bp.x)), smoothstep(0.85, 0.95, fract(bp.y)));
          alb *= mix(0.85 + 0.3*hash12(floor(bp) + seed), 1.35, mortar);
        }
        alb *= 0.9 + 0.2*wallN;
        if (style == 0){
          // precast concrete panels: a seam every two bays and each panel a shade apart
          float pu = (u + faceW*0.5)/(ww*2.0);
          float seam = 1.0 - smoothstep(0.0, aa.x*0.6 + 0.004, abs(fract(pu) - 0.5) - 0.495);
          alb *= (1.0 - 0.22*seam)*(0.95 + 0.1*hash12(vec2(floor(pu), flo) + seed*7.0));
        }
        // floor slab lines
        alb *= 1.0 - 0.18*(1.0 - smoothstep(0.0, 0.05, fract(fy)));
        if (style == 5 && flo < 0.5 && abs(u) < 0.13 && cell.y < 0.85){ // door
          winMask = 0.0; alb = vColor.rgb*0.35 + vec3(0.12, 0.07, 0.04);
        }
      } else if (style == 1){
        float cu = u/0.24;
        cell = vec2(fract(cu), fract(fy)); cid = vec2(floor(cu), flo);
        aa = vec2(fwidth(cu), fwidth(fy))*1.2 + 1e-4;
        float band = boxMask(vec2(0.5, cell.y), vec2(0.0, 0.26), vec2(1.0, 0.88), aa);
        float mull = smoothstep(0.0, aa.x*2.0 + 0.01, abs(cell.x - 0.5) - 0.45);
        winMask = band*(1.0 - mull);
        alb *= 0.9 + 0.15*wallN;
        wlo = vec2(0.0, 0.26); whi = vec2(1.0, 0.88); cw = 0.24;
#ifndef LITE
        float bsill = boxMask(vec2(0.5, cell.y), vec2(0.0, 0.2), vec2(1.0, 0.26), aa);
        N = normalize(N + UP*bsill*1.5);
#endif
      } else if (style == 2){
        float cu = u/0.2;
        cell = vec2(fract(cu), fract(fy)); cid = vec2(floor(cu), flo);
        aa = vec2(fwidth(cu), fwidth(fy))*1.2 + 1e-4;
        float mx = 1.0 - smoothstep(0.0, aa.x*2.0 + 0.01, abs(cell.x - 0.5) - 0.46);
        float my = 1.0 - smoothstep(0.0, 0.03, abs(cell.y - 0.5) - 0.42);
        winMask = mx*my;
        frame = 1.0 - winMask;
        wlo = vec2(0.04, 0.08); whi = vec2(0.96, 0.92); cw = 0.2;
#ifndef LITE
        // vertical fins between curtain-wall panes
        float fin = 1.0 - smoothstep(0.0, aa.x*2.0 + 0.01, abs(cell.x) - 0.03) + (1.0 - smoothstep(0.0, aa.x*2.0 + 0.01, abs(1.0 - cell.x) - 0.03));
        N = normalize(N + Tw*(cell.x < 0.5 ? 1.0 : -1.0)*clamp(fin, 0.0, 1.0)*0.9);
        float ph = hash12(cid + seed*13.0);
        N = normalize(N + (Tw*(ph - 0.5) + UP*(fract(ph*37.0) - 0.5)*0.6)*0.07*winMask);
#endif
      } else { // industrial
        float rib = 0.5 + 0.5*sin(u*60.0);
        alb *= 0.88 + 0.12*rib;
        N = normalize(N + (abs(vObjN.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0))*cos(u*60.0)*0.08);
        float cu = u/0.6;
        cell = vec2(fract(cu), fract(fy)); cid = vec2(floor(cu), flo);
        aa = vec2(fwidth(cu), fwidth(fy))*1.2 + 1e-4;
        float top = vScale.y - 0.35;
        winMask = boxMask(vec2(cell.x, y), vec2(0.1, top), vec2(0.9, top + 0.2), vec2(aa.x, 0.01));
        // roller doors on the ground floor
        if (y < 0.42 && fract((u + 0.3)/1.1) < 0.45){ alb = mix(alb, vec3(0.55, 0.5, 0.35), 0.6); alb *= 0.75 + 0.25*step(0.5, fract(y*30.0)); }
        rough = 0.6; metal = 0.35;
      }
      // ground floor: shopfront with sign band for commercial styles
      bool shop = (style == 1 || style == 2) && vParam.y > 0.5 && y < floorH*1.0;
      float h = hash12(cid*vec2(1.0, 1.31) + faceId*13.7 + seed*97.0);
      float litProb = vParam.z*mix(0.04, 0.5, nightW)*(0.65 + 0.35*sin(uTime*0.05 + seed*6.0));
      float lit = step(h, litProb);
      vec3 warm = mix(vec3(1.0, 0.70, 0.40), vec3(1.0, 0.85, 0.62), hash11(h*91.0));
      vec3 cool = vec3(0.62, 0.82, 1.0);
      vec3 lampC = mix(warm, cool, step(0.82, fract(h*53.0)));
      if (shop){
        float sband = smoothstep(0.80, 0.83, fy) - smoothstep(0.96, 0.99, fy);
        vec3 sc = 0.5 + 0.5*cos(6.2831*(hash11(seed*13.0 + faceId) + vec3(0.0, 0.33, 0.67)));
        winMask = boxMask(vec2(0.5, fy), vec2(0.0, 0.05), vec2(1.0, 0.78), aa);
        wlo = vec2(0.0, 0.05); whi = vec2(1.0, 0.78);
        emis += sc*sband*(0.25 + 4.0*nightW);
        alb = mix(alb, sc*0.6, sband);
        lit = 1.0; lampC = vec3(1.0, 0.86, 0.66);
      }
      vec3 glass = vec3(0.035, 0.05, 0.065) + vColor.rgb*0.04;
      if (style == 2) glass = mix(vec3(0.03, 0.06, 0.08), vColor.rgb*0.25, 0.5);
      float inner = vnoise(cell*vec2(3.0, 2.0) + h*40.0);
      alb = mix(alb, glass*(0.8 + 0.4*inner), winMask);
      alb = mix(alb, alb*0.6, frame*0.6);
      rough = mix(rough, 0.06, winMask);
      metal = mix(metal, 0.0, winMask);
      float glow = lit*(0.55 + 0.9*hash11(h*7.7))*(shop ? 2.4 : 1.0);
#ifdef LITE
      float curtain = 0.6 + 0.4*smoothstep(0.3, 0.7, vnoise(vec2(cell.x*4.0, h*20.0)));
      emis += lampC*winMask*glow*curtain*mix(0.15, 2.6, nightW);
#else
      // derivatives taken here, outside the per-pixel branch below (inside it they are undefined and speckle)
      float cellFw = fwidth(shop ? fy : cell.y);
      if (style == 3 || winMask < 0.002){
        emis += lampC*winMask*glow*mix(0.15, 2.6, nightW);
      } else {
        vec3 Vl = vec3(cr*V.x - sr*V.z, V.y, sr*V.x + cr*V.z);
        vec3 rdir = normalize(vec3(dot(-Vl, tl), -Vl.y, dot(Vl, vObjN)));
        vec2 cc = vec2(cell.x, shop ? fy : cell.y);
        vec2 q = clamp((cc - wlo)/max(whi - wlo, vec2(0.01)), 0.0, 1.0);
        float rw = (whi.x - wlo.x)*cw, rh = (whi.y - wlo.y)*floorH;
        vec4 rm = room(q, rdir, max(rw, 0.05), max(rh, 0.05), h);
        float blind = step(1.0 - fract(h*17.3)*0.75, q.y)*step(0.4, fract(h*29.0));
        // blind slats: a soft stripe that fades to an even shade once the slats are smaller than a pixel
        float sf = q.y*rh*45.0, sfw = cellFw/max(whi.y - wlo.y, 0.01)*rh*45.0;
        float slat = mix(0.5 + 0.5*sin(6.2831*sf), 0.5, clamp(sfw*1.6, 0.0, 1.0));
        vec3 roomC = mix(rm.rgb, vec3(0.84, 0.82, 0.76)*(0.88 + 0.12*slat), blind);
        vec3 dayL = uAmbSky*0.5 + uLightColor*0.045 + lampC*glow*0.12;
        vec3 nightL = lit > 0.5 ? lampC*glow*(0.9 + 0.9*rm.a)*1.25 : vec3(0.003) + uAmbSky*0.15;
        float fres = 0.04 + 0.96*pow(1.0 - max(dot(N, V), 0.0), 5.0);
        emis += roomC*mix(dayL, nightL, nightW)*winMask*(1.0 - fres);
      }
#endif
      occ = mix(0.55, 1.0, smoothstep(0.0, 0.9, y));
#ifndef LITE
      float wall = 1.0 - winMask;
      alb *= mix(1.0, 0.93 + 0.12*hash12(vec2(flo, faceId + seed*17.0)), wall*step(float(style), 1.5)*0.6 + wall*0.4);
      alb *= mix(1.0, mix(0.78, 1.0, smoothstep(0.0, 0.45, y)), wall);
      float streak = smoothstep(0.55, 0.95, vnoise(vec2(u*22.0, y*1.5 + seed*9.0)))*(1.0 - smoothstep(0.0, 0.5, fract(fy)))*wall;
      alb *= 1.0 - streak*0.18;
#endif
      // winter: strings of coloured bulbs under the eaves of low buildings
      if (uSnow > 0.01 && vScale.y < 3.2 && fract(seed*5.3) < 0.75 && style != 3){
        float ey = vScale.y - 0.07 - 0.03*(1.0 - cos(fract(u/0.9)*6.2831));
        float bi = floor(u/0.1);
        vec2 bq = vec2(fract(u/0.1) - 0.5, (y - ey)/0.1);
        float bulb = 1.0 - smoothstep(0.16, 0.3, length(bq));
        float wire = (1.0 - smoothstep(0.0, 0.012, abs(y - ey)))*0.4;
        float hb = hash11(bi*1.37 + seed*31.0);
        vec3 bc = hb < 0.25 ? vec3(1.0, 0.1, 0.06) : (hb < 0.5 ? vec3(0.1, 1.0, 0.25) : (hb < 0.75 ? vec3(1.0, 0.7, 0.1) : vec3(0.3, 0.5, 1.0)));
        if (fract(seed*9.1) < 0.35) bc = vec3(1.0, 0.82, 0.55);
        float tw = 0.65 + 0.35*sin(uTime*2.5 + hb*30.0);
        alb = mix(alb, vec3(0.05), wire*uSnow);
        emis += bc*bulb*uSnow*tw*mix(0.6, 6.5, nightW);
      }
    }
  } else if (kind == 3){
    // ---------------- trees
    if (mat == 2){ alb = vec3(0.23, 0.15, 0.09)*(0.8 + 0.3*vnoise(vLocal.xy*20.0)); rough = 0.9; }
    else {
#ifdef LITE
      float n = vnoise(vWorld.xz*1.7 + vWorld.y*2.0);
#else
      float n = fbm(vWorld.xz*1.7 + vWorld.y*2.0);
#endif
      alb = vColor.rgb*(0.62 + 0.62*n);
#ifndef LITE
      // leaf-scale detail: clusters, gaps between them and a ragged silhouette
      vec3 lp3 = vWorld*26.0 + seed*13.0;
      float lf = vnoise(lp3.xz + lp3.y*0.7)*0.6 + vnoise(lp3.zy*1.7)*0.4;
      float edge = 1.0 - abs(dot(normalize(vNormal), V));
      if (lf < edge*edge*0.95 - 0.12) discard;
      alb *= 0.7 + 0.55*lf;
      alb = mix(alb, alb*vec3(1.08, 1.12, 0.7), smoothstep(0.55, 0.8, lf)*0.5);
      N = normalize(N + (vec3(lf, 0.5, vnoise(lp3.yx)) - 0.5)*0.9);
#endif
      alb = mix(alb, alb*vec3(1.0, 1.15, 0.8), uVivid*0.5);
      if (style == 0){
        // deciduous: autumn colours, bare-ish grey-brown in winter
        float hh = fract(seed*7.31);
        vec3 au = hh < 0.35 ? vec3(0.78, 0.55, 0.06) : (hh < 0.6 ? vec3(0.72, 0.28, 0.05) : (hh < 0.75 ? vec3(0.5, 0.08, 0.04) : vColor.rgb));
        alb = mix(alb, au*(0.62 + 0.62*n), uAutumn*0.9);
        alb = mix(alb, vec3(0.30, 0.26, 0.22)*(0.7 + 0.5*n), uSnow*0.65);
      }
      rough = 0.85; trans = 0.35;
      occ = mix(0.45, 1.0, smoothstep(0.15, 0.9, vUV.y));
      if (style == 2){
        // festive tree: strings of coloured bulbs
        vec2 bp = vec2(atan(vLocal.z, vLocal.x)*2.2, vLocal.y*7.0 - atan(vLocal.z, vLocal.x)*0.6);
        vec2 bc = fract(bp) - 0.5;
        float bulb = 1.0 - smoothstep(0.12, 0.2, length(bc));
        float hb = hash12(floor(bp));
        vec3 bcol = hb < 0.25 ? vec3(1.0, 0.12, 0.08) : (hb < 0.5 ? vec3(0.1, 1.0, 0.25) : (hb < 0.75 ? vec3(1.0, 0.75, 0.1) : vec3(0.25, 0.45, 1.0)));
        float tw = 0.6 + 0.4*sin(uTime*3.0 + hb*40.0);
        emis += bcol*bulb*tw*uSnow*mix(1.0, 7.0, nightW);
      }
    }
  } else if (kind == 4){
    // ---------------- vehicles: lofted body, procedural lights, clear-coated paint
    float tf = floor(vStyle + 0.01);
    int ct = int(tf + 0.5);
    bool metallic = vStyle - tf > 0.25;
    vec3 pm = vLocal/max(vScale, vec3(1e-3))/CARK;      // metres, car space (+z = front)
    vec4 cd = carDims(ct), cd2 = carDims2(ct);
    float flags = vParam.y;
    float brake = mod(flags, 2.0);
    float turnP = mod(floor(flags*0.5), 2.0), turnN = mod(floor(flags*0.25), 2.0);
    float blink = step(0.5, fract(uTime*1.5 + seed*0.3));
    float drive = vParam.z;                             // 1 = moving traffic, lights on
    float siren = mod(floor(flags*0.125), 2.0);
    float ax = abs(pm.x)/cd.y;
    float sideP = pm.x > 0.0 ? turnP : turnN;
    float headOn = drive*mix(0.0, 1.0, smoothstep(0.1, 0.5, uNight));
    vec2 aaP = vec2(fwidth(pm.x), fwidth(pm.y)) + 1e-4;
    alb = vColor.rgb;
    rough = metallic ? 0.32 : 0.42; metal = metallic ? 0.6 : 0.0; coat = 1.0;
    if (mat == 0){
      float sideN = abs(vObjN.x), upN = vObjN.y;
      // wheel wells
      float aA = fwidth(vUV.x) + 1e-4;
      float well = 1.0 - smoothstep(-aA, aA, vUV.x);
      float lip = (1.0 - smoothstep(0.0, 0.03 + aA, abs(vUV.x + 0.006)))*step(0.5, sideN);
      // panel gaps: doors on the sides, hood and boot lid on top
      float aS = fwidth(vUV.y) + 1e-4;
      float seamW = 0.0045;
      float seam = (1.0 - smoothstep(seamW - aS, seamW + aS, vUV.y))*max(step(0.6, sideN), step(0.75, upN));
      // lower cladding / sills
      float sill = 1.0 - smoothstep(0.30 - aaP.y, 0.30 + aaP.y, pm.y);
      bool front = pm.z > 0.0;
      float dz = cd.x - abs(pm.z);
      float endN = front ? vObjN.z : -vObjN.z;
      if (dz < 0.6 && endN > -0.2){
        float hy = front ? cd.z : cd.w;
        if (front){
          // headlight units: slanted lens, projector, LED strip
          float yl = pm.y - hy - (ax - 0.72)*0.07;
          float hl = boxMask(vec2(ax, yl), vec2(0.5, -0.045), vec2(0.97, 0.05), aaP*vec2(3.0, 1.0))*step(dz, 0.42);
          float drl = boxMask(vec2(ax, yl), vec2(0.52, 0.03), vec2(0.96, 0.048), aaP*vec2(3.0, 1.0))*step(dz, 0.42);
          float proj = 1.0 - smoothstep(0.022, 0.03, length(vec2((ax - 0.8)*cd.y, yl + 0.005)));
          float amber = boxMask(vec2(ax, yl), vec2(0.88, -0.045), vec2(0.97, 0.0), aaP*vec2(3.0, 1.0))*step(dz, 0.42);
          alb = mix(alb, vec3(0.08, 0.085, 0.09), hl); rough = mix(rough, 0.05, hl); metal = mix(metal, 0.9, hl*(1.0 - drl));
          emis += vec3(0.85, 0.92, 1.0)*drl*drive*(0.9 + 2.2*uNight);
          emis += vec3(1.0, 0.95, 0.85)*proj*hl*headOn*9.0;
          emis += vec3(1.0, 0.55, 0.05)*amber*sideP*blink*drive*6.0;
          // grille and lower intake
          float gy = pm.y - hy;
          float gr = boxMask(vec2(ax, gy), vec2(-1.0, -0.2), vec2(0.42, 0.01), aaP*vec2(3.0, 1.0))*step(dz, 0.2);
          float slats = 0.5 + 0.5*sin(pm.y*190.0);
          alb = mix(alb, vec3(0.025)*(0.7 + 0.6*slats), gr); rough = mix(rough, 0.35, gr); metal = mix(metal, 0.3, gr); coat *= 1.0 - gr*0.7;
          float intake = boxMask(vec2(ax, gy), vec2(-1.0, -0.47), vec2(0.62, -0.33), aaP*vec2(3.0, 1.0))*step(dz, 0.18);
          alb = mix(alb, vec3(0.02), intake); coat *= 1.0 - intake*0.8; rough = mix(rough, 0.6, intake);
          // number plate
          float pl = boxMask(vec2(abs(pm.x), pm.y), vec2(-1.0, cd2.x - 0.06), vec2(0.26, cd2.x + 0.06), aaP)*step(dz, 0.14);
          float chars = step(0.45, hash12(floor(vec2(pm.x*28.0, (pm.y - cd2.x)*14.0 + 0.5)) + seed*9.0))*boxMask(vec2(abs(pm.x), pm.y - cd2.x), vec2(-1.0, -0.03), vec2(0.2, 0.03), aaP);
          alb = mix(alb, mix(vec3(0.82), vec3(0.04), chars), pl); coat *= 1.0 - pl; rough = mix(rough, 0.5, pl); metal *= 1.0 - pl;
        } else {
          // tail lamps, brake lamps, indicators
          float yl = pm.y - hy;
          float tl = boxMask(vec2(ax, yl), vec2(0.55, -0.055), vec2(0.98, 0.05), aaP*vec2(3.0, 1.0))*step(dz, 0.32);
          float bar = boxMask(vec2(ax, yl), vec2(-1.0, 0.012), vec2(0.56, 0.03), aaP*vec2(3.0, 1.0))*step(dz, 0.2)*step(0.55, fract(seed*7.3));
          float ind = boxMask(vec2(ax, yl), vec2(0.55, -0.055), vec2(0.66, 0.05), aaP*vec2(3.0, 1.0))*step(dz, 0.32);
          float inner = 1.0 - smoothstep(0.015, 0.03, abs(yl + 0.005));
          alb = mix(alb, vec3(0.35, 0.015, 0.02), max(tl, bar)); rough = mix(rough, 0.06, max(tl, bar)); metal *= 1.0 - max(tl, bar);
          float tailI = drive*(0.25 + 1.4*smoothstep(0.1, 0.5, uNight)) + brake*6.0;
          emis += vec3(1.0, 0.04, 0.03)*(tl*(1.0 - ind)*(0.4 + 0.6*inner) + bar)*tailI;
          emis += vec3(1.0, 0.5, 0.03)*ind*sideP*blink*drive*6.0;
          alb = mix(alb, vec3(0.5, 0.3, 0.05), ind*0.5);
          // diffuser and plate
          float dif = 1.0 - smoothstep(hy - 0.42 - aaP.y, hy - 0.42 + aaP.y, pm.y);
          alb = mix(alb, vec3(0.02), dif*step(dz, 0.3)); coat *= 1.0 - dif*0.8*step(dz, 0.3);
          float pl = boxMask(vec2(abs(pm.x), pm.y), vec2(-1.0, cd2.y - 0.06), vec2(0.26, cd2.y + 0.06), aaP)*step(dz, 0.14);
          float chars = step(0.45, hash12(floor(vec2(pm.x*28.0, (pm.y - cd2.y)*14.0 + 0.5)) + seed*9.0))*boxMask(vec2(abs(pm.x), pm.y - cd2.y), vec2(-1.0, -0.03), vec2(0.2, 0.03), aaP);
          alb = mix(alb, mix(vec3(0.82), vec3(0.04), chars), pl); coat *= 1.0 - pl; rough = mix(rough, 0.5, pl); metal *= 1.0 - pl;
          emis += vec3(0.9, 0.9, 0.8)*pl*headOn*0.3;
        }
      }
      // liveries: police band, ambulance stripe, fire-engine reflective line, bus skirt
      float sideL = step(0.55, sideN)*(1.0 - well);
      if (ct == 7){
        float band = boxMask(vec2(0.5, pm.y), vec2(0.0, cd2.z - 0.52), vec2(1.0, cd2.z - 0.14), aaP)*sideL;
        float line = boxMask(vec2(0.5, pm.y), vec2(0.0, cd2.z - 0.14), vec2(1.0, cd2.z - 0.1), aaP)*sideL;
        alb = mix(alb, vec3(0.02, 0.07, 0.3), band); alb = mix(alb, vec3(0.9, 0.7, 0.05), line);
        float hood = step(0.75, upN)*step(0.0, pm.z - 0.95);
        alb = mix(alb, vec3(0.02, 0.07, 0.3), hood*0.0);
      } else if (ct == 8){
        float st = boxMask(vec2(0.5, pm.y), vec2(0.0, cd2.z - 0.38), vec2(1.0, cd2.z - 0.2), aaP)*sideL;
        float chk = step(0.5, fract(pm.z*2.5))*boxMask(vec2(0.5, pm.y), vec2(0.0, cd2.z - 0.2), vec2(1.0, cd2.z - 0.08), aaP)*sideL;
        alb = mix(alb, vec3(0.75, 0.05, 0.04), max(st, chk));
      } else if (ct == 6){
        float st = boxMask(vec2(0.5, pm.y), vec2(0.0, 1.05), vec2(1.0, 1.15), aaP)*sideL;
        alb = mix(alb, vec3(0.85, 0.85, 0.7), st); rough = mix(rough, 0.2, st);
      } else if (ct == 5){
        float sk = 1.0 - smoothstep(0.72 - aaP.y, 0.72 + aaP.y, pm.y);
        alb = mix(alb, alb*0.35, sk*sideL);
        float acc = boxMask(vec2(0.5, pm.y), vec2(0.0, 0.95), vec2(1.0, 1.05), aaP)*sideL;
        alb = mix(alb, vec3(0.9), acc);
      }
      // black belt-line trim under the windows
      float belt = boxMask(vec2(0.5, pm.y), vec2(0.0, cd2.z - 0.045), vec2(1.0, cd2.z - 0.018), aaP)*step(0.55, sideN);
      alb = mix(alb, vec3(0.015), belt); rough = mix(rough, 0.2, belt); metal *= 1.0 - belt;
      // sculpted character line along the doors catches the light
      float crease = (1.0 - smoothstep(0.0, 0.03, abs(pm.y - (cd2.z - 0.24))))*step(0.6, sideN)*(1.0 - well);
      N = normalize(N + vec3(0.0, 1.0, 0.0)*crease*0.8*sign(pm.y - (cd2.z - 0.24) + 0.015));
      alb = mix(alb, ct == 2 ? vec3(0.03) : alb*0.55, sill*step(0.5, sideN)*(ct == 2 ? 1.0 : 0.35));
      alb = mix(alb, alb*0.25, seam);
      alb = mix(alb, vec3(0.012), well); coat *= 1.0 - well; rough = mix(rough, 0.9, well); metal *= 1.0 - well;
      occ = 1.0 - well*0.7 - lip*0.2;
    } else if (mat == 6){
      // greenhouse: glass by signed distance, black seals, body colour pillars and roof
      float g = vUV.x;
      float aG = fwidth(g) + 1e-4;
      float glass = smoothstep(-aG, aG, g);
      float seal = smoothstep(-0.028 - aG, -0.028 + aG, g) - glass;
      bool roof = vUV.y > 0.75;
      if (roof && fract(seed*13.7) > 0.8) alb = vec3(0.02);         // two-tone black roof
      bool chrome = fract(seed*4.13) > 0.62;
      alb = mix(alb, chrome ? vec3(0.78, 0.79, 0.8) : vec3(0.015), seal); rough = mix(rough, chrome ? 0.12 : 0.25, seal); metal = mix(metal, chrome ? 1.0 : 0.0, seal);
      vec3 tint = mix(vec3(0.010, 0.012, 0.014), vec3(0.012, 0.02, 0.022), step(0.6, fract(seed*3.1)));
      alb = mix(alb, tint, glass); rough = mix(rough, 0.02, glass); metal *= 1.0 - glass; coat *= 1.0 - glass;
      // faint cabin behind the glass: seats and dashboard catch a little light
      float cab = (0.5 + 0.5*smoothstep(0.0, 0.15, g))*(1.0 - smoothstep(cd2.z + 0.05, cd2.z + 0.45, pm.y));
      float fres = 0.04 + 0.96*pow(1.0 - max(dot(N, V), 0.0), 5.0);
      emis += glass*(1.0 - fres)*cab*(uAmbSky*0.08 + uLightColor*0.006);
    } else if (mat == 4){
      // tyres and black plastic parts
      alb = vec3(0.028, 0.028, 0.03); rough = 0.82; metal = 0.0; coat = 0.0;
      float wall = smoothstep(0.85, 0.8, vUV.x);
      alb += wall*0.012*(0.5 + 0.5*sin(vUV.y*6.2831*40.0));
    } else if (mat == 5){
      // alloy wheels: spokes turn with the car
      float ang = vColor.a;
      vec2 q = vUV.xy;
      float r = length(q);
      float a = atan(q.y, q.x) + ang;
      float ns = 5.0 + floor(fract(seed*5.7)*3.0)*2.0;          // 5, 7 or 9 spokes
      float sp = cos(a*ns);
      float spoke = smoothstep(0.35, 0.55, sp + (r - 0.55)*0.6);
      float face = max(spoke, step(0.86, r)) ;
      face = max(face, 1.0 - step(0.3, r));
      float rstyle = fract(seed*11.3);
      vec3 rimC = rstyle < 0.55 ? vec3(0.78, 0.79, 0.8) : (rstyle < 0.8 ? vec3(0.2, 0.21, 0.22) : vec3(0.04));
      float disc = (1.0 - face);
      float caliper = step(0.82, fract(seed*17.0))*step(0.45, r)*step(r, 0.62)*step(0.7, fract((a - ang)/6.2831 + 0.1));
      alb = mix(rimC, mix(vec3(0.12), vec3(0.7, 0.05, 0.03), caliper), disc);
      metal = mix(0.95, 0.2, disc); rough = mix(0.22, 0.55, disc); coat = 0.0;
      occ = mix(1.0, 0.35, disc);
      float nut = step(length(vec2(r - 0.22, 0.0)), 0.04)*step(0.92, cos(a*5.0));
      alb = mix(alb, vec3(0.6), nut*0.5);
    } else if (mat == 7){
      // mirror housings, small body parts
      if (vObjN.z < -0.5 && abs(pm.y - cd2.z - 0.095) < 0.05) { alb = vec3(0.6, 0.63, 0.66); metal = 1.0; rough = 0.04; coat = 0.0; }
    } else if (mat == 9){
      alb = fract(seed*3.3) > 0.5 ? vec3(0.7, 0.71, 0.72) : vColor.rgb*0.8; metal = 0.8; rough = 0.25;
    } else if (mat == 8 && ct == 6){
      // fire engine body: equipment lockers with roller shutters, reflective line, rear lamps
      coat = 0.6; metal = 0.1; rough = 0.35; alb = vColor.rgb;
      if (abs(vObjN.x) > 0.5){
        float lock = fract((pm.z + 4.3)/1.18);
        float frame = 1.0 - step(0.05, lock)*step(lock, 0.95);
        float shutter = 0.5 + 0.5*cos(pm.y*6.2831/0.06);
        float inBox = step(1.25, pm.y)*step(pm.y, 2.55);
        alb = mix(alb, mix(vec3(0.55, 0.56, 0.58), vec3(0.75, 0.76, 0.78), shutter), inBox*(1.0 - frame));
        metal = mix(metal, 0.8, inBox*(1.0 - frame)); coat *= 1.0 - inBox*(1.0 - frame);
        float st = boxMask(vec2(0.5, pm.y), vec2(0.0, 1.05), vec2(1.0, 1.15), aaP);
        alb = mix(alb, vec3(0.85, 0.85, 0.7), st);
      } else if (vObjN.z < -0.5){
        float chev = step(0.5, fract((pm.x + pm.y)*2.0))*step(pm.y, 1.3);
        alb = mix(alb, vec3(0.9, 0.75, 0.05), chev);
        float tl = boxMask(vec2(ax, pm.y), vec2(0.78, 1.5), vec2(0.97, 1.7), aaP*vec2(3.0, 1.0));
        alb = mix(alb, vec3(0.35, 0.02, 0.02), tl);
        emis += vec3(1.0, 0.04, 0.03)*tl*(drive*(0.25 + 1.4*smoothstep(0.1, 0.5, uNight)) + brake*6.0);
      }
    } else if (mat == 10){
      // emergency light bar: red and blue halves, double flashes while on a call
      vec3 colL = ct == 6 ? vec3(1.0, 0.05, 0.02) : vec3(1.0, 0.05, 0.03);
      vec3 colR = ct == 6 ? vec3(1.0, 0.05, 0.02) : (ct == 8 ? vec3(1.0, 0.9, 0.8) : vec3(0.05, 0.2, 1.0));
      bool left = pm.x < 0.0;
      vec3 col = left ? colL : colR;
      float ph = fract(uTime*1.6 + seed);
      float fl = left ? step(ph, 0.12) + step(0.2, ph)*step(ph, 0.32) : step(0.5, ph)*step(ph, 0.62) + step(0.7, ph)*step(ph, 0.82);
      alb = col*0.35; rough = 0.08; metal = 0.0; coat = 0.0;
      emis += col*(siren*fl*14.0 + 0.04);
    } else if (mat == 11){
      alb = vec3(0.72, 0.73, 0.75); metal = 0.9; rough = 0.3; coat = 0.0;
    } else if (mat >= 12){
      // motorcycle and rider
      coat = 0.0;
      if (mat == 12){ alb = vColor.rgb; coat = 1.0; rough = 0.3; metal = metallic ? 0.5 : 0.0; }
      else if (mat == 13){ alb = vec3(0.03); rough = 0.6; metal = 0.0; }
      else if (mat == 14){ alb = mix(vec3(0.04, 0.04, 0.05), vec3(0.14, 0.16, 0.22), fract(seed*7.1)); rough = 0.8; metal = 0.0; }
      else if (mat == 15){ float hs = fract(seed*9.3); alb = hs < 0.4 ? vec3(0.02) : (hs < 0.7 ? vec3(0.85) : vColor.rgb); rough = 0.15; coat = 1.0; metal = 0.0; }
      else if (mat == 16){ alb = vec3(0.75); metal = 1.0; rough = 0.15; }
      else if (mat == 17){ alb = vec3(0.6); rough = 0.05; emis += vec3(1.0, 0.95, 0.85)*drive*(0.8 + 6.0*smoothstep(0.1, 0.5, uNight)); }
      else { alb = vec3(0.35, 0.02, 0.02); rough = 0.1; emis += vec3(1.0, 0.04, 0.03)*(drive*(0.3 + 1.4*smoothstep(0.1, 0.5, uNight)) + brake*5.0); }
    } else if (mat == 8){
      // box body: ribbed panels, rear doors with lock bars, marker and tail lamps
      coat = 0.0; metal = 0.15; rough = 0.45;
      alb = fract(seed*5.1) > 0.7 ? vColor.rgb : vec3(0.86, 0.86, 0.84);
      float rib = 0.5 + 0.5*cos(pm.z*6.2831/0.55);
      if (abs(vObjN.x) > 0.5){
        N = normalize(N + vec3(0.0, 0.0, 1.0)*(-sin(pm.z*6.2831/0.55))*0.12);
        alb *= 0.9 + 0.1*rib;
        float stripe = boxMask(vec2(0.5, pm.y), vec2(0.0, 1.35), vec2(1.0, 1.5), aaP);
        alb = mix(alb, vColor.rgb, stripe);
      } else if (vObjN.z < -0.5){
        float mid = 1.0 - smoothstep(0.006, 0.012, abs(pm.x));
        float bars = 1.0 - smoothstep(0.012, 0.02, abs(abs(pm.x) - 0.32));
        alb = mix(alb, vec3(0.08), mid); alb = mix(alb, vec3(0.7), bars); metal = mix(metal, 0.9, bars);
        float tl = boxMask(vec2(ax, pm.y), vec2(0.78, 1.12), vec2(0.97, 1.26), aaP*vec2(3.0, 1.0));
        alb = mix(alb, vec3(0.35, 0.02, 0.02), tl);
        emis += vec3(1.0, 0.04, 0.03)*tl*(drive*(0.25 + 1.4*smoothstep(0.1, 0.5, uNight)) + brake*6.0);
      }
      float top = step(3.3, pm.y);
      alb *= 1.0 - 0.15*top;
      // amber side markers
      float mk = step(0.5, abs(vObjN.x))*boxMask(vec2(fract(pm.z/1.5), pm.y), vec2(0.45, 1.1), vec2(0.55, 1.16), vec2(fwidth(pm.z/1.5), aaP.y));
      emis += vec3(1.0, 0.5, 0.05)*mk*headOn*2.0;
    }
  } else if (kind == 5){
    // ---------------- street lamp
    if (mat == 2){ alb = vec3(0.9, 0.85, 0.7); emis = vec3(1.0, 0.72, 0.4)*mix(0.0, 12.0, nightW); }
    else { alb = vec3(0.12, 0.13, 0.14); rough = 0.45; metal = 0.7; }
  } else if (kind == 6){
    // ---------------- beacon / emissive accent
    float blink = vParam.y > 0.0 ? step(0.5, fract(uTime*vParam.y + seed)) : 1.0;
    emis = vColor.rgb*vColor.a*blink*mix(0.35, 1.0, nightW);
    alb = vColor.rgb*0.3;
    if (style == 3){ emis *= uSnow*(0.8 + 0.2*sin(uTime*2.0)); alb = mix(vec3(0.2), vec3(0.9, 0.75, 0.25), uSnow); }
  } else if (kind == 7){
    // ---------------- metal: tanks, chimneys, pipes
    metal = 0.55; rough = 0.42;
    if (style == 1){ float band = step(0.5, fract(vLocal.y*1.2)); alb = mix(vec3(0.85, 0.85, 0.85), vec3(0.75, 0.12, 0.1), band*step(vScale.y*0.55, vLocal.y)); metal = 0.1; rough = 0.6; }
    else alb *= 0.85 + 0.2*vnoise(vLocal.xy*6.0);
  } else if (kind == 8){
    // ---------------- solar panel
    if (mat == 1){
      vec2 g = fract(vLocal.xz*vec2(6.0, 4.0));
      float line = max(smoothstep(0.92, 0.97, g.x), smoothstep(0.92, 0.97, g.y));
      alb = mix(vec3(0.02, 0.04, 0.12), vec3(0.55), line);
      rough = mix(0.08, 0.5, line); metal = 0.2;
    } else { alb = vec3(0.6); metal = 0.8; rough = 0.4; }
  } else if (kind == 9){
    // ---------------- ground decals: park / plaza
    vec2 p = vLocal.xz;
    if (style == 2){
      float along = vScale.x > vScale.z ? p.x : p.y;
      float pl = fract(along*9.0);
      float gap = smoothstep(0.0, 0.06, pl)*smoothstep(1.0, 0.94, pl);
      alb = vColor.rgb*(0.8 + 0.3*hash11(floor(along*9.0) + seed*7.0))*(0.55 + 0.45*gap);
      rough = 0.75;
    } else if (style == 1){
      vec2 g = fract(p*3.0);
      float j = max(smoothstep(0.93, 0.98, g.x), smoothstep(0.93, 0.98, g.y));
      alb = mix(vec3(0.62, 0.58, 0.52), vec3(0.42, 0.4, 0.37), j)*(0.9 + 0.2*vnoise(p*8.0));
      float ring = abs(length(p) - vScale.x*0.33);
      alb = mix(alb, vec3(0.75, 0.68, 0.55), 1.0 - smoothstep(0.08, 0.1, ring));
      rough = 0.7;
    } else {
      float n = fbm(vWorld.xz*1.3);
      alb = mix(vec3(0.10, 0.28, 0.07), vec3(0.20, 0.40, 0.10), n);
      float r = length(p);
      float path = min(abs(p.x + p.y*0.3), abs(r - vScale.x*0.28));
      alb = mix(alb, vec3(0.62, 0.55, 0.42), 1.0 - smoothstep(0.06, 0.09, path));
      rough = 0.9;
    }
  } else if (kind == 11){
    // ---------------- summer beach things: striped parasols, towels
    if (mat == 1){
      float a = atan(vLocal.z, vLocal.x)/6.2831*12.0;
      alb = mix(vec3(0.95, 0.94, 0.9), vColor.rgb, step(0.5, fract(a*0.5)));
      rough = 0.8; trans = 0.4;
    } else if (mat == 2){ alb = vec3(0.85); rough = 0.5; }
    else { alb = mix(vColor.rgb, vec3(0.95), step(0.5, fract(vLocal.z*14.0))); rough = 0.95; }
  } else if (kind == 12){
    // ---------------- scaffolding wrapped in blue netting
    vec3 a = abs(vObjN);
    float u = a.x > 0.5 ? vLocal.z : vLocal.x;
    float pole = 1.0 - smoothstep(0.012, 0.022, abs(fract(u/0.34 + 0.5) - 0.5)*0.34);
    float led = 1.0 - smoothstep(0.01, 0.02, abs(fract(vLocal.y/0.3) - 0.5)*0.3 - 0.13);
    float net = 0.85 + 0.15*vnoise(vec2(u, vLocal.y)*vec2(14.0, 9.0));
    alb = vColor.rgb*net;
    if (a.y > 0.5){ alb = vec3(0.08, 0.09, 0.1); }
    else {
      alb = mix(alb, vec3(0.7, 0.66, 0.5), max(pole, led)*0.9);
      float band = step(vScale.y - 0.12, vLocal.y);
      alb = mix(alb, vec3(0.9, 0.9, 0.88), band);
    }
    rough = 0.8;
    float lamp = step(0.92, hash12(floor(vec2(u/0.34, vLocal.y/0.6)) + seed*13.0));
    emis += vec3(1.0, 0.85, 0.6)*lamp*(1.0 - pole)*nightW*1.5*step(a.y, 0.5);
  } else if (kind == 13){
    // ---------------- tower crane: lattice members cut out of the boxes
    alb = vColor.rgb; metal = 0.35; rough = 0.45;
    if (style == 1 || mat == 1){
      vec3 a = abs(vObjN);
      vec2 q; float hw;
      if (style == 1){ q = vec2(vLocal.y, a.x > 0.5 ? vLocal.z : vLocal.x); hw = vScale.x*0.5; }
      else { q = vec2(vLocal.z, a.x > 0.5 ? vLocal.y - vScale.y*0.5 : vLocal.x); hw = (a.x > 0.5 ? vScale.y : vScale.x)*0.5; }
      float sp = hw*2.0;
      float chord = step(hw - 0.016, abs(q.y));
      float d1 = abs(fract((q.x + q.y)/sp) - 0.5)*sp, d2 = abs(fract((q.x - q.y)/sp) - 0.5)*sp;
      float diag = step(min(d1, d2), 0.011);
      if (a.y < 0.5 && chord + diag < 0.5) discard;
    } else if (mat == 0){ alb = vec3(0.85, 0.85, 0.82); emis += vec3(1.0, 0.9, 0.7)*nightW*0.6; }
    else if (mat == 3){ alb = vec3(0.25, 0.25, 0.27); metal = 0.6; }
  } else if (kind == 14){
    // ---------------- passenger trains
    vec3 pm = vLocal/max(vScale, vec3(1e-3));
    vec3 acc = fract(seed*3.7) < 0.5 ? vec3(0.98, 0.78, 0.08) : vec3(0.95, 0.95, 0.93);
    float flags = vParam.y;
    alb = vec3(0.9, 0.91, 0.92); rough = 0.35; metal = 0.2; coat = 0.6;
    vec2 aaT = vec2(fwidth(pm.z), fwidth(pm.y)) + 1e-4;
    if (mat == 0){
      float lowS = boxMask(vec2(0.5, pm.y), vec2(0.0, 0.12), vec2(1.0, 0.25), aaT);
      alb = mix(alb, vColor.rgb, lowS);
      float win = boxMask(vec2(fract(pm.z/0.2 + 0.5), pm.y), vec2(0.12, 0.29), vec2(0.88, 0.41), vec2(aaT.x*5.0, aaT.y));
      float door = boxMask(vec2(abs(pm.z), pm.y), vec2(0.39, 0.13), vec2(0.5, 0.43), aaT);
      float doorEdge = door - boxMask(vec2(abs(pm.z), pm.y), vec2(0.4, 0.14), vec2(0.49, 0.42), aaT);
      win *= 1.0 - door;
      alb = mix(alb, acc, door*0.85); alb = mix(alb, vec3(0.05), doorEdge);
      float dwin = boxMask(vec2(abs(pm.z), pm.y), vec2(0.415, 0.3), vec2(0.475, 0.41), aaT);
      win = max(win, dwin);
      alb = mix(alb, vec3(0.02, 0.025, 0.03), win); rough = mix(rough, 0.05, win); coat *= 1.0 - win;
      emis += vec3(1.0, 0.92, 0.75)*win*mix(0.05, 1.6, nightW);
      float band = boxMask(vec2(0.5, pm.y), vec2(0.0, 0.26), vec2(1.0, 0.28), aaT);
      alb = mix(alb, vColor.rgb*0.7, band);
    } else if (mat == 5){ alb = vec3(0.55, 0.56, 0.58); rough = 0.5; coat = 0.0; }
    else if (mat == 6){ alb = vec3(0.015, 0.02, 0.025); rough = 0.03; coat = 0.0; }
    else if (mat == 7){
      alb = acc;
      float hl = 1.0 - smoothstep(0.018, 0.026, length(vec2(abs(pm.x) - 0.095, pm.y - 0.2)));
      alb = mix(alb, vec3(0.9), hl);
      emis += hl*(flags > 1.5 ? vec3(1.0, 0.05, 0.03)*3.0 : (flags > 0.5 ? vec3(1.0, 0.95, 0.85)*(2.0 + 6.0*nightW) : vec3(0.0)));
    } else if (mat == 4){ alb = vec3(0.05); rough = 0.7; coat = 0.0; metal = 0.4; }
  } else if (kind == 16){
    // ---------------- boats
    coat = 0.5;
    if (mat == 0){
      alb = vColor.rgb;
      float boot = smoothstep(-0.02, -0.01, -vLocal.y);
      alb = mix(alb, vec3(0.6, 0.06, 0.05), boot*0.8);
      float stripe = boxMask(vec2(0.5, vLocal.y), vec2(0.0, 0.055), vec2(1.0, 0.07), vec2(0.0, fwidth(vLocal.y)) + 1e-4);
      alb = mix(alb, vec3(0.05, 0.15, 0.4), stripe);
      rough = 0.3;
    } else if (mat == 1){ alb = vec3(0.55, 0.38, 0.22)*(0.85 + 0.15*step(0.5, fract(vLocal.x*40.0))); rough = 0.6; coat = 0.0; }
    else if (mat == 2){
      alb = vec3(0.93); rough = 0.35;
      float w = boxMask(vec2(0.5, vLocal.y - 0.09), vec2(0.0, 0.05), vec2(1.0, 0.09), vec2(0.0, fwidth(vLocal.y)) + 1e-4);
      alb = mix(alb, vec3(0.03, 0.05, 0.07), w); emis += vec3(1.0, 0.85, 0.6)*w*nightW*0.8;
    } else if (mat == 3){ alb = vec3(0.7); metal = 0.9; rough = 0.3; coat = 0.0; }
    else if (mat == 4){ alb = vec3(0.96, 0.95, 0.92); rough = 0.85; trans = 0.6; coat = 0.0; }
  } else if (kind == 17){
    // ---------------- people
    float hs = fract(seed*13.7), hp = fract(seed*7.9);
    vec3 skin = mix(vec3(0.93, 0.76, 0.62), vec3(0.45, 0.3, 0.2), fract(seed*3.3)*fract(seed*3.3));
    vec3 pants = hp < 0.4 ? vec3(0.08, 0.1, 0.18) : (hp < 0.7 ? vec3(0.05) : (hp < 0.85 ? vec3(0.45, 0.4, 0.3) : vec3(0.25, 0.27, 0.3)));
    vec3 hair = hs < 0.6 ? vec3(0.04, 0.03, 0.025) : (hs < 0.85 ? vec3(0.22, 0.13, 0.07) : vec3(0.65, 0.55, 0.35));
    vec3 top = mix(vColor.rgb, vColor.rgb*0.45, uSnow*0.5);
    rough = 0.85;
    if (mat == 0 || mat == 3 || mat == 4) alb = top;
    else if (mat == 1 || mat == 2) alb = pants;
    else if (mat == 5) { alb = skin; rough = 0.6; if (uSnow > 0.5 && vLocal.y < 0.26*vScale.y) alb = mix(vec3(0.7, 0.1, 0.1), vec3(0.85), step(0.5, fract(seed*5.0))); }
    else if (mat == 6) { alb = uSnow > 0.5 && fract(seed*2.7) < 0.6 ? mix(vec3(0.75, 0.1, 0.1), vec3(0.2, 0.25, 0.4), fract(seed*9.0)) : hair; }
    else if (mat == 8) alb = hair;
    else if (mat == 10) { alb = vec3(0.1); metal = 0.6; rough = 0.3; }
    else if (mat == 11) { float uc = fract(seed*23.7); alb = uc < 0.35 ? vec3(0.03) : (uc < 0.55 ? vec3(0.06, 0.12, 0.35) : (uc < 0.7 ? vec3(0.6, 0.05, 0.08) : (uc < 0.85 ? vec3(0.85, 0.75, 0.1) : vec3(0.85)))); rough = 0.25; trans = 0.3; }
    else if (mat == 9) { float sk = fract(seed*17.3); alb = sk < 0.3 ? vec3(0.05) : (sk < 0.55 ? vec3(0.45, 0.08, 0.12) : (sk < 0.8 ? vec3(0.1, 0.15, 0.32) : vec3(0.55, 0.5, 0.42))); }
    else alb = vec3(0.04);
    if (fract(seed*5.3) < 0.5 && fract(seed*11.1) < 0.45 && (mat == 1 || mat == 2)) alb = uSnow > 0.5 ? vec3(0.03) : mix(skin, vec3(0.05), 0.35);
    if ((mat == 3 || mat == 4) && vLocal.y < 0.165*vScale.y && uSnow < 0.5) alb = skin;
  } else if (kind == 18){
    // ---------------- traffic signal: vParam.y car signal (0 red, 1 yellow, 2 green), vParam.z walk (0 stop, 1 walk, 2 hurry)
    float cs = vParam.y, ws = vParam.z;
    alb = vec3(0.16, 0.17, 0.18); rough = 0.45; metal = 0.6;
    if (mat == 1 || mat == 5){ alb = vec3(0.025); rough = 0.5; metal = 0.0; }
    else if (mat >= 2 && mat <= 4){
      vec3 c = mat == 2 ? vec3(1.0, 0.06, 0.03) : (mat == 3 ? vec3(1.0, 0.55, 0.02) : vec3(0.05, 1.0, 0.45));
      float on = mat == 2 ? step(cs, 0.5) : (mat == 3 ? step(0.5, cs)*step(cs, 1.5) : step(1.5, cs));
      alb = c*0.12; rough = 0.08; metal = 0.0;
      emis = c*on*(6.0 + 10.0*nightW);
    } else if (mat == 6 || mat == 7){
      vec3 c = mat == 6 ? vec3(1.0, 0.1, 0.05) : vec3(0.1, 1.0, 0.5);
      float hurry = step(1.5, ws)*step(0.5, fract(uTime*2.0));
      float on = mat == 6 ? step(ws, 0.5) : step(0.5, ws)*step(ws, 1.5) + hurry;
      alb = c*0.1; rough = 0.08; metal = 0.0;
      emis = c*on*(3.0 + 6.0*nightW);
    }
  } else if (kind == 10){
    alb = vec3(0.05, 0.2, 0.3); rough = 0.05;
    emis = vec3(0.3, 0.7, 1.0)*(0.05 + 0.8*nightW)*(0.7 + 0.3*sin(uTime*3.0 + vLocal.x*10.0));
  } else if (kind == 19){
    // ---------------- observation wheel: white steel, running lights on the rim, coloured cabins
    alb = vec3(0.92, 0.93, 0.95); metal = 0.5; rough = 0.35;
    if (mat == 1){
      float h = fract(atan(vLocal.y, vLocal.x)*0.159 + uTime*0.06);
      emis = mix(vec3(1.0, 0.35, 0.6), vec3(0.3, 0.75, 1.0), smoothstep(0.2, 0.8, abs(h*2.0 - 1.0)))*1.8*nightW;
    }
    if (mat == 5){
      float h = fract(sin(dot(vUV.xy, vec2(12.9898, 78.233)))*43758.5453);
      alb = h < 0.33 ? vec3(0.85, 0.15, 0.12) : (h < 0.66 ? vec3(0.1, 0.45, 0.85) : vec3(0.95, 0.75, 0.1));
      metal = 0.0; rough = 0.4; coat = 0.4;
      emis = vec3(1.0, 0.85, 0.6)*0.3*nightW;
    }
  } else if (kind == 20){
    // ---------------- tornado funnel
    float tn = vnoise(vec2(vUV.x*7.0 + uTime*1.6, vUV.y*9.0 - uTime*2.2));
    alb = mix(vec3(0.24, 0.23, 0.22), vec3(0.46, 0.42, 0.37), tn); rough = 1.0;
  } else if (kind == 21){
    // ---------------- airliner: white body with a window row, coloured tail and belly stripe
    alb = vec3(0.95, 0.96, 0.97); rough = 0.35; coat = 0.6;
    if (mat == 0){
      float w = step(abs(vLocal.y - 0.38), 0.02)*step(0.45, fract(vLocal.z*14.0))*step(0.5, abs(N.x))*step(vLocal.z, 0.85)*step(-0.8, vLocal.z);
      alb = mix(alb, vec3(0.05, 0.07, 0.1), w); emis += vec3(1.0, 0.9, 0.7)*w*nightW*0.7;
      alb = mix(alb, vColor.rgb, step(vLocal.y, 0.26)*step(0.3, abs(N.x))*0.8);
    } else if (mat == 2) alb = vColor.rgb;
    else if (mat == 3){ alb = vec3(0.55, 0.57, 0.6); metal = 0.8; coat = 0.0; }
    else if (mat == 4){ alb = vec3(0.04, 0.06, 0.08); rough = 0.05; coat = 1.0; emis += vec3(0.5, 0.7, 1.0)*0.08*nightW; }
    else if (mat == 5){
      // navigation lights: red to port, green to starboard, a white tail strobe
      float tail = step(vLocal.z, -0.5), stb = step(0.0, vLocal.x);
      vec3 lc = tail > 0.5 ? vec3(1.0)*step(0.85, fract(uTime*0.9 + vParam.x)) : mix(vec3(1.0, 0.08, 0.05), vec3(0.1, 1.0, 0.3), stb);
      alb = vec3(0.2); emis += lc*(1.5 + 6.0*nightW);
    }
  } else if (kind == 22){
    // ---------------- container ship
    coat = 0.3; rough = 0.5;
    if (mat == 0){ alb = mix(vColor.rgb, vec3(0.55, 0.08, 0.06), step(vLocal.y, 0.02)); }
    else if (mat == 1){
      vec3 cid = floor(vLocal*vec3(5.9, 7.7, 2.5));
      float h = fract(sin(dot(cid, vec3(12.9898, 78.233, 37.719)))*43758.5453);
      alb = h < 0.25 ? vec3(0.7, 0.15, 0.1) : (h < 0.5 ? vec3(0.1, 0.3, 0.6) : (h < 0.75 ? vec3(0.9, 0.6, 0.1) : vec3(0.25, 0.5, 0.3)));
      alb *= 0.85 + 0.15*step(0.5, fract(vLocal.z*30.0)); rough = 0.6; coat = 0.0;
    } else if (mat == 2){
      alb = vec3(0.93);
      float w = step(0.55, fract(vLocal.y*14.0))*step(0.3, fract(vLocal.x*12.0))*step(0.3, abs(N.z) + abs(N.x));
      alb = mix(alb, vec3(0.06, 0.08, 0.1), w*0.85); emis += vec3(1.0, 0.85, 0.6)*w*nightW*0.6;
    } else { alb = vec3(0.32, 0.26, 0.22); coat = 0.0; }
  } else if (kind == 23){
    // ---------------- flood water: muddy, smooth, mirror-like
    alb = vec3(0.1, 0.11, 0.09); rough = 0.04; coat = 1.0;
    vec2 wq = vWorld.xz*1.7 + vec2(uTime*0.35, -uTime*0.25);
    N = normalize(N + vec3(vnoise(wq) - 0.5, 0.0, vnoise(wq + 7.3) - 0.5)*0.35);
  } else if (kind == 24){
    // ---------------- stadium stands: rows of seats, concrete risers
    alb = mat == 4 ? vColor.rgb*(0.72 + 0.28*step(0.5, fract(vUV.y*0.5))) : vec3(0.62, 0.61, 0.58);
    rough = 0.7;
  } else {
    // plain painted / awnings / signs
    alb *= 0.92 + 0.12*vnoise(vLocal.xz*5.0 + vLocal.y*3.0);
    rough = 0.7;
    if (mat == 3){ // pitched roof tiles
      float row = fract(vUV.y*7.0);
      alb *= 0.8 + 0.25*smoothstep(0.0, 0.25, row);
      rough = 0.8;
    }
    emis = vColor.rgb*vColor.a*mix(0.2, 1.0, nightW);
  }

  // winter snow on roofs, ledges, foliage, parked cars
  if (kind != 5 && kind != 6 && kind != 10 && kind != 20 && kind != 23 && !(kind == 4 && vParam.z > 0.5)){
    float sc = snowCover(N, vWorld);
    if (kind == 4) sc *= step(0.75, vObjN.y);
    alb = mix(alb, SNOWC, sc); rough = mix(rough, 0.6, sc); metal *= 1.0 - sc; coat *= 1.0 - sc;
  }
  if (kind == 1) alb = mix(alb, mix(vec3(dot(alb, vec3(0.3, 0.59, 0.11))), alb, 1.35), uVivid*0.7);
  // rain: everything darker and glossier, most of all what faces the sky
  if (uWet > 0.01 && kind != 5 && kind != 6 && kind != 17 && kind != 23){
    float wk = uWet*(0.45 + 0.55*max(N.y, 0.0));
    alb *= 1.0 - 0.32*wk*(1.0 - metal);
    rough = mix(rough, rough*0.3, wk);
  }
  float sh = shadowAt(vWorld, N)*cloudShadow(vWorld);
  vec3 L = uLightDir;
  vec3 direct = shadeDirect(N, V, L, alb, rough, metal, uLightColor)*sh;
  if (trans > 0.0) direct += alb*uLightColor*trans*max(dot(-N, L), 0.0)*0.35*(0.4 + 0.6*sh);
  direct += alb*streetLight(vWorld, N)*(1.0 - metal*0.5);
  direct *= mix(0.75, 1.0, occ);
  vec3 amb = shadeAmbient(N, V, alb, rough, metal)*occ;
  if (coat > 0.0){
    // clear coat: a second, very smooth specular layer over the paint
    vec3 Hh = normalize(L + V);
    float NoL = max(dot(N, L), 0.0), NoV = max(dot(N, V), 1e-3), NoH = max(dot(N, Hh), 0.0);
    float Fc = (0.04 + 0.96*pow(1.0 - NoV, 5.0))*coat;
    float spec = min(D_GGX(NoH, 0.045)*V_Smith(NoV, NoL, 0.045)*0.04*NoL, 40.0);
    vec3 Rr = reflect(-V, N);
#ifdef LITE
    vec3 envc = mix(uAmbGround*1.1, uAmbSky*2.0 + uLightColor*0.04, smoothstep(-0.1, 0.3, Rr.y))*uEnvScale;
#else
    vec3 envc = mix(uAmbGround*1.1, skyBase(normalize(vec3(Rr.x, max(Rr.y, 0.0) + 0.02, Rr.z)))*uEnvScale, smoothstep(-0.06, 0.06, Rr.y));
#endif
    direct = direct*(1.0 - Fc) + uLightColor*sh*spec*coat;
    amb = amb*(1.0 - Fc) + envc*Fc*occ;
  }
  // map view: buildings take the colour of the tile they stand on, roofs most of all
  if (uOverlayCfg.z > 0.5 && kind == 1){
    vec2 tpo = tileCoord(vWorld - N*0.05);
    vec4 ovb = overlayTint(tileAt(ivec2(floor(tpo))), fract(tpo));
    if (ovb.a > 0.01){ float k = clamp(ovb.a*(N.y > 0.5 ? 1.6 : 0.9), 0.0, 0.88); direct = mix(direct, ovb.rgb*1.25, k); amb *= 1.0 - k; emis *= 1.0 - k; }
  }
  direct += emis;
  if (uRefl > 0.5){
    oDirect = vec4(applyFog(direct + amb*0.9, vWorld)*ENC, 1.0);
    oAmbient = vec4(0.0);
  } else {
    oDirect = vec4(direct*ENC, 1.0);
    oAmbient = vec4(amb*ENC, 1.0);
  }
}
#endif
`;

  // ---------------------------------------------------------------- terrain
  SH.terrainVS = `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_uv;
out vec3 vWorld; out vec3 vNormal;
void main(){
  vWorld = a_pos; vNormal = a_nrm;
  gl_Position = uViewProj*vec4(a_pos, 1.0);
}
`;
  SH.terrainFS = `
in vec3 vWorld; in vec3 vNormal;
#ifdef SHADOW
#ifdef GL1
void main(){ gl_FragColor = packD(gl_FragCoord.z); }
#else
void main(){}
#endif
#else
layout(location = 0) out vec4 oDirect;
layout(location = 1) out vec4 oAmbient;
uniform float uRefl;
uniform float uClipY;
void main(){
  if (uRefl > 0.5 && vWorld.y < uClipY) discard;
  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorld);
  vec2 tp = tileCoord(vWorld);
  ivec2 ti = ivec2(floor(tp));
  vec2 f = fract(tp);
  ivec4 d = tileAt(ti);
  float h = vWorld.y;
  float slope = 1.0 - N.y;
  // macro variation
#ifdef LITE
  float n1 = vnoise(vWorld.xz*0.06);
  float n2 = vnoise(vWorld.xz*0.9 + 13.0);
#else
  float n1 = fbm(vWorld.xz*0.06);
  float n2 = fbm(vWorld.xz*0.9 + 13.0);
#endif
  float n3 = vnoise(vWorld.xz*7.0);
  vec3 grassA = vec3(0.16, 0.32, 0.08), grassB = vec3(0.32, 0.40, 0.13), dry = vec3(0.42, 0.40, 0.22);
  vec3 alb = mix(grassA, grassB, smoothstep(0.3, 0.7, n1));
  alb = mix(alb, dry, smoothstep(0.62, 0.8, n2)*0.5 + uAutumn*0.3);
  alb *= mix(vec3(1.0), vec3(1.12, 0.98, 0.72), uAutumn*0.6);
  alb = mix(alb, alb*vec3(1.05, 1.18, 0.85) + vec3(0.0, 0.02, 0.0), uVivid*0.6);
  alb *= 0.85 + 0.3*n3;
  float rough = 0.95;
  // rock on slopes and peaks
  float rock = smoothstep(0.28, 0.5, slope + n2*0.15) + smoothstep(6.0, 9.0, h + n1*3.0);
  vec3 rockC = mix(vec3(0.33, 0.31, 0.29), vec3(0.5, 0.48, 0.45), n3)*(0.8 + 0.3*n2);
  alb = mix(alb, rockC, clamp(rock, 0.0, 1.0));
  // snow caps
  alb = mix(alb, vec3(0.9, 0.92, 0.95), smoothstep(10.5, 12.0, h + n2*2.0)*smoothstep(0.6, 0.3, slope));
  // beach + wet sand + underwater
  float beach = 1.0 - smoothstep(uWaterY + 0.15, uWaterY + 0.45, h + n3*0.1);
  alb = mix(alb, vec3(0.72, 0.64, 0.46)*(0.9 + 0.15*n3), beach);
  float wet = 1.0 - smoothstep(uWaterY - 0.05, uWaterY + 0.12, h);
  alb = mix(alb, alb*0.55, wet);
  rough = mix(rough, 0.35, wet*0.7);
  alb = mix(alb, vec3(0.32, 0.30, 0.22), smoothstep(uWaterY - 0.1, uWaterY - 1.2, h));

  int zone = lowBits(d.r, 3);
  bool developed = bitOn(d.b, 4);
  bool service = bitOn(d.r, 64);
  bool land = !bitOn(d.r, 8) && !bitOn(d.r, 16);
  if (land){
    float edge = max(abs(f.x - 0.5), abs(f.y - 0.5));
    if (developed || service){
      vec3 pad = zone == 1 ? mix(vec3(0.2, 0.36, 0.12), vec3(0.26, 0.42, 0.16), n3) : vec3(0.42, 0.41, 0.39)*(0.85 + 0.25*n3);
      if (bitOn(d.b, 16)) pad = vec3(0.44, 0.43, 0.41)*(0.85 + 0.25*n3);
      float curb = smoothstep(0.44, 0.47, edge);
      alb = mix(pad, vec3(0.58, 0.57, 0.55), curb);
      rough = 0.85;
      if (bitOn(d.b, 8)){
        float bl = step(0.5, fract(uTime*1.5));
        alb = mix(alb, vec3(1.0, 0.75, 0.1), smoothstep(0.41, 0.46, edge)*bl);
      }
    } else if (zone > 0){
      vec3 zc = zone == 1 ? vec3(0.25, 0.85, 0.35) : (zone == 2 ? vec3(0.25, 0.55, 1.0) : vec3(1.0, 0.78, 0.2));
      alb = mix(alb*0.75, zc*0.55, 0.35);
      float dash = step(0.5, fract((f.x + f.y)*4.0));
      float border = smoothstep(0.42, 0.45, edge)*(0.5 + 0.5*dash);
      alb = mix(alb, zc, border*0.8);
    }
    if (uOverlayCfg.y > 0.5){
      float gl = smoothstep(0.47, 0.5, edge);
      alb = mix(alb, vec3(0.9), gl*0.25);
    }
  }
#ifndef LITE
  // ground micro relief (grass tufts, rock grain); lots and paving stay flat
  if (!(land && (developed || service))){
    vec2 bp = vWorld.xz*3.0;
    float b0 = vnoise(bp), bx = vnoise(bp + vec2(0.35, 0.0)), bz = vnoise(bp + vec2(0.0, 0.35));
    float bk = mix(0.5, 1.4, clamp(rock, 0.0, 1.0))*(1.0 - beach*0.6);
    N = normalize(N + vec3(b0 - bx, 0.0, b0 - bz)*bk);
    alb *= 0.92 + 0.16*b0;
  }
#endif
  // winter: snow everywhere but steep rock and water's edge
  float snw = snowCover(N, vWorld)*(1.0 - wet)*(1.0 - smoothstep(0.35, 0.6, slope));
  alb = mix(alb, SNOWC*(0.94 + 0.08*n3), snw); rough = mix(rough, 0.55, snw);
  alb *= 1.0 - 0.3*uWet*(1.0 - snw); rough = mix(rough, rough*0.45, uWet*(1.0 - snw));
  vec4 ov = overlayTint(d, f);
  alb = mix(alb, ov.rgb, ov.a*0.85);

  float sh = shadowAt(vWorld, N)*cloudShadow(vWorld);
  vec3 direct = shadeDirect(N, V, uLightDir, alb, rough, 0.0, uLightColor)*sh;
  direct += alb*streetLight(vWorld, N);
  direct += ov.rgb*ov.a*0.25*(0.3 + uNight*2.0);
  vec3 amb = shadeAmbient(N, V, alb, rough, 0.0);
  // map view: the map colour glows on its own, unshaded, so it reads in shadow, at night and from far off
  if (uOverlayCfg.z > 0.5 && ov.a > 0.01){ float k = clamp(ov.a*1.7, 0.0, 0.92); direct = mix(direct, ov.rgb*1.35, k); amb *= 1.0 - k; }
  if (uRefl > 0.5){
    oDirect = vec4(applyFog(direct + amb*0.9, vWorld)*ENC, 1.0);
    oAmbient = vec4(0.0);
  } else {
    oDirect = vec4(direct*ENC, 1.0);
    oAmbient = vec4(amb*ENC, 1.0);
  }
}
#endif
`;

  // ---------------------------------------------------------------- roads (instanced tiles)
  SH.roadVS = `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_uv;
in vec4 i_posRot; in vec4 i_scale; in vec4 i_color; in vec4 i_param;
out vec3 vWorld; out vec2 vL; out float vMaskF; out float vSeed; out float vRail; out float vRailMF;
void main(){
  vec3 wp = i_posRot.xyz + a_pos*TILE;
  vWorld = wp; vL = a_pos.xz*2.0; vMaskF = i_param.x; vSeed = i_param.y; vRail = i_param.z; vRailMF = i_param.w;
  gl_Position = uViewProj*vec4(wp, 1.0);
}
`;
  SH.roadFS = `
in vec3 vWorld; in vec2 vL; in float vMaskF; in float vSeed; in float vRail; in float vRailMF;
layout(location = 0) out vec4 oDirect;
layout(location = 1) out vec4 oAmbient;
uniform float uRefl;
uniform float uClipY;
float seg(float x, float w, float aa){ return 1.0 - smoothstep(w - aa, w + aa, abs(x)); }
void main(){
  vec2 p = vL; // -1..1 ; x east, y south
  int vMask = int(vMaskF + 0.5);
  bool cn = bitOn(vMask, 1), ce = bitOn(vMask, 2), cs = bitOn(vMask, 4), cw = bitOn(vMask, 8);
  int cnt = int(cn) + int(ce) + int(cs) + int(cw);
  bool hw = vRail > 1.5 && vRail < 2.5;
  float w = hw ? 0.97 : 0.70;
  float aa = fwidth(p.x)*1.2 + 1e-4;
  float asph = max(seg(p.x, w, aa)*seg(p.y, w, aa), 0.0);
  if (cn) asph = max(asph, seg(p.x, w, aa)*step(p.y, 0.0));
  if (cs) asph = max(asph, seg(p.x, w, aa)*step(0.0, p.y));
  if (ce) asph = max(asph, seg(p.y, w, aa)*step(0.0, p.x));
  if (cw) asph = max(asph, seg(p.y, w, aa)*step(p.x, 0.0));
#ifdef LITE
  float n = vnoise(vWorld.xz*6.0), n2 = vnoise(vWorld.xz*0.7 + 3.0);
#else
  float n = vnoise(vWorld.xz*6.0), n2 = fbm(vWorld.xz*0.7 + 3.0);
#endif
  vec3 asphalt = vec3(0.085, 0.088, 0.095)*(0.82 + 0.35*n)*(0.9 + 0.25*n2);
  if (hw) asphalt *= 0.82;
  vec3 walk = vec3(0.5, 0.49, 0.47)*(0.9 + 0.15*n);
  vec2 sg = fract(vWorld.xz*1.5);
  walk *= 0.9 + 0.1*step(0.06, min(sg.x, sg.y));
  vec3 alb = mix(walk, asphalt, asph);
  float curb = asph*(1.0 - asph)*4.0;
  alb = mix(alb, vec3(0.7), curb*0.5);
  float rough = mix(0.8, 0.62, asph);
  // markings
  float mark = 0.0;
  float dashY = step(0.5, fract(p.y*1.5 + 0.25)), dashX = step(0.5, fract(p.x*1.5 + 0.25));
  bool straightNS = cn && cs && !ce && !cw, straightEW = ce && cw && !cn && !cs;
  if (hw){
    // solid edge lines and dashed lines between the carriageway and the shoulder
    if (cn || cs){ float on = (cn && cs) ? 1.0 : (cn ? step(p.y, 0.0) : step(0.0, p.y)); mark = max(mark, on*(seg(abs(p.x) - 0.84, 0.02, aa) + seg(abs(p.x) - 0.58, 0.018, aa)*dashY)); }
    if (ce || cw){ float on = (ce && cw) ? 1.0 : (ce ? step(0.0, p.x) : step(p.x, 0.0)); mark = max(mark, on*(seg(abs(p.y) - 0.84, 0.02, aa) + seg(abs(p.y) - 0.58, 0.018, aa)*dashX)); }
  } else if (cnt <= 2){
    if (cn) mark = max(mark, seg(p.x, 0.025, aa)*step(p.y, 0.0)*dashY);
    if (cs) mark = max(mark, seg(p.x, 0.025, aa)*step(0.0, p.y)*dashY);
    if (ce) mark = max(mark, seg(p.y, 0.025, aa)*step(0.0, p.x)*dashX);
    if (cw) mark = max(mark, seg(p.y, 0.025, aa)*step(p.x, 0.0)*dashX);
    if (straightNS || straightEW){ }
  } else {
    // zebra crossings at each arm
    float zx = step(0.5, fract(p.x*6.0)), zy = step(0.5, fract(p.y*6.0));
    if (cn) mark = max(mark, zx*seg(p.x, 0.62, aa)*seg(p.y + 0.86, 0.1, aa));
    if (cs) mark = max(mark, zx*seg(p.x, 0.62, aa)*seg(p.y - 0.86, 0.1, aa));
    if (cw) mark = max(mark, zy*seg(p.y, 0.62, aa)*seg(p.x + 0.86, 0.1, aa));
    if (ce) mark = max(mark, zy*seg(p.y, 0.62, aa)*seg(p.x - 0.86, 0.1, aa));
  }
  vec3 markC = (cnt <= 2 && !hw) ? vec3(0.85, 0.65, 0.18) : vec3(0.85);
  alb = mix(alb, markC*(0.85 + 0.15*n), mark*asph*(0.75 + 0.25*n2));
  // tyre wear
  float wear = 0.0;
  if (cn || cs) wear += seg(abs(p.x) - 0.36, 0.08, 0.06);
  if (ce || cw) wear += seg(abs(p.y) - 0.36, 0.08, 0.06);
  alb *= 1.0 - 0.18*clamp(wear, 0.0, 1.0)*asph;
  if (vRail > 2.5){
    // level crossing: a dark panelled deck along the track, rails set flush with flangeway grooves, stop lines on the road
    int rm = int(vRailMF + 0.5);
    bool rns = bitOn(rm, 1) || bitOn(rm, 4);
    float u = rns ? p.x : p.y, along = rns ? p.y : p.x;
    float band = 1.0 - smoothstep(0.42 - aa, 0.46 + aa, abs(u));
    vec3 deck = vec3(0.17, 0.17, 0.18)*(0.85 + 0.3*n);
    float seam = 1.0 - smoothstep(0.004, 0.004 + aa*2.0, abs(fract(along*2.5) - 0.5) - 0.475);
    deck *= 1.0 - 0.4*seam;
    alb = mix(alb, deck, band);
    float groove = 1.0 - smoothstep(0.018, 0.018 + aa, abs(abs(u) - 0.115));
    alb = mix(alb, vec3(0.03), groove*band);
    float rl = 1.0 - smoothstep(0.014, 0.014 + aa*1.5, abs(abs(u) - 0.145));
    alb = mix(alb, vec3(0.66, 0.67, 0.7), rl*band);
    rough = mix(rough, 0.22, rl*band);
    float stopL = seg(abs(u) - 0.66, 0.035, aa)*seg(along, 0.68, aa);
    alb = mix(alb, vec3(0.88), stopL*asph);
    wear *= 1.0 - band;
  }
  // overlay + cursor
  vec2 tp = tileCoord(vWorld);
  ivec4 d = tileAt(ivec2(floor(tp)));
  vec4 ov = overlayTint(d, fract(tp));
  alb = mix(alb, ov.rgb, ov.a*0.7);
  vec3 N = vec3(0.0, 1.0, 0.0);
  if (vRail > 0.5 && vRail < 1.5){
    // railway: ballast bed, sleepers and two steel rails along straight arms or a quarter-circle curve
    float d = 9.0, sAl = 0.0;
    bool corner = cnt == 2 && !(cn && cs) && !(ce && cw);
    if (corner){
      vec2 q = p - vec2(ce ? 1.0 : -1.0, cs ? 1.0 : -1.0);
      d = abs(length(q) - 1.0); sAl = atan(q.y, q.x)*1.0;
    } else {
      bool ns = cn || cs || cnt == 0, ew = ce || cw;
      if (ns && (cnt != 1 || cn || cs)){ float dd = abs(p.x); bool on = (cn && cs) || cnt <= 1 || (cn && p.y <= 0.0) || (cs && p.y >= 0.0); if (on && dd < d){ d = dd; sAl = p.y; } }
      if (ew && (cnt != 1 || ce || cw)){ float dd = abs(p.y); bool on = (ce && cw) || cnt <= 1 || (ce && p.x >= 0.0) || (cw && p.x <= 0.0); if (on && dd < d){ d = dd; sAl = p.x; } }
      if (cnt >= 3) d = min(d, length(p));
    }
    float aR = fwidth(d) + 1e-4;
    float bed = 1.0 - smoothstep(0.42 - aR, 0.5 + aR, d);
    if (bed < 0.01) discard;
    float gr = vnoise(vWorld.xz*22.0);
    alb = vec3(0.36, 0.34, 0.31)*(0.7 + 0.5*gr);
    float sl = step(d, 0.3)*(1.0 - smoothstep(0.3, 0.42, abs(fract(sAl*3.6) - 0.5)*2.0));
    alb = mix(alb, vec3(0.48, 0.46, 0.43)*(0.9 + 0.2*n), sl);
    float rl = 1.0 - smoothstep(0.012, 0.012 + aR*1.5, abs(d - 0.145));
    alb = mix(alb, vec3(0.62, 0.63, 0.66), rl);
    rough = mix(mix(0.92, 0.7, sl), 0.2, rl);
    N = normalize(vec3(0.0, 1.0, 0.0) + vec3(gr - 0.5)*0.3*(1.0 - rl - sl));
    asph = 0.0; wear = 1.0;
  }
  float pud = 0.0;
#ifndef LITE
  // damp patches and puddles: darker, glossy, mirror the sky and the lamps
  pud = smoothstep(0.6 - 0.22*uWet, 0.7 - 0.2*uWet, fbm(vWorld.xz*0.42 + 11.0))*asph;
  alb = mix(alb, alb*0.5, pud);
  rough = mix(rough, 0.04, pud);
  vec2 gp = vWorld.xz*9.0;
  float g0 = vnoise(gp), gx = vnoise(gp + vec2(0.4, 0.0)), gz = vnoise(gp + vec2(0.0, 0.4));
  N = normalize(N + vec3(g0 - gx, 0.0, g0 - gz)*0.5*(1.0 - pud));
#endif
  alb *= 1.0 - 0.35*uWet; rough = mix(rough, 0.08, uWet*0.8*asph);
  if (uSnow > 0.01){
    float sn = vnoise(vWorld.xz*3.0);
    float bank = uSnow*(1.0 - asph)*smoothstep(0.3, 0.6, sn + 0.35);
    float slush = uSnow*asph*smoothstep(0.55, 0.8, sn + 0.2*vnoise(vWorld.xz*13.0))*(1.0 - clamp(wear, 0.0, 1.0));
    alb = mix(alb, SNOWC, bank); alb = mix(alb, SNOWC*0.55, slush*0.6);
    rough = mix(rough, 0.6, bank); rough = mix(rough, 0.25, slush*0.5);
  }
  vec3 V = normalize(uCamPos - vWorld);
  float sh = shadowAt(vWorld, N)*cloudShadow(vWorld);
  vec3 direct = shadeDirect(N, V, uLightDir, alb, rough, 0.0, uLightColor)*sh;
  vec3 sl = streetLight(vWorld, N);
  direct += alb*sl + sl*(0.02*asph + 0.35*pud); // lamp pools glint on wet asphalt
  vec3 amb = shadeAmbient(N, V, alb, rough, 0.0);
  if (uOverlayCfg.z > 0.5 && ov.a > 0.01){ float k = clamp(ov.a*1.5, 0.0, 0.85); direct = mix(direct, ov.rgb*1.2, k); amb *= 1.0 - k; }
  if (uRefl > 0.5){ oDirect = vec4(applyFog(direct + amb*0.9, vWorld)*ENC, 1.0); oAmbient = vec4(0.0); }
  else { oDirect = vec4(direct*ENC, 1.0); oAmbient = vec4(amb*ENC, 1.0); }
}
`;

  // ---------------------------------------------------------------- SSAO (half res) + bilateral blur
  SH.fsVS = `
in vec2 a_pos;
out vec2 vUv;
void main(){ vUv = a_pos*0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }
`;
  SH.ssaoFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uDepth;
uniform mat4 uInvProj;
uniform vec2 uTexel;
uniform float uRadius;
#ifndef AO_SAMPLES
#define AO_SAMPLES 8
#endif
vec3 viewPos(vec2 uv){
  float d = textureLod(uDepth, uv, 0.0).r;
  vec4 p = uInvProj*vec4(uv*2.0 - 1.0, d*2.0 - 1.0, 1.0);
  return p.xyz/p.w;
}
void main(){
  float d0 = textureLod(uDepth, vUv, 0.0).r;
  if (d0 >= 1.0){ oColor = vec4(1.0); return; }
  vec3 P = viewPos(vUv);
  vec3 pr = viewPos(vUv + vec2(uTexel.x, 0.0)), pl = viewPos(vUv - vec2(uTexel.x, 0.0));
  vec3 pu = viewPos(vUv + vec2(0.0, uTexel.y)), pd = viewPos(vUv - vec2(0.0, uTexel.y));
  vec3 dx = abs(pr.z - P.z) < abs(pl.z - P.z) ? pr - P : P - pl;
  vec3 dy = abs(pu.z - P.z) < abs(pd.z - P.z) ? pu - P : P - pd;
  vec3 N = normalize(cross(dx, dy));
  float ang = hash12(gl_FragCoord.xy)*6.2831853;
  vec3 rv = vec3(cos(ang), sin(ang), 0.0);
  vec3 T = normalize(rv - N*dot(rv, N));
  vec3 B = cross(N, T);
  float occ = 0.0;
  float rad = uRadius*(1.0 + max(-P.z, 0.0)*0.012);
  for (int i = 0; i < AO_SAMPLES; i++){
    float fi = float(i);
    float t = (fi + 0.5)/float(AO_SAMPLES);
    float a = fi*2.39996323;
    float r = sqrt(t);
    float z = sqrt(max(1.0 - t, 0.0));
    vec3 sdir = vec3(cos(a)*r, sin(a)*r, z);
    float sc = mix(0.15, 1.0, t*t);
    vec3 S = P + (T*sdir.x + B*sdir.y + N*sdir.z)*rad*sc;
    vec4 cp = uProj*vec4(S, 1.0);
    vec2 suv = cp.xy/cp.w*0.5 + 0.5;
    float sz = viewPos(suv).z;
    float range = smoothstep(0.0, 1.0, rad/abs(P.z - sz));
    occ += (sz >= S.z + 0.04 ? 1.0 : 0.0)*range;
  }
  float ao = 1.0 - occ/float(AO_SAMPLES);
  oColor = vec4(pow(clamp(ao, 0.0, 1.0), 1.6), 0.0, 0.0, 1.0);
}
`;
  SH.blurFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uAO;
uniform sampler2D uDepth;
uniform vec2 uTexel;
uniform vec2 uNF;
float lin(float d){ float z = d*2.0 - 1.0; return 2.0*uNF.x*uNF.y/(uNF.y + uNF.x - z*(uNF.y - uNF.x)); }
void main(){
  float dc = lin(textureLod(uDepth, vUv, 0.0).r);
  float s = 0.0, w = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++){
    vec2 o = vec2(float(i), float(j))*uTexel;
    float ds = lin(textureLod(uDepth, vUv + o, 0.0).r);
    float ww = exp(-abs(ds - dc)/(dc*0.02 + 0.05)) * (1.0 - 0.1*(abs(float(i)) + abs(float(j))));
    s += textureLod(uAO, vUv + o, 0.0).r*ww; w += ww;
  }
  oColor = vec4(s/max(w, 1e-4), 0.0, 0.0, 1.0);
}
`;

  // ---------------------------------------------------------------- resolve: combine, AO, sky, fog, linear depth
  SH.resolveFS = `
in vec2 vUv;
layout(location = 0) out vec4 oColor;
layout(location = 1) out vec4 oLin;
uniform sampler2D uDirect;
uniform sampler2D uAmbient;
uniform sampler2D uAO;
uniform sampler2D uDepth;
uniform mat4 uInvViewProj;
uniform float uAOOn;
uniform vec2 uNF;
vec2 packDepth(float v){ v = clamp(v, 0.0, 0.99998); float a = floor(v*255.0)/255.0; return vec2(a, fract((v - a)*255.0)); }
void main(){
  float d = textureLod(uDepth, vUv, 0.0).r;
  vec4 ndc = vec4(vUv*2.0 - 1.0, d*2.0 - 1.0, 1.0);
  vec4 wp = uInvViewProj*ndc; wp.xyz /= wp.w;
  vec3 col;
  float lin;
  if (d >= 1.0){
    vec4 far = uInvViewProj*vec4(vUv*2.0 - 1.0, 1.0, 1.0); far.xyz /= far.w;
    vec3 dir = normalize(far.xyz - uCamPos);
    col = skyFull(dir);
    lin = 1.0;
  } else {
    float ao = uAOOn > 0.5 ? textureLod(uAO, vUv, 0.0).r : 1.0;
    vec3 dc = textureLod(uDirect, vUv, 0.0).rgb/ENC;
    vec3 am = textureLod(uAmbient, vUv, 0.0).rgb/ENC;
    col = dc*mix(1.0, ao, 0.35) + am*ao;
    col = applyFog(col, wp.xyz);
    float z = d*2.0 - 1.0;
    float vz = 2.0*uNF.x*uNF.y/(uNF.y + uNF.x - z*(uNF.y - uNF.x));
    lin = vz/uNF.y;
  }
  oColor = vec4(col*ENC, 1.0);
  oLin = vec4(packDepth(lin), 0.0, 1.0);
}
`;

  // ---------------------------------------------------------------- atmosphere look-up (128x64, rendered each frame)
  SH.skyLutFS = `
in vec2 vUv;
out vec4 oColor;
const float RP = 6371.0;
const float RA = 6431.0;
const vec3 KR = vec3(5.802e-3, 13.558e-3, 33.1e-3);
const float KM = 3.996e-3;
const float KMX = 4.44e-3;
const vec3 KO = vec3(0.650e-3, 1.881e-3, 0.085e-3);
vec2 rsi(vec3 r0, vec3 rd, float sr){
  float b = dot(rd, r0), c = dot(r0, r0) - sr*sr, d = b*b - c;
  if (d < 0.0) return vec2(1e5, -1e5);
  float q = sqrt(d);
  return vec2(-b - q, -b + q);
}
vec3 dens(float h){ return vec3(exp(-h/8.0), exp(-h/1.2), max(0.0, 1.0 - abs(h - 25.0)/15.0)); }
vec3 ext(vec3 d){ return KR*d.x + vec3(KMX*d.y) + KO*d.z; }
vec3 transm(vec3 P, vec3 s){
  float L = rsi(P, s, RA).y;
  float st = L/6.0;
  vec3 a = vec3(0.0);
  for (int j = 0; j < 6; j++){
    vec3 Q = P + s*((float(j) + 0.5)*st);
    float h = length(Q) - RP;
    if (h < 0.0) return vec3(0.0);
    a += ext(dens(h))*st;
  }
  return exp(-a);
}
void main(){
  float u = vUv.x, v = vUv.y;
  float sv = (v - 0.5)*2.0;
  float e = sign(sv)*sv*sv*1.5707963;
  float az = (u - 0.5)*6.2831853;
  vec3 r = vec3(cos(e)*cos(az), sin(e), cos(e)*sin(az));
  vec3 s = normalize(uSunDir);
  vec3 r0 = vec3(0.0, RP + 0.2, 0.0);
  float tmax = rsi(r0, r, RA).y;
  vec2 g = rsi(r0, r, RP);
  if (g.x > 0.0) tmax = min(tmax, g.x);
  float mu = dot(r, s), mm = mu*mu, G = 0.8, gg = G*G;
  float pR = 3.0/(16.0*PI)*(1.0 + mm);
  float pM = 3.0/(8.0*PI)*((1.0 - gg)*(mm + 1.0))/(pow(1.0 + gg - 2.0*mu*G, 1.5)*(2.0 + gg));
  vec3 L = vec3(0.0), od = vec3(0.0);
  float tp = 0.0;
  for (int i = 0; i < 16; i++){
    float f1 = (float(i) + 1.0)/16.0;
    float t1 = tmax*f1*f1;
    float dt = t1 - tp, tm = 0.5*(tp + t1);
    tp = t1;
    vec3 P = r0 + r*tm;
    vec3 d = dens(length(P) - RP);
    od += ext(d)*dt*0.5;
    L += (pR*KR*d.x + vec3(pM*KM*d.y))*dt*transm(P, s)*exp(-od);
    od += ext(d)*dt*0.5;
  }
  vec3 c = L*20.0;
  oColor = vec4(sqrt(clamp(c/16.0, 0.0, 1.0)), 1.0);
}
`;

  // ---------------------------------------------------------------- vehicle ground effects
  // mode 0: soft contact shadow under every car (multiplied in); mode 1: headlight pools on the road (added)
  SH.carfxVS = `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_uv;
in vec4 i_posRot; in vec4 i_scale; in vec4 i_color; in vec4 i_param;
uniform float uMode;
out vec2 vQ; out vec3 vWorld; out float vF; out float vLed;
void main(){
  vec4 cd = carDims(int(floor(i_scale.w + 0.01) + 0.5));
  float hl = cd.x*CARK, hw = cd.y*CARK, s = i_scale.x;
  vec2 q = a_pos.xz + 0.5;
  vec2 lp = uMode < 0.5 ? vec2((q.x - 0.5)*hw*2.0*1.5, (q.y - 0.5)*hl*2.0*1.18)
                        : vec2((q.x - 0.5)*(0.5 + 1.1*q.y)*1.0, hl*0.92 + q.y*2.4);
  lp *= s;
  float c = cos(i_posRot.w), sn = sin(i_posRot.w);
  vec3 wp = vec3(c*lp.x + sn*lp.y, 0.006, -sn*lp.x + c*lp.y) + i_posRot.xyz;
  vQ = q; vWorld = wp; vF = s; vLed = fract(i_param.x*7.7);
  gl_Position = uViewProj*vec4(wp, 1.0);
  if (uMode > 0.5 && (i_param.z < 0.5 || uNight < 0.05)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
  SH.carfxFS = `
in vec2 vQ; in vec3 vWorld; in float vF; in float vLed;
out vec4 oColor;
uniform float uMode;
void main(){
  float fogT = exp(-length(vWorld - uCamPos)*0.006);
  if (uMode < 0.5){
    vec2 d = (vQ - 0.5)*2.0;
    float e = length(d*vec2(1.0, 0.94));
    float sh = pow(1.0 - smoothstep(0.35, 1.0, e), 1.5)*0.62*vF*vF*fogT;
    oColor = vec4(vec3(1.0 - sh), 1.0);
  } else {
    float z = vQ.y, x = (vQ.x - 0.5)*2.0;
    float lat = exp(-x*x*2.2)*(1.0 - smoothstep(0.75, 1.0, abs(x)));
    float along = smoothstep(0.0, 0.1, z)*pow(1.0 - z, 1.4)*(1.0 + 1.5*exp(-z*6.0));
    float I = lat*along*smoothstep(0.05, 0.5, uNight)*0.9*vF;
    vec3 col = mix(vec3(1.0, 0.85, 0.62), vec3(0.86, 0.93, 1.0), step(0.45, vLed));
    oColor = vec4(col*I*fogT*ENC, 1.0);
  }
}
`;

  // ---------------------------------------------------------------- sun shafts (screen-space radial scattering, half res)
  SH.shaftsFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uDepth;
uniform sampler2D uSrc;
uniform vec2 uSunUV;
uniform float uStr;
void main(){
  vec2 delta = (vUv - uSunUV)*(0.85/40.0);
  vec2 uv = vUv - delta*hash12(gl_FragCoord.xy);
  float illum = 1.0;
  vec3 acc = vec3(0.0);
  for (int i = 0; i < 40; i++){
    uv -= delta;
    vec2 c = clamp(uv, vec2(0.001), vec2(0.999));
    float d = textureLod(uDepth, c, 0.0).r;
    vec3 s = d >= 0.99999 ? min(textureLod(uSrc, c, 0.0).rgb/ENC, vec3(5.0)) : vec3(0.0);
    acc += s*illum;
    illum *= 0.962;
  }
  float r = length((vUv - uSunUV)*vec2(1.7, 1.0));
  oColor = vec4(acc/40.0*uStr*exp(-r*1.4)*ENC, 1.0);
}
`;

  // ---------------------------------------------------------------- reflection sky (fills reflection target before scene)
  SH.skyFS = `
in vec2 vUv;
layout(location = 0) out vec4 oColor;
uniform mat4 uInvViewProj;
void main(){
  vec4 far = uInvViewProj*vec4(vUv*2.0 - 1.0, 1.0, 1.0); far.xyz /= far.w;
  vec3 dir = normalize(far.xyz - uCamPos);
  oColor = vec4(skyFull(dir)*ENC, 1.0);
}
`;

  // ---------------------------------------------------------------- water
  SH.waterVS = `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_uv;
out vec3 vWorld; out float vViewZ;
void main(){
  vec3 wp = vec3(a_pos.x + uCamPos.x, uWaterY, a_pos.z + uCamPos.z);
  vWorld = wp;
  vViewZ = -(uView*vec4(wp, 1.0)).z;
  gl_Position = uViewProj*vec4(wp, 1.0);
}
`;
  SH.waterFS = `
in vec3 vWorld; in float vViewZ;
layout(location = 0) out vec4 oColor;
uniform sampler2D uScene;
uniform sampler2D uLin;
uniform sampler2D uReflTex;
uniform sampler2D uWaterN;
uniform mat4 uReflVP;
uniform float uReflOn;
uniform vec2 uNF;
uniform vec2 uRes;
float unpackDepth(vec2 v){ return v.x + v.y/255.0; }
void main(){
  vec2 suv = gl_FragCoord.xy/uRes;
  vec2 p = vWorld.xz;
  vec3 n1 = texture(uWaterN, p*0.045 + uTime*vec2(0.012, 0.007)).xyz*2.0 - 1.0;
  vec3 n2 = texture(uWaterN, p*0.11 - uTime*vec2(0.018, -0.011)).xyz*2.0 - 1.0;
  vec3 n3 = texture(uWaterN, p*0.31 + uTime*vec2(-0.03, 0.025)).xyz*2.0 - 1.0;
  vec3 nt = n1*0.5 + n2*0.35 + n3*0.25;
  float dist = length(vWorld - uCamPos);
  float calm = mix(1.0, 0.35, smoothstep(30.0, 300.0, dist));
  vec3 N = normalize(vec3(nt.x*calm*0.6, 1.0, nt.y*calm*0.6));
  vec3 V = normalize(uCamPos - vWorld);
  vec3 deep = mix(vec3(0.004, 0.02, 0.03), vec3(0.01, 0.045, 0.06), smoothstep(0.0, 0.6, uLightDir.y))*(uAmbSky*1.6 + 0.02);
#ifdef GL1
  float thick = 3.0;
  vec3 under = deep;
  vec3 refr = deep;
#else
  float sceneZ = unpackDepth(texture(uLin, suv).rg)*uNF.y;
  float thick = max(sceneZ - vViewZ, 0.0);
  // refraction
  vec2 roff = N.xz*0.035*clamp(thick*0.4, 0.0, 1.0);
  vec2 ruv = clamp(suv + roff, vec2(0.001), vec2(0.999));
  float rz = unpackDepth(texture(uLin, ruv).rg)*uNF.y;
  if (rz < vViewZ) ruv = suv;
  float rthick = max(unpackDepth(texture(uLin, ruv).rg)*uNF.y - vViewZ, 0.0);
  vec3 under = texture(uScene, ruv).rgb/ENC;
  vec3 absorb = exp(-vec3(0.45, 0.16, 0.10)*rthick*1.4);
  vec3 refr = mix(deep, under, absorb);
#endif
  // reflection
  vec3 R = reflect(-V, N);
  vec3 refl;
  if (uReflOn > 0.5){
    vec4 rc = uReflVP*vec4(vWorld, 1.0);
    vec2 ruv2 = rc.xy/rc.w*0.5 + 0.5 + N.xz*0.05;
    refl = texture(uReflTex, clamp(ruv2, vec2(0.002), vec2(0.998))).rgb/ENC;
  } else {
#ifdef LITE
    refl = skyBase(normalize(vec3(R.x, max(R.y, 0.01), R.z)));
#else
    refl = skyFull(normalize(vec3(R.x, max(R.y, 0.01), R.z)));
#endif
  }
  float NoV = max(dot(N, V), 0.0);
  float F = 0.02 + 0.98*pow(1.0 - NoV, 5.0);
  vec3 col = mix(refr, refl, F);
  // sun / moon glint
  vec3 H = normalize(V + uLightDir);
  float spec = pow(max(dot(N, H), 0.0), 900.0)*60.0 + pow(max(dot(N, H), 0.0), 120.0)*1.2;
  col += uLightColor*spec*smoothstep(0.0, 0.1, uLightDir.y + 0.05);
  // foam at shorelines
  float fn = vnoise(p*3.0 + uTime*0.4) *0.6 + vnoise(p*7.0 - uTime*0.3)*0.4;
  float foam = (1.0 - smoothstep(0.0, 0.45 + fn*0.25, thick))*smoothstep(0.35, 0.65, fn + 0.25*sin(thick*12.0 - uTime*2.0));
  vec3 foamC = (uAmbSky*1.1 + uLightColor*max(uLightDir.y, 0.0)*0.35)*0.9;
  col = mix(col, foamC, foam*0.8);
  // soft edge with shore
  float edge = smoothstep(0.0, 0.08, thick);
  col = applyFog(col, vWorld);
#ifdef GL1
  // no scene copy in WebGL1: blend over the terrain, shallow water lets more show through
  oColor = vec4(col*ENC*(0.55 + 0.45*F), 0.55 + 0.45*F);
#else
  col = mix(under, col, edge);
  oColor = vec4(col*ENC, 1.0);
#endif
}
`;

  // ---------------------------------------------------------------- smoke / steam billboards
  SH.smokeVS = `
in vec3 a_pos; in vec3 a_nrm; in vec3 a_uv;
in vec4 i_posRot; in vec4 i_scale; in vec4 i_color; in vec4 i_param;
out vec2 vQ; out float vAlpha; out vec3 vWorld; out float vViewZ; out float vSeed; out vec3 vTint; out float vGlow;
void main(){
  vec3 right = vec3(uView[0][0], uView[1][0], uView[2][0]);
  vec3 up = vec3(uView[0][1], uView[1][1], uView[2][1]);
  float sz = i_posRot.w;
  float a = i_scale.z*6.2831;
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a))*a_pos.xy;
  vec3 wp = i_posRot.xyz + (right*q.x + up*q.y)*sz;
  vQ = a_pos.xy; vAlpha = i_scale.x; vSeed = i_scale.z; vTint = i_color.rgb; vGlow = i_color.a;
  vWorld = wp; vViewZ = -(uView*vec4(wp, 1.0)).z;
  gl_Position = uViewProj*vec4(wp, 1.0);
}
`;
  SH.smokeFS = `
in vec2 vQ; in float vAlpha; in vec3 vWorld; in float vViewZ; in float vSeed; in vec3 vTint; in float vGlow;
layout(location = 0) out vec4 oColor;
uniform sampler2D uLin;
uniform vec2 uNF;
uniform vec2 uRes;
float unpackDepth(vec2 v){ return v.x + v.y/255.0; }
void main(){
  float r = length(vQ);
  float n = fbm(vQ*1.7 + vSeed*30.0 + uTime*0.15);
  float a = smoothstep(1.0, 0.25, r + (n - 0.5)*0.7)*vAlpha;
#ifndef GL1
  float sceneZ = unpackDepth(texture(uLin, gl_FragCoord.xy/uRes).rg)*uNF.y;
  a *= clamp((sceneZ - vViewZ)*0.8, 0.0, 1.0);
#endif
  if (a < 0.003) discard;
  vec3 N = normalize(vec3(vQ*0.8, 1.0));
  float lit = 0.55 + 0.45*clamp(dot(vec3(vQ.x, vQ.y, 0.6), uLightDir) + 0.4, 0.0, 1.0);
  vec3 col = vTint*(uAmbSky*1.3 + uLightColor*0.35*lit) + vec3(1.0, 0.5, 0.25)*uCityGlow*uNight*0.15;
  col = mix(col, vTint*(3.0 + 3.0*(1.0 - r)), vGlow);   // flames give their own light
  col = applyFog(col, vWorld);
  oColor = vec4(col*a*ENC, a);
}
`;

  // ---------------------------------------------------------------- bloom
  SH.bloomDownFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uPrefilter;
uniform float uThreshold;
vec3 s(vec2 o){ return textureLod(uSrc, vUv + o*uTexel, 0.0).rgb; }
void main(){
  vec3 a = s(vec2(-2, 2)), b = s(vec2(0, 2)), c = s(vec2(2, 2));
  vec3 d = s(vec2(-2, 0)), e = s(vec2(0, 0)), f = s(vec2(2, 0));
  vec3 g = s(vec2(-2, -2)), h = s(vec2(0, -2)), i = s(vec2(2, -2));
  vec3 j = s(vec2(-1, 1)), k = s(vec2(1, 1)), l = s(vec2(-1, -1)), m = s(vec2(1, -1));
  vec3 col = e*0.125 + (a + c + g + i)*0.03125 + (b + d + f + h)*0.0625 + (j + k + l + m)*0.125;
  if (uPrefilter > 0.5){
    col /= ENC;
    float br = max(col.r, max(col.g, col.b));
    float knee = uThreshold*0.6;
    float soft = clamp(br - uThreshold + knee, 0.0, 2.0*knee);
    soft = soft*soft/(4.0*knee + 1e-4);
    float contrib = max(soft, br - uThreshold)/max(br, 1e-4);
    col = min(col*contrib, vec3(40.0))*ENC;
  }
  oColor = vec4(col, 1.0);
}
`;
  SH.bloomUpFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uScatter;
void main(){
  vec3 c = vec3(0.0);
  c += textureLod(uSrc, vUv + vec2(-1, -1)*uTexel, 0.0).rgb;
  c += textureLod(uSrc, vUv + vec2(0, -1)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv + vec2(1, -1)*uTexel, 0.0).rgb;
  c += textureLod(uSrc, vUv + vec2(-1, 0)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv, 0.0).rgb*4.0;
  c += textureLod(uSrc, vUv + vec2(1, 0)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv + vec2(-1, 1)*uTexel, 0.0).rgb;
  c += textureLod(uSrc, vUv + vec2(0, 1)*uTexel, 0.0).rgb*2.0;
  c += textureLod(uSrc, vUv + vec2(1, 1)*uTexel, 0.0).rgb;
  oColor = vec4(c/16.0*uScatter, 1.0);
}
`;

  // ---------------------------------------------------------------- tone map + grade
  SH.postFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uHDR;
uniform sampler2D uBloom;
uniform float uExposure;
uniform float uBloomStr;
uniform float uBloomOn;
uniform float uAspect;
uniform float uSnowFall;
uniform float uRain;
vec3 acesFit(vec3 v){
  const mat3 i = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
  const mat3 o = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
  v = i*v;
  vec3 a = v*(v + 0.0245786) - 0.000090537;
  vec3 b = v*(0.983729*v + 0.4329510) + 0.238081;
  return clamp(o*(a/b), 0.0, 1.0);
}
void main(){
  vec3 c = textureLod(uHDR, vUv, 0.0).rgb/ENC;
  if (uBloomOn > 0.5) c += textureLod(uBloom, vUv, 0.0).rgb/ENC*uBloomStr;
  c *= uExposure;
  // gentle split toning: cool shadows, warm highlights
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, c*vec3(0.92, 0.98, 1.08), (1.0 - smoothstep(0.0, 0.35, l))*0.4*(1.0 - uVivid*0.6));
  c = mix(vec3(l), c, 1.0 + 0.28*uVivid);
  c = acesFit(max(c, vec3(0.0)));
  c = pow(c, vec3(1.0/2.2));
  // saturation, toy-like contrast, vignette
  float g = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(g), c, 1.08 + 0.14*uVivid);
  c = mix(c, c*c*(3.0 - 2.0*c), 0.22*uVivid);
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot(q, q)*mix(0.55, 0.32, uVivid);
  // falling snow, three depth layers
  if (uSnowFall > 0.01){
    float fl = 0.0;
    for (int k = 0; k < 3; k++){
      float fk = float(k);
      float sc = 16.0 + fk*13.0;
      vec2 p = vUv*vec2(uAspect, 1.0)*sc + vec2(sin(uTime*0.35 + fk*2.0)*0.8 + uTime*0.15, uTime*(1.25 - fk*0.28));
      vec2 id = floor(p);
      vec2 o = hash22(id + fk*7.0) - 0.5;
      float r = mix(0.11, 0.05, fk*0.5);
      fl += (1.0 - smoothstep(r*0.35, r, length(fract(p) - 0.5 - o*0.6)))*step(0.45, hash12(id*1.7 + fk))*mix(0.95, 0.5, fk*0.5);
    }
    c = mix(c, vec3(0.96, 0.98, 1.0), clamp(fl, 0.0, 1.0)*0.75*uSnowFall);
  }
  // rain: slanted streaks in three depth layers
  if (uRain > 0.01){
    float rs = 0.0;
    for (int k = 0; k < 3; k++){
      float fk = float(k);
      float sc = 34.0 + fk*30.0;
      vec2 p = vec2((vUv.x*uAspect + vUv.y*0.18)*sc, vUv.y*sc*0.1 + uTime*(4.5 + fk*1.6));
      vec2 id = floor(p);
      float h = hash12(id + fk*19.0);
      vec2 f = fract(p);
      float line = step(1.0 - 0.22*uRain, h)*(1.0 - smoothstep(0.03, 0.09, abs(f.x - 0.5 - (h - 0.5)*0.6)))*smoothstep(0.0, 0.5, f.y)*(1.0 - smoothstep(0.55, 1.0, f.y));
      rs += line*mix(0.9, 0.45, fk*0.5);
    }
    c = mix(c, vec3(0.72, 0.78, 0.86), clamp(rs, 0.0, 1.0)*0.3*uRain);
    c = mix(c, c*vec3(0.92, 0.95, 1.0), uRain*0.25);
  }
  c += (hash12(gl_FragCoord.xy + fract(uTime)*91.0) - 0.5)/255.0;
  oColor = vec4(c, dot(c, vec3(0.299, 0.587, 0.114)));
}
`;
  SH.fxaaFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uLDR;
uniform vec2 uTexel;
void main(){
  vec3 rgbM = textureLod(uLDR, vUv, 0.0).rgb;
  float lM = textureLod(uLDR, vUv, 0.0).a;
  float lNW = textureLod(uLDR, vUv + vec2(-1.0, -1.0)*uTexel, 0.0).a;
  float lNE = textureLod(uLDR, vUv + vec2(1.0, -1.0)*uTexel, 0.0).a;
  float lSW = textureLod(uLDR, vUv + vec2(-1.0, 1.0)*uTexel, 0.0).a;
  float lSE = textureLod(uLDR, vUv + vec2(1.0, 1.0)*uTexel, 0.0).a;
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
  float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (lMax - lMin < max(0.0312, lMax*0.125)){ oColor = vec4(rgbM, 1.0); return; }
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
  float red = max((lNW + lNE + lSW + lSE)*0.03125, 1.0/128.0);
  float rcp = 1.0/(min(abs(dir.x), abs(dir.y)) + red);
  dir = clamp(dir*rcp, vec2(-8.0), vec2(8.0))*uTexel;
  vec3 a = 0.5*(textureLod(uLDR, vUv + dir*(1.0/3.0 - 0.5), 0.0).rgb + textureLod(uLDR, vUv + dir*(2.0/3.0 - 0.5), 0.0).rgb);
  vec3 b = a*0.5 + 0.25*(textureLod(uLDR, vUv - dir*0.5, 0.0).rgb + textureLod(uLDR, vUv + dir*0.5, 0.0).rgb);
  float lB = dot(b, vec3(0.299, 0.587, 0.114));
  oColor = vec4((lB < lMin || lB > lMax) ? a : b, 1.0);
}
`;
  SH.copyFS = `
in vec2 vUv;
out vec4 oColor;
uniform sampler2D uSrc;
void main(){ oColor = vec4(textureLod(uSrc, vUv, 0.0).rgb, 1.0); }
`;

  SH.common += SH.carGLSL;
  LM.SH = SH;
})(window.LM);
