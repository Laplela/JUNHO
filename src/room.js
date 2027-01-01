// 방장, 비밀번호, 초대권, 친구. 계정 열쇠(account.js)로 서명해서 본인을 증명한다.
import { okGear } from './gear.js';
const enc = new TextEncoder(), dec = new TextDecoder(), S = crypto.subtle, EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };
export const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const AB = 'abcdefghijkmnpqrstuvwxyz23456789', sha = async s => new Uint8Array(await S.digest('SHA-256', typeof s === 'string' ? enc.encode(s) : s)), word = (u, n) => [...u.slice(0, n)].map(b => AB[b & 31]).join('');
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const uidOf = pub => sha(un64(pub)).then(h => word(h, 16));
const keys = new Map(), pubKey = p => { if (!keys.has(p)) { if (keys.size > 200) keys.clear(); keys.set(p, S.importKey('raw', un64(p), EC, false, ['verify'])); } return keys.get(p); };
const good = async (pub, sig, text) => { try { return await S.verify(SIGN, await pubKey(pub), un64(sig), enc.encode(text)); } catch { return false; } };

/* ---------- 내 열쇠 ---------- */
export class Me {
  static async from(j) { const m = new Me(); m.jwk = j; m.key = await S.importKey('jwk', j, EC, false, ['sign']); const u = new Uint8Array(65); u[0] = 4; u.set(un64(j.x), 1); u.set(un64(j.y), 33); m.pub = b64(u); m.uid = await uidOf(m.pub); return m; }
  async sign(t) { return b64(await S.sign(SIGN, this.key, enc.encode(t))); }
  async card(room, id) { return { pub: this.pub, sig: await this.sign(`card|${room}|${id}`) }; }
  async ticket(room, days = 30) { const x = Math.floor(Date.now() / 1000) + days * 86400; return `${this.uid}.${x}.${await this.sign(`ticket|${room}|${x}`)}`; }
  async pair(pub) { const E = { name: 'ECDH', namedCurve: 'P-256' }, raw = await S.deriveBits({ name: 'ECDH', public: await S.importKey('raw', un64(pub), E, false, []) }, await S.importKey('jwk', this.jwk, E, false, ['deriveBits']), 256); return sha(new Uint8Array([...enc.encode('madang-friend'), ...new Uint8Array(raw)])); } // 두 사람만 만들 수 있는 열쇠
}
export const checkCard = async (c, room, id) => c && typeof c.pub === 'string' && c.pub.length < 100 && await good(c.pub, c.sig, `card|${room}|${id}`) ? uidOf(c.pub) : null;

/* ---------- 방 ---------- */
// 새 방 주소: k-는 비밀번호가 있는 방, o-는 없는 방. 뒤는 방장 열쇠에서 나온 값이라 아무나 방장이라고 속일 수 없다
export const locked = r => /^k-/.test(r), hosted = r => /^[ko]-[a-z0-9]{16}$/.test(r);
const codeOf = async (k, pub, salt) => `${k}-${word(await sha(`${k}|${pub}|${salt}`), 16)}`, bodyOf = g => JSON.stringify([g.pub, g.salt, g.n, g.name, g.map, g.inv, g.grant, g.in]);
export async function seal(me, g) { g.n = Math.max(Date.now(), (g.n || 0) + 1); g.sig = await me.sign(bodyOf(g)); return g; }
export async function make(me, { name, map, inv, lock }) { const g = { pub: me.pub, salt: b64(crypto.getRandomValues(new Uint8Array(9))), name, map, inv, grant: [], in: [me.uid] }; return { room: await codeOf(lock ? 'k' : 'o', g.pub, g.salt), cfg: await seal(me, g) }; }
export async function checkCfg(room, g) {
  try { if (!hosted(room) || !g || typeof g.n !== 'number' || g.n > Date.now() + 864e5 || !['all', 'ok'].includes(g.inv) || !Array.isArray(g.grant) || !Array.isArray(g.in) || g.grant.length > 40 || g.in.length > 80 || String(g.name).length > 16) return false; return await codeOf(room[0], g.pub, g.salt) === room && await good(g.pub, g.sig, bodyOf(g)); } catch { return false; }
}
export const hostOf = g => g ? uidOf(g.pub) : Promise.resolve(null);
// 들어와도 되는 사람인가: 방장, 이미 허락된 사람, 또는 초대할 수 있는 사람이 준 초대권
export async function allowed(room, g, uid, tick) {
  if (!g || g.inv === 'all' || locked(room) && !tick) return true; if (!uid) return false; const host = await hostOf(g); if (uid === host || g.in.includes(uid) || g.grant.some(x => x[0] === uid)) return true;
  const [by, e, sig] = String(tick || '').split('.'); if (!sig || !(+e > Date.now() / 1000)) return false; const pub = by === host ? g.pub : g.grant.find(x => x[0] === by)?.[1]; return !!pub && await uidOf(pub) === by && good(pub, sig, `ticket|${room}|${e}`);
}
// 비밀번호가 다르면 열쇠와 통로가 모두 달라져서 방 안의 소리와 글이 아예 풀리지 않는다
export async function rawKey(room, pw) { const s = 'starlight-town/v6/' + room; if (!pw) return new Uint8Array(await S.digest('SHA-512', enc.encode(s))); return new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: enc.encode(s), iterations: 250000 }, await S.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), 512)); }
export const doorKey = room => S.digest('SHA-512', enc.encode('starlight-town/door/' + room)).then(b => new Uint8Array(b));
export const Rooms = { ns: '', k() { return 'madangRooms:' + this.ns; }, all() { return read(this.k(), {}); }, get(r) { return this.all()[r] || {}; }, put(a) { const k = Object.keys(a).sort((x, y) => a[y].at - a[x].at); k.slice(16).forEach(x => delete a[x]); write(this.k(), a); }, save(r, v) { const a = this.all(); a[r] = { ...a[r], ...v, at: Date.now() }; this.put(a); }, drop(r) { const a = this.all(); delete a[r]; write(this.k(), a); }, merge(L) { if (!Array.isArray(L)) return; const a = this.all(); for (const [k, v] of L) if (hosted(k) && v && !((a[k]?.cfg?.n || 0) > (v.cfg?.n || 0))) a[k] = { ...a[k], ...v, mine: true }; this.put(a); } };

/* ---------- 친구: 두 사람만 아는 통로로 접속 표시와 초대를 주고받는다 ---------- */
export class Friends {
  constructor(me, net, hello) { this.me = me; this.net = net; this.hello = hello; this.store = 'madangFriends:' + me.uid; this.L = read(this.store, []); this.on = new Map(); this.K = new Map(); this.L.forEach(f => this.open(f)); this.iv = setInterval(() => this.beat(), 25000); }
  stop() { this.bye(); clearInterval(this.iv); for (const k of this.K.values()) this.net.off(k.topic); this.K.clear(); }
  has(uid) { return this.L.some(f => f.uid === uid); }
  online(uid) { return Date.now() - (this.on.get(uid) || 0) < 60000; }
  where(uid) { return this.online(uid) && this.at0?.get(uid)?.room ? this.at0.get(uid) : null; }
  save() { write(this.store, this.L); this.change?.(true); }
  add(p) { if (!p.uid || !p.pub || p.uid === this.me.uid) return; const f = this.L.find(x => x.uid === p.uid), v = { uid: p.uid, pub: p.pub, name: p.name, av: p.av }; if (f) Object.assign(f, v); else { if (this.L.length >= 60) this.L.shift(); this.L.push(v); this.open(v); } this.save(); }
  drop(uid, quiet) { if (!quiet) this.send(uid, { t: 'gone' }); this.L = this.L.filter(f => f.uid !== uid); const k = this.K.get(uid); if (k) this.net.off(k.topic); this.K.delete(uid); this.save(); }
  async open(f) { try { const r = await this.me.pair(f.pub), h = await sha(new Uint8Array([...r, 1])), k = { key: await S.importKey('raw', r, 'AES-GCM', false, ['encrypt', 'decrypt']), topic: 'malsori/f/' + [...h.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join(''), last: 0 }; if (!this.has(f.uid)) return; this.K.set(f.uid, k); this.net.sub(k.topic, (t, d) => this.got(f.uid, k, d).catch(() => {})); await this.net.ready(); this.send(f.uid, { t: 'on', q: 1 }); } catch (e) { console.warn('friend', e.name); } }
  async send(uid, m) { const k = this.K.get(uid); if (!k) return; const h = this.hello(), iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, k.key, enc.encode(JSON.stringify({ f: this.me.uid, name: h.name, av: h.av, gear: h.gear, room: h.room, rn: h.rn, ...m, at: k.sent = Math.max(Date.now(), (k.sent || 0) + 1) })))), a = new Uint8Array(12 + e.length); a.set(iv); a.set(e, 12); this.net.pub(k.topic, a); }
  beat(q) { for (const u of this.K.keys()) this.send(u, { t: 'on', q: q ? 1 : 0 }); }
  async got(uid, k, d) {
    const u = new Uint8Array(d), m = JSON.parse(dec.decode(await S.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k.key, u.slice(12)))); if (m.f !== uid || !(m.at > k.last)) return; k.last = m.at; const f = this.L.find(x => x.uid === uid); if (!f) return; const was = this.online(uid);
    if (m.t === 'gone') return this.drop(uid, true); if (m.t === 'off') this.on.delete(uid); else this.on.set(uid, Date.now()); this.at0 ||= new Map(); const w0 = this.at0.get(uid)?.room || ''; this.at0.set(uid, { room: m.t === 'on' && /^[ko]-[a-z0-9]{16}$/.test(m.room) ? m.room : '', rn: String(m.rn || '').slice(0, 16) }); if (w0 !== this.at0.get(uid).room) this.change?.(); if (m.name && (f.name !== m.name || f.av !== m.av || (m.gear || '') !== (f.gear || ''))) { f.gear = okGear(m.gear); f.name = String(m.name).slice(0, 12); f.av = String(m.av || '').slice(0, 8); this.save(); } if (m.q) this.send(uid, { t: 'on' }); if (m.t === 'inv' && /^[a-z0-9-]{3,24}$/.test(m.room)) this.invited?.(f, m); if (was !== this.online(uid)) this.change?.();
  }
  bye() { for (const u of this.K.keys()) this.send(u, { t: 'off' }); }
}
