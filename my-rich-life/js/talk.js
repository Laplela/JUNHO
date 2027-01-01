// 대화 화면: 자유 회화 · 상황 대화 · 승급 초대 · 여행
import {$,app,L,P,esc,usd,ic,act,sheet,closeSheet,toast,me} from './core.js';
import {st,meta,save,saveMeta,complete,promote,friend,invited,day,buyTrip,fine,talkTime,didAct,RATE} from './state.js';
import * as E from './engine.js';
import {EVENTS,RANKS,NPCS,TRIPS} from './events.js';
import {SITS,TOPICS} from './study.js';
import {bg} from './scenes.js';
import {speak,hush,canListen,listen,listening,stop,framed} from './speech.js';
import {lookup} from './glossary.js';
import {createBot,stepBot,setTopic,topics} from './bot.js';
import {createStory,stepStory} from './storyplay.js';
import {story,prize,CH} from './stories.js';
import {go,draw} from './views.js';
import {storyQuiz} from './modes.js';
import {fx,place} from './audio.js';
E.setTrips(TRIPS);
let S=null,key='',busy=false,ui={},from='home';
export const talking=()=>!!S;
const titleOf=()=>S.kind==='story'?L(S.story+'화 · '+story(S.story).ko,'Ep. '+S.story+' · '+story(S.story).en):S.kind==='bot'?L('자유 대화','Free chat'):S.kind==='rank'?P([EVENTS[S.rank-1].ko,EVENTS[S.rank-1].en]):S.kind==='free'?P([TOPICS[S.topic].ko+' 이야기',TOPICS[S.topic].en]):P([E.itemOf(S).ko,E.itemOf(S).en]);
export function start(k,make,back){
  key=k;from=back||'home';const old=st.sessions[k];
  S=old&&old.status==='active'?old:old&&old.kind==='story'&&old.status==='done'?old:make();const resumed=S===old;st.sessions[k]=S;
  const ks=Object.keys(st.sessions);if(ks.length>12)for(const x of ks.slice(0,ks.length-12))if(x!==k)delete st.sessions[x];
  ui={ko:false,hint:false,draft:''};save();place(S.scene);fx(S.kind==='rank'?'mail':'door',.6);S.last=Date.now();render();if(resumed)toast(L('지난 대화를 이어서 해요','Picking up where you left off'));
  if(meta.sound)speakLast();else auto();
}
const last=()=>S.turns.filter(x=>x.who==='npc').at(-1);
const speakLast=slow=>{const s=S,n=s.turns.length,end=()=>{if(S===s&&s.turns.length===n)auto()};micOff();micUI(kb?'kb':'talk');if(!speak(last().t,{npc:S.npc,slow,end})){toast(L('이 기기는 음성 재생을 지원하지 않아요','Audio is not supported on this device'))}};
// ── 말로 대화하기: 친구의 말이 끝나면 자동으로 듣고, 인식한 문장을 잠시 보여 준 뒤 보낸다
let sendT=0,miss=0,mst='',kb=false,silent=0; // kb: 음성 인식을 못 쓰는 화면에서 키보드의 받아쓰기로 말하는 방식
const handsOn=()=>meta.hands&&meta.mic&&canListen()&&!kb;
function micOff(){clearTimeout(sendT);sendT=0;stop(true);micUI('')}
function auto(){micUI('');if(handsOn()&&S&&S.status==='active'&&!busy&&miss<2&&!ui.draft&&document.activeElement!==$('#say')&&$('#sheet').hidden){const s=S,n=s.turns.length;setTimeout(()=>{if(S===s&&s.turns.length===n&&!listening()&&!mst&&document.activeElement!==$('#say')&&$('#sheet').hidden)hear(true)},280)}else if(kb)micUI('kb')}
function micUI(s){mst=s;const b=$('#mic'),m=$('#mst');if(!b||!m)return;b.classList.toggle('rec',s==='on');b.classList.toggle('prep',s==='prep');b.innerHTML=ic(s==='on'||s==='prep'?'stop':'mic');
  m.className='mst '+s;m.innerHTML=s==='prep'?L('마이크를 준비하고 있어요…','Getting the mic ready…'):s==='kb'?L('키보드의 마이크 버튼을 누르고 말하세요','Tap the mic key on your keyboard and speak'):s==='on'?`<i></i><i></i><i></i> ${L('듣고 있어요. 영어로 말해 보세요','Listening. Speak in English')}`:s==='send'?`${L('곧 보내요','Sending soon')} <button class="lk" data-a="tkEdit">${L('잠깐, 고칠래요','Wait, let me edit')}</button>`:s==='talk'&&handsOn()?L(S.npc+'의 말이 끝나면 마이크가 켜져요','The mic turns on when '+S.npc+' finishes'):handsOn()?L('마이크를 누르고 말해 보세요','Tap the mic and speak'):''}
function hear(byAuto){
  const s=S,pre=ui.draft.trim();clearTimeout(sendT);micUI('prep');
  listen({ready:()=>{if(S===s)micUI('on')},text:t=>{const x=$('#say');if(S===s&&x){ui.draft=(pre+' '+t).trim();x.value=ui.draft;x.dispatchEvent(new Event('input'))}},
    done:t=>{if(S!==s)return;miss=0;silent=0;ui.voice=true;ui.draft=(pre+' '+t).trim();const x=$('#say');if(x){x.value=ui.draft;x.dispatchEvent(new Event('input'))}
      if(meta.hands){micUI('send');sendT=setTimeout(()=>{if(S===s&&mst==='send')act.tkSend()},1800)}else{micUI('');toast(L('확인하고 보내세요. 고칠 수도 있어요','Check it, then send. You can edit it'))}},
    fail:e=>{if(S!==s)return;micUI('');if(e==='stuck'||e==='start'||(e==='silent'&&++silent>=(framed?1:2)))return offerKb();
      if(/not-allowed|service/.test(e)){if(framed)return offerKb();if(byAuto){miss=9;micUI('');return}micHelp('block');return}
      if(e==='audio-capture')return micHelp('none');if(e==='network')return toast(L('음성 인식에는 인터넷이 필요해요. 글자로 이어가세요','Speech recognition needs the internet. Please type'));
      if(e==='aborted')return;miss++;if(!byAuto||miss>=2)toast(L('잘 들리지 않았어요. 마이크를 누르고 다시 말해 보세요','I could not hear that. Tap the mic and try again'))}});
}
function micHelp(k){const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);sheet(`<h2>${L('마이크를 켤 수 없어요','The microphone is off')}</h2><p>${k==='no'?L('지금 화면은 음성 인식을 지원하지 않아요. 호스팅한 주소(https)를 '+(ios?'사파리':'크롬')+'에서 직접 열면 말로 대화할 수 있어요. 카카오톡이나 다른 앱 안에서는 열리지 않아요.','This view has no speech recognition. Open the hosted https address directly in '+(ios?'Safari':'Chrome')+', not inside another app.'):k==='none'?L('마이크를 찾지 못했어요. 이어폰이나 다른 앱이 마이크를 쓰고 있는지 확인해 주세요.','No microphone was found. Check your earphones or other apps using it.'):ios?L('아이폰 설정 → 앱 → Safari → 마이크를 허용으로 바꾸고, 설정 → 일반 → 키보드 → 받아쓰기를 켜 주세요.','In iPhone Settings, allow the microphone for Safari and turn on Dictation under General, Keyboard.'):L('주소창 왼쪽 아이콘 → 권한 → 마이크를 허용으로 바꾼 뒤 다시 눌러 주세요.','Tap the icon left of the address, open Permissions and allow the microphone.')}</p><p class="sm">${L('그동안은 키보드의 마이크 버튼으로도 받아쓸 수 있어요.','Meanwhile, the mic key on your keyboard also works.')}</p><button class="btn w" data-a="kbGo2">${L('키보드 마이크로 말하기','Use the keyboard mic')}</button><button class="btn l w" data-a="close">${L('닫기','Close')}</button>`)}
act.kbGo2=()=>{kb=true;act.kbGo()};
const SITE='https://laplela.github.io/JUNHO/my-rich-life/';
function offerKb(){kb=true;if(framed)return sheet(`<h2>${L('Safari에서 열면 마이크가 돼요','Open it in your browser to use the mic')}</h2><p>${L('지금은 다른 앱 안의 미리보기라서, 아이폰 설정과 상관없이 그 앱이 마이크를 막고 있어요. 아래 주소를 Safari나 크롬에서 열어 주세요.','This is a preview inside another app, which blocks the mic whatever your phone settings are. Open the address below in Safari or Chrome.')}</p><a class="btn w" href="${SITE}" target="_blank" rel="noopener">${L('게임 주소 열기','Open the game')}</a><p class="sm ct" style="user-select:all;-webkit-user-select:all">${SITE}</p><button class="btn l w" data-a="kbGo">${L('여기서 키보드 마이크로 말하기','Stay here and use the keyboard mic')}</button><p class="sm">${L('키보드를 영어로 바꾸고 마이크를 누른 뒤 말하면, 말을 멈출 때 자동으로 보내요.','Switch to the English keyboard, tap its mic and speak. It sends when you pause.')}</p>`);sheet(`<h2>${L('키보드 마이크로 말해 주세요','Use your keyboard mic')}</h2><p>${L('지금 화면에서는 게임이 마이크 소리를 받지 못하고 있어요. 대신 키보드의 마이크를 쓰면 똑같이 말로 대화할 수 있어요.','The game is not receiving sound here. Your keyboard mic lets you talk just the same.')}</p><p>${L('① 아래 버튼을 눌러 키보드를 열고<br>② 지구본을 눌러 <b>영어 키보드</b>로 바꾼 뒤<br>③ <b>마이크</b>를 누르고 말하세요. 말을 멈추면 자동으로 보내요.','1. Open the keyboard below<br>2. Switch to the <b>English keyboard</b><br>3. Tap its <b>mic</b> and speak. It sends when you pause.')}</p><p class="sm">${L('영어 키보드나 마이크가 안 보이면: 설정 → 일반 → 키보드에서 영어 추가, 받아쓰기 켜기','No English keyboard or mic key? Settings → General → Keyboard: add English and turn on Dictation')}</p><button class="btn w" data-a="kbGo">${L('키보드 열고 말하기','Open the keyboard and speak')}</button><button class="btn l w" data-a="kbNo">${L('게임 마이크 다시 시도','Try the game mic again')}</button>`)}
act.kbGo=()=>{closeSheet();const x=$('#say');if(x){x.focus();micUI('kb')}};act.kbNo=()=>{kb=false;silent=0;closeSheet();hear()};
// 받아쓰기로 들어온 글은 잠시 멈추면 보낸다
function kbIdle(x){clearTimeout(sendT);if(!kb||!meta.hands||!/[a-z]{1,}/i.test(x.value))return;const s=S,v=x.value;sendT=setTimeout(()=>{if(S!==s||$('#say')!==x||x.value!==v)return;micUI('send');sendT=setTimeout(()=>{if(S===s&&mst==='send'&&x.value===v)act.tkSend()},1500)},1700)}
act.tkEdit=()=>{ui.hold=true;clearTimeout(sendT);micUI('');const x=$('#say');x.focus();x.setSelectionRange(x.value.length,x.value.length)};
const wordy=t=>esc(t).replace(/[A-Za-zé’']+(?:&#39;[a-z]+)?/g,m=>/^(amp|lt|gt|quot)$/.test(m)?m:`<span class="wd" data-a="word:${m.replace('&#39;',"’")}">${m}</span>`);
function render(){
  // 키보드가 열려 있으면 입력창을 유지해 키보드가 닫히지 않게 한다
  const keep=$('#say');if(kb&&keep&&document.activeElement===keep&&S.status==='active'&&!$('.hint')&&!ui.hint){keep.value=ui.draft;keep.style.height='auto';$('.bubs').innerHTML=bubs();fitTalk();$('[data-a=tkSend]').disabled=busy;micUI('kb');return}
  const done=S.status!=='active';
  app.innerHTML=`<div class="talk"><img class="bgi" src="${bg(S.scene)}" alt=""><div class="thead"><button class="ic" data-a="tkBack" aria-label="${L('나중에 계속','Continue later')}">${ic('back')}</button><img class="mini" src="art/${S.npc}.webp" alt=""><div class="grow"><b>${S.npc}</b><small>${esc(titleOf())}${S.mode==='practice'?' · '+L('연습','Practice'):''}</small></div><button class="ic" data-a="tkLog" aria-label="${L('대화 기록','Conversation log')}">${ic('log')}</button></div>
  ${S.kind==='story'?`<div class="prog" aria-label="${Math.min(S.bi+1,4)} / 4">${[0,1,2,3].map(i=>`<i class="${i<S.bi?'on':''}"></i>`).join('')}</div>`:S.kind==='bot'?`<div class="earn num" id="earn">${earnTxt()}</div>`:''}<div class="face"><img src="art/${S.npc}.webp" alt="${S.npc}"></div>
  <div class="bubs" aria-live="polite">${bubs()}</div>
  <div class="ctl">${done?`<button class="btn w" data-a="tkEnd" ${busy?'disabled':''}>${S.kind==='story'?L('이야기 확인 문제로','On to the story check'):L('인사하고 마치기','Say goodbye')}</button>`:`
  <div class="tools"><button class="tl" data-a="tkPlay">${ic('play')}${L('다시 듣기','Replay')}</button><button class="tl" data-a="tkSlow">${ic('slow')}${L('천천히','Slow')}</button><button class="tl ${ui.ko?'on':''}" data-a="tkKo" aria-pressed="${ui.ko}">${ic('ko')}${L('번역','Korean')}</button><button class="tl ${ui.hint?'on':''}" data-a="tkHint" aria-pressed="${ui.hint}">${ic('hint')}${L('도움','Help')}</button></div>
  ${ui.hint?hintBox():''}<div id="mst" class="mst" role="status"></div><div class="say"><button class="rb big" id="mic" data-a="tkMic" aria-label="${L('말하기','Speak')}">${ic('mic')}</button><textarea id="say" rows="1" lang="en" autocapitalize="sentences" autocomplete="off" enterkeyhint="send" placeholder="${L('영어로 답하기','Answer in English')}">${esc(ui.draft)}</textarea><button class="rb" data-a="tkSend" aria-label="${L('보내기','Send')}" ${busy?'disabled':''}>${ic('send')}</button></div>${S.kind==='bot'?`<div class="row"><button class="btn l t grow" data-a="botTopic">${L('화제 바꾸기','Change topic')}</button><button class="btn l t grow" data-a="tkFin">${L('대화 마치기','Finish')}</button></div>`:''}${S.kind==='free'&&S.rel>=3?`<button class="lk" data-a="tkFin">${L('오늘은 여기까지 이야기하기','Wrap up the chat')}</button>`:''}`}</div></div>`;
  fitTalk();if(window.ResizeObserver){ro&&ro.disconnect();ro=new ResizeObserver(()=>fitTalk());ro.observe($('.ctl'));ro.observe($('.talk'))}const i=$('#say');
  if(i){const fit=()=>{i.style.height='auto';i.style.height=Math.min(120,i.scrollHeight+4)+'px'};fit();i.addEventListener('input',e=>{ui.draft=i.value;fit();if(e.isTrusted){clearTimeout(sendT);if(mst==='send')micUI(kb?'kb':'');if(!ui.hold)kbIdle(i)}});i.addEventListener('focus',()=>{if(listening())micOff()});i.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();act.tkSend()}})}
}
const mm=x=>`${Math.floor(x/60)}:${String(Math.floor(x%60)).padStart(2,'0')}`;
const earnTxt=()=>L(`대화 ${mm(S.sec)} · +${usd(S.paid)}`,`Talk ${mm(S.sec)} · +${usd(S.paid)}`);
act.botTopic=()=>sheet(`<h2>${L('어떤 이야기를 할까요?','What shall we talk about?')}</h2><div class="chips fw">${topics.map(t=>`<button class="chip ${S.topic===t.id?'on':''}" data-a="botSet:${t.id}">${P([t.ko,t.en])}</button>`).join('')}</div><button class="lk" data-a="close">${L('닫기','Close')}</button>`);
act.botSet=id=>{closeSheet();micOff();setTopic(S,id);save();render();if(meta.sound)speakLast();else auto()};
// 대화 배치: 최근 말이 잘리지 않을 만큼 말풍선 자리를 먼저 잡고, 남는 곳에 얼굴을 둔다.
// 글이 길면 얼굴은 위쪽 작은 사진으로 바뀌고, 그래도 넘치면 친구 말의 첫 줄부터 보이며 내려 읽는다.
let ro=null;
function fitTalk(){const k=$('.talk'),b=$('.bubs');if(!k||!b)return;const el=[...b.querySelectorAll('.bub')];if(!el.length)return;
  const used=[...k.children].filter(x=>!x.matches('.bgi,.face,.bubs')).reduce((h,x)=>h+x.offsetHeight,0),room=k.clientHeight-used,top=el[Math.max(0,el.length-2)],need=b.scrollHeight-top.offsetTop+12,face=room-need;
  k.classList.toggle('long',face<130);b.style.height=Math.max(60,Math.min(need,room))+'px';
  let n=el.length-1;while(n>0&&el[n].classList.contains('me'))n--;const fit=need<=room;b.scrollTop=(fit?top:el[n]).offsetTop-5}
const bubs=()=>{const n=last();return S.turns.slice(-40).map(x=>`<div class="bub ${x.who==='me'?'me':''}">${x.who==='npc'?wordy(x.t):esc(x.t)}${x.who==='npc'&&x===n&&ui.ko&&x.ko?`<span class="ko">${esc(x.ko)}</span>`:''}</div>`).join('')+(busy?'<div class="bub dots"><i></i><i></i><i></i></div>':'')};
function hintBox(){const h=E.hints(S);S.shown=[...new Set([...S.shown,...h])];const q=S.curKo;
  return`<div class="hint"><span class="sm">${L('지금 질문','The question')}: ${esc(L(q,S.cur))}</span>${h.map(x=>`<b>${esc(x)}</b>`).join('')}<span class="sm">${L('내 이야기로 바꿔 말해 보세요.','Try making it your own.')}</span></div>`}
act.tkPlay=()=>speakLast();act.tkSlow=()=>speakLast(true);
act.tkKo=()=>{ui.ko=!ui.ko;render()};act.tkHint=()=>{ui.hint=!ui.hint;render();save()};
act.word=w=>{const d=lookup(w);sheet(`<h2>${esc(d?d.w:w)}</h2><p>${d&&d.ko?esc(d.ko):L('내장 사전에 없는 단어예요.','This word is not in the built-in dictionary.')}</p><div class="row wrap"><button class="btn l grow" data-a="sayWord:${esc(w)}">${ic('play')}${L('발음 듣기','Listen')}</button>${d&&d.ko?'':`<a class="lk" target="_blank" rel="noopener" href="https://en.dict.naver.com/#/search?query=${encodeURIComponent(d?d.w:w)}">${L('네이버 사전에서 보기','Look it up')}</a>`}<button class="btn grow" data-a="close">${L('닫기','Close')}</button></div>`)};
act.sayWord=w=>speak(w,{npc:'Sophia'});
act.tkLog=()=>sheet(`<h2>${L('대화 기록','Conversation log')}</h2><div class="gap">${S.turns.map(x=>`<div><b>${x.who==='me'?esc(st.name):S.npc}</b><p>${esc(x.t)}</p>${x.ko?`<p class="sm">${esc(x.ko)}</p>`:''}</div>`).join('')}</div><button class="btn w" data-a="close">${L('닫기','Close')}</button>`);
act.tkBack=()=>{micOff();hush();const act1=S.status==='active';save();S=null;go(from);if(act1)toast(L('저장했어요. 언제든 이어서 할 수 있어요','Saved. You can continue any time'))};
act.tkMic=()=>{
  if(mst==='send'){clearTimeout(sendT);return hear()} // 보내기 전에 누르면 이어서 말한다
  if(listening()){stop();return}
  if(kb){const x=$('#say');x.focus();micUI('kb');return}
  if(!canListen())return offerKb();
  miss=0;
  if(!meta.mic){act.micOk=()=>{meta.mic=true;saveMeta();closeSheet();hear()};
    sheet(`<h2>${L('말로 대화하기','Talk with your voice')}</h2><p>${L('친구의 말이 끝나면 마이크가 저절로 켜지고, 말을 마치면 자동으로 보내요. 설정에서 끌 수 있어요.','The mic opens when your friend finishes, and sends when you stop talking. You can turn this off in Settings.')}</p><p class="sm">${L('음성은 휴대폰 브라우저의 음성 인식 기능으로 글자로 바뀝니다. 이때 음성이 브라우저 회사(구글, 애플 등) 서버로 전송될 수 있어요. 게임은 녹음 파일을 저장하지 않습니다.','Your browser turns speech into text, and may send the audio to its maker (Google, Apple) to do so. The game does not keep recordings.')}</p><div class="row"><button class="btn l grow" data-a="close">${L('글자로 할게요','I will type')}</button><button class="btn grow" data-a="micOk">${L('동의하고 말하기','Agree and speak')}</button></div>`);return}
  hear();
};
act.tkSend=()=>{
  const i=$('#say');if(!i||busy)return;const t=i.value.trim();if(!t){toast(L('한 단어도 괜찮아요','Even one word is fine'));return}
  // 위험한 마음이 보이면 놀이를 멈추고 도움받을 곳을 먼저 알린다
  if(/\b(kill(ing)? (myself|me)|suicid(e|al)|want to die|wanna die|end my life|hurt(ing)? myself|better off dead)\b|죽고 ?싶|자살|자해/i.test(t)){micOff();hush();ui.draft='';i.value='';return sheet(`<h2>${L('많이 힘드신가요?','Are you going through a hard time?')}</h2><p>${L('적어 주신 말이 걱정돼요. 이 게임은 도와드릴 수 없지만, 지금 바로 이야기를 들어 줄 사람이 있어요.','Your words worry me. This game cannot help with that, but someone can listen right now.')}</p><p><b>${L('자살예방상담전화 109 (24시간, 한국)','In Korea, call 109 any time, day or night')}</b><br>${L('당장 위험하다면 119나 112에 전화하세요. 가까운 분께 곁에 있어 달라고 말해도 좋아요.','If you are in danger now, call emergency services. You can also ask someone close to stay with you.')}</p><a class="btn w" href="tel:109">${L('109에 전화하기','Call 109')}</a><button class="btn l w" data-a="close">${L('닫기','Close')}</button>`)}
  micOff();hush();fx('paper',.5);const s=S,via=ui.voice?'voice':'text';ui.draft='';ui.voice=false;ui.hint=false;ui.hold=false;
  if(s.kind==='story'){const{why}=stepStory(s,t,via);if(why){const d=fine(1,['스토리에서 틀린 말','Story mistakes']);s.fined=(s.fined||0)+d;fx('again',.7);toast((d?'−'+usd(d)+' · ':'')+(why.fix?L('이렇게 말해요: ','Say: ')+why.fix:L(why[0],why[1])))}}
  else if(s.kind==='bot'){if(stepBot(s,t,via)){const d=talkTime(s);if(s.valid===5)didAct('free');if(d)fx('coin',.25)}else s.last=Date.now()}
  else E.step(s,t,via);
  save();render();if(s.kind==='bot'&&$('#earn'))$('#earn').textContent=earnTxt();
  if(s.stuck>=2&&s.status==='active')help();else if(meta.sound)speakLast();else auto();
};
function help(){S.stuck=0;sheet(`<h2>${L('잠깐 도와드릴까요?','Need a hand?')}</h2><button class="btn l w" data-a="hEasy">${L('쉬운 영어로 듣기','Hear it in simple English')}</button><button class="btn l w" data-a="hEx">${L('예문과 함께 연습','Practice with examples')}</button><button class="btn l w" data-a="hLater">${L('나중에 계속','Continue later')}</button>`)}
act.hEasy=()=>{closeSheet();ui.ko=true;if(S.kind==='bot'||S.kind==='story'){S.turns.push({...last(),id:'x'+S.turns.length+Date.now(),t:S.cur,ko:S.curKo})}if(S.kind==='rank'){const s=EVENTS[S.rank-1].g[Math.min(S.gi,2)].s;S.turns.push({id:'t'+S.turns.length,who:'npc',t:s[0],ko:s[1]});S.cur=s[0];S.curKo=s[1]}save();render();speakLast(true)};
act.hEx=()=>{closeSheet();ui.hint=true;render();save()};act.hLater=()=>{closeSheet();act.tkBack()};
act.tkFin=()=>{S.status='done';act.tkEnd()};
act.tkEnd=()=>{
  if(busy)return;micOff();hush();miss=0;const s=S;
  if(s.kind==='rank')return finishRank(s);
  if(s.kind==='story'){S=null;return storyEnd(s,key)}
  if(s.kind==='bot'){delete st.sessions[key];st.talkSec+=Math.round(s.sec);const up=s.valid>=3?friend(s.npc,true):[],fix=s.turns.filter(x=>x.fix).slice(-3);save();S=null;go(from);if(s.paid)fx('coin');
    sheet(`<div class="ct gap"><img src="art/${s.npc}.webp" width="110" height="110" style="border-radius:50%;justify-self:center" alt=""><h2>${s.paid?'+'+usd(s.paid):L('잘 이야기했어요','Nice chat')}</h2><p>${L(`${mm(s.sec)} 동안 ${s.valid}번 말했어요`,`You spoke ${s.valid} times in ${mm(s.sec)}`)}</p>${up.length?`<p><b>${L('친밀도 선물이 생겼어요','You unlocked a bond gift')}</b></p>`:''}</div>${fix.length?`<div class="gap"><h3>${L('이렇게 말하면 더 좋아요','Even better this way')}</h3>${fix.map(x=>`<div class="card"><p class="sm"><s>${esc(x.t)}</s></p><p><b>${esc(x.fix)}</b></p></div>`).join('')}</div>`:''}<button class="btn w" data-a="close">${L('확인','OK')}</button>`);return}
  delete st.sessions[key];let got=0;const meant=s.turns.filter(x=>x.who==='me'&&x.valid).length;
  if(s.kind==='free'){
    if(s.topic==='housewarming'){got=complete('free','house:'+s.npc,[s.npc+' 집들이','Housewarming with '+s.npc]);if(!st.album.some(a=>a.k==='house'&&a.npc===s.npc))st.album.unshift({t:Date.now(),k:'house',npc:s.npc,eq:{...st.eq},av:{...st.av},line:s.turns.filter(x=>x.who==='me'&&x.valid).at(-1)?.t||''})}
    else if(s.rel>=3)got=complete('free',s.topic+':'+s.npc,[s.npc+'와 '+TOPICS[s.topic].ko+' 이야기',TOPICS[s.topic].en+' with '+s.npc]);
    const up=meant>=3?friend(s.npc,true):[];save();S=null;return after(s,got,up);
  }
  if(s.kind==='sit'){if(s.won)got=complete('sit',s.item,[E.itemOf(s).ko,E.itemOf(s).en]);friend(s.npc,false);save();S=null;return after(s,got,[])}
  // 여행 단계
  const T=TRIPS.find(x=>x.id===s.trip),r=st.trips[s.trip];if(s.won){r.lines.push(s.line);r.step=s.step+1;got=complete('trip',s.trip+':'+s.step,[T.ko+' '+(s.step+1)+'단계',T.en+' step '+(s.step+1)])}
  save();S=null;if(r.step>=T.steps.length)return tripEnd(T);go('travel',T.id);if(got){fx('coin');toast('+'+usd(got))}
};
function after(s,got,up){
  go(from);if(got)fx('coin');const mem=s.kind==='free'?E.memories(s).filter(m=>!st.memory.some(x=>x.npc===s.npc&&x.t===m)):[];
  const upT={postcard:L(s.npc+'의 엽서가 앨범에 도착했어요','A postcard from '+s.npc+' is in your album'),house:L(s.npc+'를 집들이에 초대할 수 있어요','You can invite '+s.npc+' to your home'),photo:L(s.npc+'와 찍은 기념사진이 생겼어요','You have a photo with '+s.npc)};
  act.memNo=i=>{mem[i]=null;$('#m'+i).remove();if(!mem.some(Boolean)&&$('#mt'))$('#mt').remove()};act.memYes=i=>{st.memory.unshift({npc:s.npc,t:mem[i]});save();$('#m'+i).innerHTML=`<p>${L('기억할게요','I will remember')}</p>`};
  sheet(`<div class="ct gap"><h2>${got?'+'+usd(got):L('오늘의 연습 완료','Practice complete')}</h2><p>${got?L('영어로 말해서 번 돈이에요','You earned this by speaking English'):s.kind==='sit'&&!s.won?L('다음에 다시 이야기해 봐요','Let us try again another time'):L('같은 대화의 보상은 복습일에 다시 열려요','This chat pays again on its review day')}</p>${up.map(u=>`<p><b>${esc(upT[u])}</b></p>`).join('')}</div>${mem.length?`<div id="mt" class="gap"><h3>${esc(L(s.npc+'가 이 말을 기억해도 될까요?','May '+s.npc+' remember this?'))}</h3>${mem.map((m,i)=>`<div class="card gap" id="m${i}"><p>“${esc(m)}”</p><div class="row"><button class="btn l t grow" data-a="memNo:${i}">${L('아니요','No')}</button><button class="btn t grow" data-a="memYes:${i}">${L('기억해 줘요','Yes, remember')}</button></div></div>`).join('')}</div>`:''}<button class="btn w" data-a="close">${L('확인','OK')}</button>`);
}
function finishRank(s){
  const res=E.evaluate(s);
  const fb=E.feedback(s,res),live=s.mode==='live'&&s.rank===st.rank,ev=EVENTS[s.rank-1];
  st.history.unshift({t:Date.now(),rank:s.rank,npc:s.npc,mode:s.mode,pass:res.pass,total:res.total,src:res.src,fb,turns:s.turns.map(({id,who,t,ko})=>({id,who,t,ko}))});if(st.history.length>40)st.history.length=40;
  st.attempts[s.rank]=(st.attempts[s.rank]||0)+1;delete st.sessions[key];friend(s.npc,res.n>=3);
  const before=st.rank;let g=0;if(live&&res.pass)g=promote(s.rank);save();S=null;
  if(st.rank>before){const r=st.rank,R=RANKS[r];place('palace');fx('promo',.9);app.innerHTML=`<div class="win"><h2>${esc(s.npc)}: “${L('만나서 정말 반가웠어요!','So glad we met!')}”</h2><div class="arch"><img src="${bg(EVENTS[r-1].scene)}" alt=""></div><img class="badge" src="ui/rank${r}.svg" alt=""><p>${L('새로운 세계가 열렸어요','A new world has opened')}</p><h1>${P([R[0],R[1]])}</h1><p>${L('새 장소','New place')}: <b>${P([R[2],R[3]])}</b><br>${L('축하 선물','Gift')}: <b>+${usd(g)}</b></p><button class="btn l w" data-a="tab:city">${L('새 장소 보러 가기','See the new place')}</button><button class="lk" style="color:#fff" data-a="hist:0">${L('대화 돌아보기','Look back at the chat')}</button></div>`;return}
  const goal=fb.miss>=0?ev.g[fb.miss]:null,low={u:['질문을 한 번 더 들어 봐요','listen to the question once more'],a:['내 상황을 한 문장 더 말해 봐요','add one more sentence about your situation'],g:['짧고 분명한 문장으로 말해 봐요','use short, clear sentences'],v:['새로운 단어를 두 개만 더 써 봐요','use two more new words'],n:['and, because로 생각을 이어 봐요','link ideas with and, because'],i:['상대에게도 한 가지 물어봐요','ask your friend one question too']}[fb.low]||['한 가지를 더 이야기해 봐요','share one more thing'];
  const msg=res.pass?(s.mode==='practice'?L('연습에서 아주 좋았어요. 이제 초대에 응해 보세요.','That went very well. You are ready for the real invitation.'):L('멋진 시간이었어요.','What a lovely evening.')):goal?L(`다음엔 함께 ‘${goal.ko}’부터 이야기해 봐요.`,`Next time, let us start with this: ${goal.en.toLowerCase()}.`):L('다음엔 '+low[0]+'.','Next time, '+low[1]+'.');
  go('home');sheet(`<div class="ct gap"><img src="art/${s.npc}.webp" width="120" height="120" style="border-radius:50%;justify-self:center" alt=""><h2>${res.pass?L('즐거운 대화였어요','A lovely talk'):L('다음에 또 만나요','See you next time')}</h2><p>${esc(msg)}</p><p class="sm">${L('가진 돈과 물건은 그대로예요. 언제든 무료로 다시 만날 수 있어요.','Your money and belongings are safe. You can meet again for free.')}</p></div><button class="btn l w" data-a="hist:0">${L('대화 돌아보기','Look back at the chat')}</button><button class="btn w" data-a="close">${L('확인','OK')}</button>`);
}
// 스토리 마무리: 확인 문제 두 개를 풀면 보상을 받는다
function storyEnd(s,k){const x=story(s.story),m0=st.money;storyQuiz(x,ok=>{s.fined=(s.fined||0)+Math.max(0,m0-st.money);
  if(!ok){save();return go('english','story')}
  delete st.sessions[k];const old=st.story[x.id],got=complete('story',x.id,[x.id+'화 '+x.ko,'Ep. '+x.id+' '+x.en],prize(x.id));st.story[x.id]={t:Date.now(),n:(old?old.n:0)+1,lines:s.lines};friend(x.npc,true);save();
  const nx=x.id<100?story(x.id+1):null,last=x.id%10===0;place(x.scene);fx(last?'promo':got?'coin':'right');
  app.innerHTML=`<div class="win"><p>${L(x.ch+'장 · '+CH[x.ch-1].ko,'Chapter '+x.ch+' · '+CH[x.ch-1].en)}</p><h1>${P([x.ko,x.en])}</h1><div class="arch"><img src="${bg(x.scene)}" alt=""></div><h2>${last?L(x.ch+'장을 마쳤어요!','Chapter '+x.ch+' complete!'):L('이야기를 깼어요!','Story complete!')}</h2><p style="font-size:1.4rem"><b class="num">${got?'+'+usd(got):L('복습 완료','Review done')}</b>${s.fined?`<br><span class="num" style="font-size:1rem">${L('틀려서 줄어든 돈','Lost to mistakes')} −${usd(s.fined)}</span>`:''}</p><p>“${esc(x.end[0])}”</p>${nx?`<button class="btn l w" data-a="stGo:${nx.id}">${L('다음 이야기: '+nx.ko,'Next: '+nx.en)}</button>`:`<p><b>${L('100편의 이야기를 모두 마쳤어요. 정말 멋진 인생이에요!','You finished all 100 stories. What a life!')}</b></p>`}<button class="lk" style="color:#fff" data-a="tab:english,story">${L('이야기 목록','Story list')}</button><button class="lk" style="color:#fff" data-a="tab:home">${L('집으로','Home')}</button></div>`})}
export const playStory=(id,back)=>start('story:'+id,()=>createStory(id),back||'home');
export const playBot=(npc,back)=>start('bot:'+npc,()=>createBot(npc),back||'home');
// 진입 함수
export const sit=(id,back)=>{const it=SITS.find(x=>x.id===id);start('sit:'+id,()=>E.create('sit',{item:it,variant:!!st.srs['sit:'+id]&&st.srs['sit:'+id].n%2===0,rank:st.rank,scene:{dress:'shop',gift:'shop',dir:'garden',taxi:'newyork',menu:'palace',allergy:'palace',compl:'palace',compla:'palace',art:'palace',refuse:'palace',flower:'room',sofa:'room',book:'room',phone:'room',meet:'cafe'}[id]||(id==='tea'?'room':'cafe')}),back)};
act.sit=a=>{const[id,b]=a.split(',');closeSheet();sit(id,b)};
act.free=a=>{const[topic,npc,b]=a.split(',');closeSheet();const m=st.memory.find(x=>x.npc===npc);start('free:'+topic+':'+npc,()=>E.create('free',{topic,npc,rank:st.rank,memory:m&&m.t,scene:topic==='housewarming'?'room':{Emma:'shop',Olivia:'garden',Daniel:'palace',James:'golf',Victoria:'yacht',Elizabeth:'garden',Charlotte:'palace'}[npc]}),b)};
act.rank=m=>{closeSheet();start(m+':'+st.rank,()=>E.create('rank',{rank:st.rank,mode:m,attempt:st.attempts[st.rank]||0}),'home')};
act.invite=()=>{const e=EVENTS[st.rank-1],ready=invited()||st.rank===10,alt=(st.attempts[st.rank]||0)%2,n=alt?e.alt:e.npc;
  sheet(`<div class="ct gap"><img src="${bg(e.scene)}" style="width:100%;height:150px;object-fit:cover;border-radius:18px" alt=""><p class="sm">${ready?L(n+'의 초대장','An invitation from '+n):L('친구에게 모임 부탁하기','Ask a friend to meet')}</p><h2>${P([e.ko,e.en])}</h2><p>${L('편하게 이야기 나누는 자리예요. 비용도, 복장이나 잔액 조건도 없어요.','A relaxed chat. It is free, with no dress code and no money needed.')}</p></div><div class="card"><b>${st.rank<10?L('이 만남은 다음 계급에 반영돼요','This meeting counts toward your next rank'):L('이번 달의 살롱이에요','This is the monthly salon')}</b><p class="sm">${L('이야기 나눌 것','You will talk about')}: ${e.g.map(g=>P([g.ko,g.en])).join(' · ')}</p></div><button class="btn w" data-a="rank:live">${st.sessions['live:'+st.rank]?L('이어서 이야기하기','Continue the talk'):L('초대에 응하기','Accept the invitation')}</button><button class="btn l w" data-a="rank:practice">${L('그냥 연습하기','Just practice')}</button><button class="lk" data-a="close">${L('나중에','Later')}</button>`)};
act.trip=id=>{const r=st.trips[id],T=TRIPS.find(x=>x.id===id);closeSheet();start('trip:'+id+':'+r.step,()=>E.create('trip',{trip:id,step:r.step,item:T.steps[r.step],rank:st.rank,scene:T.scene}),'travel')};
function tripEnd(T){const r=st.trips[T.id];let pick=r.lines.length-1;
  const view=()=>{app.innerHTML=`<div class="win"><h1>${P([T.ko,T.en])}</h1><p>${L('사진에 남길 내 문장을 골라 주세요','Choose one of your own sentences for the photo')}</p><div class="post" style="width:230px;color:#2c2a26"><div class="pp"><img src="${bg(T.scene)}" alt="">${me({tight:1})}</div><b>“${esc(r.lines[pick])}”</b></div><div class="gap" style="width:100%">${r.lines.map((x,i)=>`<button class="btn ${i===pick?'':'l'} t w" data-a="pickLine:${i}">${esc(x)}</button>`).join('')}</div><button class="btn l w" data-a="keep">${L('앨범에 간직하기','Keep it in my album')}</button></div>`};
  act.pickLine=i=>{pick=+i;view()};act.keep=()=>{fx('photo');st.album.unshift({t:Date.now(),k:'trip',trip:T.id,line:r.lines[pick],eq:{...st.eq},av:{...st.av}});r.open=false;r.n++;r.step=0;r.lines=[];save();go('my','album');sheet(`<div class="ct gap"><h2>${L('여권에 도장을 찍었어요','Your passport is stamped')}</h2><p>${L('기념품','Souvenir')}: <b>${P(T.gift)}</b></p><p>${L('배운 표현','New phrase')}: <b>${esc(T.ex[0])}</b><br><span class="sm">${esc(T.ex[1])}</span></p></div><button class="btn w" data-a="close">${L('확인','OK')}</button>`)};view()}
act.tripBuy=id=>{const r=buyTrip(id);closeSheet();if(r==='ok'){fx('buy');toast(L('예약 완료! 즐거운 여행 되세요','Booked! Enjoy your trip'));go('travel',id)}else toast(r==='money'?L('잔액이 부족해요','Not enough money'):L('아직 열리지 않았어요','Not open yet'))};
window.addEventListener('pagehide',()=>{if(S)save()});
