// Lumenmere — orbit camera with smoothing, picking, mouse / touch / keyboard controls
'use strict';
(function (LM) {
  const N = LM.N, TILE = LM.TILE;
  class Camera {
    constructor() {
      this.target = [0, 0, 0]; this.goal = [0, 0, 0];
      this.yaw = 0.7; this.yawGoal = 0.7;
      this.dist = 60; this.distGoal = 60;
      this.tiltOff = 0; this.tiltGoal = 0;
      this.fov = 42 * Math.PI / 180;
      this.keys = new Set();
    }
    pitchFor(d) { return LM.clamp(LM.lerp(0.5, 1.02, LM.smooth(8, 150, d)) + this.tiltOff, 0.22, 1.45); }
    update(dt, aspect) {
      const k = 1 - Math.exp(-dt * (this.smooth || 10));
      // keyboard pan / rotate
      const pan = this.dist * 0.9 * dt;
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      const K = this.keys;
      if (['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => K.has(k))) this.moved = true;
      if (K.has('w') || K.has('arrowup')) { this.goal[0] += fx * pan; this.goal[2] += fz * pan; }
      if (K.has('s') || K.has('arrowdown')) { this.goal[0] -= fx * pan; this.goal[2] -= fz * pan; }
      if (K.has('a') || K.has('arrowleft')) { this.goal[0] -= rx * pan; this.goal[2] -= rz * pan; }
      if (K.has('d') || K.has('arrowright')) { this.goal[0] += rx * pan; this.goal[2] += rz * pan; }
      if (K.has('q')) this.yawGoal += dt * 1.6;
      if (K.has('e')) this.yawGoal -= dt * 1.6;
      if (K.has('r')) this.tiltGoal = Math.min(0.6, this.tiltGoal + dt);
      if (K.has('f')) this.tiltGoal = Math.max(-0.4, this.tiltGoal - dt);
      if (K.has('=') || K.has('+')) this.distGoal *= Math.exp(-dt * 1.5);
      if (K.has('-')) this.distGoal *= Math.exp(dt * 1.5);
      const lim = N * TILE / 2 + 6;
      this.goal[0] = LM.clamp(this.goal[0], -lim, lim); this.goal[2] = LM.clamp(this.goal[2], -lim, lim);
      this.distGoal = LM.clamp(this.distGoal, 7, 230);
      for (let i = 0; i < 3; i++) this.target[i] += (this.goal[i] - this.target[i]) * k;
      this.yaw += (this.yawGoal - this.yaw) * k;
      this.dist += (this.distGoal - this.dist) * k;
      this.tiltOff += (this.tiltGoal - this.tiltOff) * k;
      this.pitch = this.pitchFor(this.dist);
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      this.pos = [this.target[0] + cp * Math.sin(this.yaw) * this.dist, this.target[1] + sp * this.dist, this.target[2] + cp * Math.cos(this.yaw) * this.dist];
      this.near = Math.max(0.25, this.dist * 0.02);
      this.far = 2600;
      let fov = this.fov;
      const o = this.override;
      if (this.shake > 0 && !o) {
        // earthquake: the view trembles
        const a = this.shake * this.dist * 0.006, T = performance.now() / 1000;
        const jx = (Math.sin(T * 47.0) + Math.sin(T * 31.7)) * a, jy = Math.sin(T * 53.3) * a * 0.6, jz = (Math.cos(T * 41.3) + Math.sin(T * 27.1)) * a;
        this.pos = [this.pos[0] + jx, this.pos[1] + jy, this.pos[2] + jz];
      }
      if (o) {
        // a camera placed by the game (behind or inside a vehicle)
        this.pos = o.pos.slice(); this.target = o.look.slice();
        this.near = 0.035; this.far = 1100; fov = o.fov || fov;
      }
      this.view = LM.M.lookAt(this.pos, this.target, [0, 1, 0]);
      this.proj = LM.M.perspective(fov, aspect, this.near, this.far);
      this.viewProj = LM.M.mul(this.proj, this.view);
      this.invVP = LM.M.invert(this.viewProj);
      LM.camPos = this.pos;
    }
    // world point on ground plane (y = 0) under a screen point (CSS px)
    pick(px, py, w, h) {
      if (!this.invVP) return null;
      const x = px / w * 2 - 1, y = 1 - py / h * 2;
      const a = LM.M.xform(this.invVP, x, y, -1, 1), b = LM.M.xform(this.invVP, x, y, 1, 1);
      const p0 = [a[0] / a[3], a[1] / a[3], a[2] / a[3]], p1 = [b[0] / b[3], b[1] / b[3], b[2] / b[3]];
      const dy = p1[1] - p0[1];
      if (Math.abs(dy) < 1e-6) return null;
      const t = (0 - p0[1]) / dy;
      if (t < 0) return null;
      return [p0[0] + (p1[0] - p0[0]) * t, 0, p0[2] + (p1[2] - p0[2]) * t];
    }
    panBy(dxPx, dyPx, h) {
      this.panAcc = (this.panAcc || 0) + Math.abs(dxPx) + Math.abs(dyPx);
      if (this.panAcc > 8) this.moved = true;
      const s = this.dist * 1.15 / h;
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const kk = 1 / Math.max(0.35, Math.sin(this.pitch));
      this.goal[0] += (-dxPx * rx + dyPx * fx * kk) * s;
      this.goal[2] += (-dxPx * rz + dyPx * fz * kk) * s;
    }
    focus(x, z, d) { this.goal = [x, 0, z]; if (d) this.distGoal = d; }
  }
  LM.Camera = Camera;

  // ---------------------------------------------------------------- input
  class Input {
    constructor(canvas, cam, handlers) {
      this.c = canvas; this.cam = cam; this.h = handlers;
      this.ptrs = new Map();
      this.mode = null; // 'tool' | 'pan' | 'rotate' | 'gesture'
      canvas.addEventListener('pointerdown', e => this.down(e));
      window.addEventListener('pointermove', e => this.move(e));
      window.addEventListener('pointerup', e => this.up(e));
      window.addEventListener('pointercancel', e => this.up(e, true));
      canvas.addEventListener('wheel', e => { e.preventDefault(); cam.distGoal *= Math.exp(e.deltaY * (e.deltaMode ? 0.05 : 0.0012)); }, { passive: false });
      canvas.addEventListener('contextmenu', e => e.preventDefault());
      window.addEventListener('keydown', e => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
        const k = e.key.toLowerCase();
        cam.keys.add(k);
        if (this.h.key) this.h.key(k, e);
      });
      window.addEventListener('keyup', e => cam.keys.delete(e.key.toLowerCase()));
      window.addEventListener('blur', () => cam.keys.clear());
    }
    rel(e) { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.width, r.height]; }
    down(e) {
      this.cam.panAcc = 0;
      this.c.setPointerCapture && this.c.setPointerCapture(e.pointerId);
      const [x, y] = this.rel(e);
      this.ptrs.set(e.pointerId, { x, y, sx: x, sy: y, t: performance.now(), type: e.pointerType, button: e.button });
      if (this.ptrs.size === 2) {
        if (this.mode === 'tool' && this.h.cancel) this.h.cancel();
        this.mode = 'gesture';
        this.g = this.gestureState();
        return;
      }
      if (this.ptrs.size > 2) return;
      if (e.pointerType === 'mouse') {
        if (e.button === 2) this.mode = 'rotate';
        else if (e.button === 1 || e.shiftKey) this.mode = 'pan';
        else this.mode = this.h.toolActive() ? 'tool' : 'pan';
      } else this.mode = this.h.toolActive() ? 'tool' : 'pan';
      if (this.mode === 'tool') this.h.toolStart(x, y);
    }
    gestureState() {
      const p = [...this.ptrs.values()];
      return { cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), a: Math.atan2(p[1].y - p[0].y, p[1].x - p[0].x) };
    }
    move(e) {
      const [x, y, w, h] = this.rel(e);
      const p = this.ptrs.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse' && this.h.hover) this.h.hover(x, y, w, h); return; }
      const dx = x - p.x, dy = y - p.y;
      p.x = x; p.y = y;
      if (this.mode === 'gesture' && this.ptrs.size >= 2) {
        const g = this.gestureState(), o = this.g;
        this.cam.panBy(g.cx - o.cx, g.cy - o.cy, h);
        if (o.d > 10 && g.d > 10) this.cam.distGoal *= o.d / g.d;
        let da = g.a - o.a;
        if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        this.cam.yawGoal += da;
        this.g = g;
      } else if (this.mode === 'pan') this.cam.panBy(dx, dy, h);
      else if (this.mode === 'rotate') { this.cam.yawGoal -= dx * 0.006; this.cam.tiltGoal = LM.clamp(this.cam.tiltGoal + dy * 0.004, -0.4, 0.6); }
      else if (this.mode === 'tool') this.h.toolMove(x, y, w, h);
    }
    up(e, cancel) {
      const p = this.ptrs.get(e.pointerId);
      if (!p) return;
      this.ptrs.delete(e.pointerId);
      const tap = performance.now() - p.t < 350 && Math.hypot(p.x - p.sx, p.y - p.sy) < 8;
      if (this.mode === 'tool' && this.ptrs.size === 0) { if (cancel) this.h.cancel(); else this.h.toolEnd(); }
      else if (this.mode === 'pan' && tap && this.ptrs.size === 0 && this.h.tap) { const [x, y, w, h] = this.rel(e); this.h.tap(x, y, w, h); }
      if (this.ptrs.size === 0) this.mode = null;
      else if (this.ptrs.size === 1 && this.mode === 'gesture') this.mode = 'pan';
    }
  }
  LM.Input = Input;
})(window.LM);
