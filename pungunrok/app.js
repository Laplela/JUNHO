"use strict";
(() => {
  // src/ui/nav.ts
  var nav = {};

  // src/ui/update.ts
  var due = false;
  var reload = () => {
    due = false;
    location.reload();
  };
  function fresher() {
    if (!due) return false;
    reload();
    return true;
  }
  function watch() {
    if (!("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    sw.addEventListener("message", (e) => {
      if (e.data !== "update") return;
      e.source?.postMessage("ok");
      due = true;
      if (document.querySelector(".art .sub")) reload();
    });
    sw.register("sw.js", { updateViaCache: "none" }).then((r) => {
      const look2 = () => {
        if (!document.hidden) r.update().catch(() => {
        });
      };
      document.addEventListener("visibilitychange", look2);
      setInterval(look2, 30 * 6e4);
      return sw.ready;
    }).then((r) => r.active?.postMessage("voice")).catch(() => {
    });
  }

  // src/engine/types.ts
  var PASS = -1;
  var defaultSetup = (kind, size = 0) => ({
    kind,
    size: kind === "omok" ? 15 : size,
    omokRule: "exact",
    komi: 7.5,
    handicap: 0,
    scoring: "area",
    cho: 0,
    han: 0,
    janggiScore: false
  });
  var LEVEL_MS = [500, 1e3, 1800, 2400];
  var HARD_MS = 2850;
  function tier(skill) {
    const s = Math.max(0, Math.min(100, skill)), f = (a, b) => 0.5 + 0.5 * Math.min(1, (s - a) / (b - a));
    return s < 50 ? { level: 0, ease: 1 - s / 50, share: 1 } : s < 66 ? { level: 1, ease: 0, share: f(50, 65) } : s < 86 ? { level: 2, ease: 0, share: f(66, 85) } : { level: 3, ease: 0, share: f(86, 100) };
  }
  var LEVEL_SKILL = [3, 30, 64, 100];
  var loose = (ease, r) => ease > 0.5 || r < ease * 1.9;
  var slip = (ease) => 0.52 * ease ** 1.6;
  var fixedSkill = (mode2, no) => {
    const [a, b] = [[0, 22], [20, 46], [50, 74], [86, 100]][mode2];
    return Math.round(a + (b - a) * (no - 1) / 39);
  };
  var stageSkill = (no) => {
    const t = (no - 1) / 39;
    return Math.round(100 * (0.35 * t + 0.65 * t * t));
  };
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
    int(n2) {
      return this.next() % n2;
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
      const g2 = fives(), [x, y] = run();
      if (g2.length >= 2 && g2[g2.length - 1] - g2[0] === 5 && y - x === 3 && i >= x && i <= y) {
        line[i] = 0;
        return OPEN3;
      }
      if (g2.length) three = true;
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
      const w2 = rule === "exact" ? "exact" : "free";
      this.ruleOf = [w2, rule === "free" ? "free" : "exact", w2];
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
      const save2 = this.turn;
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
      this.turn = save2;
      return real >= 2 ? "삼삼" : null;
    }
    /** q에 두어 생기는 연속 사에 p가 포함되는가 */
    links(p, q, d) {
      const st = DY[d] * N + DX[d];
      let a = q, b = q;
      const same = (z2) => z2 >= 0 && z2 < NN && this.b[z2] === 1;
      for (let i = 0; i < 4 && same(a - st) && Math.abs((a - st) % N - a % N) <= 1; i++) a -= st;
      for (let i = 0; i < 4 && same(b + st) && Math.abs((b + st) % N - b % N) <= 1; i++) b += st;
      for (let z2 = a; ; z2 += st) {
        if (z2 === p) return true;
        if (z2 === b) return false;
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
    constructor(g2) {
      this.g = g2;
    }
    tick() {
      if ((++this.nodes & 255) === 0 && now() > this.end) throw new Out();
    }
    /** 강제 상황을 먼저 가려 낸 후보 목록. 긴급 수는 개수 제한을 받지 않는다. */
    gen(ply, width) {
      const g2 = this.g, c = g2.turn, o = 3 - c, out = this.buf[ply];
      out.length = 0;
      const A = g2.cnt[c], D3 = g2.cnt[o], ca = g2.cls[c], cd = g2.cls[o];
      if (A[C_FIVE]) {
        for (let p = 0; p < NN; p++) if (ca[p] === C_FIVE) {
          out.push(p);
          return out;
        }
      }
      if (D3[C_FIVE]) {
        for (let p = 0; p < NN; p++) if (cd[p] === C_FIVE && g2.legal(p)) out.push(p);
        return out;
      }
      const threat = D3[C_WIN] > 0;
      for (let p = 0; p < NN; p++) {
        if (g2.b[p] || !g2.near[p]) continue;
        if (threat && !(ca[p] >= C_FOUR || cd[p] >= C_FOUR)) continue;
        out.push(p);
      }
      const va = g2.val[c], vd = g2.val[o];
      const sc = this.sc;
      for (const p of out) sc[p] = va[p] * 1.15 + vd[p];
      const lim = Math.min(out.length, threat ? width + 8 : width) + (c === 1 && g2.rule === "renju" ? 12 : 0);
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
      if (c === 1 && g2.rule === "renju") {
        let k = 0;
        for (const p of out) if (!g2.forbidden(p)) out[k++] = p;
        out.length = k;
      }
      if (out.length > width && !threat) out.length = width;
      else if (out.length > width + 8) out.length = width + 8;
      return out;
    }
    evaluate() {
      const g2 = this.g, c = g2.turn, o = 3 - c;
      const A = g2.cnt[c], D3 = g2.cnt[o];
      if (A[C_WIN]) return 6e3;
      const a = g2.tot[c], d = g2.tot[o];
      if (D3[C_WIN]) return a * 0.6 - d * 0.6 - (A[C_FOUR] || A[C_43] ? 250 : 650);
      return a * 1.25 - d + (A[C_43] ? 1500 : 0) + (A[C_33] && !D3[C_FOUR] ? 500 : 0) - (D3[C_43] ? 300 : 0);
    }
    search(depth, alpha, beta, ply) {
      this.tick();
      const g2 = this.g, c = g2.turn, o = 3 - c;
      if (g2.cnt[c][C_FIVE]) return WIN - ply;
      if (g2.n >= NN) return 0;
      const forced = g2.cnt[o][C_FIVE] > 0;
      if (!forced && g2.cnt[c][C_WIN]) {
        if (c === 2 || g2.rule !== "renju") return WIN - ply - 2;
      }
      if (depth <= 0 && !(forced && ply < 30)) return this.evaluate();
      const h = (g2.ha ^ c) & 262143;
      let tm = -1;
      if (this.ttK[h] === g2.hb) {
        tm = this.ttM[h];
        if (this.ttD[h] >= depth) {
          const v = this.ttV[h], f = this.ttF[h];
          if (f === 0 || f === 1 && v >= beta || f === 2 && v <= alpha) return v;
        }
      }
      const list2 = this.gen(ply, Math.max(5, this.width - ply));
      if (!list2.length) return forced ? -(WIN - ply - 1) : this.evaluate();
      if (tm >= 0) {
        const i = list2.indexOf(tm);
        if (i > 0) {
          list2.splice(i, 1);
          list2.unshift(tm);
        }
      }
      let best = -INF, bm = list2[0];
      const a0 = alpha;
      for (let i = 0; i < list2.length; i++) {
        const p = list2[i];
        g2.put(p);
        let v;
        try {
          const d = forced ? depth : depth - 1;
          v = i === 0 ? -this.search(d, -beta, -alpha, ply + 1) : -this.search(d, -alpha - 1, -alpha, ply + 1);
          if (i && v > alpha && v < beta) v = -this.search(d, -beta, -alpha, ply + 1);
        } finally {
          g2.take();
        }
        if (v > best) {
          best = v;
          bm = p;
        }
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      this.ttK[h] = g2.hb;
      this.ttV[h] = best;
      this.ttM[h] = bm;
      this.ttD[h] = depth;
      this.ttF[h] = best >= beta ? 1 : best <= a0 ? 2 : 0;
      return best;
    }
    /** 연속 사 공격. 첫 수 또는 -1 */
    vcf(depth) {
      const g2 = this.g, c = g2.turn, o = 3 - c;
      this.tick();
      if (g2.cnt[c][C_FIVE]) {
        for (let p = 0; p < NN; p++) if (g2.cls[c][p] === C_FIVE) return p;
      }
      if (depth <= 0) return -1;
      const must = g2.cnt[o][C_FIVE] > 0;
      const l = [];
      for (let p = 0; p < NN; p++) if (g2.cls[c][p] >= C_FOUR && !g2.b[p] && (!must || g2.cls[o][p] === C_FIVE) && g2.legal(p)) l.push(p);
      l.sort((a, b) => g2.val[c][b] - g2.val[c][a]);
      for (const p of l) {
        g2.put(p);
        let ok = false;
        try {
          if (g2.cnt[o][C_FIVE] === 0) {
            const bl = [];
            for (let q = 0; q < NN; q++) if (g2.cls[c][q] === C_FIVE && !g2.b[q]) bl.push(q);
            if (bl.length >= 2) ok = true;
            else if (bl.length === 1) {
              if (!g2.legal(bl[0])) ok = true;
              else {
                g2.put(bl[0]);
                try {
                  ok = this.vcf(depth - 1) >= 0;
                } finally {
                  g2.take();
                }
              }
            }
          }
        } finally {
          g2.take();
        }
        if (ok) return p;
      }
      return -1;
    }
    /** 사와 열린 삼을 섞은 강제 위협 연쇄 */
    vct(depth) {
      const g2 = this.g, c = g2.turn, o = 3 - c;
      this.tick();
      if (g2.cnt[c][C_FIVE]) return this.vcf(1);
      if (g2.cnt[o][C_FIVE] === 0 && g2.cnt[c][C_WIN]) {
        for (let p = 0; p < NN; p++) if (g2.cls[c][p] === C_WIN && g2.legal(p)) return p;
      }
      if (depth <= 0) return -1;
      const must = g2.cnt[o][C_FIVE] > 0, oppWin = g2.cnt[o][C_WIN] > 0;
      const l = [];
      for (let p = 0; p < NN; p++) {
        if (g2.b[p] || g2.cls[c][p] === 0) continue;
        if (must ? g2.cls[o][p] !== C_FIVE || g2.cls[c][p] === 0 : oppWin && g2.cls[c][p] < C_FOUR && g2.cls[c][p] !== C_43) continue;
        if (g2.legal(p)) l.push(p);
      }
      l.sort((a, b) => g2.val[c][b] - g2.val[c][a]);
      if (l.length > 10) l.length = 10;
      for (const p of l) {
        g2.put(p);
        let ok = true;
        try {
          if (g2.cnt[o][C_FIVE]) ok = false;
          else {
            const five = g2.cnt[c][C_FIVE] > 0;
            const rep = [];
            for (let q = 0; q < NN; q++) if (!g2.b[q] && (five ? g2.cls[c][q] === C_FIVE : g2.cls[c][q] >= C_FOUR || g2.cls[o][q] >= C_FOUR) && g2.legal(q)) rep.push(q);
            if (!five && !g2.cnt[c][C_WIN]) ok = false;
            for (const q of rep) {
              if (!ok) break;
              g2.put(q);
              try {
                if (this.vct(depth - 1) < 0) ok = false;
              } finally {
                g2.take();
              }
            }
          }
        } finally {
          g2.take();
        }
        if (ok) return p;
      }
      return -1;
    }
    reason(p) {
      const g2 = this.g, c = g2.turn, o = 3 - c, a = g2.cls[c][p], d = g2.cls[o][p];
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
      return g2.val[c][p] >= g2.val[o][p] ? "내 돌의 연결과 확장이 가장 좋습니다." : "상대 돌의 연결을 끊는 급소입니다.";
    }
    /** 쉬운 상대: 눈앞의 위협만 보고, 두 방향이 겹치는 공격은 자주 놓친다 */
    easy(ease, rng) {
      const g2 = this.g, c = g2.turn, o = 3 - c;
      let best = -1, bv = -INF;
      const shape = (p, k) => {
        let v = 0, open4 = false;
        for (let d = 0; d < 4; d++) {
          const s = g2.sh[k][p * 4 + d];
          v += VAL[s];
          if (s === OPEN4) open4 = true;
        }
        return { v, open4 };
      };
      const oops = rng.float() < slip(ease);
      if (oops) {
        const l = [];
        for (let p = 0; p < NN; p++) if (!g2.b[p] && g2.legal(p) && g2.cls[c][p] < C_FOUR && g2.cls[o][p] < C_FOUR) {
          let t = 0;
          for (const d of [-16, -15, -14, -1, 1, 14, 15, 16]) {
            const q = p + d;
            if (q >= 0 && q < NN && g2.b[q] && Math.abs(q % N - p % N) < 2) t++;
          }
          if (t) l.push(p);
        }
        if (l.length) return l[rng.int(l.length)];
      }
      let guard = false;
      for (let p = 0; p < NN; p++) if (!g2.b[p] && g2.near[p] && shape(p, o).open4) guard = true;
      let mine = -1;
      for (let p = 0; p < NN; p++) if (!g2.b[p] && g2.near[p] && shape(p, c).open4 && g2.legal(p)) mine = p;
      if (guard && rng.float() < (ease - 0.3) * 0.62) guard = false;
      if (mine >= 0 && rng.float() > ease * 0.6) return mine;
      const miss = rng.float() < ease * 0.9;
      for (let p = 0; p < NN; p++) {
        if (g2.b[p] || !g2.near[p] || !g2.legal(p)) continue;
        const a = shape(p, c), d = shape(p, o);
        if (guard && !(g2.cls[o][p] >= C_FOUR && (d.open4 || [0, 1, 2, 3].some((q) => g2.sh[o][p * 4 + q] === FOUR)))) continue;
        let v = Math.min(a.v, 260) * (1.1 - ease * 0.6) + (d.open4 ? guard ? 600 : 60 : Math.min(d.v, 260)) * (1 - ease * 0.35);
        if (!miss) v += g2.val[c][p] - a.v + (g2.val[o][p] - d.v);
        v *= 1 + (rng.float() - 0.5) * ease * 1.1;
        if (v > bv) {
          bv = v;
          best = p;
        }
      }
      return best;
    }
    think(o) {
      const t0 = now(), g2 = this.g, c = g2.turn, rng = new Rng(o.seed + g2.n * 7919), L = o.level;
      this.end = t0 + o.ms * (L >= 2 ? 0.92 : 1);
      this.nodes = 0;
      this.width = KEEP[L];
      const done = (move, value, cands, depth) => ({ move, value: Math.max(-1, Math.min(1, value)), cands, depth, nodes: this.nodes, ms: now() - t0 });
      const one = (p, v, d = 1) => done(p, v, [{ move: p, score: v, reason: this.reason(p) }], d);
      if (g2.n === 0) return done(112, 0, [{ move: 112, score: 0, reason: "중앙은 네 방향으로 뻗을 수 있는 첫 자리입니다." }], 0);
      if (g2.n === 1) {
        const p = g2.hist[0], x = p % N, y = p / N | 0, sx = x > 7 ? -1 : 1, sy = y > 7 ? -1 : 1;
        const opt = [[sx, sy], [0, sy], [sx, 0]].map(([a, b]) => (y + b) * N + x + a);
        const m = opt[o.exact ? 0 : rng.int(3)];
        return done(m, 0, opt.map((q) => ({ move: q, score: 0, reason: "첫 돌에 붙여 중앙 세력을 나눕니다." })), 0);
      }
      const base = this.gen(0, KEEP[L]).slice();
      if (!base.length) {
        for (let p = 0; p < NN; p++) if (g2.legal(p)) return one(p, -1);
        return done(-1, -1, [], 0);
      }
      const ez = o.exact ? 0 : o.ease ?? 0;
      if (ez > 0.3 && g2.cnt[c][C_FIVE] + g2.cnt[3 - c][C_FIVE] > 0 && rng.float() < slip(ez) * 0.6) {
        const p = this.easy(1, rng);
        if (p >= 0) return one(p, 0);
      }
      if (base.length === 1) return one(base[0], g2.cls[c][base[0]] === C_FIVE ? 1 : 0);
      const ease = o.exact ? 0 : o.ease ?? 0;
      if (ease && loose(ease, rng.float())) {
        const p = this.easy(ease, rng);
        if (p >= 0) return one(p, Math.tanh((g2.tot[c] - g2.tot[3 - c]) / 900));
      }
      let scored = base.map((p) => [p, g2.val[c][p] * 1.15 + g2.val[3 - c][p] - 1e4]);
      o.best?.(base[0], 0);
      let reached = 0;
      const guard = (f, share) => {
        const e = this.end;
        this.end = Math.min(e, now() + o.ms * share);
        const n2 = g2.n;
        try {
          f();
        } catch (x) {
          if (!(x instanceof Out)) throw x;
          while (g2.n > n2) g2.take();
        }
        this.end = e;
      };
      let k = -1;
      if (g2.cnt[3 - c][C_FIVE] === 0) {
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
        const cur2 = [];
        let alpha = -INF;
        const n2 = g2.n;
        const slack = o.exact || L < 2 ? 60 : 0;
        try {
          for (const [p] of scored) {
            g2.put(p);
            const v = -this.search(d - 1, -INF, -(alpha - slack - 1), 1);
            g2.take();
            cur2.push([p, v]);
            if (v > alpha) alpha = v;
          }
        } catch (x) {
          if (!(x instanceof Out)) throw x;
          while (g2.n > n2) g2.take();
          break;
        }
        cur2.sort((a, b) => b[1] - a[1]);
        scored = cur2;
        reached = d;
        o.best?.(cur2[0][0], Math.tanh(cur2[0][1] / 900));
        if (Math.abs(scored[0][1]) > WIN - 100) break;
      }
      if (L >= 2 && reached && scored[0][1] < WIN - 100) {
        this.end = Math.max(this.end, now() + o.ms * 0.08);
        for (let i = 0; i < Math.min(6, scored.length); i++) {
          let bad = false;
          g2.put(scored[i][0]);
          guard(() => {
            bad = this.vcf(L === 3 ? 14 : 7) >= 0;
          }, 0.04);
          g2.take();
          if (!bad) {
            if (i) scored.unshift(scored.splice(i, 1)[0]);
            break;
          }
        }
      }
      const top = scored[0][1];
      let pick3 = scored[0][0];
      if (!o.exact && L < 2 && Math.abs(top) < 5e3) {
        const pool2 = scored.filter((s) => top - s[1] <= (L === 0 ? 60 + ease * 300 : 25)).slice(0, L === 0 ? 3 : 2);
        pick3 = pool2[rng.int(pool2.length)][0];
      } else if (o.style === "complex" && Math.abs(top) < 5e3) {
        const pool2 = scored.filter((s) => top - s[1] <= 2);
        pool2.sort((a, b) => g2.val[c][b[0]] - g2.val[c][a[0]]);
        pick3 = pool2[0][0];
      }
      const nv = (v) => v > 5e3 ? 1 : v < -5e3 ? -1 : Math.tanh(v / 900);
      return done(pick3, nv(top), scored.slice(0, 3).map(([move, s]) => ({ move, score: nv(s), reason: this.reason(move) })), reached);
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
  var FORMATIONS = ["馬象馬象", "馬象象馬", "象馬馬象", "象馬象馬"];
  var FORMATION_KO = ["마상마상", "마상상마", "상마마상", "상마상마"];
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
      const da = a || k, db2 = b || k, leg = (r + a) * 9 + c + b;
      if (!on(r + a, c + b)) continue;
      const r1 = r + a + da, c1 = c + b + db2;
      if (on(r1, c1)) {
        const t = r1 * 9 + c1;
        MAJ[s].push([t, leg]);
        MAR[t].push([s, leg]);
      }
      const r2 = r1 + da, c2 = c1 + db2;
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
      const back2 = (row, side, form) => {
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
      back2(9, 1, cho);
      back2(0, 2, han);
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
      let n2 = 0;
      for (const s of this.seen) if (s === k) n2++;
      return n2;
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
      let n2 = 0;
      const b = this.b;
      for (let s = 0; s < S; s++) if (b[s] === side * 8 + CHA) for (const ray of RAY[s]) for (const t of ray) {
        if (b[t]) {
          if (b[t] >> 3 !== side) n2++;
          break;
        }
        n2++;
      }
      return n2;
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
    constructor(g2) {
      this.g = g2;
      for (const k of g2.seen) this.past.set(k, (this.past.get(k) ?? 0) + 1);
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
      const g2 = this.g, b = g2.b;
      let v = g2.score;
      v += (g2.mobility(1) - g2.mobility(2)) * 4;
      for (const side of [1, 2]) {
        let d = 0, atk = 0;
        const k = g2.king[side];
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
      return g2.turn === 1 ? v + 10 : -v + 10;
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
      const g2 = this.g, me = g2.turn, chk = g2.attacked(g2.king[me], 3 - me);
      let best = -INF2;
      if (!chk || q > 5) {
        best = this.evaluate();
        if (best >= beta || q > 9 || ply > 70) return best;
        if (best > alpha) alpha = best;
      }
      const l = this.buf[ply];
      g2.pseudo(l, !chk || q > 5);
      this.order(l, ply, 0);
      for (let i = 0; i < l.length; i++) {
        const m = this.pickNext(l, ply, i), cap = g2.b[to(m)];
        if (!chk && best + MV[cap & 7] + 120 < alpha && (cap & 7) !== KING) continue;
        g2.make(m);
        if (g2.attacked(g2.king[me], 3 - me)) {
          g2.unmake();
          continue;
        }
        let v;
        try {
          v = -this.quiesce(-beta, -alpha, ply + 1, q + 1);
        } finally {
          g2.unmake();
        }
        if (v > best) best = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return best === -INF2 ? -(MATE - ply) : best;
    }
    search(depth, alpha, beta, ply, nul) {
      this.tick();
      const g2 = this.g, me = g2.turn, chk = g2.attacked(g2.king[me], 3 - me);
      if (chk && ply < 24) depth++;
      if (depth <= 0) return this.quiesce(alpha, beta, ply, 0);
      const k = g2.key();
      if (this.path.includes(k) || (this.past.get(k) ?? 0) >= 2) return 0;
      let best = -INF2;
      if (g2.facing() && nul) {
        best = 0;
        if (best >= beta) return best;
        if (best > alpha) alpha = best;
      }
      const h = (g2.ha ^ me * 7989) & 524287;
      let tm = 0;
      if (this.ttK[h] === g2.hb) {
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
        g2.make(PASS);
        let v;
        try {
          v = -this.search(depth - 3, -beta, -beta + 1, ply + 1, false);
        } finally {
          g2.unmake();
        }
        if (v >= beta) return v;
      }
      const l = this.buf[ply];
      g2.pseudo(l);
      this.order(l, ply, tm);
      const a0 = alpha;
      let bm = 0, n2 = 0;
      this.path.push(k);
      try {
        for (let i = 0; i < l.length; i++) {
          const m = this.pickNext(l, ply, i), cap = g2.b[to(m)];
          g2.make(m);
          if (g2.attacked(g2.king[me], 3 - me)) {
            g2.unmake();
            continue;
          }
          n2++;
          let v;
          try {
            if (n2 === 1) v = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
            else {
              const red = depth >= 3 && n2 > 5 && !cap && !chk ? n2 > 24 && depth >= 5 ? 3 : n2 > 12 ? 2 : 1 : 0;
              v = -this.search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
              if (v > alpha && red) v = -this.search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
              if (v > alpha && v < beta) v = -this.search(depth - 1, -beta, -alpha, ply + 1, true);
            }
          } finally {
            g2.unmake();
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
      if (!n2) return chk ? -(MATE - ply) : this.evaluate();
      this.ttK[h] = g2.hb;
      this.ttV[h] = best;
      this.ttM[h] = bm;
      this.ttD[h] = depth;
      this.ttF[h] = best >= beta ? 1 : best <= a0 ? 2 : 0;
      return best;
    }
    reason(m, v) {
      const g2 = this.g, me = g2.turn;
      if (m === PASS) return "움직이면 손해라 한 수 쉽니다.";
      const was = g2.inCheck(), p = g2.b[from(m)] & 7, cap = g2.b[to(m)] & 7, threatened = g2.attacked(from(m), 3 - me);
      g2.make(m);
      const chk = g2.inCheck(), mate = chk && !g2.legalMoves().length;
      g2.unmake();
      const nm = (t, sd = me) => t === JOL ? sd === 1 ? "졸" : "병" : PNAME[t];
      const eul = (w2) => w2 + ("차포마사".includes(w2) ? "를" : "을");
      if (mate) return "외통입니다. 더 피할 곳이 없습니다.";
      if (was) return cap ? "장군을 건 기물을 잡거나 막아 궁을 지킵니다." : "장군을 벗어나는 가장 안전한 수입니다.";
      if (v > MATE - 200) return "외통으로 이어지는 수순입니다.";
      if (cap) return `상대 ${eul(nm(cap, 3 - me))} 잡는 교환이 이득입니다.`;
      if (chk) return "장군을 불러 상대 응수를 강제합니다.";
      if (threatened && p !== JOL) return `공격받는 ${eul(nm(p))} 안전하게 옮깁니다.`;
      if (g2.ply < 16 && (p === MA || p === SANG)) return `${eul(nm(p))} 전개해 다음 공격을 준비합니다.`;
      if (g2.ply < 16 && p === JOL) return "길을 열어 차의 활동 범위를 넓힙니다.";
      if (p === SA || p === KING) return "궁성의 수비 모양을 단단히 합니다.";
      if (p === CHA) return "차를 활동하기 좋은 줄로 옮깁니다.";
      return `${nm(p)}의 위치를 개선해 다음 위협을 만듭니다.`;
    }
    /** 쉬운 상대: 한 수 앞만 본다. 큰 기물을 잡히는 자리로 옮기지는 않지만, 공격받는 기물이나 공짜 기물을 놓칠 때가 있다 */
    easy(ease, rng, moves) {
      const g2 = this.g, me = g2.turn, op = 3 - me, oops = rng.float() < slip(ease), see = oops ? 0 : 1 - ease * 0.72, sgn = me === 1 ? 1 : -1, last = g2.moves.length ? g2.moves[g2.moves.length - 1] : PASS, lastTo = last === PASS ? -1 : to(last);
      const noticed = /* @__PURE__ */ new Map();
      for (let s = 0; s < S; s++) {
        const p = g2.b[s];
        if (p && p >> 3 === me && (p & 7) !== KING && g2.attacked(s, op)) noticed.set(s, rng.float() < ((p & 7) === CHA && !oops ? Math.max(see, 0.7) : see));
      }
      let best = moves[0], bv = -INF2;
      const base = g2.score;
      for (const m of moves) {
        const f = from(m), t = to(m), v = MV[g2.b[f] & 7], king = (g2.b[f] & 7) === KING, cap = g2.b[t] ? MV[g2.b[t] & 7] : 0;
        let r = 0;
        if (cap && (t === lastTo && !oops || rng.float() < see)) r += cap;
        if (!king && noticed.get(f)) r += v * 0.7;
        g2.make(m);
        const pos = (g2.score - base) * sgn - cap;
        if (!king && g2.attacked(t, op) && rng.float() < (oops ? 0.25 : 1 - ease * (v >= 1300 ? 0.15 : 0.42))) r -= v * (g2.attacked(t, me) ? 0.55 : 1);
        if (g2.inCheck()) r += 20 * (1 - ease);
        g2.unmake();
        r += pos * (1.2 - ease * 0.6) + rng.float() * (60 + ease * 190);
        if (r > bv) {
          bv = r;
          best = m;
        }
      }
      return best;
    }
    think(o) {
      const t0 = now(), g2 = this.g, me = g2.turn, L = o.level, rng = new Rng(o.seed + g2.ply * 7919);
      this.end = t0 + o.ms;
      const nv = (v) => v > MATE - 200 ? 1 : v < -MATE + 200 ? -1 : Math.tanh(v / 1100);
      const done = (move, v, c, d) => ({ move, value: nv(v), cands: c.slice(0, 3).map(([m, s]) => ({ move: m, score: nv(s), reason: this.reason(m, s) })), depth: d, nodes: this.nodes, ms: now() - t0 });
      const moves = g2.legalMoves();
      if (!moves.length) return done(PASS, -1, [[PASS, 0]], 0);
      const ez = o.exact ? 0 : o.ease ?? 0;
      if (!(ez > 0.4 && rng.float() < ez * 0.97)) for (const m of moves) {
        g2.make(m);
        const win = g2.inCheck() && !g2.legalMoves().length;
        g2.unmake();
        if (win) return done(m, MATE, [[m, MATE]], 1);
      }
      if (moves.length === 1 && g2.inCheck()) return done(moves[0], 0, [[moves[0], 0]], 1);
      let scored = moves.map((m) => {
        const c = g2.b[to(m)];
        return [m, c ? MV[c & 7] : 0];
      });
      scored.sort((a, b) => b[1] - a[1]);
      if (!o.exact && o.ease && loose(o.ease, rng.float())) {
        const m = this.easy(o.ease, rng, moves), v = (me === 1 ? 1 : -1) * g2.score;
        const r = done(m, v, [[m, v]], 1);
        r.resign = g2.ply > 30 && v < -1500 - 1500 * (1 - o.ease);
        return r;
      }
      o.best?.(scored[0][0], 0);
      let reached = 0;
      const ease = o.exact ? 0 : o.ease ?? 0, maxD = o.exact ? Math.max(4, DEPTH2[L]) : ease > 0.35 ? 1 : DEPTH2[L];
      const slack = ease ? 900 : o.exact ? 40 : GAP[L] + (o.style === "rook" || o.style === "safe" ? 6 : 0);
      for (let d = 1; d <= maxD; d++) {
        const cur2 = [];
        let alpha = -INF2;
        const ply = g2.ply;
        try {
          this.path = [g2.key()];
          for (const [m] of scored) {
            g2.make(m);
            const k = g2.key();
            let v;
            const rep = this.past.get(k) ?? 0;
            if (rep >= 2) v = 0;
            else v = -this.search(d - 1, -INF2, -(alpha - slack - 1), 1, true);
            if (rep === 1 && v > 60) v -= 50;
            g2.unmake();
            cur2.push([m, v]);
            if (v > alpha) alpha = v;
          }
        } catch (x) {
          if (!(x instanceof Out2)) throw x;
          while (g2.ply > ply) g2.unmake();
          this.path = [];
          break;
        }
        cur2.sort((a, b) => b[1] - a[1]);
        scored = cur2;
        reached = d;
        o.best?.(cur2[0][0], nv(cur2[0][1]));
        if (Math.abs(scored[0][1]) > MATE - 200) break;
      }
      const top = scored[0][1];
      let pick3 = scored[0][0];
      if (ease && Math.abs(top) < 2e4) {
        const lastTo = g2.moves.length && g2.moves[g2.moves.length - 1] !== PASS ? to(g2.moves[g2.moves.length - 1]) : -1, chk = g2.inCheck();
        let list2 = scored;
        if (!chk && rng.float() < ease * 0.6) {
          const q = scored.filter((s) => !g2.b[to(s[0])] || to(s[0]) === lastTo);
          if (q.length) list2 = q;
        }
        const t2 = list2[0][1], tol = 40 + ease * 190;
        let bv = -INF2;
        for (const [m, v] of list2) {
          if (t2 - v > tol) continue;
          const r = v + (rng.float() - 0.5) * 2 * ease * 230;
          if (r > bv) {
            bv = r;
            pick3 = m;
          }
        }
      } else if (!o.exact && Math.abs(top) < 2e4) {
        if (KEEP2[L] > 1) {
          const pool2 = scored.filter((s) => top - s[1] <= GAP[L]).slice(0, KEEP2[L]);
          pick3 = pool2[rng.int(pool2.length)][0];
        } else if (o.style === "rook" || o.style === "safe") {
          const val = (m) => {
            g2.make(m);
            const v = o.style === "rook" ? g2.mobility(me) : -g2.mobility(3 - me);
            g2.unmake();
            return v;
          };
          pick3 = scored.filter((s) => top - s[1] <= 6).map((s) => [s[0], val(s[0])]).sort((a, b) => b[1] - a[1])[0][0];
        }
      }
      return done(pick3, top, scored, reached);
    }
  };

  // src/engine/baduk.ts
  var PAT = new Uint8Array(1 << 16);
  {
    const src2 = ["XOX...???", "XO....?.?", "XO?X..x.?", ".O.X.....", "XO?O.o?o?", "XO?O.X???", "?X?O.Oooo", "OX?o.O???", "X.?O.?###", "OX?X.O###", "?X?x.O###", "?XOx.x###", "?OXX.O###"];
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
    const list2 = [...new Set(src2.flatMap((p) => sym.map((s) => s.map((i) => p[i]).join(""))))];
    for (let key = 0; key < 1 << 16; key++) {
      const v = new Array(9).fill(0);
      for (let i = 0; i < 8; i++) v[pos[i]] = key >> 2 * i & 3;
      if (!v.some((x) => x === 1) || !v.some((x) => x === 2)) continue;
      for (const me of [1, 2]) for (const p of list2) {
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
    constructor(n2) {
      this.n = n2;
      const w2 = this.w = n2 + 2, L = this.len = w2 * w2;
      this.c = new Uint8Array(L).fill(3);
      this.id = new Int16Array(L);
      this.nx = new Int16Array(L);
      this.ln = new Int32Array(L);
      this.ls = new Int32Array(L);
      this.lq = new Float64Array(L);
      this.cs = new Int16Array(L);
      this.emp = new Int16Array(n2 * n2);
      this.ei = new Int16Array(L);
      this.D = [-w2, -1, 1, w2];
      this.D8 = [-w2 - 1, -w2, -w2 + 1, -1, 1, w2 - 1, w2, w2 + 1];
      for (let y = 1; y <= n2; y++) for (let x = 1; x <= n2; x++) {
        const p = y * w2 + x;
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
    addL(g2, p) {
      this.ln[g2]++;
      this.ls[g2] += p;
      this.lq[g2] += p * p;
    }
    subL(g2, p) {
      this.ln[g2]--;
      this.ls[g2] -= p;
      this.lq[g2] -= p * p;
    }
    atari(g2) {
      return this.ln[g2] > 0 && this.ln[g2] * this.lq[g2] === this.ls[g2] * this.ls[g2];
    }
    lib1(g2) {
      return this.ls[g2] / this.ln[g2];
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
    remove(g2) {
      const k = this.c[g2];
      let s = g2, n2 = 0;
      const list2 = [];
      do {
        list2.push(s);
        s = this.nx[s];
      } while (s !== g2);
      for (const p of list2) {
        this.c[p] = 0;
        this.ei[p] = this.en;
        this.emp[this.en++] = p;
        this.ha ^= ZA3[p * 3 + k];
        this.hb ^= ZB3[p * 3 + k];
        n2++;
      }
      for (const p of list2) for (const d of this.D) {
        const q = p + d, v = this.c[q];
        if (v === 1 || v === 2) this.addL(this.id[q], p);
      }
      return n2;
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
      const g2 = this.id[p], r = [];
      let s = g2;
      do {
        for (const d of this.D) {
          const q = s + d;
          if (!this.c[q] && !r.includes(q)) {
            r.push(q);
            if (r.length >= max) return r;
          }
        }
        s = this.nx[s];
      } while (s !== g2);
      return r;
    }
    stones(p) {
      const g2 = this.id[p], r = [];
      let s = g2;
      do {
        r.push(s);
        s = this.nx[s];
      } while (s !== g2);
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
      const c = this.c, D3 = this.D8;
      return c[p + D3[0]] | c[p + D3[1]] << 2 | c[p + D3[2]] << 4 | c[p + D3[3]] << 6 | c[p + D3[4]] << 8 | c[p + D3[5]] << 10 | c[p + D3[6]] << 12 | c[p + D3[7]] << 14;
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
      const n2 = t.libs(p, 3).length;
      if (n2 >= 3) return m;
      if (n2 === 2 && !(depth < 58 && ladder(t, p, depth + 1))) return m;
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
    score(dead2) {
      const b = this.b, n2 = this.n, c = new Uint8Array(n2 * n2);
      let dB = 0, dW = 0;
      for (let i = 0; i < n2 * n2; i++) c[i] = b.c[b.pt(i)];
      for (const i of dead2) {
        if (c[i] === 1) dB++;
        else if (c[i] === 2) dW++;
        c[i] = 0;
      }
      const owner = new Int8Array(n2 * n2), mark = new Uint8Array(n2 * n2);
      let eb = 0, ew = 0, sb = 0, sw = 0;
      for (let i = 0; i < n2 * n2; i++) {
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
          const s = q[k], x = s % n2;
          for (const z2 of [x ? s - 1 : -1, x < n2 - 1 ? s + 1 : -1, s - n2, s + n2]) {
            if (z2 < 0 || z2 >= n2 * n2) continue;
            if (c[z2]) t |= c[z2];
            else if (!mark[z2]) {
              mark[z2] = 1;
              q.push(z2);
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
  function handicapPoints(n2, k) {
    if (k < 2) return [];
    const a = n2 === 9 ? 2 : 3, z2 = n2 - 1 - a, m = (n2 - 1) / 2;
    const P = (x, y) => y * n2 + x;
    const c = [P(z2, a), P(a, z2), P(z2, z2), P(a, a)], s = [P(a, m), P(z2, m), P(m, a), P(m, z2)];
    if (k <= 4) return c.slice(0, k);
    if (k === 5) return [...c, P(m, m)];
    if (k === 6) return [...c, s[0], s[1]];
    if (k === 7) return [...c, s[0], s[1], P(m, m)];
    if (k === 8) return [...c, ...s];
    return [...c, ...s, P(m, m)];
  }
  var Sim = class {
    constructor(n2) {
      this.n = n2;
      this.own = new Int32Array((n2 + 2) * (n2 + 2));
      this.amaf = new Int8Array((n2 + 2) * (n2 + 2));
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
              const z2 = q + e;
              if (c[z2] === o && b.atari(b.id[z2])) {
                const m2 = b.lib1(b.id[z2]);
                if (b.ok(m2)) return m2;
              }
            }
            const m = b.lib1(b.id[q]);
            if (b.ok(m)) {
              let free3 = 0;
              for (const e of b.D) {
                const z2 = m + e;
                if (!c[z2]) free3++;
                else if (c[z2] === k && b.id[z2] !== b.id[q] && !b.atari(b.id[z2])) free3 += 2;
                else if (c[z2] === o && b.atari(b.id[z2])) free3 += 2;
              }
              if (free3 >= 2) return m;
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
          const g2 = b.id[q];
          sz += b.cs[g2];
          if (!b.atari(g2)) {
            l++;
            if (b.ln[g2] > 4) return false;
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
    run(b, track2) {
      const max = b.n * b.n * 2 + 40;
      let t = b.moves + max;
      while (b.passes < 2 && b.moves < t) {
        const p = this.move(b), k = b.turn;
        if (track2 && p && !this.amaf[p]) this.amaf[p] = k;
        b.play(p);
      }
      let s = 0;
      for (let y = 1; y <= b.n; y++) for (let x = 1; x <= b.n; x++) {
        const p = y * b.w + x;
        let v = b.c[p];
        if (!v) {
          let m = 0;
          for (const d of b.D) {
            const z2 = b.c[p + d];
            if (z2 !== 3) m |= z2;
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
    constructor(g2) {
      this.g = g2;
      this.sim = new Sim(g2.n);
      this.komi = g2.komi;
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
        const g2 = b.id[p];
        if (done.has(g2)) continue;
        done.add(g2);
        const sz = b.cs[g2], near = !full && b.last && this.dist(b, p, b.last) > 9 + sz;
        if (near) continue;
        if (b.atari(g2)) {
          const l = b.lib1(g2);
          if (v === o) {
            const esc2 = escapes(b, p);
            add(l, (esc2 ? 9 : 3.5) + Math.min(14, sz * 2.2), `단수에 몰린 돌 ${sz}개를 따냅니다.`);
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
        let free3 = 0, own = 0;
        for (const d of b.D) {
          if (!b.c[p + d]) free3++;
          else if (b.c[p + d] === k) own++;
        }
        if (free3 <= 1) {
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
        const w2 = 0.5 + Math.max(-0.42, Math.min(0.42, e.s * 0.035));
        const pv = 10 + Math.min(20, Math.abs(e.s) * 2);
        return { m: e.p, v: 0, w: 0, av: 0, aw: 0, pv, pw: pv * w2, ch: null };
      });
      if (b.passes || !nd.ch.length || b.en < b.n * b.n * 0.3) nd.ch.push({ m: 0, v: 0, w: 0, av: 0, aw: 0, pv: 10, pw: b.passes ? 5 : 2, ch: null });
    }
    select(nd) {
      let best = nd.ch[0], bv = -1;
      const ln = Math.sqrt(Math.log(nd.v + 2));
      for (const c of nd.ch) {
        const n2 = c.v + c.pv, q = (c.w + c.pw) / n2;
        let val = q;
        if (c.av) {
          const r = c.aw / c.av, be = c.av / (c.av + n2 + n2 * c.av / 900);
          val = be * r + (1 - be) * q;
        }
        val += 0.12 * ln / Math.sqrt(n2);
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
      const S5 = this.sim;
      S5.amaf.fill(0);
      while (b.passes < 2) {
        if (!nd.ch) {
          if (d >= this.maxD || nd !== this.root && nd.v < (b.n > 13 ? 6 : 3)) break;
          this.expand(nd, b, Math.max(5, this.keep - d * 2), false);
        }
        const c = this.select(nd);
        col.push(b.turn);
        if (c.m && !S5.amaf[c.m]) S5.amaf[c.m] = b.turn;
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
      const sc = S5.run(b, true) - this.komi;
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
            for (const c of x.ch) if (c.m && S5.amaf[c.m] === k) {
              c.av++;
              if (win === k) c.aw++;
            }
          }
        }
      }
      return sc;
    }
    /** 모의 종국으로 본 각 점의 주인 (-1 백 ~ 1 흑) 과 사석 */
    ownership(count2, b = this.g.b) {
      const S5 = this.sim;
      S5.own.fill(0);
      const t = new Board(b.n);
      S5.rng = new Rng(4242);
      for (let i = 0; i < count2; i++) {
        t.copy(b);
        t.passes = 0;
        if (i & 1) {
          t.turn = 3 - t.turn;
          t.ko = 0;
          t.last = 0;
        }
        S5.run(t, false);
      }
      const r = new Float32Array(b.n * b.n);
      for (let i = 0; i < r.length; i++) r[i] = S5.own[b.pt(i)] / count2;
      return r;
    }
    dead(count2 = 240) {
      const b = this.g.b, ow = this.ownership(count2), r = [], done = /* @__PURE__ */ new Set();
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
      const g2 = this.g, b = g2.b, n2 = b.n, k = b.turn;
      const lim = n2 === 9 ? 2 : n2 === 13 ? 7 : 14;
      if (b.moves >= lim) return null;
      const P = (x, y) => y * b.w + x;
      if (b.last && b.c[b.last]) for (const d of b.D8) {
        const v = b.c[b.last + d];
        if (v === k) return null;
      }
      for (let i = 0; i < n2 * n2; i++) {
        const p = b.pt(i), v = b.c[p];
        if ((v === 1 || v === 2) && b.libs(p, 3).length < 3) return null;
      }
      const a = n2 === 9 ? 3 : 4;
      const z2 = n2 + 1 - a, m = (n2 + 1) / 2;
      if (n2 === 9) {
        if (b.moves === 0 && !g2.set.handicap) return [{ p: P(5, 5), why: "9줄에서는 천원이 네 귀를 함께 바라봅니다." }];
        if (b.moves === 1 && !b.c[P(5, 5)]) return [{ p: P(5, 5), why: "중앙을 먼저 차지해 균형을 맞춥니다." }];
        return null;
      }
      const corners = [[1, 1], [n2, n2], [n2, 1], [1, n2]], out = [], r = 7;
      const q = (cx, cy, x, y) => P(cx === 1 ? x : n2 + 1 - x, cy === 1 ? y : n2 + 1 - y);
      const inCorner = (cx, cy) => {
        const s = [];
        for (let y = 1; y < Math.min(r, m); y++) for (let x = 1; x < Math.min(r, m); x++) {
          const p = q(cx, cy, x, y);
          if (b.c[p]) s.push(p);
        }
        return s;
      };
      for (const [cx, cy] of corners) if (!inCorner(cx, cy).length) {
        const o = [[4, 4], [3, 4], [4, 3]][exact || k === 2 || n2 === 13 ? 0 : rng.int(3)];
        out.push({ p: q(cx, cy, o[0], o[1]), why: "비어 있는 귀를 먼저 차지합니다." });
      }
      if (out.length) return out;
      if (n2 === 13 && b.moves > 5) return null;
      for (const [cx, cy] of corners) {
        const s = inCorner(cx, cy);
        if (s.length !== 1) continue;
        const v = b.c[s[0]];
        for (const [x, y] of [[6, 3], [3, 6]]) {
          const p = q(cx, cy, x, y);
          if (!b.c[p] && this.empty(b, p, 2)) out.push({ p, why: v === k ? "귀를 굳혀 집과 안전을 함께 얻습니다." : "상대 귀에 날일자로 접근합니다." });
        }
      }
      if (n2 === 19) for (const [x, y] of [[m, 4], [4, m], [m, z2], [z2, m]]) {
        const p = P(x, y);
        if (this.empty(b, p, 3)) out.push({ p, why: "양쪽 귀의 세력을 잇는 변의 큰 자리입니다." });
      }
      return out.length ? out : null;
    }
    think(o) {
      const t0 = now(), g2 = this.g, b = g2.b, k = b.turn, L = o.level, rng = new Rng(o.seed + b.moves * 7919);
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
        const s = g2.score(this.dead(120)), d = (k === 1 ? 1 : -1) * (s.black - s.white);
        if (d > 0) return done(0, 1, [{ move: PASS, score: 1, reason: "더 둘 곳이 없고 집이 앞섭니다." }], 1);
      }
      this.root = { m: 0, v: 0, w: 0, av: 0, aw: 0, pv: 0, pw: 0, ch: null };
      this.expand(this.root, b, this.keep, true);
      const why = new Map(this.cands(b, true).map((e) => [e.p, e.why]));
      let ch = this.root.ch.filter((c) => c.m && g2.legal(b.ix(c.m)));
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
          const more = this.cands(b, true).filter((e) => !settled(e.p) && g2.legal(b.ix(e.p)) && !live.some((c) => c.m === e.p)).slice(0, this.keep);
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
    const g2 = build(s, moves);
    return g2.o ? new OmokAI(g2.o).think(opt) : g2.j ? new JanggiAI(g2.j).think(opt) : new BadukAI(g2.b).think(opt);
  }
  function deadStones(s, moves) {
    const g2 = build(s, moves);
    return new BadukAI(g2.b).dead(320);
  }

  // src/story.ts
  var REALMS = {
    shu: { name: "촉", han: "蜀", lord: "유비", tag: "의리로 세운 나라", color: "#1f6b4a", acts: ["의용군의 깃발", "떠도는 용", "형주와 익주", "마지막 북벌"], start: "복숭아밭의 맹세에서 오장원의 별까지, 유비 일행의 길을 따라간다.", end: "먼 길을 돌아온 군사가 복숭아나무 아래 앉는다. 빈 자리마다 술 한 잔, 가운데에는 마지막 기보 한 장. 의로 시작한 길은 그렇게 판 위에 남았다." },
    wei: { name: "위", han: "魏", lord: "조조", tag: "난세를 다스린 나라", color: "#2c4f86", acts: ["난세의 간웅", "중원의 주인", "북방과 장강", "위나라의 이름"], start: "낙양의 작은 관리에서 중원의 주인으로, 조조 진영의 길을 따라간다.", end: "위수의 바람이 잦아들고 군막의 등불이 하나씩 꺼진다. 난세를 끝내려던 사내의 뜻은 법과 밭과 시로 남았고, 군사는 마지막 돌을 거두며 고개를 숙인다." },
    wu: { name: "오", han: "吳", lord: "손권", tag: "장강이 지킨 나라", color: "#a03a26", acts: ["강동의 호랑이", "소패왕의 길", "적벽의 바람", "장강의 주인"], start: "강동의 호랑이 손견에서 손책과 손권까지, 장강을 지킨 이들의 길을 따라간다.", end: "강 위로 아침 안개가 걷히고 돛이 한꺼번에 오른다. 세 대가 지켜 낸 물길을 바라보며 군사는 기보를 강물에 띄운다. 물은 다 기억할 것이다." }
  };
  var SHU = [
    ["도원결의", "유비", "o", 28, 54, "복숭아 꽃잎이 술잔에 떨어진다. 세 사람은 의형제가 될 증인을 찾는다.", "그대가 놓는 다섯 번째 돌에 우리 맹세를 맡기겠소.", "의용군의 군기가 올라간다."],
    ["탁현의 의병", "장비", "o", 33, 66, "장터 마당에 장정들이 모였다. 장비가 술동이를 내려놓고 판을 편다.", "말은 됐고, 배짱부터 보자!", "장정 오백이 깃발 아래 모인다."],
    ["황건의 난", "장각", 9, 21, 21, "황건군이 마을과 우물 사이의 길을 끊었다.", "돌 하나 살리려다 마을을 잃지 마시오.", "피란길을 열어 낙양의 소식을 얻는다."],
    ["광종의 먹구름", "장보", "j", 11, 8, "산 위에서 북소리가 울리고 먹구름이 진영을 덮는다.", "바람도 내 편인데 어디로 나아가려느냐.", "구름이 걷히고 산길이 열린다."],
    ["안희현의 손님", "독우", "o", 31, 27, "감찰 나온 관리가 공을 세운 이의 자리를 빼앗으려 한다.", "빈손으로 온 자에게 내줄 자리는 없네.", "유비는 인수를 나무에 걸어 두고 길을 떠난다."],
    ["백마장군의 막사", "공손찬", 9, 40, 37.5, "옛 벗 공손찬이 흰 말 떼 사이에서 손을 흔든다.", "벗이라도 판 위에서는 봐주지 않네.", "말 서른 필과 추천장을 얻는다."],
    ["사수관의 술잔", "화웅", "j", 45, 27, "장수 여럿이 돌아오지 못했다. 데운 술이 아직 식지 않았다.", "다음은 누구냐. 이름이나 남겨라.", "술이 식기 전에 관문의 북이 멎는다."],
    ["호로관", "여포", "j", 36, 16, "연합군 앞에 붉은 말 한 필이 멈춰 선다.", "내 차가 나갈 길을 막아 보아라.", "성문이 열리고 동탁을 쫓는 연합군이 갈라진다."],
    ["북해 구원", "관해", "o", 55, 22, "북해성이 겹겹이 포위되었다. 한 사람이 화살 사이로 빠져나온다.", "성안의 곡식만 내놓으면 물러가마.", "포위가 풀리고 공융이 성문 밖까지 마중한다."],
    ["서주의 인수", "도겸", 9, 60, 34, "늙은 태수가 서주의 인수를 밀어 놓는다. 유비는 세 번 사양한다.", "이 땅을 지킬 그릇인지 한 판으로 보여 주시게.", "백성들이 길을 메우고 유비가 서주를 맡는다."],
    ["원문의 화살", "기령", "o", 43, 68, "여포가 화극을 멀리 세우고 화살 한 대로 싸움을 말리려 한다.", "화살이 맞더라도 내 돌은 물러서지 않소.", "화극이 울리고 두 군대가 물러난다."],
    ["소패의 밤", "고순", "j", 54, 63, "함진영이 소리 없이 성벽 아래에 섰다.", "내 군사는 칠백이지만 뚫지 못한 진이 없다.", "흩어진 형제들이 새벽길에서 서로를 부른다."],
    ["푸른 매실과 술", "조조", 13, 51, 48, "비가 쏟아지기 직전, 조조가 매실주를 따르며 영웅을 묻는다.", "천하의 영웅은 그대와 나뿐이 아니겠소?", "천둥소리에 젓가락을 떨어뜨린 유비가 허도를 벗어난다."],
    ["백문루", "진궁", "o", 40, 56, "물에 잠긴 하비성 누각에서 책사가 마지막 판을 청한다.", "계책이 없었던 것이 아니라 듣는 이가 없었소.", "진궁은 뒤돌아보지 않고 누각을 내려간다."],
    ["관도대전", "원소", 13, 56, 13, "오소의 군량 창고를 두고 두 군세가 맞선다.", "그 작은 돌로 내 보급선을 끊겠다는 말인가?", "북방의 균형이 깨지고 유비가 책사를 찾는다."],
    ["오관을 지나며", "공수", "j", 66, 22, "관우가 두 형수의 수레를 이끌고 첫 번째 관문에 닿는다.", "문서가 없으면 이 문은 열리지 않소.", "다섯 관문이 열리고 형제의 소식이 들린다."],
    ["단계를 건너다", "채모", 13, 51, 33, "잔칫상 뒤에 칼이 숨었다. 앞에는 물살 빠른 단계가 흐른다.", "술이 아직 남았는데 어디를 가십니까.", "적로가 물을 차고 올라 건너편 언덕에 선다."],
    ["삼고초려", "제갈량", "o", 40, 37, "세 번째 방문에야 초당의 문이 열린다.", "한 곳을 막아도 두 길이 남게 두어 보시지요.", "공명이 지도를 펴고 강동으로 가는 길을 짚는다."],
    ["박망파의 불", "하후돈", 13, 30, 47, "갈대숲 좁은 길로 적의 선봉이 들어선다. 공명의 첫 군령이다.", "허술한 진이로구나. 그대로 밀어붙여라!", "갈대가 타오르고 장수들이 공명에게 고개를 숙인다."],
    ["장판파", "장료", "j", 61, 43, "먼지가 걷히기 전에 피란민을 다리 너머로 보내야 한다.", "다리 하나로 이 추격을 버틸 수 있겠소?", "마지막 수레가 강을 건너고 오나라 사자가 도착한다."],
    ["강하의 사자", "노숙", 13, 71, 44, "조문을 핑계로 온 노숙이 은근히 형세를 살핀다.", "손을 잡으려면 먼저 속을 보여 주셔야지요.", "공명이 노숙의 배에 오른다."],
    ["강동의 설전", "장소", "o", 92, 67, "강동의 문사들이 줄지어 앉아 공명을 기다린다.", "신야도 잃은 분이 천하를 논하십니까?", "말문이 막힌 좌중을 지나 공명이 손권을 만난다."],
    ["적벽대전", "조조", "o", 86, 83, "동남풍이 불기 시작한다. 불화살을 쏠 신호가 필요하다.", "그대의 불씨보다 내 쇠사슬이 더 길다.", "불길이 함대를 가르고 형주를 둘러싼 협상이 시작된다."],
    ["남군의 빈 성", "조인", "j", 70, 72, "성루에 깃발만 나부낀다. 먼저 들어가는 쪽이 임자다.", "빈 성인 줄 알았다면 오산이오.", "조운이 성루에 올라 깃발을 바꾼다."],
    ["형주 담판", "주유", 13, 88, 46, "동맹의 잔이 식기도 전에 두 진영이 땅을 나눈다.", "강 하나를 내주면 그대는 무엇을 주겠소?", "서쪽 길을 확보하고 익주를 향한다."],
    ["장사의 노장", "황충", "j", 95, 31, "백발의 장수가 활시위를 튕기며 성문 위에 섰다.", "나이를 세지 말고 내 수를 세어 보게.", "황충이 활을 내려놓고 새 주인을 따른다."],
    ["감로사의 혼담", "손권", 13, 82, 57, "비단 휘장 뒤에 도부수가 숨었다. 차 향기만은 맑다.", "매부가 될 사람의 그릇을 보고 싶소.", "유비가 새 신부와 함께 강을 거슬러 오른다."],
    ["가맹관의 횃불", "마초", "o", 89, 21, "해가 져도 싸움이 끝나지 않아 횃불 수천 개가 걸렸다.", "밤이 깊었다고 물러설 줄 알았나!", "비단 마초가 창을 거두고 말에서 내린다."],
    ["익주 입성", "장임", "j", 76, 29, "좁은 산길 끝에 매복한 군사가 모습을 드러낸다.", "이 길에선 병력보다 순서가 중요하오.", "성도에 깃발을 세우고 한중으로 진군한다."],
    ["성도의 성문", "유장", 13, 70, 14, "성안에는 아직 곡식이 넉넉하다. 주인은 백성을 생각한다.", "더 싸울 수 있지만, 더 잃고 싶지는 않소.", "성문이 안에서 열리고 촉의 터전이 선다."],
    ["와구관의 술상", "장합", "j", 94, 9, "장비가 산 아래에서 술판을 벌였다. 적장이 산 위에서 내려다본다.", "취한 척하는 수에 넘어갈 내가 아니다.", "허수아비 뒤에서 함성이 일고 관문이 무너진다."],
    ["한중 공방", "하후연", "o", 81, 17, "정군산 봉화대에 마지막 횃불이 남았다.", "불을 붙일 틈이 한 번이라도 있을까?", "북쪽 관문을 장악하지만 형주에서 급보가 온다."],
    ["번성의 물길", "방덕", 13, 71, 30, "큰비에 강둑이 넘친다. 관을 메고 온 장수가 뗏목 위에 섰다.", "물러설 자리는 처음부터 만들지 않았소.", "일곱 군영이 물에 잠기고 관우의 이름이 천하를 울린다."],
    ["형주의 급보", "여몽", "o", 60, 44, "흰옷 입은 상인들의 배가 봉화대마다 멈춰 선다.", "봉화가 오르지 않는 밤은 처음이시겠지요.", "늦은 전령이 도착한다. 유비가 말없이 칼을 집는다."],
    ["이릉대전", "육손", "j", 68, 58, "이어진 진영에 불길이 번진다. 퇴로를 지켜야 한다.", "그대의 진은 길고 바람은 거세군.", "잔병을 수습해 귀환한다. 세월이 흘러 마지막 북벌이 시작된다."],
    ["일곱 번째 놓아줌", "맹획", "o", 55, 66, "남쪽 밀림의 왕이 일곱 번째 묶여 왔다가 다시 판 앞에 앉는다.", "이번에도 놓아주면 또 덤빌 텐데?", "맹획이 무릎을 꿇고 남쪽이 고요해진다."],
    ["천수의 기린아", "강유", 13, 41, 56, "공명의 계책을 읽어 낸 젊은 장수가 성문을 닫아걸었다.", "승상의 다음 수가 여기 아닙니까?", "공명이 평생의 배움을 전할 사람을 얻는다."],
    ["기산의 눈", "조진", "j", 40, 38, "눈 덮인 산길로 위군의 본대가 밀려온다.", "군량이 먼저 떨어지는 쪽은 그대들이다.", "눈밭에 빈 군막만 남고 위군이 물러난다."],
    ["진창성", "학소", "o", 36, 17, "작은 성 하나가 스무 날째 길을 막고 있다.", "천 명이면 충분하오. 얼마든지 오시오.", "성을 돌아 샛길이 뚫리고 북벌군이 위수에 닿는다."],
    ["오장원", "사마의", 19, 28, 29, "별이 지는 밤, 공명의 마지막 기보를 들고 위군의 진영에 들어선다.", "서두를 필요가 없소. 한 집의 무게를 알고 있으니.", "사마의가 길을 내준다. 귀환한 군사는 복숭아나무 아래 빈 자리에 기보를 놓는다."]
  ];
  var WEI = [
    ["오색 몽둥이", "건석", "o", 61, 43, "야간 통행을 어긴 권세가의 숙부가 성문 앞에 섰다.", "내가 누구 집안인지 알고도 막느냐?", "법은 사람을 가리지 않는다. 낙양이 조조의 이름을 기억한다."],
    ["영천의 들불", "장량", 9, 51, 48, "마른 풀밭에 진을 친 황건군이 바람을 등지고 있다.", "누런 하늘이 곧 온다. 비켜서라.", "들불이 진영을 삼키고 기병이 길을 연다."],
    ["칠성보도", "동탁", "o", 40, 37, "거울에 비친 칼날을 동탁이 보았다. 조조는 무릎을 꿇고 칼을 바친다.", "좋은 칼이로다. 그런데 왜 뽑아 들었느냐?", "말 한 필이 새벽 성문을 빠져나간다."],
    ["진류의 격문", "위홍", 9, 45, 27, "재산을 내놓겠다는 부호가 먼저 사람됨을 보자고 한다.", "돈은 있소. 맡길 사람을 찾을 뿐이지.", "격문이 퍼지고 제후들의 깃발이 모여든다."],
    ["형양의 추격", "서영", "j", 36, 16, "홀로 동탁을 뒤쫓던 조조가 강가에서 매복을 만난다.", "혼자서 쫓아온 용기만은 칭찬해 주마.", "조홍의 말을 얻어 탄 조조가 강을 건넌다."],
    ["동군의 산적", "우독", "o", 52, 14, "흑산의 무리가 고을을 비운 사이 본거지로 몰려든다.", "집을 비웠으니 주인이 바뀐 게지.", "산채가 먼저 무너지고 무리가 흩어진다."],
    ["청주병", "하의", 9, 66, 22, "굶주린 삼십만이 들판에 앉았다. 싸움보다 밥이 먼저다.", "먹여 준다면 그쪽 군사가 되겠소.", "청주병이 조조의 깃발 아래 들어온다."],
    ["서주 원정", "도겸", "j", 71, 38, "아버지의 원수를 갚겠다는 군대가 서주로 향한다.", "노여움으로 둔 수는 오래가지 못하오.", "성 하나를 앞두고 본진에서 급보가 온다."],
    ["복양의 불길", "여포", "j", 80, 52, "불붙은 들보 아래에서 여포가 조조를 찾아 말을 몬다.", "조조는 어디 있느냐!", "수염을 그을린 조조가 웃으며 군막으로 돌아온다."],
    ["허도로 가는 길", "양봉", 9, 89.5, 44, "굶주린 천자의 수레가 폐허가 된 낙양에 멈춰 있다.", "천자를 모시는 공은 나누기 어렵소.", "수레가 허도에 들고 조조가 명분을 얻는다."],
    ["완성의 밤", "장수", "j", 54, 63, "항복한 성에서 밤중에 불길이 오른다. 전위가 문을 지킨다.", "참는 데에도 끝이 있는 법이오.", "충신을 잃은 조조가 오래도록 제사를 지낸다."],
    ["독한 책사", "가후", "o", 43, 68, "쫓으면 지고, 지고 나서 쫓으면 이긴다는 사람이 있다.", "이기는 길보다 살아남는 길이 먼저지요.", "가후가 조조의 막사에 자리를 얻는다."],
    ["하비의 물", "진궁", 13, 33, 66, "두 강의 물이 성벽을 적신다. 옛 벗이 성루에 서 있다.", "그때 그대를 떠난 것을 후회하지 않소.", "성문이 열리고 조조가 벗의 가족을 거둔다."],
    ["함진영", "고순", "j", 28, 54, "칠백의 정예가 마지막 문을 지키고 있다.", "주인을 고르지는 못해도 배신하지는 않는다.", "고순이 입을 다문 채 깃발을 내린다."],
    ["백마의 선봉", "안량", "o", 40, 56, "황하 건너 원소군의 선봉이 천막을 세웠다.", "조조의 장수가 이리도 적은가.", "붉은 말이 진을 가르고 백마의 포위가 풀린다."],
    ["연진의 미끼", "문추", 13, 31, 27, "길에 버린 군마와 수레를 보고 적의 대열이 흐트러진다.", "주울 것이 많으니 싸움이 쉽겠구나.", "흩어진 기병 사이로 조조의 칼날이 들어간다."],
    ["관도의 망루", "저수", "j", 21, 21, "흙산과 망루에서 화살이 비처럼 쏟아진다.", "시간은 식량 많은 쪽의 편입니다.", "벽력거가 망루를 무너뜨린다."],
    ["오소의 밤", "순우경", "o", 36, 16, "원소의 깃발을 든 기병 오천이 밤길을 달린다.", "이 깊은 밤에 누가 온단 말이냐. 술이나 따라라.", "곡식이 타는 불빛이 사십 리 밖에서도 보인다."],
    ["관도 결전", "원소", 13, 52, 24, "칠십만과 칠만. 무너지는 쪽은 많은 쪽이다.", "하늘이 어찌 네놈의 편을 든단 말이냐!", "원소가 팔백 기만 데리고 강을 건넌다."],
    ["창정의 배수진", "원상", "j", 60, 34, "물을 등지고 선 군사들은 물러설 곳이 없다.", "아버지의 땅은 내가 지킨다.", "하북의 형제들이 서로를 의심하기 시작한다."],
    ["업성의 수로", "심배", 13, 56, 13, "성 둘레에 판 얕은 도랑이 하룻밤 사이 강이 된다.", "내 주인은 북쪽에 계시오.", "업성이 열리고 조조가 원소의 무덤에 절한다."],
    ["남피의 겨울", "원담", "j", 70, 14, "언 강을 깨며 배가 나아간다. 맏아들이 마지막 성에 남았다.", "동생보다 너에게 지는 것이 낫겠구나.", "하북 네 고을이 하나의 깃발 아래 모인다."],
    ["백랑산", "답돈", "o", 81, 17, "모래바람 속에서 오환의 기병이 끝없이 나타난다.", "여기까지 온 한나라 군대는 네가 처음이다.", "장료가 산을 내려오고 북방이 조용해진다."],
    ["양양의 항복", "채모", 13, 94, 9, "싸우기도 전에 항복 문서가 먼저 도착했다.", "수군은 제가 맡아야 쓸모가 있을 겁니다.", "형주의 배 천 척이 조조의 것이 된다."],
    ["장판의 흰 말", "조운", "j", 91, 25, "흰옷의 장수가 갓난아이를 품고 진중을 가른다.", "길을 비켜라. 내게는 시간이 없다.", "조조가 활을 거두게 하고 그 이름을 묻는다."],
    ["적벽의 연기", "주유", "o", 76, 29, "동남풍이 분다. 쇠사슬로 묶은 배는 움직이지 못한다.", "북쪽 사람은 물 위의 바람을 모르지요.", "불길 속에서도 조조는 살아남을 길을 찾는다."],
    ["화용도", "관우", 13, 71, 39, "진흙길 끝에 청룡도를 든 옛 은인이 서 있다.", "오늘은 옛정을 말하지 마시오.", "관우가 말머리를 돌리고 조조가 고개를 숙인다."],
    ["동관의 추격", "마초", "j", 68, 58, "수염 긴 자가 조조라는 외침이 등 뒤에서 들린다.", "수염을 잘랐다고 모를 줄 아느냐!", "조조가 강을 건너며 크게 웃는다."],
    ["위수의 얼음성", "한수", "o", 81, 65, "모래에 물을 부어 하룻밤 만에 성을 쌓았다.", "옛이야기만 나누자던 사람이 무섭구려.", "편지 한 장이 두 장수를 갈라놓는다."],
    ["합비의 팔백", "손권", 13, 86, 83, "십만 대군 앞에 팔백 명의 결사대가 소고기를 나눠 먹는다.", "팔백으로 나를 막겠다고?", "강동에서는 장료의 이름에 아이가 울음을 그친다."],
    ["유수의 깃털", "감녕", "j", 95, 31, "거위 깃을 꽂은 백 명의 기병이 한밤중 진영에 뛰어든다.", "술 한 사발이면 백 명으로 충분하다.", "새벽이 되어서야 조조가 진영을 다시 세운다."],
    ["한중의 노장", "황충", "o", 88, 46, "늙은 장수가 산등성이에서 기다리고 있다.", "젊은 군사가 먼저 지치는 법이지.", "식량고를 지켜 낸 군사가 재를 털고 일어난다."],
    ["닭갈비", "법정", 13, 72, 52, "버리자니 아깝고 먹자니 살이 없다. 산 위에서 책사가 웃는다.", "그 땅을 붙들수록 손해가 커지실 텐데요.", "조조가 군사를 거두고 더 큰 판을 본다."],
    ["번성의 물", "관우", "j", 60, 44, "성벽이 물에 잠기기까지 널빤지 두 장 높이가 남았다.", "물이 차면 성도 배와 다르지 않소.", "서황의 군대가 닿고 물이 빠지기 시작한다."],
    ["일곱 걸음의 시", "조식", "o", 54, 63, "아우가 일곱 걸음을 걷는 동안 형은 잔을 내려놓지 못한다.", "같은 뿌리에서 난 돌끼리 왜 이리 급합니까.", "조비가 고개를 돌리고 눈물을 감춘다."],
    ["광릉의 거짓 성", "서성", 13, 43, 68, "하룻밤 사이 강 건너에 수백 리 성벽이 솟았다.", "안개가 걷힐 때까지 들여다보시지요.", "위나라의 배가 돌아가고 강은 그대로 흐른다."],
    ["가정의 산", "마속", "j", 28, 54, "물길을 버리고 산 위에 진을 친 장수가 있다.", "높은 곳에 서면 이긴다고 병서에 적혀 있소.", "산 아래 물길이 막히고 북벌군이 물러난다."],
    ["빈 성의 거문고", "제갈량", "o", 18, 42, "활짝 열린 성문 안에서 거문고 소리가 들린다.", "들어오셔도 좋습니다. 차가 식기 전에.", "사마의가 오래 듣다가 군사를 돌린다."],
    ["기산의 대치", "강유", 13, 11, 8, "승상의 뒤를 이을 장수가 산길마다 깃발을 세웠다.", "승상께서 못 두신 수를 제가 두겠습니다.", "긴 대치 끝에 계절이 바뀐다."],
    ["오장원의 가을", "제갈량", 19, 28, 29, "가을바람이 깃발을 흔든다. 수레 위의 사람은 기침을 감춘다.", "이 판이 끝나면, 천하는 누가 돌보겠습니까.", "큰 별이 지고, 이긴 사람도 말이 없다."]
  ];
  var WU = [
    ["전당강의 해적", "호옥", "o", 86, 83, "열일곱 살 손견이 강가 언덕에 홀로 섰다. 해적들이 재물을 나누고 있다.", "꼬마야, 군사가 더 있는 척하는 게냐?", "해적이 짐을 버리고 달아난다. 강동이 호랑이의 이름을 듣는다."],
    ["완성의 성벽", "한충", 9, 93, 66, "황건 잔당이 성벽 위에서 돌을 굴린다.", "올라올 수 있으면 올라와 보시지.", "손견이 가장 먼저 성벽을 넘는다."],
    ["양인의 매복", "화웅", "j", 83, 62, "붉은 두건을 나뭇가지에 걸어 두고 손견이 숲에 몸을 숨긴다.", "붉은 두건만 쫓으면 된다!", "빈 두건을 쫓던 적장이 숲에서 길을 잃는다."],
    ["낙양의 잿더미", "이각", "o", 70, 72, "불탄 궁궐의 우물에서 오색 빛이 새어 나온다.", "혼인으로 끝낼 일을 칼로 끝내려는가.", "우물 속에서 옥새를 건져 올린다."],
    ["군량의 약속", "원술", 9, 88, 46, "앞에서는 피 흘리고 뒤에서는 곡식을 쥐고 있다.", "곡식은 내 창고에 있다. 말을 가려서 하게.", "손견이 밤새 말을 달려 약속을 받아 낸다."],
    ["현산의 화살", "황조", "j", 95, 31, "대나무 숲이 흔들린다. 호랑이가 너무 깊이 들어왔다.", "산길에서는 호랑이도 표적일 뿐이지.", "어린 손책이 아버지의 깃발을 받아 든다."],
    ["옥새와 군사", "원술", "o", 76, 29, "손책이 옥새를 내려놓고 아버지의 옛 군사를 청한다.", "도장 하나에 삼천이라, 비싸지 않군.", "정보와 황개, 한당이 젊은 주인 앞에 모인다."],
    ["우저의 나루", "장영", 9, 71, 39, "강을 건너는 첫 배에 불화살이 떨어진다.", "이 나루에는 주인이 있다.", "우저의 군량을 얻고 강동에 발을 디딘다."],
    ["신정령의 호적수", "태사자", "j", 68, 58, "정찰 나온 두 장수가 고갯마루에서 마주친다. 둘 다 물러나지 않는다.", "손책이 누구냐. 나와서 겨뤄 보자.", "서로의 투구와 창을 빼앗은 두 사람이 웃는다."],
    ["곡아 입성", "유요", 9, 54, 63, "성 하나만 남기고 강동의 길이 모두 열렸다.", "젊은이, 바람이 늘 등 뒤에서 불지는 않네.", "닭 한 마리 건드리지 않는 군대를 백성이 반긴다."],
    ["동오의 덕왕", "엄백호", "o", 43, 68, "스스로 왕이라 부르는 자가 강동을 반으로 나누자고 한다.", "반씩 나누면 싸울 일이 없지 않나.", "손책이 웃으며 방석을 벤다."],
    ["회계의 태수", "왕랑", 13, 33, 66, "학식 높은 태수가 성문을 굳게 걸었다.", "명분 없는 군대에 문을 열 수는 없소.", "군량고를 먼저 얻고 성이 열린다."],
    ["산월의 골짜기", "조무", "j", 28, 54, "안개 낀 골짜기마다 북소리가 다르게 들린다.", "산의 길은 산사람이 정한다.", "산월의 젊은이들이 강동의 병사가 된다."],
    ["빈 완성", "유훈", "o", 40, 56, "곡식을 꾸러 떠난 사이 성문이 비었다.", "잠깐 비운 사이에 이럴 수가!", "손책이 완성에 들어서며 교공의 집을 묻는다."],
    ["거문고 한 줄", "주유", 13, 51, 48, "잘못 짚은 음 하나에 주유가 고개를 돌린다.", "벗이여, 한 수 틀리면 바로 돌아보겠네.", "두 벗이 나란히 강동의 미래를 그린다."],
    ["사냥터의 그림자", "허공", "j", 40, 37, "사슴을 쫓던 손책의 뒤로 낯선 세 사람이 다가온다.", "주인의 글월을 대신 전하러 왔소.", "소패왕이 아우의 손에 인수를 쥐여 준다."],
    ["울음을 그치고", "장소", "o", 31, 27, "어린 손권이 관 앞에서 일어나지 못한다.", "지금이 우실 때입니까. 말에 오르십시오.", "손권이 말에 올라 군사를 둘러본다."],
    ["하구의 포위", "황조", 13, 21, 21, "아버지의 원수가 강어귀를 지키고 있다.", "네 아비도 이 물을 건너지 못했다.", "배 두 척을 묶은 쇠사슬이 끊어진다."],
    ["방울 소리", "소비", "j", 36, 16, "적장 하나가 벗을 살리려 몰래 길을 일러 준다.", "그 사람은 여기 있을 그릇이 아니오.", "강바람을 타고 방울 소리가 다가온다."],
    ["비단 돛의 사내", "감녕", 13, 56, 13, "허리에 방울을 찬 사내가 비단 돛을 내리고 찾아온다.", "나를 쓸 줄 아는 주인인지 봐야겠소.", "강동이 가장 거친 칼 한 자루를 얻는다."],
    ["공명의 부채", "제갈량", "o", 70, 14, "손님이 웃으며 항복을 권한다. 좌중이 술렁인다.", "대장부라면 어찌 남의 밑에 서겠습니까.", "손권이 책상 모서리를 베고 결전을 정한다."],
    ["군영회", "장간", 13, 81, 17, "옛 벗이 술에 취한 척 편지를 훔쳐본다.", "오늘은 옛정만 나누러 왔다네.", "거짓 편지가 강을 건너고 적의 수군 도독이 사라진다."],
    ["쓰라린 매", "황개", "j", 91, 25, "늙은 장수가 스스로 매를 청한다. 병사들은 눈을 돌린다.", "이 늙은 몸이 마지막으로 쓸모가 있겠습니다.", "거짓 항복 문서가 조조에게 닿는다."],
    ["사슬의 계책", "방통", "o", 76, 29, "배멀미에 시달리는 군대에 못생긴 선비가 처방을 건넨다.", "배를 이으면 땅과 같지요. 불만 아니라면.", "천 척의 배가 하나로 묶인다."],
    ["동남풍을 기다리며", "노숙", 13, 61, 43, "모든 것이 갖추어졌다. 바람 하나만 빼고.", "바람이 오지 않으면 무엇으로 이기겠소?", "깃발 끝이 서북쪽으로 펄럭인다."],
    ["적벽의 불", "조조", "o", 86, 83, "마른 풀을 실은 배 스무 척이 어둠 속에서 돛을 올린다.", "항복하러 오는 배치고는 너무 빠르구나.", "장강이 붉게 타오르고 강동이 살아남는다."],
    ["남군의 독화살", "조인", "j", 72, 57, "성문 안쪽에서 쇠뇌가 한꺼번에 울린다.", "도독께서 친히 오셨으니 대접해야지.", "주유가 상처를 감추고 말에 오른다."],
    ["유비의 혼례", "유비", 13, 88, 46, "누이의 혼례상 아래 계책이 숨어 있다.", "손님으로 와서 가족이 되었구려.", "강 위의 배를 바라보며 주유가 이를 악문다."],
    ["소요진", "장료", "j", 93, 67, "다리가 끊겼다. 뒤에서는 팔백 기병이 달려온다.", "보라색 수염이 손권이다. 놓치지 마라!", "손권의 말이 끊어진 다리를 뛰어넘는다."],
    ["유수의 봄물", "조조", 13, 94, 9, "안개 낀 강 위로 손권이 직접 배를 몰고 나온다.", "아들을 낳으려면 손권 같아야지.", "봄물이 불어나고 조조가 군사를 거둔다."],
    ["칼 한 자루의 잔치", "관우", "j", 28, 29, "작은 배 한 척에 칼 한 자루만 싣고 관우가 온다.", "술자리에서 땅 이야기는 하지 맙시다.", "상수를 경계로 두 나라가 다시 선을 긋는다."],
    ["흰옷의 배", "미방", "o", 40, 37, "상인으로 꾸민 병사들이 노를 젓는다. 갑판 아래 갑옷이 쌓였다.", "이 밤에 장삿배가 왜 이리 많은가.", "봉화 하나 오르지 못하고 성문이 열린다."],
    ["눈 비비고 본 벗", "여몽", 13, 28, 54, "글을 모르던 장수가 사흘 만에 다른 사람이 되었다.", "선비는 사흘이면 눈을 비비고 봐야지요.", "여몽이 병든 몸으로 마지막 계책을 맡긴다."],
    ["맥성의 겨울", "관우", "o", 43, 68, "눈 내리는 작은 성에 깃발 하나가 남았다.", "옥은 부서져도 흰빛을 잃지 않소.", "승리한 군영에서 아무도 노래하지 않는다."],
    ["강 북쪽의 군대", "황권", 13, 54, 63, "유비의 분노가 강을 따라 내려온다. 북쪽 기슭에도 군사가 있다.", "물길을 거스르는 군대가 어느 쪽이겠소.", "육손이 장수들의 불평을 들으며 때를 기다린다."],
    ["칠백 리 불길", "유비", "j", 61, 43, "한여름 숲 그늘에 마흔 개의 영채가 이어졌다.", "아우들을 만나러 가는 길이다. 비켜라.", "불길이 칠백 리를 달리고 육손이 군사를 멈춘다."],
    ["돌무더기의 바람", "제갈량", "o", 71, 30, "강가의 돌무더기 사이에서 파도 소리가 난다. 길이 보이지 않는다.", "들어오는 문은 여럿이나 나가는 문은 하나입니다.", "한 노인이 길을 일러 주고 육손이 군사를 돌린다."],
    ["유수성의 젊은 장수", "조인", 13, 88, 46, "성을 지키는 군사는 오천뿐이다. 젊은 주환이 깃발을 눕힌다.", "겁먹은 깃발이로군. 그대로 건너라.", "강기슭에서 매복이 일어나고 위군이 물러난다."],
    ["석정의 머리카락", "조휴", "j", 70, 72, "주방이 머리카락을 잘라 거짓 맹세를 믿게 한다.", "머리카락까지 자른 자를 의심할 수는 없지.", "세 갈래 군사가 골짜기를 닫는다."],
    ["장강의 주인", "사마의", 19, 86, 83, "황제의 자리에 오르기 전날 밤, 위나라에서 말 없는 사신이 왔다.", "강은 흐르고 사람은 늙지요. 나는 기다릴 줄 압니다.", "새벽 물안개 사이로 강동의 돛이 모두 오른다."]
  ];
  var conv = (rows) => rows.map(([title, rival, g2, x, y, intro, line, outro], i) => ({
    no: i + 1,
    title,
    rival,
    game: g2 === "o" ? "omok" : g2 === "j" ? "janggi" : "baduk",
    size: typeof g2 === "number" ? g2 : g2 === "o" ? 15 : 0,
    level: Math.floor(i / 10),
    power: 0.5 + i % 10 / 18,
    x,
    y,
    intro,
    line,
    outro,
    boss: i % 10 === 9
  }));
  var stageOf = (r, no, game) => {
    const s = STAGES[r][no - 1];
    return { ...s, game, size: game === "omok" ? 15 : game === "janggi" ? 0 : no <= 10 ? 9 : no < 40 ? 13 : 19 };
  };
  var STAGES = { shu: conv(SHU), wei: conv(WEI), wu: conv(WU) };
  var BANNER = { 수경선생: "水", 유비: "劉", 장비: "張", 장각: "張", 장보: "張", 독우: "督", 공손찬: "公", 화웅: "華", 여포: "呂", 관해: "管", 도겸: "陶", 기령: "紀", 고순: "高", 조조: "曹", 진궁: "陳", 원소: "袁", 공수: "孔", 채모: "蔡", 제갈량: "諸", 하후돈: "夏", 장료: "張", 노숙: "魯", 장소: "張", 조인: "曹", 주유: "周", 황충: "黃", 손권: "孫", 마초: "馬", 장임: "張", 유장: "劉", 장합: "張", 하후연: "夏", 방덕: "龐", 여몽: "呂", 육손: "陸", 맹획: "孟", 강유: "姜", 조진: "曹", 학소: "郝", 사마의: "司", 건석: "蹇", 장량: "張", 동탁: "董", 위홍: "衛", 서영: "徐", 우독: "于", 하의: "何", 양봉: "楊", 장수: "張", 가후: "賈", 안량: "顏", 문추: "文", 저수: "沮", 순우경: "淳", 원상: "袁", 심배: "審", 원담: "袁", 답돈: "蹋", 조운: "趙", 관우: "關", 한수: "韓", 감녕: "甘", 법정: "法", 조식: "曹", 서성: "徐", 마속: "馬", 호옥: "胡", 한충: "韓", 이각: "李", 원술: "袁", 황조: "黃", 장영: "張", 태사자: "太", 유요: "劉", 엄백호: "嚴", 왕랑: "王", 조무: "祖", 유훈: "劉", 허공: "許", 소비: "蘇", 장간: "蔣", 황개: "黃", 방통: "龐", 미방: "糜", 황권: "黃", 조휴: "曹" };
  var SHU_M = ["유비", "장비", "제갈량", "관우", "황충", "마초", "조운", "강유", "방통", "법정", "마속"];
  var WU_M = ["손권", "주유", "노숙", "여몽", "육손", "장소", "황개", "감녕", "서성", "태사자"];
  var WEI_M = ["조조", "하후돈", "하후연", "장료", "조인", "장합", "방덕", "조진", "학소", "사마의", "조식", "조휴", "가후"];
  var bannerColor = (n2) => SHU_M.includes(n2) ? "#1f6b4a" : WU_M.includes(n2) ? "#a03a26" : WEI_M.includes(n2) ? "#2c4f86" : ["장각", "장보", "장량", "관해", "하의", "한충"].includes(n2) ? "#a67a14" : n2 === "여포" ? "#7a1f2b" : "#4b3f52";
  var styleOf = (n2) => n2 === "여포" ? "rook" : n2 === "제갈량" ? "complex" : n2 === "사마의" ? "safe" : "";
  var STYLE_TEXT = { rook: "비슷한 수라면 차의 활동을 넓힌다", complex: "비슷한 수라면 복합 위협을 고른다", safe: "비슷한 수라면 안전과 실리를 고른다", "": "형세에 따라 고르게 둔다" };
  var FREE_RIVALS = ["유비", "관우", "장비", "제갈량", "조운", "황충", "마초", "조조", "장료", "하후돈", "사마의", "손권", "주유", "여몽", "육손", "여포", "원소", "동탁", "장각", "맹획"];

  // src/ui/town.ts
  var CATS = [["make", "수입"], ["home", "건물"], ["wall", "성벽"], ["land", "길과 물"], ["tree", "꽃과 나무"], ["deco", "장식"]];
  var g = (id, name, cat2, s, cost, pros2, lv, note, x = {}) => ({ id, name, cat: cat2, s, cost, pros: pros2, lv, note, ...x });
  var GOODS = [
    g("field", "논밭", "make", [2, 2], 150, 2, 1, "곡식을 거두는 너른 밭", { inc: 3, max: 6, flat: true }),
    g("farm", "농가", "make", [2, 2], 300, 4, 1, "닭을 치고 짚을 쌓는 집", { inc: 5, max: 4 }),
    g("tea", "차밭", "make", [2, 2], 500, 4, 2, "푸른 찻잎이 자라는 이랑", { inc: 6, max: 4, flat: true }),
    g("market", "장터", "make", [2, 2], 800, 7, 2, "과일과 그릇을 파는 좌판", { inc: 10, max: 3 }),
    g("inn", "주막", "make", [2, 2], 900, 8, 2, "길손이 쉬어 가는 이층집", { inc: 10, max: 2 }),
    g("smith", "대장간", "make", [2, 2], 1400, 9, 3, "창검과 농기구를 벼리는 곳", { inc: 14, max: 2 }),
    g("cart", "상단 수레", "make", [1, 2], 1500, 6, 3, "먼 고을과 장사하는 수레", { inc: 14, max: 2 }),
    g("silk", "비단집", "make", [2, 2], 2200, 12, 4, "물들인 비단을 말리는 마당", { inc: 18, max: 2 }),
    g("ding", "청동 세발솥", "make", [1, 1], 2500, 10, 4, "풍년을 비는 향이 오르는 솥", { inc: 18, max: 1 }),
    g("toad", "황금 두꺼비", "make", [1, 1], 3200, 10, 4, "재물을 부른다는 두꺼비", { inc: 22, max: 1 }),
    g("giwon", "기원", "make", [3, 3], 5e3, 25, 5, "고수들이 모여 바둑을 두는 집", { inc: 34, max: 1 }),
    g("mint", "주전소", "make", [3, 3], 9e3, 30, 7, "엽전을 찍어 내는 관청", { inc: 55, max: 1 }),
    g("choga", "초가집", "home", [1, 1], 100, 2, 1, "볏짚을 얹은 작은 집"),
    g("giwa", "기와집", "home", [2, 2], 500, 7, 1, "담장을 두른 기와집"),
    g("school", "서당", "home", [2, 2], 900, 10, 2, "아이들이 글을 읽는 마당"),
    g("well", "우물", "home", [1, 1], 250, 4, 1, "지붕을 얹은 마을 우물"),
    g("pavilion", "정자", "home", [2, 2], 800, 10, 2, "차를 마시는 육각 정자"),
    g("barracks", "병영", "home", [3, 2], 1600, 16, 3, "병사들이 창술을 익히는 곳"),
    g("shrine", "사당", "home", [2, 2], 1500, 15, 3, "충신을 기리는 붉은 사당"),
    g("pagoda3", "삼층탑", "home", [1, 1], 1400, 14, 3, "아담한 삼층 목탑"),
    g("altar", "제단", "home", [2, 2], 1800, 16, 4, "하늘에 제를 올리는 단"),
    g("tower", "누각", "home", [2, 2], 2800, 26, 5, "성 안을 굽어보는 누각"),
    g("pagoda7", "칠층탑", "home", [2, 2], 5e3, 45, 6, "멀리서도 보이는 높은 탑"),
    g("wall", "성벽", "wall", [1, 1], 40, 1, 1, "이어 붙이는 돌 성벽"),
    g("corner", "모퉁이 성루", "wall", [1, 1], 180, 3, 1, "성벽이 꺾이는 자리"),
    g("gate", "성문", "wall", [3, 1], 1e3, 14, 2, "문루를 올린 큰 성문"),
    g("watch", "망루", "wall", [1, 1], 500, 7, 2, "멀리 살피는 나무 망루"),
    g("road", "돌길", "land", [1, 1], 15, 0, 1, "네모난 돌을 깐 길", { flat: true }),
    g("dirt", "흙길", "land", [1, 1], 5, 0, 1, "다져진 흙길", { flat: true }),
    g("water", "물길", "land", [1, 1], 20, 0, 1, "이어 붙이면 강이 됩니다", { flat: true }),
    g("bridge", "구름다리", "land", [1, 1], 200, 3, 1, "물길 위에 놓는 붉은 다리"),
    g("pond", "연못", "land", [2, 2], 400, 6, 1, "연꽃과 잉어가 있는 못"),
    g("pine", "소나무", "tree", [1, 1], 60, 1, 1, "굽은 줄기의 푸른 솔", { fit: true }),
    g("plum", "매화나무", "tree", [1, 1], 80, 1, 1, "분홍 꽃이 핀 나무", { fit: true }),
    g("maple", "단풍나무", "tree", [1, 1], 80, 1, 1, "붉게 물든 나무", { fit: true }),
    g("willow", "버드나무", "tree", [1, 1], 90, 1, 1, "물가에 어울리는 나무", { fit: true }),
    g("bamboo", "대숲", "tree", [1, 1], 90, 1, 1, "바람에 우는 대나무", { fit: true }),
    g("flower", "꽃밭", "tree", [1, 1], 40, 1, 1, "색색의 들꽃", { flat: true }),
    g("rock", "괴석", "tree", [1, 1], 50, 1, 1, "멋스러운 바위", { fit: true }),
    g("lantern", "석등", "deco", [1, 1], 120, 2, 1, "불을 밝힌 돌등", { fit: true }),
    g("redlamp", "홍등", "deco", [1, 1], 120, 2, 1, "붉은 등을 단 기둥", { fit: true }),
    g("banner", "나라 깃발", "deco", [1, 1], 100, 2, 1, "내 나라의 빛깔을 담은 깃발", { fit: true }),
    g("gotable", "돌 바둑판", "deco", [1, 1], 250, 3, 1, "마주 앉아 두는 바둑판", { fit: true }),
    g("drum", "큰 북", "deco", [1, 1], 350, 4, 2, "때를 알리는 북", { fit: true }),
    g("lion", "돌사자", "deco", [1, 1], 400, 5, 2, "문을 지키는 사자상", { fit: true }),
    g("crane", "학 한 쌍", "deco", [1, 1], 300, 4, 2, "뜰을 거니는 두루미", { fit: true }),
    g("chariot", "병거", "deco", [1, 2], 900, 9, 3, "흑마와 백마가 끄는 수레"),
    g("general", "장수의 석상", "deco", [1, 1], 1500, 14, 4, "말을 탄 장수의 모습", { fit: true }),
    g("dragon", "황룡상", "deco", [2, 2], 8e3, 70, 7, "여의주를 품은 황금 용")
  ];
  var PAL2 = g("palace", "궁궐", "home", [3, 3], 0, 5, 1, "도성의 중심. 도성이 크면 함께 커집니다");
  var BY = new Map([...GOODS, PAL2].map((x) => [x.id, x]));
  var good = (id) => BY.get(id);
  var STEPS = [["작은 마을", 10, 0, 0], ["고을", 12, 25, 300], ["성읍", 14, 60, 900], ["군성", 16, 120, 2200], ["주성", 18, 200, 4500], ["큰 도성", 20, 310, 8e3], ["왕성", 22, 450, 14e3], ["황성", 24, 620, 24e3]];
  var LIMIT = 420;
  var HOURS = 12;
  var half = (c) => STEPS[c.lv - 1][1] / 2;
  var pros = (c) => c.put.reduce((a, p) => a + good(p[0]).pros, 0);
  var palaceInc = (c) => c.lv * 3;
  var rate = (c) => c.put.reduce((a, p) => a + (good(p[0]).inc ?? 0), 0) + palaceInc(c);
  var count = (c, id) => c.put.filter((p) => p[0] === id).length + (c.bag[id] ?? 0);
  var dim = (id, r) => {
    const [w2, d] = good(id).s;
    return r % 2 ? [d, w2] : [w2, d];
  };
  function free(c, id, x, y, r, skip = -1) {
    const [w2, d] = dim(id, r), h = half(c);
    if (x < -h || y < -h || x + w2 > h || y + d > h) return false;
    return c.put.every((p, i) => {
      if (i === skip) return true;
      const [a, b] = dim(p[0], p[3]);
      return x >= p[1] + a || p[1] >= x + w2 || y >= p[2] + b || p[2] >= y + d;
    });
  }
  function spot(c, id, r, x, y) {
    let best = null, bd = 1e9;
    const h = half(c);
    for (let a = -h; a < h; a++) for (let b = -h; b < h; b++) {
      const q = (a - x) ** 2 + (b - y) ** 2;
      if (q < bd && free(c, id, a, b, r)) {
        bd = q;
        best = [a, b];
      }
    }
    return best;
  }
  var newCity = (name, realm) => ({ name, realm, lv: 1, at: Date.now(), carry: 0, bag: { plum: 1, lantern: 2 }, put: [["palace", -2, -4, 0, 1], ["road", -1, -1, 0, 1], ["road", -1, 0, 0, 1], ["road", -1, 1, 0, 1], ["road", -1, 2, 0, 1], ["road", -1, 3, 0, 1], ["road", -1, 4, 0, 1], ["choga", -3, 0, 0, 1], ["choga", -3, 2, 3, 1], ["field", 1, 1, 0, 1], ["pine", 3, -4, 0, 1], ["pine", -4, -4, 1, 2], ["plum", 2, -2, 0, 1], ["banner", 1, 0, 0, 1], ["flower", -5, 3, 0, 1]] });
  function collect() {
    const c = S2.city;
    if (!c) return 0;
    const now2 = Date.now(), dt = Math.min(Math.max(0, now2 - c.at), HOURS * 36e5);
    c.at = now2;
    c.carry += rate(c) * dt / 36e5;
    const n2 = Math.floor(c.carry + 1e-9);
    if (n2 > 0) {
      c.carry -= n2;
      S2.coins += n2;
      save();
    }
    return n2;
  }
  function checkCity(c) {
    try {
      if (!c || typeof c.name !== "string" || !["wei", "shu", "wu"].includes(c.realm) || !Array.isArray(c.put) || typeof c.bag !== "object") return void 0;
      c.lv = Math.min(STEPS.length, Math.max(1, c.lv | 0));
      if (!Number.isFinite(c.at)) c.at = Date.now();
      if (!Number.isFinite(c.carry)) c.carry = 0;
      c.put = c.put.filter((p) => Array.isArray(p) && BY.has(p[0]) && p.slice(1, 5).every(Number.isInteger)).slice(0, LIMIT);
      for (const k of Object.keys(c.bag)) if (!BY.has(k) || !(c.bag[k] > 0)) delete c.bag[k];
      if (!c.put.some((p) => p[0] === "palace")) return void 0;
      return c;
    } catch {
      return void 0;
    }
  }

  // src/ui/store.ts
  var fresh = () => ({
    v: 10,
    rev: 0,
    at: 0,
    name: "떠돌이 기객",
    coins: 0,
    xp: { omok: 0, janggi: 0, baduk: 0 },
    owned: ["b0", "s0", "g0", "i0"],
    equip: { b: "b0", s: "s0", g: "g0", i: "i0" },
    stat: { omok: z(), janggi: z(), baduk: z() },
    paid: [],
    slots: [null, null, null],
    cur: null,
    recs: [],
    cfg: { bgm: 60, sfx: 80, voice: 100, confirm: "auto", fx: "high", coord: true, hangul: false },
    seenHelp: []
  });
  var z = () => [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]];
  var S2 = fresh();
  var track = () => ({ prog: { shu: {}, wei: {}, wu: {} }, tries: {}, ended: {} });
  var newSlot = (mode2) => ({ created: Date.now(), updated: Date.now(), mode: mode2, kind: null, tracks: { baduk: track(), omok: track(), janggi: track() } });
  function upgrade(x) {
    if (!x || x.v !== 10 || !Array.isArray(x.slots)) return x;
    for (const s of x.slots) if (s && s.prog && !s.tracks) {
      const c = () => JSON.parse(JSON.stringify({ prog: s.prog, tries: {}, ended: s.ended ?? {} }));
      s.tracks = { baduk: c(), omok: c(), janggi: c() };
      s.kind = null;
      delete s.prog;
      delete s.tries;
      delete s.ended;
      delete s.realm;
    }
    if (x.cfg && typeof x.cfg.voice !== "number") x.cfg.voice = 100;
    if (x.city) {
      x.city = checkCity(x.city);
      if (!x.city) delete x.city;
    }
    return x;
  }
  function valid(x) {
    try {
      return x && x.v === 10 && typeof x.coins === "number" && x.coins >= 0 && Array.isArray(x.slots) && x.slots.length === 3 && Array.isArray(x.recs) && x.recs.length <= 200 && ["omok", "janggi", "baduk"].every((k) => Number.isFinite(x.xp[k]) && x.stat[k].length === 4) && typeof x.cfg.bgm === "number" && Array.isArray(x.owned) && typeof x.equip.b === "string" && x.slots.every((s) => s === null || ["omok", "janggi", "baduk"].every((k) => s.tracks?.[k]?.prog?.shu && s.tracks[k].prog.wei && s.tracks[k].prog.wu && s.tracks[k].tries && s.tracks[k].ended)) && x.recs.every((r) => Array.isArray(r.moves) && r.moves.every(Number.isInteger) && typeof r.title === "string") && (x.cur === null || Array.isArray(x.cur.moves) && !!x.cur.setup) && typeof x.name === "string";
    } catch {
      return false;
    }
  }
  var db = null;
  var warn = () => {
  };
  var after = [];
  var onSave = (f) => after.push(f);
  var onWarn = (f) => {
    warn = f;
  };
  var LS = "pungunrok.v10";
  var req = (r) => new Promise((a, b) => {
    r.onsuccess = () => a(r.result);
    r.onerror = () => b(r.error);
  });
  async function load() {
    try {
      db = await new Promise((a, b) => {
        const r = indexedDB.open("pungunrok", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => a(r.result);
        r.onerror = () => b(r.error);
        setTimeout(() => b(new Error("시간 초과")), 4e3);
      });
      const st = db.transaction("kv").objectStore("kv");
      const [c, p] = await Promise.all([req(st.get("now")), req(st.get("prev"))]);
      upgrade(c);
      upgrade(p);
      if (c === void 0 && p === void 0) return null;
      if (valid(c)) {
        S2 = c;
        return null;
      }
      if (valid(p)) {
        S2 = p;
        return "최근 저장본이 손상되어 직전 저장본으로 이어갑니다.";
      }
      return "저장본을 읽지 못해 새로 시작합니다. 내보낸 파일이 있으면 설정에서 복원할 수 있습니다.";
    } catch {
      db = null;
      try {
        const t = localStorage.getItem(LS);
        if (t) {
          const x = upgrade(JSON.parse(t));
          if (valid(x)) S2 = x;
        }
        return null;
      } catch {
        return "이 브라우저에서는 저장이 막혀 있습니다. 창을 닫기 전에 설정에서 저장 파일을 내보내세요.";
      }
    }
  }
  var busy = false;
  var again = false;
  var failed = false;
  function save() {
    S2.rev++;
    S2.at = Date.now();
    if (busy) {
      again = true;
      return;
    }
    const fail = () => {
      if (!failed) warn("저장하지 못했습니다. 직전 저장본은 그대로 남아 있습니다.");
      failed = true;
    };
    if (!db) {
      try {
        localStorage.setItem(LS, JSON.stringify(S2));
        failed = false;
      } catch {
        fail();
      }
      after.forEach((f) => f());
      return;
    }
    busy = true;
    try {
      const t = db.transaction("kv", "readwrite"), st = t.objectStore("kv"), snap = JSON.parse(JSON.stringify(S2));
      const g2 = st.get("now");
      g2.onsuccess = () => {
        if (valid(g2.result)) st.put(g2.result, "prev");
        st.put(snap, "now");
      };
      const fin = () => {
        busy = false;
        if (again) {
          again = false;
          S2.rev--;
          save();
        }
      };
      t.oncomplete = () => {
        failed = false;
        fin();
        after.forEach((f) => f());
      };
      t.onerror = t.onabort = () => {
        fail();
        fin();
      };
    } catch {
      busy = false;
      fail();
    }
  }
  function replace(x) {
    S2 = x;
    save();
  }
  var RANKS = [["입문", 0], ["초심자", 300], ["수련생", 1e3], ["실력자", 2500], ["숙련자", 5e3], ["고수", 1e4], ["명인", 2e4], ["국수", 4e4], ["기성", 7e4], ["천하제일", 1e5]];
  var rank = (x) => {
    let i = 0;
    while (i < 9 && x >= RANKS[i + 1][1]) i++;
    return i;
  };
  var starSum = () => S2.slots.reduce((m, s) => Math.max(m, ...s ? Object.values(s.tracks).map(starOf) : []), 0);
  var starOf = (t) => Object.values(t.prog).reduce((a, r) => a + Object.values(r).reduce((b, c) => b + c.stars, 0), 0);
  var doneOf = (t) => Object.values(t.prog).reduce((a, r) => a + Object.keys(r).length, 0);
  var XP = [30, 80, 200, 500];
  var COIN = [100, 250, 600, 1500];
  var prize = (skill, no, first) => Math.round((60 + no * 9) * (1 + skill / 33) / 10) * 10 * (first ? 2 : 1);
  var LESSON = 30;
  var uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  // src/ui/sets.ts
  var SETS = [
    { id: "ts1", realm: "wei", name: "패왕의 길", seal: "霸", cost: 3e3, note: "검푸른 철갑과 금빛 무늬", wood: ["#33465c", "#16212f", "#d8b463", "#0c131c"], motif: "fret", stone: ["#4b617c", "#060b12", "#f6ecd0", "#bfa76a"], ring: "#d8b463", body: ["#eef3fa", "#8fa3bb"] },
    { id: "ts2", realm: "wei", name: "동작대의 봄", seal: "臺", cost: 5e3, note: "구리 기와 아래 잔치 자리", wood: ["#d7b98a", "#9c7344", "#3c2411", "#5f7f71"], motif: "cloud", stone: ["#6e9384", "#1b3a30", "#fff6e0", "#dcb983"], ring: "#c98f45", body: ["#eef8ef", "#98b9a4"] },
    { id: "ts3", realm: "wei", name: "북방의 눈", seal: "雪", cost: 7e3, note: "얼어붙은 강과 서리꽃", wood: ["#e3edf2", "#a9c0cd", "#2c4a5e", "#6f8fa3"], motif: "snow", stone: ["#4d7591", "#0c2436", "#ffffff", "#b9d2e0"], ring: "#9fc4d8", body: ["#ffffff", "#b4cbd8"] },
    { id: "ts4", realm: "shu", name: "도원결의", seal: "桃", cost: 3e3, note: "복숭아꽃 흩날리는 맹세", wood: ["#f6d7cf", "#dca195", "#5d2330", "#a8586a"], motif: "blossom", stone: ["#8b3a4e", "#31090f", "#fff5f5", "#f0b9c4"], ring: "#f3a9ba", body: ["#fff6f4", "#eeb9b8"] },
    { id: "ts5", realm: "shu", name: "와룡의 죽림", seal: "龍", cost: 5e3, note: "푸른 대숲 속 초당", wood: ["#cfdba6", "#8fa65c", "#25401c", "#4f6b31"], motif: "bamboo", stone: ["#3f7350", "#0b2413", "#fbfff0", "#cbdca6"], ring: "#a9c668", body: ["#f9ffe9", "#b9cf8e"] },
    { id: "ts6", realm: "shu", name: "오호대장", seal: "虎", cost: 8e3, note: "다섯 범의 붉은 깃발", wood: ["#d98a3d", "#9b4417", "#2a0f05", "#5c1d0a"], motif: "scale", stone: ["#5c2312", "#140502", "#fff0c8", "#e3a63e"], ring: "#ffcf66", body: ["#fff3d2", "#e0a24a"] },
    { id: "ts7", realm: "wu", name: "강동의 물결", seal: "江", cost: 3e3, note: "장강의 푸른 물결", wood: ["#9fd0cd", "#4d918f", "#0c3a40", "#1f5f63"], motif: "wave", stone: ["#2c7480", "#04222a", "#f5ffff", "#a9dad8"], ring: "#d9f3ee", body: ["#f2fffd", "#93c9c4"] },
    { id: "ts8", realm: "wu", name: "적벽의 불길", seal: "火", cost: 6e3, note: "밤강을 태우는 화공", wood: ["#7c1f14", "#330705", "#ffb54d", "#1c0302"], motif: "flame", stone: ["#3b2a2a", "#050202", "#ffe2a6", "#f0772b"], ring: "#ff9a3c", body: ["#ffe9c0", "#e88a42"] },
    { id: "ts9", realm: "wu", name: "주랑의 거문고", seal: "琴", cost: 8e3, note: "달빛 아래 일곱 줄", wood: ["#6c5486", "#35254c", "#ead9b0", "#211534"], motif: "string", stone: ["#5a4580", "#120a22", "#fdf8ff", "#cdb9e2"], ring: "#e0c5ff", body: ["#fbf4ff", "#bda7d3"] },
    { id: "ts10", realm: "all", name: "천하통일", seal: "天", cost: 15e3, note: "세 나라를 아우른 황금빛", wood: ["#f7e3a4", "#d3a440", "#5a1710", "#8f1f1a"], motif: "sun", stone: ["#7b1a14", "#240403", "#fffdf2", "#f1d27a"], ring: "#ffe08a", body: ["#fffbe6", "#e6bd55"] }
  ];
  var setOf = (id) => SETS.find((x) => x.id === id);
  function motif(c, k, W, H, col) {
    c.save();
    c.strokeStyle = c.fillStyle = col;
    c.globalAlpha = 0.15;
    const u = W / 12;
    c.lineWidth = Math.max(1, W / 420);
    let s = 7;
    const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const arc = (x, y, q, a = 0, b = 7) => {
      c.beginPath();
      c.arc(x, y, q, a, b);
      c.stroke();
    };
    if (k === "wave" || k === "scale") {
      const q = k === "wave" ? u : u * 0.62;
      for (let j = -1; j * q * 0.5 < H + q; j++) for (let i = -1; i * q * 2 < W + q * 2; i++) for (const m of k === "wave" ? [1, 0.72, 0.44] : [1, 0.8]) arc(i * q * 2 + (j % 2 ? q : 0), j * q * 0.5 + q, q * m, Math.PI, Math.PI * 2);
    } else if (k === "fret") {
      const q = u * 1.2;
      for (let y = 0; y < H; y += q) for (let x = 0; x < W; x += q) {
        c.beginPath();
        [[0.1, 0.9], [0.1, 0.1], [0.9, 0.1], [0.9, 0.7], [0.35, 0.7], [0.35, 0.38], [0.64, 0.38]].forEach(([a, b], i) => c[i ? "lineTo" : "moveTo"](x + a * q, y + b * q));
        c.stroke();
      }
    } else if (k === "cloud") for (let i = 0; i < 20; i++) {
      const x = r() * W, y = r() * H, q = u * (0.5 + r() * 0.5);
      for (const [a, b, m] of [[-1, 0, 0.6], [0, -0.35, 0.85], [1, 0, 0.65]]) {
        arc(x + a * q, y + b * q, q * m, Math.PI, Math.PI * 2.05);
        arc(x + a * q, y + b * q, q * m * 0.5, Math.PI * 0.9, Math.PI * 2.4);
      }
      c.beginPath();
      c.moveTo(x - q * 1.9, y);
      c.lineTo(x + q * 2, y);
      c.stroke();
    }
    else if (k === "snow") for (let i = 0; i < 24; i++) {
      const x = r() * W, y = r() * H, q = u * (0.3 + r() * 0.5);
      for (let a = 0; a < 6; a++) {
        c.save();
        c.translate(x, y);
        c.rotate(a * Math.PI / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -q);
        c.moveTo(0, -q * 0.6);
        c.lineTo(q * 0.25, -q * 0.85);
        c.moveTo(0, -q * 0.6);
        c.lineTo(-q * 0.25, -q * 0.85);
        c.stroke();
        c.restore();
      }
    }
    else if (k === "blossom") for (let i = 0; i < 28; i++) {
      const x = r() * W, y = r() * H, q = u * (0.22 + r() * 0.28), t = r() * 6;
      for (let a = 0; a < 5; a++) {
        c.beginPath();
        c.ellipse(x + Math.cos(t + a * 1.257) * q * 0.62, y + Math.sin(t + a * 1.257) * q * 0.62, q * 0.52, q * 0.4, t + a * 1.257, 0, 7);
        c.fill();
      }
    }
    else if (k === "bamboo") {
      for (const [x, w2] of [[0.06, 0.5], [0.13, 0.34], [0.9, 0.5], [0.82, 0.3], [0.96, 0.28]]) {
        for (let y = -r() * u; y < H; y += u * 1.5) {
          c.fillRect(x * W - w2 * u / 2, y, w2 * u, u * 1.42);
          if (r() < 0.6) for (const d of [-1, 1]) {
            c.beginPath();
            c.ellipse(x * W + d * u * 0.9, y + u * 0.35, u * 0.8, u * 0.14, d * 0.45, 0, 7);
            c.fill();
          }
        }
      }
    } else if (k === "flame") for (let i = 0; i < 13; i++) {
      const x = i * W / 12, q = H * (0.16 + r() * 0.26);
      c.beginPath();
      c.moveTo(x - u * 0.9, H);
      c.bezierCurveTo(x - u, H - q * 0.5, x + u * 0.5, H - q * 0.6, x + (r() - 0.5) * u, H - q);
      c.bezierCurveTo(x + u * 1.3, H - q * 0.55, x + u * 0.5, H - q * 0.3, x + u * 0.9, H);
      c.fill();
    }
    else if (k === "string") {
      for (let i = 0; i < 7; i++) {
        c.fillRect(W * (0.14 + i * 0.12), 0, Math.max(1, W / 300 * (1 + i * 0.25)), H);
      }
      for (const q of [1.6, 2.3, 3]) arc(W * 0.5, H * 0.5, u * q);
    } else if (k === "sun") {
      c.translate(W / 2, H / 2);
      for (let i = 0; i < 24; i++) {
        c.rotate(Math.PI / 12);
        c.beginPath();
        c.moveTo(u * 1.3, 0);
        c.lineTo(W, -u * 0.42);
        c.lineTo(W, u * 0.42);
        c.fill();
      }
      arc(0, 0, u * 1.1);
    }
    c.restore();
  }

  // src/ui/board.ts
  var trial = { on: null };
  var eq = (k) => trial.on?.[k] ?? S2.equip[k];
  var WOOD = { b0: ["#efc987", "#c98a42", "#4a2a10", "#7a4517"], b1: ["#e9dfae", "#c6b573", "#4f4a1c", "#8c7f3d"], b2: ["#a9d8c6", "#5fa08c", "#12443a", "#2c6b5c"], b3: ["#8a3324", "#511610", "#f0c987", "#2e0b07"], b4: ["#2a2622", "#0e0c0b", "#d9ac5a", "#8a6424"] };
  var STONE = { s0: ["#6b6b78", "#050609", "#ffffff", "#c9c4b6"], s1: ["#4f8f7c", "#06241d", "#f4fff9", "#b4d3c4"], s2: ["#8c4a3c", "#260906", "#ffe9e6", "#eaa79d"], s3: ["#8b6a2e", "#120c04", "#f7f9fc", "#9aa4b0"] };
  var HAN = ["", "漢", "車", "包", "馬", "象", "士", "兵"];
  var CHO = ["", "楚", "車", "包", "馬", "象", "士", "卒"];
  var KH = ["", "궁", "차", "포", "마", "상", "사", "병"];
  var mk = (w2, h) => {
    const c = document.createElement("canvas");
    c.width = w2;
    c.height = h;
    return c;
  };
  var BoardView = class {
    constructor(host, set) {
      this.host = host;
      this.set = set;
      this.cols = set.kind === "janggi" ? 9 : set.size;
      this.rows = set.kind === "janggi" ? 10 : set.size;
      this.cv = mk(1, 1);
      this.cv.className = "bd";
      this.cv.tabIndex = 0;
      this.cv.setAttribute("role", "img");
      this.cv.setAttribute("aria-label", "대국판");
      this.cx = this.cv.getContext("2d");
      this.lens = mk(1, 1);
      this.lens.className = "lens";
      this.lens.hidden = true;
      host.append(this.cv, this.lens);
      this.ro = new ResizeObserver(() => this.fit());
      this.ro.observe(host);
      this.fit();
      const at = (e) => {
        const r = this.cv.getBoundingClientRect();
        return this.hit((e.clientX - r.left) * this.W / r.width, (e.clientY - r.top) * this.H / r.height);
      };
      this.cv.addEventListener("pointerdown", (e) => {
        if (e.button) return;
        this.down = e.pointerId;
        this.cv.setPointerCapture(e.pointerId);
        const p = at(e);
        this.onAim(p);
        this.zoom(e, p);
      });
      this.cv.addEventListener("pointermove", (e) => {
        if (this.down !== e.pointerId) return;
        const p = at(e);
        this.onAim(p);
        this.zoom(e, p);
      });
      this.cv.addEventListener("pointerup", (e) => {
        if (this.down !== e.pointerId) return;
        this.down = -1;
        this.lens.hidden = true;
        const p = at(e);
        if (p >= 0) this.onTap(p);
      });
      this.cv.addEventListener("pointercancel", () => {
        this.down = -1;
        this.lens.hidden = true;
      });
      let k = -1;
      this.cv.addEventListener("keydown", (e) => {
        const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -this.cols, ArrowDown: this.cols }[e.key];
        const n2 = this.cols * this.rows;
        if (k < 0) k = n2 >> 1;
        if (d) {
          e.preventDefault();
          const q = k + (this.flip ? -d : d);
          if (q >= 0 && q < n2) k = q;
          this.v.ghost = k;
          this.onAim(k);
          this.draw();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.onTap(k);
        }
      });
    }
    host;
    set;
    cv;
    cx;
    lens;
    cols;
    rows;
    flip = false;
    cell = 20;
    mx = 20;
    my = 20;
    dpr = 1;
    W = 0;
    H = 0;
    base;
    spr = /* @__PURE__ */ new Map();
    v = { cells: [], turn: 1 };
    anim = null;
    raf = 0;
    ro;
    dead = false;
    onTap = () => {
    };
    onAim = () => {
    };
    aimMode = false;
    down = -1;
    destroy() {
      this.dead = true;
      this.ro.disconnect();
      cancelAnimationFrame(this.raf);
    }
    fit() {
      const w2 = this.host.clientWidth, h = this.host.clientHeight;
      if (w2 < 10 || h < 10 || this.dead) return;
      const mX = S2.cfg.coord && this.set.kind !== "janggi" ? 1.55 : 1.2, ux = this.cols - 1 + mX, uy = this.rows - 1 + mX, u = Math.min(w2 / ux, h / uy, 76);
      this.dpr = Math.min(devicePixelRatio || 1, S2.cfg.fx === "low" ? 1.5 : 3);
      this.W = Math.floor(u * ux);
      this.H = Math.floor(u * uy);
      this.cell = this.W / ux * this.dpr;
      this.mx = this.cell * mX / 2;
      this.my = this.cell * mX / 2;
      this.cv.width = Math.round(this.W * this.dpr);
      this.cv.height = Math.round(this.H * this.dpr);
      this.cv.style.width = this.W + "px";
      this.cv.style.height = this.H + "px";
      this.spr.clear();
      this.paintBase();
      this.draw();
    }
    xy(p) {
      if (this.flip) p = this.cols * this.rows - 1 - p;
      return [this.mx + p % this.cols * this.cell, this.my + (p / this.cols | 0) * this.cell];
    }
    hit(x, y) {
      const c = Math.round((x * this.dpr - this.mx) / this.cell), r = Math.round((y * this.dpr - this.my) / this.cell);
      if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
      const p = r * this.cols + c;
      return this.flip ? this.cols * this.rows - 1 - p : p;
    }
    zoom(e, p) {
      if (!this.aimMode || p < 0 || e.pointerType === "mouse") {
        this.lens.hidden = true;
        return;
      }
      const sz = 124, d = this.dpr, L = this.lens;
      if (L.width !== sz * d) {
        L.width = L.height = sz * d;
      }
      const [x, y] = this.xy(p), src2 = sz * d / 2.1, c = L.getContext("2d");
      c.clearRect(0, 0, L.width, L.height);
      c.drawImage(this.cv, x - src2 / 2, y - src2 / 2, src2, src2, 0, 0, L.width, L.height);
      L.hidden = false;
      L.style.width = L.style.height = sz + "px";
      const ox = this.cv.offsetLeft + x / d, oy = this.cv.offsetTop + y / d;
      L.style.transform = `translate(${Math.max(0, Math.min(this.host.clientWidth - sz, ox - sz / 2))}px,${oy - sz - 46 < -60 ? oy + 46 : oy - sz - 46}px)`;
    }
    paintBase() {
      const b = this.base = mk(this.cv.width, this.cv.height), c = b.getContext("2d"), W = b.width, H = b.height, ds = setOf(eq("b")), [l, d, ink, rim] = ds?.wood ?? WOOD[eq("b")] ?? WOOD.b0, dark = ds ? parseInt(ink.slice(1, 3), 16) > 150 : eq("b") === "b3" || eq("b") === "b4";
      const g2 = c.createLinearGradient(0, 0, W, H);
      g2.addColorStop(0, l);
      g2.addColorStop(1, d);
      c.fillStyle = g2;
      c.fillRect(0, 0, W, H);
      let s = 91;
      const r = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 70; i++) {
        const x = r() * W, a = (r() - 0.5) * W * 0.05;
        c.strokeStyle = dark ? `rgba(255,220,150,${r() * 0.045})` : `rgba(90,45,10,${r() * 0.11})`;
        c.lineWidth = (0.5 + r() * 2.4) * this.dpr;
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(x + a, H * 0.3, x - a, H * 0.7, x + a * 0.6, H);
        c.stroke();
      }
      if (ds) motif(c, ds.motif, W, H, ink);
      if (eq("b") === "b1") for (let i = 0; i <= this.cols; i++) {
        c.fillStyle = "rgba(70,60,10,.16)";
        c.fillRect(this.mx + (i - 0.5) * this.cell, 0, this.dpr * 1.4, H);
      }
      const e = this.cell * 0.16;
      c.lineWidth = e;
      c.strokeStyle = rim;
      c.strokeRect(e / 2, e / 2, W - e, H - e);
      c.lineWidth = this.dpr;
      c.strokeStyle = "rgba(255,235,190,.45)";
      c.strokeRect(e + 0.5, e + 0.5, W - 2 * e, H - 2 * e);
      c.strokeStyle = ink;
      c.lineWidth = Math.max(1, this.cell * 0.028);
      c.beginPath();
      const X = (i) => Math.round(this.mx + i * this.cell) + 0.5, Y = (i) => Math.round(this.my + i * this.cell) + 0.5;
      for (let i = 0; i < this.cols; i++) {
        c.moveTo(X(i), Y(0));
        c.lineTo(X(i), Y(this.rows - 1));
      }
      for (let i = 0; i < this.rows; i++) {
        c.moveTo(X(0), Y(i));
        c.lineTo(X(this.cols - 1), Y(i));
      }
      if (this.set.kind === "janggi") for (const y of [0, 7]) {
        c.moveTo(X(3), Y(y));
        c.lineTo(X(5), Y(y + 2));
        c.moveTo(X(5), Y(y));
        c.lineTo(X(3), Y(y + 2));
      }
      c.stroke();
      c.lineWidth = Math.max(1.5, this.cell * 0.05);
      c.strokeRect(X(0), Y(0), (this.cols - 1) * this.cell, (this.rows - 1) * this.cell);
      const n2 = this.set.size, st = this.set.kind === "omok" ? [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]] : n2 === 19 ? [3, 9, 15].flatMap((a) => [3, 9, 15].map((q) => [a, q])) : n2 === 13 ? [[3, 3], [9, 3], [6, 6], [3, 9], [9, 9]] : n2 === 9 ? [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]] : [];
      c.fillStyle = ink;
      for (const [a, q] of st) {
        c.beginPath();
        c.arc(X(a), Y(q), this.cell * 0.1, 0, 7);
        c.fill();
      }
      if (S2.cfg.coord && this.set.kind !== "janggi") {
        c.font = `${Math.max(this.cell * 0.3, 7.5 * this.dpr)}px Body, serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.globalAlpha = 0.75;
        for (let i = 0; i < n2; i++) {
          const t = "ABCDEFGHJKLMNOPQRST"[i];
          c.fillText(t, X(i), this.my * 0.44);
          c.fillText(String(n2 - i), this.mx * 0.42, Y(i));
        }
        c.globalAlpha = 1;
      }
    }
    sprite(k) {
      const sk = eq("s"), ts = setOf(sk), key = k + sk, h = this.spr.get(key);
      if (h) return h;
      const J = this.set.kind === "janggi", z2 = Math.ceil(this.cell * 1.3), c0 = mk(z2, z2), c = c0.getContext("2d"), m = z2 / 2, pal = ts?.stone ?? STONE[sk] ?? STONE.s0;
      c.shadowColor = "rgba(25,10,0,.5)";
      c.shadowBlur = this.cell * 0.1;
      c.shadowOffsetY = this.cell * 0.07;
      c.shadowOffsetX = this.cell * 0.03;
      if (!J) {
        const r = this.cell * 0.47, g2 = c.createRadialGradient(m - r * 0.36, m - r * 0.42, r * 0.05, m, m, r * 1.05);
        const a = k === 1 ? 0 : 2;
        g2.addColorStop(0, pal[a]);
        g2.addColorStop(k === 1 ? 0.75 : 1, pal[a + 1]);
        c.fillStyle = g2;
        c.beginPath();
        c.arc(m, m, r, 0, 7);
        c.fill();
        c.shadowColor = "transparent";
        c.fillStyle = k === 1 ? "rgba(255,255,255,.22)" : "rgba(255,255,255,.75)";
        c.beginPath();
        c.ellipse(m - r * 0.32, m - r * 0.42, r * 0.3, r * 0.17, -0.6, 0, 7);
        c.fill();
        if (ts) {
          c.strokeStyle = ts.ring;
          c.globalAlpha = 0.85;
          c.lineWidth = Math.max(1, r * 0.07);
          c.beginPath();
          c.arc(m, m, r * 0.74, 0, 7);
          c.stroke();
          c.globalAlpha = 1;
        }
      } else {
        const ty = k & 7, side = k >> 3, r = this.cell * (ty === 1 ? 0.55 : ty >= 6 ? 0.38 : 0.475), oct = (q, dy = 0) => {
          c.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = Math.PI / 8 + i * Math.PI / 4;
            c.lineTo(m + Math.cos(a) * q * 1.04, m + dy + Math.sin(a) * q * 1.04);
          }
          c.closePath();
        };
        c.fillStyle = "#7b4a22";
        oct(r, r * 0.07);
        c.fill();
        c.shadowColor = "transparent";
        const g2 = c.createLinearGradient(m - r, m - r, m + r, m + r);
        const body = { s0: ["#fff4d4", "#dfae68"], s1: ["#f0fff6", "#a9cdb9"], s2: ["#fff0ea", "#e0a894"], s3: ["#fff6d8", "#c99f3e"] }[sk] ?? ts?.body ?? ["#fff4d4", "#dfae68"];
        g2.addColorStop(0, body[0]);
        g2.addColorStop(1, body[1]);
        c.fillStyle = g2;
        oct(r * 0.96, -r * 0.03);
        c.fill();
        c.strokeStyle = "rgba(110,60,20,.55)";
        c.lineWidth = this.dpr;
        oct(r * 0.84, -r * 0.03);
        c.stroke();
        c.fillStyle = side === 1 ? "#0c5a4c" : "#a8201a";
        const t = S2.cfg.hangul ? side === 1 && ty === 7 ? "졸" : KH[ty] : (side === 1 ? CHO : HAN)[ty];
        c.font = `${r * (S2.cfg.hangul ? 1.22 : 1.28)}px ${S2.cfg.hangul ? "Title" : "Han"}, serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(t, m, m + r * 0.03);
      }
      this.spr.set(key, c0);
      return c0;
    }
    stamp(k, x, y, sc = 1, al = 1) {
      const s = this.sprite(k), z2 = s.width * sc;
      this.cx.globalAlpha = al;
      this.cx.drawImage(s, x - z2 / 2, y - z2 / 2, z2, z2);
      this.cx.globalAlpha = 1;
    }
    /** 새 상태를 보여 준다. move 가 있으면 착수·이동·포획을 짧게 움직인다 */
    show(v, move) {
      this.v = v;
      if (move && S2.cfg.fx === "high" && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
        const J = this.set.kind === "janggi";
        this.anim = { t: performance.now(), d: J ? 210 : 170, m: move.m, piece: v.cells[J ? to(move.m) : move.m], gone: move.gone };
      }
      this.draw();
    }
    draw() {
      cancelAnimationFrame(this.raf);
      if (this.dead || !this.base) return;
      const c = this.cx, v = this.v, J = this.set.kind === "janggi", C = this.cell;
      c.drawImage(this.base, 0, 0);
      const A = this.anim;
      let k = 1;
      if (A) {
        k = Math.min(1, (performance.now() - A.t) / A.d);
        if (k >= 1) this.anim = null;
      }
      const moving = A && k < 1 ? J ? to(A.m) : A.m : -1, dead2 = new Set(v.dead);
      if (v.last !== void 0 && v.last >= 0 && J) {
        c.fillStyle = "rgba(255,214,90,.5)";
        for (const p of [from(v.last), to(v.last)]) {
          const [x, y] = this.xy(p);
          c.beginPath();
          c.arc(x, y, C * 0.5, 0, 7);
          c.fill();
        }
      }
      if (v.sel !== void 0 && v.sel >= 0) {
        const [x, y] = this.xy(v.sel);
        c.fillStyle = "rgba(255,120,40,.6)";
        c.beginPath();
        c.arc(x, y, C * 0.58, 0, 7);
        c.fill();
      }
      for (let p = 0; p < v.cells.length; p++) {
        const q = v.cells[p];
        if (!q || p === moving) continue;
        const [x, y] = this.xy(p);
        this.stamp(q, x, y, 1, dead2.has(p) ? 0.38 : 1);
      }
      if (A && k < 1) {
        for (const [p, q] of A.gone) {
          const [x, y] = this.xy(p);
          this.stamp(q, x, y, 1 + k * 0.25, 1 - k);
        }
        const e = 1 - (1 - k) ** 3;
        if (J) {
          const [a, b] = this.xy(from(A.m)), [x, y] = this.xy(to(A.m));
          this.stamp(A.piece, a + (x - a) * e, b + (y - b) * e, 1 + Math.sin(k * 3.14) * 0.14);
        } else {
          const [x, y] = this.xy(A.m);
          this.stamp(A.piece, x, y - C * 0.25 * (1 - e), 1.35 - 0.35 * e, 0.4 + 0.6 * e);
        }
      }
      if (!J && v.last !== void 0 && v.last >= 0 && k >= 1) {
        const [x, y] = this.xy(v.last);
        c.strokeStyle = "#e0452c";
        c.lineWidth = C * 0.075;
        c.beginPath();
        c.arc(x, y, C * 0.2, 0, 7);
        c.stroke();
      }
      if (v.owner) for (let p = 0; p < v.cells.length; p++) {
        const o = v.owner[p];
        if (!o || v.cells[p] && !dead2.has(p)) continue;
        const [x, y] = this.xy(p), s = C * 0.3;
        c.fillStyle = o === 1 ? "#0b0b10" : "#fffdf4";
        c.fillRect(x - s / 2, y - s / 2, s, s);
        c.strokeStyle = o === 1 ? "#fff8" : "#0008";
        c.lineWidth = this.dpr;
        c.strokeRect(x - s / 2, y - s / 2, s, s);
      }
      for (const p of v.bad ?? []) {
        const [x, y] = this.xy(p), s = C * 0.17;
        c.strokeStyle = "#c3281b";
        c.lineWidth = C * 0.07;
        c.beginPath();
        c.moveTo(x - s, y - s);
        c.lineTo(x + s, y + s);
        c.moveTo(x + s, y - s);
        c.lineTo(x - s, y + s);
        c.stroke();
      }
      for (const p of v.dest ?? []) {
        const [x, y] = this.xy(p);
        if (v.cells[p]) {
          c.strokeStyle = "#e0452c";
          c.lineWidth = C * 0.08;
          c.beginPath();
          c.arc(x, y, C * 0.5, 0, 7);
          c.stroke();
        } else {
          c.fillStyle = "rgba(214,60,30,.85)";
          c.beginPath();
          c.arc(x, y, C * 0.15, 0, 7);
          c.fill();
          c.strokeStyle = "rgba(255,240,200,.9)";
          c.lineWidth = this.dpr * 1.5;
          c.stroke();
        }
      }
      for (const p of v.aims ?? []) {
        const [x, y] = this.xy(p);
        c.strokeStyle = "#d8351f";
        c.lineWidth = C * 0.09;
        c.beginPath();
        c.arc(x, y, C * (v.cells[p] ? 0.56 : 0.26), 0, 7);
        c.stroke();
        if (!v.cells[p]) {
          c.fillStyle = "rgba(216,53,31,.35)";
          c.fill();
        }
      }
      for (const p of v.rings ?? []) {
        const [x, y] = this.xy(p);
        c.strokeStyle = "#ffcf3f";
        c.lineWidth = C * 0.1;
        c.beginPath();
        c.arc(x, y, C * 0.5, 0, 7);
        c.stroke();
      }
      for (const [p, n2] of v.marks ?? []) {
        const [x, y] = this.xy(p);
        c.fillStyle = "#1f6fb0";
        c.beginPath();
        c.arc(x, y, C * 0.33, 0, 7);
        c.fill();
        c.fillStyle = "#fff";
        c.font = `${C * 0.42}px Bold, serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(n2), x, y + C * 0.02);
      }
      if (v.check !== void 0 && v.check >= 0) {
        const [x, y] = this.xy(v.check);
        c.strokeStyle = "#e02b1a";
        c.lineWidth = C * 0.09;
        c.beginPath();
        c.arc(x, y, C * 0.62, 0, 7);
        c.stroke();
      }
      if (v.ghost !== void 0 && v.ghost >= 0 && !v.cells[v.ghost] && !J) {
        const [x, y] = this.xy(v.ghost);
        this.stamp(v.turn, x, y, 1, 0.58);
        c.strokeStyle = "#d8351f";
        c.lineWidth = C * 0.05;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(x - C * 0.55, y);
        c.moveTo(x + C * 0.55, y);
        c.lineTo(this.cv.width, y);
        c.moveTo(x, 0);
        c.lineTo(x, y - C * 0.55);
        c.moveTo(x, y + C * 0.55);
        c.lineTo(x, this.cv.height);
        c.globalAlpha = 0.45;
        c.stroke();
        c.globalAlpha = 1;
      }
      (v.hints ?? []).forEach((m, i) => {
        const p = J ? to(m) : m;
        if (p < 0) return;
        const [x, y] = this.xy(p);
        if (J) {
          const [a, b] = this.xy(from(m));
          c.strokeStyle = ["#d8351f", "#1f6fb0", "#2b8a4b"][i];
          c.lineWidth = C * 0.1;
          c.globalAlpha = 0.8;
          c.beginPath();
          c.moveTo(a, b);
          c.lineTo(x, y);
          c.stroke();
          c.globalAlpha = 1;
        }
        c.fillStyle = ["#d8351f", "#1f6fb0", "#2b8a4b"][i];
        c.beginPath();
        c.arc(x, y, C * 0.34, 0, 7);
        c.fill();
        c.fillStyle = "#fff";
        c.font = `${C * 0.44}px Bold, serif`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText("一二三"[i], x, y + C * 0.02);
      });
      if (v.line?.length && k >= 1) {
        const q = v.line.map((p) => this.xy(p)).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        c.strokeStyle = "rgba(255,205,70,.92)";
        c.lineWidth = C * 0.16;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(...q[0]);
        c.lineTo(...q[q.length - 1]);
        c.stroke();
        c.lineCap = "butt";
      }
      if (this.anim) this.raf = requestAnimationFrame(() => this.draw());
    }
  };

  // src/ui/brain.ts
  var w = null;
  var n = 0;
  var src = "";
  var wait = /* @__PURE__ */ new Map();
  function initBrain(code) {
    src = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));
  }
  function up() {
    if (w) return w;
    w = new Worker(src || "worker.js");
    w.onmessage = (e) => {
      const p = wait.get(e.data.id);
      if (!p) return;
      if (e.data.best) {
        p.best = e.data.best;
        return;
      }
      wait.delete(e.data.id);
      e.data.ok ? p.ok(e.data.data) : p.no(new Error(e.data.error));
    };
    w.onerror = () => {
      const l = [...wait.values()];
      wait.clear();
      w?.terminate();
      w = null;
      l.forEach((p) => p.no(new Error("작업자 오류")));
    };
    return w;
  }
  function halt() {
    if (!wait.size) return;
    w?.terminate();
    w = null;
    wait.clear();
  }
  function ask(m, lim) {
    return new Promise((ok, no) => {
      const id = ++n;
      const t = setTimeout(() => {
        const p = wait.get(id);
        if (!p) return;
        wait.delete(id);
        w?.terminate();
        w = null;
        if (p.best) ok({ move: p.best.move, value: p.best.value, cands: [{ move: p.best.move, score: p.best.value, reason: "지금까지 살핀 수 가운데 가장 좋습니다." }], depth: 0, nodes: 0, ms: lim });
        else no(new Error("시간 초과"));
      }, lim);
      wait.set(id, { ok: (x) => {
        clearTimeout(t);
        ok(x);
      }, no: (e) => {
        clearTimeout(t);
        no(e);
      } });
      try {
        up().postMessage({ id, ...m });
      } catch (e) {
        wait.delete(id);
        clearTimeout(t);
        no(e);
      }
    });
  }
  async function ai(setup, moves, opt) {
    try {
      return await ask({ type: "think", setup, moves, opt }, HARD_MS);
    } catch (e) {
      console.warn(e);
      return think(setup, moves, { ...opt, ms: Math.min(150, opt.ms) });
    }
  }
  async function dead(setup, moves) {
    try {
      return await ask({ type: "dead", setup, moves }, 2e4);
    } catch {
      return deadStones(setup, moves);
    }
  }

  // src/ui/sound.ts
  var ctx = null;
  var gB;
  var gS;
  var gV;
  var ready = null;
  var raw = /* @__PURE__ */ new Map();
  var buf = /* @__PURE__ */ new Map();
  var SOUNDS = ["stone", "white", "wood", "capture", "check", "select", "error", "march", "unlock", "win", "lose", "theme"];
  var keep = (n2, b) => raw.set(n2, b);
  function unlock() {
    if (ctx?.state === "suspended" && !document.hidden) ctx.resume().catch(() => {
    });
    return ready ??= (async () => {
      try {
        ctx = new AudioContext();
        gB = ctx.createGain();
        gS = ctx.createGain();
        gV = ctx.createGain();
        for (const g2 of [gB, gS, gV]) g2.connect(ctx.destination);
        volume();
        await Promise.all([...raw].map(async ([n2, b]) => {
          try {
            buf.set(n2, await ctx.decodeAudioData(b.slice(0)));
          } catch {
          }
        }));
        raw.clear();
        if (want) start();
      } catch {
        ctx = null;
      }
    })();
  }
  function volume() {
    if (!ctx) return;
    gB.gain.value = (S2.cfg.bgm / 100) ** 1.5 * 0.8;
    gS.gain.value = (S2.cfg.sfx / 100) ** 1.3;
    gV.gain.value = (S2.cfg.voice / 100) ** 1.3 * 1.1;
  }
  var want = false;
  var bgm = null;
  function start() {
    const b = buf.get("theme");
    if (!ctx || !b || bgm) return;
    const s = ctx.createBufferSource(), g2 = ctx.createGain();
    s.buffer = b;
    s.loop = true;
    s.connect(g2);
    g2.connect(gB);
    g2.gain.setValueAtTime(1e-4, ctx.currentTime);
    g2.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.9);
    s.start();
    bgm = { s, g: g2 };
  }
  function music(on2) {
    want = on2;
    if (on2) return start();
    if (!bgm || !ctx) return;
    const { s, g: g2 } = bgm, t = ctx.currentTime;
    bgm = null;
    try {
      g2.gain.cancelScheduledValues(t);
      g2.gain.setValueAtTime(Math.max(1e-4, g2.gain.value), t);
      g2.gain.linearRampToValueAtTime(1e-4, t + 0.6);
      s.stop(t + 0.65);
    } catch {
      g2.disconnect();
    }
  }
  var playing = () => !!bgm;
  var packs = /* @__PURE__ */ new Map();
  var index = null;
  function pack(r) {
    let p = packs.get(r);
    if (p) return p;
    index ??= fetch("voice/index-2.json").then((x) => x.json());
    p = (async () => {
      for (let t = 0; t < 3; t++) try {
        const [i, d] = await Promise.all([index, fetch(`voice/${r}.mp3`).then((x) => {
          if (!x.ok) throw new Error(String(x.status));
          return x.arrayBuffer();
        })]);
        return { data: d, at: i[r] };
      } catch {
        await new Promise((x) => setTimeout(x, 700 * (t + 1)));
      }
      packs.delete(r);
      return null;
    })();
    packs.set(r, p);
    return p;
  }
  var cur = null;
  function hush() {
    const c = cur;
    cur = null;
    if (!c) return;
    try {
      c.s?.stop();
    } catch {
    }
    try {
      speechSynthesis?.cancel();
    } catch {
    }
    c.fin(false);
  }
  function narrate(id, text) {
    hush();
    let fin, beg;
    const done = new Promise((r) => {
      fin = r;
    }), startP = new Promise((r) => {
      beg = r;
    });
    const me = cur = { s: null, fin };
    const read = text.length * 0.15 + 0.8;
    const mute = () => {
      beg(read);
      setTimeout(() => {
        if (cur === me) {
          cur = null;
          fin(true);
        }
      }, read * 1e3);
    };
    (async () => {
      const late = new Promise((r) => setTimeout(() => r(null), 5e3));
      await Promise.race([unlock(), late]);
      if (cur !== me) return;
      if (!ctx || !S2.cfg.voice) return mute();
      const k = await Promise.race([pack(id.split("-")[0]), late]);
      if (cur !== me) return;
      try {
        if (!k) throw 0;
        const [o, n2] = k.at[id], b = await ctx.decodeAudioData(k.data.slice(o, o + n2));
        if (cur !== me) return;
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(gV);
        me.s = s;
        s.onended = () => {
          if (cur === me) {
            cur = null;
            fin(true);
          }
        };
        s.start();
        beg(b.duration);
        let left = b.duration + 1.5;
        const guard = setInterval(() => {
          if (cur !== me) return clearInterval(guard);
          if (!document.hidden && (left -= 0.5) <= 0) {
            clearInterval(guard);
            cur = null;
            fin(true);
          }
        }, 500);
      } catch {
        mute();
      }
    })();
    return { start: startP, done };
  }
  function play(n2, rate2 = 1) {
    const b = buf.get(n2);
    if (!ctx || !b || !S2.cfg.sfx) return;
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.playbackRate.value = rate2;
    s.connect(gS);
    s.start();
  }
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {
    });
  });

  // src/ui/dom.ts
  var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var app = () => document.getElementById("app");
  var $ = (q, r = document) => r.querySelector(q);
  var $$ = (q, r = document) => [...r.querySelectorAll(q)];
  var leave = null;
  var back = null;
  function screen(cls, html, acts, opt = {}) {
    leave?.();
    leave = opt.leave ?? null;
    back = opt.back ?? null;
    closeAll();
    const d = document.createElement("section");
    d.className = "scr " + cls;
    d.innerHTML = html;
    bind(d, acts);
    app().replaceChildren(d);
    return d;
  }
  function bind(d, acts) {
    d.addEventListener("click", (e) => {
      const t = e.target.closest("[data-a]");
      if (!t || !d.contains(t) || t.disabled) return;
      unlock();
      const [a, ...r] = t.dataset.a.split(":");
      if (!acts[a]) throw new Error("연결되지 않은 단추: " + a);
      if (!t.dataset.q) play("select");
      acts[a](r.join(":"), t);
    });
  }
  var layers = [];
  function closeAll() {
    while (layers.length) layers.pop().remove();
  }
  function sheet(html, acts, o = {}) {
    const prev = document.activeElement;
    const d = document.createElement("div");
    d.className = "lay " + (o.cls ?? "");
    d.innerHTML = `<div class="box" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    const close = () => {
      const i = layers.indexOf(d);
      if (i < 0) return;
      layers.splice(i, 1);
      d.remove();
      prev?.isConnected && prev.focus({ preventScroll: true });
    };
    const dismiss = () => {
      close();
      o.close?.();
    };
    bind(d, { close: dismiss, ...acts });
    d.addEventListener("pointerdown", (e) => {
      if (e.target === d && !o.lock) dismiss();
    });
    d._d = o.lock ? null : dismiss;
    layers.push(d);
    app().append(d);
    d.firstElementChild.focus({ preventScroll: true });
    return { el: d, close };
  }
  var ask2 = (title, text, yes, no, lock = false) => new Promise((r) => {
    const s = sheet(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="row"><button class="sm" data-a="n">${esc(no)}</button><button class="sm red" data-a="y">${esc(yes)}</button></div>`, { y: () => {
      s.close();
      r(true);
    }, n: () => {
      s.close();
      r(false);
    } }, { lock, close: () => r(false) });
  });
  var tt = 0;
  function toast(m, ms = 2400) {
    let t = $("#toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "toast";
      t.setAttribute("role", "status");
      document.body.append(t);
    }
    t.textContent = m;
    t.classList.add("on");
    clearTimeout(tt);
    tt = window.setTimeout(() => t.classList.remove("on"), ms);
  }
  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const l = layers[layers.length - 1];
    if (l) l._d?.();
    else back?.();
  });
  var head = (title, sub2 = "") => `<header class="top"><button class="ic" data-a="back" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M20 12H5m6-7-7 7 7 7"/></svg></button><div><h1>${title}</h1>${sub2 ? `<p>${sub2}</p>` : ""}</div><span class="pad"></span></header>`;
  var when = (t) => {
    const d = new Date(t);
    return `${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  // src/ui/items.ts
  var SHOP = {
    b: { name: "판", items: [{ id: "b0", name: "비자나무", cost: 0, note: "결이 고운 기본 원목판" }, { id: "b1", name: "죽간", cost: 300, note: "대나무를 엮은 밝은 판" }, { id: "b2", name: "청옥", cost: 900, note: "맑은 푸른 옥판" }, { id: "b3", name: "옻칠", cost: 1800, note: "검붉은 옻을 올린 판" }, { id: "b4", name: "흑금", cost: 0, stars: 36, note: "별 36개를 모으면 열림" }] },
    s: { name: "돌·기물", items: [{ id: "s0", name: "흑백", cost: 0, note: "오석과 조개" }, { id: "s1", name: "비취", cost: 500, note: "먹빛 비취와 백옥" }, { id: "s2", name: "홍매", cost: 1e3, note: "자단과 분홍 산호" }, { id: "s3", name: "금은", cost: 2400, note: "흑금과 은" }] },
    g: { name: "배경", items: [{ id: "g0", name: "산수", cost: 0, note: "안개 낀 강산" }, { id: "g1", name: "노을", cost: 300, note: "붉게 물든 저녁" }, { id: "g2", name: "달밤", cost: 600, note: "푸른 달빛" }, { id: "g3", name: "설경", cost: 900, note: "눈 내린 산길" }] },
    i: { name: "인장", items: [{ id: "i0", name: "棋", cost: 0, note: "바둑 기" }, { id: "i1", name: "義", cost: 200, note: "의로울 의" }, { id: "i2", name: "智", cost: 200, note: "슬기 지" }, { id: "i3", name: "勇", cost: 200, note: "날랠 용" }, { id: "i4", name: "龍", cost: 1200, note: "용 룡" }] }
  };
  var sealOf = (id) => setOf(id)?.seal ?? SHOP.i.items.find((x) => x.id === id)?.name ?? "棋";
  var LV = ["하", "중", "상", "최악"];
  var KN = { omok: "오목", janggi: "장기", baduk: "바둑" };

  // src/ui/game.ts
  var firstSide = (s) => s.kind === "baduk" && s.handicap ? 2 : 1;
  var sideAt = (s, i) => i & 1 ? 3 - firstSide(s) : firstSide(s);
  var sideName = (k, c) => k === "janggi" ? c === 1 ? "초" : "한" : c === 1 ? "흑" : "백";
  function cellsOf(g2) {
    if (g2.o) return g2.o.b.slice();
    if (g2.j) return g2.j.b.slice();
    const b = g2.b, n2 = b.n, r = new Uint8Array(n2 * n2);
    for (let i = 0; i < n2 * n2; i++) r[i] = b.b.c[b.b.pt(i)];
    return r;
  }
  function notation(s, before, m) {
    if (m === PASS) return s.kind === "janggi" ? "한 수 쉼" : "통과";
    if (s.kind === "janggi") {
      const f = from(m), t = to(m), p = before[f], q = (x) => `${((x / 9 | 0) + 1) % 10}${x % 9 + 1}`;
      return `${q(f)}${(p & 7) === JOL && p >> 3 === 2 ? "병" : PNAME[p & 7]}${q(t)}`;
    }
    return "ABCDEFGHJKLMNOPQRST"[m % s.size] + (s.size - (m / s.size | 0));
  }
  var ruleText = (s) => s.kind === "omok" ? { exact: "정확히 다섯을 이으면 승리", free: "다섯 이상을 이으면 승리", renju: "렌주: 흑은 삼삼·사사·장목 금지" }[s.omokRule] : s.kind === "janggi" ? s.janggiScore ? "외통 승 · 끝나면 점수제(한 1.5점 가산)" : "외통 승 · 빅장 수락과 3회 반복은 무승부" : `${s.size}줄 · ${s.handicap ? `${s.handicap}점 접바둑` : `덤 ${s.komi}집`} · ${s.scoring === "area" ? "중국식" : "한국식"} 계가`;
  var clockText = (x) => {
    const s = Math.max(0, Math.ceil(x));
    return `${s / 60 | 0}:${String(s % 60).padStart(2, "0")}`;
  };
  var flag = (n2, cls = "") => `<span class="flag ${cls}" style="--c:${bannerColor(n2)}"><b>${BANNER[n2] ?? "將"}</b></span>`;
  function openGame(s) {
    music(false);
    hush();
    S2.cur = s;
    save();
    let g2 = build(s.setup, s.moves), tok = 0, sel = -1, ghost = -1, hints = [], over = !!s.done, thinking = false, paused = false, resign = 0, lastVal = 0, dead2 = null, owner = null, modal = false, tick = performance.now(), flipNow = false;
    const k = s.setup.kind, two = s.human === 0, me = s.human || 1, set = s.setup, timed = s.clock.main > 0 || s.clock.byo > 0;
    const names = (c) => two ? `${sideName(k, c)} 편` : c === me ? S2.name : s.rival;
    const src2 = s.src, stage = src2.t === "stage" ? STAGES[src2.realm][src2.no - 1] : null;
    const title = stage ? `${stage.no}탄 ${stage.title}` : src2.t === "practice" ? src2.title : s.match && s.match.total > 1 ? `${KN[k]} ${s.match.idx + 1}번째 판 (${s.match.win[0]}:${s.match.win[1]})` : `자유 대국 · ${KN[k]}`;
    const ava = (c) => two ? `<span class="seal ${c === 1 ? "dk" : "lt"}">${sideName(k, c)}</span>` : c === me ? `<span class="seal">${sealOf(S2.equip.i)}</span>` : flag(s.rival);
    const bar = (c, id) => `<div class="pl" id="${id}">${ava(c)}<div class="nm"><b>${esc(names(c))}</b><small><i class="dot ${k === "janggi" ? "j" : ""}${c}"></i>${sideName(k, c)}${!two && c !== me && s.src.t === "free" ? ` · ${LV[s.level]}` : ""}<em data-cap="${c}"></em></small></div><span class="say" data-say="${c}"></span><time data-t="${c}"></time></div>`;
    const opp = 3 - me;
    const el = screen("game " + S2.equip.g, `<div class="bgm" style="${stage ? `background-position:${stage.x}% ${stage.y}%` : ""}"></div>
  <header class="top"><button class="ic" data-a="quit" aria-label="나가기"><svg viewBox="0 0 24 24"><path d="M20 12H5m6-7-7 7 7 7"/></svg></button><div><h1>${esc(title)}</h1><p>${esc(ruleText(set))}</p></div><button class="ic" data-a="menu" aria-label="대국 정보"><svg viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button></header>
  <div class="play"><div class="mid">${bar(opp, "p2")}<div class="host"></div>${s.coach ? '<div class="coach"><b>수경선생</b><p>천천히 두어 보세요. 한 수마다 도움말을 드리겠습니다.</p></div>' : ""}${bar(me, "p1")}</div>
  <aside class="log"><h2>기보</h2><ol></ol></aside></div>
  <footer class="acts"><button data-a="undo"><svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/></svg>무르기</button><button data-a="hint"><svg viewBox="0 0 24 24"><path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2z"/></svg>힌트</button><button data-a="put" class="put" data-q="1" disabled>착수</button>${k === "omok" ? "" : `<button data-a="pass"><svg viewBox="0 0 24 24"><path d="M6 5v14M18 5v14M10 12h4"/></svg>${k === "janggi" ? "한 수 쉼" : "통과"}</button>`}<button data-a="look"><svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5zM8 10h8M8 14h8"/></svg>복기</button><button data-a="resign"><svg viewBox="0 0 24 24"><path d="M6 21V4h11l-3 4 3 4H6"/></svg>기권</button></footer>`, {
      quit: async () => {
        if (over || await pause(() => ask2("대국을 잠시 멈출까요?", "지금까지의 수는 저장되어 있습니다. 불러오기의 이어하기에서 계속 둘 수 있습니다.", "나가기", "계속 두기"))) nav.home(s);
      },
      undo,
      hint,
      pass,
      put: () => {
        if (ghost >= 0) commit(ghost);
      },
      look: () => {
        if (!s.moves.length) return toast("아직 둔 수가 없습니다.");
        nav.review(toRec(s, 0, "진행 중"), { live: s });
      },
      resign: async () => {
        if (over) return;
        if (await pause(() => ask2("기권할까요?", two ? `${names(g2turn())}이 기권합니다.` : "이 판은 패배로 기록됩니다.", "기권", "계속 두기"))) finish(two ? 3 - g2turn() : opp, two ? `${sideName(k, g2turn())} 기권` : "기권");
      },
      menu: info
    }, { leave: () => {
      tok++;
      halt();
      clearInterval(timer);
      bd.destroy();
      removeEventListener("pagehide", bye);
    }, back: () => $("[data-a=quit]", el).click() });
    const bye = () => {
      if (!over) save();
    };
    addEventListener("pagehide", bye);
    const bd = new BoardView($(".host", el), set);
    const baseFlip = k === "janggi" && me === 2;
    bd.flip = baseFlip;
    function g2turn() {
      return sideAt(set, s.moves.length);
    }
    const myTurn = () => !over && !thinking && !modal && (two || g2turn() === me);
    const coarse = matchMedia("(pointer:coarse)").matches;
    const confirm = () => k !== "janggi" && (S2.cfg.confirm === "on" || S2.cfg.confirm === "auto" && (set.size === 19 || coarse && set.size >= 13));
    bd.aimMode = k !== "janggi" && set.size >= 13;
    if (!confirm()) $(".put", el).remove();
    async function pause(f) {
      paused = true;
      modal = true;
      try {
        return await f();
      } finally {
        paused = false;
        modal = false;
        tick = performance.now();
      }
    }
    function view() {
      const c = cellsOf(g2), t = g2turn(), v = { cells: c, last: s.moves.at(-1), ghost: confirm() ? ghost : -1, hints, turn: t, owner, dead: dead2 ?? [] };
      if (v.last === PASS) v.last = -1;
      if (g2.j) {
        if (sel >= 0) {
          v.sel = sel;
          v.dest = g2.j.legalMoves().filter((m) => from(m) === sel).map(to);
        }
        if (g2.j.inCheck()) v.check = g2.j.king[t];
      }
      if (g2.o) {
        if (v.last >= 0) v.line = g2.o.line(v.last);
        if (set.omokRule === "renju" && t === 1 && !over && (two || me === 1)) {
          v.bad = [];
          for (let p = 0; p < 225; p++) if (!g2.o.b[p] && g2.o.near[p] && g2.o.forbidden(p)) v.bad.push(p);
        }
      }
      return v;
    }
    function ui() {
      const t = g2turn();
      for (const c of [1, 2]) {
        const e = $(`[data-cap="${c}"]`, el);
        e.textContent = g2.b ? ` · 따낸 돌 ${g2.b.b.cap[c]}` : g2.j ? ` · ${g2.j.points(c)}점` : "";
      }
      $("#p1", el).classList.toggle("on", !over && t === me);
      $("#p2", el).classList.toggle("on", !over && t !== me);
      const b = $(".put", el);
      if (b) b.disabled = ghost < 0 || !myTurn();
      const dis = (a, x) => {
        const q = $(`[data-a=${a}]`, el);
        if (q) q.disabled = x;
      };
      dis("undo", over || !s.help || !canUndo());
      dis("hint", over || !s.help || !myTurn());
      dis("pass", !myTurn());
      dis("resign", over);
      clock();
    }
    function log() {
      const o = $(".log ol", el);
      if (!o) return;
      const h = build(set, []);
      o.innerHTML = s.moves.map((m, i) => {
        const c = cellsOf(h);
        const r = `<li><i class="dot ${k === "janggi" ? "j" : ""}${sideAt(set, i)}"></i>${notation(set, c, m)}</li>`;
        h.o?.put(m);
        h.j?.play(m);
        h.b?.play(m);
        return r;
      }).join("");
      o.scrollTop = 1e6;
    }
    const draw = (mv) => {
      bd.show(view(), mv);
      ui();
    };
    const say = (c, t, ms = 2600) => {
      const e = $(`[data-say="${c}"]`, el);
      if (!e) return;
      e.textContent = t;
      e.classList.add("on");
      setTimeout(() => {
        if (e.textContent === t) e.classList.remove("on");
      }, ms);
    };
    bd.onAim = (p) => {
      if (!myTurn() || k === "janggi" || !confirm() || p < 0) return;
      if (ghost !== p) {
        aimed = false;
      }
      if (!g2.o?.b[p] && !(g2.b && g2.b.b.c[g2.b.b.pt(p)])) {
        ghost = p;
        draw();
      }
    };
    let aimed = false;
    bd.onTap = (p) => {
      if (dead2 && two) {
        const b = g2.b.b, q = b.pt(p);
        if (b.c[q] === 1 || b.c[q] === 2) {
          const l = b.stones(q).map((z2) => b.ix(z2));
          dead2 = dead2.includes(p) ? dead2.filter((z2) => !l.includes(z2)) : [...dead2, ...l];
          owner = g2.b.score(dead2).owner;
          draw();
          tally();
        }
        return;
      }
      if (over) return;
      if (thinking) return toast(`${s.rival}의 차례입니다.`, 1200);
      if (!myTurn()) return;
      if (g2.j) {
        const t = g2turn(), q = g2.j.b[p];
        if (q && q >> 3 === t) {
          sel = sel === p ? -1 : p;
          if (sel >= 0 && !g2.j.legalMoves().some((m) => from(m) === sel)) {
            toast(g2.j.inCheck() ? "장군을 먼저 막아야 합니다." : "이 기물은 지금 움직일 수 없습니다.", 1400);
            play("error");
          } else play("select");
          return draw();
        }
        if (sel >= 0) {
          const m = sel * 90 + p;
          if (g2.j.legal(m)) return commit(m);
          play("error");
          toast(g2.j.inCheck() ? "장군을 먼저 막아야 합니다." : "갈 수 없는 자리입니다.", 1400);
          sel = -1;
          draw();
        }
        return;
      }
      if (confirm()) {
        if (ghost === p && aimed) return commit(p);
        aimed = ghost === p;
        if (aimed) {
          const why = bad(p);
          if (why) {
            toast(why);
            play("error");
            ghost = -1;
            aimed = false;
          }
          draw();
        }
        return;
      }
      commit(p);
    };
    const bad = (m) => g2.b ? g2.b.why(m) : g2.o ? g2.o.b[m] ? "이미 돌이 있습니다." : g2turn() === 1 && g2.o.forbidden(m) ? `${g2.o.forbidden(m)} 금수입니다.` : null : g2.j.legal(m) ? null : "둘 수 없는 수입니다.";
    function commit(m) {
      const w2 = bad(m);
      if (w2) {
        play("error");
        toast(w2);
        ghost = -1;
        aimed = false;
        return draw();
      }
      move(m);
    }
    function move(m) {
      const t = g2turn(), pre = cellsOf(g2), wasFacing = !!g2.j?.facing();
      spend();
      const won5 = g2.o && m >= 0 && g2.o.wins(m, t);
      g2.o?.put(m);
      g2.j?.play(m);
      g2.b?.play(m);
      s.moves.push(m);
      ghost = sel = -1;
      aimed = false;
      hints = [];
      if (s.clock.byo && s.left[t - 1] <= 0) s.left[t - 1] = 0;
      const post = cellsOf(g2), gone = [];
      if (m !== PASS) {
        for (let i = 0; i < pre.length; i++) if (pre[i] && pre[i] !== post[i] && !(g2.j && i === from(m))) gone.push([i, pre[i]]);
      }
      play(m === PASS ? "select" : gone.length ? "capture" : g2.j ? "wood" : t === 1 ? "stone" : "white", 0.97 + Math.random() * 0.06);
      draw(m === PASS ? void 0 : { m, gone });
      log();
      save();
      if (m === PASS) say(t, k === "janggi" ? "한 수 쉽니다." : "통과합니다.");
      if (won5) return setTimeout(() => finish(t, "오목 완성"), 650);
      if (g2.o && s.moves.length >= 225) return finish(0, "판이 가득 참");
      if (g2.j) {
        if (g2.j.inCheck()) {
          if (!g2.j.legalMoves().length) {
            play("check");
            return setTimeout(() => finish(t, "외통"), 650);
          }
          play("check");
          say(t, "장군이오!");
        }
        if (g2.j.repeats() >= 3) return finish(0, "같은 모양 3회 반복");
        if (g2.j.passes >= 2 || s.moves.length >= 300) {
          if (!set.janggiScore) return finish(0, g2.j.passes >= 2 ? "서로 한 수 쉼" : "300수 무승부");
          const a = g2.j.points(1), b = g2.j.points(2);
          return finish(a > b ? 1 : 2, `점수 ${a} 대 ${b}`);
        }
        if (g2.j.facing() && !wasFacing && m !== PASS) return void bik(t);
      }
      if (g2.b && g2.b.b.passes >= 2) return void count2();
      next();
    }
    async function bik(t) {
      const o = 3 - t;
      let yes;
      if (!two && o !== me) {
        yes = lastVal < -0.3;
        if (!yes) say(o, "빅장을 받지 않겠소.");
      } else yes = await pause(() => ask2("빅장입니다", `두 궁이 마주 보았습니다. ${two ? sideName(k, o) + " 쪽이 " : ""}빅장을 받으면 무승부가 됩니다.`, "빅장을 받는다", "계속 둔다", true));
      if (yes) finish(0, "빅장 수락");
      else next();
    }
    function next() {
      if (over) return;
      const t = g2turn();
      if (two && k === "janggi" && flipNow) {
        bd.flip = t === 2;
        draw();
      }
      if (!two && t !== me) return void (s.coach ? advise().then(() => brain(t)) : brain(t));
      if (g2.j && !g2.j.legalMoves().length) toast("움직일 수 있는 기물이 없습니다. 한 수 쉬어 주세요.");
      ui();
    }
    async function advise() {
      const n2 = s.moves.length - 1, m = s.moves[n2], box = $(".coach p", el), id = tok;
      if (n2 < 0 || !box || m === PASS) return;
      box.textContent = "두신 수를 살펴보고 있습니다.";
      const r = await ai(set, s.moves.slice(0, n2), { level: 1, ms: 450, seed: 7, style: "", exact: true });
      if (id !== tok || over || !el.isConnected) return;
      const i = r.cands.findIndex((c2) => c2.move === m), b = r.cands[0];
      if (!b) return;
      const c = cellsOf(build(set, s.moves.slice(0, n2)));
      box.textContent = i === 0 ? `아주 좋은 수입니다. ${b.reason}` : i > 0 ? `좋은 수입니다. ${r.cands[i].reason}` : k === "janggi" ? `괜찮습니다. 이런 수도 있었습니다. ${b.reason}` : `괜찮습니다. 다음에는 ${notation(set, c, b.move)}도 생각해 보세요. ${b.reason}`;
    }
    async function brain(t) {
      if (over || !el.isConnected) return;
      const id = ++tok, t0 = performance.now();
      thinking = true;
      $("#p2", el).classList.add("think");
      ui();
      const T = tier(s.skill ?? (s.src.t === "stage" && s.level === stage.level ? stageSkill(s.src.no) : LEVEL_SKILL[s.level]));
      let ms = LEVEL_MS[T.level] * T.share;
      if (timed) {
        const r2 = s.left[t - 1];
        ms = Math.min(ms, Math.max(200, r2 > 0 && s.clock.main ? r2 * 30 + s.clock.byo * 500 : s.clock.byo * 550));
      }
      const r = await ai(set, s.moves.slice(), { level: T.level, ease: T.ease, ms, seed: s.seed, style: styleOf(s.rival) });
      const w2 = 380 - (performance.now() - t0);
      if (w2 > 0) await new Promise((q) => setTimeout(q, w2));
      if (id !== tok || over) return;
      while (modal) {
        await new Promise((q) => setTimeout(q, 120));
        if (id !== tok || over) return;
      }
      thinking = false;
      $("#p2", el).classList.remove("think");
      lastVal = r.value;
      resign = r.resign ? resign + 1 : 0;
      if (resign >= 2) {
        say(t, "내가 졌소. 좋은 수였소.");
        return finish(me, "상대 기권");
      }
      let m = r.move;
      const ok = g2.b ? g2.b.legal(m) : g2.o ? g2.o.legal(m) : g2.j.legal(m);
      if (!ok) m = g2.b ? PASS : g2.o ? [...Array(225).keys()].find((p) => g2.o.legal(p)) : g2.j.legalMoves()[0];
      move(m);
    }
    let cs = null;
    async function count2() {
      modal = true;
      paused = true;
      const id = ++tok;
      toast("사석을 가려 보고 있습니다.", 1500);
      const d = await dead(set, s.moves.slice());
      if (id !== tok) return;
      dead2 = d;
      owner = g2.b.score(d).owner;
      draw();
      tally();
    }
    function tally() {
      const r = g2.b.score(dead2), b = r.black, w2 = r.white;
      cs?.close();
      cs = sheet(`<h2>계가</h2><div class="vs"><p><i class="dot 1"></i>흑<b>${b}</b></p><p><i class="dot 2"></i>백<b>${w2}</b></p></div><p>${b === w2 ? "비겼습니다." : `${b > w2 ? "흑" : "백"}이 ${Math.abs(b - w2)}집 앞섭니다.`} 백의 집에는 덤 ${g2.b.komi}집이 들어 있습니다. 흐린 돌은 잡힌 돌로 셌습니다.</p>${two ? "<p>잡힌 돌이 다르면 판에서 돌을 눌러 바꾸세요.</p>" : ""}<div class="row"><button class="sm" data-a="re">이의 있음 · 대국 재개</button><button class="sm red" data-a="ok">계가 동의</button></div>`, {
        re: () => {
          cs.close();
          dead2 = null;
          owner = null;
          modal = paused = false;
          tick = performance.now();
          s.moves.splice(-2);
          g2 = build(set, s.moves);
          save();
          draw();
          log();
          toast("판을 되돌렸습니다. 잡힌 돌은 직접 따내며 확인하세요.");
          next();
        },
        ok: () => {
          cs.close();
          modal = paused = false;
          const d = dead2;
          finish(b === w2 ? 0 : b > w2 ? 1 : 2, `흑 ${b} 대 백 ${w2}`, d);
        }
      }, { cls: "low", lock: true });
    }
    function canUndo() {
      return two ? s.moves.length > 0 : s.moves.some((_, i) => sideAt(set, i) === me);
    }
    async function undo() {
      if (over || !canUndo()) return;
      if (two && !await pause(() => ask2("무르기", `${sideName(k, 3 - g2turn())} 쪽이 마지막 수를 무르려 합니다. 상대도 동의하나요?`, "동의", "거절"))) return;
      tok++;
      halt();
      thinking = false;
      $("#p2", el).classList.remove("think");
      if (two) s.moves.pop();
      else {
        while (s.moves.length && sideAt(set, s.moves.length - 1) !== me) s.moves.pop();
        s.moves.pop();
      }
      s.undo++;
      resign = 0;
      sel = ghost = -1;
      hints = [];
      tick = performance.now();
      g2 = build(set, s.moves);
      save();
      draw();
      log();
      play("march");
      if (!two && g2turn() !== me) next();
    }
    async function hint() {
      if (!myTurn()) return;
      const id = ++tok;
      modal = true;
      paused = true;
      toast("좋은 자리를 찾는 중입니다.", 1600);
      const r = await ai(set, s.moves.slice(), { level: 2, ms: 1800, seed: 7, style: "", exact: true });
      modal = paused = false;
      tick = performance.now();
      if (id !== tok || over) return;
      s.hint++;
      save();
      hints = r.cands.map((c2) => c2.move);
      draw();
      const c = cellsOf(g2);
      sheet(`<h2>힌트</h2><ol class="hints">${r.cands.map((q, i) => `<li><b class="h${i}">${"一二三"[i]}</b><div><strong>${notation(set, c, q.move)}</strong><p>${esc(q.reason)}</p></div></li>`).join("")}</ol><div class="row"><button class="sm red" data-a="close">판 보기</button></div>`, {}, { cls: "low" });
    }
    async function pass() {
      if (!myTurn()) return;
      if (g2.j?.inCheck()) {
        play("error");
        return toast("장군 중에는 쉴 수 없습니다.");
      }
      if (await pause(() => ask2(k === "janggi" ? "한 수 쉴까요?" : "통과할까요?", k === "janggi" ? "양쪽이 이어서 쉬면 대국이 끝납니다." : "양쪽이 이어서 통과하면 계가를 시작합니다.", k === "janggi" ? "쉰다" : "통과", "계속 두기"))) move(PASS);
    }
    function info() {
      paused = modal = true;
      const done = () => {
        paused = modal = false;
        tick = performance.now();
        ui();
      };
      const q = sheet(`<h2>대국 정보</h2><dl><dt>규칙</dt><dd>${esc(ruleText(set))}</dd>${k === "janggi" ? `<dt>상차림</dt><dd>초 ${FORMATION_KO[set.cho]} · 한 ${FORMATION_KO[set.han]}</dd>` : ""}<dt>둔 수</dt><dd>${s.moves.length}수</dd><dt>도움</dt><dd>${s.help ? `무르기 ${s.undo}번 · 힌트 ${s.hint}번` : "사용 안 함"}</dd></dl>${two && k === "janggi" ? `<div class="row"><button class="sm" data-a="flip">차례마다 판 돌리기: ${flipNow ? "켬" : "끔"}</button></div>` : ""}<div class="row"><button class="sm" data-a="set">설정</button><button class="sm red" data-a="close">계속 두기</button></div>`, {
        flip: () => {
          flipNow = !flipNow;
          bd.flip = flipNow ? g2turn() === 2 : baseFlip;
          draw();
          q.close();
          done();
        },
        set: () => {
          q.close();
          done();
          nav.settings(() => openGame(s));
        }
      }, { close: done });
    }
    function spend() {
      const n2 = performance.now(), t = g2turn() - 1;
      if (timed && !paused && !document.hidden && !over) {
        const d = (n2 - tick) / 1e3;
        if (s.left[t] > 0) {
          s.left[t] -= d;
          if (s.left[t] <= 0 && s.clock.byo) {
            byo = s.clock.byo + s.left[t];
            s.left[t] = 0;
          }
        } else if (s.clock.byo) byo -= d;
      }
      tick = n2;
    }
    let byo = s.clock.byo, byoFor = -1;
    function clock() {
      for (const c of [1, 2]) {
        const e = $(`[data-t="${c}"]`, el);
        if (!e) continue;
        if (!timed) {
          e.textContent = "";
          continue;
        }
        const inB = s.left[c - 1] <= 0 && s.clock.byo;
        e.textContent = inB ? `초읽기 ${Math.ceil(byoFor === c ? Math.max(0, byo) : s.clock.byo)}초 · ${s.per[c - 1]}회` : clockText(s.left[c - 1]);
        e.classList.toggle("hot", !!inB || s.left[c - 1] < 20);
      }
    }
    const timer = setInterval(() => {
      if (!timed || over) return;
      const t = g2turn();
      if (byoFor !== t) {
        byoFor = t;
        byo = s.clock.byo;
      }
      spend();
      if (s.left[t - 1] <= 0) {
        if (!s.clock.byo) return finish(3 - t, "시간패");
        if (byo <= 0) {
          s.per[t - 1]--;
          byo = s.clock.byo;
          if (s.per[t - 1] <= 0) return finish(3 - t, "시간패");
          toast(`초읽기 ${s.per[t - 1]}회 남았습니다.`, 1200);
        }
      }
      clock();
    }, 250);
    function finish(win, why, d) {
      if (over) return;
      over = true;
      tok++;
      halt();
      thinking = false;
      $("#p2", el).classList.remove("think");
      s.done = { win, why, dead: d };
      owner = null;
      if (g2.b && d) {
        dead2 = d;
        owner = g2.b.score(d).owner;
      }
      settle(s);
      draw();
      const ok = two ? win > 0 : win === me;
      if (!two && stage) say(opp, win === me ? "훌륭한 한 판이었소." : win ? "다시 오시오. 기다리겠소." : "승부를 가리지 못했구려.");
      play(win === 0 ? "select" : ok ? "win" : "lose");
      setTimeout(() => {
        if (el.isConnected) nav.result(s);
      }, ok && S2.cfg.fx === "high" ? 900 : 500);
    }
    bd.cv.addEventListener("contextmenu", (e) => e.preventDefault());
    log();
    draw();
    if (s.done) {
      nav.result(s);
      return;
    }
    if (!s.moves.length && stage) setTimeout(() => say(opp, "먼저 한 수 배우겠소."), 500);
    if (g2.b && g2.b.b.passes >= 2) void count2();
    else if (g2.o && s.moves.length && g2.o.line(s.moves.at(-1))) finish(sideAt(set, s.moves.length - 1), "오목 완성");
    else if (g2.j && g2.j.inCheck() && !g2.j.legalMoves().length) finish(3 - g2turn(), "외통");
    else next();
  }
  var toRec = (s, win, why) => ({ id: s.id, at: Date.now(), title: s.src.t === "stage" ? `${REALMS[s.src.realm].name} ${s.src.no}탄 ${STAGES[s.src.realm][s.src.no - 1].title}` : s.src.t === "practice" ? s.src.title : `자유 대국 · ${KN[s.setup.kind]}`, setup: s.setup, moves: s.moves.slice(), human: s.human, rival: s.human ? s.rival : "2인 대국", level: s.level, win, why, undo: s.undo, hint: s.hint, stage: s.src.t === "stage" ? `${s.src.slot}:${s.setup.kind}:${s.src.realm}:${s.src.no}` : void 0 });
  function settle(s) {
    if (S2.paid.includes(s.id)) {
      save();
      return;
    }
    S2.paid.push(s.id);
    if (S2.paid.length > 600) S2.paid.splice(0, 200);
    const d = s.done, k = s.setup.kind, won = s.human > 0 && d.win === s.human, prac = s.src.t === "practice";
    S2.recs.unshift(toRec(s, d.win, d.why));
    while (S2.recs.length > 100) {
      let i = S2.recs.length - 1;
      while (i > 20 && (S2.recs[i].fav || S2.recs[i].stage?.endsWith(":40"))) i--;
      S2.recs.splice(i, 1);
    }
    if (won) {
      const q = s.src;
      s.gain = q.t === "stage" ? prize(s.skill ?? LEVEL_SKILL[s.level], q.no, !S2.slots[q.slot]?.tracks[k].prog[q.realm][q.no]) : prac ? LESSON : COIN[s.level];
      S2.coins += s.gain;
    }
    if (s.human && !prac) {
      S2.stat[k][s.level][won ? 0 : d.win ? 2 : 1]++;
      if (won) {
        S2.xp[k] += XP[s.level];
        s.rewarded = true;
      }
    }
    if (s.src.t === "stage") {
      const sl0 = S2.slots[s.src.slot], sl = sl0?.tracks[k];
      if (sl0 && sl) {
        const key = `${s.src.realm}-${s.src.no}`;
        sl0.updated = Date.now();
        if (d.win) sl.tries[key] = (sl.tries[key] ?? 0) + 1;
        if (won) {
          const st = 1 + (s.undo ? 0 : 1) + (s.hint ? 0 : 1), o = sl.prog[s.src.realm][s.src.no];
          sl.prog[s.src.realm][s.src.no] = { stars: Math.max(st, o?.stars ?? 0), level: Math.max(s.level, o?.level ?? 0), plies: s.moves.length, at: Date.now() };
          if (s.src.no === 40) sl.ended[s.src.realm] ??= Date.now();
        }
      }
    }
    if (s.match && d.win) {
      if (s.human) s.match.win[won ? 0 : 1]++;
      else s.match.win[d.win === 1 === (s.match.idx % 2 === 0) ? 0 : 1]++;
    }
    save();
  }
  var rankLine = (k) => {
    const r = rank(S2.xp[k]);
    return { name: RANKS[r][0], next: r < 9 ? RANKS[r + 1][1] : 0, pct: r < 9 ? (S2.xp[k] - RANKS[r][1]) / (RANKS[r + 1][1] - RANKS[r][1]) * 100 : 100 };
  };

  // src/ui/screens.ts
  var R3 = ["wei", "shu", "wu"];
  var KS = ["baduk", "omok", "janggi"];
  var btn = (a, t, c = "", dis = false) => `<button class="big ${c}" data-a="${a}" ${dis ? "disabled" : ""}><span>${t}</span></button>`;
  var stars = (n2) => `<span class="stars" aria-label="별 ${n2}개">${"★".repeat(n2)}<i>${"★".repeat(3 - n2)}</i></span>`;
  var seg = (a, l, v) => `<div class="seg">${l.map(([k, t]) => `<button data-a="${a}:${k}" aria-pressed="${k === v}">${t}</button>`).join("")}</div>`;
  var petals = () => S2.cfg.fx === "high" ? `<div class="petals" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="left:${i * 37 % 100}%;animation-duration:${11 + i * 5 % 9}s;animation-delay:-${i * 2.3}s;scale:${0.6 + i % 4 * 0.18}"></i>`).join("")}</div>` : "";
  var curName = (s) => s.src.t === "stage" ? `${KN[s.setup.kind]} · ${REALMS[s.src.realm].name} ${s.src.no}탄 ${STAGES[s.src.realm][s.src.no - 1].title}` : s.src.t === "practice" ? s.src.title : `자유 대국 · ${KN[s.setup.kind]}`;
  var met = false;
  nav.mode = () => mode();
  nav.title = () => {
    if (fresher()) return;
    const live = S2.cur && !S2.cur.done, away = S2.city ? Date.now() - S2.city.at : 0, got2 = collect();
    if (got2 && away > 6e5) setTimeout(() => toast(`${S2.city.name}에서 엽전 ${got2.toLocaleString()}개가 들어왔습니다.`, 3200), 700);
    screen(
      "art",
      `<div class="blur t"></div><div class="pic" style="--i:url(img/title.webp)"><h1 class="vh">풍운록</h1>${petals()}<div class="mist"></div>
  <button class="hot" style="left:15.2%;top:55.4%;right:15.2%;bottom:34.4%" data-a="start" aria-label="게임시작"></button><button class="hot" style="left:16.4%;top:66.6%;right:16.4%;bottom:25%" data-a="load" aria-label="불러오기"></button><button class="hot" style="left:16.4%;top:75.9%;right:16.4%;bottom:15.2%" data-a="set" aria-label="설정"></button>
  <nav class="sub"><button data-a="rec">기보</button><button data-a="me">내 정보</button><button data-a="shop">상점</button><button data-a="items">아이템</button><button data-a="city">도성</button></nav>${live ? `<button class="ribbon" data-a="go">이어하기 · ${esc(curName(S2.cur))}</button>` : ""}</div>`,
      { start: mode, load: () => slots(true), set: () => nav.settings(nav.title), rec: records, me: profile, shop: () => nav.shop(), items: nav.items, city: nav.city, go: () => openGame(S2.cur), touch: (_, b) => {
        met = true;
        b.remove();
      } }
    );
    hush();
    music(true);
    if (!met) {
      const b = document.createElement("button");
      b.className = "gate";
      b.dataset.a = "touch";
      b.innerHTML = "<span>화면을 누르세요</span>";
      $(".art").append(b);
    }
  };
  function mode() {
    music(false);
    screen("art", `<div class="blur m"></div><div class="pic" style="--i:url(img/mode.webp)"><h1 class="vh">모드 선택</h1>${petals()}<button class="hot" style="left:1%;top:1%;right:84%;bottom:93%" data-a="back" aria-label="뒤로"></button>
  <button class="hot card" style="left:5.3%;top:24.5%;right:5.3%;bottom:50.4%" data-a="story" aria-label="시나리오 모드"></button><button class="hot card" style="left:5.3%;top:51.4%;right:5.3%;bottom:21.4%" data-a="free" aria-label="자유대전 모드"></button><button class="lcard" data-a="learn"><span>한수배우기 모드</span></button></div>`, { back: nav.title, story: () => slots(false), free: free2, learn: () => nav.learn() }, { back: nav.title });
  }
  nav.home = (s) => {
    if (s.coach) nav.learn(s.setup.kind);
    else if (s.src.t === "stage") nav.map(s.src.slot, s.src.realm, s.setup.kind);
    else if (s.src.t === "practice") records();
    else nav.title();
  };
  function slots(load2) {
    music(false);
    const c = S2.cur && !S2.cur.done ? S2.cur : null;
    const el = screen("page", `${head(load2 ? "불러오기" : "여정 선택", "세 개의 여정을 따로 저장합니다")}<main>
  <button class="cont" data-a="go" ${c ? "" : "disabled"}><b>이어하기</b><small>${c ? `${esc(curName(c))} · ${c.moves.length}수까지 둠` : "진행 중인 대국이 없습니다"}</small></button>
  ${S2.slots.map((s, i) => {
      if (!s) return `<article class="slot empty"><h2>여정 ${"一二三"[i]}</h2><p>비어 있는 자리입니다.</p>${btn("new:" + i, "새 여정")}</article>`;
      const n2 = KS.map((k) => doneOf(s.tracks[k])), st = KS.reduce((a, k) => a + starOf(s.tracks[k]), 0);
      return `<article class="slot"><h2>여정 ${"一二三"[i]}<small>${when(s.updated)}</small></h2><div class="tri">${KS.map((k, j) => `<p><b>${KN[k]}</b><span class="meter"><i style="width:${n2[j] / 120 * 100}%"></i></span>${n2[j]}/120</p>`).join("")}</div><p>별 ${st}개 · ${s.mode < 0 ? "권장 난이도" : LV[s.mode] + " 고정"}</p><div class="row"><button class="sm" data-a="del:${i}">지우기</button><button class="sm red" data-a="open:${i}">여정 계속</button></div></article>`;
    }).join("")}</main>`, {
      back: load2 ? nav.title : mode,
      go: () => c && openGame(c),
      open: (i) => kinds(+i),
      new: (i) => {
        const q = sheet(`<h2>새 여정의 난이도</h2><p>권장은 1탄이 가장 쉽고 한 탄마다 조금씩 어려워집니다. 아래에서 하나를 고르면 40탄까지 그 난이도로 진행하며, 그 안에서 조금씩 어려워집니다. 난이도는 여기서 한 번만 정합니다.</p>${btn("m:-1", "권장 난이도", "red")}<div class="grid4">${LV.map((l, j) => `<button class="sm" data-a="m:${j}">${l}</button>`).join("")}</div>`, { m: (v) => {
          q.close();
          S2.slots[+i] = newSlot(+v);
          save();
          kinds(+i);
        } });
      },
      del: async (i) => {
        if (await ask2("여정을 지울까요?", "이 여정의 진행과 별이 사라지며 되돌릴 수 없습니다. 경험치와 엽전, 기보는 남습니다.", "지우기", "그대로 두기")) {
          S2.slots[+i] = null;
          if (S2.cur?.src.t === "stage" && S2.cur.src.slot === +i) S2.cur = null;
          save();
          slots(load2);
        }
      }
    }, { back: load2 ? nav.title : mode });
    void el;
  }
  function kinds(i) {
    const s = S2.slots[i];
    const note = { baduk: "영토를 두고 겨룬다. 9줄에서 시작해 마지막은 19줄", omok: "다섯을 먼저 잇는다. 한 판이 짧고 빠르다", janggi: "진형을 펼쳐 궁을 잡는다. 상차림을 직접 고른다" };
    const art2 = { baduk: '<i class="st b"></i><i class="st w"></i><i class="st b"></i>', omok: '<i class="st b"></i><i class="st b"></i><i class="st b"></i>', janggi: '<i class="jg c">楚</i><i class="jg h">漢</i>' };
    screen("page", `${head("종목 선택", `여정 ${"一二三"[i]} · 고른 종목으로 120탄을 둡니다`)}<main>${KS.map((k) => {
      const n2 = doneOf(s.tracks[k]);
      return `<button class="kind" data-a="go:${k}"><span class="art ${k}">${art2[k]}</span><div><h2>${KN[k]}${s.kind === k ? "<small>최근</small>" : ""}</h2><p>${note[k]}</p><span class="meter"><i style="width:${n2 / 1.2}%"></i></span><small>${n2}/120탄 · 별 ${starOf(s.tracks[k])}</small></div></button>`;
    }).join("")}<p class="note">종목마다 진도를 따로 저장합니다. 언제든 돌아와 다른 종목으로 둘 수 있습니다.</p></main>`, { back: () => slots(false), go: (k) => {
      s.kind = k;
      save();
      realms(i, k);
    } }, { back: () => slots(false) });
  }
  function realms(i, k) {
    const s = S2.slots[i].tracks[k];
    screen("page realm", `${head("나라 선택", `${KN[k]} · 세 나라의 이야기가 모두 열려 있습니다`)}<main>${R3.map((r) => {
      const q = REALMS[r], n2 = Object.keys(s.prog[r]).length, st = Object.values(s.prog[r]).reduce((a, x) => a + x.stars, 0);
      return `<button class="nation" data-a="go:${r}" style="--c:${q.color};--x:${r === "wei" ? "62% 30%" : r === "shu" ? "8% 62%" : "100% 92%"}"><span class="han">${q.han}</span><div><h2>${q.name}<small>${q.tag}</small></h2><p>${q.start}</p><span class="meter"><i style="width:${n2 / 40 * 100}%"></i></span><small>${n2}/40탄 · 별 ${st}/120${n2 === 40 ? " · 완주" : ""}</small></div></button>${s.ended[r] ? `<button class="sm" data-a="end:${r}">${q.name}의 결말과 완주 기보첩</button>` : ""}`;
    }).join("")}</main>`, { back: () => kinds(i), go: (r) => nav.map(i, r, k), end: (r) => ending(i, r, k) }, { back: () => kinds(i) });
  }
  var zoomLv = 1;
  nav.map = (i, r0, k, o = {}) => {
    const s = S2.slots[i], r = r0;
    if (!s) return slots(false);
    const q = REALMS[r], list2 = STAGES[r].map((x) => stageOf(r, x.no, k)), P = s.tracks[k].prog[r];
    let open = 1;
    while (open <= 40 && P[open]) open++;
    const cur2 = Math.min(40, open);
    let act = Math.floor(((o.march && o.march < 40 ? o.march + 1 : cur2) - 1) / 10), raf = 0;
    const el = screen("mapv", `<header class="top"><button class="ic" data-a="back" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M20 12H5m6-7-7 7 7 7"/></svg></button><div><h1>${q.name} · <span id="an"></span></h1><p id="as"></p></div><button class="ic" data-a="zoom" aria-label="지도 확대"><svg viewBox="0 0 24 24"><path d="M11 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM16 16l5 5M8 11h6M11 8v6"/></svg></button></header><nav class="tabs"></nav><div class="scroll"><div class="world"></div></div><div class="strip"></div>`, {
      back: () => realms(i, k),
      zoom: () => {
        zoomLv = zoomLv >= 2 ? 1 : zoomLv + 0.5;
        size();
        focus(cur2);
        toast(`지도 ${zoomLv}배`, 900);
      },
      act: (n2) => {
        act = +n2;
        paint();
        focus(act * 10 + 1);
      },
      go: (n2) => pick3(+n2)
    }, { leave: () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    }, back: () => realms(i, k) });
    const sc = $(".scroll", el), W = $(".world", el);
    const size = () => {
      const h = sc.clientHeight * zoomLv;
      W.style.height = h + "px";
      W.style.width = h * 1.5 + "px";
    };
    const focus = (n2, sm = true) => {
      const st = list2[n2 - 1];
      sc.scrollTo({ left: W.clientWidth * st.x / 100 - sc.clientWidth / 2, top: W.clientHeight * st.y / 100 - sc.clientHeight / 2, behavior: sm && S2.cfg.fx === "high" ? "smooth" : "auto" });
      $(`.strip [data-n="${n2}"]`, el)?.scrollIntoView({ inline: "center", block: "nearest" });
    };
    const ro = new ResizeObserver(size);
    ro.observe(sc);
    let dx = 0, dy = 0, dn = false;
    sc.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      dn = true;
      dx = e.clientX + sc.scrollLeft;
      dy = e.clientY + sc.scrollTop;
    });
    sc.addEventListener("pointermove", (e) => {
      if (dn) {
        sc.scrollLeft = dx - e.clientX;
        sc.scrollTop = dy - e.clientY;
      }
    });
    for (const t of ["pointerup", "pointerleave"]) sc.addEventListener(t, () => {
      dn = false;
    });
    function paint() {
      const a = list2.slice(act * 10, act * 10 + 10), pt = (x) => [x.x * 15, x.y * 10];
      $("#an", el).textContent = q.acts[act];
      const done = Object.keys(P).length;
      $("#as", el).textContent = `${KN[k]} ${done}/40탄 · 별 ${Object.values(P).reduce((m, x) => m + x.stars, 0)}개`;
      $(".tabs", el).innerHTML = q.acts.map((t, j) => `<button data-a="act:${j}" aria-pressed="${j === act}" ${open < j * 10 + 1 ? 'class="far"' : ""}>${j + 1}권<small>${j * 10 + 1}~${j * 10 + 10}탄</small></button>`).join("");
      const seg2 = a.slice(1).map((b, j) => {
        const [x1, y1] = pt(a[j]), [x2, y2] = pt(b), mx = (x1 + x2) / 2 + (y2 - y1) * 0.16, my = (y1 + y2) / 2 - (x2 - x1) * 0.16;
        return `<path id="s${b.no}" class="${b.no <= open && !(o.march === b.no - 1) ? "on" : ""}" d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}"/>`;
      }).join("");
      W.innerHTML = `<svg class="ink" viewBox="0 0 1500 1000" preserveAspectRatio="none" aria-hidden="true">${seg2}</svg>${a.map((b) => {
        const d = P[b.no], lock = b.no > open;
        return `<button class="node ${d ? "done" : lock ? "lock" : "cur"} ${b.boss ? "boss" : ""}" style="left:${b.x}%;top:${b.y}%" data-a="go:${b.no}" aria-label="${b.no}탄 ${b.title}${lock ? " 잠김" : ""}"><span class="pin">${d ? "勝" : lock ? '<svg viewBox="0 0 24 24"><path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"/></svg>' : '<svg viewBox="0 0 24 24" class="fl"><path d="M6 22V3l13 4-13 5"/></svg>'}</span><em>${b.no} ${b.title}</em>${d ? stars(d.stars) : ""}</button>`;
      }).join("")}${S2.cfg.fx === "high" ? '<div class="mist"></div><div class="mist b"></div>' : ""}<span class="horse" hidden>馬</span>`;
      $(".strip", el).innerHTML = a.map((b) => {
        const d = P[b.no], lock = b.no > open;
        return `<button data-n="${b.no}" data-a="go:${b.no}" class="${d ? "done" : lock ? "lock" : "cur"}"><b>${b.no}</b><span>${b.title}<small>${lock ? "잠김" : b.rival + (k === "baduk" ? ` · ${b.size}줄` : "")}</small></span></button>`;
      }).join("");
    }
    function pick3(n2) {
      if (n2 > open) {
        play("error");
        return toast(`${n2 - 1}탄에서 이기면 열립니다.`);
      }
      briefing(i, r, n2, k);
    }
    size();
    paint();
    requestAnimationFrame(() => {
      size();
      focus(o.march && o.march % 10 ? o.march : act * 10 + 1 > cur2 ? act * 10 + 1 : Math.max(act * 10 + 1, Math.min(cur2, act * 10 + 10)), false);
    });
    if (o.march && o.march < 40) {
      const n2 = o.march + 1, p = document.getElementById("s" + n2), hs = $(".horse", el);
      if (!p) {
        setTimeout(() => {
          play("unlock");
          toast(`${q.acts[act]}이 열렸습니다.`);
        }, 500);
        return;
      }
      play("march");
      const L = p.getTotalLength(), t0 = performance.now(), D3 = S2.cfg.fx === "high" ? 1700 : 300;
      p.classList.add("on");
      p.style.strokeDasharray = `${L}`;
      hs.hidden = false;
      const f = () => {
        const k2 = Math.min(1, (performance.now() - t0) / D3), z2 = p.getPointAtLength(L * k2);
        p.style.strokeDashoffset = String(L * (1 - k2));
        hs.style.left = z2.x / 15 + "%";
        hs.style.top = z2.y / 10 + "%";
        if (k2 < 1) raf = requestAnimationFrame(f);
        else {
          hs.hidden = true;
          p.style.strokeDasharray = "";
          play("unlock");
          focus(n2);
        }
      };
      raf = requestAnimationFrame(f);
    }
  };
  function briefing(i, r, n2, k) {
    const sl = S2.slots[i].tracks[k], mode2 = S2.slots[i].mode, st = stageOf(r, n2, k), key = `${r}-${n2}`;
    let form = 0;
    const human = (sl.tries[key] ?? 0) % 2 ? 2 : 1, d = sl.prog[r][n2];
    const mine = S2.cur && !S2.cur.done && S2.cur.src.t === "stage" && S2.cur.src.slot === i && S2.cur.src.realm === r && S2.cur.src.no === n2 && S2.cur.setup.kind === k;
    const set = () => ({ ...defaultSetup(st.game, st.size) });
    const body = () => `<div class="vsb">${flag(st.rival, "lg")}<div><small>${REALMS[r].name} ${n2}탄</small><h2>${st.title}</h2><p>상대 ${st.rival}</p></div></div>
  <p class="intro">${st.intro}</p><blockquote>“${st.line}”</blockquote>
  <dl><dt>종목</dt><dd>${KN[st.game]} · ${ruleText(set())}</dd><dt>내 차례</dt><dd>${sideName(st.game, human)} (${human === 1 ? "먼저" : "나중에"} 둠)</dd>${d ? `<dt>최고 기록</dt><dd>${stars(d.stars)}</dd>` : ""}</dl>
  <p class="gain">이기면 엽전 <b>${prize(mode2 < 0 ? stageSkill(n2) : fixedSkill(mode2, n2), n2, !d).toLocaleString()}</b>${d ? "" : " (처음 깨는 탄은 두 배)"}</p>
  ${st.game === "janggi" ? `<h3>내 상차림</h3>${seg("fm", FORMATIONS.map((f, j) => [String(j), `${f}<small>${FORMATION_KO[j]}</small>`]), String(form))}` : ""}
  <p class="goal">★ 승리&emsp;★ 무르기 없이&emsp;★ 힌트 없이</p><div class="row">${mine ? `<button class="sm" data-a="cont">두던 판 잇기</button>` : ""}<button class="sm" data-a="help">규칙 보기</button></div>${btn("start", "출전", "red")}`;
    const q = sheet(body(), {
      fm: (v) => {
        form = +v;
        re();
      },
      help: () => rules(st.game),
      cont: () => openGame(S2.cur),
      start: async () => {
        if (S2.cur && !S2.cur.done && S2.cur.moves.length > 2 && !await ask2("두던 판이 있습니다", `${curName(S2.cur)}을 그만두고 새 판을 시작할까요?`, "새로 시작", "돌아가기")) return;
        begin(i, r, n2, k, form);
      }
    }, { cls: "paper" });
    const re = () => {
      const b = $(".box", q.el), t = b.scrollTop;
      b.innerHTML = body();
      b.scrollTop = t;
    };
  }
  function begin(i, r, n2, k, form, told = true) {
    const mode2 = S2.slots[i].mode, lv = mode2 < 0 ? STAGES[r][n2 - 1].level : mode2, skill = mode2 < 0 ? stageSkill(n2) : fixedSkill(mode2, n2);
    const sl = S2.slots[i].tracks[k], st = stageOf(r, n2, k), human = (sl.tries[`${r}-${n2}`] ?? 0) % 2 ? 2 : 1, seed = Math.random() * 1e9 | 0, set = defaultSetup(st.game, st.size);
    const of = new Rng(seed).int(4);
    set.cho = human === 1 ? form : of;
    set.han = human === 2 ? form : of;
    const s = { v: 10, id: uid(), src: { t: "stage", slot: i, realm: r, no: n2 }, setup: set, level: lv, power: 1, skill, rival: st.rival, human, moves: [], seed, at: Date.now(), clock: { main: 0, byo: 0 }, left: [0, 0], per: [3, 3], undo: 0, hint: 0, help: true, match: null, form };
    told ? entrance(st, r, () => openGame(s)) : openGame(s);
  }
  function entrance(st, r, go) {
    let step = 0, over = false, tm = 0, raf = 0;
    const id = `${r}-${st.no}`;
    const end = () => {
      if (over) return;
      over = true;
      stop();
      music(false);
      go();
    };
    const stop = () => {
      clearTimeout(tm);
      cancelAnimationFrame(raf);
      hush();
    };
    const el = screen("enter", `<div class="bgm" style="background-position:${st.x}% ${st.y}%"></div><button class="full" data-a="n" data-q="1" aria-label="다음"></button><button class="skip" data-a="skip">건너뛰기</button><div class="cap"><small>${REALMS[r].name} ${st.no}탄</small><h1>${st.title}</h1></div><div class="gen">${flag(st.rival, "xl")}<b>${st.rival}</b></div><div class="talk" aria-live="polite"><p></p><small>눌러서 넘기기</small></div>`, { n: () => next(), skip: end }, { leave: () => {
      over = true;
      stop();
      music(false);
    }, back: end });
    const p = $(".talk p", el), L = [{ id: id + "-a", t: st.intro }, { id: id + "-b", t: `“${st.line}”` }];
    function next() {
      if (over) return;
      stop();
      if (step >= L.length) {
        music(false);
        tm = window.setTimeout(end, 350);
        return;
      }
      const q = L[step++], me = step;
      if (step === 2) {
        el.classList.add("on");
        play("check");
      }
      p.textContent = "";
      const v = narrate(q.id, q.t);
      void v.start.then((d) => {
        if (over || me !== step) return;
        const t0 = performance.now(), ms = Math.max(500, d * 900);
        if (S2.cfg.fx === "low") {
          p.textContent = q.t;
          return;
        }
        let shown = -1;
        const f = () => {
          const n2 = Math.min(q.t.length, Math.ceil((performance.now() - t0) / ms * q.t.length));
          if (n2 !== shown) {
            shown = n2;
            p.textContent = q.t.slice(0, n2);
          }
          if (n2 < q.t.length) raf = requestAnimationFrame(f);
        };
        f();
      });
      void v.done.then((ok) => {
        if (ok && !over && me === step) tm = window.setTimeout(next, 650);
      });
    }
    void unlock();
    music(true);
    tm = window.setTimeout(next, 900);
  }
  nav.result = (s) => {
    const d = s.done, k = s.setup.kind, two = !s.human, won = s.human > 0 && d.win === s.human, src2 = s.src, m = s.match;
    const st = src2.t === "stage" ? STAGES[src2.realm][src2.no - 1] : null;
    const sn = 1 + (s.undo ? 0 : 1) + (s.hint ? 0 : 1);
    const more = m && m.total > 1 && Math.max(...m.win) < m.need, rl = rankLine(k);
    const loss = !two && d.win !== 0 && !won;
    const head2 = d.win === 0 ? "무승부" : two ? `${sideName(k, d.win)} 승` : won ? "승리" : "패배";
    const q = sheet(`<div class="mark ${d.win === 0 ? "dr" : won || two ? "w" : "l"}"><span>${d.win === 0 ? "和" : won || two ? "勝" : "敗"}</span></div><h2>${head2}</h2><p class="why">${esc(d.why)} · ${s.moves.length}수</p>
  ${st ? won ? `<p class="stars xl">${"★".repeat(sn)}<i>${"★".repeat(3 - sn)}</i></p><p class="intro">승리 후 ${st.outro}</p>` : d.win === 0 ? '<p class="intro">승부를 가리지 못했습니다. 다시 두어 승리하면 다음 탄이 열립니다.</p>' : "<blockquote>“군을 물리고 승부처를 다시 살펴보시지요.”</blockquote>" : ""}
  ${s.gain ? `<p class="gain">${s.rewarded ? `경험치 <b>+${XP[s.level]}</b>&emsp;` : ""}엽전 <b>+${s.gain.toLocaleString()}</b></p>` : ""}${s.rewarded ? `<p class="rk">${KN[k]} ${rl.name}<span class="meter"><i style="width:${rl.pct}%"></i></span></p>` : ""}
  ${m && m.total > 1 ? `<p class="gain">${two ? "갑 대 을" : "나 대 상대"} <b>${m.win[0]} : ${m.win[1]}</b>${more ? "" : ` · ${two ? (m.win[0] > m.win[1] ? "갑" : "을") + "의 승리" : m.win[0] > m.win[1] ? "다전제 승리" : "다전제 패배"}`}</p>` : ""}
  ${st && won ? btn("next", src2.t === "stage" && src2.no === 40 ? "마지막 이야기" : "다음 길로", "red") : more ? btn("match", "다음 판", "red") : loss ? btn("turn", "승부처 복습", "red") : btn("again", "다시 두기", "red")}
  <div class="row">${won || two || d.win === 0 ? '<button class="sm" data-a="rev">복기</button>' : ""}${st && won || loss || more ? `<button class="sm" data-a="again">${loss ? "재도전" : "다시 두기"}</button>` : ""}<button class="sm" data-a="home">${st ? "지도로" : "나가기"}</button></div>`, {
      next: () => {
        if (src2.t !== "stage") return;
        S2.cur = null;
        save();
        src2.no === 40 ? ending(src2.slot, src2.realm, k) : nav.map(src2.slot, src2.realm, k, { march: src2.no });
      },
      rev: () => rv(false),
      turn: () => rv(true),
      home: () => {
        S2.cur = null;
        save();
        nav.home(s);
      },
      match: () => nextMatch(s),
      again: () => {
        if (src2.t === "stage") return begin(src2.slot, src2.realm, src2.no, k, s.form ?? 0, false);
        const n2 = clone(s);
        if (n2.match) {
          n2.match.win = [0, 0];
          n2.match.idx = 0;
        }
        n2.human = s.human ? 3 - s.human : 0;
        openGame(n2);
      }
    }, { cls: "res " + (loss ? "bad" : ""), lock: true });
    void q;
    const rv = (f) => nav.review(S2.recs.find((r) => r.id === s.id), { back: () => openGame(s), focus: f });
  };
  var clone = (s) => ({ ...JSON.parse(JSON.stringify(s)), id: uid(), moves: [], seed: Math.random() * 1e9 | 0, at: Date.now(), undo: 0, hint: 0, done: void 0, rewarded: false, left: [s.clock.main * 60, s.clock.main * 60], per: [3, 3] });
  function nextMatch(s) {
    const n2 = clone(s), m = n2.match;
    m.idx++;
    const k = m.kinds[m.idx % m.kinds.length];
    if (k !== n2.setup.kind) n2.setup = { ...n2.setup, kind: k, size: k === "omok" ? 15 : k === "baduk" ? cfg.size : 0 };
    if (n2.human) n2.human = 3 - n2.human;
    openGame(n2);
  }
  function ending(i, r, k) {
    const q = REALMS[r], sl = S2.slots[i].tracks[k], all = R3.every((x) => sl.ended[x]);
    play("win");
    screen("page end", `<div class="blur m"></div><main><span class="han">${q.han}</span><h1>${q.name} · 귀향</h1><p class="intro">${q.end}</p>${all ? '<p class="intro"><b>세 나라의 길을 모두 걸었습니다. 천하는 나뉘었다 다시 만나고, 판 위의 돌은 처음으로 돌아갑니다.</b></p>' : ""}<h2>완주 기보첩</h2><ol class="book">${STAGES[r].map((s) => {
      const c = sl.prog[r][s.no];
      return `<li><button data-a="r:${s.no}"><b>${s.no}</b> ${s.title}<small>${s.rival}</small>${c ? stars(c.stars) : ""}</button></li>`;
    }).join("")}</ol>${btn("out", "나라 선택으로", "red")}</main>`, { out: () => realms(i, k), r: (n2) => {
      const x = S2.recs.find((z2) => (z2.stage === `${i}:${k}:${r}:${n2}` || z2.stage === `${i}:${r}:${n2}` && z2.setup.kind === k) && z2.win === z2.human);
      x ? nav.review(x, { back: () => ending(i, r, k) }) : toast("오래된 기보라 정리되었습니다.");
    } }, { back: () => realms(i, k), leave: () => {
      hush();
      music(false);
    } });
    music(true);
    void narrate(`${r}-end`, q.end).done.then(() => music(false));
  }
  var cfg = { kind: "baduk", size: 9, rule: "exact", scoring: "area", komi: 7.5, hc: 0, two: false, level: 0, rival: "제갈량", total: 1, side: 0, main: 0, byo: 0, help: true, cho: 0, han: 0, pts: false };
  function free2() {
    const F = cfg;
    const yn = (a, v, y, n2) => seg(a, [["0", n2], ["1", y]], v ? "1" : "0");
    const num3 = (a, l, f, v) => seg(a, l.map((x) => [String(x), f(x)]), String(v));
    const html = () => {
      const b = F.kind === "baduk" || F.kind === "mix", o = F.kind === "omok" || F.kind === "mix", j = F.kind === "janggi" || F.kind === "mix";
      return `
  <h3>종목</h3>${seg("kind", [["baduk", "바둑"], ["omok", "오목"], ["janggi", "장기"], ["mix", "혼합 3판"]], F.kind)}
  <h3>상대</h3>${yn("two", F.two, "한 기기 2인", "컴퓨터")}
  ${F.two ? "" : `<div class="gens">${FREE_RIVALS.map((n2) => `<button data-a="rival:${n2}" aria-pressed="${n2 === F.rival}">${flag(n2)}<span>${n2}</span></button>`).join("")}</div><p class="note">${F.rival}: ${STYLE_TEXT[styleOf(F.rival)]}</p><h3>난이도</h3>${seg("level", LV.map((l, i) => [String(i), l]), String(F.level))}`}
  ${b ? `<h3>바둑판</h3>${num3("size", [9, 13, 19], (n2) => n2 + "줄", F.size)}<h3>계가</h3>${seg("scoring", [["area", "중국식"], ["territory", "한국식"]], F.scoring)}<h3>접바둑</h3>${num3("hc", [0, 2, 3, 4, 5, 6, 7, 8, 9], (n2) => n2 ? n2 + "점" : "맞바둑", F.hc)}${F.hc ? '<p class="note">접바둑은 백이 먼저 두고 덤은 0.5집입니다.</p>' : `<h3>덤</h3>${num3("komi", [0.5, 5.5, 6.5, 7.5], (n2) => n2 + "집", F.komi)}`}` : ""}
  ${o ? `<h3>오목 규칙</h3>${seg("rule", [["exact", "정확히 5목"], ["free", "5목 이상"], ["renju", "렌주 금수"]], F.rule)}` : ""}
  ${j ? `<h3>초 상차림</h3>${seg("cho", FORMATION_KO.map((f, i) => [String(i), f]), String(F.cho))}<h3>한 상차림</h3>${seg("han", FORMATION_KO.map((f, i) => [String(i), f]), String(F.han))}<h3>장기 점수제</h3>${yn("pts", F.pts, "점수로 가림", "사용 안 함")}` : ""}
  ${F.kind === "mix" ? '<p class="note">오목, 장기, 바둑 순으로 두며 먼저 2승하면 이깁니다.</p>' : `<h3>판수</h3>${seg("total", [["1", "단판"], ["3", "3판 2승"], ["5", "5판 3승"]], String(F.total))}`}
  ${F.two ? "" : `<h3>첫 판 선후공</h3>${seg("side", [["1", "내가 먼저"], ["2", "상대 먼저"], ["0", "무작위"]], String(F.side))}`}
  <h3>제한 시간</h3>${num3("main", [0, 5, 10, 30, 60], (n2) => n2 ? n2 + "분" : "무제한", F.main)}${F.main ? `<h3>초읽기 <small>3회</small></h3>${num3("byo", [0, 10, 20, 30, 60], (n2) => n2 ? n2 + "초" : "없음", F.byo)}` : ""}
  <h3>무르기·힌트</h3>${yn("help", F.help, "허용", "사용 안 함")}`;
    };
    const el = screen("page free", `${head("자유대전", "모든 종목과 난이도가 열려 있습니다")}<main class="opts">${html()}</main><footer class="go"><button class="sm" data-a="help">규칙 보기</button>${btn("start", "대국 시작", "red")}</footer>`, {
      back: mode,
      help: () => rules(F.kind === "mix" ? "baduk" : F.kind),
      ...Object.fromEntries(["kind", "two", "rival", "level", "size", "scoring", "hc", "komi", "rule", "cho", "han", "pts", "total", "side", "main", "byo", "help"].map((n2) => [n2 === "help" ? "helpx" : n2, (v) => {
        F[n2] = typeof F[n2] === "boolean" ? v === "1" : typeof F[n2] === "number" ? +v : v;
        const g2 = $(".gens", el)?.scrollLeft;
        $("main", el).innerHTML = html().replace(/data-a="help:/g, 'data-a="helpx:');
        if (g2) $(".gens", el).scrollLeft = g2;
      }])),
      start: async () => {
        if (S2.cur && !S2.cur.done && S2.cur.moves.length > 2 && !await ask2("두던 판이 있습니다", `${curName(S2.cur)}을 그만두고 새 판을 시작할까요?`, "새로 시작", "돌아가기")) return;
        const kinds2 = F.kind === "mix" ? ["omok", "janggi", "baduk"] : [F.kind], k = kinds2[0], total = F.kind === "mix" ? 3 : F.total, seed = Math.random() * 1e9 | 0;
        const setup = { kind: k, size: k === "omok" ? 15 : k === "baduk" ? F.size : 0, omokRule: F.rule, komi: F.komi, handicap: F.hc, scoring: F.scoring, cho: F.cho, han: F.han, janggiScore: F.pts };
        openGame({ v: 10, id: uid(), src: { t: "free" }, setup, level: F.level, power: 1, rival: F.rival, human: F.two ? 0 : F.side || 1 + (seed & 1), moves: [], seed, at: Date.now(), clock: { main: F.main, byo: F.main ? F.byo : 0 }, left: [F.main * 60, F.main * 60], per: [3, 3], undo: 0, hint: 0, help: F.help, match: { need: (total + 1) / 2, total, win: [0, 0], kinds: kinds2, idx: 0, draws: 0 } });
      }
    }, { back: mode });
    $("main", el).innerHTML = html().replace(/data-a="help:/g, 'data-a="helpx:');
  }
  function rules(k) {
    const T = {
      omok: ["15줄 판에 흑이 먼저 두고 번갈아 한 개씩 놓습니다.", "시나리오에서는 가로·세로·대각선으로 정확히 다섯을 이으면 이깁니다. 여섯 이상은 승리가 아닙니다.", "자유대전의 5목 이상 규칙에서는 여섯 개도 승리입니다.", "렌주 금수에서는 흑이 삼삼·사사·장목을 둘 수 없습니다. 금수 자리는 ×로 보입니다.", "판이 가득 차면 무승부입니다."],
      janggi: ["초가 먼저 둡니다. 상대 궁을 피할 수 없게 만들면(외통) 이깁니다.", "차는 직선, 포는 포가 아닌 기물 하나를 넘어 움직입니다. 포는 포를 넘거나 잡지 못합니다.", "마는 한 칸 직진 뒤 대각선 한 칸, 상은 대각선 두 칸이며 길목이 막히면 못 갑니다.", "궁성 안에서는 대각선을 따라 궁·사·차·포·졸이 움직입니다.", "장군이 아니면 한 수 쉴 수 있습니다. 서로 이어서 쉬거나 300수에 이르면 무승부이고, 점수제에서는 남은 기물 점수로 가립니다.", "두 궁이 마주 보는 빅장은 상대가 받으면 무승부입니다. 같은 모양이 3번 나오면 무승부입니다.", "점수: 차 13, 포 7, 마 5, 상 3, 사 3, 졸·병 2. 한은 1.5점을 더합니다."],
      baduk: ["흑이 먼저 둡니다. 활로가 모두 막힌 돌은 따냅니다.", "스스로 활로가 없어지는 자리와, 앞서 나온 판 모양을 되풀이하는 자리에는 둘 수 없습니다.", "더 둘 곳이 없으면 통과합니다. 양쪽이 이어서 통과하면 계가합니다.", "중국식은 살아 있는 돌과 둘러싼 빈 점을 더하고, 한국식은 빈 집과 잡은 돌을 더합니다. 백은 덤을 받습니다.", "잡힌 돌 판정에 이의가 있으면 대국을 재개해 직접 따낼 수 있습니다.", "한국식에서 빅에 둘러싸인 빈 점은 집으로 세니, 그런 모양은 두어서 정리해 주세요."]
    };
    sheet(`<h2>${KN[k]} 규칙</h2><ul class="rules">${T[k].map((t) => `<li>${t}</li>`).join("")}</ul><div class="row"><button class="sm red" data-a="close">닫기</button></div>`, {});
  }
  function records() {
    const line = (r) => `<article class="rec"><button data-a="open:${r.id}"><span class="tag ${r.win === 0 ? "d" : !r.human || r.win === r.human ? "w" : "l"}">${r.win === 0 ? "무" : !r.human ? sideName(r.setup.kind, r.win) : r.win === r.human ? "승" : "패"}</span><div><b>${esc(r.title)}</b><small>${esc(r.rival)}${r.human ? ` · ${LV[r.level]}` : ""} · ${r.moves.length}수 · ${when(r.at)}</small></div></button><button class="fav" data-a="fav:${r.id}" aria-pressed="${!!r.fav}" aria-label="보관">★</button></article>`;
    screen("page", `${head("기보", `최근 ${S2.recs.length}판 · 별을 누르면 오래 보관합니다`)}<main>${S2.recs.length ? S2.recs.map(line).join("") : `<div class="none"><p>아직 둔 판이 없습니다. 대국을 마치면 여기에 기보가 쌓입니다.</p>${btn("play", "대국하러 가기", "red")}</div>`}</main>`, { back: nav.title, play: mode, open: (id) => nav.review(S2.recs.find((r) => r.id === id)), fav: (id, e) => {
      const r = S2.recs.find((x) => x.id === id);
      r.fav = !r.fav;
      e.setAttribute("aria-pressed", String(r.fav));
      save();
    } }, { back: nav.title });
  }
  nav.review = (r, o = {}) => {
    music(false);
    const live = o.live, out = o.back ?? (live ? () => openGame(live) : records), N2 = r.moves.length, k = r.setup.kind;
    let i = N2, auto = 0, alive = true, vals = r.vals ?? [], turn = -1;
    const el = screen("game review", `${head("복기", esc(r.title))}<div class="play"><div class="mid"><div class="host"></div><div class="info"><p id="mv"></p><svg id="gr" viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="형세 그래프"></svg><input type="range" id="sl" min="0" max="${N2}" value="${N2}" aria-label="수순"><p id="st"></p></div></div><aside class="log"><h2>기보</h2><ol></ol></aside></div>
  <footer class="acts"><button data-a="first"><svg viewBox="0 0 24 24"><path d="M6 5v14M19 5l-9 7 9 7z"/></svg>처음</button><button data-a="prev"><svg viewBox="0 0 24 24"><path d="M16 5l-9 7 9 7z"/></svg>이전</button><button data-a="auto"><svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg><span>자동</span></button><button data-a="nextm"><svg viewBox="0 0 24 24"><path d="M8 5l9 7-9 7z"/></svg>다음</button>${live ? '<button data-a="back"><svg viewBox="0 0 24 24"><path d="M9 5 4 10l5 5M4 10h16"/></svg>대국으로</button>' : '<button data-a="key"><svg viewBox="0 0 24 24"><path d="M12 3l2.6 6 6.4.5-5 4.2 1.6 6.3L12 16.6 6.4 20 8 13.7 3 9.500l6.400-.5z"/></svg>승부처</button><button data-a="branch"><svg viewBox="0 0 24 24"><path d="M7 4v16M7 12c6 0 10-2 10-8"/></svg>여기서 두기</button>'}</footer>`, {
      back: () => out(),
      first: () => go(0),
      prev: () => go(i - 1),
      nextm: () => go(i + 1),
      auto: () => {
        if (auto) stop();
        else {
          if (i >= N2) go(0);
          auto = window.setInterval(() => i < N2 ? go(i + 1, true) : stop(), 900);
          lab();
        }
      },
      key: () => turn >= 0 ? go(turn) : toast(vals.length > N2 ? "크게 흔들린 수가 없습니다." : "형세를 계산하는 중입니다."),
      to: (n2) => go(+n2),
      branch: () => {
        const q = sheet(`<h2>${i}수부터 두어 보기</h2><p>이 국면에서 컴퓨터와 이어서 둡니다. 연습이므로 진도와 보상에는 반영하지 않습니다.</p>${seg("l", LV.map((l, j) => [String(j), l]), String(r.level))}<div class="row"><button class="sm" data-a="re">처음부터 재대국</button><button class="sm red" data-a="g">이 국면부터</button></div>`, { l: (v, b) => {
          lv = +v;
          $$(".seg button", q.el).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        }, g: () => start2(r.moves.slice(0, i)), re: () => start2([]) });
        let lv = r.level;
        const start2 = (mv) => openGame({ v: 10, id: uid(), src: { t: "practice", title: `연습 · ${r.title}`.replace("연습 · 연습", "연습") }, setup: r.setup, level: lv, power: 1, rival: r.human ? r.rival : "제갈량", human: r.human || sideAt(r.setup, mv.length), moves: mv, seed: 5, at: Date.now(), clock: { main: 0, byo: 0 }, left: [0, 0], per: [3, 3], undo: 0, hint: 0, help: true, match: null });
      }
    }, { leave: () => {
      alive = false;
      clearInterval(auto);
      halt();
      bd.destroy();
    }, back: () => out() });
    const lab = () => {
      $("[data-a=auto] span", el).textContent = auto ? "멈춤" : "자동";
    };
    const stop = () => {
      clearInterval(auto);
      auto = 0;
      lab();
    };
    const bd = new BoardView($(".host", el), r.setup);
    bd.flip = k === "janggi" && r.human === 2;
    const states = [], notes = [];
    {
      const g2 = build(r.setup, []);
      states.push(cellsOf(g2));
      for (const m of r.moves) {
        notes.push(notation(r.setup, states.at(-1), m));
        g2.o?.put(m);
        g2.j?.play(m);
        g2.b?.play(m);
        states.push(cellsOf(g2));
      }
    }
    $(".log ol", el).innerHTML = notes.map((n2, j) => `<li><button data-a="to:${j + 1}"><i class="dot ${k === "janggi" ? "j" : ""}${sideAt(r.setup, j)}"></i>${n2}</button></li>`).join("");
    $("#sl", el).oninput = (e) => {
      stop();
      go(+e.target.value);
    };
    function go(n2, sound = false) {
      n2 = Math.max(0, Math.min(N2, n2));
      const fwd = n2 === i + 1;
      i = n2;
      const m = i ? r.moves[i - 1] : -1;
      if (fwd && m !== PASS && (sound || auto)) play(k === "janggi" ? "wood" : "stone");
      bd.show({ cells: states[i], last: m, turn: sideAt(r.setup, i), line: k === "omok" && i && i === N2 ? build(r.setup, r.moves).o.line(m) : null }, fwd && m !== PASS ? { m, gone: [] } : void 0);
      $("#sl", el).value = String(i);
      $("#mv", el).textContent = i ? `${i}수 · ${sideName(k, sideAt(r.setup, i - 1))} ${notes[i - 1]}` : "시작 국면";
      const l = $$(".log li", el);
      l.forEach((x, j) => x.classList.toggle("on", j === i - 1));
      l[i - 1]?.scrollIntoView({ block: "nearest" });
      graph();
    }
    function graph() {
      const s = $("#gr", el);
      if (live) {
        s.style.display = "none";
        $("#st", el).textContent = "대국 중에는 형세를 보여 주지 않습니다.";
        return;
      }
      const x = (j) => N2 ? j / N2 * 300 : 0, y = (v) => 30 - v * 27;
      s.innerHTML = `<path d="M0 30H300" stroke="#fff3" /><path d="M0 30${vals.map((v, j) => `L${x(j).toFixed(1)} ${y(v).toFixed(1)}`).join("")}" fill="none" stroke="#f0c766" stroke-width="2" vector-effect="non-scaling-stroke"/>${turn >= 0 ? `<path d="M${x(turn)} 2V58" stroke="#ff6a4d" stroke-width="2" vector-effect="non-scaling-stroke"/>` : ""}<path d="M${x(i)} 0V60" stroke="#fff" stroke-width="1" vector-effect="non-scaling-stroke"/>`;
      const a = sideName(k, 1), b = sideName(k, 2);
      $("#st", el).textContent = vals.length <= N2 ? `형세를 계산하는 중 ${Math.round(vals.length / (N2 + 1) * 100)}%` : `${vals[i] > 0.12 ? a + " 우세" : vals[i] < -0.12 ? b + " 우세" : "팽팽함"}${turn >= 0 ? ` · 승부처 ${turn}수` : ""} (평가값이며 승률이 아닙니다)`;
    }
    const mark = () => {
      let w2 = 0.22;
      turn = -1;
      for (let j = 1; j <= N2; j++) {
        const sd = sideAt(r.setup, j - 1), dv = (vals[j] - vals[j - 1]) * (sd === 1 ? -1 : 1);
        if ((r.human ? r.human === sd || r.win !== 3 - r.human : true) && dv > w2) {
          w2 = dv;
          turn = j;
        }
      }
    };
    async function analyse() {
      while (alive && vals.length <= N2) {
        const j = vals.length;
        if (j === N2 && r.win && /외통|오목/.test(r.why)) {
          vals.push(r.win === 1 ? 1 : -1);
          break;
        }
        const t = await ai(r.setup, r.moves.slice(0, j), { level: 1, ms: k === "baduk" ? 180 : 90, seed: 3, style: "", exact: true });
        if (!alive) return;
        vals.push(Math.round(t.value * (sideAt(r.setup, j) === 1 ? 1 : -1) * 1e3) / 1e3);
        if (j % 3 === 0) graph();
      }
      if (!alive) return;
      mark();
      r.vals = vals;
      save();
      graph();
      if (o.focus && turn >= 0) {
        go(turn);
        toast(`${turn}수에서 형세가 가장 크게 바뀌었습니다.`, 3200);
      }
    }
    go(N2);
    if (!live) {
      if (vals.length > N2) {
        mark();
        graph();
        if (o.focus && turn >= 0) go(turn);
      } else void analyse();
    }
  };
  function profile() {
    const K = ["baduk", "omok", "janggi"], tot = (k) => S2.stat[k].reduce((a, x) => a.map((v, i) => v + x[i]), [0, 0, 0]);
    const el = screen("page", `${head("내 정보")}<main><div class="me"><span class="seal xl">${sealOf(S2.equip.i)}</span><div><label>이름<input id="nm" maxlength="10" value="${esc(S2.name)}" autocomplete="off"></label><p>엽전 <b>${S2.coins.toLocaleString()}</b> · 별 <b>${starSum()}</b>/360</p></div></div>
  ${K.map((k) => {
      const r = rankLine(k), t = tot(k), n2 = t[0] + t[1] + t[2];
      return `<article class="stat"><h2>${KN[k]}<b>${r.name}</b></h2><span class="meter"><i style="width:${r.pct}%"></i></span><small>경험치 ${S2.xp[k].toLocaleString()}${r.next ? ` · 다음 계급까지 ${(r.next - S2.xp[k]).toLocaleString()}` : ""}</small><p>${n2 ? `${n2}전 ${t[0]}승 ${t[1]}무 ${t[2]}패 · 승률 ${Math.round(t[0] / n2 * 100)}%` : "아직 전적이 없습니다."}</p>${n2 ? `<table><tr>${LV.map((l) => `<th>${l}</th>`).join("")}</tr><tr>${S2.stat[k].map((x) => `<td>${x[0]}승 ${x[1] ? x[1] + "무 " : ""}${x[2]}패</td>`).join("")}</tr></table>` : ""}</article>`;
    }).join("")}
  <h3>계급</h3><p class="ranks">${RANKS.map(([n2, v], i) => `<span class="${K.some((k) => rank(S2.xp[k]) >= i) ? "on" : ""}">${n2}<small>${v.toLocaleString()}</small></span>`).join("")}</p></main>`, { back: nav.title }, { back: nav.title });
    $("#nm", el).onchange = (e) => {
      const v = e.target.value.trim();
      S2.name = v || "떠돌이 기객";
      save();
      toast("이름을 저장했습니다.", 1200);
    };
  }
  var saver = { dl: null, cloud: "" };
  var setSaver = (x) => {
    Object.assign(saver, x);
  };
  nav.settings = (back2) => {
    const c = S2.cfg;
    const el = screen("page", `${head("설정")}<main class="opts"><h3>나레이션</h3><input type="range" id="v0" min="0" max="100" value="${c.voice}" aria-label="나레이션 크기"><h3>배경 음악</h3><input type="range" id="v1" min="0" max="100" value="${c.bgm}" aria-label="배경 음악 크기"><p class="note">배경 음악은 첫 화면과 시나리오를 들려줄 때 흐르고, 대국 중에는 꺼집니다.</p><h3>효과음</h3><input type="range" id="v2" min="0" max="100" value="${c.sfx}" aria-label="효과음 크기">
  <h3>그래픽</h3>${seg("fx", [["high", "풍성하게"], ["low", "가볍게"]], c.fx)}<p class="note">가볍게로 두면 안개와 꽃잎, 기물 움직임을 끄고 해상도를 낮춥니다.</p>
  <h3>착수 확인</h3>${seg("confirm", [["auto", "자동"], ["on", "항상"], ["off", "안 함"]], c.confirm)}<p class="note">자동이면 휴대폰의 13·19줄 바둑과 오목에서 두 번 눌러 둡니다.</p>
  <h3>판 좌표</h3>${seg("coord", [["1", "표시"], ["0", "숨김"]], c.coord ? "1" : "0")}<h3>장기 글자</h3>${seg("hangul", [["0", "한자"], ["1", "한글"]], c.hangul ? "1" : "0")}
  <h3>저장 관리</h3><p class="note">저장은 한 수마다 자동으로 됩니다.${saver.cloud ? " " + saver.cloud : ""}</p><div class="row"><button class="sm" data-a="exp">저장 파일 내보내기</button><button class="sm" data-a="imp">저장 파일 복원</button></div><input type="file" id="fl" accept=".json,application/json" hidden><div class="row"><button class="sm" data-a="reset">처음 상태로</button></div>
  <p class="note">풍운록 10.6 · 삼국지연의를 바탕으로 사건을 압축한 가상 대국극이며 대사와 결과는 창작입니다.</p></main>`, {
      back: back2,
      fx: (v) => up2("fx", v),
      confirm: (v) => up2("confirm", v),
      coord: (v) => up2("coord", v === "1"),
      hangul: (v) => up2("hangul", v === "1"),
      exp: async () => {
        const t = JSON.stringify(S2);
        try {
          if (saver.dl) await saver.dl("풍운록_저장.json", t);
          else {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([t], { type: "application/json" }));
            a.download = "풍운록_저장.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
          }
          toast("저장 파일을 내보냈습니다.");
        } catch {
          toast("내보내기가 취소되었습니다.");
        }
      },
      imp: () => $("#fl", el).click(),
      reset: async () => {
        if (await ask2("처음 상태로 되돌릴까요?", "여정, 기보, 엽전, 도성, 전적이 모두 사라지며 되돌릴 수 없습니다. 먼저 저장 파일을 내보내는 것이 좋습니다.", "모두 지우기", "취소")) {
          const f = fresh();
          f.cfg = c;
          replace(f);
          nav.title();
          toast("처음 상태로 되돌렸습니다.");
        }
      }
    }, { back: back2, leave: () => {
      hush();
      clearTimeout(pt);
      if (!was) music(false);
    } });
    const was = playing();
    let pt = 0;
    const up2 = (k, v) => {
      S2.cfg[k] = v;
      save();
      document.body.classList.toggle("low", S2.cfg.fx === "low");
      const y = $("main", el).scrollTop;
      nav.settings(back2);
      $("main").scrollTop = y;
    };
    $("#v1", el).oninput = (e) => {
      c.bgm = +e.target.value;
      volume();
    };
    $("#v2", el).oninput = (e) => {
      c.sfx = +e.target.value;
      volume();
    };
    $("#v0", el).oninput = (e) => {
      c.voice = +e.target.value;
      volume();
    };
    $("#v2", el).onchange = () => {
      save();
      play("stone");
    };
    $("#v0", el).onchange = () => {
      save();
      narrate("shu-18-b", STAGES.shu[17].line);
    };
    $("#v1", el).onchange = () => {
      save();
      void unlock();
      if (was) return;
      music(true);
      clearTimeout(pt);
      pt = window.setTimeout(() => music(false), 3500);
    };
    $("#fl", el).onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const x = upgrade(JSON.parse(await f.text()));
        if (!valid(x)) throw 0;
        if (await ask2("이 저장본으로 바꿀까요?", `${when(x.at)}에 저장된 파일입니다. 지금 진행은 이 파일의 내용으로 바뀝니다.`, "복원", "취소")) {
          replace(x);
          volume();
          nav.title();
          toast("저장본을 복원했습니다.");
        }
      } catch {
        play("error");
        toast("풍운록 저장 파일이 아니거나 손상되었습니다.");
      }
    };
  };

  // src/strategy.ts
  var D = (o, n2 = 9) => Array.from({ length: n2 }, (_, i) => o[i] ?? ".".repeat(n2));
  var E = (o) => D(o, 11);
  var S3 = (t, d, x = {}) => ({ t, d, ...x });
  var Q = (t, d, ok, no, x = {}) => ({ t, d, q: true, ok, no, ...x });
  var OMOK2 = [
    { title: "막으면서 공격하기", sum: "수비와 공격을 한 수로", steps: [
      S3("막을 자리가 둘이라면 내 돌에도 도움이 되는 쪽을 고릅니다. 막는 수가 공격까지 되면 차례를 빼앗아 올 수 있습니다.", D({ 4: "..1OOO2..", 5: "......x..", 6: "......x.." })),
      Q("백의 열린 삼을 막으면서 내 열린 삼도 만드는 자리를 찾아보세요.", D({ 4: "..OOO*...", 5: ".....X...", 6: ".....X..." }), "막는 수가 곧 공격이 되었습니다. 이제 백이 막아야 합니다.", "세로로 놓인 내 돌 두 개와 이어지는 쪽 끝을 보세요.")
    ] },
    { title: "삼보다 사가 빠르다", sum: "먼저 이기는 쪽 읽기", steps: [
      S3("상대가 열린 삼을 만들어도, 내가 사를 계속 둘 수 있다면 먼저 이깁니다. 사는 바로 막아야 하지만 삼은 한 수 여유가 있기 때문입니다.", D({ 1: "..ooo....", 5: "Oxxx1...." })),
      Q("백의 열린 삼이 있지만 막지 않아도 됩니다. 사를 이어 먼저 이겨 보세요.", E({ 2: "...OOO.....", 6: ".OXXX......", 7: ".....X.....", 8: ".....X....." }), "백의 삼이 움직일 틈을 주지 않았습니다.", "가로로 사를 만들면서 세로 두 돌과도 이어지는 자리를 보세요.", { win: true })
    ] },
    { title: "사를 아껴 두기", sum: "막 쓰면 사라지는 무기", steps: [
      S3("막힌 삼은 언제든 사로 쓸 수 있는 무기입니다. 이득 없이 써 버리면 상대 돌만 튼튼해집니다. 다른 줄과 이어질 때까지 아껴 두세요.", D({ 4: "Oxxx12..." })),
      Q("사를 만들 자리는 둘이지만 하나는 기회를 날립니다. 이기는 쪽을 골라 끝까지 두어 보세요.", E({ 3: "......X....", 4: "......X....", 5: "..OXXX....." }), "세로와 이어지는 쪽을 골랐습니다. 사는 이렇게 써야 합니다.", "그쪽으로 두면 세로 두 돌과 만날 자리를 백에게 내줍니다.", { win: true })
    ] },
    { title: "필승 전략, 연속 사", sum: "막는 동안 이기기", steps: [
      S3("지금부터는 이기기 위한 전략입니다. 사를 두면 상대는 한 곳만 막을 수 있습니다. 사로 몰면서 새로운 사를 계속 만들면 상대는 한 번도 공격하지 못하고 집니다.", D({ 4: "OXXX1....", 5: "....X....", 6: "....X...." })),
      Q("사만 이어서 이길 수 있습니다. 백이 막는 것을 보며 끝까지 두어 보세요.", E({ 2: "....X.X.X..", 3: ".....X.O...", 4: "..OO.......", 5: "...O.X.....", 7: "....OX.O..." }), "백은 막기만 하다가 졌습니다. 이것이 연속 사의 힘입니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("이번에도 사로만 몰아서 다섯을 완성해 보세요.", E({ 2: "...X.X.X...", 3: ".....OO....", 4: "....X.O....", 5: ".....X.....", 6: "..OOO.X....", 7: "....X..O..." }), "잘하셨습니다. 공격할 때는 늘 연속 사부터 찾으세요.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true })
    ] },
    { title: "세 번 몰아 이기기", sum: "거꾸로 읽는 법", steps: [
      S3("긴 연속 공격은 거꾸로 찾습니다. 먼저 두 줄이 만나 끝나는 자리를 정하고, 그 자리에 돌을 보태 줄 사가 있는지 살피세요.", D({ 2: "....3....", 3: "....x....", 4: "Oxxx1....", 5: "....x....", 6: "....2...." })),
      Q("사를 이어 마지막에 두 길이 열리게 해 보세요.", E({ 2: "......O....", 3: "....O......", 4: ".......OX..", 5: "...X.X.X...", 6: ".....O..X..", 8: ".......O..." }), "끝나는 모양을 먼저 그렸기에 가능한 공격입니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("이번에는 첫 사의 방향이 중요합니다.", E({ 2: ".....X.....", 3: "..O...X....", 4: "...O.......", 5: "..OX.XX....", 6: "...OO.O....", 8: "....X......" }), "첫 사가 다음 사의 발판이 되었습니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true })
    ] },
    { title: "막는 돌까지 이용하기", sum: "상대가 둘 자리 고르기", steps: [
      S3("사를 만드는 방법이 둘이면 상대가 막을 자리도 달라집니다. 상대의 막는 돌이 내 길을 가리지 않고, 상대에게 공격도 주지 않는 쪽을 고르세요.", D({ 3: "....x....", 4: "Oxxx12...", 5: "....x...." })),
      Q("막는 돌이 어디로 오는지 먼저 생각하고 몰아 보세요.", E({ 2: "..X........", 3: "....O......", 4: "...O.......", 5: ".....X.....", 6: "...O..X....", 7: "....XX.....", 8: "..OXO..O..." }), "백의 돌을 쓸모없는 곳으로 보냈습니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("대각선도 함께 보며 끝까지 몰아 보세요.", E({ 2: "........X..", 3: "...X...O...", 4: "..O........", 5: "..OOXX.O...", 6: "...O.......", 7: "...O...X...", 8: ".....XX...." }), "훌륭합니다. 대각선 사는 상대가 가장 늦게 알아차립니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true })
    ] },
    { title: "네 번 몰아 이기기", sum: "흩어진 돌 잇기", steps: [
      S3("흩어져 보이는 돌도 사를 거치면 한 줄이 됩니다. 두 돌이 놓인 줄을 모두 찾아보고, 사가 지나가며 셋으로 만들 수 있는 줄을 고르세요.", D({ 2: "..x...x..", 4: "....1....", 6: "..x...x.." })),
      Q("네 번의 사로 이길 수 있습니다. 서두르지 말고 찾아보세요.", E({ 2: "....OOX....", 3: "..OOO.X....", 4: "....X...O..", 5: "..X..X..O..", 6: ".....X.....", 7: ".......X..." }), "네 수 앞을 읽으셨습니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("모인 돌 가까이에서 시작해 보세요.", E({ 2: "...OO......", 3: "...O.......", 4: "....X.OXO..", 5: "....OX.O...", 6: "...X...X...", 7: ".......X...", 8: "......X...." }), "완벽합니다. 백은 한 번도 공격하지 못했습니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true })
    ] },
    { title: "상대의 연속 사 끊기", sum: "지기 전에 막는 법", steps: [
      S3("상대도 같은 공격을 노립니다. 내가 공격할 것이 없을 때는 상대 차례라고 생각하고 연속 사를 찾으세요. 그 공격이 모이는 자리를 먼저 차지하면 됩니다.", D({ 4: "Xooo1....", 5: "....o....", 6: "....o...." })),
      Q("백이 다음에 연속 사로 이기려 합니다. 미리 끊어 보세요.", E({ 2: "........X..", 3: "........X..", 4: "...OO..O...", 5: "...X*XO....", 6: ".....O.....", 7: "......*.X..", 8: ".......OX.." }), "백의 연속 공격이 사라졌습니다.", "거기에 두어도 백의 연속 사가 남습니다. 백의 줄들이 모이는 곳을 보세요."),
      Q("이번에도 백의 연속 사를 막아야 합니다.", E({ 3: "...X..O.X..", 4: "......*....", 5: ".....XOXX..", 6: "......*X...", 7: "......O.O..", 8: "......*OO..", 9: "......*...." }), "위험을 미리 없앴습니다. 강한 사람은 지기 전에 막습니다.", "백은 아직 사를 이어 이길 수 있습니다. 백돌이 여러 줄로 만나는 자리를 찾아보세요.")
    ] },
    { title: "삼으로 몰아가기", sum: "막아도 이어지는 공격", steps: [
      S3("사가 없으면 열린 삼으로 몹니다. 상대가 막은 뒤에도 다음 공격이 남아 있는 삼이 좋은 삼입니다. 답을 맞히면 이기는 수순까지 보여 드리겠습니다.", D({ 3: "....x....", 4: "...x1....", 5: "..x......" })),
      Q("어떻게 막아도 공격이 이어지는 자리를 찾아보세요.", E({ 2: ".......O...", 3: "....OOX....", 4: ".....X*....", 5: ".....X..O..", 6: "...O..X....", 7: "........X.." }), "백이 어디를 막아도 다음 공격이 기다리고 있었습니다.", "더 빠르게 이어지는 자리가 있습니다. 두 줄이 만나는 곳을 보세요.", { seq: [[6, 2], [4, 4], [2, 2], [7, 4], [3, 4], [8, 4]] }),
      Q("두 줄을 함께 키우는 자리는 어디일까요?", E({ 2: "...X.......", 3: "...O..XOX..", 4: "....O......", 5: ".....X*X...", 6: "........O..", 7: "......O...." }), "삼으로 시작해 사로 끝내는 좋은 공격입니다.", "더 빠르게 이어지는 자리가 있습니다. 두 줄이 만나는 곳을 보세요.", { seq: [[4, 5], [8, 5], [9, 5], [7, 4], [4, 1], [5, 6], [9, 2], [4, 7]] })
    ] },
    { title: "삼과 사를 섞어 이기기", sum: "공격 순서 정하기", steps: [
      S3("삼을 먼저 두어 길을 늘리고, 사는 마지막에 몰아서 씁니다. 사를 먼저 다 써 버리면 마무리할 힘이 남지 않습니다.", D({ 2: "..1......", 3: "...x.....", 4: "....x....", 6: "Oxxx2...." })),
      Q("공격의 출발점이 되는 한 수를 찾아보세요.", E({ 2: "....O.X.O..", 3: "......O....", 4: "...X*......", 5: ".....X.....", 6: "......XO...", 7: "...O.......", 8: "..X........" }), "한 수로 여러 줄이 살아났습니다. 뒤의 공격은 모두 이 수 덕분입니다.", "더 빠르게 이어지는 자리가 있습니다. 두 줄이 만나는 곳을 보세요.", { seq: [[3, 3], [7, 7], [8, 8], [5, 3], [7, 1], [5, 4], [5, 1], [6, 4], [2, 4], [7, 4]] }),
      Q("모인 돌의 힘이 가장 커지는 자리를 찾아보세요.", E({ 3: ".......X...", 4: ".....O.X...", 5: "..OX.X.*...", 6: "....O...X..", 7: "....XO.....", 8: "...O....O.." }), "삼과 사를 섞어 끝까지 몰았습니다.", "더 빠르게 이어지는 자리가 있습니다. 두 줄이 만나는 곳을 보세요.", { seq: [[7, 2], [6, 5], [4, 5], [8, 3], [5, 6], [8, 5], [9, 5], [8, 4], [8, 2], [8, 7]] })
    ] },
    { title: "밀릴 때 역습하기", sum: "수비 뒤에 숨은 승리", steps: [
      S3("막기에 바쁠 때일수록 내 사가 숨어 있는지 보세요. 막으면서 놓인 돌들이 한 줄로 이어져 있을 때가 많습니다.", D({ 3: "...o.o...", 4: "..xoxo...", 5: "...x.x..." })),
      Q("백돌에 둘러싸인 것처럼 보이지만 이길 수 있습니다. 역습해 보세요.", E({ 2: "....O.O....", 3: "..O........", 4: "....OO.....", 5: "...X.X.X...", 6: "....X......", 7: "..O........", 8: "....XX....." }), "멋진 역습입니다. 밀리는 판도 끝까지 살펴야 합니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("역습할 사가 없다면 정확히 막아야 합니다. 백의 연속 사를 끊어 보세요.", E({ 2: "......X.O..", 3: "........*..", 4: "..X.O.O.*..", 5: "....XX..O..", 6: "..XX....O..", 7: "...X..OO..." }), "잘 버텼습니다. 이제 공격은 내 차례입니다.", "백은 아직 사를 이어 이길 수 있습니다. 오른쪽에 모인 백돌을 보세요.")
    ] },
    { title: "초반에 앞서는 법", sum: "화월과 포월", steps: [
      S3("먼저 두는 흑에게 강한 시작 모양이 있습니다. 백이 바로 옆에 붙으면 화월, 대각선에 두면 포월이라는 모양이 대표입니다. 둘 다 오래 연구된 흑의 좋은 시작입니다.", D({ 3: "....2....", 4: "....1...." })),
      Q("백이 바로 위에 붙었습니다. 그 백돌 바로 옆에 두면 화월입니다. 두어 보세요.", D({ 3: "...*O*...", 4: "....X...." }), "화월입니다. 첫 돌과 대각선으로 이어져 공격하기 좋습니다.", "위쪽 백돌의 왼쪽이나 오른쪽에 붙여 보세요."),
      Q("이번에는 백이 대각선에 두었습니다. 백과 세로나 가로로 한 칸 띄고, 내 돌과는 대각선인 자리가 포월입니다.", D({ 3: "...*.O...", 4: "....X....", 5: ".....*..." }), "포월입니다. 흑이 주도권을 잡기 좋은 모양입니다.", "내 첫 돌의 대각선 가운데 백돌과 한 줄에 있는 곳을 보세요.")
    ] },
    { title: "다섯 번 몰아 이기기", sum: "고수의 수읽기", steps: [
      S3("연속 사가 길어져도 원리는 같습니다. 첫째, 끝나는 모양을 정합니다. 둘째, 막는 자리를 확인합니다. 셋째, 중간에 상대의 사가 생기지 않는지 봅니다.", D({ 1: "......3..", 3: "..x.x....", 4: "...1.....", 5: "..x.2...." })),
      Q("다섯 번의 사가 이어집니다. 천천히 찾아보세요.", E({ 2: "........X..", 4: "......OOX..", 5: "...O.X.....", 6: "..OX.X.X...", 7: "......O....", 8: "..O........" }), "고수의 수읽기입니다. 대단합니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("다시 한번 긴 연속 공격에 도전해 보세요.", E({ 2: ".....X.X...", 3: "...XO...O..", 4: "...X.......", 5: "....OXX.O..", 6: "....O......", 7: "...X.O..O.." }), "이 공격을 찾았다면 실전에서도 이길 수 있습니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true })
    ] },
    { title: "최종 시험", sum: "전략 총정리", steps: [
      Q("연속 사로 이겨 보세요.", E({ 2: ".....O.....", 3: "...XX..X...", 4: ".....O.....", 5: "..OX.X.....", 6: ".......O...", 7: "....OX.....", 8: ".......O..." }), "첫 번째 시험을 통과했습니다.", "이 사로는 공격이 끊깁니다. 막힌 뒤에도 다음 사가 생기는 자리를 찾아보세요.", { win: true }),
      Q("백의 연속 사를 미리 끊어 보세요.", E({ 3: "......X.X..", 4: ".....OXO...", 5: ".....X*.X*.", 6: "..O..OO....", 7: "....*..X...", 8: "..OO..X...." }), "두 번째 시험도 통과했습니다.", "백의 연속 사가 아직 남아 있습니다. 백돌이 모인 곳을 다시 보세요."),
      Q("사가 없습니다. 삼으로 몰아 이기는 첫 수를 찾아보세요.", E({ 3: "......O....", 5: "...OXXXO...", 6: "...X.*.....", 7: "...OOX....." }), "세 번째 시험까지 통과했습니다.", "더 빠르게 이어지는 자리가 있습니다. 두 줄이 만나는 곳을 보세요.", { seq: [[5, 4], [5, 8], [5, 9], [6, 7], [3, 4], [6, 6], [6, 4], [4, 6], [2, 6], [7, 6]] }),
      S3("오목 강의를 모두 마쳤습니다. 이기는 순서를 기억하세요. 내 연속 사를 먼저 찾고, 없으면 상대의 연속 사를 막고, 그다음에 열린 삼으로 몰아갑니다.", D({ 3: "...X.....", 4: "...OX....", 5: "....O...." }))
    ] }
  ];
  var BADUK2 = [
    { title: "필승 전략, 수상전", sum: "활로가 많은 쪽이 이긴다", steps: [
      S3("지금부터는 이기기 위한 전략입니다. 서로 눈이 없는 두 무리가 맞붙으면 먼저 활로를 메우는 쪽이 이깁니다. 이것을 수상전이라고 합니다. 먼저 양쪽 활로를 세어 보세요.", D({ 0: "..1ooo2..", 1: "xxoooox..", 2: "ooxxxxx.." })),
      Q("내 활로도 둘, 백의 활로도 둘입니다. 먼저 잡아 보세요.", D({ 0: "...OOO*..", 1: "XXOOOOX..", 2: "OOXXXXX.." }), "한 수 차이로 이겼습니다. 활로가 같으면 먼저 두는 쪽이 이깁니다.", "백의 활로를 줄여야 합니다. 백돌 오른쪽 끝을 보세요.", { seq: [[1, 0], [2, 0]] }),
      Q("활로가 셋씩입니다. 어디부터 메워야 할까요?", D({ 0: ".X...O*..", 1: ".XXOOOX..", 2: "OOOXXXX.." }), "바깥에서부터 메워 먼저 잡았습니다.", "내 활로를 스스로 메우면 안 됩니다. 백에게만 닿은 활로를 찾아보세요.", { seq: [[0, 1], [2, 0], [0, 0], [3, 0], [4, 0]] })
    ] },
    { title: "바깥 활로부터 메우기", sum: "함께 쓰는 활로는 나중에", steps: [
      S3("두 무리가 함께 쓰는 활로가 있으면 순서가 승패를 가릅니다. 함께 쓰는 활로를 먼저 메우면 내 활로도 줄어듭니다. 상대만 쓰는 바깥 활로부터 메우세요.", D({ 0: "..oooo1..", 1: "xx2ooox..", 2: "ooxxxxx.." })),
      Q("가운데 활로는 함께 쓰는 곳입니다. 이기는 첫 수를 찾아보세요.", D({ 0: "..OOOO*..", 1: "XX.OOOX..", 2: "OOXXXXX.." }), "정확합니다. 이제 백은 어떻게 두어도 한 수 늦습니다.", "그곳을 메우면 내 활로도 함께 줄어듭니다. 백만 쓰는 활로를 보세요."),
      Q("이번에도 바깥 활로를 찾아 먼저 잡아 보세요.", D({ 0: ".X.OO.*X.", 1: "XXOOOOOX.", 2: "OOXXXXXX." }), "순서를 지켜 여러 돌을 잡았습니다.", "바깥쪽, 내 돌과 가까운 백의 활로를 찾아보세요.", { seq: [[2, 0], [5, 0]] })
    ] },
    { title: "먹여치기", sum: "한 점을 주고 눈을 없앤다", steps: [
      S3("일부러 한 점을 잡혀 상대의 눈을 가짜로 만드는 수가 먹여치기입니다. 상대가 따내면 빈 곳이 좁아져 두 눈을 만들 수 없습니다.", D({ 0: "x1.ox....", 1: "oooox....", 2: "xxxxx...." })),
      Q("한 점을 버리는 셈 치고 백을 잡아 보세요.", D({ 0: "X*.OX....", 1: "OOOOX....", 2: "XXXXX...." }), "잡혀도 괜찮습니다. 백은 눈을 하나밖에 만들 수 없습니다.", "이미 들어가 있는 흑 한 점 옆을 보세요."),
      Q("백의 눈 자리를 좁혀 잡아 보세요.", D({ 0: "X*....X..", 1: "OOOOOXX..", 2: "XXXXXX..." }), "버린 돌이 백의 모양을 무너뜨렸습니다.", "바깥에서 막기 전에 안쪽의 급소를 먼저 보세요.", { seq: [[2, 0], [4, 0]] })
    ] },
    { title: "세 집의 급소", sum: "먼저 두는 쪽이 이긴다", steps: [
      S3("빈 점이 셋 이어진 집은 한가운데가 급소입니다. 공격하는 쪽이 두면 죽고, 지키는 쪽이 두면 두 눈이 생겨 삽니다. 꺾인 모양도 마찬가지입니다.", D({ 0: ".1.ox....", 1: "oooox....", 2: "xxxxx...." })),
      Q("꺾인 세 집입니다. 백을 잡는 급소는 어디일까요?", D({ 0: "*.OX.....", 1: ".OOX.....", 2: "OOXX.....", 3: "XXX......" }), "꺾인 세 집은 꺾인 곳이 급소입니다.", "세 빈 점이 모두 이어지는 가운데를 찾아보세요."),
      Q("이번에는 내 돌이 위험합니다. 살려 보세요.", D({ 0: "OX.*.XO..", 1: "OXXXXXO..", 2: "OOOOOOO.." }), "두 눈이 생겼습니다. 이제 절대 잡히지 않습니다.", "빈 점을 둘로 나누는 가운데 자리를 보세요.")
    ] },
    { title: "네 집과 다섯 집의 급소", sum: "모양을 외우면 바로 보인다", steps: [
      S3("네 집이 한 점을 중심으로 모인 모양, 다섯 집이 뭉친 모양도 급소가 하나입니다. 빈 점이 가장 많이 만나는 곳을 찾으면 됩니다.", D({ 0: "o.1.ox...", 1: "oo.oox...", 2: "xoooxx...", 3: "xxxxx...." })),
      Q("네 집이 세모로 모여 있습니다. 급소를 찾아 잡아 보세요.", D({ 0: "O.*.OX...", 1: "OO.OOX...", 2: "XOOOXX...", 3: "XXXXX...." }), "세 방향이 만나는 곳이 급소였습니다.", "다른 빈 점 셋과 모두 붙어 있는 곳을 보세요."),
      Q("다섯 집이 뭉쳐 있습니다. 그래도 잡을 수 있습니다.", D({ 0: ".OOX.....", 1: "*.OX.....", 2: "..OX.....", 3: "OOOX.....", 4: "XXXX....." }), "다섯 집도 급소를 맞으면 죽습니다.", "빈 점 셋과 맞닿은 자리를 찾아보세요.", { seq: [[1, 1], [0, 2]] })
    ] },
    { title: "밖에서 좁혀 잡기", sum: "집을 줄이고 급소 치기", steps: [
      S3("상대의 집이 넓으면 바로 급소를 치기 어렵습니다. 먼저 밖에서 밀고 들어가 집을 좁힌 다음에 급소를 칩니다. 안에 있는 내 돌도 힘이 됩니다.", D({ 0: ".x...1x..", 1: "oooooox..", 2: "xxxxxxx.." })),
      Q("백의 집을 바깥에서 좁혀 잡아 보세요.", D({ 0: ".X...*X..", 1: "OOOOOOX..", 2: "XXXXXXX.." }), "집이 좁아지니 안에 있던 돌이 급소가 되었습니다.", "위쪽 가장자리로 밀고 들어가는 자리를 보세요.", { seq: [[2, 0], [4, 0]] }),
      Q("안에 있는 흑 한 점과 힘을 합쳐 보세요.", D({ 0: "...X*X...", 1: ".OO.OX...", 2: "OOOOOX...", 3: "XXXXXX..." }), "밖과 안이 이어지니 백의 집이 사라졌습니다.", "안쪽 흑돌과 바깥 흑돌을 이어 보세요.", { seq: [[2, 0], [0, 0]] })
    ] },
    { title: "넓히거나 급소를 두거나", sum: "내 돌을 살리는 두 방법", steps: [
      S3("내 돌이 위험할 때 사는 길은 둘입니다. 집을 넓혀 두 눈 자리를 만들거나, 상대가 두고 싶은 급소를 먼저 차지하는 것입니다.", D({ 0: "....1o...", 1: "xxxxxoo..", 2: "oooooo..." })),
      Q("집을 넓혀서 살아 보세요.", D({ 0: "...O*.O..", 1: "XXXXXOO..", 2: "OOOOOO..." }), "한 칸을 더 넓혀 두 눈이 생겼습니다.", "안쪽에서만 찾지 말고 위쪽 경계를 보세요.", { seq: [[1, 0], [2, 0]] }),
      Q("이번에는 넓히는 것보다 급소가 먼저입니다.", D({ 0: ".*..O....", 1: "...XO....", 2: "XXXXO....", 3: "OOOOO...." }), "안쪽 급소를 차지하니 밖에서 들어와도 삽니다.", "귀퉁이 가까이, 두 눈이 나뉘는 자리를 찾아보세요.", { seq: [[3, 0], [2, 0], [0, 1], [1, 1]] })
    ] },
    { title: "귀의 특별한 약점", sum: "넓어 보여도 잡힌다", steps: [
      S3("귀퉁이에서는 활로가 적습니다. 가운데라면 살 수 있는 모양도 바깥 활로가 모두 막히면 귀에서는 잡힐 수 있습니다. 상대가 귀에서 안심하고 있을 때가 기회입니다.", D({ 0: "..ox.....", 1: "..ox.....", 2: "..ox.....", 3: "ooox.....", 4: "xxxx....." })),
      Q("귀의 여섯 집입니다. 바깥이 모두 막혀 있으면 넓어도 잡을 수 있습니다.", D({ 0: "..OX.....", 1: "**OX.....", 2: "..OX.....", 3: "OOOX.....", 4: "XXXX....." }), "가운데 줄을 차지하니 두 눈을 만들 수 없습니다.", "여섯 칸의 가운데 줄을 보세요."),
      Q("굽은 네 집입니다. 급소를 찾아보세요.", D({ 0: ".*.OX....", 1: ".OOOX....", 2: "OOXXX....", 3: "XXX......" }), "귀에서는 이런 모양도 살지 못합니다.", "꺾이는 곳 바로 옆, 위쪽 줄을 살펴보세요.", { seq: [[0, 0], [0, 1]] })
    ] },
    { title: "초반에 집을 넓히는 법", sum: "한 돌은 두 칸, 두 돌은 세 칸", steps: [
      S3("초반에는 잡기보다 넓히기가 먼저입니다. 변에서 돌 하나는 두 칸을 벌리고, 나란히 선 돌 둘은 세 칸을 벌립니다. 끊기지 않으면서 가장 넓은 간격입니다.", D({ 10: "..o..x..1...." }, 13)),
      Q("흑 한 점에서 오른쪽으로 두 칸을 벌려 보세요.", D({ 10: "..O..X..*...." }, 13), "알맞은 간격입니다. 백이 들어와도 이어 갈 수 있습니다.", "내 돌과의 사이를 정확히 두 칸 비워 보세요. 같은 줄입니다."),
      Q("이번에는 돌 두 개가 서 있습니다. 오른쪽으로 세 칸을 벌려 보세요.", D({ 9: "..O.X........", 10: "..O.X...*...." }, 13), "돌이 튼튼하면 더 넓게 벌릴 수 있습니다.", "아래쪽 돌과 같은 줄에서 세 칸을 비워 보세요.")
    ] },
    { title: "한 집 승부, 끝내기", sum: "마지막 한 수가 승패를 가른다", steps: [
      S3("판이 거의 끝나면 남은 자리마다 값을 비교합니다. 돌을 잡거나 상대 집을 줄이는 곳이 크고, 경계만 메우는 곳은 작습니다. 큰 곳부터 차례로 두세요.", ["....XO...", "....XO...", "....XO...", "....XO...", "...X2O...", "...XO....", "...XO....", ".XXXO....", ".XOO1O..."]),
      Q("남은 곳은 두 군데입니다. 하나를 두면 한 집 이기고, 다른 하나를 두면 집니다. 덤은 없습니다.", ["....XO...", "....XO...", "....XO...", "....XO...", "...X.O...", "...XO....", "...XO....", ".XXXO....", ".XOO*O..."], "백 두 점을 잡아 한 집을 이겼습니다.", "그곳은 경계만 메우는 작은 자리입니다. 잡을 수 있는 백돌이 있는지 보세요."),
      Q("위쪽 가장자리가 비어 있습니다. 백 집 속으로 가장 깊이 미끄러져 들어가 보세요.", [".....**..", "...XO....", "...XO....", "...XO....", "...XO....", "...X.O...", "...XO....", "...XO....", "...XO...."], "비마라고 부르는 큰 끝내기입니다. 이 한 수로 한 집을 이겼습니다.", "바로 막는 것보다 더 깊이 들어갈 수 있습니다. 맨 윗줄에서 한두 칸 더 나아가 보세요.")
    ] },
    { title: "최종 시험", sum: "전략 총정리", steps: [
      Q("수상전입니다. 이기는 첫 수를 찾아보세요.", D({ 0: "X...O.X..", 1: "XX*OOOX..", 2: "OOXXXXX.." }), "첫 번째 시험을 통과했습니다.", "백을 잡으려면 어디를 먼저 메워야 하는지 수를 세어 보세요."),
      Q("한 점을 버려 백을 잡아 보세요.", D({ 0: "XOX......", 1: "*OX......", 2: ".OX......", 3: "OOX......", 4: "XXX......" }), "두 번째 시험도 통과했습니다.", "먹여치기를 떠올려 보세요. 귀퉁이 흑돌 아래입니다."),
      Q("내 돌을 살려 보세요.", D({ 0: ".*.XO....", 1: "..XXO....", 2: "XXXOO....", 3: "OOOO....." }), "세 번째 시험까지 통과했습니다.", "두 눈을 나눌 수 있는 자리를 찾아보세요."),
      S3("바둑 강의를 모두 마쳤습니다. 이기는 순서를 기억하세요. 초반에는 넓게, 싸움에서는 활로를 세고, 집 안에서는 급소를 보고, 끝에서는 큰 곳부터 둡니다.", D({ 2: "..X...O..", 6: "..O...X.." }))
    ] }
  ];
  var JANGGI2 = [
    { title: "두 차로 줄을 막기", sum: "가장 쉬운 외통", steps: [
      S3("차 두 대가 나란한 두 줄을 차지하면 궁은 옆 줄로 피할 수 없습니다. 한 대는 달아날 줄을 지키고, 다른 한 대가 장군을 부릅니다.", "궁84 차18 차20|궁04"),
      Q("둘째 줄은 이미 차가 지키고 있습니다. 다른 차로 끝내 보세요.", "궁84 차18 차20|궁04", "두 줄이 모두 막혀 궁이 갈 곳이 없습니다.", "지키고 있는 차는 그대로 두고, 다른 차를 맨 윗줄로 보내 보세요.", { goal: "mate" }),
      Q("이번에는 세로줄입니다. 외통을 만들어 보세요.", "궁83 차74 차61|궁05", "세로로도 똑같이 이길 수 있습니다.", "가운데 세로줄의 차는 그대로 두고, 다른 차로 궁이 있는 세로줄을 겨눠 보세요.", { goal: "mate" })
    ] },
    { title: "앞설 때는 바꾸기", sum: "이긴 판을 지키는 법", steps: [
      S3("기물이 더 많을 때는 같은 값끼리 바꿀수록 유리합니다. 상대에게 공격할 힘이 남지 않기 때문입니다. 반대로 뒤질 때는 바꾸지 말고 판을 복잡하게 만드세요.", "궁94 사84 차54 마62 졸60|궁03 사14 차24"),
      Q("마와 졸이 더 많으니 내가 앞서 있습니다. 차끼리 바꾸어 보세요.", "궁94 사84 차54 마62 졸60|궁03 사14 차24", "좋은 판단입니다. 차가 사라지면 남은 마와 졸로 편하게 이깁니다.", "내 차와 마주 선 한의 차를 잡아 보세요.", { goal: "cap:24" })
    ] },
    { title: "필승 전략, 쌍차", sum: "두 수 앞의 외통", steps: [
      S3("지금부터는 이기기 위한 전략입니다. 외통은 대개 두세 수의 장군을 이어서 만듭니다. 첫 장군으로 궁을 좁은 곳에 몰고, 다음 장군으로 끝냅니다. 상대는 가장 오래 버티는 수로 응수합니다.", "궁83 차27 차61 사95|궁13 사04 병40 병54 병57"),
      Q("두 수 안에 외통이 됩니다. 장군을 이어 끝까지 두어 보세요.", "궁83 차27 차61 사95|궁13 사04 병40 병54 병57", "한 차가 몰고 다른 차가 끝냈습니다.", "장군이 아니거나 궁이 빠져나갑니다. 왼쪽 차로 둘째 줄을 겨눠 보세요.", { goal: "win:2" }),
      Q("이번에는 어느 차가 먼저일까요?", "궁83 차37 차65 사93|궁04 상27 병47", "궁이 피할 곳을 미리 읽으셨습니다.", "먼저 가운데 세로줄에서 장군을 불러 궁을 옆으로 밀어내세요.", { goal: "win:2" })
    ] },
    { title: "차와 졸의 협공", sum: "작은 졸이 끝낸다", steps: [
      S3("궁성 가까이 간 졸은 차만큼 무섭습니다. 차가 궁을 몰고 졸이 마무리하거나, 졸이 피할 곳을 막고 차가 끝냅니다.", "궁93 졸23 차55 사83|궁04 포02"),
      Q("차로 몰고 졸로 끝내 보세요.", "궁93 졸23 차55 사83|궁04 포02", "졸이 궁을 잡는 마지막 수가 되었습니다.", "먼저 차를 가운데 세로줄로 옮겨 장군을 불러 보세요.", { goal: "win:2" }),
      Q("졸이 궁성 안에 들어가 있습니다. 차를 움직여 끝내 보세요.", "궁94 졸13 차77 사95|궁04 사23 마25", "막으러 온 마까지 잡으며 이겼습니다.", "차를 맨 윗줄로 올려 장군을 불러 보세요.", { goal: "win:2" })
    ] },
    { title: "차와 마의 협공", sum: "마가 달아날 길을 막는다", steps: [
      S3("마는 궁이 피할 자리를 멀리서 지킵니다. 차가 장군을 부르기 전에 마가 어느 자리를 지키는지 먼저 확인하세요.", "궁94 차21 마31 사73|궁03 사05"),
      Q("차로 몰고 마로 끝내 보세요.", "궁94 차21 마31 사73|궁03 사05", "차와 마가 서로를 도왔습니다.", "차로 먼저 장군을 불러 궁을 가운데로 옮기게 하세요.", { goal: "win:2" }),
      Q("오른쪽의 마가 기다리고 있습니다. 두 수 안에 끝내 보세요.", "궁93 마28 차43 사73|궁05 차20 사24", "마의 마지막 장군을 막을 수 없었습니다.", "차를 맨 윗줄까지 올려 장군을 불러 보세요.", { goal: "win:2" })
    ] },
    { title: "차와 포의 협공", sum: "포가 뒤에서 받친다", steps: [
      S3("포는 앞에 다리가 있으면 한 줄 전체를 지킵니다. 포가 세로줄을 겨누고 있으면 궁은 그 줄로 피하지 못합니다. 그때 차가 장군을 부릅니다.", "궁83 차58 사73 포75|궁04 사03 사14 병55"),
      Q("사가 막으러 오겠지만 뚫을 수 있습니다.", "궁83 차58 사73 포75|궁04 사03 사14 병55", "막으러 온 사를 잡으며 끝냈습니다. 포가 차를 받쳐 준 덕분입니다.", "차를 맨 윗줄로 올려 장군을 불러 보세요.", { goal: "win:2" }),
      Q("차로 몰고 차로 끝내 보세요. 포는 이미 제자리에 있습니다.", "궁83 차26 포53 사94|궁05 상17 사23", "궁성의 대각선까지 쓴 멋진 마무리입니다.", "차를 한 칸 옆으로 옮겨 궁이 있는 세로줄을 겨눠 보세요.", { goal: "win:2" })
    ] },
    { title: "차 없이 이기기", sum: "포와 마의 힘", steps: [
      S3("차가 모두 사라져도 이길 수 있습니다. 포 앞에 마가 서면 마가 다리가 되고, 마가 움직이며 장군을 부르면 상대는 막기 어렵습니다.", "궁83 졸13 마52 포64 사94|궁04 상20 병41 병56"),
      Q("마를 움직여 포의 길을 열어 보세요.", "궁83 졸13 마52 포64 사94|궁04 상20 병41 병56", "마가 다리가 되고 졸이 끝냈습니다.", "마를 포와 궁 사이, 가운데 세로줄로 옮겨 보세요.", { goal: "win:2" }),
      Q("마와 졸과 포가 모두 힘을 합칩니다.", "궁83 마23 졸33 포73|궁13 병38 상46 병51", "상이 막으러 왔지만 졸이 뚫었습니다.", "마가 비켜 서면서 장군을 부를 수 있는 자리를 찾아보세요.", { goal: "win:2" })
    ] },
    { title: "차와 포와 졸의 총공격", sum: "세 기물이 모이면", steps: [
      S3("공격은 기물 셋이 모였을 때 시작하는 것이 좋습니다. 하나가 몰고, 하나가 지키고, 하나가 끝냅니다. 혼자 들어간 기물은 쫓기기만 합니다.", "궁83 차22 졸26 포45|궁05 사24 병37 병56"),
      Q("졸부터 움직여 보세요.", "궁83 차22 졸26 포45|궁05 사24 병37 병56", "세 기물이 역할을 나누어 끝냈습니다.", "졸을 옆으로 옮겨 궁과 같은 세로줄에 놓아 보세요.", { goal: "win:2" }),
      Q("막으러 오는 기물까지 생각하고 두어 보세요.", "궁93 졸24 차56 사73 포75|궁15 사13 차23 마43", "막으러 온 마를 잡고 이겼습니다.", "차를 궁과 같은 세로줄로 옮겨 장군을 불러 보세요.", { goal: "win:2" })
    ] },
    { title: "버려서 이기기", sum: "가장 강한 기물을 내준다", steps: [
      S3("이기는 길이 보이면 차도 아깝지 않습니다. 기물을 내주고 궁이나 지키는 기물을 나쁜 자리로 끌어낸 뒤 끝냅니다. 다만 끝까지 읽었을 때만 버리세요.", "궁83 차40 차56 사73|궁03 사04 포14 마32 병34"),
      Q("세 수 안에 외통입니다. 차 하나를 내줄 각오로 두어 보세요.", "궁83 차40 차56 사73|궁03 사04 포14 마32 병34", "차 하나를 주고 승리를 얻었습니다.", "오른쪽 차를 궁과 같은 세로줄로 옮겨 장군을 불러 보세요. 잡혀도 괜찮습니다.", { goal: "win:3" }),
      Q("이번에는 졸을 내주고 길을 엽니다.", "궁83 차06 졸13 마33|궁04 사05 사25 포42 상43 차45", "졸 하나로 궁을 끌어내고, 차와 마가 끝냈습니다.", "졸을 한 칸 더 밀어 궁 옆에서 장군을 불러 보세요.", { goal: "win:3" })
    ] },
    { title: "세 수 앞 읽기, 쌍차", sum: "몰고, 가두고, 끝내기", steps: [
      S3("세 수 외통은 첫 장군에서 궁이 어디로 피하는지를 모두 따져 봅니다. 피할 곳이 하나뿐인 장군이 가장 좋은 첫 수입니다.", "궁94 차02 차26 사73|궁13 사05 상15"),
      Q("세 수 안에 외통을 만들어 보세요.", "궁94 차02 차26 사73|궁13 사05 상15", "세 수 앞을 정확히 읽으셨습니다.", "왼쪽 차로 먼저 장군을 불러 궁을 윗줄로 몰아 보세요.", { goal: "win:3" }),
      Q("사를 잡으며 몰아 보세요.", "궁83 차28 차53 사93|궁04 사03 포34", "지키던 사가 사라지니 궁이 무너졌습니다.", "오른쪽 차를 맨 윗줄로 올려 장군을 불러 보세요.", { goal: "win:3" })
    ] },
    { title: "세 수 앞 읽기, 차와 마", sum: "마의 자리를 먼저 본다", steps: [
      S3("차와 마로 몰 때는 마를 급히 움직이지 않습니다. 마가 지키는 자리로 궁을 몰아넣는 것이 먼저입니다.", "궁94 차17 마24 졸44 사95|궁04 사25"),
      Q("마가 잡혀도 이길 수 있습니다. 세 수 안에 끝내 보세요.", "궁94 차17 마24 졸44 사95|궁04 사25", "마지막에 졸이 길목을 지키고 있었습니다.", "차를 맨 윗줄로 올려 장군을 불러 보세요.", { goal: "win:3" }),
      Q("차와 마가 번갈아 장군을 부릅니다.", "궁93 졸13 차33 마36 사73|궁04 사03", "쉬지 않고 몰아 상대에게 쉴 틈을 주지 않았습니다.", "차를 가운데 세로줄로 옮겨 장군을 불러 보세요.", { goal: "win:3" })
    ] },
    { title: "초반 진형과 점수 계산", sum: "지지 않는 준비", steps: [
      S3("좋은 진형은 공격과 수비를 함께 합니다. 마를 내보내고, 포를 궁 앞 한가운데로 옮기면 가운데 길을 지키면서 상대의 궁을 겨눌 수 있습니다.", "차90 상91 마73 사93 사95 상96 마97 차98 궁84 포71 포77 졸60 졸62 졸64 졸66 졸68|차00 상01 마02 사03 사05 상06 마07 차08 궁14 포21 포27 병30 병32 병34 병36 병38"),
      Q("왼쪽 포를 마 위로 넘겨 궁 앞 한가운데에 놓아 보세요.", "차90 상91 마73 사93 사95 상96 마97 차98 궁84 포71 포77 졸60 졸62 졸64 졸66 졸68|차00 상01 마02 사03 사05 상06 마07 차08 궁14 포21 포27 병30 병32 병34 병36 병38", "궁 앞의 포가 가운데를 든든히 지킵니다. 면포라고 부르는 모양입니다.", "왼쪽 포를 눌러 보세요. 마를 넘어 궁 바로 앞으로 갈 수 있습니다.", { goal: "put:74:71" }),
      S3("외통이 나오지 않으면 남은 기물의 점수로 승패를 가리기도 합니다. 차 십삼 점, 포 칠 점, 마 오 점, 상과 사는 삼 점, 졸은 이 점입니다. 나중에 두는 한은 일 점 반을 더 받으니, 초는 그보다 더 앞서 있어야 합니다.", "궁94 사84 차54 마62 졸60|궁03 사14 차24")
    ] },
    { title: "최종 시험", sum: "전략 총정리", steps: [
      Q("두 수 안에 끝내 보세요.", "궁83 마10 졸23 포34 사93|궁03 상07 사13 사25", "첫 번째 시험을 통과했습니다.", "왼쪽의 마로 먼저 장군을 불러 보세요.", { goal: "win:2" }),
      Q("이번에는 세 수 외통입니다.", "궁83 차46 차57 사73|궁04 차17 사24 차28", "두 번째 시험도 통과했습니다.", "왼쪽에 있는 차를 맨 윗줄로 올려 장군을 불러 보세요.", { goal: "win:3" }),
      Q("마지막 문제입니다. 졸을 아끼지 마세요.", "궁83 졸24 마36 차61 사95|궁03 사05 사15 병37 상47", "모든 시험을 통과했습니다. 이제 어디서도 쉽게 지지 않을 것입니다.", "먼저 차를 맨 윗줄로 올려 장군을 불러 보세요.", { goal: "win:3" }),
      S3("장기 강의를 모두 마쳤습니다. 이기는 순서를 기억하세요. 진형을 갖추고, 기물로 이득을 보고, 세 기물을 모으고, 장군을 이어 외통으로 끝냅니다.", "INIT")
    ] }
  ];

  // src/lessons.ts
  var D2 = (o, n2 = 9) => Array.from({ length: n2 }, (_, i) => o[i] ?? ".".repeat(n2));
  var S4 = (t, d, x = {}) => ({ t, d, ...x });
  var Q2 = (t, d, ok, no, x = {}) => ({ t, d, q: true, ok, no, ...x });
  var OMOK = [
    { title: "다섯을 이으면 승리", sum: "가로·세로·대각선", steps: [
      S4("오목은 같은 색 돌 다섯 개를 먼저 한 줄로 잇는 놀이입니다. 가로, 세로, 대각선 모두 됩니다.", D2({ 4: "..xxxxx.." })),
      Q2("흑돌 네 개가 이어져 있습니다. 한 수만 더 두어 다섯을 완성해 보세요.", D2({ 4: ".OXXXX*.." }), "좋습니다. 다섯이 이어져 이겼습니다.", "네 돌이 놓인 줄을 따라가 보세요. 한쪽은 백이 막고 있습니다."),
      Q2("이번에는 대각선입니다. 가운데가 비어 있어도 채우면 다섯이 됩니다.", D2({ 2: "..X......", 3: "...X.....", 4: "....*....", 5: ".....X...", 6: "......X.." }), "잘 보셨습니다. 사이가 빈 모양도 늘 살펴야 합니다.", "대각선으로 늘어선 네 돌 사이에 빈칸이 하나 있습니다.")
    ] },
    { title: "상대의 넷은 바로 막기", sum: "사 막기", steps: [
      S4("상대 돌 네 개가 이어지면 다음 수에 집니다. 이런 모양을 사라고 부릅니다. 다른 일은 모두 미루고 막아야 합니다.", D2({ 4: ".XOOOO1.." })),
      Q2("백이 세로로 네 개를 이었습니다. 막아 보세요.", D2({ 0: "....X....", 1: "....O....", 2: "....O....", 3: "....O....", 4: "....O....", 5: "....*...." }), "그렇습니다. 사는 무조건 막습니다.", "백돌 네 개의 열린 끝을 찾아보세요."),
      Q2("사이가 빈 사도 똑같이 위험합니다. 어디를 막을까요?", D2({ 4: "..OO*OO.." }), "정확합니다. 빈칸 하나가 승부처였습니다.", "백이 두면 다섯이 되는 칸은 하나뿐입니다.")
    ] },
    { title: "막을 수 없는 열린 사", sum: "양쪽이 열린 넷", steps: [
      S4("양쪽 끝이 모두 빈 네 돌을 열린 사라고 합니다. 한쪽을 막아도 다른 쪽에 두면 다섯이 되니 막을 수 없습니다.", D2({ 4: "..1xxxx2." })),
      Q2("흑돌 셋이 양쪽으로 열려 있습니다. 열린 사를 만들어 보세요.", D2({ 4: "..*XXX*.." }), "훌륭합니다. 이제 백은 막을 방법이 없습니다.", "세 돌 바로 옆에 붙여 네 개를 이어 보세요.")
    ] },
    { title: "공격의 시작, 열린 삼", sum: "양쪽이 열린 셋", steps: [
      S4("양쪽이 빈 세 돌은 열린 삼입니다. 그냥 두면 열린 사가 되기 때문에 상대는 바로 막아야 합니다. 즉, 내가 주도권을 쥡니다.", D2({ 4: "...xxx..." })),
      Q2("두 돌을 열린 삼으로 키워 보세요. 바로 붙여도 되고 한 칸 띄워도 됩니다.", D2({ 4: ".**XX**.." }), "좋습니다. 상대가 막지 않으면 열린 사가 됩니다.", "같은 줄에서 두 돌 가까이에 두어 보세요.")
    ] },
    { title: "열린 삼 막기", sum: "양 끝 가운데 하나", steps: [
      S4("상대가 열린 삼을 만들면 늦기 전에 막습니다. 세 돌의 바로 옆, 양 끝 가운데 한 곳이 기본입니다.", D2({ 4: "..1OOO2.." })),
      Q2("백이 열린 삼을 만들었습니다. 막아 보세요.", D2({ 4: "..*OOO*.." }), "잘 막았습니다. 내 돌과 이어지는 쪽을 고르면 더 좋습니다.", "세 돌의 바로 옆을 막아야 열린 사를 피할 수 있습니다."),
      Q2("대각선에서도 놓치면 안 됩니다. 막을 자리를 찾아보세요.", D2({ 2: "..*......", 3: "...O.....", 4: "....O....", 5: ".....O...", 6: "......*.." }), "대각선까지 살피셨군요. 훌륭합니다.", "대각선으로 이어진 세 돌의 끝을 보세요.")
    ] },
    { title: "띄어진 삼 알아보기", sum: "숨은 열린 삼", steps: [
      S4("사이가 한 칸 빈 세 돌도 열린 삼입니다. 빈칸을 채우면 바로 열린 사가 됩니다. 눈에 잘 띄지 않아 더 무섭습니다.", D2({ 4: "..oo1o..." })),
      Q2("백의 띄어진 삼을 막아 보세요. 가운데 빈칸이 가장 확실합니다.", D2({ 4: ".*OO*O*.." }), "좋습니다. 가운데를 막으면 백 모양이 둘로 나뉩니다.", "백돌 셋이 있는 줄에서 빈칸과 양 끝을 살펴보세요.")
    ] },
    { title: "사로 상대를 움직이기", sum: "선수 잡기", steps: [
      S4("한쪽이 막힌 넷을 만들면 상대는 반드시 막아야 합니다. 이렇게 상대의 응수를 강제하는 수를 선수라고 합니다.", D2({ 4: ".Oxxxx1.." })),
      Q2("한쪽이 막힌 세 돌이 있습니다. 사를 만들어 백이 막게 해 보세요.", D2({ 4: ".OXXX**.." }), "맞습니다. 백은 막을 수밖에 없고, 다음 차례는 다시 내 것입니다.", "같은 줄에 한 개를 더해 네 개를 만들어 보세요.")
    ] },
    { title: "두 길을 여는 삼삼", sum: "열린 삼 두 개", steps: [
      S4("한 수로 열린 삼 두 개를 만드는 것이 삼삼입니다. 상대는 한 번에 한쪽만 막을 수 있습니다.", D2({ 3: "....x....", 4: "...x1x...", 5: "....x...." })),
      Q2("가로 둘과 세로 둘이 만나는 자리를 찾아보세요.", D2({ 4: "..XX*....", 5: "....X....", 6: "....X...." }), "훌륭합니다. 가로와 세로가 동시에 열린 삼이 되었습니다.", "가로줄과 세로줄을 이어 보세요. 두 줄이 만나는 곳입니다.")
    ] },
    { title: "가장 강한 공격, 사삼", sum: "사와 열린 삼", steps: [
      S4("사와 열린 삼을 한 번에 만드는 수입니다. 상대가 사를 막는 동안 나는 열린 사를 만듭니다. 실전에서 가장 많이 이기는 방법입니다.", D2({ 4: "Oxxx1....", 5: "....x....", 6: "....x...." })),
      Q2("사삼이 되는 자리에 두어 보세요.", D2({ 2: "....X....", 3: "....X....", 4: "....*XXXO" }), "완벽합니다. 사를 막아도 세로가 남습니다.", "막힌 세 돌을 넷으로 만들면서 세로 두 돌과도 이어지는 곳입니다.")
    ] },
    { title: "한 번에 두 개의 사", sum: "사사", steps: [
      S4("사를 동시에 두 개 만들면 상대는 하나밖에 막지 못합니다. 다음 수에 바로 이깁니다.", D2({ 0: "....O....", 1: "....x....", 2: "....x....", 3: "....x....", 4: "Oxxx1...." })),
      Q2("두 개의 사가 만나는 자리를 찾아보세요.", D2({ 1: ".O.......", 2: "..X......", 3: "...X.....", 4: "....X....", 5: ".....*XXX" }), "정확합니다. 대각선과 가로가 동시에 네 개가 되었습니다.", "대각선 세 돌과 가로 세 돌이 만나는 곳을 보세요.")
    ] },
    { title: "상대의 겹수 미리 막기", sum: "급소 빼앗기", steps: [
      S4("상대가 겹수를 만들고 나면 이미 늦습니다. 두 줄이 만나는 급소를 내가 먼저 차지하는 것이 가장 좋은 수비입니다.", D2({ 3: "....o....", 4: "..oo1....", 5: "....o...." })),
      Q2("백이 삼삼을 노리고 있습니다. 급소를 먼저 차지하세요.", D2({ 3: ".....O...", 4: ".....O...", 5: "...OO*..." }), "좋습니다. 상대가 두고 싶은 곳이 내가 둘 곳입니다.", "백의 가로줄과 세로줄이 만나는 자리를 찾아보세요.")
    ] },
    { title: "이어지는 공격", sum: "사로 몰고 삼으로 끝내기", steps: [
      S4("사를 둘 때마다 상대는 막기 바쁩니다. 그동안 내 돌이 다른 줄에서도 늘어나게 두는 것이 연속 공격입니다.", D2({ 4: "OXXX.1...", 5: ".....X...", 6: ".....X..." })),
      Q2("사를 만들면서 세로줄도 함께 늘어나는 자리는 어디일까요?", D2({ 4: "OXXX.*...", 5: ".....X...", 6: ".....X..." }), "백은 가운데를 막을 수밖에 없습니다. 이제 세로를 보세요.", "가로로 사가 되면서 세로 두 돌과 이어지는 자리입니다.", { seq: [[4, 4]] }),
      Q2("백이 막았습니다. 세로로 열린 사를 만들어 끝내세요.", D2({ 3: ".....*...", 4: "OXXXOX...", 5: ".....X...", 6: ".....X...", 7: ".....*..." }), "멋진 연속 공격입니다. 이제 막을 수 없습니다.", "세로 세 돌의 위나 아래에 붙여 보세요.")
    ] },
    { title: "첫 수와 두 번째 수", sum: "중앙의 힘", steps: [
      S4("빈 판의 중앙은 네 방향 모두로 뻗을 수 있습니다. 그래서 흑의 첫 수는 중앙이 가장 좋습니다.", D2({})),
      Q2("가장 좋은 첫 수를 두어 보세요.", D2({ 4: "....*...." }), "그렇습니다. 중앙에서 시작하면 모든 방향이 열립니다.", "판의 한가운데를 찾아보세요."),
      Q2("상대가 중앙을 먼저 차지했다면 바로 곁에 붙여 뻗어 나가지 못하게 합니다.", D2({ 3: "...***...", 4: "...*O*...", 5: "...***..." }), "좋습니다. 멀리 떨어지면 상대가 마음대로 모양을 만듭니다.", "가운데 백돌의 바로 옆이나 대각선에 두어 보세요.")
    ] },
    { title: "여섯은 승리가 아니다", sum: "장목", steps: [
      S4("시나리오 모드에서는 정확히 다섯이어야 이깁니다. 가운데를 채워 여섯이 되면 승리가 아닙니다.", D2({ 4: ".xxx1xx.." })),
      Q2("정확히 다섯이 되는 자리를 골라 보세요.", D2({ 2: ".XXX.XX..", 6: ".OXXXX*.." }), "잘 가려냈습니다. 위쪽은 여섯이 되는 함정이었습니다.", "위쪽 줄은 채우면 여섯입니다. 다른 줄을 세어 보세요.")
    ] },
    { title: "렌주의 금수", sum: "흑이 둘 수 없는 자리", steps: [
      S4("자유대전의 렌주 규칙에서는 먼저 두는 흑이 유리해서 제한을 둡니다. 흑은 삼삼, 사사, 여섯 이상을 둘 수 없습니다.", D2({ 3: "....X....", 4: "...X1X...", 5: "....X...." })),
      Q2("렌주 규칙에서 흑이 둘 수 없는 금수 자리를 찾아 눌러 보세요.", D2({ 2: "..X......", 3: "...X.....", 4: "....*....", 5: "....X....", 6: "....X...." }), "맞습니다. 여기는 삼삼이라 금수입니다. 사삼은 금수가 아닙니다.", "열린 삼이 두 개 생기는 자리를 찾아보세요.")
    ] },
    { title: "기초 종합 문제", sum: "배운 것을 한 번에", steps: [
      Q2("나도 넷, 상대도 넷입니다. 내 차례라면 어디에 둘까요?", D2({ 2: ".OXXXX*..", 6: "..OOOO..." }), "이기는 수가 막는 수보다 먼저입니다.", "막기 전에 내가 바로 이기는 수가 있는지 보세요."),
      Q2("대각선과 가로를 함께 보세요. 이기는 공격이 숨어 있습니다.", D2({ 0: "O........", 1: ".X.......", 2: "..X......", 3: "...X.....", 4: "....*XX.." }), "사삼입니다. 이제 실전에서도 찾을 수 있습니다.", "대각선 세 돌을 넷으로 만드는 자리를 보세요."),
      S4("오목의 기초를 마쳤습니다. 순서를 기억하세요. 내가 이기는 수, 상대의 넷 막기, 내 열린 사, 상대의 삼 막기, 그리고 겹수입니다.", D2({ 3: "...X.....", 4: "...OX....", 5: "....O...." }))
    ] }
  ];
  var BADUK = [
    { title: "돌과 활로", sum: "돌이 숨 쉬는 길", steps: [
      S4("바둑돌은 줄이 만나는 점에 놓습니다. 돌과 선으로 이어진 빈 점을 활로라고 합니다. 가운데 돌은 활로가 네 개입니다.", D2({ 3: "....1....", 4: "...2x3...", 5: "....4...." })),
      S4("변에 놓인 돌은 활로가 셋, 귀에 놓인 돌은 둘뿐입니다. 그래서 가장자리 돌은 더 쉽게 잡힙니다.", D2({ 0: "x1..1x2..", 1: "2....3..." })),
      Q2("활로가 모두 막힌 돌은 판에서 들어냅니다. 백돌의 마지막 활로에 두어 따내 보세요.", D2({ 3: "....X....", 4: "...XO*...", 5: "....X...." }), "첫 돌을 따냈습니다.", "백돌 둘레에 비어 있는 점이 하나 있습니다.")
    ] },
    { title: "귀와 변에서 따내기", sum: "적은 돌로 잡기", steps: [
      Q2("귀의 돌은 두 개만 있으면 잡을 수 있습니다.", D2({ 0: "OX.......", 1: "*........" }), "귀는 활로가 둘뿐이라 이렇게 쉽게 잡힙니다.", "귀에 있는 백돌의 남은 활로를 찾아보세요."),
      Q2("변의 돌은 세 개로 잡습니다.", D2({ 0: "...XOX...", 1: "....*...." }), "잘하셨습니다. 그래서 초반에는 첫째 줄에 두지 않습니다.", "백돌 아래쪽을 보세요.")
    ] },
    { title: "여러 돌 한꺼번에", sum: "이어진 돌은 한 몸", steps: [
      S4("선으로 이어진 돌들은 활로를 함께 씁니다. 잡힐 때도 모두 함께 잡힙니다.", D2({ 3: "...12....", 4: "..3oo4...", 5: "...56...." })),
      Q2("백돌 두 개를 한꺼번에 따내 보세요.", D2({ 3: "...XX....", 4: "..XOOX...", 5: "...X*...." }), "두 개를 한 번에 따냈습니다.", "두 백돌이 함께 쓰는 마지막 활로를 찾아보세요.")
    ] },
    { title: "단수", sum: "다음에 잡겠다는 위협", steps: [
      S4("활로가 하나만 남은 상태를 단수라고 합니다. 다음 수에 따내겠다는 위협입니다.", D2({ 3: "....X....", 4: "...Xo1...", 5: "....X...." })),
      Q2("백돌의 활로가 두 개입니다. 하나를 막아 단수로 만들어 보세요.", D2({ 3: "....X....", 4: "...XO*...", 5: "....*...." }), "단수입니다. 백은 달아나거나 포기해야 합니다.", "백돌 바로 옆의 빈 점에 두어야 합니다.")
    ] },
    { title: "단수에서 달아나기", sum: "활로 늘리기", steps: [
      S4("내 돌이 단수에 몰리면 먼저 달아날 수 있는지 봅니다. 늘어서 활로가 셋이 되면 안전합니다.", D2({ 3: "....O....", 4: "...OxO...", 5: "....1...." })),
      Q2("단수에 몰린 흑돌을 살려 보세요.", D2({ 3: "...O.....", 4: "..OXO....", 5: "...*....." }), "활로가 셋으로 늘었습니다.", "남은 활로 쪽으로 돌을 늘려 보세요.")
    ] },
    { title: "돌 잇기", sum: "끊기기 전에 연결", steps: [
      S4("이어진 돌은 강하고 끊어진 돌은 약합니다. 상대가 끊을 수 있는 자리를 미리 이으면 든든합니다.", D2({ 3: "...XX.X..", 4: "..XOO1X.." })),
      Q2("흑돌이 둘로 나뉘려 합니다. 이어 보세요.", D2({ 3: "....O....", 4: "..XX*XX..", 5: "....O...." }), "한 몸이 되어 단단해졌습니다.", "양쪽 흑돌 사이를 채워 보세요.")
    ] },
    { title: "상대 돌 끊기", sum: "둘로 나누어 공격", steps: [
      S4("상대 돌을 끊으면 두 무리를 따로 돌봐야 하니 약해집니다. 끊을 자리는 늘 눈여겨봅니다.", D2({ 3: "....X....", 4: "..OO1OO..", 5: "....X...." })),
      Q2("백돌을 둘로 끊어 보세요.", D2({ 2: "...OX....", 3: "...O.....", 4: "..X*X....", 5: "...O.....", 6: "...O....." }), "백이 위아래로 나뉘었습니다.", "백돌 사이에 들어가되 내 돌과 이어지는 자리입니다.")
    ] },
    { title: "둘 수 없는 자리", sum: "자살수와 예외", steps: [
      S4("두는 순간 활로가 하나도 없는 자리에는 둘 수 없습니다. 이것을 자살수라고 합니다.", D2({ 3: "....O....", 4: "...O1O...", 5: "....O...." })),
      Q2("하지만 두는 순간 상대 돌을 따낼 수 있으면 둘 수 있습니다. 귀에 두어 보세요.", D2({ 0: "*OX......", 1: "OX......." }), "백돌을 따내면서 활로가 생겼습니다.", "귀의 빈 점에 두면 백돌 하나의 활로가 없어집니다.")
    ] },
    { title: "패", sum: "되풀이를 막는 규칙", steps: [
      Q2("서로 한 점을 계속 따낼 수 있는 모양을 패라고 합니다. 먼저 백 한 점을 따내 보세요.", D2({ 3: "...XO....", 4: "..XO*O...", 5: "...XO...." }), "따냈습니다. 백은 바로 되따낼 수 없습니다.", "단수에 몰린 백돌의 마지막 활로입니다."),
      S4("규칙상 백은 다른 곳에 한 번 둔 뒤에야 되따낼 수 있습니다. 그때 두는 위협을 패감이라고 합니다.", D2({ 3: "...XO....", 4: "..X1xO...", 5: "...XO....", 7: "......2.." })),
      Q2("백이 다른 곳에 두었습니다. 패를 이어 싸움을 끝내세요.", D2({ 3: "...XO....", 4: "..X*XO...", 5: "...XO....", 7: "......O.." }), "이으면 더는 따일 걱정이 없습니다.", "따낸 자리를 채워 이어 보세요.")
    ] },
    { title: "두 눈으로 살기", sum: "절대 잡히지 않는 모양", steps: [
      S4("돌로 둘러싼 빈 점을 눈이라고 합니다. 떨어진 눈이 두 개면 상대가 두 곳을 동시에 막을 수 없어 절대 잡히지 않습니다.", D2({ 0: "1x2xO....", 1: "xxxxO....", 2: "OOOOO...." })),
      Q2("빈 점 세 개가 나란히 있습니다. 어디에 두면 눈이 두 개가 될까요?", D2({ 0: ".*.XO....", 1: "XXXXO....", 2: "OOOOO...." }), "가운데에 두어 눈이 둘로 나뉘었습니다. 완전히 살았습니다.", "양쪽에 눈이 하나씩 남도록 나누어 보세요.")
    ] },
    { title: "급소에 치중하기", sum: "두 눈을 막아 잡기", steps: [
      S4("내가 두어 살 수 있는 자리는 상대가 두면 죽는 자리입니다. 이런 곳을 급소라고 합니다.", D2({ 0: ".1.OX....", 1: "OOOOX....", 2: "XXXXX...." })),
      Q2("백이 두 눈을 내지 못하게 급소에 두어 보세요.", D2({ 0: "....XO.*.", 1: "....XOOOO", 2: "....XXXXX" }), "급소입니다. 백은 이제 눈을 두 개 만들 수 없습니다.", "세 점의 한가운데가 급소입니다.")
    ] },
    { title: "축으로 몰기", sum: "계단처럼 이어지는 단수", steps: [
      S4("달아나는 돌을 계속 단수로 몰아 잡는 것을 축이라고 합니다. 계단 모양으로 이어집니다.", D2({ 1: "..XX.....", 2: ".Xo......" })),
      Q2("어느 쪽에서 단수쳐야 축이 될까요?", D2({ 1: "..XX.....", 2: ".XO......", 3: "..*......" }), "맞습니다. 백이 달아나도 계속 단수에 걸립니다.", "그쪽에서 몰면 백의 활로가 셋으로 늘어납니다. 반대쪽을 생각해 보세요.", { seq: [[3, 2], [4, 2], [3, 3], [3, 4], [4, 3], [5, 3], [4, 4], [4, 5], [5, 4], [6, 4]] }),
      S4("다만 달아나는 길에 상대 돌이 있으면 축이 되지 않습니다. 이 돌을 축머리라고 합니다. 몰기 전에 꼭 확인하세요.", D2({ 1: "..XX.....", 2: ".XO......", 6: "......o.." }))
    ] },
    { title: "장문으로 가두기", sum: "그물 씌우기", steps: [
      S4("직접 단수치지 않고 한 발 떨어져 그물처럼 가두는 방법이 장문입니다. 축머리가 있을 때 특히 좋습니다.", D2({ 3: "....XX...", 4: "...Xo....", 5: "...X.1..." })),
      Q2("가운데 백돌이 나갈 길을 모두 막는 자리에 씌워 보세요.", D2({ 3: "....XX...", 4: "...XO....", 5: "...X.*..." }), "그물에 걸렸습니다. 어느 쪽으로 나가도 잡힙니다.", "바로 붙이지 말고 대각선으로 한 칸 떨어져 씌워 보세요.")
    ] },
    { title: "양단수", sum: "두 곳을 한 번에", steps: [
      S4("한 수로 두 무리를 동시에 단수치는 것을 양단수라고 합니다. 상대는 한쪽만 살릴 수 있습니다.", D2({ 4: "..Xo1....", 5: "...XoX..." })),
      Q2("양단수가 되는 자리를 찾아보세요.", D2({ 2: "...XOX...", 3: "..XO*...." }), "위와 왼쪽 백돌이 모두 단수입니다.", "두 백돌에 함께 닿는 빈 점을 찾아보세요.")
    ] },
    { title: "환격", sum: "하나를 주고 여럿을 잡기", steps: [
      S4("일부러 한 점을 내주고, 상대가 따낸 뒤 더 많이 되따내는 기술을 환격이라고 합니다.", D2({ 0: ".Xo2XX...", 1: ".Xo1OX...", 2: "..XOO...." })),
      Q2("한 점을 던져 넣어 환격을 만들어 보세요.", D2({ 0: ".XO.XX...", 1: ".XO*OX...", 2: "..XOO...." }), "백이 한 점을 따냈지만 곧바로 세 점을 되따냈습니다.", "백돌 세 무리에 둘러싸인 좁은 자리에 과감히 던져 보세요.", { seq: [[3, 0], [3, 1]] })
    ] },
    { title: "귀, 변, 중앙의 순서", sum: "포석의 기본", steps: [
      S4("같은 집을 지어도 귀에서는 돌이 적게 듭니다. 그래서 귀를 먼저, 다음에 변, 마지막에 중앙을 둡니다.", D2({ 2: "..1.......1..", 6: "..2.......2..", 10: "..1.......1.." }, 13)),
      Q2("빈 판입니다. 첫 수를 귀에 두어 보세요.", D2({ 2: "..**.....**..", 3: "..**.....**..", 9: "..**.....**..", 10: "..**.....**.." }, 13), "좋은 시작입니다. 셋째 줄과 넷째 줄이 집과 세력의 균형이 좋습니다.", "네 귀퉁이에서 셋째 줄이나 넷째 줄을 찾아보세요."),
      Q2("두 귀를 차지했습니다. 비어 있는 귀가 아직 남아 있네요.", D2({ 2: ".............", 3: "...X.....X...", 9: "...O.....**..", 10: ".........**.." }, 13), "빈 귀가 있으면 그곳이 가장 큽니다.", "아직 돌이 없는 귀를 찾아보세요.")
    ] },
    { title: "빅", sum: "서로 잡지 못하는 모양", steps: [
      S4("서로 먼저 잡으러 가면 자기가 잡히는 모양을 빅이라고 합니다. 이럴 때는 둘 다 산 것으로 보고 그대로 둡니다.", [".OX1OX...", ".OX2OX...", ".OXXOX...", ".OOOXX...", "...OX....", "...OX....", "...OX....", "...OX....", "...OX...."]),
      S4("눈 모양이 부족해도 빅이 되면 살아 있습니다. 조급하게 들어가지 않는 것도 실력입니다.", [".Ox.oX...", ".Ox.oX...", ".OxxoX...", ".OOOXX...", "...OX....", "...OX....", "...OX....", "...OX....", "...OX...."])
    ] },
    { title: "끝내기와 계가", sum: "집 세기", steps: [
      Q2("집의 경계에 틈이 있으면 상대가 들어옵니다. 틈을 막아 내 집을 완성하세요.", ["...XO....", "...XO....", "...XO....", "...XO....", "...*O....", "...XO....", "...XO....", "...XO....", "...XO...."], "경계가 완성되었습니다.", "흑돌 줄에서 빠진 곳을 찾아보세요."),
      S4("더 둘 곳이 없으면 서로 통과하고 집을 셉니다. 중국식은 내 돌과 내가 둘러싼 빈 점을 더합니다. 백은 나중에 둔 대가로 덤을 받습니다.", ["...XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO...."], { own: true })
    ] },
    { title: "기초 종합 문제", sum: "배운 것을 한 번에", steps: [
      Q2("내 돌이 단수입니다. 달아나는 것보다 더 좋은 수가 있습니다.", D2({ 3: "...XO....", 4: "..XOXO...", 5: "...*....." }), "위협하던 돌을 따내니 저절로 살았습니다.", "나를 공격하는 백돌 가운데 단수인 돌이 있습니다."),
      Q2("백을 잡는 급소를 찾아보세요.", D2({ 6: "....XXXXX", 7: "....XOOOO", 8: "....XO.*." }), "배운 그대로 급소에 두었습니다.", "빈 점 세 개의 한가운데를 보세요."),
      S4("바둑의 기초를 마쳤습니다. 다음부터는 이기기 위한 전략입니다. 둘 때마다 세 가지를 살피세요. 내 돌이 위험한가, 상대 돌을 잡을 수 있는가, 가장 넓은 곳은 어디인가.", D2({ 2: "..X...O..", 6: "..O...X.." }))
    ] }
  ];
  var JANGGI = [
    { title: "장기판과 궁", sum: "목표는 상대의 궁", steps: [
      S4("장기는 상대의 궁을 잡으면 이깁니다. 아래쪽 초록 글자가 초, 위쪽 붉은 글자가 한입니다. 초가 먼저 둡니다.", "INIT"),
      S4("양쪽에 대각선이 그려진 아홉 점을 궁성이라고 합니다. 궁과 사는 이 안에서만 움직입니다.", "궁84 사93 사95|궁14 사03 사05"),
      Q2("궁을 눌러 고른 뒤 붉은 점으로 한 칸 옮겨 보세요.", "궁94|궁14", "궁은 궁성 안에서 선을 따라 한 칸씩 움직입니다.", "궁을 먼저 누르고 붉은 점을 누르세요.", { goal: "tour:93" })
    ] },
    { title: "졸과 병", sum: "앞과 옆으로 한 칸", steps: [
      S4("초의 졸과 한의 병은 앞이나 옆으로 한 칸씩 갑니다. 뒤로는 갈 수 없으니 신중히 나아갑니다.", "궁84 졸64|궁14 병34"),
      Q2("졸로 표시된 곳을 모두 지나가 보세요.", "궁84 졸64|궁13", "앞과 옆으로만 움직이는 느낌을 익히셨습니다.", "졸은 뒤로 갈 수 없습니다. 다시 놓기를 눌러 처음부터 해 보세요.", { goal: "tour:54,55,45" })
    ] },
    { title: "차", sum: "가장 강한 기물", steps: [
      S4("차는 가로와 세로로 막히지 않는 한 얼마든지 갑니다. 점수도 십삼 점으로 가장 높습니다.", "궁84 차54|궁13"),
      Q2("차로 두 곳을 차례로 지나가 보세요.", "궁84 차90|궁13", "시원하게 뻗는 기물이 차입니다.", "가로와 세로로 곧게 움직여 보세요.", { goal: "tour:40,47" }),
      Q2("차로 한의 마를 잡아 보세요.", "궁84 차67 졸64|궁13 마27 병37", "", "", { goal: "skip" })
    ] },
    { title: "포", sum: "하나를 넘어서 간다", steps: [
      S4("포는 다른 기물 하나를 넘어야만 움직입니다. 넘는 기물을 다리라고 합니다. 포는 포를 넘을 수도, 잡을 수도 없습니다.", "궁84 포71 졸61|궁13"),
      Q2("졸을 다리로 삼아 표시된 곳으로 넘어가 보세요.", "궁84 포71 졸61|궁13", "다리를 넘어 멀리 날아갔습니다.", "포를 누르면 갈 수 있는 곳이 보입니다.", { goal: "tour:41" }),
      Q2("포로 한의 마를 잡아 보세요.", "궁84 포71 졸51|궁13 마21", "다리 하나를 넘어 정확히 잡았습니다.", "졸을 넘어 위쪽 마를 노려 보세요.", { goal: "cap:21" })
    ] },
    { title: "마와 멱", sum: "직진 한 칸, 대각선 한 칸", steps: [
      S4("마는 앞이나 옆으로 한 칸 간 뒤 대각선으로 한 칸 더 갑니다. 첫 칸에 기물이 있으면 길이 막힙니다. 이것을 멱이라고 합니다.", "궁84 마54 졸44|궁13"),
      Q2("마로 두 곳을 차례로 지나가 보세요.", "궁84 마92|궁13", "마의 걸음을 익히셨습니다.", "한 칸 곧게, 이어서 대각선으로 한 칸입니다.", { goal: "tour:73,54" }),
      Q2("앞이 졸에 막혀 있습니다. 옆길로 돌아 표시된 곳에 가 보세요.", "궁84 마64 졸54|궁13", "멱을 피해 잘 돌아갔습니다.", "옆으로 한 칸 나가는 길을 찾아보세요.", { goal: "tour:56,35" })
    ] },
    { title: "상", sum: "더 멀리 뛰는 대각선", steps: [
      S4("상은 한 칸 곧게 간 뒤 대각선으로 두 칸 갑니다. 지나가는 길에 기물이 하나라도 있으면 갈 수 없습니다.", "궁84 상64|궁13"),
      Q2("상으로 두 곳을 차례로 지나가 보세요.", "궁84 상91|궁13", "멀리서 찌르는 상의 걸음입니다.", "한 칸 곧게, 이어서 대각선 두 칸입니다.", { goal: "tour:63,35" })
    ] },
    { title: "사", sum: "궁을 지키는 호위", steps: [
      S4("사는 궁과 똑같이 궁성 안에서 한 칸씩 움직입니다. 두 사가 궁 곁에 있으면 수비가 든든합니다.", "궁94 사84 사95|궁13"),
      Q2("사로 두 곳을 지나가 보세요. 대각선은 선이 그려진 곳에서만 갈 수 있습니다.", "궁94 사93|궁13", "궁성의 대각선 길을 배웠습니다.", "궁성 한가운데를 거쳐 가 보세요.", { goal: "tour:84,75" })
    ] },
    { title: "궁성의 대각선", sum: "차와 졸도 비스듬히", steps: [
      S4("궁성 안에서는 차와 포, 졸도 대각선을 따라 움직일 수 있습니다. 수비가 놓치기 쉬운 길입니다.", "궁84 차23|궁04 사05"),
      Q2("차로 궁성의 대각선을 타고 사를 잡아 보세요.", "궁84 차23 마24|궁04 사05", "궁성 안의 차는 더 무섭습니다. 뒤에서 마가 지키고 있어 되잡히지도 않습니다.", "왼쪽 아래에서 오른쪽 위로 이어진 선을 보세요.", { goal: "cap:05:23" }),
      Q2("졸도 대각선으로 들어갈 수 있습니다. 가운데 사를 잡아 보세요.", "궁84 졸25 차55|궁03 사14", "졸이 궁성에 들어가면 큰 힘이 됩니다.", "졸에서 궁성 한가운데로 이어진 대각선을 보세요.", { goal: "cap:14" })
    ] },
    { title: "장군 부르기", sum: "궁을 겨누는 수", steps: [
      S4("다음 수에 상대 궁을 잡을 수 있게 겨누는 것을 장군이라고 합니다. 상대는 반드시 막아야 합니다.", "궁94 차54|궁14"),
      Q2("차를 움직여 장군을 불러 보세요.", "궁93 차50|궁14", "장군입니다. 상대는 다른 일을 할 수 없습니다.", "차가 한의 궁과 같은 줄에 서게 해 보세요.", { goal: "check" }),
      Q2("마로도 장군을 부를 수 있습니다.", "궁93 마54|궁14", "마의 장군은 사이를 막기 어려워 까다롭습니다.", "마가 다음에 궁 자리로 뛸 수 있는 곳을 찾아보세요.", { goal: "check" })
    ] },
    { title: "멍군, 장군 피하기", sum: "잡기, 막기, 피하기", steps: [
      S4("장군을 받으면 세 가지 방법이 있습니다. 부른 기물을 잡거나, 사이를 막거나, 궁이 피하는 것입니다.", "궁84 차50 사93|궁13 차34"),
      Q2("장군을 부른 차를 잡아 보세요.", "궁84 차30|궁13 차34", "공격한 기물을 잡는 것이 가장 좋은 멍군입니다.", "내 차와 한의 차가 같은 줄에 있습니다.", { goal: "cap:34" }),
      Q2("잡을 수 없다면 사이를 막아 보세요.", "궁84 차50|궁13 차34", "궁 앞을 막아 냈습니다.", "한의 차와 내 궁 사이에 내 기물을 넣어 보세요.", { goal: "block" }),
      Q2("막을 기물도 없습니다. 궁을 안전한 곳으로 피하세요.", "궁84|궁13 차34", "안전한 줄로 피했습니다.", "차가 겨누지 않는 줄로 궁을 옮겨 보세요.", { goal: "king" })
    ] },
    { title: "외통으로 끝내기", sum: "피할 곳 없는 장군", steps: [
      S4("장군을 피할 방법이 하나도 없으면 외통입니다. 대국이 끝납니다.", "궁93 차00 차18|궁04"),
      Q2("차 두 대로 외통을 만들어 보세요. 하나는 이미 둘째 줄을 지키고 있습니다.", "궁93 차50 차18|궁04", "외통입니다. 궁이 갈 곳이 없습니다.", "다른 차를 맨 윗줄로 보내 보세요.", { goal: "mate" }),
      Q2("졸과 차가 힘을 합칩니다. 졸로 외통을 만들어 보세요.", "궁93 졸24 차54|궁04", "뒤에 차가 지키고 있어 궁이 졸을 잡을 수 없습니다.", "졸을 궁 바로 앞으로 밀어 넣어 보세요.", { goal: "mate" })
    ] },
    { title: "기물의 값", sum: "이득 보는 교환", steps: [
      S4("차 십삼, 포 칠, 마 오, 상 삼, 사 삼, 졸과 병은 이 점입니다. 비싼 기물을 싼 기물과 바꾸면 손해입니다.", "궁84 차74 포64 마54 상44 사93 졸34|궁13"),
      Q2("차로 잡을 수 있는 기물이 둘입니다. 더 값진 것을 공짜로 잡아 보세요.", "궁84 차55|궁13 마51 상25", "마는 오 점, 상은 삼 점입니다.", "두 기물의 점수를 비교해 보세요.", { goal: "cap:51" }),
      Q2("지켜지는 기물을 잡으면 내 차를 잃습니다. 안전하게 잡을 수 있는 쪽을 고르세요.", "궁84 차55|궁13 마51 차01 상25", "잡은 뒤 되잡히지 않는지 보는 습관이 중요합니다.", "마 뒤에는 한의 차가 지키고 있습니다.", { goal: "cap:25" })
    ] },
    { title: "양걸이", sum: "한 수로 두 개를 노리기", steps: [
      S4("한 기물로 두 곳을 동시에 겨누는 것을 양걸이라고 합니다. 특히 장군을 부르며 차를 노리면 큰 이득입니다.", "궁93 마35|궁14 차27"),
      Q2("마를 움직여 궁과 차를 함께 겨누어 보세요.", "궁93 마54|궁14 차27", "궁을 피하면 차를 잡습니다.", "궁에 장군이 되면서 차도 잡을 수 있는 자리입니다.", { goal: "fork" })
    ] },
    { title: "포 다리 놓기", sum: "숨은 장군", steps: [
      S4("포와 궁 사이에 기물이 하나 들어가면 바로 포 장군이 됩니다. 다리를 놓는 순간 공격이 시작됩니다.", "궁93 포74 마54|궁14"),
      Q2("마를 움직여 포의 다리를 놓고 장군을 불러 보세요.", "궁93 포74 마62|궁14", "마가 다리가 되어 포가 궁을 겨눕니다.", "포와 궁이 있는 세로줄에 마를 넣어 보세요.", { goal: "check" })
    ] },
    { title: "첫수와 상차림", sum: "초반 요령", steps: [
      S4("시작할 때 마와 상의 자리를 고를 수 있습니다. 이것을 상차림이라고 합니다. 처음에는 어느 것이든 좋습니다.", "INIT"),
      Q2("첫수로는 가장자리 졸을 옆으로 옮겨 차의 길을 여는 수가 좋습니다. 두어 보세요.", "INIT", "차가 나갈 길이 열렸습니다.", "맨 왼쪽이나 맨 오른쪽 졸을 안쪽으로 옮겨 보세요.", { goal: "open" }),
      Q2("이번에는 마를 앞으로 내보내 보세요.", "INIT", "마가 나오면 졸을 지키고 공격에도 힘을 보탭니다.", "맨 아랫줄의 마를 눌러 앞으로 보내세요.", { goal: "ma" })
    ] },
    { title: "빅장과 한 수 쉼", sum: "비기는 규칙", steps: [
      S4("두 궁이 아무것도 사이에 두지 않고 마주 보면 빅장입니다. 상대가 받으면 무승부가 됩니다. 불리할 때 비기는 방법이 됩니다.", "궁84|궁14 병30"),
      S4("움직이면 손해일 때는 한 수 쉴 수 있습니다. 다만 장군을 받았을 때는 쉴 수 없습니다.", "궁94 사84 졸64|궁03 병34")
    ] },
    { title: "기초 종합 문제", sum: "배운 것을 한 번에", steps: [
      Q2("마와 차가 함께 공격합니다. 외통을 찾아보세요.", "궁93 차58 마35|궁04", "마가 달아날 길을 막고 차가 끝냈습니다.", "마가 궁성 한가운데를 지키고 있습니다. 차를 맨 윗줄로 보내 보세요.", { goal: "mate" }),
      Q2("장군을 받았습니다. 가장 좋은 멍군을 찾아보세요.", "궁84 마66|궁13 차54", "잡을 수 있으면 잡는 것이 가장 좋습니다.", "내 마가 장군을 부른 차를 잡을 수 있는지 보세요.", { goal: "cap:54" }),
      S4("장기의 기초를 마쳤습니다. 둘 때마다 살피세요. 장군이 있는가, 공짜로 잡을 것이 있는가, 내 기물이 위험한가.", "INIT")
    ] }
  ];
  JANGGI[2].steps[2] = Q2("차로 한의 마를 잡아 보세요.", "궁84 차60 졸64|궁13 마20", "값진 기물을 공짜로 잡았습니다.", "차와 같은 세로줄을 보세요.", { goal: "cap:20" });
  var COURSE = { baduk: [...BADUK, ...BADUK2], omok: [...OMOK, ...OMOK2], janggi: [...JANGGI, ...JANGGI2] };
  var STRATEGY = 20;
  var BASE = { baduk: BADUK.length, omok: OMOK.length, janggi: JANGGI.length };
  var voiceId = (k, li, si) => `${li >= BASE[k] || li === BASE[k] - 1 && si === 2 ? "m" : "l"}${k[0]}-${li + 1}-${si}`;
  var TEACHER = "수경선생";

  // src/ui/solve.ts
  function mates(g2, n2) {
    return g2.legalMoves().filter((m) => {
      g2.make(m);
      const ok = g2.inCheck() && lost(g2, n2 - 1);
      g2.unmake();
      return ok;
    });
  }
  function lost(g2, n2) {
    const l = g2.legalMoves();
    if (!l.length) return true;
    if (n2 < 1) return false;
    for (const m of l) {
      g2.make(m);
      const ok = mates(g2, n2).length > 0;
      g2.unmake();
      if (!ok) return false;
    }
    return true;
  }
  function stall(g2, n2) {
    const l = g2.legalMoves();
    for (let k = 0; k < n2; k++) {
      const r = l.filter((m) => {
        g2.make(m);
        const ok = mates(g2, k).length > 0;
        g2.unmake();
        return !ok;
      });
      if (!r.length) break;
      l.splice(0, l.length, ...r);
    }
    return l[0];
  }
  function fourWins(g2, p, depth = 8) {
    const c = g2.turn, o = 3 - c;
    if (g2.b[p]) return { win: false, block: -1 };
    if (g2.wins(p)) return { win: true, block: -1 };
    if (g2.cls[c][p] < 3) return { win: false, block: -1 };
    g2.put(p);
    const ai2 = new OmokAI(g2);
    ai2.end = 1e15;
    let win = false, block = -1;
    if (!g2.cnt[o][6]) {
      const l = [];
      for (let q = 0; q < 225; q++) if (g2.cls[c][q] === 6) l.push(q);
      block = l[0] ?? -1;
      if (l.length > 1) win = true;
      else if (l.length) {
        g2.put(l[0]);
        win = ai2.vcf(depth) >= 0;
        g2.take();
      }
    }
    g2.take();
    return { win, block };
  }

  // src/ui/teach.ts
  function parseJ(t) {
    const g2 = new Janggi(0, 0);
    if (t === "INIT") return g2;
    const put = g2.set.bind(g2);
    for (let i = 0; i < 90; i++) put(i, 0);
    const K = "·궁차포마상사졸";
    const [a, b] = t.split("|");
    for (const [side, l] of [[1, a], [2, b]]) for (const w2 of l.trim().split(/\s+/)) {
      const ty = w2[0] === "병" ? JOL : K.indexOf(w2[0]), s = +w2[1] * 9 + +w2[2];
      if (ty < 1 || !(s >= 0 && s < 90) || g2.b[s]) return null;
      put(s, side * 8 + ty);
    }
    g2.turn = 1;
    g2.seen = [];
    return g2;
  }
  function goalOK(g2, m, goal) {
    const [k, v, o] = goal.split(":"), sq = v ? +v[0] * 9 + +v[1] : -1, p = g2.b[from(m)] & 7, t = to(m), wasCap = g2.b[t];
    if (k === "cap") return t === sq && (!o || from(m) === +o[0] * 9 + +o[1]);
    if (k === "put") return t === sq && from(m) === +o[0] * 9 + +o[1];
    if (k === "win") {
      g2.make(m);
      const r2 = g2.inCheck() && lost(g2, +v - 1);
      g2.unmake();
      return r2;
    }
    if (k === "ma") return p === MA;
    if (k === "open") return p === JOL && (from(m) % 9 === 0 || from(m) % 9 === 8) && Math.abs(t - from(m)) === 1;
    if (k === "block") return p !== 1 && !wasCap;
    if (k === "king") return p === 1;
    g2.make(m);
    const chk = g2.inCheck();
    let r = false;
    if (k === "check") r = chk && !g2.attacked(t, 2);
    else if (k === "mate") r = chk && !g2.legalMoves().length;
    else if (k === "fork" && chk) {
      g2.turn = 1;
      r = g2.legalMoves().some((x) => from(x) === t && (g2.b[to(x)] & 7) === CHA);
      g2.turn = 2;
    }
    g2.unmake();
    return r;
  }

  // src/ui/learn.ts
  var KS2 = ["baduk", "omok", "janggi"];
  var got = (k) => S2.learn?.[k] ?? 0;
  var PITCH = { baduk: "돌을 따내는 법부터 수상전, 사활, 끝내기 전략까지", omok: "다섯 잇기부터 사삼, 연속 사로 이기는 전략까지", janggi: "기물의 걸음부터 협공과 세 수 외통 전략까지" };
  var ART = { baduk: '<i class="st b"></i><i class="st w"></i><i class="st b"></i>', omok: '<i class="st b"></i><i class="st b"></i><i class="st b"></i>', janggi: '<i class="jg c">楚</i><i class="jg h">漢</i>' };
  nav.learn = (k) => {
    music(false);
    k ? list(k) : pick();
  };
  function pick() {
    screen("page", `${head("한수배우기", `${TEACHER}에게 하나씩 차례로 배웁니다`)}<main>${KS2.map((k) => {
      const n2 = got(k), t = COURSE[k].length;
      return `<button class="kind" data-a="go:${k}"><span class="art ${k}">${ART[k]}</span><div><h2>${KN[k]}${n2 >= t ? "<small>수료</small>" : ""}</h2><p>${PITCH[k]}</p><span class="meter"><i style="width:${n2 / t * 100}%"></i></span><small>${n2}/${t}강</small></div></button>`;
    }).join("")}<p class="note">설명을 듣고 직접 두어 보며 배웁니다. 시간제한이 없으니 천천히 하셔도 됩니다.</p></main>`, { back: () => nav.mode(), go: (k) => list(k) }, { back: () => nav.mode() });
  }
  function list(k) {
    const L = COURSE[k], n2 = got(k);
    const el = screen("page", `${head(`${KN[k]} 배우기`, `${n2}/${L.length}강 마침`)}<main><ol class="les">${L.map((l, i) => `${i === 0 ? '<li class="sec">기초와 기술</li>' : i === STRATEGY - 1 ? '<li class="sec">이기기 위한 필승 전략</li>' : ""}<li><button data-a="go:${i}" class="${i < n2 ? "done" : i === n2 ? "cur" : "lock"}"><b>${i < n2 ? "✓" : i + 1}</b><span>${l.title}<small>${l.sum}</small></span></button></li>`).join("")}</ol></main><footer class="go"><button class="sm" data-a="spar">스승과 연습 대국</button></footer>`, {
      back: pick,
      go: (i) => {
        if (+i > n2) {
          play("error");
          return toast(`${n2 + 1}강을 마치면 이어서 열립니다.`);
        }
        lesson(k, +i, 0);
      },
      spar: async () => {
        if (S2.cur && !S2.cur.done && S2.cur.moves.length > 2 && !await ask2("두던 판이 있습니다", "그 판을 그만두고 연습 대국을 시작할까요?", "새로 시작", "돌아가기")) return;
        openGame({ v: 10, id: uid(), src: { t: "practice", title: `${KN[k]} 연습 대국` }, setup: defaultSetup(k, k === "baduk" ? 9 : 0), level: 0, power: 1, skill: LEVEL_SKILL[0] - 6, coach: true, rival: TEACHER, human: 1, moves: [], seed: Math.random() * 1e9 | 0, at: Date.now(), clock: { main: 0, byo: 0 }, left: [0, 0], per: [3, 3], undo: 0, hint: 0, help: true, match: null });
      }
    }, { back: pick });
    $(".les .cur", el)?.scrollIntoView({ block: "center" });
  }
  function lesson(k, li, si) {
    const L = COURSE[k][li], st = L.steps[si], last = si === L.steps.length - 1, J = k === "janggi", id = voiceId(k, li, si);
    let solved = !st.q, tries = 0, sel = -1, show = false, busy2 = false, alive = true, tm = 0;
    const el = screen("game teach", `<div class="bgm"></div>${head(`${li + 1}강 ${L.title}`, `${KN[k]} 배우기 · ${si + 1}/${L.steps.length}`)}<div class="play"><div class="mid"><div class="host"></div><div class="tch"><div class="who"><span class="flag" style="--c:#2d5d6b"><b>水</b></span><b>${TEACHER}</b>${st.q ? "<i>직접 두어 보세요</i>" : ""}<button class="ic" data-a="say" data-q="1" aria-label="다시 듣기"><svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6L8 10zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/></svg></button></div><p class="t">${st.t}</p><p class="fb" role="status"></p></div></div></div>
  <footer class="acts"><button data-a="prev" ${li + si ? "" : "disabled"}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>이전</button>${st.q ? '<button data-a="reset"><svg viewBox="0 0 24 24"><path d="M5 12a7 7 0 1 0 2-5M5 4v4h4"/></svg>다시 놓기</button><button data-a="ans"><svg viewBox="0 0 24 24"><path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2z"/></svg>정답 보기</button>' : ""}<button data-a="nx" class="put">${last ? "강의 마치기" : "다음"}</button></footer>`, {
      back: () => list(k),
      say: () => {
        void narrate(id, st.t);
      },
      prev: () => si ? lesson(k, li, si - 1) : li && lesson(k, li - 1, COURSE[k][li - 1].steps.length - 1),
      reset: () => {
        if (!busy2) {
          setup();
          fb("");
        }
      },
      ans: () => {
        if (busy2 || solved) return;
        show = true;
        if (J && st.goal.startsWith("win")) sel = from(g2.legalMoves().find((m) => goalOK(g2, m, goal())));
        draw();
        fb(J ? "붉게 표시한 자리로 움직여 보세요." : "붉은 원이 정답 자리입니다. 그곳에 두어 보세요.");
      },
      nx: () => {
        if (!solved) {
          play("error");
          return fb("먼저 문제를 풀어 보세요. 어려우면 정답 보기를 누르셔도 됩니다.");
        }
        next();
      }
    }, { leave: () => {
      alive = false;
      clearTimeout(tm);
      hush();
      bd.destroy();
    }, back: () => list(k) });
    document.getElementById("toast")?.classList.remove("on");
    const fb = (t, c = "") => {
      const p = $(".fb", el);
      p.textContent = t;
      p.className = "fb " + c;
    };
    const d = Array.isArray(st.d) ? st.d : [], n2 = J ? 0 : d.length, bd = new BoardView($(".host", el), J ? defaultSetup("janggi") : defaultSetup("baduk", n2));
    bd.aimMode = false;
    const O = k === "omok";
    let grid = new Uint8Array(n2 * n2), left = 0;
    const goal = () => st.goal.startsWith("win") ? `win:${left}` : st.goal;
    let b, g2, aims = [], lastM = -1, tour = [], bad = [];
    const marks = [], rings = [], stars2 = [];
    d.forEach((row, y) => [...row].forEach((c, x) => {
      const p = y * n2 + x;
      if (c === "*") stars2.push(p);
      else if (/[1-9]/.test(c)) marks.push([p, +c]);
      else if (c === "x" || c === "o") rings.push(p);
    }));
    function setup() {
      clearTimeout(tm);
      busy2 = false;
      sel = -1;
      lastM = -1;
      bad = [];
      aims = [];
      left = +(st.goal?.startsWith("win:") ? st.goal[4] : 0);
      if (O) {
        grid = new Uint8Array(n2 * n2);
        d.forEach((row, y) => [...row].forEach((c, x) => {
          if (/[XOxo]/.test(c)) grid[y * n2 + x] = /[Xx]/.test(c) ? 1 : 2;
        }));
      }
      if (J) {
        g2 = parseJ(st.d);
        tour = st.goal?.startsWith("tour:") ? st.goal.slice(5).split(",").map((v) => +v[0] * 9 + +v[1]) : [];
      } else if (!O) {
        b = new Board(n2);
        d.forEach((row, y) => [...row].forEach((c, x) => {
          if (/[XOxo]/.test(c)) {
            b.turn = /[Xx]/.test(c) ? 1 : 2;
            b.play(b.pt(y * n2 + x));
          }
        }));
        b.turn = 1;
        b.ko = 0;
      }
      draw();
    }
    const cells = () => {
      if (J) return g2.b.slice();
      if (O) return grid.slice();
      const c = new Uint8Array(n2 * n2);
      for (let i = 0; i < n2 * n2; i++) c[i] = b.c[b.pt(i)];
      return c;
    };
    const pad = 15 - n2 >> 1, of = (p) => ((p / n2 | 0) + pad) * 15 + p % n2 + pad, un = (p) => ((p / 15 | 0) - pad) * n2 + p % 15 - pad;
    const omok = () => {
      const o = new Omok("exact");
      for (let p = 0; p < n2 * n2; p++) if (grid[p]) {
        o.turn = grid[p];
        o.put(of(p));
      }
      o.turn = 1;
      return o;
    };
    const five = () => !O || lastM < 0 ? null : omok().line(of(lastM))?.map(un) ?? null;
    const goods = () => {
      if (!st.win) return stars2;
      const o = omok();
      return [...grid.keys()].filter((p) => fourWins(o, of(p)).win);
    };
    function draw(mv) {
      const v = { cells: cells(), turn: 1, last: lastM, marks: solved && st.q ? [] : marks, rings: rings.filter((p) => cells()[p]), bad, line: five() };
      if (J) {
        v.last = lastM;
        if (sel >= 0) {
          v.sel = sel;
          v.dest = g2.legalMoves().filter((m) => from(m) === sel).map(to);
        }
        v.aims = tour.length ? tour : show && !solved ? [...new Set(g2.legalMoves().filter((m) => goalOK(g2, m, goal())).map(to))] : [];
        if (st.goal?.startsWith("cap") && !solved) v.aims = [...v.aims, +st.goal[4] * 9 + +st.goal[5]];
        const t = g2.turn;
        for (const c of [1, 2]) if (g2.king[c] && g2.inCheck(c)) v.check = g2.king[c];
        g2.turn = t;
      } else {
        v.aims = show && !solved ? goods() : aims;
        if (st.own) {
          const o = new Int8Array(n2 * n2), c = cells();
          for (let y = 0; y < n2; y++) for (let x = 0; x < n2; x++) if (!c[y * n2 + x]) {
            let z2 = x;
            while (z2 < n2 && !c[y * n2 + z2]) z2++;
            let w2 = x;
            while (w2 >= 0 && !c[y * n2 + w2]) w2--;
            o[y * n2 + x] = w2 < 0 ? c[y * n2 + z2] : c[y * n2 + w2];
          }
          v.owner = o;
        }
      }
      bd.show(v, mv);
    }
    function right() {
      solved = true;
      show = false;
      aims = [];
      play("unlock");
      fb(st.ok, "good");
      draw();
      void narrate(id + "-ok", st.ok);
      $("[data-a=nx]", el).classList.add("glow");
    }
    function wrong(p) {
      tries++;
      play("error");
      fb(st.no + (tries >= 2 ? " 정답 보기를 눌러도 좋습니다." : ""), "hm");
      if (tries <= 2) void narrate(id + "-no", st.no);
      if (p !== void 0) {
        bad = [p];
        draw();
        tm = window.setTimeout(() => {
          bad = [];
          if (alive) draw();
        }, 900);
      }
    }
    function stone(p, c = 1) {
      if (O) {
        grid[p] = c;
        lastM = p;
        play(c === 1 ? "stone" : "white");
        return draw({ m: p, gone: [] });
      }
      const pre = cells(), t = b.turn;
      b.play(b.pt(p));
      lastM = p;
      const post = cells(), gone = [];
      pre.forEach((c2, i) => {
        if (c2 && !post[i]) gone.push([i, c2]);
      });
      play(gone.length ? "capture" : t === 1 ? "stone" : "white");
      draw({ m: p, gone });
    }
    bd.onTap = (p) => {
      if (!st.q || busy2 || solved) return;
      if (st.win) {
        if (grid[p]) return;
        const r = fourWins(omok(), of(p));
        if (!r.win) return wrong(p);
        busy2 = true;
        show = false;
        stone(p);
        const end = !!five();
        tm = window.setTimeout(() => {
          if (!alive) return;
          busy2 = false;
          if (end) return right();
          stone(un(r.block), 2);
          fb("백이 막았습니다. 이어서 몰아 보세요.");
        }, end ? 380 : 620);
        return;
      }
      if (!J) {
        if (cells()[p]) return;
        if (!stars2.includes(p)) return wrong(p);
        busy2 = true;
        show = false;
        stone(p);
        const q = (st.seq ?? []).slice();
        let c2 = 2;
        const run = () => {
          if (!alive) return;
          const z2 = q.shift();
          if (!z2) {
            busy2 = false;
            return right();
          }
          stone(z2[1] * n2 + z2[0], c2);
          c2 = 3 - c2;
          tm = window.setTimeout(run, 720);
        };
        tm = window.setTimeout(run, q.length ? 800 : 380);
        return;
      }
      const c = g2.b[p];
      if (c && c >> 3 === 1) {
        sel = sel === p ? -1 : p;
        play("select");
        return draw();
      }
      if (sel < 0) return;
      const m = sel * 90 + p;
      if (!g2.legal(m)) {
        play("error");
        sel = -1;
        fb("그 기물은 그리로 갈 수 없습니다. 붉은 점이 갈 수 있는 곳입니다.", "hm");
        return draw();
      }
      const isT = tour.length > 0, ok = isT || goalOK(g2, m, goal());
      if (!ok) {
        sel = -1;
        wrong();
        return draw();
      }
      const gone = g2.b[p] ? [[p, g2.b[p]]] : [];
      g2.make(m);
      g2.turn = isT ? 1 : 2;
      lastM = m;
      sel = -1;
      tour = tour.filter((x) => x !== p);
      play(gone.length ? "capture" : "wood");
      show = false;
      draw({ m, gone });
      if (left && g2.legalMoves().length) {
        busy2 = true;
        play("check");
        left--;
        tm = window.setTimeout(() => {
          if (!alive) return;
          const r = stall(g2, left), x = g2.b[to(r)], lost2 = x ? [[to(r), x]] : [];
          g2.make(r);
          lastM = r;
          busy2 = false;
          play(x ? "capture" : "wood");
          draw({ m: r, gone: lost2 });
          fb("한이 응수했습니다. 장군을 이어 몰아 보세요.");
        }, 760);
        return;
      }
      if (!isT) g2.turn = 1;
      if (!isT || !tour.length) {
        busy2 = true;
        tm = window.setTimeout(() => {
          busy2 = false;
          if (alive) right();
        }, 420);
      } else fb(`좋습니다. 남은 곳은 ${tour.length}곳입니다.`);
    };
    function next() {
      if (!last) return lesson(k, li, si + 1);
      const first = got(k) <= li;
      if (first) {
        S2.learn = { ...{ baduk: 0, omok: 0, janggi: 0 }, ...S2.learn, [k]: li + 1 };
        S2.coins += 50;
        save();
        play("win");
      }
      const end = li === COURSE[k].length - 1;
      list(k);
      toast(end ? `${KN[k]} 강의를 모두 마쳤습니다. 이제 연습 대국을 해 보세요.` : `${li + 1}강을 마쳤습니다.${first ? " 엽전 50개를 받았습니다." : ""}`, 2600);
    }
    setup();
    tm = window.setTimeout(() => {
      if (alive) void narrate(id, st.t);
    }, 350);
  }

  // src/ui/city.ts
  var TW = 112;
  var atlas = null;
  var sheets = /* @__PURE__ */ new Map();
  var grass = null;
  var picture = (u) => new Promise((a, b) => {
    const i = new Image();
    i.onload = () => a(i);
    i.onerror = () => b(new Error(u));
    i.src = u;
  });
  async function art(r) {
    const again2 = async (f) => {
      for (let t = 0; ; t++) try {
        return await f();
      } catch (e) {
        if (t > 2) throw e;
        await new Promise((x) => setTimeout(x, 600 * (t + 1)));
      }
    };
    atlas ??= await again2(() => fetch("city/atlas.json").then((x) => {
      if (!x.ok) throw new Error("atlas");
      return x.json();
    }));
    grass ??= await again2(() => picture("city/grass.webp"));
    for (const k of ["c", r]) if (!sheets.has(k)) sheets.set(k, await again2(() => Promise.all(Array.from({ length: atlas.pages[k] }, (_, i) => picture(`city/${k}${i}.webp`)))));
  }
  var look = (id) => id === "palace" ? "palace" + ((S2.city?.lv ?? 1) > 5 ? 3 : (S2.city?.lv ?? 1) > 2 ? 2 : 1) : id;
  function part(id, r, realm) {
    const q = look(id), n2 = atlas?.n[q], l = n2 ?? atlas?.c[q], im = sheets.get(n2 ? realm : "c");
    if (!l || !im) return null;
    const c = l[r];
    return { im: im[c[0]], c };
  }
  function icons(root, realm) {
    for (const cv of $$("canvas[data-i]", root)) {
      const p = part(cv.dataset.i, 0, realm);
      if (!p) continue;
      const d = Math.min(2, devicePixelRatio || 1), W = cv.width = Math.round((cv.clientWidth || 84) * d), H = cv.height = Math.round((cv.clientHeight || 72) * d);
      const [, x, y, w2, h] = p.c, k = Math.min(W / w2, H / h, 1.25 * d * 0.8);
      cv.getContext("2d").drawImage(p.im, x, y, w2, h, (W - w2 * k) / 2, (H - h * k) / 2, w2 * k, h * k);
    }
  }
  var home = () => S2.city?.realm ?? "shu";
  var num = (n2) => n2.toLocaleString();
  var hash = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  nav.city = () => {
    hush();
    music(false);
    S2.city ? void enter() : found();
  };
  function found() {
    let r = "shu";
    const body = () => `<main><p class="note">내 도성을 세웁니다. 대국에서 이겨 번 엽전으로 건물을 사고, 마음대로 꾸미며 키워 보세요.</p><h3>나라</h3><div class="seg">${["wei", "shu", "wu"].map((k) => `<button data-a="r:${k}" aria-pressed="${k === r}"><b>${REALMS[k].name}</b><small>${{ wei: "푸른 기와", shu: "초록 기와", wu: "붉은 기와" }[k]}</small></button>`).join("")}</div><h3>도성 이름</h3><input id="cn" class="inp" maxlength="8" value="${esc(name)}" autocomplete="off" aria-label="도성 이름"><button class="big red" data-a="ok"><span>도성 세우기</span></button></main>`;
    let name = "풍운성";
    const draw = () => {
      const el = screen("page", head("도성", "나의 나라") + body(), { back: nav.title, r: (k) => {
        name = $("#cn").value;
        r = k;
        draw();
      }, ok: () => {
        S2.city = newCity($("#cn").value.trim() || "풍운성", r);
        save();
        play("unlock");
        void enter();
      } }, { back: nav.title });
      void el;
    };
    draw();
  }
  var cam = null;
  async function enter() {
    const c = S2.city, got2 = collect();
    let dead2 = false;
    const el = screen("city", `${head(`<span id="ct"></span>`, '<span id="cs"></span>')}<div class="view"><canvas aria-label="도성"></canvas><div class="load">도성을 펼치는 중</div><div class="pick" hidden></div></div><footer class="acts"></footer>`, acts(), { back: () => out(), leave: () => {
      dead2 = true;
      cancelAnimationFrame(raf);
      clearInterval(tick);
      ro.disconnect();
      if (view) cam = { x: view.x, y: view.y, z: view.z / dpr };
    } });
    const cv = $("canvas", el), x2 = cv.getContext("2d", { alpha: false }), pk = $(".pick", el), bar = $("footer", el);
    let raf = 0, dpr = 1, W = 1, H = 1, edit = false, sel = -1, dirty = true, cat2 = "make", wait2 = 0;
    let view = { x: 0, y: 0, z: 1 };
    const past = [];
    let lay = null;
    const out = () => {
      if (sel >= 0) return choose(-1);
      if (edit) {
        edit = false;
        foot();
        dirty = true;
        return;
      }
      nav.title();
    };
    function acts() {
      return { back: () => out(), edit: () => {
        edit = true;
        foot();
        dirty = true;
      }, done: () => {
        edit = false;
        choose(-1);
        foot();
        save();
      }, goods: () => shelf(), grow: () => growth(), set: () => naming(), undo, rot: () => turn(), size: () => fit(), more: () => more(), keep: () => store(false), sell: () => void store(true), x: () => choose(-1), zoom: (a) => {
        view.z *= a === "1" ? 1.25 : 0.8;
        clamp();
        dirty = true;
      } };
    }
    const title = () => {
      $("#ct", el).textContent = c.name;
      $("#cs", el).innerHTML = `${STEPS[c.lv - 1][0]} · 엽전 <b>${num(S2.coins)}</b> · 시간당 +${rate(c)}`;
    };
    const B = (a, t, d, dis = false, cls = "") => `<button data-a="${a}" class="${cls}" ${dis ? "disabled" : ""}><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${t}</button>`;
    function foot() {
      bar.innerHTML = edit ? B("undo", "되돌리기", "M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12", !past.length) + B("goods", "물품 놓기", "M12 5v14M5 12h14") + B("zoom:0", "멀리", "M5 12h14") + B("zoom:1", "가까이", "M12 5v14M5 12h14") + '<button data-a="done" class="put">마침</button>' : B("grow", "성장", "M4 20h16M6 20v-6m4 6V9m4 11v-8m4 8V4") + B("goods", "물품", "M4 8h16v12H4zM4 8l3-4h10l3 4M10 12h4") + B("set", "이름·나라", "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3") + '<button data-a="edit" class="put">꾸미기</button>';
      el.classList.toggle("ed", edit);
    }
    function card() {
      if (sel < 0) {
        pk.hidden = true;
        return;
      }
      const p = c.put[sel], g2 = good(p[0]), pal = g2.id === "palace";
      pk.hidden = false;
      const info = [g2.inc ? `시간당 엽전 ${g2.inc}` : pal ? `시간당 엽전 ${palaceInc(c)}` : "", g2.pros ? `번영 ${g2.pros}` : ""].filter(Boolean).join(" · ");
      pk.innerHTML = `<p><b>${g2.name}</b><small>${edit ? "끌어서 옮길 수 있습니다" : g2.note}${info ? ` · ${info}` : ""}</small></p>${edit ? `<div class="tools">${B("rot", "돌리기", "M19 12a7 7 0 1 1-2.500-5.400M19 3v4h-4")}${B("size", ["작게", "보통", "크게"][p[4]], "M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7", !g2.fit)}${B("more", "하나 더", "M12 5v14M5 12h14", pal)}${B("keep", "넣어 두기", "M12 4v11m-4-4 4 4 4-4M4 20h16", pal)}${B("sell", "되팔기", "M12 4a8 8 0 1 0 .01 0M9.500 9.500h5v5h-5z", pal)}</div>` : ""}`;
    }
    function choose(i) {
      sel = i;
      card();
      dirty = true;
    }
    const mark = (back3 = 0) => {
      past.push({ put: c.put.map((p) => p.slice()), bag: { ...c.bag }, back: back3 });
      if (past.length > 30) past.shift();
    };
    function changed() {
      title();
      foot();
      card();
      order();
      dirty = true;
      clearTimeout(wait2);
      wait2 = window.setTimeout(save, 300);
    }
    function undo() {
      const q = past.pop();
      if (!q) return;
      if (S2.coins + q.back < 0) {
        toast("이미 쓴 엽전이라 되돌릴 수 없습니다.");
        foot();
        return;
      }
      collect();
      S2.coins += q.back;
      c.put = q.put;
      c.bag = q.bag;
      sel = -1;
      changed();
    }
    function turn() {
      const p = c.put[sel], r = (p[3] + 1) % 4;
      let a = p[1], b = p[2];
      const [w2, d] = dim(p[0], p[3]);
      if (w2 !== d) {
        a += w2 - d >> 1;
        b += d - w2 >> 1;
      }
      const tries = [[a, b], [p[1], p[2]]];
      for (let q = -2; q <= 2; q++) for (let z2 = -2; z2 <= 2; z2++) tries.push([a + q, b + z2]);
      const o = tries.find(([q, z2]) => free(c, p[0], q, z2, r, sel));
      if (!o) {
        play("error");
        return toast("돌릴 자리가 모자랍니다. 넓은 곳으로 옮겨 보세요.");
      }
      mark();
      p[1] = o[0];
      p[2] = o[1];
      p[3] = r;
      play("wood");
      changed();
    }
    function fit() {
      mark();
      c.put[sel][4] = (c.put[sel][4] + 1) % 3;
      changed();
    }
    async function store(sell) {
      const p = c.put[sel], g2 = good(p[0]), v = g2.cost >> 1;
      if (sell && !await ask2(`${g2.name} 되팔기`, `산값의 절반인 엽전 ${num(v)}개를 돌려받습니다.`, "되팔기", "취소")) return;
      collect();
      mark(sell ? -v : 0);
      c.put.splice(c.put.indexOf(p), 1);
      if (sell) S2.coins += v;
      else c.bag[g2.id] = (c.bag[g2.id] ?? 0) + 1;
      sel = -1;
      play(sell ? "capture" : "wood");
      changed();
      if (!sell) toast(`${g2.name}: 아이템 칸에 넣어 두었습니다.`, 1500);
    }
    let way = [1, 0];
    function more() {
      const p = c.put[sel], [w2, d] = dim(p[0], p[3]);
      const t = [way, [way[1], way[0]], [-way[1], -way[0]], [-way[0], -way[1]]].map(([a, b]) => [p[1] + a * w2, p[2] + b * d, a, b]).find((q) => free(c, p[0], q[0], q[1], p[3]));
      if (t) way = [t[2], t[3]];
      void lay1(p[0], p[3], p[4], t ? [t[0], t[1]] : void 0);
    }
    async function lay1(id, r = 0, k = 1, at2) {
      const g2 = good(id), has = (c.bag[id] ?? 0) > 0;
      if (c.lv < g2.lv) {
        play("error");
        return toast(`${STEPS[g2.lv - 1][0]}이 되면 살 수 있습니다.`);
      }
      if (c.put.length >= LIMIT) return toast("놓을 수 있는 물품이 가득 찼습니다.");
      const o = at2 ?? spot(c, id, r, Math.round(mid()[0]), Math.round(mid()[1]));
      if (!o) {
        play("error");
        return toast("빈 자리가 없습니다. 물품을 옮기거나 도성을 넓혀 보세요.");
      }
      if (!has) {
        if (g2.max && count(c, id) >= g2.max) {
          play("error");
          return toast(`${g2.name}: ${g2.max}개까지 둘 수 있습니다.`);
        }
        if (S2.coins < g2.cost) {
          play("error");
          return toast(`엽전이 ${num(g2.cost - S2.coins)}개 모자랍니다.`);
        }
        if (g2.cost >= 500 && !await ask2(`${g2.name} 구입`, `엽전 ${num(g2.cost)}개를 씁니다.`, "구입", "취소")) return;
      }
      collect();
      mark(has ? 0 : g2.cost);
      if (has) {
        if (!--c.bag[id]) delete c.bag[id];
      } else S2.coins -= g2.cost;
      c.put.push([id, o[0], o[1], r, k]);
      lay?.close();
      lay = null;
      edit = true;
      sel = c.put.length - 1;
      play(has ? "wood" : "unlock");
      changed();
      seen(o[0], o[1]);
    }
    function shelf() {
      const list2 = () => GOODS.filter((g2) => g2.cat === cat2);
      const html = () => `<nav class="tabs">${CATS.map(([k, t]) => `<button data-a="cat:${k}" aria-pressed="${k === cat2}">${t}</button>`).join("")}</nav><div class="shelf">${list2().map((g2) => goodCard(g2, c)).join("")}</div>`;
      lay = sheet(html(), { cat: (k) => {
        cat2 = k;
        re();
      }, it: (id) => void lay1(id) }, { cls: "low drawer" });
      const re = () => {
        const b = $(".box", lay.el);
        b.innerHTML = html();
        icons(b, c.realm);
      };
      icons(lay.el, c.realm);
    }
    function growth() {
      const n2 = STEPS[c.lv], p = pros(c);
      const q = sheet(`<h2>${STEPS[c.lv - 1][0]}</h2><dl><dt>번영</dt><dd>${num(p)}</dd><dt>수입</dt><dd>시간당 엽전 ${rate(c)}개 (자리를 비워도 ${HOURS}시간치까지 쌓입니다)</dd><dt>땅</dt><dd>가로세로 ${STEPS[c.lv - 1][1]}칸</dd></dl>${n2 ? `<h3>다음 단계: ${n2[0]}</h3><span class="meter"><i style="width:${Math.min(100, p / n2[2] * 100)}%"></i></span><p>번영 ${num(Math.min(p, n2[2]))}/${num(n2[2])} · 필요한 엽전 ${num(n2[3])}개</p><p class="intro">땅이 가로세로 ${n2[1]}칸으로 넓어지고, 궁궐 수입과 새 물품이 늘어납니다${c.lv + 1 === 3 || c.lv + 1 === 6 ? ". 궁궐도 더 크고 높아집니다" : ""}.</p><button class="big red" data-a="up" ${p < n2[2] || S2.coins < n2[3] ? "disabled" : ""}><span>${n2[0]}${n2[0] === "고을" ? "로" : "으로"} 키우기</span></button>${p < n2[2] ? '<p class="goal">건물과 나무, 장식을 놓으면 번영이 오릅니다.</p>' : S2.coins < n2[3] ? '<p class="goal">대국에서 이겨 엽전을 모아 보세요.</p>' : ""}` : '<p class="intro">가장 큰 도성이 되었습니다. 이제 마음껏 꾸며 보세요.</p>'}<button class="sm" data-a="close">닫기</button>`, {
        up: () => {
          const m = STEPS[c.lv];
          if (!m || pros(c) < m[2] || S2.coins < m[3]) return;
          collect();
          S2.coins -= m[3];
          c.lv++;
          past.length = 0;
          save();
          q.close();
          play("win");
          wild();
          changed();
          clamp();
          toast(`${c.name}: ${m[0]}이 되었습니다.`, 3e3);
        }
      });
    }
    function naming() {
      let r = c.realm;
      const q = sheet(`<h2>도성 이름과 나라</h2><input id="cn" class="inp" maxlength="8" value="${esc(c.name)}" autocomplete="off" aria-label="도성 이름"><div class="seg">${["wei", "shu", "wu"].map((k) => `<button data-a="r:${k}" aria-pressed="${k === r}">${REALMS[k].name}</button>`).join("")}</div><p class="goal">나라를 바꾸면 지붕과 깃발 빛깔이 바뀝니다.</p><div class="row"><button class="sm" data-a="close">취소</button><button class="sm red" data-a="ok">저장</button></div>`, {
        r: (k, b) => {
          r = k;
          $$(".seg button", q.el).forEach((z2) => z2.setAttribute("aria-pressed", String(z2 === b)));
        },
        ok: async () => {
          const v = $("#cn", q.el).value.trim();
          q.close();
          try {
            await art(r);
          } catch {
            return toast("그림을 받지 못했습니다. 연결을 확인해 주세요.");
          }
          if (v) c.name = v;
          c.realm = r;
          save();
          if (!dead2) changed();
        }
      });
    }
    const sx = (a, b) => (a - b) * TW / 2, sy = (a, b) => (a + b) * TW / 4;
    const cellAt = (px, py) => {
      const X = (px * dpr - W / 2) / view.z + view.x, Y = (py * dpr - H / 2) / view.z + view.y;
      return [X / TW + Y * 2 / TW, Y * 2 / TW - X / TW];
    };
    const mid = () => {
      const h = half(c), [a, b] = cellAt(W / 2 / dpr, H / 2 / dpr);
      return [Math.max(-h, Math.min(h - 1, a)), Math.max(-h, Math.min(h - 1, b))];
    };
    function clamp() {
      const h = half(c) * TW;
      view.z = Math.max(Math.min(W / (h * 2.5), H / (h * 1.5)), Math.min(1.5 * dpr, view.z));
      view.x = Math.max(-h, Math.min(h, view.x));
      view.y = Math.max(-h / 2 - 60, Math.min(h / 2, view.y));
    }
    function seen(a, b) {
      const X = (sx(a, b) - view.x) * view.z, Y = (sy(a, b) - view.y) * view.z;
      if (Math.abs(X) > W * 0.38 || Y > H * 0.2 || Y < -H * 0.36) {
        view.x = sx(a, b);
        view.y = sy(a, b) + H * 0.1 / view.z;
        clamp();
      }
    }
    let back2 = [], front = [], woods = [];
    function wild() {
      woods = [];
      const h = half(c), L = ["pine", "pine", "bamboo", "rock", "willow", "maple"];
      for (let a = -h - 7; a < h + 7; a++) for (let b = -h - 7; b < h + 7; b++) {
        if (a >= -h - 1 && a <= h && b >= -h - 1 && b <= h) continue;
        const q = hash(a, b);
        if (q < 0.24) woods.push({ id: L[(q * 250 | 0) % 6], r: (q * 97 | 0) % 4, k: 1 + (q * 53 | 0) % 2, x: a, y: b, w: 1, d: 1, i: -1 });
      }
    }
    function order() {
      const all = c.put.map((p, i) => {
        const [w2, d] = dim(p[0], p[3]);
        return { id: p[0], r: p[3], k: p[4], x: p[1], y: p[2], w: w2, d, i };
      });
      const flat = (o) => !!good(o.id).flat;
      back2 = all.filter(flat).sort((a, b) => a.x + a.y - b.x - b.y);
      const l = [...all.filter((o) => !flat(o)), ...woods].sort((a, b) => a.x + a.y + (a.w + a.d) / 2 - b.x - b.y - (b.w + b.d) / 2);
      const big = l.filter((o) => o.w + o.d > 2), done = /* @__PURE__ */ new Set(), res = [];
      const before = (a, b) => (a.x + a.w <= b.x || a.y + a.d <= b.y) && !(b.x + b.w <= a.x || b.y + b.d <= a.y);
      const put = (o) => {
        if (done.has(o)) return;
        done.add(o);
        for (const q of o.w + o.d > 2 ? l : big) if (q !== o && !done.has(q) && before(q, o)) put(q);
        res.push(o);
      };
      l.forEach(put);
      front = res;
    }
    const men = [];
    const DIR2 = [[0, 1], [-1, 0], [0, -1], [1, 0]];
    const open = (a, b) => {
      const h = half(c);
      return a >= -h && b >= -h && a < h && b < h && c.put.every((p) => {
        const [w2, d] = dim(p[0], p[3]);
        return !(a >= p[1] && a < p[1] + w2 && b >= p[2] && b < p[2] + d) || ["road", "dirt", "flower", "bridge"].includes(p[0]);
      });
    };
    const isRoad = (a, b) => c.put.some((p) => p[1] === a && p[2] === b && (p[0] === "road" || p[0] === "dirt" || p[0] === "bridge"));
    function people(dt) {
      const want2 = document.body.classList.contains("low") ? 0 : Math.min(16, 2 + (pros(c) / 18 | 0));
      while (men.length > want2) men.pop();
      if (men.length < want2) {
        const h = half(c);
        for (let t = 0; t < 12; t++) {
          const a = Math.floor(Math.random() * h * 2 - h), b = Math.floor(Math.random() * h * 2 - h);
          if (open(a, b)) {
            men.push({ id: "man" + men.length % 5, x: a, y: b, tx: a, ty: b, r: 0, t: 0 });
            break;
          }
        }
      }
      for (const m of men) {
        if (m.t > 0) {
          m.t -= dt;
          continue;
        }
        const dx = m.tx - m.x, dy = m.ty - m.y, L = Math.abs(dx) + Math.abs(dy), v = dt * 0.55;
        if (L > v) {
          m.x += Math.sign(dx) * Math.min(v, Math.abs(dx));
          m.y += Math.sign(dy) * Math.min(v, Math.abs(dy));
          continue;
        }
        m.x = m.tx;
        m.y = m.ty;
        if (Math.random() < 0.12) {
          m.t = 1 + Math.random() * 3;
          continue;
        }
        const o = DIR2.map((q2, r) => ({ r, a: m.x + q2[0], b: m.y + q2[1] })).filter((q2) => open(q2.a, q2.b));
        if (!o.length) {
          if (!open(m.x, m.y)) men.splice(men.indexOf(m), 1);
          m.t = 2;
          continue;
        }
        const rd = o.filter((q2) => isRoad(q2.a, q2.b)), ah = (rd.length ? rd : o).filter((q2) => q2.r === m.r), q = ah.length && Math.random() < 0.7 ? ah[0] : (rd.length && Math.random() < 0.85 ? rd : o)[Math.random() * (rd.length && Math.random() < 0.85 ? rd : o).length | 0] ?? o[0];
        m.r = q.r;
        m.tx = q.a;
        m.ty = q.b;
      }
    }
    const pops = [];
    let pat = null, drag = null;
    let only = null;
    const still = document.createElement("canvas"), sc = still.getContext("2d", { alpha: false });
    let fresh2 = false, was = [];
    const touch = (a, b, w2, h) => only.some((q) => a < q[0] + q[2] && b < q[1] + q[3] && a + w2 > q[0] && b + h > q[1]);
    function box(id, r, k, x, y, w2, d, lift = 0) {
      const p = part(id, r, c.realm);
      if (!p) return null;
      const q = [0.8, 1, 1.25][k] ?? 1, [, , , cw, ch, ax, ay] = p.c, z2 = view.z;
      return [(sx(x + w2 / 2, y + d / 2) - ax * q - view.x) * z2 + W / 2, (sy(x + w2 / 2, y + d / 2) - ay * q - lift - view.y) * z2 + H / 2, cw * q * z2, ch * q * z2];
    }
    function spr(id, r, k, x, y, w2, d, lift = 0) {
      const p = part(id, r, c.realm);
      if (!p) return;
      const q = [0.8, 1, 1.25][k] ?? 1, [, a, b, cw, ch, ax, ay] = p.c, X = sx(x + w2 / 2, y + d / 2) - ax * q, Y = sy(x + w2 / 2, y + d / 2) - ay * q - lift, z2 = view.z, px = (X - view.x) * z2 + W / 2, py = (Y - view.y) * z2 + H / 2;
      if (px > W || py > H || px + cw * q * z2 < 0 || py + ch * q * z2 < 0 || only && !touch(px, py, cw * q * z2, ch * q * z2)) return;
      x2.drawImage(p.im, a, b, cw, ch, px, py, cw * q * z2, ch * q * z2);
    }
    const quad = (x, y, w2, d) => {
      x2.beginPath();
      [[x, y], [x + w2, y], [x + w2, y + d], [x, y + d]].forEach(([a, b], i) => {
        const X = (sx(a, b) - view.x) * view.z + W / 2, Y = (sy(a, b) - view.y) * view.z + H / 2;
        i ? x2.lineTo(X, Y) : x2.moveTo(X, Y);
      });
      x2.closePath();
    };
    function ground() {
      const h = half(c), z2 = view.z;
      pat ??= x2.createPattern(grass, "repeat");
      pat.setTransform(new DOMMatrix([z2 * 0.8, 0, 0, z2 * 0.8, W / 2 - view.x * z2, H / 2 - view.y * z2]));
      x2.fillStyle = pat;
      x2.fillRect(0, 0, W, H);
      quad(-h, -h, h * 2, h * 2);
      x2.rect(0, 0, W, H);
      x2.fillStyle = "rgba(38,62,44,.34)";
      x2.fill("evenodd");
      quad(-h, -h, h * 2, h * 2);
      x2.strokeStyle = "#f0dca0";
      x2.lineWidth = Math.max(1.5, 3 * z2);
      x2.setLineDash([14 * z2, 8 * z2]);
      x2.stroke();
      x2.setLineDash([]);
      for (const o of back2) if (!(drag && o.i === drag.i)) spr(o.id, o.r, 1, o.x, o.y, o.w, o.d);
      if (edit) {
        x2.strokeStyle = "rgba(255,255,240,.34)";
        x2.lineWidth = 1;
        x2.beginPath();
        for (let i = -h; i <= h; i++) for (const [a, b, q, w2] of [[i, -h, i, h], [-h, i, h, i]]) {
          x2.moveTo((sx(a, b) - view.x) * z2 + W / 2, (sy(a, b) - view.y) * z2 + H / 2);
          x2.lineTo((sx(q, w2) - view.x) * z2 + W / 2, (sy(q, w2) - view.y) * z2 + H / 2);
        }
        x2.stroke();
      }
      if (sel >= 0 && c.put[sel]) {
        const p = c.put[sel], [w2, d] = dim(p[0], p[3]), a = drag?.i === sel ? drag.x : p[1], b = drag?.i === sel ? drag.y : p[2], ok = drag?.i !== sel || drag.ok;
        quad(a, b, w2, d);
        x2.fillStyle = ok ? "rgba(255,224,130,.45)" : "rgba(216,53,31,.5)";
        x2.fill();
        x2.strokeStyle = ok ? "#fff0b8" : "#ff7a5c";
        x2.lineWidth = 2 * dpr;
        x2.stroke();
      }
    }
    function paint(walk = true) {
      const z2 = view.z;
      if (!only) ground();
      const ms = (walk ? men : []).slice().sort((a, b) => a.x + a.y - b.x - b.y), slot = ms.map((m) => {
        let at2 = 0;
        for (let i = 0; i < front.length; i++) {
          const o = front[i];
          if (o.x + o.w <= m.x + 0.5 || o.y + o.d <= m.y + 0.5) {
            if (!(m.x + 0.5 <= o.x || m.y + 0.5 <= o.y)) at2 = i + 1;
          }
        }
        return at2;
      });
      const man = (i) => {
        const m = ms[i], go = m.t <= 0 && (m.tx !== m.x || m.ty !== m.y);
        spr(m.id, m.r, 1, m.x, m.y, 1, 1, go ? Math.abs(Math.sin(clock * 9 + i)) * 2.5 : 0);
      };
      for (let i = 0; i <= front.length; i++) {
        for (let j = 0; j < ms.length; j++) if (slot[j] === i) man(j);
        const o = front[i];
        if (o && !(drag && o.i === drag.i)) spr(o.id, o.r, o.k, o.x, o.y, o.w, o.d);
      }
      if (drag) {
        const p = c.put[drag.i], [w2, d] = dim(p[0], p[3]);
        x2.globalAlpha = 0.85;
        spr(p[0], p[3], p[4], drag.x, drag.y, w2, d, 8);
        x2.globalAlpha = 1;
      }
      if (!walk) return;
      x2.textAlign = "center";
      for (const q of pops) {
        x2.globalAlpha = Math.min(1, q.t);
        x2.font = `${15 * dpr}px Bold, serif`;
        const X = (q.x - view.x) * z2 + W / 2, Y = (q.y - view.y) * z2 + H / 2 - (2.2 - q.t) * 26 * dpr;
        x2.lineWidth = 4 * dpr;
        x2.strokeStyle = "#3a1d0b";
        x2.strokeText(q.s, X, Y);
        x2.fillStyle = "#ffe08a";
        x2.fillText(q.s, X, Y);
      }
      x2.globalAlpha = 1;
    }
    function patch() {
      if (!fresh2) {
        paint(false);
        still.width = W;
        still.height = H;
        sc.drawImage(cv, 0, 0);
        fresh2 = true;
        was = [[0, 0, W, H]];
      }
      const now2 = [];
      men.forEach((m) => {
        const q = box(m.id, m.r, 1, m.x, m.y, 1, 1, 3);
        if (q && q[0] < W && q[1] < H && q[0] + q[2] > 0 && q[1] + q[3] > 0) now2.push([Math.floor(q[0]) - 3, Math.floor(q[1]) - 3, Math.ceil(q[2]) + 7, Math.ceil(q[3]) + 7 + Math.ceil(5 * view.z)]);
      });
      for (const q of pops) {
        const X = (q.x - view.x) * view.z + W / 2, Y = (q.y - view.y) * view.z + H / 2 - (2.2 - q.t) * 26 * dpr;
        now2.push([Math.floor(X - 60 * dpr), Math.floor(Y - 20 * dpr), 120 * dpr | 0, 30 * dpr | 0]);
      }
      only = [...was, ...now2];
      if (only.length) {
        x2.save();
        x2.beginPath();
        for (const q of only) x2.rect(...q);
        x2.clip();
        x2.drawImage(still, 0, 0);
        paint();
        x2.restore();
      }
      only = null;
      was = now2;
    }
    let prev = 0, clock = 0;
    const loop = (t) => {
      if (dead2) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (t - prev) / 1e3);
      if (!dirty && dt < 0.03) return;
      prev = t;
      clock += dt;
      const calm = document.body.classList.contains("low");
      if (!drag) people(dt);
      for (const q of pops) q.t -= dt;
      while (pops[0]?.t <= 0) pops.shift();
      if (dirty || drag) {
        paint();
        fresh2 = false;
        if (run && dt < 0.1) {
          lag = lag * 0.85 + dt * 0.15;
          if (lag > 0.042 && cap > 1) {
            cap = cap > 1.5 ? 1.5 : 1;
            lag = 0.02;
            size();
          }
        }
        run = true;
        dirty = false;
      } else {
        run = false;
        if (men.length && !calm || pops.length || was.length || !fresh2) patch();
      }
    };
    let run = false, lag = 0.02, cap = 2;
    const shine = (n2) => {
      const l = c.put.filter((p2) => good(p2[0]).inc), p = l[Math.random() * l.length | 0] ?? c.put[0], [w2, d] = dim(p[0], p[3]);
      pops.push({ x: sx(p[1] + w2 / 2, p[2] + d / 2), y: sy(p[1] + w2 / 2, p[2] + d / 2) - 90, t: 2.2, s: `+${n2}` });
    };
    const tick = window.setInterval(() => {
      if (document.hidden) return;
      const n2 = collect();
      if (n2) {
        title();
        shine(n2);
      }
    }, 5e3);
    const size = () => {
      const r = cv.parentElement.getBoundingClientRect();
      const old = dpr;
      dpr = Math.min(document.body.classList.contains("low") ? 1.25 : cap, devicePixelRatio || 1);
      view.z *= dpr / old;
      W = cv.width = Math.max(1, Math.round(r.width * dpr));
      H = cv.height = Math.max(1, Math.round(r.height * dpr));
      clamp();
      dirty = true;
      fresh2 = false;
    };
    const ro = new ResizeObserver(size);
    const pt = /* @__PURE__ */ new Map();
    let moved = 0, pinch = 0, hold2 = null;
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const px1 = probe.getContext("2d", { willReadFrequently: true });
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    function hit(x, y) {
      const X = (x * dpr - W / 2) / view.z + view.x, Y = (y * dpr - H / 2) / view.z + view.y;
      const test = (o) => {
        const p = o.i >= 0 && part(o.id, o.r, c.realm);
        if (!p) return false;
        const q = good(o.id).flat ? 1 : [0.8, 1, 1.25][o.k] ?? 1, [, a2, b2, w2, h, ax, ay] = p.c, u = (X - sx(o.x + o.w / 2, o.y + o.d / 2)) / q + ax, v = (Y - sy(o.x + o.w / 2, o.y + o.d / 2)) / q + ay;
        if (u < 0 || v < 0 || u >= w2 || v >= h) return false;
        px1.clearRect(0, 0, 1, 1);
        px1.drawImage(p.im, a2 + u, b2 + v, 1, 1, 0, 0, 1, 1);
        return px1.getImageData(0, 0, 1, 1).data[3] > 150;
      };
      for (let i = front.length - 1; i >= 0; i--) if (test(front[i])) return front[i].i;
      for (let i = back2.length - 1; i >= 0; i--) if (test(back2[i])) return back2[i].i;
      const [a, b] = cellAt(x, y).map(Math.floor);
      return c.put.findIndex((p) => {
        const [w2, d] = dim(p[0], p[3]);
        return a >= p[1] && a < p[1] + w2 && b >= p[2] && b < p[2] + d;
      });
    }
    cv.onpointerdown = (e) => {
      if (!atlas) return;
      cv.setPointerCapture(e.pointerId);
      const p = at(e);
      pt.set(e.pointerId, p);
      moved = pt.size > 1 ? 99 : 0;
      pinch = 0;
      hold2 = p;
      if (pt.size === 1 && edit && sel >= 0 && hit(...p) === sel) {
        const q = c.put[sel], [a, b] = cellAt(...p);
        drag = { i: sel, ox: a - q[1], oy: b - q[2], x: q[1], y: q[2], ok: true };
      } else drag = null;
    };
    cv.onpointermove = (e) => {
      const o = pt.get(e.pointerId);
      if (!o) return;
      const p = at(e);
      moved += Math.abs(p[0] - o[0]) + Math.abs(p[1] - o[1]);
      pt.set(e.pointerId, p);
      if (pt.size === 2) {
        const [a, b] = [...pt.values()], L = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (pinch) {
          zoomAt(m, L / pinch);
          view.x -= (p[0] - o[0]) / 2 * dpr / view.z;
          view.y -= (p[1] - o[1]) / 2 * dpr / view.z;
          clamp();
        }
        pinch = L;
        drag = null;
        dirty = true;
        return;
      }
      if (moved < 7) return;
      if (drag) {
        const q = c.put[drag.i], [a, b] = cellAt(...p), nx = Math.round(a - drag.ox), ny = Math.round(b - drag.oy);
        if (nx !== drag.x || ny !== drag.y) {
          drag.x = nx;
          drag.y = ny;
          drag.ok = free(c, q[0], nx, ny, q[3], drag.i);
        }
      } else {
        view.x -= (p[0] - o[0]) * dpr / view.z;
        view.y -= (p[1] - o[1]) * dpr / view.z;
        clamp();
      }
      dirty = true;
    };
    cv.onpointerup = cv.onpointercancel = (e) => {
      if (!pt.delete(e.pointerId)) return;
      pinch = 0;
      const d = drag;
      drag = null;
      dirty = true;
      if (d && moved >= 7) {
        const q = c.put[d.i];
        if (d.x === q[1] && d.y === q[2]) return;
        if (!d.ok) {
          play("error");
          toast("그 자리에는 놓을 수 없습니다.", 1200);
          return;
        }
        mark();
        q[1] = d.x;
        q[2] = d.y;
        play("wood");
        changed();
        return;
      }
      if (e.type === "pointerup" && moved < 7 && hold2) {
        const i = hit(...hold2);
        play("select");
        choose(i === sel ? -1 : i);
      }
    };
    function zoomAt(m, f) {
      const a = cellAt(...m);
      view.z *= f;
      clamp();
      const b = cellAt(...m);
      view.x += sx(a[0] - b[0], a[1] - b[1]);
      view.y += sy(a[0] - b[0], a[1] - b[1]);
      clamp();
      dirty = true;
    }
    cv.onwheel = (e) => {
      e.preventDefault();
      const r = cv.getBoundingClientRect();
      zoomAt([e.clientX - r.left, e.clientY - r.top], e.deltaY < 0 ? 1.12 : 1 / 1.12);
    };
    title();
    foot();
    try {
      await art(c.realm);
    } catch {
      if (!dead2) {
        $(".load", el).textContent = "그림을 받지 못했습니다. 연결을 확인하고 다시 들어와 주세요.";
      }
      return;
    }
    if (dead2) return;
    $(".load", el).remove();
    size();
    view = cam ? { x: cam.x, y: cam.y, z: cam.z * dpr } : { x: 0, y: -20, z: Math.max(W / (half(c) * TW * 2.05), 0.42 * dpr) };
    clamp();
    wild();
    order();
    ro.observe(cv.parentElement);
    raf = requestAnimationFrame(loop);
    if (got2) {
      toast(`그동안 엽전 ${num(got2)}개가 들어왔습니다.`);
      shine(got2);
    }
    window.__city = { c, cell: (a, b) => [((sx(a, b) - view.x) * view.z + W / 2) / dpr, ((sy(a, b) - view.y) * view.z + H / 2) / dpr] };
  }
  function goodCard(g2, c, a = "it") {
    const has = c?.bag[g2.id] ?? 0, lock = (c?.lv ?? 1) < g2.lv, n2 = c ? count(c, g2.id) : 0, full = !has && g2.max && n2 >= g2.max;
    return `<button data-a="${a}:${g2.id}" class="${lock || full ? "lock" : ""}"><canvas data-i="${g2.id}"></canvas><b>${g2.name}</b><small>${[g2.inc ? `시간당 +${g2.inc}` : "", g2.pros ? `번영 ${g2.pros}` : ""].filter(Boolean).join(" · ") || g2.note}</small><em>${lock ? `${STEPS[g2.lv - 1][0]}부터` : has ? `보관 ${has}개` : full ? `${g2.max}개 모두 둠` : `엽전 ${num(g2.cost)}`}</em></button>`;
  }

  // src/ui/shop.ts
  var num2 = (n2) => n2.toLocaleString();
  var sub = () => `엽전 <b>${num2(S2.coins)}</b>`;
  var TABS = [...Object.entries(SHOP).map(([k, v]) => [k, v.name]), ["t", "디자인세트"], ["c", "도성"]];
  var tabs = (l, on2, a = "tab") => `<nav class="tabs roll">${l.map(([k, t]) => `<button data-a="${a}:${k}" aria-pressed="${k === on2}">${t}</button>`).join("")}</nav>`;
  var keepTab = (el) => $(".tabs [aria-pressed=true]", el)?.scrollIntoView({ inline: "center", block: "nearest" });
  function preview(pv, skin) {
    trial.on = skin;
    const d = document.createElement("div");
    d.className = "host";
    pv.append(d);
    const bd = new BoardView(d, defaultSetup("baduk", 9)), c = new Uint8Array(81);
    [[20, 1], [24, 2], [40, 1], [56, 2], [60, 1], [30, 2], [31, 1], [39, 2], [49, 2], [48, 1]].forEach(([p, v]) => {
      c[p] = v;
    });
    bd.show({ cells: c, last: 48, turn: 1 });
    return bd;
  }
  var all4 = (id) => ({ b: id, s: id, g: id, i: id });
  var using = (id) => ["b", "s", "g", "i"].every((k) => S2.equip[k] === id);
  async function buy(name, cost) {
    if (S2.coins < cost) {
      play("error");
      toast(`엽전이 ${num2(cost - S2.coins)}개 모자랍니다.`);
      return false;
    }
    if (cost && !await ask2(`${name} 구입`, `엽전 ${num2(cost)}개를 씁니다.`, "구입", "취소")) return false;
    S2.coins -= cost;
    play("unlock");
    return true;
  }
  var tab = "b";
  var pick2 = "ts1";
  var cat = "make";
  nav.shop = (t) => {
    if (t) tab = t;
    collect();
    let bd = null;
    const leave2 = () => {
      bd?.destroy();
      trial.on = null;
    };
    const acts = { back: nav.title, tab: (k) => {
      tab = k;
      nav.shop();
    } };
    if (tab === "t") {
      const x = setOf(pick2), own = S2.owned.includes(x.id), on2 = using(x.id);
      const grp = ["wei", "shu", "wu", "all"].map((r) => `<h3>${r === "all" ? "천하" : REALMS[r].name}</h3><div class="sets">${SETS.filter((z2) => z2.realm === r).map(swatch).join("")}</div>`).join("");
      const el2 = screen("page shop", `${head("상점", sub())}${tabs(TABS, tab)}<main><div class="pv ${x.id}"><div class="bgm"></div><span class="seal">${x.seal}</span></div><div class="buy"><div><b>${x.name}</b><small>${x.note} · 판, 돌과 기물, 배경, 인장</small></div><button class="sm red" data-a="get" ${on2 ? "disabled" : ""}>${on2 ? "사용 중" : own ? "사용하기" : `엽전 ${num2(x.cost)}`}</button></div>${grp}</main>`, {
        ...acts,
        see: (id) => {
          pick2 = id;
          const y = $("main", el2).scrollTop;
          nav.shop();
          $("main").scrollTop = Math.min(y, 0);
        },
        get: async () => {
          if (!S2.owned.includes(x.id)) {
            if (!await buy(x.name, x.cost)) return;
            S2.owned.push(x.id);
          }
          Object.assign(S2.equip, all4(x.id));
          save();
          nav.shop();
          toast(`${x.name}: 대국에 적용했습니다.`, 1600);
        }
      }, { back: nav.title, leave: leave2 });
      bd = preview($(".pv", el2), all4(x.id));
      keepTab(el2);
      return;
    }
    if (tab === "c") {
      const c = S2.city, el2 = screen("page shop", `${head("상점", sub())}${tabs(TABS, tab)}<main><p class="note">${c ? `산 물품은 아이템 칸에 들어갑니다. 도성에서 놓고 꾸며 보세요.` : "도성을 먼저 세우면 물품을 살 수 있습니다."}</p><button class="sm" data-a="city">${c ? "내 도성으로 가기" : "도성 세우기"}</button><div class="seg six">${CATS.map(([k, t2]) => `<button data-a="cat:${k}" aria-pressed="${k === cat}">${t2}</button>`).join("")}</div><div class="shelf">${GOODS.filter((g2) => g2.cat === cat).map((g2) => goodCard(g2, c)).join("")}</div></main>`, {
        ...acts,
        city: nav.city,
        cat: (k) => {
          cat = k;
          const y = $("main", el2).scrollTop;
          nav.shop();
          $("main").scrollTop = y;
        },
        it: async (id) => {
          const g2 = good(id);
          if (!c) return nav.city();
          if (c.lv < g2.lv) {
            play("error");
            return toast(`도성이 ${STEPS[g2.lv - 1][0]}이 되면 살 수 있습니다.`);
          }
          if (g2.max && count(c, id) >= g2.max) {
            play("error");
            return toast(`${g2.name}: ${g2.max}개까지 가질 수 있습니다.`);
          }
          const y = $("main", el2).scrollTop;
          if (!await buy(g2.name, g2.cost)) return;
          c.bag[id] = (c.bag[id] ?? 0) + 1;
          save();
          nav.shop();
          $("main").scrollTop = y;
          toast(`${g2.name}: 아이템 칸에 넣었습니다.`, 1500);
        }
      }, { back: nav.title, leave: leave2 });
      keepTab(el2);
      void art(home()).then(() => el2.isConnected && icons(el2, home())).catch(() => toast("그림을 받지 못했습니다. 연결을 확인해 주세요."));
      return;
    }
    const el = screen("page shop", `${head("상점", sub())}${tabs(TABS, tab)}<main><div class="pv"></div><div class="goods">${SHOP[tab].items.map((x) => {
      const own = S2.owned.includes(x.id) || x.stars && starSum() >= x.stars, on2 = S2.equip[tab] === x.id;
      return `<button data-a="it:${x.id}" aria-pressed="${on2}"><b>${x.name}</b><small>${x.note}</small><em>${on2 ? "사용 중" : own ? "사용하기" : x.stars ? `별 ${starSum()}/${x.stars}` : `엽전 ${num2(x.cost)}`}</em></button>`;
    }).join("")}</div></main>`, {
      ...acts,
      it: async (id) => {
        const x = SHOP[tab].items.find((z2) => z2.id === id);
        if (x.stars) {
          if (starSum() < x.stars) {
            play("error");
            return toast(`별 ${x.stars}개를 모으면 열립니다.`);
          }
        } else if (!S2.owned.includes(id)) {
          if (!await buy(x.name, x.cost)) return;
          S2.owned.push(id);
        }
        S2.equip[tab] = id;
        save();
        nav.shop();
      }
    }, { back: nav.title, leave: leave2 });
    const pv = $(".pv", el);
    if (tab === "b" || tab === "s") bd = preview(pv, null);
    else if (tab === "g") pv.innerHTML = `<div class="scene ${S2.equip.g}"><div class="bgm"></div></div>`;
    else pv.innerHTML = `<span class="seal xxl">${sealOf(S2.equip.i)}</span>`;
    keepTab(el);
  };
  var swatch = (z2) => `<button data-a="see:${z2.id}" aria-pressed="${z2.id === pick2}"><span class="sw" style="--l:${z2.wood[0]};--d:${z2.wood[1]};--k:${z2.wood[2]}"><i style="background:radial-gradient(circle at 34% 28%,${z2.stone[0]},${z2.stone[1]} 70%);--r:${z2.ring}"></i><i style="background:radial-gradient(circle at 34% 28%,${z2.stone[2]},${z2.stone[3]});--r:${z2.ring}"></i><b class="seal">${z2.seal}</b></span><b>${z2.name}</b><em>${using(z2.id) ? "사용 중" : S2.owned.includes(z2.id) ? "보유" : `엽전 ${num2(z2.cost)}`}</em></button>`;
  var part2 = "city";
  nav.items = () => {
    collect();
    const c = S2.city;
    const acts = { back: nav.title, tab: (k) => {
      part2 = k;
      nav.items();
    }, shop: (t) => nav.shop(t) }, L = [["city", "도성 물품"], ["skin", "대국 꾸미기"]];
    if (part2 === "city") {
      const l = c ? GOODS.filter((g2) => count(c, g2.id)) : [];
      const bag = l.filter((g2) => c.bag[g2.id]), put = l.filter((g2) => count(c, g2.id) > (c.bag[g2.id] ?? 0));
      const row = (g2, n2, t) => `<button data-a="it:${g2.id}"><canvas data-i="${g2.id}"></canvas><b>${g2.name}</b><small>${[g2.inc ? `시간당 +${g2.inc}` : "", g2.pros ? `번영 ${g2.pros}` : ""].filter(Boolean).join(" · ") || g2.note}</small><em>${t} ${n2}개</em></button>`;
      const el = screen("page shop", `${head("아이템", sub())}${tabs(L, part2)}<main>${!c ? '<p class="note">아직 도성이 없습니다. 도성을 세우면 첫 물품을 드립니다.</p>' : `<p class="note">${c.name}에서 시간당 엽전 ${rate(c)}개가 저절로 들어옵니다.</p><h3>보관 중</h3>${bag.length ? `<div class="shelf">${bag.map((g2) => row(g2, c.bag[g2.id], "보관")).join("")}</div>` : '<p class="note">보관 중인 물품이 없습니다. 상점에서 사거나 도성에서 넣어 둘 수 있습니다.</p>'}<h3>도성에 놓은 것</h3><div class="shelf">${put.map((g2) => row(g2, count(c, g2.id) - (c.bag[g2.id] ?? 0), "놓음")).join("")}</div>`}</main><footer class="go"><button class="sm" data-a="shop:c">물품 사기</button><button class="sm red" data-a="city">${c ? "도성에서 놓기" : "도성 세우기"}</button></footer>`, { ...acts, city: nav.city, it: (id) => toast(`${good(id).name}: ${good(id).note}`, 1800) }, { back: nav.title });
      void art(home()).then(() => el.isConnected && icons(el, home())).catch(() => {
      });
      return;
    }
    const names = { b: "판", s: "돌·기물", g: "배경", i: "인장" };
    const own = SETS.filter((z2) => S2.owned.includes(z2.id));
    screen("page shop", `${head("아이템", sub())}${tabs(L, part2)}<main>${own.length ? `<h3>디자인세트</h3><div class="goods">${own.map((z2) => `<button data-a="set:${z2.id}" aria-pressed="${using(z2.id)}"><b>${z2.name}</b><small>${z2.note}</small><em>${using(z2.id) ? "사용 중" : "한 번에 적용"}</em></button>`).join("")}</div>` : ""}${Object.entries(SHOP).map(([k, v]) => `<h3>${names[k]}</h3><div class="chips">${[...v.items.filter((x) => S2.owned.includes(x.id) || x.stars && starSum() >= x.stars), ...own.map((z2) => ({ id: z2.id, name: k === "i" ? z2.seal : z2.name }))].map((x) => `<button data-a="use:${k}:${x.id}" aria-pressed="${S2.equip[k] === x.id}">${x.name}</button>`).join("")}</div>`).join("")}<p class="note">디자인세트의 판, 돌, 배경, 인장은 따로따로 섞어 쓸 수 있습니다.</p></main><footer class="go"><button class="sm" data-a="shop:t">상점으로</button></footer>`, { ...acts, set: (id) => {
      Object.assign(S2.equip, all4(id));
      save();
      nav.items();
    }, use: (a) => {
      const [k, id] = a.split(":");
      S2.equip[k] = id;
      save();
      const y = $("main").scrollTop;
      nav.items();
      $("main").scrollTop = y;
    } }, { back: nav.title });
  };

  // src/ui/main.ts
  var FILES = [["img/title.webp", 394], ["img/mode.webp", 317], ["img/map.webp", 576], ["img/learn.webp", 60], ["img/btn-teal.webp", 15], ["img/btn-red.webp", 19], ["font/title.woff2", 104], ["font/body.woff2", 84], ["font/bold.woff2", 72], ["font/han.woff2", 48], ["worker.js", 60], ...SOUNDS.map((n2) => [`audio/${n2}.mp3`, n2 === "theme" ? 229 : 13])];
  async function fetchAll() {
    const tot = FILES.reduce((a, f) => a + f[1], 0);
    let got2 = 0;
    const bar = $("#ld i"), txt = $("#ld small");
    const q = FILES.slice();
    const urls = {};
    const one = async () => {
      for (let f = q.shift(); f; f = q.shift()) {
        const [n2, kb] = f;
        for (let t = 0; ; t++) {
          try {
            const r = await fetch(n2);
            if (!r.ok) throw new Error(n2 + " " + r.status);
            if (n2.startsWith("audio/")) keep(n2.slice(6, -4), await r.arrayBuffer());
            else if (n2 === "worker.js") initBrain(await r.text());
            else {
              const b = await r.blob();
              urls[n2] = URL.createObjectURL(b);
            }
            break;
          } catch (e) {
            if (t < 2) {
              await new Promise((x) => setTimeout(x, 500 * (t + 1)));
              continue;
            }
            if (!n2.startsWith("audio/")) console.warn(e);
            break;
          }
        }
        got2 += kb;
        if (bar) bar.style.width = got2 / tot * 100 + "%";
        if (txt) txt.textContent = `자료를 받는 중 ${Math.round(got2 / tot * 100)}%`;
      }
    };
    await Promise.all([one(), one(), one(), one()]);
    await Promise.all([["Title", "title"], ["Body", "body"], ["Bold", "bold"], ["Han", "han"]].map(async ([f, n2]) => {
      const u = urls[`font/${n2}.woff2`];
      if (!u) return;
      try {
        document.fonts.add(await new FontFace(f, `url(${u})`).load());
      } catch {
      }
    }));
    await Promise.all(["title", "mode", "map", "learn", "btn-teal", "btn-red"].map(async (n2) => {
      const u = urls[`img/${n2}.webp`] ?? `img/${n2}.webp`;
      document.documentElement.style.setProperty(`--img-${n2}`, `url("${u}")`);
      const im = new Image();
      im.src = u;
      hold.push(im);
      try {
        await im.decode();
      } catch {
      }
    }));
  }
  var hold = [];
  async function cloud() {
    const C = window.claude;
    if (!C?.use) return;
    const pristine = S2.rev === 0;
    C.use("downloads").then((d) => d && setSaver({ dl: (filename, data) => d.save({ filename, data }) })).catch(() => {
    });
    try {
      const [db2, user] = await Promise.all([C.use("db"), C.use("user")]);
      if (!db2 || !user) return;
      const id = await user.id();
      if (!id) return;
      const ref = db2.doc(`data/users/${id}/main`);
      const sn = await ref.get();
      if (sn.metadata?.fromCache && !sn.exists) return;
      let last = 0;
      if (sn.exists) {
        const d = sn.data();
        last = d.rev ?? 0;
        const x = upgrade(JSON.parse(d.json));
        if (valid(x) && x.at > S2.at) {
          if (pristine && S2.rev === 0) {
            replace(x);
            nav.title();
            toast("계정에 보관된 여정을 불러왔습니다.");
          } else if (await ask2("다른 기기의 저장본이 있습니다", "더 최근에 둔 여정이 계정에 보관되어 있습니다. 불러오면 이 기기의 진행은 그 내용으로 바뀝니다.", "불러오기", "이 기기 유지")) {
            replace(x);
            nav.title();
          }
        }
      }
      let t = 0, busy2 = false;
      const push = async () => {
        t = 0;
        if (busy2) {
          t = window.setTimeout(push, 4e3);
          return;
        }
        busy2 = true;
        try {
          let recs = S2.recs;
          let json = JSON.stringify(S2);
          while (json.length > 6e5 && recs.length > 5) {
            recs = recs.slice(0, recs.length >> 1);
            json = JSON.stringify({ ...S2, recs });
          }
          await ref.set({ json, rev: ++last, at: Date.now() });
        } catch (e) {
          console.warn(e);
        }
        busy2 = false;
      };
      const queue = () => {
        if (!t) t = window.setTimeout(push, 8e3);
      };
      onSave(queue);
      if (S2.rev > 0) queue();
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && t) {
          clearTimeout(t);
          void push();
        }
      });
      setSaver({ cloud: "계정에도 보관되어 다른 기기에서 이어 둘 수 있습니다." });
    } catch (e) {
      console.warn(e);
    }
  }
  async function boot() {
    onWarn((m) => toast(m, 4200));
    const [note] = await Promise.all([load(), fetchAll()]);
    document.body.classList.toggle("low", S2.cfg.fx === "low");
    volume();
    $("#ld")?.remove();
    nav.title();
    if (note) toast(note, 5e3);
    void cloud();
    void (async () => {
      for (const r of ["wei", "shu", "wu", "lb", "lo", "lj", "mb", "mo", "mj"]) await pack(r);
    })();
    if (!window.claude) watch();
  }
  window.addEventListener("error", (e) => {
    if (e.message?.includes("ResizeObserver")) return;
    toast("문제가 생겼습니다. 대국은 저장되어 있으니 첫 화면에서 이어 두세요.", 4e3);
  });
  void boot();
})();
