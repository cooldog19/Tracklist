// Test-only origin and Firebase identity. All collection reads/writes use the
// installed Firebase Web SDK against the same rules as npm run test:rules.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs');
const {once}=require('node:events'),{randomUUID,createHash}=require('node:crypto');
const {chromium}=require('playwright');
const {shell}=require('./public.cjs');
const uid='web-'+randomUUID(),projectId='demo-tracklist-security';
const copies=new Map(shell.map(file=>[file,fs.readFileSync('dist/'+file)]));
copies.set('index.html',copies.get('index.html').toString().replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:8180"));
copies.set('firebase-config.js',`globalThis.TRACKLIST_FIREBASE_CONFIG={projectId:'${projectId}',apiKey:'demo',authDomain:'localhost',appId:'demo'};`);
copies.set('firebase-sdk.js',require('esbuild').buildSync({write:false,format:'esm',bundle:true,stdin:{
  resolveDir:process.cwd(),contents:`
    export * from './scripts/firebase-entry.mjs';
    import {getFirestore as db,connectFirestoreEmulator} from 'firebase/firestore';
    const user={uid:'${uid}',email:'test@example.test'};
    export const getAuth=()=>({currentUser:user}),setPersistence=async()=>{},
      onAuthStateChanged=(_,cb)=>queueMicrotask(()=>cb(user));
    export function getFirestore(app){
      const instance=db(app);
      connectFirestoreEmulator(instance,'127.0.0.1',8180,{mockUserToken:{sub:user.uid}});
      return instance;
    }`
}}).outputFiles[0].contents);
const assets=Object.fromEntries([...copies].map(([key,data])=>[key,'sha256-'+createHash('sha256').update(data).digest('base64')]));
copies.set('worker.js',`const version="test",assets=${JSON.stringify(assets)};\n`+fs.readFileSync('worker.js'));
for(const file of ['catalog.json.gz','catalog.json','catalog-manifest.json'])copies.set(file,fs.readFileSync('dist/'+file));
const server=http.createServer((req,res)=>{
  const file=req.url.slice(1).split('?')[0]||'index.html';
  if(!copies.has(file)){res.writeHead(404);res.end();return;}
  const type={'js':'application/javascript','css':'text/css','html':'text/html','png':'image/png','webmanifest':'application/manifest+json'};
  res.writeHead(200,{'Content-Type':type[file.split('.').pop()]||'application/octet-stream'});res.end(copies.get(file));
});
async function run(){
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port+'/';
  const browser=await chromium.launch({executablePath:process.env.CHROME});
  try{
    const context=await browser.newContext();
    await context.route('https://**/*',r=>r.abort());
    const page=await context.newPage();
    page.setDefaultTimeout(15000);
    const synced=()=>page.waitForSelector('#cloud-top[data-status=synced]');
    await page.goto(origin+'#explore');
    await page.waitForFunction(()=>navigator.serviceWorker.controller&&window.TRACKLIST_CATALOG?.rides.length>4000);
    await synced();
    await context.setOffline(true);
    await page.click('[data-catalog-mode=rides]');
    await page.fill('#catalog-search','Steel Vengeance');
    await page.locator('[data-catalog-action=log]').first().click();
    await page.click('#new-rank-later');
    const key='tracklist.collection.v1.'+uid;
    const pending=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    assert.equal(pending.rides.length,1);assert(pending._sync.dirty&&pending._sync.operation);
    await page.waitForFunction(async key=>JSON.parse(await TracklistStore.access(key))?._sync?.dirty,key);
    // Model loss of the synchronous copy and loss of the page before a write.
    await page.evaluate(key=>localStorage.removeItem(key),key);
    await page.close();
    const resumed=await context.newPage();resumed.setDefaultTimeout(15000);
    await resumed.goto(origin+'#all');
    await resumed.waitForSelector('.ride-title');
    assert.equal(await resumed.locator('.ride-title').textContent(),'Steel Vengeance');
    await context.setOffline(false);
    await resumed.waitForSelector('#cloud-top[data-status=synced]');
    const head=await resumed.evaluate(async uid=>(await TracklistCloud.adapter.history(uid))[0],uid);
    assert.equal(head.revision,pending._sync.operation);
    assert.equal(head.rides,1);
    await resumed.reload();
    await resumed.waitForSelector('#cloud-top[data-status=synced]');
    const history=await resumed.evaluate(uid=>TracklistCloud.adapter.history(uid),uid);
    assert.equal(history.length,1);
    console.log('Offline account save survived restart and localStorage loss. Exactly one revision reached the Firestore emulator.');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
