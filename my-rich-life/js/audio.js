// 배경음악·효과음·환경음. 음원은 실제 악기 녹음으로 연주한 파일(snd/)이며 겹쳐 이어 끊김 없이 반복한다.
import {meta} from './state.js';
const LEN={home:62.6087,cafe:60.9524,travel:73.8462,palace:53.3333,sea:12,birds:12}; // 반복 길이(초). 뒤쪽 여운은 다음 반복과 겹친다
const AC=window.AudioContext||window.webkitAudioContext;
let ctx=null,mus,amb,fxg,want={m:'home',a:null},play={m:null,a:null},duckN=new Set(),buf=new Map();
const vol=()=>meta.music?[.16,.3,.5][meta.vol??1]:0;
async function load(n){if(!buf.has(n))buf.set(n,fetch(`snd/${n}.mp3`).then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>new Promise((y,x)=>ctx.decodeAudioData(b,y,x))).catch(()=>{buf.delete(n);return null}));return buf.get(n)}
const ramp=(g,v,t=.6)=>{const n=ctx.currentTime;g.gain.cancelScheduledValues(n);g.gain.setValueAtTime(g.gain.value,n);g.gain.linearRampToValueAtTime(v,n+t)};
async function loop(k){
  const n=k==='m'?(meta.music?want.m:null):(meta.sfx?want.a:null),cur=play[k];if((cur&&cur.n)===n)return;
  if(cur){play[k]=null;cur.dead=true;clearTimeout(cur.t);ramp(cur.g,0,1);const s=cur.s;setTimeout(()=>s.forEach(x=>{try{x.stop()}catch{}}),1200);if(k==='m'&&cur.n!==n)buf.delete(cur.n)}
  if(!n)return;const p=play[k]={n,g:ctx.createGain(),s:[],t:0};p.g.gain.value=0;p.g.connect(k==='m'?mus:amb);
  const b=await load(n);if(!b||p.dead)return;ramp(p.g,1,1.2);let at=ctx.currentTime+.05;
  const next=()=>{if(p.dead)return;while(at<ctx.currentTime+3){const s=ctx.createBufferSource();s.buffer=b;s.connect(p.g);s.start(Math.max(at,ctx.currentTime));p.s.push(s);if(p.s.length>2)p.s.shift();at=Math.max(at,ctx.currentTime)+LEN[n]}p.t=setTimeout(next,1000)};next();
}
const level=()=>{if(!ctx)return;const d=duckN.has('mic')?0:duckN.has('tts')?.22:1;ramp(mus,vol()*d,.35);ramp(amb,meta.sfx?.35*d:0,.35)};
export function scene(m,a=null){want={m,a};if(ctx){loop('m');loop('a')}}
// 아이폰은 음악이 재생 중이면 마이크에 소리가 들어오지 않으므로, 듣는 동안 오디오 장치를 완전히 비운다
export const duck=(k,on)=>{const had=duckN.has(k);on?duckN.add(k):duckN.delete(k);if(k==='mic'&&had!==on){try{if(navigator.audioSession)navigator.audioSession.type=on?'play-and-record':'auto'}catch{}if(ctx)(on?ctx.suspend():document.hidden?Promise.resolve():ctx.resume()).catch(()=>{})}level()};
export const refresh=()=>{if(ctx){level();loop('m');loop('a')}};
export async function fx(n,g=1){if(!meta.sfx||!ctx||ctx.state!=='running'||duckN.has('mic'))return;const b=await load(n);if(!b)return;const s=ctx.createBufferSource(),v=ctx.createGain();v.gain.value=g;s.buffer=b;s.connect(v);v.connect(fxg);s.start()}
function wake(){
  if(!AC)return;
  if(!ctx){ctx=new AC();mus=ctx.createGain();amb=ctx.createGain();fxg=ctx.createGain();mus.gain.value=amb.gain.value=0;fxg.gain.value=.7;for(const g of[mus,amb,fxg])g.connect(ctx.destination);refresh();for(const n of['tap','coin','right','paper'])load(n)}
  if(ctx.state!=='running'&&!document.hidden&&!duckN.has('mic'))ctx.resume().catch(()=>{});
}
// 휴대폰은 첫 터치 뒤에만 소리를 낼 수 있다
for(const e of['pointerup','keydown','touchend'])addEventListener(e,wake,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(ctx)document.hidden||duckN.has('mic')?ctx.suspend().catch(()=>{}):ctx.resume().catch(()=>{})});
const SEA=['cruise','yacht','santorini'],BIRD=['garden','golf','kyoto'];
export const place=s=>scene(['cafe','shop'].includes(s)?'cafe':s==='room'?'home':['palace','hotel','lounge','forum'].includes(s)?'palace':'travel',SEA.includes(s)?'sea':BIRD.includes(s)?'birds':null);
export const _state=()=>({ctx:ctx&&ctx.state,m:play.m&&play.m.n,a:play.a&&play.a.n,src:play.m&&play.m.s.length,gain:mus&&mus.gain.value});
