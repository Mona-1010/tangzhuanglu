import { toolKnowledge } from '../data/tangKnowledge.js';
import { drawerHead, evidenceFigure, paragraphs } from './drawerParts.js';
import { el } from '../utils/dom.js';
export function renderToolIntro({tool,actions}) {
 const k=toolKnowledge[tool.id];
 return el('div',{style:{display:'contents'}},[drawerHead({onClose:actions.close}),el('div',{class:'drawer__body'},[el('div',{class:'drawer__scroll'},[el('h2',{class:'title-lg',text:tool.name}),el('div',{class:'rule'}),...(k?.chapters||[]).map(c=>el("section",{class:"knowledge-section"},[el("h3",{class:"knowledge-section__title",text:c.title}),...paragraphs(c.content)])),...(k?.images||[]).map(i=>evidenceFigure({src:i.src,title:i.title||i.name}))])])]);
}
