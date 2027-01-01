// 첫 화면 · 데이터 설치 · 저장 슬롯 · 설정
import {$,app,L,P,esc,usd,ic,act,sheet,closeSheet,toast,confirmBox,applyMeta,date} from './core.js';
import * as D from './state.js';
import {meta,saveMeta} from './state.js';
import {RANKS} from './events.js';
import {avatar} from './avatar.js';
import {go,draw,onboard} from './views.js';
import {canSpeak,speak} from './speech.js';
import {call} from './ai.js';
import {scene,refresh} from './audio.js';
const ua=navigator.userAgent,IOS=/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(ua)&&navigator.maxTouchPoints>1),INAPP=/KAKAOTALK|NAVER\(|FBAN|FBAV|Instagram|Line\//i.test(ua);
export const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let inst={state:'idle',p:0},prompt=null,skip=false,fresh=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;if($('.title'))title()});
window.addEventListener('appinstalled',()=>{prompt=null;toast(L('앱으로 설치했어요. 홈 화면에서 열어 주세요','Installed. Open it from your home screen'))});
function layout(){const t=$('.title');if(!t)return;const W=t.clientWidth,H=t.clientHeight,st=parseFloat(getComputedStyle(t).getPropertyValue('--stpx'))||0;
  let s=Math.min(W/850,H/1640);if(s*941<Math.min(W,330))s=Math.min(W,330)/941;
  const h=1672*s,extra=H-h,ty=extra>0?Math.min(extra*.45,60*s)-60*s:-(60+Math.min(26,Math.max(0,-extra/s)*.6))*s;
  t.style.setProperty('--s',`${s}`);t.classList.toggle('nar',941*s<W-2);t.style.setProperty('--ty',ty+'px');const over=ty+1712*s>H+30;t.style.overflowY=over?'auto':'hidden';if(!over)t.scrollTop=0;$('.tscene').style.height=Math.max(2152*s,0)+'px';}
addEventListener('resize',layout);
const Y=[1038,1192,1342,1496];
export function title(){
  scene('home');  document.title='My Rich Life';const has=D.slots(),any=has.some(Boolean),busy=inst.state==='work',ask=inst.state==='ask';
  const b=[['play','go',L('게임하기','Play'),'g'],['new','plus',L('새로시작','New game'),''],['load','dir',L('불러오기','Load'),''],['setT','gear',L('설정','Settings'),'']];
  app.innerHTML=`<div class="title"><div class="back"></div><div class="tscene" role="img" aria-label="My Rich Life">${busy||ask?'':b.map((x,i)=>`<button class="tb ${x[3]}" style="top:calc(${Y[i]+58}px*var(--s))" data-a="${x[0]}">${ic(x[1])}<span>${x[2]}</span></button>`).join('')}</div><button class="tlang" data-a="lang">${meta.lang==='ko'?'English':'한국어'}</button>${busy?`<div class="inst" style="top:calc(var(--ty) + 1092px*var(--s))"><h2>${L('게임을 설치하고 있어요','Installing the game')}</h2><div class="bar"><i id="bar" style="width:${inst.p*100}%"></i></div><p class="num" id="pct">${Math.round(inst.p*100)}%</p><p class="sm">${L('처음 한 번만 받으면 다음부터 바로 열려요.','Only the first time. After this it opens right away.')}</p></div>`:ask?askHtml():''}</div>`;
  layout();
}
const askHtml=()=>`<div class="inst" style="top:calc(var(--ty) + 1092px*var(--s))"><h2>${L('홈 화면에 앱으로 설치','Add to your home screen')}</h2>${INAPP?`<p>${L('지금 화면에서는 설치할 수 없어요. ','You cannot install from here. ')}${IOS?L('오른쪽 아래 메뉴에서 ‘Safari로 열기’를 눌러 주세요.','Choose “Open in Safari” from the menu.'):L('메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.','Choose “Open in browser” from the menu.')}</p>${/KAKAOTALK/i.test(ua)?`<a class="btn w" href="kakaotalk://web/openExternal?url=${encodeURIComponent(location.href)}">${L('브라우저로 열기','Open in browser')}</a>`:''}`:prompt?`<p>${L('주소창 없이 넓은 화면으로, 인터넷이 끊겨도 즐길 수 있어요.','Full screen, and it works even offline.')}</p><button class="btn w" data-a="doInst">${L('앱 설치하기','Install the app')}</button>`:IOS?`<p>${L('① 아래(또는 위)의 공유 버튼 <b>􀈂</b>을 누르고<br>② <b>홈 화면에 추가</b>를 누르세요.','1. Tap the Share button<br>2. Choose <b>Add to Home Screen</b>').replace('<b>􀈂</b>','<svg viewBox="0 0 24 24" width="22" style="vertical-align:-4px;stroke:#143f38;fill:none;stroke-width:2"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v9h14v-9h-1"/></svg>')}</p><p class="sm">${L('아이폰은 앱과 사파리의 저장이 따로예요. 설치를 먼저 한 뒤 시작해 주세요.','On iPhone, the app and Safari keep separate saves, so install before you start.')}</p>`:`<p>${L('브라우저 메뉴(⋮)에서 ‘홈 화면에 추가’ 또는 ‘앱 설치’를 누르세요.','Open the browser menu and choose “Install app” or “Add to Home screen”.')}</p>`}<button class="btn l w" data-a="skipInst">${L('설치 없이 바로 시작','Start without installing')}</button></div>`;
act.doInst=async()=>{if(!prompt)return;const p=prompt;prompt=null;p.prompt();const r=await p.userChoice;if(r.outcome==='accepted')act.skipInst();else title()};
act.skipInst=()=>{skip=true;meta.installSeen=true;saveMeta();inst.state='done';title()};
act.lang=()=>{meta.lang=meta.lang==='ko'?'en':'ko';saveMeta();applyMeta();if($('.title'))title()};
act.play=()=>{const a=D.slots(),s=a[(meta.last||1)-1]||a.filter(Boolean).sort((x,y)=>y.saved-x.saved)[0];if(s){D.open(s);go('home')}else act.new()};
const slotRow=(s,i,a)=>`<button class="li" data-a="${a}:${i+1}" ${!s&&a==='loadS'?'disabled style="opacity:.55"':''}><span class="th">${s?avatar(s.av,s.eq,{bust:1}):ic('plus')}</span><span class="grow"><b>${s?esc(s.name):L('빈 자리','Empty')} </b><span class="sm">${s?`${P([RANKS[s.rank][0],RANKS[s.rank][1]])} · ${usd(s.money)} · ${date(s.saved)}`:L('저장 '+(i+1),'Save '+(i+1))}</span></span></button>`;
act.new=()=>{const a=D.slots(),e=a.findIndex(x=>!x);if(!a.some(Boolean))return onboard(1);sheet(`<h2>${L('어디에 저장할까요?','Choose a save slot')}</h2>${a.map((s,i)=>slotRow(s,i,'newS')).join('')}<button class="lk" data-a="close">${L('취소','Cancel')}</button>`)};
act.newS=i=>{const s=D.slots()[i-1];if(!s){closeSheet();return onboard(+i)}confirmBox(L('이 저장을 지우고 새로 시작할까요?','Replace this save?'),L(`${esc(s.name)} 님의 기록이 사라지고 되돌릴 수 없어요. 필요하면 먼저 백업하세요.`,`${esc(s.name)}'s progress will be replaced and cannot be restored.`),L('새로 시작','Start new'),()=>onboard(+i))};
act.load=()=>sheet(`<h2>${L('불러오기','Load')}</h2>${D.slots().map((s,i)=>slotRow(s,i,'loadS')).join('')}<button class="btn l w" data-a="imp">${L('백업 파일에서 복원','Restore from a backup file')}</button><button class="lk" data-a="close">${L('닫기','Close')}</button>`);
act.loadS=i=>{const s=D.slots()[i-1];if(s){closeSheet();D.open(s);go('home')}};
act.imp=()=>{const f=document.createElement('input');f.type='file';f.accept='.json,application/json,text/plain';f.onchange=async()=>{const x=f.files[0];if(!x||x.size>5e6)return;const s=D.importSave(await x.text(),1);if(!s){toast(L('My Rich Life 백업 파일이 아니에요','This is not a My Rich Life backup'));return}const put=i=>{s.slot=i;closeSheet();D.open(s);go('home');toast(L('복원했어요','Restored'))};const a=D.slots(),e=a.findIndex(z=>!z);if(e>=0)return put(e+1);act.impS=i=>put(+i);sheet(`<h2>${L('어느 자리에 복원할까요?','Replace which save?')}</h2><p>${L('고른 자리의 기존 기록은 사라져요.','The chosen save will be replaced.')}</p>${a.map((z,i)=>slotRow(z,i,'impS')).join('')}<button class="lk" data-a="close">${L('취소','Cancel')}</button>`)};f.click()};
const tg=(k,l)=>`<div class="set"><span>${l}</span><button class="tg ${meta[k]?'on':''}" role="switch" aria-checked="${!!meta[k]}" aria-label="${l}" data-a="tog:${k}"></button></div>`;
let inG=false;
export const settingsHtml=g=>{inG=g;return`<h2>${L('설정','Settings')}</h2><div><div class="set"><span>${L('언어','Language')}</span><div class="chips fw"><button class="chip ${meta.lang==='ko'?'on':''}" data-a="setL:ko">한국어</button><button class="chip ${meta.lang==='en'?'on':''}" data-a="setL:en">English</button></div></div><div class="set"><span>${L('글자 크기','Text size')}</span><div class="chips fw">${[100,125,150].map(n=>`<button class="chip ${meta.font===n?'on':''}" data-a="setF:${n}">${n}%</button>`).join('')}</div></div>${tg('music',L('배경 음악','Music'))}<div class="set"><span>${L('음악 크기','Music volume')}</span><div class="chips fw">${[['작게','Low'],['보통','Mid'],['크게','High']].map((x,i)=>`<button class="chip ${(meta.vol??1)===i?'on':''}" data-a="setV:${i}">${P(x)}</button>`).join('')}</div></div>${tg('sfx',L('효과음','Sound effects'))}${tg('sound',L('대화 자동 음성','Read lines aloud'))}${tg('hands',L('말하면 자동으로 보내기','Hands-free talking'))}${tg('motion',L('움직임 효과','Motion effects'))}</div>
${g?`<h3>${L('백업과 복원','Backup')}</h3><p class="sm">${L('기록은 이 기기에만 저장돼요. 기기를 바꾸기 전에 꼭 백업하세요.','Progress is kept only on this device. Back it up before you change phones.')}</p><button class="btn w" data-a="exp">${L('백업 파일 받기','Save a backup file')}</button><button class="btn l w" data-a="wipe">${L('이 기록 초기화','Erase this save')}</button>`:''}
<h3>${L('앱 설치','Install')}</h3><p class="sm">${installed()?L('앱으로 실행 중이에요.','Running as an app.'):inst.off?L('이 환경에서는 오프라인 설치를 쓸 수 없어요.','Offline install is not available here.'):L('홈 화면에 추가하면 넓은 화면으로 즐길 수 있어요.','Add it to your home screen for a full-screen view.')}</p>${!installed()&&!inst.off?`<button class="btn l w" data-a="howInst">${L('설치 방법 보기','How to install')}</button>`:''}
<h3>${L('AI 대화 서버 (선택)','AI chat server (optional)')}</h3><p class="sm">${meta.ai.on?L('연결해서 사용 중이에요. 대화 내용이 서버로 전송돼요.','Connected. Your conversation is sent to the server.'):L('지금은 기기 안의 기본 대화 엔진을 써요. 직접 만든 서버를 연결하면 더 자유로운 대화가 돼요.','The game now uses its built-in chat engine. Connect your own server for freer conversation.')}</p><input class="inp" id="aiU" inputmode="url" autocomplete="off" placeholder="https://…" value="${esc(meta.ai.url)}" aria-label="${L('서버 주소','Server address')}"><input class="inp" id="aiC" type="password" autocomplete="off" placeholder="${L('접속 코드','Access code')}" value="${esc(meta.ai.code)}" aria-label="${L('접속 코드','Access code')}"><button class="btn l w" data-a="aiT">${meta.ai.on?L('연결 끊기','Disconnect'):L('연결 확인 후 켜기','Test and turn on')}</button><p class="sm">${L('버전','Version')} ${esc((window.VERSION||'1').split('-')[0])}</p><p class="sm">${L('악기 음원','Instrument samples')}: Salamander Grand Piano (Alexander Holm), tonejs-instruments (N. Brosowsky), CC BY 3.0</p><button class="btn w" data-a="setX">${L('닫기','Close')}</button>`};
const reS=()=>{const y=$('.sh').scrollTop;sheet(settingsHtml(inG));$('.sh').scrollTop=y};
const under=()=>{if($('.title'))title();else if(D.st&&$('.tabs'))draw()};
act.setT=()=>sheet(settingsHtml(false));act.setX=()=>{closeSheet();under()};
act.setL=l=>{meta.lang=l;saveMeta();applyMeta();under();reS()};act.setF=n=>{meta.font=+n;saveMeta();applyMeta();reS()};act.setV=i=>{meta.vol=+i;saveMeta();refresh();reS()};act.tog=k=>{meta[k]=!meta[k];saveMeta();applyMeta();refresh();reS()};
act.howInst=()=>{closeSheet();if(D.st)D.closeGame();inst.state='ask';title()};
act.wipe=()=>confirmBox(L('정말 초기화할까요?','Erase this save?'),L('돈, 옷, 친구, 앨범이 모두 사라지고 되돌릴 수 없어요.','Money, clothes, friends and album will be gone for good.'),L('초기화','Erase'),()=>{D.wipe(D.st.slot);title()});
act.exp=async()=>{const n=`MyRichLife_${D.day()}.json`,t=D.exportSave(),f=new File([t],n,{type:'application/json'});
  if(IOS&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'My Rich Life'});return}catch(e){if(e.name==='AbortError')return}}
  const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(u),9000);toast(L('백업 파일을 저장했어요','Backup saved'))};
act.aiT=async()=>{if(meta.ai.on){meta.ai.on=false;saveMeta();return reS()}meta.ai.url=$('#aiU').value.trim();meta.ai.code=$('#aiC').value.trim();saveMeta();if(!/^https:\/\//.test(meta.ai.url)){toast(L('https:// 로 시작하는 주소가 필요해요','An https:// address is needed'));return}toast(L('확인 중…','Checking…'));try{const r=await call({type:'ping'});if(r.ok!==true)throw 0;meta.ai.on=true;toast(L('연결됐어요','Connected'))}catch{toast(L('연결하지 못했어요. 주소와 접속 코드를 확인해 주세요','Could not connect. Check the address and code'))}saveMeta();reS()};
// 게임 데이터 설치
export async function setup(){
  const done=()=>{inst.state=!installed()&&!meta.installSeen?'ask':'done';if(!D.st&&$('.title'))title();navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})};
  const plain=async()=>{inst.off=true;inst.state='work';title();let n=0;const im=(window.FILES||[]).filter(f=>/^(art|fonts|snd)\//.test(f[0]));await Promise.all(im.map(async f=>{try{await(await fetch(f[0])).blob()}catch{}n++;prog(n/im.length)}));inst.state='done';if($('.title'))title()};
  const prog=p=>{inst.p=Math.max(inst.p,Math.min(1,p));const b=$('#bar');if(b){b.style.width=inst.p*100+'%';$('#pct').textContent=Math.round(inst.p*100)+'%'}};
  if(!('serviceWorker'in navigator)||!window.isSecureContext)return plain();
  const sw=navigator.serviceWorker;let had=false;try{const r=await sw.getRegistration();had=!!(r&&r.active)}catch{return plain()}
  if(!had){inst.state='work';title()}
  let over=false;const end=()=>{if(!over){over=true;prog(1);setTimeout(done,250)}};
  sw.addEventListener('message',e=>{const d=e.data||{};if(had)return;if(d.k==='progress')prog(d.done/d.total);if(d.k==='ready')end();if(d.k==='error'&&!over){over=true;inst.state='done';inst.off=true;title();toast(L('설치가 끝나지 않았어요. 인터넷으로 계속할 수 있어요','Install did not finish. You can still play online'))}});
  // 설치가 멈추면 기다리게 하지 않고 온라인으로 시작한다
  if(!had){let seen=-1;const w=setInterval(()=>{if(over)return clearInterval(w);if(inst.p===seen){clearInterval(w);over=true;inst.state='done';if(!D.st&&$('.title'))title()}seen=inst.p},15000)}
  try{const r=await sw.register('sw.js');
    if(had){done();const offer=w=>{fresh=w;sheet(`<h2>${L('새 버전이 준비됐어요','An update is ready')}</h2><p>${L('기록은 그대로 유지돼요.','Your progress is kept.')}</p><button class="btn w" data-a="upd">${L('지금 적용','Update now')}</button><button class="lk" data-a="close">${L('나중에','Later')}</button>`)},watch=w=>w.addEventListener('statechange',()=>{if(w.state==='installed'&&$('.title'))offer(w)});if(r.waiting)offer(r.waiting);r.addEventListener('updatefound',()=>r.installing&&watch(r.installing))}
    else sw.ready.then(end);
  }catch{return plain()}
}
act.upd=()=>{navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});fresh.postMessage('update');closeSheet()};
