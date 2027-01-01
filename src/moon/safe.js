// 안전장치: 기구마다 자리 앞으로 내려오는 안전바, 몸에 매는 안전벨트, 배에서 입는 구명조끼
import * as T from 'three';
import { lerp, clamp, Batch } from './kit.js';
// 이 기구는 무엇으로 몸을 지키나
export const KIND = { coaster: 'bar', spin: 'bar', drop: 'over', viking: 'lap', cup: 'lap', wheel: 'lap', cable: 'lap', train: 'lap', flume: 'lap', carousel: 'belt', slide: 'belt', yacht: 'vest', raft: 'vest', capsule: 'cap' };
export const WORN = { belt: '안전벨트', vest: '구명조끼' };
export const gearOf = c => c.type === 'bike' ? '' : c.type === 'boat' ? 'vest' : 'belt';
// 자리마다 안전바를 단다. 올라가 있다가 출발 15초 전에 내려온다
export function fit(rides, mats) {
  const mk = f => { const b = new Batch(mats); f(b); return b.build({ shadow: false }); };
  const lap = mk(b => { b.tube('metal', [[-.25, 0, 0], [-.25, .1, .2], [-.24, .27, .44], [.24, .27, .44], [.25, .1, .2], [.25, 0, 0]], .022, '#dfe6ec', { n: 40, seg: 6 }); b.cyl('plain', .05, .05, .4, '#e5533f', 0, .27, .44, { rz: Math.PI / 2, seg: 10 }); for (const s of [-.25, .25]) b.ball('metal', .035, '#8c98a5', s, 0, 0, { seg: 8 }); });
  const over = mk(b => { for (const s of [-1, 1]) b.tube('plain', [[s * .2, 0, 0], [s * .21, .06, .2], [s * .19, -.1, .4], [s * .15, -.42, .43], [s * .1, -.66, .38]], .05, '#e77f9b', { n: 18, seg: 7 }); b.cyl('plain', .045, .045, .36, '#3b4450', 0, -.42, .46, { rz: Math.PI / 2, seg: 9 }); b.rbox('metal', .2, .1, .08, .02, '#dfe6ec', 0, -.64, .38); });
  for (const q of rides) { q.safe = KIND[q.kind] || 'lap'; q.lock = 0; q.lk = []; if (q.safe !== 'lap' && q.safe !== 'over') continue; for (const s of q.seats) { const g = (q.safe === 'lap' ? lap : over).clone(); g.position.set(0, q.safe === 'lap' ? -.02 : .88, q.safe === 'lap' ? -.1 : -.16); s.add(g); q.lk.push(g); } }
}
// t는 출발 시각에서 잰 초. 도착해 멈추면 다시 올라간다
export const shut = (q, t) => t > (q.shut ?? -15) && t < q.run - .3;
export function locks(rides, state, C, dt) {
  for (const q of rides) { const want = shut(q, state(q)) ? 1 : 0; q.lock += clamp(want - q.lock, -dt / 1.1, dt / 1.3); if (!q.lk.length) continue; const d = Math.hypot(q.gate[0] - C.x, q.gate[2] - C.z), on = d < 70 || want && d < 260, k = q.lock * q.lock * (3 - 2 * q.lock), a = lerp(q.safe === 'lap' ? -1.2 : -2, 0, k); for (const g of q.lk) { g.visible = on; g.rotation.x = a; } }
}

/* 몸에 걸치는 것: 그 사람 몸통 둘레를 재서 꼭 맞게 만든다 */
const M = {}; const mat = (c, two) => M[c] ||= new T.MeshLambertMaterial({ color: c, side: two ? T.DoubleSide : T.FrontSide });
function around(b) { // 높이마다 몸통 둘레
  const p = b.K.geo.attributes.position, R = b.R, sh = Math.abs(R.X(R.an.sh[1][0])) * 1.02, lo = R.hip - .02, hi = Math.min(R.Y(R.an.sh[0][1]), R.P.head[1]), NY = 7, NA = 24, r = [...Array(NY)].map(() => new Float32Array(NA).fill(.1)); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(x) > sh || y < lo - .05 || y > hi + .05) continue; const f = (y - lo) / (hi - lo) * (NY - 1), a = (Math.atan2(x, z) / Math.PI / 2 + 1) % 1 * NA, d = Math.hypot(x, z); for (let j = Math.max(0, Math.floor(f)); j <= Math.min(NY - 1, Math.ceil(f)); j++) for (const q of [Math.floor(a), Math.floor(a) + 1]) { const s = r[j]; if (d > s[q % NA]) s[q % NA] = d; } }
  for (const s of r) { const c = s.slice(); for (let i = 0; i < NA; i++) s[i] = Math.max(c[i], (c[(i + 1) % NA] + c[(i + NA - 1) % NA]) / 2); }
  return { lo, hi, at(v, a, k = 0) { const f = clamp(v) * (NY - 1), j = Math.min(NY - 2, f | 0), q = ((a / Math.PI / 2 + 2) % 1) * NA, i = q | 0, w = q - i, g = s => lerp(s[i % NA], s[(i + 1) % NA], w), d = lerp(g(r[j]), g(r[j + 1]), f - j) + k; return new T.Vector3(Math.sin(a) * d, lerp(lo, hi, clamp(v)), Math.cos(a) * d); } };
}
const sheet = (f, n, m) => { const p = [], id = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const v = f(i / n, j / m); p.push(v.x, v.y, v.z); if (i < n && j < m) { const a = i * (m + 1) + j, b = a + m + 1; id.push(a, b, a + 1, a + 1, b, b + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g; };
function make(b, k) {
  const A = around(b), g = new T.Group(), P = b.R.P, C = P.chest, add = (geo, c, two) => { const m = new T.Mesh(geo, mat(c, two)); g.add(m); return m; }, PI = Math.PI, band = (v0, v1, a0, a1, c, e = .03, n = 30) => add(sheet((u, v) => A.at(lerp(v0, v1, v), lerp(a0, a1, u), e), n, 5), c, 1), strap = (pts, r, c) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 26, r, 6), c);
  if (k === 'vest') { band(.1, .86, .12, PI * 2 - .12, '#ff7a2f', .045, 40); for (const s of [-1, 1]) band(.1, .98, s * .12, s * .95, '#ff8d45', .062, 8); for (const v of [.3, .58]) { band(v - .045, v + .045, .1, PI * 2 - .1, '#fff3c4', .07, 40); const q = A.at(v, 0, .07), m = add(new T.BoxGeometry(.13, .05, .03), '#2f3742'); m.position.copy(q); } for (const s of [-1, 1]) strap([A.at(.86, s * .6, .05), A.at(1, s * 1, .035).add(new T.Vector3(0, .05, 0)), A.at(.86, s * 2.5, .05)], .04, '#ff7a2f'); }
  else { band(.02, .16, -1.5, 1.5, '#2f3742', .035, 24); const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push(A.at(lerp(.95, .1, u), lerp(-.95, .95, u), .035)); } add(sheet((u, v) => { const q = lerp(0, 10, u), i = Math.min(9, q | 0), p = pts[i].clone().lerp(pts[i + 1], q - i); p.y += (v - .5) * .085; return p; }, 20, 2), '#2f3742', 1); const m = add(new T.BoxGeometry(.1, .08, .04), '#e5533f'); m.position.copy(A.at(.1, .95, .05)); }
  g.position.set(-C[0], -C[1], 0); return g;
}
export function dress(m, k) { // k가 바뀔 때만 새로 만든다
  const b = m.body, key = k && b.K ? k + b.kind : ''; if (m.sgK === key) return; if (m.sg) { m.sg.removeFromParent(); m.sg.traverse(o => o.geometry?.dispose()); m.sg = null; } m.sgK = key; if (key) { m.sg = make(b, k); b.b.chest.add(m.sg); }
}
