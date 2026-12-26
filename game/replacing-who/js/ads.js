// 광고. 아래 ADS_CONFIG에 본인 AdSense 정보를 넣기 전까지는 꺼져 있고, 외부 스크립트도 불러오지 않는다.
// 켜는 방법: README의 "광고 켜기"
(function () {
  'use strict';
  const CFG = window.ADS_CONFIG = Object.assign({
    client: '',         // AdSense 게시자 ID. 예: 'ca-pub-0000000000000000'
    bannerSlot: '',     // 시작 화면 배너용 디스플레이 광고 단위 번호 (비우면 배너 없음)
    dayAds: false,      // 요일이 바뀔 때 전면 광고 (H5 Games Ads 승인 뒤 true)
    rewardAds: false,   // 번아웃 때 "광고 보고 커피 2잔" (H5 Games Ads 승인 뒤 true)
    test: true,         // H5 Games Ads 시험 모드. 실제로 내보낼 때 false
    rewardCoffee: 2,    // 화면 문구가 "2잔"이므로 바꾸려면 문구도 함께 바꾼다
  }, window.ADS_CONFIG || {});

  const box = () => document.getElementById('adbox');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  let ready = false;

  // 광고가 나오는 동안 게임 소리를 멈춘다 (게임은 광고가 끝날 때까지 기다린다)
  const mute = () => { try { Snd.ctx && Snd.ctx.suspend(); } catch (e) {} };
  const unmute = () => { try { Snd.ctx && Snd.ctx.resume(); } catch (e) {} };

  const Ads = window.Ads = {
    // 직접 올린 사이트에서만 켠다. 파일로 열거나 Claude 미리보기에서는 켜지 않는다
    enabled() {
      if (!/^ca-pub-\d{10,20}$/.test(CFG.client)) return false;
      if (!/^https?:$/.test(location.protocol)) return false;
      return !/claude\.ai$|claudeusercontent\.com$|claude\.site$/.test(location.hostname);
    },
    bannerOn() { return this.enabled() && /^\d{6,}$/.test(CFG.bannerSlot); },
    gameOn() { return this.enabled() && !!(CFG.dayAds || CFG.rewardAds); },

    init() {
      if (!this.bannerOn() && !this.gameOn()) return;
      window.adsbygoogle = window.adsbygoogle || [];
      window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
      const s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(CFG.client);
      if (this.gameOn()) {
        s.setAttribute('data-ad-client', CFG.client);
        if (CFG.test) s.setAttribute('data-adbreak-test', 'on');
      }
      document.head.appendChild(s);
      if (this.gameOn()) window.adConfig({ preloadAdBreaks: 'on', sound: 'on', onReady: () => { ready = true; } });
      if (this.bannerOn()) this.banner();
    },

    banner() {
      const b = box(); if (!b) return;
      const ins = document.createElement('ins'); ins.className = 'adsbygoogle';
      ins.dataset.adClient = CFG.client; ins.dataset.adSlot = CFG.bannerSlot;
      b.appendChild(ins); b.hidden = false;
      try { window.adsbygoogle.push({}); } catch (e) { console.warn('ads', e); }
    },

    // 요일이 바뀔 때. 광고가 없거나 막혀 있으면 기다리지 않고 바로 넘어간다
    dayBreak(day) {
      if (!ready || !this.enabled() || !CFG.dayAds) return Promise.resolve();
      return new Promise(resolve => {
        let shown = false;
        window.adBreak({
          type: 'next', name: 'day-' + day,
          beforeAd: () => { shown = true; mute(); },
          afterAd: unmute,
          adBreakDone: () => resolve(),
        });
        sleep(1500).then(() => { if (!shown) resolve(); });
      });
    },

    // 번아웃 때. 보여 줄 광고가 실제로 있을 때만 묻고, 끝까지 봤을 때만 커피를 준다
    async burnout() {
      if (!ready || !this.enabled() || !CFG.rewardAds) return;
      let show = null, viewed = false, finish;
      const done = new Promise(r => { finish = r; });
      const offered = new Promise(r => {
        window.adBreak({
          type: 'reward', name: 'burnout-coffee',
          beforeReward: fn => { show = fn; r(); },
          beforeAd: mute, afterAd: unmute,
          adViewed: () => { viewed = true; }, adDismissed: () => {},
          adBreakDone: () => { r(); finish(); },
        });
      });
      await Promise.race([offered, sleep(1200)]);
      if (!show) return;
      const i = await choose(_t('번아웃... 광고를 끝까지 보면 커피 2잔을 더 받습니다.'), [_t('광고 보고 커피 2잔 받기'), _t('그냥 다시 도전하기')]);
      if (i !== 0) return;
      show(); await done;
      if (viewed) { S.coffee += CFG.rewardCoffee; Snd.fx('item'); toast(_t('커피 2잔을 받았다')); save(); }
    },
  };
  addEventListener('load', () => { try { Ads.init(); } catch (e) { console.warn('ads', e); } });
})();
