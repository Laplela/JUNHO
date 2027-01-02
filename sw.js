// 한 번 받은 파일은 기기에 보관해 두고 다음부터는 바로 꺼내 쓴다. 바뀐 파일만 새로 받는다
const C = 'star-files';
self.addEventListener('install', () => self.skipWaiting()); self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || e.request.headers.has('range')) return; const base = new URL('./', location.href).pathname, p = u.pathname; if (!p.startsWith(base)) return; const f = p.slice(base.length);
  // 보관함이 고장 나도 게임은 열려야 한다: 보관함에서 생긴 오류는 모두 넘기고 인터넷에서 받는다
  const box = async f1 => { try { return await f1(await caches.open(C)); } catch { return null; } }, keep = (k, r) => { if (r.ok && r.status === 200) { const q = r.clone(); e.waitUntil(box(c => c.put(k, q))); } return r; };
  const get = async (q, n = 2) => { for (let i = 0; ; i++) try { const r = await fetch(q.clone()); if (r.status < 500 || i >= n) return r; } catch (x) { if (i >= n) throw x; await new Promise(r => setTimeout(r, 500 * (i + 1))); } };
  // 첫 화면은 늘 새것을 먼저 보고, 인터넷이 느리거나 끊겼으면 보관해 둔 것을 쓴다
  if (!f || f === 'index.html') { e.respondWith((async () => { const key = base + 'index.html', net = get(new Request(u.href, { cache: 'no-cache' })).then(r => keep(key, r)); net.catch(() => {}); if (u.searchParams.has('r')) return net; const old = await box(c => c.match(key)); if (!old) return net; return Promise.race([net.catch(() => old.clone()), new Promise(r => setTimeout(() => r(old), 6000))]); })()); return; }
  if (f === 'files.json' || f === 'sw.js' || u.searchParams.has('fresh')) return;
  if (/^(js|lib|art|moon|props|favicon)/.test(f)) e.respondWith((async () => await box(c => c.match(base + f)) || keep(base + f, await get(e.request)))());
});
