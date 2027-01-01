// 선택 기능: AI 대화 서버(server/worker.js) 연결. 실패하면 기기 안의 대화 엔진으로 계속한다.
import {meta} from './state.js';
import {EVENTS,NPCS} from './events.js';
export const aiOn=()=>meta.ai.on&&/^https:\/\//.test(meta.ai.url)&&navigator.onLine;
export async function call(body,ms=14000){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(meta.ai.url,{method:'POST',headers:{'content-type':'application/json','x-access-code':meta.ai.code},body:JSON.stringify(body),signal:c.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}
}
const log=S=>S.turns.slice(-60).map(x=>({id:x.id,who:x.who,text:x.t}));
export async function reply(S,planned,mem){
  const j=await call({type:'chat',npc:S.npc,persona:{job:NPCS[S.npc].en,trait:NPCS[S.npc].trait[1],likes:NPCS[S.npc].likes,from:NPCS[S.npc].from},rank:S.rank,place:S.kind==='rank'?EVENTS[S.rank-1].en:S.topic||S.item,planned:planned.t,ending:S.status!=='active',memory:mem||[],log:log(S).slice(0,-1).slice(-14)});
  const t=typeof j.text==='string'?j.text.trim().slice(0,500):'';if(!t)throw Error('empty');return{t,ko:typeof j.ko==='string'?j.ko.slice(0,500):''};
}
export const judge=S=>call({type:'evaluate',rank:S.rank,goals:EVENTS[S.rank-1].g.map(g=>g.en),assisted:S.turns.filter(x=>x.assist).map(x=>x.id),log:log(S)},25000);
