// 화면 녹화: 지금 보이는 그림 공간과 소리(놀이 소리, 친구 목소리, 켜 둔 내 마이크)를 영상으로 담고, 끝나면 미리 보고 내려받는다
const KIND = ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4;codecs="avc1.42E01E,opus"', 'video/mp4', 'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm'], MAX = 300;
export class Film {
  constructor(o) { Object.assign(this, o); this.r = null; } // o: {voice, sound, el, sheet, toast, tell, draw, name}
  get on() { return !!this.r; }
  get can() { return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream); }
  toggle(cv, outs = []) { this.r ? this.stop() : this.start(cv, outs); }
  start(cv, outs) {
    if (!this.can) return this.toast('이 브라우저에서는 녹화할 수 없어요. 사파리나 크롬을 최신 버전으로 바꿔 주세요.', 4);
    const type = KIND.find(k => MediaRecorder.isTypeSupported(k)); let st, r; this.links = [];
    try {
      st = cv.captureStream(30); const ac = this.voice.ac; if (ac) { const d = this.dest = ac.createMediaStreamDestination(); for (const n of [this.voice.out, this.voice.src, this.sound?.out, ...outs]) if (n && !this.links.some(l => l === n)) { n.connect(d); this.links.push(n); } d.stream.getAudioTracks().forEach(t => st.addTrack(t)); }
      r = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: 5e6, audioBitsPerSecond: 128e3 });
    } catch (e) { console.warn(e); this.free(); return this.toast('녹화를 시작하지 못했어요. 잠시 뒤 다시 눌러 주세요.', 4); }
    const parts = []; let size = 0; r.ondataavailable = e => { if (e.data?.size) { parts.push(e.data); size += e.data.size; if (size > 4e8) this.stop(); } }; r.onerror = () => this.stop(); r.onstop = () => { st.getTracks().forEach(t => t.stop()); this.free(); this.done(parts, r.mimeType || type || 'video/webm'); };
    r.start(1000); this.r = r; this.cv = cv; this.t0 = performance.now(); const b = this.badge = this.el('button', 'recon'); b.type = 'button'; b.setAttribute('aria-label', '녹화 멈추기'); b.onclick = () => this.stop(); document.body.append(b); document.body.classList.add('recing'); const tick = () => { const s = (performance.now() - this.t0) / 1000 | 0; const sc = this.voice.src; if (this.dest && sc && !this.links.includes(sc)) try { sc.connect(this.dest); this.links.push(sc); } catch { } b.textContent = `녹화 중 ${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (s >= MAX) { this.stop(); this.toast('한 번에 5분까지 녹화할 수 있어요.', 4); } }; tick(); this.iv = setInterval(tick, 500); this.tell({ t: 'act', k: 'film' }); this.draw();
  }
  free() { for (const n of this.links || []) try { n.disconnect(this.dest); } catch { } this.links = []; this.dest = null; }
  stop() { const r = this.r; if (!r) return; this.r = null; this.sec = (performance.now() - this.t0) / 1000; clearInterval(this.iv); this.badge?.remove(); document.body.classList.remove('recing'); try { r.stop(); } catch { } this.draw(); }
  done(parts, mime) {
    if (!parts.length) return this.toast('녹화된 내용이 없어요. 조금 더 길게 녹화해 주세요.', 4); const t = mime.split(';')[0], ext = t.includes('mp4') ? 'mp4' : 'webm', blob = new Blob(parts, { type: t }), u = URL.createObjectURL(blob), d = new Date(), z = n => String(n).padStart(2, '0'), name = `${this.name()}_${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}_${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${ext}`; if (this.last) URL.revokeObjectURL(this.last); this.last = u;
    this.sheet('녹화한 영상', b => {
      const v = this.el('video', 'shot3'); v.src = u; v.controls = true; v.playsInline = true; v.loop = true; v.style.maxHeight = '38vh'; b.append(v, this.el('p', '', `${this.sec / 60 | 0}분 ${this.sec % 60 | 0}초 · ${(blob.size / 1048576).toFixed(1)}MB · ${ext.toUpperCase()}`));
      const r = this.el('div', 'seg'), a = this.el('a', 'btn', '다운로드'); a.href = u; a.download = name; r.append(a); const f = new File([blob], ext === 'mp4' ? 'village.mp4' : 'village.webm', { type: t }); if (navigator.canShare?.({ files: [f] })) { const s = this.el('button', '', '사진첩·공유'); s.onclick = () => navigator.share({ files: [f] }).catch(() => {}); r.append(s); } b.append(r, this.el('p', 'hint', '이 창을 닫으면 영상이 사라져요. 먼저 저장해 주세요.'));
    });
  }
}
