// Script is prepended with a scope-specific shell fingerprint and file hashes.
const prefix='tracklist:'+self.registration.scope+':';
const name=prefix+version;
const base=self.registration.scope;
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(name);
  // Refuse partial releases, including stale CDN assets with a newer worker.
  await Promise.all(Object.entries(assets).map(async ([path,integrity])=>{
    const url=new URL(path,base);
    const response=await fetch(url,{cache:'reload',integrity});
    if(!response.ok||response.redirected)throw Error('Incomplete shell');
    await cache.put(url,response);
  }));
  // Wait for all clients to close. Never interrupt a ride editor or force reload.
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==name)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const {request}=event;
  if(request.method!=='GET'||!request.url.startsWith(base))return;
  const path=request.url.slice(base.length).split(/[?#]/)[0]||'index.html';
  if(!Object.hasOwn(assets,path))return;
  event.respondWith((async()=>{
    const cache=await caches.open(name),url=new URL(path,base);
    return await cache.match(url)||fetch(url,{integrity:assets[path]});
  })());
});
