/* 상장·증서 만들기 — 앱 파일을 기억해 두고 인터넷 없이도 열려요 */
const CACHE = 'cert-v8';
const FILES = ['./', './index.html', './app-core.js', './app-ui.js', './app-out.js', './hwpx.js', './hwpx-skel.js',
  'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js', 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  '../install.js?v=2', './manifest.webmanifest', './icon-192.png?v=2', './icon-512.png?v=2'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cert-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const font = /fonts\.(googleapis|gstatic)\.com$|cdn\.jsdelivr\.net$/.test(url.hostname);
  if (url.origin !== location.origin && !font) return;
  if (url.origin === location.origin && /\.(webmanifest|png)$/.test(url.pathname)) { e.respondWith(fetch(req, { cache: 'no-cache' }).catch(() => caches.match(req))); return; }
  const isPage = req.mode === 'navigate';
  const key = isPage ? './index.html' : req;
  // 저장본으로 빨리 열고, 뒤에서 새 파일로 바꿔 둬요 (글꼴은 한 번 받으면 계속 써요)
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreSearch: isPage }).then(hit => {
    if (hit && font) return hit;
    const net = fetch(font ? req : new Request(req, { cache: 'no-cache' })).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(key, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  })));
});
