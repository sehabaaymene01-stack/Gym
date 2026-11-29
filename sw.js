// Service worker: offline-first app shell. Bump VERSION on every release so phones update.
// User data lives in IndexedDB and is NEVER touched by updates.
const VERSION = 'forme-v1.1.0';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/app.js',
  './js/db.js',
  './js/i18n.js',
  './js/store.js',
  './js/util.js',
  './js/data/exercises.js',
  './js/data/foods.js',
  './js/data/program.js',
  './js/data/recipes.js',
  './js/data/recipes2.js',
  './js/data/templates.js',
  './js/logic/backup.js',
  './js/logic/coach.js',
  './js/logic/ics.js',
  './js/logic/nutrition.js',
  './js/logic/plan.js',
  './js/logic/progress.js',
  './js/logic/safety.js',
  './js/logic/schedule.js',
  './js/ui/chart.js',
  './js/ui/common.js',
  './js/ui/dom.js',
  './js/ui/nav.js',
  './js/ui/sessionActions.js',
  './js/ui/views/coach.js',
  './js/ui/views/food.js',
  './js/ui/views/home.js',
  './js/ui/views/onboarding.js',
  './js/ui/views/progress.js',
  './js/ui/views/settings.js',
  './js/ui/views/train.js',
  './js/ui/views/tri.js',
  './js/ui/views/workout.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
      return Response.error();
    }
  })());
});
