// 정적 파일 제공 + 위치/WebRTC 신호 중계. 음성은 이 서버를 지나지 않습니다.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const MAX_PEOPLE = Number(process.env.MAX_PEOPLE) || 12;
const WORLD = { w: 1600, h: 1200 };
const file = name => fs.readFileSync(path.join(__dirname, 'public', name));
const page = file('index.html').toString();
const assets = {
  '/favicon.svg': ['image/svg+xml', file('favicon.svg')],
  '/og.png': ['image/png', file('og.png')],
};

const iceServers = [{ urls: process.env.STUN_URL || 'stun:stun.l.google.com:19302' }];
if (process.env.TURN_URLS) {
  iceServers.push({
    urls: process.env.TURN_URLS.split(',').map(s => s.trim()),
    username: process.env.TURN_USERNAME || '',
    credential: process.env.TURN_CREDENTIAL || '',
  });
}

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/health') return res.writeHead(200).end('ok');
  if (assets[url]) {
    res.writeHead(200, { 'Content-Type': assets[url][0], 'Cache-Control': 'public, max-age=86400' });
    return res.end(assets[url][1]);
  }
  if (url !== '/') return res.writeHead(404).end('Not found');
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
    'Permissions-Policy': 'microphone=(self)',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
  });
  const host = String(req.headers.host || '').replace(/[^a-zA-Z0-9.:-]/g, '');
  const proto = String(req.headers['x-forwarded-proto'] || 'http').startsWith('https') ? 'https' : 'http';
  res.end(page.replaceAll('__ORIGIN__', `${proto}://${host}`));
});

const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 64 * 1024,
  // 다른 사이트의 페이지가 이 서버에 붙지 못하게 함
  verifyClient: ({ origin, req }) => {
    try { return new URL(origin).host === (req.headers['x-forwarded-host'] || req.headers.host); }
    catch { return false; }
  },
});

const rooms = new Map(); // 방 코드 -> Map(id -> 참가자)
const clamp = (v, max) => Math.min(max, Math.max(0, v));
const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const pub = p => ({ id: p.id, name: p.name, color: p.color, x: p.x, y: p.y, muted: p.muted });

wss.on('connection', ws => {
  let me = null, room = null, code = '';
  let budget = 120;
  const refill = setInterval(() => { budget = 120; }, 1000);
  const others = msg => { for (const p of room.values()) if (p !== me) send(p.ws, msg); };

  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});

  ws.on('message', raw => {
    if (--budget < 0) return ws.close(1008, 'rate');
    if (raw.toString() === 'ping') return ws.send('pong'); // 접속 유지
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;

    if (!me) {
      if (m.t !== 'join') return;
      code = String(m.room || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'lobby';
      room = rooms.get(code) || new Map();
      if (room.size >= MAX_PEOPLE) { send(ws, { t: 'full', max: MAX_PEOPLE }); return ws.close(); }
      rooms.set(code, room);
      me = {
        ws, id: crypto.randomBytes(8).toString('hex'),
        name: String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || '손님',
        color: Number.isInteger(m.color) ? clamp(m.color, 5) : 0,
        x: 650 + Math.random() * 300, y: 900 + Math.random() * 130, muted: !!m.muted,
      };
      send(ws, { t: 'welcome', me: pub(me), people: [...room.values()].map(pub), iceServers });
      room.set(me.id, me);
      others({ t: 'enter', p: pub(me) });
      return;
    }
    if (m.t === 'move' && Number.isFinite(m.x) && Number.isFinite(m.y)) {
      me.x = clamp(m.x, WORLD.w); me.y = clamp(m.y, WORLD.h);
      others({ t: 'move', id: me.id, x: Math.round(me.x), y: Math.round(me.y) });
    } else if (m.t === 'mute') {
      me.muted = !!m.muted;
      others({ t: 'mute', id: me.id, muted: me.muted });
    } else if (m.t === 'signal') {
      const to = room.get(m.to); // 같은 방 안에서만 전달
      if (to) send(to.ws, { t: 'signal', from: me.id, data: m.data });
    }
  });

  ws.on('close', () => {
    clearInterval(refill);
    if (!me) return;
    room.delete(me.id);
    others({ t: 'exit', id: me.id });
    if (!room.size && rooms.get(code) === room) rooms.delete(code);
  });
});

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false; ws.ping();
  }
}, 20000);

server.listen(PORT, () => console.log(`http://localhost:${PORT}`));
