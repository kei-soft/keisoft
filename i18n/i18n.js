/* 한/영 전환. 사용법: <head>에 <script src="/i18n/i18n.js" data-page="페이지이름"></script>
   영어 문구는 /i18n/en/페이지이름.js 에 { "한국어 문장": "영어 문장" } 으로 둔다.
   문장 안의 태그는 <1>…</1>, <2/> 처럼 순서 번호로 적는다. 사전에 없는 문장은 한국어 그대로 보인다.
   언어: 주소의 ?lang=en|ko > 저장된 선택 > 브라우저 언어. 검색 로봇에는 원문(한국어)을 보여 준다. */
(function () {
  var me = document.currentScript, page = me && me.getAttribute('data-page');
  var KO = /[ㄱ-ㅎㅏ-ㅣ가-힣]/, ATTR = ['alt', 'title', 'aria-label', 'placeholder'];
  var INLINE = /^(A|B|STRONG|EM|I|U|S|SMALL|SPAN|CODE|KBD|BR|SUP|SUB|MARK|WBR|IMG|ICONIFY-ICON|SVG|ABBR|TIME)$/i;
  var root = document.documentElement, units = null, dict = null, lang;

  function pick() {
    var q = /[?&]lang=(ko|en)\b/.exec(location.search);
    if (q) { save(q[1]); return q[1]; }
    try { var s = localStorage.getItem('lang'); if (s === 'ko' || s === 'en') return s; } catch (_) {}
    if (/bot|crawl|spider|slurp|mediapartners|facebookexternalhit|kakaotalk-scrap|yeti/i.test(navigator.userAgent)) return 'ko';
    var l = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';
    return l.toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en';
  }
  function save(v) { try { localStorage.setItem('lang', v); } catch (_) {} }
  function sq(s) { return s.replace(/\s+/g, ' '); }
  function skip(el) { return /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT|IFRAME|SVG)$/i.test(el.tagName) || el.hasAttribute('data-i18n-skip'); }
  function inlineOnly(el) {
    return Array.prototype.every.call(el.children, function (c) { return INLINE.test(c.tagName) && !c.hasAttribute('data-i18n-skip') && (/^svg$/i.test(c.tagName) || inlineOnly(c)); });
  }
  function ser(el, list) {
    var o = '';
    el.childNodes.forEach(function (n) {
      if (n.nodeType === 3) o += n.nodeValue;
      else if (n.nodeType === 1) { list.push(n); var k = list.length, t = /^svg$/i.test(n.tagName) ? '' : ser(n, list); o += t.trim() ? '<' + k + '>' + t + '</' + k + '>' : '<' + k + '/>'; }
    });
    return o;
  }
  function collect() {
    var out = [];
    (function walk(el) {
      if (skip(el)) return;
      ATTR.forEach(function (a) { var v = el.getAttribute(a); if (v && KO.test(v)) out.push({ el: el, attr: a, ko: v, key: sq(v).trim() }); });
      var texts = Array.prototype.filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
      if (texts.length && inlineOnly(el)) {
        el.querySelectorAll('*').forEach(function (c) { ATTR.forEach(function (a) { var v = c.getAttribute(a); if (v && KO.test(v)) out.push({ el: c, attr: a, ko: v, key: sq(v).trim() }); }); });
        var list = [], key = sq(ser(el, list)).trim();
        if (KO.test(key)) out.push({ el: el, key: key, list: list, nodes: Array.prototype.slice.call(el.childNodes), kids: list.map(function (n) { return Array.prototype.slice.call(n.childNodes); }) });
        return;
      }
      texts.forEach(function (n) { if (KO.test(n.nodeValue)) out.push({ text: n, ko: n.nodeValue, key: sq(n.nodeValue).trim() }); });
      Array.prototype.forEach.call(el.children, walk);
    })(document.body);
    return out;
  }
  function fill(host, str, list) {
    var re = /<(\/?)(\d+)(\/?)>/g, stack = [host], pos = 0, m, node;
    function text(t) { if (t) stack[stack.length - 1].appendChild(document.createTextNode(t)); }
    while (host.firstChild) host.removeChild(host.firstChild);
    while ((m = re.exec(str))) {
      text(str.slice(pos, m.index)); pos = re.lastIndex;
      if (m[1]) { stack.pop(); continue; }
      node = list[m[2] - 1]; if (!node) continue;
      stack[stack.length - 1].appendChild(node);
      if (!m[3]) { while (node.firstChild) node.removeChild(node.firstChild); stack.push(node); }
    }
    text(str.slice(pos));
  }
  function apply() {
    if (!units) units = { list: collect(), title: document.title, desc: (document.querySelector('meta[name="description"]') || {}).content };
    var en = lang === 'en' && dict;
    root.lang = en ? 'en' : 'ko';
    units.list.forEach(function (u) {
      var t = en && dict[u.key];
      if (u.attr) u.el.setAttribute(u.attr, t || u.ko);
      else if (u.text) u.text.nodeValue = t ? u.ko.replace(/^(\s*)[\s\S]*?(\s*)$/, function (_, a, b) { return a + t + b; }) : u.ko;
      else if (t) fill(u.el, t, u.list);
      else if (u.done) { put(u.el, u.nodes); u.list.forEach(function (n, i) { put(n, u.kids[i]); }); }
      u.done = !!t;
    });
    document.title = en && dict[sq(units.title).trim()] || units.title;
    var d = document.querySelector('meta[name="description"]');
    if (d) d.content = en && dict[sq(units.desc).trim()] || units.desc;
    document.querySelectorAll('[data-lang-btn]').forEach(function (b) { b.textContent = lang === 'en' ? '한국어' : 'EN'; b.setAttribute('aria-label', lang === 'en' ? '한국어로 보기' : 'View in English'); });
    root.classList.remove('i18n-wait');
    document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
  }
  function put(el, nodes) { while (el.firstChild) el.removeChild(el.firstChild); nodes.forEach(function (n) { el.appendChild(n); }); }
  function load(cb) {
    if (dict || lang !== 'en') return cb();
    var s = document.createElement('script');
    window.I18N = function (d) { dict = d; };
    s.src = '/i18n/en/' + page + '.js'; s.onload = s.onerror = cb;
    document.head.appendChild(s);
  }
  function set(v) { lang = v; load(ready(apply)); }
  function ready(f) { return function () { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', f) : f(); }; }

  window.i18nCollect = collect; window.siteLang = function () { return lang; };
  var css = document.createElement('style');
  css.textContent = '.i18n-wait body{visibility:hidden}.lang-float{position:fixed;top:16px;right:16px;z-index:90;min-width:44px;min-height:40px;padding:6px 14px;border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(17,17,19,.86);color:#fff;font-family:inherit;font-size:14px;font-weight:600;line-height:1.4;cursor:pointer}.lang-float:hover{background:#2563eb}html[lang=en] td code{overflow-wrap:anywhere}@media print{.lang-float{display:none}}';
  document.head.appendChild(css);
  lang = pick();
  if (lang === 'en') { root.classList.add('i18n-wait'); setTimeout(function () { root.classList.remove('i18n-wait'); }, 2000); }
  ready(function () {
    var b = document.querySelector('[data-lang-btn]');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'lang-float'; b.setAttribute('data-lang-btn', ''); document.body.appendChild(b); }
    document.querySelectorAll('[data-lang-btn]').forEach(function (x) { x.setAttribute('data-i18n-skip', ''); x.addEventListener('click', function () { var v = lang === 'en' ? 'ko' : 'en'; save(v); set(v); }); });
    if (lang === 'ko') apply();
  })();
  if (lang === 'en') set('en');
})();
