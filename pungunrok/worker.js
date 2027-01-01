"use strict";
(() => {
  // src/engine/types.ts
  var PASS = -1;
  var LEVEL_MS = [500, 1e3, 1800, 2400];
  var loose = (ease, r) => ease > 0.5 || r < ease * 1.9;
  var slip = (ease) => 0.52 * ease ** 1.6;
  var Rng = class {
    s;
    constructor(seed) {
      this.s = seed | 0 || 2654435769;
    }
    next() {
      let x = this.s;
      x ^= x << 13;
      x ^= x >>> 17;
      x ^= x << 5;
      this.s = x;
      return x >>> 0;
    }
    int(n) {
      return this.next() % n;
    }
    float() {
      return this.next() / 4294967296;
    }
  };
  var now = () => performance.now();

  // src/engine/omok.ts
  var N = 15;
  var NN = 225;
  var DX = [1, 0, 1, 1];
  var DY = [0, 1, 1, -1];
  var ONE = 1;
  var TWO = 2;
  var OPEN2 = 3;
  var THREE = 4;
  var OPEN3 = 5;
  var FOUR = 6;
  var DFOUR = 7;
  var OPEN4 = 8;
  var FIVE = 9;
  var OVER = 10;
  var VAL = [0, 2, 8, 30, 32, 130, 150, 420, 1e3, 5e3, 0];
  function classify(line, rule) {
    const run = () => {
      let a2 = 5, b2 = 5;
      while (a2 > 0 && line[a2 - 1] === 1) a2--;
      while (b2 < 10 && line[b2 + 1] === 1) b2++;
      return [a2, b2];
    };
    const [a, b] = run(), len = b - a + 1;
    if (len === 5 || len > 5 && rule === "free") return FIVE;
    if (len > 5) return OVER;
    const fives = () => {
      const r = [];
      for (let i = 1; i < 10; i++) if (line[i] === 0) {
        line[i] = 1;
        const [x, y] = run();
        line[i] = 0;
        if (i >= x && i <= y && (rule === "free" ? y - x + 1 >= 5 : y - x + 1 === 5)) r.push(i);
      }
      return r;
    };
    const f = fives();
    if (f.length >= 2) return f[f.length - 1] - f[0] === 5 && len === 4 ? OPEN4 : DFOUR;
    if (f.length === 1) return FOUR;
    let three = false, open2 = 0;
    for (let i = 1; i < 10; i++) if (line[i] === 0) {
      line[i] = 1;
      const g = fives(), [x, y] = run();
      if (g.length >= 2 && g[g.length - 1] - g[0] === 5 && y - x === 3 && i >= x && i <= y) {
        line[i] = 0;
        return OPEN3;
      }
      if (g.length) three = true;
      else if (!open2) {
        for (let j = 1; j < 10; j++) if (line[j] === 0) {
          line[j] = 1;
          const h = fives(), [p, q] = run();
          if (h.length >= 2 && q - p === 3 && i >= p && i <= q && j >= p && j <= q) open2 = 2;
          else if (h.length && open2 < 1) open2 = 1;
          line[j] = 0;
          if (open2 === 2) break;
        }
      }
      line[i] = 0;
    }
    if (three) return THREE;
    return open2 === 2 ? OPEN2 : open2 === 1 ? TWO : ONE;
  }
  var TABLES = { exact: new Uint8Array(1 << 20), free: new Uint8Array(1 << 20) };
  function lookup(rule, key) {
    const t = TABLES[rule];
    let v = t[key];
    if (v) return v - 1;
    const line = new Array(11).fill(0);
    line[5] = 1;
    for (let i = 0, k = 0; i < 11; i++) if (i !== 5) {
      line[i] = key >> 2 * k & 3;
      k++;
    }
    v = classify(line, rule);
    t[key] = v + 1;
    return v;
  }
  var DIRECT = /* @__PURE__ */ new Map();
  function direct(rule, c) {
    const k = rule + c;
    let t = DIRECT.get(k);
    if (!t) DIRECT.set(k, t = new Uint8Array(1 << 20));
    return t;
  }
  function fill(t, rule, c, key) {
    let m = 0;
    for (let k = 0; k < 10; k++) {
      const s = key >> 2 * k & 3;
      m |= (s === 0 ? 0 : s === c ? 1 : 2) << 2 * k;
    }
    const v = lookup(rule, m);
    t[key] = v + 1;
    return v;
  }
  var NEAR = [];
  var NEAR2 = [];
  var KEY0 = new Int32Array(NN * 4);
  for (let p = 0; p < NN; p++) {
    const x = p % N, y = p / N | 0, l = [], q2 = [];
    for (let d = 0; d < 4; d++) for (let i = -5; i <= 5; i++) {
      if (!i) continue;
      const X = x + DX[d] * i, Y = y + DY[d] * i, k = i < 0 ? i + 5 : i + 4, inb = X >= 0 && Y >= 0 && X < N && Y < N;
      if (!inb) {
        KEY0[p * 4 + d] |= 3 << 2 * k;
        continue;
      }
      const j = -i, kk = j < 0 ? j + 5 : j + 4;
      l.push((Y * N + X) * 4 + d, 2 * kk);
    }
    for (let yy = Math.max(0, y - 2); yy <= Math.min(N - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(N - 1, x + 2); xx++) q2.push(yy * N + xx);
    NEAR.push(Int32Array.from(l));
    NEAR2.push(Int16Array.from(q2));
  }
  var ZA = new Int32Array(NN * 3);
  var ZB = new Int32Array(NN * 3);
  {
    const r = new Rng(77123);
    for (let i = 0; i < NN * 3; i++) {
      ZA[i] = r.next() | 0;
      ZB[i] = r.next() | 0;
    }
  }
  var C_FIVE = 6;
  var C_WIN = 5;
  var C_43 = 4;
  var C_FOUR = 3;
  var C_33 = 2;
  var C_3 = 1;
  var Omok = class {
    constructor(rule) {
      this.rule = rule;
      const w = rule === "exact" ? "exact" : "free";
      this.ruleOf = [w, rule === "free" ? "free" : "exact", w];
      this.t1 = direct(this.ruleOf[1], 1);
      this.t2 = direct(this.ruleOf[2], 2);
      for (let p = 0; p < NN; p++) for (let c = 1; c <= 2; c++) {
        for (let d = 0; d < 4; d++) this.sh[c][p * 4 + d] = this.shape(p, d, c);
        this.sum(p, c, true);
      }
    }
    rule;
    b = new Uint8Array(NN);
    turn = 1;
    n = 0;
    sh = [new Uint8Array(0), new Uint8Array(NN * 4), new Uint8Array(NN * 4)];
    val = [new Int32Array(0), new Int32Array(NN), new Int32Array(NN)];
    cls = [new Uint8Array(0), new Uint8Array(NN), new Uint8Array(NN)];
    cnt = [new Int32Array(0), new Int32Array(8), new Int32Array(8)];
    near = new Uint8Array(NN);
    key = KEY0.slice();
    tot = [0, 0, 0];
    t1;
    t2;
    ha = 0;
    hb = 0;
    ruleOf;
    hist = [];
    shape(p, d, c) {
      const k = this.key[p * 4 + d], t = c === 1 ? this.t1 : this.t2, v = t[k];
      return v ? v - 1 : fill(t, this.ruleOf[c], c, k);
    }
    sum(p, c, init = false) {
      if (!init) this.cnt[c][this.cls[c][p]]--;
      let v = 0, f = 0, t = 0, best = 0, o4 = 0;
      if (!this.b[p]) for (let d = 0; d < 4; d++) {
        const s = this.sh[c][p * 4 + d];
        v += VAL[s];
        if (s === FIVE) best = 1;
        else if (s === OPEN4) o4 = 1;
        if (s === FOUR || s === OPEN4) f++;
        else if (s === DFOUR) f += 2;
        else if (s === OPEN3) t++;
      }
      const k = best ? C_FIVE : o4 || f >= 2 ? C_WIN : f && t ? C_43 : f ? C_FOUR : t >= 2 ? C_33 : t ? C_3 : 0;
      if (k === C_WIN) v += 800;
      else if (k === C_43) v += 500;
      else if (k === C_33) v += 250;
      this.tot[c] += v - this.val[c][p];
      this.val[c][p] = v;
      this.cls[c][p] = k;
      this.cnt[c][k]++;
    }
    /** p 의 돌이 바뀐 만큼만 고친다. delta 는 놓으면 +색, 들어내면 -색 */
    touch(p, delta) {
      this.sum(p, 1);
      this.sum(p, 2);
      const l = NEAR[p], key = this.key, s1 = this.sh[1], s2 = this.sh[2], t1 = this.t1, t2 = this.t2;
      for (let i = 0; i < l.length; i += 2) {
        const e = l[i], k = key[e] += delta * (1 << l[i + 1]), q = e >> 2, empty = !this.b[q];
        let v = t1[k];
        v = v ? v - 1 : fill(t1, this.ruleOf[1], 1, k);
        if (s1[e] !== v) {
          s1[e] = v;
          if (empty) this.sum(q, 1);
        }
        v = t2[k];
        v = v ? v - 1 : fill(t2, this.ruleOf[2], 2, k);
        if (s2[e] !== v) {
          s2[e] = v;
          if (empty) this.sum(q, 2);
        }
      }
      const n2 = NEAR2[p], dn = delta > 0 ? 1 : 255;
      for (let i = 0; i < n2.length; i++) this.near[n2[i]] += dn;
    }
    /** 이 수로 완성되는가 (두기 전에 확인) */
    wins(p, c = this.turn) {
      return this.cls[c][p] === C_FIVE;
    }
    put(p) {
      const c = this.turn;
      this.b[p] = c;
      this.ha ^= ZA[p * 3 + c];
      this.hb ^= ZB[p * 3 + c];
      this.hist.push(p);
      this.n++;
      this.touch(p, c);
      this.turn = 3 - c;
    }
    take() {
      const p = this.hist.pop();
      this.turn = 3 - this.turn;
      const c = this.turn;
      this.b[p] = 0;
      this.ha ^= ZA[p * 3 + c];
      this.hb ^= ZB[p * 3 + c];
      this.n--;
      this.touch(p, -c);
    }
    /** 렌주 금수 판정. 정확한 오목이 먼저다. */
    forbidden(p, depth = 0) {
      if (this.rule !== "renju" || this.b[p]) return null;
      const s = this.sh[1];
      let f = 0;
      const th = [];
      let over = false;
      for (let d = 0; d < 4; d++) {
        const v = s[p * 4 + d];
        if (v === FIVE) return null;
        if (v === OVER) over = true;
        if (v === FOUR || v === OPEN4) f++;
        else if (v === DFOUR) f += 2;
        else if (v === OPEN3) th.push(d);
      }
      if (over) return "장목";
      if (f >= 2) return "사사";
      if (th.length < 2) return null;
      let real = 0;
      const save = this.turn;
      this.turn = 1;
      this.put(p);
      const x = p % N, y = p / N | 0;
      for (const d of th) {
        for (let i = -4; i <= 4; i++) {
          const X = x + DX[d] * i, Y = y + DY[d] * i;
          if (!i || X < 0 || Y < 0 || X >= N || Y >= N) continue;
          const q = Y * N + X;
          if (!this.b[q] && this.sh[1][q * 4 + d] === OPEN4 && this.links(p, q, d) && (depth > 3 || !this.forbidden(q, depth + 1))) {
            real++;
            break;
          }
        }
      }
      this.take();
      this.turn = save;
      return real >= 2 ? "삼삼" : null;
    }
    /** q에 두어 생기는 연속 사에 p가 포함되는가 */
    links(p, q, d) {
      const st = DY[d] * N + DX[d];
      let a = q, b = q;
      const same = (z) => z >= 0 && z < NN && this.b[z] === 1;
      for (let i = 0; i < 4 && same(a - st) && Math.abs((a - st) % N - a % N) <= 1; i++) a -= st;
      for (let i = 0; i < 4 && same(b + st) && Math.abs((b + st) % N - b % N) <= 1; i++) b += st;
      for (let z = a; ; z += st) {
        if (z === p) return true;
        if (z === b) return false;
      }
    }
    legal(p) {
      return p >= 0 && p < NN && !this.b[p] && !(this.turn === 1 && this.forbidden(p));
    }
    /** 승리한 다섯 돌 */
    line(p) {
      const c = this.b[p], x = p % N, y = p / N | 0;
      for (let d = 0; d < 4; d++) {
        const r = [p];
        for (const s of [-1, 1]) for (let i = 1; i < N; i++) {
          const X = x + DX[d] * i * s, Y = y + DY[d] * i * s;
          if (X < 0 || Y < 0 || X >= N || Y >= N || this.b[Y * N + X] !== c) break;
          r.push(Y * N + X);
        }
        if (this.ruleOf[c] === "exact" ? r.length === 5 : r.length >= 5) return r;
      }
      return null;
    }
  };
  var INF = 1e6;
  var WIN = 1e5;
  var Out = class extends Error {
  };
  var KEEP = [6, 10, 16, 24];
  var DEPTH = [2, 4, 6, 12];
  var OmokAI = class {
    g;
    nodes = 0;
    end = 0;
    stop = false;
    ttK = new Int32Array(1 << 18);
    ttV = new Int32Array(1 << 18);
    ttM = new Int16Array(1 << 18);
    ttD = new Int8Array(1 << 18);
    ttF = new Int8Array(1 << 18);
    buf = Array.from({ length: 64 }, () => []);
    width = 10;
    sc = new Float64Array(NN);
    constructor(g) {
      this.g = g;
    }
    tick() {
      if ((++this.nodes & 255) === 0 && now() > this.end) throw new Out();
    }
    /** 강제 상황을 먼저 가려 낸 후보 목록. 긴급 수는 개수 제한을 받지 않는다. */
    gen(ply, width) {
      const g = this.g, c = g.turn, o = 3 - c, out = this.buf[ply];
      out.length = 0;
      const A = g.cnt[c], D = g.cnt[o], ca = g.cls[c], cd = g.cls[o];
      if (A[C_FIVE]) {
        for (let p = 0; p < NN; p++) if (ca[p] === C_FIVE) {
          out.push(p);
          return out;
        }
      }
      if (D[C_FIVE]) {
        for (let p = 0; p < NN; p++) if (cd[p] === C_FIVE && g.legal(p)) out.push(p);
        return out;
      }
      const threat = D[C_WIN] > 0;
      for (let p = 0; p < NN; p++) {
        if (g.b[p] || !g.near[p]) continue;
        if (threat && !(ca[p] >= C_FOUR || cd[p] >= C_FOUR)) continue;
        out.push(p);
      }
      const va = g.val[c], vd = g.val[o];
      const sc = this.sc;
      for (const p of out) sc[p] = va[p] * 1.15 + vd[p];
      const lim = Math.min(out.length, threat ? width + 8 : width) + (c === 1 && g.rule === "renju" ? 12 : 0);
      for (let i = 0; i < lim && i < out.length; i++) {
        let m = i;
        for (let j = i + 1; j < out.length; j++) if (sc[out[j]] > sc[out[m]]) m = j;
        if (m !== i) {
          const t = out[i];
          out[i] = out[m];
          out[m] = t;
        }
      }
      if (out.length > lim) out.length = lim;
      if (c === 1 && g.rule === "renju") {
        let k = 0;
        for (const p of out) if (!g.forbidden(p)) out[k++] = p;
        out.length = k;
      }
      if (out.length > width && !threat) out.length = width;
      else if (out.length > width + 8) out.length = width + 8;
      return out;
    }
    evaluate() {
      const g = this.g, c = g.turn, o = 3 - c;
      const A = g.cnt[c], D = g.cnt[o];
      if (A[C_WIN]) return 6e3;
      const a = g.tot[c], d = g.tot[o];
      if (D[C_WIN]) return a * 0.6 - d * 0.6 - (A[C_FOUR] || A[C_43] ? 250 : 650);
      return a * 1.25 - d + (A[C_43] ? 1500 : 0) + (A[C_33] && !D[C_FOUR] ? 500 : 0) - (D[C_43] ? 300 : 0);
    }
    search(depth, alpha, beta, ply) {
      this.tick();
      const g = this.g, c = g.turn, o = 3 - c;
      if (g.cnt[c][C_FIVE]) return WIN - ply;
      if (g.n >= NN) return 0;
      const forced = g.cnt[o][C_FIVE] > 0;
      if (!forced && g.cnt[c][C_WIN]) {
        if (c === 2 || g.rule !== "renju") return WIN - ply - 2;
      }
      if (depth <= 0 && !(forced && ply < 30)) return this.evaluate();
      const h = (g.ha ^ c) & 262143;
      let tm = -1;
      if (this.ttK[h] === g.hb) {
        tm = this.ttM[h];
        if (this.ttD[h] >= depth) {
          const v = this.ttV[h], f = this.ttF[h];
          if (f === 0 || f === 1 && v >= beta || f === 2 && v <= alpha) return v;
        }
      }
      const list = this.gen(ply, Math.max(5, this.width - ply));
      if (!list.length) return forced ? -(WIN - ply - 1) : this.evaluate();
      if (tm >= 0) {
        const i = list.indexOf(tm);
        if (i > 0) {
          list.splice(i, 1);
          list.unshift(tm);
        }
      }
      let best = -INF, bm = list[0];
      const a0 = alpha;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        g.put(p);
        let v;
        try {
          const d = forced ? depth : depth - 1;
          v = i === 0 ? -this.search(d, -beta, -alpha, ply + 1) : -this.search(d, -alpha - 1, -alpha, ply + 1);
          if (i && v > alpha && v < beta) v = -this.search(d, -beta, -alpha, ply + 1);
        } finally {
          g.take();
        }
        if (v > best) {
          best = v;
          bm = p;
        }
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      this.ttK[h] = g.hb;
      this.ttV[h] = best;
      this.ttM[h] = bm;
      this.ttD[h] = depth;
      this.ttF[h] = best >= beta ? 1 : best <= a0 ? 2 : 0;
      return best;
    }
    /** 연속 사 공격. 첫 수 또는 -1 */
    vcf(depth) {
      const g = this.g, c = g.turn, o = 3 - c;
      this.tick();
      if (g.cnt[c][C_FIVE]) {
        for (let p = 0; p < NN; p++) if (g.cls[c][p] === C_FIVE) return p;
      }
      if (depth <= 0) return -1;
      const must = g.cnt[o][C_FIVE] > 0;
      const l = [];
      for (let p = 0; p < NN; p++) if (g.cls[c][p] >= C_FOUR && !g.b[p] && (!must || g.cls[o][p] === C_FIVE) && g.legal(p)) l.push(p);
      l.sort((a, b) => g.val[c][b] - g.val[c][a]);
      for (const p of l) {
        g.put(p);
        let ok = false;
        try {
          if (g.cnt[o][C_FIVE] === 0) {
            const bl = [];
            for (let q = 0; q < NN; q++) if (g.cls[c][q] === C_FIVE && !g.b[q]) bl.push(q);
            if (bl.length >= 2) ok = true;
            else if (bl.length === 1) {
              if (!g.legal(bl[0])) ok = true;
              else {
                g.put(bl[0]);
                try {
                  ok = this.vcf(depth - 1) >= 0;
                } finally {
                  g.take();
                }
              }
            }
          }
        } finally {
          g.take();
        }
        if (ok) return p;
      }
      return -1;
    }
    /** 사와 열린 삼을 섞은 강제 위협 연쇄 */
    vct(depth) {
      const g = this.g, c = g.turn, o = 3 - c;
      this.tick();
      if (g.cnt[c][C_FIVE]) return this.vcf(1);
      if (g.cnt[o][C_FIVE] === 0 && g.cnt[c][C_WIN]) {
        for (let p = 0; p < NN; p++) if (g.cls[c][p] === C_WIN && g.legal(p)) return p;
      }
      if (depth <= 0) return -1;
      const must = g.cnt[o][C_FIVE] > 0, oppWin = g.cnt[o][C_WIN] > 0;
      const l = [];
      for (let p = 0; p < NN; p++) {
        if (g.b[p] || g.cls[c][p] === 0) continue;
        if (must ? g.cls[o][p] !== C_FIVE || g.cls[c][p] === 0 : oppWin && g.cls[c][p] < C_FOUR && g.cls[c][p] !== C_43) continue;
        if (g.legal(p)) l.push(p);
      }
      l.sort((a, b) => g.val[c][b] - g.val[c][a]);
      if (l.length > 10) l.length = 10;
      for (const p of l) {
        g.put(p);
        let ok = true;
        try {
          if (g.cnt[o][C_FIVE]) ok = false;
          else {
            const five = g.cnt[c][C_FIVE] > 0;
            const rep = [];
            for (let q = 0; q < NN; q++) if (!g.b[q] && (five ? g.cls[c][q] === C_FIVE : g.cls[c][q] >= C_FOUR || g.cls[o][q] >= C_FOUR) && g.legal(q)) rep.push(q);
            if (!five && !g.cnt[c][C_WIN]) ok = false;
            for (const q of rep) {
              if (!ok) break;
              g.put(q);
              try {
                if (this.vct(depth - 1) < 0) ok = false;
              } finally {
                g.take();
              }
            }
          }
        } finally {
          g.take();
        }
        if (ok) return p;
      }
      return -1;
    }
    reason(p) {
      const g = this.g, c = g.turn, o = 3 - c, a = g.cls[c][p], d = g.cls[o][p];
      if (a === C_FIVE) return "다섯 개를 완성해 바로 이깁니다.";
      if (d === C_FIVE) return "상대의 오목을 막는 유일한 자리입니다.";
      if (a === C_WIN) return "양쪽이 열린 사를 만듭니다.";
      if (a === C_43) return "사와 열린 삼을 함께 만드는 복합 공격입니다.";
      if (d === C_WIN) return "상대의 열린 사를 미리 막습니다.";
      if (d === C_43 || d === C_33) return "상대의 복합 공격 자리를 먼저 차지합니다.";
      if (a === C_33) return "두 방향의 열린 삼으로 압박합니다.";
      if (a === C_FOUR) return "사를 만들어 상대 응수를 강제합니다.";
      if (a === C_3) return "열린 삼으로 주도권을 잡습니다.";
      if (d === C_3) return "상대의 열린 삼이 자라기 전에 견제합니다.";
      return g.val[c][p] >= g.val[o][p] ? "내 돌의 연결과 확장이 가장 좋습니다." : "상대 돌의 연결을 끊는 급소입니다.";
    }
    /** 쉬운 상대: 눈앞의 위협만 보고, 두 방향이 겹치는 공격은 자주 놓친다 */
    easy(ease, rng) {
      const g = this.g, c = g.turn, o = 3 - c;
      let best = -1, bv = -INF;
      const shape = (p, k) => {
        let v = 0, open4 = false;
        for (let d = 0; d < 4; d++) {
          const s = g.sh[k][p * 4 + d];
          v += VAL[s];
          if (s === OPEN4) open4 = true;
        }
        return { v, open4 };
      };
      const oops = rng.float() < slip(ease);
      if (oops) {
        const l = [];
        for (let p = 0; p < NN; p++) if (!g.b[p] && g.legal(p) && g.cls[c][p] < C_FOUR && g.cls[o][p] < C_FOUR) {
          let t = 0;
          for (const d of [-16, -15, -14, -1, 1, 14, 15, 16]) {
            const q = p + d;
            if (q >= 0 && q < NN && g.b[q] && Math.abs(q % N - p % N) < 2) t++;
          }
          if (t) l.push(p);
        }
        if (l.length) return l[rng.int(l.length)];
      }
      let guard = false;
      for (let p = 0; p < NN; p++) if (!g.b[p] && g.near[p] && shape(p, o).open4) guard = true;
      let mine = -1;
      for (let p = 0; p < NN; p++) if (!g.b[p] && g.near[p] && shape(p, c).open4 && g.legal(p)) mine = p;
      if (guard && rng.float() < (ease - 0.3) * 0.62) guard = false;
      if (mine >= 0 && rng.float() > ease * 0.6) return mine;
      const miss = rng.float() < ease * 0.9;
      for (let p = 0; p < NN; p++) {
        if (g.b[p] || !g.near[p] || !g.legal(p)) continue;
        const a = shape(p, c), d = shape(p, o);
        if (guard && !(g.cls[o][p] >= C_FOUR && (d.open4 || [0, 1, 2, 3].some((q) => g.sh[o][p * 4 + q] === FOUR)))) continue;
        let v = Math.min(a.v, 260) * (1.1 - ease * 0.6) + (d.open4 ? guard ? 600 : 60 : Math.min(d.v, 260)) * (1 - ease * 0.35);
        if (!miss) v += g.val[c][p] - a.v + (g.val[o][p] - d.v);
        v *= 1 + (rng.float() - 0.5) * ease * 1.1;
        if (v > bv) {
          bv = v;
          best = p;
        }
      }
      return best;
    }
    think(o) {
      const t0 = now(), g = this.g, c = g.turn, rng = new Rng(o.seed + g.n * 7919), L = o.level;
      this.end = t0 + o.ms * (L >= 2 ? 0.92 : 1);
      this.nodes = 0;
      this.width = KEEP[L];
      const done = (move, value, cands, depth) => ({ move, value: Math.max(-1, Math.min(1, value)), cands, depth, nodes: this.nodes, ms: now() - t0 });
      const one = (p, v, d = 1) => done(p, v, [{ move: p, score: v, reason: this.reason(p) }], d);
      if (g.n === 0) return done(112, 0, [{ move: 112, score: 0, reason: "중앙은 네 방향으로 뻗을 수 있는 첫 자리입니다." }], 0);
      if (g.n === 1) {
        const p = g.hist[0], x = p % N, y = p / N | 0, sx = x > 7 ? -1 : 1, sy = y > 7 ? -1 : 1;
        const opt = [[sx, sy], [0, sy], [sx, 0]].map(([a, b]) => (y + b) * N + x + a);
        const m = opt[o.exact ? 0 : rng.int(3)];
        return done(m, 0, opt.map((q) => ({ move: q, score: 0, reason: "첫 돌에 붙여 중앙 세력을 나눕니다." })), 0);
      }
      const base = this.gen(0, KEEP[L]).slice();
      if (!base.length) {
        for (let p = 0; p < NN; p++) if (g.legal(p)) return one(p, -1);
        return done(-1, -1, [], 0);
      }
      const ez = o.exact ? 0 : o.ease ?? 0;
      if (ez > 0.3 && g.cnt[c][C_FIVE] + g.cnt[3 - c][C_FIVE] > 0 && rng.float() < slip(ez) * 0.6) {
        const p = this.easy(1, rng);
        if (p >= 0) return one(p, 0);
      }
      if (base.length === 1) return one(base[0], g.cls[c][base[0]] === C_FIVE ? 1 : 0);
      const ease = o.exact ? 0 : o.ease ?? 0;
      if (ease && loose(ease, rng.float())) {
        const p = this.easy(ease, rng);
        if (p >= 0) return one(p, Math.tanh((g.tot[c] - g.tot[3 - c]) / 900));
      }
      let scored = base.map((p) => [p, g.val[c][p] * 1.15 + g.val[3 - c][p] - 1e4]);
      o.best?.(base[0], 0);
      let reached = 0;
      const guard = (f, share) => {
        const e = this.end;
        this.end = Math.min(e, now() + o.ms * share);
        const n = g.n;
        try {
          f();
        } catch (x) {
          if (!(x instanceof Out)) throw x;
          while (g.n > n) g.take();
        }
        this.end = e;
      };
      let k = -1;
      if (g.cnt[3 - c][C_FIVE] === 0) {
        if (L >= 2) guard(() => {
          k = this.vcf(L === 3 ? 16 : 8);
        }, 0.15);
        if (k >= 0) return one(k, 1, 8);
        if (L === 3) guard(() => {
          for (let d = 2; d <= 8 && k < 0; d += 2) k = this.vct(d);
        }, 0.25);
        if (k >= 0) return one(k, 0.98, 8);
      }
      for (let d = 1; d <= DEPTH[L]; d++) {
        const cur = [];
        let alpha = -INF;
        const n = g.n;
        const slack = o.exact || L < 2 ? 60 : 0;
        try {
          for (const [p] of scored) {
            g.put(p);
            const v = -this.search(d - 1, -INF, -(alpha - slack - 1), 1);
            g.take();
            cur.push([p, v]);
            if (v > alpha) alpha = v;
          }
        } catch (x) {
          if (!(x instanceof Out)) throw x;
          while (g.n > n) g.take();
          break;
        }
        cur.sort((a, b) => b[1] - a[1]);
        scored = cur;
        reached = d;
        o.best?.(cur[0][0], Math.tanh(cur[0][1] / 900));
        if (Math.abs(scored[0][1]) > WIN - 100) break;
      }
      if (L >= 2 && reached && scored[0][1] < WIN - 100) {
        this.end = Math.max(this.end, now() + o.ms * 0.08);
        for (let i = 0; i < Math.min(6, scored.length); i++) {
          let bad = false;
          g.put(scored[i][0]);
          guard(() => {
            bad = this.vcf(L === 3 ? 14 : 7) >= 0;
          }, 0.04);
          g.take();
          if (!bad) {
            if (i) scored.unshift(scored.splice(i, 1)[0]);
            break;
          }
        }
      }
      const top = scored[0][1];
      let pick = scored[0][0];
      if (!o.exact && L < 2 && Math.abs(top) < 5e3) {
        const pool2 = scored.filter((s) => top - s[1] <= (L === 0 ? 60 + ease * 300 : 25)).slice(0, L === 0 ? 3 : 2);
        pick = pool2[rng.int(pool2.length)][0];
      } else if (o.style === "complex" && Math.abs(top) < 5e3) {
        const pool2 = scored.filter((s) => top - s[1] <= 2);
        pool2.sort((a, b) => g.val[c][b[0]] - g.val[c][a[0]]);
        pick = pool2[0][0];
      }
      const nv = (v) => v > 5e3 ? 1 : v < -5e3 ? -1 : Math.tanh(v / 900);
      return done(pick, nv(top), scored.slice(0, 3).map(([move, s]) => ({ move, score: nv(s), reason: this.reason(move) })), reached);
    }
  };

  // src/engine/janggi.ts
  var KING = 1;
  var CHA = 2;
  var PO = 3;
  var MA = 4;
  var SANG = 5;
  var SA = 6;
  var JOL = 7;
  var PNAME = ["", "궁", "차", "포", "마", "상", "사", "졸"];
  var POINTS = [0, 0, 13, 7, 5, 3, 3, 2];
  var FORM = [[4, 5, 4, 5], [4, 5, 5, 4], [5, 4, 4, 5], [5, 4, 5, 4]];
  var S = 90;
  var from = (m) => m / S | 0;
  var to = (m) => m % S;
  var on = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
  var inPal = (r, c) => c >= 3 && c <= 5 && (r <= 2 || r >= 7);
  var RAY = [];
  var MAJ = [];
  var SAJ = [];
  var MAR = [];
  var SAR = [];
  var PAL = [];
  var DIAG = [];
  var JOLM = [[], [], []];
  var JOLR = [[], [], []];
  var DIR = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let s = 0; s < S; s++) {
    const r = s / 9 | 0, c = s % 9;
    RAY[s] = DIR.map(([a, b]) => {
      const l = [];
      for (let i = 1; on(r + a * i, c + b * i); i++) l.push((r + a * i) * 9 + c + b * i);
      return l;
    });
    MAJ[s] = [];
    SAJ[s] = [];
    MAR[s] ??= [];
    SAR[s] ??= [];
    PAL[s] = [];
    DIAG[s] = [];
    const pr = r <= 2 ? r : r - 7, cen = inPal(r, c) && pr === 1 && c === 4, cor = inPal(r, c) && pr !== 1 && c !== 4;
    if (inPal(r, c)) {
      for (const [a, b] of DIR) if (on(r + a, c + b) && inPal(r + a, c + b) && Math.abs(a) < 2 && r <= 2 === r + a <= 2) PAL[s].push((r + a) * 9 + c + b);
      for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const R = r + a, C = c + b;
        if ((cen || cor) && on(R, C) && inPal(R, C) && r <= 2 === R <= 2) {
          PAL[s].push(R * 9 + C);
          const l = [R * 9 + C];
          if (cor) l.push((R + a) * 9 + C + b);
          DIAG[s].push(l);
        }
      }
    }
    for (const side of [1, 2]) {
      const f = side === 1 ? -1 : 1, l = [];
      if (on(r + f, c)) l.push((r + f) * 9 + c);
      if (c > 0) l.push(s - 1);
      if (c < 8) l.push(s + 1);
      const enemy = side === 1 ? r <= 2 : r >= 7;
      if (enemy && (cen || cor)) {
        for (const b of [-1, 1]) if (on(r + f, c + b) && inPal(r + f, c + b) && r + f <= 2 === r <= 2) l.push((r + f) * 9 + c + b);
      }
      JOLM[side][s] = l;
    }
  }
  for (let s = 0; s < S; s++) {
    const r = s / 9 | 0, c = s % 9;
    for (const [a, b] of DIR) for (const k of [-1, 1]) {
      const da = a || k, db = b || k, leg = (r + a) * 9 + c + b;
      if (!on(r + a, c + b)) continue;
      const r1 = r + a + da, c1 = c + b + db;
      if (on(r1, c1)) {
        const t = r1 * 9 + c1;
        MAJ[s].push([t, leg]);
        MAR[t].push([s, leg]);
      }
      const r2 = r1 + da, c2 = c1 + db;
      if (on(r2, c2)) {
        const t = r2 * 9 + c2, m2 = r1 * 9 + c1;
        SAJ[s].push([t, leg, m2]);
        SAR[t].push([s, leg, m2]);
      }
    }
    for (const side of [1, 2]) JOLR[side][s] = [];
  }
  for (const side of [1, 2]) for (let s = 0; s < S; s++) for (const t of JOLM[side][s]) JOLR[side][t].push(s);
  var ZA2 = new Int32Array(S * 24);
  var ZB2 = new Int32Array(S * 24);
  {
    const r = new Rng(918273);
    for (let i = 0; i < S * 24; i++) {
      ZA2[i] = r.next() | 0;
      ZB2[i] = r.next() | 0;
    }
  }
  var MV = [0, 0, 1300, 700, 500, 300, 300, 200];
  var PST = Array.from({ length: 8 }, () => new Int16Array(S));
  for (let s = 0; s < S; s++) {
    const r = s / 9 | 0, c = s % 9, cen = 4 - Math.abs(c - 4);
    PST[JOL][s] = (r >= 7 ? 0 : (6 - r) * 5) + cen * 4 - (r === 0 ? 40 : 0);
    PST[MA][s] = (r === 9 ? -22 : 0) + cen * 4 + (r <= 6 ? 10 : 0) + (r <= 4 ? 8 : 0) - (c === 0 || c === 8 ? 10 : 0);
    PST[SANG][s] = (r === 9 ? -12 : 0) + cen * 3 + (r >= 5 && r <= 7 ? 6 : 0);
    PST[CHA][s] = (r <= 3 ? 14 : 0) + (r === 9 ? -6 : 0) + cen;
    PST[PO][s] = (c === 4 ? 14 : 0) + (r >= 7 ? 8 : 0);
    PST[KING][s] = r === 9 && c === 4 ? 24 : r === 9 ? 18 : r === 8 && c === 4 ? 0 : 6;
    PST[SA][s] = (r === 8 && c === 4 ? 12 : 0) + (r === 9 ? 6 : 4);
  }
  var Janggi = class _Janggi {
    b = new Uint8Array(S);
    turn = 1;
    king = [0, 85, 4];
    ha = 0;
    hb = 0;
    score = 0;
    // 초 - 한
    passes = 0;
    ply = 0;
    seen = [];
    // 반복 판정용
    moves = [];
    st = [];
    constructor(cho = 0, han = 0) {
      const back = (row, side, form) => {
        const cols = side === 1 ? [1, 2, 6, 7] : [7, 6, 2, 1];
        const set = (r, c, t) => this.set(r * 9 + c, side * 8 + t);
        set(row, 0, CHA);
        set(row, 8, CHA);
        set(row, 3, SA);
        set(row, 5, SA);
        FORM[form].forEach((t, i) => set(row, cols[i], t));
        const d = side === 1 ? -1 : 1;
        set(row + d, 4, KING);
        set(row + 2 * d, 1, PO);
        set(row + 2 * d, 7, PO);
        for (let c = 0; c < 9; c += 2) set(row + 3 * d, c, JOL);
      };
      back(9, 1, cho);
      back(0, 2, han);
      this.king = [0, 76, 13];
      this.seen.push(this.key());
    }
    static at(t, side, s) {
      const q = side === 1 ? s : 89 - s;
      return MV[t] + PST[t][q];
    }
    set(s, p) {
      const o = this.b[s];
      if (o) {
        this.ha ^= ZA2[s * 24 + o];
        this.hb ^= ZB2[s * 24 + o];
        const v = _Janggi.at(o & 7, o >> 3, s);
        this.score -= o >> 3 === 1 ? v : -v;
      }
      this.b[s] = p;
      if (p) {
        this.ha ^= ZA2[s * 24 + p];
        this.hb ^= ZB2[s * 24 + p];
        const v = _Janggi.at(p & 7, p >> 3, s);
        this.score += p >> 3 === 1 ? v : -v;
        if ((p & 7) === KING) this.king[p >> 3] = s;
      }
    }
    key() {
      return this.turn + ":" + this.ha + ":" + this.hb;
    }
    make(m) {
      if (m === PASS) {
        this.st.push(0, 0, this.passes);
        this.passes++;
      } else {
        const f = from(m), t = to(m);
        this.st.push(this.b[t], this.b[f], this.passes);
        const p = this.b[f];
        this.set(f, 0);
        this.set(t, p);
        this.passes = 0;
      }
      this.turn = 3 - this.turn;
      this.ply++;
      this.moves.push(m);
    }
    unmake() {
      const m = this.moves.pop();
      this.turn = 3 - this.turn;
      this.ply--;
      this.passes = this.st.pop();
      const p = this.st.pop(), cap = this.st.pop();
      if (m !== PASS) {
        this.set(to(m), cap);
        this.set(from(m), p);
      }
    }
    /** 실제 착수: 반복 이력까지 기록 */
    play(m) {
      this.make(m);
      this.seen.push(this.key());
    }
    repeats() {
      const k = this.key();
      let n = 0;
      for (const s of this.seen) if (s === k) n++;
      return n;
    }
    attacked(s, by) {
      const b = this.b, o = by * 8;
      for (const ray of RAY[s]) {
        let i = 0;
        while (i < ray.length && !b[ray[i]]) i++;
        if (i >= ray.length) continue;
        const p = b[ray[i]];
        if (p === o + CHA) return true;
        if ((p & 7) === PO) continue;
        for (i++; i < ray.length; i++) {
          const q = b[ray[i]];
          if (q) {
            if (q === o + PO && (b[s] & 7) !== PO) return true;
            break;
          }
        }
      }
      for (const l of DIAG[s]) {
        const p = b[l[0]];
        if (p === o + CHA) return true;
        if (l.length > 1) {
          if (!p) {
            if (b[l[1]] === o + CHA) return true;
          } else if ((p & 7) !== PO && b[l[1]] === o + PO && (b[s] & 7) !== PO) return true;
        }
      }
      for (const [h, leg] of MAR[s]) if (b[h] === o + MA && !b[leg]) return true;
      for (const [h, a, c] of SAR[s]) if (b[h] === o + SANG && !b[a] && !b[c]) return true;
      for (const h of JOLR[by][s]) if (b[h] === o + JOL) return true;
      for (const h of PAL[s]) {
        const p = b[h];
        if (p === o + SA || p === o + KING) return true;
      }
      return false;
    }
    inCheck(side = this.turn) {
      return this.attacked(this.king[side], 3 - side);
    }
    /** 두 궁이 한 줄에서 막힘없이 마주 보는가 */
    facing() {
      const a = this.king[2], c = this.king[1];
      if (a % 9 !== c % 9) return false;
      for (let s = a + 9; s < c; s += 9) if (this.b[s]) return false;
      return true;
    }
    pseudo(out, caps = false) {
      const b = this.b, side = this.turn;
      out.length = 0;
      for (let s = 0; s < S; s++) {
        const p = b[s];
        if (!p || p >> 3 !== side) continue;
        const add = (t) => {
          const q = b[t];
          if (q ? q >> 3 !== side : !caps) out.push(s * S + t);
        };
        switch (p & 7) {
          case KING:
          case SA:
            for (const t of PAL[s]) add(t);
            break;
          case JOL:
            for (const t of JOLM[side][s]) add(t);
            break;
          case MA:
            for (const e of MAJ[s]) if (!b[e[1]]) add(e[0]);
            break;
          case SANG:
            for (const e of SAJ[s]) if (!b[e[1]] && !b[e[2]]) add(e[0]);
            break;
          case CHA:
            for (const ray of RAY[s]) for (const t of ray) {
              add(t);
              if (b[t]) break;
            }
            for (const l of DIAG[s]) for (const t of l) {
              add(t);
              if (b[t]) break;
            }
            break;
          case PO: {
            for (const ray of RAY[s]) {
              let i = 0;
              while (i < ray.length && !b[ray[i]]) i++;
              if (i >= ray.length || (b[ray[i]] & 7) === PO) continue;
              for (i++; i < ray.length; i++) {
                const q = b[ray[i]];
                if (!q) add(ray[i]);
                else {
                  if ((q & 7) !== PO) add(ray[i]);
                  break;
                }
              }
            }
            for (const l of DIAG[s]) if (l.length > 1 && b[l[0]] && (b[l[0]] & 7) !== PO && (b[l[1]] & 7) !== PO) add(l[1]);
          }
        }
      }
    }
    legalMoves() {
      const l = [];
      this.pseudo(l);
      const me = this.turn;
      return l.filter((m) => {
        this.make(m);
        const ok = !this.attacked(this.king[me], 3 - me);
        this.unmake();
        return ok;
      });
    }
    legal(m) {
      return m === PASS ? !this.inCheck() : this.legalMoves().includes(m);
    }
    points(side) {
      let v = side === 2 ? 1.5 : 0;
      for (const p of this.b) if (p && p >> 3 === side) v += POINTS[p & 7];
      return v;
    }
    mobility(side) {
      let n = 0;
      const b = this.b;
      for (let s = 0; s < S; s++) if (b[s] === side * 8 + CHA) for (const ray of RAY[s]) for (const t of ray) {
        if (b[t]) {
          if (b[t] >> 3 !== side) n++;
          break;
        }
        n++;
      }
      return n;
    }
  };
  var INF2 = 1e6;
  var MATE = 1e5;
  var Out2 = class extends Error {
  };
  var DEPTH2 = [2, 4, 6, 10];
  var KEEP2 = [3, 2, 1, 1];
  var GAP = [28, 14, 0, 0];
  var JanggiAI = class {
    constructor(g) {
      this.g = g;
      for (const k of g.seen) this.past.set(k, (this.past.get(k) ?? 0) + 1);
    }
    g;
    nodes = 0;
    end = 0;
    buf = Array.from({ length: 80 }, () => []);
    sc = Array.from({ length: 80 }, () => []);
    hist = new Int32Array(S * S);
    killer = new Int32Array(160);
    ttK = new Int32Array(1 << 19);
    ttV = new Int32Array(1 << 19);
    ttM = new Int32Array(1 << 19);
    ttD = new Int8Array(1 << 19);
    ttF = new Int8Array(1 << 19);
    path = [];
    past = /* @__PURE__ */ new Map();
    tick() {
      if ((++this.nodes & 511) === 0 && now() > this.end) throw new Out2();
    }
    evaluate() {
      const g = this.g, b = g.b;
      let v = g.score;
      v += (g.mobility(1) - g.mobility(2)) * 4;
      for (const side of [1, 2]) {
        let d = 0, atk = 0;
        const k = g.king[side];
        for (const t of PAL[k]) {
          const p = b[t];
          if (p && p >> 3 === side) d++;
        }
        const r0 = side === 1 ? 5 : 0;
        for (let r = r0; r < r0 + 5; r++) for (let c = 2; c <= 6; c++) {
          const p = b[r * 9 + c];
          if (p && p >> 3 !== side) atk += (p & 7) === CHA ? 3 : 1;
        }
        const s = d * 7 - atk * 7;
        v += side === 1 ? s : -s;
      }
      return g.turn === 1 ? v + 10 : -v + 10;
    }
    order(l, ply, tm) {
      const b = this.g.b, sc = this.sc[ply];
      sc.length = l.length;
      for (let i = 0; i < l.length; i++) {
        const m = l[i], cap = b[to(m)];
        sc[i] = m === tm ? 1e9 : cap ? 1e7 + MV[cap & 7] * 16 - MV[b[from(m)] & 7] + ((cap & 7) === KING ? 1e8 : 0) : m === this.killer[ply * 2] ? 9e6 : m === this.killer[ply * 2 + 1] ? 8e6 : this.hist[m];
      }
    }
    pickNext(l, ply, i) {
      const sc = this.sc[ply];
      let b = i;
      for (let j = i + 1; j < l.length; j++) if (sc[j] > sc[b]) b = j;
      if (b !== i) {
        const m = l[b], s = sc[b];
        l[b] = l[i];
        sc[b] = sc[i];
        l[i] = m;
        sc[i] = s;
      }
      return l[i];
    }
    quiesce(alpha, beta, ply, q) {
      this.tick();
      const g = this.g, me = g.turn, chk = g.attacked(g.king[me], 3 - me);
      let best = -INF2;
      if (!chk || q > 5) {
        best = this.evaluate();
        if (best >= beta || q > 9 || ply > 70) return best;
        if (best > alpha) alpha = best;
      }
      const l = this.buf[ply];
      g.pseudo(l, !chk || q > 5);
      this.order(l, ply, 0);
      for (let i = 0; i < l.length; i++) {
        const m = this.pickNext(l, ply, i), cap = g.b[to(m)];
        if (!chk && best + MV[cap & 7] + 120 < alpha && (cap & 7) !== KING) continue;
        g.make(m);
        if (g.attacked(g.king[me], 3 - me)) {
          g.unmake();
          continue;
        }
        let v;
        try {
          v = -this.quiesce(-beta, -alpha, ply + 1, q + 1);
        } finally {
          g.unmake();
        }
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best === -INF2 ? -(MATE - ply) : best;
    }
    search(depth, alpha, beta, ply, nul) {
      this.tick();
      const g = this.g, me = g.turn, chk = g.attacked(g.king[me], 3 - me);
      if (chk && ply < 24) depth++;
      if (depth <= 0) return this.quiesce(alpha, beta, ply, 0);
      const k = g.key();
      if (this.path.includes(k) || (this.past.get(k) ?? 0) >= 2) return 0;
      let best = -INF2;
      if (g.facing() && nul) {
        best = 0;
        if (best >= beta) return best;
        if (best > alpha) alpha = best;
      }
      const h = (g.ha ^ me * 7989) & 524287;
      let tm = 0;
      if (this.ttK[h] === g.hb) {
        tm = this.ttM[h];
        if (this.ttD[h] >= depth) {
          const v = this.ttV[h], f = this.ttF[h];
          if (Math.abs(v) < MATE - 200 && (f === 0 || f === 1 && v >= beta || f === 2 && v <= alpha)) return v;
        }
      }
      const pv = beta - alpha > 1, st = chk || pv || depth > 3 ? 0 : this.evaluate();
      if (!chk && !pv && depth <= 3 && Math.abs(beta) < MATE - 200) {
        if (st - 140 * depth >= beta) return st;
        if (depth === 1 && st + 320 < alpha) return this.quiesce(alpha, beta, ply, 0);
      }
      if (!chk && nul && depth >= 3 && beta < MATE - 200) {
        g.make(PASS);
        let v;
        try {
          v = -this.search(depth - 3, -beta, -beta + 1, ply + 1, false);
        } finally {
          g.unmake();
        }
        if (v >= beta) return v;
      }
      const l = this.buf[ply];
      g.pseudo(l);
      this.order(l, ply, tm);
      const a0 = alpha;
      let bm = 0, n = 0;
      this.path.push(k);
      try {
        for (let i = 0; i < l.length; i++) {
          const m = this.pickNext(l, ply, i), cap = g.b[to(m)];
          g.make(m);
          if (g.attacked(g.king[me], 3 - me)) {
            g.unmake();
            continue;
          }
          n++;
          let v;
          try {
            if (n === 1) v = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
            else {
              const red = depth >= 3 && n > 5 && !cap && !chk ? n > 24 && depth >= 5 ? 3 : n > 12 ? 2 : 1 : 0;
              v = -this.search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
              if (v > alpha && red) v = -this.search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
              if (v > alpha && v < beta) v = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
            }
          } finally {
            g.unmake();
          }
          if (v > best) {
            best = v;
            bm = m;
          }
          if (v > alpha) alpha = v;
          if (alpha >= beta) {
            if (!cap) {
              if (this.killer[ply * 2] !== m) {
                this.killer[ply * 2 + 1] = this.killer[ply * 2];
                this.killer[ply * 2] = m;
              }
              this.hist[m] += depth * depth;
            }
            break;
          }
        }
      } finally {
        this.path.pop();
      }
      if (!n) return chk ? -(MATE - ply) : this.evaluate();
      this.ttK[h] = g.hb;
      this.ttV[h] = best;
      this.ttM[h] = bm;
      this.ttD[h] = depth;
      this.ttF[h] = best >= beta ? 1 : best <= a0 ? 2 : 0;
      return best;
    }
    reason(m, v) {
      const g = this.g, me = g.turn;
      if (m === PASS) return "움직이면 손해라 한 수 쉽니다.";
      const was = g.inCheck(), p = g.b[from(m)] & 7, cap = g.b[to(m)] & 7, threatened = g.attacked(from(m), 3 - me);
      g.make(m);
      const chk = g.inCheck(), mate = chk && !g.legalMoves().length;
      g.unmake();
      const nm = (t, sd = me) => t === JOL ? sd === 1 ? "졸" : "병" : PNAME[t];
      const eul = (w) => w + ("차포마사".includes(w) ? "를" : "을");
      if (mate) return "외통입니다. 더 피할 곳이 없습니다.";
      if (was) return cap ? "장군을 건 기물을 잡거나 막아 궁을 지킵니다." : "장군을 벗어나는 가장 안전한 수입니다.";
      if (v > MATE - 200) return "외통으로 이어지는 수순입니다.";
      if (cap) return `상대 ${eul(nm(cap, 3 - me))} 잡는 교환이 이득입니다.`;
      if (chk) return "장군을 불러 상대 응수를 강제합니다.";
      if (threatened && p !== JOL) return `공격받는 ${eul(nm(p))} 안전하게 옮깁니다.`;
      if (g.ply < 16 && (p === MA || p === SANG)) return `${eul(nm(p))} 전개해 다음 공격을 준비합니다.`;
      if (g.ply < 16 && p === JOL) return "길을 열어 차의 활동 범위를 넓힙니다.";
      if (p === SA || p === KING) return "궁성의 수비 모양을 단단히 합니다.";
      if (p === CHA) return "차를 활동하기 좋은 줄로 옮깁니다.";
      return `${nm(p)}의 위치를 개선해 다음 위협을 만듭니다.`;
    }
    /** 쉬운 상대: 한 수 앞만 본다. 큰 기물을 잡히는 자리로 옮기지는 않지만, 공격받는 기물이나 공짜 기물을 놓칠 때가 있다 */
    easy(ease, rng, moves) {
      const g = this.g, me = g.turn, op = 3 - me, oops = rng.float() < slip(ease), see = oops ? 0 : 1 - ease * 0.72, sgn = me === 1 ? 1 : -1, last = g.moves.length ? g.moves[g.moves.length - 1] : PASS, lastTo = last === PASS ? -1 : to(last);
      const noticed = /* @__PURE__ */ new Map();
      for (let s = 0; s < S; s++) {
        const p = g.b[s];
        if (p && p >> 3 === me && (p & 7) !== KING && g.attacked(s, op)) noticed.set(s, rng.float() < ((p & 7) === CHA && !oops ? Math.max(see, 0.7) : see));
      }
      let best = moves[0], bv = -INF2;
      const base = g.score;
      for (const m of moves) {
        const f = from(m), t = to(m), v = MV[g.b[f] & 7], king = (g.b[f] & 7) === KING, cap = g.b[t] ? MV[g.b[t] & 7] : 0;
        let r = 0;
        if (cap && (t === lastTo && !oops || rng.float() < see)) r += cap;
        if (!king && noticed.get(f)) r += v * 0.7;
        g.make(m);
        const pos = (g.score - base) * sgn - cap;
        if (!king && g.attacked(t, op) && rng.float() < (oops ? 0.25 : 1 - ease * (v >= 1300 ? 0.15 : 0.42))) r -= v * (g.attacked(t, me) ? 0.55 : 1);
        if (g.inCheck()) r += 20 * (1 - ease);
        g.unmake();
        r += pos * (1.2 - ease * 0.6) + rng.float() * (60 + ease * 190);
        if (r > bv) {
          bv = r;
          best = m;
        }
      }
      return best;
    }
    think(o) {
      const t0 = now(), g = this.g, me = g.turn, L = o.level, rng = new Rng(o.seed + g.ply * 7919);
      this.end = t0 + o.ms;
      const nv = (v) => v > MATE - 200 ? 1 : v < -MATE + 200 ? -1 : Math.tanh(v / 1100);
      const done = (move, v, c, d) => ({ move, value: nv(v), cands: c.slice(0, 3).map(([m, s]) => ({ move: m, score: nv(s), reason: this.reason(m, s) })), depth: d, nodes: this.nodes, ms: now() - t0 });
      const moves = g.legalMoves();
      if (!moves.length) return done(PASS, -1, [[PASS, 0]], 0);
      const ez = o.exact ? 0 : o.ease ?? 0;
      if (!(ez > 0.4 && rng.float() < ez * 0.97)) for (const m of moves) {
        g.make(m);
        const win = g.inCheck() && !g.legalMoves().length;
        g.unmake();
        if (win) return done(m, MATE, [[m, MATE]], 1);
      }
      if (moves.length === 1 && g.inCheck()) return done(moves[0], 0, [[moves[0], 0]], 1);
      let scored = moves.map((m) => {
        const c = g.b[to(m)];
        return [m, c ? MV[c & 7] : 0];
      });
      scored.sort((a, b) => b[1] - a[1]);
      if (!o.exact && o.ease && loose(o.ease, rng.float())) {
        const m = this.easy(o.ease, rng, moves), v = (me === 1 ? 1 : -1) * g.score;
        const r = done(m, v, [[m, v]], 1);
        r.resign = g.ply > 30 && v < -1500 - 1500 * (1 - o.ease);
        return r;
      }
      o.best?.(scored[0][0], 0);
      let reached = 0;
      const ease = o.exact ? 0 : o.ease ?? 0, maxD = o.exact ? Math.max(4, DEPTH2[L]) : ease > 0.35 ? 1 : DEPTH2[L];
      const slack = ease ? 900 : o.exact ? 40 : GAP[L] + (o.style === "rook" || o.style === "safe" ? 6 : 0);
      for (let d = 1; d <= maxD; d++) {
        const cur = [];
        let alpha = -INF2;
        const ply = g.ply;
        try {
          this.path = [g.key()];
          for (const [m] of scored) {
            g.make(m);
            const k = g.key();
            let v;
            const rep = this.past.get(k) ?? 0;
            if (rep >= 2) v = 0;
            else v = -this.search(d - 1, -INF2, -(alpha - slack - 1), 1, true);
            if (rep === 1 && v > 60) v -= 50;
            g.unmake();
            cur.push([m, v]);
            if (v > alpha) alpha = v;
          }
        } catch (x) {
          if (!(x instanceof Out2)) throw x;
          while (g.ply > ply) g.unmake();
          this.path = [];
          break;
        }
        cur.sort((a, b) => b[1] - a[1]);
        scored = cur;
        reached = d;
        o.best?.(cur[0][0], nv(cur[0][1]));
        if (Math.abs(scored[0][1]) > MATE - 200) break;
      }
      const top = scored[0][1];
      let pick = scored[0][0];
      if (ease && Math.abs(top) < 2e4) {
        const lastTo = g.moves.length && g.moves[g.moves.length - 1] !== PASS ? to(g.moves[g.moves.length - 1]) : -1, chk = g.inCheck();
        let list = scored;
        if (!chk && rng.float() < ease * 0.6) {
          const q = scored.filter((s) => !g.b[to(s[0])] || to(s[0]) === lastTo);
          if (q.length) list = q;
        }
        const t2 = list[0][1], tol = 40 + ease * 190;
        let bv = -INF2;
        for (const [m, v] of list) {
          if (t2 - v > tol) continue;
          const r = v + (rng.float() - 0.5) * 2 * ease * 230;
          if (r > bv) {
            bv = r;
            pick = m;
          }
        }
      } else if (!o.exact && Math.abs(top) < 2e4) {
        if (KEEP2[L] > 1) {
          const pool2 = scored.filter((s) => top - s[1] <= GAP[L]).slice(0, KEEP2[L]);
          pick = pool2[rng.int(pool2.length)][0];
        } else if (o.style === "rook" || o.style === "safe") {
          const val = (m) => {
            g.make(m);
            const v = o.style === "rook" ? g.mobility(me) : -g.mobility(3 - me);
            g.unmake();
            return v;
          };
          pick = scored.filter((s) => top - s[1] <= 6).map((s) => [s[0], val(s[0])]).sort((a, b) => b[1] - a[1])[0][0];
        }
      }
      return done(pick, top, scored, reached);
    }
  };

  // src/engine/baduk.ts
  var PAT = new Uint8Array(1 << 16);
  {
    const src = ["XOX...???", "XO....?.?", "XO?X..x.?", ".O.X.....", "XO?O.o?o?", "XO?O.X???", "?X?O.Oooo", "OX?o.O???", "X.?O.?###", "OX?X.O###", "?X?x.O###", "?XOx.x###", "?OXX.O###"];
    const fits = (ch, v, me) => {
      const op = 3 - me;
      switch (ch) {
        case "X":
          return v === me;
        case "O":
          return v === op;
        case ".":
          return v === 0;
        case "x":
          return v !== op && v !== 3 || v === 0;
        case "o":
          return v !== me && v !== 3;
        case "#":
          return v === 3;
        default:
          return v !== 3;
      }
    };
    const pos = [0, 1, 2, 3, 5, 6, 7, 8];
    const sym = [];
    for (let k = 0; k < 8; k++) sym.push(Array.from({ length: 9 }, (_, i) => {
      let x = i % 3, y = i / 3 | 0;
      if (k & 1) x = 2 - x;
      if (k & 2) y = 2 - y;
      if (k & 4) [x, y] = [y, x];
      return y * 3 + x;
    }));
    const list = [...new Set(src.flatMap((p) => sym.map((s) => s.map((i) => p[i]).join(""))))];
    for (let key = 0; key < 1 << 16; key++) {
      const v = new Array(9).fill(0);
      for (let i = 0; i < 8; i++) v[pos[i]] = key >> 2 * i & 3;
      if (!v.some((x) => x === 1) || !v.some((x) => x === 2)) continue;
      for (const me of [1, 2]) for (const p of list) {
        let ok = true;
        for (let i = 0; i < 9 && ok; i++) if (i !== 4 && !fits(p[i], v[i], me)) ok = false;
        if (ok) {
          PAT[key] |= me;
          break;
        }
      }
    }
  }
  var ZA3 = new Int32Array(442 * 3);
  var ZB3 = new Int32Array(442 * 3);
  {
    const r = new Rng(5551212);
    for (let i = 0; i < 442 * 3; i++) {
      ZA3[i] = r.next() | 0;
      ZB3[i] = r.next() | 0;
    }
  }
  var Board = class _Board {
    constructor(n) {
      this.n = n;
      const w = this.w = n + 2, L = this.len = w * w;
      this.c = new Uint8Array(L).fill(3);
      this.id = new Int16Array(L);
      this.nx = new Int16Array(L);
      this.ln = new Int32Array(L);
      this.ls = new Int32Array(L);
      this.lq = new Float64Array(L);
      this.cs = new Int16Array(L);
      this.emp = new Int16Array(n * n);
      this.ei = new Int16Array(L);
      this.D = [-w, -1, 1, w];
      this.D8 = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
      for (let y = 1; y <= n; y++) for (let x = 1; x <= n; x++) {
        const p = y * w + x;
        this.c[p] = 0;
        this.ei[p] = this.en;
        this.emp[this.en++] = p;
      }
    }
    n;
    w;
    len;
    c;
    id;
    nx;
    ln;
    ls;
    lq;
    cs;
    // 무리별 활로 수(중복 포함)·합·제곱합·돌 수
    emp;
    ei;
    en = 0;
    ko = 0;
    turn = 1;
    cap = [0, 0, 0];
    ha = 0;
    hb = 0;
    moves = 0;
    passes = 0;
    last = 0;
    last2 = 0;
    D;
    D8;
    copy(o) {
      this.c.set(o.c);
      this.id.set(o.id);
      this.nx.set(o.nx);
      this.ln.set(o.ln);
      this.ls.set(o.ls);
      this.lq.set(o.lq);
      this.cs.set(o.cs);
      this.emp.set(o.emp);
      this.ei.set(o.ei);
      this.en = o.en;
      this.ko = o.ko;
      this.turn = o.turn;
      this.cap[1] = o.cap[1];
      this.cap[2] = o.cap[2];
      this.ha = o.ha;
      this.hb = o.hb;
      this.moves = o.moves;
      this.passes = o.passes;
      this.last = o.last;
      this.last2 = o.last2;
      return this;
    }
    clone() {
      return new _Board(this.n).copy(this);
    }
    pt(i) {
      return ((i / this.n | 0) + 1) * this.w + i % this.n + 1;
    }
    ix(p) {
      return ((p / this.w | 0) - 1) * this.n + p % this.w - 1;
    }
    addL(g, p) {
      this.ln[g]++;
      this.ls[g] += p;
      this.lq[g] += p * p;
    }
    subL(g, p) {
      this.ln[g]--;
      this.ls[g] -= p;
      this.lq[g] -= p * p;
    }
    atari(g) {
      return this.ln[g] > 0 && this.ln[g] * this.lq[g] === this.ls[g] * this.ls[g];
    }
    lib1(g) {
      return this.ls[g] / this.ln[g];
    }
    place(p, k) {
      const last = this.emp[--this.en];
      this.emp[this.ei[p]] = last;
      this.ei[last] = this.ei[p];
      this.c[p] = k;
      this.id[p] = p;
      this.nx[p] = p;
      this.ln[p] = 0;
      this.ls[p] = 0;
      this.lq[p] = 0;
      this.cs[p] = 1;
      this.ha ^= ZA3[p * 3 + k];
      this.hb ^= ZB3[p * 3 + k];
      for (const d of this.D) {
        const q = p + d, v = this.c[q];
        if (v === 0) this.addL(p, q);
        else if (v !== 3) this.subL(this.id[q], p);
      }
      for (const d of this.D) {
        const q = p + d;
        if (this.c[q] === k && this.id[q] !== this.id[p]) this.join(this.id[p], this.id[q]);
      }
    }
    join(a, b) {
      if (this.cs[a] < this.cs[b]) {
        const t2 = a;
        a = b;
        b = t2;
      }
      this.ln[a] += this.ln[b];
      this.ls[a] += this.ls[b];
      this.lq[a] += this.lq[b];
      this.cs[a] += this.cs[b];
      let s = b;
      do {
        this.id[s] = a;
        s = this.nx[s];
      } while (s !== b);
      const t = this.nx[a];
      this.nx[a] = this.nx[b];
      this.nx[b] = t;
    }
    remove(g) {
      const k = this.c[g];
      let s = g, n = 0;
      const list = [];
      do {
        list.push(s);
        s = this.nx[s];
      } while (s !== g);
      for (const p of list) {
        this.c[p] = 0;
        this.ei[p] = this.en;
        this.emp[this.en++] = p;
        this.ha ^= ZA3[p * 3 + k];
        this.hb ^= ZB3[p * 3 + k];
        n++;
      }
      for (const p of list) for (const d of this.D) {
        const q = p + d, v = this.c[q];
        if (v === 1 || v === 2) this.addL(this.id[q], p);
      }
      return n;
    }
    /** 자살·단순 패가 아닌가 */
    ok(p, k = this.turn) {
      if (p === 0) return true;
      if (this.c[p] !== 0 || p === this.ko) return false;
      for (const d of this.D) {
        const q = p + d, v = this.c[q];
        if (v === 0) return true;
        if (v === 3) continue;
        const at = this.atari(this.id[q]);
        if (v === k ? !at : at) return true;
      }
      return false;
    }
    play(p) {
      const k = this.turn, o = 3 - k;
      this.last2 = this.last;
      this.last = p;
      this.moves++;
      this.turn = o;
      if (p === 0) {
        this.passes++;
        this.ko = 0;
        return;
      }
      this.passes = 0;
      let koP = true;
      for (const d of this.D) {
        const v = this.c[p + d];
        if (v !== o && v !== 3) koP = false;
      }
      this.place(p, k);
      this.ko = 0;
      let cap = 0, at = 0;
      for (const d of this.D) {
        const q = p + d;
        if (this.c[q] === o && this.ln[this.id[q]] === 0) {
          at = q;
          cap += this.remove(this.id[q]);
        }
      }
      this.cap[k] += cap;
      if (koP && cap === 1) this.ko = at;
    }
    /** 중복 없는 활로 (최대 max까지) */
    libs(p, max = 99) {
      const g = this.id[p], r = [];
      let s = g;
      do {
        for (const d of this.D) {
          const q = s + d;
          if (!this.c[q] && !r.includes(q)) {
            r.push(q);
            if (r.length >= max) return r;
          }
        }
        s = this.nx[s];
      } while (s !== g);
      return r;
    }
    stones(p) {
      const g = this.id[p], r = [];
      let s = g;
      do {
        r.push(s);
        s = this.nx[s];
      } while (s !== g);
      return r;
    }
    eye(p, k) {
      for (const d of this.D) {
        const v = this.c[p + d];
        if (v !== k && v !== 3) return false;
      }
      let bad = 0, edge = 0;
      for (const i of [0, 2, 5, 7]) {
        const v = this.c[p + this.D8[i]];
        if (v === 3) edge = 1;
        else if (v === 3 - k) bad++;
      }
      return bad + edge < 2;
    }
    key8(p) {
      const c = this.c, D = this.D8;
      return c[p + D[0]] | c[p + D[1]] << 2 | c[p + D[2]] << 4 | c[p + D[3]] << 6 | c[p + D[4]] << 8 | c[p + D[5]] << 10 | c[p + D[6]] << 12 | c[p + D[7]] << 14;
    }
    hash() {
      return this.ha + ":" + this.hb;
    }
    /** 둔 뒤 내 무리의 활로 수(최대 3)와 크기 */
    after(p) {
      const t = tmp(this, 1);
      t.play(p);
      return [t.libs(p, 3).length, t.cs[t.id[p]]];
    }
  };
  var pool = /* @__PURE__ */ new Map();
  function tmp(b, k) {
    const key = b.n + ":" + k;
    let t = pool.get(key);
    if (!t) pool.set(key, t = new Board(b.n));
    return t.copy(b);
  }
  function ladder(b, p, depth = 0) {
    const k = b.c[p], libs = b.libs(p, 3);
    if (libs.length === 1) {
      return b.ok(libs[0], 3 - k) ? libs[0] : 0;
    }
    if (libs.length !== 2 || depth > 60) return 0;
    for (const m of libs) {
      const t = tmp(b, 10 + depth);
      t.turn = 3 - k;
      if (!t.ok(m)) continue;
      t.play(m);
      if (t.libs(m, 2).length < 2 && depth > 0 && t.cs[t.id[m]] > 1) continue;
      if (!escapes(t, p, depth + 1)) return m;
    }
    return 0;
  }
  function escapes(b, p, depth = 0) {
    const k = b.c[p];
    if (!b.atari(b.id[p])) return -1;
    const opts = [];
    for (const s of b.stones(p)) for (const d of b.D) {
      const q = s + d;
      if (b.c[q] === 3 - k && b.atari(b.id[q])) {
        const l2 = b.lib1(b.id[q]);
        if (!opts.includes(l2)) opts.push(l2);
      }
    }
    const l = b.lib1(b.id[p]);
    if (!opts.includes(l)) opts.push(l);
    for (const m of opts) {
      const t = tmp(b, 80 + depth);
      t.turn = k;
      if (!t.ok(m)) continue;
      t.play(m);
      const n = t.libs(p, 3).length;
      if (n >= 3) return m;
      if (n === 2 && !(depth < 58 && ladder(t, p, depth + 1))) return m;
    }
    return 0;
  }
  var Baduk = class {
    constructor(set) {
      this.set = set;
      this.n = set.size;
      this.b = new Board(set.size);
      this.komi = set.handicap ? 0.5 : set.komi;
      for (const p of handicapPoints(set.size, set.handicap)) {
        this.b.turn = 1;
        this.b.play(this.b.pt(p));
      }
      this.b.turn = set.handicap ? 2 : 1;
      this.b.moves = 0;
      this.b.last = this.b.last2 = 0;
      this.b.cap = [0, 0, 0];
      this.seen.add(this.b.hash());
    }
    set;
    b;
    komi;
    n;
    seen = /* @__PURE__ */ new Set();
    list = [];
    get turn() {
      return this.b.turn;
    }
    /** 불가 사유 또는 null */
    why(m) {
      if (m === PASS) return null;
      const p = this.b.pt(m);
      if (this.b.c[p]) return "이미 돌이 있습니다.";
      if (p === this.b.ko) return "패입니다. 다른 곳에 먼저 두세요.";
      if (!this.b.ok(p)) return "스스로 활로가 없어지는 자살수입니다.";
      const t = tmp(this.b, 2);
      t.play(p);
      return this.seen.has(t.hash()) ? "같은 판 모양이 되풀이되어 둘 수 없습니다." : null;
    }
    legal(m) {
      return !this.why(m);
    }
    play(m) {
      this.b.play(m === PASS ? 0 : this.b.pt(m));
      this.list.push(m);
      this.seen.add(this.b.hash());
    }
    /** 사석을 들어낸 뒤 계가 */
    score(dead) {
      const b = this.b, n = this.n, c = new Uint8Array(n * n);
      let dB = 0, dW = 0;
      for (let i = 0; i < n * n; i++) c[i] = b.c[b.pt(i)];
      for (const i of dead) {
        if (c[i] === 1) dB++;
        else if (c[i] === 2) dW++;
        c[i] = 0;
      }
      const owner = new Int8Array(n * n), mark = new Uint8Array(n * n);
      let eb = 0, ew = 0, sb = 0, sw = 0;
      for (let i = 0; i < n * n; i++) {
        if (c[i] === 1) {
          sb++;
          owner[i] = 1;
          continue;
        }
        if (c[i] === 2) {
          sw++;
          owner[i] = 2;
          continue;
        }
        if (mark[i]) continue;
        const q = [i];
        mark[i] = 1;
        let t = 0;
        for (let k = 0; k < q.length; k++) {
          const s = q[k], x = s % n;
          for (const z of [x ? s - 1 : -1, x < n - 1 ? s + 1 : -1, s - n, s + n]) {
            if (z < 0 || z >= n * n) continue;
            if (c[z]) t |= c[z];
            else if (!mark[z]) {
              mark[z] = 1;
              q.push(z);
            }
          }
        }
        if (t === 1) eb += q.length;
        else if (t === 2) ew += q.length;
        if (t === 1 || t === 2) for (const s of q) owner[s] = t;
      }
      return this.set.scoring === "area" ? { black: sb + eb, white: sw + ew + this.komi, owner } : { black: eb + b.cap[1] + dW, white: ew + b.cap[2] + dB + this.komi, owner };
    }
  };
  function handicapPoints(n, k) {
    if (k < 2) return [];
    const a = n === 9 ? 2 : 3, z = n - 1 - a, m = (n - 1) / 2;
    const P = (x, y) => y * n + x;
    const c = [P(z, a), P(a, z), P(z, z), P(a, a)], s = [P(a, m), P(z, m), P(m, a), P(m, z)];
    if (k <= 4) return c.slice(0, k);
    if (k === 5) return [...c, P(m, m)];
    if (k === 6) return [...c, s[0], s[1]];
    if (k === 7) return [...c, s[0], s[1], P(m, m)];
    if (k === 8) return [...c, ...s];
    return [...c, ...s, P(m, m)];
  }
  var Sim = class {
    constructor(n) {
      this.n = n;
      this.own = new Int32Array((n + 2) * (n + 2));
      this.amaf = new Int8Array((n + 2) * (n + 2));
    }
    n;
    rng = new Rng(1);
    own;
    amaf;
    seq = 0;
    move(b) {
      const k = b.turn, o = 3 - k, r = this.rng, L = b.last, c = b.c;
      if (L) {
        if (c[L] && b.atari(b.id[L])) {
          const m = b.lib1(b.id[L]);
          if (b.ok(m) && r.int(10) < 9) return m;
        }
        for (const d of b.D) {
          const q = L + d;
          if (c[q] === k && b.atari(b.id[q]) && r.int(10) < 9) {
            for (const e of b.D) {
              const z = q + e;
              if (c[z] === o && b.atari(b.id[z])) {
                const m2 = b.lib1(b.id[z]);
                if (b.ok(m2)) return m2;
              }
            }
            const m = b.lib1(b.id[q]);
            if (b.ok(m)) {
              let free = 0;
              for (const e of b.D) {
                const z = m + e;
                if (!c[z]) free++;
                else if (c[z] === k && b.id[z] !== b.id[q] && !b.atari(b.id[z])) free += 2;
                else if (c[z] === o && b.atari(b.id[z])) free += 2;
              }
              if (free >= 2) return m;
            }
          }
        }
        if (r.int(20) < 19) {
          const s2 = r.int(8);
          for (let i = 0; i < 8; i++) {
            const p = L + b.D8[i + s2 & 7];
            if (c[p] === 0 && PAT[b.key8(p)] & k && b.ok(p) && !this.bad(b, p, k)) return p;
          }
        }
      }
      const s = r.int(b.en || 1);
      for (let i = 0; i < b.en; i++) {
        const p = b.emp[(s + i) % b.en];
        if (b.eye(p, k) || !b.ok(p) || this.bad(b, p, k)) continue;
        return p;
      }
      return 0;
    }
    /** 얻는 것 없이 스스로 단수가 되는가 (빠른 근사) */
    bad(b, p, k) {
      let lib = 0, sz = 0, l = 0;
      for (const d of b.D) {
        const q = p + d, v = b.c[q];
        if (!v) {
          lib++;
        } else if (v === k) {
          const g = b.id[q];
          sz += b.cs[g];
          if (!b.atari(g)) {
            l++;
            if (b.ln[g] > 4) return false;
          }
        } else if (v === 3 - k && b.atari(b.id[q])) return false;
      }
      if (lib >= 2 || lib && l) return false;
      if (l > 1) return false;
      if (l === 1) {
        for (const d of b.D) {
          const q = p + d;
          if (b.c[q] === k && !b.atari(b.id[q])) return b.libs(q, 3).length < 3 - lib;
        }
      }
      return lib + l <= 1 && sz >= 0 && (sz > 1 || r8(this.rng));
    }
    /** 끝까지 둔 결과: 흑 - 백 (덤 제외) */
    run(b, track) {
      const max = b.n * b.n * 2 + 40;
      let t = b.moves + max;
      while (b.passes < 2 && b.moves < t) {
        const p = this.move(b), k = b.turn;
        if (track && p && !this.amaf[p]) this.amaf[p] = k;
        b.play(p);
      }
      let s = 0;
      for (let y = 1; y <= b.n; y++) for (let x = 1; x <= b.n; x++) {
        const p = y * b.w + x;
        let v = b.c[p];
        if (!v) {
          let m = 0;
          for (const d of b.D) {
            const z = b.c[p + d];
            if (z !== 3) m |= z;
          }
          v = m === 1 ? 1 : m === 2 ? 2 : 0;
        }
        if (v === 1) {
          s++;
          this.own[p]++;
        } else if (v === 2) {
          s--;
          this.own[p]--;
        }
      }
      return s;
    }
  };
  var r8 = (r) => r.int(8) !== 0;
  var KEEP3 = [6, 10, 16, 24];
  var DEPTH3 = [2, 3, 4, 12];
  var SIMS = [400, 1800, 8e3, 2e5];
  var BadukAI = class {
    constructor(g) {
      this.g = g;
      this.sim = new Sim(g.n);
      this.komi = g.komi;
    }
    g;
    sim;
    end = 0;
    nodes = 0;
    komi;
    keep = 10;
    maxD = 3;
    root;
    line(b, p) {
      const x = p % b.w, y = p / b.w | 0;
      return Math.min(x, y, b.n + 1 - x, b.n + 1 - y);
    }
    dist(b, p, q) {
      const x = Math.abs(p % b.w - q % b.w), y = Math.abs((p / b.w | 0) - (q / b.w | 0));
      return x + y + Math.max(x, y);
    }
    empty(b, p, r) {
      const x = p % b.w, y = p / b.w | 0;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r) {
        const X = x + i, Y = y + j;
        if (X < 1 || Y < 1 || X > b.n || Y > b.n) continue;
        const v = b.c[Y * b.w + X];
        if (v) return false;
      }
      return true;
    }
    /** 후보와 기본 점수. 긴급한 전술 수는 개수 제한에서 제외한다. */
    cands(b, full) {
      const k = b.turn, o = 3 - k, out = /* @__PURE__ */ new Map();
      const add = (p, s, why) => {
        if (p <= 0 || !b.ok(p)) return;
        const e = out.get(p);
        if (!e) out.set(p, { p, s, why });
        else {
          if (s > e.s && s > 0) e.why = why;
          e.s = Math.max(e.s, s) + Math.min(e.s, s) * 0.3;
        }
      };
      const done = /* @__PURE__ */ new Set();
      for (let y = 1; y <= b.n; y++) for (let x = 1; x <= b.n; x++) {
        const p = y * b.w + x, v = b.c[p];
        if (v !== 1 && v !== 2) continue;
        const g = b.id[p];
        if (done.has(g)) continue;
        done.add(g);
        const sz = b.cs[g], near = !full && b.last && this.dist(b, p, b.last) > 9 + sz;
        if (near) continue;
        if (b.atari(g)) {
          const l = b.lib1(g);
          if (v === o) {
            const esc = escapes(b, p);
            add(l, (esc ? 9 : 3.5) + Math.min(14, sz * 2.2), `단수에 몰린 돌 ${sz}개를 따냅니다.`);
          } else {
            const e = escapes(b, p);
            if (e > 0) add(e, 8 + Math.min(14, sz * 2.4), `단수에 몰린 우리 돌 ${sz}개를 살립니다.`);
          }
        } else if (sz >= (full ? 1 : 2)) {
          const l = b.libs(p, 3);
          if (l.length === 2) {
            const m = ladder(b, p);
            if (m) {
              if (v === o) add(m, 6 + Math.min(12, sz * 2), `축으로 몰아 돌 ${sz}개를 잡습니다.`);
              else for (const q of l) {
                const t = tmp(b, 3);
                t.turn = k;
                if (!t.ok(q)) continue;
                t.play(q);
                if (t.c[p] === k && t.libs(p, 3).length >= 2 && !ladder(t, p)) add(q, 5.5 + Math.min(12, sz * 2), `축에 몰릴 돌 ${sz}개를 미리 지킵니다.`);
              }
            }
          }
        }
      }
      const early = b.en > b.n * b.n * 0.72;
      for (let i = 0; i < b.en; i++) {
        const p = b.emp[i];
        if (b.eye(p, k) || !b.ok(p)) continue;
        const ln = this.line(b, p);
        let s = 0, why = "집과 세력의 균형이 좋은 자리입니다.", contact = 0;
        for (const d of b.D) {
          const v = b.c[p + d];
          if (v === 1 || v === 2) contact |= v;
        }
        let d8 = contact;
        if (!d8) for (const d of b.D8) {
          const v = b.c[p + d];
          if (v === 1 || v === 2) d8 |= v;
        }
        const pat = PAT[b.key8(p)] & k;
        if (b.last) {
          const ds = this.dist(b, p, b.last);
          if (ds <= 4) s += 2.2;
          else if (ds <= 7) s += 1.1;
        }
        if (pat) {
          s += 2.4;
          why = contact === 3 ? "상대 연결을 끊고 우리 돌을 잇는 모양의 급소입니다." : "붙은 돌에 알맞게 응수하는 모양입니다.";
        }
        if (!d8 && this.empty(b, p, 3)) {
          if (ln === 3 || ln === 4) {
            s += b.n > 9 ? 3 : 2;
            why = "비어 있는 변과 귀를 넓게 차지합니다.";
          } else if (ln <= 2) s -= 3;
          else if (b.n > 9) s -= 0.6;
        }
        if (ln === 1 && !(d8 && !early)) s -= 6;
        else if (ln === 1) s -= 1.2;
        else if (ln === 2 && early && !contact) s -= 2;
        if (contact === k && !pat) s -= 0.7;
        let free = 0, own = 0;
        for (const d of b.D) {
          if (!b.c[p + d]) free++;
          else if (b.c[p + d] === k) own++;
        }
        if (free <= 1) {
          const [l, sz] = b.after(p);
          if (l <= 1) {
            const t = tmp(b, 4);
            t.play(p);
            if (t.cap[k] - b.cap[k] < sz) s -= 6 + sz;
          }
        }
        if (own >= 3 && !pat) s -= 2;
        add(p, s, why);
      }
      return [...out.values()].sort((a, c) => c.s - a.s || a.p - c.p);
    }
    expand(nd, b, width, full) {
      const l = this.cands(b, full);
      const urgent = l.filter((e) => e.s >= 8).length;
      nd.ch = l.slice(0, Math.max(width, urgent)).map((e) => {
        const w = 0.5 + Math.max(-0.42, Math.min(0.42, e.s * 0.035));
        const pv = 10 + Math.min(20, Math.abs(e.s) * 2);
        return { m: e.p, v: 0, w: 0, av: 0, aw: 0, pv, pw: pv * w, ch: null };
      });
      if (b.passes || !nd.ch.length || b.en < b.n * b.n * 0.3) nd.ch.push({ m: 0, v: 0, w: 0, av: 0, aw: 0, pv: 10, pw: b.passes ? 5 : 2, ch: null });
    }
    select(nd) {
      let best = nd.ch[0], bv = -1;
      const ln = Math.sqrt(Math.log(nd.v + 2));
      for (const c of nd.ch) {
        const n = c.v + c.pv, q = (c.w + c.pw) / n;
        let val = q;
        if (c.av) {
          const r = c.aw / c.av, be = c.av / (c.av + n + n * c.av / 900);
          val = be * r + (1 - be) * q;
        }
        val += 0.12 * ln / Math.sqrt(n);
        if (val > bv) {
          bv = val;
          best = c;
        }
      }
      return best;
    }
    /** 한 번의 탐색: 나무를 내려가 잎에서 모의 종국. 이긴 쪽을 거슬러 올려 기록 */
    iterate(b) {
      const path = [this.root], col = [];
      let nd = this.root, d = 0;
      const S2 = this.sim;
      S2.amaf.fill(0);
      while (b.passes < 2) {
        if (!nd.ch) {
          if (d >= this.maxD || nd !== this.root && nd.v < (b.n > 13 ? 6 : 3)) break;
          this.expand(nd, b, Math.max(5, this.keep - d * 2), false);
        }
        const c = this.select(nd);
        col.push(b.turn);
        if (c.m && !S2.amaf[c.m]) S2.amaf[c.m] = b.turn;
        if (c.m && !b.ok(c.m)) {
          c.pw = 0;
          c.pv += 50;
          break;
        }
        b.play(c.m);
        nd = c;
        path.push(c);
        d++;
      }
      const sc = S2.run(b, true) - this.komi;
      const win = sc > 0 ? 1 : 2;
      const bonus = Math.max(-1, Math.min(1, sc / (b.n * b.n))) * 0.08;
      for (let i = 0; i < path.length; i++) {
        const x = path[i];
        x.v++;
        if (i) {
          const k = col[i - 1];
          x.w += (win === k ? 0.92 : 0.08) + (k === 1 ? bonus : -bonus);
        }
        if (x.ch && i < path.length) {
          const k = i < col.length ? col[i] : 0;
          if (k) {
            for (const c of x.ch) if (c.m && S2.amaf[c.m] === k) {
              c.av++;
              if (win === k) c.aw++;
            }
          }
        }
      }
      return sc;
    }
    /** 모의 종국으로 본 각 점의 주인 (-1 백 ~ 1 흑) 과 사석 */
    ownership(count, b = this.g.b) {
      const S2 = this.sim;
      S2.own.fill(0);
      const t = new Board(b.n);
      S2.rng = new Rng(4242);
      for (let i = 0; i < count; i++) {
        t.copy(b);
        t.passes = 0;
        if (i & 1) {
          t.turn = 3 - t.turn;
          t.ko = 0;
          t.last = 0;
        }
        S2.run(t, false);
      }
      const r = new Float32Array(b.n * b.n);
      for (let i = 0; i < r.length; i++) r[i] = S2.own[b.pt(i)] / count;
      return r;
    }
    dead(count = 240) {
      const b = this.g.b, ow = this.ownership(count), r = [], done = /* @__PURE__ */ new Set();
      for (let i = 0; i < ow.length; i++) {
        const p = b.pt(i), v = b.c[p];
        if (v !== 1 && v !== 2 || done.has(b.id[p])) continue;
        done.add(b.id[p]);
        const st = b.stones(p).map((q) => b.ix(q));
        const m = st.reduce((a, q) => a + ow[q], 0) / st.length;
        if (v === 1 ? m < -0.4 : m > 0.4) r.push(...st);
      }
      return r;
    }
    /** 첫 수순: 빈 귀 → 접근·굳힘. 붙은 싸움이 생기면 null 을 돌려 수읽기로 넘긴다 */
    opening(rng, exact) {
      const g = this.g, b = g.b, n = b.n, k = b.turn;
      const lim = n === 9 ? 2 : n === 13 ? 7 : 14;
      if (b.moves >= lim) return null;
      const P = (x, y) => y * b.w + x;
      if (b.last && b.c[b.last]) for (const d of b.D8) {
        const v = b.c[b.last + d];
        if (v === k) return null;
      }
      for (let i = 0; i < n * n; i++) {
        const p = b.pt(i), v = b.c[p];
        if ((v === 1 || v === 2) && b.libs(p, 3).length < 3) return null;
      }
      const a = n === 9 ? 3 : 4;
      const z = n + 1 - a, m = (n + 1) / 2;
      if (n === 9) {
        if (b.moves === 0 && !g.set.handicap) return [{ p: P(5, 5), why: "9줄에서는 천원이 네 귀를 함께 바라봅니다." }];
        if (b.moves === 1 && !b.c[P(5, 5)]) return [{ p: P(5, 5), why: "중앙을 먼저 차지해 균형을 맞춥니다." }];
        return null;
      }
      const corners = [[1, 1], [n, n], [n, 1], [1, n]], out = [], r = 7;
      const q = (cx, cy, x, y) => P(cx === 1 ? x : n + 1 - x, cy === 1 ? y : n + 1 - y);
      const inCorner = (cx, cy) => {
        const s = [];
        for (let y = 1; y < Math.min(r, m); y++) for (let x = 1; x < Math.min(r, m); x++) {
          const p = q(cx, cy, x, y);
          if (b.c[p]) s.push(p);
        }
        return s;
      };
      for (const [cx, cy] of corners) if (!inCorner(cx, cy).length) {
        const o = [[4, 4], [3, 4], [4, 3]][exact || k === 2 || n === 13 ? 0 : rng.int(3)];
        out.push({ p: q(cx, cy, o[0], o[1]), why: "비어 있는 귀를 먼저 차지합니다." });
      }
      if (out.length) return out;
      if (n === 13 && b.moves > 5) return null;
      for (const [cx, cy] of corners) {
        const s = inCorner(cx, cy);
        if (s.length !== 1) continue;
        const v = b.c[s[0]];
        for (const [x, y] of [[6, 3], [3, 6]]) {
          const p = q(cx, cy, x, y);
          if (!b.c[p] && this.empty(b, p, 2)) out.push({ p, why: v === k ? "귀를 굳혀 집과 안전을 함께 얻습니다." : "상대 귀에 날일자로 접근합니다." });
        }
      }
      if (n === 19) for (const [x, y] of [[m, 4], [4, m], [m, z], [z, m]]) {
        const p = P(x, y);
        if (this.empty(b, p, 3)) out.push({ p, why: "양쪽 귀의 세력을 잇는 변의 큰 자리입니다." });
      }
      return out.length ? out : null;
    }
    think(o) {
      const t0 = now(), g = this.g, b = g.b, k = b.turn, L = o.level, rng = new Rng(o.seed + b.moves * 7919);
      const ease = o.exact ? 0 : o.ease ?? 0;
      this.keep = KEEP3[L];
      this.maxD = DEPTH3[L];
      this.end = t0 + o.ms;
      this.nodes = 0;
      const done = (p, v, c, d, resign = false) => ({ move: p ? b.ix(p) : PASS, value: v, cands: c, depth: d, nodes: this.nodes, ms: now() - t0, resign });
      const opn = this.opening(rng, !!o.exact)?.filter((e) => b.ok(e.p));
      if (opn?.length) {
        const same = opn.filter((e) => e.why === opn[0].why);
        const pk2 = o.exact ? opn[0] : same[rng.int(Math.min(same.length, b.moves === 1 ? 1 : 4))];
        return done(pk2.p, 0, [pk2, ...opn.filter((e) => e !== pk2)].slice(0, 3).map((e) => ({ move: b.ix(e.p), score: 0, reason: e.why })), 1);
      }
      const late = b.en < b.n * b.n * 0.62;
      let ow = null;
      if (late || b.passes) ow = this.ownership(Math.min(160, L * 40 + 60));
      if (b.passes === 1 && late) {
        const s = g.score(this.dead(120)), d = (k === 1 ? 1 : -1) * (s.black - s.white);
        if (d > 0) return done(0, 1, [{ move: PASS, score: 1, reason: "더 둘 곳이 없고 집이 앞섭니다." }], 1);
      }
      this.root = { m: 0, v: 0, w: 0, av: 0, aw: 0, pv: 0, pw: 0, ch: null };
      this.expand(this.root, b, this.keep, true);
      const why = new Map(this.cands(b, true).map((e) => [e.p, e.why]));
      let ch = this.root.ch.filter((c) => c.m && g.legal(b.ix(c.m)));
      if (ow) {
        const settled = (p) => {
          const v = ow[b.ix(p)];
          if (Math.abs(v) < 0.93) return false;
          for (const d of b.D) {
            const q = p + d;
            if (b.c[q] !== 3 && Math.abs(ow[b.ix(q)]) < 0.9) return false;
          }
          return true;
        };
        let live = ch.filter((c) => !settled(c.m));
        if (live.length < 3) {
          const more = this.cands(b, true).filter((e) => !settled(e.p) && g.legal(b.ix(e.p)) && !live.some((c) => c.m === e.p)).slice(0, this.keep);
          live = live.concat(more.map((e) => ({ m: e.p, v: 0, w: 0, av: 0, aw: 0, pv: 10, pw: 5 + Math.max(-3, Math.min(3, e.s * 0.3)), ch: null })));
        }
        ch = live;
      }
      if (!ch.length) return done(0, 0, [{ move: PASS, score: 0, reason: "유효한 끝내기가 남지 않았습니다." }], 1);
      this.root.ch = ch;
      this.sim.rng = new Rng(o.seed * 31 + b.moves * 1009 + 7);
      const t = new Board(b.n), cap = o.exact ? 2e5 : Math.max(40, (ease ? 400 - ease * 340 : SIMS[L]) * Math.min(1, o.ms / LEVEL_MS[L]));
      let sum = 0;
      const lead = () => ch.reduce((a, c) => c.v > a.v ? c : a);
      o.best?.(b.ix(ch[0].m), 0);
      while (this.nodes < cap && (this.nodes & 7 || now() < this.end)) {
        t.copy(b);
        sum += this.iterate(t);
        this.nodes++;
        if (o.best && this.nodes % 200 === 0) {
          const c = lead();
          o.best(b.ix(c.m), (c.w / (c.v || 1) - 0.5) * 2);
        }
      }
      const sorted = ch.slice().sort((a, c) => c.v - a.v || c.w / (c.v || 1) - a.w / (a.v || 1));
      const wr = (c) => c.v ? c.w / c.v : 0;
      let pk = sorted[0];
      const tv = wr(pk);
      if (ease && loose(ease, rng.float())) {
        const oops = rng.float() < slip(ease), see = 1 - ease * 0.6, l = this.cands(b, true).filter((e) => e.s > -1.5 && ch.some((c) => c.m === e.p));
        let bv = -99;
        for (const e of l) {
          const r = (oops ? e.s > 5 ? -3 : 0 : e.s > 6 && rng.float() > see ? 1.5 : Math.min(e.s, 9)) + rng.float() * (2 + ease * 8);
          const c = ch.find((c2) => c2.m === e.p);
          if (r > bv) {
            bv = r;
            pk = c;
          }
        }
      } else if (ease) {
        const tol = 0.04 + ease * 0.2;
        let bv = -9;
        for (const c of sorted) {
          if (!c.v || c.pw / c.pv < 0.46 - ease * 0.04 || tv - wr(c) > tol) continue;
          const r = wr(c) + c.v / (pk.v || 1) * 0.1 * (1 - ease) + (rng.float() - 0.5) * ease * 0.36;
          if (r > bv) {
            bv = r;
            pk = c;
          }
        }
      } else if (!o.exact && L < 2) {
        const pl = sorted.filter((c) => c.v > pk.v * 0.55 && tv - wr(c) < (L ? 0.02 : 0.04)).slice(0, L ? 2 : 3);
        pk = pl[rng.int(pl.length)];
      } else if (!o.exact && o.style === "safe") {
        const pl = sorted.filter((c) => c.v > pk.v * 0.85 && tv - wr(c) < 0.01);
        pk = pl.sort((a, c) => c.aw / (c.av || 1) - a.aw / (a.av || 1))[0];
      }
      const sc = (k === 1 ? 1 : -1) * sum / this.nodes;
      const val = Math.max(-1, Math.min(1, (tv - 0.5) * 2));
      let dp = 1, nd = sorted[0];
      while (nd.ch?.length) {
        nd = nd.ch.reduce((a, c) => c.v > a.v ? c : a);
        if (!nd.v) break;
        dp++;
      }
      const order = [pk, ...sorted.filter((c) => c !== pk)].slice(0, 3);
      return done(pk.m, val, order.map((c) => ({ move: b.ix(c.m), score: (wr(c) - 0.5) * 2, reason: why.get(c.m) ?? "끝내기 가치가 큰 자리입니다." })), dp, ease > 0.5 ? tv < 0.2 && sc < -b.n * 0.9 && b.moves > b.n * b.n * 0.35 : tv < 0.1 && sc < -b.n * 0.9 && b.moves > b.n * b.n * 0.45);
    }
  };

  // src/engine/index.ts
  function build(s, moves) {
    if (s.kind === "omok") {
      const o = new Omok(s.omokRule);
      for (const m of moves) o.put(m);
      return { o };
    }
    if (s.kind === "janggi") {
      const j = new Janggi(s.cho, s.han);
      for (const m of moves) j.play(m);
      return { j };
    }
    const b = new Baduk(s);
    for (const m of moves) b.play(m);
    return { b };
  }
  function think(s, moves, opt) {
    const g = build(s, moves);
    return g.o ? new OmokAI(g.o).think(opt) : g.j ? new JanggiAI(g.j).think(opt) : new BadukAI(g.b).think(opt);
  }
  function deadStones(s, moves) {
    const g = build(s, moves);
    return new BadukAI(g.b).dead(320);
  }

  // src/engine/worker.ts
  self.onmessage = (e) => {
    const { id, type, setup, moves, opt } = e.data;
    try {
      self.postMessage({ id, ok: true, data: type === "dead" ? deadStones(setup, moves) : think(setup, moves, { ...opt, best: (move, value) => self.postMessage({ id, best: { move, value } }) }) });
    } catch (x) {
      self.postMessage({ id, ok: false, error: String(x?.stack ?? x) });
    }
  };
})();
