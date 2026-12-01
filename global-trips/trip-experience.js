/* 20261201-r1: UI over the original same-origin DOM. No API, copied business state or private image access. */
(()=>{
  'use strict';
  const body=document.body,shell=document.querySelector('body>.shell'),journal=document.getElementById('tripJournal');
  if(!shell||!journal||document.getElementById('tripExperience'))return;
  let film,filmHost,root,days=[],dayIndex=0,photoIndex=0,bridging=false,initialized=false,mode='memory',panel='memories',liveAll=false;
  const planner=document.getElementById('planner'),cloudBar=document.getElementById('cloudBar');
  const plannerHome=document.createComment('trip-experience original planner location'),cloudHome=document.createComment('trip-experience original cloud status location');
  const preferencesKey='jtqx-trip-experience-ui-v1';
  let palette='lagoon',material='glass';
  try{const p=JSON.parse(localStorage.getItem(preferencesKey)||'null');if(p?.palette==='coral')palette='coral';if(p?.material==='matte')material='matte';}catch{}
  const q=s=>root?.querySelector(s),source=s=>document.querySelector(s);
  const labels=['上岛','海上日出','追到海豚','水下世界','抵达曼谷','大皇宫','城市漫步','回家'];
  function scrollToNode(node){if(node)requestAnimationFrame(()=>node.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}));}
  function originalMode(next){bridging=true;source(`.mode-btn[data-mode="${next}"]`)?.click();bridging=false;}
  function originalPanel(next){bridging=true;source(`.plan-tab[data-panel="${next}"]`)?.click();bridging=false;}
  function saveAppearance(){try{localStorage.setItem(preferencesKey,JSON.stringify({palette,material}));}catch{}}
  function pickDefaultPhoto(){const wanted=days[dayIndex]?.date==='2026-10-02'?'photo_020.jpg':days[dayIndex]?.date==='2026-10-03'?'photo_029.jpg':'';photoIndex=Math.max(0,days[dayIndex]?.photos.findIndex(img=>wanted&&img.getAttribute('src')?.endsWith(wanted))??0);}
  function setDay(index){if(!days[index])return;dayIndex=index;pickDefaultPhoto();render();}
  function setView(next,nextPanel){
    mode=next;
    if(next==='original'){originalMode('memory');originalPanel('memories');panel='memories';}
    else{originalMode(next);panel=nextPanel||(next==='memory'?'memories':next==='live'?'itinerary':'packing');if(panel!=='timeline')originalPanel(panel==='album'?'memories':panel);}
    render();
  }
  function openPanel(next,shouldScroll=false){
    if(mode==='original')mode='memory';panel=next;originalMode(mode);
    if(next!=='timeline')originalPanel(next==='album'?'memories':next);render();
    if(shouldScroll)scrollToNode(document.getElementById(next==='timeline'?'timelineSection':next==='album'?'photoAlbum':'planner'));
  }
  function openLogin(){const details=document.getElementById('cloudLoginPanel');if(details&&!details.hidden)details.open=true;scrollToNode(document.getElementById('cloudBar'));}
  function applyHash(){
    if(!initialized||!location.hash)return;
    let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}
    if(id==='tripExperience'){const index=days.findIndex(d=>d.date==='2026-10-02');if(index>=0){dayIndex=index;pickDefaultPhoto();}setView('memory','memories');scrollToNode(root);return;}
    if(id==='photoAlbum'){setView('memory','album');scrollToNode(document.getElementById(id));return;}
    if(['cloudBar','cloudLoginPanel','cloudLoginForm'].includes(id)){openLogin();return;}
    if(['tripLedger','panel-budget','journal-budget'].includes(id)){setView('memory','budget');scrollToNode(document.getElementById(id));return;}
    const match=/^panel-(itinerary|hotels|packing|todos)$/.exec(id);
    if(match){setView(match[1]==='packing'||match[1]==='todos'?'plan':'memory',match[1]);scrollToNode(document.getElementById(id));return;}
    const target=document.getElementById(id);
    if(target&&target!==root&&!root.contains(target)){
      mode='original';panel='memories';originalMode(id==='preparation'?'plan':'memory');originalPanel('memories');render();scrollToNode(target);
    }
  }
  function render(){
    if(!root||!days.length)return;
    body.dataset.tripExperienceMode=mode;body.dataset.tripExperiencePanel=panel;body.dataset.tripExperiencePalette=palette;body.dataset.tripExperienceMaterial=material;body.dataset.tripExperienceLiveAll=String(liveAll);
    const reading=mode==='memory'&&panel==='memories',day=days[dayIndex],image=day.photos[photoIndex];
    if(planner){if(reading){if(planner.parentNode!==root)root.insertBefore(planner,q('.tx-resources'));}else if(plannerHome.parentNode&&planner.previousSibling!==plannerHome)plannerHome.after(planner);}
    if(cloudBar){const urgent=['error','conflict'].includes(cloudBar.dataset.status);if(reading&&urgent){if(cloudBar.parentNode!==root)root.insertBefore(cloudBar,q('.tx-reading-nav'));}else if(cloudHome.parentNode&&cloudBar.previousSibling!==cloudHome)cloudHome.after(cloudBar);}
    q('.tx-stage').hidden=!reading;q('.tx-readingbar').hidden=!reading;if(filmHost)filmHost.hidden=!reading;
    q('.tx-reading-nav').hidden=mode==='original'||mode==='plan'||mode==='live';
    q('.tx-context').hidden=reading||mode==='original';
    if(!reading&&mode!=='original'){
      const album=panel==='album',live=mode==='live'&&panel==='itinerary';
      q('.tx-context-eyebrow').textContent=album?'OUR PHOTOS':mode==='plan'?'PLAN · 行前资料':live?'LIVE · 按旅行日期查询':'TRIP 001 · 旅行资料';
      q('.tx-context-title').textContent=album?'我们上传的照片':live?'这一天，去哪里。':mode==='plan'?'出发前的准备，完整留在这里。':({budget:'预算与旅行账本',hotels:'酒店与预订',timeline:'路线与时间线',itinerary:'八天的实际行程',packing:'打包清单',todos:'两个人的待办'})[panel]||'旅行资料';
      q('.tx-context-note').textContent=album?'按日期查看和补充我们的照片。登录与保存继续使用原来的旅行账户。':live?'本次旅行已完成。保留当时的安排，查日期、时间和入住地点。':mode==='plan'?'酒店、打包、待办与入境资料保留原有内容和编辑方式。':'原有内容、记录与保存方式保留。';
      q('.tx-live-picker').hidden=!live;
    }
    q('[data-experience-material]').textContent=material==='glass'?'毛玻璃':'哑光';q('[data-experience-material]').setAttribute('aria-pressed',String(material==='glass'));
    root.querySelectorAll('[data-experience-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.experiencePalette===palette)));
    root.querySelectorAll('[data-experience-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.experienceMode===mode)));
    root.querySelectorAll('[data-experience-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.experiencePanel===panel)));
    root.querySelectorAll('[data-experience-day]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.experienceDay)===dayIndex)));
    root.querySelectorAll('[data-experience-action="album"]').forEach(b=>b.setAttribute('aria-pressed',String(panel==='album')));
    days.forEach((d,i)=>d.node.classList.toggle('tx-day-inactive',i!==dayIndex));
    document.querySelectorAll('#dayList>.day').forEach((d,i)=>d.classList.toggle('tx-itinerary-inactive',i!==dayIndex));
    q('#tripExperienceDate').value=String(dayIndex);
    q('[data-experience-action="live-all"]').textContent=liveAll?'只看选中日期':'查看全部行程';
    if(image){
      // Public gallery selector excludes all dynamically inserted .day-photos/private album nodes.
      const url=image.currentSrc||image.src;
      if(q('.tx-photo').src!==url)q('.tx-photo').src=url;
      q('.tx-photo').alt=image.alt;q('.tx-photo').dataset.letterbox=String(image.getAttribute('src')?.endsWith('photo_029.jpg'));
      q('.tx-image-button').setAttribute('aria-label','查看原图：'+image.alt);
      q('.tx-credit').textContent=image.closest('figure')?.querySelector('figcaption')?.textContent||image.alt;
      q('.tx-photo-heading').textContent=day.title;
      q('.tx-photo-place').textContent=dayIndex<4?'OZEN · 马尔代夫':dayIndex<7?'BANGKOK · 曼谷':'BANGKOK → WUHAN';
      q('.tx-photo-date').textContent=day.date.replaceAll('-','.')+' · '+(labels[dayIndex]||'旅行回忆');
      q('.tx-reading-info').textContent=`${day.date.slice(5).replace('-','.')} · 当天完整 ${day.paragraphs} 段文字 / ${day.photos.length} 张公开照片`;
      q('.tx-count').textContent=`${photoIndex+1} / ${day.photos.length}`;
      film?.update({key:day.date,index:photoIndex,frames:day.photos.map(img=>({src:img.currentSrc||img.src,alt:img.alt,fit:'cover',position:img.getAttribute('src')?.endsWith('photo_029.jpg')?'center':'50% 20%',scale:img.getAttribute('src')?.endsWith('photo_029.jpg')?1.25:1,caption:img.closest('figure')?.querySelector('figcaption')?.textContent||img.alt}))});
    }
  }
  function rebuildDays(){
    const previousDate=days[dayIndex]?.date;
    days=[...journal.querySelectorAll('[data-journal-date]')].map(node=>({node,date:node.dataset.journalDate,title:node.querySelector('.day-card>h3')?.textContent||node.dataset.journalDate,photos:[...node.querySelectorAll('.day-card>.day-gallery>figure>img')],paragraphs:node.querySelectorAll('.day-card>.memory-paragraph').length})).filter(d=>d.photos.length);
    if(!days.length)return;
    const selected=days.findIndex(d=>d.date===(previousDate||'2026-10-02'));dayIndex=selected<0?0:selected;pickDefaultPhoto();
    if(!root)return;
    const dates=q('.tx-dates'),select=q('#tripExperienceDate');dates.replaceChildren();select.replaceChildren();
    days.forEach((d,i)=>{const b=document.createElement('button');b.type='button';b.dataset.experienceDay=String(i);b.setAttribute('aria-label',d.date+' '+d.title);const date=document.createElement('b'),label=document.createElement('span');date.textContent=d.date.slice(5).replace('-','.');label.textContent=labels[i]||'回忆';b.append(date,label);dates.append(b);const option=document.createElement('option');option.value=String(i);option.textContent=d.date.slice(5).replace('-','.')+' · '+d.title;select.append(option);});render();
  }
  function init(){
    if(initialized||document.documentElement.dataset.ready!=='true')return;
    rebuildDays();if(!days.length)return;
    initialized=true;mode=source('.mode-btn.active')?.dataset.mode||'memory';panel=mode==='memory'?'memories':mode==='live'?'itinerary':'packing';
    root=document.createElement('section');root.id='tripExperience';root.dataset.version='20261201-r1';root.setAttribute('aria-label','Global Trips 旅行阅读界面');
    root.innerHTML='<header class="tx-topbar"><a class="tx-brand">Global Trips<span> ·</span></a><div class="tx-tools"><button type="button" class="tx-quiet" data-experience-action="original">完整原版</button><button type="button" class="tx-quiet" data-experience-action="login">登录 / 保存状态</button><button type="button" class="tx-quiet tx-original-back" data-experience-mode="memory">返回回看 →</button><div class="tx-palettes" aria-label="配色与材质"><button type="button" class="tx-palette" data-experience-palette="lagoon" aria-label="潟湖与沙白" aria-pressed="true"></button><button type="button" class="tx-palette" data-experience-palette="coral" aria-label="深海与珊瑚" aria-pressed="false"></button><button type="button" class="tx-material" data-experience-material aria-pressed="true">毛玻璃</button></div></div></header><div class="tx-crumbs"><a class="tx-all-trips">所有旅程</a><span>／</span><span>TRIP 001 · 已完成</span></div><div class="tx-heading"><div><p class="tx-eyebrow">中秋国庆蜜月旅行</p><h1>Maldives × Bangkok</h1><p class="tx-meta">2026.09.30 — 10.07 · 8 天 · JT &amp; QX</p></div><nav class="tx-modes" aria-label="旅行阶段"><button type="button" data-experience-mode="plan">Plan <span>行前资料</span></button><button type="button" data-experience-mode="live">Live <span>行程中查询</span></button><button type="button" data-experience-mode="memory">Memory <span>回来回看</span></button></nav></div><section class="tx-stage"><button type="button" class="tx-image-button" data-experience-action="photo" aria-label="查看原图"><img class="tx-photo" alt=""></button><div class="tx-shade" aria-hidden="true"></div><p class="tx-credit"></p><div class="tx-photo-title"><p class="tx-eyebrow tx-photo-place"></p><h2 class="tx-photo-heading"></h2><p class="tx-photo-date"></p></div><nav class="tx-dates" aria-label="按日期回看旅行"></nav></section><div class="tx-readingbar"><strong class="tx-reading-info"></strong><div class="tx-photo-controls"><button type="button" class="tx-step" data-experience-step="-1" aria-label="上一张公开照片">←</button><span class="tx-count" aria-live="polite"></span><button type="button" class="tx-step" data-experience-step="1" aria-label="下一张公开照片">→</button><button type="button" class="tx-quiet" data-experience-action="journal">完整游记 ↗</button></div></div><section class="tx-context" hidden><p class="tx-eyebrow tx-context-eyebrow"></p><h2 class="tx-context-title"></h2><p class="tx-context-note"></p><div class="tx-live-picker" hidden><label for="tripExperienceDate">旅行日期</label><select id="tripExperienceDate"></select><button type="button" class="tx-quiet" data-experience-action="live-all">查看全部行程</button></div></section><nav class="tx-resources" aria-label="旅行资料"><button type="button" data-experience-panel="memories">回忆</button><button type="button" data-experience-panel="timeline">路线与时间线</button><button type="button" data-experience-panel="itinerary">每日行程</button><button type="button" data-experience-panel="hotels">酒店与预订</button><button type="button" data-experience-panel="packing">打包清单</button><button type="button" data-experience-panel="budget" data-experience-action="budget">预算与账本</button><button type="button" data-experience-panel="todos">待办</button><button type="button" data-experience-action="album">我上传的照片 →</button></nav>';
    const readingNav=document.createElement('nav');readingNav.className='tx-reading-nav';readingNav.setAttribute('aria-label','回忆阅读与照片');readingNav.innerHTML='<button type="button" data-experience-action="day-text">当天日记</button><button type="button" data-experience-action="day-photos">当天照片</button><button type="button" data-experience-action="journal">完整游记</button><button type="button" data-experience-action="album">我上传的照片 →</button>';root.insertBefore(readingNav,q('.tx-stage'));
    if(planner)planner.before(plannerHome);if(cloudBar)cloudBar.before(cloudHome);
    shell.prepend(root);
    if(window.TravelFilm){
      filmHost=document.createElement('div');q('.tx-stage').after(filmHost);
      film=window.TravelFilm.mount({viewport:q('.tx-image-button'),host:filmHost,onSelect:index=>{photoIndex=index;render();}});
    }
    const portal=source('.back-link')?.href||new URL('../../',location.href).href;q('.tx-brand').href=portal;q('.tx-all-trips').href=portal;
    root.addEventListener('click',event=>{
      const b=event.target.closest('button');if(!b||!root.contains(b))return;
      if(b.dataset.experiencePalette){palette=b.dataset.experiencePalette;saveAppearance();render();return;}
      if(b.hasAttribute('data-experience-material')){material=material==='glass'?'matte':'glass';saveAppearance();render();return;}
      if(b.dataset.experienceDay!==undefined){setDay(Number(b.dataset.experienceDay));return;}
      if(b.dataset.experienceMode){setView(b.dataset.experienceMode);scrollToNode(root);return;}
      if(b.dataset.experiencePanel){if(b.dataset.experiencePanel==='memories')setView('memory','memories');else openPanel(b.dataset.experiencePanel);return;}
      if(b.dataset.experienceStep){const d=days[dayIndex];photoIndex=(photoIndex+Number(b.dataset.experienceStep)+d.photos.length)%d.photos.length;render();return;}
      switch(b.dataset.experienceAction){case 'photo':days[dayIndex]?.photos[photoIndex]?.click();break;case 'day-text':setView('memory','memories');scrollToNode(days[dayIndex]?.node);break;case 'day-photos':setView('memory','memories');scrollToNode(days[dayIndex]?.node.querySelector('.day-gallery'));break;case 'album':setView('memory','album');scrollToNode(document.getElementById('photoAlbum'));break;case 'login':openLogin();break;case 'original':setView('original');scrollToNode(root);break;case 'journal':setView('original');scrollToNode(journal);break;case 'live-all':liveAll=!liveAll;render();break;}
    });
    q('#tripExperienceDate').addEventListener('change',event=>setDay(Number(event.target.value)));
    document.addEventListener('click',event=>{
      if(bridging||!initialized)return;const b=event.target.closest('button');if(!b||root.contains(b))return;
      if(mode==='original')return;
      if(b.matches('.mode-btn[data-mode]')){mode=b.dataset.mode;panel=mode==='memory'?'memories':mode==='live'?'itinerary':'packing';originalPanel(panel);render();}
      else if(b.matches('.plan-tab[data-panel],.mobile-nav [data-panel],[data-jump-panel]')){panel=b.dataset.panel||b.dataset.jumpPanel;if(panel==='memories'){mode='memory';originalMode('memory');}render();}
      else if(b.matches('.mobile-nav [data-action="overview"]')){setView(mode);scrollToNode(root);}
    });
    if(cloudBar)new MutationObserver(render).observe(cloudBar,{attributes:true,attributeFilter:['data-status']});
    rebuildDays();originalPanel(panel);render();applyHash();
  }
  document.addEventListener('trip-journal-ready',()=>{if(initialized){rebuildDays();applyHash();}else init();});
  const readyObserver=new MutationObserver(()=>{init();if(initialized)readyObserver.disconnect();});readyObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-ready']});
  new MutationObserver(()=>{if(initialized)rebuildDays();else init();}).observe(journal,{childList:true});
  window.addEventListener('hashchange',applyHash);init();
})();
