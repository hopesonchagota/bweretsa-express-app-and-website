// Service worker: keeps the app files and core images on the phone so the app opens even without internet.
// Change CACHE to a new number every time you publish updated app files.
const CACHE = 'bx-v31';
const ASSETS = [
  '/', 'index.html', 'css/styles.css', 'logo.svg', 'logo-mark.svg', 'manifest.webmanifest',
  'icons/bweretsa-icon.jpg', 'icons/bweretsa-logo-full.jpg',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'products/cat-agri.jpg', 'products/cat-audio.jpg', 'products/cat-fashion.jpg',
  'products/cat-food.jpg', 'products/cat-house.jpg', 'products/cat-student.jpg',
  'products/bonya-fish.jpg', 'products/tomatoes-real.jpg', 'products/cooking-oil.jpg', 'products/irish-potatoes-real.jpg',
  'js/app.js', 'js/lib.js', 'js/data.js', 'js/pricing.js', 'js/config.js',
  'js/chat.js', 'js/stickman.js', 'js/notify.js', 'js/catalog.js', 'js/theme.js',
  'js/pages/shared.js', 'js/pages/public.js', 'js/pages/shop.js', 'js/pages/account.js',
  'js/pages/admin.js', 'js/pages/admin2.js', 'js/pages/admin3.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;

  const isCode = req.mode === 'navigate' || /\.(html|js|css|webmanifest)$/i.test(url.pathname) || url.pathname === '/';
  if (isCode) {
    // Network-first when online; instant cached shell when offline (ignoring ?v= query strings).
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() =>
        caches.match(req, { ignoreSearch: true })
          .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : undefined))
      )
    );
    return;
  }

  // Cache-first with background refresh for images/icons (so browsing works smoothly offline).
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '#/account/notifications';
  const targetUrl = new URL(link.startsWith('#') ? './' + link : link, self.location.href).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client && client.url.startsWith(self.location.origin)) {
          client.focus();
          client.postMessage({ type: 'BX_NAV', link });
          return undefined;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })
  );
});
