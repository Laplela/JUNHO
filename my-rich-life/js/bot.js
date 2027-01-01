// 자유 대화 봇. AI 없이 botdata.js의 대본에서 상황에 맞는 답을 고르고 이어 묻는다.
import {INTENTS,LEX,TPL,BOTTOPICS,KO2EN} from './botdata.js';
import {NPCS} from './events.js';
import {analyze,grammar} from './engine.js';
const CUT=INTENTS.findIndex(i=>/house/.test(i.re.source)); // 이 앞의 의도는 낱말 분류보다 먼저 본다
const pick=a=>a[Math.random()*a.length|0];
const josa=s=>s.replace(/([가-힣])(은\(는\)|이\(가\)|을\(를\)|와\(과\)|\(으\)로)/g,(m,c,j)=>{const b=(c.charCodeAt(0)-44032)%28;return c+({'은(는)':b?'은':'는','이(가)':b?'이':'가','을(를)':b?'을':'를','와(과)':b?'과':'와','(으)로':b&&b!==8?'으로':'로'}[j])});
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const fill=(p,S,v={})=>{const n=NPCS[S.npc],m={npc:S.npc,job:n.en.toLowerCase(),likes:n.likes,from:n.from,me:S.name||'my friend',...v};const f=(s,ko)=>s.replace(/\{(\w+)\}/g,(x,k)=>ko&&k==='job'?n.ko:m[k]??x);return[f(p[0]).split(/(?<=[.!?]) /).map(cap).join(' '),josa(f(p[1],true))]};
const ACK=[['I see.','그렇군요.'],['That is nice to hear.','듣기 좋네요.'],['Oh, I did not know that.','오, 몰랐어요.'],['Tell me more sometime.','언젠가 더 들려줘요.'],['I like the way you put that.','표현이 마음에 들어요.'],['That makes sense to me.','이해가 돼요.'],['How interesting!','흥미롭네요!'],['I can picture that.','눈앞에 그려져요.'],['Thank you for sharing that.','나눠 줘서 고마워요.'],['You have a good point.','좋은 말이에요.'],['I had not thought of it that way.','그렇게는 생각 못 해 봤어요.'],['That sounds just like you.','정말 당신다워요.'],['Good for you!','잘됐네요!'],['I will remember that.','기억해 둘게요.'],['It is fun to learn about you.','당신을 알아 가는 게 즐거워요.'],['You always surprise me.','늘 저를 놀라게 하네요.'],['Mm, I understand.','음, 이해해요.'],['That says a lot about you.','당신에 대해 많은 걸 말해 주네요.']];
const YES=[['Wonderful!','멋져요!'],['I thought so!','그럴 줄 알았어요!'],['Oh, good!','오, 좋아요!'],['Me too!','저도요!'],['That is great.','정말 좋네요.'],['Lovely.','좋아요.']];
const NO=[['That is all right.','괜찮아요.'],['Fair enough.','그럴 수 있죠.'],['I understand.','이해해요.'],['No problem at all.','전혀 문제없어요.'],['Oh, I see.','아, 그렇군요.']];
const ECHO=[
 [/\bi(?:'d| would) (?:like|love) to ([a-z][^.,!?]{2,50})/i,'So you would like to {x}. I hope you do it soon.','“{x}” 하고 싶으시군요. 곧 이루시길 바라요.'],
 [/\bi want to ([a-z][^.,!?]{2,50})/i,'You want to {x}. That sounds like a good plan.','“{x}” 하고 싶으시군요. 좋은 계획 같아요.'],
 [/\bi (went to [^.,!?]{2,40}|visited [^.,!?]{2,40}|met [^.,!?]{2,40}|saw [^.,!?]{2,40}|made [^.,!?]{2,40}|watched [^.,!?]{2,40}|ate [^.,!?]{2,40})/i,'You {x}! I wish I had been there.','“{x}” 하셨군요! 저도 있었으면 좋았을 텐데요.'],
 [/\bi (?:really )?(?:like|love|enjoy) ([a-z][^.,!?]{2,40})/i,'I can tell that you love {x}.','“{x}”를 정말 좋아하시는 게 느껴져요.'],
 [/\bi have ([a-z][^.,!?]{2,40})/i,'It must mean a lot to have {x}.','“{x}”가 있다는 건 큰 의미겠어요.'],
 [/\bi usually ([a-z][^.,!?]{2,40})/i,'You usually {x}. That is a nice habit.','보통 “{x}” 하시는군요. 좋은 습관이에요.'],
 [/\bi (?:think|believe) (?:that )?([a-z][^.!?]{4,60})/i,'I see why you think so.','왜 그렇게 생각하시는지 알겠어요.'],
 [/\bbecause ([a-z][^.!?]{3,60})/i,'I see. That is a good reason.','그렇군요. 좋은 이유예요.']];
const NOECHO=/\b(die|dead|kill|hurt|hate|steal|drunk|drugs?|fight|hit|suicide)\b/i;
const swap=s=>s.replace(/\b(my|me|i|mine|myself|i'm)\b/gi,w=>({my:'your',me:'you',i:'you',mine:'yours',myself:'yourself',"i'm":'you are'}[w.toLowerCase()])).trim();
const GREET=[[['It is good to see you! Let us just talk, no rush.','만나서 반가워요! 편하게 이야기해요, 서두를 것 없어요.'],['Come in, come in! I made us some tea.','어서 들어와요! 차를 준비했어요.'],['There you are! I have been looking forward to this.','왔군요! 기다리고 있었어요.']]][0];
let seq=0;
const say=(S,en,ko)=>{S.turns.push({id:'b'+S.n++,who:'npc',t:en,ko});if(S.turns.length>90)S.turns.splice(0,S.turns.length-90)};
const askQ=(S,o,q,topicQ)=>{S.cur=q[0];S.curKo=q[1];S.exp=topicQ||null;S.asked.push(q[0]);if(S.asked.length>160)S.asked.splice(0,60)};
function nextQ(S){
  let t=BOTTOPICS.find(x=>x.id===S.topic);S.tn=(S.tn||0)+1;
  let c=t.q.filter(o=>!S.asked.includes(o.q[0]));let pre=null;
  if(!c.length||S.tn>4){const o=BOTTOPICS.filter(x=>x.id!==S.topic&&x.q.some(q=>!S.asked.includes(q.q[0])));if(!o.length)S.asked=[];t=pick(o.length?o:BOTTOPICS);S.topic=t.id;S.tn=0;c=t.q.filter(q=>!S.asked.includes(q.q[0]));pre=pick([['By the way,','그런데요,'],['Let me ask you something else.','다른 것도 물어볼게요.'],['I am curious about one more thing.','하나 더 궁금해요.']])}
  const o=pick(c);return{o,pre};
}
export function createBot(npc,topic){
  const S={id:'bot'+Date.now().toString(36)+(seq++),kind:'bot',status:'active',npc,scene:'cafe',topic:topic||pick(BOTTOPICS).id,turns:[],n:0,asked:[],used:[],shown:[],cur:'',curKo:'',sec:0,paid:0,last:Date.now(),valid:0,rank:1,stuck:0};
  const g=pick(GREET),{o}=nextQ(S);askQ(S,o,o.q,o);say(S,g[0]+' '+o.q[0],g[1]+' '+o.q[1]);return S;
}
export function setTopic(S,id){S.topic=id;S.tn=0;const{o}=nextQ(S);askQ(S,o,o.q,o);say(S,'Good choice! '+o.q[0],'좋은 선택이에요! '+o.q[1])}
const fresh=(S,a)=>{const c=a.filter(x=>!S.used.includes(x[0])),x=pick(c.length?c:a);S.used.push(x[0]);if(S.used.length>50)S.used.shift();return x};
const plural=(w,c)=>{if(['nature','animal','vehicle','home'].includes(c))return w.replace(/(?<!s)s$/,'');if(c==='flower'||c==='fruit')return/s$/.test(w)?w:w+'s';if(c==='media')return/s$|tv|music|jazz|trot|poetry/.test(w)?(w==='tv'?'TV':w):w+'s';if(c==='place')return w.replace(/\b[a-z]/g,x=>x.toUpperCase());return w};
// 한 번의 말에 대한 답을 만든다. 돌려주는 값: 이번 말이 대화 시간으로 인정되는지
export function stepBot(S,t,via){
  t=t.trim().slice(0,600);const a=analyze(t,S),g=grammar(t),me={id:'b'+S.n++,who:'me',t,via,valid:false};S.turns.push(me);
  const back=(p)=>say(S,p[0]+' '+S.cur,p[1]+' '+S.curKo);
  if(/[가-힣]/.test(t)&&a.n<3){const k=KO2EN.find(x=>x[0].test(t));S.stuck++;back(k?[`In English, you can say: "${k[1]}" Try it!`,`영어로는 “${k[1]}”라고 하면 돼요. 해 보세요!`]:['I only know a little Korean. Try one or two English words.','한국어는 조금밖에 몰라요. 영어로 한두 단어만 말해 보세요.']);return false}
  if(a.clar){back(['Of course. I asked,','그럼요. 이렇게 물었어요.']);return false}
  if(a.stuck){const{o}=nextQ(S);askQ(S,o,o.q,o);say(S,'That is fine. Here is an easier one. '+o.q[0],'괜찮아요. 더 쉬운 걸 물어볼게요. '+o.q[1]);return false}
  if(a.gib){S.stuck++;back(['Sorry, I did not catch that.','미안해요, 잘 못 들었어요.']);return false}
  if(a.repeat){back(['You told me that already! I do remember.','아까 말해 줬어요! 기억하고 있어요.']);return false}
  S.stuck=0;me.valid=true;S.valid++;me.n=a.n;me.errs=g.errs.length;if(g.errs.length){me.fix=g.fixed;me.note=g.errs[0]}
  const nm=t.match(/(?:my name is|my name's|call me)\s+([a-z][a-z-]{1,14})/i);
  let r=[],q=null,tq=null;const exp=S.exp,yes=/^\W*(yes|yeah|yep|sure|of course|i do|i have|i did|i am|definitely|absolutely|always|sometimes|often)\b/i.test(t),no=/^\W*(no|nope|not|never|i don'?t|i haven'?t|i didn'?t|i'?m not)\b/i.test(t);
  if(nm){S.name=cap(nm[1]);r.push([`${S.name}, what a lovely name!`,`${S.name}, 정말 예쁜 이름이에요!`])}
  const ii=INTENTS.findIndex(i=>i.re.test(t)),L=LEX.find(x=>x.re.test(t)),wish=/\bi(?:'d| would)? (?:want|like|love) to [a-z]/i.test(t)&&!NOECHO.test(t),strong=ii>=0&&(ii<CUT||!L)&&!(wish&&!a.asks);
  if(!nm&&strong){const i=INTENTS[ii];r.push(fill(fresh(S,i.r),S));const c=i.q.filter(x=>!S.asked.includes(x[0]));if(c.length)q=pick(c);if(/\bbye\b/.test(i.re.source)){S.bye=true;S.status='done';say(S,r[0][0],r[0][1]);return true}if(/different/.test(i.re.source))S.tn=9}
  else if(!nm&&(yes||no)&&a.n<=5&&!L){r.push(fresh(S,yes?YES:NO));if(exp)q=yes?exp.y:exp.n}
  else if(!nm&&L&&!wish){const T=TPL[L.c],v={x:plural(L.w,L.c),k:L.k};if(exp&&(yes||no))r.push(fresh(S,yes?YES:NO));r.push(fill(fresh(S,T.r),S,v));const c=T.q.filter(x=>!S.asked.includes(x[0]));if(c.length&&S.lexRun!==2){q=pick(c);S.lexRun=(S.lexRun||0)+1}else S.lexRun=0}
  else if(!nm){
    const e=ECHO.find(x=>x[0].test(t));
    if(a.asks)r.push(['Good question! I would have to think about that one.','좋은 질문이에요! 그건 좀 생각해 봐야겠어요.']);
    else if(e&&!g.errs.length&&!NOECHO.test(t)){const x=swap(t.match(e[0])[1]);r.push([e[1].replace('{x}',x),e[2].replace('{x}',x)])}
    else if(exp&&(yes||no)){r.push(fresh(S,yes?YES:NO));q=yes?exp.y:exp.n}
    else r.push(fresh(S,ACK));
  }
  if(q&&S.asked.includes(q[0]))q=null;
  if(!q){const n=nextQ(S);q=n.o.q;tq=n.o;if(n.pre){const c=n.pre[0].endsWith(',');r.push([n.pre[0]+' '+(c?q[0][0].toLowerCase()+q[0].slice(1):q[0]),n.pre[1]+' '+q[1]]);askQ(S,null,q,tq);say(S,r.map(x=>x[0]).join(' '),r.map(x=>x[1]).join(' '));return true}}
  askQ(S,null,q,tq);say(S,[...r.map(x=>x[0]),q[0]].join(' '),[...r.map(x=>x[1]),q[1]].join(' '));
  return true;
}
export const topics=BOTTOPICS;
