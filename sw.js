// Service worker: guarda o app no aparelho para abrir offline. Aumente VERSION a cada publicação.
const VERSION = 'financas-v6';
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './css/app.css',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png',
  './js/app.js', './js/format.js', './js/config-default.js', './js/rules-default.js', './js/parsers.js', './js/categorize.js',
  './js/reconcile.js', './js/analytics.js', './js/goals.js', './js/invest.js', './js/charts.js', './js/db.js', './js/ui.js', './js/derive.js',
  './js/pages/inicio.js', './js/pages/lancamentos.js', './js/pages/add.js', './js/pages/analises.js', './js/pages/metas.js',
  './js/pages/investir.js', './js/pages/ajustes.js', './js/pages/revisao.js', './js/pages/guia.js',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// cache primeiro; atualiza em segundo plano quando há rede
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => {
    const rede = fetch(e.request).then((r) => { if (r.ok) caches.open(VERSION).then((c) => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || rede;
  }));
});
