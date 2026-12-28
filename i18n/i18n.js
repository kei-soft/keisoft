/* 한국어 페이지(/경로/)와 영어 페이지(/en/경로/)를 오가는 스크립트.
   영어 페이지는 tools/build-en.cjs 가 만든다. 영어 문구의 원본은 /i18n/en/페이지이름.js 이다.
   한국어 주소로 온 방문자: ?lang=en|ko > 저장된 선택 > 브라우저 언어 순으로 정하고, 영어면 /en/ 으로 보낸다.
   이 파일을 고치면 각 페이지의 i18n.js?v=숫자 를 올려야 방문자가 바로 새 파일을 받는다.
   검색 로봇은 옮기지 않는다. /en/ 주소로 직접 온 방문자도 옮기지 않는다. */
(function () {
  var root = document.documentElement, en = /^\/en\//.test(location.pathname);
  var path = location.pathname.replace(/index\.html$/, '');
  var other = en ? path.replace(/^\/en/, '') : '/en' + path;
  var q = /[?&]lang=(ko|en)\b/.exec(location.search);
  function save(v) { try { localStorage.setItem('lang', v); } catch (_) {} }
  function pick() {
    if (q) { save(q[1]); return q[1]; }
    try { var s = localStorage.getItem('lang'); if (s === 'ko' || s === 'en') return s; } catch (_) {}
    if (/bot|crawl|spider|slurp|mediapartners|google-|googleother|lighthouse|facebookexternalhit|kakaotalk-scrap|yeti/i.test(navigator.userAgent)) return 'ko';
    var l = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';
    return l.toLowerCase().indexOf('ko') === 0 ? 'ko' : 'en';
  }
  window.siteLang = function () { return en ? 'en' : 'ko'; };

  if (!en && pick() === 'en') { location.replace(other + location.hash); return; }
  if (en && q && q[1] === 'ko') { save('ko'); location.replace(other + location.hash); return; }

  var css = document.createElement('style');
  css.textContent = '.lang-float{position:fixed;top:16px;right:16px;z-index:90;min-width:44px;min-height:40px;padding:6px 14px;border:1px solid rgba(255,255,255,.28);border-radius:999px;background:rgba(17,17,19,.86);color:#fff;font-family:inherit;font-size:14px;font-weight:600;line-height:1.4;cursor:pointer}.lang-float:hover{background:#2563eb}html[lang=en] td code{overflow-wrap:anywhere}@media print{.lang-float{display:none}}';
  document.head.appendChild(css);
  function init() {
    if (!document.querySelector('[data-lang-btn]')) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lang-float'; b.setAttribute('data-lang-btn', '');
      document.body.appendChild(b);
    }
    document.querySelectorAll('[data-lang-btn]').forEach(function (x) {
      x.textContent = en ? '한국어' : 'EN';
      x.lang = en ? 'ko' : 'en';
      x.setAttribute('aria-label', en ? '한국어로 보기' : 'View in English');
      x.addEventListener('click', function () { save(en ? 'ko' : 'en'); location.href = other + location.hash; });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
