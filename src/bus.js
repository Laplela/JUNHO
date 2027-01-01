// 서버 대신 공개 MQTT 중개 서버로 같은 방 사람끼리 신호를 주고받는다.
// 내용은 방 코드에서 만든 키로 암호화한다. 음성은 직접 연결이 막힌 사람에게만 이 경로로 보낸다(역시 암호화).
// WebSocket과 같은 모양(readyState, send, close, onopen/onmessage/onclose)이라 화면 코드는 그대로 쓴다.
import { okGear } from './gear.js';
import { checkCard, checkCfg, allowed, rawKey, doorKey, locked } from './room.js';
export const BROKERS = window.TEST_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const MAX_PEOPLE = 12, BEAT = 5000, GONE = 45000;

export class RoomBus {
  constructor(room, o = {}) { // o: 내 열쇠 me, 방 열쇠 raw, 방 설정 cfg, 초대권 tick, 전에 들어온 적 있음 ok
    this.room = room; this.o = o; this.cfg = o.cfg || null; this.uids = new Map();
    this.readyState = 0;
    this.id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
    this.seq = 0; this.out = Promise.resolve(); this.in = Promise.resolve();
    this.people = new Map(); this.seen = new Map();
    this.clients = []; this.joined = false;
    this.start(room).catch(() => this.fail());
  }
  async start(room) {
    const raw = this.o.raw || await rawKey(room);
    this.key = await crypto.subtle.importKey('raw', raw.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.topic = 'malsori/' + [...raw.slice(32, 48)].map(b => b.toString(16).padStart(2, '0')).join('');
    if (locked(room)) { const d = await doorKey(room); this.dkey = await crypto.subtle.importKey('raw', d.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']); this.door = 'malsori/d/' + [...d.slice(32, 48)].map(b => b.toString(16).padStart(2, '0')).join(''); }
    this.card = this.o.me ? await this.o.me.card(room, this.id) : null;
    const will = await this.seal({ t: 'lost', from: this.id, n: -1 });
    if (this.readyState === 3) return;
    for (const url of BROKERS) {
      const c = window.mqtt.connect(url, {
        clientId: 'mm_' + this.id, clean: true, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 3000,
        will: { topic: this.topic + '/all', payload: will, qos: 0, retain: false },
      });
      this.clients.push(c);
      c.on('connect', () => c.subscribe([this.topic + '/all', this.topic + '/air', this.topic + '/' + this.id, this.topic + '/cfg', ...(this.door ? [this.door, this.door + '/set'] : [])], err => {
        if (err || this.readyState === 3) return;
        c.ready = true;
        if (this.readyState === 0) { this.readyState = 1; this.onopen && this.onopen(); }
        else if (this.joined) this.post0(), this.post('all', { t: 'hi', p: this.me, ...this.papers() });
      }));
      c.on('close', () => { c.ready = false; if (this.readyState === 1 && !this.clients.some(x => x.ready)) this.fail(); });
      c.on('error', () => {});
      c.on('message', (topic, data) => {
        if (topic.endsWith('/air')) { this.hear(data).catch(() => {}); return; }
        if (topic.endsWith('/cfg')) { this.in = this.in.then(async () => { const m = await this.open(data); this.sure = true; await this.adopt(m.g); }).catch(() => {}); return; }
        if (this.door && topic === this.door + '/set') { this.open(data, this.dkey).then(() => { this.home = true; }, () => {}); return; }
        if (topic === this.door) { this.knocked(data).catch(() => {}); return; }
        this.in = this.in.then(async () => this.receive(await this.open(data))).catch(() => {});
      });
    }
    this.giveUp = setTimeout(() => { if (this.readyState === 0) this.fail(); }, 12000);
  }
  papers() { return { c: this.card, g: this.cfg || undefined, k: this.o.tick || undefined }; }
  // 문 앞: 비밀번호를 모르는 사람에게 '안에 사람이 있다'는 것만 알려 준다. 틀린 비밀번호를 가려내는 데 쓴다
  async ring(v) { const d = await this.seal({ v, n: Math.random() }, this.dkey); for (const c of this.clients) if (c.ready) c.publish(this.door, d, { qos: 0 }); }
  async knocked(data) { const m = await this.open(data, this.dkey); if (m.v === '?' && this.joined) this.ring('!'); if (m.v === '!') this.home = true; }
  // 방 설정은 방장 서명이 맞고 더 새것일 때만 받아들인다
  async adopt(g) { if (!g || g.n <= (this.cfg?.n || 0) || !await checkCfg(this.room, g)) return; const was = this.cfg; this.cfg = g; this.emit({ t: 'cfg', g, first: !was }); if (this.o.me && !await allowed(this.room, g, this.o.me.uid, this.o.tick)) this.emit({ t: 'deny', why: 'invite' }); }
  setCfg(g) { this.cfg = g; this.post0(); this.post('all', { t: 'cfg', g }); this.emit({ t: 'cfg', g }); }
  // 방 설정을 방 열쇠로 잠가 남겨 둔다. 방장이 없어도 초대받은 사람이 방 이름과 시작맵을 알고, 비밀번호가 맞는지도 확인할 수 있다
  async post0() { if (!this.cfg) return; const d = await this.seal({ g: this.cfg }), e = this.door ? await this.seal({ v: 1 }, this.dkey) : null; for (const c of this.clients) if (c.ready) { c.publish(this.topic + '/cfg', d, { qos: 1, retain: true }); if (e) c.publish(this.door + '/set', e, { qos: 1, retain: true }); } }
  who(x) { return { ...x.p, uid: x.uid, pub: x.pub }; }
  async seal(msg, key = this.key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(msg))));
    const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
    return window.mqtt.Buffer ? window.mqtt.Buffer.from(all) : all;
  }
  async open(data, key = this.key) {
    const u = new Uint8Array(data);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12))));
  }
  post(to, msg) {
    const full = { ...msg, from: this.id, n: ++this.seq };
    this.out = this.out.then(async () => {
      const data = await this.seal(full);
      for (const c of this.clients) if (c.ready) c.publish(`${this.topic}/${to}`, data, { qos: 0 });
    }).catch(() => {});
    return this.out;
  }
  // 소리 묶음: 보낸 사람 8바이트 + 번호 4바이트 + 압축한 소리, 통째로 암호화
  async air(b) {
    const u = new Uint8Array(12 + b.length); for (let i = 0; i < 8; i++) u[i] = parseInt(this.id.substr(i * 2, 2), 16); new DataView(u.buffer).setUint32(8, this.airN = (this.airN || 0) + 1); u.set(b, 12);
    const iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, u)), all = new Uint8Array(12 + e.length); all.set(iv); all.set(e, 12);
    const data = window.mqtt.Buffer ? window.mqtt.Buffer.from(all) : all; for (const c of this.clients) if (c.ready) c.publish(this.topic + '/air', data, { qos: 0 });
  }
  async hear(data) {
    const d = new Uint8Array(data), u = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12))), id = [...u.slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join(''), n = new DataView(u.buffer).getUint32(8), k = this.people.get(id);
    if (!k || id === this.id || n <= (k.airN || 0)) return; k.airN = n; this.onair?.(id, u.slice(12));
  }
  emit(msg) { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(msg) }); }
  clean(p, id) {
    const n = (v, lo, hi, d = 0) => Math.min(hi, Math.max(lo, Number.isFinite(+v) ? +v : d)), str = (v, k) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, k);
    const o = { id, name: str(p.name, 12) || '손님', av: str(p.av, 8), u: n(p.u, 0, 1, .5), v: n(p.v, 0, 1, .5), seat: Math.round(n(p.seat, -1, 15, -1)), muted: !!p.muted, prop: str(p.prop, 8), run: !!p.run, go: n(p.go, 0, 1e9), dur: n(p.dur, 0, 30), ts: n(p.ts, 0, 1e12), w: p.w === 'moon' ? 'moon' : '', pal: str(p.pal, 16), gear: okGear(p.gear) };
    if (o.w && Array.isArray(p.m) && p.m.length >= 11 && p.m.length <= 16 && p.m.every(Number.isFinite)) o.m = p.m;
    if (Array.isArray(p.board)) o.board = [str(p.board[0], 40), n(p.board[1], 0, 9e15)];
    return o;
  }
  async receive(m) {
    const id = m.from;
    if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id) || id === this.id) return;
    const known = this.people.get(id);
    if (m.t === 'lost') { if (known) known.at = Math.min(known.at, Date.now() - GONE + 1.6 * BEAT); return; }
    // 두 중개 서버로 같은 신호가 오므로 처음 온 것만 쓴다
    if (!(m.n > (this.seen.get(id) || 0))) return;
    this.seen.set(id, m.n);
    if (m.t === 'exit') { if (known) this.drop(id); return; }
    // 아직 입장 중인 사람: 내 정보만 알려 주고, 정식 입장(hi) 뒤에 목록에 넣는다
    if (m.g) await this.adopt(m.g);
    if (m.t === 'cfg') return;
    if (m.t === 'knock' || m.t === 'who') { if (this.joined && (m.t === 'who' || this.calm(this.askers ||= {}, 24, 'knock'))) this.post(id, { t: 'here', p: this.me, ...this.papers() }); return; }
    if (m.p) {
      let q = this.uids.get(id); if (m.c && !q) { const uid = await checkCard(m.c, this.room, id); if (uid) { if (this.uids.size > 300) this.uids.clear(); this.uids.set(id, q = { uid, pub: m.c.pub }); } }
      if (!q && this.joined && !(Date.now() - (this.seen.get('w' + id) || 0) < 4000)) { this.seen.set('w' + id, Date.now()); this.post(id, { t: 'who' }); }
      if (!known && !await allowed(this.room, this.cfg, q?.uid, m.k)) { if (this.joined && m.t === 'hi') this.post(id, { t: 'cfg', g: this.cfg }); return; } // 초대받지 않은 사람은 목록에도, 음성에도 넣지 않는다
      const p = this.clean(m.p, id), x = { ...known, ...q, p, at: Date.now() };
      this.people.set(id, x);
      if (this.joined) {
        if (!known) this.emit({ t: 'enter', p: this.who(x) });
        else this.emit({ t: 'state', p: this.who(x) });
      }
      if (m.t === 'hi' && this.joined) this.post(id, { t: 'here', p: this.me, ...this.papers() });
    } else if (known) {
      known.at = Date.now();
      if (!this.joined) return;
      if (m.t === 'signal') this.emit({ t: 'signal', from: id, data: m.data });
      else if (m.t === 'moon' && m.d && typeof m.d === 'object' && this.calm(known, 60, 'mo')) this.emit({ t: 'moon', from: id, d: m.d });
      else if ((m.t === 'chat' || m.t === 'act') && this.calm(known)) this.emit({ t: m.t, from: id, text: String(m.text ?? '').slice(0, 200), k: String(m.k ?? '').slice(0, 12), dm: !!m.dm });
    }
  }
  calm(k, max = 12, key = 'log') { const now = Date.now(); k[key] = (k[key] || []).filter(t => now - t < 5000); k[key].push(now); return k[key].length <= max; } // 도배 방지
  drop(id) { this.people.delete(id); if (this.joined) this.emit({ t: 'exit', id }); }
  send(text) {
    if (text === 'ping' || this.readyState !== 1) return;
    const m = JSON.parse(text);
    if (m.t === 'join') this.join(m);
    else if (!this.joined) return;
    else if (m.t === 'state') { this.me = this.clean({ ...this.me, ...m.p }, this.id); this.post('all', { t: 'at', p: this.me }); }
    else if (m.t === 'chat' || m.t === 'act') this.post(m.to && this.people.has(m.to) ? m.to : 'all', { t: m.t, text: m.text, k: m.k, dm: !!m.to });
    else if (m.t === 'moon') this.post(m.to && this.people.has(m.to) ? m.to : 'all', { t: 'moon', d: m.d });
    else if (m.t === 'signal' && this.people.has(m.to)) this.post(m.to, { t: 'signal', data: m.data });
  }
  join(m) {
    this.me = this.clean({ ...m, seat: -1 }, this.id);
    this.post('all', { t: 'knock', g: this.cfg || undefined }); if (this.door) this.ring('?');
    const enter = async late => {
      if (this.readyState !== 1) return;
      if (!this.people.size && !this.cfg && !late && /^[ko]-/.test(this.room)) for (let i = 0; i < 35 && !this.sure && !this.people.size && this.readyState === 1; i++) await new Promise(r => setTimeout(r, 100)); // 남겨 둔 방 설정이 올 때까지 잠깐 기다린다
      if (this.readyState !== 1) return;
      if (this.door && !this.o.ok && !this.sure && !this.people.size) { if (!late && !this.home) { this.ring('?'); this.post('all', { t: 'knock' }); setTimeout(() => enter(true), 2500); return; } if (!late) { await new Promise(r => setTimeout(r, 900)); } if (this.readyState !== 1) return; if (!this.people.size && !this.sure) { this.emit({ t: 'deny', why: this.home ? 'pw' : 'empty' }); return; } }
      if (this.people.size >= MAX_PEOPLE) { this.emit({ t: 'full', max: MAX_PEOPLE }); return; }
      this.joined = true; this.post0();
      this.emit({ t: 'welcome', me: { ...this.me }, people: [...this.people.values()].map(x => this.who(x)), iceServers: ICE });
      this.post('all', { t: 'hi', p: this.me, ...this.papers() });
      this.beat = setInterval(() => {
        this.post('all', { t: 'at', p: this.me });
        for (const [id, x] of this.people) if (Date.now() - x.at > GONE) this.drop(id);
      }, BEAT);
    }; setTimeout(enter, 1500);
  }
  async shut() {
    clearInterval(this.beat); clearTimeout(this.giveUp);
    for (const c of this.clients) c.end();
  }
  fail() { if (this.readyState === 3) return; this.readyState = 3; this.shut(); this.onclose && this.onclose(); }
  close() {
    if (this.readyState === 3) return;
    const said = this.readyState === 1 ? this.post('all', { t: 'exit' }) : Promise.resolve();
    this.readyState = 3;
    said.then(() => this.shut());
    this.onclose && this.onclose();
  }
}
