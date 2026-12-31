// 방장, 비밀번호, 초대권, 친구. 서버가 없으므로 기기마다 열쇠를 하나 만들고 서명으로 본인을 증명한다.
const enc = new TextEncoder(), dec = new TextDecoder(), S = crypto.subtle, EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', hash: 'SHA-256' };
export const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const AB = 'abcdefghijkmnpqrstuvwxyz23456789', sha = async s => new Uint8Array(await S.digest('SHA-256', typeof s === 'string' ? enc.encode(s) : s)), word = (u, n) => [...u.slice(0, n)].map(b => AB[b & 31]).join('');
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const uidOf = pub => sha(un64(pub)).then(h => word(h, 16));
const keys = new Map(), pubKey = p => { if (!keys.has(p)) { if (keys.size > 200) keys.clear(); keys.set(p, S.importKey('raw', un64(p), EC, false, ['verify'])); } return keys.get(p); };
const good = async (pub, sig, text) => { try { return await S.verify(SIGN, await pubKey(pub), un64(sig), enc.encode(text)); } catch { return false; } };

/* ---------- 내 열쇠 ---------- */
export class Me {
  static async load() {
    const m = new Me(); let j = read('madangKey', null);
    if (!j?.d) { const k = await S.generateKey(EC, true, ['sign', 'verify']); j = await S.exportKey('jwk', k.privateKey); j = { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d }; write('madangKey', j); }
    m.jwk = j; m.key = await S.importKey('jwk', j, EC, false, ['sign']); const u = new Uint8Array(65); u[0] = 4; u.set(un64(j.x), 1); u.set(un64(j.y), 33); m.pub = b64(u); m.uid = await uidOf(m.pub); return m;
  }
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
  if (!g || g.inv === 'all') return true; if (!uid) return false; const host = await hostOf(g); if (uid === host || g.in.includes(uid) || g.grant.some(x => x[0] === uid)) return true;
  const [by, e, sig] = String(tick || '').split('.'); if (!sig || !(+e > Date.now() / 1000)) return false; const pub = by === host ? g.pub : g.grant.find(x => x[0] === by)?.[1]; return !!pub && await uidOf(pub) === by && good(pub, sig, `ticket|${room}|${e}`);
}
// 비밀번호가 다르면 열쇠와 통로가 모두 달라져서 방 안의 소리와 글이 아예 풀리지 않는다
export async function rawKey(room, pw) { const s = 'starlight-town/v6/' + room; if (!pw) return new Uint8Array(await S.digest('SHA-512', enc.encode(s))); return new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: enc.encode(s), iterations: 250000 }, await S.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), 512)); }
export const doorKey = room => S.digest('SHA-512', enc.encode('starlight-town/door/' + room)).then(b => new Uint8Array(b));
export const Rooms = { all: () => read('madangRooms', {}), get(r) { return this.all()[r] || {}; }, save(r, v) { const a = this.all(); a[r] = { ...a[r], ...v, at: Date.now() }; const k = Object.keys(a).sort((x, y) => a[y].at - a[x].at); k.slice(16).forEach(x => delete a[x]); write('madangRooms', a); } };

/* ---------- 친구: 두 사람만 아는 통로로 접속 표시와 초대를 주고받는다 ---------- */
export class Friends {
  constructor(me, brokers, hello) { this.me = me; this.B = brokers; this.hello = hello; this.L = read('madangFriends', []); this.on = new Map(); this.K = new Map(); this.cs = []; this.L.forEach(f => this.open(f)); setInterval(() => this.beat(), 25000); }
  has(uid) { return this.L.some(f => f.uid === uid); }
  online(uid) { return Date.now() - (this.on.get(uid) || 0) < 60000; }
  save() { write('madangFriends', this.L); this.change?.(); }
  add(p) { if (!p.uid || !p.pub || p.uid === this.me.uid) return; const f = this.L.find(x => x.uid === p.uid), v = { uid: p.uid, pub: p.pub, name: p.name, av: p.av }; if (f) Object.assign(f, v); else { if (this.L.length >= 60) this.L.shift(); this.L.push(v); this.open(v); } this.save(); }
  drop(uid) { this.L = this.L.filter(f => f.uid !== uid); const k = this.K.get(uid); if (k) for (const c of this.cs) c.unsubscribe(k.topic); this.K.delete(uid); this.save(); }
  async open(f) {
    try { const r = await this.me.pair(f.pub), h = await sha(new Uint8Array([...r, 1])), k = { key: await S.importKey('raw', r, 'AES-GCM', false, ['encrypt', 'decrypt']), topic: 'malsori/f/' + [...h.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join(''), last: 0 }; if (!this.has(f.uid)) return; this.K.set(f.uid, k);
      if (!this.cs.length) { const id = 'mf_' + b64(crypto.getRandomValues(new Uint8Array(9))); for (const u of this.B) { const c = window.mqtt.connect(u, { clientId: id, clean: true, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 5000 }); this.cs.push(c); c.on('connect', () => { for (const q of this.K.values()) c.subscribe(q.topic); this.beat(true); }); c.on('error', () => {}); c.on('message', (t, d) => this.got(t, d).catch(() => {})); } } else { for (const c of this.cs) c.subscribe(k.topic); this.send(f.uid, { t: 'on', q: 1 }); }
    } catch (e) { console.warn('friend', e.name); }
  }
  async send(uid, m) { const k = this.K.get(uid); if (!k) return; const h = this.hello(), iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, k.key, enc.encode(JSON.stringify({ ...m, f: this.me.uid, name: h.name, av: h.av, at: k.sent = Math.max(Date.now(), (k.sent || 0) + 1) })))), a = new Uint8Array(12 + e.length); a.set(iv); a.set(e, 12); const d = window.mqtt.Buffer ? window.mqtt.Buffer.from(a) : a; for (const c of this.cs) if (c.connected) c.publish(k.topic, d, { qos: 0 }); }
  beat(q) { if (!this.hello().name) return; for (const u of this.K.keys()) this.send(u, { t: 'on', q: q ? 1 : 0 }); }
  async got(topic, d) {
    for (const [uid, k] of this.K) if (k.topic === topic) { const u = new Uint8Array(d), m = JSON.parse(dec.decode(await S.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k.key, u.slice(12)))); if (m.f !== uid || !(m.at > k.last)) return; k.last = m.at; const f = this.L.find(x => x.uid === uid); if (!f) return; const was = this.online(uid);
      if (m.t === 'off') this.on.delete(uid); else this.on.set(uid, Date.now()); if (m.name && (f.name !== m.name || f.av !== m.av)) { f.name = String(m.name).slice(0, 12); f.av = String(m.av || '').slice(0, 8); this.save(); } if (m.q) this.send(uid, { t: 'on' }); if (m.t === 'inv' && /^[a-z0-9-]{3,24}$/.test(m.room)) this.invited?.(f, m); if (was !== this.online(uid)) this.change?.(); return; }
  }
  bye() { for (const u of this.K.keys()) this.send(u, { t: 'off' }); }
}
