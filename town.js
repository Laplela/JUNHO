// 별빛마을의 장소. 좌표는 받은 1024×1024 그림의 픽셀 그대로이고 원점은 왼쪽 위, 인물은 발 중앙이 기준이다.
export const SIZE = 1024;
const FU = await (await fetch('art/furniture.json?v=st1')).json();
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let fuImg = null;
// 자리 번호는 모든 장소에서 같은 모임을 뜻한다. 0~3 왼쪽, 4~7 오른쪽, 8~11 가운데.
// 그래서 서로 다른 장소를 보고 있어도 같은 사람끼리 둘러앉은 모습이 된다.
export const GROUPS = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]], N = 12;
export const groupOf = i => GROUPS[i / 4 | 0] || [];
const VIRT = [[-2.6, .3], [2.6, .3], [0, -1.7]]; // 목소리 거리 계산용(모두에게 같은 자리, m)
export const virt = o => o.seat >= 0 ? (g => ({ x: g[0] + (o.seat % 2 - .5), y: g[1] + (o.seat % 4 > 1 ? .5 : -.5) }))(VIRT[o.seat / 4 | 0]) : { x: (o.u - .5) * 7, y: (o.v - .5) * 5 };

/* put: [가구, 가운데 x, 아래 y, 뒤집기, 크기, 차지할 자리 번호들], seat: 그림에 이미 있는 자리 {번호: [x, 앉는 높이 y]} */
export const MAPS = [
  { id: 'plaza', name: '별빛 중앙광장', tag: '메인 만남의 장소', spawn: [512, 750], music: 'soft', tint: '#d8c8ff',
    walk: [[70, 612], [215, 520], [318, 452], [360, 372], [420, 300], [600, 300], [690, 330], [742, 470], [850, 545], [930, 615], [800, 700], [545, 826], [500, 822], [200, 690]], block: [[514, 618, 158, 84], [648, 292, 40, 20], [538, 262, 44, 20], [440, 268, 34, 16], [350, 258, 40, 18]],
    put: [['bench', 218, 640, 1, 1.12, [0, 1]], ['bench', 318, 742, 1, 1.12, [2, 3]], ['bench', 808, 640, 0, 1.12, [4, 5]], ['bench', 712, 742, 0, 1.12, [6, 7]], ['log', 430, 398, 0, .66, [8, 9]], ['log', 604, 398, 1, .66, [11, 10]]],
    doors: [['cafe', 204, 517, '창가 카페'], ['camp', 512, 345, '솔숲 캠핑장'], ['club', 832, 515, '네온 클럽'], ['beach', 505, 801, '노을 해변']],
    glow: [[514, 520, 190, '110,190,255', .3], [190, 440, 150, '255,170,80', .22], [860, 440, 150, '240,70,230', .24], [540, 230, 170, '255,140,50', .25], [592, 800, 50, '255,150,230', .3], [790, 905, 50, '255,150,230', .3]], flames: [[352, 262, 26, 74], [441, 264, 24, 56], [541, 256, 34, 116], [650, 286, 24, 62]], fountain: 1, sea: [[0, 850, 1024, 1024, 3]], fire: 1 },
  { id: 'cafe', name: '창가 카페', tag: '조용한 소규모 대화', spawn: [510, 790], music: 'jazz', tint: '#ffdcd0', back: 1,
    walk: [[50, 640], [140, 595], [290, 520], [400, 465], [470, 425], [640, 462], [688, 508], [800, 555], [905, 592], [800, 645], [640, 725], [596, 770], [604, 880], [470, 905], [405, 842], [396, 780], [250, 770], [190, 700], [60, 684]], block: [[190, 556, 90, 22]],
    put: [['stool', 335, 602, 0, 1, [2]], ['stool', 226, 668, 0, 1, [3]]], seat: { 0: [292, 452], 1: [72, 548], 4: [96, 814], 5: [213, 778], 6: [288, 908], 7: [410, 892], 8: [482, 318], 9: [543, 344], 10: [600, 366], 11: [846, 507] },
    glow: [[125, 290, 150, '255,180,80', .2], [330, 190, 140, '255,180,80', .2], [640, 180, 140, '255,180,80', .2], [835, 260, 150, '255,180,80', .2], [490, 100, 80, '255,200,90', .28], [26, 340, 80, '255,200,90', .28], [740, 720, 130, '255,190,90', .14]], steam: [[152, 455], [772, 408], [364, 800], [118, 726]], dust: 1 },
  { id: 'camp', name: '솔숲 캠핑장', tag: '모닥불 단체 대화', spawn: [512, 544], music: 'soft', tint: '#e8c4c0', back: 1,
    walk: [[240, 560], [330, 482], [420, 460], [600, 460], [690, 486], [775, 575], [766, 640], [690, 690], [636, 760], [664, 806], [704, 862], [646, 908], [606, 932], [560, 985], [480, 985], [426, 936], [396, 908], [322, 872], [352, 848], [420, 812], [436, 764], [330, 742], [250, 650]], block: [[514, 896, 92, 34]],
    put: [['log', 372, 742, 0, .8, [2, 3]], ['log', 660, 742, 1, .8, [6, 7]], ['log', 432, 606, 0, .7, [8, 9]], ['log', 598, 606, 1, .7, [11, 10]]], seat: { 0: [292, 886, 336, 866], 1: [362, 910, 396, 884], 4: [668, 912, 634, 884], 5: [738, 888, 694, 858] },
    glow: [[514, 830, 330, '255,130,40', .3], [153, 655, 100, '255,170,70', .3], [907, 620, 100, '255,170,70', .3], [219, 440, 46, '255,170,70', .35], [788, 457, 46, '255,170,70', .35]], flames: [[514, 890, 62, 172]], firefly: 1, stars: [0, 0, 1024, 260], fire: 1 },
  { id: 'club', name: '네온 클럽', tag: '음악과 춤', spawn: [512, 760], music: 'club', tint: '#dcc0ff', back: 1,
    walk: [[118, 612], [510, 392], [912, 612], [860, 668], [720, 744], [512, 850], [330, 760], [180, 680]], block: [],
    put: [['chair', 214, 664, 1, .86, [0]], ['chair', 300, 738, 1, .86, [1]], ['stool', 312, 588, 0, 1, [2]], ['stool', 384, 664, 0, 1, [3]], ['chair', 812, 664, 0, .86, [4]], ['chair', 726, 738, 0, .86, [5]], ['stool', 714, 588, 0, 1, [6]], ['stool', 642, 664, 0, 1, [7]]], stage: { 8: [452, 574], 9: [512, 528], 10: [574, 574], 11: [512, 622] },
    glow: [[508, 138, 60, '255,190,90', .3], [636, 156, 60, '255,190,90', .3], [330, 216, 60, '255,190,90', .3], [38, 348, 60, '255,190,90', .3], [984, 350, 60, '255,190,90', .3], [50, 630, 80, '255,170,80', .3], [733, 772, 80, '255,170,80', .3], [973, 622, 80, '255,170,80', .3]], club: 1 },
  { id: 'beach', name: '노을 해변', tag: '바다가 보이는 휴식', spawn: [512, 810], music: 'waves', tint: '#ffd0b8', back: 1,
    walk: [[70, 690], [150, 655], [270, 598], [340, 556], [440, 498], [500, 452], [560, 452], [640, 505], [726, 552], [820, 596], [905, 650], [880, 700], [800, 740], [650, 850], [560, 915], [440, 905], [330, 830], [215, 775]], block: [],
    put: [['bench', 336, 706, 1, 1.12, [2, 3]], ['bench', 700, 706, 0, 1.12, [6, 7]], ['bench', 436, 862, 1, 1.12, [8, 9]], ['bench', 602, 862, 0, 1.12, [11, 10]]], seat: { 0: [194, 588], 1: [232, 570], 4: [682, 489], 5: [720, 502] },
    glow: [[512, 150, 230, '255,120,60', .22], [253, 480, 70, '255,180,80', .3], [586, 380, 100, '255,180,80', .24], [890, 512, 80, '255,180,80', .3], [978, 545, 80, '255,180,80', .3], [262, 828, 80, '255,180,80', .3], [360, 900, 100, '255,180,80', .28], [846, 750, 80, '255,180,80', .3], [640, 932, 70, '255,180,80', .3], [50, 585, 70, '255,180,80', .3]], sea: [[0, 154, 1024, 335, 4]], stars: [0, 0, 1024, 60], gulls: 1, clouds: 1 },
];
const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const G = 14, GN = Math.ceil(SIZE / G);

export class Town {
  constructor() { this.map = null; this.t = 0; this.beat = 0; }
  async load(id) { // 지금 장소의 그림만 불러오고, 이전 장소는 놓아준다
    const m = MAPS.find(q => q.id === id) || MAPS[0]; const [img, f] = await Promise.all([load(`art/map_${m.id}.webp?v=st1`), fuImg || load('art/furniture.webp?v=st1')]); fuImg = f; this.next = null; this.img = img; this.map = m;
    this.seats = []; this.items = []; this.solid = [...m.block];
    for (const [k, x, y, flip, s, ids] of m.put || []) { const q = FU[k], w = q[2] * s, h = q[3] * s; this.items.push({ q, x: x - w / 2, y: y - h, w, h, flip, sort: y - h * .42 }); this.solid.push([x, y - h * .28, w * .4, Math.max(9, h * .2)]); q[4].forEach(([a, b], i) => { if (ids[i] == null) return; const px = x - w / 2 + (flip ? w - a * s : a * s), py = y - h + b * s; this.seats[ids[i]] = { x: px, y: py + 19, z: Math.max(py + 19, y - h * .42 + 1), sit: 1, ax: px, ay: y + 16 }; }); }
    for (const [i, [x, y, ax, ay]] of Object.entries(m.seat || {})) this.seats[i] = { x, y: y + 19, z: y + 19, sit: 1, ax: ax ?? x, ay: ay ?? y + 46 }; for (const [i, [x, y]] of Object.entries(m.stage || {})) this.seats[i] = { x, y, z: y, sit: 0, ax: x, ay: y };
    this.grid = Array.from({ length: GN * GN }, (_, i) => this.free((i % GN + .5) * G, ((i / GN | 0) + .5) * G)); { const S = (m.spawn[1] / G | 0) * GN + (m.spawn[0] / G | 0), seen = new Set([S]), Q = [S]; while (Q.length) { const c = Q.pop(); for (const d of [1, -1, GN, -GN]) if (this.grid[c + d] && !seen.has(c + d)) { seen.add(c + d); Q.push(c + d); } } this.grid = this.grid.map((v, i) => v && seen.has(i)); } // 입장점에서 걸어갈 수 있는 바닥만
    this.y0 = Math.min(...m.walk.map(p => p[1])); this.y1 = Math.max(...m.walk.map(p => p[1])); for (const s of this.seats) { const p = this.near(s.ax, s.ay); s.ax = p.x; s.ay = p.y; } return m;
  }
  free(x, y) { return inPoly(this.map.walk, x, y) && !this.solid.some(([a, b, c, d]) => ((x - a) / (c + 13)) ** 2 + ((y - b) / (d + 7)) ** 2 < 1); }
  near(x, y) { if (this.free(x, y) && this.grid[(y / G | 0) * GN + (x / G | 0)]) return { x, y }; let best = null, bd = 1e9; this.grid.forEach((ok, i) => { if (!ok) return; const a = (i % GN + .5) * G, b = ((i / GN | 0) + .5) * G, d = Math.hypot(a - x, (b - y) * 1.15); if (d < bd) { bd = d; best = { x: a, y: b }; } }); return best || { x, y }; }
  // 공용 좌표(0~1)와 이 장소의 바닥 사이를 오간다
  span(y) { const p = this.map.walk, X = []; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y)) X.push((p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]); X.sort((a, b) => a - b); return X.length ? [X[0], X[X.length - 1]] : [500, 520]; }
  at(u, v) { const y = this.y0 + 4 + (this.y1 - this.y0 - 8) * v, [l, r] = this.span(y); return this.near(l + (r - l) * u, y); }
  uv(x, y) { const v = Math.min(1, Math.max(0, (y - this.y0 - 4) / (this.y1 - this.y0 - 8))), [l, r] = this.span(this.y0 + 4 + (this.y1 - this.y0 - 8) * v); return [Math.min(1, Math.max(0, (x - l) / Math.max(1, r - l))), v]; }
  clear(a, b) { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 7); for (let i = 1; i < n; i++) if (!this.free(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; }
  route(a, b) { // 가구와 분수를 돌아가는 길
    a = { x: a.x, y: a.y }; b = this.near(b.x, b.y); const out = []; if (!this.free(a.x, a.y)) { a = this.near(a.x, a.y); out.push(a); } if (this.clear(a, b)) return [...out, b]; const at = p => { let best = -1, bd = 1e9; const cx = p.x / G | 0, cy = p.y / G | 0; for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) { const i = y * GN + x; if (x < 0 || y < 0 || x >= GN || y >= GN || !this.grid[i]) continue; const d = Math.hypot((x + .5) * G - p.x, (y + .5) * G - p.y); if (d < bd) { bd = d; best = i; } } return best; };
    const s = at(a), e = at(b); if (s < 0 || e < 0) return [...out, b]; const g = new Float32Array(GN * GN).fill(1e9), from = new Int32Array(GN * GN).fill(-1), open = new Set([s]), hx = i => Math.hypot(i % GN - e % GN, (i / GN | 0) - (e / GN | 0)); g[s] = 0;
    while (open.size) { let c = -1, f = 1e9; for (const i of open) { const v = g[i] + hx(i); if (v < f) { f = v; c = i; } } if (c === e) break; open.delete(c); const cx = c % GN, cy = c / GN | 0; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const x = cx + dx, y = cy + dy, i = y * GN + x; if (!dx && !dy || x < 0 || y < 0 || x >= GN || y >= GN || !this.grid[i] || dx && dy && !(this.grid[cy * GN + x] && this.grid[y * GN + cx])) continue; const v = g[c] + Math.hypot(dx, dy); if (v < g[i]) { g[i] = v; from[i] = c; open.add(i); } } }
    if (from[e] < 0) return [...out, b]; const pts = [b]; for (let i = e; i >= 0; i = from[i]) pts.push({ x: (i % GN + .5) * G, y: ((i / GN | 0) + .5) * G }); pts.reverse(); let c = a, i = 0; while (i < pts.length) { let j = pts.length - 1; while (j > i && !this.clear(c, pts[j])) j--; out.push(pts[j]); c = pts[j]; i = j + 1; } return out;
  }

  /* ---------- 그리기: 움직이지 않는 그림 위에 움직이는 것을 얹는다. low면 효과를 줄인다 ---------- */
  under(g, t, low) {
    const m = this.map, img = this.img, s = Math.sin; g.imageSmoothingEnabled = true; g.drawImage(img, 0, 0);
    const strip = (x, y, w, h, f, n) => { for (let i = 0; i < h; i += n) { const k = Math.min(n, h - i); g.drawImage(img, x, y + i, w, k, x + f(i), y + i, w, k + .5); } };
    if (m.sea && !low) for (const [x0, y0, x1, y1, amp] of m.sea) { g.save(); g.beginPath(); if (m.id === 'beach') { g.moveTo(0, y0); g.lineTo(1024, y0); g.lineTo(1024, 400); g.quadraticCurveTo(700, 300, 512, 318); g.quadraticCurveTo(300, 320, 0, 400); } else { g.moveTo(0, 878); g.quadraticCurveTo(230, 838, 440, 892); g.lineTo(480, 1024); g.lineTo(0, 1024); g.moveTo(900, 1024); g.lineTo(830, 960); g.lineTo(650, 880); g.lineTo(760, 832); g.lineTo(1024, 868); g.lineTo(1024, 1024); } g.clip(); strip(x0, y0, x1 - x0, y1 - y0 + 70, i => s(t * 1.1 + i * .09) * amp * (.25 + i / (y1 - y0) * .8), 6); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 22; i++) { const a = Math.max(0, s(t * 1.4 + i * 2.1)) * .32; if (a < .03) continue; const px = m.id === 'beach' ? 512 + s(i * 7.3) * (60 + i * 16) : (i * 137) % 1024, py = m.id === 'beach' ? 165 + i * 8 : 900 + (i * 53) % 120; g.fillStyle = m.id === 'beach' ? `rgba(255,150,90,${a})` : `rgba(150,190,255,${a})`; g.fillRect(px + s(t + i) * 5, py, 18 + i % 4 * 7, 3); } g.restore(); }
    if (m.stars) { const [x, y, X, Y] = m.stars; g.fillStyle = '#fff'; for (let i = 0; i < 34; i++) { g.globalAlpha = .15 + .6 * Math.abs(s(t * .7 + i * 1.9)); g.fillRect(x + (i * 331) % X, y + (i * 83) % Y, 2.4, 2.4); } g.globalAlpha = 1; }
    if (m.clouds && !low) { for (let i = 0; i < 3; i++) { const x = ((i * 420 + t * 5) % 1300) - 180, y = 30 + i * 26; g.fillStyle = 'rgba(214,84,130,.3)'; g.fillRect(x, y, 130, 5); g.fillRect(x + 22, y - 5, 76, 5); g.fillRect(x + 40, y + 5, 100, 4); } }
    if (m.club) this.floor(g, t, low);
    if (m.fountain) { g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < (low ? 14 : 40); i++) { const k = (t * (.5 + i % 5 * .08) + i * .37) % 1, side = i % 2 ? 1 : -1, j = i % 4, x = 514 + side * (22 + j * 14 + k * (24 + j * 8)), y = 548 - 60 * Math.sin(k * Math.PI) * (1 - j * .12) + k * 66; g.fillStyle = `rgba(160,225,255,${.75 * (1 - k * .5)})`; g.fillRect(x, y, 3, 5); } for (let i = 0; i < 5; i++) { const k = (t * .35 + i / 5) % 1; g.strokeStyle = `rgba(150,215,255,${.4 * (1 - k)})`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(514 + s(i * 4) * 60, 612 + s(i * 9) * 14, 10 + k * 40, 4 + k * 13, 0, 0, 7); g.stroke(); } g.restore(); }
    if (!low) for (const [x, y, w, h] of m.flames || []) { g.save(); g.beginPath(); g.rect(x - w, y - h, w * 2, h - 6); g.clip(); strip(x - w - 6, y - h, w * 2 + 12, h - 6, i => s(t * 8 + i * .16 + x) * 4.5 * (1 - i / h) + s(t * 13 + i * .3) * 1.8 * (1 - i / h), 4); g.restore(); }
  }
  floor(g, t, low) { // 음악과 목소리에 반응하는 바닥
    const o = [512, 410], a = [62.3, 34], b = [-62.3, 34], b1 = this.beat; g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const k = Math.max(0, Math.sin(t * 2.6 + i * 1.3 - j * 1.7) * .5 + Math.sin(t * 1.3 + (i + j) * .9) * .5), h = (t * 26 + (i * 5 + j * 3) * 14) % 360; const x = o[0] + a[0] * i + b[0] * j, y = o[1] + a[1] * i + b[1] * j; g.fillStyle = `hsla(${h},95%,60%,${(.05 + k * .26) * (.75 + b1 * .7)})`; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x + a[0] - 2, y + a[1]); g.lineTo(x + a[0] + b[0], y + a[1] + b[1] - 2); g.lineTo(x + b[0] + 2, y + b[1]); g.fill(); } g.restore();
  }
  item(g, i) { g.save(); if (i.flip) { g.translate(i.x + i.w, i.y); g.scale(-1, 1); } else g.translate(i.x, i.y); g.fillStyle = 'rgba(12,4,24,.35)'; g.beginPath(); g.ellipse(i.w / 2, i.h - 5, i.w * .46, 9, 0, 0, 7); g.fill(); g.drawImage(fuImg, i.q[0], i.q[1], i.q[2], i.q[3], 0, 0, i.w, i.h); g.restore(); }
  over(g, t, low) {
    const m = this.map, s = Math.sin; g.save(); g.globalCompositeOperation = 'lighter';
    m.glow.forEach(([x, y, r, c, a], i) => { const k = a * (.86 + .14 * s(t * (m.fire && r > 140 ? 9 : 2.2) + i * 2)) * .8, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${k})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); });
    if (m.club && !low) for (let i = 0; i < 4; i++) { const x = 300 + i * 141, a = s(t * (.7 + i * .13) + i * 2) * .5, h = (t * 30 + i * 90) % 360, X = x + a * 520, q = g.createLinearGradient(x, 120, X, 700); q.addColorStop(0, `hsla(${h},100%,65%,.26)`); q.addColorStop(1, `hsla(${h},100%,60%,0)`); g.fillStyle = q; g.beginPath(); g.moveTo(x - 5, 110); g.lineTo(x + 5, 110); g.lineTo(X + 85, 720); g.lineTo(X - 85, 720); g.fill(); }
    if (m.fire) for (const [x, y, w, h] of m.flames) for (let i = 0; i < (low ? 3 : w > 50 ? 20 : 7); i++) { const u = (t * (.2 + i % 5 * .05) + i * .37) % 1; g.globalAlpha = 1 - u; g.fillStyle = i % 3 ? '#ffb347' : '#ffe08a'; const z = w > 50 ? 4 : 3; g.fillRect(x + s(i * 5) * w * .6 + s(t * 2 + i) * 14 * u, y - h * .55 - u * h * 1.5, z * (1 - u * .5), z * (1 - u * .5)); } g.globalAlpha = 1;
    if (m.firefly) for (let i = 0; i < (low ? 8 : 20); i++) { const a = Math.max(0, s(t * 1.3 + i * 2.3)), x = 120 + (i * 173) % 800 + s(t * .4 + i) * 40, y = 480 + (i * 97) % 420 + s(t * .6 + i * 3) * 24; g.fillStyle = `rgba(210,255,120,${a * .85})`; g.fillRect(x, y, 3.4, 3.4); g.fillStyle = `rgba(190,255,100,${a * .07})`; g.beginPath(); g.arc(x + 2, y + 2, 11, 0, 7); g.fill(); }
    if (m.dust && !low) for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(255,210,150,${.12 + .2 * Math.abs(s(t * .5 + i))})`; g.fillRect(150 + (i * 211) % 740 + s(t * .3 + i) * 30, 300 + (i * 131) % 420 + s(t * .25 + i * 2) * 26, 3, 3); } g.globalCompositeOperation = 'source-over';
    if (m.steam) for (const [x, y] of m.steam) for (let i = 0; i < 3; i++) { const u = (t * .35 + i / 3) % 1; g.fillStyle = `rgba(255,240,230,${.26 * (1 - u)})`; g.beginPath(); g.arc(x + s(t * 1.6 + i * 2) * 5 * u, y - u * 34, 3 + u * 5, 0, 7); g.fill(); }
    if (m.club) for (let i = 0; i < (low ? 3 : 7); i++) { const u = (t * .16 + i / 7) % 1; g.globalAlpha = Math.min(1, (1 - u) * 1.6) * .85; g.fillStyle = `hsl(${(i * 70 + t * 20) % 360},95%,75%)`; g.font = '700 26px system-ui,sans-serif'; g.fillText(i % 2 ? '♪' : '♫', (i % 2 ? 250 : 720) + s(t + i * 2) * 60, 430 - u * 190); } g.globalAlpha = 1;
    if (m.gulls && !low) { g.strokeStyle = 'rgba(40,20,60,.8)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const x = ((t * (22 + i * 5) + i * 410) % 1300) - 130, y = 66 + i * 26 + s(t * .8 + i) * 10, w = 5 * s(t * 6 + i); g.beginPath(); g.moveTo(x - 12, y - w); g.quadraticCurveTo(x - 5, y - 5, x, y); g.quadraticCurveTo(x + 5, y - 5, x + 12, y - w); g.stroke(); } }
    g.restore();
  }
}
