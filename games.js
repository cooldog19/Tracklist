// Coaster Heads uses a snapshot of public catalog data. No account reads or writes.
(()=>{
  'use strict';
  const signature=/^(steel vengeance|iron gwazi|millennium force|maverick|top thrill 2|magnum xl-200|valravn|gatekeeper|raptor|tatsu|twisted colossus|x2|fury 325|orion|the beast|the voyage|el toro|the smiler|nemesis reborn|oblivion|stealth|hyperia|the swarm|taron|f.l.y.|voltron nevera|silver star|zadra|hyperion|ride to happiness|the ride to happiness|helix|wildfire|shambhala|dragon khan|e ejanaika|eejanaika|fujiyama|hakugei|steel dragon 2000|dc rivals hypercoaster|expedition everest|space mountain|big thunder mountain|tron lightcycle|cosmic rewind|guardians of the galaxy|jurassic world velocicoaster|hagrid.s magical|the incredible hulk coaster|revenge of the mummy|rock .n. roller coaster|slinky dog dash|mako|kraken|montu|kumba|sheikra|superman the ride|batman the ride|lightning rod|time traveler|phantom.s revenge|the flying dinosaur|toutatis|blue fire megacoaster|wodan timbur coaster)\b/i;
  const iconic=/disney|universal|cedar point|magic mountain|great adventure|kings island|energylandia|europa-park|alton towers|thorpe park|phantasialand|portaventura|busch gardens|dollywood|hersheypark|fuji-q|canada.s wonderland|carowinds|silver dollar city|holiday world|seaworld|liseberg|efteling/i;
  function decks(rides){
    const parks=new Map(),cards=[];
    for(const r of rides){
      if(r.status!=='Operating'||!r.parkId||!r.park||!r.name||/^(unnamed|unknown|untitled|unidentified)\b/i.test(r.name))continue;
      if(!parks.has(r.parkId))parks.set(r.parkId,{name:r.park,country:r.country,count:0});
      const park=parks.get(r.parkId);
      park.count++;
      cards.push({name:r.name,country:r.country,park});
    }
    return {rides:cards.map(({name,country,park})=>({name,country,hint:park.name,
      level:signature.test(name)?0:park.count>=6?1:2})),
      parks:[...parks.values()].map(({name,country,count})=>({name,country,hint:country,
        level:iconic.test(name)||count>=10?0:count>=5?1:2}))};
  }
  function pool(cards,level,country){
    const unique=new Map();
    for(const card of cards){
      if(card.level>level||(country&&card.country!==country))continue;
      const key=card.name.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
      if(key&&!unique.has(key))unique.set(key,card);
    }
    return [...unique.values()];
  }
  function shuffle(cards){
    const deck=cards.slice();
    for(let i=deck.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  // Gravity along the screen normal works in either landscape orientation.
  function tilt(){
    let armed=false;
    return z=>{
      if(!Number.isFinite(z))return;
      if(Math.abs(z)<0.32)armed=true;
      if(armed&&Math.abs(z)>0.7){armed=false;return z<0?'correct':'pass';}
    };
  }
  if(typeof module!=='undefined'){module.exports={decks,pool,shuffle,tilt};return;}
  const A=TracklistApp,e=A.escape,$=id=>document.getElementById(id),modal=$('modal');
  const options={mode:'rides',level:0,country:'',seconds:60,motion:false,showPark:true};
  const modes={rides:'Coasters',parks:'Parks'};
  let back,sets,deck,history,stage,timer,deadline,remaining,readTilt,unlock,round=0;
  const button=(id,label,kind='')=>`<button id="${id}" class="button ${kind}">${label}</button>`;
  function setup(){
    stop();
    stage='setup';
    sets=decks(window.TRACKLIST_CATALOG?.rides||[]);
    const countries=[...new Set(sets.rides.map(c=>c.country).filter(Boolean))].sort();
    if(!countries.includes(options.country))options.country='';
    A.openModal(`${A.modalHeader('Games')}<div class="modal-body queue">
      <section class="queue-banner"><h3>Coaster Heads</h3>
      <svg aria-hidden="true" viewBox="0 0 360 64"><path d="M-5 54 Q30 54 58 25 T121 26 T191 42 C231 15 258 10 285 36 S340 57 366 6" fill="none" stroke="currentColor" stroke-width="3"/></svg></section>
      <p>Hold the screen facing your friends. They give clues without saying the name. Guess as many as you can!</p>
      <div class="queue-tabs">${Object.entries(modes).map(([key,title])=>`<button data-mode="${key}">${title}</button>`).join('')}</div>
      <label>Difficulty<select id="q-level"><option value="0">Easy · Icons</option><option value="1">Medium · Big parks</option><option value="2">Expert · All parks</option></select></label>
      <label>Country<select id="q-country"><option value="">Worldwide</option>${countries.map(c=>`<option>${e(c)}</option>`).join('')}</select></label>
      <label>Round<select id="q-seconds">${[30,60,90,120,0].map(n=>`<option value="${n}">${n?n+' seconds':'Untimed'}</option>`).join('')}</select></label>
      <label id="q-park-option">Show park name<input id="q-park" type="checkbox"></label>
      ${window.DeviceOrientationEvent?'<label>Tilt controls<input id="q-motion" type="checkbox"></label>':''}
      <p id="q-info" role="status"></p>
      </div><div class="modal-actions">${button('q-back','Settings')}${button('q-play','Start round','primary')}</div>`);
    $('q-park').checked=options.showPark;
    $('q-park').onchange=ev=>{options.showPark=ev.target.checked;};
    function update(){
      $('q-park-option').hidden=options.mode!=='rides';
      document.querySelectorAll('.queue-tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===options.mode));
      const count=pool(sets[options.mode],options.level,options.country).length;
      $('q-play').disabled=!count;
      $('q-info').textContent=!sets.rides.length?'Open Explore online to download the catalog first.':!count?'No matches. Try Worldwide or a higher difficulty.':
        count+' available · '+(options.motion?'Tilt down for correct, up to pass. Return upright between guesses. Tap controls always work.':'Tap anywhere on the left for Correct or on the right to Pass.');
    }
    for(const k of ['level','seconds','country']){
      const field=$('q-'+k);
      field.value=options[k];
      field.onchange=()=>{options[k]=k==='country'?field.value:Number(field.value);update();};
    }
    if($('q-motion')){
      $('q-motion').checked=options.motion;
      $('q-motion').onchange=ev=>{options.motion=ev.target.checked;update();};
    }
    document.querySelectorAll('.queue-tabs button').forEach(b=>b.onclick=()=>{options.mode=b.dataset.mode;update();});
    $('q-back').onclick=back;
    $('q-play').onclick=start;
    update();
  }
  function stop(){
    round++;
    clearInterval(timer);
    window.removeEventListener('deviceorientation',motion);
  }
  async function start(){
    stop();
    const token=round;
    const requested=options.motion;
    if(options.motion&&DeviceOrientationEvent.requestPermission){
      try{options.motion=await DeviceOrientationEvent.requestPermission()==='granted';}
      catch{options.motion=false;}
      if(token!==round||!modal.open)return;
    }
    deck=shuffle(pool(sets[options.mode],options.level,options.country));
    history=[];
    remaining=options.seconds*1000;
    resume(requested&&!options.motion);
  }
  function resume(usingFallback=false){
    stage='countdown';
    const ready=performance.now()+3000;
    A.openModal(`<section id="q-board"><header><span>Coaster Heads</span><b id="q-clock"></b>${button('q-pause','Pause')}</header>
      <div class="q-center"><small id="q-label">Get ready</small><h2 id="modal-title" aria-live="polite">3</h2><p id="q-hint">${options.motion?'Tilt down for correct · Up to pass':usingFallback?'Tilt unavailable · Tap Correct or Pass':'Hold your phone sideways facing your friends'}</p></div>
      <footer class="q-controls"><button id="q-correct"><span>Correct</span></button><button id="q-pass"><span>Pass</span></button></footer></section>`);
    $('q-pause').onclick=pause;
    $('q-pass').onclick=()=>answer('pass');
    $('q-correct').onclick=()=>answer('correct');
    $('q-pass').disabled=$('q-correct').disabled=true;
    timer=setInterval(()=>{
      if(!modal.open||!$('q-board')){stop();stage=null;return;}
      const now=performance.now();
      if(stage==='countdown'){
        if(now<ready){$('modal-title').textContent=Math.ceil((ready-now)/1000);return;}
        stage='play';deadline=now+remaining;
        if(options.motion)window.addEventListener('deviceorientation',motion);
        show();
      }
      if(options.seconds&&now>=deadline)return finish();
      const time=options.seconds?Math.ceil((deadline-now)/1000)+'s':'∞';
      if($('q-clock').textContent!==time)$('q-clock').textContent=time;
      if(stage==='feedback'&&now>=unlock)show();
    },100);
  }
  function motion(event){
    if(stage!=='play')return;
    // Project the screen normal onto vertical, independent of screen rotation.
    const {beta,gamma}=event;
    if(!Number.isFinite(beta)||!Number.isFinite(gamma))return;
    const result=readTilt(Math.cos(beta*Math.PI/180)*Math.cos(gamma*Math.PI/180));
    if(result)answer(result);
  }
  function show(){
    stage='play';readTilt=tilt();
    const card=deck.at(-1);
    $('q-board').dataset.result='';
    $('q-label').hidden=true;
    $('modal-title').textContent=card.name;
    $('q-hint').textContent=options.mode==='rides'&&!options.showPark?'':card.hint||'';
    $('q-pass').disabled=$('q-correct').disabled=false;
    fit();
  }
  function fit(){
    if(stage!=='play'||!$('q-board'))return;
    const title=$('modal-title');
    title.style.fontSize='';
    let size=parseFloat(getComputedStyle(title).fontSize);
    while(size>18&&title.parentElement.scrollHeight>title.parentElement.clientHeight){
      size-=3;title.style.fontSize=size+'px';
    }
  }
  function answer(result){
    if(stage!=='play')return;
    if(options.seconds&&performance.now()>=deadline)return finish();
    history.push({...deck.pop(),correct:result==='correct'});
    if(!deck.length)return finish();
    stage='feedback';unlock=performance.now()+650;
    $('q-board').dataset.result=result;
    $('modal-title').style.fontSize='';
    $('modal-title').textContent=result==='correct'?'Correct!':'Pass';
    $('q-hint').textContent='';
    $('q-pass').disabled=$('q-correct').disabled=true;
  }
  function pause(){
    if(!$('q-board'))return;
    if(!['play','feedback','countdown'].includes(stage))return;
    if(stage!=='countdown'&&options.seconds)remaining=Math.max(0,deadline-performance.now());
    stop();stage='paused';
    A.openModal(`<section id="q-board" class="q-paused">
      <header><span>Coaster Heads</span><b id="q-clock">${options.seconds?Math.ceil(remaining/1000)+'s':'∞'}</b></header>
      <div class="q-center"><h2 id="modal-title">Paused</h2>
        <p id="q-hint">${history.length} ${history.length===1?'guess':'guesses'} so far</p></div>
      <footer>${button('q-end','End round')}${button('q-resume','Resume','primary')}</footer></section>`);
    $('q-end').onclick=finish;$('q-resume').onclick=()=>resume();
  }
  function finish(){
    stop();stage='results';
    A.openModal(`${A.modalHeader('Round complete')}<div class="modal-body queue"><div class="queue-score" role="status"></div>
      <p>${history.length?'Tap a guess to correct the score.':'No guesses yet.'}</p>
      ${history.map((card,i)=>`<button class="q-row" data-index="${i}"><span>${e(card.name)}<small>${e(card.hint||'')}</small></span><b></b></button>`).join('')}
      </div><div class="modal-actions">${button('q-setup','Game settings')}${button('q-again','Play again','primary')}</div>`);
    function score(){
      const n=history.filter(c=>c.correct).length;
      document.querySelector('.queue-score').textContent=n+' correct · '+(history.length-n)+' passed';
    }
    document.querySelectorAll('.q-row').forEach(b=>{
      const card=history[b.dataset.index];
      function mark(){b.setAttribute('aria-pressed',card.correct);b.lastElementChild.textContent=card.correct?'✓ Correct':'Pass';}
      b.onclick=()=>{card.correct=!card.correct;mark();score();};
      mark();
    });
    $('q-setup').onclick=setup;$('q-again').onclick=start;score();
  }
  addEventListener('resize',fit);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  modal.addEventListener('close',()=>{if(!modal.open){stop();stage=null;sets=deck=history=null;}});
  modal.addEventListener('cancel',event=>{if($('q-pause')){event.preventDefault();pause();}});
  document.addEventListener('tracklist:catalog',()=>{if(stage==='setup'&&$('q-play')&&!sets.rides.length)setup();});
  window.TracklistGames={open(returnTo){back=returnTo;setup();}};
})();
