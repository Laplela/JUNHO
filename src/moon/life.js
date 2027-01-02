// 마을 생활: 시각(실제 1분 = 마을 20분), 배고픔·갈증·청결·피로, 응급실, 사우나, 취침, 금요일 공연. 밤은 없고 잠깐 자면 바로 아침이다
import * as T from 'three';
import { clamp, lerp, smooth, rng } from './kit.js';
import { Body } from './body.js';
import { FOOD } from '../food.js';
import { SHOWS, BPM } from './care.js';
const PI = Math.PI, DAY = 1620, NIGHT = 20, CYC = DAY + NIGHT, WD = ['월', '화', '수', '목', '금', '토', '일'], won = n => n.toLocaleString() + '원';
// 배고픔은 22분, 갈증은 17분이면 바닥난다. 달리면 더 빨리 준다
const HUNGER = 100 / 1320, THIRST = 100 / 1020, BILL = 10000, WAGE = 5000, BED = 1000, GO = 1000;
// 청결은 돌아다닐 때와 먹고 마실 때 줄고, 피로는 돌아다닐 때 줄어든다. 서 있거나 앉아 있으면 그대로다
const DIRT = 100 / 1700, TIRE = 100 / 1500;
export const clockAt = ms => { const s = ms / 1000, n = Math.floor(s / CYC), t = s - n * CYC; return { n, t, wd: n % 7, night: t >= DAY, min: 480 + Math.min(t, DAY) / 3, left: CYC - t }; };
const hm = m => { const h = Math.floor(m / 60) % 24, k = Math.floor(m % 60); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(k).padStart(2, '0')}`; };
export class Life {
  constructor(x) {
    Object.assign(this, x); this.busy = false; this.goal = null; this.st = ''; this.cryT = 20; this.saveT = 0; this.uiT = 0; this.ph = ''; const el = this.el;
    this.box = el('div'); this.box.id = 'need'; this.bars = ['밥', '물', '청결', '피로'].map((n, i) => { const r = el('div', ['nh', 'nw', 'nc', 'ne'][i]), b = el('i'); r.append(el('b', '', n), el('span')); r.lastChild.append(b); this.box.append(r); return b; }); this.hud.append(this.box);
    this.card = el('div'); this.card.id = 'care'; this.card.hidden = true; this.cT = el('b'); this.cS = el('p'); this.cB = el('div', 'bar'); this.cB.append(el('i')); this.card.append(this.cT, this.cS, this.cB); document.body.append(this.card); this.dim = el('div'); this.dim.id = 'dim3'; document.body.append(this.dim);
  }
  get n() { const w = this.purse.w; if (!Array.isArray(w.n) || !w.n.every(Number.isFinite)) w.n = [85, 85]; while (w.n.length < 4) w.n.push(90); return w.n; }
  get can() { const n = this.n; return n[0] >= 20 && n[1] >= 20 && n[3] >= 20; }
  get weak() { const n = this.n; return n[0] < 20 || n[1] < 20 ? '배고프거나 목이 말라서' : '너무 피곤해서'; }
  get dirty() { return this.n[2] < 10; }
  clock() { return clockAt(this.now()); }
  tag() { const c = this.clock(); return `${WD[c.wd]}요일 ${c.night ? '취침 중' : hm(c.min)}`; }
  show1(t, s, k) { this.card.hidden = !t; if (!t) return; if (this.cT.textContent !== t) this.cT.textContent = t; if (this.cS.textContent !== s) this.cS.textContent = s; this.cB.hidden = k == null; if (k != null) this.cB.firstChild.style.width = clamp(k) * 100 + '%'; }
  feed(k, [h, w]) { const n = this.n; n[0] = clamp(n[0] + h, 0, 100); n[1] = clamp(n[1] + w, 0, 100); if (!this.inBath(this.me()?.m3)) n[2] = Math.max(0, n[2] - .8); this.ui(); }
  /* 사우나 매점 음식: 산 만큼 적어 두었다가, 밖으로 나가는 순간 남은 것을 거둔다 */
  mark(k) { const s = this.purse.w.sf ||= {}; s[k] = (s[k] || 0) + 1; this.warned = false; this.purse.save(); }
  ate(k) { const s = this.purse.w.sf; this.bite = null; if (!s?.[k]) return; if (--s[k] <= 0) delete s[k]; this.bite = k; }
  stays() { const s = this.purse.w.sf || {}, i = this.purse.w.i; return Object.keys(s).map(k => [k, Math.min(s[k], i['food:' + k] || 0)]).filter(q => q[1] > 0); }
  carry(m) {
    const B = this.care.bath, f = B.floorOf(m), me = this.me(), held = this.bite && me.prop === this.bite ? this.bite : null, L = this.stays(); if (!L.length && !held) { if (f < 0 && this.purse.w.sf) { delete this.purse.w.sf; this.bite = null; } return; }
    if (f === 0 && !this.warned) { this.warned = true; this.say.say('매점 음식은 밖으로 가져갈 수 없어요. 나가시면 없어지니 안에서 다 드시고 가세요.'); this.toast('카운터 직원: “매점 음식은 밖으로 가져갈 수 없어요. 나가시면 없어지니 안에서 다 드시고 가세요.”', 6); } if (f > 0) this.warned = false; if (f >= 0) return;
    for (const [k, n] of L) for (let j = 0; j < n; j++) this.purse.take('food:' + k); if (held) { me.prop = ''; this.push(); const q = L.find(q => q[0] === held); q ? q[1]++ : L.push([held, 1]); } delete this.purse.w.sf; this.bite = null; this.purse.save(); this.draw(); this.play('no'); const t = '손님, 찜질방 음식은 밖으로 가져갈 수 없어요. 남은 음식은 제가 치울게요. 또 오세요!'; this.say.say(t); if (!this.calm()) return this.toast(`카운터 직원: “${t}”`, 6); this.sheet('카운터 직원', b => { b.append(this.el('p', 'npcS', `“${t}”`), this.el('p', '', `없어진 음식: ${L.map(([k, n]) => `${FOOD[k][0]} ${n}개`).join(', ')}`)); });
  }
  // 사우나 건물 안에서는 청결과 피로가 떨어지지 않는다
  inBath(m) { return !!m && this.care.bath.floorOf(m) >= 0; }
  ui() { const n = this.n; this.bars.forEach((b, i) => { b.style.width = n[i] + '%'; b.parentNode.parentNode.classList.toggle('low', n[i] < 20); }); }
  wait(s) { return new Promise(r => setTimeout(r, s * 1000)); }
  // 가까운 거리를 스스로 걸어간다. 길이 막히면 시간이 지나 넘어간다
  walkTo(x, z) { return new Promise(r => { this.goal = { x, z, r, at: performance.now() }; }); }
  steer(m) { const g = this.goal; if (!g) return null; const d = Math.hypot(g.x - m.x, g.z - m.z); if (d < .35 || performance.now() - g.at > 9000) { this.goal = null; g.r(); return null; } return Math.atan2(g.x - m.x, g.z - m.z); }
  // 자동 알바: 정해진 자리를 돌며 일하고 한 번에 5,000원을 받는다
  async work(title, pts, names, rounds) {
    this.busy = true; const me = this.me();
    for (let r = 0; r < rounds && !this.dead; r++) { const L = [0, 1, 2, 3].map(i => pts[(i + r) % pts.length]); for (let i = 0; i < 4 && !this.dead; i++) { const nm = names[i % names.length]; this.show1(`${title}${rounds > 1 ? ` ${r + 1}/${rounds}` : ''}`, `${nm[0]} 중이에요`, i / 4); me.prop = nm[1]; this.push(); await this.walkTo(...L[i]); this.act('sip'); for (let q = 0; q < 3; q++) { this.play('step', 2); await this.wait(.6); } } me.prop = ''; this.push(); this.purse.earn(WAGE, title); this.play('till'); await this.wait(1); }
  }
  free() { this.force(); const i = this.me(); i.emote = null; }
  bed(f) { const L = this.seats.filter(f), q = L.filter(s => !this.taken(s.id)); const s = (q.length ? q : L)[Math.random() * (q.length || L.length) | 0]; return s; }
  async lie(f) { const s = this.bed(f); this.fade(true); await this.wait(.35); this.put(s); await this.wait(.25); this.fade(false); return s; }
  async up(door) { this.fade(true); await this.wait(.3); this.place(...door); this.fade(false); }
  // 배고픔이나 갈증이 0이 되면 쓰러져 응급실로 실려 간다
  async faint(why) {
    if (this.st) return; this.st = 'faint'; this.busy = true; this.free(); const m = this.me().m3, care = this.care; this.bubble(why ? '너무 목말라서… 어지러워…' : '너무 배고파서… 어지러워…'); this.down(true); this.play('slam'); this.show1('쓰러졌어요', why ? '물을 너무 오래 마시지 못했어요.' : '밥을 너무 오래 먹지 못했어요.', null); await this.wait(2.6); if (this.dead) return; this.play('siren'); this.show1('응급실로 가는 중', '구급차가 데리러 왔어요.', null); this.dim.classList.add('on'); await this.wait(3.2); this.down(false); await this.lie(care.er.seats); this.dim.classList.remove('on');
    const n = this.n, a = [...n], T0 = 14; for (let k = 0; k <= T0 * 4 && !this.dead; k++) { const u = k / T0 / 4; n[0] = Math.max(n[0], lerp(a[0], 65, u)); n[1] = Math.max(n[1], lerp(a[1], 65, u)); this.ui(); this.show1('링거 맞는 중', '조금만 누워 있으면 괜찮아져요.', u); if (k % 8 === 0) this.play('drip'); await this.wait(.25); } if (this.dead) return;
    const c = this.purse.coin; if (c < BILL) { const r = Math.ceil((BILL - c) / WAGE); this.show1('진료비가 모자라요', `진료비 ${won(BILL)}, 가진 돈 ${won(c)}. 병원 일을 ${r}번 하고 갚아요.`, null); await this.wait(3.4); await this.up([...care.er.inside, care.er.y, 0]); await this.work('병원 알바', care.er.work, [['바닥 닦기', ''], ['이불 나르기', 'box'], ['약 정리하기', 'tray'], ['침대 정돈하기', '']], r); }
    this.purse.pay(BILL, '응급실 진료비와 링거'); this.show1(''); await this.up(care.er.door.length > 3 ? care.er.door : [care.er.door[0], care.er.door[1], 99, PI]); this.busy = false; this.st = ''; this.purse.save(); this.draw(); this.toast('이제 괜찮아요. 밥과 물을 꼭 챙겨 드세요!', 5);
  }
  /* ---------- 사우나 ---------- */
  // 오늘 쓸 수 있는 열쇠인지. b 목욕탕, z 찜질방
  key(k) { const q = this.purse.w.sk?.[k]; return q && q[0] === this.clock().n ? q[1] : 0; }
  giveKey(k) { const w = this.purse.w; (w.sk ||= {})[k] = [this.clock().n, this.key('b') || this.key('z') || 1 + Math.random() * 120 | 0]; this.purse.save(); return w.sk[k][1]; }
  buyKey(ks) { const L = ks.filter(k => !this.key(k)); if (!L.length) return true; if (this.purse.coin < L.length * BED) { this.toast(`${won(L.length * BED)}이 필요해요. 카운터 일을 도우면 바로 벌 수 있어요.`, 4); return false; } this.purse.pay(L.length * BED, L.length > 1 ? '목욕탕과 찜질방' : L[0] === 'b' ? '목욕탕' : '찜질방'); const n = L.map(k => this.giveKey(k)).pop(); this.play('till'); this.toast(`신발 열쇠 ${n}번을 받았어요. 승강기를 타고 올라가세요.`, 4); this.draw(); return true; }
  // 돈이 없으면 카운터 일을 한 번 돕는다
  async help() { if (this.st) return; this.st = 'help'; this.free(); const B = this.care.bath; await this.up([...B.inside, B.F[0], 0]); await this.work('사우나 알바', B.work, [['수건 나르기', 'box'], ['바닥 닦기', ''], ['신발장 닦기', ''], ['열쇠 정리하기', 'tray']], 1); this.show1(''); this.busy = false; this.st = ''; this.purse.save(); this.draw(); }
  // 아래에서 안내 글자를 말하고, 누르면 목욕탕으로 데려가는 창
  wash(why) { const t = why || '몸이 너무 더러워서 들어갈 수 없어요. 목욕탕에 가서 먼저 씻어 주세요.'; this.say.say(t); this.sheet('목욕탕에 가 주세요', b => { const el = this.el, x = el('button', 'on', '목욕탕으로 이동'); x.onclick = () => { this.close(); this.toBath(); }; b.append(el('p', '', t), el('p', '', `지금 청결 ${Math.round(this.n[2])} · 목욕탕 이용료 ${won(BED)}`), x); }); }
  // 더러우면 true를 돌려주고 안내한다
  stop() { if (!this.dirty) return false; this.wash(); return true; }
  async toBath() { const B = this.care.bath; if (this.key('b')) return this.lift(1); await this.warp(B.lobby[0], B.lobby[2], 0, B.lobby[1]); if (!this.dead) this.desk(); }
  lift(k) { const B = this.care.bath; this.play('ding'); return this.warp(...B.el, PI, B.F[k]); }
  desk() {
    this.sheet('달빛 사우나 카운터', b => { const el = this.el, row = (n, t, lab, f, on = 1) => { const r = el('div', 'bi'), d = el('div'), x = el('button', on ? 'on' : '', lab); d.append(el('b', '', n), el('small', '', t)); x.onclick = f; r.append(d, x); return r; }, L = el('div', 'bagL'), again = () => this.desk(); b.append(el('p', '', `어서 오세요! 한 번 결제하면 오늘 하루 동안 몇 번이든 드나들 수 있어요. 가진 돈 ${won(this.purse.coin)}`));
      for (const [k, n, t, f] of [['b', '2층 목욕탕', '온탕, 냉탕, 샤워, 세신', 1], ['z', '3층 찜질방', '불가마·한약·녹두·아이스방, 스파, 온천, 마사지', 2]]) { const q = this.key(k); L.append(row(q ? `${n} · 열쇠 ${q}번` : `${n} ${won(BED)}`, t, q ? '올라가기' : '결제', () => { if (q) { this.close(); return this.lift(f); } if (this.buyKey([k])) again(); })); } b.append(L);
      if (!this.key('b') && !this.key('z')) { const x = el('button', 'on', `둘 다 결제하기 ${won(BED * 2)}`); x.onclick = () => this.buyKey(['b', 'z']) && again(); b.append(x); } if (this.purse.coin < BED) { const x = el('button', '', `카운터 일 돕고 ${won(WAGE)} 받기`); x.onclick = () => { this.close(); this.help().then(() => this.dead || this.desk()); }; b.append(x); } });
  }
  elev() { const B = this.care.bath, k = B.floorOf(this.me().m3); this.sheet('승강기', b => { const el = this.el, g = el('div', 'seats'); [['1층 카운터', ''], ['2층 목욕탕', 'b'], ['3층 찜질방', 'z']].forEach(([n, q], i) => { const x = el('button', i === k ? '' : 'on', n); x.disabled = i === k; x.onclick = () => { this.close(); if (q && !this.key(q)) { this.say.say(`${n}은 카운터에서 결제한 뒤에 올라갈 수 있어요.`); this.toast(`${n} 열쇠가 없어요. 카운터에서 결제해 주세요.`, 3.5); return k ? this.lift(0) : this.desk(); } this.lift(i); }; g.append(x); }); b.append(el('p', '', '가고 싶은 층을 골라 주세요.'), g); }); }
  // 오후 4시 40분: 모두 찜질방으로 모인다. 열쇠가 없으면 자동으로 결제하고, 돈이 없으면 외상으로 한다
  async gather(c) {
    if (this.st) return; const w = this.purse.w, B = this.care.bath; w.mv = c.n; if (B.floorOf(this.me().m3) < 0 || !this.key('z')) { this.st = 'move'; this.busy = true; this.free(); if (!this.key('z')) { if (this.purse.coin >= BED) this.purse.pay(BED, '찜질방'); else { w.ow = 1; this.toast('돈이 모자라서 찜질방 이용료는 내일 아침에 일해서 갚아요.', 5); } this.giveKey('z'); } if (!c.night) this.say.say('오후 4시 40분입니다. 모두 찜질방으로 이동합니다.'); if (B.floorOf(this.me().m3) < 0) await this.up([...B.mid, B.F[2], PI]); this.busy = false; this.st = ''; this.draw(); if (!c.night) this.toast('찜질방에 도착했어요. 5시가 되면 여기서 자요. 밖에서 자면 몸이 더러워져요.', 6); } this.purse.save();
  }
  // 오후 5시: 사우나 안에 있으면 찜질방에서, 밖에 있으면 그 자리에서 잔다
  async sleep() {
    if (this.st) return; const B = this.care.bath, w = this.purse.w, c0 = this.clock(), key = c0.n; if (w.mv !== key) { await this.gather(c0); if (this.dead) return; } const inside = B.floorOf(this.me().m3) >= 0; this.st = 'sleep'; this.busy = true; this.free(); this.dim.classList.add('rest');
    if (inside) { if (!this.key('z')) { if (this.purse.coin >= BED) this.purse.pay(BED, '찜질방'); else w.ow = 1; this.giveKey('z'); } await this.lie(B.seats); } else { const m = this.me().m3; if (m.swim || m.y > 150 || m.y < .3) await this.up([0, 25, 99, PI]); this.down(true); this.bubble('졸려서… 그냥 여기서 잘래…'); }
    while (!this.dead) { const c = this.clock(); if (c.n !== key || !c.night) break; this.show1(inside ? '찜질방에서 자는 중' : '길에서 자는 중', `아침까지 ${Math.ceil(c.left)}초`, 1 - c.left / NIGHT); if (Math.random() < .25) this.bubble('쿨쿨…', true); await this.wait(1); } if (this.dead) return; this.dim.classList.remove('rest'); this.play('rooster'); const n = this.n; n[3] = inside ? 100 : Math.max(n[3], 55); if (!inside) n[2] = 0; this.ui();
    if (w.ow) { if (!inside) this.down(false); this.show1('이용료를 갚아야 해요', `찜질방 이용료 ${won(BED)}. 아침 일을 한 번 도와드려요.`, null); await this.wait(2.6); await this.up([...B.inside, B.F[0], 0]); await this.work('사우나 알바', B.work, [['수건 나르기', 'box'], ['바닥 닦기', ''], ['신발장 닦기', ''], ['열쇠 정리하기', 'tray']], 1); this.purse.pay(BED, '찜질방 이용료'); w.ow = 0; }
    this.show1(''); if (inside) await this.up([B.door[0], B.door[1], 99, 0]); else this.down(false); this.busy = false; this.st = ''; this.purse.save(); this.draw(); this.toast(`좋은 아침이에요! ${WD[this.clock().wd]}요일 오전 8시예요.`, 5); if (!inside) this.wash('길에서 자서 온몸이 더러워졌어요. 목욕탕에 가서 씻어 주세요. 씻기 전에는 놀이공원에 들어가거나 음식을 주문할 수 없어요.');
  }
  // 탕, 샤워, 찜질, 마사지: 자리에 있는 동안 청결과 피로가 찬다
  rest(dt, m) {
    const s = m?.mode === 3 ? this.seats[m.id] : null, q = s?.fx && !this.busy ? s : null; if (!q) { if (this.fx) { this.fx = null; this.show1(''); } return; } const n = this.n; if (this.fx !== q) { this.fx = q; this.fxD = 0; this.fxT = 0; if (/탕|스파|온천/.test(q.n)) this.play('splash', .5); } n[2] = Math.min(100, n[2] + q.fx[0] * dt); n[3] = Math.min(100, n[3] + q.fx[1] * dt); if ((this.fxT -= dt) > 0) return; this.fxT = .25; this.ui();
    const a = q.fx[0] > 0 ? n[2] : 100, b = q.fx[1] > 0 ? n[3] : 100, done = a >= 99.9 && b >= 99.9, T0 = { 샤워: '쏴아, 시원하게 씻고 있어요', 세신: '세신사가 꼼꼼히 밀어 드려요', 마사지: '마사지사가 어깨를 풀어 드려요', 씻기: '비누 거품으로 씻고 있어요' }[q.n] || (q.cold ? '으, 차가워! 정신이 번쩍 들어요' : q.hot ? '땀이 쭉 나면서 몸이 풀려요' : '따뜻해서 몸이 노곤해져요'); this.show1(done ? `${q.n} · 개운해요!` : q.n, done ? '다 됐어요. 일어나도 좋아요.' : `${T0} · ${q.fx[0] > 0 ? `청결 ${Math.round(n[2])}  ` : ''}피로 ${Math.round(n[3])}`, Math.min(a, b) / 100); if (done && !this.fxD) { this.fxD = 1; this.play('ding'); this.act('cheer'); this.purse.save(); } if (Math.random() < .05 && q.n === '샤워') this.play('splash', .25);
  }
  tick(dt, t) {
    const i = this.me(), m = i?.m3; if (!m) return; const c = this.clock(), n = this.n;
    if (!this.busy && !c.night && !document.hidden) { const k = m.sp > 3.2 && m.mode === 0 ? 1.7 : 1; n[0] = Math.max(0, n[0] - HUNGER * dt * k); n[1] = Math.max(0, n[1] - THIRST * dt * k); if (m.sp > .3 && m.mode === 0 && !this.inBath(m)) { const r = m.sp > 3.2 ? 1.7 : 1; n[2] = Math.max(0, n[2] - DIRT * dt * r); n[3] = Math.max(0, n[3] - TIRE * dt * r); } } this.rest(dt, m); for (const q of this.care.bath.bars) { q.off = !!this.key(q.k); if (!q.off && !this.busy && Math.abs(m.y - this.care.bath.F[q.f]) < 1 && Math.hypot(m.x - q.at[0], m.z - q.at[1]) < 1.25 && !(this.barT > t)) { this.barT = t + 7; this.toast(`${q.f + 1}층 열쇠가 없어요. 1층 카운터에서 결제하면 문이 열려요.`, 4); } }
    if ((this.uiT -= dt) < 0) { this.uiT = .5; this.ui(); this.phase(c); if (!this.busy) this.carry(m); } if ((this.saveT += dt) > 60) { this.saveT = 0; this.purse.save(); }
    if (!this.busy && !c.night && (this.cryT -= dt) < 0) { const L = n.map((v, k) => [v, k]).filter(q => q[0] < (q[1] === 2 ? 20.5 : 35)).sort((a, b) => a[0] - b[0]); if (L.length) { const [v, k] = L[0], A = [['밥을 먹어야 합니다…', '아, 배고파…', '너무 배고파요. 밥을 먹어야 합니다.'], ['물을 마셔야 합니다…', '아, 목말라…', '목이 너무 말라요. 물을 마셔야 합니다.'], ['목욕탕에 가야 합니다…', '아, 씻고 싶다…', '몸이 더러워요. 목욕탕에 가서 씻어야 합니다.'], ['쉬어야 합니다…', '아, 피곤해…', '너무 피곤해요. 쉬거나 목욕을 해야 합니다.']][k]; if (v < 10) { this.bubble(A[0]); this.say.say(A[2]); this.cryT = 16; } else { this.bubble(A[1]); this.cryT = 20 + Math.random() * 14; } } else this.cryT = 3; }
    if (n[2] > 30) this.nag = 0; else if (n[2] <= 20 && !this.nag && !this.busy && !c.night && m.mode === 0 && this.calm()) { this.nag = 1; this.wash('청결이 낮아졌어요. 사우나 2층 목욕탕에 가서 씻어 주세요.'); }
    if (!this.busy && (n[0] <= 0 || n[1] <= 0) && !this.riding()) this.faint(n[1] <= 0 ? 1 : 0); if (!this.st && !this.riding() && !this.busy) { if (c.night) this.sleep(); else if (c.min >= GO && this.purse.w.mv !== c.n) this.gather(c); } this.stage(c, dt, t);
  }
  phase(c) {
    const p = !c.night && c.min >= 980 ? 'dusk' : 'day'; if (p !== this.ph) { const first = !this.ph; this.ph = p; this.setTime(p); if (p === 'dusk' && !(first && c.min > 995)) this.alarm(); } if (this.ph === 'dusk') { const k = c.min >= 1012 ? 1 : 0; if (k !== this.al && this.al != null && k > this.al) { this.play('alarm'); this.toast(this.care.bath.floorOf(this.me().m3) < 0 ? '곧 오후 5시예요. 밖에서 자면 내일 몸이 더러워져요!' : '곧 오후 5시예요. 잘 준비를 해 주세요.', 4); } this.al = k; } else this.al = 0;
    const fri = c.wd === 4 && !c.night; if (fri && c.min >= 585 && c.min < 600 && this.an !== c.n) { this.an = c.n; this.toast('오늘은 금요일! 오전 10시부터 놀이공원 공연장에서 공연이 열려요.', 6); }
    const s = this.cur(c), St = this.care.stage; if (s && s.on) St.show(s.name, `${s.k + 1}번째 공연 · 오후 3시까지`, '#ffe27a'); else if (s) St.show('곧 시작합니다', `다음 공연: ${s.name}`); else St.show('금요일 오전 10시', fri && c.min < 600 ? '오늘 공연이 있어요!' : fri ? '오늘 공연이 끝났어요. 고맙습니다!' : `다음 공연까지 실제로 ${this.until(c)}`);
  }
  until(c) { const d = (4 - c.wd + 7) % 7 || 7, s = d * CYC - c.t + 360, h = Math.floor(s / 3600), m = Math.ceil(s % 3600 / 60); return h ? `${h}시간 ${m}분` : `${m}분`; }
  alarm() { this.play('alarm'); this.say.say('딩동댕. 오후 4시 20분입니다. 20분 뒤인 4시 40분에 모두 찜질방으로 이동합니다. 하던 일을 마무리해 주세요.'); this.toast('4시 40분이 되면 모두 찜질방으로 이동해요. 실제로 1분 남았어요.', 6); navigator.vibrate?.([200, 100, 200]); }
  // 금요일 10시~15시(실제 15분): 네 가지 공연을 무작위 순서로
  cur(c) { if (c.wd !== 4 || c.night || c.min < 600 || c.min >= 900) return null; const r = rng(c.n * 7 + 3), L = SHOWS.map(s => [r(), s]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]), el = (c.min - 600) * 3, k = Math.min(3, Math.floor(el / 225)), t = el - k * 225; return { k, name: L[k][0], id: L[k][1], t: t - 14, on: t > 14 && t < 221 }; }
  stage(c, dt, t) {
    const St = this.care.stage, s = this.cur(c), d = Math.hypot(this.C.position.x - St.x, this.C.position.z - St.z), near = d < 105 && s; if (!near) { if (this.troupe) { this.troupe.forEach(b => { b.root.removeFromParent(); b.drop?.(); }); this.troupe = null; this.tid = ''; St.lights(false); } this.music = null; return; }
    if (!this.troupe) { this.troupe = ['mint', 'mocha', 'bori', 'sora', 'peach'].map(k => new Body(k, this.props, this.mats)); this.troupe.forEach(b => this.S.add(b.root)); } const beat = s.t * BPM[s.id] / 60; if (this.tid !== s.id) { this.tid = s.id; this.fans?.forEach(o => o.removeFromParent()); this.fans = []; if (s.id === 'fan') this.troupe.forEach(b => { for (const h of ['handL', 'handR']) { const g = this.fan(h === 'handL'); b.b[h].add(g); this.fans.push(g); } }); }
    const go = s.on ? smooth(0, 2, s.t) : 0, F = { idol: q => [[0, 0], [-1, .3], [1, .3], [-2, .8], [2, .8]][(q + Math.floor(beat / 32)) % 5], fan: q => { const a = q * 1.257 + beat * .09; return [Math.sin(a) * 1.25, Math.cos(a) * .8]; }, swing: q => [q - 2 + Math.sin(beat * PI / 8) * .35, (q % 2) * .5], robot: q => [(q - 2) * .9, q === 2 ? -.4 : .4], waltz: q => { const a = q * 1.257 + beat * .14; return [Math.sin(a) * 1.5, Math.cos(a * 1) * .7]; }, latin: q => [q - 2 + Math.sin(beat * PI / 4 + q) * .18, Math.sin(beat * PI / 8 + q * 1.3) * .5] }[s.id];
    this.troupe.forEach((b, q) => { const [a, z] = F(q), x = St.x + a * 2.5, Z = St.z + .2 + z * 1.9, e = 1 - Math.exp(-4 * dt); b.px = b.px == null ? St.x + (q - 2) * 2.4 : lerp(b.px, go ? x : St.x + (q - 2) * 1.9, e); b.pz = b.pz == null ? St.z - 2.5 : lerp(b.pz, go ? Z : St.z + 1.2, e); const turn = !go ? 0 : s.id === 'waltz' ? -beat * PI / 3 + q * 1.2 : s.id === 'fan' ? Math.sin(beat * .2 + q) * .6 : s.id === 'idol' && beat % 32 > 30 ? (beat % 32 - 30) * PI : s.id === 'swing' && beat % 16 > 14 ? (beat % 16 - 14) * PI : 0; b.root.position.set(b.px, St.y + .04, b.pz); b.root.rotation.y = turn; b.update(dt, { mode: 'stand', speed: 0, emote: go ? null : 'wave', show: go ? { id: s.id, b: beat, q } : null, mood: '웃음', since: t % 9 }); });
    St.lights(!!go, beat); this.music = s.on && d < 95 ? { id: s.id, t: s.t, v: clamp(1.25 - d / 80) ** 1.5 } : null;
  }
  fan(l) { const g = new T.Group(), s = new T.Mesh(new T.CircleGeometry(.34, 16, .25, PI - .5), new T.MeshLambertMaterial({ color: '#f06a9a', side: T.DoubleSide })), e = new T.Mesh(new T.RingGeometry(.31, .4, 16, 1, .2, PI - .4), new T.MeshLambertMaterial({ color: '#fff0f5', side: T.DoubleSide })); e.position.z = .004; g.add(s, e); g.position.set(0, -.08, .06); g.rotation.set(-PI / 2 + .2, 0, l ? .3 : -.3); return g; }
  end() { this.dead = true; this.card.remove(); this.dim.remove(); this.box.remove(); this.goal?.r(); this.troupe?.forEach(b => b.root.removeFromParent()); }
}
