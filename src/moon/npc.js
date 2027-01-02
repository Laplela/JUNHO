// 마을 사람들: 직원, 손님, 사육사. 가볍게 만들어 여럿 세우고, 가까이 있을 때만 그린다
import * as T from 'three';
import { Batch, rng, clamp, lerp } from './kit.js';
const PI = Math.PI, SKIN = ['#fbd0b2', '#f3bd98', '#e0a27c', '#fddcc5'], HAIR = ['#3b2a26', '#2b2c33', '#6b4630', '#8a5a3c', '#c48a52'], TOPS = ['#f09ab4', '#8fd0c0', '#f7ce72', '#9cc3ec', '#c5a6ee', '#ffb08a', '#fff6e8', '#7f9fc2'], BOT = ['#4b5a78', '#6b5a50', '#d8c4a2', '#55606c', '#7a8f6a'];
export class Folk {
  constructor(mats, G) { this.mats = mats; this.G = G; this.L = []; this.geo = new Map(); this.r = rng(77); this.mat = mats.plain; }
  part(key, f) { if (!this.geo.has(key)) { const b = new Batch(this.mats); f(b); this.geo.set(key, b.geo('plain')); } const m = new T.Mesh(this.geo.get(key), this.mat); m.castShadow = key[0] === 'b'; return m; }
  // role: staff 직원, guest 손님. sit이면 앉은 모습
  add(x, y, z, yaw, o = {}) {
    const r = this.r, pick = L => L[r() * L.length | 0], k = { skin: pick(SKIN), hair: (h => o.hair || h)(pick(HAIR)), top: o.top || pick(TOPS), bot: o.bot || pick(BOT), cap: o.cap || '', girl: o.girl ?? r() < .5, sit: !!o.sit, apron: o.apron || '' }, id = Object.values(k).join('|'), g = new T.Group();
    g.add(this.part('b' + id, b => {
      const s = k.sit, h = s ? .42 : .62; for (const q of [-1, 1]) if (s) { b.beam('plain', [q * .09, h, .02], [q * .1, h - .02, .4], .075, k.bot, { seg: 8 }); b.beam('plain', [q * .1, h, .4], [q * .1, .06, .42], .06, k.skin, { seg: 8 }); b.rbox('plain', .12, .09, .22, .03, '#fff6ea', q * .1, .05, .47); } else if (!o.walk) { b.beam('plain', [q * .085, h, 0], [q * .09, .08, 0], .07, k.bot, { seg: 8 }); b.rbox('plain', .12, .09, .22, .03, '#5b4a44', q * .09, .045, .035); }
      b.cyl('plain', .15, k.girl && !s ? .25 : .19, .44, k.top, 0, h + .2, 0, { seg: 12 }); b.ball('plain', [.155, .1, .135], k.top, 0, h + .42, 0, { seg: 12 }); b.cyl('plain', .05, .055, .1, k.skin, 0, h + .5, 0, { seg: 8 }); if (k.apron) b.box('plain', .26, .34, .02, k.apron, 0, h + .17, .18);
      const H = h + .72; b.ball('plain', [.215, .22, .205], k.skin, 0, H, 0, { seg: 16 }); b.ball('plain', [.235, .2, .225], k.hair, 0, H + .07, -.035, { seg: 16 }); if (k.girl) { b.ball('plain', [.235, .27, .14], k.hair, 0, H - .08, -.12, { seg: 14 }); } for (const q of [-1, 1]) { b.ball('plain', [.027, .036, .016], '#2f2528', q * .082, H - .005, .196, { seg: 8 }); b.ball('plain', .009, '#ffffff', q * .075, H + .01, .211, { seg: 5 }); b.ball('plain', [.036, .02, .012], '#f6a48f', q * .125, H - .06, .178, { seg: 7 }); b.ball('plain', .035, k.skin, q * .215, H - .01, .01, { seg: 7 }); } b.ball('plain', [.035, .012, .012], '#c4605a', 0, H - .085, .196, { seg: 8 });
      if (k.cap) { b.ball('plain', [.243, .17, .235], k.cap, 0, H + .11, -.01, { seg: 16 }); b.box('plain', .26, .025, .17, k.cap, 0, H + .1, .25, { rx: .18 }); }
    }));
    const h = k.sit ? .42 : .62, arm = q => { const a = this.part('a' + k.top + k.skin, b => { b.beam('plain', [0, 0, 0], [0, -.2, 0], .058, k.top, { seg: 7 }); b.beam('plain', [0, -.18, 0], [0, -.36, .02], .045, k.skin, { seg: 7 }); b.ball('plain', .055, k.skin, 0, -.39, .02, { seg: 8 }); }); a.position.set(q * .18, h + .4, 0); a.rotation.z = q * .14; g.add(a); return a; }, n = { g, x, y, z, yaw, o, L: arm(1), R: arm(-1), ph: r() * 9, say: o.say || null, at: 0, home: [x, z, yaw], far: o.far || 70 };
    if (o.walk) { n.legs = [-1, 1].map(q => { const l = this.part('l' + k.bot, b => { b.beam('plain', [0, 0, 0], [0, -.52, 0], .07, k.bot, { seg: 8 }); b.rbox('plain', .12, .09, .22, .03, '#5b4a44', 0, -.57, .035); }); l.position.set(q * .088, .62, 0); g.add(l); return l; }); n.path = o.walk; n.s = r() * 200; let len = 0; n.seg = n.path.map((p, i) => { const q = n.path[(i + 1) % n.path.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); len += d; return d; }); n.len = len; }
    g.scale.setScalar(o.size || 1.02); g.position.set(x, y, z); g.rotation.y = yaw; g.visible = false; this.G.add(g); this.L.push(n); return n;
  }
  // 직원 동작은 기구 상태(act)로 정해진다
  update(t, dt, p, near) {
    let talk = null, td = 5, cd = 2.5; this.cur = null; for (const n of this.L) {
      if (n.path) { n.s = (n.s + dt * (n.o.v || 1)) % n.len; let s = n.s, i = 0; while (s > n.seg[i]) s -= n.seg[i++]; const a = n.path[i], b = n.path[(i + 1) % n.path.length], k = s / n.seg[i]; n.x = lerp(a[0], b[0], k); n.z = lerp(a[1], b[1], k); const yw = Math.atan2(b[0] - a[0], b[1] - a[1]); n.yaw += Math.atan2(Math.sin(yw - n.yaw), Math.cos(yw - n.yaw)) * Math.min(1, dt * 5); }
      const d = Math.hypot(n.x - p.x, n.z - p.z), v = d < n.far && Math.abs(n.y - p.y) < 30 && (!n.o.vis || n.o.vis()); if (n.g.visible !== v) n.g.visible = v; if (!v) continue; if (d < cd && Math.abs(n.y - p.y) < 1.8) { cd = d; this.cur = n; } const w = t + n.ph, A = n.act?.(t) || null; let yaw = n.yaw, L = 0, R = 0, Lz = .14, Rz = -.14, y = Math.sin(w * 1.8) * .006;
      if (A) { if (A.x != null) { n.x += (A.x - n.x) * Math.min(1, dt * 3); n.z += (A.z - n.z) * Math.min(1, dt * 3); } if (A.yaw != null) yaw = A.yaw; if (A.k === 'check') { L = -1.15 + Math.sin(w * 5) * .2; R = -1.15 - Math.sin(w * 5) * .2; y += Math.abs(Math.sin(w * 5)) * .02; } if (A.k === 'wave') { Rz = -2.5 + Math.sin(w * 9) * .35; } if (A.k === 'cheer') { Rz = -2.6 + Math.sin(w * 10) * .2; Lz = 2.6 - Math.sin(w * 10) * .2; y += Math.abs(Math.sin(w * 7)) * .07; } if (A.k === 'mic') { R = -1.9; } if (A.k === 'point') { R = -1.5; } }
      else if (n.legs) { const q = Math.sin(n.s * 4.6) * .55; n.legs[0].rotation.x = q; n.legs[1].rotation.x = -q; L = -q * .8; R = q * .8; y += Math.abs(Math.cos(n.s * 4.6)) * .025; }
      else if (n.o.eat) { R = -1.2 - Math.max(0, Math.sin(w * 1.3)) * 1.1; L = -.7; } else if (n.o.work) { L = -1.0 + Math.sin(w * 3) * .15; R = -1.0 - Math.sin(w * 3) * .15; } else if (d < 9 && n.say && Math.sin(w * .6) > .2) { Rz = -2.4 + Math.sin(w * 8) * .3; }
      if (!n.path && !A && !n.o.sit && d < 6) { const q = Math.atan2(p.x - n.x, p.z - n.z), e = Math.atan2(Math.sin(q - yaw), Math.cos(q - yaw)); yaw += clamp(e, -1, 1) * .8; } n.ry = (n.ry ?? yaw) + Math.atan2(Math.sin(yaw - (n.ry ?? yaw)), Math.cos(yaw - (n.ry ?? yaw))) * Math.min(1, dt * 6);
      n.g.position.set(n.x, n.y + y, n.z); n.g.rotation.y = n.ry; n.L.rotation.set(L, 0, Lz); n.R.rotation.set(R, 0, Rz); const li = n.line?.(t) || (n.say && n.say[Math.floor((t + n.ph) / 7) % n.say.length]); if (li && d < td && Math.abs(n.y - p.y) < 3) { td = d; talk = [n, li]; }
    } near(talk);
  }
}
