const CACHE = 'souqi-shell-v14';
const SHELL = [
  './','./index.html','./auth.html','./cart.html','./orders.html','./product.html',
  './seller.html','./seller-store.html','./seller-products.html','./seller-inventory.html',
  './seller-logs.html','./stores.html','./store.html','./admin.html','./categories.html',
  './css/style.css','./manifest.webmanifest',
  './js/pwa.js','./js/firebase.js','./js/firebase-config.js','./js/common.js',
  './js/home.js','./js/auth.js','./js/shop.js','./js/orders.js','./js/admin.js',
  './js/categories.js','./js/taxonomy.js','./js/wilayas.js','./js/stores.js',
  './js/public-store.js','./js/seller.js','./js/seller-store.js',
  './js/seller-products.js','./js/seller-inventory.js','./js/seller-logs.js',
  './assets/icons/icon-192.png','./assets/icons/icon-512.png','./assets/icons/icon-512.svg','./assets/icons/icon-512.svg',
  './assets/souqi-icon.svg','./assets/souqi-mark.svg'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/__/')) return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(cache => cache.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))));
    return;
  }
  if (url.pathname.startsWith('/css/') || url.pathname.startsWith('/assets/') || url.pathname.endsWith('.js') || url.pathname.endsWith('.webmanifest')) {
    event.respondWith(caches.match(req).then(hit => {
      const fresh = fetch(req).then(res => { if (res.ok) caches.open(CACHE).then(cache => cache.put(req, res.clone())); return res; }).catch(() => hit);
      return hit || fresh;
    }));
  }
});