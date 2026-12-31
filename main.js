import { Hero, PEOPLE, EMOTES } from './hero.js';
import { Town, MAPS, SIZE, N as SEATN, groupOf, virt } from './town.js';
import { RoomBus } from './bus.js';
import { Voice, HEAR } from './voice.js';
import { Sound } from './sound.js';
import { MOON } from './moon.js';

const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const store = { get: k => { try { return JSON.parse(localStorage.getItem('madang') || '{}')[k]; } catch { return undefined; } }, set: (k, v) => { try { const o = JSON.parse(localStorage.getItem('madang') || '{}'); o[k] = v; localStorage.setItem('madang', JSON.stringify(o)); } catch {} } };

/* ---------- 상태 ---------- */
const WALK = 128, RUN = 215; // 1초에 가는 거리(px)
const world = new Town(), sound = new Sound(), people = new Map(), blocked = new Set(), log = [];
let me = null, bus = null, inside = false, ice = [], retry = 0, dm = null, mapId = 'plaza', busy = false, moon = null, going = false; // moon: 달빛마을에 있을 때만 있다
sound.onbeat = () => { world.beat = 1; };
const voice = new Voice((id, d) => tell({ t: 'signal', to: id, data: d }));
const tell = o => { if (bus?.readyState === 1) bus.send(JSON.stringify(o)); };
const room = (() => { let r = (new URLSearchParams(location.search).get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24); if (!r) { r = [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); history.replaceState(null, '', '?room=' + r); } return r; })();

/* ---------- 장소마다 할 수 있는 일 ---------- */
const PROPS = new Set(['cup', 'can', 'mallow']);
const ACTS = { plaza: [['wish', '별에 소원 빌기'], ['can', '음료 마시기']], cafe: [['cup', '커피 마시기']], camp: [['mallow', '마시멜로 굽기'], ['cup', '코코아 마시기']], club: [['dance', '춤추기'], ['can', '음료 마시기']], beach: [['can', '음료 마시기']] };
// 머리 위 표시. 한 번에 하나만, 말하는 중이 가장 먼저다
const ICON = {}; for (const k of ['voice', 'heart', 'chat', 'music', 'star', 'pin', 'laugh', 'tear', 'anger', 'blush', 'ask', 'bang', 'clap', 'sleep', 'mute']) { const i = ICON[k] = new Image(); i.src = `props/${k}.svg?v=st1`; }

/* ---------- 사람 ---------- */
function spawn(p, mine) {
  const o = { ...p, way: [], x: 0, y: 0, dx: 0, sit: 0, speed: 0, talk: 0, spoke: -9, chatUntil: 0, emoteUntil: 0, moodUntil: 0, sipUntil: 0, hero: new Hero(p.av), pop: mine ? 0 : performance.now() };
  put(o); const t = o.tag = el('div', 'tag'); o.bEl = el('div', 'b'); o.bEl.hidden = true; t.append(o.bEl); o.nEl = el('div', 'n'); $('tags').append(o.nEl, t); if (mine) o.isMe = true; nameTag(o); o.mp = p.m; if (!mine) mark2(o); return o;
}
// 같은 마을에 있는 사람만 화면에 보인다. 채팅은 마을이 달라도 모두에게 간다
const here = o => (o.w || '') === (moon ? 'moon' : ''), beside = () => [...people.values()].filter(here);
function mark2(o) { const h = here(o); o.nEl.hidden = !h; o.tag.hidden = !h; if (moon && h && !o.m3) moon.take(o, o.mp); if (moon && !h && o.m3) moon.gone(o); if (!moon && h && o.dx0 == null) put(o); }
// 입장: 분수 앞 빈 곳 아무 데나 선다. 다른 사람과 겹치지 않는 곳을 고르고, 누르기 전에는 움직이지 않는다
const apart = (a, b) => Math.max(Math.abs(a.x - b.x) / 48, Math.abs(a.y - b.y) / 118); // 1보다 작으면 몸이나 이름이 겹친다
function hallSpot() {
  const [l, t, r, b] = world.map.hall || [[400, 600], [512, 540], [624, 600], [512, 660]]; let best = null, far = -1;
  for (let i = 0; i < 80; i++) { const a = Math.random(), c = Math.random(), x = l[0] + (t[0] - l[0]) * a + (b[0] - l[0]) * c, y = l[1] + (t[1] - l[1]) * a + (b[1] - l[1]) * c; if (!world.free(x, y)) continue; const d = Math.min(1.5, ...beside().map(o => apart(o, { x, y }))); if (d > far) { far = d; best = [x, y]; } } return world.uv(...(best || world.map.spawn));
}
function settle() { if (beside().some(o => apart(o, me) < 1)) { [me.u, me.v] = hallSpot(); put(me); me.go = (me.go || 0) + 1; me.dur = 0; push(); focus(); Object.assign(cam, want); } }
// 지금 장소에서 있어야 할 곳에 바로 세운다(입장, 장소 바꾸기)
function put(o) { if (!world.map) return; o.way = []; if (o.seat >= 0) { const s = world.seats[o.seat]; o.x = s.ax; o.y = s.ay; o.sit = 1; o.last = o.seat; o.there = true; } else { const p = world.at(o.u, o.v); o.x = p.x; o.y = p.y; o.sit = 0; o.there = false; } }
const dress = o => o.hero.set(o.av);
function nameTag(o) { o.nEl.textContent = o.name; o.nEl.className = 'n' + (o.isMe ? ' me' : '') + (o.muted ? ' mute' : '') + (o.talk > .15 ? ' on' : ''); }
function wipe(o) { o.tag.remove(); o.nEl.remove(); }
function remove(id) { const o = people.get(id); if (!o) return; voice.forget(id); moon?.gone(o); wipe(o); people.delete(id); if (dm === id) setDm(null); }
const dist = (a, b) => { if (!here(a) || !here(b)) return 99; if (moon) return moon.dist(a === me ? b : a); const p = virt(a), q = virt(b); return Math.hypot(p.x - q.x, p.y - q.y); };
const all = () => me ? [me, ...beside()] : [];

/* ---------- 입장 ---------- */
const pick = (name, v, src, label, on) => { const l = el('label', 'pick'), i = el('input'), im = el('img'); i.type = 'radio'; i.name = name; i.value = v; i.checked = on; i.setAttribute('aria-label', label); im.src = src; im.alt = ''; l.append(i, im, el('span', '', label)); return l; };
const face = k => `art/${k}_s.webp?v=st1`, av0 = PEOPLE.some(p => p[0] === store.get('av')) ? store.get('av') : PEOPLE[Math.random() * PEOPLE.length | 0][0];
PEOPLE.forEach(([k, n]) => $('avs').append(pick('av', k, face(k), n, k === av0)));
$('name').value ||= store.get('name') || ''; // 불러오는 사이에 적은 이름은 지우지 않는다
$('join').onsubmit = async e => {
  e.preventDefault(); const quiet = e.submitter?.value === 'quiet', f = $('join').elements;
  $('err').textContent = ''; $('go').disabled = $('goQuiet').disabled = true;
  const p = { name: $('name').value.trim(), av: f.av.value }; store.set('name', p.name); store.set('av', p.av);
  sound.start(voice.wake()); sound.volume(store.get('vol') ?? .5); sound.play(mapId);
  if (!quiet && !await voice.openMic()) micHelp = true;
  await ready; if (!world.map) { $('err').textContent = '그림을 불러오지 못했어요. 새로고침해 주세요.'; $('go').disabled = $('goQuiet').disabled = false; return; }
  [p.u, p.v] = hallSpot(); inside = true; connect(p);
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
    const old = me; retry = 0; ice = m.iceServers; m.people.forEach(p => people.set(p.id, spawn(p)));
    if (old) { old.id = m.me.id; if (!moon && old.seat >= 0 && taken().has(old.seat)) goSeat(bestSeat()); push(); moon?.draw(); } else { me = spawn(m.me, true); me.muted = !voice.mic || voice.muted; }
    $('join').hidden = true; document.querySelectorAll('.in').forEach(x => { x.hidden = false; }); syncMic(); setDm(null); if (!old) { focus(); drawActs(); const back = lastMoon(); if (back || wantMoon) goMoon(back); else { toast('조이스틱으로 걷고, 빈자리를 누르면 앉아요.', 6); settle(); } } if (micHelp) { micHelp = false; soundSheet(); }
  } else if (m.t === 'enter') { people.set(m.p.id, spawn(m.p)); note(`${m.p.name} 님이 들어왔어요.`); }
  else if (m.t === 'exit') { const o = people.get(m.id); if (o) note(`${o.name} 님이 나갔어요.`); remove(m.id); }
  else if (m.t === 'state') {
    const o = people.get(m.p.id); if (!o) return; const { u, v, seat, go, dur, ts, m: mp, ...rest } = m.p, av = o.av, was = o.w || ''; Object.assign(o, rest); if (av !== o.av) dress(o); nameTag(o); o.mp = mp; if (was !== (o.w || '')) { note(`${o.name} 님이 ${o.w ? MOON.name : '별빛마을'}로 갔어요.`); if (o.w) o.seat = -1; mark2(o); } if (o.w) { if (moon && mp) moon.take(o, mp); return; } move(o, m.p);
  } else if (m.t === 'chat') { const o = people.get(m.from); if (o && !blocked.has(o.id)) speak(o, m.text, m.dm); }
  else if (m.t === 'act') { const o = people.get(m.from); if (o && !blocked.has(o.id)) act(o, m.k); }
  else if (m.t === 'moon') { if (moon && !blocked.has(m.from)) moon.recv(m.from, m.d); }
  else if (m.t === 'signal') { if (people.has(m.from) && !blocked.has(m.from)) voice.signal(m.from, m.data, me.id, ice); }
}
// 어디로 가는지만 주고받고, 길은 각자 화면의 장소에 맞게 찾는다. 그래서 분수나 가구를 뚫지 않고 끊기지도 않는다
function move(o, p) {
  if (!(p.go > (o.go || 0))) return; o.go = p.go; const from = o.seat; o.u = p.u; o.v = p.v; o.seat = p.seat; o.there = false; if (!p.dur && p.seat < 0) return put(o); const s = o.seat >= 0 ? world.seats[o.seat] : null, to = s ? { x: s.ax, y: s.ay } : world.at(o.u, o.v);
  if (moon) { put(o); return; } o.way = world.route(o, to); let len = 0, q = o; for (const w of o.way) { len += Math.hypot(w.x - q.x, w.y - q.y); q = w; } o.pace = p.dur > 0 ? Math.min(RUN * 1.15, Math.max(p.dur < .5 ? 40 : 85, len / p.dur)) : WALK; if (from !== o.seat) drawActs();
  if (me && o.seat >= 0 && o.seat === me.seat && (o.id < me.id || me.there === false && o.there)) { toast('다른 분이 먼저 고른 자리라 옆자리로 갈게요.'); goSeat(bestSeat()); }
}
let pushT = 0, dirty = false; const push = () => { dirty = true; };
const pose = () => ({ u: +me.u.toFixed(4), v: +me.v.toFixed(4), seat: me.seat, go: me.go || 0, dur: +(me.dur || 0).toFixed(2) });
voice.onmove = (id, m) => { const o = people.get(id); if (m?.m) { if (o && moon && Array.isArray(m.m) && m.m.every(Number.isFinite)) { if (!o.w) { o.w = 'moon'; o.mp = m.m; mark2(o); } moon.take(o, m.m); } return; } if (o?.w) return; const f = x => typeof x === 'number' && x >= 0 && x <= 1; if (o && m && f(m.u) && f(m.v) && Number.isInteger(m.seat) && m.seat >= -1 && m.seat < SEATN && m.go > 0) move(o, m); };
setInterval(() => { if (!me || !dirty || performance.now() - pushT < 100) return; pushT = performance.now(); dirty = false; const { name, av, muted, prop } = me; tell({ t: 'state', p: { name, av, muted, prop, ...pose(), w: moon ? 'moon' : '', pal: me.pal || '', ...(moon ? { m: moon.pack() } : {}) } }); }, 50);
// 내가 어디로 갈지 정한다
let gait = 1; // 조이스틱을 살짝 밀면 천천히 걷는다
function head(to, seat) {
  me.go = (me.go || 0) + 1; me.seat = seat; me.there = false; me.way = world.route(me, to); let len = 0, q = me; for (const w of me.way) { len += Math.hypot(w.x - q.x, w.y - q.y); q = w; } me.pace = (running ? RUN : WALK) * gait; me.dur = Math.min(30, len / me.pace + .15); const e = me.way[me.way.length - 1] || me; [me.u, me.v] = world.uv(e.x, e.y); push(); voice.move(pose());
}
function leave(msg = '') {
  if (moon) { moon.dispose(); moon = null; document.body.classList.remove('moon'); shown(); } try { sessionStorage.removeItem('moon'); } catch {}
  inside = false; const b = bus; bus = null; if (b) { b.onclose = null; b.close(); } voice.stop(); [...people.keys()].forEach(remove);
  if (me) { wipe(me); me = null; } retry = 0; keys.clear(); letGo(); log.length = 0;
  document.querySelectorAll('.in').forEach(x => { x.hidden = true; }); closeSheet(); $('join').hidden = false; $('go').disabled = $('goQuiet').disabled = false; $('err').textContent = msg;
}
addEventListener('pagehide', () => { keepMoon(); if (bus?.readyState === 1) bus.close(); });

/* ---------- 장소 ---------- */
async function goMap(id) {
  if (busy || id === world.map?.id) return; busy = true; $('fade').classList.add('on'); await new Promise(r => setTimeout(r, 240));
  try { await world.load(id); mapId = id; world.beat = 0; all().forEach(put); mark = null; $('mapName').textContent = world.map.name; $('mapTag').textContent = world.map.tag; sound.play(id); drawActs(); resize(); focus(); Object.assign(cam, want); } catch (e) { console.error(e); toast('장소를 불러오지 못했어요. 다시 눌러 주세요.'); } finally { busy = false; $('fade').classList.remove('on'); }
}

/* ---------- 달빛마을: 고를 때만 3D를 불러온다. 방과 음성, 대화는 그대로 이어진다 ---------- */
const wantMoon = new URLSearchParams(location.search).get('v') === 'moon';
function keepMoon() { try { if (moon && me) sessionStorage.setItem('moon', JSON.stringify({ room, at: Date.now(), m: moon.pack() })); } catch {} }
setInterval(keepMoon, 4000);
function lastMoon() { try { const k = JSON.parse(sessionStorage.getItem('moon')); return k && k.room === room && Date.now() - k.at < 9e5 ? k.m : null; } catch { return null; } } // 새로고침하거나 끊겼다 와도 있던 곳에서 이어 간다
function shown() { for (const o of people.values()) mark2(o); }
async function goMoon(back) {
  if (moon || going) return; going = true; keys.clear(); letGo(); const L = el('div'); L.id = 'load3'; L.innerHTML = '<div><b>달빛마을</b><p id="loadT">달빛마을을 여는 중…</p></div>'; document.body.append(L); await new Promise(r => setTimeout(r, 60));
  try {
    const probe = document.createElement('canvas'); if (!probe.getContext('webgl2')) throw Object.assign(new Error('webgl'), { say: '이 기기는 3D 화면을 지원하지 않아 달빛마을에 갈 수 없어요.' });
    const ready3 = await MOON.open({ $, el, store, toast, sheet, closeSheet, tell, voice, people, me: () => me, stick: () => stick, push, act: k => { if (k === 'sip') { act(me, 'sip'); tell({ t: 'act', k: 'sip' }); } else doAct(k); }, emotes: emoteSheet, log: logSheet, quality: () => quality, nameTag, blocked: id => blocked.has(id), talking: () => [...people.values()].some(o => voice.levelOf(o.id) > .02) });
    if (!me) { ready3.dispose(); return; } if (me.seat >= 0) { const s = world.seats[me.seat]; [me.u, me.v] = world.uv(s.ax, s.ay + 6); me.seat = -1; me.go = (me.go || 0) + 1; me.dur = 0; } me.prop = ''; sound.play('none'); moon = ready3; document.body.classList.add('moon'); $('mapName').textContent = MOON.name; moon.enter(back); shown(); push(); keepMoon(); toast(back ? '있던 곳에서 이어서 시작해요.' : '달빛마을이에요. 조이스틱으로 걷고, 끌어서 둘러보세요.', 5);
  } catch (e) { console.error(e); toast(e.say || '달빛마을을 열지 못했어요. 별빛마을에서 계속할 수 있어요.', 5); document.querySelectorAll('#c3,#hud3').forEach(x => x.remove()); document.body.classList.remove('moon'); } finally { going = false; L.classList.add('out'); setTimeout(() => L.remove(), 450); }
}
async function goStar(id = 'plaza') {
  if (!moon) return goMap(id); if (going) return; going = true; $('fade').classList.add('on'); await new Promise(r => setTimeout(r, 260)); try { sessionStorage.removeItem('moon'); } catch {}
  moon.dispose(); moon = null; me.w = ''; me.pal = ''; me.prop = ''; loose = false; shown(); [me.u, me.v] = hallSpot(); put(me); me.go = (me.go || 0) + 1; me.dur = 0; push(); going = false; if (world.map?.id === id) { $('mapName').textContent = world.map.name; $('mapTag').textContent = world.map.tag; sound.play(id); drawActs(); resize(); focus(); Object.assign(cam, want); $('fade').classList.remove('on'); } else await goMap(id);
}

/* ---------- 앉기 ---------- */
const taken = () => new Set(beside().map(o => o.seat).filter(i => i >= 0));
// 사람이 있는 모임의 빈자리를 먼저 고른다
function bestSeat() { const used = taken(); let best = -1, top = -1e9; for (let i = 0; i < SEATN; i++) { if (used.has(i)) continue; const mates = groupOf(i).filter(j => used.has(j)).length, v = mates * 10 + (used.has(i ^ 1) ? 4 : 0) - (i / 4 | 0) - i * .1; if (v > top) { top = v; best = i; } } return best; }
function goSeat(i) { if (!me) return; if (i < 0) return toast('빈자리가 없어요.'); if (me.seat === i) return; const s = world.seats[i]; mark = null; loose = false; head({ x: s.ax, y: s.ay }, i); drawActs(); }
function stand() { if (!me || me.seat < 0) return; const s = world.seats[me.seat]; head(me.there ? { x: s.ax, y: s.ay + 6 } : me, -1); drawActs(); }
function sitToggle() { if (!me) return; if (me.seat >= 0) return stand(); const used = taken(); let best = -1, bd = 1e9; world.seats.forEach((s, i) => { const d = Math.hypot(s.ax - me.x, s.ay - me.y); if (!used.has(i) && d < bd) { bd = d; best = i; } }); goSeat(best); }

/* ---------- 행동 ---------- */
function act(o, k) {
  const now = performance.now() / 1000; if (k === 'sip') { o.sipUntil = now + 14; return; } if (k === 'wish') { o.icon = 'star'; o.iconUntil = now + 5; o.mood = 'heart'; o.moodUntil = now + 5; return; } if (!EMOTES[k]) return;
  o.emote = k; o.emoteAt = now; o.emoteUntil = now + EMOTES[k][1]; o.icon = EMOTES[k][0]; o.iconUntil = now + Math.min(4, EMOTES[k][1]);
}
function doAct(k) {
  if (!me) return; if (moon && EMOTES[k]) { act(me, k); tell({ t: 'act', k }); return; } if (EMOTES[k] || k === 'wish') { act(me, k); tell({ t: 'act', k }); }
  else if (PROPS.has(k)) { me.prop = me.prop === k ? '' : k; push(); if (me.prop && k !== 'mallow') { act(me, 'sip'); tell({ t: 'act', k: 'sip' }); } } drawActs();
}
const LINE = {
  sit: '<path d="M6 11V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4M3 12.500a2 2 0 0 1 4 0V15h10v-2.500a2 2 0 0 1 4 0V19H3zM6 19v2M18 19v2"/>', stand: '<circle cx="9" cy="5" r="2.3"/><path d="M9 9v6M9 15l-3 6M9 15l3 6M5 12l4-3 3.5 3M18.500 14V5M15.500 8l3-3 3 3"/>',
  wave: '<path d="M8 13V6.500a1.500 1.500 0 0 1 3 0V11M11 10.500V4.500a1.500 1.500 0 0 1 3 0V11M14 11V6a1.500 1.500 0 0 1 3 0v8.500c0 4-2.300 6.500-5.800 6.500-2.700 0-4.200-1.300-5.400-3.600L4 13.800c-.7-1.500 1.300-2.500 2.300-1.200L8 14.800M19.500 3.500c1 .8 1.600 1.900 1.700 3.200"/>',
  face: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 1.800 2.400 2.700 4 2.700s3-.9 4-2.700M9 9.300v.4M15 9.300v.4"/>', wish: '<path d="M12 3l2.700 5.800 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.8z"/>',
  can: '<path d="M6 8h12l-1.500 13h-9zM5 8h14M12 8l1.500-5H17"/>', cup: '<path d="M5 10h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 11h1.500a2.500 2.500 0 0 1 0 5H16M8.500 3.500v3M12.500 3.500v3"/>',
  mallow: '<path d="M12 21c-3.500 0-6-2.300-6-5.500 0-4 4-5.500 4.500-10.500 3 1.500 4 4 3.800 6.300 1-.4 1.500-1.300 1.600-2.300 1.400 1.700 2.100 4 2.100 6.500 0 3.200-2.500 5.500-6 5.500z"/>', dance: '<circle cx="7" cy="18" r="2.700"/><circle cx="17" cy="16" r="2.700"/><path d="M9.700 18V6l10-2v12"/>',
  log: '<path d="M4 5h16v11H11l-4.500 4v-4H4zM8 9h8M8 12h5"/>', fold: '<path d="M9 5l7 7-7 7"/>', menu: '<path d="M15 5l-7 7 7 7"/>' }, svg = i => `<svg viewBox="0 0 24 24" aria-hidden="true">${LINE[i]}</svg>`;
const SHORT = { sit: '앉기', stand: '일어서기', wave: '인사', face: '감정', wish: '소원', can: '음료', cup: '음료', mallow: '굽기', dance: '춤', log: '기록', menu: '펼치기', fold: '숨기기' }, face2 = i => `${svg(i)}<span>${SHORT[i]}</span>`;
function fold(shut) { $('side').classList.toggle('shut', shut); $('fold').innerHTML = face2(shut ? 'menu' : 'fold'); $('fold').title = shut ? '버튼 펼치기' : '버튼 숨기기'; $('fold').setAttribute('aria-label', $('fold').title); $('fold').setAttribute('aria-expanded', !shut); store.set('shut', shut); }
fold(!!store.get('shut')); $('fold').onclick = () => fold(!$('side').classList.contains('shut'));
function drawActs() {
  if (moon) return moon.draw(); const b = $('acts'); b.replaceChildren(); if (!me) return; const add = (i, t, f, on) => { const x = el('button', on ? 'on' : ''); x.type = 'button'; x.title = t; x.setAttribute('aria-label', t); x.innerHTML = face2(i); x.onclick = f; b.append(x); };
  add(me.seat >= 0 ? 'stand' : 'sit', me.seat >= 0 ? (world.seats[me.seat].sit ? '일어서기' : '무대에서 나오기') : '앉기', sitToggle, me.seat >= 0); add('wave', '인사', () => doAct('wave')); add('face', '감정 표현', emoteSheet);
  for (const [k, n] of ACTS[mapId] || []) add(k, PROPS.has(k) && me.prop === k ? '내려놓기' : n, () => doAct(k), PROPS.has(k) && me.prop === k); add('log', '대화 기록', logSheet);
}


/* ---------- 대화 ---------- */
const MOOD = [[/ㅋ{2,}|ㅎ{2,}|하하|웃/, 'laugh'], [/ㅠ|ㅜ|슬프|속상/, 'sad'], [/헐|대박|진짜\?|!\?|\?!|놀/, 'surprise'], [/화나|짜증/, 'angry'], [/음+\.|글쎄|고민/, 'think'], [/♥|❤|사랑|좋아/, 'heart']];
function speak(o, text, priv) {
  text = String(text).trim(); if (!text) return; const now = performance.now() / 1000, sec = Math.min(12, 3.5 + text.length * .13);
  o.bEl.textContent = text; o.bEl.hidden = false; o.bEl.className = 'b' + (priv ? ' dm' : ''); o.bUntil = now + sec; o.sized = 0; o.spoke = now;
  if (/[\p{L}\p{N}]/u.test(text)) o.chatUntil = now + Math.min(6, .7 + text.length * .11);
  o.mood = MOOD.find(([r]) => r.test(text))?.[1] || null; o.moodUntil = now + 5;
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
$('vill').onclick = $('mapBtn').onclick = () => sheet('어디로 갈까요?', b => {
  const v = el('div', 'vills'); for (const [k, n, t, src] of [['star', '별빛마을', '밤 · 나란히 앉아 이야기', 'art/map_plaza_s.webp?v=st4'], ['moon', MOON.name, '아침 · 드라이브와 놀이공원', 'moon/card.webp?v=1']]) { const on = !!moon === (k === 'moon'), x = el('button', 'vill' + (on ? ' on' : '')), i = el('img'); i.src = src; i.alt = ''; x.append(i, el('b', '', n), el('small', '', on ? '지금 여기' : t)); x.onclick = () => { closeSheet(); if (!on) k === 'moon' ? goMoon() : goStar(); }; v.append(x); } b.append(v);
  b.append(el('b', 'cap', moon ? '달빛마을에서 바로 가기' : '별빛마을 배경 바꾸기')); if (moon) { const r = el('div', 'seats'); moon.places.forEach(([n, x, z]) => { const q = el('button', '', n); q.onclick = () => { closeSheet(); moon.warp(x, z); }; r.append(q); }); b.append(r); return; }
  b.append(el('p', '', '내 화면만 바뀌어요. 같이 있는 사람은 그대로예요.')); const g = el('div', 'grid'); MAPS.forEach(m => { const x = el('button', 'pick' + (m.id === mapId ? ' on' : '')), i = el('img'); x.style.padding = 0; i.src = `art/map_${m.id}_s.webp?v=st4`; i.alt = ''; x.append(i, el('span', '', m.name)); x.onclick = () => { closeSheet(); goMap(m.id); }; g.append(x); }); b.append(g); });
function emoteSheet() { sheet('감정 표현', b => { const g = el('div', 'emo'); for (const k in EMOTES) { const x = el('button'), i = el('img'); i.src = ICON[EMOTES[k][0]].src; i.alt = ''; x.append(i, el('span', '', EMOTES[k][2])); x.onclick = () => { closeSheet(); doAct(k); }; g.append(x); } b.append(g); }); }
function logSheet() { sheet('대화 기록', b => { const d = el('div', 'log'); b.append(d); refreshLog = () => { d.replaceChildren(); if (!log.length) d.append(el('p', '', '아직 나눈 대화가 없어요. 이 기록은 나가면 사라져요.')); log.forEach(l => { const p = el('p', l.dm ? 'dm' : ''); p.append(el('time', '', l.at.toTimeString().slice(0, 5))); if (l.name) p.append(el('b', '', l.name + (l.dm ? ` → ${l.dm}` : ''))); p.append(l.text); d.append(p); }); b.scrollTop = b.scrollHeight; }; refreshLog(); }); }
function peopleSheet() {
  sheet(`참가자 ${people.size + 1}명`, b => {
    { const r = el('div', 'li'); r.append(el('b', '', me.name + ' (나)')); b.append(r); }
    people.forEach(o => { const r = el('div', 'li'); r.append(el('b', '', o.name + (here(o) ? '' : ` · ${o.w ? MOON.name : '별빛마을'}`))); const add = (t, f) => { const x = el('button', '', t); x.onclick = f; r.append(x); };
      if (!blocked.has(o.id)) { if (moon && here(o)) add('함께', () => { closeSheet(); moon.together(o); }); add('1:1 대화', () => { setDm(o.id); closeSheet(); $('msg').focus(); }); }
      add(blocked.has(o.id) ? '차단 풀기' : '차단', () => { block(o, !blocked.has(o.id)); peopleSheet(); });
      add('신고', () => { block(o, true); const t = `신고 기록\n방: ${room}\n시각: ${new Date().toLocaleString('ko')}\n이름: ${o.name}\n` + log.filter(l => l.id === o.id).slice(-30).map(l => `${l.at.toTimeString().slice(0, 8)} ${l.text}`).join('\n'); navigator.clipboard?.writeText(t).then(() => toast('차단하고 대화 기록을 복사했어요. 방을 만든 분에게 전해 주세요.', 5), () => toast('차단했어요.')); closeSheet(); });
      b.append(r); });
    if (!people.size) b.append(el('p', '', '아직 혼자예요. 초대 링크를 보내 보세요.'));
  });
}
function block(o, on) { if (on) { blocked.add(o.id); voice.forget(o.id); o.bEl.hidden = true; if (dm === o.id) setDm(null); } else blocked.delete(o.id); }
$('who').onclick = peopleSheet;
$('share').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${room}`; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: '별빛마을', url }); await navigator.clipboard.writeText(url); toast('초대 링크를 복사했어요.'); } catch (e) { if (e.name !== 'AbortError') sheet('초대 링크', b => { const p = el('p', '', url); p.style.cssText = 'user-select:all;-webkit-user-select:all;overflow-wrap:anywhere'; b.append(p); }); } };
$('set').onclick = () => sheet('설정', b => { const sc = el('button', '', '소리 점검'); sc.onclick = soundSheet; b.append(sc);
  const slide = (t, val, max, f) => { b.append(el('b', 'cap', t)); const v = el('input'); v.type = 'range'; v.min = 0; v.max = max; v.step = .05; v.value = val; v.setAttribute('aria-label', t + ' 크기'); v.oninput = () => f(+v.value); b.append(v); };
  slide('친구 목소리', voice.vol, 1.5, v => { voice.vol = v; store.set('vVoice', v); }); if (moon) { slide('배경음악', moon.vol.mus, 1, v => moon.volumes({ mus: v })); slide('효과음과 자연 소리', moon.vol.fx, 1, v => moon.volumes({ fx: v })); } else slide('배경 소리', sound.vol, 1, v => { sound.volume(v); store.set('vol', v); });
  b.append(el('b', 'cap', '내 모습')); const r = el('div', 'row'); PEOPLE.forEach(([k, n]) => { const x = el('button', 'pick' + (k === me.av ? ' on' : '')), i = el('img'); x.style.padding = 0; x.setAttribute('aria-label', n); i.src = face(k); i.alt = ''; i.style.cssText = 'width:62px;height:75px'; x.append(i); x.onclick = () => { if (me.av !== k) { me.av = k; store.set('av', k); dress(me); push(); } r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r);
  const seg = (title, opts, cur, f) => { b.append(el('b', 'cap', title)); const r = el('div', 'seg'); opts.forEach(([k, n]) => { const x = el('button', k === cur ? 'on' : '', n); x.onclick = () => { f(k); r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r); }; seg('그래픽', [['auto', '자동'], ['high', '높음'], ['low', '낮음']], quality, k => { quality = k; store.set('q', k); lvl = k === 'low' ? 2 : 0; if (moon) return moon.setLevel(k); resize(); focus(); });
  if (moon) seg('멀미 줄이기', [[false, '끄기'], [true, '켜기']], !!store.get('calm'), k => store.set('calm', k));
  seg('조이스틱', [[true, '보이기'], [false, '숨기기']], !pad.classList.contains('off'), padShow);
  const o = el('button', '', '방에서 나가기'); o.style.marginTop = '10px'; o.onclick = () => leave(); b.append(o);
});
let toastT; function toast(t, s = 3) { let d = $('toast'); if (!d) { d = el('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.style.cssText = 'position:fixed;left:50%;top:calc(70px + var(--st));transform:translateX(-50%);background:var(--cream);color:var(--solid);padding:9px 15px;border-radius:13px;font-weight:600;max-width:90vw;width:max-content;z-index:9;pointer-events:none'; document.body.append(d); } d.textContent = t; d.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { d.hidden = true; }, s * 1000); }

/* ---------- 화면과 카메라 ---------- */
const cv = $('c'), g = cv.getContext('2d', { alpha: false }), cam = { x: 512, y: 560, z: 1 }, want = { x: 512, y: 560, z: 1 }; let quality = store.get('q') || 'auto', vw = 1, vh = 1, dpr = 1, lvl = quality === 'low' ? 2 : 0, loose = false, mark = null;
const MW = () => world.map?.w || SIZE, MH = () => world.map?.h || SIZE, least = () => Math.max(vw / MW(), vh / MH()), base = () => Math.max(least(), Math.max(vw, vh) / SIZE * (vh > vw ? 1.06 : 1));
let zoom = Math.min(3, Math.max(.3, store.get('zoom') || 1)); // 사람이 고른 화면 크기. 1이 기본
function zoomTo(z) { if (moon) return; want.z = Math.min(Math.min(3, base() * 2.2), Math.max(least(), z)); zoom = want.z / base(); store.set('zoom', zoom); hold(want); if (me && !loose) center(); zoomKeys(); }
function zoomKeys() { $('zout').disabled = want.z <= least() * 1.01; $('zin').disabled = want.z >= Math.min(3, base() * 2.2) * .99; }
$('zin').onclick = () => moon ? moon.zoom(1 / 1.25) : zoomTo(want.z * 1.25); $('zout').onclick = () => moon ? moon.zoom(1.25) : zoomTo(want.z / 1.25);
function resize() { vw = innerWidth; vh = innerHeight; dpr = Math.min([2, 1.4, 1][lvl], devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; want.z = base() * zoom; hold(want); Object.assign(cam, want); zoomKeys(); }
function hold(c) { c.z = Math.min(3, Math.max(least(), c.z)); const a = vw / 2 / c.z, b = vh / 2 / c.z; c.x = Math.min(MW() - a, Math.max(a, c.x)); const low = me ? (vh > vw ? 60 : 105) / c.z : 0; c.y = Math.min(MH() - b + low, Math.max(b - (me ? 26 / c.z : 0), c.y)); return c; }
const sx = x => (x - cam.x) * cam.z + vw / 2, sy = y => (y - cam.y) * cam.z + vh / 2, ux = x => (x - vw / 2) / cam.z + cam.x, uy = y => (y - vh / 2) / cam.z + cam.y;
// 앉으면 같이 앉은 모임이 보이게 한다
function focus() { if (!me || !world.map) return; loose = false; if (me.seat >= 0) { const q = groupOf(me.seat).map(j => world.seats[j]); want.x = (q.reduce((a, s) => a + s.x, 0) / q.length + world.seats[me.seat].x) / 2; want.y = q.reduce((a, s) => a + s.y, 0) / q.length; } else { want.x = me.x; want.y = me.y - 50 + lift(); } want.z = base() * zoom; hold(want); }
const lift = () => vh <= 560 && vw >= 560 ? 42 / want.z : 0; // 가로로 눕힌 휴대폰에서는 아래 버튼에 가리지 않게 조금 위에 둔다
// 내 시점: 걷는 동안 나를 화면 가운데 두고 천천히 부드럽게 따라간다. 손으로 끌어 둘러보는 동안에는 멈추고, 걸으면 돌아온다
function center() { if (me.seat >= 0 && me.there) return focus(); want.x = me.x; want.y = me.y - 50 + lift(); }
function follow(dt) {
  if (me && !loose && !(me.seat >= 0 && me.there)) center();
  hold(want); const k = 1 - Math.exp(-3 * dt), kz = 1 - Math.exp(-5 * dt); cam.z += (want.z - cam.z) * kz; cam.x += (want.x - cam.x) * k; cam.y += (want.y - cam.y) * k; hold(cam);
}

/* ---------- 조작 ---------- */
const keys = new Set(), touches = new Map(), DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }; let drag = null, running = false, lastTap = 0;
cv.addEventListener('pointerdown', e => { if (!me) return; document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); drag = touches.size === 1 ? { far: 0 } : null; });
cv.addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (touches.size === 1 && drag) { drag.far += Math.hypot(dx, dy); if (drag.far > 9) { loose = true; want.x -= dx / cam.z; want.y -= dy / cam.z; hold(want); cam.x = want.x; cam.y = want.y; } }
  
});
const up = e => { const d = drag; if (!touches.delete(e.pointerId)) return; drag = null; if (!touches.size && d && d.far <= 9 && e.type === 'pointerup') tap(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (me) zoomTo(want.z * Math.exp(-e.deltaY * .0013)); }, { passive: false });
const far = () => Math.max(1, .85 / cam.z); // 축소해도 장소 이름은 읽을 만하게
const door = (x, y) => { const m = world.map, L = [...(m.doors || []), ...(m.back ? [['plaza', ...m.spawn, '별빛 광장']] : [])]; return L.find(d => Math.hypot(d[1] - x, (d[2] - 34 * far() - y) * .8) < 40 * far()); };
function tap(X, Y) {
  const x = ux(X), y = uy(Y), d = door(x, y); if (d) return goMap(d[0]);
  const who = [...people.values()].filter(o => Math.abs(o.dx0 - x) < 26 && y < o.dy0 + 5 && y > o.dy0 - 108).sort((a, b) => b.dy0 - a.dy0)[0]; if (who) return peopleSheet();
  const used = taken(); let best = -1, bd = 34; world.seats.forEach((s, i) => { const q = Math.hypot(s.x - x, (s.y - 26 - y) * .9); if (!used.has(i) && q < bd) { bd = q; best = i; } }); const now = performance.now(); running = now - lastTap < 330; lastTap = now; if (best >= 0) return goSeat(best);
  const to = world.near(x, y); mark = to; loose = false; head(to, -1); drawActs();
}
addEventListener('keydown', e => { if (moon && !e.target.matches('input') && e.key !== 'Escape' && e.key !== 'Enter') return; if (e.target.matches('input')) { if (e.key === 'Escape') e.target.blur(); return; } if (e.key === 'Escape') return closeSheet(); if (!me || !$('sheet').hidden) return; if (DIR[e.code]) { keys.add(e.code); e.preventDefault(); } else if (e.key === 'Enter' && !e.target.matches('button')) { $('msg').focus(); e.preventDefault(); } else if (e.code === 'KeyE') sitToggle(); if (e.key === 'Shift') running = true; });
addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Shift') running = false; }); addEventListener('blur', () => { keys.clear(); letGo(); });

/* ---------- 움직임 ---------- */
let keyT = 0, stick = null, stickId = null; const pad = $('stick'), knob = pad.firstElementChild;
function aim(e) { const r = pad.getBoundingClientRect(), R = r.width / 2 - 14; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } knob.style.transform = `translate(${x * R}px,${y * R}px)`; stick = l > .18 ? [x, y] : null; pad.style.setProperty('--turn', x * 95 + 'deg'); if (!stick) halt(); }
function halt() { if (moon || !me || !me.way.length || gait === 1 && !stickId) return; const w = me.way[0], d = Math.hypot(w.x - me.x, w.y - me.y); if (me.seat < 0 && d > 9) head({ x: me.x + (w.x - me.x) / d * 8, y: me.y + (w.y - me.y) / d * 8 }, -1); }
function letGo() { if (stickId === null) return; if (stick) { stick = null; halt(); } stickId = null; gait = 1; pad.classList.remove('on'); knob.style.transform = ''; pad.style.setProperty('--turn', '0deg'); }
pad.addEventListener('pointerdown', e => { if (!me || stickId !== null) return; e.preventDefault(); document.activeElement?.blur?.(); pad.setPointerCapture(e.pointerId); stickId = e.pointerId; running = false; pad.classList.add('on'); aim(e); });
pad.addEventListener('pointermove', e => { if (e.pointerId === stickId) aim(e); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(k, e => { if (e.pointerId === stickId) letGo(); });
pad.addEventListener('contextmenu', e => e.preventDefault()); const padShow = on => { pad.classList.toggle('off', !on); store.set('pad', on); }; padShow(store.get('pad') ?? true);
function steer() { // 조이스틱과 방향키: 조금 앞을 목적지로 계속 정한다
  if (!keys.size && !stick || performance.now() - keyT < 110) return; keyT = performance.now(); let dx = 0, dy = 0; for (const k of keys) { dx += DIR[k][0]; dy += DIR[k][1]; } if (stick) [dx, dy] = stick; gait = stick ? .5 + .5 * Math.min(1, Math.hypot(dx, dy) * 1.15) : 1; const l = Math.hypot(dx, dy); if (!l) return; const far = running ? 60 : 38, a = Math.atan2(dy, dx); let to = null; for (const t of [0, .4, -.4, .8, -.8, 1.2, -1.2]) { const x = me.x + Math.cos(a + t) * far, y = me.y + Math.sin(a + t) * far * .8; if (world.free(x, y)) { to = { x, y }; break; } } if (!to) return; const was = me.seat; mark = null; loose = false; head(to, -1); if (was >= 0) drawActs();
}
function place(o, dt, now) {
  const s = o.seat >= 0 ? world.seats[o.seat] : null, ox = o.x, oyy = o.y; let left = 0, q = o; for (const w of o.way) { left += Math.hypot(w.x - q.x, w.y - q.y); q = w; }
  if (o.way.length && o.sit < .4) { const top = (keys.size || stick) && o === me ? o.pace : Math.min(o.pace || WALK, 45 + left * 5); o.vel = (o.vel || 0) + (top - (o.vel || 0)) * (1 - Math.exp(-14 * dt)); let step = o.vel * dt; while (step > 0 && o.way.length) { const w = o.way[0], d = Math.hypot(w.x - o.x, w.y - o.y); if (d <= step + .3) { o.x = w.x; o.y = w.y; step -= d; o.way.shift(); } else { o.x += (w.x - o.x) / d * step; o.y += (w.y - o.y) / d * step; step = 0; } } }
  else if (!o.way.length) o.vel = 0;
  if (!o.way.length && o === me && mark) mark = null; if (!o.way.length && s && !o.there) { o.there = true; o.last = o.seat; if (o === me && !loose) focus(); }
  const mv = Math.hypot(o.x - ox, o.y - oyy) / Math.max(dt, .001); if (mv > 8) o.dx = (o.x - ox) / Math.max(.01, Math.hypot(o.x - ox, o.y - oyy)); o.speed += (Math.min(mv, 260) / WALK - o.speed) * (1 - Math.exp(-15 * dt));
  o.sit = Math.min(1, Math.max(0, o.sit + (s && o.there ? dt * 2.4 : -dt * 3.4))); const e = o.sit * o.sit * (3 - 2 * o.sit), p = world.seats[o.last ?? 0], bend = p.sit ? e : 0; o.dx0 = o.x + (p.x - o.x) * e; o.dy0 = o.y + (p.y - o.y) * e - Math.sin(e * Math.PI) * (p.sit ? 9 : 0);
  const pal = partner(o, now), lv = o === me ? (voice.level && !voice.muted ? voice.level() : 0) : voice.levelOf(o.id), typed = o.chatUntil > now ? .5 + .4 * Math.abs(Math.sin(now * 7)) : 0, was = o.talk > .15;
  o.talk += (Math.max(typed, Math.min(1, Math.max(0, lv - .012) * 9)) - o.talk) * Math.min(1, dt * 18); if (lv > .03) { o.spoke = now; o.voiced = now; } if (was !== o.talk > .15) nameTag(o); if (o.emoteUntil < now) o.emote = null; if (o.moodUntil < now) o.mood = null; if (o.iconUntil < now) o.icon = null;
  const onStage = o.sit > .9 && !p.sit && world.map.club && !(o.talk > .1); // 무대에 서면 저절로 춤춘다
  o.hero.update(dt, { speed: o.way.length ? o.speed : 0, run: o.speed > 1.35, dx: o.dx, sit: bend, look: pal && o.speed < .3 ? Math.max(-1, Math.min(1, ((pal.dx0 ?? pal.x) - o.dx0) / 70)) : null, talk: o.talk, listen: pal && now - pal.spoke < 1.6 && now - o.spoke > 1, emote: o.speed > .3 ? null : o.emote || (onStage ? 'dance' : null), since: now - (o.emoteAt || 0), mood: o.mood, sip: o.sipUntil > now, prop: o.prop });
}
// 누구를 볼까: 방금 말한 사람, 아니면 가까운 사람
function partner(o, now) { let best = null, top = 0; for (const p of all()) { if (p === o) continue; const d = dist(o, p); if (d > 5) continue; const v = 2 / (1 + d) + (now - p.spoke < 3 ? 4 : 0) + (p === o.mate ? .5 : 0); if (v > top) { top = v; best = p; } } return o.mate = best; }

/* ---------- 이름, 말풍선, 머리 위 표시 ---------- */
function tags(now) {
  const box = [];
  for (const o of all()) {
    if (o.dx0 == null) continue; const x = sx(o.dx0), y = sy(o.dy0), n = o.nEl, w = Math.max(50, (o.sit > .5 ? 58 : 110) * cam.z) | 0; if (o.nw !== w) { o.nw = w; n.style.maxWidth = w + 'px'; } n.style.transform = `translate(${x.toFixed(1)}px,${(y + 5 * cam.z).toFixed(1)}px) translateX(-50%)`; n.style.zIndex = Math.round(o.dy0);
    if (o.bUntil < now) { o.bEl.hidden = true; o.bUntil = 1e9; } const on = !o.bEl.hidden; o.tag.style.visibility = on ? '' : 'hidden'; if (!on) { o.ty = null; continue; }
    const W2 = o.tag.offsetWidth, H2 = o.tag.offsetHeight; box.push({ o, x: Math.min(vw - W2 / 2 - 6, Math.max(W2 / 2 + 6, x)), y: y - (o.sit > .5 ? 100 : 118) * cam.z, w: W2, h: H2 });
  }
  box.sort((a, b) => b.y - a.y).forEach((b, i) => { for (let n = 0; n < 8; n++) { const c = box.slice(0, i).find(c => Math.abs(b.x - c.x) < (b.w + c.w) / 2 && b.y > c.y - c.h - 6 && b.y - b.h < c.y); if (!c) break; b.y = c.y - c.h - 8; } b.y = Math.max(b.h + 64, b.y); const o = b.o; o.ty = o.ty == null ? b.y : o.ty + (b.y - o.ty) * .3; o.tag.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px,${(o.ty - b.h).toFixed(1)}px)`; o.tag.style.zIndex = 2000 + Math.round(b.y); });
}

/* ---------- 그리기 ---------- */
let last = performance.now(), acc = 0, cnt = 0;
function icons(now) { // 말하는 중 > 감정 > 마이크 꺼짐
  for (const o of all()) {
    if (o.dx0 == null || !o.bEl.hidden && o.bUntil < 1e8) continue; const k = o.voiced && now - o.voiced < .5 ? 'voice' : o.icon || (world.map.club && o.hero.em === 'dance' ? 'music' : null); if (!k) { o.ik = null; continue; } if (o.ik !== k) { o.ik = k; o.iAt = now; } const i = ICON[k]; if (!i.complete || !i.naturalWidth) continue;
    const a = Math.min(1, (now - o.iAt) / .18), z = 25 * (a < 1 ? .6 + .55 * a : 1) * (k === 'voice' ? 1 + Math.min(.3, o.talk * .3) : 1), y = o.dy0 - (o.sit > .5 && world.seats[o.last]?.sit ? 100 : 116) - 14 + Math.sin(now * 3 + o.x) * 2; g.drawImage(i, o.dx0 - z / 2, y - z / 2, z, z);
  }
}
function pins(now) {
  const m = world.map, L = [...(m.doors || []), ...(m.back ? [['plaza', ...m.spawn, '별빛 광장']] : [])], i = ICON.pin; for (const [, x, y, n] of L) { const k = far(); g.save(); g.translate(x, y); g.scale(k, k); g.translate(-x, -y); const b = Math.abs(Math.sin(now * 2.4 + x)) * 6; g.fillStyle = 'rgba(255,120,170,.28)'; g.beginPath(); g.ellipse(x, y, 17 - b * .6, 6.5 - b * .2, 0, 0, 7); g.fill(); if (i.complete && i.naturalWidth) g.drawImage(i, x - 15, y - 36 - b, 30, 30); g.font = '700 12.5px system-ui,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = 'rgba(28,14,48,.85)'; g.strokeText(n, x, y + 17); g.fillStyle = '#fff1dd'; g.fillText(n, x, y + 17); g.restore(); }
}
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000, dt = Math.min(.06, Math.max(.001, raw)); last = t; if (!world.map || document.hidden || moon) return; const now = t / 1000, low = lvl > 1; world.beat *= Math.exp(-6 * dt); const loud = Math.max(0, ...all().map(o => o.talk)); if (loud > world.beat) world.beat = loud;
  if (me) { steer(); for (const o of all()) place(o, dt, now); } else { want.x = MW() / 2 + Math.sin(now * .12) * MW() * .08; want.y = MH() * .5; } follow(dt);
  g.setTransform(cam.z * dpr, 0, 0, cam.z * dpr, (vw / 2 - cam.x * cam.z) * dpr, (vh / 2 - cam.y * cam.z) * dpr); g.fillStyle = '#150a28'; g.fillRect(ux(0), uy(0), vw / cam.z, vh / cam.z); world.under(g, now, low);
  if (mark) { const k = 1 + Math.sin(now * 6) * .1; g.strokeStyle = '#fff1dd'; g.lineWidth = 3; g.beginPath(); g.ellipse(mark.x, mark.y, 15 * k, 6.5 * k, 0, 0, 7); g.stroke(); }
  if (me) { const used = taken(); world.seats.forEach((s, i) => { if (used.has(i) || me.seat === i && me.there) return; const hot = me.seat === i, k = 1 + Math.sin(now * 3 + i) * .08; if (!s.sit || hot || me.seat < 0) { g.strokeStyle = hot ? '#ff8fb4' : 'rgba(255,241,221,.65)'; g.lineWidth = hot ? 3.4 : 2; g.beginPath(); g.ellipse(s.x, s.sit ? s.y - 19 : s.y, 15 * k, 6.5 * k, 0, 0, 7); if (!s.sit) g.stroke(); else s.dot = hot ? 2 : 1; } else s.dot = 0; }); }
  const l = ux(0) - 60, r = ux(vw) + 60, tp = uy(0) - 20, bt = uy(vh) + 130, L = world.items.map(i => [i.sort, () => world.item(g, i)]);
  for (const o of all()) if (o.dx0 != null && o.dx0 > l && o.dx0 < r && o.dy0 > tp && o.dy0 < bt) L.push([o.sit > .4 ? world.seats[o.last ?? 0].z : o.dy0, () => { const a = o.pop ? Math.min(1, (performance.now() - o.pop) / 350) : 1; o.hero.draw(g, o.dx0, o.dy0, a < 1 ? 1 - (1 - a) ** 2 * (1 - 2.2 * a) : 1); }]);
  L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); if (me) world.seats.forEach((s, i) => { if (!s.sit || !s.dot || people.size && taken().has(i) || me.seat === i && me.there) return; const y = s.y - 40 + Math.sin(now * 3 + i) * 2; g.fillStyle = s.dot > 1 ? '#ff8fb4' : 'rgba(255,241,221,.88)'; g.strokeStyle = 'rgba(28,14,48,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(s.x - 6, y - 5); g.lineTo(s.x + 6, y - 5); g.lineTo(s.x, y + 4); g.closePath(); g.fill(); g.stroke(); });
  world.over(g, now, low); if (me) { pins(now); icons(now); tags(now); }
  acc += raw; cnt++; if (acc > 3) { const f = cnt / acc; acc = cnt = 0; if (quality === 'auto' && f < 26 && lvl < 2) { lvl++; const c = { ...want }; resize(); Object.assign(want, hold(c)); } } // 느리면 해상도와 효과를 줄인다
}
setInterval(() => { // 음성 거리와 안내. 화면이 가려져도 돈다
  if (!me) return; const on = [], wait = []; let ask = false, talk = false;
  for (const o of people.values()) { const D = dist(me, o); const r = voice.tune(o, moon && here(o) ? Math.min(D, 10.8) : D, moon ? moon.side(o) : ((o.dx0 || 0) - (me.dx0 || 0)) / 420, me.id, ice, blocked.has(o.id)); links.set(o.id, r); ask ||= r.ask; talk ||= voice.levelOf(o.id) > .02; if (r.hear && here(o)) (o.muted ? wait : on).push(o.name); }
  voice.relay = ask; sound.duck(talk); { const lv = voice.mic && !voice.muted ? Math.min(1, voice.level() * 9) : 0; $('mic').style.boxShadow = lv > .12 ? `0 0 0 ${(2 + lv * 6).toFixed(1)}px rgba(255,243,224,.75)` : ''; }
  $('who').textContent = `${people.size + 1}명`; if (bus?.readyState !== 1) return;
  const who = a => a.length > 3 ? `${a.slice(0, 2).join(', ')} 외 ${a.length - 2}명과` : `${a.join(', ')} 님과`; const t = on.length ? (voice.mic && !voice.muted ? `${who(on)} 이야기할 수 있어요` : `${on[0]} 님이 들려요. 내 마이크는 꺼져 있어요`) : wait.length ? `${wait[0]} 님 마이크가 꺼져 있어요` : people.size && !beside().length ? `${[...people.values()][0].name} 님은 ${moon ? '별빛마을' : MOON.name}에 있어요` : people.size ? '가까이 가면 목소리가 들려요' : '초대 링크를 보내 친구를 불러 보세요'; if ($('near').textContent !== t) $('near').textContent = t;
}, 200);
document.addEventListener('visibilitychange', () => { if (!document.hidden && inside) voice.ac?.resume(); }); for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, () => { if (inside && voice.ac && voice.ac.state !== 'running') voice.ac.resume(); }); // iPhone은 손을 뗄 때만 소리를 다시 켤 수 있다
window.madang = { goMoon, goStar, get moon() { return moon; }, world, people, voice, cam, act: doAct, sit: sitToggle, goSeat, goMap, tap, get me() { return me; }, get mapId() { return mapId; }, get lvl() { return lvl; } }; // 점검용
voice.vol = store.get('vVoice') ?? 1; resize(); addEventListener('resize', () => { if (moon) return; const c = me && !loose; resize(); if (c) focus(); });
const ready = goMap('plaza'); ready.then(() => { requestAnimationFrame(frame); if (world.map) { $('go').textContent = '마이크 켜고 들어가기'; $('go').disabled = $('goQuiet').disabled = false; } else $('go').textContent = '불러오지 못했어요. 새로고침해 주세요'; });
