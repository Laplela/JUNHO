// 회원가입과 로그인, 열린 방 목록. 전용 서버가 없어서 아이디와 비밀번호로 개인 열쇠를 만들어 낸다.
// 같은 아이디와 비밀번호면 어느 기기에서나 같은 열쇠가 나온다. 비밀번호는 저장하지도 보내지도 않는다.
import { b64, un64, uidOf, hosted, locked, Rooms } from './room.js';
const enc = new TextEncoder(), dec = new TextDecoder(), S = crypto.subtle, read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

/* ---------- 중개 서버 연결 하나로 계정, 친구, 방 목록을 함께 쓴다 ---------- */
export class Net {
  constructor(urls) { this.subs = new Map(); this.cs = urls.map(u => { const c = window.mqtt.connect(u, { clientId: 'mn_' + b64(crypto.getRandomValues(new Uint8Array(9))), clean: true, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 4000 }); c.on('connect', () => { if (this.subs.size) c.subscribe([...this.subs.keys()]); this.onup?.(); }); c.on('error', () => {}); c.on('message', (t, d, p) => { for (const [k, f] of this.subs) if (k === t || k.endsWith('/+') && t.startsWith(k.slice(0, -1))) f(t, d, p); }); return c; }); }
  get up() { return this.cs.some(c => c.connected); }
  sub(t, f) { this.subs.set(t, f); for (const c of this.cs) if (c.connected) c.subscribe(t); }
  off(t) { this.subs.delete(t); for (const c of this.cs) if (c.connected) c.unsubscribe(t); }
  pub(t, d, retain = false) { const b = window.mqtt.Buffer && typeof d !== 'string' ? window.mqtt.Buffer.from(d) : d; for (const c of this.cs) if (c.connected) c.publish(t, b, { qos: retain ? 1 : 0, retain }); }
  async ready(ms = 9000) { const t = Date.now(); while (!this.up && Date.now() - t < ms) await new Promise(r => setTimeout(r, 100)); return this.up; }
}

/* ---------- 열쇠 만들기 ---------- */
const P = 2n ** 256n - 2n ** 224n + 2n ** 192n + 2n ** 96n - 1n, N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n, G = [0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n];
const mod = v => { v %= P; return v < 0n ? v + P : v; }, inv = a => { let [r, s, x, y] = [mod(a), P, 1n, 0n]; while (r > 1n) { const q = s / r;[r, s, x, y] = [s - q * r, r, y - q * x, x]; } return mod(x); };
const add = (a, b) => { if (!a) return b; if (!b) return a; const m = a[0] === b[0] ? 3n * (a[0] * a[0] - 1n) * inv(2n * a[1]) : (b[1] - a[1]) * inv(b[0] - a[0]), x = mod(m * m - a[0] - b[0]); return [x, mod(m * (a[0] - x) - a[1])]; };
const mul = k => { let r = null, q = G; while (k) { if (k & 1n) r = add(r, q); q = add(q, q); k >>= 1n; } return r; }, by = v => Uint8Array.from(v.toString(16).padStart(64, '0').match(/../g), h => parseInt(h, 16));
export const cleanId = s => String(s || '').normalize('NFC').trim().toLowerCase(), goodId = s => /^[a-z0-9가-힣_]{3,16}$/.test(s);
async function derive(id, pw) {
  const k = await S.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), u = new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: enc.encode('starlight-town/account/v1/' + id), iterations: 600000 }, k, 640));
  const d = BigInt('0x' + [...u.slice(0, 48)].map(b => b.toString(16).padStart(2, '0')).join('')) % (N - 1n) + 1n, [x, y] = mul(d); return { jwk: { kty: 'EC', crv: 'P-256', d: b64(by(d)), x: b64(by(x)), y: b64(by(y)) }, box: b64(u.slice(48, 80)) };
}
const place = async id => 'malsori/a/' + [...new Uint8Array(await S.digest('SHA-256', enc.encode('starlight-town/id/' + id)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');

/* ---------- 계정 ---------- */
export class Account {
  constructor(net, Me) { this.net = net; this.Me = Me; }
  // 이 아이디로 가입한 기록을 모은다. 서명이 맞는 것만 센다
  async claims(id) {
    const T = await place(id), L = new Map(); if (!await this.net.ready()) return null; const jobs = []; this.net.sub(T + '/+', (t, d) => jobs.push((async () => { try { const m = JSON.parse(dec.decode(new Uint8Array(d))), uid = t.split('/').pop(); if (await uidOf(m.pub) !== uid || !await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('raw', un64(m.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), un64(m.sig), enc.encode(`acc|${T}|${m.at}|${m.box}`))) return; if (!(L.get(uid)?.at >= m.at)) L.set(uid, m); } catch {} })()));
    const t0 = Date.now(); while (Date.now() - t0 < 3500 && !(L.size && Date.now() - t0 > 900) && !(this.net.cs.every(c => c.connected) && Date.now() - t0 > 2200)) await new Promise(r => setTimeout(r, 100)); await Promise.all(jobs); this.net.off(T + '/+'); return L;
  }
  async login(id, pw) {
    const [k, L] = await Promise.all([derive(id, pw), this.claims(id)]), me = await this.Me.from(k.jwk), known = read('madangAcc', {})[id] === me.uid; if (!known && !L) return { err: '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' }; const c = L?.get(me.uid);
    if (!c && !known) return { err: L.size ? '아이디나 비밀번호가 맞지 않아요.' : '가입 기록을 찾지 못했어요. 처음이라면 회원가입을 눌러 주세요. 가입한 적이 있다면 같은 아이디와 비밀번호로 다시 가입하면 이어서 쓸 수 있어요.' };
    return this.open(id, k, me, c);
  }
  async signup(id, pw, prof) { const [k, L] = await Promise.all([derive(id, pw), this.claims(id)]), me = await this.Me.from(k.jwk); if (!L) return { err: '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' }; if (L.size && !L.has(me.uid)) return { err: '이미 쓰고 있는 아이디예요. 다른 아이디를 적어 주세요.' }; return this.open(id, k, me, L.get(me.uid), prof); }
  async open(id, k, me, claim, prof) {
    this.id = id; this.me = me; this.box = k.box; this.topic = `${await place(id)}/${me.uid}`; this.at = 0; Rooms.ns = me.uid; const old = read('madangProf:' + me.uid, null); let p = old || { at: 0 }; if (claim) { try { const q = await this.unbox(claim.box); this.at = claim.at; if (!(p.at > claim.at)) { Rooms.merge(q.rooms); p = { ...p, ...q, at: claim.at }; write('madangFriends:' + me.uid, Array.isArray(q.friends) ? q.friends.filter(f => f?.uid && f?.pub).slice(0, 60) : []); } } catch {} }
    this.name = String(prof?.name || p.name || id).slice(0, 12); this.av = prof?.av || p.av || ''; const a = read('madangAcc', {}); a[id] = me.uid; write('madangAcc', a); write('madangOn', { id, ...k }); this.save(); return { me };
  }
  // 로그인한 채로 다시 열었을 때
  async resume() { const s = read('madangOn', null); if (!s?.jwk?.d || !s.box) return null; try { const me = await this.Me.from(s.jwk), p = read('madangProf:' + me.uid, {}); this.id = s.id; this.me = me; this.box = s.box; this.topic = `${await place(s.id)}/${me.uid}`; Rooms.ns = me.uid; this.name = p.name || s.id; this.av = p.av || ''; this.at = p.at || 0; setTimeout(() => this.save(), 4000); return me; } catch { return null; } }
  logout() { clearTimeout(this.t); this.push(); try { localStorage.removeItem('madangOn'); } catch {} }
  set(v) { Object.assign(this, v); this.save(); }
  save() { if (!this.me) return; this.at = Math.max(Date.now(), this.at + 1); write('madangProf:' + this.me.uid, { name: this.name, av: this.av, at: this.at }); clearTimeout(this.t); this.t = setTimeout(() => this.push(), 1200); }
  // 이름, 모습, 친구, 내가 만든 방을 잠가서 올려 둔다. 비밀번호를 아는 사람만 풀 수 있다
  async push() { if (!this.me) return; const R = Rooms.all(), rooms = Object.keys(R).filter(k => R[k].mine).sort((a, b) => R[b].at - R[a].at).slice(0, 8).map(k => [k, R[k]]), box = await this.seal({ name: this.name, av: this.av, friends: read('madangFriends:' + this.me.uid, []), rooms }), T = this.topic.split('/').slice(0, -1).join('/'), at = this.at; if (await this.net.ready()) this.net.pub(this.topic, JSON.stringify({ pub: this.me.pub, at, box, sig: await this.me.sign(`acc|${T}|${at}|${box}`) }), true); }
  key() { return S.importKey('raw', un64(this.box), 'AES-GCM', false, ['encrypt', 'decrypt']); }
  async seal(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await this.key(), enc.encode(JSON.stringify(o)))), a = new Uint8Array(12 + e.length); a.set(iv); a.set(e, 12); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.slice(i, i + 8192)); return btoa(s); }
  async unbox(s) { const a = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return JSON.parse(dec.decode(await S.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await this.key(), a.slice(12)))); }
}

/* ---------- 열린 방 목록: 방마다 한 사람이 대표로 알린다 ---------- */
const AD = 'malsori/l/rooms', ASK = 'malsori/l/ask';
export class Lobby {
  constructor(net) { this.net = net; this.L = new Map(); }
  // 방 안: tell()이 알릴 내용을 주면 대표만 알린다
  // 대표가 갑자기 끊겨도 방이 목록에서 사라지지 않게, 다음 사람이 잠깐 기다렸다가 대신 알린다
  host(tell) { this.tell = tell; let last = 0; const say = () => { const m = this.tell?.(); if (!m) return; const { rank, ...ad } = m, t0 = Date.now(); if (t0 - last < 700) return; setTimeout(() => { if (last >= t0 || !this.tell) return; last = Date.now(); this.net.pub(AD, JSON.stringify(ad)); }, Math.min(rank, 4) * 350); }; this.net.sub(ASK, say); this.net.sub(AD, (t, d) => { try { const m = JSON.parse(dec.decode(new Uint8Array(d))); if (m.c > 0 && m.r === this.tell?.()?.r) last = Date.now(); } catch {} }); clearInterval(this.iv); this.iv = setInterval(say, 9000); this.say = () => { last = 0; say(); }; say(); }
  leave(room) { if (!this.tell) return; if (room) this.net.pub(AD, JSON.stringify({ r: room, c: 0 })); this.tell = null; clearInterval(this.iv); this.net.off(ASK); this.net.off(AD); }
  watch(f) { this.f = f; this.L.clear(); this.fresh = Date.now(); setTimeout(() => this.f?.(), 2600); this.net.sub(AD, (t, d) => { try { const m = JSON.parse(dec.decode(new Uint8Array(d))), s = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n); if (!hosted(m.r)) return; if (!(m.c > 0)) { this.L.delete(m.r); return this.f?.(); } if (this.L.size > 80 && !this.L.has(m.r)) return; this.L.set(m.r, { r: m.r, n: s(m.n, 16) || '방', m: s(m.m, 8), c: Math.min(12, m.c | 0), h: s(m.h, 12), l: locked(m.r), i: m.i === 'ok', at: Date.now() }); this.f?.(); } catch {} }); this.ask(); clearInterval(this.wv); this.wv = setInterval(() => { this.ask(); for (const [k, v] of this.L) if (Date.now() - v.at > 24000) this.L.delete(k); this.f?.(); }, 8000); }
  ask() { this.net.ready().then(() => this.net.pub(ASK, '?')); }
  unwatch() { this.f = null; clearInterval(this.wv); this.net.off(AD); }
}
