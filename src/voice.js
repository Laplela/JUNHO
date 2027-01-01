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
  constructor(send) { this.send = send; this.peers = new Map(); this.mic = null; this.muted = true; this.far = new Map(); this.enc = { p: 0, i: 0 }; this.quiet = 9; this.relay = false; this.why = ''; this.vol = 1; this.force = new Set(); this.early = new Map(); this.lag = .22; }
  wake() { // iPhone은 누른 직후에만 소리를 켤 수 있다
    if (!this.ac) {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      // 전화나 다른 앱 때문에 멈췄다가 풀리면 스스로 다시 켠다
      ac.onstatechange = () => { if (ac.state !== 'running' && ac.state !== 'closed' && !document.hidden) setTimeout(() => ac.resume().catch(() => {}), 300); this.onmic?.(); };
      // 목소리만 지나는 길: 작은 목소리는 키우고, 갑자기 큰 소리는 눌러 찢어지지 않게 한다
      const c = ac.createDynamicsCompressor(), g = this.out = ac.createGain(); g.gain.value = 1.7; c.threshold.value = -20; c.knee.value = 16; c.ratio.value = 5; c.attack.value = .004; c.release.value = .22; g.connect(c).connect(ac.destination);
    }
    this.ac.resume();
    this.route(); return this.ac;
  }
  route() { try { if (navigator.audioSession) navigator.audioSession.type = this.mic ? 'play-and-record' : 'playback'; } catch {} } // iPhone 무음 스위치가 켜져 있어도 들리게
  openMic(again) { return this.opening ||= this.open1(again).finally(() => { this.opening = null; }); }
  async open1(again) {
    if (this.mic && !again) return true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) { this.why = 'none'; return false; }
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
      const get = a => navigator.mediaDevices.getUserMedia({ audio: a }), was = again && this.muted, gen = this.gen;
      const st = await get({ echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: { ideal: 1 } }).catch(async e => { if (e?.name === 'NotAllowedError' || e?.name === 'NotFoundError') throw e; await new Promise(r => setTimeout(r, 600)); return get(true); }); // 잠깐 바쁜 마이크는 한 번 더 부른다
      if (gen !== this.gen) { st.getTracks().forEach(t => t.stop()); return false; } // 허용을 기다리는 사이 방을 나갔다
      this.drop(); const t = this.mic = st.getAudioTracks()[0], src = this.src = this.ac.createMediaStreamSource(st); this.level = this.meter(src); this.muted = !!was; t.enabled = !was; this.why = ''; this.ac.resume(); this.tap(src).catch(e => console.warn('중계 음성 준비 실패', e));
      for (const p of this.peers.values()) p.live = undefined; // 새 마이크를 모두에게 다시 물린다
      t.onended = () => { if (this.mic === t) this.heal(); }; t.onmute = () => setTimeout(() => { if (this.mic === t && t.muted) this.heal(); }, 1500);
      return true;
    } catch (e) { this.why = e?.name || 'error'; if (again) { this.drop(); this.mic = null; this.level = null; this.muted = true; } this.route(); return false; }
  }
  drop() { if (this.mic) { this.mic.onended = this.mic.onmute = null; this.mic.stop(); } this.src?.disconnect(); this.node?.port && (this.node.port.onmessage = null); this.node?.disconnect(); this.src = this.node = null; }
  // 통화, 이어폰 교체, 다른 앱 때문에 끊긴 마이크를 다시 연다. 화면이 가려져 있으면 돌아왔을 때 연다
  async heal() { if (!this.mic || document.hidden || this.healAt > Date.now()) return; if (this.mic.readyState !== 'ended' && !this.mic.muted) return; this.healAt = Date.now() + 4000; await this.openMic(true); this.onmic?.(); }
  // 직접 연결이 안 된 사람이 가까이 있을 때만, 말하는 동안만 보낸다
  async tap(src) {
    if (!this.ac.audioWorklet) return; this.worklet ||= this.ac.audioWorklet.addModule('air.js'); await this.worklet; if (src !== this.src) return; let old = null;
    const n = this.node = new AudioWorkletNode(this.ac, 'tap', { numberOfOutputs: 1 }), z = this.ac.createGain(); z.gain.value = 0; src.connect(n); n.connect(z).connect(this.ac.destination);
    n.port.onmessage = e => {
      const f = e.data; let s = 0; for (const x of f) s += x * x; const v = Math.sqrt(s / f.length), first = this.quiet > 6; this.quiet = v > .0035 ? 0 : this.quiet + 1;
      if (this.relay && this.mic && !this.muted && this.quiet < 7) { if (first && old) this.onair?.(pack(old, this.enc)); this.onair?.(pack(f, this.enc)); } old = f; // 말머리가 잘리지 않게 바로 앞 조각도 보낸다
    };
  }
  // 중계로 받은 소리
  hearAir(id, b) {
    const a = this.far.get(id); if (!a || !a.use || !this.ac || b.length < 8 || b.length > 4000) return; const ac = this.ac, f = unpack(b), k = ac.sampleRate / 12000, now = ac.currentTime;
    a.at = Date.now(); if (!(a.next > now + .02)) { if (a.next > now - .5) this.lag = Math.min(.5, this.lag + .06); a.next = now + this.lag; a.last = 0; } // 자주 끊기면 여유를 조금 늘린다
    if (a.next > now + .9) return; // 밀리면 버려서 늦지 않게
    const N = Math.floor(f.length * k + (a.rest || 0)); a.rest = f.length * k + (a.rest || 0) - N; const buf = ac.createBuffer(1, N, ac.sampleRate), d = buf.getChannelData(0), r = f.length / N;
    for (let i = 0; i < N; i++) { const x = i * r, j = x | 0, l = j ? f[j - 1] : a.last; d[i] = l + (f[j] - l) * (x - j); } a.last = f[f.length - 1];
    const s = ac.createBufferSource(); s.buffer = buf; s.connect(a.gain); s.start(a.next); a.next += N / ac.sampleRate;
  }
  farOf(id) { let a = this.far.get(id); if (!a) { const gain = this.ac.createGain(), low = this.ac.createBiquadFilter(), pan = this.ac.createStereoPanner?.(); gain.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 5200; gain.connect(low); (pan ? low.connect(pan) : low).connect(this.out); this.far.set(id, a = { gain, pan, low, level: this.meter(gain), at: 0 }); } return a; }
  forget(id) { this.close(id); this.force.delete(id); const a = this.far.get(id); if (a) { this.far.delete(id); for (const n of [a.gain, a.low, a.pan]) n?.disconnect(); } }
  setMuted(m) { this.muted = m; if (this.mic) this.mic.enabled = !m; }
  meter(src) {
    const a = this.ac.createAnalyser(); a.fftSize = 512; src.connect(a); const b = new Float32Array(512);
    return () => { a.getFloatTimeDomainData(b); let s = 0; for (const v of b) s += v * v; return Math.sqrt(s / 512); };
  }
  open(id, sid, ice) {
    this.close(id);
    const pc = new RTCPeerConnection({ iceServers: ice }), p = { pc, sid, live: null, ice: [], chain: Promise.resolve(), born: Date.now() };
    this.peers.set(id, p);
    // 걸음은 중계 서버를 거치지 않고 이 통로로 바로 보낸다. 늦은 것은 버리고 새것만 쓴다
    p.dc = pc.createDataChannel('move', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    p.dc.onmessage = e => { try { const m = JSON.parse(e.data); if (this.peers.get(id) !== p) return; if (m.ear) this.onear?.(id, m.ear); else this.onmove?.(id, m); } catch {} };
    pc.onicecandidate = e => { if (e.candidate) this.send(id, { sid, ice: e.candidate }); };
    pc.ontrack = e => {
      const st = new MediaStream([e.track]);
      p.el = new Audio(); p.el.srcObject = st; p.el.muted = true; p.el.play().catch(() => {}); // Chrome은 <audio>에도 물려야 소리가 난다
      p.src = this.ac.createMediaStreamSource(st); p.level = this.meter(p.src);
      p.gain = this.ac.createGain(); p.gain.gain.value = 0; p.src.connect(p.gain);
      p.pan = this.ac.createStereoPanner?.(); (p.pan ? p.gain.connect(p.pan) : p.gain).connect(this.out);
    };
    return p;
  }
  close(id) { const p = this.peers.get(id); if (!p) return; this.peers.delete(id); p.pc.close(); if (p.el) p.el.srcObject = null; for (const n of [p.src, p.gain, p.pan]) n?.disconnect(); }
  closeAll() { for (const id of new Set([...this.peers.keys(), ...this.far.keys()])) this.forget(id); this.relay = false; }
  stop() { this.gen = (this.gen || 0) + 1; this.closeAll(); this.drop(); this.mic = null; this.level = null; this.muted = true; }
  run(id, p, job) { p.chain = p.chain.then(() => this.peers.get(id) === p && job()).catch(e => { console.warn('음성 연결 실패', e); if (this.peers.get(id) === p) this.close(id); }); }
  call(id, ice) {
    const p = this.open(id, Math.random().toString(36).slice(2), ice);
    this.run(id, p, async () => { p.tx = p.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; await p.pc.setLocalDescription(await p.pc.createOffer()); this.send(id, { sid: p.sid, sdp: p.pc.localDescription }); });
    return p;
  }
  signal(id, d, me, ice) {
    if (!d) return; let p = this.peers.get(id); if (d.ear) return this.onear?.(id, d.ear); if (d.far) { this.force.add(id); return; }
    if (d.ice && p?.sid !== d.sid) { const q = this.early.get(id); if (q?.sid === d.sid) q.L.length < 30 && q.L.push(d.ice); else this.early.set(id, { sid: d.sid, L: [d.ice] }); return; } // 제안보다 먼저 온 길 안내는 맡아 둔다
    if (d.sdp?.type === 'offer') { if (id > me) return; p = this.open(id, d.sid, ice); const q = this.early.get(id); if (q?.sid === d.sid) p.ice.push(...q.L); this.early.delete(id); }
    if (!p || p.sid !== d.sid) return;
    if (d.bye) return this.close(id);
    if (d.air != null) { p.asked = !!d.air; return; } // 상대에게 소리가 안 닿는다: 중계로도 보낸다
    this.run(id, p, async () => {
      if (d.sdp) {
        await p.pc.setRemoteDescription(d.sdp);
        if (d.sdp.type === 'offer') { const t = p.pc.getTransceivers()[0]; t.direction = 'sendrecv'; p.tx = t.sender; await p.pc.setLocalDescription(await p.pc.createAnswer()); this.send(id, { sid: p.sid, sdp: p.pc.localDescription }); }
        for (const c of p.ice.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      } else if (d.ice) { if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice).catch(() => {}); else p.ice.push(d.ice); }
    });
  }
  // o: 상대, d: 거리(m), pan: -1..1
  tune(o, d, pan, me, ice, blocked) {
    let p = this.peers.get(o.id);
    if (me < o.id) {
      const st = p?.pc.connectionState; if (st === 'connected') p.upAt = Date.now(); const bad = p && (st === 'failed' || (st !== 'connected' && Date.now() - (p.upAt || p.born) > (p.upAt ? 7000 : 15000))); // 잠깐 흔들린 연결은 7초까지 기다린다
      if (p && (d > DROP || bad)) { this.send(o.id, { sid: p.sid, bye: 1 }); this.close(o.id); p = null; if (bad) o.wait = Date.now() + 4000; }
      if (!p && d <= DROP && !(o.wait > Date.now()) && !blocked) p = this.call(o.id, ice);
    }
    const hear = d < HEAR && !blocked, up = p?.pc.connectionState === 'connected' && !this.force.has(o.id), vol = hear ? Math.min(1, (HEAR - d) / (HEAR - FULL)) ** 1.2 * this.vol : 0, side = Math.max(-.7, Math.min(.7, pan)), t = this.ac.currentTime;
    // 연결은 됐는데 소리가 안 들어오면 5초 뒤 중계로 바꾼다
    if (up && hear && !o.muted) { if (!(p.look > Date.now())) { p.look = Date.now() + 1000; p.pc.getStats().then(r => { let n = 0; r.forEach(x => { if (x.type === 'inbound-rtp') n += x.packetsReceived || 0; }); if (n > (p.got || 0)) p.gotAt = Date.now(); p.got = n; }).catch(() => {}); } p.gotAt ||= Date.now(); } else if (p) p.gotAt = 0;
    const deaf = !!(p?.gotAt && Date.now() - p.gotAt > 5000); if (p && deaf !== !!p.deaf) { p.deaf = deaf; this.send(o.id, { sid: p.sid, air: +deaf }); }
    const a = hear && (!up || deaf) || this.far.has(o.id) ? this.farOf(o.id) : null; if (a) { a.use = hear && (!up || deaf); a.gain.gain.setTargetAtTime(a.use ? vol : 0, t, .06); a.pan?.pan.setTargetAtTime(side, t, .06); }
    const ask = hear && (!up || !!p?.asked), via = up && !deaf ? 'direct' : 'relay';
    if (!p) return { hear, ok: hear, via, ask };
    const want = this.mic && !blocked && d < (p.live ? HEAR + 2 : HEAR + .6) ? this.mic : null; // 경계에서 말이 잘리지 않게 조금 넉넉히 보낸다
    if (p.tx && p.live !== want) { p.live = want; p.tx.replaceTrack(want).then(() => { if (!want || p.rate) return; p.rate = 1; const q = p.tx.getParameters(); if (q.encodings?.[0]) { Object.assign(q.encodings[0], { maxBitrate: 48000, priority: 'high', networkPriority: 'high' }); return p.tx.setParameters(q).catch(() => {}); } }).catch(() => { p.live = undefined; }); }
    if (p.gain) { p.gain.gain.setTargetAtTime(vol, t, .06); p.pan?.pan.setTargetAtTime(side, t, .06); }
    return { hear, ok: hear, via, ask };
  }
  // 서로 '들렸다'고 알려 준다. ear: [최근에 들린 크기, 내 소리가 켜져 있나]
  ear(o, r) {
    if (!r.hear || !this.ac) { o.top = 0; return; } const p = this.peers.get(o.id), a = this.far.get(o.id), v = Math.max(r.via === 'direct' && p?.level ? p.level() : 0, a?.use && this.vol > 0 ? a.level() / Math.max(.05, a.gain.gain.value) : 0); o.top = Math.max(o.top || 0, v);
    const now = Date.now(), on = +(this.ac.state === 'running' && this.vol > 0), h = +(o.top > .012), open = p?.dc.readyState === 'open'; if (now < (o.earAt || 0) && (on === o.earOn || now < o.earAt - 1500)) return; if (!h && on === o.earOn && now < (o.earAt || 0) + 5000) return;
    o.earAt = now + 2000; o.earOn = on; o.top = 0; const m = [h, on]; if (open) p.dc.send(JSON.stringify({ ear: m })); else this.send(o.id, { ear: m });
  }
  // 내가 말했는데 들렸다는 답이 없으면 다시 잇고, 그래도 안 되면 중계로 바꾼다
  check(o, r) {
    const now = Date.now(), v = this.mic && !this.muted && this.level ? this.level() : 0; if (!r.hear || !this.mic || this.muted || !o.ear) { o.said = 0; return; } if (v > .04) o.said = (o.said || 0) + 1; if (o.heard > (o.saidAt || 0)) { o.saidAt = o.heard; o.said = 0; o.redo = 0; }
    if (o.said < 25 || !o.ear[1] || now < (o.fixAt || 0)) return; o.fixAt = now + 9000; o.said = 0; o.redo = (o.redo || 0) + 1; const p = this.peers.get(o.id); if (o.redo > 1) { this.force.add(o.id); this.send(o.id, { far: 1 }); } if (p) { this.send(o.id, { sid: p.sid, bye: 1 }); this.close(o.id); }
  }
  linked(id) { return this.peers.get(id)?.dc.readyState === 'open'; }
  move(m) { const s = JSON.stringify(m); for (const p of this.peers.values()) if (p.dc.readyState === 'open' && p.dc.bufferedAmount < 4000) p.dc.send(s); }
  levelOf(id) { const p = this.peers.get(id), a = this.far.get(id); return Math.max(p?.level && p.gain?.gain.value > .02 * Math.min(1, this.vol) ? p.level() : 0, a?.use ? a.level() : 0); }
}
