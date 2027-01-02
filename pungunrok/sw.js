// 자료를 기기에 저장해 인터넷 없이도 실행한다. 파일을 고치면 V 를, 음성을 고치면 VC 도 올린다.
const V = 'pungunrok-10.6.0', VC = 'pungunrok-voice-1';
const F = ['./', 'index.html', 'style.css', 'app.js', 'worker.js', 'manifest.json', 'img/title.webp', 'img/mode.webp', 'img/map.webp', 'img/learn.webp', 'img/btn-teal.webp', 'img/btn-red.webp', 'img/icon-192.png', 'font/title.woff2', 'font/body.woff2', 'font/bold.woff2', 'font/han.woff2', ...['stone', 'white', 'wood', 'capture', 'check', 'select', 'error', 'march', 'unlock', 'win', 'lose', 'theme'].map(n => `audio/${n}.mp3`)];
const G = ['voice/index-2.json', ...['wei', 'shu', 'wu', 'lb', 'lo', 'lj', 'mb', 'mo', 'mj'].map(n => `voice/${n}.mp3`), 'city/atlas.json', 'city/grass.webp', ...['c0', 'wei0', 'wei1', 'shu0', 'shu1', 'wu0', 'wu1'].map(n => `city/${n}.webp`)];
const replied = new Set();
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(x => x.startsWith('pungunrok-') && x !== V && x !== VC); await Promise.all(old.map(x => caches.delete(x))); await self.clients.claim();
  if (!old.length) return;
  // 열려 있는 화면을 새 판으로 바꾼다. 답하는 화면은 스스로 알맞은 때에 바꾸고, 옛 판은 여기서 다시 연다 (수순은 한 수마다 저장되어 있다)
  const list = await self.clients.matchAll({ type: 'window' }); list.forEach(c => c.postMessage('update')); await new Promise(r => setTimeout(r, 1200));
  // 여기서 기다리면 새 화면의 요청이 이 작업이 끝나기를 기다려 서로 멈춘다
  for (const c of list) if (!replied.has(c.id)) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('message', e => {
  if (e.data === 'ok') replied.add(e.source.id);
  if (e.data === 'voice') e.waitUntil(caches.open(VC).then(async c => { for (const u of G) if (!await c.match(u)) try { await c.add(u); } catch { /* 다음에 다시 받는다 */ } }));
});
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
