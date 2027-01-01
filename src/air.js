// 마이크 소리를 12kHz로 줄여 0.12초 단위로 넘긴다. 직접 연결이 안 될 때만 쓴다.
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.k = 12000 / sampleRate; this.acc = 0; this.sum = 0; this.n = 0; this.buf = new Float32Array(1440); this.i = 0; }
  process([input]) {
    const x = input[0]; if (!x) return true;
    for (const v of x) { this.sum += v; this.n++; this.acc += this.k; if (this.acc >= 1) { this.acc -= 1; this.buf[this.i++] = this.sum / this.n; this.sum = this.n = 0; if (this.i === 1440) { this.port.postMessage(this.buf.slice()); this.i = 0; } } }
    return true;
  }
}
registerProcessor('tap', Tap);
