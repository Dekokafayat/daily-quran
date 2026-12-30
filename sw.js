// Text, fonts and code are kept on the phone. Hadith chapters and the listener are kept once opened. Audio always streams.
const CACHE = 'daily-quran-6266885c60'; // tools/stamp.mjs changes this whenever a file changes
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/theme.js', 'js/app.js', 'js/library.js', 'js/salah.js', 'js/sunnah.js', 'js/art.js', 'js/memorise.js', 'js/install.js', 'js/loved.js', 'js/calendar.js', 'js/translit.js', 'data/surahs.json', 'data/quran-uthmani.txt', 'data/quran-search.txt', 'data/quran-translit.txt', 'data/quran-en.json', 'data/adhkar.json', 'data/sets.json', 'data/themes.json', 'data/salah.json', 'data/juz.json', 'data/sunnah.json', 'data/loved.json', 'data/calendar.json', 'data/audio.json', 'data/h/index.json', 'fonts/amiri-quran.woff2', 'fonts/amiri-quran-latin.woff2', 'fonts/amiri-quran-extra.woff2', 'fonts/source-sans-3-latin-wght-normal.woff2', 'fonts/source-sans-3-latin-ext-wght-normal.woff2', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
// These stay on the phone when the site is updated. Change the number if their files ever change.
const KEEP = [[/\/data\/h\/\w+\/\d+\.json$/, 'hadith-1'], [/\/(voice\/runtime|js\/vendor)\//, 'voice-1']];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => (k.startsWith('daily-quran-') || /^(hadith|voice)-\d+$/.test(k)) && k !== CACHE && !KEEP.some((x) => x[1] === k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const later = KEEP.find((x) => x[0].test(u.pathname));
  if (later) {
    e.respondWith(caches.open(later[1]).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => { if (r.ok) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return r; }))));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
