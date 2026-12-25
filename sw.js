// Lưu app để dùng khi không có mạng. __V__ được thay lúc đóng gói.
const V = '44a16e06', SHELL = 'moloi-shell-' + V, MEDIA = 'moloi-media';
const isMedia = p => /\/(audio|models)\//.test(p) || /\.wasm$/.test(p);
let man; const manifest = async () => man ||= caches.open(SHELL).then(c => c.match('files.json')).then(r => r.json());
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(SHELL), r = await fetch('files.json', { cache: 'no-store' }); const m = await r.clone().json(); await c.put('files.json', r);
  await Promise.all(m.files.filter(f => !f[3]).map(async f => { const q = await fetch(f[0], { cache: 'no-store' }); if (!q.ok) throw new Error(f[0]); await c.put(f[0] === 'index.html' ? './' : f[0], q); }));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('moloi-shell-') && k !== SHELL) await caches.delete(k);
  const m = await manifest(), hs = new Map(m.files.map(f => [new URL(f[0], registration.scope).pathname, f[2]])), c = await caches.open(MEDIA);
  for (const r of await c.keys()) { const p = new URL(r.url).pathname, q = await c.match(r); if (hs.get(p) !== q.headers.get('x-h')) await c.delete(r); }
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  e.respondWith((async () => {
    if (e.request.mode === 'navigate') { const c = await caches.open(SHELL); return (await c.match('./')) || fetch(e.request); }
    if (isMedia(u.pathname)) {
      const c = await caches.open(MEDIA), hit = await c.match(u.pathname); if (hit) return hit;
      const r = await fetch(e.request); if (!r.ok || r.status !== 200) return r;
      const m = await manifest().catch(() => null), f = m?.files.find(f => new URL(f[0], registration.scope).pathname === u.pathname); const b = await r.arrayBuffer();
      if (f && b.byteLength === f[1]) { const H = { 'content-type': r.headers.get('content-type') || 'application/octet-stream', 'x-h': f[2] }; try { await c.put(u.pathname, new Response(b.slice(0), { headers: H })); } catch { } }
      return new Response(b, { headers: { 'content-type': u.pathname.endsWith('.wasm') ? 'application/wasm' : r.headers.get('content-type') || 'application/octet-stream' } });
    }
    const c = await caches.open(SHELL); return (await c.match(u.pathname)) || fetch(e.request);
  })());
});
