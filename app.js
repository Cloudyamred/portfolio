// Native cross-document motion is opt-in per matching artwork. Register before
// the document's first rendering opportunity; ordinary DOM work waits for ready.
const motionRoot=document.documentElement;
// app.js lives at the site root on both /portfolio/ and a custom domain.
const siteRoot=document.currentScript?.src?new URL('.',document.currentScript.src).pathname:null;
const normalPath=pathname=>pathname.replace(/\/index\.html$/,'/');
if(siteRoot&&location.pathname.endsWith('/index.html')){
 history.replaceState(history.state,'',normalPath(location.pathname)+location.search+location.hash);
}
const aboutPath=pathname=>/\/about(?:\.html|\/)$/.test(normalPath(pathname));
const projectPath=pathname=>{
 const path=normalPath(pathname);
 if(aboutPath(path))return false;
 return siteRoot?path.startsWith(siteRoot)&&/^[a-z0-9-]+(?:\/|\.html)$/.test(path.slice(siteRoot.length)):/\/[a-z0-9-]+\.html$/i.test(path);
};
const directory=path=>projectPath(path)||aboutPath(path)?normalPath(path).replace(/[^/]+\/?$/,''):normalPath(path);
const sameDirectory=(a,b)=>a.origin===b.origin&&directory(a.pathname)===directory(b.pathname);
const projectNavigation=(a,b)=>sameDirectory(a,b)&&!aboutPath(a.pathname)&&!aboutPath(b.pathname)&&(projectPath(a.pathname)||projectPath(b.pathname));
const arrivalKey='portfolio-project-arrival';
function setProjectArrival(destination){
 try{window.sessionStorage.setItem(arrivalKey,destination.href)}catch{}
}
function initializeArrival(){
 try{
  const here=new URL(location.href);
  const source=window.navigation?.activation?.from?.url||document.referrer;
  const previous=source?new URL(source):null;
  const cameFromAbout=previous&&sameDirectory(here,previous)&&aboutPath(previous.pathname);
  if(projectPath(here.pathname)&&!cameFromAbout)motionRoot?.classList.add('project-arrival');
  if(previous&&projectNavigation(here,previous))motionRoot?.classList.add('project-arrival');
  const pending=window.sessionStorage?.getItem(arrivalKey);
  if(pending===here.href){
   if(!aboutPath(here.pathname)&&!cameFromAbout)motionRoot?.classList.add('project-arrival');
   window.sessionStorage.removeItem(arrivalKey);
  }
 }catch{}
}
initializeArrival();
const nativeMotion=()=>!!(window.navigation&&window.PageSwapEvent&&window.PageRevealEvent&&
 window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches);
function sharedArtwork(other){
 if(!other)return null;
 let destination,current;
 try{current=new URL(location.href);destination=new URL(other,current)}catch{return null}
 if(destination.origin!==current.origin)return null;
 const here=normalPath(current.pathname),there=normalPath(destination.pathname);
 if(here===there)return null;
 if(document.body?.classList.contains('gallery-home')){
  return [...document.querySelectorAll('.gallery-art[data-motion-project]')].find(el=>
   !el.closest('.gallery-tile').hidden&&normalPath(new URL(el.closest('a').href).pathname)===there)||null;
 }
 if(document.body?.classList.contains('project-page')&&there===directory(here))
  return document.querySelector('.artwork-hero[data-motion-project]');
 return null;
}
// The still remains the link, lightbox source and transition image.
function setupVisuals(){
 const covers=new Map();
 for(const art of document.querySelectorAll('.gallery-art[data-motion-project],.artwork-hero[data-motion-project]')){
  if(!art.dataset.loop||!art.querySelector('img'))continue;
  art.classList.add('key-art');
  covers.set(art,art.dataset.loop.replace(/\.gif$/,'.mp4'));
 }
 if(!covers.size)return;
 const touch=matchMedia('(hover: none), (pointer: coarse)');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const visible=new Set();
 const box=document.querySelector('.lightbox');
 let active,video,timer,frame,away=false;
 function stop(){
  clearTimeout(timer);
  active?.classList.remove('show-frame');
  active=null;
  if(!video)return;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.remove();
  video=null;
 }
 function blocked(){
  return away||document.hidden||reduced.matches||(box&&!box.hidden)||
   document.documentElement.matches('.shared-motion,.fallback-motion,.page-leaving');
 }
 function select(art){
  if(active===art)return;
  stop();
  if(!art)return;
  active=art;
  timer=setTimeout(()=>{
   if(blocked()||!art.getClientRects().length)return stop();
   const clip=video=document.createElement('video');
   clip.className='key-frame';
   clip.muted=clip.defaultMuted=clip.playsInline=clip.loop=true;
   clip.setAttribute('aria-hidden','true');
   clip.disablePictureInPicture=true;
   const failed=()=>{if(clip===video)stop()};
   clip.addEventListener('error',failed,{once:true});
   clip.addEventListener('playing',()=>{
    if(clip===video)art.classList.add('show-frame');
   },{once:true});
   clip.src=covers.get(art);
   art.append(clip);
   clip.play().catch(failed);
  },touch.matches?210:130);
 }
 function update(){
  frame=0;
  if(blocked())return stop();
  if(!touch.matches)return;
  let best,distance=Infinity;
  for(const art of visible){
   const r=art.getBoundingClientRect();
   if(!r.height||Math.min(innerHeight,r.bottom)-Math.max(0,r.top)<Math.min(innerHeight,r.height)*.45)continue;
   const delta=Math.abs((r.top+r.bottom-innerHeight)/2);
   if(delta<distance){best=art;distance=delta}
  }
  select(best);
 }
 function schedule(){
  if(!frame)frame=requestAnimationFrame(update);
 }
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.isIntersecting)visible.add(entry.target);
   else visible.delete(entry.target);
  }
  schedule();
 });
 for(const art of covers.keys()){
  if(observer)observer.observe(art);else visible.add(art);
  const target=art.closest('.gallery-tile')||art;
  target.addEventListener('pointerenter',e=>{
   if(!touch.matches&&e.pointerType!=='touch'&&!blocked())select(art);
  });
  for(const event of ['pointerleave','pointercancel','click'])target.addEventListener(event,()=>{
   if(active===art&&(!touch.matches||event==='click'))stop();
  });
 }
 const changes=new MutationObserver(schedule);
 changes.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 if(box)changes.observe(box,{attributes:true,attributeFilter:['hidden']});
 for(const query of [touch,reduced])query.addEventListener('change',()=>{stop();schedule()});
 window.addEventListener('scroll',()=>{if(touch.matches)schedule()},{passive:true});
 window.addEventListener('resize',schedule);
 window.addEventListener('pagehide',()=>{away=true;stop()});
 window.addEventListener('pageshow',()=>{away=false;schedule()});
 document.addEventListener('visibilitychange',()=>document.hidden?stop():schedule());
 schedule();
}
const memoryKey='portfolio-artwork-return';
const returnKey='portfolio-gallery-return';
const historyKey='portfolioGallery';
let galleryController=null;
function rememberedArtwork(){
 try{return JSON.parse(window.sessionStorage.getItem(memoryKey)||'null')}catch{return null}
}
function sameEntry(a,b){
 try{const x=new URL(a),y=new URL(b);return x.origin===y.origin&&normalPath(x.pathname)===normalPath(y.pathname)&&x.search===y.search&&x.hash===y.hash}catch{return false}
}
function sameProject(a,b){
 try{const x=new URL(a),y=new URL(b);return x.origin===y.origin&&normalPath(x.pathname)===normalPath(y.pathname)}catch{return false}
}
function historySnapshot(){
 try{return window.history?.state?.[historyKey]||null}catch{return null}
}
function persistGallery(snapshot){
 try{
  const history=window.history;
  if(history){history.replaceState({...history.state,[historyKey]:snapshot},'');history.scrollRestoration=snapshot?'manual':'auto'}
 }catch{}
}
function rememberArtwork(el,destination){
 const rect=el?.getBoundingClientRect?.();
 const snapshot={
  project:destination.href,home:location.href,top:window.scrollY,
  width:window.innerWidth,anchorTop:rect?.top,
  image:el?.querySelector?.('img')?.currentSrc||el?.querySelector?.('img')?.src||'',
  count:galleryController?.count()||0,category:galleryController?.category()||'all'
 };
 persistGallery(snapshot);
 try{window.sessionStorage.setItem(memoryKey,JSON.stringify(snapshot))}catch{}
 return snapshot;
}
// History state belongs to the originating entry (including its filter hash).
// A one-shot session ticket covers an explicit Selected Work link creating a
// new entry. A normal homepage visit must not consume an old scroll position.
function returnSnapshot({persisted=false,from}={}){
 try{
  const source=from||window.navigation?.activation?.from?.url;
  const activation=window.navigation?.activation?.navigationType;
  const traversal=persisted||activation==='traverse'||window.performance?.getEntriesByType?.('navigation')?.[0]?.type==='back_forward';
  const ticket=JSON.parse(window.sessionStorage?.getItem(returnKey)||'null');
  if(ticket&&sameEntry(ticket.home,location.href)){
   window.sessionStorage.removeItem(returnKey);
   if(!source||sameProject(source,ticket.project))return ticket;
  }
  const saved=historySnapshot();
  if(traversal&&saved&&sameEntry(saved.home,location.href)&&(!source||sameProject(source,saved.project)))return saved;
  const memory=rememberedArtwork();
  if(source&&memory&&sameEntry(memory.home,location.href)&&sameProject(source,memory.project))return memory;
 }catch{}
 return null;
}
function restoreGallery(snapshot){
 if(!snapshot||!galleryController||!sameEntry(snapshot.home,location.href))return false;
 const tile=galleryController.restore(snapshot);
 if(!tile)return false;
 persistGallery(snapshot);
 // Preserve the precise scroll position on the same layout. On orientation or
 // breakpoint changes anchor to the original card using its old screen offset.
 const resized=Number.isFinite(snapshot.width)&&Math.abs(snapshot.width-window.innerWidth)>40;
 const rect=tile.getBoundingClientRect();
 const top=resized&&rect?window.scrollY+rect.top-Math.max(64,Math.min(snapshot.anchorTop||0,window.innerHeight-80)):snapshot.top;
 if(Number.isFinite(top))window.scrollTo?.({top:Math.max(0,top),behavior:'instant'});
 return true;
}
function inViewport(el){
 const rect=el.getBoundingClientRect();
 return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<window.innerHeight;
}
function clearShared(el){
 if(el)el.style.removeProperty('view-transition-name');
 document.querySelector('.nav')?.style?.removeProperty('view-transition-name');
 motionRoot?.classList.remove('shared-motion');
 motionRoot?.classList.remove('shared-solid-art');
 for(const name of ['--shared-art-image','--shared-art-fit','--shared-art-bg'])motionRoot?.style?.removeProperty(name);
}
function markShared(el){
 el.style.viewTransitionName='portfolio-artwork';
 const navbar=document.querySelector('.nav');
 if(navbar&&navbar!==el)navbar.style.viewTransitionName='portfolio-nav';
 motionRoot.classList.add('shared-motion');
 if(el.classList?.contains?.('key-art'))return;
 const img=el.querySelector?.('img');
 let src=img?.currentSrc||img?.src;
 // Keep the cached thumbnail identical throughout the morph. The full-size
 // hero is visible again only when the shared transition has completed.
 if(document.body?.classList.contains('project-page')){
  const memory=rememberedArtwork();
  try{if(memory?.image&&normalPath(new URL(memory.project).pathname)===normalPath(new URL(location.href).pathname))src=memory.image}catch{}
 }
 // A single, opaque image fills the moving frame, instead of crossfading
 // two aspect-ratio-dependent snapshots. Reuse the already visible asset.
 if(src&&motionRoot.style){
  const artworkStyle=window.getComputedStyle?.(el);
  const fit=img.style.objectFit==='cover'?'cover':'contain';
  motionRoot.style.setProperty('--shared-art-image','url('+JSON.stringify(src)+')');
  motionRoot.style.setProperty('--shared-art-fit',fit);
  motionRoot.style.setProperty('--shared-art-bg',artworkStyle?.backgroundColor||'var(--paper)');
  motionRoot.classList.add('shared-solid-art');
 }
}
window.addEventListener('pageswap',event=>{
 const vt=event.viewTransition;if(!vt)return;
 const el=nativeMotion()?sharedArtwork(event.activation?.entry?.url):null;
 if(!el||!inViewport(el)){vt.skipTransition();return}
 markShared(el);
 // The old document can be restored from the back/forward cache.
 vt.finished.then(()=>clearShared(el),()=>clearShared(el));
});
window.addEventListener('pagereveal',event=>{
 const vt=event.viewTransition;if(!vt)return;
 const from=window.navigation?.activation?.from?.url;
 if(document.body?.classList.contains('gallery-home'))restoreGallery(returnSnapshot({from}));
 const el=nativeMotion()?sharedArtwork(from):null;
 if(!el){vt.skipTransition();return}
 if(!inViewport(el)){vt.skipTransition();return}
 markShared(el);
 motionRoot.classList.add('shared-arrival');
 vt.finished.then(()=>clearShared(el),()=>clearShared(el));
});
const motionReduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const frameKey='portfolio-motion-frame';
function rememberFrame(el,destination){
 if(!el||!inViewport(el)||el.classList?.contains?.('key-art'))return;
 const img=el.querySelector?.('img'),rect=el.getBoundingClientRect();
 const image=img?.currentSrc||img?.src;
 if(!image||!img.complete||!img.naturalWidth)return;
 try{window.sessionStorage.setItem(frameKey,JSON.stringify({
  destination:destination.href,from:location.href,image,
  fit:img.style.objectFit==='cover'?'cover':'contain',
  bg:window.getComputedStyle(el).backgroundColor,
  x:rect.left,y:rect.top,w:rect.width,h:rect.height,viewport:window.innerWidth
 }))}catch{}
}
function playFallbackFrame(){
 let frame;
 try{
  frame=JSON.parse(window.sessionStorage.getItem(frameKey)||'null');
  window.sessionStorage.removeItem(frameKey);
 }catch{return}
 if(!frame||motionReduced()||nativeMotion()||!sameEntry(frame.destination,location.href)||Math.abs(frame.viewport-window.innerWidth)>40)return;
 const el=sharedArtwork(frame.from);
 if(!el||!document.body?.appendChild)return;
 if(!inViewport(el))return;
 const rect=el.getBoundingClientRect();
 if(!rect.width||!rect.height||!window.Element?.prototype.animate)return;
 const overlay=document.createElement('div');
 overlay.className='mobile-art-morph';
 overlay.setAttribute('aria-hidden','true');
 overlay.style.backgroundImage='url('+JSON.stringify(frame.image)+')';
 overlay.style.backgroundSize=frame.fit;
 overlay.style.backgroundColor=frame.bg;
 const keyframe=(x,y,w,h)=>({left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
 Object.assign(overlay.style,keyframe(rect.left,rect.top,rect.width,rect.height));
 document.body.appendChild(overlay);
 el.classList.add('fallback-art-hidden');
 motionRoot.classList.add('fallback-motion');
 motionRoot.classList.add('fallback-arrival');
 let animation;
 const done=()=>{overlay.remove();el.classList.remove('fallback-art-hidden');motionRoot.classList.remove('fallback-motion')};
 try{
  animation=overlay.animate([keyframe(frame.x,frame.y,frame.w,frame.h),keyframe(rect.left,rect.top,rect.width,rect.height)],
   {duration:420,easing:'cubic-bezier(.22,.75,.25,1)',fill:'both'});
  animation.finished.then(done,done);
 }catch{done()}
}

let revealAnimations=[];
function staggerReveal(elements,initialDelay=0){
 for(const animation of revealAnimations)animation.cancel();
 revealAnimations=[];
 if(motionReduced())return;
 // Limit animation to the visible region, never hide lazy-loaded offscreen art.
 const visible=elements.filter(el=>!el.hidden&&!el.classList?.contains?.("is-art-loading")&&el.animate&&inViewport(el)).slice(0,8);
 visible.forEach((el,i)=>revealAnimations.push(el.animate(
  [{opacity:0.25,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],
  {duration:190,delay:initialDelay+Math.min(i*26,104),easing:'cubic-bezier(.22,.61,.36,1)',fill:'backwards'}
 )));
}
// Pack the same feature/regular spans as the responsive mosaic into batches
// of three complete visual rows, rather than assuming a fixed card count.
function galleryBatchEnds(items,columns){
 const ends=[];let row=1,used=0;
 for(let i=0;i<items.length;i++){
  const span=columns>1&&items[i].classList?.contains('feature')?2:1;
  if(used+span>columns){
   if(row===3){ends.push(i);row=1}else row++;
   used=0;
  }
  used+=span;
 }
 if(items.length)ends.push(items.length);
 return ends;
}
function lightboxGroup(img){
 const group=img.closest('.gallery,.character-grid,.artwork-hero');
 return group?[...group.querySelectorAll('img:not(.key-frame)')]:[img];
}
function lightboxSwipe(start,end){
 if(!start||start.id!==end.pointerId)return 0;
 const dx=end.clientX-start.x,dy=end.clientY-start.y;
 return Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)*1.35?(dx<0?1:-1):0;
}
function initLightbox(lightbox){
 if(!lightbox)return;
 // Build controls at runtime so already-open local previews receive the same viewer.
 lightbox.innerHTML='<header class="lightbox-bar"><span class="lightbox-caption"></span><button type="button" class="lightbox-close" aria-label="Close preview">×</button></header><div class="lightbox-stage"><button type="button" class="lightbox-prev" aria-label="Previous artwork">‹</button><img alt="" data-protected-artwork draggable="false"><button type="button" class="lightbox-next" aria-label="Next artwork">›</button></div><div class="lightbox-footer"><span class="lightbox-counter" role="status" aria-live="polite"></span></div>';
 const picture=lightbox.querySelector('img'),stage=lightbox.querySelector('.lightbox-stage');
 const close=lightbox.querySelector('.lightbox-close'),prev=lightbox.querySelector('.lightbox-prev'),next=lightbox.querySelector('.lightbox-next');
 const caption=lightbox.querySelector('.lightbox-caption'),counter=lightbox.querySelector('.lightbox-counter');
 const wrap=document.querySelector('.wrap');
 let origin,items=[],index=0,oldOverflow='',oldInert=false,start=null,suppressClick=false;
 function update(){
  const img=items[index];
  if(!img)return;
  picture.src=img.dataset?.artSrc||img.currentSrc||img.src;
  picture.alt=img.alt;
  caption.textContent=img.closest('figure')?.querySelector('figcaption')?.textContent||img.alt||'';
  counter.textContent=items.length>1?(index+1)+' / '+items.length:'';
  prev.hidden=next.hidden=items.length<=1;
  prev.disabled=index===0;next.disabled=index===items.length-1;
  if(document.activeElement?.disabled)(document.activeElement===prev?next:prev).focus({preventScroll:true});
 }
 function move(step){const target=index+step;if(target>=0&&target<items.length){index=target;update()}}
 function open(img){
  origin=img;items=lightboxGroup(img);index=Math.max(0,items.indexOf(img));
  oldOverflow=document.body.style.overflow;oldInert=wrap?.inert||false;
  if(wrap)wrap.inert=true;
  document.body.style.overflow='hidden';lightbox.hidden=false;update();close.focus({preventScroll:true});
 }
 function dismiss(){
  if(lightbox.hidden)return;
  lightbox.hidden=true;document.body.style.overflow=oldOverflow;
  if(wrap)wrap.inert=oldInert;
  picture.removeAttribute('src');items=[];start=null;suppressClick=false;
  origin?.focus({preventScroll:true});origin=null;
 }
 document.querySelectorAll('.gallery img,.character-grid img,.artwork-hero img').forEach(img=>{
  img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Enlarge '+img.alt);
  img.addEventListener('click',()=>open(img));
  img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(img)}});
 });
 close.addEventListener('click',dismiss);prev.addEventListener('click',()=>move(-1));next.addEventListener('click',()=>move(1));
 lightbox.addEventListener('click',e=>{
  if(suppressClick){suppressClick=false;return}
  if(e.target===lightbox||e.target===stage)dismiss();
 });
 stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.pointerType==='mouse'||e.target.closest('button')){start=null;return}
  suppressClick=false;start={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{e.target.setPointerCapture(e.pointerId)}catch{}
 });
 stage.addEventListener('pointerup',e=>{
  const direction=lightboxSwipe(start,e);start=null;
  if(direction){suppressClick=true;move(direction);window.setTimeout(()=>{suppressClick=false},350)}
 });
 stage.addEventListener('pointercancel',()=>{start=null});
 stage.addEventListener('lostpointercapture',()=>{start=null});
 document.addEventListener('keydown',e=>{
  if(lightbox.hidden)return;
  if(e.key==='Escape'){e.preventDefault();dismiss()}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(e.key==='ArrowLeft'?-1:1)}
  else if(e.key==='Tab'){
   const controls=[close,prev,next].filter(el=>!el.hidden&&!el.disabled);
   const i=controls.indexOf(document.activeElement),target=e.shiftKey?(i<=0?controls.at(-1):controls[i-1]):controls[(i+1)%controls.length];
   e.preventDefault();target?.focus({preventScroll:true});
  }
 });
 // A BFCache restore must not leave a locked page behind.
 window.addEventListener('pagehide',dismiss);
}
// Start fetching early, but reveal only when the decoded artwork reaches the screen.
let revealObserver;
function revealArtwork(img){
 if(!img.animate||motionReduced()||typeof IntersectionObserver==='undefined'||!IntersectionObserver.prototype.unobserve)return;
 const item=img.closest('.gallery-art')||img;
 const ready=()=>{
  if(!img.naturalWidth||motionReduced()||!item.isConnected){item.classList.remove('art-wait');return}
  if(!revealObserver)revealObserver=new IntersectionObserver(entries=>{
   let index=0;
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const el=entry.target;
    revealObserver.unobserve(el);
    el.classList.remove('art-wait');
    if(motionReduced()||motionRoot.classList.contains('shared-motion')||el.matches(':focus-within'))continue;
    const mobile=innerWidth<=650;
    el.animate([
     {opacity:0,translate:'0 24px',filter:mobile?'blur(2px)':'blur(4px)'},
     {opacity:1,translate:'0 0',filter:'blur(0px)'}
    ],{duration:mobile?600:690,delay:Math.min(index++,3)*60,easing:'cubic-bezier(.2,.72,.22,1)',fill:'backwards'});
   }
  });
  revealObserver.observe(item);
 };
 if(!img.naturalWidth)return;
 item.classList.add("art-wait");
 if(img.decode)img.decode().then(ready,()=>item.classList.remove("art-wait"));
 else ready();
}
function prepareGalleryImages(){
 const images=document.querySelectorAll('img[data-art-src]');
 if(!images.length)return;
 const load=img=>{
  observer?.unobserve(img);
  if(img.getAttribute('src')===img.dataset.artSrc)return;
  img.classList.add('art-pending');
  img.src=img.dataset.artSrc;
  const finish=()=>{img.classList.remove('art-pending');revealArtwork(img)};
  if(img.complete)finish();
  else{
   img.addEventListener('load',finish,{once:true});
   img.addEventListener('error',()=>img.classList.remove('art-pending'),{once:true});
  }
 };
 const observer=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting)load(entry.target);
 },{rootMargin:'360px 200px'});
 for(const img of images){
  if(observer)observer.observe(img);else load(img);
  img.addEventListener('focus',()=>load(img),{once:true});
 }
 window.addEventListener('beforeprint',()=>images.forEach(load),{once:true});
}
function initPortfolio(){
 // Older local preview HTML still expects the font to come from styles.css.
 if(location.hostname==='127.0.0.1'&&document.head&&!document.head.querySelector('link[href*="fonts.googleapis.com"]')){
  const font=document.createElement('link');
  font.rel='stylesheet';
  font.href='https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&display=swap';
  document.head.append(font);
 }
 if(document.body?.matches?.('.site-page'))import('./assets/motion/scroll.js').catch(()=>{});
 prepareGalleryImages();
 setupVisuals();
 const launch=document.querySelector('[data-lab]');
 if(launch){
  const stage=document.getElementById('lab-stage'),expand=document.querySelector('[data-expand]');
  function closeDemo(){
   stage.replaceChildren();
   stage.hidden=expand.hidden=true;
   launch.textContent='Launch demo';
   launch.setAttribute('aria-expanded','false');
  }
  launch.addEventListener('click',()=>{
   if(!stage.hidden)return closeDemo();
   const frame=document.createElement('iframe');
   frame.title=document.querySelector('h1').textContent+' interactive preview';
   frame.setAttribute('sandbox','allow-scripts');
   frame.src=launch.dataset.lab;
   stage.hidden=false;
   stage.replaceChildren(frame);
   expand.hidden=!document.fullscreenEnabled;
   launch.textContent='Close demo';
   launch.setAttribute('aria-expanded','true');
   stage.scrollIntoView({block:'nearest'});
  });
  expand.addEventListener('click',()=>stage.requestFullscreen().catch(()=>{expand.hidden=true}));
  window.addEventListener('pagehide',closeDemo);
 }
// Discourage casual saving of public artwork. Do not block ordinary browser controls,
// keyboard navigation, touch scrolling, or the image lightbox.
function discourageArtworkSaving(event){
 if(event.target?.closest?.('[data-protected-artwork],.gallery-art,.artwork-hero'))event.preventDefault();
}
document.addEventListener('contextmenu',discourageArtworkSaving);
document.addEventListener('dragstart',discourageArtworkSaving);
document.addEventListener('copy',discourageArtworkSaving);

initLightbox(document.querySelector('.lightbox'));

// Shared Work dropdown: hover on desktop, click/tap and keyboard everywhere.
const workNav=document.querySelector('.work-nav');
if(workNav){
 const toggle=workNav.querySelector('.work-toggle'),dropdown=workNav.querySelector('.work-dropdown');
 let hoverOpened=false;
 const setOpen=open=>{toggle.setAttribute('aria-expanded',String(open));dropdown.hidden=!open;if(!open)hoverOpened=false;};
 workNav.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&dropdown.hidden){setOpen(true);hoverOpened=true}});
 workNav.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!dropdown.contains(document.activeElement))setOpen(false)});
 toggle.addEventListener('click',e=>{if(hoverOpened&&e.detail>0){hoverOpened=false;setOpen(true)}else setOpen(dropdown.hidden)});
 workNav.addEventListener('focusout',e=>{if(!workNav.contains(e.relatedTarget))setOpen(false)});
 workNav.addEventListener('keydown',e=>{if(e.key==='Escape'){setOpen(false);toggle.focus()}});
 document.addEventListener('pointerdown',e=>{if(!workNav.contains(e.target))setOpen(false)});
 dropdown.addEventListener('click',e=>{if(e.target.closest('a'))setOpen(false)});
}

// Filter locally; hashes make each selection linkable on static hosting too.
const work=document.querySelector('.gallery-work');
if(work){
 const filters=[...document.querySelectorAll('[data-category-filter]')];
 const tiles=[...work.querySelectorAll('.gallery-tile')];

 const mosaic=work.querySelector('.work-mosaic');
 const empty=work.querySelector('.category-empty');
 const allowed=new Set(filters.map(a=>a.dataset.categoryFilter));
 let previousCategory,matching=[],visibleCount=0,batchEnds=[];
 const pager=work.querySelector('.gallery-pager');
 const loadMoreButton=pager?.querySelector?.('button');
 const mobile=window.matchMedia?.('(max-width: 650px)');
 let observer;
 // Only assign a real src to artwork in a revealed batch. Native lazy
 // loading still avoids requesting admitted images far below the viewport.
 function loadTile(tile){
  const img=tile.querySelector?.('img[data-src]');
  if(!img||img.hasAttribute('src'))return;
  tile.classList.add('is-art-loading');
  let finished=false;
  const finish=()=>{
   if(finished)return;
   finished=true;
   tile.classList.remove('is-art-loading');
   if(img.naturalWidth)revealArtwork(img);
  };
  img.addEventListener('load',finish,{once:true});
  img.addEventListener('error',finish,{once:true});
  if(tile===matching[0])img.fetchPriority='high';
  img.src=img.dataset.src;
  if(img.complete)finish();
 }
 const nearTiles=typeof IntersectionObserver==='undefined'||!IntersectionObserver.prototype.unobserve?null:new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting&&!entry.target.hidden){
   nearTiles.unobserve(entry.target);
   loadTile(entry.target);
  }
 },{rootMargin:'150px 0px'});
 function renderBatch(){
  const admitted=new Set(matching.slice(0,visibleCount));
  for(const tile of tiles){
   tile.hidden=!admitted.has(tile);
   if(tile.hidden)nearTiles?.unobserve(tile);
   else if(!nearTiles||tile===matching[0])loadTile(tile);
   else nearTiles.observe(tile);
  }
  if(pager){
   const hasMore=visibleCount<matching.length;
   pager.hidden=!hasMore;
   observer?.disconnect();
   if(hasMore)observer?.observe(pager);
  }
 }
 function loadNext(){
  if(visibleCount>=matching.length)return;
  visibleCount=batchEnds.find(end=>end>visibleCount)||matching.length;
  renderBatch();
 }
 if(pager&&typeof IntersectionObserver!=='undefined'){
  observer=new IntersectionObserver(entries=>{
   if(!pager.hidden&&entries.some(entry=>entry.isIntersecting))loadNext();
  },{rootMargin:'0px 0px 160px 0px',threshold:0.01});
 }
 loadMoreButton?.addEventListener('click',loadNext);
 function resizeBatches(){
  if(!pager)return;
  batchEnds=galleryBatchEnds(matching,mobile?.matches?1:4);
  visibleCount=batchEnds.find(end=>end>=visibleCount)||matching.length;
  renderBatch();
 }
 mobile?.addEventListener?.('change',resizeBatches);
 function applyFilter(animate=false){
  const match=location.hash.match(/^#work-(.+)$/);
  const category=match&&allowed.has(match[1])?match[1]:'all';
  matching=tiles.filter(el=>category==='all'?el.dataset.featured!=='false':el.dataset.projectCategories.split(' ').includes(category));
  const count=matching.length;
  mosaic.classList.toggle('visual-grid',category==='all'&&tiles.some(t=>t.querySelector?.('.key-art')));
  const changed=previousCategory!==category;
  if(changed){
   batchEnds=galleryBatchEnds(matching,mobile?.matches?1:4);
   visibleCount=pager?(batchEnds[0]||0):count;

  }
  mosaic.classList.toggle('compact-gallery',count<=3);
  mosaic.classList.toggle('expanded-gallery',count>3);
  mosaic.hidden=count===0;
  empty.hidden=count!==0;
  renderBatch();
  if(animate&&changed)staggerReveal(tiles);
  previousCategory=category;
  for(const filter of filters){
   if(filter.dataset.categoryFilter===category)filter.setAttribute('aria-current','true');
   else filter.removeAttribute('aria-current');
  }
 }
 for(const link of filters)link.addEventListener('click',e=>{
  if(e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  const category=link.dataset.categoryFilter;
  const hash=category==='all'?'#work':'#work-'+category;
  if(location.hash!==hash)history.pushState(null,'',hash);
  applyFilter(true);
  if(link.closest('.work-dropdown')){work.querySelector('[data-category-filter="'+category+'"]')?.focus({preventScroll:true});work.scrollIntoView({block:'nearest'});}
 });
 window.addEventListener('hashchange',applyFilter);
 window.addEventListener('popstate',applyFilter);
 galleryController={
  count:()=>visibleCount,category:()=>previousCategory,
  restore(snapshot){
   if(previousCategory!==snapshot.category&&snapshot.category)applyFilter();
   const index=matching.findIndex(tile=>sameProject(tile.href,snapshot.project));
   if(index<0)return null;
   const desired=Math.max(index+1,Number(snapshot.count)||0,visibleCount);
   visibleCount=pager?(batchEnds.find(end=>end>=desired)||matching.length):matching.length;
   renderBatch();
   return matching[index];
  }
 };
 applyFilter();
 const snapshot=returnSnapshot();
 if(snapshot){
  restoreGallery(snapshot);
  // Complete anchor/layout positioning before first draw. Do not repeat on
  // ordinary pageshow, which can arrive after a visitor has started scrolling.
  window.requestAnimationFrame?.(()=>restoreGallery(snapshot));
 }
 window.addEventListener('pageshow',event=>{
  if(!event?.persisted)return;
  const saved=returnSnapshot({persisted:true});
  if(saved){restoreGallery(saved);window.requestAnimationFrame?.(()=>{restoreGallery(saved);playFallbackFrame()})}
 });
}


// Local scrolling controls never hijack the page's vertical scroll or touch gestures.
for(const strip of document.querySelectorAll('.horizontal-gallery')){
 const frame=strip.parentElement?.classList.contains('scroll-gallery-frame')?strip.parentElement:null;
 const controls=(frame||strip).nextElementSibling;
 if(!controls?.classList.contains('gallery-controls'))continue;
 const [previous,next]=controls.querySelectorAll('button');
 function update(){
  const remaining=strip.scrollWidth-strip.clientWidth;
  controls.hidden=remaining<=2;
  previous.disabled=strip.scrollLeft<=2;
  next.disabled=remaining<=2||strip.scrollLeft>=remaining-2;
  frame?.classList.toggle('can-scroll-left',remaining>2&&!previous.disabled);
  frame?.classList.toggle('can-scroll-right',remaining>2&&!next.disabled);
 }
 for(const button of [previous,next])button.addEventListener('click',()=>{
  strip.scrollBy({left:Number(button.dataset.galleryDirection)*Math.max(120,strip.clientWidth*.8),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 });
 let scheduled=false;
 function scheduleUpdate(){
  if(scheduled)return;
  scheduled=true;
  requestAnimationFrame(()=>{scheduled=false;update()});
 }
 strip.addEventListener('scroll',scheduleUpdate,{passive:true});
 strip.addEventListener('keydown',event=>{
  if(event.target!==strip||!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();
  (event.key==='ArrowLeft'?previous:next).click();
 });
 for(const img of strip.querySelectorAll('img'))img.addEventListener('load',scheduleUpdate);
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(scheduleUpdate);observer.observe(strip);for(const figure of strip.children)observer.observe(figure);}
 window.addEventListener('resize',scheduleUpdate);
 update();
}


// Animate normal internal document navigation only. Hash filters, external
// links, downloads, new tabs and reduced-motion preferences retain native behavior.
const transitionCover=document.querySelector('.page-transition');
if(transitionCover){
 const root=document.documentElement;
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let leaving=false,pendingNavigation=null,coverTimeout;
 const finishCover=()=>{
  if(!pendingNavigation)return;
  const target=pendingNavigation;pendingNavigation=null;
  window.clearTimeout?.(coverTimeout);
  location.assign(target);
 };
 transitionCover.addEventListener?.('animationend',event=>{
  if(event.target===transitionCover&&event.animationName==='page-cover')finishCover();
 });
 const normalizePage=pathname=>pathname.replace(/\/index\.html$/,'/');
 document.addEventListener('click',event=>{
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
  const link=event.target?.closest?.('a[href]');
  if(!link||link.hasAttribute('download')||(link.target&&link.target!=='_self'))return;
  let destination,current;
  try{current=new URL(location.href);destination=new URL(link.href,current)}catch{return}
  if(!['http:','https:','file:'].includes(destination.protocol)||destination.origin!==current.origin||destination.protocol!==current.protocol)return;
  if(!destination.pathname.endsWith('.html')&&!destination.pathname.endsWith('/'))return;
  if(normalizePage(destination.pathname)===normalizePage(current.pathname)&&destination.search===current.search)return;
  // Project routes are deliberately curtain-free. Native snapshots enhance
  // matching artwork where supported; every other browser simply navigates.
  if(projectNavigation(current,destination)){
   if(leaving){event.preventDefault();return}
   const artwork=sharedArtwork(destination.href);
   if(document.body?.classList.contains('gallery-home')){
    const tile=link.closest?.('.gallery-tile');
    if(tile)rememberArtwork(artwork||tile.querySelector('.gallery-art')||tile,destination);
   }else if(document.body?.classList.contains('project-page')&&link.classList?.contains('back')){
    const saved=rememberedArtwork();
    if(saved&&sameProject(saved.project,current.href)&&sameEntry(saved.home,destination.href)){
     try{window.sessionStorage.setItem(returnKey,JSON.stringify(saved))}catch{}
    }
   }
   if(!reducedMotion.matches){
    setProjectArrival(destination);
    if(!nativeMotion())rememberFrame(artwork,destination);
   }
   return;
  }
  if(document.body?.classList.contains('gallery-home'))persistGallery(null);
  if(reducedMotion.matches)return;
  event.preventDefault();
  if(leaving)return;
  leaving=true;
  root.classList.remove('page-returned');
  root.classList.add('page-leaving');
  pendingNavigation=destination.href;
  // Navigate only when the curtain actually covers the viewport. A timeout
  // prevents an interrupted or disabled CSS animation from trapping visitors.
  const mobile=window.matchMedia('(max-width: 650px)').matches;
  const cssDuration=window.getComputedStyle?.(root).getPropertyValue('--curtain-out').trim();
  const duration=cssDuration?parseFloat(cssDuration)*(cssDuration.endsWith('ms')?1:1000):(mobile?300:380);
  coverTimeout=window.setTimeout(finishCover,duration+100);
 });
 // When the browser restores the old page from its back/forward cache,
 // remove the outgoing cover so it cannot hide or block the restored page.
 window.addEventListener('pageshow',event=>{
  leaving=false;pendingNavigation=null;window.clearTimeout?.(coverTimeout);
  root.classList.remove('page-leaving');
  if(event?.persisted)root.classList.add('page-returned');
 });
 // Non-native browsers cannot expose the destination of system Back in
 // advance. A return frame is useful only for the originating home entry.
 window.addEventListener('pagehide',()=>{
  if(!document.body?.classList.contains('project-page')||nativeMotion()||motionReduced())return;
  const saved=rememberedArtwork();
  if(saved&&sameProject(saved.project,location.href)){
   try{rememberFrame(document.querySelector('.artwork-hero[data-motion-project]'),new URL(saved.home))}catch{}
  }
 });
 // Preserve the originating category on the project back link.
 const memory=rememberedArtwork();
 const back=document.querySelector('.project-page .back');
 if(back&&memory){
  try{
   const saved=new URL(memory.home),project=new URL(memory.project),current=new URL(location.href);
   if(sameProject(project.href,current.href)&&sameDirectory(saved,current))back.href=saved.href;
  }catch{}
 }
 window.requestAnimationFrame?.(()=>{
  playFallbackFrame();
  if(root.classList.contains('shared-motion')||root.classList.contains('fallback-motion')||motionReduced()||document.body?.classList.contains('project-page'))return;
  const items=[...document.querySelectorAll('.gallery-intro > div,.case-head > *, .meta > *, .artwork-hero,.resume-header > *, .resume-section')];
  staggerReveal(items,root.classList.contains('project-arrival')?0:220);
 });
}

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initPortfolio,{once:true});else initPortfolio();
