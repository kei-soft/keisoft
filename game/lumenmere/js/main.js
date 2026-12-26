// Lumenmere — application bootstrap, tool handling and main loop
'use strict';
(function (LM) {
  const N = LM.N, TILE = LM.TILE;
  const SAVE_KEY = 'lumenmere.save.v1', SET_KEY = 'lumenmere.settings.v1', SLOT_KEY = 'lumenmere.slot.', SLOTS = 3;
  const sessionGet = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const sessionSet = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* ignore */ } };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };

  const App = {
    speed: 1, overlay: 0, quality: 2, dataDirty: true, drag: null, hoverKey: '',

    init(hotData) {
      const canvas = document.getElementById('gl');
      this.canvas = canvas;
      const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 700;
      this.mobile = mobile;
      this.quality = mobile ? 0 : 2;
      LM.lang = (navigator.language || 'ko').toLowerCase().startsWith('ko') ? 'ko' : 'en';
      const st = this.loadSettings();
      this.glMode = (st && st.renderer === 'gl1') || sessionGet('lm.gl1') ? 'gl1' : 'auto';
      try {
        this.renderer = new LM.Renderer(canvas, this.glMode);
      } catch (e) {
        console.warn('renderer', e);
        if (this.glMode === 'gl1') return this.fail(e);
        try { this.renderer = new LM.Renderer(this.freshCanvas(), 'gl1'); } catch (e2) { return this.fail(e2); }
      }
      if (st && st.flags) Object.assign(this.renderer.flags, st.flags);
      if (this.renderer.flags.minimap === false) { const mm = document.getElementById('minimap'); if (mm) mm.classList.add('hidden'); }
      if (st && st.look) Object.assign(this.renderer.look, st.look);
      this.audio = new LM.Audio();
      if (st && st.audio) this.audio.set(st.audio);
      this.weather = new LM.Weather();
      if (st && st.weather) this.weather.set(st.weather);
      this.weather.onThunder = (delay, loud) => this.audio.thunder(delay, loud);
      // city
      const saved = (hotData && hotData.save) || store.get(SAVE_KEY);
      let restored = false;
      if (saved) { try { this.city = LM.City.deserialize(saved); restored = true; } catch (e) { console.warn('save unreadable', e); } }
      if (!this.city) this.city = new LM.City();
      if (st && st.todMode) this.city.todMode = st.todMode;
      try { this.renderer.setTerrain(this.city.world); } catch (e) { return this.fail(e); }
      if (sessionGet('lm.lost')) { this.quality = 0; this.renderer.scaleMul = 0.75; }
      if (!this.trySetQuality(this.quality)) return;
      this.scene = new LM.Scene();
      this.traffic = new LM.Traffic();
      this.extras = new LM.Extras(); this.traffic.extras = this.extras;
      this.cam = new LM.Camera();
      this.focusCity(true);
      this.ui = new LM.UI(this);
      this.rnd = LM.rng((Math.random() * 1e9) | 0);
      this.input = new LM.Input(this.canvas, this.cam, {
        toolActive: () => this.ui.tool !== 'inspect',
        toolStart: (x, y) => this.toolStart(x, y),
        toolMove: (x, y) => this.toolMove(x, y),
        toolEnd: () => this.toolEnd(),
        cancel: () => this.toolCancel(),
        hover: (x, y) => this.hover(x, y),
        tap: (x, y) => this.inspect(x, y),
        key: (k, e) => this.key(k, e),
      });
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.lost = true;
        this.save(false);
        const prev = +(sessionGet('lm.lost') || 0);
        if (prev && Date.now() - prev < 60000) { this.fail(new Error(LM.t('gpu_lost'))); return; }
        // the GPU gave up (often memory or a slow frame on phones): come back once with lighter settings
        sessionSet('lm.lost', String(Date.now()));
        this.quality = 0; this.saveSettings();
        this.ui.toast(LM.t('gpu_lost'), 'warn');
        setTimeout(() => location.reload(), 1200);
      });
      this.canvas.addEventListener('pointerleave', () => { if (!this.drag) { this.clearPreview(); this.ui.tip(0, 0, null); } });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(false); });
      // with ads switched on (js/ads.js), the start screen stays up with its banner until the player presses Start
      const ld = document.getElementById('loading');
      const finishLoad = () => { ld.classList.add('done'); setTimeout(() => ld.remove(), 900); };
      try { LM.Ads && LM.Ads.init(); } catch (e) { console.warn('ads', e); }
      if (!(LM.Ads && LM.Ads.startScreen(ld, finishLoad))) finishLoad();
      this.ui.toast(restored ? LM.t('loaded') : LM.t('welcome'), 'good');
      this.last = performance.now();
      this.uiAcc = 0; this.saveAcc = 0; this.fpsAcc = 0; this.fpsN = 0;
      const hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(() => ({ save: this.city.serialize() }));
      requestAnimationFrame((t) => this.frame(t));
    },

    freshCanvas() {
      const old = this.canvas, c = document.createElement('canvas');
      c.id = 'gl'; c.tabIndex = 0;
      old.parentNode.replaceChild(c, old);
      this.canvas = c;
      return c;
    },

    trySetQuality(q) {
      let err;
      for (let k = q; k >= 0; k--) {
        try { this.renderer.setQuality(k); this.quality = k; return true; } catch (e) { err = e; console.warn('quality', k, 'failed', e); }
      }
      // WebGL2 path could not start at all: rebuild everything on WebGL1
      if (!this.renderer.gl1 && !this.input) {
        try {
          const flags = this.renderer.flags, look = this.renderer.look;
          this.renderer = new LM.Renderer(this.freshCanvas(), 'gl1');
          Object.assign(this.renderer.flags, flags); if (look) Object.assign(this.renderer.look, look);
          this.renderer.setTerrain(this.city.world);
          return this.trySetQuality(Math.min(q, 1));
        } catch (e) { err = e; }
      }
      this.fail(err);
      return false;
    },

    fail(e) {
      console.error(e);
      // a WebGL2 problem after start-up: save, then come back on WebGL1 once
      if (this.renderer && !this.renderer.gl1 && this.input && !sessionGet('lm.gl1')) {
        this.lost = true;
        try { this.save(false); } catch (x) { /* ignore */ }
        sessionSet('lm.gl1', '1');
        location.reload();
        return;
      }
      this.lost = true;
      const box = document.getElementById('err');
      box.classList.remove('hidden');
      const gl = this.renderer && this.renderer.gl;
      let info = '';
      try {
        const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
        info = gl ? '\n\n' + (this.renderer.gl1 ? 'WebGL1' : 'WebGL2') + ' · GPU: ' + (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) + ' · float RT: ' + (this.renderer.glx.floatRT ? 'yes' : 'no') : '\n\nWebGL2: ' + (window.WebGL2RenderingContext ? 'API present' : 'missing');
      } catch (x) { /* ignore */ }
      box.querySelector('pre').textContent = (String(e && e.message || e).slice(0, 600) + info + '\n' + navigator.userAgent).slice(0, 1200);
      const ld = document.getElementById('loading'); if (ld) ld.remove();
      const b = document.getElementById('errRetry');
      if (b) b.onclick = () => { store.set(SET_KEY, JSON.stringify({ quality: 0, lang: LM.lang, renderer: 'gl1', flags: { shadows: false, ao: false, refl: false, bloom: false } })); sessionSet('lm.lost', ''); location.reload(); };
    },

    loadSettings() {
      const s = store.get(SET_KEY);
      if (!s) return null;
      try {
        const o = JSON.parse(s);
        if (o.quality !== undefined) this.quality = LM.clamp(o.quality | 0, 0, 3);
        if (o.lang) LM.lang = o.lang;
        this.loadedRenderer = o.renderer || 'auto';
        return o;
      } catch (e) { return null; }
    },
    saveSettings() {
      store.set(SET_KEY, JSON.stringify({ quality: this.quality, lang: LM.lang, flags: this.renderer.flags, look: this.renderer.look, audio: this.audio && this.audio.opts, weather: this.weather && this.weather.mode, todMode: this.city.todMode, renderer: this.glPref || (this.loadedRenderer) || 'auto' }));
    },
    setRendererPref(v) {
      this.glPref = v;
      this.saveSettings();
      sessionSet('lm.gl1', '');
      this.save(false);
      location.reload();
    },
    setQuality(q) {
      this.userQuality = true;
      this.trySetQuality(q);
      this.sceneDirty = true;
      this.saveSettings();
    },

    focusCity(instant) {
      const c = this.city;
      let sx = 0, sz = 0, n = 0;
      for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
        const i = z * N + x;
        const w = c.road[i] || c.bld[i] ? 6 : (c.type[i] === LM.T_LAND ? 1 / (1 + Math.hypot(x - N / 2, z - N / 2) * 0.2) : 0);
        sx += x * w; sz += z * w; n += w;
      }
      const [wx, wz] = n ? LM.tileCenter(Math.round(sx / n), Math.round(sz / n)) : [0, 0];
      this.cam.focus(wx, wz, 55);
      if (instant) { this.cam.target = [wx, 0, wz]; this.cam.dist = 140; }
    },

    newCity() {
      this.city = new LM.City();
      this.renderer.setTerrain(this.city.world);
      this.scene = new LM.Scene();
      this.traffic.reset(); this.extras.reset();
      this.focusCity(true);
      this.lastVer = -1;
      this.ui.closePanel();
      this.ui.toast(LM.t('welcome'), 'good');
      this.save(false);
    },
    save(loud) {
      if (!this.city) return;
      const ok = store.set(SAVE_KEY, this.city.serialize());
      if (loud) this.ui.toast(ok ? LM.t('saved') : 'localStorage ✕', ok ? 'good' : 'warn');
    },
    load(loud) {
      const s = store.get(SAVE_KEY);
      if (!s) { this.ui.toast(LM.t('nosave'), 'warn'); return; }
      this.loadString(s, loud);
    },
    loadString(s, loud) {
      try {
        const mode = this.city.todMode;
        const c = LM.City.deserialize(s);
        this.city = c;
        this.city.todMode = mode;
        this.renderer.setTerrain(this.city.world);
        this.scene = new LM.Scene();
        this.traffic.reset(); this.extras.reset();
        this.lastVer = -1;
        this.focusCity(false);
        this.ui.lockKey = null;
        if (loud) this.ui.toast(LM.t('loaded'), 'good');
        return true;
      } catch (e) { this.ui.toast(LM.t('load_bad'), 'warn'); console.warn(e); return false; }
    },
    // ------------------------------------------------------------ save slots, plus a file to keep or move to another device
    slotInfo(k) {
      try { const m = store.get(SLOT_KEY + k + '.meta'); return m ? JSON.parse(m) : null; } catch (e) { return null; }
    },
    slotCount() { return SLOTS; },
    saveSlot(k) {
      const c = this.city;
      const ok = store.set(SLOT_KEY + k, c.serialize()) && store.set(SLOT_KEY + k + '.meta', JSON.stringify({ t: Date.now(), pop: c.stats.pop, money: Math.round(c.money), date: c.month, stage: c.stage }));
      this.ui.toast(ok ? LM.t('slot_saved', { n: k }) : LM.t('slot_full'), ok ? 'good' : 'warn');
      return ok;
    },
    loadSlot(k) {
      const s = store.get(SLOT_KEY + k);
      if (!s) { this.ui.toast(LM.t('nosave'), 'warn'); return false; }
      return this.loadString(s, true);
    },
    deleteSlot(k) { store.del(SLOT_KEY + k); store.del(SLOT_KEY + k + '.meta'); },
    exportFile() {
      try {
        const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
        const blob = new Blob([JSON.stringify({ app: 'lumenmere', v: 1, city: this.city.serialize() })], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `lumenmere-city-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}.json`;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        this.ui.toast(LM.t('exported'), 'good');
      } catch (e) { this.ui.toast(LM.t('export_fail'), 'warn'); }
    },
    // city as copyable text, for pages where downloads are blocked
    async cityText() {
      const raw = this.city.serialize();
      try {
        if (typeof CompressionStream === 'function') {
          const st = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
          const u8 = new Uint8Array(await new Response(st).arrayBuffer());
          let bin = '';
          for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
          return 'LMZ1:' + btoa(bin);
        }
      } catch (e) { /* fall back to plain text */ }
      return 'LMT1:' + raw;
    },
    async loadText(text) {
      let s = String(text || '').replace(/\s+/g, '');
      try {
        if (s.startsWith('LMZ1:')) {
          const bin = atob(s.slice(5)), u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const st = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
          s = await new Response(st).text();
        } else if (s.startsWith('LMT1:')) s = String(text).trim().slice(5);
        else {
          s = String(text).trim();
          const o = JSON.parse(s); if (o && o.app === 'lumenmere' && typeof o.city === 'string') s = o.city;
        }
      } catch (e) { this.ui.toast(LM.t('load_bad'), 'warn'); return false; }
      if (this.loadString(s, true)) { this.save(false); this.ui.closePanel(); return true; }
      return false;
    },
    importFile(file) {
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) { this.ui.toast(LM.t('load_bad'), 'warn'); return; }
      const rd = new FileReader();
      rd.onload = () => {
        let str = String(rd.result || '');
        try { const o = JSON.parse(str); if (o && o.app === 'lumenmere' && typeof o.city === 'string') str = o.city; } catch (e) { this.ui.toast(LM.t('load_bad'), 'warn'); return; }
        if (this.loadString(str, true)) { this.save(false); this.ui.closePanel(); }
      };
      rd.onerror = () => this.ui.toast(LM.t('load_bad'), 'warn');
      rd.readAsText(file);
    },

    // ------------------------------------------------------------ tools
    tileAt(x, y, size) {
      const r = this.canvas.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return null;
      const p = this.cam.pick(x, y, r.width, r.height);
      if (!p || !isFinite(p[0]) || !isFinite(p[2])) return null;
      const s = size || 1;
      if (s > 1) return [Math.round(p[0] / TILE + N / 2 - s / 2), Math.round(p[2] / TILE + N / 2 - s / 2), p];
      const t = LM.worldToTile(p[0], p[2]);
      return [t[0], t[1], p];
    },
    toolSize(tool) { const c = LM.CAT[tool]; return (c && c.size) || 1; },
    dragTiles(tool, a, b) {
      const out = [];
      if (![a[0], a[1], b[0], b[1]].every(Number.isFinite)) return out;
      if (tool === 'road' || tool === 'rail') {
        const sx = Math.sign(b[0] - a[0]), sz = Math.sign(b[1] - a[1]);
        let x = a[0], z = a[1];
        out.push([x, z]);
        if (Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1])) {
          while (x !== b[0]) { x += sx; out.push([x, z]); }
          while (z !== b[1]) { z += sz; out.push([x, z]); }
        } else {
          while (z !== b[1]) { z += sz; out.push([x, z]); }
          while (x !== b[0]) { x += sx; out.push([x, z]); }
        }
        return out.filter(([x, z]) => x >= 0 && z >= 0 && x < N && z < N);
      }
      const x0 = LM.clamp(Math.min(a[0], b[0]), 0, N - 1), x1 = LM.clamp(Math.max(a[0], b[0]), 0, N - 1);
      const z0 = LM.clamp(Math.min(a[1], b[1]), 0, N - 1), z1 = LM.clamp(Math.max(a[1], b[1]), 0, N - 1);
      for (let z = z0; z <= Math.min(z1, z0 + 39); z++) for (let x = x0; x <= Math.min(x1, x0 + 39); x++) out.push([x, z]);
      return out;
    },
    clearPreview() { this.scene.preview.fill(0); this.dataDirty = true; this.hoverKey = ''; },
    showPreview(tool, tiles, ok) {
      const P = this.scene.preview;
      P.fill(0);
      for (const [x, z] of tiles) if (x >= 0 && z >= 0 && x < N && z < N) P[z * N + x] = ok === undefined ? (this.city.tileOk(tool, x, z) ? 1 : 2) : (ok ? 1 : 2);
      // the front (entrance) edge of a building that can be turned, in light yellow
      if (ok && this.city.rotatable(tool) && tiles.length) {
        const s = this.toolSize(tool), [x0, z0] = tiles[0];
        const rot = this.frontRot(tool, x0, z0), fx = Math.round(Math.sin(rot)), fz = Math.round(Math.cos(rot));
        for (const [x, z] of tiles) if ((fz === 1 && z === z0 + s - 1) || (fz === -1 && z === z0) || (fx === 1 && x === x0 + s - 1) || (fx === -1 && x === x0)) P[z * N + x] = 3;
      }
      this.dataDirty = true;
    },
    frontRot(tool, x, z) {
      return this.city.buildRot(tool, x, z, this.toolSize(tool), this.placeRot);
    },
    dirName(rot) { const k = ((Math.round(LM.wrapAngle(rot) / (Math.PI / 2)) % 4) + 4) % 4; return LM.t(['dir_s', 'dir_e', 'dir_n', 'dir_w'][k]); },
    // turn the building about to be placed (T key or the turn button)
    rotatePlacement() {
      const tool = this.ui.tool;
      if (!this.city.rotatable(tool)) return false;
      const h = this.lastHover;
      const base = h ? this.frontRot(tool, h[0], h[1]) : (this.placeRot != null ? this.placeRot : 0);
      const next = h ? this.city.nextRot(tool, h[0], h[1], this.toolSize(tool), base) : LM.wrapAngle(base + this.city.rotStep(tool));
      if (h && Math.abs(LM.wrapAngle(next - base)) < 0.01) { this.ui.toast(LM.t('rot_onewater'), 'warn'); return false; }
      this.placeRot = next;
      this.hoverKey = '';
      if (h) this.showPreview(tool, this.footprint(tool, h), this.city.canPlace(tool, h[0], h[1]));
      this.ui.refreshRot && this.ui.refreshRot();
      this.ui.toast(LM.t('rot_set', { d: this.dirName(this.placeRot) }), 'info');
      return true;
    },
    // jump between the places the current map shows as lacking something
    nextSpot(dir) {
      const spots = this.city.problemSpots(this.overlay);
      this.spotList = spots;
      if (!spots.length) { this.ui.toast(LM.t('spot_none'), 'good'); this.ui.refreshSpots && this.ui.refreshSpots(); return; }
      this.spotIdx = ((this.spotIdx == null ? -1 : this.spotIdx) + (dir || 1) + spots.length) % spots.length;
      const sp = spots[this.spotIdx];
      this.jumpTo(sp.x, sp.z, 1);
      this.cam.distGoal = Math.min(Math.max(this.cam.distGoal, 26), 40);
      const P = this.scene.preview; P.fill(0);
      for (let z = sp.z - 1; z <= sp.z + 1; z++) for (let x = sp.x - 1; x <= sp.x + 1; x++) if (x >= 0 && z >= 0 && x < N && z < N) P[z * N + x] = 3;
      this.dataDirty = true; this.inspected = performance.now();
      this.ui.refreshSpots && this.ui.refreshSpots();
    },
    footprint(tool, t) {
      const s = this.toolSize(tool), tiles = [];
      for (let dz = 0; dz < s; dz++) for (let dx = 0; dx < s; dx++) tiles.push([t[0] + dx, t[1] + dz]);
      return tiles;
    },
    toolStart(x, y) {
      const tool = this.ui.tool, s = this.toolSize(tool);
      const t = this.tileAt(x, y, s);
      if (!t) return;
      this.drag = { tool, a: [t[0], t[1]], b: [t[0], t[1]], x, y };
      this.toolMove(x, y);
    },
    toolMove(x, y) {
      const d = this.drag;
      if (!d) return;
      const s = this.toolSize(d.tool);
      const t = this.tileAt(x, y, s);
      if (!t) return;
      d.x = x; d.y = y;
      if (s > 1 || LM.CAT[d.tool].size) {
        d.a = [t[0], t[1]]; d.b = d.a;
        const tiles = this.footprint(d.tool, d.a);
        this.showPreview(d.tool, tiles, this.city.canPlace(d.tool, d.a[0], d.a[1]));
        this.costTip(x, y, d.tool, tiles);
        return;
      }
      d.b = [t[0], t[1]];
      const tiles = this.dragTiles(d.tool, d.a, d.b);
      this.showPreview(d.tool, tiles);
      this.costTip(x, y, d.tool, tiles);
    },
    costTip(x, y, tool, tiles) {
      const cost = this.city.toolCost(tool, tiles);
      const afford = cost <= this.city.money;
      this.ui.tip(x, y, `<b>${LM.t('t_' + tool)}</b> <span class="${afford ? '' : 'neg'}">${LM.fmtMoney(cost)}</span>`);
    },
    toolEnd() {
      const d = this.drag;
      this.drag = null;
      if (!d) return;
      if (this.tour) { this.toggleTour(false); this.ui.toast(LM.t('tour_end'), 'info'); return; }
      const tiles = LM.CAT[d.tool].size ? [d.a] : this.dragTiles(d.tool, d.a, d.b);
      const before = this.city.money;
      this.city.placeRot = this.city.rotatable(d.tool) ? this.placeRot : null;
      const ok = this.city.apply(d.tool, tiles);
      this.city.placeRot = null;
      if (ok) this.flash(before - this.city.money);
      if (this.audio) this.audio.ui(ok ? (d.tool === 'bulldoze' ? 'demolish' : (d.tool === 'inspect' ? 'click' : 'build')) : 'fail');
      if (ok && this.city.dirty.terrain) {
        this.city.dirty.terrain = false;
        try { this.renderer.setTerrain(this.city.world); } catch (e) { console.warn('terrain', e); }
        this.traffic.deep = null;
      }
      this.clearPreview();
      this.ui.tip(0, 0, null);
    },
    toolCancel() { this.drag = null; this.clearPreview(); this.ui.tip(0, 0, null); },
    flash(spent) {
      if (spent > 0) { const m = document.getElementById('money'); m.classList.remove('spent'); void m.offsetWidth; m.classList.add('spent'); }
    },
    hover(x, y) {
      const tool = this.ui.tool;
      if (tool === 'inspect') { if (this.hoverKey) this.clearPreview(); this.ui.tip(0, 0, null); return; }
      const s = this.toolSize(tool);
      const t = this.tileAt(x, y, s);
      if (!t) return;
      this.lastHover = [t[0], t[1]];
      const key = tool + t[0] + ',' + t[1];
      if (key === this.hoverKey) { this.ui.tip(x, y, document.getElementById('tip').innerHTML); return; }
      this.hoverKey = key;
      const tiles = this.footprint(tool, [t[0], t[1]]);
      if (LM.CAT[tool].size) this.showPreview(tool, tiles, this.city.canPlace(tool, t[0], t[1]));
      else { this.showPreview(tool, tiles); }
      this.costTip(x, y, tool, tiles);
    },
    onToolChange() { this.placeRot = null; if (this.scene) this.clearPreview(); if (this.ui) { this.ui.tip(0, 0, null); this.ui.refreshRot && this.ui.refreshRot(); } },

    // ------------------------------------------------------------ camera jumps and following a vehicle
    rotateInspected() {
      const b = this.infoBld;
      if (!b || !this.city.buildings.has(b.id)) return;
      if (!this.city.rotateBuilding(b)) { if (b.type === 'harbor' || b.type === 'port') this.ui.toast(LM.t('rot_onewater'), 'warn'); return; }
      const f = document.getElementById('infoFront'); if (f) f.textContent = this.dirName(b.rot);
      if (this.audio) this.audio.ui('click');
    },
    jumpTo(x, z, size) {
      this.endFollow();
      const [wx, wz] = LM.tileCenter(x + ((size || 1) - 1) / 2, z + ((size || 1) - 1) / 2);
      this.cam.goal[0] = wx; this.cam.goal[2] = wz;
      this.cam.distGoal = Math.min(this.cam.distGoal, 30);
      this.cam.moved = false;
    },
    followCar(id) {
      this.follow = id; this.followT = 0;
      this.cam.distGoal = Math.min(this.cam.distGoal, 24);
      this.cam.moved = false;
      this.updateFollow(0);
    },
    endFollow(msg) {
      if (!this.follow) return;
      this.follow = 0;
      this.cam.override = null; this.traffic.hideId = 0; this.fv = null;
      this.ui.showFollow(null);
      if (msg) this.ui.toast(msg, 'info');
    },
    vehicleStatus(c) {
      if (c.inc) {
        const n = this.city.incidents.find(n => n.id === c.inc);
        const k = n ? LM.t('inc_name_' + n.kind) : '';
        return c.atScene ? k + ' · ' + LM.t('inc_onscene') : k + ' · ' + LM.t('inc_enroute', { n: c.route ? c.route.length : 0 });
      }
      if (c.type === 5 && c.stopTile !== undefined) return LM.t('v_route');
      if (c.type >= 6 && c.type <= 8) return LM.t('v_patrol');
      return LM.t('v_drive');
    },
    updateFollow(dt) {
      if (!this.follow) return;
      const c = this.traffic.cars.find(c => c.id === this.follow);
      if (!c || c.px === undefined) { this.endFollow(LM.t('follow_lost')); return; }
      if (this.cam.moved) { this.endFollow(); return; }
      this.cam.goal[0] = c.px; this.cam.goal[2] = c.pz;
      // chase and driver views: a camera that rides with the vehicle
      const view = this.followView || 'top';
      if (view === 'top') { this.cam.override = null; this.traffic.hideId = 0; this.fv = null; }
      else {
        const hx = c.hx, hz = c.hz, lx = hz, lz = -hx, big = c.L > 1.2;
        let pos, look;
        if (view === 'chase') {
          const back = c.L * 0.5 + (big ? 1.5 : 1.15);
          pos = [c.px - hx * back, big ? 0.85 : 0.6, c.pz - hz * back];
          look = [c.px + hx * 1.6, 0.16, c.pz + hz * 1.6];
        } else {
          const ey = c.type === 9 ? 0.24 : big ? 0.44 : c.type === 2 || c.type === 3 ? 0.25 : 0.21;
          const f = c.L * (c.type === 9 ? 0.05 : big ? 0.38 : 0.1), sd = c.type === 9 ? 0 : c.W * 0.2;
          pos = [c.px + hx * f + lx * sd, ey, c.pz + hz * f + lz * sd];
          look = [pos[0] + hx * 4, ey - 0.07, pos[2] + hz * 4];
        }
        const k = this.fv ? 1 - Math.exp(-dt * (view === 'chase' ? 6 : 16)) : 1;
        if (!this.fv) this.fv = { pos, look };
        for (let i = 0; i < 3; i++) { this.fv.pos[i] += (pos[i] - this.fv.pos[i]) * k; this.fv.look[i] += (look[i] - this.fv.look[i]) * k; }
        this.cam.override = { pos: this.fv.pos, look: this.fv.look, fov: (view === 'chase' ? 55 : 66) * Math.PI / 180 };
        this.traffic.hideId = view === 'driver' ? c.id : 0;
      }
      this.followT -= dt;
      if (this.followT <= 0) {
        this.followT = 0.25;
        this.ui.showFollow(LM.t('following', { v: LM.t('veh_' + c.type), s: this.vehicleStatus(c) + ' · ' + LM.t('v_speed', { n: Math.round(c.v / LM.CAR_K * 3.6) }) }));
      }
    },
    cycleView() {
      if (!this.follow) { this.ui.toast(LM.t('i_follow_hint'), 'info'); return; }
      const order = ['top', 'chase', 'driver'];
      this.followView = order[(order.indexOf(this.followView || 'top') + 1) % 3];
      this.fv = null; this.followT = 0;
      this.ui.showFollow && this.ui.refreshFollowView && this.ui.refreshFollowView();
    },
    // ------------------------------------------------------------ tour view: a hands-off camera for recording videos
    toggleTour(on) {
      this.tour = on === undefined ? !this.tour : on;
      if (this.tour) {
        if (this.photo) this.togglePhoto(false);
        this.ui.setTool('inspect'); this.ui.closePanel(); this.ui.closeFly && this.ui.closeFly();
        const inf = document.getElementById('info'); if (inf) inf.classList.add('hidden');
        this.tourShot = null; this.tourT = 0; this.tourLast = []; this.cam.moved = false; this.tourShot0 = false;
      } else {
        this.endFollow(); this.cam.smooth = 0; this.cam.tiltGoal = 0; this.cam.goal[1] = 0;
        this.ui.tourCaption(null);
      }
      document.body.classList.toggle('tour', !!this.tour);
      this.ui.showTour(!!this.tour);
    },
    tourPlaces() {
      // candidate shots, scored; the tour avoids the kinds it showed last
      const c = this.city, out = [], cars = this.traffic.cars;
      for (const v of cars) if (v.inc && !v.dying && v.px !== undefined) out.push({ kind: 'call', w: 9, car: v.id, cap: () => { const q = this.traffic.cars.find(q => q.id === v.id); return q ? LM.t('veh_' + q.type) + ' · ' + this.vehicleStatus(q) : ''; } });
      for (const n of c.incidents) if (!n.done) out.push({ kind: 'inc', w: 5, x: n.x, z: n.z, s: n.size || 1, dist: 22, tilt: 0.1, spin: 0.12, cap: () => LM.t('inc_name_' + n.kind) });
      for (const b of c.buildings.values()) {
        if (b.ruin) continue;
        if (b.type === 'stadium') { const m = this.extras.matchOf(b); if (m && m.st === 'play') out.push({ kind: 'match', w: 8, x: b.x, z: b.z, s: b.size, dist: 13, tilt: 0.35, spin: 0.1, cap: () => { const q = this.extras.matchOf(b); return q ? LM.t('match_cap', { a: LM.t('club_' + q.home), b: LM.t('club_' + q.away), s: q.score[0] + ' : ' + q.score[1] }) : LM.t('t_stadium'); } }); }
        if (['museum', 'ferris', 'stadium', 'airport', 'port', 'harbor', 'station', 'tower'].includes(b.type)) out.push({ kind: 'sight:' + b.type, w: 3, x: b.x, z: b.z, s: b.size, dist: b.size > 3 ? 34 : 20, tilt: 0.05, spin: 0.09, cap: () => LM.t('t_' + b.type) });
      }
      // neighbourhoods: 8x8 blocks with the most homes, shops, industry or beach
      const best = { R: [0], C: [0], I: [0], beach: [0] };
      for (let bz = 0; bz < LM.N; bz += 8) for (let bx = 0; bx < LM.N; bx += 8) {
        const cnt = { R: 0, C: 0, I: 0, beach: 0 };
        for (let z = bz; z < bz + 8; z++) for (let x = bx; x < bx + 8; x++) {
          const i = z * LM.N + x, id = c.bld[i], q = id && c.buildings.get(id);
          if (q && cnt[q.type] !== undefined) cnt[q.type] += q.level || 1;
          if (c.type[i] === LM.T_SHORE) cnt.beach += 0.5;
        }
        for (const k in cnt) if (cnt[k] > best[k][0]) best[k] = [cnt[k], bx + 4, bz + 4];
      }
      const names = { R: 'tour_res', C: 'tour_down', I: 'tour_ind', beach: 'tour_beach' };
      for (const k in best) if (best[k][0] > 6) out.push({ kind: 'area:' + k, w: k === 'C' ? 4 : 2.5, x: best[k][1], z: best[k][2], s: 1, dist: k === 'C' ? 26 : 32, tilt: k === 'C' ? -0.15 : 0.05, spin: 0.07, cap: () => LM.t(names[k]) });
      // helicopters, watched as they circle
      for (const h of this.extras.helis || []) out.push({ kind: 'heli', w: h.task ? 6 : 2.5, heli: h, cap: () => LM.t(h.role === 'medic' ? 'tour_heli_med' : 'tour_heli_pol') + (h.task ? ' · ' + LM.t('inc_name_' + h.task.kind) : '') });
      // a bus on its round, watched from above as it goes
      const bus = cars.find(v => v.type === 5 && !v.dying && v.px !== undefined);
      if (bus) out.push({ kind: 'ride', w: 2, car: bus.id, cap: () => LM.t('tour_ride', { v: LM.t('veh_5') }) });
      out.push({ kind: 'aerial', w: 1.5, x: LM.N / 2, z: LM.N / 2, s: 1, dist: 150, tilt: 0.2, spin: 0.05, cap: () => LM.t('tour_aerial', { n: LM.fmtNum(c.stats.pop) }) });
      return out;
    },
    nextTourShot() {
      this.endFollow();
      let list = this.tourPlaces().filter(p => !this.tourLast.includes(p.kind.split(':')[0]) || p.kind === 'call');
      if (!list.length) list = this.tourPlaces();
      let tot = 0; for (const p of list) tot += p.w;
      let r = Math.random() * tot, shot = list[0];
      for (const p of list) { r -= p.w; if (r <= 0) { shot = p; break; } }
      this.tourShot = shot;
      this.tourLast = [shot.kind.split(':')[0], ...this.tourLast].slice(0, 3);
      // every shot is a slow crane move: from far in to close, or from close out to far, turning a little
      const dur = shot.car || shot.heli ? 14 : shot.kind === 'aerial' ? 13 : 12;
      this.tourT = dur; shot.dur = dur;
      const cam = this.cam, inward = Math.random() < 0.6, base = shot.car ? 20 : shot.heli ? 16 : shot.dist;
      shot.d0 = base * (inward ? 2.1 : 0.75); shot.d1 = base * (inward ? 0.75 : 2.0);
      shot.t0 = (shot.tilt || 0.1) + (inward ? 0.25 : -0.05); shot.t1 = (shot.tilt || 0.1) + (inward ? -0.05 : 0.3);
      shot.spin = (shot.spin || 0.08) * (Math.random() < 0.5 ? 1 : -1);
      if (!shot.car) { const [wx, wz] = LM.tileCenter(shot.x + (shot.s - 1) / 2, shot.z + (shot.s - 1) / 2); shot.wx = wx; shot.wz = wz; }
      // the flight over: an eased move from where the camera is, rising a little on long hops, taking longer the farther it goes
      const tq = shot.car ? this.traffic.cars.find(q => q.id === shot.car) : shot.heli ? { px: shot.heli.x, pz: shot.heli.z } : null;
      const tx = tq ? tq.px : shot.wx, tz = tq ? tq.pz : shot.wz;
      const travel = Math.hypot(tx - cam.goal[0], tz - cam.goal[2]);
      shot.fly = { t: 0, dur: this.tourShot0 ? LM.clamp(travel / 9, 3.5, 9) : 0.01, x0: cam.goal[0], z0: cam.goal[2], d0: cam.dist, tl0: cam.tiltOff, y0: cam.yaw, y1: cam.yaw + (Math.random() - 0.5) * 0.9, arc: Math.min(70, travel * 0.35) };
      this.tourShot0 = true;
      cam.smooth = 6;   // the camera follows the eased path closely, so the path alone sets the pace
      cam.moved = false;
      this.ui.tourCaption(shot.cap());
    },
    updateTour(dt) {
      if (!this.tour) return;
      if (this.cam.moved) { this.toggleTour(false); this.ui.toast(LM.t('tour_end'), 'info'); return; }
      const s = this.tourShot;
      const lost = s && ((s.car && !this.traffic.cars.some(q => q.id === s.car && !q.dying)) || (s.heli && !(this.extras.helis || []).includes(s.heli)));
      if (s && !lost && s.fly && s.fly.t < s.fly.dur) {
        // flying to the next place
        const f = s.fly, cam = this.cam;
        f.t += dt;
        const k = Math.min(1, f.t / f.dur), e = k * k * k * (k * (k * 6 - 15) + 10);
        const q = s.car ? this.traffic.cars.find(q => q.id === s.car) : s.heli ? { px: s.heli.x, pz: s.heli.z } : null;
        const tx = q ? q.px : s.wx, tz = q ? q.pz : s.wz;
        cam.goal[0] = f.x0 + (tx - f.x0) * e; cam.goal[2] = f.z0 + (tz - f.z0) * e;
        cam.goal[1] = s.heli ? s.heli.y * 0.6 * e : cam.goal[1] * (1 - e);
        cam.distGoal = f.d0 + (s.d0 - f.d0) * e + f.arc * Math.sin(Math.PI * e);
        cam.tiltGoal = f.tl0 + (s.t0 - f.tl0) * e;
        cam.yawGoal = f.y0 + (f.y1 - f.y0) * e;
        this.capAcc = (this.capAcc || 0) - dt;
        if (this.capAcc <= 0) { this.capAcc = 0.5; this.ui.tourCaption(s.cap()); }
        return;
      }
      if (s && s.fly && !s.flyDone) { s.flyDone = true; this.cam.smooth = s.car ? 1.6 : 1.2; }
      this.tourT -= dt;
      if (!s || this.tourT <= 0 || lost) { this.nextTourShot(); return; }
      const cam = this.cam, p = 1 - this.tourT / s.dur, e = p * p * (3 - 2 * p);
      cam.distGoal = s.d0 + (s.d1 - s.d0) * e;
      cam.tiltGoal = s.t0 + (s.t1 - s.t0) * e;
      cam.yawGoal += dt * s.spin;
      if (s.car) { const q = this.traffic.cars.find(q => q.id === s.car); if (q) { cam.goal[0] = q.px; cam.goal[2] = q.pz; } }
      if (s.heli) { cam.goal[0] = s.heli.x; cam.goal[2] = s.heli.z; cam.goal[1] = s.heli.y * 0.6; }
      this.capAcc = (this.capAcc || 0) - dt;
      if (this.capAcc <= 0) { this.capAcc = 0.5; this.ui.tourCaption(s.cap()); }
    },
    togglePhoto(on) {
      this.photo = on === undefined ? !this.photo : on;
      if (this.photo) { this.ui.setTool('inspect'); this.ui.closePanel(); }
      document.body.classList.toggle('photo', this.photo);
      this.ui.showPhoto(this.photo);
    },
    takePhoto() { this.snap = true; },
    savePhoto() {
      const cv = this.canvas;
      const done = (blob) => {
        if (!blob) { this.ui.toast(LM.t('photo_fail'), 'warn'); return; }
        const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
        const a = document.createElement('a');
        a.download = `lumenmere-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.png`;
        a.href = URL.createObjectURL(blob);
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        this.ui.flash && this.ui.flash();
        this.ui.toast(LM.t('photo_saved'), 'good');
      };
      try { cv.toBlob(done, 'image/png'); } catch (e) { console.warn('photo', e); done(null); }
    },
    nextIncident() {
      const list = this.city.incidents.filter(n => !n.done);
      if (!list.length) { this.ui.toast(LM.t('no_incident'), 'info'); return; }
      this.incCycle = ((this.incCycle || 0) + 1) % list.length;
      const n = list[this.incCycle];
      this.jumpTo(n.x, n.z, n.size);
    },
    nextOnCall() {
      const list = this.traffic.cars.filter(c => c.inc && !c.dying);
      if (!list.length) { this.ui.toast(LM.t('no_oncall'), 'info'); return; }
      const k = list.findIndex(c => c.id === this.follow);
      this.followCar(list[(k + 1) % list.length].id);
    },

    inspect(x, y) {
      const t = this.tileAt(x, y, 1);
      if (!t) return;
      // a vehicle under the cursor: follow it
      const p = t[2];
      if (p && this.traffic) {
        let best = null, bd = 0.55;
        for (const c of this.traffic.cars) {
          if (c.px === undefined) continue;
          const d = Math.hypot(c.px - p[0], c.pz - p[2]) - c.L * 0.3;
          if (d < bd) { bd = d; best = c; }
        }
        if (best) {
          this.followCar(best.id);
          const row = (k, v) => `<div><span>${LM.t(k)}</span><b>${v}</b></div>`;
          this.ui.showInfo(`<h3>${LM.t('veh_' + best.type)}</h3>` + row('i_vehicle', this.vehicleStatus(best)) + `<p class="fine">${LM.t('i_follow_hint')}</p>`);
          return;
        }
      }
      const [tx, tz] = t;
      if (tx < 0 || tz < 0 || tx >= N || tz >= N) return;
      const c = this.city, i = tz * N + tx;
      const row = (k, v) => `<div><span>${LM.t(k)}</span><b>${v}</b></div>`;
      let html = '';
      const b = c.bld[i] && c.buildings.get(c.bld[i]);
      if (b) {
        const name = b.type === 'R' ? LM.t('t_res') : b.type === 'C' ? LM.t('t_com') : b.type === 'I' ? LM.t('t_ind') : LM.t('t_' + b.type);
        html += `<h3>${name}${b.ruin ? ' · ' + LM.t('i_ruin') : ''}</h3>`;
        if (b.ruin) html += row('i_rebuild', LM.t('i_rebuild_v', { a: b.ruinT || 0, b: c.ruinNeed(b) }));
        const ct = LM.CAT[b.type];
        if (ct && ct.tour && !b.ruin) html += row('i_draws', LM.t('i_draws_v', { n: ct.tour }));
        if (b.type === 'harbor' || b.type === 'port') {
          html += row('i_trade', LM.fmtMoney(c.stats.tradeInc || 0));
          html += row('st_exports', LM.fmtNum(c.stats.exports || 0)) + row('st_imports', LM.fmtNum(c.stats.imports || 0)) + row('st_ships', LM.fmtNum(c.stats.shipCalls || 0));
        }
        if ('RCI'.includes(b.type)) html += row('i_level', '★'.repeat(b.level) + '☆'.repeat(Math.max(0, 4 - b.level)));
        if (b.type === 'R') html += row('i_resid', LM.fmtNum(b.pop));
        if (b.type === 'C' || b.type === 'I') html += row('i_jobs', LM.fmtNum(b.jobs));
        const cat = LM.CAT[b.type];
        if (cat && cat.upkeep) html += row('upkeep', LM.fmtMoney(cat.upkeep));
        if (cat && cat.power) html += row('capacity', LM.fmtNum(cat.power));
        if (b.type === 'water') html += row('capacity', LM.fmtNum(b.nearWater ? cat.water : 600));
        if (b.type === 'stadium' && this.extras) { const m = this.extras.matchOf(b); html += row('i_match', m ? LM.t('club_' + m.home) + ' ' + m.score[0] + ' : ' + m.score[1] + ' ' + LM.t('club_' + m.away) : LM.t('i_nomatch')); if (!m && b.powered) html += `<button class="btn" id="infoMatch" style="margin:6px 0 8px;width:100%">⚽ ${LM.t('match_open')}</button>`; }
        html += row('i_powered', b.powered ? LM.t('yes') : LM.t('no'));
        html += row('i_watered', b.watered ? LM.t('yes') : LM.t('no'));
        if (c.rotatable(b.type) && !b.ruin) html += row('i_front', `<span id="infoFront">${this.dirName(b.rot)}</span>`) + `<button class="btn" id="infoRot" style="margin-top:8px;width:100%">↻ ${LM.t('rot_btn')}</button>`;
      } else if (c.road[i]) html += `<h3>${LM.t('i_road')}</h3>`;
      else if (c.rail && c.rail[i]) html += `<h3>${LM.t('i_rail')}</h3>`;
      else if (c.type[i] === LM.T_WATER) html += `<h3>${LM.t('i_water')}</h3>`;
      else if (c.type[i] === LM.T_HILL) html += `<h3>${LM.t('i_hill')}</h3>`;
      else if (c.zone[i]) html += `<h3>${LM.t(['', 't_res', 't_com', 't_ind'][c.zone[i]])} ${LM.t('i_zone')}</h3>`;
      else html += `<h3>${LM.t('i_empty')}</h3>`;
      if (c.type[i] === LM.T_LAND) {
        html += row('i_value', c.value[i]);
        html += row('i_pollution', c.poll[i]);
      }
      this.ui.showInfo(html);
      this.infoBld = b && c.rotatable(b.type) && !b.ruin ? b : null;
      const rb = document.getElementById('infoRot');
      if (rb) rb.onclick = () => this.rotateInspected();
      const mb = document.getElementById('infoMatch');
      if (mb && b) mb.onclick = () => { if (this.extras.startMatch(this.city, b)) { mb.remove(); } };
      const [wx, wz] = LM.tileCenter(tx, tz);
      this.scene.preview.fill(0);
      this.scene.preview[i] = 3;
      this.dataDirty = true;
      this.inspected = performance.now();
      void wx; void wz;
    },

    key(k, e) {
      if (k === ' ') { this.speed = this.speed ? 0 : 1; this.ui.refreshSpeed(); e.preventDefault(); return; }
      if (k === 'escape' && this.tour) { this.toggleTour(false); return; }
      if (k === 'o') { this.toggleTour(); return; }
      if (k === 'h' && this.tour) { this.ui.tourCapOn = !this.ui.tourCapOn; this.ui.tourCaption(this.tourShot ? this.tourShot.cap() : null); return; }
      if (k === 'escape' && this.photo) { this.togglePhoto(false); return; }
      if (k === 'escape') { this.ui.setTool('inspect'); this.ui.closePanel(); this.toolCancel(); return; }
      if (k === 'x') { this.ui.setTool('bulldoze'); return; }
      if (k === 'n') { this.nextIncident(); return; }
      if (k === 'v') { this.nextOnCall(); return; }
      if (k === 'c') { this.cycleView(); return; }
      if (k === 'p') { this.togglePhoto(); return; }
      if (k === 't') { if (!this.rotatePlacement() && this.infoBld) this.rotateInspected(); return; }
      if (k === 'm' && this.overlay) { this.nextSpot(e.shiftKey ? -1 : 1); return; }
      const t = LM.TOOLS.find(t => t.key === k);
      if (t) this.ui.setTool(t.id);
    },

    // drop quality automatically when frames are slow (phones), up to a smaller render scale
    adapt(dt) {
      this.runT = (this.runT || 0) + dt;
      if (this.runT < 4 || this.userQuality) return;
      this.slowAcc = (this.slowAcc || 0) + dt; this.slowN = (this.slowN || 0) + 1;
      if (this.slowAcc < 3) return;
      const avg = this.slowAcc / this.slowN;
      this.slowAcc = 0; this.slowN = 0;
      if (avg < 1 / 22) return;
      if (this.quality > 0) {
        this.trySetQuality(this.quality - 1); this.sceneDirty = true; this.saveSettings(); this.runT = 0;
        this.ui.toast(LM.t('auto_lower'), 'info');
      } else if (this.renderer.scaleMul > 0.55) {
        this.renderer.scaleMul = Math.max(0.5, this.renderer.scaleMul - 0.15);
        this.renderer.resize(true); this.runT = 0;
        if (this.renderer.scaleMul < 0.8 && this.renderer.flags.shadows && avg > 1 / 15) { this.renderer.flags.shadows = false; }
        this.ui.toast(LM.t('auto_lower'), 'info');
      }
    },

    // ------------------------------------------------------------ loop
    frame(t) {
      if (this.lost) return;
      const dt = Math.min(0.1, (t - this.last) / 1000);
      this.last = t;
      const now = t / 1000;
      const c = this.city;
      try {
        c.step(dt, this.speed, this.rnd);
        c.updateIncidents(dt, this.speed, this.rnd);
        c.updateDisaster(dt, this.speed, this.rnd);
        this.weather.forced = c.disaster && (c.disaster.kind === 'tornado' || c.disaster.kind === 'flood') ? 'storm' : null;
        this.renderer.weather = this.weather.update(dt, LM.seasonNow, this.speed === 0);
        while (c.events.length) { const ev = c.events.shift(); const at = ev.vars && ev.vars.at; if (/^dis_(quake|flood|tornado)$/.test(ev.key)) this.audio.disaster(ev.key.slice(4)); this.ui.toast(LM.t(ev.key, ev.vars), ev.kind, at ? () => this.jumpTo(at[0], at[1], at[2]) : null); }
        let sceneDirty = !!this.sceneDirty;
        // growth animations need every frame; scaffolds rising only need a few updates a second
        const animDue = this.scene.animating && (this.scene.growing || now - (this.lastAnim || 0) > 0.2);
        if (c.version !== this.lastVer || animDue) { this.scene.rebuild(c, now); this.lastVer = c.version; this.lastAnim = now; sceneDirty = true; }
        this.dataAcc = (this.dataAcc || 0) + dt;
        if (sceneDirty || this.dataDirty || c.dirty.data || this.dataAcc > 0.5) {
          this.scene.buildData(c, this.overlay, now);
          this.dataDirty = false; c.dirty.data = false; this.dataAcc = 0;
        }
        if (this.inspected && now * 1000 - this.inspected > 2500 && !this.drag) { this.inspected = 0; this.clearPreview(); }
        this.traffic.update(c, this.scene, dt, this.quality, this.speed === 0);
        this.extras.update(c, this.traffic, dt, this.speed === 0);
        this.cam.shake = c.shake > 0 && !this.photo ? Math.min(1, c.shake / 2.5) : 0;
        const r = this.canvas.getBoundingClientRect();
        this.updateFollow(dt);
        this.updateTour(dt);
        this.cam.update(dt, r.width > 0 && r.height > 0 ? r.width / r.height : 16 / 9);
        this.renderer.upload(this.scene, this.traffic, c, this.overlay, sceneDirty);
        this.sceneDirty = false;
        this.renderer.render(this.cam, c, { overlay: this.overlay, grid: this.ui.tool !== 'inspect' && !this.photo });
        if (this.snap) { this.snap = false; this.savePhoto(); }
        try { this.audio.update(dt, c, this.cam, this.scene, this.traffic, this.speed === 0); } catch (e) { console.warn('audio', e); }
      } catch (e) {
        this.fail(e);
        return;
      }
      this.uiAcc += dt;
      if (this.uiAcc > 0.25) { this.uiAcc = 0; this.ui.update(c); }
      this.mmAcc = (this.mmAcc || 0) + dt;
      if (this.mmAcc > 0.2) { this.mmAcc = 0; try { this.ui.drawMinimap(); } catch (e) { console.warn('minimap', e); } }
      if (this.runT > 20 && !this.clearedLost) { this.clearedLost = true; sessionSet('lm.lost', ''); }
      this.saveAcc += dt;
      if (this.saveAcc > 45) { this.saveAcc = 0; this.save(false); }
      this.adapt(dt);
      this.fpsAcc += dt; this.fpsN++;
      if (this.fpsAcc > 1) {
        const f = document.getElementById('fps');
        if (f) f.textContent = `${Math.round(this.fpsN / this.fpsAcc)} fps · ${this.renderer.w}×${this.renderer.h} · ${this.renderer.gl1 ? 'WebGL1' : 'WebGL2'} · ${this.renderer.enc === 1 ? 'HDR16F' : 'RGBA8'}`;
        this.fpsAcc = 0; this.fpsN = 0;
      }
      requestAnimationFrame((tt) => this.frame(tt));
    },
  };
  LM.App = App;
  window.addEventListener('DOMContentLoaded', () => {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready((d) => App.init(d || {}));
    else App.init((hot && hot.data) || {});
  });
})(window.LM);
