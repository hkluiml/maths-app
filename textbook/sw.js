// 教科書館 Service Worker：預先下載全部書入 Cache Storage，之後完全離線。
const CACHE='textbooks-v2';
const SHELL=['./','index.html','chapters.js','pdf.min.js','pdf.worker.min.js'];
self.addEventListener('install',e=>{self.skipWaiting();
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL).catch(()=>{})))});
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==self.location.origin)return;
 e.respondWith(caches.open(CACHE).then(async c=>{
  const hit=await c.match(e.request,{ignoreSearch:false});
  if(hit)return hit;
  const r=await fetch(e.request);
  if(r.ok&&u.pathname.includes('/textbook/'))c.put(e.request,r.clone()).catch(()=>{});
  return r}))});
let running=false,paused=false;
self.addEventListener('message',async e=>{
 if(e.data.type==='pause'){paused=true;return}
 if(e.data.type!=='prefetch')return;paused=false;if(running)return;running=true;
 const books=e.data.books,c=await caches.open(CACHE);
 let done=0,mb=0,fails=0;
 const tell=async m=>{const cs=await self.clients.matchAll();cs.forEach(x=>x.postMessage(m))};
 for(const b of books){while(paused)await new Promise(r=>setTimeout(r,1000));
  if(await c.match(b.local)||await c.match(b.drive)){done++;mb+=b.mb;await tell({type:'progress',name:b.name,done,mb});continue}
  let ok=false;
  try{const r=await fetch(b.local); // 同站壓縮版優先
   if(r.ok&&/pdf/i.test(r.headers.get('content-type')||'')){try{await c.put(b.local,r);ok=true}catch(e){ok=true}}}catch(err){}
  if(!ok){try{const r=await fetch(b.drive); // Drive 全檔下載（唔分段串流）
   if(r.ok){try{await c.put(b.drive,r)}catch(e){}ok=true}}catch(err){}}
  if(ok){done++;mb+=b.mb;await tell({type:'progress',name:b.name,done,mb})}
  else fails++;
 }
 running=false;
 await tell(fails?{type:'fail',fails}:{type:'done',done,mb});
});
