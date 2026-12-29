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
  vec2 p=vec2(vUv.x*${IW}.,(1.-vUv.y)*${IH}.),d=vec2(0.);float flick=0.;vec3 o0=texture2D(map,vUv).rgb;
  for(int i=0;i<4;i++){vec4 r=reg[i];if(r.z<=r.x)continue;
    vec2 a=smoothstep(r.xy,r.xy+kind[i].z,p)*(1.-smoothstep(r.zw-kind[i].z,r.zw,p));float m=a.x*a.y;if(kind[i].x<1.5)m*=smoothstep(.03,.2,o0.b-o0.r);
    if(kind[i].x<1.5||kind[i].x>3.5)d+=m*kind[i].y*vec2(sin(p.y*.22+t*1.6)+sin(p.y*.09-t*1.1+p.x*.02),.5*sin(p.x*.05+t*1.3+p.y*.1));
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
    this.want = { x: IW / 2, y: IH / 2, zoom: innerWidth < innerHeight ? 1 : 1.12 }; this.cx = IW / 2; this.cy = IH / 2; this.vis = IH; this.time = 'auto'; this.shake = 0;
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
    this.rows = m.floor.map(([y, l, r]) => { const a = this.onFloor(l, y).clone(), b = this.onFloor(r, y).clone(); return { z: a.z, l: a.x, r: b.x }; });
    this.blocks = (m.block || []).map(([x, y, r]) => { const p = this.onFloor(x, y).clone(); return { x: p.x, z: p.z, r }; });
    this.center = this.uv(.5, .6); const reach = Math.min(11, Math.max(5, Math.abs(this.rows[0].z - this.rows[this.rows.length - 1].z) * .62)), sc = this.sun.shadow.camera; sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.updateProjectionMatrix(); const L = m.light;
    this.sun.target.position.copy(this.center); this.fill.target.position.copy(this.center); this.fill.position.set(0, this.H + .5, 2); this.sun.position.copy(this.center).add(new T.Vector3(...L.dir).normalize().multiplyScalar(14));
    for (const o of m.occ || []) this.occluder(o, map, mask);
    this.setTime(this.time); this.lookAtPx(IW / 2, IH * .55, true);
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
  // 공용 좌표(0~1) <-> 이 맵의 바닥. 바닥은 앞뒤 거리(z)마다 좌우 폭이 정해져 있어 역변환도 정확하다
  edge(z) { const r = this.rows; let i = 0; while (i < r.length - 2 && z > r[i + 1].z) i++; const a = r[i], b = r[i + 1], k = Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z))); return [a.l + (b.l - a.l) * k, a.r + (b.r - a.r) * k]; }
  uv(u, v, out = new T.Vector3()) { const r = this.rows, z = r[0].z + (r[r.length - 1].z - r[0].z) * v, [l, q] = this.edge(z); return out.set(l + (q - l) * u, 0, z); }
  toUV(x, z) { const r = this.rows, z0 = r[0].z, z1 = r[r.length - 1].z, c = Math.min(z1, Math.max(z0, z)), [l, q] = this.edge(c); return [Math.min(1, Math.max(0, (x - l) / (q - l))), (c - z0) / (z1 - z0)]; }
  // 모닥불처럼 바닥 가운데 있는 것은 돌아가게 한다
  avoid(p, R = .28) { for (const b of this.blocks) { const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz), m = b.r + R; if (d < m) { const k = d > .01 ? m / d : 1; p.x = b.x + (d > .01 ? dx * k : 0); p.z = b.z + (d > .01 ? dz * k : m); } } return p; }
  keep(p) { this.avoid(p); const r = this.rows; p.z = Math.min(r[r.length - 1].z, Math.max(r[0].z, p.z)); const [l, q] = this.edge(p.z); p.x = Math.min(q, Math.max(l, p.x)); return p; }
  seat(i) { const l = this.map.seats, s = l[i % l.length]; return { pos: this.at(s[0], s[1], s[2]), yaw: s[3] * Math.PI / 180, lift: s[4] || 0 }; }
  setTime(k) { this.time = TIMES[k] ? k : 'auto'; const [, c, sat, gain, keep] = TIMES[this.time], L = this.map.light, col = new T.Color(...c);
    this.goal = { tint: new T.Vector3(...c), sat, gain, keep }; this.hemi.color.set(L.sky).multiply(col); this.hemi.groundColor.set(L.ground).multiply(col); this.hemi.intensity = L.amb * gain * 1.3; this.fill.color.set(L.sky).multiply(col); this.fill.intensity = L.amb * .55 * gain; this.sun.color.set(L.sun).multiply(col); this.sun.intensity = 1.25 * L.sunI * (this.time === 'night' ? .55 : 1); }
  // 카메라는 그림 위를 평행하게 움직인다. 회전으로 그림이 휘거나 확대율이 흔들리지 않는다
  lookAtPx(x, y, now) { this.want.x = x; this.want.y = y; if (now) { this.fit(); this.cx = this.want.x; this.cy = this.want.y; this.vis = this.goalH; } }
  lookAt(p) { const s = F / Math.max(.5, -p.z); this.want.x = IW / 2 + p.x * s; this.want.y = this.map.yh + (this.H - p.y) * s; }
  resize(w, h, dpr) { this.vw = w; this.vh = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; if (this.map) this.frame(0); } // 크기가 바뀌자마자 다시 그려 깜빡임을 막는다
  bound(h, x, y) { const w = h * this.cam.aspect; return [Math.min(IW - w / 2 - 3, Math.max(w / 2 + 3, x)), Math.min(IH - h / 2 - 3, Math.max(h / 2 + 3, y))]; }
  fit() { const w = this.want; w.zoom = Math.min(2.6, Math.max(1, w.zoom)); this.goalH = Math.min(IH - 8, (IW - 8) / this.cam.aspect) / w.zoom; [w.x, w.y] = this.bound(this.goalH, w.x, w.y); }
  pan(dx, dy) { const k = this.vis / this.vh; this.want.x -= dx * k; this.want.y -= dy * k; }
  px(p, out) { out.copy(p).project(this.cam); return { x: (out.x + 1) / 2 * this.vw, y: (1 - out.y) / 2 * this.vh, z: out.z }; }
  floorHit(cx, cy) { const n = new T.Vector2(cx / this.vw * 2 - 1, 1 - cy / this.vh * 2), rc = this.rc || (this.rc = new T.Raycaster()); rc.setFromCamera(n, this.cam); const d = rc.ray.direction; if (d.y > -.02) return null; return rc.ray.origin.clone().addScaledVector(d, -this.H / d.y); }
  frame(dt) {
    if (!this.map) return; const k = 1 - Math.exp(-5.5 * dt), u = this.u, g = this.goal, n = .15;
    this.fit(); this.vis += (this.goalH - this.vis) * k; this.cx += (this.want.x - this.cx) * k; this.cy += (this.want.y - this.cy) * k;
    u.t.value += dt; const s = 1 - Math.exp(-1.6 * dt); u.tint.value.lerp(g.tint, s); for (const q of ['sat', 'gain', 'keep']) u[q].value += (g[q] - u[q].value) * s;
    const t = u.t.value, sh = this.map.id === 'subway' ? 1.1 : 0, h = Math.min(this.vis, IH - 7, (IW - 7) / this.cam.aspect), w = h * this.cam.aspect, [x, y] = this.bound(h, this.cx + sh * Math.sin(t * 7.3), this.cy + sh * Math.sin(t * 12));
    this.cam.position.set(0, this.H, 0); this.cam.rotation.set(0, 0, 0);
    this.cam.projectionMatrix.makePerspective((x - w / 2 - IW / 2) / F * n, (x + w / 2 - IW / 2) / F * n, (this.map.yh - y + h / 2) / F * n, (this.map.yh - y - h / 2) / F * n, n, 200); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
    this.r.render(this.scene, this.cam);
  }
}
