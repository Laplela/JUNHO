import * as T from 'three';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { clone } from './lib/SkeletonUtils.js';
import { MeshoptDecoder } from './lib/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const once = new Map();
const load = url => { if (!once.has(url)) once.set(url, loader.loadAsync(url).catch(e => { once.delete(url); throw e; })); return once.get(url); };
export const PEOPLE = [['f1', '재킷'], ['f2', '티셔츠'], ['f3', '후드'], ['f4', '가디건'], ['m1', '검정 티'], ['m2', '트랙탑'], ['m3', '니트'], ['m4', '셔츠']];

// 감정: [동작, 표정, 말풍선 위 아이콘, 초]
export const EMOTES = {
  laugh: ['laugh', { smile: 1, cheek: .7, aa: .55, squint: .4 }, '😄', 5, '웃기'],
  sad: ['sad', { browUp: 1, frown: 1, blink: .25 }, '😢', 5.5, '슬퍼하기'],
  angry: ['angry', { browDown: 1, frown: .7, squint: .3 }, '😠', 5.5, '화내기'],
  surprise: ['surprise', { wide: 1, browUp: .8, browOut: 1, O: .7, jaw: .35 }, '😮', 4, '놀라기'],
  shy: ['shy', { smile: .6, cheek: .5, blink: .3 }, '😊', 4.5, '부끄러워하기'],
  think: ['think', { browDown: .4, PP: .5, squint: .3 }, '🤔', 6.5, '고민하기'],
  clap: ['clap', { smile: .8 }, '👏', 4.5, '박수치기'],
  wave: ['wave', { smile: .8, browOut: .4 }, '👋', 3.2, '인사하기'],
  heart: ['clap', { smile: 1, cheek: .8 }, '❤️', 3, '하트'],
  dance: ['dance', { smile: .8 }, '💃', 11, '춤추기'],
  nod: ['nod', { smile: .3 }, '👍', 2.5, '끄덕이기'],
};
const LOOP = new Set(['idle', 'walk', 'run', 'sit', 'talk1', 'talk2', 'talk3', 'dance', 'drink']);
const LOW = /Thigh|Calf|Foot|Toe|Pelvis|Bip01\.|Bip01_L_T|Bip01_R_T/;
const cut = new WeakMap(); // 상체/하체로 나눈 동작
function clipsOf(gltf) {
  if (!cut.has(gltf)) {
    const m = {};
    for (const c of gltf.animations) {
      const lo = c.tracks.filter(t => LOW.test(t.name)), up = c.tracks.filter(t => !LOW.test(t.name));
      m[c.name] = { lo: new T.AnimationClip(c.name + '_lo', c.duration, lo), up: new T.AnimationClip(c.name + '_up', c.duration, up) };
    }
    cut.set(gltf, m);
  }
  return cut.get(gltf);
}
const v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), e1 = new T.Euler();
const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const turn = (a, b, k, dt) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * (1 - Math.exp(-k * dt)); };

export class Avatar {
  constructor(kind) {
    this.kind = PEOPLE.some(p => p[0] === kind) ? kind : 'f1';
    this.root = new T.Group(); this.root.visible = false;
    this.face = {}; this.blinkAt = 1 + Math.random() * 3; this.t = Math.random() * 10;
    this.mouth = 0; this.look = null; this.lookY = 0; this.lookP = 0; this.lay = { lo: null, up: null };
    this.ready = this.init();
  }
  async init() {
    const [body, anim] = await Promise.all([load(`char/${this.kind}.glb`), load(`char/${this.kind[0]}_anim.glb`)]);
    if (this.gone) return;
    this.model = clone(body.scene); // 같은 인물은 모양과 질감을 함께 쓴다
    this.root.add(this.model); this.mesh = [];
    this.model.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = true;
      if (o.material.name === 'opacity') { o.material.alphaTest = .45; o.material.alphaToCoverage = true; o.material.transparent = false; o.material.side = T.DoubleSide; }
      if (o.morphTargetDictionary) this.mesh.push(o);
    });
    this.bones = {}; this.model.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) this.bones[o.name] = o; });
    this.mix = new T.AnimationMixer(this.model); this.clips = clipsOf(anim); this.acts = {};
    this.restY = this.bones.Bip01.position.length(); this.clipY = anim.scene.getObjectByName('Bip01')?.position.length() || this.restY;
    this.play('lo', 'idle'); this.play('up', 'idle'); this.mix.update(this.t);
    this.root.visible = true; this.ok = true;
  }
  play(layer, name, speed = 1) {
    const cur = this.lay[layer], key = name + layer;
    let a = this.acts[key];
    if (!a) {
      a = this.acts[key] = this.mix.clipAction(this.clips[name][layer]);
      if (!LOOP.has(name)) { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; }
    }
    a.timeScale = speed;
    if (cur === name) return;
    a.reset().play(); a.timeScale = speed;
    if (cur) { a.crossFadeFrom(this.acts[cur + layer], this.going || cur === 'walk' || cur === 'run' ? .16 : .3, false); }
    this.lay[layer] = name;
  }
  // s: {speed, seated, talk(0..1), chatting, emote, sip}
  update(dt, s) {
    if (!this.ok) return;
    this.t += dt;
    const em = s.emote && EMOTES[s.emote];
    let lo = 'idle', up, sp = 1;
    // 문턱을 다르게 둬서 걷기와 서기가 번갈아 튀지 않게 한다
    this.going = s.speed > (this.going ? .1 : .3); this.fast = s.speed > (this.fast ? 1.6 : 2.0);
    if (this.going) { lo = this.fast ? 'run' : 'walk'; sp = lo === 'run' ? s.speed / 2.8 : s.speed / 1.25; sp = Math.min(1.8, Math.max(.55, sp)); }
    else if (s.seated) lo = 'sit';
    up = lo;
    if (em && !this.going) { up = em[0]; if (!s.seated) lo = em[0]; if (s.seated && s.emote === 'think') up = 'sitthink'; }
    else if (s.sip && !this.going) { up = 'drink'; if (!s.seated) lo = 'drink'; }
    else if (s.chatting && !this.going) { up = s.style || 'talk1'; if (!s.seated) lo = up; }
    else if (lo === 'idle' && this.t % 23 < 4.4) lo = up = 'look';
    this.play('lo', lo, sp); this.play('up', up, sp);
    this.mix.update(dt);
    const b = this.bones; b.Bip01.position.multiplyScalar(this.restY / this.clipY);

    // 고개와 눈을 상대 쪽으로
    let ty = 0, tp = 0;
    if (this.look && b.Bip01_Head) {
      b.Bip01_Head.getWorldPosition(v1); v2.copy(this.look).sub(v1);
      const yaw = Math.atan2(v2.x, v2.z) - this.root.rotation.y, y = Math.atan2(Math.sin(yaw), Math.cos(yaw));
      if (Math.abs(y) < 2.1) { ty = T.MathUtils.clamp(y, -1, 1); tp = T.MathUtils.clamp(Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), -.45, .4); }
    }
    this.lookY = ease(this.lookY, ty, 5, dt); this.lookP = ease(this.lookP, tp, 5, dt);
    if (!em || s.seated) this.bend(b.Bip01_Neck, this.lookY * .35, this.lookP * .3), this.bend(b.Bip01_Head, this.lookY * .4, this.lookP * .45);

    if (s.hang && !this.going) { this.aim(b.Bip01_R_UpperArm, b.Bip01_R_Forearm, v2.set(-.25, .9, .35)); this.aim(b.Bip01_R_Forearm, b.Bip01_R_Hand, v2.set(.05, 1, .1)); }
    if (s.roast && !s.hang && !em && !this.going) { this.aim(b.Bip01_R_UpperArm, b.Bip01_R_Forearm, v2.set(-.25, -.8, .5)); this.aim(b.Bip01_R_Forearm, b.Bip01_R_Hand, v2.set(.15, .1, 1)); }
    // 표정
    const f = {}; if (em) Object.assign(f, em[1]);
    if (s.mood && EMOTES[s.mood]) for (const k in EMOTES[s.mood][1]) f[k] = Math.max(f[k] || 0, EMOTES[s.mood][1][k] * .7);
    if (!em && !s.mood) f.smile = .18;
    this.mouth = ease(this.mouth, s.talk || 0, 22, dt);
    if (this.mouth > .02) {
      const n = this.t * 9, m = this.mouth;
      f.aa = Math.max(f.aa || 0, m * (.45 + .45 * Math.sin(n))); f.E = m * Math.max(0, .5 * Math.sin(n * .73 + 1)); f.O = Math.max(f.O || 0, m * Math.max(0, .6 * Math.sin(n * .51 + 2)));
      f.PP = m * Math.max(0, .5 * Math.sin(n * 1.31 + 4)); f.browOut = Math.max(f.browOut || 0, m * .35 * Math.max(0, Math.sin(this.t * 1.7)));
    }
    this.blinkAt -= dt; if (this.blinkAt < -.16) this.blinkAt = 1.8 + Math.random() * 4;
    if (this.blinkAt < 0) f.blink = Math.max(f.blink || 0, 1 - Math.abs(this.blinkAt + .08) / .08);
    for (const o of this.mesh) for (const k in o.morphTargetDictionary) {
      const i = o.morphTargetDictionary[k]; o.morphTargetInfluences[i] = ease(o.morphTargetInfluences[i], f[k] || 0, k === 'blink' ? 45 : /aa|E|O|PP|U/.test(k) ? 28 : 7, dt);
    }
  }
  bend(bone, yaw, pitch) { // 월드 축 기준으로 뼈를 돌린다
    if (!bone || Math.abs(yaw) + Math.abs(pitch) < .002) return;
    bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(q1);
    e1.set(-pitch, 0, 0); q2.setFromEuler(e1);
    q3.setFromAxisAngle(v1.set(0, 1, 0), this.root.rotation.y); q2.premultiply(q3).multiply(q3.invert()); // 몸 방향 기준 끄덕임
    q3.setFromAxisAngle(v1.set(0, 1, 0), yaw); q2.premultiply(q3);
    bone.quaternion.premultiply(q3.copy(q1).invert().multiply(q2).multiply(q1));
  }
  aim(bone, child, dir) { // 뼈가 dir(몸 기준)을 향하게
    if (!bone || !child) return; dir.applyAxisAngle(v1.set(0, 1, 0), this.root.rotation.y).normalize(); bone.updateWorldMatrix(true, true);
    const from = child.getWorldPosition(v1).sub(bone.getWorldPosition(new T.Vector3())).normalize(); q2.setFromUnitVectors(from, dir); bone.parent.getWorldQuaternion(q1);
    bone.quaternion.premultiply(q3.copy(q1).invert().multiply(q2).multiply(q1)); bone.updateWorldMatrix(false, true);
  }
  headTop(out) { const h = this.bones?.Bip01_Head; if (!h) return out.copy(this.root.position).setY(this.root.position.y + 1.8); h.getWorldPosition(out); out.y += .27; return out; }
  hold(obj) {
    if (this.prop) { this.prop.removeFromParent(); this.prop = null; }
    const h = this.bones?.Bip01_R_Hand; if (obj && h) { this.prop = obj; h.add(obj); }
  }
  dispose() { this.gone = true; this.root.removeFromParent(); this.mix?.stopAllAction(); if (this.mix) this.mix.uncacheRoot(this.model); this.model?.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
}
