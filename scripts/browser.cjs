// Run only against an isolated local copy. No production authentication or writes.
const {chromium,webkit}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {once}=require('node:events');
const {files}=require('./public.cjs');
const out='test-results/browser';
const type={'.html':'text/html','.css':'text/css','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.json':'application/json'};
let release=1;
const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname;
  const file=pathname.slice('/Tracklist/'.length)||'index.html';
  if(!pathname.startsWith('/Tracklist/')||!files.includes(file)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':type[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  const bytes=fs.readFileSync('dist/'+file);
  res.end(file==='worker.js'?bytes.toString().replace('const version="','const version="'+release+'-'):bytes);
});
async function run(){
  fs.mkdirSync(out,{recursive:true});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  const url='http://127.0.0.1:'+server.address().port+'/Tracklist/';
  const safari=process.env.BROWSER==='webkit';
  const browser=await (safari?webkit:chromium).launch({executablePath:safari?undefined:process.env.CHROME});
  try{
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
    await context.route('https://**/*',r=>r.abort());
    await context.addInitScript({path:require.resolve('axe-core/axe.min.js')});
    const ios=await browser.newContext({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',viewport:{width:390,height:844}});
    await ios.route('https://**/*',r=>r.abort());
    const safariPage=await ios.newPage();
    await safariPage.goto(url);
    assert.match(await safariPage.innerText('#install-help'),/Recommended/);
    await safariPage.screenshot({path:out+'/first-launch.png'});
    for(const [action,tab] of [['register','register'],['login','login']]){
      await safariPage.click('[data-action='+action+']');
      await safariPage.waitForSelector('#auth-'+tab+'-tab.active');
      await safariPage.click('#modal [data-close]');
    }
    await safariPage.click('#mobile-settings');
    assert.equal(await safariPage.locator('#trusted-device').count(),0);
    await safariPage.click('#modal [data-close]');
    await safariPage.click('#install-help');
    assert.match(await safariPage.innerText('.install-guide'),/Open as Web App/);
    await safariPage.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true,configurable:true}));
    await safariPage.reload();
    assert(!await safariPage.isVisible('#install-card'));
    await ios.close();
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(10000);
    page.on('pageerror',error=>errors.push(error.message));
    const click=selector=>page.locator(selector).first().click();
    const view=v=>click((page.viewportSize().width<=740?'.tabbar [data-tab=':'.sidebar [data-view=')+v+']');
    const ready=()=>page.waitForFunction(()=>window.TRACKLIST_CATALOG?.rides.length>4000&&navigator.serviceWorker.controller&&TracklistStore.status!=='Opening catalog…');
    await page.goto(url+'#explore');
    await ready();assert.equal(await page.evaluate(()=>TracklistApp.getView()),'explore');
    await click('#install-help');await click('#continue-browser');
    await page.reload();await ready();assert(!await page.isVisible('#install-card'));
    await page.fill('#catalog-search','Cedar Point');await click('[data-park-id]');
    assert.match(page.url(),/#explore\//);
    await page.goBack();await page.waitForSelector('[data-park-id]');
    assert.equal(await page.inputValue('#catalog-search'),'Cedar Point');
    await page.goForward();await page.waitForSelector('#catalog-back');
    await view('all');await page.fill('#search','mave');await page.press('#search','Enter');await view('explore');
    assert(await page.isVisible('#catalog-back'));await click('#catalog-back');
    assert.equal(await page.inputValue('#catalog-search'),'Cedar Point');
    await view('all');assert.equal(await page.inputValue('#search'),'mave');
    await click('#filters');await page.selectOption('#filter-credits-view','park');await click('#apply-options');
    assert.equal(await page.inputValue('#credits-view'),'park');
    await page.fill('#search','');await page.press('#search','Enter');
    await view('ranked');
    await page.screenshot({path:out+'/welcome.png'});
    await click('[data-action=sample]');
    await click('#clear-demo');await click('#confirm-action');
    if(await page.isVisible('#modal'))await click('#modal [data-close]');
    await view('explore');
    await click('[data-catalog-mode=rides]');
    await context.setOffline(true);
    await click('#mobile-settings');await click('#games-settings');
    await page.uncheck('#q-park');
    await click('[data-mode=parks]');assert(!await page.isVisible('#q-park'));
    await click('[data-mode=rides]');assert(!await page.isChecked('#q-park'));
    await page.selectOption('#q-seconds','0');
    await click('#q-play');await page.setViewportSize({width:844,height:390});
    await page.waitForSelector('#q-correct:enabled');
    assert(!await page.isVisible('#q-label'));
    assert.equal(await page.textContent('#q-hint'),'');
    await page.screenshot({path:out+'/coaster-heads.png'});
    await page.touchscreen.tap(204,155);
    await page.waitForSelector('#q-board[data-result=correct]');
    await page.waitForSelector('#q-pass:enabled');
    await page.touchscreen.tap(764,110);
    await page.waitForSelector('#q-board[data-result=pass]');
    await click('#q-pause');
    assert.equal((await page.locator('#q-board').boundingBox()).height,390);
    await page.screenshot({path:out+'/paused.png'});
    await click('#q-resume');await page.waitForSelector('#q-pass:enabled');
    await click('#q-pause');await click('#q-end');
    assert.equal(await page.innerText('.queue-score'),'1 correct · 1 passed');
    await click('.q-row');assert.equal(await page.innerText('.queue-score'),'0 correct · 2 passed');
    await click('#modal [data-close]');await page.setViewportSize({width:390,height:844});
    await page.fill('#catalog-search','Steel Vengence');
    await click('[data-catalog-action=plan]');
    await view('wishlist');
    await click('[data-wish-view=rides]');await click('#wishlist-panel [data-catalog-action=log]');await click('#new-rank-later');
    const id=await page.evaluate(()=>TracklistApp.getState().rides[0].id);
    await page.reload();await ready();
    await view('explore');await click('[data-catalog-mode=rides]');
    await page.fill('#catalog-search','Steel Vengeance');
    assert.equal(await page.locator('#explore-panel [data-catalog-action=log]').count(),0);
    await click('#explore-panel [data-catalog-action=rank]');await page.fill('#rank-input','1');await page.locator('#rank-input').press('Enter');
    await view('ranked');assert.equal(await page.locator('.ride-title').first().textContent(),'Steel Vengeance');
    await click('.ride-edit');
    await page.fill('#field-riddenOn','2023-08-13');
    await click('#multi-track');
    await page.locator('.track-editor-row summary').first().click();
    await page.fill('[name=track-date-0]','2023-08-13');
    for(const width of [320,390]){
      await page.setViewportSize({width,height:844});
      assert(await page.locator('#ride-form').evaluate(form=>{
        const body=form.closest('.modal-body');
        return body.scrollWidth<=body.clientWidth+1 && [...form.querySelectorAll('input[type=date]')].filter(d=>d.offsetWidth).every(d=>Math.abs(d.offsetWidth-d.parentElement.clientWidth)<=1);
      }), 'Date fields fit the ride editor at '+width);
    }
    await click('#multi-track');
    await page.locator('#multi-track').scrollIntoViewIfNeeded();
    await page.screenshot({path:out+'/ride-editor.png'});
    await click('[form=ride-form]');
    assert(await page.evaluate(()=>TracklistApp.getState().rides[0].ranked));
    await view('statistics');assert(await page.isVisible('.stats-totals'));
    await context.setOffline(false);
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await view('all');await click('#add-button');await page.fill('#add-catalog-search','veloci');
    release=2;
    await page.evaluate(async()=>{const r=await navigator.serviceWorker.ready;await r.update()});
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting);
    assert.equal(await page.inputValue('#add-catalog-search'),'veloci');
    await click('#modal [data-close]');
    await page.close();
    const next=await context.newPage();
    next.on('pageerror',err=>errors.push(err.message));
    await next.goto(url+'#ranked');
    await next.waitForFunction(()=>window.TracklistApp&&navigator.serviceWorker.controller);
    assert.deepEqual(await next.evaluate(()=>TracklistApp.getState().rides.map(r=>r.id)),[id]);
    await next.waitForFunction(async()=>(await caches.keys()).some(key=>key.includes(':2-')));
    console.log('Passed installation dismissal, tab state, offline search, wishes, logging, restart, ranking, stats and upgrade');
    const failures=[];
    async function checkAccessibility(width,name){
      const issues=await next.evaluate(async()=>(await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations
        .filter(v=>['serious','critical'].includes(v.impact)).map(v=>[v.id,v.nodes.slice(0,8).map(n=>n.target.join(' '))]));
      if(issues.length)failures.push({width,name,issues});
    }
    const dimensions=[[390,844],[320,568],[412,915],[768,1024],[1366,850]];
    for(const [width,height] of dimensions){
      await next.setViewportSize({width,height});
      for(const name of ['ranked','all','explore','wishlist','statistics','social']){
        await next.evaluate(v=>TracklistApp.setView(v),name);
        await next.waitForFunction(v=>document.body.dataset.view===v,name);
        const overflow=await next.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(overflow>1){
          const elements=await next.evaluate(()=>Array.from(document.querySelectorAll('body *'))
            .filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>el.id||el.className||el.tagName).slice(0,12));
          failures.push({width,name,overflow,elements});
        }
        if(['ranked','explore','all'].includes(name))await next.screenshot({path:out+'/'+width+'-'+name+'.png'});
        if(width===390||width===1366){
          await checkAccessibility(width,name);
        }
      }
    }
    await next.emulateMedia({colorScheme:'dark'});
    await next.setViewportSize({width:390,height:844});
    await next.evaluate(()=>TracklistApp.setView('ranked'));
    await next.screenshot({path:out+'/dark.png'});
    await checkAccessibility(390,'dark ranking');
    await next.click('.tabbar [data-tab=statistics]');
    await checkAccessibility(390,'dark statistics');
    await next.click('.tabbar [data-tab=all]');
    await next.click('#add-button');
    await next.fill('#add-catalog-search','veloci');
    await next.waitForSelector('.autofill-result');
    await checkAccessibility(390,'dark ride suggestions');
    await next.click('#modal [data-close]');
    await next.click('#mobile-settings');
    await next.click('#backup-settings');
    await next.waitForSelector('.backup-card');
    await checkAccessibility(390,'dark backups');
    await next.click('#modal [data-close]');
    await next.evaluate(()=>TracklistApp.setView('explore'));
    await next.fill('#catalog-search','Universal');
    await next.setViewportSize({width:390,height:410});
    assert(!await next.isVisible('.tabbar'));
    await next.waitForFunction(()=>document.querySelectorAll('.park-open')[1]?.getBoundingClientRect().bottom<=innerHeight);
    await next.screenshot({path:out+'/keyboard.png'});
    await next.press('#catalog-search','Enter');
    await next.waitForSelector('.tabbar');
    await next.setViewportSize({width:390,height:844});
    await next.evaluate(()=>{
      const rides=TRACKLIST_CATALOG.rides.slice(0,180).map((r,i)=>({
        id:'ride'+i,name:r.name,park:r.park||'Park',type:'Steel',ranked:true
      }));
      TracklistApp.change({rides},'Test collection');
      TracklistApp.setView('all');
    });
    const ranks=next.locator('.ride-row[data-position] .rank-button');
    assert(await ranks.evaluateAll(buttons=>buttons.some(b=>b.textContent.length===3)&&buttons.every(b=>
      b.scrollWidth<=b.clientWidth&&b.getBoundingClientRect().right<b.nextElementSibling.getBoundingClientRect().left)));
    await next.evaluate(()=>TracklistApp.setView('ranked'));
    const handle=next.locator('.drag-handle').first();
    await handle.scrollIntoViewIfNeeded();
    const box=await handle.boundingBox();
    await next.mouse.move(box.x+10,box.y+15);
    await next.mouse.down();
    await next.mouse.move(box.x+10,box.y+50);
    await next.waitForSelector('.drag-ghost');
    for(const colorScheme of ['dark','light']){
      await next.emulateMedia({colorScheme});
      await next.screenshot({path:out+'/'+colorScheme+'-drag.png'});
      assert(await next.evaluate(()=>{
        const ghost=document.querySelector('.drag-ghost'),style=getComputedStyle(ghost);
        return ghost.getBoundingClientRect().right<=innerWidth-10&&style.color!==style.backgroundColor
          &&style.backgroundColor===getComputedStyle(document.querySelector('#compare-button')).backgroundColor;
      }));
    }
    await next.mouse.up();
    await next.click('#compare-button');
    await next.click('#comparison-single');
    await next.waitForSelector('.comparison-answers');
    await next.mouse.move(0,0);
    for(const colorScheme of ['light','dark']){
      await next.emulateMedia({colorScheme});
      await next.screenshot({path:out+'/'+colorScheme+'-answers.png'});
      await checkAccessibility(390,colorScheme+' comparison');
      assert(await next.evaluate(()=>{
        const style=getComputedStyle(document.querySelector('.comparison-answers'));
        return style.boxShadow==='none'&&style.backgroundColor===getComputedStyle(document.querySelector('#modal')).backgroundColor;
      }));
    }
    await next.click('#comparison-pause');
    await next.evaluate(()=>TracklistApp.setView('all'));
    await next.click('#select-multiple');
    await next.locator('.ride-select').first().check();
    await checkAccessibility(390,'dark selection');
    // Exercise signed-in surfaces without sending account traffic.
    await next.evaluate(()=>{
      TracklistCloud.social.watch=async ok=>{
        ok({username:'parkvisitor',visible:false,friendIds:['friend']});
        return ()=>{};
      };
      TracklistCloud.social.header=async uid=>({uid,username:'a_very_long_username_123',visible:true,credits:182,ranked:87});
      TracklistApp.setView('social');
      document.dispatchEvent(new CustomEvent('tracklist:account',{detail:{uid:'fixture'}}));
    });
    await next.waitForSelector('.social-friend');
    for(const width of [390,320]){
      await next.setViewportSize({width,height:844});
      assert(await next.locator('.social-friend').evaluate(el=>el.scrollWidth<=el.clientWidth));
      await checkAccessibility(width,'dark friends');
    }
    assert.deepEqual(errors,[]);
    if(failures.length){console.error(JSON.stringify(failures,null,2));throw Error('Layout or accessibility regressions');}
    console.log('Passed responsive and accessibility checks');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
