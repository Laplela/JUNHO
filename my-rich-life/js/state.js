// 저장·지갑·성장. 모든 수입은 pay()를 거치며 같은 지급 키는 두 번 지급되지 않는다.
import {item,WEAR,BASE,pack,packItems} from './shop.js';
import {DEF} from './avatar.js';
import {EVENTS,NPCS,TRIPS} from './events.js';
const K='mrl.';
export const meta={lang:'ko',last:null,font:100,motion:true,sound:true,music:true,sfx:true,vol:1,hands:true,ko:true,mic:false,installSeen:false};
const ls={get(k){try{return localStorage.getItem(K+k)}catch{return null}},set(k,v){try{localStorage.setItem(K+k,v);return true}catch{return false}},del(k){try{localStorage.removeItem(K+k)}catch{}}};
try{Object.assign(meta,JSON.parse(ls.get('meta')||'{}'))}catch{}
export const saveMeta=()=>ls.set('meta',JSON.stringify(meta));
export let st=null;
export const day=(add=0)=>{const d=new Date();d.setDate(d.getDate()+add);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
export const fresh=slot=>({v:1,slot,created:Date.now(),saved:Date.now(),name:'',interests:[],av:{...DEF},money:0,earned:0,rank:1,ledger:[],paid:{},srs:{},acts:{},owned:[...BASE],eq:{dress:'linen',shoes:'flats'},friends:{},memory:[],sessions:{},history:[],attempts:{},home:{id:'studio',...pack('studio'),hero:'photo',sets:{}},trips:{},story:{},miss:{},talkSec:0,album:[],bucket:['pearl','trip:terrace'],car:null,letter:false});
export const slots=()=>[1,2,3].map(i=>{try{const s=JSON.parse(ls.get('slot'+i));return s&&s.v===1?s:null}catch{return null}});
let broken=false;export const saveFailed=()=>broken;
export function save(){if(!st)return;st.saved=Date.now();broken=!ls.set('slot'+st.slot,JSON.stringify(st))}
// 예전 저장도 기본 물건과, 가진 집의 패키지 물건을 갖도록 맞춘다
function fixHome(s){const own=s.owned.filter(id=>{const it=item(id);return it&&it.type==='home'});s.owned=[...new Set([...s.owned,...BASE,...own.flatMap(packItems)])];
  const h=s.home;if(!h.sets){h.sets={};if(!h.put.length){const p=pack(h.id);h.put=p.put;h.wall=h.wall||p.wall;h.floor=h.floor||p.floor}}h.wall=h.wall||'w_base';h.floor=h.floor||'fl_base'}
// 이사: 지금 집의 모습을 기억해 두고, 새 집은 전에 꾸민 모습이나 패키지 모습으로 바꾼다
export function moveHome(id){const h=st.home;if(!owns(id)||h.id===id)return;h.sets[h.id]={wall:h.wall,floor:h.floor,put:h.put};Object.assign(h,h.sets[id]||pack(id),{id,hero:'room'});delete h.sets[id];save()}
export function resetHome(){Object.assign(st.home,pack(st.home.id),{hero:'room'})}
export function open(s){const f=fresh(s.slot);for(const k in f)if(s[k]===undefined)s[k]=f[k];fixHome(s);st=s;meta.last=s.slot;saveMeta();save()}
export const closeGame=()=>{save();st=null};
export const reload=()=>{const s=st&&slots()[st.slot-1];if(s)st=s};
export function wipe(slot){ls.del('slot'+slot);if(meta.last===slot){meta.last=null;saveMeta()}if(st&&st.slot===slot)st=null}

function pay(key,amt,why){if(st.paid[key]||!(amt>0))return 0;st.paid[key]=1;st.money+=amt;st.earned+=amt;st.ledger.unshift({t:Date.now(),d:amt,w:why});if(st.ledger.length>400)st.ledger.length=400;return amt}
export const PAY={word:10,sent:30,listen:40,sit:50,free:100,trip:50,story:70};
const GAP=[1,3,7,14];
export const srs=(type,id)=>st.srs[type+':'+id];
export const due=(type,id)=>{const r=srs(type,id);return!r||day()>=r.due};
export const isReview=(type,id)=>{const r=srs(type,id);return!!r&&day()>=r.due};
// 활동 완료. 새 목표이거나 복습일이 된 경우에만 지급하고, 당일 반복은 연습으로 처리한다.
export function complete(type,id,why,amt=PAY[type]){
  const k=type+':'+id,r=st.srs[k];let got=0;
  if(!r){got=pay(k+':0',amt,why);st.srs[k]={n:0,due:day(GAP[0])}}
  else if(day()>=r.due){r.n++;got=pay(k+':'+r.n,amt,why);r.due=day(GAP[Math.min(r.n,3)])}
  const a=st.acts[st.rank]||(st.acts[st.rank]=[]);if(!a.includes(type))a.push(type);
  save();return got;
}
// 스토리에서 틀리면 아주 조금 줄어든다. 잔액은 0 아래로 내려가지 않고, 누적 수입·레벨은 그대로다.
export function fine(n,why){const d=Math.min(n,st.money);if(d<=0)return 0;st.money-=d;const l=st.ledger[0];if(l&&l.fine===why[0]&&Date.now()-l.t<36e5){l.d-=d;l.t=Date.now()}else st.ledger.unshift({t:Date.now(),d:-d,w:why,fine:why[0]});save();return d}
// 자유 대화: 이어 간 시간만큼 쌓인다 (12초에 $1, 한 번에 최대 60초까지 인정)
export const RATE=12;
export function talkTime(S){const now=Date.now();S.sec+=Math.min(60,Math.max(3,(now-S.last)/1000));S.last=now;const due=Math.floor(S.sec/RATE),d=due-S.paid;if(d<=0)return 0;S.paid=due;st.money+=d;st.earned+=d;const l=st.ledger.find(x=>x.bot===S.id);if(l){l.d+=d;l.t=now}else st.ledger.unshift({t:now,d,w:[S.npc+'와 자유 대화','Free chat with '+S.npc],bot:S.id});return d}
export const didAct=type=>{const a=st.acts[st.rank]||(st.acts[st.rank]=[]);if(!a.includes(type))a.push(type)};
// 이야기는 앞 편을 깨야 열리고, 새 장은 계급이 되거나 앞 장을 마치면 열린다
export const storyDone=id=>!!st.story[id];
export const storyOpen=id=>{if(storyDone(id)||id===1)return true;const first=(id-1)%10===0,ch=Math.ceil(id/10);return first?st.rank>=ch||storyDone(id-1):storyDone(id-1)};
export const storyNext=()=>{for(let i=1;i<=100;i++)if(!storyDone(i)&&storyOpen(i))return i;return null};
export const actsDone=()=>(st.acts[st.rank]||[]).length;
export const invited=()=>actsDone()>=3;
export function promote(rank){if(st.rank!==rank||rank>=10)return 0;st.rank=rank+1;const g=pay('promo:'+rank,300,['승급 축하','Promotion bonus']);save();return g}
export const level=()=>{const a=[0,500,1500,4000,10000,25000];let l=0;while(l<6&&st.earned>=a[l])l++;return l};
export const nextLevel=()=>[500,1500,4000,10000,25000][level()-1]||null;

export const owns=id=>st.owned.includes(id);
// 가격·계급·소유·잔액을 구매 순간 다시 확인한다.
export function buy(id){
  const it=item(id);if(!it||it.d.pk)return'none';if(owns(id))return'owned';if(st.rank<it.rank)return'rank';if(st.money<it.price)return'money';
  st.money-=it.price;st.owned.push(id);st.ledger.unshift({t:Date.now(),d:-it.price,w:[it.ko,it.en]});st.bucket=st.bucket.filter(x=>x!==id);
  if(it.type==='home'){for(const x of packItems(id))if(!owns(x))st.owned.push(x);moveHome(id)}if(it.type==='car')st.car=id;save();return'ok';
}
export function buyTrip(id){const t=TRIPS.find(x=>x.id===id),r=st.trips[id];if(r&&r.open)return'owned';if(st.rank<t.rank)return'rank';if(st.money<t.price)return'money';
  st.money-=t.price;st.trips[id]={open:true,step:0,lines:[],n:(r?r.n:0)};st.ledger.unshift({t:Date.now(),d:-t.price,w:[t.ko+' 여행',t.en+' trip']});st.bucket=st.bucket.filter(x=>x!=='trip:'+id);save();return'ok'}
export function equip(id){const it=item(id);if(!owns(id)||!WEAR.includes(it.type))return;if(st.eq[it.type]===id&&!['dress','shoes'].includes(it.type))delete st.eq[it.type];else st.eq[it.type]=id;save()}
export function friend(n,inc){
  const f=st.friends[n]||(st.friends[n]={aff:0,last:null,met:day()}),up=[];
  if(inc&&f.last!==day()){f.last=day();f.aff++;
    if(f.aff===3){up.push('postcard');st.album.unshift({t:Date.now(),k:'postcard',npc:n})}
    if(f.aff===7)up.push('house');
    if(f.aff===15){up.push('photo');st.album.unshift({t:Date.now(),k:'photo',npc:n,eq:{...st.eq},av:{...st.av}})}}
  save();return up;
}
const str=(x,n)=>typeof x==='string'?x.slice(0,n):'',int=(x,a,b)=>Number.isFinite(+x)?Math.max(a,Math.min(b,Math.trunc(+x))):a;
// 백업 파일 검사: 형식이 다르면 거절하고, 모르는 상품·범위 밖 값은 걸러 낸다.
export function importSave(text,slot){
  let j;try{j=JSON.parse(text)}catch{return null}
  const s=j&&j.app==='my-rich-life'?j.save:null;if(!s||typeof s!=='object'||s.v!==1)return null;
  const o=fresh(slot),obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{},arr=x=>Array.isArray(x)?x:[];
  o.created=int(s.created,0,9e15);o.name=str(s.name,16);o.interests=arr(s.interests).filter(x=>typeof x==='string').slice(0,2);o.money=int(s.money,0,1e9);o.earned=int(s.earned,0,1e9);o.rank=int(s.rank,1,10);
  for(const k in DEF)o.av[k]=int(obj(s.av)[k],0,9);o.av.skin=Math.min(4,o.av.skin);o.av.hair=Math.min(4,o.av.hair);o.av.hc=Math.min(5,o.av.hc);o.av.lips=Math.min(3,o.av.lips);o.av.expr=Math.min(2,o.av.expr);o.av.pose=Math.min(2,o.av.pose);
  o.owned=[...new Set([...BASE,...arr(s.owned).filter(x=>item(x))])];o.eq={dress:'linen',shoes:'flats'};for(const k of WEAR){const id=obj(s.eq)[k];if(id&&o.owned.includes(id)&&item(id).type===k)o.eq[k]=id}
  o.ledger=arr(s.ledger).slice(0,400).map(x=>({t:int(x.t,0,9e15),d:int(x.d,-1e9,1e9),w:[str(arr(x.w)[0],60),str(arr(x.w)[1],60)]}));
  for(const k of Object.keys(obj(s.paid)))o.paid[str(k,80)]=1;
  for(const[k,v]of Object.entries(obj(s.srs)))o.srs[str(k,80)]={n:int(v.n,0,999),due:/^\d{4}-\d\d-\d\d$/.test(v.due)?v.due:day()};
  for(const[k,v]of Object.entries(obj(s.acts)))if(+k>=1&&+k<=10)o.acts[+k]=arr(v).filter(x=>PAY[x]);
  for(const[k,v]of Object.entries(obj(s.friends)))if(NPCS[k])o.friends[k]={aff:int(v.aff,0,9999),last:/^\d{4}-\d\d-\d\d$/.test(v.last)?v.last:null,met:/^\d{4}-\d\d-\d\d$/.test(v.met)?v.met:day()};
  o.memory=arr(s.memory).filter(x=>x&&NPCS[x.npc]).slice(0,60).map(x=>({npc:x.npc,t:str(x.t,160)}));
  for(const[k,v]of Object.entries(obj(s.attempts)))if(+k>=1&&+k<=10)o.attempts[+k]=int(v,0,9999);
  const turn=x=>({id:str(x.id,8),who:x.who==='me'?'me':'npc',t:str(x.t,900),ko:str(x.ko,900)});
  o.history=arr(s.history).slice(0,40).filter(x=>x&&EVENTS[x.rank-1]&&NPCS[x.npc]).map(x=>({t:int(x.t,0,9e15),rank:int(x.rank,1,10),npc:x.npc,mode:x.mode==='practice'?'practice':'live',pass:!!x.pass,total:+(+x.total||0),src:x.src==='ai'?'ai':'local',fb:cleanFb(x.fb),turns:arr(x.turns).slice(0,120).map(turn)}));
  const h=obj(s.home),has=(x,t)=>typeof x==='string'&&o.owned.includes(x)&&item(x)&&t.includes(item(x).type),puts=a=>arr(a).filter(p=>p&&has(p.i,['furn','prop'])).slice(0,30).map(p=>({i:p.i,x:int(p.x,0,390),y:int(p.y,60,466),f:p.f?1:0,r:int(p.r,-180,180)})),look=x=>({wall:has(x.wall,['wall'])?x.wall:null,floor:has(x.floor,['floor'])?x.floor:null,put:puts(x.put)});
  fixHome(o);const sets=obj(h.sets);o.home={id:has(h.id,['home'])?h.id:'studio',...look(h),hero:h.hero==='room'?'room':'photo'};if(h.sets){o.home.sets={};for(const k in sets)if(has(k,['home']))o.home.sets[k]=look(obj(sets[k]))}fixHome(o);
  for(const t of TRIPS){const v=obj(s.trips)[t.id];if(v)o.trips[t.id]={open:!!v.open,step:int(v.step,0,t.steps.length),lines:arr(v.lines).map(x=>str(x,300)).slice(0,6),n:int(v.n,0,999)}}
  for(const[k,v]of Object.entries(obj(s.story)))if(+k>=1&&+k<=100)o.story[+k]={t:int(v.t,0,9e15),n:int(v.n,1,9999),lines:arr(v.lines).slice(0,4).map(x=>str(x,600))};
  for(const[k,v]of Object.entries(obj(s.miss)))o.miss[str(k,60)]=int(v,0,99);o.talkSec=int(s.talkSec,0,1e9);
  o.album=arr(s.album).slice(0,200).filter(x=>x&&['postcard','photo','trip','house'].includes(x.k)&&(!x.npc||NPCS[x.npc])&&(x.k!=='trip'||TRIPS.some(t=>t.id===x.trip))).map(x=>({t:int(x.t,0,9e15),k:x.k,npc:x.npc,trip:x.trip,line:str(x.line,300),eq:o.eq,av:o.av}));
  o.bucket=arr(s.bucket).filter(x=>typeof x==='string'&&(item(x)||TRIPS.some(t=>'trip:'+t.id===x))).slice(0,30);o.car=o.owned.includes(s.car)?s.car:null;o.letter=true;
  return o;
}
function cleanFb(f){f=f&&typeof f==='object'?f:{};const x=f.fix||{};return{good:(Array.isArray(f.good)?f.good:[]).slice(0,2).map(y=>str(y,600)),fix:{from:x.from?str(x.from,600):null,to:str(x.to,600),ko:str(x.ko,200),en:str(x.en,200)},miss:int(f.miss,-1,2),low:str(f.low,5),practice:(Array.isArray(f.practice)?f.practice:[]).slice(0,3).map(p=>({q:str(p&&p.q,200),ko:str(p&&p.ko,200),ex:str(p&&p.ex,200)}))}}
export const exportSave=()=>JSON.stringify({app:'my-rich-life',at:new Date().toISOString(),save:{...st,sessions:{}}});
