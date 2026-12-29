import * as T from 'three';
import { IMG, MAPS } from './maps.js';

const { w: IW, h: IH, f: F } = IMG, FAR = 60;
const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// 배경 그림: 시간대 색, 물결/나뭇잎/불꽃 움직임, 지하철 창밖
const GRADE = `
uniform vec3 tint;uniform float keep,sat,gain;
vec3 grade(vec3 c){float l=dot(c,vec3(.3,.59,.11));vec3 g=mix(vec3(l),c,sat)*tint*gain;return mix(g,c,keep*smoothstep(.72,.98,max(c.r,max(c.g,c.b))));}`;
const fs = `
uniform sampler2D map,glass,pano;uniform float t,train;uniform vec4 reg[4];uniform vec3 kind[4];varying vec2 vUv;${GRADE}
void main(){
  vec2 p=vec2(vUv.x*${IW}.,(1.-vUv.y)*${IH}.),d=vec2(0.);float flick=0.;vec3 o0=texture2D(map,vUv).rgb;float sat0=max(o0.r,max(o0.g,o0.b))-min(o0.r,min(o0.g,o0.b));
  for(int i=0;i<4;i++){vec4 r=reg[i];if(r.z<=r.x)continue;
    vec2 a=smoothstep(r.xy,r.xy+kind[i].z,p)*(1.-smoothstep(r.zw-kind[i].z,r.zw,p));float m=a.x*a.y;if(kind[i].x<1.5)m*=smoothstep(.03,.2,o0.b-o0.r);else if(kind[i].x<2.5)m*=smoothstep(.1,.3,sat0);else if(kind[i].x>3.5)m*=1.;
    if(kind[i].x<1.5||kind[i].x>3.5)d+=m*kind[i].y*vec2(sin(p.y*.22+t*1.6)+sin(p.y*.09-t*1.1+p.x*.02),.5*sin(p.x*.05+t*1.3+p.y*.1));
    else if(kind[i].x<2.5)d+=m*kind[i].y*vec2(sin(t*.9+p.x*.013+p.y*.02)+.5*sin(t*1.9+p.y*.05+p.x*.04),.6*sin(t*1.1+p.x*.03));
    else{d+=m*kind[i].y*vec2(sin(p.y*.09-t*9.)*1.2+sin(p.y*.05-t*6.),sin(p.x*.08+t*7.)*1.5);flick+=m*(.1*sin(t*11.)+.07*sin(t*17.3));}
  }
  vec3 c=texture2D(map,vUv+vec2(d.x/${IW}.,-d.y/${IH}.)).rgb;
  if(train>.5){float g=texture2D(glass,vUv).r;float side=p.x<836.?1.:-1.;vec2 u=vec2(p.x/920.+side*t*.07,1.-clamp((p.y-140.)/380.,.004,.996));
    vec3 o=texture2D(pano,u).rgb;float post=smoothstep(.985,1.,sin(p.x*.004*side+t*3.1));c=mix(c,mix(o,o*.45,post*.6),g);}
  gl_FragColor=vec4(grade(c*(1.+flick)),1.);
  #include <colorspace_fragment>
}`;
const occFs = `uniform sampler2D map,mask;varying vec2 vUv;${GRADE}void main(){float a=texture2D(mask,vUv).r;if(a<.03)discard;gl_FragColor=vec4(grade(texture2D(map,vUv).rgb),a);
#include <colorspace_fragment>
}`;
export const TIMES = {
  auto: ['그림 그대로', [1, 1, 1], 1, 1, 0], morning: ['아침', [1.0, 1.02, 1.1], .95, 1.06, 0], day: ['낮', [1.04, 1.03, 1], 1.02, 1.1, 0],
  sunset: ['노을', [1.12, .88, .76], 1.05, .95, .4], night: ['밤', [.5, .58, .95], .8, .72, .9],
};

export class World {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.info.autoReset = true;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(45, 1, .1, 200); this.cam.rotation.order = 'YXZ';
    this.hemi = new T.HemisphereLight('#fff', '#888', 2); this.sun = new T.DirectionalLight('#fff', 2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); this.sun.shadow.radius = 6; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .02;
    const sc = this.sun.shadow.camera; sc.left = sc.bottom = -6; sc.right = sc.top = 6; sc.far = 40;
    this.fill = new T.DirectionalLight('#fff', .8); this.fill.position.set(0, 3, 6); this.scene.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    const flat = { depthTest: false, depthWrite: false, toneMapped: false };
    this.u = { map: { value: null }, glass: { value: null }, pano: { value: null }, t: { value: 0 }, train: { value: 0 }, reg: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, kind: { value: [0, 1, 2, 3].map(() => new T.Vector3()) }, tint: { value: new T.Vector3(1, 1, 1) }, keep: { value: 0 }, sat: { value: 1 }, gain: { value: 1 } };
    this.bg = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: fs, ...flat })); this.bg.renderOrder = -10; this.bg.frustumCulled = false;
    this.floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: .42, depthWrite: false })); this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true; this.floor.renderOrder = -5;
    this.scene.add(this.bg, this.floor); this.extra = new T.Group(); this.scene.add(this.extra);
    this.yaw = this.pitch = 0; this.zoom = 1; this.want = { yaw: 0, pitch: 0, zoom: 1.12 }; this.time = 'auto'; this.shake = 0;
  }
  // 그림 픽셀 + 그 깊이의 축척 -> 공간 좌표
  at(x, y, s, out = new T.Vector3()) { return out.set((x - IW / 2) / s, this.H - (y - this.map.yh) / s, -F / s); }
  onFloor(x, y, out) { return this.at(x, y, Math.max(8, this.map.k * (y - this.map.yh)), out); }
  async load(id) {
    const m = MAPS.find(x => x.id === id) || MAPS[0], tick = this.tick = (this.tick || 0) + 1;
    const tex = u => new T.TextureLoader().loadAsync(u);
    const jobs = [tex(`map/${m.id}.webp`), m.mask ? tex(`map/${m.id}_mask.webp`) : null];
    if (m.id === 'subway') jobs.push(tex('map/subway_glass.webp'), tex('map/pano.webp'));
    const [map, mask, glass, pano] = await Promise.all(jobs);
    if (tick !== this.tick) { [map, mask, glass, pano].forEach(x => x?.dispose()); return false; }
    this.clear(); this.map = m; this.H = 1 / m.k;
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; map.generateMipmaps = true;
    if (pano) { pano.colorSpace = T.SRGBColorSpace; pano.wrapS = T.RepeatWrapping; }
    Object.assign(this, { tex: [map, mask, glass, pano].filter(Boolean) });
    this.u.map.value = map; this.u.glass.value = glass || null; this.u.pano.value = pano || null; this.u.train.value = pano ? 1 : 0;
    for (let i = 0; i < 4; i++) { const g = m.move?.[i]; this.u.reg.value[i].set(...(g ? g.slice(0, 4) : [0, 0, 0, 0])); this.u.kind.value[i].set(...(g ? g.slice(4) : [0, 0, 1])); }
    this.bg.scale.set(IW * FAR / F, IH * FAR / F, 1); this.bg.position.set(0, this.H + (m.yh - IH / 2) * FAR / F, -FAR);
    this.q = m.floor.map(p => this.onFloor(p[0], p[1]));
    this.center = this.uv(.5, .5); const L = m.light;
    this.sun.target.position.copy(this.center); this.fill.target.position.copy(this.center); this.fill.position.set(0, this.H + .5, 2); this.sun.position.copy(this.center).add(new T.Vector3(...L.dir).normalize().multiplyScalar(14));
    for (const o of m.occ || []) this.occluder(o, map, mask);
    this.setTime(this.time); this.lookAtPx(IW / 2, IH * .55, true); this.fit();
    return true;
  }
  clear() { this.extra.traverse(o => { if (o.isMesh || o.isPoints) { o.geometry.dispose(); o.material.map?.dispose?.(); o.material.dispose(); } }); this.extra.clear(); this.tex?.forEach(t => t.dispose()); this.tex = null; }
  occluder([x0, y0, x1, y1, s], map, mask) {
    const g = new T.PlaneGeometry(1, 1), uv = g.attributes.uv; g.scale((x1 - x0) / s, (y1 - y0) / s, 1);
    for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) ? x1 : x0) / IW, 1 - (uv.getY(i) ? y0 : y1) / IH);
    const { tint, keep, sat, gain } = this.u, o = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { map: { value: map }, mask: { value: mask }, tint, keep, sat, gain }, vertexShader: vs, fragmentShader: occFs, transparent: true, depthWrite: false }));
    this.at((x0 + x1) / 2, (y0 + y1) / 2, s, o.position); o.renderOrder = 20; this.extra.add(o);
  }
  // 그림 속 네모(TV, 칠판, 전광판)에 화면을 붙인다. 순서: 왼위, 오른위, 오른아래, 왼아래
  screen(quad, cw, ch, opt = {}) {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace;
    const N = 8, g = new T.PlaneGeometry(1, 1, N, N), p = g.attributes.position, S = F / (FAR * .99), a = new T.Vector3();
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = .5 - p.getY(i), mx = (k) => (quad[0][k] * (1 - u) + quad[1][k] * u) * (1 - v) + (quad[3][k] * (1 - u) + quad[2][k] * u) * v; this.at(mx(0), mx(1), S, a); p.setXYZ(i, a.x, a.y, a.z); }
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: tx, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: opt.opacity ?? 1 })); m.renderOrder = -9; m.frustumCulled = false; this.extra.add(m);
    return { ctx: c.getContext('2d'), c, mesh: m, touch: () => { tx.needsUpdate = true; } };
  }
  uv(u, v, out = new T.Vector3()) { const q = this.q; for (const k of ['x', 'y', 'z']) out[k] = (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v; return out; }
  toUV(x, z) { // 공간 -> 공용 좌표
    let u = .5, v = .5; const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < 12; i++) { this.uv(u, v, a); this.uv(u + .01, v, b); this.uv(u, v + .01, c); const j1 = (b.x - a.x) * 100, j2 = (c.x - a.x) * 100, j3 = (b.z - a.z) * 100, j4 = (c.z - a.z) * 100, D = j1 * j4 - j2 * j3 || 1e-6, ex = x - a.x, ez = z - a.z; u += (j4 * ex - j2 * ez) / D; v += (-j3 * ex + j1 * ez) / D; }
    return [Math.min(1, Math.max(0, u)), Math.min(1, Math.max(0, v))];
  }
  seat(i) { const l = this.map.seats, s = l[i % l.length]; return { pos: this.at(s[0], s[1], s[2]), yaw: s[3] * Math.PI / 180, lift: s[4] || 0 }; }
  setTime(k) { this.time = TIMES[k] ? k : 'auto'; const [, c, sat, gain, keep] = TIMES[this.time], L = this.map.light, col = new T.Color(...c);
    this.goal = { tint: new T.Vector3(...c), sat, gain, keep }; this.hemi.color.set(L.sky).multiply(col); this.hemi.groundColor.set(L.ground).multiply(col); this.hemi.intensity = L.amb * gain * 1.3; this.fill.color.set(L.sky).multiply(col); this.fill.intensity = L.amb * .55 * gain; this.sun.color.set(L.sun).multiply(col); this.sun.intensity = 1.25 * L.sunI * (this.time === 'night' ? .55 : 1); }
  lookAtPx(x, y, now) { this.want.yaw = -Math.atan2(x - IW / 2, F); this.want.pitch = -Math.atan2(y - IH / 2, F); if (now) { this.yaw = this.want.yaw; this.pitch = this.want.pitch; } }
  lookAt(p) { const d = -p.z || 1; this.want.yaw = -Math.atan2(p.x, d); this.want.pitch = Math.atan2(p.y - this.H, Math.hypot(p.x, d)) + Math.atan2(IH / 2 - this.map.yh, F); }
  resize(w, h, dpr) { this.vw = w; this.vh = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  // 시야가 그림 밖으로 나가지 않게 맞춘다
  fit() {
    const w = this.want, asp = this.cam.aspect || 1, y0 = -this.map.yh, y1 = IH - this.map.yh, X = IW / 2;
    const cap = Math.min(2 * Math.atan(IH / 2 / F), 2 * Math.atan(X / F / asp)) * .985;
    w.zoom = Math.min(4, Math.max(1, w.zoom)); let fov = cap / w.zoom;
    for (let n = 0; n < 14; n++) {
      const ty = Math.tan(fov / 2), tx = ty * asp, sh = -(IH / 2 - this.map.yh) / F; let L = 1e9, R = -1e9, U = 1e9, D = -1e9;
      const cy = Math.cos(w.yaw), sy = Math.sin(w.yaw), cp = Math.cos(w.pitch), sp = Math.sin(w.pitch);
      for (const i of [-1, 1]) for (const j of [-1, 1]) { const a = i * tx, b = j * ty + sh, y = b * cp + sp, z = b * sp - cp, X2 = a * cy + z * sy, Z2 = -a * sy + z * cy, px = F * X2 / -Z2, py = -F * y / -Z2; L = Math.min(L, px); R = Math.max(R, px); U = Math.min(U, py); D = Math.max(D, py); }
      const ox = L < -X ? -X - L : R > X ? X - R : 0, oy = U < y0 ? y0 - U : D > y1 ? y1 - D : 0;
      if (Math.abs(ox) < .5 && Math.abs(oy) < .5) break;
      if ((L < -X && R > X) || (U < y0 && D > y1) || n > 9) fov *= .985;
      w.yaw -= ox / F * .9; w.pitch -= oy / F * .9;
    }
    this.fov = fov;
  }
  px(p, out) { out.copy(p).project(this.cam); return { x: (out.x + 1) / 2 * this.vw, y: (1 - out.y) / 2 * this.vh, z: out.z }; }
  floorHit(cx, cy) { const n = new T.Vector2(cx / this.vw * 2 - 1, 1 - cy / this.vh * 2), rc = this.rc || (this.rc = new T.Raycaster()); rc.setFromCamera(n, this.cam); const d = rc.ray.direction; if (d.y > -.02) return null; return rc.ray.origin.clone().addScaledVector(d, -this.H / d.y); }
  frame(dt) {
    if (!this.map) return; const k = 1 - Math.exp(-7 * dt), u = this.u, g = this.goal;
    this.fit(); this.yaw += (this.want.yaw - this.yaw) * k; this.pitch += (this.want.pitch - this.pitch) * k; this.curFov = this.curFov ? this.curFov + (this.fov - this.curFov) * k : this.fov;
    u.t.value += dt; const s = 1 - Math.exp(-1.6 * dt); u.tint.value.lerp(g.tint, s); for (const n of ['sat', 'gain', 'keep']) u[n].value += (g[n] - u[n].value) * s;
    const T0 = u.t.value, sh = this.map.id === 'subway' ? .0011 : 0;
    this.cam.position.set(0, this.H, 0); this.cam.rotation.set(this.pitch + sh * Math.sin(T0 * 13), this.yaw + sh * Math.sin(T0 * 7.3), 0); // 렌즈를 세로로 옮겨 수직선이 기울지 않게 한다
    const nr = .15, ty = Math.tan(this.curFov / 2) * nr, tx = ty * this.cam.aspect, vs = -(IH / 2 - this.map.yh) / F * nr;
    this.cam.projectionMatrix.makePerspective(-tx, tx, ty + vs, -ty + vs, nr, 200); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.r.render(this.scene, this.cam);
  }
}
