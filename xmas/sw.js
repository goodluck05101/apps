/* 크리스마스 네컷 — 한 번 열면 앱 파일과 글꼴을 폰에 담아 두고, 인터넷이 없어도 열려요. */
const CACHE = 'xmas4-v4';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './qrcode.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('xmas4-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin !== location.origin && !font) return;
  const isPage = req.mode === 'navigate';
  const key = isPage ? './index.html' : req;
  // 저장본으로 먼저 빨리 열고, 인터넷이 되면 뒤에서 새것으로 바꿔 둬요
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: isPage }).then(hit => {
    const net = fetch(req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
