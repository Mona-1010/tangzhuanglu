import { SCENE } from '../data/tangSceneLayout.js';
import { makeupById, makeupGroups, makeupByCategory, resolveLayers, tangMakeups, thumbTransform } from '../data/tangMakeups.js';
import { tangTools, toolById } from '../data/tangTools.js';
import { toolKnowledge, makeupKnowledge, PERIOD_TITLE_CATEGORY } from '../data/tangKnowledge.js';
import { toolSummaries } from '../data/tangToolSummaries.js';
import { setActiveGroup, getState, isPristine, isSelected, openTool, resetMakeup, selectMakeup, subscribe } from '../store/tangStore.js';
import { createMirrorPortrait } from './mirrorPortrait.js';
import { createToolHotspots } from './toolHotspots.js';
import { evidenceFigure, paragraphs } from './drawerParts.js';
import { finishDressing, persistMakeup, restoreMakeup } from '../state/tangExternal.js';
import { el } from '../utils/dom.js';

const ACCESSORY = new Set(['flower','comb','buyao','hairpin']);

function makePanel(tag, cls, title) {
  const content=el('div',{class:'fixed-panel__content'});
  const panel=el(tag,{class:'fixed-panel '+cls,'aria-label':title},[
    el('header',{class:'fixed-panel__head'},[el('h2',{text:title})]),content
  ]);
  return {panel,content};
}

function imageNodes(images=[]) {
  const seen=new Set();
  return images.filter(i=>i.src&&!seen.has(i.src)&&seen.add(i.src)).map(i=>evidenceFigure({
    src:i.src,title:i.title||i.name,meta:[i.institution].filter(Boolean),url:i.url
  }));
}

function sections(items=[]) {
  return items.map(s=>el('section',{class:'knowledge-section'},[
    (s.heading||s.title)?el('h3',{class:'knowledge-section__title',text:s.heading||s.title}):null,
    ...paragraphs(s.text||s.content)
  ]));
}

function thumb(option, group) {
  const box=group.thumb;
  const t=thumbTransform(option.assetPath,box);
  const wrap=el('span',{class:'opt__thumb',style:{width:box.w+'px',height:box.h+'px'}});
  if(t) wrap.append(el('img',{src:option.assetPath,alt:'',draggable:'false',loading:'lazy',decoding:'async',
    style:{width:t.meta.w+'px',height:t.meta.h+'px',transform:'translate('+t.tx+'px,'+t.ty+'px) scale('+t.k+')'}}));
  return wrap;
}

export function mountTangScene(root=document.body) {
  const workspace=el('main',{class:'fixed-workspace'});
  const left=makePanel('aside','fixed-knowledge','妆容介绍 · 史料');
  const right=makePanel('aside','fixed-options','梳妆选项');
  const groupTabs=el('div',{class:'fixed-group-tabs','aria-label':'妆饰分类'});
  right.panel.querySelector('.fixed-panel__head').append(groupTabs);
  const bottom=makePanel('section','fixed-tool','妆具介绍');
  const center=el('section',{class:'fixed-center','aria-label':'镜前梳妆'});
  const sceneHost=el('div',{class:'fixed-scene-host'});
  const stage=el('div',{class:'stage','aria-label':'唐代梳妆台场景'});
  stage.append(el('img',{class:'stage__bg',src:SCENE.background,alt:'唐代梳妆台与铜镜',draggable:'false',fetchpriority:'high'}));
  const portrait=createMirrorPortrait(); stage.append(portrait.el);
  const hotspots=createToolHotspots({onSelect:openTool});
  stage.append(hotspots.el); sceneHost.append(stage);
  const toolButtons=tangTools.map(t=>el('button',{type:'button',class:'tool-shortcut','data-tool-shortcut':t.id,
    'aria-pressed':'false',text:t.name,onclick:()=>openTool(t.id)}));
  const tools=el('div',{class:'fixed-tool-shortcuts','aria-label':'选择妆具'},toolButtons);
  const mobileWarning=el('button',{type:'button',class:'mobile-hair-warning',hidden:true,text:'！尚未绾髻，请先选择发髻 →',onclick:()=>openTool('TANG_T008')});
  const reset=el('button',{type:'button',class:'fixed-action',text:'卸妆',onclick:resetMakeup});
  const finish=el('button',{type:'button',class:'fixed-action fixed-primary',text:'妆成入镜 →',onclick:()=>{
    if(finish.disabled)return;
    finish.disabled=true;finishDressing({delay:0});
  }});
  const actions=el('div',{class:'fixed-actions'},[
    el('span',{class:'fixed-hint',text:'点击画中妆具，或使用下方名称选择。'}),
    el('div',{class:'fixed-action-group'},[reset,finish])
  ]);
  center.append(actions,sceneHost,tools,mobileWarning,bottom.panel);
  workspace.append(left.panel,center,right.panel);root.append(workspace);
  function fitScene() {
    const w=sceneHost.clientWidth,h=sceneHost.clientHeight;
    const k=Math.min(w/SCENE.width,h/SCENE.height);
    if(k>0) stage.style.transform='translate('+((w-SCENE.width*k)/2)+'px,'+((h-SCENE.height*k)/2)+'px) scale('+k+')';
  }
  if(window.ResizeObserver) new ResizeObserver(fitScene).observe(sceneHost);
  window.addEventListener('resize',fitScene);fitScene();

  let lastTool=null,lastEvidence='', lastOptionTool=null,lastGroup=null,lastHair=null;
  function toolImages(k) {return [...(k?.images||[]),...(k?.chapters||[]).flatMap(c=>c.images||[])];}
  function renderTool(tool) {
    bottom.content.replaceChildren();
    if(!tool) {bottom.content.append(el('p',{class:'fixed-empty',text:'点击妆台上的任意妆具，查看它的形制、用途与工艺。'}));return;}
    const k=toolKnowledge[tool.id];
    bottom.content.append(el('h3',{class:'fixed-title',text:k?.title||tool.fullName}));
    bottom.content.append(...paragraphs(toolSummaries[tool.id]||k?.intro||tool.intro));
  }

  function renderEvidence(tool,state) {
    const entry=state.knowledge.makeupId?makeupKnowledge[state.knowledge.makeupId]:null;
    const k=tool?toolKnowledge[tool.id]:null;
    const key=tool?.id+'|'+(state.knowledge.makeupId||'');
    if(lastEvidence===key)return;
    lastEvidence=key;
    left.content.replaceChildren();
    if(!tool){left.content.append(el('p',{class:'fixed-empty',text:'选择妆具后查看对应史料；选择具体妆饰后，自动显示其介绍及图像。'}));return;}
    if(entry&&entry.name!=='素颜') {
      left.content.append(el('h3',{class:'fixed-title',text:entry.name}));
      if(entry.category===PERIOD_TITLE_CATEGORY&&entry.period)left.content.append(el('p',{class:'fixed-period',text:entry.period}));
      left.content.append(...sections(entry.intro||[]),...imageNodes(entry.images||[]));
    } else {
      left.content.append(el('h3',{class:'fixed-title',text:tool.name}));
      const figs=imageNodes(toolImages(k));
      left.content.append(...figs);
      if(tool.hasMakeup)left.content.append(el('p',{class:'fixed-empty'+(figs.length?' fixed-small':''),text:'选择右侧妆饰，即可查看该样式的史料介绍。'}));
    }
    left.content.scrollTop=0;
  }

  function renderChoices(tool,state) {
    const hair=Boolean(state.makeup.hair);
    const groups=tool?.groups||[];
    const activeGroup=groups.includes(state.drawer.activeGroup)?state.drawer.activeGroup:groups[0]||null;
    if(lastOptionTool===tool?.id&&lastGroup===activeGroup&&lastHair===hair) {
      for(const b of right.content.querySelectorAll('[data-makeup]')){
        const o=makeupById.get(b.dataset.makeup),active=isSelected(o.category,o,state.makeup);
        b.classList.toggle('is-on',active);b.setAttribute('aria-pressed',String(active));
      }
      return;
    }
    const oldScroll=lastOptionTool===tool?.id&&lastGroup===activeGroup?right.content.scrollTop:0;
    lastOptionTool=tool?.id;lastGroup=activeGroup;lastHair=hair;
    groupTabs.replaceChildren();
    if(groups.length>1){
      for(const key of groups){
        const active=key===activeGroup;
        groupTabs.append(el('button',{type:'button',class:'fixed-group-tab'+(active?' is-active':''),'data-group':key,'aria-pressed':String(active),text:makeupGroups[key].tab,onclick:()=>setActiveGroup(key)}));
      }
    }
    right.content.replaceChildren();
    if(!tool){right.content.append(el('p',{class:'fixed-empty',text:'点击妆具后，这里将列出可选择的妆饰。'}));return;}
    if(!tool.hasMakeup){right.content.append(el('h3',{class:'fixed-title',text:tool.name}),el('p',{class:'fixed-empty',text:'这件器物仅供观察。点击其他妆具即可开始梳妆。'}));return;}
    const locked=tool.id==='TANG_T009'&&!hair;
    if(locked)right.content.append(el('div',{class:'hair-lock',role:'alert'},[
      el('strong',{text:'！请先选择发髻'}),
      el('p',{text:'尚未绾髻，暂不能佩戴任何发饰。'}),
      el('button',{type:'button',class:'hair-lock__button',text:'前往选择发髻 →',onclick:()=>openTool('TANG_T008')})
    ]));
    for(const key of activeGroup?[activeGroup]:[]){
      const group=makeupGroups[key];
      const groupPanel=el('section',{class:'fixed-choice-group'});
      if(groups.length===1)groupPanel.append(el('h3',{class:'fixed-group-heading',text:group.tab}));
      const options=el('div',{class:'fixed-option-list'+(group.layout==='grid'?' fixed-option-list--grid':'')});
      for(const o of makeupByCategory[key]||[]){
        const active=isSelected(key,o,state.makeup),disabled=ACCESSORY.has(key)&&!hair;
        options.append(el('button',{type:'button',class:'opt fixed-option'+(active?' is-on':''),'data-makeup':o.id,
          'aria-pressed':String(active),disabled:disabled,title:disabled?'请先选择发髻':o.name,
          onclick:()=>selectMakeup(o.id)},[thumb(o,group),el('span',{class:'opt__name',text:o.name}),el('span',{class:'opt__mark'})]));
      }
      groupPanel.append(options);right.content.append(groupPanel);
    }
    right.content.scrollTop=oldScroll;
  }

  function render(state){
    portrait.update(state.makeup);
    const tool=toolById.get(state.drawer.toolId);
    const id=tool?.id||null;
    if(lastTool!==id){lastTool=id;renderTool(tool);}
    renderEvidence(tool,state);renderChoices(tool,state);
    for(const b of toolButtons){const selected=b.dataset.toolShortcut===id;b.classList.toggle('is-active',selected);b.setAttribute('aria-pressed',String(selected));}
    for(const h of hotspots.el.querySelectorAll('[data-tool]')){h.classList.toggle('is-active',h.dataset.tool===id);h.setAttribute('aria-pressed',String(h.dataset.tool===id));}
    reset.disabled=isPristine(state.makeup);
    mobileWarning.hidden=!(id==='TANG_T009'&&!state.makeup.hair);
    if(window.parent!==window&&window.TZLState)window.parent.postMessage({type:'tang:state',payload:window.TZLState.encode(state.makeup)},'*');
  }
  restoreMakeup();subscribe(render);persistMakeup();
  openTool('TANG_T001');
  return {stage};
}
