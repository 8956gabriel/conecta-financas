/* Service worker: o site abre mesmo sem internet (mostra a última versão vista) */
const CACHE = 'rocio-v5';
const BASE = ['/', '/missas', '/eventos', '/noticias', '/pastorais', '/oracoes', '/contato', '/assets/estilo.css?v=7', '/assets/app.js?v=7', '/icons/icon-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // banco de dados e CDNs vão direto para a internet
  // páginas e arquivos do site: tenta a internet primeiro e guarda uma cópia; sem internet, usa a cópia
  e.respondWith(fetch(req).then((res) => { if (res.ok) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); } return res; })
    .catch(() => caches.match(req).then((r) => r || caches.match('/'))));
});
