/* Kalendarz PC: service worker. Aplikacja otwiera się bez internetu; dane i tak trzyma localStorage z kolejką zmian. */
const V = 'pc-2026-12-05b';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icons/favicon.svg', 'icons/favicon-32.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const CDN = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdnjs\.cloudflare\.com)\//;

self.addEventListener('install', e => {
  // każdy plik osobno: brak jednego (np. ikony) nie blokuje instalacji
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// strona: najpierw sieć (zawsze najnowsza wersja), bez sieci po 4 s albo od razu: kopia z cache
async function page(req){
  const c = await caches.open(V);
  try{
    const res = await Promise.race([fetch(req), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))]);
    if (res && res.ok) c.put('index.html', res.clone());
    return res;
  }catch(err){
    return (await c.match('index.html')) || (await c.match('./')) || Response.error();
  }
}
// ikony, czcionki, Chart.js: z cache, w tle odświeżane
async function asset(req){
  const c = await caches.open(V), hit = await c.match(req);
  const net = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return; // zapis do arkusza (POST) zawsze przez sieć
  const u = new URL(req.url);
  if (req.mode === 'navigate' && u.origin === location.origin) return e.respondWith(page(req));
  if (u.origin === location.origin || CDN.test(req.url)) return e.respondWith(asset(req));
  // reszta (Apps Script) bez cache
});
