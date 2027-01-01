// 화면 공통 도구
import {meta,st} from './state.js';
import {avatar} from './avatar.js';
import {fx} from './audio.js';
export const $=(q,r=document)=>r.querySelector(q),app=$('#app'),sheetEl=$('#sheet'),toastEl=$('#toast');
export const L=(ko,en)=>meta.lang==='en'?en:ko,P=a=>L(a[0],a[1]);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const usd=n=>'$'+Math.round(n).toLocaleString('en-US');
const I={home:'<path d="M3 11l9-7 9 7M6 9v11h12V9"/>',eng:'<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>',city:'<path d="M3 20h18M5 20V9l5-4v15M10 20h9V10l-5-2v12"/>',fly:'<path d="M3 13l18-9-7 17-3-7z"/><path d="M11 14l10-10"/>',me:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',stop:'<rect x="7" y="7" width="10" height="10" rx="2"/>',send:'<path d="M4 12h15M13 6l6 6-6 6"/>',play:'<path d="M5 9h4l5-4v14l-5-4H5z"/><path d="M17 9q2 3 0 6"/>',slow:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',ko:'<path d="M4 6h9M8 4v2M11 6c-1 5-4 7-7 8M6 9c1 3 4 4 6 5M13 20l4-10 4 10M14.5 17h5"/>',hint:'<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10c1 1 1 2 1 2h6s0-1 1-2a6 6 0 00-4-10z"/>',log:'<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>',back:'<path d="M15 5l-7 7 7 7"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',dress:'<path d="M9 3l3 3 3-3 2 6-2 2 4 10H5l4-10-2-2z"/>',sofa:'<path d="M4 12V8a3 3 0 013-3h10a3 3 0 013 3v4M3 12h3v4h12v-4h3v7H3z"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',heart:'<path d="M12 20S4 15 4 9a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z"/>',star:'<path d="M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2-5.6-3-5.6 3 1.2-6.2L3 9.600l6.300-.8z"/>',book:'<path d="M4 5q4-2 8 1 4-3 8-1v14q-4-2-8 1-4-3-8-1zM12 6v14"/>',ear:'<path d="M7 10a5 5 0 0110 0c0 4-4 4-4 8a3 3 0 01-5 1M10 10a2 2 0 014 0"/>',puz:'<path d="M4 7h6V5a2 2 0 014 0v2h6v6h-2a2 2 0 000 4h2v3H4z"/>',rot:'<path d="M20 12a8 8 0 11-3-6M20 3v5h-5"/>',flip:'<path d="M12 3v18M9 7l-6 10h6zM15 7l6 10h-6z"/>',bin:'<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',plus:'<path d="M12 5v14M5 12h14"/>',gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.800l1.300 2.600 2.800-.7 .7 2.800 2.800 .9-1 2.700 1 2.700-2.800 .9-.7 2.800-2.800-.7L12 21.200l-1.300-2.400-2.800 .7-.7-2.800-2.800-.9 1-2.700-1-2.700 2.800-.9 .7-2.800 2.800 .7z"/>',dir:'<path d="M2.500 19V5.500h6.500l2.500 3H19V11M2.500 19L5.500 11H22l-3 8z"/>',go:'<path d="M6 3.500L20 12 6 20.500z"/>'};
export const ic=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export const act={};                     // data-a="이름:인자" 로 연결되는 동작
const run=(e,ev)=>{const[n,...r]=e.dataset.a.split(':');if(act[n])act[n](r.join(':'),e,ev)};
document.addEventListener('click',ev=>{const e=ev.target.closest('[data-a]');if(e&&!e.disabled){if(!/^(tkMic|tkSend|buy|look|trip)/.test(e.dataset.a))fx('tap',.5);run(e,ev)}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!sheetEl.hidden&&!sheetEl.dataset.hard)closeSheet()});
let back=null;
export function sheet(html,hard){back=back||document.activeElement;sheetEl.innerHTML=`<div class="sh" role="dialog" aria-modal="true" tabindex="-1">${hard?'':`<button class="shx" data-a="close" aria-label="${L('닫기','Close')}">${ic('x')}</button>`}${html}</div>`;sheetEl.hidden=false;sheetEl.dataset.hard=hard?1:'';$('.sh').focus({preventScroll:true})}
export function closeSheet(){sheetEl.hidden=true;sheetEl.innerHTML='';if(back&&back.isConnected)back.focus({preventScroll:true});back=null}
sheetEl.addEventListener('click',e=>{if(e.target===sheetEl&&!sheetEl.dataset.hard)closeSheet()});
act.close=closeSheet;
let tt;export function toast(s){toastEl.textContent=s;toastEl.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toastEl.classList.remove('on'),Math.min(7000,2200+Math.max(0,s.length-14)*70))}
export function confirmBox(title,body,yes,fn,no){act.yes=()=>{closeSheet();fn()};sheet(`<h2>${title}</h2><p>${body}</p><div class="row"><button class="btn l grow" data-a="close">${no||L('취소','Cancel')}</button><button class="btn grow" data-a="yes">${yes}</button></div>`)}
export const me=(o)=>avatar(st.av,st.eq,o);
export const date=t=>new Date(t).toLocaleDateString(meta.lang==='en'?'en-US':'ko-KR',{month:'short',day:'numeric'});
export const applyMeta=()=>{document.documentElement.lang=meta.lang;document.documentElement.style.fontSize=(16*meta.font/100)+'px';document.body.classList.toggle('still',!meta.motion)};

// 아래에 내용이 더 있으면 내려 보기 단추를 띄운다. 누르면 한 화면씩 내려간다
const more=document.createElement('button');more.id='more';more.type='button';more.hidden=true;more.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';document.body.append(more);
const box=()=>!sheetEl.hidden?$('.sh'):$('.win')||$('.bubs')||$('.game .view');
let mq=0;const chk=()=>{mq=0;const b=box(),left=b?b.scrollHeight-b.scrollTop-b.clientHeight:0;if(!b||left<36||b.querySelector('.hero')){more.hidden=true;return}const r=b.getBoundingClientRect();more.hidden=false;more.setAttribute('aria-label',L('아래 내용 더 보기','Scroll down'));more.style.left=(b.matches('.bubs')?r.right-54:r.left+r.width/2-22)+'px';more.style.top=(Math.min(r.bottom,$('#app').getBoundingClientRect().bottom)-54)+'px'};
export const moreCheck=()=>{if(!mq)mq=requestAnimationFrame(chk)};
more.addEventListener('click',()=>{const b=box();b&&b.scrollBy({top:b.clientHeight*.8,behavior:document.body.classList.contains('still')?'auto':'smooth'})});
document.addEventListener('scroll',moreCheck,true);addEventListener('resize',moreCheck);new MutationObserver(moreCheck).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class']});
