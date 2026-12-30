// Service worker: keeps the app files on the phone so the app opens offline.
// Change CACHE to a new number (bx-v2, bx-v3...) every time you upload new app files.
const CACHE = 'bx-v11';
const ASSETS = ['./', 'index.html', 'css/styles.css', 'logo.svg', 'logo-mark.svg', 'manifest.webmanifest',
  'icons/bweretsa-icon.jpg', 'icons/bweretsa-logo-full.jpg',
  'js/app.js', 'js/lib.js', 'js/data.js', 'js/pricing.js', 'js/config.js', 'js/chat.js', 'js/stickman.js',
  'js/pages/shared.js', 'js/pages/public.js', 'js/pages/shop.js', 'js/pages/account.js',
  'js/pages/admin.js', 'js/pages/admin2.js', 'js/pages/admin3.js'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(ASSETS.map((a) => c.add(a)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // database and fonts go straight to the network
  e.respondWith(caches.match(req).then((hit) => {
    const net = fetch(req).then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined));
    return hit || net;
  }));
});
