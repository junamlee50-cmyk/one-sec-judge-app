/*!
 * 1초 판결 (One-Sec Judge) — 광고 · 인앱결제 슬롯
 *
 *  ■ 판결하는 사람(Voter) 화면: 광고 호출 코드가 이 파일에도, app.js에도 "없다". (광고 0개 원칙)
 *  ■ 고민 올린 사람(Poster)의 '내 고민 → 상세 결과' 화면에서만 보상형 광고 1회(RewardAd.showRewarded())로 잠금 해제.
 *  ■ 대안 옵션: 인앱결제 슬롯 '광고 없이 바로 보기 · 상단 고정 (1,100원)' — 상품 ID onesec_judge_noads_1100
 *
 *  ※ 출시 전 할 일
 *    1) AdsConfig.provider 를 'admob' 으로 바꾸고
 *    2) AdsConfig.admob.* 의 광고 단위 ID·앱 ID 를 본인 AdMob 계정 값으로 교체
 *    3) README 'AdMob 연결' 절차(플러그인은 package.json에 이미 포함)대로 sync
 *  provider 가 'test' 이면(기본값) 3초 시뮬레이션 보상형 광고 모달이 떠서 UX를 그대로 체험할 수 있다.
 */
(function (global) {
  'use strict';

  var AdsConfig = {
    // 'test'  : 3초 시뮬레이션 보상형 광고 모달 (로컬·웹 미리보기 기본값, 실제 광고 아님)
    // 'admob' : Capacitor AdMob 플러그인(@capacitor-community/admob) 보상형 광고
    provider: 'test',
    testWatchSeconds: 3,

    admob: {
      // ↓↓↓ 출시 전 본인 AdMob 계정의 값으로 교체 ↓↓↓
      // (지금 값은 Google 공식 테스트 광고 단위/앱 ID — 실제 광고가 아니라 Google 문서의 샘플 값)
      androidRewardedUnitId: 'ca-app-pub-3940256099942544/5224354917',
      iosRewardedUnitId: 'ca-app-pub-3940256099942544/5224354917',
      // Android: AndroidManifest.xml <meta-data com.google.android.gms.ads.APPLICATION_ID>
      androidAppId: 'ca-app-pub-3940256099942544~3347511713',
      // iOS: Info.plist <key>GADApplicationIdentifier</key>
      iosAppId: 'ca-app-pub-3940256099942544~1458002511'
    },

    iap: {
      productId: 'onesec_judge_noads_1100',
      priceKRW: 1100,
      priceLabel: '1,100원',
      label: '광고 없이 바로 보기 · 상단 고정'
    }
  };

  var NOADS_KEY = 'osj_noads_pass_v1';
  var adSession = { timer: null, resolve: null, done: false };
  var adCloseBound = false;

  // ── 테스트 광고 모달 문구 (KO / EN / JA / ES) — app.js 가 setLang 으로 맞춘다 ──
  var AD_LANG = 'ko';
  var AD_I18N = {
    ko: { count: '{n}초 후 보상 지급', wait: '{n}초 시청 후 받을 수 있어요', ready: '보상 준비 완료!', claim: '보상 받고 닫기' },
    en: { count: 'Reward in {n}s', wait: 'Watch {n}s to claim', ready: 'Reward ready!', claim: 'Claim reward & close' },
    ja: { count: '{n}秒後に報酬を付与', wait: '{n}秒視聴すると受け取れます', ready: '報酬の準備完了！', claim: '報酬を受け取って閉じる' },
    es: { count: 'Recompensa en {n} s', wait: 'Mira {n} s para reclamar', ready: '¡Recompensa lista!', claim: 'Cobrar recompensa y cerrar' }
  };
  function adt(k, n) {
    var d = AD_I18N[AD_LANG] || AD_I18N.en;
    var s = d[k] != null ? d[k] : AD_I18N.en[k];
    return String(s).replace('{n}', String(n == null ? '' : n));
  }
  function setAdLang(lang) {
    var l = String(lang || '').toLowerCase();
    if (l.indexOf('-') > 0) l = l.split('-')[0];
    if (AD_I18N[l]) AD_LANG = l;
  }

  function $(id) {
    try { return global.document ? global.document.getElementById(id) : null; } catch (e) { return null; }
  }

  // ── 광고 없는 패스 (인앱결제 성공 시에만 호출) ────────────────────────────
  function isNoAdsPass() {
    try { return global.localStorage.getItem(NOADS_KEY) === '1'; } catch (e) { return false; }
  }
  function grantNoAdsPass() {
    try { global.localStorage.setItem(NOADS_KEY, '1'); } catch (e) {}
  }
  function clearNoAdsPass() {
    try { global.localStorage.removeItem(NOADS_KEY); } catch (e) {}
  }

  // ── 3초 테스트 보상형 광고 모달 ───────────────────────────────────────────
  function bindAdCloseHandler() {
    var closeBtn = $('adCloseBtn');
    if (!closeBtn || adCloseBound) return;
    adCloseBound = true;
    closeBtn.addEventListener('click', function () {
      if (closeBtn.disabled) return;                 // 카운트다운 끝나기 전에는 닫/'보상' 불가
      if (adSession.timer) { clearInterval(adSession.timer); adSession.timer = null; }
      var overlay = $('adOverlay');
      if (overlay) overlay.classList.add('hidden');
      var r = adSession.resolve;
      adSession.resolve = null;
      if (r) r({ rewarded: true, provider: 'test' });
    });
  }

  function showTestRewarded() {
    return new Promise(function (resolve) {
      var overlay = $('adOverlay');
      var fill = $('adBarFill');
      var count = $('adCountdown');
      var closeBtn = $('adCloseBtn');
      if (!overlay || !fill || !count || !closeBtn) {
        resolve({ rewarded: false, provider: 'test', reason: 'ui_missing' });
        return;
      }
      bindAdCloseHandler();

      var seconds = Math.max(1, Number(AdsConfig.testWatchSeconds) || 3);
      var totalTicks = seconds * 10;                 // 100ms 단위
      var tick = 0;

      if (adSession.timer) { clearInterval(adSession.timer); adSession.timer = null; }
      adSession = { timer: null, resolve: resolve, done: false };

      overlay.classList.remove('hidden');
      fill.style.width = '0%';
      count.textContent = adt('count', seconds);
      closeBtn.disabled = true;
      closeBtn.classList.remove('ready');
      closeBtn.textContent = adt('wait', seconds);

      adSession.timer = setInterval(function () {
        tick += 1;
        var pct = Math.min(100, Math.round((tick / totalTicks) * 100));
        fill.style.width = pct + '%';
        if (tick >= totalTicks) {
          if (adSession.timer) { clearInterval(adSession.timer); adSession.timer = null; }
          adSession.done = true;
          count.textContent = adt('ready', 0);
          closeBtn.disabled = false;
          closeBtn.classList.add('ready');
          closeBtn.textContent = adt('claim', 0);
        } else {
          var remain = Math.ceil(((totalTicks - tick) / 10));
          count.textContent = adt('count', remain);
        }
      }, 100);
    });
  }

  // ── Capacitor AdMob 보상형 광고 (provider === 'admob') ───────────────────
  function getAdMob() {
    try {
      if (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.AdMob) {
        return global.Capacitor.Plugins.AdMob;
      }
    } catch (e) {}
    return null;
  }

  function showAdMobRewarded(AdMob) {
    var ua = (global.navigator && global.navigator.userAgent) || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua) ||
      !!(global.Capacitor && typeof global.Capacitor.getPlatform === 'function' && global.Capacitor.getPlatform() === 'ios');
    var adId = isIOS ? AdsConfig.admob.iosRewardedUnitId : AdsConfig.admob.androidRewardedUnitId;
    var rewarded = false;

    return Promise.resolve()
      .then(function () {
        if (typeof AdMob.addListener === 'function') {
          return AdMob.addListener('onRewardedVideoAdReward', function () { rewarded = true; });
        }
        return null;
      })
      .then(function () { return AdMob.prepareRewardVideoAd({ adId: adId }); })
      .then(function () { return AdMob.showRewardVideoAd(); })
      .then(function () {
        rewarded = true;                              // showRewardVideoAd 는 보상 획득 시 resolve
        return { rewarded: true, provider: 'admob' };
      })
      .catch(function (err) {
        return {
          rewarded: !!rewarded,
          provider: 'admob',
          reason: String((err && err.message) || err || 'admob_error')
        };
      });
  }

  function showRewarded() {
    if (AdsConfig.provider === 'admob') {
      var AdMob = getAdMob();
      if (AdMob) return showAdMobRewarded(AdMob);
      // 플러그인이 아직 sync 되지 않은 경우(웹 미리보기 등)에는 테스트 모달로 안전하게 대체
    }
    return showTestRewarded();
  }

  global.AdsConfig = AdsConfig;
  global.RewardAd = {
    config: AdsConfig,
    provider: function () { return AdsConfig.provider; },
    showRewarded: showRewarded,
    showTestRewarded: showTestRewarded,
    setLang: setAdLang,
    isNoAdsPass: isNoAdsPass,
    grantNoAdsPass: grantNoAdsPass,
    clearNoAdsPass: clearNoAdsPass,
    hasNativeAdMob: function () { return !!getAdMob(); }
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
