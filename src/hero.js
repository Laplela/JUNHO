// 받은 정면 그림을 부품(머리, 몸, 팔, 다리, 꼬리, 귀, 눈, 입)으로 나눠 관절처럼 움직인다. 발 중앙이 (0,0)이다.
import { SLOTS, THEMES, parse, sprite, anchors, compose, clothKey } from './gear.js';
const D = Math.PI / 180, sin = Math.sin, cos = Math.cos, abs = Math.abs, LINE = '#4a3138';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(sin(a), cos(a));
export const CAST = await (await fetch('art/cast.json?v=st1')).json();
export const PEOPLE = Object.entries(CAST).map(([k, v]) => [k, v.n]);
export const TALL = 112 / 380; // 표시 높이. 96px 기준에서 휴대폰에 맞게 조금 키웠다
// 감정: [아이콘, 초, 이름, 입꼬리, 눈, 입 벌림]
export const EMOTES = {
  heart: ['heart', 4, '하트 보내기', 1, 'happy', .25], laugh: ['laugh', 4.5, '웃기', 1, 'happy', .8], wave: ['chat', 3, '인사하기', .9, 'open', .4], clap: ['clap', 4, '박수치기', 1, 'happy', .35], dance: ['music', 10, '춤추기', .9, 'happy', .3], jump: ['star', 2.4, '점프하기', 1, 'happy', .6],
  surprise: ['bang', 3, '놀라기', 0, 'wide', .75], shy: ['blush', 4.5, '부끄러워하기', .7, 'happy', 0], think: ['ask', 6, '고민하기', -.2, 'open', 0], sad: ['tear', 5, '울기', -.9, 'sad', .15], angry: ['anger', 4.5, '화내기', -.8, 'angry', .15], sleepy: ['sleep', 7, '졸기', 0, 'shut', .1],
  pose: ['star', 6, '사진 포즈', 1, 'happy', .3], cheer: ['star', 4, '만세하기', 1, 'happy', .6], five: ['clap', 1.6, '하이파이브', 1, 'happy', .4],
};
class Spring { constructor(v = 0, w = 13, z = .72) { this.v = v; this.d = 0; this.w = w; this.z = z; } to(t, dt) { for (let n = dt > .02 ? 2 : 1, h = dt / n; n--;) { this.d += (this.w * this.w * (t - this.v) - 2 * this.z * this.w * this.d) * h; this.v += this.d * h; } return this.v; } }

const sheets = new Map(); // 같은 인물은 그림 하나를 같이 쓴다
export function sheet(kind) { if (!sheets.has(kind)) { const i = new Image(); i.src = `art/${kind}.webp?v=st1`; sheets.set(kind, i); } return sheets.get(kind); }

export class Hero {
  constructor(kind) {
    this.set(kind); this.t = Math.random() * 20; this.step = 0; this.walk = 0; this.sit = 0; this.flip = 1; this.face = 1;
    this.aL = new Spring(0, 14, .68); this.aR = new Spring(0, 14, .68); this.rot = new Spring(0, 9, .65); this.hx = new Spring(0, 10, .75); this.hy = new Spring(0, 12, .7); this.lean = new Spring(0, 9, .65); this.hop = new Spring(0, 17, .5); this.wag = new Spring(0, 9, .35);
    this.mouth = 0; this.smile = .4; this.blink = 0; this.blinkAt = 2; this.nodAt = 3; this.lookX = 0; this.glance = 0; this.glanceAt = 3; this.gestAt = 0; this.gest = 0; this.rest = 1;
  }
  set(kind) { this.k = CAST[kind] ? kind : 'mocha'; this.c = CAST[this.k]; this.img = sheet(this.k); this.an = anchors(this.k, this.c); this.cloth = null; }
  // 착용 아이템: 부위마다 두 글자씩 적힌 글자. 옷은 그림에 바로 입히고 나머지는 몸에 붙여 그린다
  wear(g) { if (this.gs === g) return; this.gs = g; this.g = g ? parse(g) : null; this.cloth = null; }
  skin() { if (!this.g) return this.img; const k = clothKey(this.k, this.g); if (this.cloth?.k !== k || !this.cloth.ok) this.cloth = { k, i: compose(this.k, this.c, this.img, this.g), ok: this.img.complete && !!this.img.naturalWidth }; return this.cloth.i; }
  put(g, s, x, y, u, rot = 0, fx = 1) { const q = this.g?.[s]; if (!q) return; const m = sprite(s, q.i); if (!m.complete || !m.naturalWidth) return; const z = m.naturalWidth / 4, [w, yc] = SLOTS[s].win; g.save(); g.translate(x, y); if (rot) g.rotate(rot * D); g.scale(fx, 1); g.drawImage(m, q.t % 4 * z, (q.t / 4 | 0) * z, z, z, -w / 2 * u, -(yc + w / 2) * u, w * u, w * u); g.restore(); }
  // s: speed, run, sit(0~1), dx(가는 방향), look(-1~1 볼 쪽), talk, listen, emote, since, mood, sip, prop
  update(dt, s) {
    dt = Math.min(dt, .05); this.t += dt; const t = this.t, em = s.emote && EMOTES[s.emote] ? s.emote : null, face = em || s.mood, F = EMOTES[face], lap = s.sit > .5, q = t * 9; this.sit = s.sit; this.em = em; this.prop = s.prop;
    this.walk += ((s.speed > .12 ? 1 : 0) - this.walk) * Math.min(1, dt * 11); this.step += s.speed * dt * (s.run ? 9 : 11.5); const w = this.walk, st = sin(this.step);
    // 방향: 가는 쪽, 서 있을 때는 상대 쪽으로 몸을 돌린다
    if (s.speed > .15 && abs(s.dx) > .25) this.face = s.dx > 0 ? 1 : -1; else if (w < .2 && s.look != null && abs(s.look) > .3) this.face = s.look > 0 ? 1 : -1; this.flip += (this.face - this.flip) * Math.min(1, dt * 13);
    if ((this.glanceAt -= dt) < 0) { this.glance = this.glance || w > .3 ? 0 : (Math.random() - .5) * 1.6; this.glanceAt = this.glance ? .7 + Math.random() : 3 + Math.random() * 5; }
    const look = clamp((s.look ?? 0) * (w > .3 ? .3 : 1) + this.glance * (s.look != null ? .4 : 1) + (w > .3 ? s.dx * .8 : 0), -1, 1); this.lookX += (look - this.lookX) * Math.min(1, dt * 9);
    let L = 2 + sin(t * 1.9) * 1.5, R = 2 + sin(t * 1.9 + .4) * 1.5, rot = sin(t * .8) * 1.2, hy = sin(t * 1.9) * -.9, lean = 0, hop = 0;
    if ((this.nodAt -= dt) < -.75) this.nodAt = s.listen ? 1.4 + Math.random() * 2.6 : 6 + Math.random() * 9; if (this.nodAt < 0 && s.listen && !em) hy += 6 * sin(-this.nodAt / .75 * Math.PI * 2) ** 2;
    const talking = s.talk > .08; if (talking) { this.lastTalk = t; rot += sin(t * 2.1) * 3; hy += s.talk * 2.5 * sin(t * 5); lean += sin(t * 1.3) * 1; }
    if (lap) { L = -16 + sin(t * 1.9); R = -16 - sin(t * 1.9); }
    if (w > .1) { const a = s.run ? 30 : 17; L = 8 + st * a; R = 8 - st * a; lean = clamp(s.dx, -1, 1) * (s.run ? 5 : 2.5) + st * 1.6; rot = -st * 1.5; }
    else if (em) { // 팔 각도: 0이 아래, 90이 옆, 150이 위. 음수면 몸 앞으로
      if (em === 'laugh') { L = -34 + sin(q * 1.4) * 3; R = -34 - sin(q * 1.4) * 3; hy = -2 + sin(q * 1.6) * 3; hop = abs(sin(q * .8)) * 7; rot = sin(t * 3) * 5; }
      if (em === 'heart') { L = R = -44 + sin(t * 4) * 3; rot = 6 * sin(t * 3); hop = abs(sin(t * 4)) * 6; }
      if (em === 'wave') { R = 138 + sin(q * 1.3) * 17; rot = -5; hop = abs(sin(q * .5)) * 4; }
      if (em === 'clap') { L = R = -30 - abs(sin(q * 1.1)) * 20; hop = abs(sin(q * .55)) * 5; }
      if (em === 'jump') { const a = (s.since || 0) % .8 / .8; hop = 4 * a * (1 - a) * 62; L = R = 60 + 70 * sin(a * Math.PI); }
      if (em === 'surprise') { L = R = 72 + sin(q * 2) * 2; hop = Math.max(0, 1 - (s.since || 0) * 3) * 38; hy = -5; }
      if (em === 'shy') { L = R = -40; rot = 8 * sin(t * 2.2); lean = 3 * sin(t * 2.2); hy = 3; }
      if (em === 'think') { R = -46; L = -20; rot = 8; hy = -2 + sin(t * 1.6); }
      if (em === 'sad') { L = R = -30 + sin(q) * 2; hy = 9; rot = 3 * sin(t * 1.5); lean = sin(q * .9); }
      if (em === 'angry') { L = R = 24 + sin(q * 2) * 5; lean = sin(q * 2.2) * 1.6; hy = 2; hop = abs(sin(q * 1.1)) * 3; }
      if (em === 'dance') { const a = sin(t * 5.2); L = 78 + a * 58; R = 78 - a * 58; lean = a * 7; rot = -a * 7; hop = abs(cos(t * 5.2)) * 17; }
      if (em === 'cheer') { L = R = 140 + sin(q * 1.2) * 14; hop = abs(sin(q * .7)) * 12; } if (em === 'five') { R = 146; rot = -4; } if (em === 'pose') { R = 128; L = 26; rot = 8; lean = -3; }
      if (em === 'sleepy') { hy = 9 + sin(t * 1.4) * 4; rot = 9; }
    } else if (talking || t - (this.lastTalk ?? -9) < .5) { // 말할 때 손짓을 바꿔 가며 한다
      if (t > this.gestAt) { this.gest = (this.gest + 1 + Math.random() * 3 | 0) % 5; this.gestAt = t + 1.1 + Math.random() * 1.3; } const b = sin(t * 4.6) * 8;
      [() => { R = 52 + b; }, () => { L = 34 + b; R = 34 + b; }, () => { L = 52 + b; }, () => { L = -34 + b * .5; R = -34 + b * .5; }, () => { R = -40 + b; }][this.gest]();
    }
    if (s.prop && w < .1 && !em) R = s.sip && t % 3.6 < 1.5 ? -72 : -38;
    this.aL.to(L, dt); this.aR.to(R, dt); this.rot.to(rot, dt); this.hy.to(hy, dt); this.hx.to(this.lookX * 5, dt); this.lean.to(lean, dt); this.hop.to(hop, dt); this.wag.to(sin(t * (face && F?.[3] > .5 ? 13 : 2.4)) * (face && F?.[3] > .5 ? 13 : 5) + st * w * 8, dt);
    if ((this.blinkAt -= dt) < -.13) this.blinkAt = Math.random() < .18 ? .12 : 1.8 + Math.random() * 3.4; this.blink = this.blinkAt < 0;
    this.eyes = F ? F[4] : talking && s.talk > .8 ? 'happy' : 'open'; const open = Math.max(talking ? clamp(s.talk * (.55 + .45 * sin(t * 17) + .25 * sin(t * 29)), .05, 1) : 0, em ? F[5] * (em === 'laugh' ? .7 + .3 * sin(t * 13) : 1) : 0);
    this.mouth += (open - this.mouth) * Math.min(1, dt * 24); this.smile += ((F ? F[3] : .5) - this.smile) * Math.min(1, dt * 9); this.rest = !talking && !F && this.mouth < .08; this.blush = (this.blush || 0) + ((['shy', 'heart', 'laugh'].includes(face) ? 1 : 0) - (this.blush || 0)) * Math.min(1, dt * 5);
  }
  draw(g, x, y, z = 1) {
    const { c, an } = this; if (!this.img.complete || !this.img.naturalWidth) return; const img = this.skin(), W = this.g, U = an.head[2]; const S = TALL * z, w = this.walk * (1 - this.sit), st = sin(this.step), sit = this.sit * this.sit * (3 - 2 * this.sit), cx = c.mid, tofu = this.k === 'tofu';
    const part = (k, src = img) => { const q = c.lay[k]; if (q) g.drawImage(src, q[0], q[1], q[2], q[3], q[4], q[5], q[2], q[3]); }, spin = (p, a, f) => { g.save(); g.translate(p[0], p[1]); g.rotate(a * D); g.translate(-p[0], -p[1]); f(); g.restore(); };
    const bunny = tofu ? w * abs(st) * 34 : 0, bob = w * abs(cos(this.step)) * 9 + bunny + Math.max(0, this.hop.v), br = sin(this.t * 1.9), drop = sit * (400 - c.leg) * .5;
    g.save(); g.translate(x, y); g.fillStyle = 'rgba(12,4,24,.38)'; g.beginPath(); g.ellipse(0, 0, 74 * S * (1 - bob * .003), 20 * S * (1 - bob * .003), 0, 0, 7); g.fill();
    const f = abs(this.flip) < .16 ? .16 * (Math.sign(this.flip) || 1) : this.flip; g.scale(S * f, S); g.rotate(this.lean.v * D * Math.sign(f)); g.translate(-cx, -400); g.imageSmoothingQuality = 'high';
    if (W?.[14]) { g.save(); this.put(g, 14, cx, 398, 78 + Math.sin(this.t * 2) * 1.5); g.restore(); }
    if (W?.[6]) { const i = W[6].i, wing = i < 3 || i === 7 ? Math.sin(this.t * (w > .2 ? 9 : 2.6)) * .06 : 0; g.save(); g.translate(an.chest[0], an.chest[1] + drop - bob); g.scale(1 + wing, 1); this.put(g, 6, 0, 0, U * .98, i === 9 ? Math.sin(this.t * 1.5) * 3 : i === 3 ? st * w * 2 : 0); g.restore(); }
    if (c.pT) { g.save(); g.translate(0, drop - bob); spin(c.pT, this.wag.v * .7, () => part('tail')); g.restore(); }
    // 다리: 번갈아 들고, 앉으면 앞으로 접혀 짧아 보인다
    for (const s of [-1, 1]) { const ph = s < 0 ? this.step : this.step + Math.PI, lift = tofu ? bunny : w * Math.max(0, cos(ph)) * 24, px = cx + s * 24, py = c.leg; g.save(); g.translate(s * sit * 3, drop - (tofu ? lift : lift + Math.max(0, this.hop.v))); g.translate(px, py); g.rotate((w * sin(ph) * 8 + sit * sin(this.t * 1.6 + s) * 3) * D); g.scale(1, 1 - sit * .5); g.translate(-px, -py); part(s < 0 ? 'legL' : 'legR'); g.restore(); }
    g.save(); g.translate(0, drop - bob + br * .8); g.translate(cx, 330); g.scale(1 - br * .003, 1 + br * .006 - w * abs(st) * .015); g.translate(-cx, -330); if (sit > .02) { g.save(); g.beginPath(); g.rect(0, 0, 256, 396 - drop); g.clip(); part('body'); g.restore(); } else part('body'); this.put(g, 8, an.waist[0], an.waist[1], U * .86);
    const hold = s => { const p = an.hand[s < 0 ? 0 : 1], i = W[11]?.i; if (s < 0) { if (this.prop && !c.pR) return; this.put(g, 11, p[0], p[1], 34, i === 14 ? -6 : -24); } else if (!this.prop) this.put(g, 12, p[0] + 3, p[1] + (W[12].i < 2 ? -12 : 8), 29); };
    const back = v => v > 100, arm = s => { const a = s < 0 ? this.aL.v : this.aR.v, p = s < 0 ? c.pL : c.pR; if (p) spin(p, s < 0 ? a : -a, () => { if (W?.[s < 0 ? 11 : 12] && s < 0) hold(s); part(s < 0 ? 'armL' : 'armR'); if (W?.[7]?.i === 3) { const p = an.hand[s < 0 ? 0 : 1]; g.fillStyle = LINE; g.beginPath(); g.arc(p[0], p[1] + 1, 18, 0, 7); g.fill(); g.fillStyle = THEMES[W[7].t][1]; g.beginPath(); g.arc(p[0], p[1] + 1, 16.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(p[0] - 5, p[1] - 6, 5, 3, -.6, 0, 7); g.fill(); } if (W?.[12] && s > 0) hold(s); if (s > 0 && this.prop && !(this.em)) this.item(g, c.lay.armR[4] + 14, c.lay.armR[5] + c.lay.armR[3] - 10, a); }); };
    if (W && !c.pL) { if (W[11]) hold(-1); if (W[12]) hold(1); }
    // 올린 팔은 머리 앞, 내린 팔은 머리 뒤
    if (!back(this.aL.v)) arm(-1); if (!back(this.aR.v)) arm(1);
    if (W?.[5]) for (const s of [0, 1]) this.put(g, 5, an.sh[s][0] + (s ? 7 : -7), an.sh[s][1] + 4, U * .42, 0, s ? 1 : -1); this.put(g, 3, an.neck[0], an.neck[1] + 6, U * .52);
    const hp = [c.chin[0], c.chin[1] - 4], fx = this.hx.v * Math.sign(f); g.save(); g.translate(fx * .5, this.hy.v); g.translate(...hp); g.rotate((this.rot.v + this.lean.v * -.3) * D); g.scale(1 - abs(this.lookX) * .025, 1); g.translate(-hp[0], -hp[1]);
    if (c.pE) { const e = this.wag.v * .8 + (this.em === 'sad' || this.em === 'sleepy' ? -26 : this.em === 'surprise' ? 10 : 0) + bunny * .5; spin(c.pE[0], -e * .6 - 3, () => part('earL')); spin(c.pE[1], e * .6 + 3, () => part('earR')); }
    part('head'); this.looks(g, part, fx); if (W) { this.put(g, 1, an.eye[0] + clamp(fx, -4, 4), an.eye[1], an.eye[2]); if (W[2]) for (const e of an.ears) this.put(g, 2, e[0], e[1], U * .27, -this.rot.v); this.put(g, 0, an.head[0], an.head[1], U); } g.restore();
    if (back(this.aL.v)) arm(-1); if (back(this.aR.v)) arm(1); g.restore(); if (W?.[13]) this.put(g, 13, cx + 96 * Math.sign(f), 165 + Math.sin(this.t * 2.1) * 9, 27, Math.sin(this.t * 1.3) * 5, Math.sign(f)); g.restore();
  }
  looks(g, part, fx) {
    const c = this.c, e = this.blink && this.eyes !== 'happy' ? 'shut' : this.eyes, mv = clamp(fx, -4, 4); g.lineCap = 'round'; g.strokeStyle = g.fillStyle = LINE;
    if (this.blush > .05) { g.fillStyle = `rgba(255,95,110,${.42 * this.blush})`; c.eyes.forEach(([x, y], i) => { g.beginPath(); g.ellipse(x + (i ? 7 : -7) + mv, y + 19, 12, 6.5, 0, 0, 7); g.fill(); }); }
    c.eyes.forEach(([x, y], i) => { const r = c.er[0]; g.save(); g.translate(mv, 0); g.strokeStyle = LINE; g.lineWidth = 4.2;
      if (e === 'happy') { g.beginPath(); g.arc(x, y + 6, r * .72, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); } else if (e === 'shut') { g.beginPath(); g.arc(x, y - 4, r * .72, .35, Math.PI - .35); g.stroke(); }
      else { if (e === 'wide') { g.translate(x, y); g.scale(1.16, 1.2); g.translate(-x, -y); } part(i ? 'eyeR' : 'eyeL'); if (e === 'angry' || e === 'sad') { const s = i ? 1 : -1, k = e === 'angry' ? 1 : -1; g.lineWidth = 4.6; g.beginPath(); g.moveTo(x - s * r * .8, y - c.er[1] - 4 + k * 5); g.lineTo(x + s * r * .8, y - c.er[1] - 4 - k * 5); g.stroke(); } }
      g.restore(); });
    const [x, y, w] = c.mouth, m = this.mouth, k = this.smile; g.save(); g.translate(mv * .8, 0); if (this.rest) part('lips'); else { g.translate(x, y); g.strokeStyle = LINE; g.lineWidth = 3;
      if (m > .08) { const a = Math.min(15, w * .55 + 3 + m * 3 + Math.max(0, k) * 2), H = 4 + m * 14; g.beginPath(); if (k > .3) { g.moveTo(-a, -3); g.quadraticCurveTo(0, 0, a, -3); g.bezierCurveTo(a, H * .9, a * .5, H, 0, H); g.bezierCurveTo(-a * .5, H, -a, H * .9, -a, -3); } else g.ellipse(0, H * .35, a * .7, H * .6, 0, 0, 7); g.closePath(); g.fillStyle = '#8c3340'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff8d96'; g.beginPath(); g.ellipse(0, H, a * .65, H * .42, 0, 0, 7); g.fill(); g.restore(); g.stroke(); }
      else { g.beginPath(); g.moveTo(-9, -k * 2); g.quadraticCurveTo(0, k * 8, 9, -k * 2); g.stroke(); } } g.restore();
    if (this.em === 'sad') { g.fillStyle = '#8fd8ff'; c.eyes.forEach(([a, b], i) => { const q = (this.t * 1.1 + i * .5) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.ellipse(a + (i ? 6 : -6), b + 14 + q * 34, 4.5, 6, 0, 0, 7); g.fill(); }); g.globalAlpha = 1; }
  }
  item(g, x, y, a) {
    g.save(); g.translate(x, y); g.rotate(a * D); g.scale(1.5, 1.5); g.strokeStyle = LINE; g.lineWidth = 2.4; const k = this.prop, box = (w, h, c, r = 4) => { g.fillStyle = c; g.beginPath(); g.roundRect(-w / 2, -h, w, h, r); g.fill(); g.stroke(); };
    if (k === 'cup') { box(19, 20, '#fff4e2'); g.fillStyle = '#c9794f'; g.fillRect(-8, -12, 16, 5); } if (k === 'can') { box(15, 26, '#6fd0c8'); g.fillStyle = '#fff'; g.fillRect(-7, -17, 14, 6); g.strokeStyle = '#ffd36b'; g.lineWidth = 3; g.beginPath(); g.moveTo(3, -26); g.lineTo(8, -38); g.stroke(); }
    if (k === 'mallow') { g.strokeStyle = '#9a6a45'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(-34, -26); g.stroke(); g.strokeStyle = LINE; g.lineWidth = 2.2; g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(-44, -36, 17, 14, 5); g.fill(); g.stroke(); } g.restore();
  }
}
// 달빛마을 3D 얼굴도 같은 눈과 입을 쓴다
export const LOOKS2 = {
  eyes(g, c, img, e) { g.lineCap = 'round'; c.eyes.forEach(([x, y], i) => { const r = c.er[0], q = c.lay[i ? 'eyeR' : 'eyeL']; g.save(); g.strokeStyle = LINE; g.lineWidth = 4.2; if (e === 'happy') { g.beginPath(); g.arc(x, y + 6, r * .72, Math.PI * 1.12, Math.PI * 1.88); g.stroke(); } else if (e === 'shut') { g.beginPath(); g.arc(x, y - 4, r * .72, .35, Math.PI - .35); g.stroke(); } else { if (e === 'wide') { g.translate(x, y); g.scale(1.14, 1.16); g.translate(-x, -y); } g.drawImage(img, q[0], q[1], q[2], q[3], q[4], q[5], q[2], q[3]); if (e === 'angry' || e === 'sad') { const s = i ? 1 : -1, k = e === 'angry' ? 1 : -1; g.lineWidth = 4.6; g.beginPath(); g.moveTo(x - s * r * .8, y - c.er[1] - 4 + k * 5); g.lineTo(x + s * r * .8, y - c.er[1] - 4 - k * 5); g.stroke(); } } g.restore(); }); },
  mouth(g, c, img, m) { const [x, y, w] = c.mouth, q = c.lay.lips; g.save(); if (m === 'smile') { g.drawImage(img, q[0], q[1], q[2], q[3], q[4], q[5], q[2], q[3]); return g.restore(); } g.translate(x, y); g.lineCap = 'round'; g.strokeStyle = LINE; g.lineWidth = 3; const k = { a: .6, o: .5, grin: .95 }[m]; if (k) { const a = Math.min(15, w * .55 + 3 + k * 3 + 1.5), H = 4 + k * 13; g.beginPath(); if (m === 'o') g.ellipse(0, H * .35, a * .62, H * .6, 0, 0, 7); else { g.moveTo(-a, -3); g.quadraticCurveTo(0, 0, a, -3); g.bezierCurveTo(a, H * .9, a * .5, H, 0, H); g.bezierCurveTo(-a * .5, H, -a, H * .9, -a, -3); } g.closePath(); g.fillStyle = '#8c3340'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ff8d96'; g.beginPath(); g.ellipse(0, H, a * .65, H * .42, 0, 0, 7); g.fill(); g.restore(); g.stroke(); } else { g.beginPath(); g.moveTo(-9, m === 'sad' ? 4 : 0); g.quadraticCurveTo(0, m === 'sad' ? -5 : 0, 9, m === 'sad' ? 4 : 0); g.stroke(); } g.restore(); },
};
