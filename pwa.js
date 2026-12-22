(() => {
  'use strict';
  const A=TracklistApp,$=id=>document.getElementById(id),modal=$('modal');
  const compact=matchMedia('(max-width: 740px)');
  const standalone=matchMedia('(display-mode: standalone)');
  const installed=()=>standalone.matches||navigator.standalone===true;
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let promptEvent,registration,lastUpdate=0;
  const icon=(paths)=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const person=icon('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="9" r="3"/><path d="M5 19q7-9 14 0"/>');
  const settingsIcon=icon('<path d="M4 6h6m4 0h6M4 12h10m4 0h2M4 18h2m4 0h10"/><circle cx="12" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="8" cy="18" r="2"/>');
  const ranked=icon('<path d="M9 6h12M9 12h12M9 18h12M3 5l1-1v4M3 11q3-2 2 0l-2 3h3M3 17h2l-1 1q3 2-1 2"/>');
  const share=icon('<path d="M12 15V2m-5 5 5-5 5 5M7 10H4v12h16V10h-3"/>');
  const tabs=[['ranked','Ranking',ranked],['all','Credits',A.icon('ticket')],['explore','Explore',A.icon('search')],['wishlist','Wish List',A.icon('star')],['statistics','You',person]];
  const tab=v=>v==='unranked'?'ranked':v==='social'?'statistics':v;
  document.body.insertAdjacentHTML('beforeend',`<nav class="tabbar" aria-label="Tracklist">${tabs.map(([v,title,mark])=>`<button data-tab="${v}">${mark}${title}</button>`).join('')}</nav>`);
  document.querySelector('.sidebar-divider').insertAdjacentHTML('afterend',`<button class="nav-item" id="settings">${settingsIcon}Settings</button>`);
  document.querySelector('.topbar').insertAdjacentHTML('afterbegin',`<button id="mobile-account" aria-label="Tracklist. Account and saving"><img src="./icon-192.png" width="32" height="32" alt=""><span>tracklist.</span></button>`);
  document.querySelector('.topbar-actions').insertAdjacentHTML('beforeend',`<button id="mobile-settings" aria-label="Settings">${icon('<circle cx="12" cy="12" r="9"/><circle cx="7.5" cy="12" r=".65"/><circle cx="12" cy="12" r=".65"/><circle cx="16.5" cy="12" r=".65"/>')}</button>`);
  document.querySelector('.page-heading').insertAdjacentHTML('beforebegin',`
    <section id="install-card" hidden aria-label="Install Tracklist">
      <img width="44" height="44" src="./icon-192.png" alt="">
      <button id="install-help">Add Tracklist to Home Screen<span>Open faster and log rides offline</span></button>
      <button id="dismiss-install" aria-label="Continue in browser">${A.icon('close')}</button>
    </section>
    <div role="status" id="update-ready" hidden>Update ready. Close all Tracklist windows after saving to use it next time.</div>
    <button id="back-you" hidden>‹ You</button>`);
  document.querySelector('.page-heading').insertAdjacentHTML('afterend',`<div class="rank-tabs" role="group" aria-label="Ranking view">
    <button id="ranked-tab">My Ranking</button><button id="unranked-tab">Unranked</button></div>
    <button id="friends">${A.icon('people')} Friends &amp; profiles <span>›</span></button>
    <div id="catalog-status-note" role="status" hidden></div>`);
  const go=v=>A.setView(v);
  $('search').placeholder=compact.matches?'Ride, park or notes':'Find a ride or park…';
  $('mobile-account').onclick=()=>$('cloud-button').click();
  $('ranked-tab').onclick=()=>go('ranked');
  $('unranked-tab').onclick=()=>go('unranked');
  $('friends').onclick=()=>go('social');
  $('back-you').onclick=()=>go('statistics');
  document.querySelector('.brand').onclick=e=>{e.preventDefault();go('ranked');};
  document.querySelector('.heading-actions').insertAdjacentHTML('afterbegin',
    `<button id="filters" aria-label="Filters">${settingsIcon}</button>`);
  function filters(){
    const explore=A.getView()==='explore';
    const fields=explore?['catalog-country','catalog-status']:['credits-view','credits-type','credits-manufacturer'];
    if(!fields.every($))return;
    A.openModal(`${A.modalHeader(explore?'Catalog filters':'Credit filters')}
      <div class="modal-body preferences" id="options"></div>
      <div class="modal-actions"><button class="button" id="reset-options">Reset</button>
      <button class="button primary" id="apply-options">Apply</button></div>`);
    const copies=fields.map(id=>{
      const original=$(id),select=original.cloneNode(true);
      select.id='filter-'+id;select.value=original.value;
      const label=document.createElement('label');label.className='field';
      label.textContent=original.parentElement.querySelector('span')?.textContent||'View';
      label.append(select);$('options').append(label);return select;
    });
    $('reset-options').onclick=()=>copies.forEach(c=>c.selectedIndex=0);
    $('apply-options').onclick=()=>{
      copies.forEach((copy,i)=>{
        const field=$(fields[i]);
        if(copy.value!==field.value){field.value=copy.value;field.dispatchEvent(new Event('change'));}
      });
      A.closeModal();
    };
  }
  $('filters').onclick=filters;
  function markFilters(){
    const ids=A.getView()==='all'?['credits-view','credits-manufacturer','credits-type']:['catalog-country','catalog-status'];
    $('filters').classList.toggle('filtered',ids.some(id=>$(id)?.selectedIndex>0));
    $('filters').hidden=!ids.every($);
  }
  document.addEventListener('tracklist:filter-state',markFilters);
  const positions=new Map(),lastView=new Map();
  let previous,owner,restoring=false;
  history.scrollRestoration='manual';
  const fragment=view=>view==='explore'&&TracklistExplore.park()?
    '#explore/'+encodeURIComponent(TracklistExplore.park()):'#'+view;
  document.addEventListener('tracklist:park',()=>{
    const next=fragment('explore');
    if(next===location.hash)return;
    if(TracklistExplore.park())history.pushState(null,'',next);
    else history.replaceState(null,'',next);
  });
  function render(){
    const view=A.getView(),key=tab(view);
    if(owner!==A.getStorageKey()){
      positions.clear();lastView.clear();owner=A.getStorageKey();previous=null;
    }
    document.body.dataset.view=view;markFilters();
    $('back-you').hidden=view!=='social';
    for(const b of document.querySelectorAll('[data-tab]')){
      if(b.dataset.tab===key)b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    }
    $('ranked-tab').setAttribute('aria-pressed',view==='ranked');
    $('unranked-tab').setAttribute('aria-pressed',view==='unranked');
    $('unranked-tab').textContent='Unranked ('+$('unranked-count').textContent+')';
    const title=tabs.find(t=>t[0]===key)?.[1];
    if(compact.matches)$('page-title').textContent=view==='social'?'Friends':title;
    document.title=(view==='social'?'Friends':title)+' · Tracklist';
    if(view!==previous){
      lastView.set(key,view);
      if(previous&&!restoring)history.pushState(null,'',fragment(view));
      if(previous)window.scrollTo(0,positions.get(view)||0);
      if(previous&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        document.querySelector('main').animate([{opacity:.76,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:155,easing:'ease-out'});
      previous=view;
    }
    showStatus();
  }
  addEventListener('scroll',()=>positions.set(previous,scrollY),{passive:true});
  document.addEventListener('tracklist:render',render);
  compact.onchange=A.render;
  document.addEventListener('tracklist:account',()=>{if(location.hash)route();});
  for(const button of document.querySelectorAll('[data-tab]'))button.onclick=()=>{
    const v=button.dataset.tab;
    if(tab(previous)===v){
      if(v==='explore'&&$('catalog-back'))$('catalog-back').click();
      else if(previous==='social')go('statistics');
      else window.scrollTo(0,0);
    }else go(lastView.get(v)||v);
  };
  function route(){
    const [value,detail]=location.hash.slice(1).split('/');
    const view=['ranked','all','unranked','explore','wishlist','social','statistics'].includes(value)?value:'ranked';
    restoring=true;
    if(view==='explore'){
      let park='';
      try{park=decodeURIComponent(detail||'').slice(0,180);}catch{}
      TracklistExplore.open(park);
    }
    if(A.getView()!==view)go(view);
    else render();
    restoring=false;
  }
  addEventListener('hashchange',route);
  route();
  function showStatus(){
    const text=TracklistStore.status;
    $('catalog-status-note').hidden=A.getView()!=='explore'||!TRACKLIST_CATALOG.rides.length||!text.includes('unavailable');
    $('catalog-status-note').textContent=text;
    if($('catalog-freshness'))$('catalog-freshness').textContent=text;
  }
  document.addEventListener('tracklist:catalog-status',showStatus);
  function settings(){
    let trusted=false;
    try{trusted=localStorage.getItem('tracklist.trusted')==='yes';}catch{}
    A.openModal(`${A.modalHeader('Settings')}<div class="modal-body preferences">
      <button id="account-settings">${person}Account &amp; saving</button>
      <button id="social-settings">${A.icon('people')}Friends &amp; profiles</button>
      <button id="games-settings">${icon('<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M7 7h1m8 10h1m-5-5h.5M7 17h1m8-10h1"/>')}Games <span style="margin-left:auto;font-size:13px;color:var(--muted)">Coaster Heads ›</span></button>
      <button id="backup-settings">${A.icon('download')}Data &amp; backup</button>
      <button id="privacy-settings">${A.icon('info')}Privacy &amp; saving</button>
      <button id="install-settings">${share}${installed()?'Installed on this device':'Add to Home Screen'}</button>
      <button id="refresh-catalog">${A.icon('cloud')}Check for catalog updates</button>
      <p id="catalog-freshness" role="status"></p>
      <label><input type="checkbox" id="trusted-device" ${trusted?'checked':''}> Keep a Firestore cache on this trusted device</label>
      <p>Optional. Viewed documents may remain after logout. Changes apply next launch. Your own ride log is saved locally either way.</p>
      <p><a href="./CATALOG_LICENSE.md" target="_blank" rel="noopener">Catalog license</a> · <a href="./MAP_LICENSE.md" target="_blank" rel="noopener">Map license</a></p>
      </div>`);
    showStatus();
    $('account-settings').onclick=()=>$('cloud-button').click();
    $('games-settings').onclick=()=>TracklistGames.open(settings);
    $('backup-settings').onclick=A.backupModal;
    $('privacy-settings').onclick=()=>$('footer-privacy').click();
    $('social-settings').onclick=()=>{A.closeModal();go('social');};
    $('install-settings').disabled=installed();
    $('install-settings').onclick=instructions;
    $('trusted-device').onchange=e=>{
      try{localStorage.setItem('tracklist.trusted',e.target.checked?'yes':'no');}
      catch{e.target.checked=false;A.toast('Storage unavailable.',false);}
    };
    $('refresh-catalog').onclick=async e=>{
      const b=e.target.closest('button');b.disabled=true;
      $('catalog-freshness').textContent='Checking…';
      await TracklistStore.refresh(true);b.disabled=false;showStatus();
    };
  }
  $('settings').onclick=$('mobile-settings').onclick=settings;
  function dismiss(){
    $('install-card').hidden=true;
    try{localStorage.setItem('tracklist.install.dismissed','1');}catch{}
  }
  function invite(){
    let dismissed=false;
    try{dismissed=localStorage.getItem('tracklist.install.dismissed')==='1';}catch{}
    $('install-card').hidden=installed()||dismissed||!(ios||compact.matches||/Android/.test(navigator.userAgent));
  }
  function instructions(){
    if(installed())return;
    const steps=ios?[
      'Open Tracklist in Safari if you’re using another browser.',
      share+' Tap Share in the toolbar or browser menu.',
      'Choose <strong>Add to Home Screen</strong>.',
      'Turn on <strong>Open as Web App</strong> if shown, then tap Add.',
      'Launch Tracklist from the new Home Screen icon.'
    ]:['Open your browser’s menu.','Choose <strong>Install app</strong> or <strong>Add to Home screen</strong> if available.','Confirm and open Tracklist from its icon.'];
    A.openModal(`${A.modalHeader('Take Tracklist to the park')}<div class="modal-body install-guide">
      <img src="./icon-192.png" width="68" height="68" alt="Tracklist">
      <p>Open in a full screen and log rides even when reception drops. Let the catalog finish downloading before your visit.</p>
      <ol>${steps.map(text=>`<li>${text}</li>`).join('')}</ol>
      <p>Guest data can stay in this browser. Sync or export your collection before switching.</p>
      </div><div class="modal-actions"><button id="continue-browser" class="button">Continue in browser</button>
      <button class="button primary" id="prompt" ${promptEvent?'':'hidden'}>Install Tracklist</button></div>`);
    $('continue-browser').onclick=()=>{dismiss();A.closeModal();};
    $('prompt').onclick=async()=>{
      const event=promptEvent;if(!event)return;
      promptEvent=null;$('prompt').hidden=true;
      try{await event.prompt();if((await event.userChoice).outcome==='accepted'){dismiss();A.closeModal();}}catch{/* Keep manual instructions visible. */}
    };
  }
  $('dismiss-install').onclick=dismiss;$('install-help').onclick=instructions;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;if($('prompt'))$('prompt').hidden=false;});
  addEventListener('appinstalled',dismiss);standalone.onchange=invite;invite();

  // Only grab the header or inner left edge. Leave native browser gestures alone.
  let swipe;
  document.addEventListener('pointerdown',e=>{
    if(!compact.matches||!e.isPrimary||e.target.closest('button,input,select,a,textarea'))return;
    const sheet=modal.open&&e.target.closest('.modal-header');
    const back=A.getView()==='explore'?$('catalog-back'):(!$('back-you').hidden&&$('back-you'));
    if(sheet||(!modal.open&&back&&e.clientX<40&&(installed()||e.clientX>16))){
      swipe={x:e.clientX,y:e.clientY,el:sheet?modal:document.querySelector('main'),sheet,back,id:e.pointerId};
      swipe.el.setPointerCapture(e.pointerId);
    }
  });
  document.addEventListener('pointermove',e=>{
    if(!swipe||swipe.id!==e.pointerId)return;
    const d=swipe.sheet?e.clientY-swipe.y:e.clientX-swipe.x;
    swipe.distance=Math.max(0,d);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      swipe.el.style.transform='translate'+(swipe.sheet?'Y':'X')+'('+swipe.distance+'px)';
  });
  function end(e){
    if(!swipe||swipe.id!==e.pointerId)return;
    const {el,sheet,distance,back}=swipe;swipe=null;
    el.style.transform='';
    if(e.type==='pointerup'&&distance>95){
      if(sheet){if(!modal.querySelector('form')||confirm('Close this form and discard unsaved changes?'))A.closeModal();}
      else back.click();
    }
  }
  document.addEventListener('pointercancel',end);
  document.addEventListener('pointerup',end);
  // Put results in the visible part of the screen before the keyboard finishes
  // opening. Do this once per focus, never on every input or scroll event.
  const inlineSearch='main input[type="search"]';
  document.addEventListener('focusin',e=>{
    const input=e.target;
    if(!compact.matches||!input.matches(inlineSearch))return;
    requestAnimationFrame(()=>{
      if(document.activeElement===input)input.scrollIntoView({block:'start',behavior:'instant'});
    });
  });
  document.addEventListener('keydown',e=>{
    if(compact.matches&&e.key==='Enter'&&!e.isComposing&&e.target.matches(inlineSearch)){
      e.preventDefault();
      e.target.blur();
    }
  });
  function resize(){
    const v=window.visualViewport;if(!v)return;
    document.documentElement.style.setProperty('--viewport',v.height+'px');
    document.body.classList.toggle('keyboard',v.height<innerHeight-120);
    if(modal.open&&modal.contains(document.activeElement))document.activeElement.scrollIntoView({block:'nearest'});
  }
  window.visualViewport?.addEventListener('resize',resize);resize();
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./worker.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
      registration=reg;lastUpdate=Date.now();
      const check=()=>{$('update-ready').hidden=reg.waiting?.state!=='installed'||!reg.active;};
      navigator.serviceWorker.addEventListener('controllerchange',check);
      reg.waiting?.addEventListener('statechange',check);
      check();
      reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',check));
      reg.installing?.addEventListener('statechange',check);
    }).catch(()=>{ $('update-ready').hidden=false;$('update-ready').textContent='Offline launch unavailable. Reopen while connected.'; });
    document.addEventListener('visibilitychange',()=>{
      if(registration&&!document.hidden&&navigator.onLine&&Date.now()-lastUpdate>3600000){
        lastUpdate=Date.now();registration.update().catch(()=>{});
      }
    });
  }
})();
