/*!
 * 1초 판결 (One-Sec Judge) — PWA Service Worker
 * 앱 셸(HTML·CSS·JS·아이콘)만 캐시한다. Supabase 등 외부 요청(API)은 그대로 네트워크로 통과시킨다.
 * ★ www/ 안의 파일을 바꾸면 CACHE 이름의 버전을 올려 주세요(v2, v3 …).
 */
var CACHE_NAME = 'one-sec-judge-shell-v4';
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
