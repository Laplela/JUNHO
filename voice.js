// 브라우저끼리 직접 잇는 음성(WebRTC). 가까울수록 크게 들리고, 멀면 전송을 멈춘다.
// 통신망이 직접 연결을 막으면 암호화한 소리를 중계 서버로 보낸다(relay).
export const HEAR = 7.4, FULL = 3;
const DROP = 11;
// 4비트 압축(IMA ADPCM). 어느 휴대폰에서나 같은 코드로 돈다. 묶음마다 시작값을 담아 하나를 잃어도 이어진다
const STEP = [7]; while (STEP.length < 89) STEP.push(Math.min(32767, Math.max(STEP.at(-1) + 1, Math.floor(STEP.at(-1) * 1.1)))); const TURN = [-1, -1, -1, -1, 2, 4, 6, 8];
const clip = (v, a, b) => v < a ? a : v > b ? b : v;
function next(st, c) { const s = STEP[st.i]; let d = s >> 3; if (c & 4) d += s; if (c & 2) d += s >> 1; if (c & 1) d += s >> 2; st.p = clip(st.p + (c & 8 ? -d : d), -32768, 32767); st.i = clip(st.i + TURN[c & 7], 0, 88); return st.p; }
export function pack(f, st) {
  const out = new Uint8Array(4 + f.length / 2), v = new DataView(out.buffer); v.setInt16(0, st.p); out[2] = st.i;
  for (let n = 0; n < f.length; n++) { const s = STEP[st.i]; let d = clip(f[n], -1, 1) * 32767 - st.p, c = 0; if (d < 0) { c = 8; d = -d; } if (d >= s) { c |= 4; d -= s; } if (d >= s >> 1) { c |= 2; d -= s >> 1; } if (d >= s >> 2) c |= 1; next(st, c); out[4 + (n >> 1)] |= n & 1 ? c << 4 : c; }
  return out;
}
export function unpack(b) { const st = { p: new DataView(b.buffer, b.byteOffset).getInt16(0), i: Math.min(88, b[2]) }, f = new Float32Array((b.length - 4) * 2); for (let n = 0; n < f.length; n++) f[n] = next(st, n & 1 ? b[4 + (n >> 1)] >> 4 : b[4 + (n >> 1)] & 15) / 32768; return f; }
export class Voice {
  constructor(send) { this.send = send; this.peers = new Map(); this.mic = null; this.muted = true; this.far = new Map(); this.enc = { p: 0, i: 0 }; this.quiet = 9; this.relay = false; this.why = ''; this.vol = 1; }
  wake() { // iPhone은 누른 직후에만 소리를 켤 수 있다
    this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume();
    this.route(); return this.ac;
  }
  route() { try { if (navigator.audioSession) navigator.audioSession.type = this.mic ? 'play-and-record' : 'playback'; } catch {} } // iPhone 무음 스위치가 켜져 있어도 들리게
  async openMic() {
    if (this.mic) return true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) { this.why = 'none'; return false; }
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.mic = s.getAudioTracks()[0]; const src = this.ac.createMediaStreamSource(s); this.level = this.meter(src); this.muted = false; this.why = ''; this.ac.resume(); this.tap(src).catch(e => console.warn('중계 음성 준비 실패', e));
      this.mic.onended = () => { this.mic = null; this.level = null; this.muted = true; this.onmic?.(); };
      return true;
    } catch (e) { this.why = e?.name || 'error'; this.route(); return false; }
  }
  // 직접 연결이 안 된 사람이 가까이 있을 때만, 말하는 동안만 보낸다
  async tap(src) {
    if (!this.ac.audioWorklet) return; this.worklet ||= this.ac.audioWorklet.addModule('air.js'); await this.worklet;
    const n = new AudioWorkletNode(this.ac, 'tap', { numberOfOutputs: 1 }), z = this.ac.createGain(); z.gain.value = 0; src.connect(n); n.connect(z).connect(this.ac.destination);
    n.port.onmessage = e => {
      const f = e.data; let s = 0; for (const x of f) s += x * x; this.quiet = Math.sqrt(s / f.length) > .006 ? 0 : this.quiet + 1;
      if (this.relay && this.mic && !this.muted && this.quiet < 5) this.onair?.(pack(f, this.enc));
    };
  }
  // 중계로 받은 소리
  hearAir(id, b) {
    const a = this.far.get(id); if (!a || !a.use || !this.ac || b.length < 8 || b.length > 4000) return; const ac = this.ac, f = unpack(b), k = ac.sampleRate / 12000, now = ac.currentTime;
    a.at = Date.now(); if (!(a.next > now + .02)) { a.next = now + .22; a.last = 0; } if (a.next > now + .9) return; // 밀리면 버려서 늦지 않게
    const N = Math.floor(f.length * k + (a.rest || 0)); a.rest = f.length * k + (a.rest || 0) - N; const buf = ac.createBuffer(1, N, ac.sampleRate), d = buf.getChannelData(0), r = f.length / N;
    for (let i = 0; i < N; i++) { const x = i * r, j = x | 0, l = j ? f[j - 1] : a.last; d[i] = l + (f[j] - l) * (x - j); } a.last = f[f.length - 1];
    const s = ac.createBufferSource(); s.buffer = buf; s.connect(a.gain); s.start(a.next); a.next += N / ac.sampleRate;
  }
  farOf(id) { let a = this.far.get(id); if (!a) { const gain = this.ac.createGain(), low = this.ac.createBiquadFilter(), pan = this.ac.createStereoPanner?.(); gain.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 5200; gain.connect(low); (pan ? low.connect(pan) : low).connect(this.ac.destination); this.far.set(id, a = { gain, pan, low, level: this.meter(gain), at: 0 }); } return a; }
  forget(id) { this.close(id); const a = this.far.get(id); if (a) { this.far.delete(id); for (const n of [a.gain, a.low, a.pan]) n?.disconnect(); } }
  setMuted(m) { this.muted = m; if (this.mic) this.mic.enabled = !m; }
  meter(src) {
    const a = this.ac.createAnalyser(); a.fftSize = 512; src.connect(a); const b = new Uint8Array(512);
    return () => { a.getByteTimeDomainData(b); let s = 0; for (const v of b) s += (v - 128) ** 2; return Math.sqrt(s / 512) / 128; };
  }
  open(id, sid, ice) {
    this.close(id);
    const pc = new RTCPeerConnection({ iceServers: ice }), p = { pc, sid, live: null, ice: [], chain: Promise.resolve(), born: Date.now() };
    this.peers.set(id, p);
    // 걸음은 중계 서버를 거치지 않고 이 통로로 바로 보낸다. 늦은 것은 버리고 새것만 쓴다
    p.dc = pc.createDataChannel('move', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    p.dc.onmessage = e => { try { const m = JSON.parse(e.data); if (this.peers.get(id) === p) this.onmove?.(id, m); } catch {} };
    pc.onicecandidate = e => { if (e.candidate) this.send(id, { sid, ice: e.candidate }); };
    pc.ontrack = e => {
      const st = new MediaStream([e.track]);
      p.el = new Audio(); p.el.srcObject = st; p.el.muted = true; p.el.play().catch(() => {}); // Chrome은 <audio>에도 물려야 소리가 난다
      p.src = this.ac.createMediaStreamSource(st); p.level = this.meter(p.src);
      p.gain = this.ac.createGain(); p.gain.gain.value = 0; p.src.connect(p.gain);
      p.pan = this.ac.createStereoPanner?.(); (p.pan ? p.gain.connect(p.pan) : p.gain).connect(this.ac.destination);
    };
    return p;
  }
  close(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); p.pc.close(); if (p.el) p.el.srcObject = null; for (const n of [p.src, p.gain, p.pan]) n?.disconnect(); }
  closeAll() { for (const id of new Set([...this.peers.keys(), ...this.far.keys()])) this.forget(id); this.relay = false; }
  stop() { this.closeAll(); if (this.mic) { this.mic.onended = null; this.mic.stop(); } this.mic = null; this.level = null; this.muted = true; }
  run(id, p, job) { p.chain = p.chain.then(() => this.peers.get(id) === p && job()).catch(e => { console.warn('음성 연결 실패', e); if (this.peers.get(id) === p) this.close(id); }); }
  call(id, ice) {
    const p = this.open(id, Math.random().toString(36).slice(2), ice);
    this.run(id, p, async () => { p.tx = p.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; await p.pc.setLocalDescription(await p.pc.createOffer()); this.send(id, { sid: p.sid, sdp: p.pc.localDescription }); });
    return p;
  }
  signal(id, d, me, ice) {
    if (!d) return; let p = this.peers.get(id);
    if (d.sdp?.type === 'offer') { if (id > me) return; p = this.open(id, d.sid, ice); }
    if (!p || p.sid !== d.sid) return;
    if (d.bye) return this.close(id);
    if (d.air != null) { p.asked = !!d.air; return; } // 상대에게 소리가 안 닿는다: 중계로도 보낸다
    this.run(id, p, async () => {
      if (d.sdp) {
        await p.pc.setRemoteDescription(d.sdp);
        if (d.sdp.type === 'offer') { const t = p.pc.getTransceivers()[0]; t.direction = 'sendrecv'; p.tx = t.sender; await p.pc.setLocalDescription(await p.pc.createAnswer()); this.send(id, { sid: p.sid, sdp: p.pc.localDescription }); }
        for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c);
      } else if (d.ice) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice); else p.ice.push(d.ice); }
    });
  }
  // o: 상대, d: 거리(m), pan: -1..1
  tune(o, d, pan, me, ice, blocked) {
    let p = this.peers.get(o.id);
    if (me < o.id) {
      const st = p?.pc.connectionState, bad = p && (st === 'failed' || (st !== 'connected' && Date.now() - p.born > 15000));
      if (p && (d > DROP || bad)) { this.send(o.id, { sid: p.sid, bye: 1 }); this.close(o.id); p = null; if (bad) o.wait = Date.now() + 4000; }
      if (!p && d <= DROP && !(o.wait > Date.now()) && !blocked) p = this.call(o.id, ice);
    }
    const hear = d < HEAR && !blocked, up = p?.pc.connectionState === 'connected', vol = hear ? Math.min(1, (HEAR - d) / (HEAR - FULL)) ** 1.2 * this.vol : 0, side = Math.max(-.7, Math.min(.7, pan)), t = this.ac.currentTime;
    // 연결은 됐는데 소리가 안 들어오면 5초 뒤 중계로 바꾼다
    if (up && hear && !o.muted) { if (!(p.look > Date.now())) { p.look = Date.now() + 1000; p.pc.getStats().then(r => { let n = 0; r.forEach(x => { if (x.type === 'inbound-rtp') n += x.packetsReceived || 0; }); if (n > (p.got || 0)) p.gotAt = Date.now(); p.got = n; }).catch(() => {}); } p.gotAt ||= Date.now(); } else if (p) p.gotAt = 0;
    const deaf = !!(p?.gotAt && Date.now() - p.gotAt > 5000); if (p && deaf !== !!p.deaf) { p.deaf = deaf; this.send(o.id, { sid: p.sid, air: +deaf }); }
    const a = hear && (!up || deaf) || this.far.has(o.id) ? this.farOf(o.id) : null; if (a) { a.use = hear && (!up || deaf); a.gain.gain.setTargetAtTime(a.use ? vol : 0, t, .06); a.pan?.pan.setTargetAtTime(side, t, .06); }
    const ask = hear && (!up || !!p?.asked), via = up && !deaf ? 'direct' : 'relay';
    if (!p) return { hear, ok: hear, via, ask };
    const want = hear && this.mic ? this.mic : null;
    if (p.tx && p.live !== want) { p.live = want; p.tx.replaceTrack(want).catch(() => { p.live = undefined; }); }
    if (p.gain) { p.gain.gain.setTargetAtTime(vol, t, .06); p.pan?.pan.setTargetAtTime(side, t, .06); }
    return { hear, ok: hear, via, ask };
  }
  linked(id) { return this.peers.get(id)?.dc.readyState === 'open'; }
  move(m) { const s = JSON.stringify(m); for (const p of this.peers.values()) if (p.dc.readyState === 'open' && p.dc.bufferedAmount < 4000) p.dc.send(s); }
  levelOf(id) { const p = this.peers.get(id), a = this.far.get(id); return Math.max(p?.level && p.gain?.gain.value > .02 * Math.min(1, this.vol) ? p.level() : 0, a?.use ? a.level() : 0); }
}
