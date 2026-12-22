/* Keeps the app usable offline. Raise V with every release.
   The recordings are fetched in small packs when first needed and kept after that. */
const V = 'nebenbei-2', FILES = ['./', 'index.html', 'app.css', 'weave.js', 'book.js', 'app.js', 'words.de-en.json', 'samples/verwandlung.json', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/literata-latin-400-normal.woff2', 'fonts/literata-latin-400-italic.woff2', 'fonts/archivo-narrow-latin-500-normal.woff2', 'fonts/archivo-narrow-latin-700-normal.woff2'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(n => { if (n.ok && /\/voice\//.test(e.request.url)) { const c = n.clone(); caches.open(V).then(x => x.put(e.request, c)); } return n; }))); });
