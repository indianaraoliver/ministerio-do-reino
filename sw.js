/* Service Worker — o app abre sem internet e se atualiza sozinho.
   Correção DEFINITIVA do erro do Safari "Response served by service worker has redirections":
   toda resposta é reconstruída SEM a marca de redirecionamento antes de ser guardada/entregue.
   A cada publicação: subir V (igual ao ?v= do index.html) e CACHE. */
const V = '22';
const CACHE = 'ministerio-v23';
const ESSENCIAL = ['./', './supabase.min.js?v=2.119.2', ...['styles.css','config.js','cloud.js','sync.js','casa.js','app.js'].map(f => './' + f + '?v=' + V)];
const EXTRA = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png'];

// Reconstrói a resposta sem a flag `redirected` (o que causa o erro no Safari)
async function noRedirect(res) {
  if (!res) return res;
  if (!res.redirected && res.type !== 'opaqueredirect') return res;
  const body = await res.arrayBuffer();
  return new Response(body, { status: res.status || 200, statusText: res.statusText || '', headers: res.headers });
}
async function guarda(c, url) {
  const r = await fetch(url, { redirect: 'follow', cache: 'reload' });
  if (!r || r.status !== 200) throw new Error('falhou ' + url);
  await c.put(url, await noRedirect(r));
}

// Só troca de versão se tudo o que é essencial foi baixado; com sinal ruim, a versão anterior continua valendo
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(ESSENCIAL.map(u => guarda(c, u)));
    await Promise.allSettled(EXTRA.map(u => guarda(c, u)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET') return;
  if (new URL(request.url).origin !== self.location.origin) return;   // login e dados da nuvem: nunca passam pelo cache

  // ABERTURA: tenta a rede por 2,5s; sem resposta (ou sem sinal), abre a cópia do aparelho
  if (request.mode === 'navigate') {
    const rede = fetch(request, { redirect: 'follow' }).then(noRedirect).then(async net => {
      if (net && net.status === 200) { const c = await caches.open(CACHE); await c.put('./', net.clone()); }
      return net;
    });
    e.waitUntil(rede.catch(() => {}));
    e.respondWith((async () => {
      const copia = await caches.match('./');
      if (!copia) return rede.catch(() => new Response('<h1>Sem internet</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
      const limite = new Promise(r => setTimeout(() => r(null), 2500));
      const net = await Promise.race([rede.catch(() => null), limite]);
      return net && net.status === 200 ? net : copia;
    })());
    return;
  }

  // ARQUIVOS: entrega a cópia na hora e confere a rede em segundo plano
  const rede = fetch(request).then(noRedirect).then(async net => {
    if (net && net.status === 200) { const c = await caches.open(CACHE); await c.put(request, net.clone()); }
    return net;
  });
  e.waitUntil(rede.catch(() => {}));
  e.respondWith((async () => {
    const copia = await caches.match(request);
    if (copia) return copia;
    try { return await rede; }
    catch (_) { return (await caches.match(request, { ignoreSearch: true })) || Response.error(); }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) { if ('focus' in c) return c.focus(); }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
