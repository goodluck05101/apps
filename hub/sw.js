/* 학년 업무 허브 — 껍데기 파일만 기억해요. 화면·데이터는 늘 구글 웹앱에서 새로 받아요. */
const CACHE = 'shell-hub-v12';
const FILES = ['./', './index.html', '../core.js?v=2026-12-09m', '../install.js?v=2', './hubx.js?v=2026-12-16c', './manifest.webmanifest', './icon-192.png?v=2', './icon-512.png?v=2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('shell-hub-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;            // 구글 서버·글꼴 등은 그대로 보내요
  if (url.pathname.includes('/__page/')) return;
  // 아이콘·설치 정보는 늘 새것을 먼저 받아요 (홈 화면 아이콘이 바뀌도록)
  if (/\.(webmanifest|png)$/.test(url.pathname)) { e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => caches.match(req))); return; }
  const isPage = req.mode === 'navigate';
  const key = isPage ? './index.html' : req;
  // 껍데기: 먼저 저장본으로 빨리 열고, 뒤에서 새 파일로 바꿔 둬요
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: isPage }).then(hit => {
    const net = fetch(req).then(r => { if (r && r.ok) c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
