// Spelhubben 74770ae800: sparar appen i telefonen så att den startar utan internet.
const CACHE = 'spelkvall-74770ae800';
const FILES = ["./","./manifest.webmanifest","./icon.svg","./icon-180.png","./icon-192.png","./icon-512.png"];
// no-cache: fråga alltid nätet, så att en ny version aldrig sparar en gammal kopia ur webbläsarens cache.
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('spelkvall-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Visa den sparade versionen direkt (fungerar utan internet) och hämta en ny i bakgrunden till nästa gång.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/version.json')) return; // alltid direkt från nätet
  const page = req.mode === 'navigate', key = page ? './' : req;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = (page ? fetch(key, { cache: 'no-cache' }) : fetch(req)).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('Offline', { status: 503 });
  }));
});
