// 1) Recebe a música que a pessoa compartilha para o jogo instalado.
// 2) Põe dois avisos nas respostas do próprio site: sem eles o navegador só deixa a IA usar um núcleo do processador.
// Não guarda páginas: tudo vem sempre da rede.
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.method === 'POST' && u.pathname.endsWith('/receber')) return e.respondWith((async () => {
    let s = 'vazia';
    try {
      const f = (await r.formData()).get('musica'), b = await f.arrayBuffer();
      if (b.byteLength) { const c = await caches.open('goela-recebida'); await c.put('musica', new Response(b, { headers: { 'x-nome': encodeURIComponent(f.name || ''), 'x-tipo': f.type || '' } })); s = 'ok'; }
    } catch {}
    return Response.redirect('./?recebida=' + s, 303);
  })());
  if (r.method !== 'GET' || r.headers.has('range') || (r.cache === 'only-if-cached' && r.mode !== 'same-origin') || u.pathname.endsWith('/microfone.html')) return;
  e.respondWith(fetch(r).then(x => {
    if (x.type === 'opaque' || x.type === 'opaqueredirect' || !x.status) return x;
    const h = new Headers(x.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Cross-Origin-Resource-Policy', 'same-origin');
    return new Response(x.body, { status: x.status, statusText: x.statusText, headers: h });
  }));
});
