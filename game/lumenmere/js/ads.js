// Ads, switched off until you fill in ADS_CONFIG below with your own AdSense details.
// How to switch them on: README, section "광고 켜기 / Turning ads on".
(function (LM) {
  'use strict';
  const CFG = LM.ADS_CONFIG = Object.assign({
    client: '',           // your AdSense publisher id, like 'ca-pub-0000000000000000'
    bannerSlot: '',       // id of a display ad unit for the start-screen banner (leave empty for none)
    rewardAds: false,     // true once Google has approved H5 Games Ads for your account
    test: true,           // H5 Games Ads test mode; set false when you go live
    rewardBase: 5000,     // funds for one watched ad ...
    rewardPerPop: 0.5,    // ... plus this much per resident
    rewardMax: 60000,     // never more than this
    rewardCooldown: 180,  // seconds between rewarded ads
  }, LM.ADS_CONFIG || {});

  const Ads = {
    loaded: false, ready: false, busy: false, lastReward: -1e9,
    // only on your own site: never inside a preview frame or from a file on disk
    enabled() {
      if (!/^ca-pub-\d{10,20}$/.test(CFG.client)) return false;
      if (!/^https?:$/.test(location.protocol)) return false;
      if (/claude\.ai$|claudeusercontent\.com$|claude\.site$/.test(location.hostname)) return false;
      return true;
    },
    bannerOn() { return this.enabled() && /^\d{6,}$/.test(CFG.bannerSlot); },
    rewardOn() { return this.enabled() && !!CFG.rewardAds; },
    init() {
      if (!this.enabled() || this.loaded) return;
      this.loaded = true;
      window.adsbygoogle = window.adsbygoogle || [];
      window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
      const s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CFG.client);
      if (CFG.rewardAds) {
        s.setAttribute('data-ad-client', CFG.client);
        if (CFG.test) s.setAttribute('data-adbreak-test', 'on');
      }
      document.head.appendChild(s);
      if (CFG.rewardAds) window.adConfig({ preloadAdBreaks: 'on', sound: 'on', onReady: () => { Ads.ready = true; } });
    },
    // start screen: banner plus a start button; returns false when there is nothing to show
    startScreen(ld, onStart) {
      if (!ld || !this.bannerOn()) return false;
      const box = document.createElement('div'); box.className = 'adstart';
      box.innerHTML = `<small>${LM.t('ad_label')}</small><ins class="adsbygoogle" style="display:block;min-height:90px" data-ad-client="${CFG.client}" data-ad-slot="${CFG.bannerSlot}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
      const go = document.createElement('button'); go.className = 'btn primary adgo'; go.textContent = LM.t('ad_start');
      go.onclick = () => onStart();
      const c = ld.querySelector('.c') || ld; c.appendChild(box); c.appendChild(go);
      ld.classList.add('ads');
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) { console.warn('ads', e); }
      return true;
    },
    reward(city) { return Math.min(CFG.rewardMax, Math.round(CFG.rewardBase + (city.stats.pop || 0) * CFG.rewardPerPop)); },
    waitLeft(now) { return Math.max(0, Math.ceil(CFG.rewardCooldown - (now - this.lastReward))); },
    // rewarded ad: the game pauses and goes quiet while it plays; funds only when the ad was watched to the end
    showReward(app, done) {
      if (!this.rewardOn() || this.busy || typeof window.adBreak !== 'function') { done && done('off'); return; }
      const now = performance.now() / 1000;
      if (this.waitLeft(now) > 0) { done && done('wait'); return; }
      this.busy = true;
      let speed = app.speed, vol = app.audio && app.audio.opts ? app.audio.opts.vol : null, granted = false;
      window.adBreak({
        type: 'reward', name: 'city-funds',
        beforeAd: () => { speed = app.speed; app.speed = 0; app.ui.refreshSpeed && app.ui.refreshSpeed(); if (vol != null) app.audio.set({ vol: 0 }); },
        afterAd: () => { app.speed = speed; app.ui.refreshSpeed && app.ui.refreshSpeed(); if (vol != null) app.audio.set({ vol }); },
        beforeReward: (showAdFn) => showAdFn(),
        adDismissed: () => {},
        adViewed: () => {
          granted = true; const n = this.reward(app.city);
          app.city.money += n; app.city.msg('ad_reward', { n: LM.fmtMoney ? LM.fmtMoney(n) : n }, 'good');
          this.lastReward = performance.now() / 1000;
        },
        adBreakDone: (info) => { this.busy = false; done && done(granted ? 'viewed' : (info && info.breakStatus) || 'none'); },
      });
    },
  };
  LM.Ads = Ads;
})(window.LM);
