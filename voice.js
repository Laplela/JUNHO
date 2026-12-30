// 브라우저끼리 직접 잇는 음성(WebRTC). 가까울수록 크게 들리고, 멀면 전송을 멈춘다.
export const HEAR = 5.2, FULL = 1.8;
const DROP = 9;
export class Voice {
  constructor(send) { this.send = send; this.peers = new Map(); this.mic = null; this.muted = true; }
  wake() { // iPhone은 누른 직후에만 소리를 켤 수 있다
    this.ac = this.ac || new (window.AudioContext || window.webkitAudioContext)(); this.ac.resume();
    try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch {}
    return this.ac;
  }
  async openMic() {
    if (this.mic) return true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.mic = s.getAudioTracks()[0]; this.level = this.meter(this.ac.createMediaStreamSource(s)); this.muted = false;
      this.mic.onended = () => { this.mic = null; this.level = null; this.muted = true; this.onmic?.(); };
      return true;
    } catch { return false; }
  }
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
  closeAll() { for (const id of [...this.peers.keys()]) this.close(id); }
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
    const hear = d < HEAR && !blocked; if (!p) return { hear, ok: false };
    const want = hear && this.mic ? this.mic : null;
    if (p.tx && p.live !== want) { p.live = want; p.tx.replaceTrack(want).catch(() => { p.live = undefined; }); }
    if (p.gain) { const v = hear ? Math.min(1, (HEAR - d) / (HEAR - FULL)) ** 1.4 : 0; p.gain.gain.setTargetAtTime(v, this.ac.currentTime, .06); p.pan?.pan.setTargetAtTime(Math.max(-.7, Math.min(.7, pan)), this.ac.currentTime, .06); }
    return { hear, ok: p.pc.connectionState === 'connected' };
  }
  linked(id) { return this.peers.get(id)?.dc.readyState === 'open'; }
  move(m) { const s = JSON.stringify(m); for (const p of this.peers.values()) if (p.dc.readyState === 'open' && p.dc.bufferedAmount < 4000) p.dc.send(s); }
  levelOf(id) { const p = this.peers.get(id); return p?.level && p.gain?.gain.value > .02 ? p.level() : 0; }
}
