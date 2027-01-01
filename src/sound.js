// 배경 소리는 모두 그 자리에서 합성한다(음원 파일 없음).
export class Sound {
  constructor() { this.vol = .5; this.timers = []; }
  start(ac) { if (this.ac) return; this.ac = ac; this.out = ac.createGain(); this.out.gain.value = this.vol * .5; this.out.connect(ac.destination);
    const b = this.noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + .02 * w) / 1.02; d[i] = l * 2.6 + w * .12; } }
  duck(on) { if (this.low === on) return; this.low = on; this.out?.gain.setTargetAtTime(this.vol * .5 * (on ? .3 : 1), this.ac.currentTime, on ? .15 : .6); } // 누가 말하면 배경 소리를 줄인다
  volume(v) { this.vol = v; this.out?.gain.setTargetAtTime(v * .5, this.ac.currentTime, .1); }
  play(id) {
    this.id = id; if (!this.ac) return; this.timers.forEach(clearTimeout); this.timers = [];
    const old = this.bus, ac = this.ac; if (old) { old.gain.setTargetAtTime(0, ac.currentTime, .4); setTimeout(() => old.disconnect(), 2500); }
    this.bus = ac.createGain(); this.bus.gain.value = 0; this.bus.gain.setTargetAtTime(1, ac.currentTime + .1, .8); this.bus.connect(this.out);
    ({ plaza: () => { this.air(1500, .05, .4); this.air(420, .07, .15); this.music('soft', .42); this.every(6, 15, () => this.chime([1568, 2093], .012)); },
      cafe: () => { this.air(500, .05); this.music('jazz', .5); this.every(5, 14, () => this.ping(2400 + Math.random() * 900, .02, .3)); },
      camp: () => { this.air(260, .06, .15); this.crackle(); this.crickets(.6); this.music('soft', .16); },
      club: () => this.club(),
      beach: () => { this.waves(); this.music('soft', .26); this.every(8, 18, () => this.gull()); },
    }[id] || (() => {}))();
  }
  once(s, f) { const bus = this.bus; this.timers.push(setTimeout(() => { if (bus === this.bus) f(); }, s * 1000)); }
  every(a, b, f) { const go = () => this.once(a + Math.random() * (b - a), () => { if (!document.hidden) f(); go(); }); go(); }
  air(freq, g, lfo) { const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .8 + Math.random() * .3; f.type = 'lowpass'; f.frequency.value = freq; v.gain.value = g; s.connect(f).connect(v).connect(this.bus); s.start();
    if (lfo) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = lfo; a.gain.value = g * .5; o.connect(a).connect(v.gain); o.start(); this.kill(o); } this.kill(s); return v; }
  kill(n) { const bus = this.bus, t = setInterval(() => { if (this.bus !== bus) { clearInterval(t); setTimeout(() => { try { n.stop(); } catch {} }, 2500); } }, 500); }
  tone(f, t, len, g, type = 'sine', at = .01, to) { const ac = this.ac, o = ac.createOscillator(), v = ac.createGain(), n = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, n); if (to) o.frequency.exponentialRampToValueAtTime(to, n + len); v.gain.setValueAtTime(0, n); v.gain.linearRampToValueAtTime(g, n + at); v.gain.exponentialRampToValueAtTime(.0001, n + len); o.connect(v).connect(this.bus); o.start(n); o.stop(n + len + .05); }
  hit(freq, t, len, g, type = 'bandpass') { const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), n = ac.currentTime + t; s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = 1.2; v.gain.setValueAtTime(g, n); v.gain.exponentialRampToValueAtTime(.0001, n + len); s.connect(f).connect(v).connect(this.bus); s.start(n, Math.random() * 3, len + .05); }
  ping(f, g, l) { this.tone(f, 0, l, g); this.tone(f * 2.7, 0, l * .5, g * .4); }
  chime(a, g) { a.forEach((f, i) => this.tone(f, i * .28, 1.1, g)); }
  bell() { for (let r = 0; r < 2; r++) [659, 523, 587, 392, 392, 587, 659, 523].forEach((f, i) => this.tone(f, r * 4.6 + i * .5 + (i > 3 ? .3 : 0), 1.3, .05)); }
  arrive() { this.chime([784, 988, 1175, 988], .05); }
  bird(k = 1) { const f = 2300 + Math.random() * 1500, n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) this.tone(f, i * .14, .1, .014 * k, 'sine', .01, f * (1.2 + Math.random() * .3)); }
  gull() { for (let i = 0; i < 3; i++) this.tone(1250, i * .33, .28, .018, 'sawtooth', .04, 820); }
  clack() { this.hit(260, 0, .07, .5); this.hit(230, .13, .07, .4); }
  crickets(k) { this.every(.7, 1.6, () => { const f = 4300 + Math.random() * 300; for (let i = 0; i < 4; i++) this.tone(f, i * .055, .04, .008 * k, 'sine', .006); }); }
  crackle() { this.air(700, .1, 3); this.every(.05, .35, () => this.hit(1400 + Math.random() * 3000, 0, .02 + Math.random() * .04, .1 + Math.random() * .3)); }
  waves() { const v = this.air(620, .02), ac = this.ac, bus = this.bus; const go = () => { if (bus !== this.bus) return; const n = ac.currentTime, p = 5 + Math.random() * 3; v.gain.cancelScheduledValues(n); v.gain.setTargetAtTime(.34, n, 1.1); v.gain.setTargetAtTime(.05, n + 2.4, 1.3); this.timers.push(setTimeout(go, p * 1000)); }; go(); this.air(160, .1); }
  music(kind, k) {
    const jazz = kind === 'jazz', bar = jazz ? 2.4 : 4.2, N = m => 440 * 2 ** ((m - 69) / 12);
    const ch = jazz ? [[50, 60, 65, 69, 76], [43, 59, 65, 69, 76], [48, 59, 64, 67, 74], [45, 61, 64, 67, 71]] : [[48, 60, 64, 67, 71], [45, 60, 64, 67, 72], [41, 57, 60, 64, 69], [43, 59, 62, 65, 69]];
    let i = 0; const go = () => { const c = ch[i++ % 4]; if (!document.hidden) {
      this.tone(N(c[0]), 0, bar * .9, .07 * k, 'triangle', .03); if (jazz) { this.tone(N(c[0] + 7), bar / 2, bar * .45, .055 * k, 'triangle', .03); for (let b = 0; b < 4; b++) { this.hit(6500, b * bar / 4, .06, .035 * k, 'highpass'); if (b % 2) this.hit(6500, b * bar / 4 + bar / 6, .04, .025 * k, 'highpass'); } }
      c.slice(1).forEach((m, j) => { this.tone(N(m), (jazz ? (Math.random() < .4 ? bar / 6 : 0) : j * .09), bar * (jazz ? .7 : 1.1), .022 * k, jazz ? 'sine' : 'triangle', jazz ? .01 : .35); });
      for (let b = 0; b < (jazz ? 5 : 3); b++) if (Math.random() < .55) this.tone(N(c[1 + Math.random() * 4 | 0] + 12), b * bar / (jazz ? 6 : 3), .9, .02 * k, 'sine', .01); }
      this.once(bar, go); }; go();
  }
  club() { const N = m => 440 * 2 ** ((m - 69) / 12), bass = [45, 45, 41, 43], b = .52; let i = 0; const go = () => { const k = bass[(i >> 3) % 4]; if (!document.hidden) { this.tone(120, 0, .2, .26, 'sine', .004, 42); this.onbeat?.(); this.hit(7600, b / 2, .05, .1, 'highpass'); if (i % 2) this.hit(1900, 0, .13, .12); this.tone(N(k), b / 2, b * .42, .1, 'triangle', .01); if (i % 4 === 0) [12, 15, 19].forEach(n => this.tone(N(k + n), 0, b * 3, .016, 'sawtooth', .05)); if (Math.random() < .6) this.tone(N(k + 24 + [0, 3, 7, 10][Math.random() * 4 | 0]), b / 2, .3, .02, 'square', .01); } i++; this.once(b, go); }; go(); }
}
