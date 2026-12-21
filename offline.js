// Public snapshot and private recovery records use separate keys. Nothing in
// the worker can read account documents, tokens or pending writes.
(function(root){
  'use strict';
  let connection;
  function database(){
    return connection??=new Promise((resolve,reject)=>{
      const request=indexedDB.open('tracklist-offline-v1',1);
      request.onupgradeneeded=()=>request.result.createObjectStore('copies');
      request.onblocked=request.onerror=()=>reject(Error('Storage unavailable'));
      request.onsuccess=()=>resolve(request.result);
    });
  }
  async function access(key,value){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('copies',value===undefined?'readonly':'readwrite');
      const store=tx.objectStore('copies');
      const request=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=tx.onerror=()=>reject(tx.error);
    });
  }
  /** @typedef {{schemaVersion:1, sha256:string, datasetChangedAt:string, counts:{rides:number, parks:number}}} CatalogManifest */
  /** @param {CatalogManifest} manifest @param {ArrayBuffer} bytes */
  async function decode(manifest,bytes){
    const fail=()=>{throw Error('Invalid catalog snapshot');};
    if(manifest.schemaVersion!==1||bytes.byteLength>32*1024*1024||!bytes.byteLength)fail();
    const digest=await crypto.subtle.digest('SHA-256',bytes);
    const hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    if(hash!==manifest.sha256||hash.slice(0,16)!==manifest.datasetVersion)fail();
    const data=JSON.parse(new TextDecoder().decode(bytes));
    if(data.schemaVersion!==1||data.updatedAt!==manifest.datasetChangedAt||!Number.isFinite(Date.parse(data.updatedAt))||
      data.sourceURL!=='https://coasterpedia.net/'||data.licenseURL!=='https://creativecommons.org/licenses/by-sa/4.0/')fail();
    const ids=new Set();
    for(const kind of ['parks','rides']){
      if(!Array.isArray(data[kind])||!data[kind].length||data[kind].length!==manifest.counts[kind])fail();
      for(const r of data[kind]){
        if(typeof r.name!=='string'||!r.name.trim()||typeof r.id!=='string'||!r.id)fail();
        for(const id of [r.id,...r.legacyIds||[]]){
          if(ids.has(id))fail();
          ids.add(id);
        }
        for(const key of ['aliases','parkAliases','categories']){
          if(r[key]&&(!Array.isArray(r[key])||r[key].some(v=>typeof v!=='string')))fail();
        }
        if(r.source&&!/^https:\/\/(coasterpedia\.net|www\.wikidata\.org)\//.test(r.source))fail();
        if(r.rcdb)root.Tracklist.rcdbURL(r.rcdb);
        if(r.pov)root.Tracklist.povURL(r.pov);
      }
    }
    return {...data,automated:manifest.initialized,lastCheckedAt:manifest.lastCheckedAt};
  }
  async function download(previous,request=fetch){
    const signal=AbortSignal.timeout?.(45000);
    const response=await request('./catalog-manifest.json',{cache:'no-cache',signal});
    if(!response.ok)throw Error('Manifest unavailable');
    const manifest=await response.json();
    if(manifest.schemaVersion!==1||!/^[0-9a-f]{64}$/.test(manifest.sha256))throw Error('Unsupported manifest');
    if(previous?.sha256===manifest.sha256)return null;
    if(previous&&Date.parse(previous.datasetChangedAt)>Date.parse(manifest.datasetChangedAt))throw Error('Stale manifest');
    const gz=typeof DecompressionStream==='function';
    const snapshot=await request('./catalog.json'+(gz?'.gz':'')+'?v='+manifest.sha256,{cache:'no-cache',signal});
    if(!snapshot.ok)throw Error('Download failed');
    const bytes=await (gz?new Response(snapshot.body.pipeThrough(new DecompressionStream('gzip'))):snapshot).arrayBuffer();
    return {manifest,bytes,data:await decode(manifest,bytes)};
  }
  if(typeof module!=='undefined'){module.exports={download,decode};return;}
  let current,checking,checkedAt=0,sessionOnly=false;
  const api=root.TracklistStore={access,refresh,status:'Opening catalog…'};
  root.TRACKLIST_CATALOG={rides:[],parks:[]};
  function display(data){
    root.TRACKLIST_CATALOG=data;
    document.dispatchEvent(new Event('tracklist:catalog'));
  }
  function status(message){
    api.status=message;
    document.dispatchEvent(new Event('tracklist:catalog-status'));
  }
  async function refresh(force=false){
    if(checking)return checking;
    if(!force&&current&&Date.now()-checkedAt<6*3600000)return;
    checking=(async()=>{
      if(!current){
        try{
          const cached=await access('catalog');
          if(cached){
            const data=await decode(cached.manifest,cached.bytes);
            current=cached.manifest;
            display(data);
            status('Catalog available offline');
          }
        }catch{/* Try the validated network copy. */}
      }
      try{
        if(!navigator.onLine)throw Error('offline');
        const update=await download(current);
        checkedAt=Date.now();
        if(update){
          const {manifest,bytes,data}=update;
          current=manifest;
          display(data);
          try{await access('catalog',{manifest,bytes});sessionOnly=false;}
          catch{sessionOnly=true;status('Catalog open for this session. Offline storage unavailable.');return;}
        }
        status(sessionOnly?'Catalog open for this session. Offline storage unavailable.':'Catalog up to date');
      }catch{
        status(current?'Using saved catalog. Update unavailable.':'Catalog unavailable. Connect to download it or add a ride manually.');
        if(!current)display(root.TRACKLIST_CATALOG);
      }
    })().finally(()=>{checking=null;});
    return checking;
  }
  document.addEventListener('DOMContentLoaded',()=>refresh());
  addEventListener('online',()=>refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})(globalThis);
