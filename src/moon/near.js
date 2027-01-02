// 내 캐릭터 둘레만 자세히 그리기. 맵은 처음에 받은 그대로 모두 들고 있고, 거리에 따라 그리는 양만 바꾼다
import * as T from 'three';
import { LOD } from './kit.js';
/* 바뀐 것만 자리를 다시 셈한다: 안 보이는 것은 건너뛰고, 다시 보일 때 그 자리에서 맞춘다 */
let on = false; export function thrifty() {
  if (on) return; on = true; const P = T.Object3D.prototype, old = P.updateMatrixWorld;
  // 중간에 자리를 물어본 것은 다음 차례에 다시 맞추고, 정말 달라졌을 때만 딸린 것에 알린다
  const ow = P.updateWorldMatrix; P.updateWorldMatrix = function (a, b) { this._d = true; return ow.call(this, a, b); };
  P.updateMatrixWorld = function (force) {
    if (!force && !this.visible && this.parent) return; const p = this.parent;
    if (this.matrixWorldAutoUpdate !== true || !this.matrixAutoUpdate) { old.call(this, true); this._v = (this._v || 0) + 1; return; }
    const a = this.position, q = this.quaternion, s = this.scale, pv = p ? p._v || 0 : 0; let c = this._c;
    if (force || this._d || !c || this._p !== p || this._pv !== pv || c[0] !== a.x || c[1] !== a.y || c[2] !== a.z || c[3] !== q._x || c[4] !== q._y || c[5] !== q._z || c[6] !== q._w || c[7] !== s.x || c[8] !== s.y || c[9] !== s.z) {
      let ch = !c; c ||= this._c = new Float64Array(26); c[0] = a.x; c[1] = a.y; c[2] = a.z; c[3] = q._x; c[4] = q._y; c[5] = q._z; c[6] = q._w; c[7] = s.x; c[8] = s.y; c[9] = s.z;
      this.matrix.compose(a, q, s); if (p) this.matrixWorld.multiplyMatrices(p.matrixWorld, this.matrix); else this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = this._d = false; this._p = p; this._pv = pv; const e = this.matrixWorld.elements; for (let i = 0; i < 16; i++) if (c[10 + i] !== e[i]) { c[10 + i] = e[i]; ch = true; } if (ch) this._v = (this._v || 0) + 1;
    }
    const k = this.children; for (let i = 0; i < k.length; i++) k[i].updateMatrixWorld(force);
  };
}
/* 먼 모양: 둥근 모서리와 나사처럼 화면에서 두 점도 안 되는 것을 뺀 모양을 같은 덩어리 뒤쪽에 붙여 두고, 멀면 그쪽을 그린다 */
export class Near {
  constructor(S) {
    const use = new Map(); S.traverse(o => { if (o.geometry) use.set(o.geometry, (use.get(o.geometry) || 0) + 1); }); this.L = []; this.i = 0; const c = new T.Vector3();
    S.updateMatrixWorld(true); const wide = []; S.traverse(o => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return; const g = o.geometry, u = g.userData.lo; if (use.get(g) > 1) return; if (!g.boundingSphere) g.computeBoundingSphere(); const r = g.boundingSphere.radius; if (r > 55 && g.index?.count > 24000 && !o.material.transparent && !o.children.length) return void wide.push(o); if (!(r < 400)) return; const q = { o, g, r, s: -1, far: false, off: false };
      if (u && g.index && g.index.count > 900 && !o.material.transparent) { const a = g.index.array, N = a.length, M = u.idx.length, b = new (g.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(N + M); b.set(a); b.set(u.idx, N); g.setIndex(new T.BufferAttribute(b, 1)); g.setDrawRange(0, N); q.n = N; q.cut = u.cut; q.end = u.end; } delete g.userData.lo; this.slim(g); this.L.push(q); }); for (const o of wide) this.tiles(o);
  }
  // 레일처럼 길게 이어진 큰 덩어리는 64m 칸으로 나눠, 보이는 칸만 그리고 먼 칸은 단순하게 그린다
  tiles(o) {
    const g = o.geometry, P = g.attributes.position.array, a = g.index.array, u = g.userData.lo, by = new Map(), cell = (x, y, z) => { const K = Math.floor((P[x * 3] + P[y * 3] + P[z * 3]) / 192) * 4096 + Math.floor((P[x * 3 + 2] + P[y * 3 + 2] + P[z * 3 + 2]) / 192); let c = by.get(K); if (!c) by.set(K, c = { f: [], l: [], cut: [], end: [] }); return c; };
    for (let i = 0; i < a.length; i += 3) cell(a[i], a[i + 1], a[i + 2]).f.push(a[i], a[i + 1], a[i + 2]);
    if (u) { let i = 0; u.end.forEach((e, k) => { for (; i < e; i += 3) { const I = u.idx, c = cell(I[i], I[i + 1], I[i + 2]); c.l.push(I[i], I[i + 1], I[i + 2]); if (c.at === k) c.end[c.end.length - 1] = c.l.length; else { c.at = k; c.cut.push(u.cut[k]); c.end.push(c.l.length); } } }); } delete g.userData.lo;
    for (const c of by.values()) { if (!c.f.length) continue; const b = new T.BufferGeometry(); for (const k in g.attributes) b.setAttribute(k, g.attributes[k]); const N = c.f.length, A = new Uint32Array(N + c.l.length); A.set(c.f); A.set(c.l, N); b.setIndex(new T.BufferAttribute(A, 1)); b.setDrawRange(0, N); const B = new T.Box3(), v = new T.Vector3(); for (const i of c.f) B.expandByPoint(v.fromArray(P, i * 3)); b.boundingSphere = B.getBoundingSphere(new T.Sphere());
      const m = new T.Mesh(b, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.name = o.name; o.add(m); m.updateMatrixWorld(true); const q = { o: m, g: b, r: b.boundingSphere.radius, far: false, off: false }; if (u) { q.n = N; q.cut = c.cut; q.end = c.end; } this.L.push(q); }
    for (const q of o.children) { q.geometry.userData.batch = true; this.slim(q.geometry); } const none = new T.BufferGeometry(); none.boundingSphere = new T.Sphere(); o.geometry = none; o.layers.mask = 0; o.userData.tiles = by.size;
  }
  // 그래픽 메모리로 넘어간 모양은 본체 메모리의 사본을 비운다
  slim(g) { if (!g.userData.batch) return; const f = function () { this.array = new this.array.constructor(0); }; for (const k in g.attributes) g.attributes[k].onUpload(f); g.index?.onUpload(f); }
  // 한 번에 조금씩 돌아가며 살핀다
  tick(C, lvl, all) {
    const p = C.position, L = this.L, N = all ? L.length : Math.ceil(L.length / 12), z = Math.tan(C.fov * .00872665) / .5206, k = .0013 * [1, 1.25, 1.6, 2][lvl] * z, D = [55, 45, 36, 28][lvl] / z;
    for (let j = 0; j < N; j++) {
      const q = L[this.i = (this.i + 1) % L.length], o = q.o; if (!o.visible || !o.parent) continue; const e = o.matrixWorld.elements, b = q.g.boundingSphere.center, x = e[0] * b.x + e[4] * b.y + e[8] * b.z + e[12] - p.x, y = e[1] * b.x + e[5] * b.y + e[9] * b.z + e[13] - p.y, w = e[2] * b.x + e[6] * b.y + e[10] * b.z + e[14] - p.z, R = q.r * Math.sqrt(Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10])), d = Math.sqrt(x * x + y * y + w * w) - R;
      const off = d > 20 && R < d * k; if (off !== q.off) { q.off = off; if (off) { q.m = o.layers.mask; o.layers.mask = 0; } else o.layers.mask = q.m; }
      if (!q.n || off) continue; if (d < (q.far ? D - 4 : D)) { if (q.far) { q.far = false; q.g.setDrawRange(0, q.n); } continue; }
      const c = d * k; let a = 0, h = q.cut.length; while (a < h) { const m = a + h >> 1; q.cut[m] > c ? a = m + 1 : h = m; } q.far = true; q.g.setDrawRange(q.n, a ? q.end[a - 1] : 0);
    }
  }
}
