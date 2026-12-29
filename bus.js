// 서버 대신 공개 MQTT 중개 서버로 같은 방 사람끼리 신호를 주고받는다.
// 내용은 방 코드에서 만든 키로 암호화한다. 음성은 이 경로를 지나지 않는다.
// WebSocket과 같은 모양(readyState, send, close, onopen/onmessage/onclose)이라 화면 코드는 그대로 쓴다.
const BROKERS = window.TEST_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const MAX_PEOPLE = 12, BEAT = 5000, GONE = 45000;

class RoomBus {
  constructor(room) {
    this.readyState = 0;
    this.id = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
    this.seq = 0; this.out = Promise.resolve(); this.in = Promise.resolve();
    this.people = new Map(); this.seen = new Map();
    this.clients = []; this.joined = false;
    this.start(room).catch(() => this.fail());
  }
  async start(room) {
    const raw = new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode('malsori-madang/v1/' + room)));
    this.key = await crypto.subtle.importKey('raw', raw.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.topic = 'malsori/' + [...raw.slice(32, 48)].map(b => b.toString(16).padStart(2, '0')).join('');
    const will = await this.seal({ t: 'lost', from: this.id, n: -1 });
    if (this.readyState === 3) return;
    for (const url of BROKERS) {
      const c = mqtt.connect(url, {
        clientId: 'mm_' + this.id, clean: true, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 3000,
        will: { topic: this.topic + '/all', payload: will, qos: 0, retain: false },
      });
      this.clients.push(c);
      c.on('connect', () => c.subscribe([this.topic + '/all', this.topic + '/' + this.id], err => {
        if (err || this.readyState === 3) return;
        c.ready = true;
        if (this.readyState === 0) { this.readyState = 1; this.onopen && this.onopen(); }
        else if (this.joined) this.post('all', { t: 'hi', p: this.me });
      }));
      c.on('close', () => { c.ready = false; if (this.readyState === 1 && !this.clients.some(x => x.ready)) this.fail(); });
      c.on('error', () => {});
      c.on('message', (_, data) => {
        this.in = this.in.then(async () => this.receive(await this.open(data))).catch(() => {});
      });
    }
    this.giveUp = setTimeout(() => { if (this.readyState === 0) this.fail(); }, 12000);
  }
  async seal(msg) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(msg))));
    const all = new Uint8Array(12 + body.length); all.set(iv); all.set(body, 12);
    return mqtt.Buffer ? mqtt.Buffer.from(all) : all;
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
  emit(msg) { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(msg) }); }
  clean(p, id) {
    const n = (v, max) => Math.round(Math.min(max, Math.max(0, Number(v) || 0)));
    return { id, name: String(p.name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || '손님', color: n(p.color, 5), x: n(p.x, 1600), y: n(p.y, 1200), muted: !!p.muted };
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
      this.people.set(id, { p, at: Date.now() });
      if (this.joined) {
        if (!known) this.emit({ t: 'enter', p });
        else {
          if (known.p.x !== p.x || known.p.y !== p.y) this.emit({ t: 'move', id, x: p.x, y: p.y });
          if (known.p.muted !== p.muted) this.emit({ t: 'mute', id, muted: p.muted });
        }
      }
      if (m.t === 'hi' && this.joined) this.post(id, { t: 'here', p: this.me });
    } else if (known) {
      known.at = Date.now();
      if (m.t === 'signal' && this.joined) this.emit({ t: 'signal', from: id, data: m.data });
    }
  }
  drop(id) { this.people.delete(id); if (this.joined) this.emit({ t: 'exit', id }); }
  send(text) {
    if (text === 'ping' || this.readyState !== 1) return;
    const m = JSON.parse(text);
    if (m.t === 'join') this.join(m);
    else if (!this.joined) return;
    else if (m.t === 'move') { this.me.x = Math.round(m.x); this.me.y = Math.round(m.y); this.post('all', { t: 'at', p: this.me }); }
    else if (m.t === 'mute') { this.me.muted = !!m.muted; this.post('all', { t: 'at', p: this.me }); }
    else if (m.t === 'signal' && this.people.has(m.to)) this.post(m.to, { t: 'signal', data: m.data });
  }
  join(m) {
    this.me = this.clean({ ...m, x: 650 + Math.random() * 300, y: 900 + Math.random() * 130 }, this.id);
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
addEventListener('pagehide', () => { if (window.roomBus && window.roomBus.readyState === 1) window.roomBus.close(); });
