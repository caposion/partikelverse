// Partikelverse ohne Internet: mit Netz immer die neuesten Dateien, ohne Netz die zuletzt geladenen
const CACHE = 'partikelverse-dateien';
const offlinePages = new Set(); // Seiten, die schon ohne Netz gestartet sind, fragen es gar nicht erst

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const store = async (url, res) => { if (res && res.ok && res.type === 'basic') (await caches.open(CACHE)).put(url, res); };
const kept = async url => (await caches.open(CACHE)).match(url, { ignoreSearch: true });

// no-cache: fragt immer nach, ob es eine neuere Datei gibt. Sonst mischen sich nach einem Upload alte und neue
const fresh = (url, ms) => Promise.race([
  fetch(url, { cache: 'no-cache', credentials: 'same-origin' }),
  ...(ms ? [new Promise((_, no) => setTimeout(() => no(new Error('zu langsam')), ms))] : [])
]);

async function answer(e) {
  const url = e.request.url.split('#')[0], page = e.request.mode === 'navigate';
  if (!page && offlinePages.has(e.clientId)) { const hit = await kept(url); if (hit) return hit; }
  try {
    const res = await fresh(url, page ? 5000 : 0);
    if (res.ok) e.waitUntil(store(url.split('?')[0], res.clone()));
    return res;
  } catch (err) {
    const hit = await kept(url) || (page ? await kept(new URL('./', self.registration.scope).href) : null);
    if (!hit) throw err;
    if (page && e.resultingClientId) offlinePages.add(e.resultingClientId);
    return hit;
  }
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(answer(e));
});

// Das Spiel meldet nach dem Start alle benutzten Dateien; was noch fehlt, wird hier geholt
self.addEventListener('message', e => {
  if (e.data?.type !== 'behalten') return;
  e.waitUntil((async () => {
    const ours = list => (list || []).filter(u => u.startsWith(self.registration.scope)), urls = ours(e.data.urls);
    await Promise.all([...urls, ...ours(e.data.dazu)].map(async u => { if (!await kept(u)) { try { await store(u, await fresh(u)); } catch (err) { /* gerade kein Netz */ } } }));
    const have = await Promise.all(urls.map(kept));
    e.source?.postMessage({ type: 'behalten', ok: have.every(Boolean), fehlt: urls.filter((u, i) => !have[i]) });
  })());
});
