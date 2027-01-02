// 게임 속 돈과 가방. 진짜 돈과는 아무 상관이 없다. 계정에 함께 저장되어 다른 기기에서도 이어진다
import { FOOD, GOODS } from './food.js';
const won = n => n.toLocaleString() + '원', day = () => { const d = new Date(); return d.getFullYear() * 1e4 + (d.getMonth() + 1) * 100 + d.getDate(); };
export const PASS = { park: ['놀이공원 티켓', 15000], water: ['물놀이장 티켓', 10000] };
// 가방 정리 기준
export const CATS = [['all', '전체'], ['fish', '물고기'], ['food', '음식'], ['good', '물건'], ['gear', '내 장비'], ['pass', '티켓']];
export class Purse {
  constructor(acct, toast) { this.a = acct; this.toast = toast; }
  get w() { const w = this.a.wal; return w && Number.isFinite(w.c) && w.i ? w : this.a.wal = { c: 10000, d: 0, h: 0, i: {}, t: {} }; }
  get coin() { return this.w.c; }
  save() { this.a.set({}); this.change?.(); }
  pay(n, why) { if (!n) return true; const w = this.w; if (w.c < n) { this.toast(`${why}: ${won(n)}이 필요해요. 지금 ${won(w.c)} 있어요. 알바 거리에서 일하면 벌 수 있어요.`, 4); return false; } w.c -= n; this.save(); this.ring?.(-n); this.toast(`${why} ${won(n)} · 남은 돈 ${won(w.c)}`, 2.6); return true; }
  earn(n, why) { const w = this.w; w.c = Math.min(9999999, w.c + n); let t = ''; if (w.owe > 0) { const k = Math.min(w.owe, w.c); w.c -= k; w.owe -= k; t = ` · 밀린 벌금 -${won(k)}`; } this.save(); this.ring?.(n); this.toast(`${why} +${won(n)}${t} · 가진 돈 ${won(w.c)}`, 3); }
  // 벌금 자동이체: 있는 만큼 빼고 모자란 돈을 돌려준다
  fine(n, why) { const w = this.w, k = Math.min(w.c, n); w.c -= k; if (n > k) w.owe = (w.owe || 0) + n - k; this.save(); this.ring?.(-k); return n - k; }
  // 돈은 알바 거리에서 일해야 벌 수 있다. 처음 온 사람에게만 차비를 조금 준다
  daily() { const w = this.w; if (w.d) return; w.d = day(); this.save(); setTimeout(() => this.toast(`처음 오신 기념으로 ${won(w.c)}을 드렸어요. 더 필요하면 알바 거리에서 일해 보세요!`, 6), 6000); }
  add(k, n = 1) { const i = this.w.i; if (!i[k] && Object.keys(i).length >= 160) { this.toast('가방이 가득 찼어요. 물고기를 놓아주거나 음식을 먹어 비워 주세요.'); return false; } i[k] = (i[k] || 0) + n; this.save(); return true; }
  take(k) { const i = this.w.i; if (!i[k]) return false; if (--i[k] <= 0) delete i[k]; this.save(); return true; }
  food() { return Object.keys(this.w.i).filter(k => k.startsWith('food:') && FOOD[k.slice(5)]).map(k => [k.slice(5), this.w.i[k]]); }
  goods() { return Object.keys(this.w.i).filter(k => k.startsWith('good:') && GOODS[k.slice(5)]).map(k => [k.slice(5), this.w.i[k]]); }
  fish() { return Object.keys(this.w.i).filter(k => k.startsWith('fish:')).map(k => { const [, n, cm] = k.split(':'); return [k, n, +cm || 0, this.w.i[k]]; }); }
  has(k) { return !!this.w.t[k]; }
  // 밖으로 나가면 쓰던 티켓은 반환된다
  back(k) { if (!this.w.t[k]) return false; delete this.w.t[k]; this.save(); return true; }
  // 티켓: 사면 가방에 들어가고, 한 번 내면 밖으로 나갈 때까지 쓴다
  tickets(k) { return this.w.i['ticket:' + k] || 0; }
  ready(k) { return this.has(k) || this.tickets(k) > 0; }
  buy(k) { if (!this.pay(PASS[k][1], PASS[k][0])) return false; if (this.add('ticket:' + k)) return true; this.earn(PASS[k][1], '돌려받기'); return false; }
  stamp(k) { if (this.has(k)) return true; if (!this.take('ticket:' + k)) return false; this.w.t[k] = day(); this.save(); return true; }
  // 자동 정리: 종류별로 모으고 물고기는 큰 것부터
  tidy() { const i = this.w.i, K = Object.keys(i), o = {}, rank = k => k.startsWith('fish:') ? 0 : 1; K.sort((a, b) => rank(a) - rank(b) || (rank(a) ? a.localeCompare(b, 'ko') : b.split(':')[2] - a.split(':')[2])); for (const k of K) o[k] = i[k]; this.w.i = o; this.save(); }
}
export { won };
