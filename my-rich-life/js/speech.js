// 음성 합성·음성 인식. 지원하지 않는 기기에서는 글자 입력으로 이어간다.
import {NPCS} from './events.js';
import {lookup} from './glossary.js';
import {duck} from './audio.js';
let voices=[];const load=()=>{voices=window.speechSynthesis?speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang)):[]};
if('speechSynthesis'in window){load();speechSynthesis.addEventListener?.('voiceschanged',load)}
export const canSpeak=()=>'speechSynthesis'in window&&'SpeechSynthesisUtterance'in window;
const F=/female|samantha|karen|moira|tessa|zira|aria|jenny|serena|susan|victoria|allison|ava|libby|sonia/i,M=/\bmale|daniel|alex|fred|david|george|guy|ryan|arthur|aaron|james|oliver/i;
let turn=0;
export function speak(t,{npc,slow,end}={}){
  const id=++turn;let over=false,tm=0;
  const fin=ok=>{if(over)return;over=true;clearTimeout(tm);if(id===turn)duck('tts',false);end&&id===turn&&end(ok)};
  if(!canSpeak()){fin(false);return false}
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t),p=NPCS[npc]||{pitch:1,g:'f'};
  u.lang='en-US';u.rate=slow?.75:.96;u.pitch=p.pitch;
  const us=voices.filter(v=>/en[-_](US|GB)/i.test(v.lang)),pool=us.length?us:voices,g=p.g==='m'?M:F,c=pool.filter(v=>g.test(v.name)&&!(p.g==='m'&&/female/i.test(v.name))),pick=c.find(v=>/natural|neural|premium|enhanced|siri|google/i.test(v.name))||c[0]||pool[0];
  if(pick){u.voice=pick;u.lang=pick.lang}
  let st=false;u.onstart=()=>{st=true};u.onend=()=>fin(true);u.onerror=()=>fin(st);
  tm=setTimeout(()=>{if(!speechSynthesis.speaking||!st)fin(st)},6000+t.length*(slow?130:95)); // 끝남 신호를 주지 않는 기기 대비
  duck('tts',true);speak.keep=u;speechSynthesis.speak(u);return true;
}
export const hush=()=>{turn++;duck('tts',false);if(canSpeak())speechSynthesis.cancel()};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
export const canListen=()=>!!SR&&window.isSecureContext;
let rec=null;
// 여러 인식 후보 중 아는 영어 단어가 많고, 정답 문장(target)이 있으면 그와 가까운 것을 고른다
function best(r,target){
  const W=s=>s.toLowerCase().match(/[a-z']+/g)||[],T=target&&new Set(W(target));let b=r[0].transcript,bs=-1;
  for(let i=0;i<r.length;i++){const w=W(r[i].transcript);if(!w.length)continue;const s=(T?w.filter(x=>T.has(x)).length/Math.max(w.length,T.size)*2:0)+w.filter(x=>(lookup(x)||{}).ko).length/w.length*1.4+(r[i].confidence||0)-i*.06;if(s>bs){bs=s;b=r[i].transcript}}
  return b;
}
// 기기가 시작·끝 신호를 주지 않아도 멈춰 있지 않도록 단계마다 제한 시간을 둔다.
//  시작 신호 없음 → 'stuck'(이 화면에서는 사용 불가) · 소리 없음 → 'silent' · 말이 멈추면 스스로 마무리
let worked=false;export const framed=(()=>{try{return self!==top}catch{return true}})();
export function listen({text,done,fail,ready,target}){
  stop(true);if(canSpeak()&&(speechSynthesis.speaking||speechSynthesis.pending))hush();
  let last='',err=null,over=false,t=0,began=false;const me=new SR();rec=me;
  me.lang='en-US';me.interimResults=true;me.continuous=false;me.maxAlternatives=5;
  const arm=(ms,f)=>{clearTimeout(t);t=setTimeout(f,ms)};
  const finish=()=>{if(over)return;over=true;clearTimeout(t);if(rec===me){rec=null;duck('mic',false)}try{me.abort()}catch{}if(me.quiet)return;if(last){worked=true;done(last[0].toUpperCase()+last.slice(1))}else fail(err||'no-speech')};
  const wrap=()=>{try{me.stop()}catch{}arm(1000,finish)}; // stop 뒤에도 끝 신호가 없으면 직접 끝낸다
  me.finish=finish;me.wrap=wrap;
  const start=()=>{if(began||over)return;began=true;arm(9000,()=>{err='silent';wrap()});ready&&ready()};
  me.onstart=start;me.onaudiostart=start;
  me.onspeechstart=()=>{start();if(!last)arm(9000,()=>{err='silent';wrap()})};
  me.onresult=e=>{start();let fin='',mid='';for(const r of e.results){if(r.isFinal){const s=best(r,target).trim();/* 일부 안드로이드는 누적된 문장을 다시 보낸다 */fin=s.toLowerCase().startsWith(fin.toLowerCase())?s:(fin+' '+s).trim()}else mid=(mid+' '+r[0].transcript).trim()}
    const now=(mid&&!mid.toLowerCase().startsWith(fin.toLowerCase())?fin+' '+mid:mid||fin).trim();if(now&&now!==last){last=now;text(last)}if(last)arm(mid?1900:900,wrap)};
  me.onerror=e=>{if(over)return;err=e.error||'error';if(!began&&err!=='aborted')arm(300,finish)};
  me.onend=finish;
  duck('mic',true);
  try{me.start()}catch{err='start';return finish()}
  arm(worked?5000:framed?4000:15000,()=>{err='stuck';finish()}); // 첫 사용은 권한 창을 읽을 시간을 준다
}
export const listening=()=>!!rec;
export function stop(quiet){if(!rec)return;if(quiet){rec.quiet=true;rec.finish()}else rec.wrap()}
