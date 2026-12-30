import * as T from 'three';
import { World, TIMES } from './world.js';
import { MAPS } from './maps.js';
import { Avatar, PEOPLE, EMOTES, turn } from './avatar.js';
import { RoomBus } from './bus.js';
import { Voice, HEAR } from './voice.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const store = { get: k => { try { return JSON.parse(localStorage.getItem('madang') || '{}')[k]; } catch { return undefined; } }, set: (k, v) => { try { const o = JSON.parse(localStorage.getItem('madang') || '{}'); o[k] = v; localStorage.setItem('madang', JSON.stringify(o)); } catch {} } };

/* ---------- 상태 ---------- */
const ROOM_W = 11, ROOM_D = 9, WALK = 1.0, RUN = 2.1;            // 공용 공간 크기(m)와 속도
const SEAT_UV = [[.3, .3], [.43, .22], [.57, .22], [.7, .3], [.28, .6], [.72, .6]]; // 앉은 자리끼리의 거리 계산용
const world = (() => { try { return new World($('c')); } catch (e) { $('go').disabled = $('goQuiet').disabled = true; $('err').textContent = '이 브라우저에서는 3D 화면을 열 수 없어요. 크롬이나 사파리에서 다시 열어 주세요.'; throw e; } })(), sound = new Sound();
const people = new Map(), blocked = new Set(), log = [];
let me = null, bus = null, inside = false, ice = [], retry = 0, dm = null, mapId = 'cafe', loadingMap = false, tv = true, board = ['', 0], screens = {}, meters = 0;
const voice = new Voice((id, d) => tell({ t: 'signal', to: id, data: d }));
const tell = o => { if (bus?.readyState === 1) bus.send(JSON.stringify(o)); };
const room = (() => { let r = (new URLSearchParams(location.search).get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24); if (!r) { r = [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); history.replaceState(null, '', '?room=' + r); } return r; })();

/* ---------- 맵마다 할 수 있는 일 ---------- */
const PROPS = { cup: 0xf6efe4, can: 0xd8443c, noodle: 0xf3e6c8, mallow: 0xffffff };
const ACTS = {
  cafe: [['cup', '커피 마시기']], park: [['can', '음료 마시기'], ['gaze', '강 바라보기']], class: [['board', '칠판에 쓰기'], ['bell', '종 울리기']],
  office: [['can', '음료 뽑기'], ['cup', '커피 마시기']], home: [['tv', 'TV 끄기'], ['cup', '차 마시기']], store: [['can', '음료 사기'], ['noodle', '컵라면 먹기']],
  roof: [['gaze', '야경 보기'], ['can', '음료 마시기']], beach: [['gaze', '바다 보기'], ['can', '음료 마시기']], camp: [['mallow', '마시멜로 굽기'], ['cup', '커피 마시기']], subway: [['hang', '손잡이 잡기']],
};
const REACH = new Set(['hang']);
function makeProp(k) {
  if (!(k in PROPS)) return null;
  const g = new T.Group(), mat = c => new T.MeshStandardMaterial({ color: c, roughness: .55 });
  if (k === 'mallow') { const s = new T.Mesh(new T.CylinderGeometry(.004, .005, .62), mat(0x7a5233)); s.position.y = .25; const m = new T.Mesh(new T.CylinderGeometry(.018, .018, .035, 12), mat(0xffffff)); m.position.y = .56; g.add(s, m); }
  else { const [r1, r2, h] = k === 'noodle' ? [.05, .038, .1] : k === 'can' ? [.031, .031, .115] : [.036, .027, .1]; const b = new T.Mesh(new T.CylinderGeometry(r1, r2, h, 20), mat(PROPS[k])); g.add(b); if (k === 'cup') { const l = new T.Mesh(new T.CylinderGeometry(.037, .037, .008, 20), mat(0x5a3a2a)); l.position.y = h / 2; g.add(l); } if (k === 'noodle') { const l = new T.Mesh(new T.CylinderGeometry(.046, .046, .004, 20), mat(0xe9b44c)); l.position.y = h / 2; g.add(l); } }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.position.set(.085, .035, .02); g.rotation.set(Math.PI / 2, 0, k === 'mallow' ? -Math.PI / 2 : 0); return g;
}

/* ---------- 사람 ---------- */
const blobTex = (() => { const c = el('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(0,0,0,.62)'); r.addColorStop(.5, 'rgba(0,0,0,.25)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
function spawn(p, mine) {
  const o = { ...p, ru: p.u, rv: p.v, path: [[performance.now(), p.u, p.v]], off: new T.Vector3(), yaw: 0, sit: 0, speed: 0, talk: 0, spoke: 0, chatUntil: 0, emoteUntil: 0, moodUntil: 0, sipUntil: 0, style: 'talk1' };
  dress(o); const t = o.tag = el('div', 'tag' + (mine ? ' me' : '')); o.bEl = el('div', 'b'); o.eEl = el('div', 'e'); o.nEl = el('div', 'n'); o.bEl.hidden = o.eEl.hidden = true; t.append(o.eEl, o.bEl, o.nEl); $('tags').append(t); nameTag(o); return o;
}
function dress(o) {
  o.body?.dispose(); o.blob?.removeFromParent(); const a = o.body = new Avatar(o.av); world.scene.add(a.root);
  o.blob = new T.Mesh(new T.PlaneGeometry(.95, .7), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); o.blob.rotation.x = -Math.PI / 2; o.blob.renderOrder = -4; o.blob.visible = false; world.scene.add(o.blob);
  a.ready.then(() => { if (o.body === a) { world.r.compileAsync?.(a.root, world.cam, world.scene).catch(() => {}); o.placed = false; a.hold(makeProp(o.prop)); } }).catch(() => toast('인물을 불러오지 못했어요. 새로고침해 주세요.'));
}
function nameTag(o) { o.nEl.textContent = o.name + (o === me ? ' (나)' : ''); o.nEl.className = 'n' + (o.muted ? ' mute' : '') + (o.talk > .15 ? ' on' : ''); }
function remove(id) { const o = people.get(id); if (!o) return; voice.forget(id); o.body.dispose(); o.blob.removeFromParent(); o.tag.remove(); people.delete(id); if (dm === id) setDm(null); }
const mpos = o => { const [u, v] = o.seat >= 0 ? SEAT_UV[o.seat] : [o.ru, o.rv]; return [u * ROOM_W, v * ROOM_D]; };
const dist = (a, b) => { const p = mpos(a), q = mpos(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
const all = () => me ? [me, ...people.values()] : [];

/* ---------- 입장 ---------- */
const pick = (name, v, src, label, on) => { const l = el('label', 'pick'), i = el('input'), im = el('img'); i.type = 'radio'; i.name = name; i.value = v; i.checked = on; i.setAttribute('aria-label', label); im.src = src; im.alt = ''; im.loading = 'lazy'; l.append(i, im); if (name === 'map') l.append(el('span', '', label)); return l; };
const av0 = store.get('av') || PEOPLE[Math.random() * PEOPLE.length | 0][0]; mapId = MAPS.some(m => m.id === store.get('map')) ? store.get('map') : 'cafe';
PEOPLE.forEach(([k, n]) => $('avs').append(pick('av', k, `char/${k}.webp`, n, k === av0)));
MAPS.forEach(m => $('maps0').append(pick('map', m.id, `map/${m.id}_s.webp`, m.name, m.id === mapId)));
$('name').value = store.get('name') || '';
$('maps0').onchange = e => goMap(e.target.value);
$('join').onsubmit = async e => {
  e.preventDefault(); const quiet = e.submitter?.value === 'quiet', f = $('join').elements;
  $('err').textContent = ''; $('go').disabled = $('goQuiet').disabled = true;
  const p = { name: $('name').value.trim(), av: f.av.value }; store.set('name', p.name); store.set('av', p.av);
  sound.start(voice.wake()); sound.volume(store.get('vol') ?? .5); sound.play(mapId);
  if (!quiet && !await voice.openMic()) micHelp = true;
  inside = true; connect(p);
};
function connect(p) {
  const b = bus = window.roomBus = new RoomBus(room);
  b.onair = (id, d) => { if (!blocked.has(id)) voice.hearAir(id, d); };
  b.onopen = () => b.send(JSON.stringify({ t: 'join', ...p, muted: !voice.mic || voice.muted }));
  b.onmessage = ev => { const m = JSON.parse(ev.data); if (m.t === 'full') leave(`방이 가득 찼어요. 최대 ${m.max}명까지 들어올 수 있어요.`); else handle(m); };
  b.onclose = () => {
    if (!inside || b !== bus) return;
    voice.closeAll(); [...people.keys()].forEach(remove); $('near').textContent = '연결이 끊겼어요. 다시 연결하는 중…';
    if (!me && ++retry > 2) return leave('연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');
    setTimeout(() => inside && b === bus && connect(me ? { name: me.name, av: me.av } : p), Math.min(8000, 1000 * 2 ** retry++));
  };
}
function handle(m) {
  if (m.t === 'welcome') {
    const old = me; retry = 0; ice = m.iceServers;
    if (old) { old.id = m.me.id; old.seat = -1; push(); } else { me = spawn(m.me, true); me.muted = !voice.mic || voice.muted; }
    if (!old) { let best = null, far = -1; for (const v of [.62, .45, .78, .3]) for (const u of [.5, .3, .7, .12, .88]) { const d = Math.min(2, ...m.people.map(p => { const [a, b] = p.seat >= 0 ? SEAT_UV[p.seat] : [p.u, p.v]; return Math.hypot((a - u) * ROOM_W, (b - v) * ROOM_D); })); if (d > far + .01) { far = d; best = [u, v]; } } [me.u, me.v] = best; push(); }
    m.people.forEach(p => { people.set(p.id, spawn(p)); chalk(p); });
    $('join').hidden = true; document.querySelectorAll('.in').forEach(x => { x.hidden = false; }); if (!old) { drawActs(); toast('바닥을 누르면 걸어가요. 끌면 둘러보고, 두 손가락으로 확대해요.', 5); } syncMic(); setDm(null); if (micHelp) { micHelp = false; soundSheet(); }
  } else if (m.t === 'enter') { people.set(m.p.id, spawn(m.p)); chalk(m.p); note(`${m.p.name} 님이 들어왔어요.`); }
  else if (m.t === 'exit') { const o = people.get(m.id); if (o) note(`${o.name} 님이 나갔어요.`); remove(m.id); }
  else if (m.t === 'state') {
    const o = people.get(m.p.id); if (!o) return; const prop = o.prop, av = o.av;
    const { u, v, ts, ...rest } = m.p; Object.assign(o, rest); trail(o, m.p); if (av !== o.av) dress(o); else if (prop !== o.prop) o.body.hold(makeProp(o.prop)); nameTag(o); chalk(m.p);
    if (me.seat >= 0 && o.seat === me.seat && o.id < me.id) { me.seat = -1; push(); drawActs(); toast('다른 분이 먼저 앉은 자리예요.'); }
  } else if (m.t === 'chat') { const o = people.get(m.from); if (o && !blocked.has(o.id)) speak(o, m.text, m.dm); }
  else if (m.t === 'act') { const o = people.get(m.from); if (o && !blocked.has(o.id)) act(o, m.k); }
  else if (m.t === 'signal') { if (people.has(m.from) && !blocked.has(m.from)) voice.signal(m.from, m.data, me.id, ice); }
}
let pushT = 0, dirty = false;
function push() { dirty = true; }
// 위치를 계산한 바로 그 순간의 시각. 움직이는 동안은 화면을 그린 시각을 쓴다
const stamp = () => me.walking && performance.now() - me.at < 100 ? me.at : performance.now();
// 보낸 시각을 기준으로 발자취를 쌓는다. 인터넷 도착이 들쭉날쭉해도 걸음은 고르게 보인다
function trail(o, p) {
  const now = performance.now(), q = o.path, last = q[q.length - 1]; if (p.ts && p.ts <= o.sent) return; // 반복이거나 더 옛날 소식
  let t = now; if (p.ts) { o.lag = Math.min((o.lag ?? 1e15) + .5, now - p.ts); t = p.ts + o.lag; const late = now - t; o.jit = Math.max(late, (o.jit ?? 60) * .97); } o.sent = p.ts;
  o.u = p.u; o.v = p.v; q.push([Math.max(last[0] + 1, t), p.u, p.v]); if (q.length > 40) q.shift();
}
voice.onmove = (id, m) => { const o = people.get(id), f = x => typeof x === 'number' && x >= 0 && x <= 1; if (o && f(m.u) && f(m.v) && m.ts > 0) { o.direct = performance.now(); trail(o, m); } };
let mu = 0, mv0 = 0, still = 0;
setInterval(() => { if (!me) return; if (me.u !== mu || me.v !== mv0) { mu = me.u; mv0 = me.v; still = 0; } else if (++still > 6) return; voice.move({ u: +mu.toFixed(4), v: +mv0.toFixed(4), ts: stamp() }); }, 40); // 멈춘 뒤에도 몇 번 더 보내 마지막 자리를 확실히 알린다
setInterval(() => { if (!me || !dirty || performance.now() - pushT < 100) return; pushT = performance.now(); dirty = false; const { name, av, u, v, seat, muted, prop, run } = me; tell({ t: 'state', p: { name, av, u: +u.toFixed(4), v: +v.toFixed(4), seat, muted, prop, run, board: me.board, ts: stamp() } }); }, 60);
function leave(msg = '') {
  inside = false; const b = bus; bus = null; if (b) { b.onclose = null; b.close(); } voice.stop(); [...people.keys()].forEach(remove);
  if (me) { me.body.dispose(); me.blob.removeFromParent(); me.tag.remove(); me = null; } retry = 0; goal = null; keys.clear(); log.length = 0;
  document.querySelectorAll('.in').forEach(x => { x.hidden = true; }); closeSheet(); $('join').hidden = false; $('go').disabled = $('goQuiet').disabled = false; $('err').textContent = msg;
}
addEventListener('pagehide', () => { if (bus?.readyState === 1) bus.close(); });

/* ---------- 맵 ---------- */
async function goMap(id) {
  if (loadingMap && id === mapId) return; mapId = id; loadingMap = true; store.set('map', id); $('fade').classList.add('on');
  await new Promise(r => setTimeout(r, 260));
  try {
    if (!await world.load(id)) return;
    screens = {};
    if (id === 'class') { screens.board = world.screen([[850, 200], [1356, 192], [1356, 355], [850, 352]], 1024, 340); drawBoard(); }
    if (id === 'home') screens.tv = world.screen([[1346, 217], [1537, 200], [1537, 424], [1346, 384]], 512, 320);
    if (id === 'subway') screens.led = world.screen([[985, 233], [1130, 233], [1130, 254], [985, 254]], 512, 74);
    all().forEach(o => { o.placed = false; o.off.set(0, 0, 0); o.flo = null; }); goal = null; free = false; focus = performance.now() / 1000 + 2; $('mapName').textContent = world.map.name; sound.play(id); drawActs(); setParts(id);
  } catch { toast('배경을 불러오지 못했어요. 다시 골라 주세요.'); } finally { if (id === mapId) { loadingMap = false; $('fade').classList.remove('on'); } }
}
function chalk(p) { if (p.board && p.board[1] > board[1]) { board = p.board; drawBoard(); } }
function drawBoard() { const s = screens.board; if (!s) return; const g = s.ctx; g.clearRect(0, 0, 1024, 340); g.fillStyle = 'rgba(247,250,240,.9)'; let z = 104; const F = () => { g.font = `600 ${z}px "Gaegu","Nanum Pen Script","Apple SD Gothic Neo","Noto Sans KR",sans-serif`; }; F(); while (g.measureText(board[0]).width > 930 && z > 34) { z -= 4; F(); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(board[0], 512, 170); s.touch(); }
const STOPS = ['한강', '벚꽃공원', '시청앞', '바다역', '은하수']; let ledT = 0, stop = 0;
function drawScreens(t, dt) {
  if (screens.tv) { const { ctx: g, touch, mesh } = screens.tv; mesh.visible = tv; if (tv) { const a = g.createLinearGradient(0, 0, 0, 320), h = (t * 6) % 360; a.addColorStop(0, `hsl(${h},55%,42%)`); a.addColorStop(1, `hsl(${h + 50},65%,68%)`); g.fillStyle = a; g.fillRect(0, 0, 512, 320); g.fillStyle = 'rgba(255,250,230,.92)'; g.beginPath(); g.arc(390, 95 + Math.sin(t * .2) * 25, 34, 0, 7); g.fill(); for (let l = 0; l < 4; l++) { g.fillStyle = `hsla(${h + 200},35%,${34 - l * 7}%,.92)`; g.beginPath(); g.moveTo(0, 320); for (let x = 0; x <= 512; x += 16) g.lineTo(x, 175 + l * 34 + Math.sin(x * .013 + t * (.12 + l * .1) + l * 2) * 24 + Math.sin(x * .031 + l) * 8); g.lineTo(512, 320); g.fill(); } g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(16, 16, 112, 38); g.fillStyle = '#fff'; g.font = '600 24px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(new Date().toTimeString().slice(0, 5), 36, 36); touch(); } }
  if (screens.led) { ledT -= dt; if (ledT < 0) { ledT = 34; stop = (stop + 1) % STOPS.length; if (inside) sound.arrive(); } const { ctx: g, touch } = screens.led; g.fillStyle = '#0d0f12'; g.fillRect(0, 0, 512, 74); g.fillStyle = '#ffb02e'; g.font = '600 44px system-ui'; g.textBaseline = 'middle'; g.textAlign = 'left'; const s = `이번 역은 ${STOPS[stop]} 입니다   다음 역 ${STOPS[(stop + 1) % STOPS.length]}`; g.fillText(s, 512 - (t * 90) % (g.measureText(s).width + 512), 39); touch(); }
}
// 꽃잎, 불티, 반딧불
let parts = null;
function setParts(id) {
  if (parts) { parts.p.removeFromParent(); parts.p.geometry.dispose(); parts.p.material.dispose(); parts = null; }
  const k = { park: ['petal', 46, 0xffc0d4, .05], store: ['petal', 30, 0xffc0d4, .05], roof: ['petal', 34, 0xffd0de, .05], camp: ['ember', 40, 0xffa040, .035], cafe: ['dust', 40, 0xfff0d0, .018], class: ['dust', 40, 0xfff0d0, .02], home: ['dust', 20, 0xffe6c0, .015] }[id]; if (!k) return;
  const g = new T.BufferGeometry(), a = new Float32Array(k[1] * 3), s = [...Array(k[1])].map(() => [Math.random(), Math.random(), Math.random(), Math.random()]); g.setAttribute('position', new T.BufferAttribute(a, 3));
  const p = new T.Points(g, new T.PointsMaterial({ color: k[2], size: k[3], map: blobTex2, transparent: true, depthWrite: false, opacity: k[0] === 'dust' ? .4 : .9, blending: k[0] === 'petal' ? T.NormalBlending : T.AdditiveBlending })); p.frustumCulled = false; p.renderOrder = 25; world.scene.add(p);
  parts = { p, a, s, k: k[0], o: k[0] === 'ember' ? world.at(838, 560, .62 * 380) : world.center.clone() };
}
const blobTex2 = (() => { const c = el('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(16, 16, 13, 9, .6, 0, 7); g.fill(); return new T.CanvasTexture(c); })();
function moveParts(t) { if (!parts) return; const { a, s, k, o } = parts; s.forEach((r, i) => { const j = i * 3; if (k === 'ember') { const u = (t * (.25 + r[0] * .3) + r[1]) % 1; a[j] = o.x + (r[2] - .5) * .5 + Math.sin(t * 2 + r[3] * 9) * .12 * u; a[j + 1] = o.y + u * 1.9; a[j + 2] = o.z + (r[3] - .5) * .4; } else if (k === 'petal') { const u = (t * (.05 + r[0] * .05) + r[1]) % 1; a[j] = o.x + (r[2] - .5) * 9 + Math.sin(t + r[3] * 9) * .4 - u * 1.5; a[j + 1] = 3.4 * (1 - u); a[j + 2] = o.z + (r[3] - .5) * 5; } else { a[j] = o.x + (r[0] - .5) * 7 + Math.sin(t * .2 + r[1] * 9) * .5; a[j + 1] = .4 + r[2] * 2 + Math.sin(t * .3 + r[3] * 9) * .2; a[j + 2] = o.z + (r[3] - .5) * 4; } }); parts.p.geometry.attributes.position.needsUpdate = true; }

/* ---------- 행동 ---------- */
function act(o, k) {
  const now = performance.now() / 1000;
  if (EMOTES[k]) { o.emote = k; o.emoteUntil = now + EMOTES[k][3]; o.eEl.textContent = EMOTES[k][2]; o.eEl.hidden = false; o.eUntil = now + Math.min(4, EMOTES[k][3]); o.sized = 0; }
  else if (k === 'sip') o.sipUntil = now + 11; else if (k === 'gaze') o.gazeUntil = now + 9; else if (k === 'hang') o.hang = !o.hang;
}
function doAct(k) {
  if (!me) return;
  if (EMOTES[k] || REACH.has(k) || k === 'gaze') { act(me, k); tell({ t: 'act', k }); if (k === 'gaze') { free = false; world.want.zoom = 1; } }
  else if (k in PROPS) { me.prop = me.prop === k ? '' : k; me.body.hold(makeProp(me.prop)); push(); if (me.prop && k !== 'mallow') { act(me, 'sip'); tell({ t: 'act', k: 'sip' }); } }
  else if (k === 'tv') tv = !tv; else if (k === 'bell') sound.bell();
  else if (k === 'board') { sheet('칠판에 쓰기', b => { const f = el('form', 'seg'), i = el('input'), s = el('button', 'on', '쓰기'); i.maxLength = 40; i.value = board[0]; i.id = 'chalkText'; i.style.cssText = 'flex:1;height:46px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.08);padding:0 14px;font-size:16px'; i.setAttribute('aria-label', '칠판 글'); f.append(i, s); f.onsubmit = e => { e.preventDefault(); board = me.board = [i.value.trim(), Date.now()]; drawBoard(); push(); closeSheet(); }; b.append(f, el('p', '', '40자까지. 교실 배경인 사람 모두에게 보여요.')); setTimeout(() => i.focus(), 50); }); }
  drawActs();
}
function sitToggle() {
  if (!me) return; if (me.seat >= 0) { me.seat = -1; push(); return drawActs(); }
  const used = new Set([...people.values()].map(o => o.seat)), p = me.body.root.position; let best = -1, bd = 1e9;
  for (let i = 0; i < 6; i++) if (!used.has(i)) { const s = world.seat(i).pos, d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; best = i; } }
  if (best < 0) return toast('빈자리가 없어요.'); me.seat = best; goal = null; free = false; focus = performance.now() / 1000 + 2; me.hang = false; push(); drawActs();
}
function drawActs() {
  const b = $('acts'); b.replaceChildren(); if (!me) return; const add = (t, f, on) => { const x = el('button', on ? 'on' : '', t); x.type = 'button'; x.onclick = f; b.append(x); };
  add(me.seat >= 0 ? '일어서기' : '앉기', sitToggle, me.seat >= 0); add('인사', () => doAct('wave')); add('감정 표현', emoteSheet);
  for (const [k, n] of ACTS[mapId] || []) add(k === 'tv' ? (tv ? 'TV 끄기' : 'TV 켜기') : k in PROPS && me.prop === k ? '내려놓기' : k === 'hang' && me.hang ? '손잡이 놓기' : n, () => doAct(k), k in PROPS && me.prop === k || k === 'hang' && me.hang);
  add('대화 기록', logSheet);
}

/* ---------- 대화 ---------- */
const MOOD = [[/ㅋ{2,}|ㅎ{2,}|하하|웃/, 'laugh'], [/ㅠ|ㅜ|슬프|속상/, 'sad'], [/헐|대박|진짜\?|!\?|\?!|놀/, 'surprise'], [/화나|짜증/, 'angry'], [/음+\.|글쎄|고민/, 'think'], [/♥|❤|사랑|좋아/, 'heart']];
function speak(o, text, priv) {
  text = String(text).trim(); if (!text) return; const now = performance.now() / 1000, sec = Math.min(12, 3.5 + text.length * .13);
  o.bEl.textContent = text; o.bEl.hidden = false; o.bEl.className = 'b' + (priv ? ' dm' : ''); o.bUntil = now + sec; o.sized = 0; o.spoke = now;
  if (/[\p{L}\p{N}]/u.test(text)) o.chatUntil = now + Math.min(6, .7 + text.length * .11);
  o.style = 'talk' + (1 + Math.random() * 3 | 0); o.mood = MOOD.find(([r]) => r.test(text))?.[1] || null; o.moodUntil = now + 5;
  log.push({ at: new Date(), name: o === me ? `${o.name} (나)` : o.name, id: o.id, text, dm: priv ? (o === me ? people.get(dm)?.name : '나') : null }); if (log.length > 300) log.shift(); refreshLog?.();
}
const note = t => { log.push({ at: new Date(), name: '', text: t }); refreshLog?.(); };
$('say').onsubmit = e => { e.preventDefault(); const t = $('msg').value.trim(); if (!t || !me) return; speak(me, t, !!dm); tell({ t: 'chat', text: t, to: dm }); $('msg').value = ''; };
function setDm(id) { dm = id && people.has(id) ? id : null; $('to').textContent = dm ? '1:1 ' + people.get(dm).name : '전체'; $('to').className = dm ? 'dm' : ''; $('msg').placeholder = dm ? `${people.get(dm).name} 님에게만` : '메시지'; }
$('to').onclick = () => { if (dm) return setDm(null); if (!people.size) return toast('아직 혼자예요. 초대 링크를 보내 보세요.'); peopleSheet(); };
function syncMic() { const m = $('mic'), on = voice.mic && !voice.muted; m.className = voice.mic ? (on ? '' : 'off') : 'none'; m.setAttribute('aria-label', on ? '마이크 켜짐. 누르면 꺼져요' : '마이크 꺼짐. 누르면 켜져요'); m.innerHTML = `<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>${on ? '' : '<path d="M4 4l16 16"/>'}</svg>`; if (me && me.muted !== !on) { me.muted = !on; nameTag(me); push(); } }
voice.onmic = syncMic; voice.onair = b => { if (bus?.readyState === 1) bus.air(b); };
let micHelp = false; const links = new Map();
// 카카오톡, 네이버, 인스타그램 같은 앱 안의 브라우저는 마이크를 막는 일이 많다
const inApp = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|\bLine\//i.test(navigator.userAgent), ios = /iPhone|iPad/.test(navigator.userAgent);
function outside() { const u = location.href; if (/KAKAOTALK/i.test(navigator.userAgent)) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u); else if (/Android/.test(navigator.userAgent)) location.href = `intent://${u.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`; else navigator.clipboard?.writeText(u).then(() => toast('주소를 복사했어요. 사파리에 붙여 넣어 열어 주세요.', 5)); }
if (inApp) { const d = el('p', 'app', '지금은 앱 안에서 열려 있어 마이크가 안 될 수 있어요. '), b = el('button', '', ios ? '사파리로 열기' : '크롬으로 열기'); b.type = 'button'; b.onclick = outside; d.append(b); $('go').before(d); }
const WHY = { NotAllowedError: ios ? '마이크가 허용되지 않았어요. 주소창의 메뉴에서 웹사이트 설정, 마이크, 허용을 차례로 누른 뒤 새로고침해 주세요.' : '마이크가 허용되지 않았어요. 주소창 왼쪽 아이콘에서 권한, 마이크, 허용을 차례로 누른 뒤 새로고침해 주세요.', NotFoundError: '이 기기에서 마이크를 찾지 못했어요.', NotReadableError: '다른 앱이나 통화가 마이크를 쓰고 있어요. 끝낸 뒤 다시 켜 주세요.', none: '이 브라우저는 마이크를 지원하지 않아요. 크롬이나 사파리로 열어 주세요.' };
function soundSheet() { sheet('소리 점검', b => {
  const row = (n, ...x) => { const r = el('div', 'li'), t = el('span'); r.append(el('b', '', n), t, ...x); b.append(r); return t; }, bar = el('i', 'bar'), fill = el('i'); bar.append(fill);
  const mb = el('button', '', '마이크 켜기'), sb = el('button', '', '소리 들어보기'); mb.onclick = async () => { voice.wake(); if (voice.mic) voice.setMuted(!voice.muted); else await voice.openMic(); syncMic(); }; sb.onclick = () => { const ac = voice.wake(), t = ac.currentTime + .05; [523, 659, 784].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + i * .22); g.gain.linearRampToValueAtTime(.25, t + i * .22 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .22 + .4); o.connect(g).connect(ac.destination); o.start(t + i * .22); o.stop(t + i * .22 + .45); }); };
  const m = row('내 마이크', bar, mb), s = row('내 스피커', sb), help = el('p', 'hint'), box = el('div'); b.append(help, box); let top = 0;
  const tick = () => { if ($('sheet').hidden || !b.contains(box)) return clearInterval(iv); const on = voice.mic && !voice.muted, lv = on ? Math.min(1, voice.level() * 9) : 0; top = Math.max(lv, top * .8); fill.style.width = top * 100 + '%'; m.textContent = on ? '켜짐' : voice.mic ? '꺼짐' : '사용 못 함'; mb.textContent = on ? '끄기' : '켜기'; s.textContent = voice.ac?.state === 'running' ? '켜짐' : '멈춤';
    help.textContent = !voice.mic && voice.why ? WHY[voice.why] || '마이크를 켜지 못했어요. 다른 브라우저로 열어 주세요.' : on ? '말할 때 막대가 움직이면 마이크는 정상이에요.' : '마이크를 켜야 상대가 내 목소리를 들을 수 있어요.';
    box.replaceChildren(...(people.size ? [...people.values()].map(o => { const r = el('div', 'li'), l = links.get(o.id); r.append(el('b', '', o.name), el('span', '', o.muted ? '상대 마이크가 꺼져 있음' : !l?.hear ? '멀리 있음. 가까이 가면 들려요' : l.via === 'direct' ? '들을 수 있음 (직접 연결)' : '들을 수 있음 (중계 연결)')); return r; }) : [el('p', 'hint', '아직 다른 참가자가 없어요.')])); }; const iv = setInterval(tick, 120); setTimeout(tick); }); }
$('mic').onclick = async () => { voice.wake(); if (!voice.mic) { if (!await voice.openMic()) soundSheet(); } else voice.setMuted(!voice.muted); syncMic(); };

/* ---------- 시트 ---------- */
let refreshLog = null;
function sheet(title, fill) { refreshLog = null; $('sheetT').textContent = title; $('sheetB').replaceChildren(); fill($('sheetB')); $('sheet').hidden = false; }
function closeSheet() { $('sheet').hidden = true; refreshLog = null; }
$('sheetX').onclick = closeSheet; $('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
$('mapBtn').onclick = () => sheet('내 배경', b => { b.append(el('p', '', '나에게만 바뀌어 보여요. 같이 있는 사람은 그대로예요.')); const g = el('div', 'grid'); MAPS.forEach(m => { const x = el('button', 'pick' + (m.id === mapId ? ' on' : '')), i = el('img'); x.style.padding = 0; i.src = `map/${m.id}_s.webp`; i.alt = ''; x.append(i, el('span', '', m.name)); x.onclick = () => { closeSheet(); goMap(m.id); }; g.append(x); }); b.append(g); });
function emoteSheet() { sheet('감정 표현', b => { const g = el('div', 'emo'); for (const k in EMOTES) { const x = el('button'); x.append(el('b', '', EMOTES[k][2]), el('span', '', EMOTES[k][4])); x.onclick = () => { closeSheet(); doAct(k); }; g.append(x); } b.append(g, el('p', '', '이모티콘 보내기')); const r = el('div', 'seg'); '😂 😍 😭 😱 👍 🙏 🎉 🔥 ☕ 🍜'.split(' ').forEach(s => { const x = el('button', '', s); x.onclick = () => { closeSheet(); speak(me, s, !!dm); tell({ t: 'chat', text: s, to: dm }); }; r.append(x); }); b.append(r); }); }
function logSheet() { sheet('대화 기록', b => { const d = el('div', 'log'); b.append(d); refreshLog = () => { d.replaceChildren(); if (!log.length) d.append(el('p', '', '아직 나눈 대화가 없어요. 이 기록은 나가면 사라져요.')); log.forEach(l => { const p = el('p', l.dm ? 'dm' : ''); p.append(el('time', '', l.at.toTimeString().slice(0, 5))); if (l.name) p.append(el('b', '', l.name + (l.dm ? ` → ${l.dm}` : ''))); p.append(l.text); d.append(p); }); b.scrollTop = b.scrollHeight; }; refreshLog(); }); }
function peopleSheet() {
  sheet(`참가자 ${people.size + 1}명`, b => {
    { const r = el('div', 'li'); r.append(el('b', '', me.name + ' (나)')); b.append(r); }
    people.forEach(o => { const r = el('div', 'li'); r.append(el('b', '', o.name)); const add = (t, f) => { const x = el('button', '', t); x.onclick = f; r.append(x); };
      if (!blocked.has(o.id)) add('1:1 대화', () => { setDm(o.id); closeSheet(); $('msg').focus(); });
      add(blocked.has(o.id) ? '차단 풀기' : '차단', () => { block(o, !blocked.has(o.id)); peopleSheet(); });
      add('신고', () => { block(o, true); const t = `신고 기록\n방: ${room}\n시각: ${new Date().toLocaleString('ko')}\n이름: ${o.name}\n` + log.filter(l => l.id === o.id).slice(-30).map(l => `${l.at.toTimeString().slice(0, 8)} ${l.text}`).join('\n'); navigator.clipboard?.writeText(t).then(() => toast('차단하고 대화 기록을 복사했어요. 방을 만든 분에게 전해 주세요.', 5), () => toast('차단했어요.')); closeSheet(); });
      b.append(r); });
    if (!people.size) b.append(el('p', '', '아직 혼자예요. 초대 링크를 보내 보세요.'));
  });
}
function block(o, on) { if (on) { blocked.add(o.id); voice.forget(o.id); o.bEl.hidden = o.eEl.hidden = true; if (dm === o.id) setDm(null); } else blocked.delete(o.id); }
$('who').onclick = peopleSheet;
$('share').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${room}`; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: '말소리 마당', url }); await navigator.clipboard.writeText(url); toast('초대 링크를 복사했어요.'); } catch (e) { if (e.name !== 'AbortError') sheet('초대 링크', b => { const p = el('p', '', url); p.style.cssText = 'user-select:all;-webkit-user-select:all;overflow-wrap:anywhere'; b.append(p); }); } };
let quality = store.get('q') || 'auto';
$('set').onclick = () => sheet('설정', b => { const sc = el('button', '', '소리 점검'); sc.onclick = soundSheet; b.append(sc);
  const seg = (title, opts, cur, f) => { b.append(el('b', '', title)); const r = el('div', 'seg'); opts.forEach(([k, n]) => { const x = el('button', k === cur ? 'on' : '', n); x.onclick = () => { f(k); r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r); };
  seg('시간대', Object.entries(TIMES).map(([k, v]) => [k, v[0]]), world.time, k => world.setTime(k));
  seg('그래픽', [['auto', '자동'], ['high', '높음'], ['low', '낮음']], quality, k => { quality = k; store.set('q', k); lvl = k === 'low' ? 3 : k === 'high' ? 0 : lvl; applyQ(); });
  b.append(el('b', '', '배경 소리')); const v = el('input'); v.type = 'range'; v.min = 0; v.max = 1; v.step = .05; v.value = sound.vol; v.setAttribute('aria-label', '배경 소리 크기'); v.oninput = () => { sound.volume(+v.value); store.set('vol', +v.value); }; b.append(v);
  b.append(el('b', '', '내 모습')); const r = el('div', 'row'); PEOPLE.forEach(([k, n]) => { const x = el('button', 'pick' + (k === me.av ? ' on' : '')), i = el('img'); x.style.padding = 0; x.setAttribute('aria-label', n); i.src = `char/${k}.webp`; i.alt = ''; i.style.cssText = 'width:60px;height:73px'; x.append(i); x.onclick = () => { if (me.av !== k) { me.av = k; store.set('av', k); dress(me); push(); } r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r);
  const o = el('button', '', '방에서 나가기'); o.style.marginTop = '10px'; o.onclick = () => leave(); b.append(o);
});
let toastT; function toast(t, s = 3) { let d = $('toast'); if (!d) { d = el('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.style.cssText = 'position:fixed;left:50%;top:calc(70px + var(--st));transform:translateX(-50%);background:var(--cream);color:var(--solid);padding:9px 15px;border-radius:13px;font-weight:600;max-width:90vw;width:max-content;z-index:9;pointer-events:none'; document.body.append(d); } d.textContent = t; d.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { d.hidden = true; }, s * 1000); }

/* ---------- 조작 ---------- */
let goal = null, running = false, free = false; const keys = new Set(), touches = new Map(), joy = { x: 0, y: 0, id: null }; let drag = null, pinch = 0, lastTap = 0;
const cv = $('c');
cv.addEventListener('pointerdown', e => { if (!$('join').hidden) return; document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 1) drag = { x: e.clientX, y: e.clientY, far: 0 }; else { drag = null; pinch = 0; } });
cv.addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (touches.size === 1 && drag) { drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far > 9) { free = true; world.pan(dx * 1.1, dy * 1.1); } }
  else if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { world.want.zoom *= d / pinch; free = true; } pinch = d; }
});
const up = e => { const d = drag, was = touches.delete(e.pointerId); if (!was) return; if (touches.size) { drag = null; pinch = 0; return; } drag = null; if (d && d.far <= 9 && e.type === 'pointerup') tap(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (me) { world.want.zoom *= Math.exp(-e.deltaY * .0013); free = true; } }, { passive: false });
function tap(x, y) {
  if (!me) return; const v = new T.Vector3();
  for (const o of people.values()) { if (!o.body.ok) continue; const h = world.px(o.body.headTop(new T.Vector3()), v), f = world.px(o.body.root.position, v), w = (f.y - h.y) * .22; if (Math.abs(x - h.x) < w && y > h.y && y < f.y) return peopleSheet(); }
  const p = world.floorHit(x, y); if (!p) return; const now = performance.now(); running = now - lastTap < 330; lastTap = now;
  if (me.seat >= 0) { me.seat = -1; drawActs(); } goal = world.toUV(p.x, p.z); free = false;
}
// 누른 곳에 도착 표시를 그려 둔다
const mark = new T.Mesh(new T.RingGeometry(.2, .27, 40), new T.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0, depthWrite: false })); mark.rotation.x = -Math.PI / 2; mark.renderOrder = -3; world.scene.add(mark);
function showMark(dt) { if (goal) { world.avoid(world.uv(...goal, mark.position)).setY(.006); } const m = mark.material; m.opacity += ((goal ? .85 : 0) - m.opacity) * Math.min(1, dt * (goal ? 14 : 7)); mark.visible = m.opacity > .02; }
const DIR = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
addEventListener('keydown', e => { if (e.target.matches('input')) { if (e.key === 'Escape') e.target.blur(); return; } if (e.key === 'Escape') return closeSheet(); if (!me || !$('sheet').hidden) return; if (DIR[e.code]) { keys.add(e.code); goal = null; e.preventDefault(); } else if (e.key === 'Enter' && !e.target.matches('button')) { $('msg').focus(); e.preventDefault(); } else if (e.code === 'KeyE') sitToggle(); if (e.key === 'Shift') running = true; });
addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Shift') running = false; }); addEventListener('blur', () => keys.clear());
const st = $('stick'), jmove = e => { if (e.pointerId !== joy.id) return; const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 52) / 42, y = (e.clientY - r.top - 52) / 42; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = y; st.firstElementChild.style.transform = `translate(${x * 36}px,${y * 36}px)`; };
st.addEventListener('pointerdown', e => { joy.id = e.pointerId; st.setPointerCapture(e.pointerId); goal = null; jmove(e); }); st.addEventListener('pointermove', jmove);
for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, e => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; st.firstElementChild.style.transform = ''; } });

// 좁은 맵에서는 조금 천천히 걷는다. 넓은 맵을 보는 사람에게 너무 빨라 보이지 않게
function pace() { const [l, r] = world.edge(world.uv(me.u, me.v).z); return (running ? RUN : WALK) * Math.min(1.15, Math.max(.72, ((r - l) / 8) ** .5)); }
function walk(dt) { // 내 이동. 내 배경의 실제 크기로 걷고, 공용 좌표로 바꿔 모두에게 보낸다
  let dx = joy.x, dz = joy.y; for (const k of keys) { dx += DIR[k][0]; dz += DIR[k][1]; } const l = Math.hypot(dx, dz), p = world.uv(me.u, me.v); let v = 0, tx, tz;
  if (l > .15) { goal = null; v = pace() * Math.min(1, keys.size ? 1 : Math.max(.45, l)); tx = p.x + dx / l * v * dt; tz = p.z + dz / l * v * dt; free = false; }
  else if (goal) { const g = world.uv(...goal), gx = g.x - p.x, gz = g.z - p.z, d = Math.hypot(gx, gz); if (d < (goal.best ?? 1e9) - .02) { goal.best = d; goal.stuck = 0; } else goal.stuck = (goal.stuck || 0) + dt; if (d < .015 || goal.t > 25 || goal.stuck > .7) goal = null; else { goal.t = (goal.t || 0) + dt; v = pace(); const s = Math.min(1, v * dt / d); tx = p.x + gx * s; tz = p.z + gz * s; } }
  me.walking = !!v; if (!v) return; if (me.seat >= 0) { me.seat = -1; drawActs(); }
  v1.set(tx, 0, tz); // 사람과 모닥불은 비껴서 돌아간다
  for (const o of people.values()) { if (o.sit > .5 || !o.flo) continue; const ax = v1.x - o.flo.x, az = v1.z - o.flo.z, d = Math.hypot(ax, az), R = .5; if (d < R && d > .001) { const push = (R - d) * Math.min(1, dt * 14), side = v * .55 * dt; v1.x += ax / d * push - az / d * side; v1.z += az / d * push + ax / d * side; } }
  for (const b of world.blocks) { const ax = v1.x - b.x, az = v1.z - b.z, d = Math.hypot(ax, az), R = b.r + .32; if (d < R && d > .001) { const s = Math.sign((dx || (goal && world.uv(...goal, v2).x - b.x) || ax || 1) * -az) * v * .8 * dt; v1.x += -az / d * s; v1.z += ax / d * s; } }
  let [u, w] = world.toUV(...(q => [q.x, q.z])(world.keep(v1)));
  const fx = p.x, fz = p.z; me.u = Math.min(1, Math.max(0, u)); me.v = Math.min(1, Math.max(0, w)); const n = world.uv(me.u, me.v, v2); me.walking = Math.hypot(n.x - fx, n.z - fz) > v * dt * .3; /* 벽에 막혔으면 걷는 것이 아니다 */ me.at = last; me.hang = false; me.gazeUntil = 0; push();
}

/* ---------- 매 프레임 ---------- */
const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
// 맵마다 넓이가 달라, 내 화면에서 서로 겹치는 사람은 살짝 벌려 세운다
function spread(dt) {
  const L = all().filter(o => o.sit < .5 && o.flo); const k = 1 - Math.exp(-4 * dt);
  for (const o of L) o.to = (o.to || new T.Vector3()).copy(o.off).multiplyScalar(o === me ? 0 : o.speed > .3 ? Math.exp(-1.2 * dt) : 1);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; let dx = a.flo.x - b.flo.x, dz = a.flo.z - b.flo.z, d = Math.hypot(dx, dz); const R = .68; if (d >= R) continue; if (d < .01) { dx = a.id < b.id ? .01 : -.01; dz = 0; d = .01; } const p = (R - d) / d * k * .5; const A = a === me ? 0 : b === me ? 2 : 1, B = 2 - A; a.to.x += dx * p * A; a.to.z += dz * p * A; b.to.x -= dx * p * B; b.to.z -= dz * p * B; }
  for (const o of L) { if (o === me) { o.off.set(0, 0, 0); continue; } world.uv(o.ru, o.rv, v3); v2.copy(v3).add(o.to); world.keep(v2); o.off.copy(v2.sub(v3)); o.off.y = 0; if (o.off.length() > 1.6) o.off.setLength(1.6); }
}
function partnerOf(o, now) { let b = null, s = 0; for (const q of all()) { if (q === o || blocked.has(q.id) || !q.body.ok) continue; const d = dist(o, q); if (d > 4.6) continue; const w = 1 / (d + .5) + (now - q.spoke < 5 || q.talk > .15 ? 2 : 0) + (q === o.last ? .25 : 0); if (w > s) { s = w; b = q; } } o.last = b; return b; }
function place(o, dt, now) {
  const a = o.body; if (!a.ok) return; const r = a.root, first = !o.placed;
  if (o === me) { o.ru = o.u; o.rv = o.v; } else if (first) { o.ru = o.u; o.rv = o.v; } else { // 받은 위치 사이를 조금 늦게 이어 그려 끊김이 없게 한다
    const q = o.path, aim = Math.min(420, (performance.now() - (o.direct || -1e9) < 1500 ? 45 : 110) + (o.jit ?? 60)); o.delay = (o.delay ?? aim) + (aim - (o.delay ?? aim)) * Math.min(1, dt * 3); const at = performance.now() - o.delay; let i = q.length - 1; while (i > 0 && q[i][0] > at) i--; const a0 = q[i], b0 = q[i + 1]; let u = a0[1], w = a0[2];
    if (b0) { const span = Math.min(b0[0] - a0[0], 160), k = Math.min(1, Math.max(0, (at - (b0[0] - span)) / Math.max(1, span))); u += (b0[1] - u) * k; w += (b0[2] - w) * k; } let k = 1 - Math.exp(-24 * dt); const gap = world.uv(u, w, v1).distanceTo(world.uv(o.ru, o.rv, v2)); if (gap > .01 && gap < 6) k = Math.min(k, (1.3 + 1.2 * gap) * dt / gap); /* 내 맵이 더 넓어도 사람 걸음 속도로 따라온다 */ o.ru += (u - o.ru) * k; o.rv += (w - o.rv) * k; }
  const sitting = o.seat >= 0, seat = sitting ? world.seat(o.seat) : null; o.sit = first ? +sitting : Math.min(1, Math.max(0, o.sit + (sitting ? dt : -dt) * 2.2));
  world.avoid(world.uv(o.ru, o.rv, v1)).add(o.off); if (!o.flo) o.flo = v1.clone();
  const mv = first ? 0 : Math.hypot(v1.x - o.flo.x, v1.z - o.flo.z) / Math.max(dt, .001); o.speed += ((sitting ? 0 : Math.min(mv, 5)) - o.speed) * (1 - Math.exp(-8 * dt));
  if (o.speed > .25) o.movedAt = now; const rest = now - (o.movedAt ?? -9); let yaw = o.yaw; const pal = partnerOf(o, now);
  if (sitting) yaw = seat.yaw; else if (o.speed > .25) yaw = mv > .12 ? Math.atan2(v1.x - o.flo.x, v1.z - o.flo.z) : o.yaw; else if (o.gazeUntil > now) yaw = Math.PI; else if (pal && rest > 1.3) { v2.copy(pal.body.root.position); const front = Math.atan2(-v1.x, -v1.z), d = Math.atan2(v2.x - v1.x, v2.z - v1.z) - front; yaw = front + Math.max(-1.55, Math.min(1.55, Math.atan2(Math.sin(d), Math.cos(d)))); /* 등만 보이지 않게 몸은 비스듬히, 고개로 마저 바라본다 */ } else if (first) yaw = Math.atan2(-v1.x, -v1.z);
  o.yaw = first ? yaw : turn(o.yaw, yaw, o.speed > .25 ? 10 : 2.6, dt); r.rotation.y = o.yaw; o.flo.copy(v1);
  a.look = pal && !(o.gazeUntil > now) ? pal.body.headTop(v3).setY(v3.y - .15) && (o.lookV = (o.lookV || new T.Vector3()).copy(v3)) : null;
  // 목소리 크기나 글자 수에 맞춰 입을 움직인다
  const lv = o === me ? (voice.level && !voice.muted ? voice.level() : 0) : voice.levelOf(o.id), typed = o.chatUntil > now ? .55 + .35 * Math.abs(Math.sin(now * 7)) : 0;
  const was = o.talk > .15; o.talk = Math.max(typed, Math.min(1, Math.max(0, lv - .012) * 9)); o.voiced = lv > .03 ? now : o.voiced || 0; if (lv > .03) o.spoke = now; if (was !== o.talk > .15) nameTag(o);
  if (o.emoteUntil < now) o.emote = null; if (o.moodUntil < now) o.mood = null;
  if (o.sit > .5) r.scale.setScalar(1);
  a.update(dt, { speed: o === me && !me.walking ? 0 : o.speed, seated: sitting, talk: o.talk, chatting: o.chatUntil > now || now - o.voiced < 1.2, emote: o.emote, mood: o.mood, sip: o.sipUntil > now, style: o.style, hang: o.hang, roast: o.prop === 'mallow' });
  if (o.sit > 0) { const s = seat || world.seat(o.lastSeat ?? 0); r.position.set(0, 0, 0); r.updateWorldMatrix(true, true); a.bones.Bip01_Pelvis.getWorldPosition(v2); v3.copy(s.pos); v3.y += .1 + s.lift; v3.sub(v2); const k = o.sit * o.sit * (3 - 2 * o.sit); r.position.lerpVectors(v1, v3, k); } else r.position.copy(v1);
  if (sitting) o.lastSeat = o.seat;
  o.blob.visible = o.sit < .5; o.blob.position.set(v1.x, .004, v1.z); o.placed = true;
}
function tags(now) {
  const boxes = [];
  for (const o of all()) {
    const t = o.tag; if (o.bUntil < now) { o.bEl.hidden = true; o.bUntil = 1e9; o.sized = 0; } if (o.eUntil < now) { o.eEl.hidden = true; o.eUntil = 1e9; o.sized = 0; }
    if (!o.body.ok) { t.style.visibility = 'hidden'; continue; } const p = world.px(o.body.headTop(v1), v2); if (p.z > 1 || p.x < -60 || p.x > world.vw + 60) { t.style.visibility = 'hidden'; continue; }
    t.style.visibility = ''; if (!o.sized) { o.w = t.offsetWidth; o.h = t.offsetHeight; o.sized = 1; }
    boxes.push({ o, x: Math.min(world.vw - o.w / 2 - 6, Math.max(o.w / 2 + 6, p.x)), y: p.y - 6, z: o.body.root.position.z });
  }
  boxes.sort((a, b) => b.y - a.y); // 아래 것부터 자리를 잡고, 겹치면 위로 민다
  boxes.forEach((b, i) => { for (let n = 0; n < 6; n++) { const c = boxes.slice(0, i).find(c => Math.abs(b.x - c.x) < (b.o.w + c.o.w) / 2 + 2 && b.y > c.y - c.o.h - 3 && b.y - b.o.h < c.y); if (!c) break; b.y = c.y - c.o.h - 4; } b.y = Math.max(b.o.h + 62, b.y);
    const c = boxes.slice(0, i).find(c => Math.abs(b.x - c.x) < (b.o.w + c.o.w) / 2 && b.y > c.y - c.o.h && b.y - b.o.h < c.y); if (c) { const w = (b.o.w + c.o.w) / 2 + 4, side = b.x >= c.x ? 1 : -1; b.x = c.x + side * w; if (b.x < b.o.w / 2 || b.x > world.vw - b.o.w / 2) b.x = c.x - side * w; } b.o.ty = b.o.ty == null ? b.y : b.o.ty + (b.y - b.o.ty) * .35; b.o.tag.style.transform = `translate(${(b.x - b.o.w / 2).toFixed(1)}px,${(b.o.ty - b.o.h).toFixed(1)}px)`; b.o.tag.style.zIndex = Math.round(100 + b.z * 5); });
}
// 카메라: 걷는 동안만 함께 움직이고, 멈추면 그 자리에 선다. 뒤늦게 가운데로 끌려오지 않는다
let focus = 0, camV = [0, 0];
function follow(now, dt) {
  if (free || !me?.body.ok) return; const w = world.want, half = [world.vis * world.cam.aspect / 2, world.vis / 2];
  v1.copy(me.body.root.position); v1.y += me.seat >= 0 ? .8 : 1; const at = [836 + v1.x * 1150 / -v1.z, world.map.yh + (world.H - v1.y) * 1150 / -v1.z];
  const d = [at[0] - world.cx, at[1] - world.cy], going = me.walking && me.sit < .5;
  if (!going && (Math.abs(d[0]) > half[0] * .86 || Math.abs(d[1]) > half[1] * .9)) focus = now + 2;
  if (going) focus = 0;
  if (focus > now) { w.x = at[0]; w.y = at[1]; camV = [0, 0]; return; } // 입장, 배경 바꾸기, 앉기: 한 번만 나를 비춘다
  const g = +going, c = [world.cx, world.cy];
  for (const a of [0, 1]) { const m = half[a] * (a ? .3 : .22), over = Math.abs(d[a]) > m ? d[a] - Math.sign(d[a]) * m : 0; camV[a] += (over * 3.2 * g - camV[a]) * (1 - Math.exp(-(g ? 6 : 28) * dt)); c[a] += camV[a] * dt; }
  [w.x, w.y] = c; world.fit(); world.cx = w.x; world.cy = w.y;
}
/* 화질: 느리면 단계별로 낮춘다 */
let lvl = quality === 'low' ? 3 : 0, acc = 0, cnt = 0;
function applyQ() { const d = [Math.min(2, devicePixelRatio || 1), Math.min(1.5, devicePixelRatio || 1), 1, .8][lvl]; world.sun.castShadow = lvl < 3; world.floor.visible = lvl < 3; world.resize(innerWidth, innerHeight, d); }
function measure(dt) { if (quality !== 'auto' || document.hidden) return; acc += dt; cnt++; if (acc < 2.5) return; const f = cnt / acc; acc = cnt = 0; if (f < 27 && lvl < 3) { lvl++; applyQ(); } }
addEventListener('resize', () => { applyQ(); }); applyQ();
let last = performance.now();
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000, dt = Math.min(.06, raw); last = t; if (!world.map || loadingMap && !world.map) return; const now = t / 1000;
  measure(raw); if (me) { walk(dt); spread(dt); for (const o of all()) place(o, dt, now); follow(now, dt); showMark(dt); } else { world.want.x = 836 + Math.sin(now * .09) * 150; world.want.zoom = 1.08; }
  drawScreens(now, dt); moveParts(now); world.frame(dt); if (me) tags(now);
}
setInterval(() => { // 음성 거리와 안내. 화면이 가려져도 돈다
  if (!me) return; const on = [], wait = []; let ask = false, talk = false; const mp = mpos(me);
  for (const o of people.values()) { const r = voice.tune(o, dist(me, o), (mpos(o)[0] - mp[0]) / HEAR, me.id, ice, blocked.has(o.id)); links.set(o.id, r); ask ||= r.ask; talk ||= voice.levelOf(o.id) > .02; if (r.hear) (o.muted ? wait : on).push(o.name); }
  voice.relay = ask; sound.duck(talk); { const lv = voice.mic && !voice.muted ? Math.min(1, voice.level() * 9) : 0; $('mic').style.boxShadow = lv > .12 ? `0 0 0 ${(2 + lv * 6).toFixed(1)}px rgba(255,243,224,.75)` : ''; }
  $('who').textContent = `${people.size + 1}명`; if (bus?.readyState !== 1) return;
  const who = a => a.length > 3 ? `${a.slice(0, 2).join(', ')} 외 ${a.length - 2}명과` : `${a.join(', ')} 님과`; const t = on.length ? (voice.mic && !voice.muted ? `${who(on)} 이야기할 수 있어요` : `${on[0]} 님이 들려요. 내 마이크는 꺼져 있어요`) : wait.length ? `${wait[0]} 님 마이크가 꺼져 있어요` : people.size ? '가까이 가면 목소리가 들려요' : '초대 링크를 보내 친구를 불러 보세요'; if ($('near').textContent !== t) $('near').textContent = t;
}, 200);
document.addEventListener('visibilitychange', () => { if (!document.hidden && inside) voice.ac?.resume(); }); for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, () => { if (inside && voice.ac && voice.ac.state !== 'running') voice.ac.resume(); }); // iPhone은 손을 뗄 때만 소리를 다시 켤 수 있다
goMap(mapId); requestAnimationFrame(frame);
window.madang = { world, people, voice, act: doAct, sit: sitToggle, goMap, get me() { return me; }, get lvl() { return lvl; }, get mapId() { return mapId; } }; // 점검용
