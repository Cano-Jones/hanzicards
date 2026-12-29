// Service worker: network first (so updates arrive as soon as the app is opened online),
// falling back to the cache when offline. Both the install and every request go past the browser's own HTTP cache
// (GitHub Pages lets browsers keep files for 10 minutes, which would otherwise keep serving old code).
const CACHE = 'hanzicards-v13';
const FILES = ['./', 'index.html', 'style.css', 'deck.json', 'manifest.webmanifest',
               'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
               'js/app.js',
               'js/audio.js',
               'js/backup.js',
               'js/card-svg.js',
               'js/cards.js',
               'js/dialog.js',
               'js/dom.js',
               'js/events.js',
               'js/files.js',
               'js/filter.js',
               'js/i18n.js',
               'js/i18n/de.js',
               'js/i18n/en.js',
               'js/i18n/es.js',
               'js/i18n/fr.js',
               'js/i18n/it.js',
               'js/i18n/pt.js',
               'js/intro.js',
               'js/labels.js',
               'js/lists.js',
               'js/nav.js',
               'js/practice.js',
               'js/vendor/hanzi-writer.min.js',
               'js/panels.js',
               'js/rank.js',
               'js/scheduler.js',
               'js/search-ui.js',
               'js/search.js',
               'js/settings.js',
               'js/sound.js',
               'js/state.js',
               'js/study.js',
               'js/theme.js'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' }))))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })
      .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
  );
});
