// Keeps a copy of the game on the device, so a second visit opens quickly and works without a connection.
// The page and its code are always asked for fresh first; models, textures and libraries come from the copy.
// VERSION is set by build/release.mjs from the contents of assets/ and lib/.
const VERSION = '9ea47a48e6', STORE = 'blackpine-' + VERSION, OWN = /\/(assets|lib|icons|fonts)\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('blackpine-') && k !== STORE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
const keep = (q, r) => { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(STORE).then(s => s.put(q.url.split('?')[0], c)).catch(() => { }); } return r; };
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== location.origin || q.headers.has('range')) return;
  if (OWN.test(u.pathname)) e.respondWith(caches.open(STORE).then(s => s.match(q, { ignoreSearch: true })).then(h => h || fetch(q).then(r => keep(q, r))));
  else e.respondWith(fetch(q, { cache: 'no-cache' }).then(r => keep(q, r)).catch(() => caches.open(STORE).then(s => s.match(q, { ignoreSearch: true })).then(h => h || Response.error())));
});
// The first visit loads most files before this worker starts, so the page sends their names and they are stored here
self.addEventListener('message', e => { if (Array.isArray(e.data?.store)) e.waitUntil(caches.open(STORE).then(async s => { for (const u of e.data.store.slice(0, 300)) { const l = new URL(u, location.href); if (l.origin === location.origin && !await s.match(l.href, { ignoreSearch: true })) await fetch(l.href).then(r => r.ok ? s.put(l.href, r) : 0).catch(() => { }); } })); });
