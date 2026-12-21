const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {shell}=require('../scripts/public.cjs');
test('manifest, icon sizes, standalone start and asset paths work under project subdirectories',()=>{
  const manifest=JSON.parse(fs.readFileSync('manifest.webmanifest'));
  const scope='https://example.test/Tracklist/';
  for(const key of ['scope','start_url','id'])assert.equal(new URL(manifest[key],scope).href,scope);
  assert.equal(manifest.display,'standalone');
  for(const {src,sizes} of manifest.icons){
    const png=fs.readFileSync(src);
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),sizes);
  }
  assert(!shell.some(name=>name.startsWith('catalog-data')||name.endsWith('.json')));
  const html=fs.readFileSync('index.html','utf8');
  for(const [,file] of html.matchAll(/(?:href|src)="\.\/([^"]+)"/g))assert(shell.includes(file),file);
});
test('worker never intercepts cloud requests, external pages, or catalog refresh',()=>{
  const scope='https://example.test/Tracklist/',handlers={};
  const self={registration:{scope},addEventListener:(name,cb)=>handlers[name]=cb};
  vm.runInNewContext(fs.readFileSync('worker.js','utf8'),{self,version:'test',assets:{'index.html':'hash'}});
  for(const path of ['../','catalog.json','catalog-manifest.json','https://firestore.googleapis.com/','https://example.test/other/']){
    handlers.fetch({request:{method:'GET',url:new URL(path,scope).href},respondWith:()=>assert.fail(path)});
  }
});
