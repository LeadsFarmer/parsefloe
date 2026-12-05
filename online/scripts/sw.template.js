/* Generated release constants precede this file. Cache only the build's allow-listed static assets. */
const root=new URL(self.registration.scope);
const prefix='parsefloe-pwa:'+root.pathname+':';
const cacheName=prefix+VERSION;
const absolute=path=>new URL(path,root).href;
const paths=new Map(ASSETS.map(a=>[absolute(a.path),a]));
const index=absolute('index.html');
let downloading=false;
async function getStatic(cache,url){
  const found=await cache.match(url);
  if(found)return found;
  const response=await fetch(url,{cache:'no-cache',credentials:'same-origin',redirect:'error'});
  if(!response.ok||response.type==='opaque')throw Error('Static asset unavailable: '+new URL(url).pathname);
  await cache.put(url,response.clone());
  return response;
}
async function packStatus(cache){
  const keys=new Set((await cache.keys()).map(x=>x.url));
  let cached=0,bytes=0,total=0;
  for(const a of ASSETS){total+=a.bytes;if(keys.has(absolute(a.path))){cached++;bytes+=a.bytes}}
  return {type:'status',version:VERSION,ready:cached===ASSETS.length,cached,count:ASSETS.length,bytes,total};
}
self.addEventListener('install',event=>{
  // The lightweight app shell is installed automatically; WASM/models are on demand.
  event.waitUntil((async()=>{const cache=await caches.open(cacheName);for(const path of SHELL)await getStatic(cache,absolute(path))})());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);
  // Locale/engine fragments are client state, never distinct cache keys.
  // Normalize before testing the strictly allow-listed navigation and static assets.
  u.hash='';
  if(req.method!=='GET'||u.origin!==root.origin||u.search)return;
  // Locale/engine fragments identify client-side state, not distinct cached resources.
  u.hash='';
  // Do not handle uploads, external URLs, arbitrary paths or unrelated GitHub Pages apps.
  const url=req.mode==='navigate'&&(u.href===root.href||u.href===index)?index:u.href;
  if(!paths.has(url))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{return await getStatic(cache,url)}
    catch{
      // Cache quota may be unavailable; normal online conversion should still work.
      try{return await fetch(req)}catch{return new Response('Offline resource unavailable. Reconnect and download the offline pack.',{status:503,headers:{'Content-Type':'text/plain'}})}
    }
  })());
});
self.addEventListener('message',event=>{
  const port=event.ports?.[0];
  if(!port||!event.source?.url?.startsWith(root.href))return;
  const command=event.data?.type;
  if(command!=='status'&&command!=='download')return;
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    if(command==='status'){port.postMessage(await packStatus(cache));return}
    if(downloading){port.postMessage({type:'error',message:'An offline download is already running. Check again in a moment.'});return}
    downloading=true;
    try{
      for(const asset of ASSETS){
        await getStatic(cache,absolute(asset.path));
        port.postMessage({...await packStatus(cache),type:'progress'});
      }
      const state=await packStatus(cache);
      if(!state.ready)throw Error('The offline cache is incomplete.');
      port.postMessage({...state,type:'done'});
    }catch(error){port.postMessage({type:'error',message:error?.name==='QuotaExceededError'?'Not enough browser storage. Free some space and try again.':'Offline download incomplete. Check your connection or storage and retry.'})}
    finally{downloading=false}
  })());
});
