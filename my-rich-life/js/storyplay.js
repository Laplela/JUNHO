// 스토리 한 편을 진행하는 엔진. 틀린 말에는 why를 돌려주고, 차감은 talk.js가 처리한다.
import {STORIES,story} from './stories.js';
import {analyze,grammar,sim,words,reaction,addVocab} from './engine.js';
addVocab(STORIES.flatMap(s=>[...s.b.flatMap(b=>[b.q[0],b.ex[0]]),s.end[0]]).flatMap(words));
export function createStory(id){const s=story(id),q=s.b[0].q;return{id:'st'+id+Date.now().toString(36),kind:'story',story:id,bi:0,status:'active',npc:s.npc,scene:s.scene,rank:Math.min(3,s.ch),turns:[{id:'t0',who:'npc',t:q[0],ko:q[1]}],cur:q[0],curKo:q[1],shown:[],asked:[],wrong:0,lines:[],stuck:0,own:0}}
const YN=/^(oh|ah|wow|well|hmm|so|and|but|really|good [a-z]+|hello|excuse me|[^.!?]*[.!?])*\s*(do|does|did|are|is|was|were|can|could|will|would|should|shall|may|have|has|am)\b/i;
export function stepStory(S,t,via){
  t=t.trim().slice(0,600);const s=story(S.story),b=s.b[S.bi],a=analyze(t,S),g=grammar(t),near=sim(b.ex[0],t)>=.72;
  const me={id:'t'+S.turns.length,who:'me',t,via,valid:false};S.turns.push(me);
  const say=(en,ko)=>S.turns.push({id:'t'+S.turns.length,who:'npc',t:en,ko}),back=(en,ko)=>say(en+' '+S.cur,ko+' '+S.curKo);
  if(!near){
    if(/[가-힣]/.test(t)&&a.n<3){S.stuck++;back('I am sorry, could you say it in English?','미안해요, 영어로 말해 줄래요?');return{}}
    if(a.clar){back('Of course.','그럼요.');return{}}
    if(a.stuck){S.stuck++;back('Take your time.','천천히 하세요.');return{}}
    if(a.gib){S.stuck++;S.wrong++;back('Sorry, I did not understand.','미안해요, 이해하지 못했어요.');return{why:['알아듣기 어려운 말이에요','That was hard to understand']}}
    if(a.repeat||a.copy){back('I see. What do you think, though?','그렇군요. 그런데 당신 생각은요?');return{}}
    const last=S.cur.split(/(?<=[.!?])\s+/).filter(x=>/\?$/.test(x)).at(-1)||S.cur;
    if(/^\W*(yes|no|yeah|nope)\W*$/i.test(t)&&/^(\w+, )*(and |so |but |then )*(what|where|when|who|why|how|which)\b/i.test(last)&&!/\bor\b/.test(last)){S.wrong++;back('Hmm, tell me a little more.','음, 조금 더 말해 줘요.');return{why:['‘예/아니요’로는 답이 안 되는 질문이에요','This question needs more than yes or no']}}
  }
  S.stuck=0;me.valid=true;if(!near)S.own++;let why=null;
  if(g.errs.length&&!near){S.wrong++;me.fix=g.fixed;why=[g.errs[0].ko,g.errs[0].en];why.fix=g.fixed}
  S.lines[S.bi]=t;S.bi++;S.shown=[];
  const r=S.bi===1||S.bi%2||a.asks?reaction(S,t,a):{en:[],ko:[]};
  if(S.bi<s.b.length){const q=s.b[S.bi].q;S.cur=q[0];S.curKo=q[1];say([...(a.asks?r.en:[]),q[0]].join(' '),[...(a.asks?r.ko:[]),q[1]].join(' '))}
  else{S.status='done';say(s.end[0],s.end[1])}
  return{why};
}
