// The native scroll position remains the source of truth, including Back and anchors.
const root=document.documentElement;
const desktop=matchMedia('(min-width:651px) and (hover:hover) and (pointer:fine)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const hero=document.querySelector('.artwork-hero');
const lightbox=document.querySelector('.lightbox');
const veil=document.createElement('div');
veil.className='scroll-veil';
veil.setAttribute('aria-hidden','true');
document.body.append(veil);
let Lenis,smooth,library,frame,away=false,heroTop=0,heroHeight=0,travel=0;

function update(){
 frame=0;
 const y=Math.max(0,scrollY),range=innerWidth<=650?64:120;
 const opacity=Math.min(1,Math.max(0,(travel-y)/range));
 if(veil.style.opacity!==String(opacity))veil.style.opacity=opacity;
 if(hero&&!reduced.matches){
  const offset=Math.round(Math.max(0,Math.min(y-heroTop,heroHeight))*(desktop.matches ? .055 : .025));
  hero.style.setProperty('--art-shift',offset+'px');
 }
}
function queue(){if(!frame)frame=requestAnimationFrame(update)}
function measure(){
 travel=root.scrollHeight-innerHeight;
 if(hero){heroHeight=hero.offsetHeight;heroTop=hero.offsetTop}
 queue();
}
function sync(){
 const enabled=desktop.matches&&!reduced.matches&&!away;
 if(!enabled){smooth?.destroy();smooth=null}
 else if(!smooth){
  if(!Lenis){
   library??=import('./lenis.js').then(module=>{Lenis=module.default;sync()}).catch(err=>console.warn("Native scroll fallback",err));
   return;
  }
  smooth=new Lenis({
   autoRaf:true,lerp:.145,smoothWheel:true,syncTouch:false,stopInertiaOnNavigate:true,
   virtualScroll:({deltaX,deltaY,event})=>!event.shiftKey&&Math.abs(deltaY)>Math.abs(deltaX),
   prevent:node=>node.matches('.lightbox,.horizontal-gallery,.category-filters,.lab-stage,video')
  });
 }
 if(smooth){
  if(lightbox&&!lightbox.hidden)smooth.stop();
  else if(smooth.isStopped)smooth.start();
 }
 if(reduced.matches)hero?.style.removeProperty('--art-shift');
 measure();
}
if(lightbox)new MutationObserver(sync).observe(lightbox,{attributes:true,attributeFilter:['hidden']});
if(window.ResizeObserver)new ResizeObserver(measure).observe(document.body);
desktop.addEventListener('change',sync);
reduced.addEventListener('change',sync);
addEventListener('scroll',queue,{passive:true});
addEventListener('resize',measure);
addEventListener('pagehide',()=>{away=true;sync()});
addEventListener('pageshow',()=>{away=false;sync()});
sync();
