// 서버 대신 공개 MQTT 중개 서버로 같은 방 사람끼리 신호를 주고받는다.
// 내용은 방 코드에서 만든 키로 암호화한다. 음성은 직접 연결이 막힌 사람에게만 이 경로로 보낸다(역시 암호화).
// WebSocket과 같은 모양(readyState, send, close, onopen/onmessage/onclose)이라 화면 코드는 그대로 쓴다.
const BROKERS = window.TEST_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const MAX_PEOPLE = 12, BEAT = 5000, GONE = 45000;

export class RoomBus {
  constructor(room) {
    this.readyState = 0;
    this.id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
    this.seq = 0; this.out = Promise.resolve(); this.in = Promise.resolve();
    this.people = new Map(); this.seen = new Map();
    this.clients = []; this.joined = false;
    this.start(room).catch(() => this.fail());
  }
  async start(room) {
    const raw = new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode('starlight-town/v6/' + room)));
    this.key = await crypto.subtle.importKey('raw', raw.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.topic = 'malsori/' + [...raw.slice(32, 48)].map(b => b.toString(16).padStart(2, '0')).join('');
    const will = await this.seal({ t: 'lost', from: this.id, n: -1 });
    if (this.readyState === 3) return;
    for (const url of BROKERS) {
      const c = window.mqtt.connect(url, {
        clientId: 'mm_' + this.id, clean: true, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 3000,
        will: { topic: this.topic + '/all', payload: will, qos: 0, retain: false },
      });
      this.clients.push(c);
      c.on('connect', () => c.subscribe([this.topic + '/all', this.topic + '/air', this.topic + '/' + this.id], err => {
        if (err || this.readyState === 3) return;
        c.ready = true;
        if (this.readyState === 0) { this.readyState = 1; this.onopen && this.onopen(); }
        else if (this.joined) this.post('all', { t: 'hi', p: this.me });
      }));
      c.on('close', () => { c.ready = false; if (this.readyState === 1 && !this.clients.some(x => x.ready)) this.fail(); });
      c.on('error', () => {});
      c.on('message', (topic, data) => {
        if (topic.endsWith('/air')) { this.hear(data).catch(() => {}); return; }
        this.in = this.in.then(async () => this.receive(await this.open(data))).catch(() => {});
      });
    }
    this.giveUp = setTimeout(() => { if (this.readyState === 0) this.fail(); }, 12000);
  }
  async seal(msg) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(msg))));
    const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
    return window.mqtt.Buffer ? window.mqtt.Buffer.from(all) : all;
  }
  async open(data) {
    const u = new Uint8Array(data);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, this.key, u.slice(12))));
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
    const o = { id, name: str(p.name, 12) || '손님', av: str(p.av, 8), u: n(p.u, 0, 1, .5), v: n(p.v, 0, 1, .5), seat: Math.round(n(p.seat, -1, 15, -1)), muted: !!p.muted, prop: str(p.prop, 8), run: !!p.run, go: n(p.go, 0, 1e9), dur: n(p.dur, 0, 30), ts: n(p.ts, 0, 1e12), w: p.w === 'moon' ? 'moon' : '', pal: str(p.pal, 16) };
    if (o.w && Array.isArray(p.m) && p.m.length >= 11 && p.m.length <= 16 && p.m.every(Number.isFinite)) o.m = p.m;
    if (Array.isArray(p.board)) o.board = [str(p.board[0], 40), n(p.board[1], 0, 9e15)];
    return o;
  }
  receive(m) {
    const id = m.from;
    if (typeof id !== 'string' || !/^[0-9a-f]{16}$/.test(id) || id === this.id) return;
    const known = this.people.get(id);
    if (m.t === 'lost') { if (known) known.at = Math.min(known.at, Date.now() - GONE + 1.6 * BEAT); return; }
    // 두 중개 서버로 같은 신호가 오므로 처음 온 것만 쓴다
    if (!(m.n > (this.seen.get(id) || 0))) return;
    this.seen.set(id, m.n);
    if (m.t === 'exit') { if (known) this.drop(id); return; }
    // 아직 입장 중인 사람: 내 정보만 알려 주고, 정식 입장(hi) 뒤에 목록에 넣는다
    if (m.t === 'knock') { if (this.joined) this.post(id, { t: 'here', p: this.me }); return; }
    if (m.p) {
      const p = this.clean(m.p, id);
      this.people.set(id, { ...known, p, at: Date.now() });
      if (this.joined) {
        if (!known) this.emit({ t: 'enter', p });
        else this.emit({ t: 'state', p });
      }
      if (m.t === 'hi' && this.joined) this.post(id, { t: 'here', p: this.me });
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
    this.post('all', { t: 'knock' });
    setTimeout(() => {
      if (this.readyState !== 1) return;
      if (this.people.size >= MAX_PEOPLE) { this.emit({ t: 'full', max: MAX_PEOPLE }); return; }
      this.joined = true;
      this.emit({ t: 'welcome', me: { ...this.me }, people: [...this.people.values()].map(x => x.p), iceServers: ICE });
      this.post('all', { t: 'hi', p: this.me });
      this.beat = setInterval(() => {
        this.post('all', { t: 'at', p: this.me });
        for (const [id, x] of this.people) if (Date.now() - x.at > GONE) this.drop(id);
      }, BEAT);
    }, 1500);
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
