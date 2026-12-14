import { MIRROR } from '../data/tangSceneLayout.js';
import { toolKnowledge } from '../data/tangKnowledge.js';
import { toolById, tangTools } from '../data/tangTools.js';
import { clear, el } from '../utils/dom.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,Math.max(a,b)));
const overlap=(a,b)=>Math.max(0,Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top));
export function createToolPreview({getFrame}){
 const panel=el('div',{class:'tool-preview',role:'tooltip','aria-hidden':'true'});
 let timer=null, active=null, last=null, pending=null, switchTimer=null, inside=false;
 function stop(){clearTimeout(timer);timer=null;}
 function cancelSwitch(){clearTimeout(switchTimer);switchTimer=null;pending=null;}
 function queueSwitch(){clearTimeout(switchTimer);if(!pending||inside)return;switchTimer=setTimeout(()=>{if(!pending||inside)return;const next=pending;cancelSwitch();open(next.id,next.rect);},220);}
 let previous=null, towardUntil=0;
 function distance(e,p){return Math.hypot(Math.max(p.left-e.clientX,0,e.clientX-p.right),Math.max(p.top-e.clientY,0,e.clientY-p.bottom));}
 function track(e){const p=panel.getBoundingClientRect();if(active&&!inside&&previous){const before=distance(previous,p),now=distance(e,p);if(now<before-0.5&&now<180){towardUntil=performance.now()+180;if(pending)queueSwitch();else if(timer){stop();timer=setTimeout(hide,240);}}}previous={clientX:e.clientX,clientY:e.clientY};}
 document.addEventListener('pointermove',track,{passive:true});
 function hide(){stop();cancelSwitch();inside=false;towardUntil=0;panel.classList.remove('is-open');panel.setAttribute('aria-hidden','true');active=null;}
 function scheduleHide(delay=240){if(inside)return;cancelSwitch();stop();timer=setTimeout(hide,delay);}
 function position(rect){
  if(!rect||!active)return; const f=getFrame();if(!f)return;
  const vw=innerWidth,vh=innerHeight,e=12;
  const box=(x,y,w,h)=>({left:f.left+x*f.scale,top:f.top+y*f.scale,width:w*f.scale,height:h*f.scale});
  const anchor=box(rect.x,rect.y,Math.max(rect.w||0,12),Math.max(rect.h||0,12));
  const mirror=box(MIRROR.box.x,MIRROR.box.y,MIRROR.box.width,MIRROR.box.height);
  const tools=tangTools.flatMap(t=>t.hotspots.filter(h=>h.shape!=='ring').map(h=>box(h.x,h.y,h.w,h.h)));
  const drawers=[...document.querySelectorAll('.drawer.is-open,.knowledge.is-open')].map(n=>n.getBoundingClientRect());
  const width=panel.offsetWidth,height=panel.offsetHeight,cx=anchor.left+anchor.width/2,cy=anchor.top+anchor.height/2,g=30;
  let candidates=[[anchor.left-width-g,cy-height/2],[anchor.left+anchor.width+g,cy-height/2],[cx-width/2,anchor.top-height-g],[cx-width/2,anchor.top+anchor.height+g]];
  let best=null;
  for(const [x,y] of candidates){const b={left:clamp(x,e,vw-width-e),top:clamp(y,54,vh-height-e),width,height}; const dist=Math.hypot(b.left+width/2-cx,b.top+height/2-cy);const score=overlap(b,anchor)*120+overlap(b,mirror)*35+drawers.reduce((s,d)=>s+overlap(b,d)*80,0)+tools.reduce((s,d)=>s+overlap(b,d)*10,0)+dist*8; if(!best||score<best.score)best={b,score};}
  panel.style.left=Math.round(best.b.left)+'px';panel.style.top=Math.round(best.b.top)+'px';
 }
 function open(id,rect){cancelSwitch();const tool=toolById.get(id),k=toolKnowledge[id];if(!tool)return;stop();last=rect; if(active!==id){active=id;clear(panel);const i=k?.images?.[0];panel.append(el('div',{class:'tool-preview__inner'},[el('h3',{class:'tool-preview__name',text:tool.name}),...(k?.chapters?.length?k.chapters.map(c=>el('section',{class:'knowledge-section'},[el('h4',{class:'knowledge-section__title',text:c.title}),el('p',{class:'tool-preview__text',text:c.content})])):[el('p',{class:'tool-preview__text',text:k?.intro||tool.intro})]),i?el('figure',{class:'tool-preview__figure'},[el('img',{src:i.src,alt:i.title||i.name,decoding:'async'}),el('figcaption',{},[el('span',{class:'tool-preview__cap',text:i.title||i.name})])]):null]));}
 position(rect);panel.scrollTop=0;panel.classList.add('is-open');panel.setAttribute('aria-hidden','false');}
 function show(id,rect){if(inside)return;if(!active){open(id,rect);return;}if(id===active){stop();cancelSwitch();return;}stop();pending={id,rect};queueSwitch();}
 panel.addEventListener('pointerenter',()=>{inside=true;stop();cancelSwitch();});panel.addEventListener('pointerleave',()=>{inside=false;scheduleHide(130);});panel.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});window.addEventListener('resize',()=>position(last));return {el:panel,show,scheduleHide,hide};
}
