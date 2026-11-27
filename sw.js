/* シャドーイング Service Worker  APP_VERSION: v2026.11.27b */
'use strict';
const APP_VERSION = 'v2026.11.27b';
const CACHE = 'shadowing-' + APP_VERSION;
const SHELL = [
  './index.html',
  './passages.json',
  './glossary.json',
  './manifest.webmanifest',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // 1つ失敗しても他は入れる
      .then((cache) => Promise.allSettled(SHELL.map((u) => cache.add(new Request(u, { cache: 'reload' })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('shadowing-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(req) {
  return fetch(req).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
    }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => {
    if (hit) return hit;
    if (req.mode === 'navigate') {
      return caches.match('./index.html').then((idx) => idx || Response.error());
    }
    return Response.error();
  }));
}

function cacheFirst(req) {
  return caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
    }
    return res;
  }));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;            // HEAD などはそのままネットワークへ
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = decodeURIComponent(url.pathname);

  // mp3 は Range リクエストを使うため SW を通さない
  if (path.endsWith('.mp3')) return;

  if (req.mode === 'navigate' || path.endsWith('.html') || path.endsWith('.json')) {
    event.respondWith(networkFirst(req));
    return;
  }
  event.respondWith(cacheFirst(req));
});
