// 광고 자리. 아래 ADS_CONFIG에 본인 광고 번호를 넣기 전까지는 아무것도 보이지 않고, 외부 스크립트도 불러오지 않는다.
// 자리 미리 보기: 게임 주소 뒤에 ?ads=preview 를 붙인다. 켜는 방법: README의 "광고 켜기"
(function () {
  'use strict';
  const CFG = window.ADS_CONFIG = Object.assign({
    // 자리마다 쓸 광고. 앞에서부터 시도하고, 보여 줄 광고가 없으면 다음 것을 쓴다: 'adsense', 'adfit', 'custom'
    use: { title: ['adsense', 'adfit'], map: ['adsense', 'adfit'], garage: ['adsense', 'adfit'] },

    // 구글 애드센스: 게시자 ID와 디스플레이 광고 단위 번호
    adsense: { client: '', title: '', map: '', garage: '' },   // client 예: 'ca-pub-0000000000000000', 나머지 예: '1234567890'

    // 카카오 애드핏: 광고단위 ID. 만들 때 고른 크기가 아래 크기와 같아야 한다
    adfit: {
      title:  { pc: '', mobile: '' },   // PC 300x250, 휴대폰 320x100   예: 'DAN-xxxxxxxxxxxxxxxx'
      map:    { pc: '', mobile: '' },   // PC 728x90,  휴대폰 320x100
      garage: { pc: '', mobile: '' },   // PC 728x90,  휴대폰 320x100
    },

    // 그 밖의 광고(쿠팡 파트너스 등): 받은 HTML 코드를 그대로 넣는다
    custom: { title: '', map: '', garage: '' },
  }, window.ADS_CONFIG || {});

  const SIZE = { title: { pc: [300, 250], mobile: [320, 100] }, map: { pc: [728, 90], mobile: [320, 100] }, garage: { pc: [728, 90], mobile: [320, 100] } };
  const HOST = { title: '#title', map: '#album>div', garage: '#gar>div' };
  const NAME = { title: '시작 화면', map: '지도', garage: '차고' };
  const preview = /[?&]ads=preview\b/.test(location.search);
  // 직접 올린 사이트에서만 켠다. 파일로 열거나 Claude 미리보기에서는 켜지 않는다
  const live = /^https?:$/.test(location.protocol) && !/claude\.ai$|claudeusercontent\.com$|claude\.site$/.test(location.hostname);

  const css = document.createElement('style');
  css.textContent = `.adbox{color:#cfd6e6;font-size:12px;line-height:1.3;text-align:center}.adbox[hidden]{display:none}.adbox small{display:block;font-size:12px;margin-bottom:4px}
.adbox .adin{margin:0 auto;max-width:100%;overflow:hidden}
#title>.adbox{position:absolute;top:120px;right:clamp(16px,4vw,48px)}
.sheet .adbox{margin:56px auto 12px}
.adph{display:grid;place-items:center;height:100%;border:2px dashed #ffc873;border-radius:3px;background:#101a33d9;color:#ffc873;font-size:14px;font-weight:600}
@media(max-width:899px){#title>.adbox{top:84px;left:0;right:0}}`;

  const load = (src, attrs) => new Promise((ok, no) => {
    const s = document.createElement('script'); s.async = true; s.src = src; Object.assign(s, attrs || {});
    s.onload = ok; s.onerror = () => no(new Error('광고 스크립트를 불러오지 못했습니다')); document.head.appendChild(s);
  });
  let gScript = null;

  // 각 함수는 광고가 나오면 true, 없으면 false로 끝난다
  const NET = {
    ready: {
      adsense: k => /^ca-pub-\d{10,20}$/.test(CFG.adsense.client) && /^\d{6,}$/.test(CFG.adsense[k] || ''),
      adfit: (k, d) => /^DAN-\w+$/.test(((CFG.adfit[k] || {})[d]) || ''),
      custom: k => !!(CFG.custom[k] || '').trim(),
    },
    async adsense(k, d, box, [w, h]) {
      gScript = gScript || load('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CFG.adsense.client), { crossOrigin: 'anonymous' });
      await gScript;
      const ins = document.createElement('ins'); ins.className = 'adsbygoogle';
      ins.style.cssText = `display:inline-block;width:${w}px;height:${h}px`;
      ins.dataset.adClient = CFG.adsense.client; ins.dataset.adSlot = CFG.adsense[k]; box.appendChild(ins);
      const res = new Promise(ok => {
        const see = () => { const s = ins.dataset.adStatus; if (s) { o.disconnect(); ok(s !== 'unfilled'); } };
        const o = new MutationObserver(see); o.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
        setTimeout(() => ok(true), 10000);
      });
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      return res;
    },
    adfit(k, d, box, [w, h]) {
      return new Promise((ok, no) => {
        const fn = 'adfitFail_' + k; window[fn] = () => ok(false);
        const ins = document.createElement('ins'); ins.className = 'kakao_ad_area'; ins.style.cssText = 'display:none;width:100%';
        ins.dataset.adUnit = CFG.adfit[k][d]; ins.dataset.adWidth = w; ins.dataset.adHeight = h; ins.dataset.adOnfail = fn; box.appendChild(ins);
        // 애드핏 스크립트는 불러올 때 페이지의 광고 자리를 찾으므로 자리마다 한 번씩 부른다
        load('https://t1.kakaocdn.net/kas/static/ba.min.js', { charset: 'utf-8' }).then(() => setTimeout(() => ok(true), 5000), no);
      });
    },
    async custom(k, d, box) {
      box.innerHTML = CFG.custom[k];
      box.querySelectorAll('script').forEach(o => { const s = document.createElement('script'); for (const a of o.attributes) s.setAttribute(a.name, a.value); s.textContent = o.textContent; o.replaceWith(s); });
      return true;
    },
  };

  const done = {};
  async function show(k) {
    if (done[k]) return;
    const host = document.querySelector(HOST[k]); if (!host) return;
    const d = innerWidth >= 900 ? 'pc' : 'mobile', size = SIZE[k][d];
    const list = live ? (CFG.use[k] || []).filter(n => NET.ready[n] && NET.ready[n](k, d)) : [];
    if (!list.length && !preview) return;
    done[k] = true;
    const b = document.createElement('div'); b.className = 'adbox'; b.id = 'ad-' + k;
    const lab = document.createElement('small'), box = document.createElement('div'); lab.textContent = '광고'; box.className = 'adin';
    box.style.width = size[0] + 'px'; box.style.minHeight = size[1] + 'px'; b.append(lab, box); host.appendChild(b);
    // 시작 화면에 자리가 모자라면(가로로 든 휴대폰 등) 넣지 않는다. 시작 버튼 가까이에 광고가 붙지 않게 한다
    if (k == 'title') {
      const fit = () => { const a = b.getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && ['h1', '#intro', '#go', '#keys', '#lgT'].every(q => { const e = document.querySelector('#title ' + q), t = e && e.getBoundingClientRect(); if (!t || !t.width) return true; const m = q == '#go' ? 100 : 16; return a.right + m <= t.left || a.left - m >= t.right || a.bottom + m <= t.top || a.top - m >= t.bottom; }); };
      if (document.fonts) await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
      if (!fit()) { b.remove(); return; }
    }
    if (preview) {
      const p = document.createElement('div'); p.className = 'adph'; p.style.height = size[1] + 'px'; p.textContent = `${NAME[k]} ${size[0]}×${size[1]}`; p.lang = 'ko'; box.appendChild(p); return;
    }
    for (const n of list) {
      box.replaceChildren();
      try { if (await NET[n](k, d, box, size)) return; } catch (e) { console.warn('ads', n, e.message); }
    }
    b.remove();   // 보여 줄 광고가 없으면 자리도 없앤다
  }

  function init() {
    document.head.appendChild(css);
    show('title');
    // 지도와 차고는 처음 열 때 불러온다 (숨은 자리에는 광고가 나오지 않는다)
    for (const [k, id] of [['map', 'album'], ['garage', 'gar']]) {
      const e = document.getElementById(id); if (!e) continue;
      new MutationObserver(() => { if (!e.hidden) show(k); }).observe(e, { attributes: true, attributeFilter: ['hidden'] });
    }
  }
  if (document.readyState == 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
