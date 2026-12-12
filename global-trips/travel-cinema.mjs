import { groups, swatches } from './trips/2026-maldives-bangkok/photo-colors.mjs?v=20261213-c1';

// Public images come only from the journal, never the private .day-photos strips.
// Watch for missing/mismatched metadata before hiding the existing reader.
function publicFrame(image) {
  const path = image.getAttribute('src') || '';
  const filename = path.split('/').pop();
  if (path !== 'assets/photos/' + filename || !Object.hasOwn(swatches, filename)) {
    throw new Error('Missing public frame metadata');
  }
  return {
    ...swatches[filename], filename, src: image.src, alt: image.alt,
    caption: image.closest('figure')?.querySelector('figcaption')?.textContent || image.alt
  };
}

function readJournal(journal, entries, labels) {
  const places = ['马尔代夫','马尔代夫','马尔代夫','马尔代夫','马尔代夫 → 曼谷','曼谷','曼谷','曼谷 → 武汉'];
  const leads = [null, null, 'photo_020.jpg', 'photo_029.jpg', null, 'photo_039.jpg', 'photo_053.jpg', null];
  const days = entries.map(({node, date, title, photos}, i) => {
    const frames = photos.map(publicFrame);
    return {
      date, title, photos:frames, label:labels[i], place:places[i],
      hero:Math.max(0,frames.findIndex(f => f.filename === leads[i])),
      kicker:node.querySelector('.day-card > .day-kicker').textContent,
      paragraphs:[...node.querySelectorAll('.day-card > p.memory-paragraph')]
    };
  });
  const extras = [...journal.querySelectorAll('.chapters .chapter > img, .gallery > figure > img')]
    .map(image => ({...publicFrame(image), section:image.closest('.chapter')?'篇章封面':'照片精选'}));
  return { days, extras };
}

const template = `
<svg aria-hidden="true" class="defs" xmlns="http://www.w3.org/2000/svg">
<symbol id="globe" viewBox="0 0 36 36"><g transform="rotate(-28 18 18)"><circle cx="18" cy="18" r="14"/><ellipse cx="18" cy="18" rx="6.5" ry="14"/><path d="M4 18h28M6.5 10.5q11.5 5 23 0m-23 15q11.5-5 23 0"/><path d="M3 24C-12 13 49 11 33 23c-5 4-21 8-31 1" stroke-width="1.2" opacity=".85"/></g></symbol>
<symbol id="next" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></symbol>
<symbol id="prev" viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></symbol>
<symbol id="full" viewBox="0 0 24 24"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/></symbol>
<symbol id="map" viewBox="0 0 24 24"><path d="m2.5 5 6.3-2.4L15 5.3l6.5-2.4V19L15 21.4l-6.2-2.7-6.3 2.4zm6.3-2.4v16.1M15 5.4v16"/></symbol>
<symbol id="play" viewBox="0 0 24 24"><path fill="currentColor" d="M6 4.5q0-2 1.8-1l12 7.5q1.4 1 0 2l-12 7.5q-1.8 1-1.8-1z" stroke="none"/></symbol>
<symbol id="pause" viewBox="0 0 24 24"><path d="M8 5v14m8-14v14" stroke-width="4"/></symbol>
<symbol id="close" viewBox="0 0 24 24"><path d="M5 5l14 14M19 5 5 19"/></symbol>
<symbol id="go" viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7"/></symbol>
<symbol id="sun" viewBox="0 0 48 34"><path d="M2 24h44M12 24a12 12 0 0 1 24 0M24 2v5m-11-2 2 4m-10 3 4 3M2 19l4 1m29-15-2 4m10 3-4 3m7 4-4 1M8 29h12m6 0h14m-23 4h14"/></symbol>
</svg>
<header class="head">
<button id="brand" aria-label="Global Trips 首页"><svg><use href="#globe"/></svg>Global Trips</button>
<nav aria-label="浏览旅程">
<button data-view="film">放映室</button><button data-view="story">日记</button><button data-view="album">相册</button>
</nav>
<button id="routeBtn" aria-label="旅程总览" aria-haspopup="dialog"><svg><use href="#map"/></svg><span>旅程总览</span></button>
</header>
<main>
<section id="film" aria-label="旅行回忆放映室">
<div id="photoStage" role="group" aria-label="左右滑动切换照片">
<div class="backdrop"></div><img id="hero" alt="" draggable="false"><div class="shade"></div>
</div>
<section class="typography">
<div class="chapter"><svg><use href="#sun"/></svg><span id="dayNo"></span><i></i><span id="place"></span></div>
<h1 lang="en" id="country">Maldives</h1>
<h2 id="dayTitle"></h2>
<div class="actions"><button id="togglePlay" aria-pressed="false"><svg><use href="#play"/></svg><span>播放旅程</span></button><button id="zoom"><svg><use href="#full"/></svg>看全图</button></div>
</section>
<div class="desk">
<div class="player">
<div class="info"><span class="counter"></span><span id="caption" aria-live="polite"></span></div>
<div class="step"><button id="match"><i></i><span></span></button><button id="prevFrame" aria-label="上一张"><svg><use href="#prev"/></svg></button>
<button id="nextFrame" aria-label="下一张"><svg><use href="#next"/></svg></button></div>
</div>
<div class="reel" tabindex="0" role="slider" aria-label="手拨旅行胶片" aria-valuemin="1" aria-valuemax="1" id="reel"><div id="track"></div><div class="needle"></div></div>
<div class="byDay" aria-label="按日切换"></div>
</div>
</section>
<section id="story" hidden>
<div class="reading"><aside class="side"><div class="meta">JT &amp; QX　/　2026</div><h2>Maldives<br><i>&amp; Bangkok</i></h2><div id="toc" aria-label="选择日记日期"></div><a href="#tripJournal">八天完整游记 ↗</a></aside>
<article><div class="label"></div><h1></h1><div id="writing"></div>
<div class="nextStory"><button id="readPrevious">← 前一天</button><button id="readNext">后一天 →</button></div><a href="#tripJournal" class="whole">八天完整游记 ↗</a></article>
<aside class="dayRoll"><button id="storyPhoto" aria-label="放大日记照片"><img alt=""></button><div id="storyCaption"></div><div id="storyFrames"></div><button id="toFilm">在放映室看这一天 <svg><use href="#go"/></svg></button></aside>
</div></section>
<section id="album" hidden>
<div class="albumLead"><div><div class="meta">MALDIVES　/　BANGKOK</div><h1>旅途的颜色</h1></div><div class="pivot"><button data-group="tone">按颜色</button><button data-group="day">按日期</button></div></div>
<div class="filterRow"><div id="filters" aria-label="筛选相册"></div><div class="collection"><button data-destination="photoAlbum">私人相册与上传 ↗</button><output id="total"></output></div></div><div id="gallery"></div>
</section></main>
<dialog id="lightbox" aria-label="完整照片">
<button class="x" aria-label="关闭"><svg><use href="#close"/></svg></button>
<div id="large"><img alt="" draggable="false"></div><div class="viewerBar"><button id="lv" aria-label="上一张原图"><svg><use href="#prev"/></svg></button><div><span id="lightCaption"></span><small id="lightCounter"></small><button id="seeStory"></button></div><button id="rv" aria-label="下一张原图"><svg><use href="#next"/></svg></button></div>
</dialog>
<dialog id="route" aria-label="旅程总览">
<button class="x" aria-label="关闭"><svg><use href="#close"/></svg></button>
<div class="meta">2026.09.30 — 10.07　／　JT &amp; QX</div>
<h2>马尔代夫与曼谷</h2><p></p>
<div class="destinations" aria-label="旅行工具">
  <button data-destination="panel-itinerary">行程</button>
  <button data-destination="panel-packing">打包</button>
  <button data-destination="panel-todos">待办</button>
  <button data-destination="panel-budget">账本</button>
  <button data-destination="photoAlbum">私人相册与上传</button>
  <button data-destination="login">登录与同步</button>
</div>
<div id="routeDays"></div>
<div class="links"><a href="#tripJournal">八天完整游记 ↗</a><a href="#panel-memories">经典回看 ↗</a><a href="#original">完整原版 ↗</a></div>
</dialog>
`;

export async function mountCinema({journal, entries, labels, navigate, onPosition}) {
  const {days,extras} = readJournal(journal,entries,labels);
  const host = document.createElement('div');
  host.id = 'tripCinema';
  host.hidden = true;
  const shadow = host.attachShadow({mode:'open'});
  const screen = document.createElement('div');
  screen.className = 'screen';
  screen.innerHTML = template;
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('travel-cinema.css?v=20261213-c1', import.meta.url).href;
  const ready = new Promise((resolve,reject) => {
    style.onload = resolve;
    style.onerror = () => reject(new Error('Cinema styles unavailable'));
  });
  shadow.append(style,screen);
  document.body.prepend(host);
  try { await ready; } catch (error) { host.remove(); throw error; }
  const $=(sel,p=screen)=>p.querySelector(sel),all=(sel,p=screen)=>[...p.querySelectorAll(sel)];
  const photos=[],start=[],memory=days.map(d=>d.hero);
const pad=i=>String(i).padStart(2,'0'), date=i=>days[i].date.slice(-5).replace('-','.');
days.forEach((d,i)=>{
 start.push(photos.length);
 d.photos.forEach((f,j)=>photos.push({...f,i,j,k:photos.length}));
});
const archive=photos.concat(extras.map((v,m)=>({...v,k:photos.length+m})));

const story=$('#story'),reel=$('#reel'),track=$('#track'),photoStage=$('#photoStage'),box=$('#lightbox'),route=$('#route');
const motionOK=matchMedia('(prefers-reduced-motion:no-preference)');
let view='',current=0,playing=null,viewer=[],cursor=0,group='tone',filter='all';
let pitch=0,offset=0;
const now=()=>photos[current],day=()=>now().i;
function pressed(parent,check){
 all('button',parent).forEach((btn,n)=>btn.setAttribute('aria-pressed',String(check(btn,n))));
}
function btn(parent,label,fn,html){
 const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;
 if(html)b.innerHTML=html;parent.append(b);return b
}
function img(src,alt=''){
 const e=document.createElement('img');e.draggable=false;e.alt=alt;e.src=src;return e
}
function reveal(b){
 const parent=b.parentElement,r=b.getBoundingClientRect(),s=parent.getBoundingClientRect();
 if(r.left<s.left||r.right>s.right)parent.scrollLeft+=r.left-s.left+(r.width-s.width)/2;
}
function isLocked(){return box.open||route.open}
function halt(){
 if(playing)clearInterval(playing);
 playing=null;$('#togglePlay span').textContent='播放旅程';$('#togglePlay use').setAttribute('href','#play');$('#togglePlay').setAttribute('aria-pressed','false')
}
function play(){
 if(playing)return halt();
 if(current===photos.length-1)select(0);
 $('#togglePlay span').textContent='暂停播放';$('#togglePlay use').setAttribute('href','#pause');$('#togglePlay').setAttribute('aria-pressed','true');
 playing=setInterval(()=>{if(current===photos.length-1)return halt();select(current+1,true)},4200);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()});
function measure(){
 if(view!=='film')return;
 const w=track.children[0].getBoundingClientRect().width;
 pitch=w+parseFloat(getComputedStyle(track).columnGap);offset=(reel.clientWidth-w)/2;
 reel.classList.add('resize');position(current);track.getBoundingClientRect();reel.classList.remove('resize')
}
function position(n){
 const dx=offset-n*pitch;
 track.style.transform='translate3d('+dx+'px,0,0)';reel.style.setProperty('--roll',((dx%16)-16)%16+'px')
}
function select(k,auto=false){
 if(!auto)halt();
 if(k<0||k>=photos.length)return;
 current=k;memory[day()]=now().j;
 if(view==='film')film();
 if(view==='story')write();
 report();
}
function byDay(i){if(days[i])go(view,start[i]+memory[i]);}
function film(){
 const f=now(),i=f.i,d=days[i];
 const hero=$('#hero'),old=hero.getAttribute('src');
 const portrait=f.width/f.height<1.12 && !['photo_020.jpg','photo_015.jpg','photo_007.jpg','photo_053.jpg','flight-window-golden-close.jpg'].includes(f.filename);
 photoStage.classList.toggle('portrait',portrait);photoStage.classList.toggle('dolphin',f.src.endsWith('photo_020.jpg'));
 hero.src=f.src;hero.alt=f.alt;$('.backdrop').style.backgroundImage='url("'+f.src+'")';
 if(old&&old!==f.src&&motionOK.matches&&!reel.classList.contains('grab')){hero.getAnimations().forEach(a=>a.cancel());hero.animate([{opacity:.45},{opacity:1}],{duration:320,easing:'ease-out'})}
 $('#country').textContent=i<4?'Maldives':i===4?'In transit':i===7?'Homeward':'Bangkok';
 $('#dayNo').textContent='DAY '+pad(i+1);
 $('#place').textContent=i<4?'OZEN · 马尔代夫':d.place;
 $('#dayTitle').textContent=d.title;
 $('.counter').innerHTML=pad(f.j+1)+' <small>/ '+pad(d.photos.length)+'</small>';
 $('#caption').textContent=f.caption;
 const label=groups.find(g=>g.id===f.group).name;
 $('#match i').style.backgroundColor=f.color;$('#match span').textContent=label;
 $('#match').setAttribute('aria-label','按颜色看相册 · '+label);
 $('#prevFrame').disabled=current===0;$('#nextFrame').disabled=current===photos.length-1;
 pressed($('.byDay'),(b,n)=>n===i);
 reel.setAttribute('aria-valuenow',current+1);
 reel.setAttribute('aria-valuetext',d.date+' '+f.caption+' 第 '+(current+1)+' 张，共 '+photos.length+' 张');
 $('.active',track)?.classList.remove('active');track.children[current].classList.add('active');
 position(current)
}
// The host owns history. One entry per view, never one per scrubbed frame.
function go(page, index=current){
 const f=photos[index];
 if(page==='album')return navigate((group==='tone'?'tripColors':'tripPhotos')+(filter==='all'?'':'-'+filter));
 navigate((page==='story'?'story-':'day-')+days[f.i].date+'-'+(f.j+1));
}
function report(){
 if(!reel.classList.contains('grab')&&(view==='film'||view==='story'))onPosition(day(),now().j,view);
}
function change(page){
 if(!['film','story','album'].includes(page))return;
 halt();view=page;screen.dataset.view=page;
 all('main>section').forEach(s=>s.hidden=s.id!==view);
 pressed($('nav'),b=>b.dataset.view===view);
 if(page==='film'){
   // A direct link to the ledger or packing list should not fetch the entire roll.
   if(!track.childElementCount)for(const frame of photos)track.append(img(frame.src));
   measure();film()
 }
 else if(page==='story')write();
 else album();
 scrollTo({top:0,behavior:'instant'});
}
function write(){
 const f=now(),i=day(),d=days[i];
 $('article h1',story).textContent=d.title;
 $('.label',story).textContent='DAY '+pad(i+1)+'　/　'+d.kicker;
 $('#writing').replaceChildren(...d.paragraphs.map(p=>p.cloneNode(true)));
 $('#readPrevious').disabled=i===0;$('#readNext').disabled=i===days.length-1;
 pressed($('#toc'),(b,n)=>n===i);
 reveal($('#toc').children[i]);
 const strip=$('#storyFrames');strip.replaceChildren();
 d.photos.forEach((v,n)=>{
  const b=btn(strip,v.caption,()=>{memory[i]=n;current=start[i]+n;storyImage();report()});
  b.append(img(v.src));
 });
 storyImage()
}
function storyImage(){
 const f=now(),strip=$('#storyFrames');
 $('#storyPhoto img').src=f.src;$('#storyPhoto img').alt=f.alt;$('#storyCaption').textContent=pad(f.j+1)+' / '+pad(days[f.i].photos.length)+'　'+f.caption;
 pressed(strip,(b,n)=>n===f.j);
 reveal(strip.children[f.j])
}
function album(){
 pressed($('.pivot'),b=>b.dataset.group===group);
 const list=group==='tone'?groups:days.map((d,i)=>({id:String(i),name:date(i)})).concat({id:'extras',name:'封面与精选'});
 $('#album h1').textContent=group==='tone'?'旅途的颜色':'八天的相册';
 const filters=$('#filters');filters.replaceChildren();filters.classList.toggle('dateFilter',group==='day');filters.scrollLeft=0;
 for(const v of [{id:'all',name:'全部'},...list]){
   const b=btn(filters,v.name,()=>{filter=v.id;go('album')},(v.color?'<i style="background:'+v.color+'"></i>':'')+v.name);
   b.dataset.key=v.id
 }
 gallery();reveal($('#filters [aria-pressed=true]'))
}
function gallery(){
 const results=filter==='all'?archive:archive.filter(f=>filter===(group==='tone'?f.group:f.i===undefined?'extras':String(f.i)));
 if(group==='tone'&&filter!=='all'){
  const sample=groups.find(g=>g.id===filter).color;
  const distance=f=>[1,3,5].reduce((sum,i)=>sum+(parseInt(sample.slice(i,i+2),16)-parseInt(f.color.slice(i,i+2),16))**2,0);
  results.sort((a,b)=>distance(a)-distance(b));
 }
 pressed($('#filters'),b=>b.dataset.key===filter);
 $('#total').textContent=results.length+' 张';
 const grid=$('#gallery');grid.replaceChildren();
 results.forEach((f,j)=>{
   const b=btn(grid,(f.i===undefined?f.section:date(f.i))+' · '+f.caption,()=>open(results,j));
   b.className='shot';b.style.setProperty('--r',f.width/f.height);b.style.backgroundColor=f.color;
   const el=img(f.src,f.alt);el.loading='lazy';b.append(el);
 })
}
function open(set,index){
 halt();viewer=set;cursor=index;show();box.showModal();document.documentElement.classList.add('cinema-modal')
}
function show(){
 const f=viewer[cursor],src=$('#large img');
 src.src=f.src;src.alt=f.alt;
 $('#lightCaption').textContent=(f.i===undefined?f.section:date(f.i))+'　'+f.caption;
 $('#lightCounter').textContent=pad(cursor+1)+' / '+pad(viewer.length);
 $('#seeStory').hidden=f.i===undefined||view==='story';
 if(f.i!==undefined)$('#seeStory').textContent='读 '+date(f.i)+' 的日记  ↗';
 $('#lv').disabled=cursor===0;$('#rv').disabled=cursor===viewer.length-1;
 if(f.i!==undefined&&view!=='album'){
  current=f.k;memory[f.i]=f.j;
  if(view==='film')film();else storyImage();
  report();
 }
}
function move(delta){
 if(box.open){
  if(viewer[cursor+delta]){cursor+=delta;show()}
 }else if(!route.open&&view==='film')select(current+delta)
}
function openMain(){
 if(view==='film')open(photos,current);
 else open(photos.slice(start[day()],start[day()]+days[day()].photos.length),now().j)
}
function showRoute(){
 halt();
 const list=$('#routeDays');list.replaceChildren();
 days.forEach((d,i)=>{
  const b=btn(list,d.kicker,()=>{route.close();go('film',start[i]+memory[i])},'<small>'+date(i)+'</small><span>'+d.label+' · '+d.place+'</span><svg><use href="#go"/></svg>');
  b.prepend(img(d.photos[memory[i]].src));b.setAttribute('aria-current',String(day()===i))
 });
 route.showModal();document.documentElement.classList.add('cinema-modal')
}
function gesture(node,isReel=false){
 let startX=0,startY=0,begin=0,dragging=false,pointer=null;
 node.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary||pointer!==null||(isReel&&!pitch))return;
   halt();startX=e.clientX;startY=e.clientY;pointer=e.pointerId;begin=current;dragging=false;
   node.setPointerCapture(pointer)
 };
 node.onpointermove=e=>{
   if(e.pointerId!==pointer)return;
   let delta=e.clientX-startX;
   if(!dragging&&Math.abs(delta)>7&&Math.abs(delta)>Math.abs(e.clientY-startY))dragging=true;
   if(!dragging||!isReel||!pitch)return;
   reel.classList.add('grab');
   const exact=Math.max(0,Math.min(photos.length-1,begin-delta/pitch)),k=Math.round(exact);
   if(k!==current)select(k);position(exact)
 };
 function end(e){
   if(e.pointerId!==pointer)return;
   pointer=null;
   const dx=e.clientX-startX,dy=e.clientY-startY;
   if(isReel){
     reel.classList.remove('grab');
     if(!dragging&&e.type==='pointerup'&&Math.abs(dy)<10){
       const k=begin+Math.round((e.clientX-reel.getBoundingClientRect().left-reel.clientWidth/2)/pitch);
       if(photos[k])select(k);
     }else { position(current); report(); }
   }else if(e.type==='pointerup'){
     if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy))move(dx>0?-1:1);
     else if(!dragging&&Math.abs(dy)<9&&node===photoStage)openMain()
   }
 }
 node.onpointerup=end;node.onpointercancel=end;node.onlostpointercapture=end
}
days.forEach((d,i)=>{
 const label='<span>'+date(i)+'</span><small>'+d.label+'</small>';
 for(const node of [$('.byDay'),$('#toc')])btn(node,d.kicker,()=>byDay(i),label)
});

reel.setAttribute('aria-valuemax',photos.length);
$('#match').onclick=()=>navigate('tripColors-'+now().group);
$('#seeStory').onclick=()=>{
 const chosen=viewer[cursor];
 if(chosen?.i===undefined)return;
 box.close();go('story',chosen.k)
};
$('#togglePlay').onclick=play;
$('#zoom').onclick=$('#storyPhoto').onclick=openMain;
$('#prevFrame').onclick=$('#lv').onclick=()=>move(-1);
$('#nextFrame').onclick=$('#rv').onclick=()=>move(1);
$('#readPrevious').onclick=()=>byDay(day()-1);$('#readNext').onclick=()=>byDay(day()+1);
$('#brand').onclick=()=>location.assign(document.querySelector('.back-link').href);
$('#toFilm').onclick=()=>go('film');
for(const b of all('[data-destination]')) b.onclick=()=>{route.close();navigate(b.dataset.destination)};
for(const a of all('a[href^="#"]'))a.addEventListener('click',event=>{
 if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 event.preventDefault();route.close();navigate(a.hash.slice(1));
});
$('#routeBtn').onclick=showRoute;$('#route p').textContent=document.getElementById('tripDescription').textContent;
all('nav button').forEach(b=>b.onclick=()=>go(b.dataset.view));
all('.pivot button').forEach(b=>b.onclick=()=>{group=b.dataset.group;filter='all';go('album')});
for(const el of [route,box]){
 $('.x',el).onclick=()=>el.close();
 el.addEventListener('click',e=>{if(e.target!==el)return;const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close()});
}
gesture(reel,true);gesture(photoStage);gesture($('#large'));
window.addEventListener('resize',measure);
document.addEventListener('keydown',e=>{
 if(host.hidden||e.altKey||e.metaKey||e.ctrlKey||route.open)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  if(view==='film'||box.open){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 }else if(e.composedPath()[0]===reel&&!isLocked()){
  if(['Home','End','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();select(e.key==='Home'?0:e.key==='End'?photos.length-1:current+(e.key==='ArrowUp'?1:-1))
  }
 }else if(e.key==='Escape')halt()
});

function closeDialogs(){
 if(box.open)box.close();
 if(route.open)route.close();
}
for(const modal of [box,route]){
 modal.addEventListener('close',()=>document.documentElement.classList.toggle('cinema-modal',isLocked()));
}
return {
  show(target,i,j){
    if(!target) {
      if(!host.hidden){halt();closeDialogs();host.hidden=true;view='';}
      return;
    }
    const collection=/^(tripColors|tripPhotos)(?:-([a-z0-9]+))?$/.exec(target);
    const page=collection?'album':target;
    const index=start[i]+j;
    if(view===page && current===index && screen.dataset.target===target)return;
    closeDialogs();
    if(collection){
      group=collection[1]==='tripColors'?'tone':'day';
      const ids=group==='tone'?groups.map(item=>item.id):[...days.map((d,n)=>String(n)),'extras'];
      filter=ids.includes(collection[2])?collection[2]:'all';
    }
    current=index;
    memory[i]=j;
    host.hidden=false;
    screen.dataset.target=target;
    change(page);
  }
};
}
