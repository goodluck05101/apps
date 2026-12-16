/* 우리 앱 모음 — 첫 화면 파일만 기억해요. 각 앱 폴더는 자기 sw.js 가 따로 맡아요. */
const CACHE = 'shell-root-v15';
const BASE = new URL('./', self.location).pathname;
const FILES = ['./', './index.html', './install.js?v=2', './manifest.webmanifest', './icon-192.png?v=2', './icon-512.png?v=2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-root-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname.slice(BASE.length).includes('/')) return;   // 앱 폴더 안은 건드리지 않아요
  if (/\.(webmanifest|png)$/.test(url.pathname)) { e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => caches.match(req))); return; }
  const isPage = req.mode === 'navigate';
  const key = isPage ? './index.html' : req;
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: isPage }).then(hit => {
    const net = fetch(req).then(r => { if (r && r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
