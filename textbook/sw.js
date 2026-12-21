// 教科書館 Service Worker：預先下載全部書入 Cache Storage，之後完全離線。
const CACHE='textbooks-v1';
const SHELL=['./','index.html','chapters.js',
 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
self.addEventListener('install',e=>{self.skipWaiting();
 e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL).catch(()=>{})))});
self.addEventListener('activate',e=>{e.waitUntil(self.clients.claim())});
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url);
 if(e.request.method!=='GET')return;
 e.respondWith(caches.open(CACHE).then(async c=>{
  const hit=await c.match(e.request,{ignoreSearch:false});
  if(hit)return hit;
  const r=await fetch(e.request);
  if(r.ok&&(u.pathname.includes('/textbook/')||u.hostname.includes('cdnjs')))c.put(e.request,r.clone());
  return r}))});
let running=false;
self.addEventListener('message',async e=>{
 if(e.data.type!=='prefetch'||running)return;running=true;
 const books=e.data.books,c=await caches.open(CACHE);
 let done=0,mb=0,fails=0;
 const tell=async m=>{const cs=await self.clients.matchAll();cs.forEach(x=>x.postMessage(m))};
 for(const b of books){
  if(await c.match(b.local)||await c.match(b.drive)){done++;mb+=b.mb;await tell({type:'progress',name:b.name,done,mb});continue}
  let ok=false;
  try{const r=await fetch(b.local); // 同站壓縮版優先
   if(r.ok&&/pdf/i.test(r.headers.get('content-type')||'')){await c.put(b.local,r);ok=true}}catch(err){}
  if(!ok){try{const r=await fetch(b.drive); // Drive 全檔下載（唔分段串流）
   if(r.ok){await c.put(b.drive,r);ok=true}}catch(err){}}
  if(ok){done++;mb+=b.mb;await tell({type:'progress',name:b.name,done,mb})}
  else fails++;
 }
 running=false;
 await tell(fails?{type:'fail',fails}:{type:'done',done,mb});
});
