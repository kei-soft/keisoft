// Lumenmere — frame graph: shadows → reflection → G-pass → SSAO → resolve(sky/fog) → water → particles → bloom → tonemap → FXAA
'use strict';
(function (LM) {
  const N = LM.N;
  const LAYOUT = [{ size: 3 }, { size: 3 }, { size: 3 }];
  const INST = [{ size: 4 }, { size: 4 }, { size: 4 }, { size: 4 }];
  const ATTR = ['a_pos', 'a_nrm', 'a_uv', 'i_posRot', 'i_scale', 'i_color', 'i_param'];

  LM.QUALITY = [
    { id: 'low', scale: 0.6, dprCap: 1.5, shadow: 1024, taps: 4, ao: 0, refl: 0, bloom: 3, fxaa: 0, lite: 1 },
    { id: 'med', scale: 0.75, dprCap: 2, shadow: 1536, taps: 6, ao: 8, refl: 0, bloom: 4, fxaa: 1, lite: 1 },
    { id: 'high', scale: 1.0, dprCap: 2, shadow: 2048, taps: 12, ao: 12, refl: 0.45, bloom: 5, fxaa: 1 },
    { id: 'ultra', scale: 1.0, dprCap: 3, shadow: 3072, taps: 16, ao: 16, refl: 0.6, bloom: 6, fxaa: 1 },
  ];

  // program table (also read by the offline shader checker)
  LM.programTable = (q, enc, gl1) => {
    const E0 = 'ENC ' + enc.toFixed(4);
    const E = q.lite ? E0 + '\n#define LITE 1' : E0;
    const all = [
      ['object', 'objectVS', 'objectFS', [E, 'SHADOW_TAPS ' + q.taps]],
      ['objectShadow', 'objectVS', 'objectFS', [E, 'SHADOW']],
      ['terrain', 'terrainVS', 'terrainFS', [E, 'SHADOW_TAPS ' + q.taps]],
      ['terrainShadow', 'terrainVS', 'terrainFS', [E, 'SHADOW']],
      ['road', 'roadVS', 'roadFS', [E, 'SHADOW_TAPS ' + Math.max(4, q.taps / 2)]],
      ['ssao', 'fsVS', 'ssaoFS', [E, 'AO_SAMPLES ' + Math.max(4, q.ao)]],
      ['blur', 'fsVS', 'blurFS', [E]],
      ['resolve', 'fsVS', 'resolveFS', [E]],
      ['sky', 'fsVS', 'skyFS', [E]],
      ['water', 'waterVS', 'waterFS', [E]],
      ['smoke', 'smokeVS', 'smokeFS', [E]],
      ['bloomDown', 'fsVS', 'bloomDownFS', [E]],
      ['bloomUp', 'fsVS', 'bloomUpFS', [E]],
      ['post', 'fsVS', 'postFS', [E]],
      ['fxaa', 'fsVS', 'fxaaFS', [E]],
      ['copy', 'fsVS', 'copyFS', [E]],
      ['skylut', 'fsVS', 'skyLutFS', [E]],
      ['shafts', 'fsVS', 'shaftsFS', [E]],
      ['carfx', 'carfxVS', 'carfxFS', [E]],
    ];
    return gl1 ? all.filter(p => !['ssao', 'blur', 'resolve', 'shafts'].includes(p[0])) : all;
  };

  class Renderer {
    constructor(canvas, mode) {
      const attrs = { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
      let gl = mode === 'gl1' ? null : canvas.getContext('webgl2', attrs);
      if (!gl) gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
      if (!gl) throw new Error('WebGL not available');
      this.canvas = canvas;
      this.gl = gl;
      this.glx = new LM.GLX(gl);
      this.gl1 = this.glx.gl1;
      this.enc = this.gl1 ? (this.glx.hdrOpts().type === gl.UNSIGNED_BYTE ? 0.125 : 1.0) : (this.glx.floatRT ? 1.0 : 0.125);
      this.flags = { shadows: true, ao: true, refl: true, bloom: true, shafts: true };
      this.look = { style: 'vivid', season: 'auto' };
      this.t0 = performance.now();
      this.makeTextures();
      this.makeMeshes();
      this.q = null;
      this.scaleMul = 1;
      this.lastData = -1;
      this.sceneVer = -1;
    }

    makeTextures() {
      const gl = this.gl, glx = this.glx;
      // random noise (value noise is built in the shader with smooth interpolation)
      const S = 256, nd = new Uint8Array(S * S * 4);
      const r = LM.rng(12345);
      for (let i = 0; i < nd.length; i++) nd[i] = (r() * 256) | 0;
      this.noiseTex = glx.texture(S, S, { data: nd, wrap: gl.REPEAT, filter: gl.LINEAR });
      // tileable water normal map
      const W = 256, hgt = new Float32Array(W * W);
      const wn = (x, y, p, s) => { // periodic value noise
        const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const h = (a, b) => LM.hash2(((a % p) + p) % p, ((b % p) + p) % p, s);
        return LM.lerp(LM.lerp(h(xi, yi), h(xi + 1, yi), u), LM.lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
      };
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        let v = 0, a = 0.5, f = 8;
        for (let o = 0; o < 5; o++) { v += a * wn(x / W * f, y / W * f, f, 31 + o); a *= 0.5; f *= 2; }
        // sharpen crests a little
        hgt[y * W + x] = 1 - Math.abs(v - 0.5) * 1.6;
      }
      const wd = new Uint8Array(W * W * 4);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const hx = hgt[y * W + ((x + 1) % W)] - hgt[y * W + ((x - 1 + W) % W)];
        const hy = hgt[((y + 1) % W) * W + x] - hgt[((y - 1 + W) % W) * W + x];
        const n = LM.v3.norm([-hx * 6, -hy * 6, 1]);
        const o = (y * W + x) * 4;
        wd[o] = (n[0] * 0.5 + 0.5) * 255; wd[o + 1] = (n[1] * 0.5 + 0.5) * 255; wd[o + 2] = (n[2] * 0.5 + 0.5) * 255; wd[o + 3] = hgt[y * W + x] * 255;
      }
      this.waterNTex = glx.texture(W, W, { data: wd, wrap: gl.REPEAT, filter: gl.LINEAR, mip: true });
      this.dataTex = glx.texture(N, N, { filter: gl.NEAREST });
      this.blackTex = glx.texture(1, 1, { data: new Uint8Array([0, 0, 0, 255]) });
      this.skyLutFBO = glx.fbo(128, 64, [{ wrapS: gl.REPEAT, filter: gl.LINEAR }], null);
      this.whiteTex = glx.texture(1, 1, { data: new Uint8Array([255, 255, 255, 255]) });
      this.dummyShadow = glx.gl1 ? glx.texture(1, 1, { data: new Uint8Array([255, 255, 255, 255]), filter: gl.NEAREST })
        : glx.texture(1, 1, { internal: gl.DEPTH_COMPONENT24, format: gl.DEPTH_COMPONENT, type: gl.UNSIGNED_INT, data: new Uint32Array([0xffffffff]), filter: gl.LINEAR, compare: true });
    }

    makeMeshes() {
      const glx = this.glx;
      this.obj = {};
      for (const name of LM.OBJ_MESHES) { const d = LM.MESH[name](); this.obj[name] = glx.mesh(d.v, LAYOUT, d.i, INST); }
      const q = LM.MESH.quad();
      this.roadMesh = glx.mesh(q.v, LAYOUT, q.i, INST);
      const bb = LM.MESH.billboard();
      this.smokeMesh = glx.mesh(bb.v, LAYOUT, bb.i, INST);
      this.carDetail = 0;
      this.buildCars(1);
      this.fxMesh = glx.mesh(q.v, LAYOUT, q.i, INST);
      this.dyn = ['boat0', 'boat1', 'trainCab', 'trainCoach', 'person', 'signal', 'cone', 'plane', 'ship', 'funnel', 'quad', 'box', 'heli'].map(n => { const d = LM.MESH[n](); return glx.mesh(d.v, LAYOUT, d.i, INST); });
      this.fxParked = glx.mesh(q.v, LAYOUT, q.i, INST);
      const w = LM.MESH.water();
      this.waterMesh = glx.mesh(w.v, LAYOUT, w.i, null);
    }

    buildCars(detail) {
      if (this.carDetail === detail) return;
      const glx = this.glx;
      (this.carMeshes || []).forEach(m => glx.freeMesh(m));
      this.carMeshes = LM.CAR_TYPES.map((_, t) => { const d = LM.MESH.vehicle(t, detail); return glx.mesh(d.v, LAYOUT, d.i, INST); });
      this.carDetail = detail;
    }

    // soft contact shadows under all cars, and headlight pools at night (into the bound HDR target, depth test on)
    drawCarFx(cam, lit) {
      const gl = this.gl, glx = this.glx;
      const meshes = [this.fxMesh, this.fxParked].filter(m => m.instCount);
      if (!meshes.length) return;
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -8);
      glx.use(this.P.carfx);
      this.sceneUniforms(cam, lit, { uMode: 0 });
      gl.blendFunc(gl.DST_COLOR, gl.ZERO);
      meshes.forEach(m => glx.draw(m));
      if (lit.night > 0.05 && this.fxMesh.instCount) {
        glx.setAll({ uMode: 1 });
        gl.blendFunc(gl.ONE, gl.ONE);
        glx.draw(this.fxMesh);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.BLEND);
    }

    setTerrain(world) {
      if (this.terrain) this.glx.freeMesh(this.terrain);
      this.terrain = this.glx.mesh(world.mesh.v, LAYOUT, world.mesh.i, null);
      if (this.mountains) this.glx.freeMesh(this.mountains);
      this.mountains = world.mountains ? this.glx.mesh(world.mountains.v, LAYOUT, world.mountains.i, null) : null;
      this.sceneVer = -1;
    }

    setQuality(qi) {
      let q = LM.QUALITY[qi];
      if (this.gl1) q = Object.assign({}, q, { ao: 0, lite: 1, shadow: Math.min(q.shadow, 2048), refl: q.refl ? 0.4 : 0 });
      this.qi = qi;
      this.q = q;
      const glx = this.glx;
      this.buildCars(q.lite ? 0.5 : 1);
      const td = q.lite ? 0.5 : 1;
      if (this.treeDetail !== td) {
        for (const n of ['treeD', 'treeC']) { glx.freeMesh(this.obj[n]); const d = LM.MESH[n](td); this.obj[n] = glx.mesh(d.v, LAYOUT, d.i, INST); }
        this.treeDetail = td; this.sceneVer = -1; this.forceInst = true;
      }
      // (re)build programs
      for (const p of glx.programs) this.gl.deleteProgram(p.p);
      glx.programs = [];
      this.P = {};
      for (const [name, vs, fs, defs] of LM.programTable(q, this.enc, this.gl1)) {
        this.P[name] = glx.program(name, LM.SH[vs], LM.SH[fs], defs, name.startsWith('object') || name.startsWith('terrain') || name === 'road' || name === 'water' || name === 'smoke' || name === 'carfx' ? ATTR : ['a_pos']);
      }
      this.freeTargets();
      this.lutDirty = true;
      this.resize(true);
    }

    freeTargets() {
      const glx = this.glx;
      ['shadowFBO', 'reflFBO', 'mainFBO', 'aoFBO', 'ao2FBO', 'hdrA', 'hdrB', 'ldrFBO', 'shaftFBO'].forEach(k => { if (this[k]) glx.freeFBO(this[k]); this[k] = null; });
      (this.bloomFBO || []).forEach(f => glx.freeFBO(f));
      this.bloomFBO = [];
      this.w = this.h = 0;
    }

    resize(force) {
      const q = this.q, c = this.canvas;
      const dpr = Math.min(window.devicePixelRatio || 1, q.dprCap) * q.scale * this.scaleMul;
      const w = Math.max(64, Math.round(c.clientWidth * dpr)), h = Math.max(64, Math.round(c.clientHeight * dpr));
      if (!force && w === this.w && h === this.h) return;
      const gl = this.gl, glx = this.glx;
      ['reflFBO', 'mainFBO', 'aoFBO', 'ao2FBO', 'hdrA', 'hdrB', 'ldrFBO', 'shaftFBO'].forEach(k => { if (this[k]) glx.freeFBO(this[k]); this[k] = null; });
      (this.bloomFBO || []).forEach(f => glx.freeFBO(f));
      c.width = w; c.height = h;
      this.w = w; this.h = h;
      const hdr = glx.hdrOpts(gl.LINEAR), hdrN = glx.hdrOpts(gl.NEAREST);
      if (!this.shadowFBO) this.shadowFBO = this.gl1 ? glx.fbo(q.shadow, q.shadow, [{ filter: gl.NEAREST }], 'rb') : glx.fbo(q.shadow, q.shadow, [], 'shadow');
      this.shadowTex = this.gl1 ? this.shadowFBO.colors[0] : this.shadowFBO.depth;
      if (this.gl1) {
        this.mainFBO = glx.fbo(w, h, [hdr], 'rb');
        if (q.refl) this.reflFBO = glx.fbo(Math.round(w * q.refl), Math.round(h * q.refl), [hdr], 'rb');
        this.bloomFBO = [];
        let bw1 = w >> 1, bh1 = h >> 1;
        for (let i = 0; i < q.bloom && bw1 > 4 && bh1 > 4; i++) { this.bloomFBO.push(glx.fbo(bw1, bh1, [hdr], null)); bw1 >>= 1; bh1 >>= 1; }
        if (q.fxaa) this.ldrFBO = glx.fbo(w, h, [{ filter: gl.LINEAR }], null);
        return;
      }
      this.mainFBO = glx.fbo(w, h, [hdrN, hdrN], 'tex');
      if (this.mainFBO.incomplete) { // some GPUs dislike two float targets: fall back to RGBA8 encoding
        glx.freeFBO(this.mainFBO);
        this.mainFBO = glx.fbo(w, h, [{}, {}], 'tex');
      }
      this.hdrA = glx.fbo(w, h, [hdr, { filter: gl.NEAREST }], null);
      this.hdrB = glx.fbo(w, h, [hdr], this.mainFBO.depth);
      if (q.ao) {
        const aw = Math.max(32, w >> 1), ah = Math.max(32, h >> 1);
        this.aoFBO = glx.fbo(aw, ah, [{ internal: gl.R8, format: gl.RED, filter: gl.LINEAR }], null);
        this.ao2FBO = glx.fbo(aw, ah, [{ internal: gl.R8, format: gl.RED, filter: gl.LINEAR }], null);
      }
      if (q.refl) this.reflFBO = glx.fbo(Math.round(w * q.refl), Math.round(h * q.refl), [hdr], 'rb');
      if (q.refl) this.shaftFBO = glx.fbo(Math.max(32, w >> 1), Math.max(32, h >> 1), [hdr], null);
      this.bloomFBO = [];
      let bw = w >> 1, bh = h >> 1;
      for (let i = 0; i < q.bloom && bw > 4 && bh > 4; i++) { this.bloomFBO.push(glx.fbo(bw, bh, [hdr], null)); bw >>= 1; bh >>= 1; }
      if (q.fxaa) this.ldrFBO = glx.fbo(w, h, [{ filter: gl.LINEAR }], null);
    }

    // -------------------------------------------------------------- lighting rig from time of day
    // season from the setting, or from today's date on 'auto' (Dec-Feb winter, Sep-Nov autumn)
    season() {
      let s = this.look.season;
      if (s === 'auto') { const m = new Date().getMonth(); s = (m === 11 || m <= 1) ? 'winter' : (m >= 8 && m <= 10 ? 'autumn' : 'summer'); }
      return { name: s, snow: s === 'winter' ? 1 : 0, autumn: s === 'autumn' ? 1 : 0 };
    }

    lighting(city) {
      const tod = city.tod;
      const ph = (tod - 0.25) * Math.PI * 2;
      const sun = LM.v3.norm([Math.cos(ph) * 0.85, Math.sin(ph), 0.42]);
      const moon = LM.v3.norm([-Math.cos(ph) * 0.8, -Math.sin(ph) * 0.9 + 0.15, -0.38]);
      const sy = sun[1];
      const day = LM.smooth(-0.12, 0.3, sy);
      const night = 1 - LM.smooth(-0.2, 0.08, sy);
      const tw = Math.exp(-Math.pow((sy - 0.03) * 7, 2));
      // physical sun colour and sky ambient, cached while the sun barely moves
      if (!this.atmCache || Math.abs(this.atmCache.tod - tod) > 0.0015) {
        const T = LM.sunTransmittance(sun);
        const A = LM.skyAmbient(sun);
        this.atmCache = { tod, T, A };
      }
      const { T, A } = this.atmCache;
      let L, lc;
      if (sy > -0.07) {
        L = sun;
        const k = 3.6 * LM.smooth(-0.07, 0.04, sy);
        lc = [k * T[0], k * T[1], k * T[2]];
      } else {
        L = moon[1] > 0.05 ? moon : LM.v3.norm([moon[0], 0.05, moon[2]]);
        const k = 0.42 * LM.smooth(-0.07, -0.2, sy);
        lc = [0.45 * k, 0.58 * k, 0.95 * k];
      }
      const lum = A[0] * 0.2126 + A[1] * 0.7152 + A[2] * 0.0722;
      const skyA = [0, 1, 2].map(k => (lum + (A[k] - lum) * 0.7) * 1.9 + [0.025, 0.035, 0.07][k] * night);
      const bounce = [0.9, 0.85, 0.7].map((c, k) => c * lc[k] * Math.max(sy, 0) * 0.07);
      const grA = [0, 1, 2].map(k => skyA[k] * 0.32 + bounce[k]);
      const pop = city.stats.pop;
      const glow = Math.min(1, pop / 15000) * 0.85 + (pop > 0 ? 0.15 : 0);
      skyA[0] += glow * night * 0.02; skyA[1] += glow * night * 0.012;
      const mist = Math.exp(-Math.pow((tod - 0.27) * 12, 2));
      const vivid = this.look.style === 'vivid' ? 1 : 0;
      const sea = this.season();
      LM.seasonNow = sea;
      const ab = 1 + 0.22 * vivid + 0.15 * sea.snow;
      for (let k = 0; k < 3; k++) { skyA[k] *= ab; grA[k] *= ab + 0.25 * sea.snow; }
      // weather: clouds dim the sun and grey the sky, fog thickens, lightning lights everything up
      // map view: a clear, flat-lit day so the map colours read cleanly from far away
      const w = this.mapMode ? { cloud: 0, rain: 0, snow: 0, fog: 0, wet: 0, flash: 0 } : (this.weather || { cloud: 0, rain: 0, snow: 0, fog: 0, wet: 0, flash: 0 });
      const dim = 1 - 0.78 * w.cloud;
      for (let k = 0; k < 3; k++) lc[k] *= dim;
      const gl = (skyA[0] + skyA[1] + skyA[2]) / 3;
      for (let k = 0; k < 3; k++) {
        skyA[k] = LM.lerp(skyA[k], gl * 1.05, w.cloud * 0.6) + w.flash * [1.6, 1.7, 2.2][k];
        grA[k] = LM.lerp(grA[k], gl * 0.4, w.cloud * 0.5) + w.flash * 0.6;
      }
      return {
        sun, moon, L, lc, skyA, grA, day, night, glow, vivid, snow: sea.snow, autumn: sea.autumn,
        fog: ((0.0018 + mist * 0.006 + night * 0.0008) * (1 - 0.4 * vivid) + sea.snow * 0.0006 + w.fog * 0.016 + w.rain * 0.004 + w.snow * 0.003) * (this.mapMode ? 0.12 : 1),
        exposure: (LM.lerp(1.8, 1.0, day) + tw * 0.15) * (1 + 0.08 * vivid) * (1 + 0.35 * w.cloud * day),
        cloud: w.cloud, wet: w.wet, rain: w.rain, fall: w.snow, flash: w.flash,
      };
    }

    sceneUniforms(cam, lit, extra) {
      const glx = this.glx;
      glx.setAll({
        uViewProj: cam.viewProj, uView: cam.view, uProj: cam.proj, uCamPos: cam.pos,
        uTime: this.time, uNight: lit.night, uSnow: lit.snow, uAutumn: lit.autumn, uVivid: lit.vivid, uWet: lit.wet || 0, uCloud: lit.cloud || 0, uFlash: lit.flash || 0, uLightDir: lit.L, uLightColor: lit.lc, uSunDir: lit.sun, uMoonDir: lit.moon,
        uAmbSky: lit.skyA, uAmbGround: lit.grA, uFogDensity: lit.fog, uMapN: N, uWaterY: LM.WATER_Y, uWind: LM.windStrength,
        uNoise: this.noiseTex, uShadowMap: this.shadowOn ? this.shadowTex : this.dummyShadow, uShadowMat: this.shadowMat || LM.M.create(),
        uShadowTexel: 1 / this.q.shadow, uShadowOn: this.shadowOn ? 1 : 0, uCityGlow: lit.glow, uEnvScale: 1.0,
        uFlood0: this.flood ? this.flood[0] : [0, 0, 0, 0], uFlood1: this.flood ? this.flood[1] : [0, 0, 0, 0], uFlood2: this.flood ? this.flood[2] : [0, 0, 0, 0], uFlood3: this.flood ? this.flood[3] : [0, 0, 0, 0],
        uData: this.dataTex, uOverlayCfg: this.overlayCfg, uRefl: 0, uClipY: -1e9, uSkyLUT: this.skyLutFBO.colors[0],
      });
      if (extra) glx.setAll(extra);
    }

    drawObjects(prog, cam, lit, extra, carsList) {
      const glx = this.glx;
      glx.use(prog);
      this.sceneUniforms(cam, lit, extra);
      for (const name of LM.OBJ_MESHES) {
        const m = this.obj[name];
        if (name === 'quad' && prog === this.P.objectShadow) continue;
        if (m.instCount) glx.draw(m);
      }
      if (carsList) { for (const m of this.carMeshes) if (m.instCount) glx.draw(m); for (const m of this.dyn) if (m.instCount) glx.draw(m); }
    }

    upload(scene, traffic, city, overlay, sceneDirty) {
      const glx = this.glx, gl = this.gl;
      if (this.forceInst) { sceneDirty = true; this.forceInst = false; }
      if (sceneDirty) {
        for (const name of LM.OBJ_MESHES) { const l = scene.lists[name]; glx.setInstances(this.obj[name], l.arr, l.n); }
        glx.setInstances(this.roadMesh, scene.roads.arr, scene.roads.n);
      }
      traffic.lists.forEach((l, t) => glx.setInstances(this.carMeshes[t], l.arr, l.n));
      const ex = traffic.extras ? traffic.extras.lists() : [];
      [traffic.boatLists[0], traffic.boatLists[1], traffic.trainLists[0], traffic.trainLists[1], traffic.pedList, traffic.sigList, traffic.incList || new LM.InstList(), ...ex, traffic.xingList || new LM.InstList(), (traffic.extras && traffic.extras.heliList) || new LM.InstList()].forEach((l, k) => glx.setInstances(this.dyn[k], l.arr, l.n));
      glx.setInstances(this.fxMesh, traffic.list.arr, traffic.list.n);
      if (sceneDirty) glx.setInstances(this.fxParked, scene.lists.car.arr, scene.lists.car.n);
      glx.setInstances(this.smokeMesh, traffic.smokeList.arr, traffic.smokeList.n);
      gl.bindTexture(gl.TEXTURE_2D, this.dataTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, scene.data);
      void city; void overlay;
    }

    // -------------------------------------------------------------- frame
    render(cam, city, opts) {
      const gl = this.gl, glx = this.glx, P = this.P, q = this.q;
      this.time = (performance.now() - this.t0) / 1000;
      this.resize(false);
      this.mapMode = (opts.overlay || 0) > 0;
      const lit = this.lighting(city);
      this.lit = lit;
      // stadium floodlights (the four nearest the camera), brighter while a match is on
      if (this.floodVer !== city.version) { this.floodVer = city.version; this.stads = [...city.buildings.values()].filter(b => b.type === 'stadium'); }
      const fl = (this.stads || []).filter(b => b.powered && !b.ruin).map(b => [(b.x + b.size / 2 - N / 2) * LM.TILE, (b.z + b.size / 2 - N / 2) * LM.TILE, 3.4, b.matchOn ? 1.0 : 0.35]);
      fl.sort((a, b) => Math.hypot(a[0] - cam.target[0], a[1] - cam.target[2]) - Math.hypot(b[0] - cam.target[0], b[1] - cam.target[2]));
      this.flood = [0, 1, 2, 3].map(k => fl[k] || [0, 0, 0, 0]);
      this.overlayCfg = [opts.overlay || 0, opts.grid ? 1 : 0, this.mapMode ? 1 : 0, 0];
      const W = this.w, H = this.h;
      this.shadowOn = this.flags.shadows && lit.lc[0] + lit.lc[1] + lit.lc[2] > 0.02;
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      // 0. atmosphere look-up for this sun position
      if (!this.lutTod || Math.abs(this.lutTod - city.tod) > 0.0004 || this.lutDirty !== false) {
        glx.bind(this.skyLutFBO);
        glx.use(P.skylut).setAll({ uSunDir: lit.sun, uSkyLUT: this.blackTex, uShadowMap: this.dummyShadow, uData: this.dataTex, uNoise: this.noiseTex });
        glx.fullscreen();
        this.lutTod = city.tod; this.lutDirty = false;
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      gl.depthMask(true);

      // 1. shadow map, fitted around the camera target and snapped to texels
      if (this.shadowOn) {
        const R = LM.clamp(cam.dist * 1.15 + 14, 24, 190);
        const L = lit.L;
        const tg = [cam.target[0], 0, cam.target[2]];
        const eye = [tg[0] + L[0] * 220, tg[1] + L[1] * 220, tg[2] + L[2] * 220];
        const up = Math.abs(L[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0];
        const lv = LM.M.lookAt(eye, tg, up);
        const ts = 2 * R / q.shadow;
        const p = LM.M.xform(lv, tg[0], tg[1], tg[2]);
        lv[12] += Math.round(p[0] / ts) * ts - p[0];
        lv[13] += Math.round(p[1] / ts) * ts - p[1];
        const lp = LM.M.ortho(-R, R, -R, R, 60, 420);
        this.shadowMat = LM.M.mul(lp, lv);
        glx.bind(this.shadowFBO);
        if (this.gl1) { gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
        else gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 3.0);
        gl.disable(gl.CULL_FACE);
        const scam = { viewProj: this.shadowMat, view: lv, proj: lp, pos: eye };
        const noFb = { uShadowMap: this.dummyShadow, uShadowOn: 0 };
        glx.use(P.terrainShadow); this.sceneUniforms(scam, lit, noFb); glx.draw(this.terrain);
        this.drawObjects(P.objectShadow, scam, lit, noFb, true);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.enable(gl.CULL_FACE);
      }

      // 2. planar reflection for the water
      const reflOn = !!(q.refl && this.flags.refl && this.reflFBO);
      if (reflOn) {
        const wy = LM.WATER_Y;
        const rpos = [cam.pos[0], 2 * wy - cam.pos[1], cam.pos[2]];
        const rtg = [cam.target[0], 2 * wy - cam.target[1], cam.target[2]];
        const rview = LM.M.lookAt(rpos, rtg, [0, 1, 0]);
        const rvp = LM.M.mul(cam.proj, rview);
        this.reflVP = rvp;
        const rcam = { viewProj: rvp, view: rview, proj: cam.proj, pos: rpos, target: rtg };
        glx.bind(this.reflFBO);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.disable(gl.DEPTH_TEST);
        glx.use(P.sky); this.sceneUniforms(rcam, lit, { uInvViewProj: LM.M.invert(rvp) }); glx.fullscreen();
        gl.enable(gl.DEPTH_TEST);
        const ex = { uRefl: 1, uClipY: wy - 0.03 };
        glx.use(P.terrain); this.sceneUniforms(rcam, lit, ex); glx.draw(this.terrain); if (this.mountains) glx.draw(this.mountains);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
        glx.use(P.road); this.sceneUniforms(rcam, lit, ex); glx.draw(this.roadMesh);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        this.drawObjects(P.object, rcam, lit, ex, true);
      }

      if (this.gl1) return this.finish1(cam, lit, reflOn, opts);

      // 3. main geometry pass (direct + ambient MRT)
      glx.bind(this.mainFBO);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      glx.use(P.terrain); this.sceneUniforms(cam, lit); glx.draw(this.terrain); if (this.mountains) glx.draw(this.mountains);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
      glx.use(P.road); this.sceneUniforms(cam, lit); glx.draw(this.roadMesh);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disable(gl.CULL_FACE); // thin props (flags, signs) are single sided
      this.drawObjects(P.object, cam, lit, null, true);
      gl.enable(gl.CULL_FACE);

      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      // 4. SSAO
      const aoOn = !!(q.ao && this.flags.ao && this.aoFBO);
      const invProj = LM.M.invert(cam.proj);
      if (aoOn) {
        glx.bind(this.aoFBO);
        glx.use(P.ssao).setAll({ uDepth: this.mainFBO.depth, uInvProj: invProj, uProj: cam.proj, uTexel: [1 / this.aoFBO.w, 1 / this.aoFBO.h], uRadius: 0.9, uNoise: this.noiseTex, uTime: this.time });
        glx.fullscreen();
        glx.bind(this.ao2FBO);
        glx.use(P.blur).setAll({ uAO: this.aoFBO.colors[0], uDepth: this.mainFBO.depth, uTexel: [1 / this.aoFBO.w, 1 / this.aoFBO.h], uNF: [cam.near, cam.far] });
        glx.fullscreen();
      }
      // 5. resolve: combine, sky, fog, linear depth
      glx.bind(this.hdrA);
      glx.use(P.resolve);
      this.sceneUniforms(cam, lit, {
        uDirect: this.mainFBO.colors[0], uAmbient: this.mainFBO.colors[1], uAO: aoOn ? this.ao2FBO.colors[0] : this.whiteTex,
        uDepth: this.mainFBO.depth, uInvViewProj: LM.M.invert(cam.viewProj), uAOOn: aoOn ? 1 : 0, uNF: [cam.near, cam.far],
      });
      glx.fullscreen();

      // 6. copy to B (keeps scene depth attached for water/particles)
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.hdrA.fb);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdrB.fb);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);

      // 7. water
      glx.bind(this.hdrB);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      this.drawCarFx(cam, lit);
      glx.use(P.water);
      this.sceneUniforms(cam, lit, {
        uScene: this.hdrA.colors[0], uLin: this.hdrA.colors[1], uReflTex: reflOn ? this.reflFBO.colors[0] : this.blackTex, uWaterN: this.waterNTex,
        uReflVP: this.reflVP || cam.viewProj, uReflOn: reflOn ? 1 : 0, uNF: [cam.near, cam.far], uRes: [W, H],
      });
      glx.draw(this.waterMesh);
      // 8. smoke / steam
      if (this.smokeMesh.instCount) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        glx.use(P.smoke);
        this.sceneUniforms(cam, lit, { uLin: this.hdrA.colors[1], uNF: [cam.near, cam.far], uRes: [W, H] });
        glx.draw(this.smokeMesh);
        gl.disable(gl.BLEND);
      }
      gl.disable(gl.DEPTH_TEST);

      // 8b. sun shafts through gaps in buildings and clouds
      if (this.shaftFBO && this.flags.shafts && lit.sun[1] > -0.03) {
        const sp = [cam.pos[0] + lit.sun[0] * 2000, cam.pos[1] + lit.sun[1] * 2000, cam.pos[2] + lit.sun[2] * 2000];
        const cl = LM.M.xform(cam.viewProj, sp[0], sp[1], sp[2], 1);
        if (cl[3] > 0) {
          const su = [cl[0] / cl[3] * 0.5 + 0.5, cl[1] / cl[3] * 0.5 + 0.5];
          const off = Math.max(Math.abs(su[0] - 0.5), Math.abs(su[1] - 0.5));
          const str = 0.6 * (1 - lit.night) * LM.lerp(1.0, 0.45, LM.smooth(0.15, 0.6, lit.sun[1])) * LM.smooth(1.3, 0.6, off);
          if (str > 0.01) {
            glx.bind(this.shaftFBO);
            glx.use(P.shafts).setAll({ uDepth: this.mainFBO.depth, uSrc: this.hdrA.colors[0], uSunUV: su, uStr: str });
            glx.fullscreen();
            glx.bind(this.hdrB);
            gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
            glx.use(P.copy).setAll({ uSrc: this.shaftFBO.colors[0] });
            glx.fullscreen();
            gl.disable(gl.BLEND);
          }
        }
      }

      // 9. bloom
      const bloomOn = this.flags.bloom && this.bloomFBO.length > 1;
      if (bloomOn) {
        let src = this.hdrB.colors[0], sw = W, sh = H;
        glx.use(P.bloomDown);
        for (let i = 0; i < this.bloomFBO.length; i++) {
          const f = this.bloomFBO[i];
          glx.bind(f);
          glx.setAll({ uSrc: src, uTexel: [1 / sw, 1 / sh], uPrefilter: i === 0 ? 1 : 0, uThreshold: LM.lerp(1.6, 0.9, lit.night) });
          glx.fullscreen();
          src = f.colors[0]; sw = f.w; sh = f.h;
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        glx.use(P.bloomUp);
        for (let i = this.bloomFBO.length - 1; i > 0; i--) {
          const s = this.bloomFBO[i], d = this.bloomFBO[i - 1];
          glx.bind(d);
          glx.setAll({ uSrc: s.colors[0], uTexel: [1 / s.w, 1 / s.h], uScatter: 0.85 });
          glx.fullscreen();
        }
        gl.disable(gl.BLEND);
      }

      // 10. tonemap (+ FXAA)
      glx.bind(q.fxaa ? this.ldrFBO : null);
      glx.use(P.post).setAll({
        uHDR: this.hdrB.colors[0], uBloom: bloomOn ? this.bloomFBO[0].colors[0] : this.blackTex, uExposure: lit.exposure * (opts.exposure || 1),
        uVivid: lit.vivid, uAspect: W / H, uSnowFall: Math.max(lit.fall || 0, 0) * (this.flags.snowfall === false ? 0 : 1), uRain: (lit.rain || 0) * (this.flags.snowfall === false ? 0 : 1),
        uBloomStr: LM.lerp(0.06, 0.16, lit.night), uBloomOn: bloomOn ? 1 : 0, uTime: this.time, uNoise: this.noiseTex,
      });
      glx.fullscreen();
      if (q.fxaa) {
        glx.bind(null);
        glx.use(P.fxaa).setAll({ uLDR: this.ldrFBO.colors[0], uTexel: [1 / W, 1 / H] });
        glx.fullscreen();
      }
      gl.depthMask(true);
    }
  }
  // WebGL1 tail of the frame: forward shading into one target, then water, particles, bloom, tone map
  Renderer.prototype.finish1 = function (cam, lit, reflOn, opts) {
    const gl = this.gl, glx = this.glx, P = this.P, q = this.q, W = this.w, H = this.h;
    glx.bind(this.mainFBO);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    glx.use(P.sky); this.sceneUniforms(cam, lit, { uInvViewProj: LM.M.invert(cam.viewProj) }); glx.fullscreen();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    const ex = { uRefl: 1, uClipY: -1e9 };
    glx.use(P.terrain); this.sceneUniforms(cam, lit, ex); glx.draw(this.terrain); if (this.mountains) glx.draw(this.mountains);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    glx.use(P.road); this.sceneUniforms(cam, lit, ex); glx.draw(this.roadMesh);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.disable(gl.CULL_FACE);
    this.drawObjects(P.object, cam, lit, ex, true);
    this.drawCarFx(cam, lit);
    // water + particles, blended
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    glx.use(P.water);
    this.sceneUniforms(cam, lit, { uReflTex: reflOn ? this.reflFBO.colors[0] : this.blackTex, uWaterN: this.waterNTex, uReflVP: this.reflVP || cam.viewProj, uReflOn: reflOn ? 1 : 0, uNF: [cam.near, cam.far], uRes: [W, H] });
    glx.draw(this.waterMesh);
    if (this.smokeMesh.instCount) { glx.use(P.smoke); this.sceneUniforms(cam, lit, { uNF: [cam.near, cam.far], uRes: [W, H] }); glx.draw(this.smokeMesh); }
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    const bloomOn = this.flags.bloom && this.bloomFBO.length > 1;
    if (bloomOn) {
      let src = this.mainFBO.colors[0], sw = W, sh = H;
      glx.use(P.bloomDown);
      for (let i = 0; i < this.bloomFBO.length; i++) {
        const f = this.bloomFBO[i];
        glx.bind(f);
        glx.setAll({ uSrc: src, uTexel: [1 / sw, 1 / sh], uPrefilter: i === 0 ? 1 : 0, uThreshold: LM.lerp(1.6, 0.9, lit.night) });
        glx.fullscreen();
        src = f.colors[0]; sw = f.w; sh = f.h;
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      glx.use(P.bloomUp);
      for (let i = this.bloomFBO.length - 1; i > 0; i--) {
        const s = this.bloomFBO[i], d = this.bloomFBO[i - 1];
        glx.bind(d);
        glx.setAll({ uSrc: s.colors[0], uTexel: [1 / s.w, 1 / s.h], uScatter: 0.85 });
        glx.fullscreen();
      }
      gl.disable(gl.BLEND);
    }
    glx.bind(q.fxaa ? this.ldrFBO : null);
    glx.use(P.post).setAll({
      uHDR: this.mainFBO.colors[0], uBloom: bloomOn ? this.bloomFBO[0].colors[0] : this.blackTex, uExposure: lit.exposure * (opts.exposure || 1),
      uVivid: lit.vivid, uAspect: W / H, uSnowFall: Math.max(lit.fall || 0, 0) * (this.flags.snowfall === false ? 0 : 1), uRain: (lit.rain || 0) * (this.flags.snowfall === false ? 0 : 1),
      uBloomStr: LM.lerp(0.06, 0.16, lit.night), uBloomOn: bloomOn ? 1 : 0, uTime: this.time, uNoise: this.noiseTex,
    });
    glx.fullscreen();
    if (q.fxaa) {
      glx.bind(null);
      glx.use(P.fxaa).setAll({ uLDR: this.ldrFBO.colors[0], uTexel: [1 / W, 1 / H] });
      glx.fullscreen();
    }
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
  };
  LM.Renderer = Renderer;
})(window.LM);
