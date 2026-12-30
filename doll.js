// 코드로 그리는 2D 인물. 발끝이 (0,0)이고 위로 갈수록 음수다.
// 몸과 머리를 둥근 통으로 보고 이목구비를 각도로 배치해서, 그림을 갈아 끼우지 않고도 고개가 부드럽게 돌아간다.
const LINE = '#4b3437', D = Math.PI / 180, sin = Math.sin, cos = Math.cos, abs = Math.abs;
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => Math.atan2(sin(a), cos(a));

// hair: 모양, 색 / top: 옷 / low: 바지나 치마
const LOOK = {
  f1: { n: '단발', skin: '#ffe0cc', hair: '#5b3b34', style: 'bob', bang: 'full', top: '#ff9fb0', kind: 'hood', trim: '#fff3f0', low: '#6c7fb5', shoe: '#fff6ee' },
  f2: { n: '긴 머리', skin: '#ffe4d2', hair: '#a86a45', style: 'long', bang: 'side', top: '#fff1d6', kind: 'stripe', trim: '#7fb9a4', low: '#7fb9a4', skirt: 1, shoe: '#8a5a4a' },
  f3: { n: '똥머리', skin: '#f7cfb2', hair: '#34292f', style: 'bun', bang: 'see', top: '#b9a4ea', kind: 'heart', trim: '#fff', low: '#55507a', shoe: '#ffd36b' },
  f4: { n: '양갈래', skin: '#ffe0cc', hair: '#e58a4e', style: 'twin', bang: 'full', top: '#7cc6e8', kind: 'overall', trim: '#fff6e4', low: '#7cc6e8', skirt: 1, shoe: '#e2636b' },
  m1: { n: '까만 머리', skin: '#ffdcc4', hair: '#2e2a33', style: 'short', bang: 'swept', top: '#5fbf9b', kind: 'hood', trim: '#eafff5', low: '#4b4a5c', shoe: '#fff6ee' },
  m2: { n: '삐죽 머리', skin: '#f3c7a5', hair: '#41578f', style: 'spiky', bang: 'spike', top: '#ffc857', kind: 'zip', trim: '#fff', low: '#54678f', shoe: '#e2636b' },
  m3: { n: '곱슬 안경', skin: '#ffe0cc', hair: '#8a5a3c', style: 'curly', bang: 'curl', glasses: 1, top: '#e98a6a', kind: 'cardigan', trim: '#fff1dc', low: '#8b7a63', shoe: '#5b4038' },
  m4: { n: '비니', skin: '#e9b48e', hair: '#5a3a2c', style: 'beanie', bang: 'swept', hat: '#e2636b', top: '#f4f0e6', kind: 'stripe', trim: '#6c8fd0', low: '#3f5277', shoe: '#ffd36b' },
};
export const PEOPLE = Object.entries(LOOK).map(([k, v]) => [k, v.n]);

// 감정: [아이콘, 초, 이름, 입꼬리(-1~1), 눈 모양, 입 벌림]
export const EMOTES = {
  laugh: ['😄', 4.5, '웃기', 1, 'happy', .75], heart: ['❤️', 4, '하트', 1, 'happy', .2], wave: ['👋', 3, '인사하기', .9, 'open', .35], clap: ['👏', 4, '박수치기', 1, 'happy', .35],
  surprise: ['😮', 3, '놀라기', 0, 'wide', .7], shy: ['😊', 4.5, '부끄러워하기', .6, 'happy', 0], think: ['🤔', 6, '고민하기', -.2, 'up', 0], nod: ['👍', 2.6, '좋아요', .8, 'open', 0],
  sad: ['😢', 5, '슬퍼하기', -.9, 'sad', 0], angry: ['😠', 4.5, '화내기', -.7, 'angry', .15], dance: ['🎵', 9, '춤추기', .9, 'happy', .3], sleepy: ['😴', 7, '졸기', 0, 'shut', .1],
};
// 살짝 지나쳤다가 돌아오는 용수철
class Spring { constructor(v = 0, w = 13, z = .72) { this.v = v; this.d = 0; this.w = w; this.z = z; } to(t, dt) { for (let n = dt > .02 ? 2 : 1, h = dt / n; n--;) { this.d += (this.w * this.w * (t - this.v) - 2 * this.z * this.w * this.d) * h; this.v += this.d * h; } return this.v; } }

export class Doll {
  constructor(kind) {
    this.set(kind); this.t = Math.random() * 20; this.step = 0; this.yaw = 0; this.head = new Spring(0, 9, .85); this.pitch = new Spring(0, 11, .7); this.tilt = new Spring(0, 9, .65); this.hop = new Spring(0, 16, .5);
    this.L = [new Spring(25), new Spring(3), new Spring(34)]; this.R = [new Spring(-25), new Spring(3), new Spring(34)]; this.sway = new Spring(0, 8, .32); this.lean = new Spring(0, 9, .7);
    this.mouth = 0; this.smile = .35; this.blink = 0; this.blinkAt = 2; this.nodAt = 3; this.walk = 0; this.sit = 0; this.gest = 0; this.gestAt = 0; this.eyeX = 0; this.glanceAt = 3; this.glance = 0;
  }
  set(kind) { this.k = LOOK[kind] ? kind : 'f1'; this.o = LOOK[this.k]; }
  // s: speed(0~), run, sit(0~1), yaw(몸 방향), look(바라볼 방향 또는 null), talk(0~1), listen, emote, mood, sip, prop, sofa
  update(dt, s) {
    dt = Math.min(dt, .05); this.t += dt; const t = this.t, em = s.emote && EMOTES[s.emote] ? s.emote : null, face = em || s.mood, F = EMOTES[face];
    this.sit = s.sit; this.prop = s.prop; this.em = em;
    // 걸음: 이동한 거리만큼 발이 나간다
    this.walk += ((s.speed > .12 ? 1 : 0) - this.walk) * Math.min(1, dt * 11); this.step += s.speed * dt * (s.run ? 8 : 11);
    const w = this.walk, st = sin(this.step), k = 1 - Math.exp(-(w > .5 ? 13 : 7) * dt); const dy = wrap(s.yaw - this.yaw); this.yaw = wrap(this.yaw + dy * k); this.sway.to(clamp(-dy * 6 - s.speed * sin(this.yaw) * 5, -14, 14) + st * w * 3, dt);
    // 고개: 상대를 보고, 가끔 딴 데를 본다
    if ((this.glanceAt -= dt) < 0) { this.glance = this.glance || w > .3 ? 0 : (Math.random() - .5) * 1.1; this.glanceAt = this.glance ? .7 + Math.random() * .9 : 3 + Math.random() * 5; }
    let look = s.look != null ? wrap(s.look - this.yaw) : 0; if (abs(look) > 2.3) look = 0; look = clamp(look + (s.talk > .1 ? this.glance * .4 : this.glance * (s.look != null ? .5 : 1)), -1.25, 1.25); if (cos(this.yaw) > -.1) look = clamp(this.yaw + look, -1.42, 1.42) - this.yaw; // 얼굴이 늘 보이게
    this.eyeX += (clamp(look - this.head.v, -.6, .6) - this.eyeX) * Math.min(1, dt * 14);
    let pitch = 0, tilt = sin(t * .7) * .025, lean = 0, hop = 0;
    // 듣는 동안 고개를 끄덕인다
    if ((this.nodAt -= dt) < -.75) this.nodAt = s.listen ? 1.4 + Math.random() * 2.6 : 5 + Math.random() * 9; if (this.nodAt < 0 && s.listen && !em) pitch += 5 * sin(-this.nodAt / .75 * Math.PI * 2) ** 2;
    const talking = s.talk > .08; if (talking) { this.lastTalk = t; tilt += sin(t * 2.1) * .05; pitch += s.talk * 2.5 * sin(t * 5); lean += sin(t * 1.3) * 1.6; }
    // 손: 자세마다 목표점을 정하면 용수철이 따라간다 [옆, 앞, 높이]
    const br = sin(t * 1.9) * .8, lap = s.sit > .5; let L = lap ? [15, 17, 37 + br] : [25, 3, 33 + br], R = lap ? [-15, 17, 37 + br] : [-25, 3, 33 + br];
    if (w > .1) { const a = s.run ? 21 : 15; L = [mix(L[0], 23, w), mix(L[1], -st * a, w), mix(L[2], (s.run ? 46 : 36) + abs(st) * 4, w)]; R = [mix(R[0], -23, w), mix(R[1], st * a, w), mix(R[2], (s.run ? 46 : 36) + abs(st) * 4, w)]; lean += s.run ? 5 : 2; }
    else if (em) {
      const q = t * 9;
      if (em === 'laugh') { L = [13, 20, 50 + sin(q * 1.4) * 2]; R = [-9, 27, 76]; pitch = -3 + sin(q * 1.6) * 2.4; hop = abs(sin(q * .8)) * 2.5; tilt = sin(t * 3) * .08; }
      if (em === 'heart') { L = [8, 27, 66]; R = [-8, 27, 66]; tilt = .1 * sin(t * 3); hop = abs(sin(t * 4)) * 2; }
      if (em === 'wave') { L = lap ? L : [25, 3, 34]; R = [-37 + sin(q * 1.3) * 11, 9, 98]; tilt = -.1; hop = abs(sin(q * .5)) * 1.5; }
      if (em === 'clap') { const c = 5 + abs(sin(q * 1.1)) * 13; L = [c, 26, 62]; R = [-c, 26, 62]; hop = abs(sin(q * .55)) * 2; }
      if (em === 'surprise') { L = [33, 12, 84]; R = [-33, 12, 84]; hop = Math.max(0, 1 - (s.since || 0) * 3) * 13; pitch = -3; }
      if (em === 'shy') { L = [21, 25, 84]; R = [-21, 25, 84]; tilt = .13 * sin(t * 2.2); lean = 2.5 * sin(t * 2.2); pitch = 3; }
      if (em === 'think') { L = [4, 22, 52]; R = [-11, 29, 76 + sin(t * 2) * 1.2]; tilt = .13; pitch = -2; }
      if (em === 'nod') { L = lap ? L : [25, 3, 34]; R = [-24, 27, 72]; pitch = 6 * abs(sin(t * 4.2)); }
      if (em === 'sad') { L = [16, 28, 88 + sin(q) * 2]; R = [-16, 28, 88 - sin(q) * 2]; pitch = 6; tilt = .05 * sin(t * 1.5); lean = sin(q * .9) * .8; }
      if (em === 'angry') { L = [27, 12, 47 + sin(q * 2) * 2]; R = [-27, 12, 47 - sin(q * 2) * 2]; pitch = 2; lean = sin(q * 2.2) * .9; }
      if (em === 'dance') { const a = sin(t * 5.2); L = [31, 8, 66 + a * 26]; R = [-31, 8, 66 - a * 26]; lean = a * 6; tilt = a * .13; hop = abs(cos(t * 5.2)) * 6; }
      if (em === 'sleepy') { pitch = 7 + sin(t * 1.4) * 3.5; tilt = .14; }
    } else {
      if (talking || t - (this.lastTalk ?? -9) < .5) { // 말할 때 손짓을 바꿔 가며 한다
        if (t > this.gestAt) { this.gest = (this.gest + 1 + Math.random() * 3 | 0) % 5; this.gestAt = t + 1.1 + Math.random() * 1.3; } const b = sin(t * 4.6) * 4;
        [() => { R = [-29, 22, 66 + b]; }, () => { L = [27, 23, 62 + b]; R = [-27, 23, 62 + b]; }, () => { L = [29, 20, 68 - b]; }, () => { L = [9, 25, 56 + b * .5]; R = [-9, 25, 56 + b * .5]; }, () => { R = [-13, 28, 64 + b]; }][this.gest]();
      }
      if (s.prop) { const drink = s.sip && s.prop !== 'mallow', c = t % 3.4; R = s.prop === 'mallow' ? [-20, 27, 50 + sin(t * 1.2)] : drink && c < 1.5 ? [-7, 31, 79] : [-17, 26, 56 + br]; if (drink && c < 1.5) pitch = -4; }
      else if (!talking && t % 31 < 2.4 && s.look == null) { L = [43, 2, 104]; R = [-43, 2, 104]; pitch = -4; this.yawn = 1; } else this.yawn = 0; // 혼자 있으면 기지개
    }
    for (let i = 0; i < 3; i++) { this.L[i].to(L[i], dt); this.R[i].to(R[i], dt); }
    this.head.to(look, dt); this.pitch.to(pitch, dt); this.tilt.to(tilt, dt); this.lean.to(lean, dt); this.hop.to(hop, dt);
    // 표정
    if ((this.blinkAt -= dt) < -.14) this.blinkAt = Math.random() < .18 ? .12 : 1.8 + Math.random() * 3.4; this.blink = this.blinkAt < 0 ? 1 : 0;
    this.eyes = F ? F[4] : talking && s.talk > .75 ? 'happy' : 'open'; const open = Math.max(talking ? clamp(s.talk * (.55 + .45 * sin(t * 17) + .25 * sin(t * 29)), .04, 1) : 0, em ? F[5] * (em === 'laugh' ? .7 + .3 * sin(t * 13) : 1) : 0, this.yawn && this.yawn && t % 31 < 1.8 ? .9 : 0);
    this.mouth += (open - this.mouth) * Math.min(1, dt * 24); this.smile += ((F ? F[3] : .4) - this.smile) * Math.min(1, dt * 9); this.blush = (this.blush || 0) + ((['shy', 'heart', 'laugh'].includes(face) ? 1 : .45) - (this.blush || 0)) * Math.min(1, dt * 5);
  }
  draw(g, x, y, z = 1) {
    const o = this.o, view = a => { const s = Math.sign(a) || 1, m = abs(a); return s * (m < 90 * D ? m * .66 : 59.4 * D + (m - 90 * D) / (90 * D) * 120.6 * D); };
    const b = view(this.yaw), h = view(wrap(this.yaw + this.head.v)), w = this.walk * (1 - this.sit), st = sin(this.step), sit = this.sit * this.sit * (3 - 2 * this.sit), front = cos(b) > 0;
    const bob = w * abs(cos(this.step)) * 4.5 + Math.max(0, this.hop.v) + sin(this.sit * Math.PI) * 9, br = sin(this.t * 1.9), hip = mix(29, 37, sit) + bob, sq = 1 + br * .008 - w * abs(st) * .02;
    g.save(); g.translate(x, y); g.scale(z, z); g.lineJoin = g.lineCap = 'round';
    // 그림자
    g.fillStyle = 'rgba(60,35,40,.2)'; g.beginPath(); g.ellipse(0, 1, 31 - bob * .5, 10 - bob * .15, 0, 0, 7); g.fill();
    const P = (s, f, u) => { const Z = f * cos(b) - s * sin(b); return [s * cos(b) + f * sin(b), -u + Z * .34, Z]; };
    const line = (pts, wd, col) => { for (const [ww, c] of [[wd + 5.5, LINE], [wd, col]]) { g.strokeStyle = c; g.lineWidth = ww; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); pts.length === 3 ? g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]) : g.lineTo(pts[1][0], pts[1][1]); g.stroke(); } };
    const lean = this.lean.v * .012, up = u => u + hip - 29;
    const leg = s => {
      const ph = s > 0 ? st : -st, lift = w * Math.max(0, s > 0 ? cos(this.step) : -cos(this.step)) * 7, dang = sin(this.t * 1.7 + s) * 2.2 * sit, f = mix(ph * 15 * w, 19 + dang, sit), hp = P(s * 9.5, 0, hip - 2), kn = P(s * 10, mix(ph * 6 * w + 2, 21, sit), mix(16, hip - 5, sit)), ft = P(s * 10.5, f, mix(5 + lift + Math.max(0, this.hop.v - 3), 9, sit));
      const col = o.skirt ? o.skin : o.low; for (const [ww, c] of [[19, LINE], [13.5, col]]) { g.strokeStyle = c; g.lineWidth = ww; g.beginPath(); g.moveTo(hp[0], hp[1]); if (sit > .05) g.lineTo(kn[0], kn[1]); g.lineTo(ft[0], ft[1] - 2); g.stroke(); }
      const tx = sin(b) * 4.5; g.fillStyle = o.shoe; g.strokeStyle = LINE; g.lineWidth = 2.8; g.beginPath(); g.ellipse(ft[0] + tx, ft[1], 10.5 + abs(sin(b)) * 2, 7.2, 0, 0, 7); g.fill(); g.stroke();
    };
    const arm = (s, H) => { const S = P(s * 18.5, 0, up(58)), e = [H[0].v, H[1].v, up(H[2].v)], Q = P(...e), M = P((s * 18.5 + e[0]) / 2 + s * 9, e[1] * .35 - 2, (up(58) + e[2]) / 2 - 5); line([S, M, Q], 11.5, o.kind === 'overall' ? o.trim : o.top); g.fillStyle = o.skin; g.strokeStyle = LINE; g.lineWidth = 2.8; g.beginPath(); g.arc(Q[0], Q[1], 7, 0, 7); g.fill(); g.stroke(); return Q; };
    const armZ = (s, H) => H[1].v * cos(b) - H[0].v * sin(b), aL = armZ(1, this.L), aR = armZ(-1, this.R), over = H => H[2].v > 72 && H[1].v * cos(b) > -4;
    const headY = -up(100) + this.pitch.v * .5, hx = this.lean.v * 1.1 + sin(b) * 3;
    const hair = q => { g.save(); g.translate(hx, headY); g.rotate(this.tilt.v + lean); this.hairBack(g, h, q); g.restore(); };
    if (front) hair(0);
    // 뒤쪽 팔과 다리부터
    if (aL < 0 && !over(this.L)) arm(1, this.L); if (aR < 0 && !over(this.R)) arm(-1, this.R);
    const far = sin(b) >= 0 ? 1 : -1; leg(far); leg(-far);
    g.save(); g.translate(0, -hip); g.transform(1, 0, -lean, sq, 0, 0); this.torso(g, b, sit); g.restore();
    if (!front) hair(0);
    if (aL >= 0 && !over(this.L)) arm(1, this.L); let hand = null; if (aR >= 0 && !over(this.R)) hand = arm(-1, this.R);
    if (hand && this.prop) this.item(g, hand, b);
    g.save(); g.translate(hx, headY); g.rotate(this.tilt.v + lean); this.face(g, h); g.restore();
    if (over(this.L)) arm(1, this.L); if (over(this.R)) { hand = arm(-1, this.R); if (this.prop) this.item(g, hand, b); }
    if (this.em === 'heart') { const c = 1 + .12 * sin(this.t * 7), Q = P(0, 29, up(82)); heart(g, Q[0], Q[1], 13 * c, '#ff6b81'); }
    if (this.em === 'sad') { g.fillStyle = '#8fd0f5'; for (const s of [-1, 1]) { const q = (this.t * 1.1 + s * .25 + 1) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.arc(hx + s * 22, headY + 16 + q * 26, 3.6, 0, 7); g.fill(); } g.globalAlpha = 1; }
    if (this.em === 'angry') { g.strokeStyle = '#e2504f'; g.lineWidth = 3.2; g.save(); g.translate(hx + 30, headY - 34); g.scale(1 + .1 * sin(this.t * 10), 1 + .1 * sin(this.t * 10)); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(3, 9); g.quadraticCurveTo(3, 3, 9, 3); g.stroke(); } g.restore(); }
    g.restore();
  }
  // 앉아 있거나 서 있을 때는 한 장 그려 두고 두 번 쓴다. 사람이 많아도 가볍다
  paint(ctx, x, y, z, k, tick, busy) {
    if (busy || z !== 1) return this.draw(ctx, x, y, z); const w = 160, h = 200, q = Math.ceil(k * 8) / 8; this.no ??= (Doll.n = (Doll.n || 0) + 1); let c = this.pic;
    if (!c) { c = this.pic = document.createElement('canvas'); c.g = c.getContext('2d'); } if (c.q !== q) { c.width = w * q; c.height = h * q; c.q = q; c.at = -9; }
    if (tick - c.at > 2 || (tick + this.no) % 2 === 0) { c.g.setTransform(1, 0, 0, 1, 0, 0); c.g.clearRect(0, 0, c.width, c.height); c.g.setTransform(q, 0, 0, q, 0, 0); this.draw(c.g, w / 2, h - 18); c.at = tick; } ctx.drawImage(c, x - w / 2, y - h + 18, w, h);
  }
  torso(g, b, sit) { // 원점은 골반
    const o = this.o, n = 1 - abs(sin(b)) * .16, fx = sin(b) * 17, back = cos(b) < 0, w1 = 17.5 * n, w2 = 20.5 * n;
    const body = () => { g.beginPath(); g.moveTo(-w1, -35); g.quadraticCurveTo(0, -42, w1, -35); g.quadraticCurveTo(w2 + 3, -18, w2, 1); g.quadraticCurveTo(0, 8, -w2, 1); g.quadraticCurveTo(-w2 - 3, -18, -w1, -35); g.closePath(); };
    if (o.skirt) { const q = 6 * sit, sw = this.sway.v * .5; g.fillStyle = o.low; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.moveTo(-w2 + 1, -8); g.lineTo(w2 - 1, -8); g.quadraticCurveTo(w2 + 5, 6, w2 + 7 + sw + sin(b) * q * 1.6, 14); g.quadraticCurveTo(sw, 20 + cos(b) * q * .6, -w2 - 7 + sw + sin(b) * q, 14); g.quadraticCurveTo(-w2 - 5, 6, -w2 + 1, -8); g.fill(); g.stroke(); }
    if (o.kind === 'hood' && !back) { g.fillStyle = o.top; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.ellipse(-sin(b) * 6, -36, 20 * n, 9, 0, 0, 7); g.fill(); g.stroke(); }
    body(); g.fillStyle = o.kind === 'overall' ? o.trim : o.top; g.fill(); g.save(); g.clip();
    const T = o.trim; g.lineWidth = 3; g.strokeStyle = T;
    if (o.kind === 'stripe') { g.lineWidth = 5; for (const y of [-26, -14, -2]) { g.beginPath(); g.moveTo(-30, y); g.quadraticCurveTo(0, y + 5, 30, y); g.stroke(); } }
    if (o.kind === 'overall') { g.fillStyle = o.top; g.fillRect(-30, -12, 60, 30); if (!back) { g.fillRect(fx * .9 - 11, -26, 22, 20); g.strokeStyle = o.top; g.lineWidth = 5; g.beginPath(); g.moveTo(fx * .9 - 9, -24); g.lineTo(-14, -40); g.moveTo(fx * .9 + 9, -24); g.lineTo(14, -40); g.stroke(); g.fillStyle = '#ffd36b'; for (const s of [-8, 8]) { g.beginPath(); g.arc(fx * .9 + s, -22, 2.6, 0, 7); g.fill(); } } else { g.strokeStyle = o.top; g.lineWidth = 5; g.beginPath(); g.moveTo(-9, -10); g.lineTo(12, -40); g.moveTo(9, -10); g.lineTo(-12, -40); g.stroke(); } }
    if (!back) {
      if (o.kind === 'hood') { g.lineWidth = 2.6; g.beginPath(); g.moveTo(fx - 5, -36); g.lineTo(fx - 5.5, -23); g.moveTo(fx + 5, -36); g.lineTo(fx + 5.5, -23); g.stroke(); g.strokeStyle = 'rgba(75,52,55,.35)'; g.beginPath(); g.moveTo(fx - 11, 0); g.lineTo(fx - 8, -10); g.lineTo(fx + 8, -10); g.lineTo(fx + 11, 0); g.stroke(); }
      if (o.kind === 'zip') { g.lineWidth = 3.4; g.beginPath(); g.moveTo(fx, -40); g.lineTo(fx, 6); g.stroke(); g.fillStyle = T; g.fillRect(-30, -40, 60, 8); }
      if (o.kind === 'heart') heart(g, fx, -17, 7, T);
      if (o.kind === 'cardigan') { g.fillStyle = T; g.beginPath(); g.moveTo(fx - 9, -42); g.lineTo(fx + 9, -42); g.lineTo(fx + 3, 8); g.lineTo(fx - 3, 8); g.fill(); g.fillStyle = LINE; for (const y of [-14, -5]) { g.beginPath(); g.arc(fx + 7, y, 1.7, 0, 7); g.fill(); } }
    }
    g.restore(); body(); g.strokeStyle = LINE; g.lineWidth = 3; g.stroke();
  }
  hairBack(g, h) { // 머리 뒤로 내려오는 부분
    const o = this.o, sw = this.sway.v; g.fillStyle = o.hair; g.strokeStyle = LINE; g.lineWidth = 3;
    if (o.style === 'long') { g.beginPath(); g.moveTo(-43, -8); g.bezierCurveTo(-49, 20, -44 + sw * .6, 44, -33 + sw, 58); g.quadraticCurveTo(sw, 66, 33 + sw, 58); g.bezierCurveTo(44 + sw * .6, 44, 49, 20, 43, -8); g.closePath(); g.fill(); g.stroke(); }
    if (o.style === 'bob') { g.beginPath(); g.moveTo(-44, -6); g.bezierCurveTo(-52, 20, -46 + sw * .4, 36, -33 + sw * .4, 37); g.lineTo(33 + sw * .4, 37); g.bezierCurveTo(46 + sw * .4, 36, 52, 20, 44, -6); g.closePath(); g.fill(); g.stroke(); }
  }
  tail(g, h, s) { const a = h + s * 100 * D, x = 45 * sin(a), z = cos(a), sw = this.sway.v; const f = () => { g.save(); g.translate(x, 4); g.rotate(-s * cos(h) * .28 - sw * .03); g.fillStyle = this.o.hair; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.moveTo(-5, -4); g.bezierCurveTo(-19, 14, -15, 40, 0, 50); g.bezierCurveTo(15, 40, 19, 14, 5, -4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ffd36b'; g.beginPath(); g.arc(0, -2, 6.5, 0, 7); g.fill(); g.stroke(); g.restore(); }; return { z, f }; }
  face(g, h) { // 원점은 머리 중심
    const o = this.o, X = (a, r = 42) => r * sin(clamp(h + a * D, -90 * D, 90 * D)), vis = a => cos(h + a * D), pit = this.pitch.v, tails = o.style === 'twin' ? [this.tail(g, h, 1), this.tail(g, h, -1)] : [];
    tails.filter(q => q.z < .1).forEach(q => q.f());
    if (o.style === 'bun') { g.fillStyle = o.hair; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.arc(-sin(h) * 16 + this.sway.v * .2, -46 + (cos(h) < 0 ? 4 : 0), 16, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#ffb3c1'; g.lineWidth = 5; g.beginPath(); g.arc(-sin(h) * 16, -46, 14, .35, Math.PI - .35); g.stroke(); }
    const low = { short: 10, spiky: 8, curly: 14, beanie: 12, bun: 12, twin: 14 }[o.style] ?? 60, HX = 44.5, HY = 41;
    const head = (a = 42, b = 38, y = 0) => { g.beginPath(); g.moveTo(-a, y - 2); g.bezierCurveTo(-a, y - b * 1.32, a, y - b * 1.32, a, y - 2); g.bezierCurveTo(a, y + b * .72, a * .55, y + b, 0, y + b); g.bezierCurveTo(-a * .55, y + b, -a, y + b * .72, -a, y - 2); g.closePath(); };
    // 귀
    const ear = s => { const a = h + s * 90 * D, z = cos(a); if (z < -.45 || low > 40) return; g.fillStyle = o.skin; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.ellipse(43 * sin(a), 8, 7, 9, 0, 0, 7); g.fill(); g.stroke(); };
    ear(1); ear(-1);
    if (o.style === 'curly' || o.style === 'spiky') { // 부스스한 윤곽
      g.fillStyle = o.hair; g.strokeStyle = LINE; g.lineWidth = 6; const pts = o.style === 'curly' ? [[-40, -8, 13], [-41, -24, 14], [-30, -40, 15], [-10, -48, 16], [12, -48, 16], [31, -39, 15], [41, -23, 14], [40, -7, 13]] : null;
      if (pts) for (const m of [1, 0]) for (const [x, y, r] of pts) { g.beginPath(); g.arc(x, y, r, 0, 7); m ? g.stroke() : g.fill(); }
      else { const sx = -sin(h) * 6; g.lineWidth = 3; g.beginPath(); g.moveTo(-44, 0); [[-54, -18], [-43, -22], [-49, -40], [-32, -38], [-28, -58], [-12, -47], [2, -64], [13, -48], [31, -57], [34, -38], [50, -38], [43, -21], [54, -16], [44, 0]].forEach(([x, y], i) => g.lineTo(x + (i % 2 ? 0 : sx), y)); g.closePath(); g.fill(); g.stroke(); }
    }
    head(); g.fillStyle = o.skin; g.fill(); g.strokeStyle = LINE; g.lineWidth = 3; g.stroke();
    // 머리카락: 얼굴이 보이는 창만 남기고 덮는다
    const xl = X(-66), xr = X(66), seen = xr - xl > 3; g.save(); head(HX, HY, -1); g.clip(); g.save(); g.beginPath(); g.rect(-70, -80, 140, 80 + low); g.clip(); g.fillStyle = o.hair; g.beginPath(); g.rect(-70, -80, 140, 160); if (seen) { const cx = (xl + xr) / 2, r = (xr - xl) / 2; g.ellipse(cx, 12, r, 37, 0, 0, 7); } g.fill('evenodd'); g.restore();
    if (low < 40 && !seen) { g.beginPath(); g.ellipse(0, low, 30, 9, 0, 0, 7); g.fill(); }
    if (seen) { // 이목구비
      const ey = 6 + pit, er = o.style === 'x' ? 34 : 36;
      for (const s of [-1, 1]) { const v = vis(s * 25); if (v < .1) continue; const x = X(s * 25, er) + this.eyeX * 5; this.eye(g, x, ey, clamp(v * 1.12, .35, 1), s); }
      g.fillStyle = `rgba(255,120,120,${.2 + .3 * this.blush})`; for (const s of [-1, 1]) { const v = vis(s * 43); if (v > .1) { g.beginPath(); g.ellipse(X(s * 43, 39), 17 + pit, 7.5 * v + 1, 4.6, 0, 0, 7); g.fill(); } }
      const mv = vis(0); if (mv > .1) this.lips(g, X(0, 38), 19 + pit, mv);
      if (o.glasses) { g.strokeStyle = '#4b3437'; g.lineWidth = 2.6; const e = [-1, 1].map(s => [X(s * 25, er + 2), vis(s * 25)]); e.forEach(([x, v]) => { if (v > .1) { g.beginPath(); g.ellipse(x, ey, 12.5 * clamp(v * 1.1, .4, 1), 12, 0, 0, 7); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill(); g.stroke(); } }); if (e[0][1] > .1 && e[1][1] > .1) { g.beginPath(); g.moveTo(e[0][0] + 11 * e[0][1], ey - 1); g.quadraticCurveTo((e[0][0] + e[1][0]) / 2, ey - 5, e[1][0] - 11 * e[1][1], ey - 1); g.stroke(); } }
    }
    g.restore();
    if (seen) this.bangs(g, X, () => head(HX, HY, -1));
    if (o.style !== 'curly' && o.style !== 'spiky') { head(HX, HY, -1); g.strokeStyle = LINE; g.lineWidth = 3; g.save(); g.beginPath(); g.rect(-70, -80, 140, 80 + Math.min(low, 40)); g.clip(); head(HX, HY, -1); g.stroke(); g.restore(); }
    // 윤기
    if (o.style !== 'beanie') { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 5; g.beginPath(); g.ellipse(sin(h) * 10, -8, 29, 26, 0, -2.25, -1.55); g.stroke(); }
    if (o.style === 'beanie') { g.fillStyle = o.hat; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.moveTo(-46, -14); g.bezierCurveTo(-46, -64, 46, -64, 46, -14); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c94f58'; g.beginPath(); g.roundRect(-49, -23, 98, 15, 7.5); g.fill(); g.stroke(); g.strokeStyle = 'rgba(75,52,55,.3)'; g.lineWidth = 2; for (let a = -75; a <= 75; a += 25) { const x = 47 * sin(a * D + h * .5); g.beginPath(); g.moveTo(x, -20); g.lineTo(x, -11); g.stroke(); } g.fillStyle = '#fff3e4'; g.strokeStyle = LINE; g.lineWidth = 3; g.beginPath(); g.arc(-sin(h) * 5 + this.sway.v * .3, -55, 9.5, 0, 7); g.fill(); g.stroke(); }
    tails.filter(q => q.z >= .1).forEach(q => q.f()); if (low < 40 && o.style !== 'twin' && o.style !== 'x') for (const s of [1, -1]) { const a = h + s * 90 * D; if (cos(a) > .3 && cos(h) > -.2) { g.fillStyle = o.skin; g.strokeStyle = LINE; g.lineWidth = 2.6; g.beginPath(); g.ellipse(43 * sin(a), 9, 6, 8, 0, 0, 7); g.fill(); g.stroke(); } }
  }
  bangs(g, X, shape) {
    const kind = this.o.bang; if (kind === 'none') return; const B = { full: [[-66, 14], [-50, -1], [-34, 1], [-26, -4], [-12, 0], [0, -4], [12, 0], [26, -4], [34, 1], [50, -1], [66, 14]], side: [[-66, 18], [-48, 0], [-30, -8], [-8, -16], [16, -20], [26, -14], [44, -3], [66, 18]], see: [[-66, 12], [-52, -3], [-36, -13], [-14, -7], [-6, -17], [8, -17], [16, -7], [36, -13], [52, -3], [66, 12]], swept: [[-66, 4], [-50, -6], [-28, -3], [-20, -10], [4, -5], [12, -13], [34, -8], [44, -14], [66, 2]], spike: [[-66, 0], [-46, -2], [-40, -14], [-20, -3], [-14, -15], [4, -3], [12, -15], [30, -4], [40, -14], [66, 0]], curl: [[-66, 4], [-52, -5], [-36, -4], [-18, -8], [0, -5], [18, -8], [36, -4], [52, -5], [66, 4]] }[kind];
    g.save(); shape(); g.clip(); g.fillStyle = this.o.hair; const path = () => { g.beginPath(); g.moveTo(X(B[0][0], 45), B[0][1]); for (let i = 1; i < B.length; i++) { const [a, y] = B[i], [pa, py] = B[i - 1]; if (kind === 'curl') g.quadraticCurveTo(X((a + pa) / 2, 45), Math.max(y, py) + 9, X(a, 45), y); else if (kind === 'spike') g.lineTo(X(a, 45), y); else g.quadraticCurveTo(X((a + pa) / 2 + (y > py ? 3 : -3), 45), (y + py) / 2 + 1, X(a, 45), y); } };
    path(); g.lineTo(X(66, 45), -60); g.lineTo(X(-66, 45), -60); g.closePath(); g.fill(); path(); g.strokeStyle = 'rgba(75,52,55,.75)'; g.lineWidth = 2.4; g.stroke(); g.restore();
  }
  eye(g, x, y, v, s) {
    const e = this.blink && this.eyes !== 'happy' ? 'shut' : this.eyes; g.save(); g.translate(x, y); g.scale(v, 1); g.strokeStyle = g.fillStyle = '#3b2a2e'; g.lineWidth = 3.4;
    if (e === 'happy') { g.beginPath(); g.arc(0, 3, 6.8, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (e === 'shut') { g.beginPath(); g.arc(0, -2, 6.5, .3, Math.PI - .3); g.stroke(); }
    else {
      const r = e === 'wide' ? 1.2 : 1, dy = e === 'up' ? -1.5 : 0; g.beginPath(); g.ellipse(0, dy, 6.1 * r, 8.6 * r, 0, 0, 7); g.fill(); g.fillStyle = '#7a5660'; g.beginPath(); g.ellipse(0, dy + 4, 4 * r, 3.4 * r, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(1.9 + this.eyeX * 2, dy - 3.4, 2.7, 0, 7); g.arc(-2, dy + 3, 1.3, 0, 7); g.fill();
      if (e === 'angry' || e === 'sad') { g.strokeStyle = '#4b3437'; g.lineWidth = 3.2; g.beginPath(); const q = e === 'angry' ? 1 : -1; g.moveTo(-s * 7, -13 + q * 3.4); g.lineTo(s * 7, -13 - q * 3.4); g.stroke(); }
    }
    g.restore();
  }
  lips(g, x, y, v) {
    const m = this.mouth, k = this.smile; g.save(); g.translate(x, y); g.scale(clamp(v * 1.1, .4, 1), 1); g.strokeStyle = LINE; g.lineWidth = 2.7;
    if (m > .09) { const w = 5.5 + m * 2.5 + Math.max(0, k) * 3, H = 2.5 + m * 9.5; g.beginPath(); if (k > .3) { g.moveTo(-w, -2); g.quadraticCurveTo(0, 0, w, -2); g.bezierCurveTo(w, H * .95, w * .5, H, 0, H); g.bezierCurveTo(-w * .5, H, -w, H * .95, -w, -2); } else g.ellipse(0, H * .4, w * .72, H * .62, 0, 0, 7); g.closePath(); g.fillStyle = '#8c3b47'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff8f98'; g.beginPath(); g.ellipse(0, H, w * .62, H * .42, 0, 0, 7); g.fill(); g.restore(); g.stroke(); }
    else { g.beginPath(); g.moveTo(-5.5, -k * 1.6); g.quadraticCurveTo(0, k * 5.5, 5.5, -k * 1.6); g.stroke(); }
    g.restore();
  }
  item(g, [x, y], b) {
    const k = this.prop; g.save(); g.translate(x, y); g.strokeStyle = LINE; g.lineWidth = 2.6; const box = (w, h, c, r = 3) => { g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2, -h, w, h, r); g.fill(); g.stroke(); };
    if (k === 'cup') { box(16, 17, '#fff7ea', 4); g.fillStyle = '#d98f6a'; g.fillRect(-7, -9, 14, 4); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.4; for (const s of [-3, 4]) { g.beginPath(); g.moveTo(s, -21); g.quadraticCurveTo(s + 4 * sin(this.t * 2 + s), -26, s, -32); g.stroke(); } }
    if (k === 'can') { box(13, 22, '#ff7a70', 4); g.fillStyle = '#fff'; g.fillRect(-6, -14, 12, 5); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(2, -22); g.lineTo(6, -33); g.stroke(); }
    if (k === 'noodle') { g.fillStyle = '#ffdf8a'; g.beginPath(); g.moveTo(-12, -18); g.lineTo(12, -18); g.lineTo(8, 2); g.lineTo(-8, 2); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#e2636b'; g.fillRect(-9, -11, 18, 5); }
    if (k === 'mallow') { const d = sin(b) >= 0 ? 1 : -1; g.lineWidth = 3.4; g.strokeStyle = '#8a5a3c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(d * 40, -16); g.stroke(); g.strokeStyle = LINE; g.lineWidth = 2.6; g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(d * 40 - 8, -24, 16, 14, 5); g.fill(); g.stroke(); }
    if (k === 'book') { g.fillStyle = '#7fa8e0'; g.beginPath(); g.roundRect(-13, -16, 26, 18, 3); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(-9, -12, 18, 3); }
    g.fillStyle = this.o.skin; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); g.stroke(); g.restore();
  }
}
export function heart(g, x, y, r, c) { g.save(); g.translate(x, y); g.fillStyle = c; g.beginPath(); g.moveTo(0, r * .9); g.bezierCurveTo(-r * 1.5, -r * .1, -r * .8, -r * 1.15, 0, -r * .35); g.bezierCurveTo(r * .8, -r * 1.15, r * 1.5, -r * .1, 0, r * .9); g.fill(); g.restore(); }
// 고르기 화면용 작은 그림
export function portrait(kind) { const c = document.createElement('canvas'); c.width = 132; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#ffe9d6'; g.fillRect(0, 0, 132, 160); const d = new Doll(kind); d.t = 6; for (let i = 0; i < 40; i++) d.update(.03, { speed: 0, sit: 0, yaw: -.25, look: null, talk: 0 }); d.blink = 0; d.eyes = 'open'; d.draw(g, 66, 205, 1.28); return c.toDataURL(); }
