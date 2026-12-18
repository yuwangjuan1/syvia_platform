/* 小耳朵 · Service Worker */
const CACHE = 'kids-audio-v19';
const CORE = ['./', './index.html', './manifest.json',
  './icons/icon-192.png?v=3', './icons/icon-512.png?v=3', './icons/mushroom-256.png',
  './icons/apple-touch-icon.png?v=3', './icons/icon-maskable-512.png?v=3'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(req, res) {
  if (res && res.status === 200 && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* 页面导航：联网优先，离线回落缓存 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => put(req, res))
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  /* 音频：纯缓存优先，命中后不再重复下载（避免播放时抢带宽造成卡顿） */
  if (/\/audio\//.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => put(req, res)).catch(() => null))
    );
    return;
  }

  /* 其它静态资源：先用缓存，同时后台更新 */
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => put(req, res)).catch(() => null);
      return hit || net;
    })
  );
});
