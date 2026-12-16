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
 function applyFilter(){
  const match=location.hash.match(/^#work-(.+)$/);
  const category=match&&allowed.has(match[1])?match[1]:'all';
  const matches=el=>category==='all'||el.dataset.projectCategories.split(' ').includes(category);
  for(const tile of tiles)tile.hidden=!matches(tile);
  const count=tiles.filter(tile=>!tile.hidden).length;
  mosaic.classList.toggle('compact-gallery',count<=3);
  mosaic.classList.toggle('expanded-gallery',count>3);
  mosaic.hidden=count===0;
  empty.hidden=count!==0;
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
  applyFilter();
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
