const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const url=process.env.URL||'http://127.0.0.1:4173/';
    await page.route('https://**/*',r=>r.abort());
    await page.addInitScript(()=>{
      localStorage.setItem('tracklist.install.dismissed','1');
      document.addEventListener('DOMContentLoaded',()=>{window.shellReady=performance.now()});
      new PerformanceObserver(list=>{window.lastPaint=list.getEntries().at(-1).startTime})
        .observe({type:'largest-contentful-paint',buffered:true});
    });
    await page.goto(url);
    await page.waitForFunction(()=>window.TRACKLIST_CATALOG?.rides.length>4000&&window.TracklistApp);
    await page.evaluate(()=>localStorage.setItem('tracklist.collection.v1',JSON.stringify(Tracklist.sample())));
    if(await page.evaluate(()=>!!window.TracklistStore)){
      await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&TracklistStore.status!=='Opening catalog…');
    }
    const session=await page.context().newCDPSession(page);
    await session.send('Emulation.setCPUThrottlingRate',{rate:4});
    await page.reload();
    await page.waitForFunction(()=>window.TRACKLIST_CATALOG?.rides.length>4000&&window.TracklistApp);
    await page.waitForTimeout(600);
    const warm=await page.evaluate(()=>({dom:window.shellReady,
      firstPaint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      lcpSample:window.lastPaint}));
    let requests=0;
    page.on('request',r=>{if(r.url().includes('catalog'))requests++});
    const stats=await page.evaluate(async()=>{
      const time=fn=>{const start=performance.now();fn();void document.body.offsetHeight;return performance.now()-start};
      const nav=[],search=[],credit=[];
      const view=v=>TracklistApp.setView(v);
      for(let i=0;i<6;i++)for(const v of ['ranked','all','explore'])nav.push(time(()=>view(v)));
      document.querySelector('[data-catalog-mode=rides]').click();
      const type=(id,key)=>{const input=document.getElementById(id);input.focus();input.value=key;input.dispatchEvent(new Event('input',{bubbles:true}))};
      for(let i=0;i<3;i++)for(const key of ['s','st','ste','stee','steel','steel v','steel vengeance','intamin','cedar point','millennium','maverick',''])search.push(time(()=>type('catalog-search',key)));
      view('all');document.querySelector('#add-button').click();
      for(let i=0;i<3;i++)for(const key of ['st','ste','stee','steel','steel v','steel vengeance','cedar','maverick'])credit.push(time(()=>type('add-catalog-search',key)));
      function summary(times){times.sort((a,b)=>a-b);return {n:times.length,median:times[Math.floor(times.length/2)],p95:times[Math.ceil(times.length*.95)-1]}}
      return {rides:TRACKLIST_CATALOG.rides.length,nav:summary(nav),search:summary(search),credit:summary(credit)};
    });
    console.log({version:browser.version(),warm,...stats,requests});
    assert.equal(requests,0);
  }finally{await browser.close()}
})();
