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
title();setup();
// 휴대폰 키보드가 열리면 화면 높이를 맞춰 말풍선과 입력창이 가려지지 않게 한다
const vv=window.visualViewport;if(vv){const fit=()=>{const open=innerHeight-vv.height>120&&vv.scale<1.05,a=document.getElementById('app');a.style.height=open?vv.height+'px':'';a.style.transform=open&&vv.offsetTop?`translateY(${vv.offsetTop}px)`:'';document.body.classList.toggle('kb',open)};vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit)}
