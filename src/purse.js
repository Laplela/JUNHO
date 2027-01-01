// 게임 속 돈과 가방. 진짜 돈과는 아무 상관이 없다. 계정에 함께 저장되어 다른 기기에서도 이어진다
import { FOOD } from './food.js';
const won = n => n.toLocaleString() + '원', day = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
export const PASS = { park: ['놀이공원 티켓', 15000], water: ['물놀이장 티켓', 10000] };
export const fishPrice = (n, cm) => n === '낡은 장화' ? 10 : n === '반짝이는 조개' ? 1500 : Math.round((300 + cm * cm * .7 * (/황금/.test(n) ? 8 : 1)) / 10) * 10;
// 가방 정리 기준
export const CATS = [['all', '전체'], ['fish', '물고기'], ['food', '음식'], ['gear', '내 장비'], ['pass', '티켓']];
export class Purse {
  constructor(acct, toast) { this.a = acct; this.toast = toast; }
  get w() { const w = this.a.wal; return w && Number.isFinite(w.c) && w.i ? w : this.a.wal = { c: 50000, d: 0, h: 0, i: {}, t: {} }; }
  get coin() { return this.w.c; }
  save() { this.a.set({}); this.change?.(); }
  pay(n, why) { if (!n) return true; const w = this.w; if (w.c < n) { this.toast(`${why}: ${won(n)}이 필요해요. 지금 ${won(w.c)} 있어요. 낚시나 운동으로 벌 수 있어요.`, 4); return false; } w.c -= n; this.save(); this.ring?.(-n); this.toast(`${why} ${won(n)} · 남은 돈 ${won(w.c)}`, 2.6); return true; }
  earn(n, why) { this.w.c = Math.min(9999999, this.w.c + n); this.save(); this.ring?.(n); this.toast(`${why} +${won(n)} · 가진 돈 ${won(this.w.c)}`, 3); }
  // 하루에 한 번 용돈, 다 썼을 때는 조금 더
  daily() { const w = this.w, d = day(); if (w.d !== d) { const first = !w.d; w.d = d; if (first) { this.save(); setTimeout(() => this.toast(`환영 선물로 ${won(w.c)}을 받았어요. 게임 안에서만 쓰는 돈이에요.`, 5), 6000); } else setTimeout(() => this.earn(20000, '오늘의 용돈'), 6000); } else if (w.c < 3000 && Date.now() - w.h > 6e5) { w.h = Date.now(); this.earn(10000, '돈이 떨어져서 용돈을 받았어요'); } }
  add(k, n = 1) { const i = this.w.i; if (!i[k] && Object.keys(i).length >= 160) { this.toast('가방이 가득 찼어요. 물고기를 팔거나 음식을 먹어 비워 주세요.'); return false; } i[k] = (i[k] || 0) + n; this.save(); return true; }
  take(k) { const i = this.w.i; if (!i[k]) return false; if (--i[k] <= 0) delete i[k]; this.save(); return true; }
  food() { return Object.keys(this.w.i).filter(k => k.startsWith('food:') && FOOD[k.slice(5)]).map(k => [k.slice(5), this.w.i[k]]); }
  fish() { return Object.keys(this.w.i).filter(k => k.startsWith('fish:')).map(k => { const [, n, cm] = k.split(':'); return [k, n, +cm || 0, this.w.i[k]]; }); }
  has(k) { return this.w.t[k] === day(); }
  // 티켓: 사면 가방에 들어가고, 처음 대는 순간 오늘 날짜 도장이 찍혀 하루 동안 다시 쓸 수 있다
  tickets(k) { return this.w.i['ticket:' + k] || 0; }
  ready(k) { return this.has(k) || this.tickets(k) > 0; }
  buy(k) { if (!this.pay(PASS[k][1], PASS[k][0])) return false; if (this.add('ticket:' + k)) return true; this.earn(PASS[k][1], '돌려받기'); return false; }
  stamp(k) { if (this.has(k)) return true; if (!this.take('ticket:' + k)) return false; this.w.t[k] = day(); this.save(); return true; }
  // 자동 정리: 종류별로 모으고 물고기는 큰 것부터
  tidy() { const i = this.w.i, K = Object.keys(i), o = {}, rank = k => k.startsWith('fish:') ? 0 : 1; K.sort((a, b) => rank(a) - rank(b) || (rank(a) ? a.localeCompare(b, 'ko') : b.split(':')[2] - a.split(':')[2])); for (const k of K) o[k] = i[k]; this.w.i = o; this.save(); }
}
export { won };
