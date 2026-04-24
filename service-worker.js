const CACHE = 'kids-chores-v2';

const PRECACHE = [
  './',
  './index.html',
  './js/state.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './shared/css/style.css',
  './shared/js/ui.js',
  './shared/js/home.js',
  './shared/js/chores.js',
  './shared/js/rewards.js',
  './shared/js/stats.js',
  './shared/js/parent.js',
  './shared/js/onboarding.js',
  './shared/js/mishna_data.js',
  './shared/js/mishna.js',
  './shared/js/init.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.url.includes('fonts.googleapis') || e.request.url.includes('fonts.gstatic')) {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
      const clone = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, clone));
      return res;
    }))
  );
});
