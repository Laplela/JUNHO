// 회원가입과 로그인, 열린 방 목록. 전용 서버가 없어서 아이디와 비밀번호로 개인 열쇠를 만들어 낸다.
// 계정 열쇠는 비밀번호로 한 번, 복구 코드로 한 번 잠가서 올려 둔다. 비밀번호를 잊으면 복구 코드로 열어 새 비밀번호로 다시 잠근다.
// 같은 아이디와 비밀번호면 어느 기기에서나 같은 열쇠가 나온다. 비밀번호는 저장하지도 보내지도 않는다.
import { bag, okGear } from './gear.js';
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
  const k = await S.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), u = new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: enc.encode('starlight-town/account/v1/' + id), iterations: 600000 }, k, 896));
  const d = BigInt('0x' + [...u.slice(0, 48)].map(b => b.toString(16).padStart(2, '0')).join('')) % (N - 1n) + 1n, [x, y] = mul(d); return { jwk: { kty: 'EC', crv: 'P-256', d: b64(by(d)), x: b64(by(x)), y: b64(by(y)) }, box: b64(u.slice(48, 80)), lock: b64(u.slice(80, 112)) };
}
// 복구 코드: 헷갈리는 글자를 뺀 16자(약 80비트)
const AZ = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b, i) => (i && i % 4 === 0 ? '-' : '') + AZ[b & 31]).join(''), plain = c => String(c || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, 'Q').replace(/[I1]/g, 'L');
const codeKey = async (id, c) => b64(new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', salt: enc.encode('starlight-town/recover/v1/' + id), iterations: 200000 }, await S.importKey('raw', enc.encode(plain(c)), 'PBKDF2', false, ['deriveBits']), 256)));
const shut = async (key, o) => { const iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await S.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt']), enc.encode(JSON.stringify(o)))), a = new Uint8Array(12 + e.length); a.set(iv); a.set(e, 12); return b64(a); }, unshut = async (key, t) => { try { const a = un64(t); return JSON.parse(dec.decode(await S.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await S.importKey('raw', un64(key), 'AES-GCM', false, ['decrypt']), a.slice(12)))); } catch { return null; } };
const words = (T, m) => `acc|${T}|${m.at}|${m.box}` + (m.w || m.r ? `|${m.w || ''}|${m.r || ''}` : '') + (m.born ? `|${m.born}` : '');
const place = async id => 'malsori/a/' + [...new Uint8Array(await S.digest('SHA-256', enc.encode('starlight-town/id/' + id)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');

/* ---------- 계정 ---------- */
export class Account {
  constructor(net, Me) { this.net = net; this.Me = Me; }
  // 이 아이디로 가입한 기록을 모은다. 서명이 맞는 것만 센다
  async claims(id) {
    const T = await place(id), L = new Map(), mine = read('madangRec:' + id, null); if (mine?.pub) L.set(await uidOf(mine.pub), mine); if (!await this.net.ready()) return L.size ? L : null; const jobs = [], had = L.size; this.net.sub(T + '/+', (t, d) => jobs.push((async () => { try { const m = JSON.parse(dec.decode(new Uint8Array(d))), uid = t.split('/').pop(); if (await uidOf(m.pub) !== uid || !await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('raw', un64(m.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), un64(m.sig), enc.encode(words(T, m)))) return; if (!(L.get(uid)?.at >= m.at)) L.set(uid, m); } catch {} })()));
    const t0 = Date.now(); while (Date.now() - t0 < 3500 && !(L.size > had && Date.now() - t0 > 900) && !(this.net.cs.every(c => c.connected) && Date.now() - t0 > 2200)) await new Promise(r => setTimeout(r, 100)); await Promise.all(jobs); this.net.off(T + '/+'); return L;
  }
  // 비밀번호가 맞는 기록을 찾는다. 비밀번호를 바꾼 계정은 잠긴 열쇠를 풀어서 확인한다
  async match(L, k) { const d = await this.Me.from(k.jwk); for (const [uid, c] of L || []) { if (c.w) { const q = await unshut(k.lock, c.w); if (!q?.jwk) continue; const me = await this.Me.from(q.jwk); if (me.uid === uid) return { me, c, k: { jwk: q.jwk, box: q.box, lock: k.lock } }; } else if (d.uid === uid) return { me: d, c, k }; } return { me: d, k, none: true }; }
  async login(id, pw) {
    const [k, L] = await Promise.all([derive(id, pw), this.claims(id)]), m = await this.match(L, k), known = read('madangAcc', {})[id] === m.me.uid && !L?.has(m.me.uid); if (m.none && !known) return { err: !L ? '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' : L.size ? '아이디나 비밀번호가 맞지 않아요.' : '가입 기록을 찾지 못했어요. 처음이라면 회원가입을 눌러 주세요. 가입한 적이 있다면 같은 아이디와 비밀번호로 다시 가입하면 이어서 쓸 수 있어요.' };
    return this.open(id, m.k, m.me, m.c);
  }
  // 가입 기록을 보관하는 서버에 닿아야 중복을 확인할 수 있다
  async keeper(ms = 9000) { const c = this.net.cs[this.net.cs.length - 1], t = Date.now(); while (!c.connected && Date.now() - t < ms) await new Promise(r => setTimeout(r, 100)); return c.connected; }
  async free(id) { if (!await this.keeper()) return null; const L = await this.claims(id); return L ? !L.size && !read('madangAcc', {})[id] : null; }
  async signup(id, pw, prof) {
    const [k, ok] = await Promise.all([derive(id, pw), this.keeper()]), L = ok ? await this.claims(id) : null; if (!L) return { err: '지금은 아이디 중복을 확인할 수 없어요. 잠시 뒤 다시 눌러 주세요.' }; const m = await this.match(L, k), taken = { err: '이미 쓰고 있는 아이디예요. 다른 아이디를 적어 주세요.' }; if (L.size && m.none) return taken; const r = await this.open(id, m.k, m.me, m.c, prof); if (m.c) return r;
    // 같은 순간에 둘이 가입했을 수 있다. 올린 뒤 다시 보고, 먼저 가입한 한 사람만 남긴다
    await this.push(); await new Promise(q => setTimeout(q, 700 + Math.random() * 500)); const A = await this.claims(id); for (const [uid, c] of A || []) if (uid !== m.me.uid && ((c.born || 1) < this.born || (c.born || 1) === this.born && uid < m.me.uid)) { clearTimeout(this.t); this.net.pub(this.topic, '', true); const a = read('madangAcc', {}); delete a[id]; write('madangAcc', a); try { for (const x of ['madangOn', 'madangRec:' + id, 'madangProf:' + m.me.uid]) localStorage.removeItem(x); } catch {} this.me = null; return taken; } return r;
  }
  // 비밀번호 찾기: 복구 코드로 열고 새 비밀번호로 다시 잠근다
  async recover(id, code, pw) { const [k, key, L] = await Promise.all([derive(id, pw), codeKey(id, code), this.claims(id)]); if (!L) return { err: '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' }; for (const [uid, c] of L) { const q = c.r && await unshut(key, c.r); if (!q?.jwk) continue; const me = await this.Me.from(q.jwk); if (me.uid !== uid) continue; const r = await this.open(id, { jwk: q.jwk, box: q.box, lock: k.lock }, me, { ...c, w: '' }); await this.push(); return r; } return { err: !L.size ? '이 아이디로 가입한 기록을 찾지 못했어요.' : [...L.values()].some(c => c.r) ? '복구 코드가 맞지 않아요. 다시 확인해 주세요.' : '이 계정은 아직 복구 코드를 만들지 않았어요. 로그인되어 있는 기기의 내 정보에서 만들 수 있어요.' }; }
  // 로그인한 기기에서는 옛 비밀번호 없이도 바꿀 수 있다
  async change(pw) { const k = await derive(this.id, pw); this.w = await shut(k.lock, { jwk: this.me.jwk, box: this.box }); this.keep(); this.save(); await this.push(); }
  async makeCode() { const c = newCode(); this.r = await shut(await codeKey(this.id, c), { jwk: this.me.jwk, box: this.box }); this.keep(); this.save(); await this.push(); return c; }
  keep() { write('madangOn', { id: this.id, jwk: this.me.jwk, box: this.box, w: this.w, r: this.r, born: this.born }); }
  async open(id, k, me, claim, prof) {
    this.id = id; this.me = me; this.box = k.box; this.w = claim?.w || (k.lock ? await shut(k.lock, { jwk: k.jwk, box: k.box }) : ''); this.r = claim?.r || ''; this.born = claim?.born || (prof ? Date.now() : 0); this.topic = `${await place(id)}/${me.uid}`; this.at = 0; Rooms.ns = me.uid; const old = read('madangProf:' + me.uid, null); let p = old || { at: 0 }; if (claim) { try { const q = await this.unbox(claim.box); this.at = claim.at; if (!(p.at > claim.at)) { Rooms.merge(q.rooms); p = { ...p, ...q, own: [...bag.ok(p.own)].map((h, i) => (parseInt(h, 16) | parseInt(bag.ok(q.own)[i], 16)).toString(16)).join(''), at: claim.at }; write('madangFriends:' + me.uid, Array.isArray(q.friends) ? q.friends.filter(f => f?.uid && f?.pub).slice(0, 60) : []); } } catch {} }
    this.name = String(prof?.name || p.name || id).slice(0, 12); this.av = prof?.av || p.av || ''; this.own = bag.ok(p.own); this.gear = okGear(p.gear); this.wal = p.wal || null; const a = read('madangAcc', {}); a[id] = me.uid; write('madangAcc', a); this.keep(); this.save(); return { me };
  }
  // 로그인한 채로 다시 열었을 때
  async resume() { const s = read('madangOn', null); if (!s?.jwk?.d || !s.box) return null; try { const me = await this.Me.from(s.jwk), p = read('madangProf:' + me.uid, {}); this.id = s.id; this.me = me; this.box = s.box; this.w = s.w || ''; this.r = s.r || ''; this.born = s.born || 0; this.own = bag.ok(p.own); this.gear = okGear(p.gear); this.wal = p.wal || null; this.topic = `${await place(s.id)}/${me.uid}`; Rooms.ns = me.uid; this.name = p.name || s.id; this.av = p.av || ''; this.at = p.at || 0; setTimeout(() => this.save(), 4000); return me; } catch { return null; } }
  logout() { clearTimeout(this.t); this.push(); try { localStorage.removeItem('madangOn'); } catch {} }
  set(v) { Object.assign(this, v); this.save(); }
  save() { if (!this.me) return; this.at = Math.max(Date.now(), this.at + 1); write('madangProf:' + this.me.uid, { name: this.name, av: this.av, own: this.own, gear: this.gear, wal: this.wal, at: this.at }); clearTimeout(this.t); this.t = setTimeout(() => this.push(), 1200); this.saved?.(); }
  // 이름, 모습, 친구, 내가 만든 방을 잠가서 올려 둔다. 비밀번호를 아는 사람만 풀 수 있다
  async push() { if (!this.me) return; const R = Rooms.all(), rooms = Object.keys(R).filter(k => R[k].mine).sort((a, b) => R[b].at - R[a].at).slice(0, 8).map(k => [k, R[k]]), box = await this.seal({ name: this.name, av: this.av, own: this.own, gear: this.gear, wal: this.wal, friends: read('madangFriends:' + this.me.uid, []), rooms }), T = this.topic.split('/').slice(0, -1).join('/'), at = this.at, m = { pub: this.me.pub, at, box, w: this.w, r: this.r, born: this.born || undefined }; m.sig = await this.me.sign(words(T, m)); write('madangRec:' + this.id, m); if (await this.net.ready()) this.net.pub(this.topic, JSON.stringify(m), true); }
  key() { return S.importKey('raw', un64(this.box), 'AES-GCM', false, ['encrypt', 'decrypt']); }
  async seal(o) { const iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv }, await this.key(), enc.encode(JSON.stringify(o)))), a = new Uint8Array(12 + e.length); a.set(iv); a.set(e, 12); let s = ''; for (let i = 0; i < a.length; i += 8192) s += String.fromCharCode(...a.slice(i, i + 8192)); return btoa(s); }
  async unbox(s) { const a = Uint8Array.from(atob(s), c => c.charCodeAt(0)); return JSON.parse(dec.decode(await S.decrypt({ name: 'AES-GCM', iv: a.slice(0, 12) }, await this.key(), a.slice(12)))); }
}

/* ---------- 닉네임으로 찾기와 친구 요청: 상대가 꺼져 있어도 요청이 남아 있다가 다음에 전해진다 ---------- */
const spot = async (k, t) => `malsori/${k}/` + [...new Uint8Array(await S.digest('SHA-256', enc.encode(`starlight-town/${k}/` + t)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join(''), nick = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
const truly = async (m, text) => { try { return await S.verify({ name: 'ECDSA', hash: 'SHA-256' }, await S.importKey('raw', un64(m.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']), un64(m.sig), enc.encode(text)); } catch { return false; } };
const tidy = (m, uid) => ({ uid, pub: m.pub, id: String(m.id || '').slice(0, 16), name: String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || '이름 없음', av: String(m.av || '').slice(0, 8), gear: okGear(m.gear) });
export class Finder {
  constructor(net) { this.net = net; this.asks = new Map(); this.sent = {}; }
  async open(me, acct, pals, change, told) {
    this.close(); this.me = me; this.acct = acct; this.pals = pals; this.change = change; this.told = told; this.sent = read('madangSent:' + me.uid, {}); this.no = read('madangNo:' + me.uid, {}); this.box = await spot('q', me.uid); if (this.me !== me) return;
    this.net.sub(this.box + '/+', async (t, d) => { try { const uid = t.split('/').pop(), raw = dec.decode(new Uint8Array(d)); if (!raw) return; const m = JSON.parse(raw); if (this.me !== me || uid === me.uid || await uidOf(m.pub) !== uid || !(m.at > 0) || !await truly(m, `ask|${m.t}|${me.uid}|${m.at}|${m.name}`)) return; const q = tidy(m, uid), clear = () => this.net.pub(t, '', true);
      if (m.t === 'yes') { clear(); if (this.sent[uid]) { delete this.sent[uid]; write('madangSent:' + me.uid, this.sent); if (!pals.has(uid)) { pals.add(q); this.told?.(q, true); } this.change?.(); } return; }
      if (m.t !== 'ask' || this.no[uid] >= m.at) return; if (pals.has(uid) || this.sent[uid]) { if (!pals.has(uid)) pals.add(q); this.reply(q, true); return; } if (this.asks.size >= 30) return; const had = this.asks.has(uid); this.asks.set(uid, { ...q, at: m.at }); this.change?.(); if (!had) this.told?.(q, false); } catch {} }); this.list();
  }
  close() { if (this.box) this.net.off(this.box + '/+'); this.box = null; this.me = null; this.asks.clear(); clearTimeout(this.lt); }
  // 내 닉네임과 아이디로 찾을 수 있게 올려 둔다. 이름을 바꾸면 옛 이름은 지운다
  list() { clearTimeout(this.lt); this.lt = setTimeout(async () => { const me = this.me, a = this.acct; if (!me || !await this.net.ready()) return; const at = Date.now(), old = read('madangNick:' + me.uid, []), now = [await spot('n', nick(a.name)), await spot('n', '@' + a.id)], m = JSON.stringify({ pub: me.pub, id: a.id, name: a.name, av: a.av, gear: a.gear, at, sig: await me.sign(`nick|${a.id}|${a.name}|${at}`) }); for (const t of old) if (!now.includes(t)) this.net.pub(`${t}/${me.uid}`, '', true); for (const t of now) this.net.pub(`${t}/${me.uid}`, m, true); write('madangNick:' + me.uid, now); }, 1500); }
  async find(text) { if (!await this.net.ready()) return []; const q = nick(text), T = await spot('n', q), L = new Map(), jobs = []; this.net.sub(T + '/+', (t, d) => jobs.push((async () => { const uid = t.split('/').pop(), raw = dec.decode(new Uint8Array(d)); if (!raw) return; const m = JSON.parse(raw); if (L.size > 30 || await uidOf(m.pub) !== uid || !await truly(m, `nick|${m.id}|${m.name}|${m.at}`) || (q[0] === '@' ? '@' + nick(m.id) : nick(m.name)) !== q) return; L.set(uid, tidy(m, uid)); })().catch(() => {}))); await new Promise(r => setTimeout(r, 1800)); await Promise.all(jobs); this.net.off(T + '/+'); return [...L.values()]; }
  async post(to, t) { const at = Date.now(), a = this.acct, name = a.name; this.net.pub(`${await spot('q', to)}/${this.me.uid}`, JSON.stringify({ t, pub: this.me.pub, id: a.id, name, av: a.av, gear: a.gear, at, sig: await this.me.sign(`ask|${t}|${to}|${at}|${name}`) }), true); }
  async ask(p) { if (this.asks.has(p.uid)) return this.reply(p, true); this.sent[p.uid] = Date.now(); write('madangSent:' + this.me.uid, this.sent); await this.post(p.uid, 'ask'); }
  async reply(q, yes) { this.asks.delete(q.uid); this.net.pub(`${this.box}/${q.uid}`, '', true); if (yes) { if (!this.pals.has(q.uid)) this.pals.add(q); await this.post(q.uid, 'yes'); } else { this.no[q.uid] = Date.now(); write('madangNo:' + this.me.uid, this.no); } this.change?.(); }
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
