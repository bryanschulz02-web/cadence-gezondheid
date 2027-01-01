// Bewaart alleen de app zelf, nooit antwoorden van OpenAthlete. Met internet krijg je altijd de nieuwste versie.
const NAME = 'cadence-gezondheid-42', FILES = ['./', 'style.css', 'dashboard.css', 'app.css', 'host.js', 'persoon.js', 'charts.js', 'berekeningen.js', 'dashboard.js', 'meters.js', 'grafieken.js', 'levend.js', 'training.js', 'dagboek.js', 'verloop.js', 'rapport.js', 'fasenmodel.json', 'fasen.js', 'nacht.js', 'dag.js', 'kracht.js', 'weken.js', 'lopen.js', 'route.js', 'jaar.js', 'vergelijk.js', 'zones.js', 'stressmodel.json', 'beweging.js', 'manifest.webmanifest', 'icon-192.png', 'fonts/ProximaNova-Semibold.ttf', 'fonts/ProximaNova-Bold.ttf', 'fonts/DINPro-Bold.otf'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('cadence-gezondheid-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, {cache: 'no-cache'}).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put(e.request, copy))); } return r; })
    .catch(async () => (await caches.match(e.request, {ignoreSearch: true})) || (e.request.mode === 'navigate' && (await caches.match('./'))) || Response.error()));
});
