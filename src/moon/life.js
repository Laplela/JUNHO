// 마을 생활: 시각(실제 1분 = 마을 20분), 배고픔과 갈증, 응급실, 찜질방 취침, 금요일 공연
import * as T from 'three';
import { clamp, lerp, smooth, rng } from './kit.js';
import { Body } from './body.js';
import { SHOWS, BPM } from './care.js';
const PI = Math.PI, DAY = 1620, NIGHT = 60, CYC = DAY + NIGHT, WD = ['월', '화', '수', '목', '금', '토', '일'], won = n => n.toLocaleString() + '원';
// 배고픔은 22분, 갈증은 17분이면 바닥난다. 달리면 더 빨리 준다
const HUNGER = 100 / 1320, THIRST = 100 / 1020, BILL = 10000, WAGE = 5000, BED = 1000;
export const clockAt = ms => { const s = ms / 1000, n = Math.floor(s / CYC), t = s - n * CYC; return { n, t, wd: n % 7, night: t >= DAY, min: 480 + Math.min(t, DAY) / 3, left: CYC - t }; };
const hm = m => { const h = Math.floor(m / 60) % 24, k = Math.floor(m % 60); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(k).padStart(2, '0')}`; };
export class Life {
  constructor(x) {
    Object.assign(this, x); this.busy = false; this.goal = null; this.st = ''; this.cryT = 20; this.saveT = 0; this.uiT = 0; this.ph = ''; const el = this.el;
    this.box = el('div'); this.box.id = 'need'; this.bars = ['밥', '물'].map((n, i) => { const r = el('div', i ? 'nw' : 'nh'), b = el('i'); r.append(el('b', '', n), el('span')); r.lastChild.append(b); this.box.append(r); return b; }); this.hud.append(this.box);
    this.card = el('div'); this.card.id = 'care'; this.card.hidden = true; this.cT = el('b'); this.cS = el('p'); this.cB = el('div', 'bar'); this.cB.append(el('i')); this.card.append(this.cT, this.cS, this.cB); document.body.append(this.card); this.dim = el('div'); this.dim.id = 'dim3'; document.body.append(this.dim);
  }
  get n() { const w = this.purse.w; if (!Array.isArray(w.n) || !w.n.every(Number.isFinite)) w.n = [85, 85]; return w.n; }
  get can() { const n = this.n; return n[0] >= 20 && n[1] >= 20; }
  clock() { return clockAt(this.now()); }
  tag() { const c = this.clock(); return `${WD[c.wd]}요일 ${c.night ? '밤 · 취침' : hm(c.min)}`; }
  show1(t, s, k) { this.card.hidden = !t; if (!t) return; if (this.cT.textContent !== t) this.cT.textContent = t; if (this.cS.textContent !== s) this.cS.textContent = s; this.cB.hidden = k == null; if (k != null) this.cB.firstChild.style.width = clamp(k) * 100 + '%'; }
  feed(k, [h, w]) { const n = this.n; n[0] = clamp(n[0] + h, 0, 100); n[1] = clamp(n[1] + w, 0, 100); this.ui(); }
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
  // 오후 5시: 모두 찜질방에서 잔다
  async sleep() {
    if (this.st) return; this.st = 'sleep'; this.busy = true; this.free(); const care = this.care, w = this.purse.w, c0 = this.clock(), key = c0.n; if (w.sl !== key) { w.sl = key; if (this.purse.coin >= BED) { this.purse.pay(BED, '찜질방'); w.ow = 0; } else { w.ow = 1; this.toast('돈이 모자라서 찜질방 이용료는 내일 아침에 일해서 갚아요.', 5); } this.purse.save(); } await this.lie(care.bath.seats); this.dim.classList.add('night');
    while (!this.dead) { const c = this.clock(); if (c.n !== key || !c.night) break; this.show1('찜질방에서 자는 중', `내일 오전 8시까지 ${Math.ceil(c.left)}초`, 1 - c.left / NIGHT); if (Math.random() < .22) this.bubble('쿨쿨…', true); await this.wait(1); } if (this.dead) return; this.dim.classList.remove('night'); this.play('rooster');
    if (w.ow) { this.show1('이용료를 갚아야 해요', `찜질방 이용료 ${won(BED)}. 아침 일을 한 번 도와드려요.`, null); await this.wait(2.6); await this.up([...care.bath.inside, care.bath.y, 0]); await this.work('찜질방 알바', care.bath.work, [['수건 나르기', 'box'], ['바닥 닦기', ''], ['매트 정리하기', ''], ['식혜 나르기', 'tray']], 1); this.purse.pay(BED, '찜질방 이용료'); w.ow = 0; }
    this.show1(''); await this.up([care.bath.door[0], care.bath.door[1], 99, PI]); this.busy = false; this.st = ''; this.purse.save(); this.draw(); this.toast(`좋은 아침이에요! ${WD[this.clock().wd]}요일 오전 8시예요.`, 5);
  }
  tick(dt, t) {
    const i = this.me(), m = i?.m3; if (!m) return; const c = this.clock(), n = this.n;
    if (!this.busy && !c.night && !document.hidden) { const k = m.sp > 3.2 && m.mode === 0 ? 1.7 : 1; n[0] = Math.max(0, n[0] - HUNGER * dt * k); n[1] = Math.max(0, n[1] - THIRST * dt * k); }
    if ((this.uiT -= dt) < 0) { this.uiT = .5; this.ui(); this.phase(c); } if ((this.saveT += dt) > 60) { this.saveT = 0; this.purse.save(); }
    if (!this.busy && !c.night && (this.cryT -= dt) < 0) { const L = n.map((v, k) => [v, k]).filter(q => q[0] < 35).sort((a, b) => a[0] - b[0]); if (L.length) { const [v, k] = L[0]; if (v < 10) { this.bubble(k ? '물을 마셔야 합니다…' : '밥을 먹어야 합니다…'); this.say.say(k ? '목이 너무 말라요. 물을 마셔야 합니다.' : '너무 배고파요. 밥을 먹어야 합니다.'); this.cryT = 14; } else { this.bubble(k ? '아, 목말라…' : '아, 배고파…'); this.cryT = 20 + Math.random() * 14; } } else this.cryT = 3; }
    if (!this.busy && (n[0] <= 0 || n[1] <= 0) && !this.riding()) this.faint(n[1] <= 0 ? 1 : 0); if (c.night && !this.st && !this.riding()) this.sleep(); this.stage(c, dt, t);
  }
  phase(c) {
    const p = c.night ? 'night' : c.min >= 980 ? 'dusk' : 'day'; if (p !== this.ph) { const first = !this.ph; this.ph = p; this.setTime(p); if (p === 'dusk' && !(first && c.min > 1010)) this.alarm(); } if (this.ph === 'dusk') { const k = c.min >= 1010 ? 2 : c.min >= 995 ? 1 : 0; if (k !== this.al && this.al != null && k > this.al) { this.play('alarm'); this.toast(k === 2 ? '10분 뒤 오후 5시예요. 모두 찜질방에서 자요.' : '오후 5시까지 25분 남았어요.', 4); } this.al = k; } else this.al = 0;
    const fri = c.wd === 4 && !c.night; if (fri && c.min >= 585 && c.min < 600 && this.an !== c.n) { this.an = c.n; this.toast('오늘은 금요일! 오전 10시부터 놀이공원 공연장에서 공연이 열려요.', 6); }
    const s = this.cur(c), St = this.care.stage; if (s && s.on) St.show(s.name, `${s.k + 1}번째 공연 · 오후 3시까지`, '#ffe27a'); else if (s) St.show('곧 시작합니다', `다음 공연: ${s.name}`); else St.show('금요일 오전 10시', fri && c.min < 600 ? '오늘 공연이 있어요!' : fri ? '오늘 공연이 끝났어요. 고맙습니다!' : `다음 공연까지 실제로 ${this.until(c)}`);
  }
  until(c) { const d = (4 - c.wd + 7) % 7 || 7, s = d * CYC - c.t + 360, h = Math.floor(s / 3600), m = Math.ceil(s % 3600 / 60); return h ? `${h}시간 ${m}분` : `${m}분`; }
  alarm() { this.play('alarm'); this.say.say('딩동댕. 오후 4시 20분입니다. 40분 뒤인 오후 5시에는 모두 찜질방에서 잠을 잡니다. 하던 일을 마무리해 주세요.'); this.toast('오후 5시까지 40분 남았어요. 5시가 되면 모두 찜질방에서 자요.', 6); navigator.vibrate?.([200, 100, 200]); }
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
