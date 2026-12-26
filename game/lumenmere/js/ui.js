// Lumenmere — HTML interface (toolbar, stats, panels, toasts). All icons are inline SVG drawn here.
'use strict';
(function (LM) {
  const ico = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const ICON = {
    inspect: ico('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5"/>'),
    road: ico('<path d="M8 3L5 21M16 3l3 18"/><path d="M12 4v3M12 10.5v3M12 17v3" stroke-dasharray="0"/>'),
    highway: ico('<path d="M6 3L2 21M18 3l4 18"/><path d="M12 3v18" stroke-width="2.6"/><path d="M8.6 5l-.5 3M8 11l-.5 3M7.3 17l-.5 3M15.4 5l.5 3M16 11l.5 3M16.7 17l.5 3"/>'),
    goals: ico('<path d="M8 4h8v5a4 4 0 01-8 0V4z"/><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8.5 20h7M10 17h4"/>'),
    tour: ico('<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/><circle cx="8" cy="12" r="1.6"/>'),
    photo: ico('<path d="M4 8h3l1.6-2.4h6.8L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>'),
    lock: ico('<rect x="5.5" y="11" width="13" height="9" rx="2"/><path d="M8.5 11V8a3.5 3.5 0 017 0v3"/>'),
    view: ico('<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>'),
    res: ico('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>'),
    com: ico('<rect x="4" y="8" width="16" height="12" rx="1"/><path d="M4 8l2-4h12l2 4"/><path d="M8 13h3M13 13h3M8 16h8"/>'),
    ind: ico('<path d="M3 20V10l5 3V10l5 3V6h3v7l5-3v10z"/><path d="M7 17h2M12 17h2M17 17h1"/>'),
    power: ico('<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>'),
    solar: ico('<path d="M3 17l3-9h12l3 9z"/><path d="M4.5 12.5h15M9 8l-1 9M15 8l1 9"/><path d="M12 17v4M8 21h8"/>'),
    water: ico('<path d="M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.5 6-11z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5"/>'),
    police: ico('<path d="M12 3l7 3v5c0 5-3.2 8.3-7 10-3.8-1.7-7-5-7-10V6z"/><path d="M12 8l1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/>'),
    fire: ico('<path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-3.5 2.7-5.6 4-8.8 1.6 1.7 2 3 2 4.5 1-1 1.8-2.4 2-4 2.6 2.1 5 5.1 5 8.3 0 3.5-2.5 6.2-6.5 6.2z"/>'),
    clinic: ico('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>'),
    school: ico('<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 9v6"/>'),
    park: ico('<path d="M12 21v-6"/><circle cx="12" cy="9" r="5.5"/><path d="M7 21h10"/>'),
    plaza: ico('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5"/>'),
    tower: ico('<path d="M12 2v4"/><path d="M8 9h8l-1 3H9z"/><path d="M10.5 12L9 21h6l-1.5-9"/><circle cx="12" cy="6.5" r="1"/>'),
    tree: ico('<path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v5"/>'),
    museum: ico('<path d="M3 20h18M4 10h16M12 3l8 5H4z"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8"/>'),
    ferris: ico('<circle cx="12" cy="10" r="7"/><path d="M12 3v14M5 10h14M7 5l10 10M17 5L7 15"/><path d="M8 21l4-11 4 11"/>'),
    stadium: ico('<ellipse cx="12" cy="11" rx="9" ry="5"/><ellipse cx="12" cy="11" rx="4.5" ry="2.2"/><path d="M3 11v4c0 2.8 4 5 9 5s9-2.2 9-5v-4"/>'),
    airport: ico('<path d="M21 15.5v-2l-8-5V4a1.5 1.5 0 00-3 0v4.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z"/>'),
    port: ico('<path d="M3 20h18M5 20V9l4-2v13M9 9h8M15 9v4M13 13h4v3h-4zM17 6v3M4 17h5"/>'),
    harbor: ico('<circle cx="12" cy="5" r="2"/><path d="M12 7v14M5 13H3a9 9 0 0018 0h-2M8 10h8"/>'),
    disaster: ico('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),
    saves: ico('<path d="M3 6h6l2 2h10v11H3z"/><path d="M12 11v5M9.5 13.5L12 16l2.5-2.5"/>'),
    bulldoze: ico('<path d="M3 17h11v-5l-3-4H5v9"/><path d="M14 12h3l4 5h-7"/><circle cx="6.5" cy="18.5" r="1.8"/><circle cx="12.5" cy="18.5" r="1.8"/>'),
    budget: ico('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.5"/>'),
    overlay: ico('<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 16l9 5 9-5"/>'),
    settings: ico('<path d="M19.34 10.05 L22.07 10.37 L22.07 13.63 L19.34 13.95 L18.57 15.81 L20.27 17.97 L17.97 20.27 L15.81 18.57 L13.95 19.34 L13.63 22.07 L10.37 22.07 L10.05 19.34 L8.19 18.57 L6.03 20.27 L3.73 17.97 L5.43 15.81 L4.66 13.95 L1.93 13.63 L1.93 10.37 L4.66 10.05 L5.43 8.19 L3.73 6.03 L6.03 3.73 L8.19 5.43 L10.05 4.66 L10.37 1.93 L13.63 1.93 L13.95 4.66 L15.81 5.43 L17.97 3.73 L20.27 6.03 L18.57 8.19 Z"/><circle cx="12" cy="12" r="3.2"/>'),
    help: ico('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.2v.3"/>'),
    pause: ico('<path d="M9 5v14M15 5v14"/>'),
    play: ico('<path d="M8 5l11 7-11 7z"/>'),
    fast: ico('<path d="M4 6l8 6-8 6zM12 6l8 6-8 6z"/>'),
    ultra: ico('<path d="M2 6l6 6-6 6zM9 6l6 6-6 6zM16 6l6 6-6 6z"/>'),
    rail: ico('<path d="M8 2L6 22M16 2l2 20"/><path d="M5.5 6h13M5 11h14M4.5 16h15"/>'),
    busstop: ico('<path d="M5 21V8"/><rect x="3" y="3" width="5" height="5" rx="1"/><path d="M10 20h11V9H10z"/><path d="M10 13h11"/><circle cx="13" cy="20" r="1.2"/><circle cx="18" cy="20" r="1.2"/>'),
    target: ico('<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    follow: ico('<path d="M3 13l2-5h11l3 5v4H3z"/><circle cx="7" cy="17" r="1.6"/><circle cx="16" cy="17" r="1.6"/><path d="M9 4h3"/><path d="M10.5 4v4"/>'),
    stats: ico('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
    station: ico('<path d="M3 20h18M5 20V10l7-5 7 5v10"/><path d="M9 20v-5h6v5M8 11h8"/>'),
    fill: ico('<path d="M2 20h20"/><path d="M3 16c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0"/><path d="M12 3v8M8.5 7.5 12 11l3.5-3.5"/>'),
    dig: ico('<path d="M2 20h20"/><path d="M6 16c2 1.5 4 1.5 6 0s4-1.5 6 0"/><path d="M12 11V3M8.5 6.5 12 3l3.5 3.5"/>'),
    level: ico('<path d="M2 20h20"/><path d="M3 16l5-7 3 4 2-3 4 6"/><path d="M14 6l5-3M19 3v4"/>'),
    close: ico('<path d="M6 6l12 12M18 6L6 18"/>'),
    sun: ico('<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.8 1.8M17.2 17.2L19 19M5 19l1.8-1.8M17.2 6.8L19 5"/>'),
    logo: '<svg viewBox="0 0 32 32"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff8a3d"/></linearGradient></defs><circle cx="16" cy="16" r="15" fill="#10182a"/><path d="M5 22h22" stroke="#5fb4ff" stroke-width="1.6" stroke-linecap="round"/><path d="M8 22v-6h3v6M12.5 22V10h4v12M18 22v-8h3.5v8" fill="url(#lg)"/><circle cx="23" cy="9" r="2.2" fill="#ffd27a"/></svg>',
  };
  LM.ICON = ICON;

  // tools; 'g' puts several under one toolbar button that opens a tray, a tool with no 'g' has its own button
  const TOOLS = [
    { id: 'inspect', key: '1' },
    { id: 'bulldoze', key: 'x' },
    { id: 'road', g: 'g_road', key: '2' },
    { id: 'highway', g: 'g_road' },
    { id: 'rail', g: 'g_road' },
    { id: 'station', g: 'g_road' },
    { id: 'busstop', g: 'g_road' },
    { id: 'level', g: 'g_land2' },
    { id: 'fill', g: 'g_land2' },
    { id: 'dig', g: 'g_land2' },
    { id: 'tree', g: 'g_land2' },
    { id: 'res', key: '3', color: '#4fd16a' },
    { id: 'com', key: '4', color: '#4f8cff' },
    { id: 'ind', key: '5', color: '#ffc23a' },
    { id: 'power', g: 'g_util', key: '6' },
    { id: 'solar', g: 'g_util' },
    { id: 'water', g: 'g_util', key: '7' },
    { id: 'police', g: 'g_serv', key: '8' },
    { id: 'fire', g: 'g_serv' },
    { id: 'clinic', g: 'g_serv' },
    { id: 'school', g: 'g_serv' },
    { id: 'park', g: 'g_misc', key: '9' },
    { id: 'plaza', g: 'g_misc' },
    { id: 'tower', g: 'g_misc' },
    { id: 'museum', g: 'g_sight' },
    { id: 'ferris', g: 'g_sight' },
    { id: 'stadium', g: 'g_sight' },
    { id: 'harbor', g: 'g_trade' },
    { id: 'port', g: 'g_trade' },
    { id: 'airport', g: 'g_trade' },
  ];
  LM.TOOLS = TOOLS;

  const $ = (s) => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };

  class UI {
    constructor(app) {
      this.app = app;
      this.tool = 'inspect';
      this.panel = null;
      this.build();
      this.applyLang();
    }

    build() {
      const app = this.app;
      $('#logo').innerHTML = ICON.logo;
      // speed
      const sp = $('#speed');
      ['pause', 'play', 'fast', 'ultra'].forEach((k, i) => {
        const b = el('button', 'ib', ICON[k]);
        b.dataset.speed = i; b.dataset.tt = k;
        b.onclick = () => { app.speed = i; this.refreshSpeed(); };
        sp.appendChild(b);
      });
      // side buttons
      const side = $('#side');
      [['goals', () => this.openGoals()], ['budget', () => this.openBudget()], ['stats', () => this.openStats()], ['disaster', () => this.openDisasters()], ['photo', () => this.app.togglePhoto(true)], ['tour', () => this.app.toggleTour(true)], ['overlay', () => this.openOverlay()], ['settings', () => this.openSettings()], ['help', () => this.openHelp()]].forEach(([k, fn]) => {
        const b = el('button', 'ib round', ICON[k]); b.dataset.tt = k; b.onclick = fn; side.appendChild(b);
      });
      // minimap: tap or drag to move the camera there
      const mm = $('#minimap');
      if (mm) {
        const go = (e) => {
          const r = mm.getBoundingClientRect(), T = LM.TILE, N = LM.N;
          const x = (e.clientX - r.left) / r.width * N, z = (e.clientY - r.top) / r.height * N;
          app.cam.goal[0] = (x - N / 2) * T; app.cam.goal[2] = (z - N / 2) * T;
        };
        mm.addEventListener('pointerdown', (e) => { e.stopPropagation(); mm.setPointerCapture(e.pointerId); this.mmDrag = true; go(e); });
        mm.addEventListener('pointermove', (e) => { if (this.mmDrag) go(e); });
        mm.addEventListener('pointerup', () => { this.mmDrag = false; });
      }
      // toolbar
      const tb = $('#tools'), fly = $('#flyout');
      this.groupPick = {};   // the tool each group button shows (the last one used)
      const mk = (t) => {
        const b = el('button', 'tool', ICON[t.id] + '<span class="tl"></span><span class="tc"></span><span class="lk">' + ICON.lock + '</span>');
        b.dataset.tool = t.id;
        if (t.color) b.style.setProperty('--zc', t.color);
        b.onclick = () => {
          const c = this.app.city;
          if (c && !c.unlocked(t.id)) { this.toast(LM.t('locked', { n: LM.fmtNum(c.unlockPop(t.id)) }), 'warn'); LM.sfx && LM.sfx('fail'); return; }
          this.setTool(t.id); this.closeFly();
        };
        return b;
      };
      const seps = { res: 1, power: 1, bulldoze: 0, road: 1 };
      for (const t of TOOLS) {
        if (!t.g) { if (seps[t.id]) tb.appendChild(el('div', 'sep')); tb.appendChild(mk(t)); continue; }
        if (this.groupPick[t.g]) continue;
        this.groupPick[t.g] = t.id;
        if (seps[t.id] || t.g === 'g_util') tb.appendChild(el('div', 'sep'));
        const gb = el('button', 'tool tgrp', '<span class="gi"></span><span class="tl"></span><span class="tc"></span><span class="lk">' + ICON.lock + '</span><span class="more"></span>');
        gb.dataset.group = t.g;
        gb.onclick = (e) => { e.stopPropagation(); this.openFly(t.g, gb); };
        tb.appendChild(gb);
        const tray = el('div', 'tray hidden'); tray.dataset.group = t.g;
        tray.appendChild(el('div', 'trayT', ''));
        const row = el('div', 'trayR');
        for (const u of TOOLS) if (u.g === t.g) row.appendChild(mk(u));
        tray.appendChild(row);
        fly.appendChild(tray);
      }
      tb.addEventListener('scroll', () => this.closeFly());
      document.addEventListener('pointerdown', (e) => { if (this.flyG && !e.target.closest('#flyout') && !e.target.closest('.tgrp')) this.closeFly(); });
      this.refreshGroups();
      $('#panelClose').innerHTML = ICON.close;
      $('#panelClose').onclick = () => this.closePanel();
      $('#infoClose').innerHTML = ICON.close;
      $('#infoClose').onclick = () => $('#info').classList.add('hidden');
      this.refreshSpeed();
      this.setTool('inspect');
    }

    applyLang() {
      document.documentElement.lang = LM.lang;
      document.title = LM.t('title') + ' — ' + LM.t('subtitle');
      document.querySelectorAll('[data-t]').forEach(e => { e.textContent = LM.t(e.dataset.t); });
      document.querySelectorAll('[data-tt]').forEach(e => { e.title = LM.t(e.dataset.tt); e.setAttribute('aria-label', LM.t(e.dataset.tt)); });
      document.querySelectorAll('.tool[data-tool]').forEach(b => {
        const id = b.dataset.tool, c = LM.CAT[id];
        b.querySelector('.tl').textContent = LM.t('t_' + id);
        b.title = LM.t('t_' + id);
        b.querySelector('.tc').textContent = c && c.cost ? LM.fmtMoney(c.cost) : '';
      });
      document.querySelectorAll('#flyout .tray').forEach(tr => { tr.querySelector('.trayT').textContent = LM.t(tr.dataset.group); });
      this.refreshGroups && this.refreshGroups();
      this.lockKey = null;
      if (this.panel) this.reopen();
    }

    refreshSpeed() { document.querySelectorAll('#speed .ib').forEach(b => b.classList.toggle('on', +b.dataset.speed === this.app.speed)); }

    setTool(id) {
      const c = this.app.city;
      if (c && c.unlocked && !c.unlocked(id)) { this.toast(LM.t('locked', { n: LM.fmtNum(c.unlockPop(id)) }), 'warn'); return; }
      this.tool = id;
      const t = TOOLS.find(q => q.id === id);
      if (t && t.g) this.groupPick[t.g] = id;
      document.querySelectorAll('.tool[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === id));
      this.refreshGroups();
      this.app.onToolChange && this.app.onToolChange(id);
      const b = t && t.g ? document.querySelector(`#tools .tgrp[data-group="${t.g}"]`) : document.querySelector(`#tools .tool[data-tool="${id}"]`);
      if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
    // group buttons show the tool last picked in them, and open a tray of the rest
    refreshGroups() {
      if (!this.groupPick) return;
      const city = this.app.city;
      document.querySelectorAll('#tools .tgrp').forEach(gb => {
        const g = gb.dataset.group, id = this.groupPick[g], c = LM.CAT[id];
        const members = TOOLS.filter(q => q.g === g);
        gb.querySelector('.gi').innerHTML = ICON[id];
        gb.querySelector('.tl').textContent = LM.t('t_' + id);
        gb.querySelector('.tc').textContent = c && c.cost ? LM.fmtMoney(c.cost) : '';
        gb.querySelector('.more').textContent = members.length;
        gb.title = LM.t(g) + ' · ' + members.map(q => LM.t('t_' + q.id)).join(', ');
        gb.classList.toggle('on', members.some(q => q.id === this.tool));
        if (city && city.unlocked) {
          gb.classList.toggle('locked', members.every(q => !city.unlocked(q.id)));
          gb.classList.toggle('fresh', !!(city.stageNew && members.some(q => city.stageNew.includes(q.id) && city.unlocked(q.id))));
        }
      });
    }
    openFly(g, gb) {
      if (this.flyG === g) { this.closeFly(); return; }
      this.closeFly();
      const tray = document.querySelector(`#flyout .tray[data-group="${g}"]`);
      if (!tray) return;
      tray.classList.remove('hidden');
      this.flyG = g;
      const r = gb.getBoundingClientRect(), w = tray.offsetWidth || 300;
      const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
      tray.style.left = left + 'px';
      tray.style.bottom = (window.innerHeight - r.top + 10) + 'px';
      LM.sfx && LM.sfx('click');
    }
    closeFly() {
      if (!this.flyG) return;
      document.querySelectorAll('#flyout .tray').forEach(t => t.classList.add('hidden'));
      this.flyG = null;
    }

    // ------------------------------------------------------------ live HUD
    update(city) {
      const s = city.stats;
      $('#money').textContent = LM.fmtMoney(city.money);
      $('#money').classList.toggle('neg', city.money < 0);
      $('#pop').textContent = LM.fmtNum(s.pop);
      $('#happy').textContent = Math.round(s.happy) + '%';
      $('#happyDot').style.background = s.happy > 66 ? '#4fd16a' : s.happy > 40 ? '#ffc23a' : '#ff5a4a';
      $('#date').textContent = city.dateString();
      $('#clock').textContent = city.clockString() + (this.app.weather ? ' · ' + this.app.weather.label() : '');
      const set = (id, v) => { const e = $(id); const h = Math.abs(v) * 100; e.style.height = h * 0.5 + '%'; e.classList.toggle('neg', v < 0); e.style.top = v >= 0 ? (50 - h * 0.5) + '%' : '50%'; };
      set('#dR', city.demand.R); set('#dC', city.demand.C); set('#dI', city.demand.I);
      this.refreshLocks(city);
      if (this.panel === 'budget') this.refreshBudget();
      if (this.panel === 'goals') this.refreshGoals();
      if (this.panel === 'stats') this.refreshStats();
      if (this.panel === 'disaster') this.refreshDisasters();
      if (this.panel === 'saves') this.refreshSaves();
      this.refreshIncidents(city);
      const sideD = document.querySelector('#side [data-tt="disaster"]');
      if (sideD) sideD.classList.toggle('alert', !!city.disaster || (city.ruinCount || 0) > 0);
    }

    refreshLocks(city) {
      const key = city.stage + ':' + city.sandbox;
      if (this.lockKey === key) return;
      this.lockKey = key;
      document.querySelectorAll('.tool[data-tool]').forEach(b => {
        const id = b.dataset.tool, lk = !city.unlocked(id);
        b.classList.toggle('locked', lk);
        b.classList.toggle('fresh', !!(city.stageNew && city.stageNew.includes(id)));
        b.title = LM.t('t_' + id) + (lk ? ' · ' + LM.t('locked_tt', { n: LM.fmtNum(city.unlockPop(id)) }) : '');
      });
      this.refreshGroups();
      if (!city.unlocked(this.tool)) this.setTool('inspect');
    }

    // ------------------------------------------------------------ stages and goals
    openGoals() {
      const body = el('div', 'goals');
      this.goalsBody = body;
      this.openPanel('goals', LM.t('goals'), body);
      this.goalsKey = null;
      this.refreshGoals();
    }
    refreshGoals() {
      const c = this.app.city, body = this.goalsBody;
      if (!body || !c) return;
      const S = LM.STAGES, st = c.stage, nx = S[st + 1];
      const list = c.goalList();
      const key = [st, Math.round(c.stats.pop / 10), list.map(g => g.done).join(), c.sandbox, LM.lang].join('|');
      if (key === this.goalsKey) return;
      this.goalsKey = key;
      let h = `<div class="stg"><span class="mut">${LM.t('stage_now')}</span><b>${LM.t('stage_' + st)}</b></div>`;
      if (nx) {
        const p0 = S[st].pop, f = LM.clamp((c.stats.pop - p0) / (nx.pop - p0), 0, 1);
        h += `<div class="nxt">${LM.t('next_stage', { name: LM.t('stage_' + (st + 1)), n: LM.fmtNum(nx.pop) })}</div>
          <div class="pbar"><i style="width:${(f * 100).toFixed(1)}%"></i></div>
          <div class="fine">${LM.fmtNum(c.stats.pop)} / ${LM.fmtNum(nx.pop)} · ${LM.t('reward')} ${LM.fmtMoney(nx.reward)}</div>`;
        if (nx.open.length) h += `<div class="opens"><span class="mut">${LM.t('opens')}</span>${nx.open.map(t => `<span class="otool">${ICON[t] || ''}${LM.t('t_' + t)}</span>`).join('')}</div>`;
      } else h += `<div class="nxt">${LM.t('max_stage')}</div>`;
      h += `<h4>${LM.t('side_goals')}</h4>`;
      for (const g of list) h += `<div class="goal${g.done ? ' done' : ''}"><span class="ck">${g.done ? '✓' : ''}</span><span>${LM.t(g.id, { n: g.n })}</span><b>+${LM.fmtMoney(g.reward)}</b></div>`;
      body.innerHTML = h;
    }

    toast(text, kind, onClick) {
      const t = el('div', 'toast ' + (kind || '') + (onClick ? ' click' : ''), text);
      if (onClick) t.onclick = () => { onClick(); t.remove(); };
      $('#toasts').appendChild(t);
      requestAnimationFrame(() => t.classList.add('in'));
      setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, 3200);
      const all = $('#toasts').children;
      if (all.length > 4) all[0].remove();
    }

    tip(x, y, text) {
      const t = $('#tip');
      if (!text) { t.classList.add('hidden'); return; }
      t.classList.remove('hidden');
      t.innerHTML = text;
      t.style.transform = `translate(${Math.round(x + 16)}px, ${Math.round(y - 34)}px)`;
    }

    // ------------------------------------------------------------ panels
    openPanel(name, title, body) {
      this.panel = name;
      $('#panelTitle').textContent = title;
      const b = $('#panelBody'); b.innerHTML = ''; b.appendChild(body);
      $('#panel').classList.remove('hidden');
    }
    closePanel() { this.panel = null; $('#panel').classList.add('hidden'); }
    reopen() { const p = this.panel; if (p === 'stats') this.openStats(); else if (p === 'budget') this.openBudget(); else if (p === 'overlay') this.openOverlay(); else if (p === 'settings') this.openSettings(); else if (p === 'help') this.openHelp(); else if (p === 'goals') this.openGoals(); else if (p === 'disaster') this.openDisasters(); else if (p === 'saves') this.openSaves(); }

    slider(label, min, max, val, fmt, on) {
      const w = el('label', 'row slider');
      w.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" value="${val}"><b>${fmt(val)}</b>`;
      const inp = w.querySelector('input'), out = w.querySelector('b');
      inp.oninput = () => { out.textContent = fmt(+inp.value); on(+inp.value); };
      return w;
    }

    openBudget() {
      const c = this.app.city;
      const body = el('div', 'budget');
      body.appendChild(this.slider(LM.t('tax_r'), 0, 20, c.tax.R, v => v + '%', v => { c.tax.R = v; }));
      body.appendChild(this.slider(LM.t('tax_c'), 0, 20, c.tax.C, v => v + '%', v => { c.tax.C = v; }));
      body.appendChild(this.slider(LM.t('tax_i'), 0, 20, c.tax.I, v => v + '%', v => { c.tax.I = v; }));
      body.appendChild(this.slider(LM.t('fund'), 50, 120, c.funding, v => v + '%', v => { c.funding = v; c.dirty.maps = true; }));
      // city policies: tap to switch on or off; each shows its monthly cost
      body.appendChild(el('h4', '', LM.t('policy')));
      const pol = el('div', 'policies');
      for (const p of LM.POLICIES) {
        const r = el('button', 'pol' + (c.policies[p.id] ? ' on' : ''));
        r.dataset.p = p.id;
        r.innerHTML = `<span class="pk"></span><span class="pn"><b>${LM.t(p.id)}</b><small>${LM.t(p.id + '_d')}</small></span><span class="pc"></span>`;
        r.onclick = () => { c.togglePolicy(p.id); r.classList.toggle('on', !!c.policies[p.id]); LM.sfx && LM.sfx('click'); this.refreshBudget(); };
        pol.appendChild(r);
      }
      body.appendChild(pol);
      const sum = el('div', 'sum');
      sum.innerHTML = `<div><span data-t="income"></span><b id="bInc"></b></div><div class="sub"><span data-t="tax_inc"></span><b id="bTax"></b></div><div class="sub"><span data-t="tour_inc"></span><b id="bTour"></b></div><div class="sub"><span data-t="trade_inc"></span><b id="bTrade"></b></div>
        <div><span data-t="expense"></span><b id="bExp"></b></div><div class="sub"><span data-t="policy_cost"></span><b id="bPol"></b></div><div class="sub"><span data-t="rebuild_cost"></span><b id="bReb"></b></div><div class="sub"><span data-t="loan_pay"></span><b id="bLoan"></b></div><div class="tot"><span data-t="net"></span><b id="bNet"></b></div>
        <div><span data-t="jobs"></span><b id="bJobs"></b></div><div><span data-t="unemp"></span><b id="bUn"></b></div>
        <div><span data-t="ov_power"></span><b id="bPow"></b></div><div><span data-t="ov_water"></span><b id="bWat"></b></div>`;
      body.appendChild(sum);
      // emergency loan
      const lo = c.loanOffer();
      const lr = el('div', 'acts');
      const lb = el('button', 'btn', '');
      lb.id = 'bLoanBtn';
      lb.onclick = () => { if (c.takeLoan()) this.refreshBudget(); };
      lr.appendChild(lb);
      lr.appendChild(el('span', 'loaninfo', ''));
      lr.lastChild.id = 'bLoanInfo';
      body.appendChild(lr);
      // rewarded ad for funds: only when ads are switched on in js/ads.js
      if (LM.Ads && LM.Ads.rewardOn()) {
        const ar = el('div', 'acts'), ab = el('button', 'btn', '');
        ab.id = 'bAdBtn';
        ab.onclick = () => { ab.disabled = true; LM.Ads.showReward(this.app, (r) => { if (r !== 'viewed' && r !== 'wait') this.toast(LM.t('ad_none'), 'info'); this.refreshBudget(); }); };
        ar.appendChild(ab); ar.appendChild(el('span', 'loaninfo', '')); ar.lastChild.id = 'bAdInfo';
        body.appendChild(ar);
      }
      void lo;
      const cv = el('canvas', 'chart'); cv.width = 520; cv.height = 140; body.appendChild(cv);
      this.chart = cv;
      this.openPanel('budget', LM.t('budget'), body);
      body.querySelectorAll('[data-t]').forEach(e => e.textContent = LM.t(e.dataset.t));
      this.refreshBudget();
    }
    refreshBudget() {
      const c = this.app.city, bp = c.budgetPreview(), s = c.stats;
      const q = (id) => document.getElementById(id);
      if (!q('bInc')) return;
      q('bInc').textContent = LM.fmtMoney(bp.income);
      q('bExp').textContent = LM.fmtMoney(bp.expense);
      if (q('bTax')) { q('bTax').textContent = LM.fmtMoney(bp.tax); q('bTour').textContent = LM.fmtMoney(bp.tour); q('bTrade').textContent = LM.fmtMoney(bp.trade); q('bPol').textContent = LM.fmtMoney(bp.policy); q('bReb').textContent = LM.fmtMoney(bp.rebuild); }
      document.querySelectorAll('.policies .pol').forEach(r => { r.querySelector('.pc').textContent = LM.fmtMoney(c.policyCost(r.dataset.p)) + LM.t('per_month'); r.classList.toggle('on', !!c.policies[r.dataset.p]); });
      if (q('bLoan')) q('bLoan').textContent = LM.fmtMoney(bp.loans || 0);
      if (q('bAdBtn') && LM.Ads) {
        const wait = LM.Ads.waitLeft(performance.now() / 1000);
        q('bAdBtn').textContent = LM.t('ad_reward_btn', { n: LM.fmtMoney(LM.Ads.reward(c)) });
        q('bAdBtn').disabled = wait > 0 || LM.Ads.busy;
        q('bAdInfo').textContent = wait > 0 ? LM.t('ad_reward_wait', { s: wait }) : '';
      }
      const lo = c.loanOffer(), lb = q('bLoanBtn'), li = q('bLoanInfo');
      if (lb) {
        lb.textContent = LM.t('loan_btn', { n: LM.fmtMoney(lo.amount) });
        lb.disabled = c.loans.length >= lo.max;
        li.textContent = LM.t('loan_info', { t: LM.fmtMoney(lo.total), m: lo.months, k: c.loans.length, max: lo.max, left: LM.fmtMoney(c.loanLeft()) });
      }
      const net = bp.income - bp.expense;
      q('bNet').textContent = (net >= 0 ? '+' : '') + LM.fmtMoney(net);
      q('bNet').className = net >= 0 ? 'pos' : 'neg';
      q('bJobs').textContent = LM.fmtNum(s.jobsC + s.jobsI);
      q('bUn').textContent = Math.round((s.unemp || 0) * 100) + '%';
      q('bPow').textContent = LM.fmtNum(s.powerUsed) + ' / ' + LM.fmtNum(s.powerCap);
      q('bWat').textContent = LM.fmtNum(s.waterUsed) + ' / ' + LM.fmtNum(s.waterCap);
      const cv = this.chart; if (!cv) return;
      const g = cv.getContext('2d'), H = c.history;
      g.clearRect(0, 0, cv.width, cv.height);
      if (H.length < 2) return;
      const draw = (key, col) => {
        let mn = Infinity, mx = -Infinity;
        H.forEach(h => { mn = Math.min(mn, h[key]); mx = Math.max(mx, h[key]); });
        if (mx - mn < 1) mx = mn + 1;
        g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath();
        H.forEach((h, i) => { const x = 8 + i / (H.length - 1) * (cv.width - 16), y = cv.height - 10 - (h[key] - mn) / (mx - mn) * (cv.height - 20); i ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.stroke();
      };
      draw('money', '#ffc96b'); draw('pop', '#6fd2ff');
    }

    // ------------------------------------------------------------ open incidents: where, how long left, who is on the way
    refreshIncidents(city) {
      const box = $('#incidents');
      if (!box) return;
      const app = this.app, list = city.incidents.filter(n => !n.done);
      box.classList.toggle('hidden', !list.length);
      if (!list.length) { this.incRows = new Map(); box.innerHTML = ''; return; }
      if (!this.incRows) this.incRows = new Map();
      if (!box.querySelector('h4')) box.appendChild(el('h4', '', LM.t('inc_list')));
      const col = { fire: '#ff6a1a', crime: '#3a7bff', medical: '#ff2a3a' };
      const seen = new Set();
      for (const n of list) {
        seen.add(n.id);
        let r = this.incRows.get(n.id);
        if (!r) {
          r = el('div', 'inc');
          r.innerHTML = `<i class="dot" style="color:${col[n.kind]};background:${col[n.kind]}"></i><div class="tx"><b></b><small></small></div>`;
          const go = el('button', 'ib', ICON.target); go.title = LM.t('goto'); go.onclick = () => app.jumpTo(n.x, n.z, n.size);
          const fo = el('button', 'ib', ICON.follow); fo.title = LM.t('follow');
          fo.onclick = () => { const c = app.traffic.cars.find(c => c.inc === n.id); if (c) app.followCar(c.id); };
          r.appendChild(go); r.appendChild(fo);
          const bar = el('div', 'bar'); bar.style.background = col[n.kind]; r.appendChild(bar);
          r.fo = fo; r.bar = bar;
          box.appendChild(r); this.incRows.set(n.id, r);
        }
        const car = app.traffic.cars.find(c => c.inc === n.id);
        const b = city.buildings.get(n.bid);
        const where = b ? (b.type === 'R' ? LM.t('t_res') : b.type === 'C' ? LM.t('t_com') : b.type === 'I' ? LM.t('t_ind') : LM.t('t_' + b.type)) : '';
        const left = Math.max(0, Math.ceil(n.limit - n.age));
        const status = !car ? LM.t('inc_waiting') : car.atScene ? LM.t('inc_onscene') : LM.t('inc_enroute', { n: car.route ? car.route.length : 0 });
        r.querySelector('b').textContent = LM.t('inc_name_' + n.kind) + ' · ' + where;
        r.querySelector('small').textContent = status + ' · ' + LM.t('inc_left', { s: left });
        r.fo.disabled = !car;
        r.bar.style.width = Math.max(0, 100 * (1 - n.age / n.limit)) + '%';
      }
      for (const [id, r] of this.incRows) if (!seen.has(id)) { r.remove(); this.incRows.delete(id); }
    }
    showFollow(text) {
      const f = $('#follow');
      if (!f) return;
      f.classList.toggle('hidden', !text);
      if (!text) return;
      $('#followTxt').textContent = text; $('#followStop').textContent = LM.t('stop_follow'); $('#followStop').onclick = () => this.app.endFollow();
      let vb = $('#followView');
      if (!vb) {
        vb = el('div', 'seg', ''); vb.id = 'followView';
        f.insertBefore(vb, $('#followStop'));
      }
      this.refreshFollowView();
    }
    refreshFollowView() {
      const vb = $('#followView');
      if (!vb) return;
      const cur = this.app.followView || 'top', key = cur + LM.lang;
      if (vb.dataset.k === key) return;
      vb.dataset.k = key; vb.innerHTML = '';
      for (const v of ['top', 'chase', 'driver']) {
        const b = el('button', 'chip' + (v === cur ? ' on' : ''), LM.t('view_' + v));
        b.onclick = (e) => { e.stopPropagation(); this.app.followView = v; this.app.fv = null; this.refreshFollowView(); };
        vb.appendChild(b);
      }
    }
    // tour view: a short hint that fades, and a lower-third caption for the current shot
    showTour(on) {
      let hint = $('#tourhint'), cap = $('#tourcap');
      if (!hint) { hint = el('div', 'glass hidden', ''); hint.id = 'tourhint'; document.body.appendChild(hint); }
      if (!cap) { cap = el('div', 'hidden', '<b></b><span></span>'); cap.id = 'tourcap'; document.body.appendChild(cap); }
      if (this.tourCapOn === undefined) this.tourCapOn = true;
      hint.classList.toggle('hidden', !on); cap.classList.toggle('hidden', !on);
      clearTimeout(this.tourHintT);
      if (!on) return;
      hint.innerHTML = '';
      hint.appendChild(el('span', '', LM.t('tour_hint')));
      const ex = el('button', 'btn', LM.t('tour_stop')); ex.onclick = () => this.app.toggleTour(false); hint.appendChild(ex);
      hint.classList.remove('fade');
      this.tourHintT = setTimeout(() => hint.classList.add('fade'), 5000);
    }
    tourCaption(text) {
      const cap = $('#tourcap');
      if (!cap) return;
      const show = !!text && this.tourCapOn !== false;
      cap.classList.toggle('off', !show);
      if (!show) return;
      cap.querySelector('b').textContent = LM.t('title');
      cap.querySelector('span').textContent = text;
    }
    showPhoto(on) {
      let pb = $('#photobar');
      if (!pb) {
        pb = el('div', 'glass hidden', ''); pb.id = 'photobar';
        document.body.appendChild(pb);
      }
      pb.classList.toggle('hidden', !on);
      if (!on) return;
      pb.innerHTML = '';
      const snap = el('button', 'btn primary', ICON.photo + '<span>' + LM.t('snap') + '</span>');
      snap.onclick = () => this.app.takePhoto();
      pb.appendChild(snap);
      if (this.app.follow) {
        const vw = el('button', 'btn', ICON.view + '<span>' + LM.t('view') + '</span>');
        vw.onclick = () => this.app.cycleView();
        pb.appendChild(vw);
      }
      const ex = el('button', 'btn', LM.t('exit_photo'));
      ex.onclick = () => this.app.togglePhoto(false);
      pb.appendChild(ex);
      pb.appendChild(el('span', 'fine', LM.t('photo_hint')));
    }
    flash() {
      const f = el('div', 'flash', ''); document.body.appendChild(f);
      requestAnimationFrame(() => f.classList.add('go'));
      setTimeout(() => f.remove(), 600);
    }

    // ------------------------------------------------------------ city statistics
    openStats() {
      const body = el('div', 'statsP');
      const charts = el('div', 'charts');
      this.statCharts = [];
      [['pop', '#6fd2ff'], ['money', '#ffc96b'], ['happy', '#4fd16a'], ['net', '#ff8a6b']].forEach(([k, col]) => {
        const f = el('figure', '');
        f.innerHTML = `<figcaption><span>${LM.t('st_' + k)}</span><b></b></figcaption>`;
        const cv = el('canvas', 'chart'); cv.width = 300; cv.height = 110; f.appendChild(cv);
        charts.appendChild(f);
        this.statCharts.push({ key: k, col, cv, cap: f.querySelector('b') });
      });
      body.appendChild(charts);
      const kv = el('div', 'kv'); kv.id = 'statKV'; body.appendChild(kv);
      this.openPanel('stats', LM.t('stats'), body);
      this.refreshStats();
    }
    refreshStats() {
      const c = this.app.city, s = c.stats, H = c.history.map(h => Object.assign({ net: (h.income || 0) - (h.expense || 0), happy: h.happy || 0 }, h));
      const now = { pop: LM.fmtNum(s.pop), money: LM.fmtMoney(c.money), happy: Math.round(s.happy) + '%', net: LM.fmtMoney((s.income || 0) - (s.expense || 0)) };
      for (const ch of this.statCharts || []) {
        ch.cap.textContent = now[ch.key];
        const g = ch.cv.getContext('2d'), W = ch.cv.width, Hh = ch.cv.height;
        g.clearRect(0, 0, W, Hh);
        if (H.length < 2) { g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '13px sans-serif'; g.fillText(LM.t('st_wait'), 10, Hh / 2); continue; }
        let mn = Infinity, mx = -Infinity;
        for (const h of H) { mn = Math.min(mn, h[ch.key]); mx = Math.max(mx, h[ch.key]); }
        if (ch.key === 'net' || ch.key === 'money') { mn = Math.min(mn, 0); mx = Math.max(mx, 0); }
        if (mx - mn < 1) mx = mn + 1;
        const X = (i) => 6 + i / (H.length - 1) * (W - 12), Y = (v) => Hh - 8 - (v - mn) / (mx - mn) * (Hh - 16);
        if (mn < 0 && mx > 0) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(6, Y(0)); g.lineTo(W - 6, Y(0)); g.stroke(); }
        const grad = g.createLinearGradient(0, 0, 0, Hh); grad.addColorStop(0, ch.col + '55'); grad.addColorStop(1, ch.col + '00');
        g.beginPath(); H.forEach((h, i) => i ? g.lineTo(X(i), Y(h[ch.key])) : g.moveTo(X(i), Y(h[ch.key])));
        g.lineTo(X(H.length - 1), Hh); g.lineTo(X(0), Hh); g.closePath(); g.fillStyle = grad; g.fill();
        g.strokeStyle = ch.col; g.lineWidth = 2.2; g.beginPath(); H.forEach((h, i) => i ? g.lineTo(X(i), Y(h[ch.key])) : g.moveTo(X(i), Y(h[ch.key]))); g.stroke();
      }
      const kv = document.getElementById('statKV');
      if (kv) {
        const rows = [
          ['st_riders', LM.fmtNum(s.riders || 0)], ['st_stops', LM.fmtNum(s.stops || 0)],
          ['st_jam', Math.round((s.congestion || 0) * 100) + '%'], ['st_cars', LM.fmtNum(this.app.traffic ? this.app.traffic.cars.length : 0)],
          ['st_handled', LM.fmtNum(c.incStats.handled)], ['st_lost', LM.fmtNum(c.incStats.lost)],
          ['st_open', LM.fmtNum(c.incidents.length)], ['weather', this.app.weather ? this.app.weather.label() : '-'],
          ['st_tourists', LM.fmtNum(s.tourists || 0)], ['tour_inc', LM.fmtMoney(s.tourInc || 0)],
          ['trade_inc', LM.fmtMoney(s.tradeInc || 0)], ['dis_ruins_k', LM.fmtNum(c.ruinCount || 0)],
          ['st_exports', LM.fmtNum(s.exports || 0)], ['st_imports', LM.fmtNum(s.imports || 0)],
          ['st_ships', LM.fmtNum(s.shipCalls || 0)], ['st_xings', LM.fmtNum(this.app.traffic && this.app.traffic.xingAt ? this.app.traffic.xingAt.size : 0)],
        ];
        kv.innerHTML = rows.map(([k, v]) => `<div><span>${LM.t(k)}</span><b>${v}</b></div>`).join('');
      }
    }

    // ------------------------------------------------------------ minimap: terrain, roads, zones, buildings, incidents, the camera's view
    drawMinimap() {
      const cv = document.getElementById('minimap');
      if (!cv || cv.classList.contains('hidden')) return;
      const app = this.app, c = app.city, g = cv.getContext('2d');
      const S = cv.width, N = LM.N, k = S / N;
      if (!this.mmImg || this.mmImg.width !== N) { this.mmCv = document.createElement('canvas'); this.mmCv.width = this.mmCv.height = N; this.mmImg = this.mmCv.getContext('2d').createImageData(N, N); }
      if (this.mmVer !== c.version || !this.mmDone) {
        const D = this.mmImg.data, snow = LM.seasonNow && LM.seasonNow.snow > 0.5;
        const zc = [[0, 0, 0], [79, 209, 106], [79, 140, 255], [255, 194, 58]];
        for (let i = 0; i < N * N; i++) {
          const t = c.type[i];
          let col = t === LM.T_WATER ? [36, 92, 150] : t === LM.T_HILL ? (snow ? [200, 205, 215] : [96, 120, 72]) : t === LM.T_SHORE ? [205, 190, 140] : (snow ? [228, 232, 238] : [86, 140, 74]);
          if (c.tree[i]) col = snow ? [150, 170, 160] : [52, 98, 50];
          if (c.zone[i]) { const z = zc[c.zone[i] & 3]; col = [z[0] * 0.55 + col[0] * 0.45, z[1] * 0.55 + col[1] * 0.45, z[2] * 0.55 + col[2] * 0.45]; }
          const b = c.bld[i] && c.buildings.get(c.bld[i]);
          if (b) {
            if (b.type === 'R' || b.type === 'C' || b.type === 'I') { const z = zc[b.type === 'R' ? 1 : b.type === 'C' ? 2 : 3]; col = [z[0] * 0.75, z[1] * 0.75, z[2] * 0.75]; }
            else col = b.type === 'park' || b.type === 'plaza' ? [60, 170, 80] : [170, 120, 220];
          }
          if (c.road[i]) col = [70, 72, 78];
          if (c.rail[i]) col = [120, 90, 70];
          D[i * 4] = col[0]; D[i * 4 + 1] = col[1]; D[i * 4 + 2] = col[2]; D[i * 4 + 3] = 255;
        }
        this.mmCv.getContext('2d').putImageData(this.mmImg, 0, 0);
        this.mmVer = c.version; this.mmDone = true;
      }
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, S, S);
      g.save(); g.beginPath(); g.roundRect ? g.roundRect(0, 0, S, S, 18) : g.rect(0, 0, S, S); g.clip();
      g.drawImage(this.mmCv, 0, 0, S, S);
      // incidents
      const blink = (performance.now() / 400 | 0) % 2;
      for (const n of c.incidents) {
        g.fillStyle = n.kind === 'fire' ? '#ff6a1a' : n.kind === 'crime' ? '#3a7bff' : '#ff2a3a';
        g.beginPath(); g.arc((n.x + n.size / 2) * k, (n.z + n.size / 2) * k, blink ? 4.5 : 3, 0, 6.283); g.fill();
      }
      // what the camera sees: a rotated box around its target
      const cam = app.cam, T = LM.TILE;
      const cx = (cam.target[0] / T + N / 2) * k, cz = (cam.target[2] / T + N / 2) * k;
      const w = cam.dist / T * k * 0.9, d = cam.dist / T * k * 0.6;
      g.save(); g.translate(cx, cz); g.rotate(-cam.yaw);
      g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.strokeRect(-w / 2, -d / 2, w, d);
      g.restore();
      g.restore();
    }

    openOverlay() {
      const wrap = el('div', '');
      const body = el('div', 'grid2');
      ['ov_none', 'ov_power', 'ov_water', 'ov_value', 'ov_poll', 'ov_crime', 'ov_serv', 'ov_traffic'].forEach((k, i) => {
        const b = el('button', 'chip' + (this.app.overlay === i ? ' on' : ''), LM.t(k));
        b.onclick = () => { this.app.overlay = i; this.app.spotIdx = null; this.app.dataDirty = true; body.querySelectorAll('.chip').forEach((x, j) => x.classList.toggle('on', j === i)); this.refreshLegend(); this.refreshSpots(); };
        body.appendChild(b);
      });
      wrap.appendChild(body);
      const leg = el('div', 'legend', '');
      wrap.appendChild(leg); this.legendEl = leg;
      // places on this map that lack something: count, and buttons to jump between them
      const row = el('div', 'spots');
      const prev = el('button', 'btn', '‹'), txt = el('span', ''), next = el('button', 'btn', LM.t('spot_go') + ' ›');
      prev.onclick = () => this.app.nextSpot(-1); next.onclick = () => this.app.nextSpot(1);
      row.append(prev, txt, next); wrap.appendChild(row);
      this.spotsEl = { row, txt, prev, next };
      this.openPanel('overlay', LM.t('overlay'), wrap);
      this.refreshLegend();
      this.refreshSpots();
    }
    // what the colours on the current map mean
    refreshLegend() {
      const leg = this.legendEl; if (!leg) return;
      const m = this.app.overlay, sw = (c) => `<b class="sw" style="background:${c}"></b>`;
      if (m === 1 || m === 2) leg.innerHTML = `<span>${sw(m === 1 ? '#ffd826' : '#33b3ff')}${LM.t('lg_has')}</span><span>${sw('#ff1f14')}${LM.t('lg_lack')}</span><span>${sw('rgba(255,77,51,.4)')}${LM.t('lg_reach')}</span>`;
      else if (m > 2) leg.innerHTML = `<i style="background:linear-gradient(90deg,#1a73ff,#26f272 50%,#ff4019 85%,#ff4019)"></i><span class="ends"><span>${LM.t('lg_good')}</span><span>${LM.t('lg_bad')}</span></span>`;
      else leg.innerHTML = '';
    }
    refreshSpots() {
      const s = this.spotsEl; if (!s || this.panel !== 'overlay') return;
      const a = this.app, spots = a.city.problemSpots(a.overlay);
      const what = LM.t('spot_' + ['none_k', 'power', 'water', 'value', 'poll', 'crime', 'serv', 'traffic'][a.overlay]);
      if (!spots.length) { s.txt.textContent = LM.t('spot_clear', { w: what }); s.prev.disabled = s.next.disabled = true; return; }
      s.prev.disabled = s.next.disabled = false;
      const n = spots.reduce((t, p) => t + p.n, 0);
      const at = a.spotIdx != null && a.spotList && a.spotList[a.spotIdx] ? ` · ${a.spotIdx + 1}/${spots.length}` : '';
      s.txt.textContent = LM.t('spot_count', { w: what, n: LM.fmtNum(n), k: spots.length }) + at;
    }
    // the turn button shown while placing a building that has a front
    refreshRot() {
      const bar = $('#rotbar'); if (!bar) return;
      const a = this.app, tool = this.tool;
      const on = a.city && a.city.rotatable(tool);
      bar.classList.toggle('hidden', !on);
      if (!on) return;
      $('#rotTxt').textContent = a.placeRot != null ? LM.t('rot_now', { d: a.dirName(a.placeRot) }) : LM.t('rot_auto');
      const b = $('#rotBtn'); b.textContent = '↻ ' + LM.t('rot_btn') + ' (T)'; b.onclick = () => a.rotatePlacement();
    }

    openSettings() {
      const app = this.app;
      const body = el('div', 'settings');
      const row = (label, items, cur, on) => {
        const r = el('div', 'row'); r.appendChild(el('span', '', label));
        const g = el('div', 'seg');
        items.forEach(([v, t]) => { const b = el('button', 'chip' + (v === cur ? ' on' : ''), t); b.onclick = () => { on(v); g.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); }; g.appendChild(b); });
        r.appendChild(g); body.appendChild(r);
      };
      row(LM.t('quality'), [[0, LM.t('q_low')], [1, LM.t('q_med')], [2, LM.t('q_high')], [3, LM.t('q_ultra')]], app.quality, v => app.setQuality(v));
      row(LM.t('gl_mode'), [['auto', LM.t('gl_auto')], ['gl1', 'WebGL1']], app.renderer.gl1 && (app.glPref || app.loadedRenderer) === 'gl1' ? 'gl1' : 'auto', v => app.setRendererPref(v));
      row(LM.t('lang'), [['ko', '한국어'], ['en', 'English']], LM.lang, v => { LM.lang = v; app.saveSettings(); this.applyLang(); });
      row(LM.t('style'), [['vivid', LM.t('st_vivid')], ['real', LM.t('st_real')]], app.renderer.look.style, v => { app.renderer.look.style = v; app.saveSettings(); });
      row(LM.t('season'), [['auto', LM.t('se_auto')], ['summer', LM.t('se_summer')], ['autumn', LM.t('se_autumn')], ['winter', LM.t('se_winter')]], app.renderer.look.season, v => { app.renderer.look.season = v; app.saveSettings(); });
      if (app.weather) row(LM.t('weather'), ['auto', 'clear', 'cloudy', 'rain', 'storm', 'fog', 'snow', 'blizzard'].map(k => [k, LM.t(k === 'auto' ? 'w_auto' : 'w_' + k)]), app.weather.mode, v => { app.weather.set(v); app.saveSettings(); });
      row(LM.t('timeofday'), [['cycle', LM.t('cycle')], ['day', LM.t('fixed_day')], ['night', LM.t('fixed_night')]], app.city.todMode, v => { app.city.todMode = v; app.saveSettings(); });
      const au = app.audio;
      if (au) {
        row(LM.t('volume'), [[0, LM.t('vol_off')], [1, LM.t('vol_low')], [2, LM.t('vol_mid')], [3, LM.t('vol_high')]], au.opts.vol, v => { au.start(); au.set({ vol: v }); app.saveSettings(); });
        row(LM.t('music'), [[true, LM.t('yes')], [false, LM.t('no')]], au.opts.music, v => { au.start(); au.set({ music: v }); app.saveSettings(); });
        row(LM.t('ambience'), [[true, LM.t('yes')], [false, LM.t('no')]], au.opts.amb, v => { au.start(); au.set({ amb: v }); app.saveSettings(); });
      }
      row(LM.t('sandbox'), [[true, LM.t('yes')], [false, LM.t('no')]], !!app.city.sandbox, v => { app.city.sandbox = v; this.lockKey = null; });
      row(LM.t('minimap'), [[true, LM.t('yes')], [false, LM.t('no')]], app.renderer.flags.minimap !== false, v => { app.renderer.flags.minimap = v; document.getElementById('minimap').classList.toggle('hidden', !v); app.saveSettings(); });
      const fl = app.renderer.flags;
      [['shadows', 'shadows'], ['ao', 'ssao'], ['refl', 'reflect'], ['bloom', 'bloom'], ['shafts', 'shafts'], ['snowfall', 'snowfall']].forEach(([k, t]) => {
        row(LM.t(t), [[true, LM.t('yes')], [false, LM.t('no')]], fl[k], v => { fl[k] = v; app.saveSettings(); });
      });
      const acts = el('div', 'acts');
      const mk = (t, fn, cls) => { const b = el('button', 'btn ' + (cls || ''), LM.t(t)); b.onclick = fn; acts.appendChild(b); };
      mk('save', () => app.save(true));
      mk('load', () => app.load(true));
      mk('saves', () => this.openSaves());
      const nb = el('button', 'btn warn', LM.t('newcity'));
      nb.onclick = () => { if (nb.dataset.armed) { app.newCity(); return; } nb.dataset.armed = 1; nb.textContent = LM.t('confirm_new'); setTimeout(() => { delete nb.dataset.armed; nb.textContent = LM.t('newcity'); }, 4000); };
      acts.appendChild(nb);
      body.appendChild(acts);
      const fps = el('div', 'fine', '');
      fps.id = 'fps';
      body.appendChild(fps);
      this.openPanel('settings', LM.t('settings'), body);
    }

    // ------------------------------------------------------------ disasters: how often, what is happening, rebuilding
    openDisasters() {
      const c = this.app.city, body = el('div', 'disasters');
      const st = el('div', 'dstate'); st.id = 'disState'; body.appendChild(st);
      const rb = el('button', 'btn', ''); rb.id = 'disRebuild';
      rb.onclick = () => { if (this.app.city.rebuildAll()) { LM.sfx && LM.sfx('build'); this.refreshDisasters(true); } };
      const ra = el('div', 'acts'); ra.appendChild(rb); body.appendChild(ra);
      body.appendChild(el('p', 'fine', LM.t('dis_rebuild_note')));
      const row = el('div', 'row'); row.appendChild(el('span', '', LM.t('dis_mode')));
      const g = el('div', 'seg');
      [[0, 'dis_off'], [1, 'dis_rare'], [2, 'dis_often']].forEach(([v, t]) => {
        const b = el('button', 'chip' + (c.disasterMode === v ? ' on' : ''), LM.t(t));
        b.onclick = () => { this.app.city.disasterMode = v; g.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b)); };
        g.appendChild(b);
      });
      row.appendChild(g); body.appendChild(row);
      body.appendChild(el('h4', '', LM.t('dis_trigger')));
      const tr = el('div', 'acts');
      ['quake', 'flood', 'tornado'].forEach(k => {
        const b = el('button', 'btn warn', LM.t('dis_k_' + k));
        b.onclick = () => {
          const city = this.app.city;
          if (city.disaster) { this.toast(LM.t('dis_busy'), 'warn'); return; }
          if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = LM.t('dis_confirm'); setTimeout(() => { delete b.dataset.armed; b.textContent = LM.t('dis_k_' + k); }, 3500); return; }
          delete b.dataset.armed; b.textContent = LM.t('dis_k_' + k);
          if (city.startDisaster(k, this.app.rnd)) this.closePanel();
        };
        tr.appendChild(b);
      });
      body.appendChild(tr);
      this.openPanel('disaster', LM.t('disasters'), body);
      this.refreshDisasters(true);
    }
    refreshDisasters(force) {
      const c = this.app.city, st = document.getElementById('disState'), rb = document.getElementById('disRebuild');
      if (!st) return;
      const d = c.disaster, n = c.ruinCount || 0, price = c.rebuildAllPrice();
      const key = [d ? d.kind + Math.floor(d.t) : '', n, Math.round(price), c.money > price, LM.lang].join('|');
      if (key === this.disKey && !force) return;
      this.disKey = key;
      let h = d ? `<div class="dnow">${LM.t('dis_now', { k: LM.t('dis_k_' + d.kind) })}</div>` : `<div class="mut">${LM.t('dis_none')}</div>`;
      if (!d && c.lastDisaster) h += `<div class="fine">${LM.t('dis_last', { k: LM.t('dis_k_' + c.lastDisaster.kind) })}</div>`;
      h += `<div class="kv"><div><span>${LM.t('dis_ruins_k')}</span><b>${LM.fmtNum(n)}</b></div><div><span>${LM.t('rebuild_cost')}</span><b>${LM.fmtMoney(c.rebuildCostMonthly())}${LM.t('per_month')}</b></div></div>`;
      h += `<div class="fine">${LM.t('dis_stats', { a: c.disStats.count, b: c.disStats.ruined, c: c.disStats.rebuilt })}</div>`;
      st.innerHTML = h;
      rb.textContent = LM.t('dis_rebuild_all', { m: LM.fmtMoney(price) });
      rb.disabled = !n || price > c.money;
    }

    // ------------------------------------------------------------ save slots and city files
    openSaves() {
      const body = el('div', 'saves');
      body.appendChild(el('p', 'fine', LM.t('saves_note')));
      const list = el('div', 'slots'); list.id = 'slotList'; body.appendChild(list);
      const acts = el('div', 'acts');
      const ex = el('button', 'btn', LM.t('export')); ex.onclick = () => this.app.exportFile(); acts.appendChild(ex);
      const im = el('button', 'btn', LM.t('import'));
      const inp = el('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.style.display = 'none';
      inp.onchange = () => { this.app.importFile(inp.files && inp.files[0]); inp.value = ''; };
      im.onclick = () => inp.click();
      acts.appendChild(im); acts.appendChild(inp);
      body.appendChild(acts);
      const acts2 = el('div', 'acts');
      const to = el('button', 'btn', LM.t('txt_out')); to.onclick = () => this.openTextOut(); acts2.appendChild(to);
      const ti = el('button', 'btn', LM.t('txt_in')); ti.onclick = () => this.openTextIn(); acts2.appendChild(ti);
      body.appendChild(acts2);
      this.openPanel('saves', LM.t('saves'), body);
      this.refreshSaves(true);
    }
    async openTextOut() {
      const body = el('div', 'saves');
      body.appendChild(el('p', 'fine', LM.t('txt_out_note')));
      const ta = el('textarea', 'citytxt'); ta.readOnly = true; ta.spellcheck = false; body.appendChild(ta);
      const info = el('p', 'fine', ''); body.appendChild(info);
      const acts = el('div', 'acts');
      const cp = el('button', 'btn primary', LM.t('txt_copy')); acts.appendChild(cp);
      const back = el('button', 'btn', LM.t('saves')); back.onclick = () => this.openSaves(); acts.appendChild(back);
      body.appendChild(acts);
      this.openPanel('saves', LM.t('txt_out'), body);
      const txt = await this.app.cityText();
      ta.value = txt; info.textContent = LM.t('txt_size', { k: Math.max(1, Math.round(txt.length / 1024)) });
      ta.onclick = () => ta.select();
      cp.onclick = async () => {
        let ok = false;
        try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); ok = true; } } catch (e) { /* try the old way */ }
        if (!ok) { try { ta.focus(); ta.select(); ok = document.execCommand('copy'); } catch (e) { ok = false; } }
        ta.focus(); ta.select();
        this.toast(LM.t(ok ? 'txt_copied' : 'txt_copy_fail'), ok ? 'good' : 'warn');
      };
    }
    openTextIn() {
      const body = el('div', 'saves');
      body.appendChild(el('p', 'fine', LM.t('txt_in_note')));
      const ta = el('textarea', 'citytxt'); ta.spellcheck = false; body.appendChild(ta);
      const acts = el('div', 'acts');
      const ld = el('button', 'btn primary', LM.t('txt_load')); ld.onclick = () => this.app.loadText(ta.value); acts.appendChild(ld);
      const back = el('button', 'btn', LM.t('saves')); back.onclick = () => this.openSaves(); acts.appendChild(back);
      body.appendChild(acts);
      this.openPanel('saves', LM.t('txt_in'), body);
      setTimeout(() => ta.focus(), 50);
    }
    refreshSaves(force) {
      const list = document.getElementById('slotList');
      if (!list || (!force && this.slotsDrawn)) return;
      this.slotsDrawn = true;
      list.innerHTML = '';
      const app = this.app;
      for (let k = 1; k <= app.slotCount(); k++) {
        const m = app.slotInfo(k);
        const r = el('div', 'slot');
        const when = m ? new Date(m.t) : null;
        const p2 = (n) => String(n).padStart(2, '0');
        r.innerHTML = `<div class="sn"><b>${LM.t('slot', { n: k })}</b><small>${m ? LM.t('slot_meta', { d: `${when.getMonth() + 1}/${when.getDate()} ${p2(when.getHours())}:${p2(when.getMinutes())}`, p: LM.fmtNum(m.pop), m: LM.fmtMoney(m.money) }) : LM.t('slot_empty')}</small></div>`;
        const sb = el('button', 'btn', LM.t('slot_save'));
        sb.onclick = () => {
          if (m && !sb.dataset.armed) { sb.dataset.armed = 1; sb.textContent = LM.t('slot_over'); setTimeout(() => { delete sb.dataset.armed; sb.textContent = LM.t('slot_save'); }, 3500); return; }
          if (app.saveSlot(k)) this.refreshSaves(true);
        };
        r.appendChild(sb);
        if (m) {
          const lb = el('button', 'btn', LM.t('slot_load'));
          lb.onclick = () => { if (app.loadSlot(k)) this.closePanel(); };
          r.appendChild(lb);
          const db = el('button', 'btn warn', LM.t('slot_del'));
          db.onclick = () => {
            if (!db.dataset.armed) { db.dataset.armed = 1; db.textContent = LM.t('confirm_del'); setTimeout(() => { delete db.dataset.armed; db.textContent = LM.t('slot_del'); }, 3500); return; }
            app.deleteSlot(k); this.refreshSaves(true);
          };
          r.appendChild(db);
        }
        list.appendChild(r);
      }
    }

    openHelp() {
      const body = el('div', 'help', `<p>${LM.t('help_text')}</p><p>${LM.t('help_text2')}</p>
        <p class="keys"><kbd>W A S D</kbd> · <kbd>Q E</kbd> · <kbd>R F</kbd> · <kbd>Space</kbd> · <kbd>1–9</kbd> · <kbd>X</kbd> · <kbd>N</kbd> · <kbd>V</kbd> · <kbd>C</kbd> · <kbd>P</kbd> · <kbd>Esc</kbd></p>`);
      this.openPanel('help', LM.t('help'), body);
    }

    showInfo(html) { $('#infoBody').innerHTML = html; $('#info').classList.remove('hidden'); }
  }
  LM.UI = UI;
})(window.LM);
