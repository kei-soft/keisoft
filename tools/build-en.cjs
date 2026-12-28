/* 한국어 페이지와 /i18n/en/*.js 사전으로 영어 페이지(/en/...)를 만든다.
   실행: cd tools && npm install && node build-en.cjs
   - 한국어 페이지에는 canonical 과 hreflang 을 채워 넣는다(이미 있으면 그대로 둔다).
   - 사전에 없는 한국어 문장은 "번역 없음"으로 알려 주고, 영어 페이지에 한국어 그대로 남긴다. */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const ROOT = path.join(__dirname, '..'), SITE = 'https://keisoft.kr';
const KO = /[ㄱ-ㅎㅏ-ㅣ가-힣]/, ATTR = ['alt', 'title', 'aria-label', 'placeholder'];
const INLINE = /^(A|B|STRONG|EM|I|U|S|SMALL|SPAN|CODE|KBD|BR|SUP|SUB|MARK|WBR|IMG|ICONIFY-ICON|SVG|ABBR|TIME)$/i;
let document;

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

/* i18n.js 를 쓰는 index.html 이 번역 대상이다. "" 은 메인 페이지. */
function findPages() {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const p = dir ? dir + '/' + e.name : e.name;
      if (e.isDirectory()) { if (!/^(en|i18n|tools|node_modules|\.git.*)$/.test(p) && e.name !== 'node_modules') walk(p); }
      else if (e.name === 'index.html' && fs.readFileSync(path.join(ROOT, p), 'utf8').includes('/i18n/i18n.js')) out.push(dir ? dir + '/' : '');
    }
  })('');
  return out.sort();
}
function dictOf(page) {
  const name = page ? page.split('/').slice(-2)[0] : 'home', f = path.join(ROOT, 'i18n/en', name + '.js');
  let d = {}; new Function('I18N', fs.readFileSync(f, 'utf8'))(x => { d = x; }); return d;
}
const alternates = (p, nl, ind) => [['ko', p], ['en', 'en/' + p], ['x-default', p]]
  .map(([l, u]) => `${ind}<link rel="alternate" hreflang="${l}" href="${SITE}/${u}">`).join(nl);

const pages = findPages(), missing = [];
for (const page of pages) {
  const file = path.join(ROOT, page, 'index.html');
  let src = fs.readFileSync(file, 'utf8');
  const nl = src.includes('\r\n') ? '\r\n' : '\n';
  if (!src.includes('hreflang="en"')) {
    const m = /([ \t]*)<title>[\s\S]*?<\/title>/.exec(src), at = m.index + m[0].length;
    const canon = src.includes('rel="canonical"') ? '' : `${nl}${m[1]}<link rel="canonical" href="${SITE}/${page}">`;
    src = src.slice(0, at) + canon + nl + alternates(page, nl, m[1]) + src.slice(at);
    fs.writeFileSync(file, src);
  }

  const dict = dictOf(page), dom = new JSDOM(src); document = dom.window.document;
  const tr = s => { const t = dict[sq(s).trim()]; if (!t && KO.test(s)) missing.push((page || '/') + '  ' + sq(s).trim().slice(0, 90)); return t; };
  document.documentElement.lang = 'en';
  document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.getAttribute('data-en'); });

  (function walk(el) {
    if (skip(el) || el.hasAttribute('data-lang-btn')) return;
    const attrs = x => ATTR.forEach(a => { const v = x.getAttribute(a); if (v && KO.test(v)) { const t = tr(v); if (t) x.setAttribute(a, t); } });
    attrs(el);
    const texts = [...el.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim());
    if (texts.length && inlineOnly(el)) {
      el.querySelectorAll('*').forEach(attrs);
      const list = [], key = sq(ser(el, list)).trim();
      if (KO.test(key)) { const t = tr(key); if (t) fill(el, t, list); }
      return;
    }
    texts.forEach(n => { if (KO.test(n.nodeValue)) { const t = tr(n.nodeValue); if (t) n.nodeValue = n.nodeValue.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + t + b); } });
    [...el.children].forEach(walk);
  })(document.body);

  const meta = q => document.querySelector(`meta[${q}]`);
  document.title = tr(document.title) || document.title;
  const desc = meta('name="description"');
  if (desc) desc.content = tr(desc.content) || desc.content;
  for (const [q, v] of [['property="og:title"', document.title], ['name="twitter:title"', document.title],
    ['property="og:description"', desc && desc.content], ['name="twitter:description"', desc && desc.content],
    ['property="og:site_name"', 'KEISOFT'], ['property="og:locale"', 'en_US'], ['property="og:image:alt"', document.title],
    ['property="og:url"', `${SITE}/en/${page}`]]) { const m = meta(q); if (m && v) m.content = v; }
  document.querySelector('link[rel="canonical"]').href = `${SITE}/en/${page}`;

  /* 상대 주소는 루트 기준으로 바꾸고, 영어판이 있는 페이지 링크는 /en/ 으로 돌린다. */
  const fix = v => {
    if (!v || /^(#|data:|mailto:|tel:|javascript:|\/\/)/i.test(v)) return v;
    const u = new URL(v, `${SITE}/${page}`); if (u.origin !== SITE) return v;
    const p = u.pathname.slice(1).replace(/index\.html$/, '');
    return (pages.includes(p) ? '/en/' + p : u.pathname) + u.search + u.hash;
  };
  document.querySelectorAll('a[href],link[href]:not([rel="canonical"]):not([rel="alternate"])').forEach(e => e.setAttribute('href', fix(e.getAttribute('href'))));
  document.querySelectorAll('[src]').forEach(e => e.setAttribute('src', fix(e.getAttribute('src'))));
  document.querySelectorAll('[poster]').forEach(e => e.setAttribute('poster', fix(e.getAttribute('poster'))));
  document.querySelectorAll('[srcset]').forEach(e => e.setAttribute('srcset', e.getAttribute('srcset').split(/,\s+/).map(x => { const [u, ...r] = x.trim().split(/\s+/); return [fix(u), ...r].join(' '); }).join(', ')));

  const out = path.join(ROOT, 'en', page, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, dom.serialize().replace(/^<!DOCTYPE html>/i, '<!DOCTYPE html>\n<!-- tools/build-en.cjs 가 만든 파일입니다. 직접 고치지 마세요. -->') + '\n');
}

const urls = pages.flatMap(p => [p, 'en/' + p]);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map(u => `  <url><loc>${SITE}/${u}</loc></url>\n`).join('') + '</urlset>\n');
console.log(`영어 페이지 ${pages.length}개, 사이트맵 주소 ${urls.length}개`);
if (missing.length) console.log('번역 없음:\n' + [...new Set(missing)].join('\n'));
