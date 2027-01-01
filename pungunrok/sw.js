// 첫 방문에 전부 저장하고 이후에는 저장본부터 쓴다. 판이 바뀌면 V 만 올린다.
const V = 'pungunrok-10.3.0';
const F = ['./', 'index.html', 'style.css', 'app.js', 'worker.js', 'manifest.json', 'img/title.webp', 'img/mode.webp', 'img/map.webp', 'img/learn.webp', 'img/btn-teal.webp', 'img/btn-red.webp', 'img/icon-192.png', 'font/title.woff2', 'font/body.woff2', 'font/bold.woff2', 'font/han.woff2', ...['stone', 'white', 'wood', 'capture', 'check', 'select', 'error', 'march', 'unlock', 'win', 'lose', 'theme'].map(n => `audio/${n}.mp3`)];
const G = ['voice/index.json', 'voice/wei.mp3', 'voice/shu.mp3', 'voice/wu.mp3', 'voice/lb.mp3', 'voice/lo.mp3', 'voice/lj.mp3']; // 음성은 받는 대로 저장한다
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' }))).then(() => Promise.allSettled(G.map(u => c.add(u))))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pungunrok-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
