/* Service worker: guarda a aplicação em cache para funcionar sem rede.
   O domínio lspinhia.github.io é partilhado com outras aplicações: só se mexe nas caches «registo-altas-…». */
const CACHE = 'registo-altas-v1.9.2-4d8b0f1880';
const FICHEIROS = [
  './', 'index.html', 'tema.js', 'app.css', 'app.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png',
  'lib/xlsx.full.min.js', 'lib/jspdf.umd.min.js', 'lib/jspdf.plugin.autotable.min.js',
  'firebase-config.js', 'lib/firebase-bundle.js',
];
self.addEventListener('install', e => {
  // cache: 'reload' evita copiar ficheiros antigos da cache HTTP do navegador.
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FICHEIROS.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('registo-altas-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const guardar = resp => { if (resp.ok) { const c = resp.clone(); caches.open(CACHE).then(k => k.put(e.request, c)); } return resp; };
  // Página e configuração: rede primeiro (para receber atualizações), cache se não houver rede.
  if (e.request.mode === 'navigate' || url.pathname.endsWith('firebase-config.js')) {
    e.respondWith(fetch(e.request).then(guardar).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
    return;
  }
  // Restantes ficheiros: cache primeiro.
  e.respondWith(caches.match(e.request, { ignoreSearch: true })
    .then(r => r || fetch(e.request).then(guardar))
    .catch(() => new Response('Sem ligação à rede para abrir este ficheiro.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })));
});
// Toque numa notificação de alterações: mostra a app aberta (ou abre-a) no dia alterado.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const dia = e.notification.data && e.notification.data.dia;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(lista => {
    // Só janelas desta aplicação (o domínio lspinhia.github.io é partilhado com outras aplicações).
    const c = lista.find(x => x.url.startsWith(self.registration.scope));
    if (c) { c.postMessage({ tipo: 'abrir-dia', dia }); return c.focus(); }
    return self.clients.openWindow(dia ? `./?dia=${dia}` : './');
  }));
});
