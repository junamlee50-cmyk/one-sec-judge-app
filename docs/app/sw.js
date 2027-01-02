/*!
 * 1-Sec Judge (1초 판결) v2.0 — PWA Service Worker
 * 앱 셸(HTML·CSS·JS·아이콘)만 캐시한다. Supabase 등 외부 요청(API)은 그대로 네트워크로 통과시킨다.
 * ★ www/ 안의 파일을 바꾸면 CACHE 이름의 버전을 올려 주세요(v2, v3 …).
 * ★ 새 사건 알림: push 핸들러(Web Push / FCM) + notificationclick 핸들러(?case=<id> 딥링크로 해당 사건 바로 열기)
 *   - 앱이 열려 있을 때의 새 사건 알림은 app.js 가 registration.showNotification() 으로 띄운다.
 *   - 앱을 완전히 종료한 상태의 OS 푸시는 supabase/SETUP_KO.md 의 FCM / Web Push(VAPID) 안내 참고.
 */
var CACHE_NAME = 'one-sec-judge-shell-v6';
var APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/data-adapter.js',
  './js/ads.js',
  './js/app.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
  './og-image-1024x500.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          if (k !== CACHE_NAME) return caches.delete(k);
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;      // Supabase / AdMob 등 외부 요청은 건드리지 않음

  event.respondWith(
    caches.match(req).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});

// ── 새 사건 푸시 (Web Push / FCM 데이터 메시지) ──────────────────────────────
//  payload 예: { "title": "⚖️ New case posted! Cast your 1-sec verdict", "body": "<사건 제목>", "tag": "osj-new-case-c25", "caseId": "c25" }
//  (title 이 없으면 기본 문구를 쓰고, body 는 새 사건 제목)
function osjNotificationOptions(data) {
  data = data || {};
  var caseId = data.caseId || '';
  var url = data.url || (caseId ? './?case=' + encodeURIComponent(caseId) : './');
  return {
    body: data.body || '',
    tag: data.tag || ('osj-new-case-' + (caseId || 'push')),
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    data: { url: url, caseId: caseId },
    renotify: true
  };
}

self.addEventListener('push', function (event) {
  var data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try { data = { body: event.data ? event.data.text() : '' }; } catch (e2) { data = {}; }
  }
  var title = data.title || '⚖️ New case posted! Cast your 1-sec verdict';
  event.waitUntil(self.registration.showNotification(title, osjNotificationOptions(data)));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var data = event.notification.data || {};
  var url = data.url || (data.caseId ? './?case=' + encodeURIComponent(data.caseId) : './');
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      // 이미 열린 앱 창이 있으면 그 창을 포커스하고 ?case=<id> 사건으로 이동시킨다
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if (client && ('focus' in client)) {
          if (client.url && data.caseId && client.url.indexOf('case=' + encodeURIComponent(data.caseId)) >= 0) {
            return client.focus();
          }
          return client.focus().then(function (c) {
            if (c && typeof c.navigate === 'function') {
              try { return c.navigate(url); } catch (e) {}
            }
            return c;
          });
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
      return null;
    })
  );
});
