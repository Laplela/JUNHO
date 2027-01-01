// 게임 데이터를 기기에 설치한다. 파일을 고친 뒤에는 files.js의 VERSION을 올려야 새 버전이 배포된다.
importScripts('files.js');
const NAME='mrl-'+self.VERSION;
const tell=async m=>{for(const c of await self.clients.matchAll({includeUncontrolled:true,type:'window'}))c.postMessage(m)};
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(NAME),total=self.FILES.reduce((s,f)=>s+f[1],0);let done=0;
  const q=[...self.FILES];
  const work=async()=>{let f;while((f=q.shift())){
    let r,err;for(let i=0;i<3&&!r;i++)try{const x=await fetch(new Request(f[0],{cache:'reload'}));if(!x.ok)throw Error(f[0]+' '+x.status);r=x}catch(x){err=x;await new Promise(z=>setTimeout(z,400*(i+1)))}
    if(!r)throw err;
    await c.put(f[0],r.redirected?new Response(await r.blob(),{headers:r.headers}):r);done+=f[1];tell({k:'progress',done,total});
  }};
  try{await Promise.all([work(),work(),work(),work()])}catch(x){await caches.delete(NAME);tell({k:'error'});throw x}
  await tell({k:'ready'});
  if(!self.registration.active)await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('mrl-')&&k!==NAME)await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||!u.pathname.startsWith(new URL('./',location).pathname))return;
  e.respondWith((async()=>{
    const c=await caches.open(NAME);
    const hit=await c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true});
    return hit||fetch(e.request);
  })());
});
