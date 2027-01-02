// 차와 배 빌리기: 돈을 내고 빌리고, 주차 자리에 세운 뒤 주차 관리인에게 말해야 반납이 끝난다. 말 없이 마을 하루가 지나면 자동으로 옮기고 벌금을 뺀다
import * as T from 'three';
import { Batch, board, clamp } from './kit.js';
import { PEAK } from './land.js';
import { won } from '../purse.js';
const PI = Math.PI, jo = (t, a, b) => t + ((t.charCodeAt(t.length - 1) - 44032) % 28 ? a : b); export const FINE = 3000;
// 이름, 세울 수 있는 것, 구역 [x0, z0, x1, z1], 관리인 자리, 바닥에 그릴 주차 칸 [x, z, 칸 수]
const AREAS = [
  { n: '달빛 렌터카', k: ['car'], b: [-82, 35, -41, 52.5], p: [-48.6, 37.6, 0], s: null },
  { n: '해안도로 전망 주차장', k: ['car'], b: [-139, 41, -129, 59], p: [-139.6, 50, PI / 2], s: null },
  { n: '해안 산책로 주차장', k: ['car'], b: [-139, -19, -129, -1], p: [-139.6, -10, PI / 2], s: null },
  { n: '산 정상 주차장', k: ['car'], b: [PEAK.x - 10, PEAK.z - 37, PEAK.x + 13, PEAK.z - 22], p: [PEAK.x + 1.6, PEAK.z - 25, PI], s: null },
  { n: '골프장 주차장', k: ['car'], b: [259, -323, 281, -308], p: [265, -312, PI], s: null },
  { n: '스키장 주차장', k: ['car'], b: [352, -299, 386, -283], p: [357, -287, PI], s: null },
  { n: '항구 선착장', k: ['boat', 'plane'], b: [197, 94, 248, 158], p: [216.2, 123.4, PI / 2], s: null, y: 1.7 },
  { n: '해수욕장 선착장', k: ['boat', 'plane'], b: null, p: null, s: null }];
const KN = { car: '자동차', boat: '제트스키', plane: '수상비행기' };
export const rentable = c => !!KN[c.type];
export class Rent {
  constructor(x) { Object.assign(this, x); this.busy = false; this.areas = []; }
  get L() { const w = this.purse.w; return Array.isArray(w.rv) ? w.rv : w.rv = []; }
  day() { return this.life().clock().n; }
  mine(c) { return this.L.find(q => q.id === c.id); }
  in(a, c) { const b = a.b; return a.k.includes(c.type) && c.x > b[0] && c.x < b[2] && c.z > b[1] && c.z < b[3]; }
  // 관리인과 표지판, 바닥 주차 칸
  build(mats, crowd, land, S) {
    const jets = this.cars.filter(c => c.type === 'boat' && c.home[0] < 0); if (jets.length) { const X = Math.min(...jets.map(c => c.home[0])), xs = Math.max(...jets.map(c => c.home[0])); let x = xs; while (x < -130 && land.at(x, 11, 99) < .55) x += .5; Object.assign(AREAS[7], { b: [X - 9, -14, xs + 9, 19], p: [x + 1.2, 11, -PI / 2] }); }
    for (const a of AREAS) { if (!a.b || !this.cars.some(c => a.k.includes(c.type))) continue; const q = { x: a.p[0], z: a.p[1] }, y0 = a.y ?? land.at(q.x, q.z, 99); if (!a.y) land.push(q, .5, y0); const y = a.y ?? land.at(q.x, q.z, 99), g = new T.Group(), sea = a.k[0] === 'boat', sx = Math.cos(a.p[2]), sz = -Math.sin(a.p[2]), X = q.x + sx * 1.5, Z = q.z + sz * 1.5; a.at = [q.x, y, q.z];
      const b = new Batch(mats); for (const s of [-.95, .95]) b.beam('metal', [X + sx * s, y, Z + sz * s], [X + sx * s, y + 2.35, Z + sz * s], .045, '#8d96a0'); b.rbox('plain', 2.3, .98, .06, .03, '#ffffff', X, y + 1.98, Z, { ry: a.p[2] }); g.add(b.build()); const m = new T.Mesh(new T.PlaneGeometry(2.2, .9), board([sea ? 'P 배 세우는 곳' : 'P 주차장', '반납은 관리인에게 말해 주세요'], '#2f6fd0', '#ffffff', 512, 210)); m.position.set(X + Math.sin(a.p[2]) * .04, y + 1.98, Z + Math.cos(a.p[2]) * .04); m.rotation.y = a.p[2]; g.add(m); S.add(g);
      a.npc = crowd.add(q.x, y, q.z, a.p[2], { top: '#2f6fd0', bot: '#2b3648', cap: '#2f6fd0', name: sea ? '선착장 관리인' : '주차 관리인', ask: 'park', girl: false, say: [sea ? '배를 구역 안에 세운 뒤 저에게 꼭 말해 주세요.' : '차를 세운 뒤 저에게 꼭 말해 주세요.'] }); a.npc.act = () => this.chk === a ? { k: 'check' } : null; a.npc.area = a; this.areas.push(a); }
  }
  // 처음 타는 차면 값을 묻고, 내가 빌린 차면 바로 탄다
  want(c, fee, go) {
    if (this.mine(c)) return true; const ok = this.purse.coin >= fee, n = c.c.name;
    this.sheet(`${n} 빌리기`, b => { const el = this.el, li = (t, v) => { const r = el('div', 'li'); r.append(el('b', '', t), el('span', '', v)); b.append(r); }; b.append(el('p', '', `빌린 뒤에는 ${KN[c.type] === '자동차' ? '주차장' : '배 세우는 곳'} 아무 데나 세우고, 파란 모자를 쓴 관리인에게 말해야 반납이 끝나요. 빌린 자리로 돌아오지 않아도 괜찮아요.`)); li('빌리는 값', won(fee)); li('가진 돈', won(this.purse.coin)); li('돌려줄 때', '오늘 오후 5시 전까지'); li('말 없이 하루가 지나면', `벌금 ${won(FINE)} 자동이체`);
      const x = el('button', 'on', ok ? `${won(fee)} 내고 빌리기` : '돈이 모자라요. 알바 거리로 가기'); x.style.marginTop = '12px'; x.onclick = () => { this.close(); if (!ok) return this.warp(135, -2, 0); if (!this.purse.pay(fee, `${n} 빌리기`)) return; this.L.push({ id: c.id, n, t: c.type, d: this.day() }); this.purse.save(); go(); }; b.append(x); }); return false;
  }
  // 운전석에서 내렸을 때 알려 준다
  left(c) { if (!this.mine(c)) return; const a = this.areas.find(a => this.in(a, c)); this.toast(a ? `${a.n}에 세웠어요. 이제 관리인에게 말하면 반납이 끝나요.` : `여기는 세우는 곳이 아니에요. 오늘 안에 ${c.type === 'car' ? '주차장' : '배 세우는 곳'}에 세우고 관리인에게 말해 주세요.`, 5); }
  // 관리인과 이야기: 차를 살펴보고 이상이 없으면 반납이 끝난다
  talk(n) {
    const a = n.area, L = this.L.filter(q => a.k.includes(q.t)), el = this.el; if (this.busy) return; this.act('wave');
    this.sheet(n.o.name, b => { const g = el('div', 'seats'), W = a.k[0] === 'car' ? '차' : '배', say = t => b.append(el('p', 'npcS', `“${t}”`)); if (!L.length) say(`${W}를 빌리셨다면 여기 ${W} 세우는 곳에 세우고 말해 주세요. 지금은 반납할 ${W}가 없네요.`); else { say('세우셨나요? 제가 한번 살펴볼게요.'); for (const q of L) { const c = this.cars[q.id], ok = this.in(a, c), x = el('button', ok ? 'on' : '', `${q.n} 반납하기`); x.onclick = () => { this.close(); this.check(a, q, c); }; g.append(x); } }
      const x = el('button', '', '반납 방법 듣기'); x.onclick = () => this.sheet('반납 방법', q => { q.append(el('p', '', `1. 표지판이 있는 곳이면 어디든 ${W}를 세워요. 처음 자리가 아니어도 괜찮아요.`), el('p', '', '2. 완전히 멈추고 내려요.'), el('p', '', '3. 관리인에게 말하면 이상이 없는지 살펴봐요.'), el('p', '', `말 없이 하루가 지나면 ${W}는 저절로 옮겨지고 벌금 ${won(FINE)}이 빠져나가요.`), el('p', '', `세울 수 있는 곳: ${this.areas.filter(o => o.k[0] === a.k[0]).map(o => o.n).join(', ')}`)); }); g.append(x); b.append(g); });
  }
  async check(a, q, c) {
    const w = s => new Promise(r => setTimeout(r, s * 1000)), W = c.type === 'car' ? '차' : '배', who = this.inSeat(c.id); if (!this.in(a, c)) { this.say.say(`${W}가 여기에 없네요.`); return this.toast(`${jo(q.n, '이', '가')} ${a.n} 안에 없어요. 구역 안에 세운 뒤 다시 말해 주세요.`, 5); } if (who) return this.toast('아직 타고 있는 사람이 있어요. 모두 내린 뒤에 말해 주세요.', 4);
    this.busy = true; this.chk = a; this.life().busy || this.hold(true); const P = [`${W} 자리 확인`, '시동이 꺼졌는지 확인', `문과 등 확인`, '긁힌 곳 확인']; for (let i = 0; i < P.length; i++) { this.card(`${q.n} 살펴보는 중`, `${P[i]}… 이상 없음`, (i + 1) / P.length); this.play('click'); await w(.75); } this.card(''); this.chk = null; this.busy = false; this.hold(false);
    const i = this.L.indexOf(q); if (i >= 0) this.L.splice(i, 1); c.on = false; c.light = c.sig = 0; this.purse.save(); this.play('ding'); this.say.say('이상 없습니다. 반납이 끝났어요. 안녕히 가세요!'); this.toast(`이상 없어요! ${q.n} 반납이 끝났어요.`, 4.5); this.draw();
  }
  // 하루가 지났는지 살핀다
  tick() {
    if (this.busy) return; const L = this.L, now = this.life()?.clock(); if (!now || !L.length) return; if (!now.night && now.min >= 960 && this.nag !== now.n) { this.nag = now.n; this.toast(`빌린 ${jo(L.map(q => q.n).join(', '), '을', '를')} 아직 반납하지 않았어요. 오후 5시 전에 세우고 관리인에게 말해 주세요.`, 7); this.say.say('빌린 차나 배를 오늘 안에 반납해 주세요.'); }
    const late = L.filter(q => q.d < now.n && !(this.inSeat(q.id))); if (!late.length || now.night || this.life().busy) return; for (const q of late) { L.splice(L.indexOf(q), 1); const c = this.cars[q.id]; if (c) this.home(c); }
    const sum = FINE * late.length, short = this.purse.fine(sum, '반납 벌금'); this.play('slam'); this.sheet('반납 벌금 안내', b => { const el = this.el, li = (t, v) => { const r = el('div', 'li'); r.append(el('b', '', t), el('span', '', v)); b.append(r); }; b.append(el('p', '', `${jo(late.map(q => q.n).join(', '), '을', '를')} 관리인에게 말하지 않은 채 하루가 지났어요. 주차 자리로 옮겨 두었고, 벌금은 자동이체로 빠져나갔어요.`)); li('벌금', won(sum)); if (short) li('모자란 돈', `${won(short)} · 다음에 돈을 벌면 빠져나가요`); li('남은 돈', won(this.purse.coin)); }); this.draw();
  }
  // 원래 자리가 차 있으면 같은 종류의 빈 자리에 세운다
  home(c) { const free = h => !this.cars.some(o => o !== c && Math.hypot(o.x - h[0], o.z - h[2]) < 2.2), H = [c.home, ...this.cars.filter(o => o !== c && o.type === c.type).map(o => o.home)].find(free) || c.home; if (this.areas.some(a => this.in(a, c))) return; this.put(c, H); }
  dots() { return this.L.map(q => { const c = this.cars[q.id]; return c && { x: c.x, z: c.z, t: '빌린 ' + q.n }; }).filter(Boolean); }
}
