// 한 번 받은 파일은 기기에 보관해 두고 다음부터는 바로 꺼내 쓴다. 바뀐 파일만 새로 받는다
const C = 'star-files';
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return; const base = new URL('./', location.href).pathname, p = u.pathname; if (!p.startsWith(base)) return; const f = p.slice(base.length);
  // 첫 화면은 늘 새것을 먼저 보고, 인터넷이 느리거나 끊겼으면 보관해 둔 것을 쓴다
  if (!f || f === 'index.html') { e.respondWith((async () => { const c = await caches.open(C), key = base + 'index.html'; const net = fetch(new Request(u.href, { cache: 'no-cache' })).then(r => { if (r.ok) c.put(key, r.clone()); return r; }); const old = await c.match(key); if (!old) return net; return Promise.race([net.catch(() => old.clone()), new Promise(r => setTimeout(() => r(old), 3500))]); })()); return; }
  if (f === 'files.json' || f === 'sw.js' || u.searchParams.has('fresh')) return;
  if (/^(js|lib|art|moon|props|favicon)/.test(f)) e.respondWith((async () => { const c = await caches.open(C), key = base + f, r = await c.match(key); if (r) return r; const n = await fetch(e.request); if (n.ok && n.status === 200) c.put(key, n.clone()); return n; })());
});
