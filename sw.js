// Lets the ride checker open without signal. Fresh files first; the saved copy only when offline.
const CACHE = 'taximeter-v3'
const FILES = ['medidor.html', 'en/medidor.html', 'assets/site.css', 'assets/medidor.js', 'assets/tarifa.js', 'tarifas/tarifas.json', 'assets/archivo.woff2', 'assets/geist.woff2', 'assets/geist-mono.woff2', 'manifest.webmanifest', 'assets/icon.svg']
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))); self.skipWaiting() })
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('taximeter-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) }
    return r
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r ?? Response.error())))
})
