// 기기 안에서 동작하는 대화 엔진과 평가기. 화면·저장과 분리된 순수 모듈.
import {EVENTS,NPCS} from './events.js';
import {SITS,TOPICS} from './study.js';
import {DICT,lookup} from './glossary.js';
import {story} from './stories.js';

export const words=t=>(t.toLowerCase().replace(/[’]/g,"'").match(/[a-z]+(?:'[a-z]+)?|\d+/g)||[]);
export function sim(a,b){const A=new Set(words(a)),B=new Set(words(b));if(!A.size||!B.size)return 0;let n=0;for(const x of A)if(B.has(x))n++;return 2*n/(A.size+B.size)}
const STOP=new Set('a an the i you he she it we they me my your our his her their is are am was were be been do does did to of in on at for with and or but so that this these those not no yes please very really can will would could should have has had just there here them us as by from if then than too also'.split(' '));
const COMMON=new Set('mina jane like go went going good yes no ok okay hi hello thanks sure maybe really because home tv hike swim read walk watch sleep eat cook clean rest husband wife son daughter mother father sister brother kids children dog cat church school office park river mountain'.split(' '));
export const addVocab=a=>{for(const w of a)COMMON.add(w)};
const isWord=w=>/^\d+$/.test(w)||COMMON.has(w)||STOP.has(w)||!!(lookup(w)||{}).ko;

// 의미 전달에 영향을 주는 대표 오류만 확인한다. [패턴, 고친 형태, 설명ko, 설명en]
const B='go|like|have|want|need|work|live|make|take|know|think|love|play|look|eat|cook|come|help|enjoy|feel';
const S3={go:'goes',have:'has',do:'does'};
const PAST={went:'go',liked:'like',had:'have',ate:'eat',saw:'see',bought:'buy',came:'come',made:'make',took:'take',was:'be',goes:'go',likes:'like',has:'have',wants:'want'};
const RULES=[
[new RegExp(`(?<!\\b(?:does|did|do|can|could|will|would|should|let|make|made|help|to|may|might|must|and|see|watch) )\\b(he|she|it) (${B})\\b`,'gi'),(m,a,b)=>a+' '+(S3[b.toLowerCase()]||b+'s'),'he/she/it 뒤의 동사에는 -s를 붙여요.','Add -s to the verb after he, she or it.'],
[/(?<!and )\bI (is|are)\b/gi,()=>'I am','I 뒤에는 am을 써요.','Use "am" after I.'],
[/\b(you|we|they|people|children) (is|was)\b/gi,(m,a,b)=>a+(/is/i.test(b)?' are':' were'),'여럿이거나 you일 때는 are/were를 써요.','Use are/were with you, we, they and plurals.'],
[/\bI(?:'m| am) (go|like|want|need|have|live|work|think|agree|eat|love|know)\b/gi,(m,a)=>'I '+a,'일반동사 앞에는 am을 쓰지 않아요.','Do not use "am" before a main verb.'],
[/\b(didn't|doesn't|don't|did not|does not|do not) (went|liked|had|ate|saw|bought|came|made|took|goes|likes|has|wants)\b/gi,(m,a,b)=>a+' '+PAST[b.toLowerCase()],'don\'t/didn\'t 뒤에는 동사 원형이 와요.','Use the base verb after don\'t or didn\'t.'],
[/\b(can|could|will|would|should|must|might) to (\w+)/gi,(m,a,b)=>a+' '+b,'can, will 같은 조동사 뒤에는 to를 쓰지 않아요.','Do not use "to" after can, will, should.'],
[/\b(can|could|will|would|should|must|might) (goes|went|likes|has|wants|came|made|ate|saw|bought)\b/gi,(m,a,b)=>a+' '+PAST[b.toLowerCase()],'조동사 뒤에는 동사 원형이 와요.','Use the base verb after can, will, should.'],
[/\bmore (better|cheaper|easier|bigger|smaller|nicer|older)\b/gi,(m,a)=>a,'이미 비교급이라 more가 필요 없어요.','The word is already comparative, so drop "more".'],
[/\b(yesterday|last (?:week|night|year|month)),? (i|we|she|he|they) (go|eat|buy|see|meet|have)\b/gi,(m,a,b,c)=>`${a} ${b} ${({go:'went',eat:'ate',buy:'bought',see:'saw',meet:'met',have:'had'})[c.toLowerCase()]}`,'지난 일은 과거형으로 말해요.','Use the past tense for past events.'],
[/\b(i|we|she|he|they) (go|eat|buy|see|meet|have)\b([^.!?]*\b(?:yesterday|last (?:week|night|year|month)))\b/gi,(m,b,c,d)=>`${b} ${({go:'went',eat:'ate',buy:'bought',see:'saw',meet:'met',have:'had'})[c.toLowerCase()]}${d}`,'지난 일은 과거형으로 말해요.','Use the past tense for past events.'],
[/\bvery (like|love|enjoy|want)\b/gi,(m,a)=>'really '+a,'동사를 강조할 때는 really를 써요.','Use "really" to stress a verb.'],
[/\b(go|went|going) to (home|shopping|hiking|swimming|there|here|abroad)\b/gi,(m,a,b)=>a+' '+b,'home, shopping 앞에는 to를 쓰지 않아요.','Do not use "to" before home or shopping.'],
[/\b(want|hope|would like|'d like) (go|eat|buy|see|meet|have|learn|travel|visit|drink|stay|sit|exchange)\b/gi,(m,a,b)=>a+' to '+b,'want 뒤에 동사가 오면 to를 넣어요.','Add "to" between want and the next verb.'],
[/\ba (apple|hour|egg|idea|umbrella|orange|artist|old|elegant|expensive|example|hotel room upgrade|interesting|important)\b/gi,(m,a)=>'an '+a,'모음 소리 앞에는 an을 써요.','Use "an" before a vowel sound.'],
[/\bmany (money|water|furniture|luggage|advice|food)\b/gi,(m,a)=>'a lot of '+a,'셀 수 없는 말에는 a lot of를 써요.','Use "a lot of" with uncountable words.'],
[/\bmuch (people|friends|books|places|things|guests|children)\b/gi,(m,a)=>'many '+a,'셀 수 있는 말에는 many를 써요.','Use "many" with countable words.'],
[/\bdiscuss about\b/gi,()=>'discuss','discuss 뒤에는 about을 쓰지 않아요.','Do not use "about" after discuss.']
];
export function grammar(t){const out=[];let fixed=t;for(const [re,fn,ko,en] of RULES){re.lastIndex=0;if(re.test(fixed)){re.lastIndex=0;fixed=fixed.replace(re,fn);out.push({ko,en})}}return{errs:out,fixed}}

const CLAR=/\b(say (that|it) again|repeat|pardon|slow(ly|er)|speak slow|don'?t understand|didn'?t (catch|hear|understand)|what does (that|it|\w+) mean|what do you mean|one more time)\b|^\s*(sorry|what|excuse me|pardon me)\s*\?+\s*$/i;
const STUCK=/^(um+|uh+|hmm+|well)?[\s,.]*(i (really )?(don'?t|do not) know|no idea|help( me)?|i'?m not sure|pass)[\s.!]*$/i;
export function analyze(t,S){
  const w=words(t),ko=(t.match(/[가-힣]/g)||[]).length,known=w.filter(isWord).length;
  const mine=S?S.turns.filter(x=>x.who==='me'&&x.valid):[],npc=S?S.turns.filter(x=>x.who==='npc').slice(-4):[];
  return{w,n:w.length,korean:ko>0&&ko>=w.length,
    gib:w.length===0||(w.length>=3&&known/w.length<.34)||(w.length<3&&w.every(x=>x.length>3&&!/[aeiouy]/.test(x))),
    clar:CLAR.test(t),stuck:STUCK.test(t.trim()),
    repeat:w.length>=3&&mine.some(x=>sim(x.t,t)>=.9),
    copy:w.length>=4&&npc.some(x=>x.t.split(/(?<=[.!?])\s+/).some(s=>words(s).length>=4&&sim(s,t)>=.85)),
    asks:/\?\s*$|\b(how about you|and you|what about you)\b/i.test(t)||/^(what|where|when|who|why|how|do you|are you|can (i|you|we)|could (i|you|we)|would you|is there)\b/i.test(t.trim()),
    suggest:/\b(let'?s|how about|what about|why don'?t we|we could|shall we|maybe we|perhaps we)\b/i.test(t),
    react:/\b(thank|thanks|nice to meet|sounds|i see|i agree|i understand|good idea|great|of course|you'?re welcome|really\?|sorry|no problem)\b/i.test(t),
    link:/\b(and|but|because|so|if|when|although|however|since|then|also|for example|while|that|which|who|instead)\b/i.test(t)};
}
const R=(re,en,ko,q,qk)=>({re,en,ko,q,qk});
const REACT=[
R(/\bhik(e|ing)|climb/i,'Hiking sounds refreshing.','등산이라니 상쾌하겠어요.','Where do you usually hike?','보통 어디로 등산 가요?'),
R(/\bswim/i,'Swimming is such good exercise.','수영은 정말 좋은 운동이죠.','How often do you swim?','얼마나 자주 수영해요?'),
R(/\bread(ing)?\b|\bbooks?\b|novel/i,'A good book is the best company.','좋은 책은 최고의 친구죠.','What are you reading now?','지금은 뭘 읽고 있어요?'),
R(/\bcook|\bbak(e|ing)/i,'I can almost smell it!','벌써 냄새가 나는 것 같아요!','What do you cook best?','뭘 제일 잘 만들어요?'),
R(/\bgarden|plants?\b|flowers?\b/i,'How lovely. Growing things takes patience.','멋져요. 무언가를 키우는 건 인내가 필요하죠.','What do you grow?','뭘 키우세요?'),
R(/movie|drama|film|\btv\b|netflix/i,'I love a good story on screen.','저도 화면 속 좋은 이야기를 좋아해요.','What did you watch recently?','최근에 뭘 봤어요?'),
R(/\b(music|sing(ing)?|piano|songs?|concert)\b/i,'Music changes the whole day.','음악은 하루를 바꿔 주죠.','What kind of music do you like?','어떤 음악을 좋아해요?'),
R(/yoga|gym|exercise|golf|tennis|pilates/i,'You take good care of yourself.','스스로를 잘 돌보시네요.','How long have you been doing that?','얼마나 오래 하셨어요?'),
R(/\bwalk/i,'A walk clears the mind.','산책은 머리를 맑게 해 주죠.','Where do you like to walk?','어디를 걷는 걸 좋아해요?'),
R(/shop(ping)?\b/i,'Shopping can be a little adventure.','쇼핑은 작은 모험 같죠.','What do you like to buy?','뭘 사는 걸 좋아해요?'),
R(/church|temple|pray/i,'It is nice to have a peaceful place.','평온한 곳이 있다는 건 좋은 일이에요.'),
R(/\b(rest|sleep|nap|nothing|stay home|at home)\b/i,'A quiet day is a gift.','조용한 하루는 선물 같죠.'),
R(/grand(son|daughter|child|kid)/i,'You must be so proud.','정말 자랑스러우시겠어요.'),
R(/\b(husband|wife|son|daughter|family|mother|father|mom|dad|sister|brother|kids?|children)\b/i,'Family makes everything warmer.','가족은 모든 걸 따뜻하게 하죠.'),
R(/\bfriends?\b/i,'Good friends are precious.','좋은 친구는 소중하죠.'),
R(/\b(alone|by myself)\b/i,'Time alone can be wonderful, too.','혼자만의 시간도 좋죠.'),
R(/paris|italy|japan|travel|trip|europe|jeju|busan|seoul|hawaii|spain/i,'What a wonderful place to picture.','상상만 해도 멋진 곳이네요.'),
R(/\b(sad|difficult|hard|sick|tired|lonely|lost|died)\b/i,'That cannot have been easy. Thank you for telling me.','쉽지 않았겠어요. 말해 줘서 고마워요.'),
R(/\bbecause\b/i,'That is a good reason.','좋은 이유네요.'),
R(/\b(dollars?|percent|\d{2,})\b/i,'Clear numbers help a lot.','숫자가 분명하니 좋네요.'),
R(/\b(if|unless)\b/i,'I like how you think ahead.','미리 생각하는 점이 좋아요.'),
R(/\b(but|however|although)\b/i,'I see, there are two sides to it.','그렇군요, 양면이 있네요.')
];
const ACK=[[['I see.','그렇군요.'],['All right.','알겠어요.'],['Oh, really?','아, 정말요?'],['Thank you for telling me.','알려 줘서 고마워요.'],['Good to know.','그렇군요, 좋아요.']],
[['That makes sense.','일리가 있어요.'],['I appreciate you explaining that.','설명해 줘서 고마워요.'],['Fair enough.','충분히 이해돼요.'],['All right, I follow you.','네, 잘 이해했어요.'],['Interesting.','흥미롭네요.']],
[['That gives me something to think about.','생각할 거리를 주시네요.'],['You put that well.','잘 표현하셨어요.'],['I had not looked at it that way.','그렇게는 생각해 보지 못했어요.'],['There is real depth in that.','깊이 있는 말씀이에요.'],['Go on, I am listening closely.','계속하세요, 귀 기울이고 있어요.']]];
const lv=r=>r<=3?0:r<=6?1:2;
export const need=r=>[0,1,3,4,5,6,6,7,8,9,9][r];
const VT=[0,6,9,12,18,24,32,42,54,72,80];
function persona(t,npc){
  const p=NPCS[npc],s=t.toLowerCase();
  if(/your name|who are you/.test(s))return[`I am ${npc}. Nice to meet you.`,`저는 ${npc}예요. 만나서 반가워요.`];
  if(/where (are|do) you (from|live|come)/.test(s))return[`I am from ${p.from}.`,'제 고향 이야기를 들려드렸어요.'];
  if(/how are you/.test(s))return['I am very well, thank you.','아주 잘 지내요, 고마워요.'];
  if(/what do you do|your job/.test(s))return[`I am a ${p.en.toLowerCase()}.`,`저는 ${p.ko}예요.`];
  if(/(how|what) about you|and you\b|do you (like|love|enjoy)|what do you (like|enjoy|usually)/.test(s))return[`As for me, I love ${p.likes}.`,'저는 제가 좋아하는 걸 즐겨요.'];
  if(/\b(can|could|may) (i|we)\b/.test(s))return['Yes, of course you can.','네, 물론이죠.'];
  if(/\b(can|could|would|will) you\b/.test(s))return['Of course, I would be happy to.','물론이죠, 기꺼이요.'];
  if(/what time|when/.test(s))return['Any time that suits you is fine with me.','편하신 시간이면 저는 다 좋아요.'];
  if(/how much/.test(s))return['It is a fair price, I promise.','합리적인 가격이에요.'];
  if(/recommend|what do you think/.test(s))return['I would trust your taste on that.','그건 당신의 안목을 믿을게요.'];
  return['Good question! I would say it depends on the day.','좋은 질문이에요! 그날그날 다른 것 같아요.'];
}
const nameOf=t=>{const m=t.match(/(?:my name is|my name's|call me|i'?m|i am)\s+([a-z][a-z-]{1,14})\b/i);if(!m||isWord(m[1].toLowerCase())&&!/^(mina|jane)$/i.test(m[1])||/ing$/i.test(m[1]))return null;return m[1][0].toUpperCase()+m[1].slice(1)};
const fill=(a,S)=>a.map(x=>x.replaceAll('{npc}',S.npc));
let seq=0;const uid=p=>p+Date.now().toString(36)+(seq++).toString(36)+Math.random().toString(36).slice(2,5);
const say=(S,en,ko,x={})=>{S.turns.push({id:'t'+S.turns.length,who:'npc',t:en,ko,...x});S.rev++};

export function create(kind,o={}){
  const S={id:uid('s'),kind,mode:o.mode||'live',status:'active',turns:[],rev:0,supp:0,stuck:0,shown:[],asked:[],at:Date.now(),gi:0,qi:0};
  if(kind==='rank'){
    const e=EVENTS[o.rank-1],alt=(o.attempt||0)%2===1;
    Object.assign(S,{rank:o.rank,alt,npc:alt?e.alt:e.npc,scene:alt&&e.rank===1?'garden':e.scene,goals:e.g.map(()=>null)});
    const q=first(S,0);say(S,(alt?e.aopen:e.open)[0]+' '+q[0],(alt?e.aopen:e.open)[1]+' '+q[1]);S.cur=q[0];S.curKo=q[1];S.asked.push(q[0]);
  }else if(kind==='free'){
    const t=TOPICS[o.topic];Object.assign(S,{topic:o.topic,npc:o.npc,scene:o.scene||'cafe',rank:o.rank||1,rel:0});
    const q=t.q[0];let a=['It is so good to see you!','만나서 정말 반가워요!'];
    if(o.memory)a=[`It is so good to see you! Last time you told me, "${o.memory}" I still remember that.`,`다시 만나서 반가워요! 지난번에 "${o.memory}"라고 했던 말, 기억하고 있어요.`];
    say(S,a[0]+' '+q[0],a[1]+' '+q[1]);S.cur=q[0];S.curKo=q[1];S.asked.push(q[0]);
  }else{ // sit | trip : 한 가지 목적을 달성하는 짧은 대화
    const it=o.item,q=o.variant?it.v:it.q;Object.assign(S,{item:it.id,step:o.step,trip:o.trip,variant:!!o.variant,npc:it.npc,scene:o.scene||'cafe',rank:o.rank||1});
    say(S,q[0],q[1]);S.cur=q[0];S.curKo=q[1];
  }
  return S;
}
const first=(S,g)=>{const G=EVENTS[S.rank-1].g[g];return fill(S.alt&&!(S.rank===1&&g===1)?G.alt:G.q[0],S)};
function answered(S,q,t){ // 방금 답에서 이미 말한 내용은 다시 묻지 않는다
  if(/^who\b.*with/i.test(q))return/\b(with (my|a|our|some)|alone|by myself)\b/i.test(t);
  if(/^(what time|when)\b/i.test(q))return/\b(\d+|noon|morning|o'?clock|yesterday|last|ago|monday|tuesday|wednesday|thursday|friday|saturday)\b/i.test(t);
  if(/^what color/i.test(q))return/\b(red|blue|green|white|black|pink|yellow|beige|grey|gray|brown|purple)\b/i.test(t);
  if(/^(why|what is your strongest reason)/i.test(q))return/\bbecause\b/i.test(t);
  if(/^where\b.*(hike|walk)/i.test(q))return/\b(in|at|near|on) (the |my )?[a-z]+/i.test(t)&&!/^\W*i \w+ \w+ on \w+\W*$/i.test(t);
  return false;
}
export function reaction(S,t,a){
  let en=[],ko=[],fq=null;const add=p=>{en.push(p[0]);ko.push(p[1])};
  if(a.asks)add(persona(t,S.npc));
  const used=S.used||(S.used=[]);
  const r=REACT.find((x,i)=>x.re.test(t)&&!used.includes(i));
  if(r){used.push(REACT.indexOf(r));add([r.en,r.ko]);if(r.q&&!S.asked.includes(r.q)&&!answered(S,r.q,t))fq=[r.q,r.qk]}
  else if(!a.asks){const l=ACK[lv(S.rank||1)];add(l[S.turns.length/2%l.length|0])}
  return{en,ko,fq};
}
const ask=(S,re,q)=>{S.cur=q[0];S.curKo=q[1];S.asked.push(q[0]);say(S,[...re.en,q[0]].join(' '),[...re.ko,q[1]].join(' '))};
const EXTRA=[['Could you tell me a little more about that?','그 이야기를 조금 더 들려주시겠어요?'],['What made you feel that way?','왜 그렇게 느끼셨어요?'],['What would be the best result for you?','당신에게 가장 좋은 결과는 무엇인가요?'],['Is there anything you would add?','덧붙이고 싶은 말이 있나요?'],['How did you come to that idea?','어떻게 그런 생각을 하게 되셨어요?']];

// 사용자의 말 한 번을 처리한다. via: 'text' | 'voice'
export function step(S,t,via='text'){
  if(S.status!=='active')return S;
  t=t.trim().slice(0,600);const a=analyze(t,S),g=grammar(t);
  const me={id:'t'+S.turns.length,who:'me',t,via,q:S.cur,goal:S.kind==='rank'?S.gi:0,valid:false};S.turns.push(me);S.rev++;
  const E=S.kind==='rank'?EVENTS[S.rank-1].g[S.gi]:null,item=itemOf(S);
  const again=()=>E?(S.asked.at(-1)===S.cur&&S.qi===0?E.s:[S.cur,S.curKo]):[S.cur,S.curKo];
  const back=(x,k)=>{const q=again();say(S,x+' '+q[0],k+' '+q[1],{sup:1})};
  if(a.korean){S.stuck++;back('I am sorry, I only speak English. A few words are enough.','미안해요, 저는 영어만 할 줄 알아요. 몇 단어면 충분해요.');return S}
  if(a.clar){me.strat=1;back('Of course.','그럼요.');return S}
  if(a.stuck){S.stuck++;S.supp2=(S.supp2||0)+1;back('That is all right. Take your time.','괜찮아요. 천천히 하세요.');return S}
  if(a.gib){S.stuck++;back('Sorry, I did not catch that.','미안해요, 잘 못 들었어요.');return S}
  if(a.repeat||a.copy){me.dup=1;back('I see. Could you say that in your own way?','그렇군요. 당신만의 말로 해 주시겠어요?');return S}
  S.stuck=0;
  me.valid=true;me.n=a.n;me.errs=g.errs.length;if(g.errs.length){me.fix=g.fixed;me.note=g.errs[0]}
  me.link=a.link;me.act=(a.asks?1:0)+(a.suggest?1:0)+(a.react?1:0);
  me.assist=S.shown.some(x=>sim(x,t)>=.72);
  if(S.kind==='rank')return stepRank(S,t,a,me);
  if(S.kind==='free'){
    const T=TOPICS[S.topic];if(a.n>=2||S.rank<2)S.rel++;
    const re=reaction(S,t,a);S.qi++;
    let q=re.fq&&S.qi<4&&S.topic!=='housewarming'?(S.qi--,S.fu=(S.fu||0)+1,re.fq):T.q[S.qi];
    if(S.fu>2&&q===re.fq){S.qi++;q=T.q[S.qi]}
    if(q)ask(S,re,q);else{S.status='done';say(S,[...re.en,'I really enjoyed our talk. See you again soon!'].join(' '),[...re.ko,'이야기 나눠서 정말 즐거웠어요. 곧 또 봐요!'].join(' '))}
    return S;
  }
  // 짧은 상황 대화
  const ok=item.ok.test(t)||a.n>=4;me.ok=ok;
  if(!ok&&!S.nudge){S.nudge=1;say(S,'I see. Could you tell me a little more? '+S.cur,'그렇군요. 조금 더 말해 주시겠어요? '+S.curKo);return S}
  if(me.assist&&!S.solo){S.solo=1;const q=item.v||null;if(q&&!S.variant){S.cur=q[0];S.curKo=q[1];S.shown=[];say(S,'Lovely! And one more thing: '+q[0],'좋아요! 하나만 더요. '+q[1]);return S}
    S.shown=[];say(S,'Well said! Now, could you say it in your own words?','잘했어요! 이제 당신만의 말로 해 볼까요?');return S}
  const re=item.re||[['Perfect. Thank you!','Wonderful. That is settled, then.','Great. Enjoy your time here!'][S.turns.length%3],['완벽해요. 고마워요!','좋아요. 그럼 그렇게 할게요.','좋습니다. 즐거운 시간 보내세요!'][S.turns.length%3]];
  const pre=a.asks?persona(t,S.npc):['',''];
  S.status='done';S.won=ok;S.line=t;say(S,(pre[0]+' '+re[0]).trim(),(pre[1]+' '+re[1]).trim());
  return S;
}
let tripsRef=null;export const setTrips=t=>tripsRef=t;
export function itemOf(S){if(S.kind==='sit')return SITS.find(x=>x.id===S.item);if(S.kind==='trip')return tripsRef.find(x=>x.id===S.trip).steps[S.step];return null}

function stepRank(S,t,a,me){
  const ev=EVENTS[S.rank-1];let G=ev.g[S.gi];
  const re=reaction(S,t,a),nm=nameOf(t);
  if(nm&&!S.name){S.name=nm;re.en=[`Nice to meet you, ${nm}.`];re.ko=[`반가워요, ${nm} 님.`];re.fq=null;if(S.rank===1&&!S.goals[1]&&!me.assist)S.goals[1]=me.id}
  // 첫 만남 분기: 불확실한 yes는 오답 처리하지 않고 의도를 확인한다
  if(S.rank===1&&S.gi===0&&S.qi===0){
    if(/^\W*(yes|yeah|yep|it is)\W*$/i.test(t)&&!S.confirm&&!S.alt){S.confirm=1;me.rel=1;say(S,'Oh, are you saving it for someone?','아, 누구 자리를 맡아 두신 거예요?');S.cur='Are you saving it for someone?';S.curKo='누구 자리를 맡아 두신 거예요?';return S}
    if(/friend|sorry|coming|waiting|saving/i.test(t)||(S.confirm&&/yes/i.test(t))){re.en=['Of course. I will take the next table.'];re.ko=['그럼요. 옆자리에 앉을게요.'];re.fq=null}
    else if(!nm){re.en=['Thanks! That is very kind.'];re.ko=['고마워요! 정말 친절하시네요.'];re.fq=null}
  }
  const hit=G.ok.test(t)&&(S.rank<4||a.n>=3)||a.n>=need(S.rank)+4;
  me.rel=hit||a.n>=Math.max(1,need(S.rank)-3)?1:0;
  if(hit&&!me.assist&&!S.goals[S.gi])S.goals[S.gi]=me.id;
  if(S.rank>=7&&a.n<4&&S.supp<3&&!me.asked){S.supp++;say(S,re.en.join(' ')+' Could you tell me why?',re.ko.join(' ')+' 이유도 들려주시겠어요?');S.cur='Could you tell me why?';S.curKo='이유도 들려주시겠어요?';return S}
  const q=next(S,t,re);
  if(q)ask(S,re,fill(q,S));
  else{S.status='evaluating';say(S,[...re.en,ev.close[0]].join(' '),[...re.ko,ev.close[1]].join(' '))}
  return S;
}
function next(S,t,re){
  const ev=EVENTS[S.rank-1];
  const count=S.turns.filter(x=>x.who==='me'&&x.valid).length;
  while(S.gi<3){
    const G=ev.g[S.gi];
    if(re.fq&&!S['f'+S.gi]&&S.qi<G.q.length-1&&S.qi>=0&&(S.rank===1?S.gi===2:S.gi<3&&S.rank<4)){S['f'+S.gi]=1;return re.fq}
    while(++S.qi<G.q.length){if(!answered(S,G.q[S.qi][0],t))return G.q[S.qi]}
    if(!S.goals[S.gi]&&!S['a'+S.gi]&&S.supp<3){S['a'+S.gi]=1;S.supp++;S.qi=G.q.length;S.shown=[];return S.alt?G.q[0]:G.alt}
    S.gi++;S.qi=0;S.shown=[];
    if(S.gi<3&&!(S.rank===1&&S.gi===1&&S.goals[1]))return first(S,S.gi);
  }
  S.gi=2;S.qi=99;
  const un=S.goals.findIndex((g,i)=>!g&&!S['b'+i]);
  if(un>=0&&S.supp<3){S['b'+un]=1;S.supp++;S.gi=un;return ev.g[un].s}
  const more=EXTRA.find(q=>!S.asked.includes(q[0]));
  if(count<ev.min&&more)return more;
  const r=evaluate(S);if(Math.abs(r.total-ev.th)<=2&&(S.edge||0)<2&&more){S.edge=(S.edge||0)+1;return more}
  return null;
}
export const WEIGHTS={u:20,a:20,g:15,v:15,p:10,n:10,i:10};
export const total=r=>{let s=0,w=0;for(const k in WEIGHTS)if(r[k]!==null&&r[k]!==undefined){s+=r[k]*WEIGHTS[k];w+=WEIGHTS[k]}return w?100*s/(4*w):0};
export function evaluate(S){
  const ev=EVENTS[S.rank-1],me=S.turns.filter(x=>x.who==='me'),v=me.filter(x=>x.valid),n=v.length,N=need(S.rank);
  if(!n)return{r:{u:0,a:0,g:0,v:0,p:null,n:0,i:0},total:0,pass:false,n,goals:S.goals,src:'local'};
  const rel=v.filter(x=>x.rel).length/n,met=S.goals.filter(Boolean).length,avg=v.reduce((s,x)=>s+x.n,0)/n,err=v.reduce((s,x)=>s+x.errs,0)/n;
  const uniq=new Set(v.flatMap(x=>words(x.t)).filter(w=>!STOP.has(w))).size,T=VT[S.rank],link=v.filter(x=>x.link).length/n,act=v.reduce((s,x)=>s+x.act,0)+me.filter(x=>x.strat).length;
  const lvl=(x,a,b,c)=>x>=a?4:x>=b?3:x>=c?2:1,hi=S.rank>=7;
  const r={u:Math.min(lvl(rel,.9,.7,.5),(S.supp2||0)>2?3:4),a:met===3?(avg>=N?4:3):met===2?2:met===1?1:0,g:err<=.08?4:err<=.25?3:err<=.5?2:1,v:lvl(uniq/T,1.4,.9,.55),p:null,
    n:Math.min(lvl(avg/N,1,.7,.45),4)-(link<(hi?.45:S.rank>3?.25:.1)?1:0),i:Math.min(4,(hi?1:2)+act)};
  r.n=Math.max(1,r.n);
  const tot=total(r);
  return{r,total:tot,pass:n>=ev.min&&met===3&&tot>=ev.th,n,goals:S.goals,src:'local'};
}
// AI 서버의 판정을 그대로 믿지 않고, 실제 존재하는 발화인지와 범위를 확인한다.
export function verify(S,j){
  const ids=new Map(S.turns.filter(x=>x.who==='me'&&x.valid&&!x.assist).map(x=>[x.id,x])),ev=EVENTS[S.rank-1];
  const r={};for(const k in WEIGHTS){const x=j&&j.ratings&&j.ratings[k];r[k]=x===null||x===undefined?null:Math.max(0,Math.min(4,Math.round(+x)))}
  r.p=null;if(['u','a','g','v','n','i'].some(k=>r[k]===null||Number.isNaN(r[k])))return null;
  if(!Array.isArray(j.goals)||j.goals.length!==3)return null;
  const goals=j.goals.map(g=>g&&g.met===true&&ids.has(g.turnId)?g.turnId:null),n=S.turns.filter(x=>x.who==='me'&&x.valid).length,tot=total(r);
  return{r,total:tot,pass:n>=ev.min&&goals.every(Boolean)&&tot>=ev.th,n,goals,src:'ai',next:typeof j.next==='string'?j.next.slice(0,200):''};
}
export function feedback(S,res){
  const v=S.turns.filter(x=>x.who==='me'&&x.valid),good=v.filter(x=>!x.errs&&!x.assist).sort((a,b)=>b.n-a.n).slice(0,2).map(x=>x.t);
  const bad=v.find(x=>x.fix),ev=EVENTS[S.rank-1],miss=res.goals.findIndex(x=>!x);
  const fix=bad?{from:bad.t,to:bad.fix,ko:bad.note.ko,en:bad.note.en}:{from:null,to:ev.g[miss>=0?miss:2].ex[1],ko:'이렇게도 말해 볼 수 있어요.',en:'You could also say it this way.'};
  const r=res.r,low=miss>=0?'goal':Object.keys(r).filter(k=>r[k]!==null).sort((a,b)=>r[a]-r[b])[0];
  return{good,fix,miss,low,practice:ev.g.map((g,i)=>({q:S.alt?g.q[0][0].replace('{npc}',S.npc):g.alt[0],ko:S.alt?g.q[0][1].replace('{npc}',S.npc):g.alt[1],ex:g.ex[i%2]}))};
}
// 기억 후보: 사용자가 직접 말한 취향만. 연락처·주소·계좌로 보이면 제외한다.
export function memories(S){
  const out=[];for(const x of S.turns)if(x.who==='me'&&x.valid&&!x.errs&&x.n>=3&&x.n<=14){
    if(/\d{3,}|@|address|phone|account|bank|password|street|road no|apartment \d/i.test(x.t))continue;
    if(/^(i (really )?(like|love|enjoy|usually|often|always|want to|prefer)|my favorite)\b/i.test(x.t))out.push(x.t.replace(/[.!]*$/,'.'))}
  return[...new Set(out)].slice(0,2);
}
// 지금 질문에 어울리는 예문. 목표 질문은 대본 예문을, 이어지는 질문은 질문 종류에 맞는 말문을 보여 준다.
export function hints(S){
  if(S.kind==='story')return[story(S.story).b[Math.min(S.bi,3)].ex[0]];
  const it=itemOf(S);if(it&&!S.solo)return[it.ex];
  const q=S.cur;
  if(S.kind==='rank'){const g=EVENTS[S.rank-1].g[Math.min(S.gi,2)];if([g.q[0][0].replace('{npc}',S.npc),g.alt[0],g.s[0]].includes(q)||/saving it/.test(q))return g.ex}
  const w=(q.split(/(?<=[.!?,])\s+/).at(-1).match(/^(so, |by the way, )?(\w+)( \w+)?/i)||[]),a=(w[2]||'').toLowerCase(),b=(w[3]||'').trim().toLowerCase();
  if(a==='who'||a==='whose')return['My best friend.','Someone in my family.'];
  if(a==='where')return['It is near my house.','Somewhere by the sea.'];
  if(a==='when'||a==='how'&&/often|long/.test(b))return['About two weeks ago.','Once or twice a week.'];
  if(a==='how'&&b==='many')return['Just two of us.','Maybe three people.'];
  if(a==='how'&&b==='much')return['About half of it.','Around two hundred dollars.'];
  if(a==='why')return['Because it means a lot to me.','Mainly because it helps people.'];
  if(a==='how')return['I would take it step by step.','First, I would talk with everyone.'];
  if(a==='what'&&b==='color')return['It is dark blue.','It is white with flowers.'];
  if(a==='what'||a==='which')return['For me, it would be time with my family.','I would say something simple and warm.'];
  return['Yes, I think so.','Not really. Only sometimes.'];
}
