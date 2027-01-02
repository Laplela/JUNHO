// 식수대: 중앙광장과 산 정상. 한 곳에서 한 사람이 마을 하루에 두 번까지, 한 번에 갈증이 10씩 찬다
import * as T from 'three';
import { Batch, board, clamp } from './kit.js';
const MAX = 2, GAIN = 10;
const AT = [['중앙광장 식수대', 8, 21, Math.atan2(-8, 4)], ['산 정상 식수대', -57, -270, Math.atan2(-8, -2)]];
export class Wells {
  constructor(x) { Object.assign(this, x); this.L = []; this.busy = false; }
  build(mats, land, S) {
    AT.forEach(([n, x, z, ry], i) => {
      const y = land.at(x, z, 99), G = new T.Group(), b = new Batch(mats), c = i ? '#8fb4a8' : '#6fb7d8'; G.position.set(x, y, z); G.rotation.y = ry; land.solid({ x, z, r: .36, top: y + 1, bot: y - .5, low: 1 });
      b.cyl('stone', .5, .56, .1, '#e9dcc8', 0, .05, 0, { seg: 24 }); b.cyl('stone', .17, .24, .46, '#f6eee0', 0, .32, 0, { seg: 18 }); b.cyl('stone', .36, .2, .16, '#f6eee0', 0, .6, 0, { seg: 26 }); b.ring('plain', .35, .035, c, 0, .68, 0, { rx: Math.PI / 2, n: 30, seg: 8 }); b.cyl('lit', .32, .32, .01, '#a8e4f4', 0, .665, 0, { seg: 24 }); b.cyl('metal', .03, .035, .1, '#dfe6ec', 0, .71, -.16, { seg: 12 }); b.ball('metal', .035, '#eef2f4', 0, .765, -.155, { seg: 10 }); b.cyl('metal', .045, .045, .03, '#dfe6ec', .2, .6, .29, { rx: Math.PI / 2, seg: 14 });
      b.beam('metal', [0, .1, -.44], [0, 1.72, -.44], .035, '#8d96a0'); b.rbox('plain', .98, .46, .05, .03, '#ffffff', 0, 1.62, -.41); G.add(b.build()); const m = new T.Mesh(new T.PlaneGeometry(.92, .41), board(['마시는 물', '하루 2번까지'], '#2f8fc0', '#ffffff', 512, 228)); m.position.set(0, 1.62, -.38); G.add(m);
      // 물줄기: 마시는 동안만 나온다
      const p = [...Array(9)].map((_, k) => { const u = k / 8; return new T.Vector3(0, .77 + .2 * (1 - (2 * u - 1) ** 2) - u * .1, -.15 + u * .3); }), jet = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p), 14, .014, 6), new T.MeshBasicMaterial({ color: '#d4f3fb', transparent: true, opacity: .85 })); jet.visible = false; G.add(jet); S.add(G); this.L.push({ i, n, x, y, z, ry, jet, until: 0, stand: [x + Math.sin(ry) * .68, z + Math.cos(ry) * .68] });
    });
  }
  used() { const w = this.purse.w, d = this.life().clock().n; if (!w.dw || w.dw[0] !== d) w.dw = [d, 0, 0]; return w.dw; }
  left(q) { return Math.max(0, MAX - this.used()[1 + q.i]); }
  near(m) { return this.L.find(q => Math.hypot(q.x - m.x, q.z - m.z) < 1.9 && Math.abs(q.y - m.y) < 1.2); }
  async drink(q) {
    const m = this.me().m3, l = this.life(), n = l.n; if (this.busy || l.busy) return; if (!this.left(q)) return this.toast(`오늘은 ${q.n}에서 ${MAX}번 모두 마셨어요. 마을 시간으로 내일 다시 마실 수 있어요.`, 4); if (n[1] >= 99.5) return this.toast('지금은 목마르지 않아요.');
    this.busy = true; this.used()[1 + q.i]++; this.place(q.stand[0], q.stand[1], q.ry + Math.PI); this.gulp(q); const a = n[1]; this.play('drip'); for (let k = 1; k <= 10; k++) { await new Promise(r => setTimeout(r, 240)); if (k % 4 === 0) this.play('drip'); n[1] = clamp(n[1] + GAIN / 10, 0, 100); l.ui(); }
    this.busy = false; this.hold(false); this.purse.save(); this.play('ding'); this.toast(`시원해요! 물 ${Math.round(a)} → ${Math.round(n[1])} · ${this.left(q) ? `오늘 ${this.left(q)}번 더 마실 수 있어요` : '오늘 여기서는 모두 마셨어요'}.`, 3.5); this.draw();
  }
  on(q) { q.until = performance.now() + 2500; }
  tick() { const t = performance.now(); for (const q of this.L) { const v = t < q.until; if (q.jet.visible !== v) q.jet.visible = v; } }
}
