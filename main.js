import { Doll, PEOPLE, EMOTES, portrait } from './doll.js';
import { Room, MAPS, SEATS, W, H, M, keep, route, groupOf, thumb } from './room.js';
import { RoomBus } from './bus.js';
import { Voice, HEAR } from './voice.js';
import { Sound } from './sound.js';

const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const store = { get: k => { try { return JSON.parse(localStorage.getItem('madang') || '{}')[k]; } catch { return undefined; } }, set: (k, v) => { try { const o = JSON.parse(localStorage.getItem('madang') || '{}'); o[k] = v; localStorage.setItem('madang', JSON.stringify(o)); } catch {} } };

/* ---------- 상태 ---------- */
const WALK = 175, RUN = 300; // 1초에 가는 거리
const world = new Room(), sound = new Sound(), people = new Map(), blocked = new Set(), log = [];
let me = null, bus = null, inside = false, ice = [], retry = 0, dm = null, mapId = 'cafe', board = ['', 0], meters = 0;
const voice = new Voice((id, d) => tell({ t: 'signal', to: id, data: d }));
const tell = o => { if (bus?.readyState === 1) bus.send(JSON.stringify(o)); };
const room = (() => { let r = (new URLSearchParams(location.search).get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24); if (!r) { r = [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join(''); history.replaceState(null, '', '?room=' + r); } return r; })();

/* ---------- 맵마다 할 수 있는 일 ---------- */
const PROPS = new Set(['cup', 'can', 'noodle', 'mallow', 'book']);
const ACTS = {
  cafe: [['cup', '커피 마시기'], ['book', '책 보기']], park: [['can', '음료 마시기']], class: [['board', '칠판에 쓰기'], ['bell', '종 울리기'], ['book', '책 보기']], office: [['cup', '커피 마시기'], ['can', '음료 뽑기']], home: [['cup', '차 마시기'], ['book', '책 보기']],
  store: [['noodle', '컵라면 먹기'], ['can', '음료 마시기']], roof: [['cup', '차 마시기'], ['can', '음료 마시기']], beach: [['can', '음료 마시기']], camp: [['mallow', '마시멜로 굽기'], ['cup', '코코아 마시기']], subway: [['book', '책 보기'], ['can', '음료 마시기']],
};

/* ---------- 사람 ---------- */
function spawn(p, mine) {
  const o = { ...p, path: [[performance.now(), p.u, p.v]], x: p.u * W, y: p.v * H, sit: 0, speed: 0, yaw: 0, talk: 0, spoke: -9, chatUntil: 0, emoteUntil: 0, moodUntil: 0, sipUntil: 0, doll: new Doll(p.av) };
  if (p.seat >= 0) { o.sit = 1; o.last = p.seat; } o.pop = mine ? 0 : performance.now();
  const t = o.tag = el('div', 'tag'); o.bEl = el('div', 'b'); o.eEl = el('div', 'e'); o.bEl.hidden = o.eEl.hidden = true; t.append(o.eEl, o.bEl); o.nEl = el('div', 'n'); $('tags').append(o.nEl, t); if (mine) o.isMe = true; nameTag(o); return o;
}
const dress = o => o.doll.set(o.av);
function nameTag(o) { o.nEl.textContent = o.name; o.nEl.className = 'n' + (o.isMe ? ' me' : '') + (o.muted ? ' mute' : '') + (o.talk > .15 ? ' on' : ''); }
function wipe(o) { o.tag.remove(); o.nEl.remove(); }
function remove(id) { const o = people.get(id); if (!o) return; voice.forget(id); wipe(o); people.delete(id); if (dm === id) setDm(null); }
const spot = o => o.seat >= 0 ? SEATS[o.seat] : { x: o.u * W, y: o.v * H }; // 모두에게 같은 자리
const dist = (a, b) => { const p = spot(a), q = spot(b); return Math.hypot(p.x - q.x, (p.y - q.y) * 1.2) / M; };
const all = () => me ? [me, ...people.values()] : [];

/* ---------- 입장 ---------- */
const pics = {}, mapPic = id => pics[id] ||= thumb(id);
const pick = (name, v, src, label, on) => { const l = el('label', 'pick'), i = el('input'), im = el('img'); i.type = 'radio'; i.name = name; i.value = v; i.checked = on; i.setAttribute('aria-label', label); im.src = src; im.alt = ''; l.append(i, im); if (name === 'map') l.append(el('span', '', label)); return l; };
const av0 = PEOPLE.some(p => p[0] === store.get('av')) ? store.get('av') : PEOPLE[Math.random() * PEOPLE.length | 0][0]; mapId = MAPS.some(m => m.id === store.get('map')) ? store.get('map') : 'cafe';
const faces = Object.fromEntries(PEOPLE.map(([k]) => [k, portrait(k)]));
PEOPLE.forEach(([k, n]) => $('avs').append(pick('av', k, faces[k], n, k === av0)));
MAPS.forEach(m => $('maps0').append(pick('map', m.id, mapPic(m.id), m.name, m.id === mapId)));
$('name').value = store.get('name') || '';
$('maps0').onchange = e => goMap(e.target.value);
$('join').onsubmit = async e => {
  e.preventDefault(); const quiet = e.submitter?.value === 'quiet', f = $('join').elements;
  $('err').textContent = ''; $('go').disabled = $('goQuiet').disabled = true;
  const p = { name: $('name').value.trim(), av: f.av.value, u: .5 + (Math.random() - .5) * .3, v: .955 }; store.set('name', p.name); store.set('av', p.av);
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
    const old = me; retry = 0; ice = m.iceServers; m.people.forEach(p => { people.set(p.id, spawn(p)); chalk(p); });
    if (old) { old.id = m.me.id; if (old.seat >= 0 && taken().has(old.seat)) stand(); push(); } else { me = spawn(m.me, true); me.muted = !voice.mic || voice.muted; }
    $('join').hidden = true; document.querySelectorAll('.in').forEach(x => { x.hidden = false; }); syncMic(); setDm(null); if (!old) { focus(); drawActs(); toast('의자나 소파를 누르면 그 자리에 가서 앉아요.', 5); setTimeout(() => { if (me && me.seat < 0 && !me.way.length) goSeat(bestSeat()); }, 700); } if (micHelp) { micHelp = false; soundSheet(); }
  } else if (m.t === 'enter') { people.set(m.p.id, spawn(m.p)); chalk(m.p); note(`${m.p.name} 님이 들어왔어요.`); }
  else if (m.t === 'exit') { const o = people.get(m.id); if (o) note(`${o.name} 님이 나갔어요.`); remove(m.id); }
  else if (m.t === 'state') {
    const o = people.get(m.p.id); if (!o) return; const { u, v, ts, ...rest } = m.p, av = o.av, seat = o.seat; Object.assign(o, rest); trail(o, m.p); if (av !== o.av) dress(o); if (seat !== o.seat) { o.seatAt = performance.now(); drawActs(); } nameTag(o); chalk(m.p);
    if (o.seat >= 0 && (o.seat === me.seat && o.id < me.id || o.seat === me.to && me.seat < 0)) { stand(); toast('다른 분이 먼저 앉아서 옆자리로 갈게요.'); goSeat(bestSeat()); }
  } else if (m.t === 'chat') { const o = people.get(m.from); if (o && !blocked.has(o.id)) speak(o, m.text, m.dm); }
  else if (m.t === 'act') { const o = people.get(m.from); if (o && !blocked.has(o.id)) act(o, m.k); }
  else if (m.t === 'signal') { if (people.has(m.from) && !blocked.has(m.from)) voice.signal(m.from, m.data, me.id, ice); }
}
let pushT = 0, dirty = false; const push = () => { dirty = true; };
// 위치를 계산한 바로 그 순간의 시각. 움직이는 동안은 화면을 그린 시각을 쓴다
const stamp = () => me.moving && performance.now() - me.at < 100 ? me.at : performance.now();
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
  if (me) { wipe(me); me = null; } retry = 0; keys.clear(); log.length = 0;
  document.querySelectorAll('.in').forEach(x => { x.hidden = true; }); closeSheet(); $('join').hidden = false; $('go').disabled = $('goQuiet').disabled = false; $('err').textContent = msg;
}
addEventListener('pagehide', () => { if (bus?.readyState === 1) bus.close(); });

/* ---------- 맵 ---------- */
function goMap(id) {
  mapId = id; store.set('map', id); $('fade').classList.add('on');
  setTimeout(() => { if (id !== mapId) return; const flip = !!world.map?.flip; world.load(id, res()); if (flip !== !!world.map.flip) { cam.x = W - cam.x; want.x = W - want.x; all().forEach(o => { o.yaw = -o.yaw; o.doll.yaw = -o.doll.yaw; }); } $('mapName').textContent = world.map.name; sound.play(id); drawActs(); $('fade').classList.remove('on'); }, 230);
}
function chalk(p) { if (p.board && p.board[1] > board[1]) board = p.board; }

/* ---------- 앉기 ---------- */
const taken = () => new Set([...people.values()].map(o => o.seat).filter(i => i >= 0));
// 사람이 있는 모임의 빈자리를 먼저, 없으면 소파
function bestSeat() {
  const used = taken(), here = { x: me.u * W, y: me.v * H }; let best = -1, top = -1e9;
  SEATS.forEach((s, i) => { if (used.has(i)) return; const mates = groupOf(i).filter(j => used.has(j)).length, near = Math.min(...[...used].map(j => Math.hypot(SEATS[j].x - s.x, SEATS[j].y - s.y)), 900); const v = mates * 300 - near * .5 + (i < 7 ? 120 : 0) + (i === 1 ? 40 : 0) - Math.hypot(s.x - here.x, s.y - here.y) * .05; if (v > top) { top = v; best = i; } }); return best;
}
function goSeat(i) { if (!me || i < 0) return toast('빈자리가 없어요.'); if (me.seat === i) return; const from = stand(), s = SEATS[i]; me.to = i; me.way = route(from, { x: s.ax, y: s.ay }); mark = null; loose = false; drawActs(); }
function stand() { if (me.seat >= 0) { me.seat = -1; push(); } me.to = -1; me.way = []; drawActs(); return { x: me.u * W, y: me.v * H }; }
function sitToggle() {
  if (!me) return; if (me.seat >= 0) return stand(); const used = taken(), p = { x: me.u * W, y: me.v * H }; let best = -1, bd = 1e9;
  SEATS.forEach((s, i) => { const d = Math.hypot(s.ax - p.x, s.ay - p.y); if (!used.has(i) && d < bd) { bd = d; best = i; } }); goSeat(best);
}

/* ---------- 행동 ---------- */
function act(o, k) {
  const now = performance.now() / 1000; if (k === 'sip') { o.sipUntil = now + 14; return; } if (!EMOTES[k]) return;
  o.emote = k; o.emoteAt = now; o.emoteUntil = now + EMOTES[k][1]; o.eEl.textContent = EMOTES[k][0]; o.eEl.hidden = false; o.eUntil = now + Math.min(3, EMOTES[k][1]);
}
function doAct(k) {
  if (!me) return;
  if (EMOTES[k]) { act(me, k); tell({ t: 'act', k }); }
  else if (PROPS.has(k)) { me.prop = me.prop === k ? '' : k; push(); if (me.prop && k !== 'mallow' && k !== 'book') { act(me, 'sip'); tell({ t: 'act', k: 'sip' }); } }
  else if (k === 'bell') sound.bell();
  else if (k === 'board') { sheet('칠판에 쓰기', b => { const f = el('form', 'seg'), i = el('input'), s = el('button', 'on', '쓰기'); i.maxLength = 40; i.value = board[0]; i.id = 'chalkText'; i.style.cssText = 'flex:1;height:46px;border-radius:14px;border:1px solid var(--line);background:rgba(255,255,255,.08);padding:0 14px;font-size:16px'; i.setAttribute('aria-label', '칠판 글'); f.append(i, s); f.onsubmit = e => { e.preventDefault(); board = me.board = [i.value.trim(), Date.now()]; push(); closeSheet(); }; b.append(f, el('p', '', '40자까지. 교실 배경인 사람 모두에게 보여요.')); setTimeout(() => i.focus(), 50); }); }
  drawActs();
}
function drawActs() {
  const b = $('acts'); b.replaceChildren(); if (!me) return; const add = (t, f, on) => { const x = el('button', on ? 'on' : '', t); x.type = 'button'; x.onclick = f; b.append(x); };
  add(me.seat >= 0 ? '일어서기' : '앉기', sitToggle, me.seat >= 0); add('인사', () => doAct('wave')); add('감정 표현', emoteSheet);
  for (const [k, n] of ACTS[mapId] || []) add(PROPS.has(k) && me.prop === k ? '내려놓기' : n, () => doAct(k), PROPS.has(k) && me.prop === k); add('대화 기록', logSheet);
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
$('mapBtn').onclick = () => sheet('내 배경', b => { b.append(el('p', '', '나에게만 바뀌어 보여요. 같이 있는 사람은 그대로예요.')); const g = el('div', 'grid'); MAPS.forEach(m => { const x = el('button', 'pick' + (m.id === mapId ? ' on' : '')), i = el('img'); x.style.padding = 0; i.src = mapPic(m.id); i.alt = ''; x.append(i, el('span', '', m.name)); x.onclick = () => { closeSheet(); goMap(m.id); }; g.append(x); }); b.append(g); });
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
$('set').onclick = () => sheet('설정', b => { const sc = el('button', '', '소리 점검'); sc.onclick = soundSheet; b.append(sc);
  b.append(el('b', 'cap', '배경 소리')); const v = el('input'); v.type = 'range'; v.min = 0; v.max = 1; v.step = .05; v.value = sound.vol; v.setAttribute('aria-label', '배경 소리 크기'); v.oninput = () => { sound.volume(+v.value); store.set('vol', +v.value); }; b.append(v);
  b.append(el('b', 'cap', '내 모습')); const r = el('div', 'row'); PEOPLE.forEach(([k, n]) => { const x = el('button', 'pick' + (k === me.av ? ' on' : '')), i = el('img'); x.style.padding = 0; x.setAttribute('aria-label', n); i.src = faces[k]; i.alt = ''; i.style.cssText = 'width:62px;height:75px'; x.append(i); x.onclick = () => { if (me.av !== k) { me.av = k; store.set('av', k); dress(me); push(); } r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r);
  const o = el('button', '', '방에서 나가기'); o.style.marginTop = '10px'; o.onclick = () => leave(); b.append(o);
});
let toastT; function toast(t, s = 3) { let d = $('toast'); if (!d) { d = el('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.style.cssText = 'position:fixed;left:50%;top:calc(70px + var(--st));transform:translateX(-50%);background:var(--cream);color:var(--solid);padding:9px 15px;border-radius:13px;font-weight:600;max-width:90vw;width:max-content;z-index:9;pointer-events:none'; document.body.append(d); } d.textContent = t; d.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { d.hidden = true; }, s * 1000); }

/* ---------- 화면과 카메라 ---------- */
const cv = $('c'), g = cv.getContext('2d'), cam = { x: 750, y: 640, z: .6 }, want = { x: 750, y: 640, z: .6 }; let vw = 1, vh = 1, dpr = 1, lvl = 0, loose = false, mark = null;
const tall = () => vh > vw, base = () => tall() ? vh / 1330 : Math.max(vh / 1010, vw / 2000), least = () => Math.max(vw / (W + 560), vh / (H + 620)), oy = () => (vh - (tall() ? 120 : 90)) / 2, res = () => Math.min(lvl ? 1 : 1.6, Math.max(.8, base() * Math.min(2, devicePixelRatio || 1)));
function resize() { vw = innerWidth; vh = innerHeight; dpr = Math.min([2, 1.4, 1][lvl], devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; want.z = cam.z = base(); hold(want); Object.assign(cam, want); }
function hold(c) { c.z = Math.min(2.2, Math.max(least(), c.z)); const a = vw / 2 / c.z, t = oy() / c.z, b = (vh - oy()) / c.z, lx = a - 60, rx = W + 60 - a, ty = t - 215, by = H + 60 + (tall() ? 130 : 70) / c.z - b; c.x = lx > rx ? W / 2 : Math.min(rx, Math.max(lx, c.x)); c.y = ty > by ? (ty + by) / 2 : Math.min(by, Math.max(ty, c.y)); return c; }
const sx = x => (x - cam.x) * cam.z + vw / 2, sy = y => (y - cam.y) * cam.z + oy(), ux = x => (x - vw / 2) / cam.z + cam.x, uy = y => (y - oy()) / cam.z + cam.y;
// 앉으면 같이 앉은 모임이 한눈에 들어오게 한다
function focus() { if (!me) return; const i = me.seat; loose = false; if (i >= 0) { const q = groupOf(i).map(j => SEATS[j]), mid = { x: q.reduce((a, s) => a + s.x, 0) / q.length, y: q.reduce((a, s) => a + s.y, 0) / q.length }; want.x = world.fx(mid.x); want.y = mid.y - 30; } else { want.x = world.fx(me.u * W); want.y = me.v * H - 60; } want.z = base(); hold(want); }
function follow(dt) {
  if (me && !loose && me.moving) { const px = world.fx(me.x), hw = vw / 2 / cam.z * .34, hh = vh / 2 / cam.z * .3, dx = px - want.x, dy = me.y - 60 - want.y; if (Math.abs(dx) > hw) want.x = px - Math.sign(dx) * hw; if (Math.abs(dy) > hh) want.y = me.y - 60 - Math.sign(dy) * hh; }
  hold(want); const k = 1 - Math.exp(-7 * dt); cam.x += (want.x - cam.x) * k; cam.y += (want.y - cam.y) * k; cam.z += (want.z - cam.z) * k;
}

/* ---------- 조작 ---------- */
const keys = new Set(), touches = new Map(), DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }; let drag = null, pinch = 0, running = false, lastTap = 0;
cv.addEventListener('pointerdown', e => { if (!me) return; document.activeElement?.blur?.(); cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, [e.clientX, e.clientY]); drag = touches.size === 1 ? { far: 0 } : null; pinch = 0; });
cv.addEventListener('pointermove', e => {
  const p = touches.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (touches.size === 1 && drag) { drag.far += Math.hypot(dx, dy); if (drag.far > 9) { loose = true; want.x -= dx / cam.z; want.y -= dy / cam.z; hold(want); cam.x = want.x; cam.y = want.y; } }
  else if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { want.z *= d / pinch; loose = true; hold(want); } pinch = d; }
});
const up = e => { const d = drag; if (!touches.delete(e.pointerId)) return; drag = null; pinch = 0; if (!touches.size && d && d.far <= 9 && e.type === 'pointerup') tap(e.clientX, e.clientY); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { e.preventDefault(); if (me) { want.z *= Math.exp(-e.deltaY * .0013); loose = true; hold(want); } }, { passive: false });
function tap(X, Y) {
  const x = world.fx(ux(X)), y = uy(Y); // 공용 좌표
  const who = [...people.values()].filter(o => Math.abs(o.x - x) < 44 && y < o.y + 6 && y > o.y - 142).sort((a, b) => b.y - a.y)[0]; if (who) return peopleSheet();
  const used = taken(); let best = -1, bd = 62; SEATS.forEach((s, i) => { const d = Math.hypot(s.x - x, (s.y - 34 - y) * .9); if (!used.has(i) && d < bd) { bd = d; best = i; } }); if (best >= 0) return goSeat(best);
  const now = performance.now(); running = now - lastTap < 330; lastTap = now; const from = stand(), to = keep({ x, y }); me.way = route(from, to); mark = to; loose = false;
}
addEventListener('keydown', e => { if (e.target.matches('input')) { if (e.key === 'Escape') e.target.blur(); return; } if (e.key === 'Escape') return closeSheet(); if (!me || !$('sheet').hidden) return; if (DIR[e.code]) { keys.add(e.code); e.preventDefault(); } else if (e.key === 'Enter' && !e.target.matches('button')) { $('msg').focus(); e.preventDefault(); } else if (e.code === 'KeyE') sitToggle(); if (e.key === 'Shift') running = true; });
addEventListener('keyup', e => { keys.delete(e.code); if (e.key === 'Shift') running = false; }); addEventListener('blur', () => keys.clear());

/* ---------- 움직임 ---------- */
function walk(dt) { // 내 이동
  me.way ||= []; let dx = 0, dy = 0; for (const k of keys) { dx += DIR[k][0]; dy += DIR[k][1]; } const p = { x: me.u * W, y: me.v * H }, top = running ? RUN : WALK; let vx = 0, vy = 0;
  if (dx || dy) { if (me.seat >= 0 || me.way.length) { stand(); mark = null; } const l = Math.hypot(dx, dy); vx = dx / l * (world.map.flip ? -1 : 1); vy = dy / l; loose = false; }
  else if (me.way.length) { const q = me.way[0], d = Math.hypot(q.x - p.x, q.y - p.y); if (d < 5) { me.way.shift(); if (!me.way.length) { p.x = q.x; p.y = q.y; mark = null; running = false; if (me.to >= 0) { const i = me.to; me.to = -1; if (taken().has(i)) goSeat(bestSeat()); else { me.seat = i; me.u = SEATS[i].ax / W; me.v = SEATS[i].ay / H; push(); focus(); drawActs(); } me.vel = 0; return; } } } if (me.way.length) { const n = me.way[0], e = Math.hypot(n.x - p.x, n.y - p.y) || 1; vx = (n.x - p.x) / e; vy = (n.y - p.y) / e; } }
  const go = vx || vy, left = me.way.length ? me.way.reduce((a, q) => [q, a[1] + Math.hypot(q.x - a[0].x, q.y - a[0].y)], [p, 0])[1] : 1e9, cap = go ? Math.min(top, 70 + left * 5) : 0; me.vel = (me.vel || 0) + (cap - (me.vel || 0)) * (1 - Math.exp(-(go ? 16 : 22) * dt)); if (go) me.dir = [vx, vy]; me.moving = me.vel > 6; me.run = running && me.moving; if (!me.moving || me.sit > .35) return;
  let step = me.vel * dt; if (me.way.length) step = Math.min(step, Math.hypot(me.way[0].x - p.x, me.way[0].y - p.y)); p.x += me.dir[0] * step; p.y += me.dir[1] * step; if (!me.way.length) keep(p); me.u = p.x / W; me.v = p.y / H; me.at = last; push();
}
function place(o, dt, now) {
  const ox = o.gx ?? o.u * W, oyy = o.gy ?? o.v * H; let x = o.u * W, y = o.v * H;
  if (o !== me) { // 받은 위치 사이를 조금 늦게 이어 그려 끊김이 없게 한다
    const q = o.path, aim = Math.min(420, (performance.now() - (o.direct || -1e9) < 1500 ? 45 : 110) + (o.jit ?? 60)); o.delay = (o.delay ?? aim) + (aim - (o.delay ?? aim)) * Math.min(1, dt * 3); const at = performance.now() - o.delay; let i = q.length - 1; while (i > 0 && q[i][0] > at) i--; const a = q[i], b = q[i + 1]; let u = a[1], v = a[2];
    if (b) { const span = Math.min(b[0] - a[0], 160), k = Math.min(1, Math.max(0, (at - (b[0] - span)) / Math.max(1, span))); u += (b[1] - u) * k; v += (b[2] - v) * k; } const gap = Math.hypot(u * W - ox, v * H - oyy), k = 1 - Math.exp(-24 * dt); x = ox + (u * W - ox) * k; y = oyy + (v * H - oyy) * k; if (gap > 700) { x = u * W; y = v * H; }
  }
  o.gx = x; o.gy = y; const mv = Math.hypot(x - ox, y - oyy) / Math.max(dt, .001); o.speed += (Math.min(mv, 400) / WALK - o.speed) * (1 - Math.exp(-14 * dt));
  // 자리 앞에 다 왔을 때 앉는다
  const s = o.seat >= 0 ? SEATS[o.seat] : null, ready = s && (o === me || Math.hypot(s.ax - x, s.ay - y) < 34 || performance.now() - (o.seatAt || 0) > 1600); if (ready) o.last = o.seat; o.sit = Math.min(1, Math.max(0, o.sit + (ready ? dt : -dt) * (ready ? 2.3 : 3.2))); const q = SEATS[o.last ?? 0], e = o.sit * o.sit * (3 - 2 * o.sit); o.x = x + (q.x - x) * e; o.y = y + (q.y - y) * e;
  const f = world.map.flip ? -1 : 1, pal = partner(o, now); if (o.speed > .2) o.movedAt = now; const rest = now - (o.movedAt ?? -9);
  if (o.sit > .15 && ready) o.yaw = q.yaw * f; else if (mv > 25 && o.speed > .15) o.yaw = Math.atan2((x - ox) * f, y - oyy); else if (rest > .7) { const a = pal ? Math.atan2((pal.x - o.x) * f, pal.y - o.y) : 0; o.yaw = Math.max(-1.35, Math.min(1.35, a)); }
  const lv = o === me ? (voice.level && !voice.muted ? voice.level() : 0) : voice.levelOf(o.id), typed = o.chatUntil > now ? .5 + .4 * Math.abs(Math.sin(now * 7)) : 0, was = o.talk > .15;
  o.talk += (Math.max(typed, Math.min(1, Math.max(0, lv - .012) * 9)) - o.talk) * Math.min(1, dt * 18); if (lv > .03) o.spoke = now; if (was !== o.talk > .15) nameTag(o); if (o.emoteUntil < now) o.emote = null; if (o.moodUntil < now) o.mood = null;
  const talker = pal && now - pal.spoke < 1.6; o.doll.update(dt, { speed: ready ? 0 : o.speed, run: o.speed > 1.35, sit: o.sit, yaw: o.yaw, look: pal && o.speed < .3 ? Math.atan2((pal.x - o.x) * f, pal.y - o.y + (o.sit > .5 ? 40 : 0)) : null, talk: o.talk, listen: talker && now - o.spoke > 1, emote: o.speed > .3 ? null : o.emote, since: now - (o.emoteAt || 0), mood: o.mood, sip: o.sipUntil > now, prop: o.prop });
}
// 누구를 볼까: 방금 말한 사람, 아니면 가까운 사람
function partner(o, now) { let best = null, top = 0; for (const p of all()) { if (p === o) continue; const d = dist(o, p); if (d > 5) continue; const v = 2 / (1 + d) + (now - p.spoke < 3 ? 4 : 0) + (p === o.pal ? .5 : 0); if (v > top) { top = v; best = p; } } return o.pal = best; }

/* ---------- 이름과 말풍선 ---------- */
function tags(now) {
  const L = all().filter(o => o.gx != null), box = [];
  for (const o of L) {
    const x = sx(world.fx(o.x)), y = sy(o.y), n = o.nEl, w = Math.max(52, (o.sit > .5 ? 98 : 150) * cam.z) | 0; if (o.nw !== w) { o.nw = w; n.style.maxWidth = w + 'px'; } n.style.transform = `translate(${x.toFixed(1)}px,${(y + 11 * cam.z).toFixed(1)}px) translateX(-50%)`; n.style.zIndex = Math.round(o.y);
    if (o.bUntil < now) { o.bEl.hidden = true; o.bUntil = 1e9; } if (o.eUntil < now) { o.eEl.hidden = true; o.eUntil = 1e9; } const on = !o.bEl.hidden || !o.eEl.hidden; o.tag.style.visibility = on ? '' : 'hidden'; if (!on) { o.ty = null; continue; }
    const W2 = o.tag.offsetWidth, H2 = o.tag.offsetHeight; box.push({ o, x: Math.min(vw - W2 / 2 - 6, Math.max(W2 / 2 + 6, x)), y: y - 150 * cam.z, w: W2, h: H2 });
  }
  box.sort((a, b) => b.y - a.y).forEach((b, i) => { for (let n = 0; n < 8; n++) { const c = box.slice(0, i).find(c => Math.abs(b.x - c.x) < (b.w + c.w) / 2 && b.y > c.y - c.h - 6 && b.y - b.h < c.y); if (!c) break; b.y = c.y - c.h - 8; } b.y = Math.max(b.h + 64, b.y); const o = b.o; o.ty = o.ty == null ? b.y : o.ty + (b.y - o.ty) * .3; o.tag.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px,${(o.ty - b.h).toFixed(1)}px)`; o.tag.style.zIndex = 2000 + Math.round(b.y); });
}

/* ---------- 그리기 ---------- */
let last = performance.now(), acc = 0, cnt = 0, tick = 0;
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000, dt = Math.min(.06, Math.max(.001, raw)); last = t; if (!world.map) return; const now = t / 1000;
  if (me) { walk(dt); for (const o of all()) place(o, dt, now); } else { want.x = W / 2 + Math.sin(now * .15) * 160; want.y = 560; want.z = base(); } follow(dt);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.setTransform(cam.z * dpr, 0, 0, cam.z * dpr, (vw / 2 - cam.x * cam.z) * dpr, (oy() - cam.y * cam.z) * dpr); world.under(g, now);
  if (world.map.board && board[0]) { let z = 78; const F = () => { g.font = `600 ${z}px "Gaegu","Nanum Pen Script","Apple SD Gothic Neo",system-ui,sans-serif`; }; F(); while (g.measureText(board[0]).width > 610 && z > 24) { z -= 4; F(); } g.fillStyle = '#f7faf0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(board[0], 750, 145); g.textBaseline = 'alphabetic'; }
  if (mark) { const k = 1 + Math.sin(now * 6) * .08; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.ellipse(world.fx(mark.x), mark.y, 24 * k, 11 * k, 0, 0, 7); g.stroke(); }
  tick++; const l = ux(0), r = ux(vw), tp = uy(0), bt = uy(vh), L = world.items.filter(i => i.x + i.w > l && i.x - i.w < r && i.y + i.dn > tp && i.y - i.up < bt).map(i => [i.sort, () => world.item(g, i)]); if (world.map.fire) L.push([693, () => world.flame(g, now)]);
  for (const o of all()) if (world.fx(o.x) > l - 90 && world.fx(o.x) < r + 90 && o.y > tp - 10 && o.y < bt + 180) L.push([o.sit > .5 ? SEATS[o.last ?? 0].y : o.y, () => { const a = o.pop ? Math.min(1, (performance.now() - o.pop) / 350) : 1; o.doll.paint(g, world.fx(o.x), o.y, a < 1 ? 1 - (1 - a) ** 2 * (1 - 2.2 * a) : 1, cam.z * dpr, tick, o.speed > .1 || o.sit > 0 && o.sit < 1); }]);
  L.sort((a, b) => a[0] - b[0]).forEach(q => q[1]()); world.over(g, now);
  if (me && me.seat < 0) { const used = taken(); SEATS.forEach((s, i) => { if (used.has(i)) return; const hot = me.to === i, y = s.y - 74 + Math.sin(now * 3 + i) * 4; g.globalAlpha = hot ? 1 : .82; g.fillStyle = hot ? '#ff6b81' : '#fff'; g.strokeStyle = '#4b3437'; g.lineWidth = 3; g.beginPath(); g.arc(world.fx(s.x), y, 14, 0, 7); g.fill(); g.stroke(); g.strokeStyle = hot ? '#fff' : '#4b3437'; g.lineWidth = 4; g.beginPath(); g.moveTo(world.fx(s.x) - 5, y - 2); g.lineTo(world.fx(s.x), y + 4); g.lineTo(world.fx(s.x) + 5, y - 2); g.stroke(); g.globalAlpha = 1; }); }
  if (me) tags(now);
  if (!document.hidden) { acc += raw; cnt++; if (acc > 3) { const f = cnt / acc; acc = cnt = 0; if (f < 26 && lvl < 2) { lvl++; const c = { ...want }; resize(); Object.assign(want, hold(c)); } } } // 느리면 해상도를 낮춘다
}
setInterval(() => { // 음성 거리와 안내. 화면이 가려져도 돈다
  if (!me) return; const on = [], wait = [], f = world.map.flip ? -1 : 1, my = spot(me); let ask = false, talk = false;
  for (const o of people.values()) { const r = voice.tune(o, dist(me, o), (spot(o).x - my.x) * f / 700, me.id, ice, blocked.has(o.id)); links.set(o.id, r); ask ||= r.ask; talk ||= voice.levelOf(o.id) > .02; if (r.hear) (o.muted ? wait : on).push(o.name); }
  voice.relay = ask; sound.duck(talk); { const lv = voice.mic && !voice.muted ? Math.min(1, voice.level() * 9) : 0; $('mic').style.boxShadow = lv > .12 ? `0 0 0 ${(2 + lv * 6).toFixed(1)}px rgba(255,243,224,.75)` : ''; }
  $('who').textContent = `${people.size + 1}명`; if (bus?.readyState !== 1) return;
  const who = a => a.length > 3 ? `${a.slice(0, 2).join(', ')} 외 ${a.length - 2}명과` : `${a.join(', ')} 님과`; const t = on.length ? (voice.mic && !voice.muted ? `${who(on)} 이야기할 수 있어요` : `${on[0]} 님이 들려요. 내 마이크는 꺼져 있어요`) : wait.length ? `${wait[0]} 님 마이크가 꺼져 있어요` : people.size ? '가까이 가면 목소리가 들려요' : '초대 링크를 보내 친구를 불러 보세요'; if ($('near').textContent !== t) $('near').textContent = t;
}, 200);
document.addEventListener('visibilitychange', () => { if (!document.hidden && inside) voice.ac?.resume(); }); for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, () => { if (inside && voice.ac && voice.ac.state !== 'running') voice.ac.resume(); }); // iPhone은 손을 뗄 때만 소리를 다시 켤 수 있다
goMap(mapId); requestAnimationFrame(frame);
window.madang = { world, people, voice, cam, act: doAct, sit: sitToggle, goSeat, goMap, get me() { return me; }, get mapId() { return mapId; } }; // 점검용
resize(); addEventListener('resize', () => { const seat = me && !loose; resize(); if (seat) focus(); }); goMap(mapId); requestAnimationFrame(frame);
