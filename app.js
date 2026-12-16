// Native cross-document motion is opt-in per matching artwork. Register before
// the document's first rendering opportunity; ordinary DOM work waits for ready.
const motionRoot=document.documentElement;
const normalPath=pathname=>pathname.replace(/\/index\.html$/,'/');
// Artwork navigation stays curtain-free; About always uses the curtain.
const projectPath=pathname=>/\/(?!index\.html$|about\.html$)[a-z0-9-]+\.html$/i.test(pathname);
const sameDirectory=(a,b)=>a.origin===b.origin&&
 normalPath(a.pathname).replace(/[^/]+$/,'')===normalPath(b.pathname).replace(/[^/]+$/,'');
const aboutPath=pathname=>/\/about\.html$/i.test(pathname);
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
 if(document.body?.classList.contains('project-page')&&there===here.replace(/[^/]+$/,''))
  return document.querySelector('.artwork-hero[data-motion-project]');
 return null;
}
const memoryKey='portfolio-artwork-return';
function rememberedArtwork(){
 try{return JSON.parse(window.sessionStorage.getItem(memoryKey)||'null')}catch{return null}
}
function rememberArtwork(el,destination){
 try{window.sessionStorage.setItem(memoryKey,JSON.stringify({
  project:destination.href,home:location.href,top:window.scrollY,
  image:el.querySelector?.('img')?.currentSrc||el.querySelector?.('img')?.src||''
 }))}catch{}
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
 const el=nativeMotion()?sharedArtwork(window.navigation.activation?.from?.url):null;
 if(!el){vt.skipTransition();return}
 if(document.body.classList.contains('gallery-home')&&!inViewport(el)){
  // Restore the selected artwork into view, not just the top of a long grid.
  const memory=rememberedArtwork();
  if(memory&&memory.home===location.href)window.scrollTo({top:memory.top,behavior:'instant'});
  if(!inViewport(el))el.scrollIntoView({block:'center',behavior:'instant'});
 }
 if(!inViewport(el)){vt.skipTransition();return}
 markShared(el);
 motionRoot.classList.add('shared-arrival');
 vt.finished.then(()=>clearShared(el),()=>clearShared(el));
});
const motionReduced=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const frameKey='portfolio-motion-frame';
function rememberFrame(el,destination){
 if(!el||!inViewport(el))return;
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
 if(!frame||motionReduced()||nativeMotion()||frame.destination!==location.href||Math.abs(frame.viewport-window.innerWidth)>40)return;
 const el=sharedArtwork(frame.from);
 if(!el||!document.body?.appendChild)return;
 if(document.body.classList.contains('gallery-home')&&!inViewport(el)){
  const memory=rememberedArtwork();
  if(memory?.home===location.href)window.scrollTo({top:memory.top,behavior:'instant'});
  if(!inViewport(el))el.scrollIntoView({block:'center',behavior:'instant'});
 }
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
 const visible=elements.filter(el=>!el.hidden&&el.animate&&inViewport(el)).slice(0,8);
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
  const span=items[i].classList?.contains('feature')?2:1;
  if(used+span>columns){
   if(row===3){ends.push(i);row=1}else row++;
   used=0;
  }
  used+=span;
 }
 if(items.length)ends.push(items.length);
 return ends;
}
function initPortfolio(){
// Discourage casual saving of public artwork. Do not block ordinary browser controls,
// keyboard navigation, touch scrolling, or the image lightbox.
function discourageArtworkSaving(event){
 if(event.target?.closest?.('[data-protected-artwork],.gallery-art,.artwork-hero'))event.preventDefault();
}
document.addEventListener('contextmenu',discourageArtworkSaving);
document.addEventListener('dragstart',discourageArtworkSaving);
document.addEventListener('copy',discourageArtworkSaving);

const lightbox=document.querySelector('.lightbox');
if(lightbox){
 const picture=lightbox.querySelector('img');
 const close=lightbox.querySelector('button');
 let previous;
 function open(img){previous=img;picture.src=img.currentSrc||img.src;picture.alt=img.alt;lightbox.hidden=false;document.body.style.overflow='hidden';close.focus();}
 function dismiss(){lightbox.hidden=true;document.body.style.overflow='';picture.removeAttribute('src');previous?.focus();}
 document.querySelectorAll('.gallery img,.character-grid img,.artwork-hero img').forEach(img=>{img.tabIndex=0; img.setAttribute('role','button');img.setAttribute('aria-label','Enlarge '+img.alt);img.addEventListener('click',()=>open(img));img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(img)}})});
 lightbox.addEventListener('click',dismiss);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!lightbox.hidden)dismiss()});
}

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
  const finish=()=>tile.classList.remove('is-art-loading');
  img.addEventListener('load',finish,{once:true});
  img.addEventListener('error',finish,{once:true});
  img.src=img.dataset.src;
  if(img.complete)finish();
 }
 function renderBatch(){
  const admitted=new Set(matching.slice(0,visibleCount));
  for(const tile of tiles){
   tile.hidden=!admitted.has(tile);
   if(!tile.hidden)loadTile(tile);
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
  batchEnds=galleryBatchEnds(matching,mobile?.matches?2:4);
  visibleCount=batchEnds.find(end=>end>=visibleCount)||matching.length;
  renderBatch();
 }
 mobile?.addEventListener?.('change',resizeBatches);
 function applyFilter(animate=false){
  const match=location.hash.match(/^#work-(.+)$/);
  const category=match&&allowed.has(match[1])?match[1]:'all';
  matching=tiles.filter(el=>category==='all'||el.dataset.projectCategories.split(' ').includes(category));
  const count=matching.length;
  const changed=previousCategory!==category;
  if(changed){
   batchEnds=galleryBatchEnds(matching,mobile?.matches?2:4);
   visibleCount=pager?(batchEnds[0]||0):count;
   // Returning to a project opened from a later batch must restore that
   // batch before the shared-element snapshot and scroll restoration.
   if(previousCategory===undefined&&pager){
    try{
     const memory=rememberedArtwork();
     const from=window.navigation?.activation?.from?.url||document.referrer;
     if(memory&&memory.home===location.href&&from&&new URL(from).pathname===new URL(memory.project).pathname){
      const index=matching.findIndex(tile=>new URL(tile.href).pathname===new URL(memory.project).pathname);
      if(index>=visibleCount)visibleCount=batchEnds.find(end=>end>index)||count;
     }
    }catch{}
   }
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
 applyFilter();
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
 strip.addEventListener('scroll',update,{passive:true});
 strip.addEventListener('keydown',event=>{
  if(event.target!==strip||!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();
  (event.key==='ArrowLeft'?previous:next).click();
 });
 for(const img of strip.querySelectorAll('img'))img.addEventListener('load',update);
 if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(update);observer.observe(strip);for(const figure of strip.children)observer.observe(figure);}
 window.addEventListener('resize',update);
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
  if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||reducedMotion.matches)return;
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
   setProjectArrival(destination);
   const artwork=sharedArtwork(destination.href);
   if(artwork&&document.body?.classList.contains('gallery-home'))rememberArtwork(artwork,destination);
   if(!nativeMotion())rememberFrame(artwork,destination);
   return;
  }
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
 // Preserve the originating category on the project back link.
 const memory=rememberedArtwork();
 const back=document.querySelector('.project-page .back');
 if(back&&memory){
  try{
   const saved=new URL(memory.home),project=new URL(memory.project),current=new URL(location.href);
   if(saved.origin===current.origin&&normalPath(project.pathname)===normalPath(current.pathname)&&saved.pathname.replace(/index\.html$/,'')===current.pathname.replace(/[^/]+$/,''))back.href=saved.href;
  }catch{}
 }
 window.requestAnimationFrame?.(()=>{
  playFallbackFrame();
  if(root.classList.contains('shared-motion')||root.classList.contains('fallback-motion')||motionReduced()||document.body?.classList.contains('project-page'))return;
  const items=[...document.querySelectorAll('.gallery-intro > div,.gallery-tile,.case-head > *, .meta > *, .artwork-hero,.resume-header > *, .resume-section')];
  staggerReveal(items,root.classList.contains('project-arrival')?0:220);
 });
}

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initPortfolio,{once:true});else initPortfolio();
