const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist');
// The deployment artifact must never retain files from an earlier build.
if (path.dirname(out) !== root || path.basename(out) !== 'dist') throw new Error('Invalid build directory.');
if (fs.existsSync(out) && fs.lstatSync(out).isSymbolicLink()) throw new Error('Build directory cannot be a symbolic link.');
fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});
require('./catalog-files.cjs').check(root,path.join(root,'catalog-sync/state.json'));
const {shell}=require('./public.cjs');
const {createHash}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(root,name));
const write=(name,data)=>fs.writeFileSync(path.join(out,name),data);
const digest=bytes=>createHash('sha256').update(bytes).digest('base64');
for(const name of ['catalog.json','catalog-manifest.json','catalog-data.js'])write(name,read(name));
write('catalog.json.gz',require('node:zlib').gzipSync(read('catalog.json'),{level:9}));
require('esbuild').buildSync({
  entryPoints:[path.join(__dirname,'firebase-entry.mjs')],bundle:true,format:'esm',minify:true,
  target:'es2022',legalComments:'inline',outfile:path.join(out,'firebase-sdk.js')
});
const assets={};
for(const name of shell){
  if(name!=='firebase-sdk.js')write(name,read(name));
  assets[name]='sha256-'+digest(fs.readFileSync(path.join(out,name)));
}
const worker=read('worker.js');
const version=digest(JSON.stringify(assets)+worker);
write('worker.js',`const version=${JSON.stringify(version)}, assets=${JSON.stringify(assets)};\n${worker}`);
write('.nojekyll','');
console.log('Built Tracklist in dist/');
