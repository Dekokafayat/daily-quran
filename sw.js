// Text, fonts and code are kept on the phone. Audio always streams.
const CACHE = 'daily-quran-38e825ef51'; // tools/stamp.mjs changes this whenever a file changes
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/theme.js', 'js/app.js', 'data/surahs.json', 'data/quran-uthmani.txt', 'data/quran-search.txt', 'data/quran-en.json', 'data/adhkar.json', 'fonts/amiri-quran.woff2', 'fonts/amiri-quran-latin.woff2', 'fonts/amiri-quran-extra.woff2', 'fonts/source-sans-3-latin-wght-normal.woff2', 'fonts/source-sans-3-latin-ext-wght-normal.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('daily-quran-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
