// Spelhubben 2c744a9c7e: sparar appen i telefonen så att den startar utan internet.
const CACHE = 'spelkvall-2c744a9c7e';
const FILES = ["./","./manifest.webmanifest","./icon.svg","./icon-180.png","./icon-192.png","./icon-512.png"];
// Musiken, effekterna och hemrummets bilder ligger i en egen cache som finns kvar när appen får en ny version. Varje fil sparas första
// gången den används och hämtas sedan inte igen, förrän innehållet (hashen) är ett annat.
const MEDIA_CACHE = 'spelhubben-ljud';
const MEDIA = {"musik/agentnatet-1.mp3":"671439d7f4","musik/agentnatet-1b.mp3":"05ef9c5dc5","musik/ballad-1.mp3":"819fcfa1a8","musik/blackjack-1.mp3":"d5dfcfde42","musik/bossa-1.mp3":"62d4af993b","musik/cheat-1.mp3":"9c4b720c0f","musik/imposter-1.mp3":"d246123b15","musik/lounge-1.mp3":"e67ef10ed7","musik/natt-1.mp3":"885dd2bb64","musik/poker-1.mp3":"3e210352c4","musik/radet-1.mp3":"830d745fdd","musik/radet-1b.mp3":"dfaa7f75d0","musik/vandtia-1.mp3":"a71b7447f5","musik/vandtia-1b.mp3":"145b0fa29c","effekter/agentnatet-1.flac":"3a034019cd","effekter/blackjack-1.flac":"32709ee5a1","effekter/cheat-1.flac":"ca40274ba7","effekter/effekter-1.flac":"909708315c","effekter/imposter-1.flac":"f2c1c27639","effekter/poker-1.flac":"5b8072fb16","effekter/radet-1.flac":"207b8e6b26","effekter/vandtia-1.flac":"94a6de9551","rum/dator-eld.webp":"de885d5538","rum/dator-film.webp":"c7d2ff162f","rum/dator-ljus.webp":"e0eb78cbd6","rum/dator-mask.webp":"62061e61b9","rum/liggande-eld.webp":"6b4e747769","rum/liggande-film.webp":"079948449a","rum/liggande-ljus.webp":"0209e162ba","rum/liggande-mask.webp":"e1e77c227a","rum/mobil-eld.webp":"ae0c294295","rum/mobil-film.webp":"2871ecbf20","rum/mobil-ljus.webp":"356ea535e6","rum/mobil-mask.webp":"50e2880db8"};
const mediaUrl = f => new URL('./' + f + '?' + MEDIA[f], location).href;
async function media(f) {
  const c = await caches.open(MEDIA_CACHE), url = mediaUrl(f);
  const hit = await c.match(url);
  if (hit) return hit;
  const r = await fetch(url);
  if (r.status === 200) await c.put(url, r.clone()).catch(() => {}); // fullt på telefonen: spela ändå
  return r;
}
async function pruneMedia() {
  const c = await caches.open(MEDIA_CACHE), keep = new Set(Object.keys(MEDIA).map(mediaUrl));
  for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
}
// no-cache: fråga alltid nätet, så att en ny version aldrig sparar en gammal kopia ur webbläsarens cache.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
  // Effekterna och hemrummet på mobilen i förväg, men de får inte stoppa installationen
  for (const f of ["effekter/effekter-1.flac","rum/liggande-eld.webp","rum/liggande-film.webp","rum/liggande-ljus.webp","rum/liggande-mask.webp","rum/mobil-eld.webp","rum/mobil-film.webp","rum/mobil-ljus.webp","rum/mobil-mask.webp"]) e.waitUntil(media(f).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('spelkvall-') && k !== CACHE).map(k => caches.delete(k)))).then(pruneMedia).then(() => self.clients.claim()));
});
// Visa den sparade versionen direkt (fungerar utan internet) och hämta en ny i bakgrunden till nästa gång.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.endsWith('/version.json')) return; // alltid direkt från nätet
  const file = req.url.split('?')[0].slice(new URL('./', location).href.length);
  if (/^(musik|effekter|rum)[/]/.test(file)) {
    // En okänd fil (från en nyare version) eller en del av en fil (Range) går direkt till nätet
    if (MEDIA[file] && !req.headers.has('range')) e.respondWith(media(file).catch(() => new Response('Offline', { status: 503 })));
    return;
  }
  const page = req.mode === 'navigate', key = page ? './' : req;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = (page ? fetch(key, { cache: 'no-cache' }) : fetch(req)).then(r => { if (r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response('Offline', { status: 503 });
  }));
});
