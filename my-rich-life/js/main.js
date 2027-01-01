import {applyMeta} from './core.js';
import * as D from './state.js';
import {go,wire,draw} from './views.js';
import {title,setup} from './title.js';
import {talking} from './talk.js';
import {$} from './core.js';
wire();applyMeta();
// 다른 탭에서 저장이 바뀌면 최신 잔액을 다시 읽어 중복 구매를 막는다
addEventListener('storage',e=>{if(D.st&&e.key==='mrl.slot'+D.st.slot&&!talking()){D.reload();if($('.tabs'))draw()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)D.save()});
// 아이폰 홈 화면 앱은 화면 높이를 상태바만큼 짧게 알려 줘서 아래가 빈다. 실제 화면 높이로 채운다
function full(){const gap=screen.height-innerHeight,up=innerHeight>innerWidth&&screen.width===innerWidth,on=navigator.standalone===true&&up&&gap>0&&gap<=90;
  const r=document.documentElement.style,v=on?screen.height+'px':'';if(r.getPropertyValue('--ah')===v)return;v?r.setProperty('--ah',v):r.removeProperty('--ah');dispatchEvent(new Event('resize'))}
full();for(const e of['resize','orientationchange','pageshow'])addEventListener(e,()=>{full();setTimeout(full,350)});
title();setup();
// 휴대폰 키보드가 열리면 화면 높이를 맞춰 말풍선과 입력창이 가려지지 않게 한다
const vv=window.visualViewport;if(vv){const fit=()=>{const open=innerHeight-vv.height>120&&vv.scale<1.05,a=document.getElementById('app');a.style.height=open?vv.height+'px':'';a.style.transform=open&&vv.offsetTop?`translateY(${vv.offsetTop}px)`:'';document.body.classList.toggle('kb',open)};vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}
