// Spelhubben 861374cd8e: sparar appen i telefonen så att den startar utan internet.
const CACHE = 'spelkvall-861374cd8e';
const FILES = ["./","./index.html","./manifest.webmanifest","./icon.svg","./icon-180.png","./icon-192.png","./icon-512.png"];
// cache: 'reload': hämta filerna från nätet, inte ur webbläsarens cache (som kan ha den förra versionen kvar).
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('spelkvall-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Visa den sparade versionen direkt (fungerar utan internet) och hämta en ny i bakgrunden till nästa gång.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/version.json')) return; // alltid direkt från nätet
  if (req.cache === 'reload' || req.cache === 'no-store') return; // appen vill ha filen direkt från nätet (Uppdatera)
  const nav = req.mode === 'navigate';
  const key = nav ? './index.html' : req;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    // Sidan hämtas förbi webbläsarens cache (no-cache), så att nästa start får den senaste.
    const net = fetch(nav ? new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : req)
      .then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('Offline', { status: 503 });
  }));
});
