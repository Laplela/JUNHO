import { Hero, PEOPLE, EMOTES, CAST, sheet as artOf } from './hero.js';
import { Town, MAPS, SIZE, N as SEATN, groupOf, virt } from './town.js';
import { Purse, PASS, CATS, won } from './purse.js';
import { FOOD, DRINKS, HAND, GOODS, foodPic } from './food.js';
import { SLOTS, THEMES, TOTAL, parse, put as setGear, item, bag, compose, anchors, okGear } from './gear.js';
import { RoomBus, BROKERS } from './bus.js';
import { Me, Friends, Rooms, make, seal, hostOf, rawKey, locked, hosted, b64, un64 } from './room.js';
import { Net, Account, Lobby, Finder, cleanId, goodId } from './account.js';
import { Voice, HEAR } from './voice.js';
import { Sound } from './sound.js';
import { MOON } from './moon.js';
import { Film } from './rec.js';

const $ = id => document.getElementById(id), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const store = { get: k => { try { return JSON.parse(localStorage.getItem('madang') || '{}')[k]; } catch { return undefined; } }, set: (k, v) => { try { const o = JSON.parse(localStorage.getItem('madang') || '{}'); o[k] = v; localStorage.setItem('madang', JSON.stringify(o)); } catch {} } };

/* ---------- 상태 ---------- */
const WALK = 128, RUN = 215; // 1초에 가는 거리(px)
const world = new Town(), sound = new Sound(), people = new Map(), blocked = new Set(), log = [];
let me = null, bus = null, inside = false, ice = [], retry = 0, dm = null, mapId = 'plaza', busy = false, moon = null, going = false; // moon: 달빛마을에 있을 때만 있다
sound.onbeat = () => { world.beat = 1; };
const voice = new Voice((id, d) => tell({ t: 'signal', to: id, data: d }));
const tell = o => { if (bus?.readyState === 1) bus.send(JSON.stringify(o)); };
const Q = new URLSearchParams(location.search); let room = (Q.get('room') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24); // 비어 있으면 새 방 만들기 화면
// 방에 들어가는 데 쓰는 것: raw 방 열쇠, cfg 방장이 서명한 설정, tick 초대권, ok 전에 들어온 적 있음
const gate = { raw: null, cfg: null, tick: '', ok: false, me: null }, linkTick = (Q.get('i') || '').slice(0, 160), linkKey = (new URLSearchParams(location.hash.slice(1)).get('k') || '').slice(0, 100);
// 저장된 것과 초대 링크에서 이 방에 들어갈 열쇠를 찾는다. 초대 링크에는 방 열쇠가 들어 있어 비밀번호를 묻지 않는다
function useRoom(r, tick = '', key = '') { room = r; const g = r ? Rooms.get(r) : {}, k = !(g.raw && g.ok) && key && locked(r) ? key : ''; let raw = null; try { raw = k || g.raw ? un64(k || g.raw) : null; } catch {} if (raw && raw.length !== 64) raw = null; Object.assign(gate, { raw, cfg: g.cfg || null, tick: tick || g.tick || '', ok: !!raw && (!!g.ok || !!k) }); }
const wantMoon = Q.get('v') === 'moon';
let ID = null, pals = null, hostId = null, grants = new Set(); const net = new Net(BROKERS), acct = new Account(net, Me), lobby = new Lobby(net), finder = new Finder(net);
acct.saved = () => { if (ID) finder.list(); }; function signIn(m) { ID = gate.me = m; pals?.stop(); pals = new Friends(m, net, () => ({ name: acct.name, av: acct.av, gear: acct.gear, room: me && hosted(room) ? room : '', rn: me ? gate.cfg?.name || '' : '' })); pals.change = saved => { refreshPeople?.(); refreshPals?.(); if (view === 'pals') drawPals(); if (view === 'home') homePals(); if (saved) acct.save(); }; pals.invited = palInvite; finder.open(m, acct, pals, () => { if (view === 'pals') drawPals(); if (view === 'home') homePals(); refreshPeople?.(); refreshPals?.(); }, (q, yes) => { if (yes) { toast(`${q.name} 님이 친구 요청을 수락했어요!`, 4); note(`${q.name} 님과 친구가 됐어요.`); } else if (me) askCard(`${q.name} 님이 친구가 되고 싶어 해요.`, '수락', '다음에', () => finder.reply(q, true), () => {}); }); }

/* ---------- 장소마다 할 수 있는 일 ---------- */
const PROPS = new Set(['cup', 'can', 'mallow']);
const ACTS = { plaza: [['wish', '별에 소원 빌기'], ['can', '음료 마시기']], cafe: [['cup', '커피 마시기']], camp: [['mallow', '마시멜로 굽기'], ['cup', '코코아 마시기']], club: [['dance', '춤추기'], ['can', '음료 마시기']], beach: [['can', '음료 마시기']] };
// 머리 위 표시. 한 번에 하나만, 말하는 중이 가장 먼저다
const ICON = {}; for (const k of ['voice', 'heart', 'chat', 'music', 'star', 'pin', 'laugh', 'tear', 'anger', 'blush', 'ask', 'bang', 'clap', 'sleep', 'mute']) { const i = ICON[k] = new Image(); i.src = `props/${k}.svg?v=st1`; }

/* ---------- 사람 ---------- */
function spawn(p, mine) {
  const o = { ...p, way: [], x: 0, y: 0, dx: 0, sit: 0, speed: 0, talk: 0, spoke: -9, chatUntil: 0, emoteUntil: 0, moodUntil: 0, sipUntil: 0, hero: new Hero(p.av), pop: mine ? 0 : performance.now() };
  put(o); const t = o.tag = el('div', 'tag'); o.bEl = el('div', 'b'); o.bEl.hidden = true; t.append(o.bEl); o.nEl = el('div', 'n'); $('tags').append(o.nEl, t); dress(o); if (mine) o.isMe = true; nameTag(o); o.mp = p.m; if (!mine) mark2(o); return o;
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
const dress = o => { o.hero.set(o.av); o.hero.wear(okGear(o.gear)); };
function nameTag(o) { o.nEl.textContent = o.name; o.nEl.className = 'n' + (o.isMe ? ' me' : '') + (o.muted ? ' mute' : '') + (o.talk > .15 ? ' on' : ''); }
function wipe(o) { o.tag.remove(); o.nEl.remove(); }
function remove(id) { const o = people.get(id); if (!o) return; voice.forget(id); moon?.gone(o); wipe(o); people.delete(id); if (dm === id) setDm(null); }
const dist = (a, b) => { if (!here(a) || !here(b)) return 99; if (moon) return moon.dist(a === me ? b : a); const p = virt(a), q = virt(b); return Math.hypot(p.x - q.x, p.y - q.y); };
const all = () => me ? [me, ...beside()] : [];

/* ---------- 입장 ---------- */
const pick = (name, v, src, label, on) => { const l = el('label', 'pick'), i = el('input'), im = el('img'); i.type = 'radio'; i.name = name; i.value = v; i.checked = on; i.setAttribute('aria-label', label); im.src = src; im.alt = ''; l.append(i, im, el('span', '', label)); return l; };
const face = k => `art/${k}_s.webp?v=st1`, okAv = k => PEOPLE.some(p => p[0] === k) ? k : null, av0 = okAv(store.get('av')) || PEOPLE[Math.random() * PEOPLE.length | 0][0], F = $('join').elements;
PEOPLE.forEach(([k, n]) => $('avs').append(pick('av', k, face(k), n, k === av0)));
const ALLMAP = [...MAPS.map(m => ({ id: m.id, name: m.name, img: `art/map_${m.id}.webp?v=st4` })), { id: 'moon', name: MOON.name, img: 'moon/card.webp?v=1' }]; ALLMAP.forEach(m => { const o = el('option', '', m.name); o.value = m.id; $('rmap').append(o); });
let view = '', target = null, editing = false; const fail = t => { $('err').textContent = t; busyBtn(false); if (t) $('err').scrollIntoView({ block: 'nearest' }); }, busyBtn = on => { $('join').classList.toggle('busy', on); };
// 화면: login 로그인, signup 회원가입(내 정보 수정도), home 로그인 뒤, make 방 제작하기, open 방 열기, enter 들어가기 전
function show(v, t) {
  view = v; $('join').dataset.v = v; if (acct.name) mirror(); document.querySelectorAll('#join [data-in]').forEach(x => { const on = x.dataset.in.split(' ').includes(v); x.hidden = !on; }); if (v === 'signup' && editing) $('back').hidden = false; fail(''); const T = { login: ['로그인', target ? '로그인하면 초대받은 방으로 바로 가요.' : '별빛마을과 달빛마을에 오신 걸 환영해요.'], signup: editing ? ['내 정보', '이름과 내 모습을 바꿀 수 있어요.'] : ['회원가입', '아이디와 비밀번호, 이름과 내 모습을 정해 주세요.'], home: ['', ''], find: ['비밀번호 찾기', '가입할 때 받은 복구 코드로 새 비밀번호를 정해요.'], code: ['복구 코드', '비밀번호를 잊었을 때 이 코드로 새 비밀번호를 정할 수 있어요.'], pw: ['비밀번호 바꾸기', '새 비밀번호를 적어 주세요.'], pals: ['내 친구', ''], make: ['방 제작하기', '비밀번호를 비우면 누구나 들어올 수 있어요.'], open: ['방 열기', ''], enter: [t?.n || '들어가기', ''] }[v]; $('roomT').textContent = T[0]; $('roomS').textContent = T[1]; $('roomT').hidden = !T[0]; $('roomS').hidden = !T[1]; $('join').scrollTop = 0;
  for (const id of ['uid', 'upw', 'upw2', 'name']) F[id].required = false; $('acc').hidden = v === 'signup' && editing || !['login', 'signup', 'find', 'pw'].includes(v); $('idBox').hidden = v === 'pw'; $('idChk').hidden = v !== 'signup'; $('idMsg').textContent = ''; $('codeBox').hidden = v !== 'find'; $('pw2').hidden = v === 'login'; $('upwL').textContent = v === 'find' || v === 'pw' ? '새 비밀번호' : '비밀번호'; $('mine2').hidden = !editing || v !== 'signup'; $('toIn').parentElement.hidden = v !== 'signup' || editing; F.upw.autocomplete = v === 'login' ? 'current-password' : 'new-password'; if (v === 'find' || v === 'pw') F.upw.value = F.upw2.value = ''; $('main').textContent = v === 'login' ? '로그인' : v === 'find' || v === 'pw' ? '새 비밀번호로 바꾸기' : editing ? '저장하기' : '가입하고 시작하기'; if (v === 'signup') { $('name').value = editing ? acct.name : ''; if (editing) F.av.value = okAv(acct.av) || av0; }
  lobby[v === 'open' ? 'watch' : 'unwatch'](drawRooms); if (v === 'home') { $('hiN').textContent = acct.name; $('hiI').textContent = '@' + acct.id; $('needCode').hidden = !!acct.r; homePals(); drawInv(); } if (v === 'pals') drawPals(); if (v === 'make') { if (wantMoon) F.rmap.value = 'moon'; preview(F.rmap.value); } if (v === 'open') drawRooms(); if (v === 'enter') { preview(t?.m || gate.cfg?.map || 'plaza', t); const need = locked(room) && !(gate.ok && gate.raw); $('pwBox').hidden = !need; F.jpw.value = ''; $('roomS').hidden = false; $('roomS').textContent = need ? '비밀번호가 있는 방이에요. 비밀번호를 알거나 초대를 받아야 들어갈 수 있어요.' : [t?.c ? `${t.c}명이 있어요.` : '', t?.h ? `방장 ${t.h}` : ''].filter(Boolean).join(' ') || '들어갈 준비가 됐어요.'; }
}
function preview(id, t) { const m = ALLMAP.find(q => q.id === id) || ALLMAP[0]; $('pvM').src = m.img; $('pvN').textContent = acct.name; $('pvT').textContent = view === 'make' ? F.rname.value.trim() || `${acct.name}의 방` : t?.n || gate.cfg?.name || m.name; $('pvS').textContent = m.name + ((view === 'make' ? F.rpw.value.trim() : locked(room)) ? ' · 비밀번호 있음' : ' · 누구나 입장'); }
F.rmap.onchange = () => preview(F.rmap.value); F.rname.oninput = F.rpw.oninput = () => preview(F.rmap.value);
function drawRooms() {
  if (view !== 'open') return; const b = $('rooms'), L = [...lobby.L.values()].sort((x, y) => y.c - x.c || (x.n > y.n ? 1 : -1)), R = Rooms.all(), mine = Object.keys(R).filter(k => R[k].mine && !lobby.L.has(k)).sort((x, y) => R[y].at - R[x].at).slice(0, 6); b.replaceChildren();
  const row = (o, sub, tag) => { const x = el('button', 'room'), i = el('img'); x.type = 'button'; i.src = o.m === 'moon' ? 'moon/card.webp?v=1' : `art/map_${MAPS.some(q => q.id === o.m) ? o.m : 'plaza'}_s.webp?v=st4`; i.alt = ''; const d = el('div'); d.append(el('b', '', o.n), el('small', '', sub)); x.append(i, d, el('span', 'tagx' + (tag === '들어가기' ? ' go' : ''), tag)); x.onclick = () => { useRoom(o.r); show('enter', o); }; b.append(x); };
  b.append(el('b', 'cap', `지금 열려 있는 방 ${L.length}개`)); if (!L.length) b.append(el('p', '', net.up && Date.now() - lobby.fresh > 2500 ? '지금은 열려 있는 방이 없어요. 방을 제작해 보세요.' : '방을 찾는 중이에요…')); for (const o of L) { const can = !o.l && !o.i || R[o.r]?.ok && R[o.r]?.raw || R[o.r]?.mine || R[o.r]?.tick; row(o, `${ALLMAP.find(q => q.id === o.m)?.name || '별빛마을'} · ${o.c}/12명${o.h ? ` · 방장 ${o.h}` : ''}`, o.c >= 12 ? '가득 참' : can ? '들어가기' : o.l ? '비밀번호' : '초대 전용'); }
  if (mine.length) { b.append(el('b', 'cap', '내가 만든 방')); for (const k of mine) row({ r: k, n: R[k].name || '내 방', m: R[k].cfg?.map }, '지금은 아무도 없어요. 들어가면 다시 열려요.', '들어가기'); }
}
// 로그인만 하고 아직 방에 없을 때 온 초대
const got = []; function drawInv() { const b = $('invs'); b.replaceChildren(); for (const [f, m] of got) { const x = el('button', 'room'); x.type = 'button'; const i = el('img', 'face'); i.src = face(okAv(f.av) || av0); i.alt = ''; const d = el('div'); d.append(el('b', '', `${f.name} 님의 초대`), el('small', '', String(m.rn || '방').slice(0, 16))); x.append(i, d, el('span', 'tagx go', '들어가기')); x.onclick = () => take(m); b.append(x); } }
function take(m) { Rooms.save(m.room, { tick: m.i || undefined, raw: m.key || undefined, ok: m.key ? true : undefined, name: String(m.rn || '').slice(0, 16) }); if (me) leave(); useRoom(m.room, m.i || ''); show('enter', { n: String(m.rn || '초대받은 방').slice(0, 16) }); }
async function giveCode() { busyBtn(true); try { const c = await acct.makeCode(); show('code'); $('codeCopy').textContent = '복사하기'; $('codeT').textContent = c; } catch (e) { console.error(e); fail('복구 코드를 만들지 못했어요. 다시 눌러 주세요.'); } }
let idN = 0; async function checkId() { const id = cleanId(F.uid.value), M = $('idMsg'), n = ++idN; if (view !== 'signup' || editing || !id) return; M.className = ''; if (!goodId(id)) { M.className = 'no'; M.textContent = '영문, 숫자, 한글로 3~16자예요.'; return; } M.textContent = '확인하는 중…'; const ok = await acct.free(id).catch(() => null); if (n !== idN || view !== 'signup') return; M.className = ok ? 'yes' : 'no'; M.textContent = ok ? '쓸 수 있는 아이디예요.' : ok === false ? '이미 쓰고 있는 아이디예요.' : '지금은 확인할 수 없어요. 다시 눌러 주세요.'; }
$('idChk').onclick = checkId; F.uid.addEventListener('change', checkId); F.uid.addEventListener('input', () => { idN++; $('idMsg').textContent = ''; });
/* ---------- 내 친구 ---------- */
let refreshPals = null; const DOT = on => { const d = el('i', 'dot' + (on ? ' on' : '')); d.setAttribute('role', 'img'); d.setAttribute('aria-label', on ? '접속 중' : '접속 안 함'); return d; };
function homePals() { const n = pals?.L.filter(f => pals.online(f.uid)).length || 0, q = finder.asks.size, b = $('palN'); b.replaceChildren(); if (n) b.append(DOT(true)); b.append(q ? `요청 ${q}개` : pals?.L.length ? `${pals.L.length}명${n ? ` · 접속 ${n}` : ''}` : '찾아서 추가하기'); $('bPals').classList.toggle('new', !!q); }
// 친구 찾기, 받은 요청, 친구 목록. 처음 화면과 방 안에서 같은 것을 쓴다
let found = null; function palBox(b) {
  const key = b.querySelector('input')?.value || '', live = document.activeElement?.id === 'palQ'; if (live && found?.busy !== true && b.dataset.keep === '1') { b.dataset.keep = ''; } b.replaceChildren(); const row = (p, sub, on, ...bs) => { const x = el('div', 'room pal' + (on ? ' on' : '')), c = el('canvas', 'mug'); c.width = 110; c.height = 130; doll(c, okAv(p.av) || av0, p.gear); const w = el('span', 'mugw'); w.append(c); if (on != null) w.append(DOT(on)); const d = el('div'); d.append(el('b', '', p.name), el('small', '', sub)); x.append(w, d); for (const [t, f, k] of bs) { const y = el('button', k ? 'go' : '', t); y.type = 'button'; y.onclick = () => f(y); x.append(y); } b.append(x); };
  const s = el('div', 'find'), i = el('input', 'txt'), g = el('button', 'go', found?.busy ? '찾는 중…' : '찾기'); i.id = 'palQ'; i.maxLength = 17; i.placeholder = '닉네임이나 @아이디'; i.setAttribute('aria-label', '닉네임이나 아이디로 친구 찾기'); i.autocomplete = 'off'; i.value = key; g.type = 'button'; const go = async () => { const q = i.value.trim(); if (!q || found?.busy) return; found = { q, busy: true }; palBox(b); found = { q, L: await finder.find(q).catch(() => []) }; if (b.isConnected) palBox(b); }; g.onclick = go; i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }; s.append(i, g); b.append(s); if (live) { i.focus(); i.setSelectionRange(key.length, key.length); }
  if (found?.L) { b.append(el('b', 'cap', `'${found.q}' 찾은 사람 ${found.L.length}명`)); if (!found.L.length) b.append(el('p', '', '찾지 못했어요. 닉네임을 띄어쓰기까지 똑같이 적어 주세요.')); for (const p of found.L) { const mine = p.uid === ID.uid, is = pals.has(p.uid), sent = finder.sent[p.uid]; row(p, mine ? '나예요' : is ? '이미 친구예요' : sent ? '요청을 보냈어요' : `@${p.id}`, null, ...(mine || is ? [] : [[sent ? '다시 요청' : '친구 추가', async () => { await finder.ask(p); toast(`${p.name} 님에게 친구 요청을 보냈어요.`); palBox(b); }, !sent]])); } }
  if (finder.asks.size) { b.append(el('b', 'cap', `받은 친구 요청 ${finder.asks.size}개`)); for (const q of finder.asks.values()) row(q, '친구가 되고 싶어 해요', null, ['수락', () => { finder.reply(q, true); toast(`${q.name} 님과 친구가 됐어요!`); }, 1], ['거절', () => finder.reply(q, false)]); }
  const L = [...pals?.L || []].sort((x, y) => pals.online(y.uid) - pals.online(x.uid) || (x.name > y.name ? 1 : -1)), with1 = new Set([...people.values()].map(o => o.uid)); b.append(el('b', 'cap', `내 친구 ${L.length}명 · 접속 ${L.filter(f => pals.online(f.uid)).length}명`)); if (!L.length) b.append(el('p', '', '닉네임으로 찾거나, 방에서 만난 사람 옆으로 가서 추가해 보세요.'));
  for (const f of L) { const w = pals.where(f.uid), on = pals.online(f.uid), same = me && with1.has(f.uid), bs = []; if (same) bs.push(); else if (me && on) bs.push(['초대', () => callPal(f), 1]); else if (!me && w) bs.push(['따라가기', () => { useRoom(w.room); show('enter', { n: w.rn || '친구가 있는 방' }); }, 1]); bs.push(['끊기', y => { if (y.dataset.y) pals.drop(f.uid); else { y.dataset.y = 1; y.textContent = '정말 끊기'; } }]); row(f, same ? '같은 방에 있어요' : w ? `'${w.rn || '방'}'에 있어요` : on ? '접속 중' : '접속 안 함', on, ...bs); }
}
const drawPals = () => palBox($('palL')); function palSheet() { sheet('친구', b => { const d = el('div'); b.append(d); palBox(d); refreshPals = () => { if (!d.querySelector('input')?.matches(':focus')) palBox(d); }; }); }
/* ---------- 내 모습 그림: 프로필, 미리보기, 상점이 같은 캐릭터를 그린다 ---------- */
const dolls = new Map(); function doll(cv, av, gear, o = {}) { let d = dolls.get(cv); if (!d) dolls.set(cv, d = { h: new Hero(av), o }); if (d.h.k !== av) d.h.set(CAST[av] ? av : av0); d.h.wear(okGear(gear)); d.o = o; }
let dollT = performance.now(); setInterval(() => { const n = performance.now(), dt = Math.min(.12, (n - dollT) / 1000); dollT = n; for (const [cv, d] of dolls) { if (!cv.isConnected && !cv.id) { dolls.delete(cv); continue; } if (!cv.offsetParent && getComputedStyle(cv).position !== 'fixed') continue; const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); for (let q = dt; q > 0; q -= .05) d.h.update(Math.min(q, .05), { speed: 0, dx: 0, sit: 0, look: null, talk: 0, since: 0 }); const z = (d.o.z || 1.25) * cv.height / 130; d.h.draw(g, cv.width / 2, cv.height * (d.o.y || 1.28), z); } }, 66);
function mirror() { const a = okAv(acct.av) || av0; doll($('hiA'), a, acct.gear); doll($('pvA'), a, acct.gear, { z: .92, y: .97 }); }
const home = () => { target = null; useRoom(''); history.replaceState(null, '', location.pathname); show('home'); };
function next() { if (target) { useRoom(target, linkTick, linkKey); show('enter', { n: gate.cfg?.name || Rooms.get(target).name || '초대받은 방' }); } else home(); }
for (const [id, f] of [['toUp', () => { editing = false; show('signup'); }], ['toIn', () => { editing = false; show('login'); }], ['bOpen', () => show('open')], ['bMake', () => show('make')], ['bMe', () => { editing = true; show('signup'); }], ['bShop', () => shop('shop')], ['bBag', () => shop('bag')], ['bPals', () => show('pals')], ['toFind', () => show('find')], ['bPw', () => { editing = false; show('pw'); }], ['bCode', () => giveCode()], ['needCode', () => giveCode()], ['codeOk', () => { $('codeT').textContent = ''; next(); }], ['codeCopy', () => navigator.clipboard.writeText($('codeT').textContent).then(() => { $('codeCopy').textContent = '복사했어요'; }, () => fail('복사하지 못했어요. 직접 적어 주세요.'))], ['codeSave', () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([`별빛마을 복구 코드\n아이디: ${acct.id}\n복구 코드: ${$('codeT').textContent}\n\n이 코드를 아는 사람은 계정을 열 수 있으니 혼자만 보관하세요.\n`], { type: 'text/plain' })); a.download = '별빛마을 복구 코드.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }], ['bOut', () => { acct.logout(); finder.close(); pals?.stop(); pals = null; ID = gate.me = null; got.length = 0; F.uid.value = acct.id; F.upw.value = ''; show('login'); }], ['back', () => view === 'find' ? show('login') : view === 'pw' ? (editing = true, show('signup')) : view === 'enter' && !target ? (useRoom(''), show('open')) : home()]]) $(id).onclick = f;
$('join').onsubmit = async e => {
  e.preventDefault(); if ($('join').classList.contains('busy')) return; fail(''); document.activeElement?.blur?.();
  if (view === 'signup' && editing) { const n = $('name').value.trim(); if (!n) return fail('이름을 적어 주세요.'); acct.set({ name: n, av: F.av.value }); pals?.beat(); editing = false; return home(); }
  if (view === 'find' || view === 'pw') {
    const pw = F.upw.value; if (view === 'find' && !goodId(cleanId(F.uid.value))) return fail('아이디를 확인해 주세요.'); if (view === 'find' && F.ucode.value.replace(/[^0-9a-z]/gi, '').length !== 16) return fail('복구 코드는 16자예요.'); if (pw.length < 8) return fail('비밀번호는 8자 이상이에요.'); if (pw !== F.upw2.value) return fail('비밀번호 확인이 달라요.'); busyBtn(true);
    try { if (view === 'pw') await acct.change(pw); else { const r = await acct.recover(cleanId(F.uid.value), F.ucode.value, pw); if (r.err) return fail(r.err); signIn(r.me); } } catch (e) { console.error(e); return fail('바꾸지 못했어요. 다시 눌러 주세요.'); } busyBtn(false); F.upw.value = F.upw2.value = F.ucode.value = ''; toast('비밀번호를 바꿨어요. 다음부터 새 비밀번호로 로그인하세요.', 5); return next();
  }
  if (view === 'login' || view === 'signup') {
    const id = cleanId(F.uid.value), pw = F.upw.value; if (!goodId(id)) return fail('아이디는 영문, 숫자, 한글로 3~16자예요.'); if (pw.length < 8) return fail('비밀번호는 8자 이상이에요.'); let r;
    if (view === 'signup') { if (pw !== F.upw2.value) return fail('비밀번호 확인이 달라요.'); const n = $('name').value.trim(); if (!n) return fail('이름을 적어 주세요.'); busyBtn(true); r = await acct.signup(id, pw, { name: n, av: F.av.value }).catch(e => (console.error(e), { err: '가입하지 못했어요. 다시 눌러 주세요.' })); } else { busyBtn(true); r = await acct.login(id, pw).catch(e => (console.error(e), { err: '로그인하지 못했어요. 다시 눌러 주세요.' })); }
    busyBtn(false); if (r.err) return fail(r.err); F.upw.value = F.upw2.value = ''; signIn(r.me); return acct.r || view === 'login' ? next() : giveCode();
  }
  if (view !== 'make' && view !== 'enter') return; const quiet = e.submitter?.value === 'quiet', p = { name: acct.name, av: okAv(acct.av) || av0, gear: acct.gear }; busyBtn(true); sound.start(voice.wake()); sound.volume(store.get('vol') ?? .5); sound.play(mapId); const mic = quiet ? null : voice.openMic();
  if (view === 'make') { const pw = F.rpw.value.trim(); if (pw && pw.length < 4) return fail('방 비밀번호는 4자 이상으로 정해 주세요.'); const m = await make(ID, { name: F.rname.value.trim().slice(0, 16) || `${p.name}의 방`.slice(0, 16), map: F.rmap.value, inv: pw ? 'ok' : 'all', lock: !!pw }); useRoom(m.room); gate.cfg = m.cfg; gate.raw = await rawKey(room, pw); gate.ok = true; gate.mine = true; saveRoom(); acct.save(); }
  else if (locked(room) && !(gate.ok && gate.raw)) { const pw = F.jpw.value.trim(); if (!pw) return fail('방 비밀번호를 적어 주세요.'); gate.raw = await rawKey(room, pw); gate.ok = false; gate.tick = ''; }
  if (mic && !await mic) micHelp = true; await ready; if (!world.map) return fail('그림을 불러오지 못했어요. 새로고침해 주세요.');
  history.replaceState(null, '', '?room=' + room + (wantMoon ? '&v=moon' : '')); await useCfg(gate.cfg); [p.u, p.v] = hallSpot(); inside = true; connect(p);
};
target = room || null; acct.resume().then(m => { if (m) { signIn(m); next(); } else show('login'); });
const saveRoom = () => Rooms.save(room, { raw: locked(room) && gate.raw ? b64(gate.raw) : undefined, cfg: gate.cfg || undefined, tick: gate.tick || undefined, ok: gate.ok || undefined, name: gate.cfg?.name, mine: amHost() || gate.cfg?.pub === ID?.pub || undefined });
const amHost = () => !!ID && hostId === ID.uid, canInvite = () => !gate.cfg || gate.cfg.inv === 'all' || amHost() || grants.has(ID?.uid);
async function useCfg(g) { gate.cfg = g; hostId = await hostOf(g).catch(() => null); const had = grants.has(ID?.uid); grants = new Set((g?.grant || []).map(x => x[0])); if (me && !had && grants.has(ID?.uid)) toast('방장이 초대 권한을 줬어요. 이제 친구를 초대할 수 있어요.', 4); if (g) $('roomT').textContent = g.name; $('share').classList.toggle('lock', !canInvite()); refreshPeople?.(); }
// 방장만: 설정을 바꾸고 서명해서 모두에게 알린다
async function setRoom(v) { if (!amHost()) return; const g = { ...gate.cfg, ...v }, now = [...people.values()].map(o => o.uid).filter(Boolean); g.in = [...new Set([ID.uid, ...g.in, ...now])].slice(-80); await seal(ID, g); await useCfg(g); saveRoom(); acct.save(); bus?.setCfg(g); lobby.say?.(); }
// 방에서 번호가 가장 앞선 사람만 목록에 알린다
function advert() { if (!me || !hosted(room) || bus?.readyState !== 1) return null; const rank = [...people.keys()].filter(id => id < me.id).length, h = amHost() ? me : [...people.values()].find(o => o.uid === hostId); return { rank, r: room, n: gate.cfg?.name || Rooms.get(room).name || '방', m: gate.cfg?.map || 'plaza', c: people.size + 1, h: h?.name || '', i: gate.cfg?.inv || 'all' }; }
function connect(p) {
  const b = bus = window.roomBus = new RoomBus(room, gate);
  b.onair = (id, d) => { if (!blocked.has(id)) voice.hearAir(id, d); };
  b.onopen = () => b.send(JSON.stringify({ t: 'join', ...p, muted: !voice.mic || voice.muted }));
  b.onmessage = ev => { const m = JSON.parse(ev.data); if (m.t === 'cfg') { useCfg(m.g).then(saveRoom); } else if (m.t === 'deny') { if (m.why === 'pw') { gate.raw = null; gate.ok = false; } if (m.why === 'invite') { gate.tick = ''; Rooms.save(room, { tick: undefined, ...(amHost() ? {} : { raw: undefined, ok: undefined }) }); gate.raw = null; gate.ok = false; } leave({ pw: '비밀번호가 맞지 않아요. 다시 적어 주세요.', empty: '지금은 비밀번호를 확인할 수 없어요. 초대 링크로 열거나, 누군가 들어온 뒤에 다시 눌러 주세요.', invite: locked(room) ? '이 초대는 지금 쓸 수 없어요. 새 초대를 받거나 비밀번호를 적어 주세요.' : '초대받은 사람만 들어올 수 있는 방이에요. 방장이나 초대 권한이 있는 사람에게 초대를 받아 주세요.' }[m.why]); } else if (m.t === 'full') leave(`방이 가득 찼어요. 최대 ${m.max}명까지 들어올 수 있어요.`); else handle(m); };
  b.onclose = () => {
    if (!inside || b !== bus) return;
    voice.closeAll(); [...people.keys()].forEach(remove); $('near').textContent = '연결이 끊겼어요. 다시 연결하는 중…';
    if (!me && ++retry > 2) return leave('연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.');
    setTimeout(() => inside && b === bus && connect(me ? { name: me.name, av: me.av, gear: me.gear } : p), Math.min(8000, 1000 * 2 ** retry++));
  };
}
function handle(m) {
  if (m.t === 'welcome') {
    const old = me; retry = 0; gate.ok = true; saveRoom(); busyBtn(false); setTimeout(() => { pals?.beat(true); lobby.host(advert); }, 300); ice = m.iceServers; m.people.forEach(p => people.set(p.id, spawn(p)));
    if (old) { old.id = m.me.id; if (!moon && old.seat >= 0 && taken().has(old.seat)) goSeat(bestSeat()); push(); moon?.draw(); } else { me = spawn(m.me, true); me.muted = !voice.mic || voice.muted; }
    $('join').hidden = true; document.querySelectorAll('.in').forEach(x => { x.hidden = false; }); syncMic(); setDm(null); if (!old) { focus(); drawActs(); const back = lastMoon(); const first = gate.cfg?.map; if (back || wantMoon || first === 'moon') goMoon(back); else { if (first && first !== mapId && MAPS.some(q => q.id === first)) goMap(first).then(settle); toast('조이스틱으로 걷고, 빈자리를 누르면 앉아요.', 6); settle(); } } if (micHelp) { micHelp = false; soundSheet(); }
  } else if (m.t === 'enter') { people.set(m.p.id, spawn(m.p)); note(`${m.p.name} 님이 들어왔어요.`); if (amHost() && gate.cfg.inv === 'ok' && m.p.uid && !gate.cfg.in.includes(m.p.uid)) setRoom({}); }
  else if (m.t === 'exit') { const o = people.get(m.id); if (o) note(`${o.name} 님이 나갔어요.`); remove(m.id); }
  else if (m.t === 'state') {
    const o = people.get(m.p.id); if (!o) return; const { u, v, seat, go, dur, ts, m: mp, ...rest } = m.p, av = o.av, gr = o.gear, was = o.w || ''; Object.assign(o, rest); if (av !== o.av || gr !== o.gear) dress(o); nameTag(o); o.mp = mp; if (was !== (o.w || '')) { note(`${o.name} 님이 ${o.w ? MOON.name : '별빛마을'}로 갔어요.`); if (o.w) o.seat = -1; mark2(o); } if (o.w) { if (moon && mp) moon.take(o, mp); return; } move(o, m.p);
  } else if (m.t === 'chat') { const o = people.get(m.from); if (o && !blocked.has(o.id)) speak(o, m.text, m.dm); }
  else if (m.t === 'act' && m.k === 'film') { const o = people.get(m.from); if (o) toast(`${o.name}님이 화면을 녹화하고 있어요.`, 4); }
  else if (m.t === 'act') { const o = people.get(m.from); if (o && !blocked.has(o.id) && !social(o, m.k, m.text)) act(o, m.k); }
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
setInterval(() => { if (!me || !dirty || performance.now() - pushT < 100) return; pushT = performance.now(); dirty = false; const { name, av, muted, prop, gear } = me; tell({ t: 'state', p: { name, av, muted, prop, gear: gear || '', ...pose(), w: moon ? 'moon' : '', pal: me.pal || '', ...(moon ? { m: moon.pack() } : {}) } }); }, 50);
// 내가 어디로 갈지 정한다
let gait = 1; // 조이스틱을 살짝 밀면 천천히 걷는다
function head(to, seat) {
  me.go = (me.go || 0) + 1; me.seat = seat; me.there = false; me.way = world.route(me, to); let len = 0, q = me; for (const w of me.way) { len += Math.hypot(w.x - q.x, w.y - q.y); q = w; } me.pace = (running ? RUN : WALK) * gait; me.dur = Math.min(30, len / me.pace + .15); const e = me.way[me.way.length - 1] || me; [me.u, me.v] = world.uv(e.x, e.y); push(); voice.move(pose());
}
function leave(msg = '') {
  lobby.leave(people.size ? '' : room); acct.name && pals?.beat();
  if (moon) { moon.dispose(); moon = null; document.body.classList.remove('moon'); shown(); } try { sessionStorage.removeItem('moon'); } catch {}
  inside = false; const b = bus; bus = null; if (b) { b.onclose = null; b.close(); } voice.stop(); [...people.keys()].forEach(remove);
  if (me) { wipe(me); me = null; } retry = 0; keys.clear(); letGo(); log.length = 0;
  document.querySelectorAll('.in').forEach(x => { x.hidden = true; }); closeSheet(); $('join').hidden = false; busyBtn(false); if (msg) { show('enter', { n: gate.cfg?.name || Rooms.get(room).name || '방' }); $('err').textContent = msg; }
}
addEventListener('pagehide', () => { keepMoon(); if (me && !people.size) lobby.leave(room); pals?.bye(); if (bus?.readyState === 1) bus.close(); });

/* ---------- 장소 ---------- */
async function goMap(id) {
  if (busy || id === world.map?.id) return; busy = true; $('fade').classList.add('on'); await new Promise(r => setTimeout(r, 240));
  try { await world.load(id); mapId = id; world.beat = 0; all().forEach(put); mark = null; $('mapName').textContent = world.map.name; $('mapTag').textContent = world.map.tag; sound.play(id); drawActs(); resize(); focus(); Object.assign(cam, want); } catch (e) { console.error(e); toast('장소를 불러오지 못했어요. 다시 눌러 주세요.'); } finally { busy = false; $('fade').classList.remove('on'); }
}

/* ---------- 달빛마을: 고를 때만 3D를 불러온다. 방과 음성, 대화는 그대로 이어진다 ---------- */

function keepMoon() { try { if (moon && me) sessionStorage.setItem('moon', JSON.stringify({ room, at: Date.now(), m: moon.pack(), mic: !!(voice.mic && !voice.muted), n: gate.cfg?.name })); } catch {} }
setInterval(keepMoon, 4000);
function lastMoon() { try { const k = JSON.parse(sessionStorage.getItem('moon')); return k && k.room === room && Date.now() - k.at < 9e5 ? k.m : null; } catch { return null; } } // 새로고침하거나 끊겼다 와도 있던 곳에서 이어 간다
function shown() { for (const o of people.values()) mark2(o); }
const film = new Film({ voice, sound, el, sheet, toast, tell, draw: () => drawActs(), name: () => moon ? '달빛마을' : '별빛마을' });
async function goMoon(back) {
  if (moon || going) return; going = true; film.stop(); keys.clear(); letGo(); const L = el('div'); L.id = 'load3'; L.innerHTML = '<div><b>달빛마을</b><p id="loadT">달빛마을을 여는 중…</p></div>'; document.body.append(L); await new Promise(r => setTimeout(r, 60));
  try {
    const probe = document.createElement('canvas'); if (!probe.getContext('webgl2')) throw Object.assign(new Error('webgl'), { say: '이 기기는 3D 화면을 지원하지 않아 달빛마을에 갈 수 없어요.' });
    const ready3 = await MOON.open({ $, el, store, toast, sheet, closeSheet, tell, voice, people, me: () => me, stick: () => stick, push, act: k => { if (k === 'sip') { act(me, 'sip'); tell({ t: 'act', k: 'sip' }); } else doAct(k); }, emotes: emoteSheet, log: logSheet, shop: () => shop('shop'), purse, bag: bagSheet, quality: () => quality, film: (c, o) => film.toggle(c, o), filming: () => film.on, prize, nameTag, bubble: (o, t) => speak(o, t), blocked: id => blocked.has(id), talking: () => [...people.values()].some(o => voice.levelOf(o.id) > .02) });
    if (!me) { ready3.dispose(); return; } if (me.seat >= 0) { const s = world.seats[me.seat]; [me.u, me.v] = world.uv(s.ax, s.ay + 6); me.seat = -1; me.go = (me.go || 0) + 1; me.dur = 0; } me.prop = ''; sound.play('none'); moon = ready3; document.body.classList.add('moon'); $('mapName').textContent = MOON.name; moon.enter(back); purse.daily(); shown(); push(); keepMoon(); toast(back ? '있던 곳에서 이어서 시작해요.' : '달빛마을이에요. 조이스틱으로 걷고, 끌어서 둘러보세요.', 5);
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
  film: '<rect x="3" y="6.500" width="12.500" height="11" rx="2.500"/><path d="M15.500 11l5.500-3.500v9L15.500 13z"/>', stop: '<circle cx="12" cy="12" r="9"/><rect x="9" y="9" width="6" height="6" rx="1"/>', log: '<path d="M4 5h16v11H11l-4.500 4v-4H4zM8 9h8M8 12h5"/>', bag: '<path d="M5 8h14l1 12H4zM9 8V6a3 3 0 0 1 6 0v2M9 12a3 3 0 0 0 6 0"/>', fold: '<path d="M9 5l7 7-7 7"/>', menu: '<path d="M15 5l-7 7 7 7"/>' }, svg = i => `<svg viewBox="0 0 24 24" aria-hidden="true">${LINE[i]}</svg>`;
const SHORT = { film: '녹화', stop: '녹화 멈춤', sit: '앉기', stand: '일어서기', wave: '인사', face: '감정', wish: '소원', can: '음료', cup: '음료', mallow: '굽기', dance: '춤', log: '기록', bag: '상점', menu: '펼치기', fold: '숨기기' }, face2 = i => `${svg(i)}<span>${SHORT[i]}</span>`;
function fold(shut) { $('side').classList.toggle('shut', shut); $('fold').innerHTML = face2(shut ? 'menu' : 'fold'); $('fold').title = shut ? '버튼 펼치기' : '버튼 숨기기'; $('fold').setAttribute('aria-label', $('fold').title); $('fold').setAttribute('aria-expanded', !shut); store.set('shut', shut); }
fold(!!store.get('shut')); $('fold').onclick = () => fold(!$('side').classList.contains('shut'));
function drawActs() {
  if (moon) return moon.draw(); const b = $('acts'); b.replaceChildren(); if (!me) return; const add = (i, t, f, on) => { const x = el('button', on ? 'on' : ''); x.type = 'button'; x.title = t; x.setAttribute('aria-label', t); x.innerHTML = face2(i); x.onclick = f; b.append(x); };
  add(me.seat >= 0 ? 'stand' : 'sit', me.seat >= 0 ? (world.seats[me.seat].sit ? '일어서기' : '무대에서 나오기') : '앉기', sitToggle, me.seat >= 0); add('wave', '인사', () => doAct('wave')); add('face', '감정 표현', emoteSheet);
  for (const [k, n] of ACTS[mapId] || []) add(k, PROPS.has(k) && me.prop === k ? '내려놓기' : n, () => doAct(k), PROPS.has(k) && me.prop === k); add('bag', '상점과 인벤토리', () => shop('shop')); add('log', '대화 기록', logSheet); add(film.on ? 'stop' : 'film', film.on ? '녹화 멈추기' : '화면 녹화', () => film.toggle(cv), film.on);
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
voice.onmic = () => { if (inside) syncMic(); }; voice.onear = (id, e) => { const o = people.get(id); if (!o || !Array.isArray(e)) return; o.ear = [+!!e[0], +!!e[1]]; if (e[0]) o.heard = Date.now(); }; voice.onair = b => { if (bus?.readyState === 1) bus.air(b); };
let micHelp = false; const links = new Map();
// 카카오톡, 네이버, 인스타그램 같은 앱 안의 브라우저는 마이크를 막는 일이 많다
const inApp = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|\bLine\//i.test(navigator.userAgent), ios = /iPhone|iPad/.test(navigator.userAgent);
function outside() { const u = location.href; if (/KAKAOTALK/i.test(navigator.userAgent)) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u); else if (/Android/.test(navigator.userAgent)) location.href = `intent://${u.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end`; else navigator.clipboard?.writeText(u).then(() => toast('주소를 복사했어요. 사파리에 붙여 넣어 열어 주세요.', 5)); }
if (inApp) { const d = el('p', 'app', '지금은 앱 안에서 열려 있어 마이크가 안 될 수 있어요. '), b = el('button', '', ios ? '사파리로 열기' : '크롬으로 열기'); b.type = 'button'; b.onclick = outside; d.append(b); $('go').before(d); }
const WHY = { NotAllowedError: ios ? '마이크가 허용되지 않았어요. 주소창의 메뉴에서 웹사이트 설정, 마이크, 허용을 차례로 누른 뒤 새로고침해 주세요.' : '마이크가 허용되지 않았어요. 주소창 왼쪽 아이콘에서 권한, 마이크, 허용을 차례로 누른 뒤 새로고침해 주세요.', NotFoundError: '이 기기에서 마이크를 찾지 못했어요.', NotReadableError: '다른 앱이나 통화가 마이크를 쓰고 있어요. 끝낸 뒤 다시 켜 주세요.', none: '이 브라우저는 마이크를 지원하지 않아요. 크롬이나 사파리로 열어 주세요.' };
function soundSheet() { sheet('소리 점검', b => {
  const row = (n, ...x) => { const r = el('div', 'li'), t = el('span'); r.append(el('b', '', n), t, ...x); b.append(r); return t; }, bar = el('i', 'bar'), fill = el('i'); bar.append(fill);
  const mb = el('button', '', '마이크 켜기'), sb = el('button', '', '소리 들어보기'); mb.onclick = async () => { voice.wake(); if (voice.mic) voice.setMuted(!voice.muted); else await voice.openMic(); syncMic(); }; sb.onclick = () => { const ac = voice.wake(), t = ac.currentTime + .05; [523, 659, 784].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + i * .22); g.gain.linearRampToValueAtTime(.25, t + i * .22 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .22 + .4); o.connect(g).connect(ac.destination); o.start(t + i * .22); o.stop(t + i * .22 + .45); }); };
  // 내 목소리를 3초 녹음해 그대로 들려준다. 기기 밖으로 보내지 않는다
  const rb = el('button', '', '녹음'); let rt = '내 목소리를 3초 녹음해서 들어요'; rb.onclick = async () => { voice.wake(); if (!voice.mic || voice.muted) { rt = '마이크를 먼저 켜 주세요'; return; } rb.disabled = true; try { const R = new MediaRecorder(new MediaStream([voice.mic])), C = []; R.ondataavailable = e => C.push(e.data); const end = new Promise(r => { R.onstop = r; }); R.start(); for (let i = 3; i; i--) { rt = `말해 보세요… ${i}`; await new Promise(r => setTimeout(r, 1000)); } R.stop(); await end; const buf = await voice.ac.decodeAudioData(await new Blob(C, { type: R.mimeType }).arrayBuffer()), d = buf.getChannelData(0); let top = 0; for (const x of d) top = Math.max(top, Math.abs(x)); const q = voice.ac.createBufferSource(); q.buffer = buf; q.connect(voice.out); q.start(); rt = top < .02 ? '소리가 거의 안 들어왔어요. 마이크를 막고 있지 않은지 봐 주세요' : '방금 녹음한 목소리예요. 상대에게도 이렇게 들려요'; } catch { rt = '이 브라우저에서는 녹음해 볼 수 없어요'; } rb.disabled = false; };
  const m = row('내 마이크', bar, mb), s = row('내 스피커', sb), rr = window.MediaRecorder ? row('내 목소리', rb) : null, help = el('p', 'hint'), box = el('div'); b.append(help, box); let top = 0;
  const tick = () => { if ($('sheet').hidden || !b.contains(box)) return clearInterval(iv); const on = voice.mic && !voice.muted, lv = on ? Math.min(1, voice.level() * 9) : 0; top = Math.max(lv, top * .8); fill.style.width = top * 100 + '%'; m.textContent = on ? '켜짐' : voice.mic ? '꺼짐' : '사용 못 함'; mb.textContent = on ? '끄기' : '켜기'; s.textContent = voice.ac?.state === 'running' ? '켜짐' : '멈춤'; if (rr) rr.textContent = rt;
    help.textContent = !voice.mic && voice.why ? WHY[voice.why] || '마이크를 켜지 못했어요. 다른 브라우저로 열어 주세요.' : on ? '말할 때 막대가 움직이면 마이크는 정상이에요.' : '마이크를 켜야 상대가 내 목소리를 들을 수 있어요.';
    box.replaceChildren(...(people.size ? [...people.values()].map(o => { const r = el('div', 'li'), l = links.get(o.id); r.append(el('b', '', o.name), el('span', '', o.muted ? '상대 마이크가 꺼져 있음' : !l?.hear ? '멀리 있음. 가까이 가면 들려요' : (l.via === 'direct' ? '들을 수 있음 (직접 연결)' : '들을 수 있음 (중계 연결)') + (Date.now() - (o.heard || 0) < 5000 ? ', 내 목소리도 들린대요' : o.ear && !o.ear[1] ? ', 상대 소리가 꺼져 있음' : ''))); return r; }) : [el('p', 'hint', '아직 다른 참가자가 없어요.')])); }; const iv = setInterval(tick, 120); setTimeout(tick); }); }
$('mic').onclick = async () => { voice.wake(); if (!voice.mic) { if (!await voice.openMic()) soundSheet(); } else voice.setMuted(!voice.muted); syncMic(); };

/* ---------- 상점과 인벤토리 ---------- */
let sh = null; const shown1 = new IntersectionObserver(L => L.forEach(e => { if (e.isIntersecting) { shown1.unobserve(e.target); icon(e.target); } }), { rootMargin: '200px' });
// 옷 아이콘은 내 캐릭터에게 입혀 본 모습에서 그 부분만 오려 낸다
function icon(b) { const q = item(+b.dataset.n), S = SLOTS[q.s], i = b.firstChild; if (!S.cloth) { i.style.backgroundImage = `url(art/gear/${S.k}${q.i}.webp?v=1)`; i.style.backgroundSize = '400% 300%'; const z = { hat: [0, 1, 2, 4, 5, 10, 12, 13, 14].includes(q.i) ? 1.5 : 1.05, ear: 1.6, neck: 1.35, shoulder: 1.4, back: q.i > 3 ? 1.5 : 1, waist: 1.1 }[S.k] || 1; if (z > 1) i.style.transform = `scale(${z})`; i.style.backgroundPosition = `${q.t % 4 / 3 * 100}% ${(q.t / 4 | 0) / 2 * 100}%`; return; } const k = okAv(acct.av) || av0, img = artOf(k), go = () => { const c = CAST[k], a = anchors(k, c), src = compose(k, c, img, parse(setGear('', q.n))), cv = el('canvas'), g = cv.getContext('2d'), h = c.lay.armR || c.lay.body, [x, y, w] = { top: [c.mid - 82, c.chin[1] - 8, 164], bottom: [c.mid - 62, a.waist[1] - 14, 124], foot: [c.mid - 58, 296, 116], glove: [h[4] + h[2] - 44, h[5] + h[3] - 50, 56] }[S.k]; cv.width = cv.height = 144; g.scale(144 / w, 144 / w); g.translate(-x, -y); for (const p of S.k === 'glove' ? ['armR'] : S.k === 'top' ? ['armL', 'armR', 'body'] : ['legL', 'legR', 'body']) { const l = c.lay[p]; if (l) g.drawImage(src, l[0], l[1], l[2], l[3], l[4], l[5], l[2], l[3]); } i.replaceChildren(cv); }; img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true }); }
// 뽑기방에서 나온 장신구: 아직 없는 것부터 나오고, 인벤토리에 바로 들어간다
function prize(kind, from, quiet) { const L = []; for (let n = 0; n < TOTAL; n++) { const q = item(n); if ((kind === 'any' || SLOTS[q.s].k === kind) && !bag.has(acct.own, n)) L.push(n); } const all = L.length ? L : [...Array(TOTAL).keys()].filter(n => kind === 'any' || SLOTS[item(n).s].k === kind), n = all[Math.random() * all.length | 0], q = item(n); acct.set({ own: bag.add(acct.own, n) }); if (quiet) return toast(`당첨! ‘${q.name}’를 인벤토리에 넣었어요.`, 3);
  sheet(`${from} 성공!`, b => { const g = el('div', 'goods'), x = el('button', 'it'); x.dataset.n = n; x.append(el('i'), el('span', '', q.name), el('em')); g.style.cssText = 'display:grid;grid-template-columns:150px;justify-content:center;margin:6px 0 12px'; g.append(x); b.append(g, el('p', '', `${SLOTS[q.s].n} 장신구 ‘${q.name}’가 나왔어요. 인벤토리에 넣었어요.`)); icon(x); const r = el('div', 'seg'), w = el('button', 'on', '바로 착용'), k = el('button', '', '계속 뽑기'); w.onclick = () => { gearUp(setGear(acct.gear || '', n)); closeSheet(); toast('착용했어요.'); }; k.onclick = closeSheet; r.append(w, k); b.append(r); }); }
function gearUp(g) { acct.set({ gear: g }); if (me) { me.gear = g; dress(me); push(); } mirror(); pals?.beat(); }
const purse = new Purse(acct, (t, n) => toast(t, n)); let cat = 'all';
// 가방: 잡은 물고기, 산 음식, 내 장비, 이용권을 나눠 보여 준다
// 가방 그림: 물고기는 이름마다 색이 다르고, 티켓과 폭죽도 생긴 대로 그린다
const thingPic = (t, k = '') => { const d = el('span', 'fpic'), h = [...k].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7), c = [['#8fb4cf', '#dfeaf2'], ['#e5835a', '#fff0dc'], ['#6f8f6a', '#e6eed2'], ['#c9a85a', '#fff6d8'], ['#7f86b8', '#e4e6f6'], ['#d9707f', '#ffe6e4']][h % 6], W = 30 + h % 9; d.innerHTML = `<svg viewBox="0 0 64 64">${{ fish: `<path d="M50 32l11-9v18z" fill="${c[0]}"/><ellipse cx="30" cy="32" rx="24" ry="${W / 2.6}" fill="${c[0]}"/><path d="M8 36q22 ${W / 2.3} 42 0q-20 5-42 0z" fill="${c[1]}"/><path d="M24 ${32 - W / 2.8}q10-9 18 2z" fill="${c[0]}"/><circle cx="15" cy="29" r="3" fill="#fff"/><circle cx="14.500" cy="29" r="1.700" fill="#16202a"/><path d="M22 25q4 7 0 14M30 24q3 8 0 15M38 26q3 6 0 11" stroke="#0003" stroke-width="1.600" fill="none"/>`, junk: '<path d="M16 44V22h12v12l18 6q5 2 4 6H16z" fill="#7a5a44"/><path d="M14 46h38v5H14z" fill="#3a2f2a"/><path d="M20 26h6M20 31h6" stroke="#e9d9c0" stroke-width="2"/>', ticket: `<path d="M8 20h48v8a5 5 0 0 0 0 9v8H8v-8a5 5 0 0 0 0-9z" fill="${k === 'park' ? '#e77f9b' : '#4fb3cf'}"/><path d="M42 20v25" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/><path d="M25 25l2.300 4.700 5.200.700-3.800 3.600.900 5.200-4.600-2.500-4.600 2.500.900-5.200-3.800-3.600 5.200-.700z" fill="#fff"/>`, spark: '<rect x="27" y="26" width="10" height="26" rx="2" fill="#d9483f"/><path d="M27 32h10M27 39h10" stroke="#ffe27a" stroke-width="3"/><path d="M32 26V14M32 14l-7-6M32 14l7-6M32 14h9M32 14h-9" stroke="#ffb43a" stroke-width="2.600" stroke-linecap="round"/>' }[t]}</svg>`; return d; };
function bagSheet(M = {}) {
  sheet('내 가방', b => { b.classList.add('bagS'); const top = el('div', 'li'); top.append(el('b', '', '가진 돈'), el('span', 'coinN', won(purse.coin))); b.append(top, el('p', 'hint', '알바 거리에서 일해서 버는 게임 속 돈이에요. 탈것, 낚시, 이동, 티켓, 음식과 물건에 써요. 옷과 장신구는 상점에서 따로 골라요.')); const ch = el('div', 'chips'), G = el('div', 'bagL'), bar = el('div', 'seg'); b.append(ch, bar, G); const gearL = () => bag.list(acct.own), on = () => parse(acct.gear).filter(Boolean);
    let pic = null; const row = (n, sub, ...btn) => { const r = el('div', 'bi'), t = el('div'); if (pic) r.append(pic); pic = null; t.append(el('b', '', n), el('small', '', sub)); r.append(t); for (const [x, f, k] of btn) { const q = el('button', k ? 'on' : '', x); q.onclick = f; r.append(q); } G.append(r); };
    const draw = () => { top.lastChild.textContent = won(purse.coin); const F = purse.fish(), E = purse.food(), P = Object.keys(PASS).filter(k => purse.ready(k)), O = purse.goods(), N = { all: F.length + E.length + P.length + O.length, good: O.reduce((a, q) => a + q[1], 0), fish: F.reduce((a, q) => a + q[3], 0), food: E.reduce((a, q) => a + q[1], 0), gear: gearL().length, pass: P.length }; ch.replaceChildren(); for (const [k, n] of CATS) { const x = el('button', k === cat ? 'on' : '', k === 'all' ? n : `${n} ${N[k]}`); x.onclick = () => { cat = k; draw(); }; ch.append(x); } bar.replaceChildren(); const A = (t, f) => { const x = el('button', '', t); x.onclick = f; bar.append(x); }; A('자동 정리', () => { purse.tidy(); draw(); toast('종류별로 정리했어요. 물고기는 큰 것부터예요.'); }); if (F.length && cat === 'fish') A('모두 놓아주기', () => { for (const [k] of F) delete purse.w.i[k]; purse.save(); draw(); toast('물고기를 모두 물에 놓아줬어요.'); });
      G.replaceChildren(); if (cat === 'all' || cat === 'pass') for (const k of P) { const n = purse.tickets(k), on = purse.has(k); pic = thingPic('ticket', k); row(`${PASS[k][0]}${n > 1 ? ` ${n}장` : ''}`, on ? `쓰는 중이에요. 밖으로 나가면 반환돼요${n ? ` · 새 티켓 ${n}장` : ''}` : k === 'park' ? '한 번 내면 나갈 때까지 써요. 기구 이용료는 따로예요' : '한 번 내면 나갈 때까지 안의 기구가 모두 무료예요', ...(M.hold ? [['꺼내기', () => { closeSheet(); M.hold(k); }, 1]] : [])); } if (cat === 'all' || cat === 'fish') for (const [k, n, cm, c] of F) pic = thingPic(cm ? 'fish' : 'junk', n), row(`${n}${c > 1 ? ` ${c}마리` : ''}`, cm ? cm + 'cm' : '물에서 건진 물건', ...(M.show ? [['들기', () => { closeSheet(); M.show(n, cm); }]] : []), ['놓아주기', () => { purse.take(k); draw(); toast(`${n}을(를) 놓아줬어요.`); }]); if (cat === 'all' || cat === 'food') for (const [k, c] of E) pic = foodPic(k), row(`${FOOD[k][0]}${c > 1 ? ` ${c}개` : ''}`, `${DRINKS.includes(k) ? '들고 마셔요' : HAND.includes(k) ? '들고 먹어요' : '앉아서 먹어요'}${FOOD[k][3] > 3 ? ` · 배고픔 +${FOOD[k][3]}` : ''}${FOOD[k][4] > 3 ? ` · 갈증 +${FOOD[k][4]}` : ''}`, ...(M.eat ? [[DRINKS.includes(k) ? '마시기' : '먹기', () => { closeSheet(); M.eat(k); }, 1]] : []));
      if (cat === 'all' || cat === 'good') for (const [k, c] of O) pic = thingPic('spark'), row(`${GOODS[k][0]}${c > 1 ? ` ${c}개` : ''}`, GOODS[k][2], ...(M.use ? [['쓰기', () => { closeSheet(); M.use(k); }, 1]] : []));
      if (cat === 'gear') { const w = on(); for (const q of w.slice(0, 12)) row(item(q.n)?.name || '장비', '착용 중'); row(`가진 장비 ${gearL().length}개`, '무기, 옷, 장신구를 입고 벗어요', ['열기', () => shop('bag'), 1]); } if (!G.childNodes.length) G.append(el('p', 'hint', { fish: '아직 잡은 물고기가 없어요. 물가에서 낚시해 보세요.', food: '음식이 없어요. 카페나 식당에서 살 수 있어요.', good: '물건이 없어요. 편의점에서 살 수 있어요.', pass: '티켓이 없어요. 매표소에서 살 수 있어요.' }[cat] || '가방이 비어 있어요.')); }; draw(); });
}
function shop(mode, slot = sh?.slot ?? 0) {
  sh = { mode, slot, pick: null, theme: sh?.theme ?? -1 }; sheet('', b => {
    b.classList.add('shop'); $('sheetT').textContent = '상점과 인벤토리'; const top = el('div', 'sTop'), cv = el('canvas', 'try'); cv.width = 260; cv.height = 340; const info = el('div', 'sInfo'), tabs = el('div', 'seg'); for (const [k, n] of [['shop', '상점'], ['bag', '내 장비']]) { const x = el('button', mode === k ? 'on' : '', n); x.onclick = () => shop(k); tabs.append(x); } const nm = el('b', 'sName'), sub = el('small'), act = el('div', 'sAct'); info.append(tabs, nm, sub, act); top.append(cv, info); b.append(top);
    const chips = el('div', 'chips'), cols = el('div', 'chips cols'), grid = el('div', 'items'); b.append(chips, cols, grid); const trial = () => sh.pick != null ? setGear(acct.gear, sh.pick) : acct.gear, cnt = s => { let n = 0; for (let i = s.at; i < s.at + s.L.length * THEMES.length; i++) n += bag.has(acct.own, i); return n; };
    const paint = () => {
      doll(cv, okAv(acct.av) || av0, trial(), { z: .78, y: .93 }); act.replaceChildren(); const on = parse(acct.gear), n = sh.pick, add = (t, f, k) => { const x = el('button', k ? 'on' : '', t); x.onclick = f; act.append(x); };
      if (n == null) { const k = on.filter(Boolean).length; nm.textContent = mode === 'shop' ? '무료 이벤트 중' : `착용 중 ${k}개`; sub.textContent = mode === 'shop' ? `아이템 ${TOTAL.toLocaleString()}가지가 모두 0원이에요. 능력은 없고 모습만 바뀌어요.` : `가진 아이템 ${bag.list(acct.own).length}개`; if (k && mode === 'bag') add('모두 벗기', () => { gearUp(''); redraw(); }); }
      else { const q = item(n), own = bag.has(acct.own, n), worn = on[q.s]?.n === n; nm.textContent = q.name; sub.textContent = `${SLOTS[q.s].n} · ${own ? (worn ? '착용 중' : '인벤토리에 있음') : '무료 이벤트 0원'}`; const buy = () => { acct.set({ own: bag.add(acct.own, n) }); }; if (!own) { add('구매', () => { buy(); toast(`${q.name} 구매! 인벤토리에 넣었어요.`); redraw(); }); add('구매하고 착용', () => { buy(); gearUp(setGear(acct.gear, n)); redraw(); }, true); } else if (worn) add('벗기', () => { gearUp(setGear(acct.gear, n, false)); redraw(); }); else add('착용', () => { gearUp(setGear(acct.gear, n)); redraw(); }, true); }
    }, mark = () => { const on = parse(acct.gear); grid.querySelectorAll('.it').forEach(x => { const n = +x.dataset.n, q = item(n), own = bag.has(acct.own, n), w = on[q.s]?.n === n; x.classList.toggle('on', n === sh.pick); x.classList.toggle('own', own); x.lastChild.textContent = w ? '착용' : own ? (mode === 'shop' ? '보유' : '') : ''; }); }, draw = () => {
      chips.replaceChildren(); SLOTS.forEach((s, i) => { const x = el('button', i === sh.slot ? 'on' : '', `${s.n} ${mode === 'shop' ? s.L.length * THEMES.length : cnt(s)}`); x.onclick = () => { sh.slot = i; sh.pick = null; draw(); }; chips.append(x); }); chips.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
      cols.hidden = mode !== 'shop'; cols.replaceChildren(); if (mode === 'shop') [-1, ...THEMES.keys()].forEach(t => { const x = el('button', t === sh.theme ? 'on' : '', t < 0 ? '모든 색' : ''); if (t >= 0) { x.style.setProperty('--c', THEMES[t][1]); x.setAttribute('aria-label', THEMES[t][0]); x.title = THEMES[t][0]; x.className += ' dot'; } x.onclick = () => { sh.theme = t; draw(); }; cols.append(x); });
      const s = SLOTS[sh.slot], L = []; for (let n = s.at; n < s.at + s.L.length * THEMES.length; n++) if (mode === 'bag' ? bag.has(acct.own, n) : sh.theme < 0 || item(n).t === sh.theme) L.push(n); grid.replaceChildren(); grid.scrollTop = 0; for (const n of L) { const q = item(n), x = el('button', 'it'); x.dataset.n = n; x.append(el('i'), el('span', '', q.name), el('em')); x.onclick = () => { sh.pick = sh.pick === n ? null : n; mark(); paint(); }; grid.append(x); shown1.observe(x); }
      if (!L.length) { const e = el('div', 'none'); e.append(el('p', '', `${s.n} 아이템이 아직 없어요.`)); const x = el('button', '', '상점에서 고르기'); x.onclick = () => shop('shop', sh.slot); e.append(x); grid.append(e); } mark(); paint(); }, redraw = () => { if (mode === 'bag') { const k = sh.pick; draw(); sh.pick = k; } else draw1(); mark(); paint(); }, draw1 = () => {}; draw();
  });
}

/* ---------- 시트 ---------- */
let refreshLog = null, refreshPeople = null;
function sheet(title, fill) { refreshLog = refreshPeople = refreshPals = null; $('sheetT').textContent = title; $('sheetB').className = ''; $('sheetB').replaceChildren(); fill($('sheetB')); $('sheet').hidden = false; }
function closeSheet() { $('sheet').hidden = true; refreshLog = refreshPeople = null; }
$('sheetX').onclick = closeSheet; $('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
$('vill').onclick = $('mapBtn').onclick = () => sheet('어디로 갈까요?', b => {
  const v = el('div', 'vills'); for (const [k, n, t, src] of [['star', '별빛마을', '밤 · 나란히 앉아 이야기', 'art/map_plaza_s.webp?v=st4'], ['moon', MOON.name, '아침 · 드라이브와 놀이공원', 'moon/card.webp?v=1']]) { const on = !!moon === (k === 'moon'), x = el('button', 'vill' + (on ? ' on' : '')), i = el('img'); i.src = src; i.alt = ''; x.append(i, el('b', '', n), el('small', '', on ? '지금 여기' : t)); x.onclick = () => { closeSheet(); if (!on) k === 'moon' ? goMoon() : goStar(); }; v.append(x); } b.append(v);
  b.append(el('b', 'cap', moon ? '달빛마을에서 바로 가기' : '별빛마을 배경 바꾸기')); if (moon) { const r = el('div', 'seats'); moon.places.forEach(([n, x, z]) => { const q = el('button', '', n); q.onclick = () => { closeSheet(); moon.warp(x, z); }; r.append(q); }); b.append(r); return; }
  b.append(el('p', '', '내 화면만 바뀌어요. 같이 있는 사람은 그대로예요.')); const g = el('div', 'grid'); MAPS.forEach(m => { const x = el('button', 'pick' + (m.id === mapId ? ' on' : '')), i = el('img'); x.style.padding = 0; i.src = `art/map_${m.id}_s.webp?v=st4`; i.alt = ''; x.append(i, el('span', '', m.name)); x.onclick = () => { closeSheet(); goMap(m.id); }; g.append(x); }); b.append(g); });
function emoteSheet() { sheet('감정 표현', b => { const g = el('div', 'emo'); for (const k in EMOTES) { const x = el('button'), i = el('img'); i.src = ICON[EMOTES[k][0]].src; i.alt = ''; x.append(i, el('span', '', EMOTES[k][2])); x.onclick = () => { closeSheet(); doAct(k); }; g.append(x); } b.append(g); }); }
function logSheet() { sheet('대화 기록', b => { const d = el('div', 'log'); b.append(d); refreshLog = () => { d.replaceChildren(); if (!log.length) d.append(el('p', '', '아직 나눈 대화가 없어요. 이 기록은 나가면 사라져요.')); log.forEach(l => { const p = el('p', l.dm ? 'dm' : ''); p.append(el('time', '', l.at.toTimeString().slice(0, 5))); if (l.name) p.append(el('b', '', l.name + (l.dm ? ` → ${l.dm}` : ''))); p.append(l.text); d.append(p); }); b.scrollTop = b.scrollHeight; }; refreshLog(); }); }
function peopleSheet() {
  sheet(`참가자 ${people.size + 1}명`, b => {
    { const r = el('div', 'li'); r.append(el('b', '', me.name + ' (나)' + (amHost() ? ' · 방장' : grants.has(ID?.uid) ? ' · 초대 권한' : ''))); b.append(r); }
    people.forEach(o => { const r = el('div', 'li'); r.append(el('b', '', o.name + (o.uid && pals?.has(o.uid) ? ' · 친구' : '') + (o.uid && o.uid === hostId ? ' · 방장' : grants.has(o.uid) ? ' · 초대 권한' : '') + (here(o) ? '' : ` · ${o.w ? MOON.name : '별빛마을'}`))); const add = (t, f) => { const x = el('button', '', t); x.onclick = f; r.append(x); };
      if (!blocked.has(o.id) && o.uid && !pals?.has(o.uid)) add('친구 추가', () => { closeSheet(); befriend(o); }); if (amHost() && o.uid && gate.cfg.inv === 'ok') add(grants.has(o.uid) ? '초대 권한 거두기' : '초대 권한 주기', () => grant(o, !grants.has(o.uid)));
      if (!blocked.has(o.id)) { if (moon && here(o)) add('함께', () => { closeSheet(); moon.together(o); }); add('1:1 대화', () => { setDm(o.id); closeSheet(); $('msg').focus(); }); }
      add(blocked.has(o.id) ? '차단 풀기' : '차단', () => { block(o, !blocked.has(o.id)); peopleSheet(); });
      add('신고', () => { block(o, true); const t = `신고 기록\n방: ${room}\n시각: ${new Date().toLocaleString('ko')}\n이름: ${o.name}\n` + log.filter(l => l.id === o.id).slice(-30).map(l => `${l.at.toTimeString().slice(0, 8)} ${l.text}`).join('\n'); navigator.clipboard?.writeText(t).then(() => toast('차단하고 대화 기록을 복사했어요. 방을 만든 분에게 전해 주세요.', 5), () => toast('차단했어요.')); closeSheet(); });
      b.append(r); });
    if (!people.size) b.append(el('p', '', '아직 혼자예요. 초대 링크를 보내 보세요.'));
    { const x = el('button', '', `친구 ${pals?.L.length || 0}명 · 닉네임으로 찾기`); x.style.marginTop = '14px'; x.onclick = palSheet; b.append(x); }
    refreshPeople = () => { const y = b.scrollTop; peopleSheet(); $('sheetB').scrollTop = y; };
  });
}
function hostSheet(b) {
  const g = gate.cfg, box = el('div', 'host'); b.append(box); box.append(el('b', '', '방 설정 (방장)')); const i = el('input', 'txt'); i.maxLength = 16; i.value = g.name; i.setAttribute('aria-label', '방 이름'); i.onchange = () => { const v = i.value.trim(); if (v && v !== gate.cfg.name) setRoom({ name: v }).then(() => toast('방 이름을 바꿨어요.')); }; box.append(el('span', 'lab', '방 이름'), i);
  const opt = (t, L, cur, f) => { const s = el('select', 'txt'); s.setAttribute('aria-label', t); L.forEach(([k, n]) => { const o = el('option', '', n); o.value = k; o.selected = k === cur; s.append(o); }); s.onchange = () => f(s.value); box.append(el('span', 'lab', t), s); }; opt('들어오면 시작할 맵', [...MAPS.map(m => [m.id, m.name]), ['moon', MOON.name]], g.map, v => setRoom({ map: v }).then(() => toast('다음에 들어오는 사람부터 여기서 시작해요.', 4))); opt('초대할 수 있는 사람', [['all', '모두'], ['ok', '내가 허락한 사람만']], g.inv, v => setRoom({ inv: v }).then(() => toast(v === 'ok' ? '참가자 목록에서 초대 권한을 줄 수 있어요.' : '이제 누구나 초대할 수 있어요.', 4)));
  const c = el('button', '', '모두 내가 있는 맵으로 부르기'); c.onclick = () => { closeSheet(); tell({ t: 'act', k: 'come', text: moon ? 'moon' : mapId }); toast('모두에게 물어봤어요. 수락한 사람이 이쪽으로 와요.', 4); }; box.append(c, el('p', '', locked(room) ? '비밀번호가 걸린 방이에요. 비밀번호를 바꾸려면 새 방을 만들어 주세요.' : '비밀번호가 없는 방이에요. 비밀번호를 걸려면 새 방을 만들어 주세요.')); const n = el('button', '', '방 나가기'); n.onclick = () => { leave(); home(); }; box.append(n);
}
function block(o, on) { if (on) { blocked.add(o.id); voice.forget(o.id); o.bEl.hidden = true; if (dm === o.id) setDm(null); } else blocked.delete(o.id); }
$('who').onclick = peopleSheet;
async function link() { const t = gate.cfg?.inv === 'ok' && ID ? '&i=' + await ID.ticket(room) : ''; return `${location.origin}${location.pathname}?room=${room}${t}${locked(room) && gate.raw ? '#k=' + b64(gate.raw) : ''}`; }
$('share').onclick = async () => {
  if (!canInvite()) { const h = [...people.values()].find(o => o.uid === hostId); return sheet('초대 권한', b => { b.append(el('p', '', '이 방은 방장이 허락한 사람만 초대할 수 있어요.')); if (h) { const x = el('button', '', `${h.name} 님에게 권한 요청하기`); x.onclick = () => { closeSheet(); tell({ t: 'act', k: 'inv?', to: h.id }); toast('방장에게 요청했어요.'); }; b.append(x); } else b.append(el('p', '', '지금은 방장이 방에 없어요.')); }); }
  const url = await link(), say = locked(room) ? ' 이 링크로는 비밀번호 없이 들어와요.' : ''; try { if (navigator.share && matchMedia('(pointer:coarse)').matches) { if (say) toast('이 링크를 받은 사람은 비밀번호 없이 들어와요.', 5); return await navigator.share({ title: gate.cfg?.name || '별빛마을', url }); } await navigator.clipboard.writeText(url); toast('초대 링크를 복사했어요.' + say, 4); } catch (e) { if (e.name !== 'AbortError') sheet('초대 링크', b => { const p = el('p', '', url); p.style.cssText = 'user-select:all;-webkit-user-select:all;overflow-wrap:anywhere'; b.append(p); if (say) b.append(el('p', '', say.trim())); }); }
};

/* ---------- 친구와 방장 ---------- */
const asks = []; function askCard(text, y, n, yes, no) { asks.push([text, y, n, yes, no]); if (asks.length > 4) asks.shift(); if (!$('askm')) nextAsk(); }
function nextAsk() { const q = asks.shift(); if (!q) return; const [text, y, n, yes, no] = q, b = el('div'); b.id = 'askm'; b.setAttribute('role', 'dialog'); b.append(el('p', '', text)); const Y = el('button', 'on', y), N = el('button', '', n), end = f => { clearTimeout(t); b.remove(); f?.(); nextAsk(); }, t = setTimeout(() => end(), 25000); Y.onclick = () => end(yes); N.onclick = () => end(no); b.append(N, Y); document.body.append(b); }
const wanted = new Map(), passed = new Set(); // 내가 친구 하자고 한 사람, 이번에는 넘긴 사람
function befriend(o) { if (!o?.uid || !pals) return toast('상대가 새로고침하면 친구로 추가할 수 있어요.', 4); if (pals.has(o.uid)) return toast('이미 친구예요.'); wanted.set(o.uid, Date.now()); tell({ t: 'act', k: 'fr?', to: o.id }); toast(`${o.name} 님에게 친구 요청을 보냈어요.`); near1(); }
function bond(o) { finder.asks.delete(o.uid); pals.add(o); wanted.delete(o.uid); act(me, 'heart'); act(o, 'heart'); note(`${o.name} 님과 친구가 됐어요.`); toast(`${o.name} 님과 친구가 됐어요!`, 4); near1(); }
function social(o, k, text) {
  if (k === 'fr?') { if (!o.uid || !pals) return true; if (pals.has(o.uid) || wanted.has(o.uid)) { tell({ t: 'act', k: 'fr+', to: o.id }); if (!pals.has(o.uid)) bond(o); return true; } if (o.askAt > Date.now() - 20000) return true; o.askAt = Date.now(); askCard(`${o.name} 님이 친구가 되고 싶어 해요.`, '수락', '다음에', () => { tell({ t: 'act', k: 'fr+', to: o.id }); bond(o); }, () => { passed.add(o.uid); tell({ t: 'act', k: 'fr-', to: o.id }); }); return true; }
  if (k === 'fr+') { if (o.uid && wanted.has(o.uid)) bond(o); return true; } if (k === 'fr-') { if (o.uid && wanted.delete(o.uid)) toast(`${o.name} 님이 다음에 하자고 해요.`); return true; }
  if (k === 'inv?') { if (amHost() && o.uid && !(o.invAt > Date.now() - 20000)) { o.invAt = Date.now(); askCard(`${o.name} 님이 초대 권한을 요청했어요.`, '허락', '다음에', () => grant(o, true)); } return true; }
  if (k === 'come') { const m = text === 'moon' ? MOON : MAPS.find(q => q.id === text); if (m && hostId && o.uid === hostId && (text === 'moon' ? !moon : moon || mapId !== text)) askCard(`방장이 ${m.name}(으)로 모이자고 해요.`, '가기', '여기 있기', () => goPlace(text)); return true; } return false;
}
const grant = (o, on) => { if (!o.uid || !o.pub) return; const L = gate.cfg.grant.filter(x => x[0] !== o.uid); if (on) L.push([o.uid, o.pub]); setRoom({ grant: L }); toast(on ? `${o.name} 님에게 초대 권한을 줬어요.` : `${o.name} 님의 초대 권한을 거뒀어요.`); };
const goPlace = k => k === 'moon' ? goMoon() : moon ? goStar(k) : goMap(k);
async function callPal(f) { if (!canInvite()) return $('share').onclick(); const u = new URL(await link()); pals.send(f.uid, { t: 'inv', room, i: u.searchParams.get('i') || '', rn: gate.cfg?.name || '', key: locked(room) && gate.raw ? b64(gate.raw) : '' }); toast(`${f.name} 님에게 초대를 보냈어요.`); }
function palInvite(f, m) { if (m.room === room && me) return; if (!me) { const i = got.findIndex(q => q[1].room === m.room); if (i >= 0) got.splice(i, 1); got.unshift([f, m]); got.length = Math.min(5, got.length); if (view === 'home') drawInv(); if (busy1()) return; } askCard(`${f.name} 님이 ${m.rn ? `'${String(m.rn).slice(0, 16)}'` : '방'}에 초대했어요. 비밀번호 없이 들어갈 수 있어요.`, '가기', '다음에', () => { history.replaceState(null, '', location.pathname); target = null; take(m); }); } const busy1 = () => $('join').classList.contains('busy');
// 가까이 만나면 아래에 '친구 추가'가 나온다
function near1() { const b = $('meet'); let o = null, bd = moon ? 1.7 : 150; if (me && pals && !document.body.classList.contains('drive') && $('sheet').hidden) for (const q of people.values()) { if (!q.uid || !here(q) || blocked.has(q.id) || passed.has(q.uid) || pals.has(q.uid) || wanted.get(q.uid) > Date.now() - 60000) continue; const d = moon ? dist(me, q) : Math.hypot(q.x - me.x, q.y - me.y); if (d < bd) { bd = d; o = q; } } b.hidden = !o; if (o && b.dataset.id !== o.id) { b.dataset.id = o.id; b.firstChild.textContent = `${o.name} 님 친구 추가`; } }
$('meet').firstChild.onclick = () => befriend(people.get($('meet').dataset.id)); $('meet').lastChild.onclick = () => { const o = people.get($('meet').dataset.id); if (o) passed.add(o.uid); near1(); }; setInterval(near1, 400);
$('set').onclick = () => sheet('설정', b => { const sc = el('button', '', '소리 점검'); sc.onclick = soundSheet; b.append(sc);
  { const r = el('div', 'seg'); r.style.marginTop = '10px'; for (const [k, n] of [['shop', '상점'], ['bag', '착용 장비']]) { const x = el('button', '', n); x.onclick = () => shop(k); r.append(x); } const y = el('button', '', '가방'); y.onclick = () => bagSheet(moon?.bagCtx || {}); r.append(y); b.append(r); }
  { b.append(el('b', 'cap', '맵 변경')); b.append(el('p', '', '내 화면만 바뀌어요.')); const r = el('div', 'seats'); for (const m of [...MAPS, { id: 'moon', name: MOON.name }]) { const on = m.id === 'moon' ? !!moon : !moon && m.id === mapId, x = el('button', on ? 'on' : '', m.name); x.onclick = () => { closeSheet(); if (!on) goPlace(m.id); }; r.append(x); } b.append(r); }
  if (amHost()) hostSheet(b); else { const n = el('button', '', '방 나가기'); n.style.marginTop = '12px'; n.onclick = () => { leave(); home(); }; b.append(n); }
  const slide = (t, val, max, f) => { b.append(el('b', 'cap', t)); const v = el('input'); v.type = 'range'; v.min = 0; v.max = max; v.step = .05; v.value = val; v.setAttribute('aria-label', t + ' 크기'); v.oninput = () => f(+v.value); b.append(v); };
  slide('친구 목소리', voice.vol, 1.5, v => { voice.vol = v; store.set('vVoice', v); }); if (moon) { slide('배경음악', moon.vol.mus, 1, v => moon.volumes({ mus: v })); slide('효과음과 자연 소리', moon.vol.fx, 1, v => moon.volumes({ fx: v })); slide('놀이공원 안내 방송', moon.say.vol, 1, v => moon.say.volume(v)); } else slide('배경 소리', sound.vol, 1, v => { sound.volume(v); store.set('vol', v); });
  b.append(el('b', 'cap', '내 모습')); const r = el('div', 'row'); PEOPLE.forEach(([k, n]) => { const x = el('button', 'pick' + (k === me.av ? ' on' : '')), i = el('img'); x.style.padding = 0; x.setAttribute('aria-label', n); i.src = face(k); i.alt = ''; i.style.cssText = 'width:62px;height:75px'; x.append(i); x.onclick = () => { if (me.av !== k) { me.av = k; store.set('av', k); acct.set({ av: k }); dress(me); push(); } r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r);
  const seg = (title, opts, cur, f) => { b.append(el('b', 'cap', title)); const r = el('div', 'seg'); opts.forEach(([k, n]) => { const x = el('button', k === cur ? 'on' : '', n); x.onclick = () => { f(k); r.querySelectorAll('button').forEach(y => y.classList.toggle('on', y === x)); }; r.append(x); }); b.append(r); }; seg('그래픽', [['auto', '자동'], ['high', '높음'], ['low', '낮음']], quality, k => { quality = k; store.set('q', k); lvl = k === 'low' ? 2 : 0; if (moon) return moon.setLevel(k); resize(); focus(); });
  if (moon) seg('하늘 빛 (내 화면만, 다음 시간대까지)', [['day', '낮'], ['dusk', '노을']], moon.tod, k => moon.setTime(k));
  if (moon) seg('멀미 줄이기', [[false, '끄기'], [true, '켜기']], !!store.get('calm'), k => store.set('calm', k));
  seg('발열과 배터리', [['cool', '시원하게'], ['auto', '균형'], ['high', '선명하게']], quality === 'low' ? 'cool' : quality, k => { quality = k; store.set('q', k); moon?.setLevel(k); toast({ cool: '가장 시원하게 그려요. 배터리도 오래 가요.', auto: '빠르게 움직일 때만 부드럽게 그려요.', high: '가장 선명해요. 대신 휴대폰이 뜨거워질 수 있어요.' }[k]); });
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
$('vw').onclick = () => moon?.flip(); $('zin').onclick = () => moon ? moon.zoom(1 / 1.25) : zoomTo(want.z * 1.25); $('zout').onclick = () => moon ? moon.zoom(1.25) : zoomTo(want.z / 1.25);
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
  requestAnimationFrame(frame); if (t - last < (quality === 'high' ? 11 : 28)) return; const raw = (t - last) / 1000, dt = Math.min(.06, Math.max(.001, raw)); last = t; if (!world.map || document.hidden || moon) return; const now = t / 1000, low = lvl > 1; world.beat *= Math.exp(-6 * dt); const loud = Math.max(0, ...all().map(o => o.talk)); if (loud > world.beat) world.beat = loud;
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
  for (const o of people.values()) { const D = dist(me, o); const r = voice.tune(o, moon && here(o) ? Math.min(D, 10.8) : D, moon ? moon.side(o) : ((o.dx0 || 0) - (me.dx0 || 0)) / 420, me.id, ice, blocked.has(o.id)); links.set(o.id, r); voice.ear(o, r); voice.check(o, r); ask ||= r.ask; talk ||= voice.levelOf(o.id) > .02; if (r.hear && here(o)) (o.muted ? wait : on).push(o.name); }
  voice.relay = ask; sound.duck(talk); { const lv = voice.mic && !voice.muted ? Math.min(1, voice.level() * 9) : 0; $('mic').style.boxShadow = lv > .12 ? `0 0 0 ${(2 + lv * 6).toFixed(1)}px rgba(255,243,224,.75)` : ''; }
  $('who').textContent = `${people.size + 1}명`; if (bus?.readyState !== 1) return;
  const who = a => a.length > 3 ? `${a.slice(0, 2).join(', ')} 외 ${a.length - 2}명과` : `${a.join(', ')} 님과`; const got = Date.now(), ears = [...people.values()].filter(o => links.get(o.id)?.hear && here(o) && got - (o.heard || 0) < 4000).map(o => o.name), fix = [...people.values()].find(o => o.redo && links.get(o.id)?.hear && here(o)), deaf3 = [...people.values()].find(o => o.ear && !o.ear[1] && links.get(o.id)?.hear && here(o)); const t = voice.ac && voice.ac.state !== 'running' ? '소리가 멈춰 있어요. 화면을 한 번 눌러 주세요' : ears.length && voice.mic && !voice.muted ? `내 목소리가 ${who(ears).replace(/(명| 님)?과$/, '$1')}에게 들려요` : fix && voice.mic && !voice.muted ? `${fix.name} 님과 음성을 다시 연결하는 중…` : deaf3 ? `${deaf3.name} 님은 소리가 꺼져 있어요` : on.length ? (voice.mic && !voice.muted ? `${who(on)} 이야기할 수 있어요` : `${on[0]} 님이 들려요. 내 마이크는 꺼져 있어요`) : wait.length ? `${wait[0]} 님 마이크가 꺼져 있어요` : people.size && !beside().length ? `${[...people.values()][0].name} 님은 ${moon ? '별빛마을' : MOON.name}에 있어요` : people.size ? '가까이 가면 목소리가 들려요' : '초대 링크를 보내 친구를 불러 보세요'; if ($('near').textContent !== t) $('near').textContent = t;
}, 200);
document.addEventListener('visibilitychange', () => { if (!document.hidden && inside) { voice.ac?.resume(); setTimeout(() => voice.heal(), 500); } }); navigator.mediaDevices?.addEventListener?.('devicechange', () => setTimeout(() => inside && voice.heal(), 800)); for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, () => { if (inside && voice.ac && voice.ac.state !== 'running') voice.ac.resume(); }); // iPhone은 손을 뗄 때만 소리를 다시 켤 수 있다
// 화면 확대 막기: 빠르게 두 번 눌러도, 두 손가락으로 벌려도 화면 전체가 커지거나 깨지지 않는다. 두 번째 누르기는 버튼 누르기로 이어 준다
{ let t0 = 0, x0 = 0, y0 = 0, mv = false; const edit = e => e.target.closest?.('input,textarea,select,[contenteditable]'), no = e => e.preventDefault(), P = { passive: false }; for (const k of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(k, no, P); document.addEventListener('touchstart', e => { mv = e.touches.length > 1; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true }); document.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) no(e); if (Math.hypot(e.touches[0].clientX - x0, e.touches[0].clientY - y0) > 10) mv = true; }, P);
  document.addEventListener('touchend', e => { const n = Date.now(), d = n - t0; t0 = n; if (d > 380 || edit(e) || !e.cancelable) return; no(e); if (mv) return; const b = e.target.closest?.('button,a,label,summary,[role=button]'); if (b && !b.disabled) b.click(); }, P);
  const flat = () => { if (!document.activeElement?.matches?.('input,textarea') && (scrollX || scrollY)) scrollTo(0, 0); }; addEventListener('focusout', () => setTimeout(flat, 60)); window.visualViewport?.addEventListener('resize', () => setTimeout(flat, 60)); addEventListener('orientationchange', () => { for (const q of [120, 500]) setTimeout(() => dispatchEvent(new Event('resize')), q); }); document.addEventListener('visibilitychange', () => { if (!document.hidden) { flat(); dispatchEvent(new Event('resize')); } }); }
// 다른 앱에 다녀오는 사이 페이지가 다시 열려도, 들어가기 화면을 거치지 않고 있던 방의 있던 자리로 바로 돌아간다. 마이크를 켜고 있었으면 첫 터치에 다시 켠다
{ let k = null; try { k = JSON.parse(sessionStorage.getItem('moon')); } catch {} if (k?.room && Date.now() - k.at < 9e5) { const t0 = Date.now(), w = setInterval(() => { if (me || Date.now() - t0 > 15000 || ['login', 'signup', 'make', 'find', 'pw', 'code'].includes(view)) return clearInterval(w); if (view === 'home') { useRoom(k.room); show('enter', { n: k.n || Rooms.get(k.room).name || '방' }); } if (view !== 'enter' || room !== k.room) return; clearInterval(w); if (locked(room) && !(gate.ok && gate.raw)) return; $('join').requestSubmit($('goQuiet')); if (k.mic) { const on = () => { if (!me) return; removeEventListener('click', on); if (!voice.mic) $('mic').click(); }; addEventListener('click', on); } }, 250); } }
window.madang = { goMoon, goStar, get moon() { return moon; }, world, people, voice, cam, act: doAct, sit: sitToggle, goSeat, goMap, tap, get me() { return me; }, get mapId() { return mapId; }, get room() { return room; }, gate, acct, lobby, net, show, shop, gearUp, finder, get view() { return view; }, get pals() { return pals; }, get host() { return hostId; }, setRoom, befriend, goPlace, get lvl() { return lvl; } }; // 점검용
voice.vol = store.get('vVoice') ?? 1; resize(); addEventListener('resize', () => { if (moon) return; const c = me && !loose; resize(); if (c) focus(); });
const ready = goMap('plaza'); ready.then(() => requestAnimationFrame(frame));
window.starReady?.();
