// 레이어 아바타 (SVG). 얼굴·헤어·메이크업·의상·액세서리를 겹쳐 그린다.
import {item} from './shop.js';
export const SKIN=['#fbe0cd','#f4cdb0','#e3ad86','#b97d58','#7d4e37'];
const SHADE=['#eebca3','#e0a888','#c68a63','#955f40','#5d3726'];
export const HAIRC=['#2b1d1a','#4a2c20','#7a452b','#b47b45','#8f8a88','#e6d3ab'];
export const LIPS=['#c9635f','#b33a45','#d97f74','#8f3145'];
export const HAIRS=[['웨이브 단발','Wavy bob'],['긴 웨이브','Long waves'],['업스타일','Updo'],['쇼트','Short'],['긴 생머리','Long straight']];
export const EXPR=[['기본','Calm',1],['미소','Smile',2],['반짝임','Sparkle',5]];
export const POSE=[['기본','Basic',1],['손인사','Wave',3],['포즈','Pose',4]];
export const DEF={skin:1,hair:0,hc:1,lips:0,blush:1,expr:0,pose:0,frame:0};
let n=0;
const mix=(h,k)=>{const v=parseInt(h.slice(1),16),f=x=>Math.max(0,Math.min(255,Math.round(k<0?x*(1+k):x+(255-x)*k)));return'#'+[v>>16,v>>8&255,v&255].map(x=>f(x).toString(16).padStart(2,'0')).join('')};
function hair(s,c,back){
  const d=mix(c,-.35),l=mix(c,.22),B={
  0:`<path d="M150 38C112 36 101 66 106 96C98 112 104 132 122 138C134 142 140 130 150 130C160 130 168 142 180 137C198 130 200 110 193 96C199 66 188 36 150 38Z"/>`,
  1:`<path d="M150 38C110 36 102 68 105 100C96 128 104 148 96 176C92 200 112 212 124 196C132 184 130 160 150 160C170 160 168 184 177 196C189 212 208 200 204 176C196 148 204 128 195 100C198 68 190 36 150 38Z"/>`,
  2:`<path d="M150 40C116 38 108 66 112 92L124 118H176L188 92C192 66 184 38 150 40Z"/><circle cx="152" cy="34" r="21"/>`,
  3:`<path d="M150 40C114 38 106 66 110 92C110 108 118 116 126 118H174C182 116 190 108 190 92C194 66 186 38 150 40Z"/>`,
  4:`<path d="M150 38C110 36 104 66 105 98L99 214Q120 222 130 206L134 150H166L170 206Q180 222 201 214L195 98C196 66 190 36 150 38Z"/>`};
  if(back)return`<g fill="${d}">${B[s]}</g>`;
  const F={
  0:`<path d="M117 92C112 60 124 44 152 43C182 43 190 64 184 96C180 84 176 72 168 62C156 74 134 76 124 78C120 82 118 88 117 92Z"/><path d="M118 82C106 92 106 118 118 130C110 114 118 100 120 92ZM183 84C195 94 194 118 182 130C190 114 183 100 181 92Z"/>`,
  1:`<path d="M116 98C110 60 124 43 150 43C178 43 190 62 184 98C181 82 172 66 150 56C130 66 119 82 116 98Z"/><path d="M117 88C104 110 112 130 104 156C100 172 106 184 114 184C108 160 122 130 119 96ZM183 88C196 110 188 130 196 156C200 172 194 184 186 184C192 160 178 130 181 96Z"/>`,
  2:`<path d="M116 92C111 60 124 44 150 44C177 44 189 60 184 92C180 76 168 62 146 60C132 64 120 76 116 92Z"/><path d="M118 88Q113 104 117 116Q115 102 121 90ZM182 88Q187 104 183 116Q185 102 179 90Z"/>`,
  3:`<path d="M116 94C110 58 126 42 152 43C182 44 190 64 184 94C182 82 178 74 172 68C158 74 136 66 128 62C122 74 118 84 116 94Z"/>`,
  4:`<path d="M116 104C108 60 122 42 150 42C178 42 192 60 184 104C184 88 178 76 176 72C160 78 140 78 124 72C121 78 117 90 116 104Z"/>`};
  return`<g fill="${c}">${F[s]}</g><path d="M128 58Q146 47 170 56" stroke="${l}" stroke-width="3.4" stroke-linecap="round" fill="none" opacity=".55"/>`;
}
function face(a,sh){
  const lip=LIPS[a.lips],e=a.expr;
  const eye=x=>{const m=x<150?-1:1;return e===1?`<path d="M${x-9} 90Q${x} 82 ${x+9} 90" stroke="#3a2420" stroke-width="2.4" fill="none" stroke-linecap="round"/>`:
   `<g class="eye"><path d="M${x-9} 90Q${x-1} 81.5 ${x+9} 89.5Q${x} 95 ${x-9} 90Z" fill="#fffaf5"/><circle cx="${x}" cy="88.6" r="4.3" fill="#5a3422"/><circle cx="${x}" cy="88.6" r="2.1" fill="#1d100c"/><circle cx="${x+1.5}" cy="87" r="1.3" fill="#fff"/></g><path d="M${x-10*1} ${m<0?88.5:90}Q${x} 79.6 ${x+10} ${m<0?90:88.5}" stroke="#33201c" stroke-width="2.1" fill="none" stroke-linecap="round"/><path d="M${x+m*9} 88.6l${m*3.6} -2.6" stroke="#33201c" stroke-width="1.5" stroke-linecap="round"/><path d="M${x-8} 82.6Q${x} 77.8 ${x+8} 82.6" stroke="${sh}" stroke-width="1" fill="none"/>`};
  const mouth=e===0?`<path d="M138 112Q146 109 150 110.8Q154 109 162 112Q150 117.5 138 112Z" fill="${mix(lip,-.12)}"/><path d="M138 112Q150 125.5 162 112Q150 118 138 112Z" fill="${lip}"/>`:
   `<path d="M137 111Q150 115 163 111Q158 124 150 124Q142 124 137 111Z" fill="${lip}"/><path d="M140 112.8Q150 115.8 160 112.8Q156 118.6 150 118.6Q144 118.6 140 112.8Z" fill="#fff"/>`;
  return`${eye(135.5)}${eye(164.5)}<g stroke="#5b3a2e" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".85"><path d="M125.5 77.5Q134 72 144 75.5"/><path d="M174.5 77.5Q166 72 156 75.5"/></g><path d="M152 92Q155 100 153.5 103.5Q150 106 146.5 104" stroke="${sh}" stroke-width="1.6" fill="none" stroke-linecap="round"/>${a.blush?`<ellipse cx="129" cy="102" rx="7.5" ry="4.6" fill="#ef8f82" opacity=".22"/><ellipse cx="171" cy="102" rx="7.5" ry="4.6" fill="#ef8f82" opacity=".22"/>`:''}${mouth}${e===2?'<g fill="#e8bd62"><path d="M206 62l3 8 8 3-8 3-3 8-3-8-8-3 8-3zM92 82l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/></g>':''}`;
}
function body(a,eq,sk,sh,id){
  const d=(item(eq.dress)||item('linen')).d,c=d.c,dk=mix(c,-.22),lt=mix(c,.3),bt=d.split?d.c2:c,bdk=mix(bt,-.24);
  const shoe=(item(eq.shoes)||item('flats')).d,heel=shoe.k==='heel';
  const ft=(x,m)=>`<path d="M${x-7} 590Q${x} 584 ${x+7} 590L${x+m*9+5} 606Q${x+m*4} 613 ${x-9} 608Z" fill="${shoe.c}"/>${heel?`<path d="M${x-m*7} 600l${-m*1} 13h${m*3}l${m*2}-10z" fill="${mix(shoe.c,-.25)}"/>`:''}`;
  let legs=`<path d="M128 330C124 400 130 440 131 470C127 510 133 560 133 594H146C148 560 150 500 148 460L150 330ZM172 330C176 400 170 440 169 470C173 510 167 560 167 594H154C152 560 150 500 152 460L150 330Z" fill="url(#s${id})"/>`+ft(139,-.3)+ft(161,.3);
  const skirt={pencil:`<path d="M126 248Q108 290 113 330L120 452Q150 460 180 452L187 330Q192 290 174 248Z" fill="url(#b${id})"/>`,
   aline:`<path d="M126 248C112 300 96 390 88 462Q150 484 212 462C204 390 188 300 174 248Z" fill="url(#b${id})"/><path d="M138 262Q124 380 122 468M162 262Q176 380 178 468M150 262V474" stroke="${bdk}" stroke-width="2" fill="none" opacity=".4"/>`,
   gown:`<path d="M126 248C108 330 76 500 62 606Q150 626 238 606C224 500 192 330 174 248Z" fill="url(#b${id})"/><path d="M136 262Q112 440 104 610M164 262Q188 440 196 610M150 262V616" stroke="${bdk}" stroke-width="2.4" fill="none" opacity=".42"/>`,
   pants:`<path d="M126 248Q108 290 112 330L118 596H147L150 372L153 596H182L188 330Q192 290 174 248Z" fill="url(#b${id})"/><path d="M131 340V594M169 340V594" stroke="${bdk}" stroke-width="1.6" opacity=".5"/>`}[d.sk];
  const neck={v:'L133 157L150 200L167 157',round:'L131 157Q150 186 169 157',boat:'L124 160Q150 172 176 160',lapel:'L133 157L150 214L167 157',off:''}[d.neck];
  const top=d.neck==='off'?`<path d="M107 186Q150 168 193 186C191 210 176 226 174 250H126C124 226 109 210 107 186Z" fill="url(#t${id})"/>`:
   `<path d="M108 168Q118 158 124 158${neck}L176 158Q182 158 192 168C192 205 176 222 174 252H126C124 222 108 205 108 168Z" fill="url(#t${id})"/>`;
  const extra=(d.neck==='lapel'?`<path d="M133 157L122 176L134 188L128 196L150 226L172 196L166 188L178 176L167 157L150 214Z" fill="${lt}" stroke="${dk}" stroke-width=".8"/><circle cx="150" cy="236" r="2.4" fill="#c99749"/>`:'')+(d.belt?`<path d="M125 244H175V255H125Z" fill="${d.belt}"/><rect x="144" y="242" width="12" height="15" rx="2" fill="none" stroke="#f0d08c" stroke-width="2"/>`:'')+
   (d.pat?Array.from({length:26},(_,i)=>{const y=(d.sk==='gown'?400:190)+i*(d.sk==='gown'?8:10.5),w=d.sk==='gown'?36+(y-400)*.2:(y<250?24:24+(y-250)*.2),x=150+w*Math.sin(i*2.4);return`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${2+i%3}" fill="${d.pat}" opacity=".8"/>`}).join(''):'')+
   (d.gem?`<path d="M110 187Q150 172 190 187" stroke="${d.gem}" stroke-width="3.4" stroke-dasharray="1 6" stroke-linecap="round" fill="none"/><path d="M126 249H174" stroke="${d.gem}" stroke-width="5"/>`:'');
  const pose=a.pose,AL=pose===2?'M112 176C92 206 84 236 122 258':'M112 176C100 212 98 250 104 300',AR=pose===1?'M188 176C214 206 228 172 224 128':pose===2?'M188 176C208 206 216 236 178 258':'M188 176C200 212 202 250 196 300';
  const HL=pose===2?[122,258]:[104,304],HR=pose===1?[224,120]:pose===2?[178,258]:[196,304];
  const arm=(p,h)=>`<path d="${p}" stroke="${sk}" stroke-width="14" fill="none" stroke-linecap="round"/><ellipse cx="${h[0]}" cy="${h[1]}" rx="7.5" ry="10" fill="${sk}"/>`;
  const sl=(p,x)=>{if(d.sl==='long')return`<path d="${p}" pathLength="100" stroke-dasharray="90 100" stroke="${c}" stroke-width="20" fill="none" stroke-linecap="round"/><path d="${p}" pathLength="100" stroke-dasharray="88 100" stroke="${dk}" stroke-width="2" opacity=".3" fill="none" transform="translate(${x} 0)"/>`;
    if(d.sl==='short')return`<path d="${p}" pathLength="100" stroke-dasharray="28 100" stroke="${c}" stroke-width="22" fill="none" stroke-linecap="round"/>`;
    if(d.sl==='off')return`<path d="${p}" pathLength="100" stroke-dasharray="1 9 20 100" stroke="${c}" stroke-width="21" fill="none"/>`;return''};
  const fing=pose===1?`<g stroke="${sk}" stroke-width="3.6" stroke-linecap="round"><path d="M219 116L215 102M223 113L222 98M227 114L230 100M230 119L237 108"/></g>`:'';
  const bag=eq.bag&&item(eq.bag).d,bx=HL[0],by=pose===2?262:HL[1];
  const bagS=bag?`<g transform="translate(${bx} ${by})"><path d="M-15 24Q-12 -10 0 -8Q12 -10 15 24" stroke="${bag.k==='chain'?'#cf9f4e':mix(bag.c,-.25)}" stroke-width="3" ${bag.k==='chain'?'stroke-dasharray="4 2"':''} fill="none"/><path d="M-23 22H23L27 60Q0 66 -27 60Z" fill="${bag.c}"/>${bag.k==='chain'?'<path d="M-20 26L4 62M-6 24L20 60M20 26L-4 62M6 24L-20 60" stroke="#4a4a55" stroke-width="1"/>':''}<rect x="-5" y="20" width="10" height="9" rx="2" fill="#d9ab5a"/></g>`:'';
  const w=eq.watch?`<rect x="${HL[0]-8}" y="${HL[1]-18}" width="16" height="6" rx="3" fill="#d9ab5a"/><circle cx="${HL[0]}" cy="${HL[1]-15}" r="5.5" fill="#fffaf0" stroke="#c99749" stroke-width="1.8"/>`:'';
  return{legs,mid:`${skirt}${arm(AL,HL)}${arm(AR,HR)}${fing}`,top:`${top}${extra}${sl(AL,-3)}${sl(AR,3)}${w}${bagS}`,d,dk,bdk,bt};
}
const neckA=k=>({pearl:Array.from({length:13},(_,i)=>{const t=-1+i/6;return`<circle cx="${150+t*23}" cy="${155+22*(1-t*t)}" r="3.1" fill="#fffaf0" stroke="#d8c19a" stroke-width=".6"/>`}).join(''),
 pendant:'<path d="M131 152Q150 194 169 152" stroke="#d3a24c" stroke-width="1.6" fill="none"/><circle cx="150" cy="176" r="5" fill="#e2b45c" stroke="#a87426"/>',
 gem:'<path d="M128 154Q150 190 172 154" stroke="#d3a24c" stroke-width="4" stroke-dasharray="2 3" fill="none"/><path d="M150 168l7 9-7 11-7-11z" fill="#14765c" stroke="#e2b45c" stroke-width="1.6"/><circle cx="137" cy="167" r="3.6" fill="#14765c" stroke="#e2b45c"/><circle cx="163" cy="167" r="3.6" fill="#14765c" stroke="#e2b45c"/>',
 scarf:'<path d="M128 146Q150 166 172 146Q180 158 168 166Q150 176 132 166Q120 158 128 146Z" fill="#14564a"/><path d="M162 164Q180 184 176 212L160 206Q164 184 152 168Z" fill="#0f4a3f"/><path d="M130 156Q150 171 170 156M164 176L172 206" stroke="#d3a24c" stroke-width="2" stroke-dasharray="3 2" fill="none"/>'}[k]||'');
const earA=k=>[117,183].map(x=>({pearl:`<circle cx="${x}" cy="108" r="1.6" fill="#d3a24c"/><circle cx="${x}" cy="113.5" r="4" fill="#fffaf0" stroke="#d8c19a" stroke-width=".7"/>`,hoop:`<circle cx="${x}" cy="114" r="6.5" fill="none" stroke="#d3a24c" stroke-width="2.2"/>`,drop:`<circle cx="${x}" cy="108" r="2.2" fill="#e2b45c"/><path d="M${x} 111l4.4 7-4.4 9-4.4-9z" fill="#14765c" stroke="#e2b45c" stroke-width="1.2"/>`}[k]||'')).join('');
const headA=k=>({straw:'<ellipse cx="150" cy="58" rx="66" ry="15" fill="#e0b973"/><path d="M114 56Q114 18 150 18Q186 18 186 56Q150 66 114 56Z" fill="#ecca8b"/><path d="M114 46Q150 58 186 46V56Q150 67 114 56Z" fill="#14564a"/><path d="M92 62Q150 78 208 62" stroke="#c99749" fill="none" opacity=".6"/>',
 beret:'<path d="M110 58Q104 28 148 26Q200 26 196 50Q194 60 180 56Q150 46 110 58Z" fill="#175a4b"/><path d="M150 27l3-7" stroke="#0f4438" stroke-width="3" stroke-linecap="round"/><path d="M114 57Q150 45 184 56" stroke="#0f4438" stroke-width="3" fill="none"/>',
 tiara:'<path d="M120 58Q150 42 180 58L184 38L170 46L162 28L150 42L138 28L130 46L116 38Z" fill="#edc874" stroke="#a87426" stroke-width="1.4" stroke-linejoin="round"/><g fill="#14765c" stroke="#fff3d6" stroke-width=".8"><circle cx="150" cy="47" r="4"/><circle cx="134" cy="50" r="2.8"/><circle cx="166" cy="50" r="2.8"/></g><g fill="#fffaf0"><circle cx="138" cy="27" r="2.6"/><circle cx="162" cy="27" r="2.6"/><circle cx="116" cy="37" r="2.2"/><circle cx="184" cy="37" r="2.2"/></g>'}[k]||'');
const petA=k=>({cat:'<g transform="translate(232 540)"><path d="M26 54Q46 40 36 16" stroke="#8c7f78" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-18 72Q-22 26 4 22Q30 26 26 72Z" fill="#a09389"/><path d="M-16 12L-15 -10L-4 0H10L21 -10L22 12Q20 30 3 30Q-14 30 -16 12Z" fill="#b0a399"/><circle cx="-5" cy="10" r="2.6" fill="#2b3b2c"/><circle cx="11" cy="10" r="2.6" fill="#2b3b2c"/><path d="M1 16h4l-2 3z" fill="#d98c93"/><path d="M-10 28Q3 36 16 28" stroke="#14564a" stroke-width="4" fill="none"/><circle cx="3" cy="35" r="3" fill="#e2b45c"/></g>',
 dog:'<g transform="translate(234 540)"><path d="M26 50Q42 42 40 30" stroke="#e8d3ae" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M-20 72Q-22 28 4 24Q32 28 28 72Z" fill="#f3e3c6"/><circle cx="4" cy="6" r="21" fill="#f8ebd3"/><path d="M-15 -6Q-30 2 -22 24Q-12 20 -12 2ZM23 -6Q38 2 30 24Q20 20 20 2Z" fill="#d9b884"/><circle cx="-4" cy="4" r="2.6" fill="#33211b"/><circle cx="12" cy="4" r="2.6" fill="#33211b"/><ellipse cx="4" cy="12" rx="4" ry="3" fill="#33211b"/><path d="M-8 26Q4 33 18 26" stroke="#a83b45" stroke-width="4" fill="none"/></g>'}[k]||'');
export function avatar(av,eq,o={}){
  const a={...DEF,...av},id='a'+(n++),sk=SKIN[a.skin],sh=SHADE[a.skin],hc=HAIRC[a.hc],b=body(a,eq,sk,sh,id);
  const vb=o.bust?'66 6 168 168':(o.tight?'44 10 212 608':'20 4 264 616');
  return`<svg class="av ${o.cls||''}" viewBox="${vb}" role="img" aria-label="avatar" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="s${id}" x1="0" x2="1"><stop offset="0" stop-color="${sh}"/><stop offset=".3" stop-color="${sk}"/><stop offset=".75" stop-color="${sk}"/><stop offset="1" stop-color="${sh}"/></linearGradient><linearGradient id="t${id}" x1="0" x2="1"><stop offset="0" stop-color="${b.dk}"/><stop offset=".35" stop-color="${mix(b.d.c,.14)}"/><stop offset=".7" stop-color="${b.d.c}"/><stop offset="1" stop-color="${b.dk}"/></linearGradient><linearGradient id="b${id}" x1="0" x2="1"><stop offset="0" stop-color="${b.bdk}"/><stop offset=".38" stop-color="${mix(b.bt,.14)}"/><stop offset=".72" stop-color="${b.bt}"/><stop offset="1" stop-color="${b.bdk}"/></linearGradient><radialGradient id="f${id}" cx=".5" cy=".45" r=".62"><stop offset=".55" stop-color="${sk}"/><stop offset="1" stop-color="${sh}"/></radialGradient></defs>
  <g class="br">${hair(a.hair,hc,true)}</g>${b.legs}<g class="br"><path d="M139 112V146Q139 156 110 164Q104 168 106 184L124 228H176L194 184Q196 168 190 164Q161 156 161 146V112Z" fill="url(#s${id})"/>${b.mid}${b.top}
  <path d="M139 128Q150 140 161 128V136Q150 147 139 136Z" fill="${sh}" opacity=".55"/><ellipse cx="117.5" cy="95" rx="4.5" ry="8" fill="${sk}"/><ellipse cx="182.5" cy="95" rx="4.5" ry="8" fill="${sk}"/><path d="M117 84C116 56 130 46 150 46C170 46 184 56 183 84C183 108 166 130 150 130C134 130 117 108 117 84Z" fill="url(#f${id})"/>${face(a,sh)}${eq.neck?neckA(item(eq.neck).d.k):''}${hair(a.hair,hc)}${eq.ears?earA(item(eq.ears).d.k):''}${eq.head?headA(item(eq.head).d.k):''}</g>${eq.pet&&!o.bust?petA(eq.pet):''}</svg>`;
}
