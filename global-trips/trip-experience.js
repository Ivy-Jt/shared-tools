/* 20261213-r1: UI over the original same-origin DOM. No API, copied business state or private image access. */
(()=>{
  'use strict';
  const body=document.body,shell=document.querySelector('body>.shell'),journal=document.getElementById('tripJournal');
  if(!shell||!journal||document.getElementById('tripExperience'))return;
  let film,filmHost,root,days=[],dayIndex=0,photoIndex=0,initialized=false,mode='memory',panel='memories',liveAll=false;
  let cinema, cinemaTarget='film';
  const cinemaModule=import('./travel-cinema.mjs?v=20261213-c1').catch(error=>{
    console.warn('Using the classic reader.',error);
    return null;
  });
  const planner=document.getElementById('planner'),cloudBar=document.getElementById('cloudBar');
  const cloudHome=document.createComment('original cloud status location'),plannerHome=document.createComment('original planner location');
  const preferencesKey='jtqx-trip-experience-ui-v1';
  let palette='lagoon',material='glass';
  try{const p=JSON.parse(localStorage.getItem(preferencesKey)||'null');if(p?.palette==='coral')palette='coral';if(p?.material==='matte')material='matte';}catch{}
  const q=s=>root?.querySelector(s),source=s=>document.querySelector(s);
  const labels=['上岛','海上日出','追到海豚','水下世界','抵达曼谷','大皇宫','城市漫步','回家'];
  function scrollToNode(node){if(node)requestAnimationFrame(()=>node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}));}
  function originalMode(next){source(`.mode-btn[data-mode="${next}"]`)?.click();}
  function originalPanel(next){source(`.plan-tab[data-panel="${next}"]`)?.click();}
  function saveAppearance(){try{localStorage.setItem(preferencesKey,JSON.stringify({palette,material}));}catch{}}
  function pickDefaultPhoto(){const wanted=days[dayIndex]?.date==='2026-10-02'?'photo_020.jpg':days[dayIndex]?.date==='2026-10-03'?'photo_029.jpg':'';photoIndex=Math.max(0,days[dayIndex]?.photos.findIndex(img=>wanted&&img.getAttribute('src')?.endsWith(wanted))??0);}
  // Keep shareable dates and panels in the URL. Scrubbing replaces the photo
  // in the current entry instead of filling browser history with every frame.
  function route(id, replace=false) {
    if (location.hash === '#'+id) return;
    try { history[replace?'replaceState':'pushState'](null,'','#'+id); }
    catch { /* Rapid scrubbing may hit a browser history rate limit. */ }
  }
  function readingPrefix(){return cinemaTarget===null?'classic-':'day-';}
  function rememberPhoto(){
    if (panel==='memories' && mode==='memory') route(readingPrefix()+days[dayIndex].date+'-'+(photoIndex+1),true);
  }
  function setDay(index, photo){
    if(!days[index])return;
    dayIndex=index;
    if (days[index].photos[photo]) photoIndex=photo;
    else pickDefaultPhoto();
  }
  const routes={
    tripExperience:['memory','memories'], 'panel-memories':['memory','memories'],
    'panel-packing':['plan','packing'], 'panel-todos':['plan','todos'],
    'panel-budget':['memory','budget'], tripLedger:['memory','budget'], 'journal-budget':['memory','budget'],
    'panel-hotels':['plan','hotels'], 'panel-itinerary':['live','itinerary'],
    timelineSection:['plan','timeline'], preparation:['plan','preparation'],
    photoAlbum:['memory','album'], original:['original','memories'], tripJournal:['memory','journal']
  };
  function setView(next, nextPanel) {
    mode=next; panel=nextPanel;
    originalMode(mode==='original'?'memory':mode);
    if(!['timeline','preparation'].includes(panel)) originalPanel(['album','journal'].includes(panel)?'memories':panel);
    render();
  }
  function openLogin(){
    const details=document.getElementById('cloudLoginPanel');
    if(details&&!details.hidden)details.open=true;
    if(cloudBar && mode!=='original'){
      if(cloudBar.parentNode===root && details.hidden && !['error','conflict'].includes(cloudBar.dataset.status)){
        cloudHome.after(cloudBar);return;
      }
      root.querySelector('.tx-topbar').after(cloudBar);
    }
    scrollToNode(cloudBar);
  }
  function navigate(id,{fromHistory=false, stay=false}={}){
    cinemaTarget='film';
    const date=/^(day|live|story|classic)-(\d{4}-\d{2}-\d{2})(?:-(\d+))?$/.exec(id);
    if (/^trip(?:Colors|Photos)(?:-[a-z0-9]+)?$/.test(id)) {
      cinemaTarget=id;
      setView('memory','memories');
    } else if (date) {
      const i=days.findIndex(d=>d.date===date[2]);
      if(i<0){setView('memory','memories');return;}
      setDay(i,Number(date[3])-1);
      liveAll=false;
      if(date[1]==='story')cinemaTarget='story';
      if(date[1]==='classic')cinemaTarget=null;
      if(date[1]!=='live') setView('memory','memories');
      else setView('live','itinerary');
    } else if (Object.hasOwn(routes,id)) {
      if(id==='panel-itinerary')liveAll=false;
      if(id==='panel-memories')cinemaTarget=null;
      if(id==='tripExperience')setDay(Math.max(0,days.findIndex(d=>d.date==='2026-10-02')));
      setView(...routes[id]);
    } else if (['cloudBar','cloudLoginPanel','cloudLoginForm'].includes(id)) {
      if (panel==='memories') {cinemaTarget=null;setView('memory','album');}
      openLogin();return;
    } else {
      const target=document.getElementById(id);
      if(!target || root.contains(target)){setView('memory','memories');return;}
      setView('original','memories');
    }
    if(!fromHistory) route(id);
    if(!stay) {
      const target = mode==='original' && id!=='original' ? document.getElementById(id) : root;
      if(target===root)window.scrollTo({top:0,behavior:'instant'});
      else scrollToNode(target);
    }
  }
  function applyHash(){
    if(!initialized)return;
    let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
    navigate(id||'tripExperience',{fromHistory:true});
  }
  function render(){
    if(!root||!days.length)return;
    body.dataset.tripExperienceMode=mode;body.dataset.tripExperiencePanel=panel;body.dataset.tripExperiencePalette=palette;body.dataset.tripExperienceMaterial=material;body.dataset.tripExperienceLiveAll=String(liveAll);
    const reading=mode==='memory'&&panel==='memories',day=days[dayIndex],image=day.photos[photoIndex];
    cinema?.show(reading ? cinemaTarget : null,dayIndex,photoIndex);
    if(planner){
      if(reading){if(planner.parentNode!==root)root.insertBefore(planner,q('.tx-day-nav'));}
      else if(planner.previousSibling!==plannerHome)plannerHome.after(planner);
    }
    const urgent=['error','conflict'].includes(cloudBar?.dataset.status);
    if(cloudBar){
      if(mode!=='original' && (urgent || cloudBar.querySelector('details[open]:not([hidden])'))){
        if(cloudBar.parentNode!==root)q('.tx-topbar').after(cloudBar);
      }else if(cloudHome.parentNode && cloudBar.previousSibling!==cloudHome) cloudHome.after(cloudBar);
      const connected=!document.getElementById('cloudActions').hidden;
      q('[data-experience-action="login"]').textContent=urgent?'查看同步':connected?'同步状态':['packing','todos'].includes(panel)?'登录后编辑':'登录';
    }
    q('.tx-stage').hidden=!reading;q('.tx-readingbar').hidden=!reading;if(filmHost)filmHost.hidden=!reading;
    q('.tx-reading-nav').hidden=!reading;
    q('.tx-journal-nav').hidden=panel!=='journal';
    q('.tx-resources').hidden=!['preparation','timeline','hotels','itinerary'].includes(panel);
    q('.tx-context').hidden=panel!=='itinerary';
    q('.tx-day-nav').hidden=!reading;
    q('[data-prev-day]').disabled=dayIndex===0;
    q('[data-next-day]').disabled=dayIndex===days.length-1;
    q('[data-prev-day]').textContent=dayIndex ? '← '+labels[dayIndex-1] : '第一天';
    q('[data-next-day]').textContent=days[dayIndex+1] ? labels[dayIndex+1]+' →' : '最后一天';
    q('.tx-current-day').textContent=day.date.slice(5).replace('-','.');
    q('[data-experience-material]').textContent=material==='glass'?'毛玻璃':'哑光';q('[data-experience-material]').setAttribute('aria-pressed',String(material==='glass'));
    root.querySelectorAll('[data-experience-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.experiencePalette===palette)));
    for(const b of root.querySelectorAll('.tx-modes [data-route],.tx-resources [data-route]')){
      const target=routes[b.dataset.route]?.[1];
      const active=panel===target || (panel==='journal' && b.dataset.route==='tripExperience') || (b.dataset.route==='panel-itinerary' && ['preparation','timeline','hotels'].includes(panel) && b.closest('.tx-modes'));
      b.setAttribute('aria-pressed',String(Boolean(active)));
    }
    root.querySelectorAll('[data-experience-day]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.experienceDay)===dayIndex)));
    days.forEach((d,i)=>d.node.classList.toggle('tx-day-inactive',i!==dayIndex));
    document.querySelectorAll('#dayList>.day').forEach((d,i)=>d.classList.toggle('tx-itinerary-inactive',i!==dayIndex));
    q('#tripExperienceDate').value=String(dayIndex);
    q('[data-experience-action="live-all"]').textContent=liveAll?'只看选中日期':'查看全部行程';
    if(image && reading && !(cinema && cinemaTarget)){
      // Public gallery selector excludes all dynamically inserted .day-photos/private album nodes.
      const url=image.currentSrc||image.src;
      if(q('.tx-photo').src!==url)q('.tx-photo').src=url;
      q('.tx-photo').alt=image.alt;q('.tx-photo').dataset.letterbox=String(image.getAttribute('src')?.endsWith('photo_029.jpg'));
      if(!film)q('.tx-image-button').setAttribute('aria-label','查看原图：'+image.alt);
      q('.tx-credit').textContent=image.closest('figure')?.querySelector('figcaption')?.textContent||image.alt;
      q('.tx-photo-heading').textContent=day.title;
      q('.tx-photo-place').textContent=dayIndex<4?'OZEN · 马尔代夫':dayIndex===4?'马累 → 曼谷':dayIndex<7?'BANGKOK · 曼谷':'BANGKOK → WUHAN';
      q('.tx-photo-date').textContent=day.date.replaceAll('-','.')+' · '+(labels[dayIndex]||'旅行回忆');
      q('.tx-reading-info').textContent=day.date.slice(5).replace('-','.')+' · '+(labels[dayIndex]||day.title);
      q('.tx-count').textContent=`${photoIndex+1} / ${day.photos.length}`;
      film?.update({key:day.date,index:photoIndex,frames:day.photos.map(img=>({src:img.currentSrc||img.src,alt:img.alt,fit:'cover',position:img.getAttribute('src')?.endsWith('photo_029.jpg')?'center':'50% 20%',scale:img.getAttribute('src')?.endsWith('photo_029.jpg')?1.25:1,caption:img.closest('figure')?.querySelector('figcaption')?.textContent||img.alt}))});
    }
  }
  function rebuildDays(){
    const previousDate=days[dayIndex]?.date;
    days=[...journal.querySelectorAll('[data-journal-date]')].map(node=>({node,date:node.dataset.journalDate,title:node.querySelector('.day-card>h3')?.textContent||node.dataset.journalDate,photos:[...node.querySelectorAll('.day-card>.day-gallery>figure>img')]})).filter(d=>d.photos.length);
    if(!days.length)return;
    const selected=days.findIndex(d=>d.date===(previousDate||'2026-10-02'));dayIndex=selected<0?0:selected;pickDefaultPhoto();
    const dates=q('.tx-dates'),select=q('#tripExperienceDate');dates.replaceChildren();select.replaceChildren();
    days.forEach((d,i)=>{const b=document.createElement('button');b.type='button';b.dataset.experienceDay=String(i);b.setAttribute('aria-label',d.date+' '+d.title);const date=document.createElement('b'),label=document.createElement('span');date.textContent=d.date.slice(5).replace('-','.');label.textContent=labels[i]||'回忆';b.append(date,label);dates.append(b);const option=document.createElement('option');option.value=String(i);option.textContent=d.date.slice(5).replace('-','.')+' · '+d.title;select.append(option);});
    const contents=q('.tx-journal-nav select');
    contents.replaceChildren(new Option('八天游记',''), ...Array.from(select.options, option=>option.cloneNode(true)));
    render();
  }
  // While the story is loading or being retried the original tabs are usable.
  // Honour the latest tab the traveller picked when the photo view becomes ready.
  function rememberFallbackTab(event) {
    if (!event.isTrusted) return;
    const tab=event.target.closest('.plan-tab,.mobile-nav [data-panel],[data-jump-panel]');
    if (!tab) return;
    const choice=tab.dataset.panel||tab.dataset.jumpPanel;
    route(choice==='memories'?'tripExperience':'panel-'+choice,true);
  }
  function init(){
    if(initialized||document.documentElement.dataset.ready!=='true')return;
    if(!journal.querySelector('[data-journal-date]')){
      // Keep direct links usable with the original controls while the journal loads.
      const match=/^#panel-(budget|packing|todos|itinerary|hotels)$/.exec(location.hash);
      if(match)originalPanel(match[1]);
      else if(['#tripJournal','#tripExperience','#photoAlbum'].includes(location.hash))originalPanel('memories');
      document.addEventListener('click',rememberFallbackTab);
      return;
    }
    document.removeEventListener('click',rememberFallbackTab);
    initialized=true;mode=source('.mode-btn.active')?.dataset.mode||'memory';panel=mode==='memory'?'memories':mode==='live'?'itinerary':'packing';
    root=document.createElement('section');root.id='tripExperience';root.dataset.version='20261213-r1';root.setAttribute('aria-label','Global Trips 旅行阅读界面');
    root.innerHTML=`
      <header class="tx-topbar">
        <a class="tx-brand">← Global Trips</a>
        <div class="tx-tools">
          <button type="button" class="tx-quiet" data-experience-action="login">登录</button>
          <button type="button" class="tx-quiet tx-original-back" data-route="tripExperience">返回回看 →</button>
          <details class="tx-preferences"><summary>更多</summary>
            <div class="tx-popover">
              <button data-route="original">完整原版</button>
              <button data-experience-action="print">打印 / 存 PDF</button>
              <div class="tx-palettes" aria-label="配色与材质">
                <button class="tx-palette" data-experience-palette="lagoon" aria-label="潟湖与沙白"></button>
                <button class="tx-palette" data-experience-palette="coral" aria-label="深海与珊瑚"></button>
                <button class="tx-material" data-experience-material>毛玻璃</button>
              </div>
            </div>
          </details>
        </div>
      </header>
      <div class="tx-heading">
        <div>
          <p class="tx-eyebrow">TRIP 001　/　中秋国庆蜜月旅行</p>
          <h1>Maldives × Bangkok</h1>
          <p class="tx-meta">2026.09.30 — 10.07　·　8 天　·　JT &amp; QX</p>
        </div>
        <nav class="tx-modes" aria-label="旅程导航">
          <button data-route="tripExperience">回忆</button>
          <button data-route="panel-itinerary">行程</button>
          <button data-route="panel-packing">打包</button>
          <button data-route="panel-todos">待办</button>
          <button data-route="panel-budget">账本</button>
          <button data-route="photoAlbum">相册</button>
        </nav>
      </div>
      <nav class="tx-resources" aria-label="旅行资料">
        <button data-route="panel-itinerary">每日行程</button>
        <button data-route="timelineSection">路线</button>
        <button data-route="panel-hotels">酒店</button>
        <button data-route="preparation">行前资料</button>
      </nav>
      <section class="tx-context" hidden>
        <div class="tx-live-picker">
          <select id="tripExperienceDate" aria-label="旅行日期"></select>
          <button type="button" class="tx-quiet" data-experience-action="live-all">查看全部行程</button>
        </div>
      </section>
      <nav class="tx-journal-nav" aria-label="游记目录">
        <button data-route="tripExperience">← 回到胶片</button>
        <select aria-label="跳到某一天"><option value="">八天游记</option></select>
      </nav>
      <nav class="tx-reading-nav" aria-label="回忆阅读与照片">
        <button data-experience-action="day-text">当天日记</button>
        <button data-experience-action="day-photos">当天照片</button>
        <button data-route="tripJournal">完整游记 ↗</button>
      </nav>
      <section class="tx-stage">
        <button class="tx-image-button" data-experience-action="photo" aria-label="查看原图"><img class="tx-photo" alt=""></button>
        <div class="tx-shade" aria-hidden="true"></div><p class="tx-credit"></p>
        <div class="tx-photo-title"><p class="tx-eyebrow tx-photo-place"></p><h2 class="tx-photo-heading"></h2><p class="tx-photo-date"></p></div>
        <nav class="tx-dates" aria-label="按日期回看旅行"></nav>
      </section>
      <div class="tx-readingbar">
        <strong class="tx-reading-info"></strong>
        <div class="tx-photo-controls">
          <button class="tx-step" data-experience-step="-1" aria-label="上一张公开照片">←</button>
          <span class="tx-count" aria-live="polite"></span>
          <button class="tx-step" data-experience-step="1" aria-label="下一张公开照片">→</button>
        </div>
      </div>
      <nav class="tx-day-nav" aria-label="翻阅游记">
        <button data-prev-day></button><button class="tx-current-day" aria-label="回到当天胶片"></button><button data-next-day></button>
      </nav>`;
    if(planner)planner.before(plannerHome);
    if(cloudBar)cloudBar.before(cloudHome);
    shell.prepend(root);
    if(window.TravelFilm){
      filmHost=document.createElement('div');q('.tx-stage').after(filmHost);
      film=window.TravelFilm.mount({viewport:q('.tx-image-button'),host:filmHost,onSelect:index=>{photoIndex=index;render();rememberPhoto();}});
    }
    q('.tx-brand').href=source('.back-link')?.href||new URL('../../',location.href).href;
    const menu=q('.tx-preferences');
    document.addEventListener('click',event=>{if(!menu.contains(event.target))menu.open=false;});
    menu.addEventListener('keydown',event=>{if(event.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});
    journal.addEventListener('journal-photo',event=>{
      const i=days[dayIndex].photos.indexOf(event.detail);
      if(i>=0 && mode==='memory' && panel==='memories'){photoIndex=i;render();rememberPhoto();}
    });
    root.addEventListener('click',event=>{
      const b=event.target.closest('button');if(!b||!root.contains(b))return;
      if(b.dataset.experiencePalette){palette=b.dataset.experiencePalette;saveAppearance();render();return;}
      if(b.hasAttribute('data-experience-material')){material=material==='glass'?'matte':'glass';saveAppearance();render();return;}
      if(b.dataset.route){
        menu.open=false;
        const id=b.dataset.route;
        navigate(id==='tripExperience' ? 'day-'+days[dayIndex].date+'-'+(photoIndex+1) : id);
        return;
      }
      if(b.dataset.experienceDay!==undefined){
        const i=Number(b.dataset.experienceDay);
        if(i!==dayIndex)navigate(readingPrefix()+days[i].date,{stay:true});
        return;
      }
      if(b.matches('[data-prev-day],[data-next-day]')){
        const day=days[dayIndex+(b.hasAttribute('data-next-day')?1:-1)];
        if(day)navigate(readingPrefix()+day.date);
        return;
      }
      if(b.matches('.tx-current-day')){scrollToNode(q('.tx-stage'));return;}
      if(b.dataset.experienceStep){
        const n=days[dayIndex].photos.length;
        photoIndex=(photoIndex+Number(b.dataset.experienceStep)+n)%n;
        render();rememberPhoto();return;
      }
      switch(b.dataset.experienceAction){
        case 'photo':days[dayIndex]?.photos[photoIndex]?.click();break;
        case 'day-text':scrollToNode(days[dayIndex]?.node);break;
        case 'day-photos':scrollToNode(days[dayIndex]?.node.querySelector('.day-gallery'));break;
        case 'login':openLogin();break;
        case 'print':menu.open=false;window.print();break;
        case 'live-all':liveAll=!liveAll;render();break;
      }
    });
    q('.tx-journal-nav select').addEventListener('change',event=>{
      const value=event.target.value;
      if(value==='')return;
      scrollToNode(days[Number(value)].node);
      event.target.value='';
    });
    q('#tripExperienceDate').addEventListener('change',event=>navigate('live-'+days[Number(event.target.value)].date,{stay:true}));
    if(cloudBar)new MutationObserver(render).observe(cloudBar,{attributes:true,attributeFilter:['data-status']});
    rebuildDays();
    if(!location.hash) route(mode==='memory'?'tripExperience':mode==='live'?'panel-itinerary':'panel-packing',true);
    applyHash();
    // Keep all original routes and controls usable while loading, and on failure.
    cinemaModule.then(async module=>{
      if(!module)return;
      cinema=await module.mountCinema({
        journal,entries:days,labels,
        onPosition(i,j,view){
          if(i===dayIndex && j===photoIndex)return;
          setDay(i,j);
          route((view==='story'?'story-':'day-')+days[i].date+'-'+(j+1),true);
        },
        navigate(id){
          if(id==='login'){navigate('photoAlbum');openLogin();}
          else navigate(id);
        }
      });
      render();
    }).catch(error=>{
      document.getElementById('tripCinema')?.remove();
      cinema=null;
      console.warn('Using the classic reader.',error);
    });
  }
  document.addEventListener('trip-journal-ready',()=>{if(initialized){rebuildDays();applyHash();}else init();});
  const readyObserver=new MutationObserver(()=>{init();if(initialized)readyObserver.disconnect();});readyObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-ready']});

  window.addEventListener('hashchange',applyHash);init();
})();
