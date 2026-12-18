// DOM/state smoke check; does not replace browser visual inspection.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
class MockNode {
  constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.style={};this.dataset={};this.events={};this.className='';this.clientWidth=820;this.clientHeight=490;this.scrollTop=0;this.hidden=false;this.disabled=false;this._text='';}
  set textContent(x){this._text=String(x);this.children=[];}
  get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
  get classList(){return {toggle:(c,b)=>{let t=new Set(this.className.split(/\s+/));if(b)t.add(c);else t.delete(c);this.className=[...t].join(' ');},add:c=>{this.className+=' '+c;}};}
  setAttribute(k,v){this.attrs[k]=String(v);if(k==='class')this.className=String(v);if(k==='disabled')this.disabled=true;if(k==='hidden')this.hidden=true;if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=String(v);}
  getAttribute(k){return this.attrs[k]??null;}
  append(...nodes){for(let n of nodes){if(!(n instanceof MockNode)){const t=new MockNode('#text');t.textContent=n;n=t;}n.parent=this;this.children.push(n);}}
  replaceChildren(...n){this.children=[];this._text='';this.append(...n);}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
  addEventListener(k,f){(this.events[k]??=[]).push(f);}
  click(){if(!this.disabled)for(const f of this.events.click||[])f({});}
  querySelectorAll(sel){const all=[];const m=/^\[([^=\]]+)(?:=([^\]]+))?\]$/.exec(sel);const matches=n=>sel.startsWith('.')?n.className.split(/\s+/).includes(sel.slice(1)):m?Object.hasOwn(n.attrs,m[1])&&(!m[2]||n.attrs[m[1]]===m[2]):n.tagName===sel;const walk=n=>{for(const c of n.children){if(matches(c))all.push(c);walk(c);}};walk(this);return all;}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
globalThis.Node=MockNode;
globalThis.document={body:new MockNode('body'),createElement:t=>new MockNode(t),createElementNS:(_,t)=>new MockNode(t),createTextNode:t=>{const n=new MockNode('#text');n.textContent=t;return n;}};
globalThis.window={addEventListener(){},location:{search:''},parent:null};window.parent=window;
const {mountTangScene}=await import('../src/components/tangDressingScene.js');
const {getState,applyMakeupState}=await import('../src/store/tangStore.js');
const {makeupByCategory,tangMakeups,resolveLayers}=await import('../src/data/tangMakeups.js');
const {makeupKnowledge,toolKnowledge}=await import('../src/data/tangKnowledge.js');
const {toolSummaries}=await import('../src/data/tangToolSummaries.js');
const {tangTools}=await import('../src/data/tangTools.js');
const scene=mountTangScene(document.body);
const clickTool=id=>document.body.querySelector('[data-tool-shortcut='+id+']').click();
const clickOption=id=>document.body.querySelector('[data-makeup='+id+']').click();
const original=scene.stage.style.transform;
assert.equal(document.body.querySelectorAll('.fixed-panel').length,3);
for(const tool of tangTools){clickTool(tool.id);assert.equal(getState().drawer.toolId,tool.id);assert.ok(document.body.querySelector('.fixed-tool').textContent.includes(toolKnowledge[tool.id].title));assert.equal(scene.stage.style.transform,original);assert.ok(document.body.querySelector('.fixed-tool').textContent.includes(toolSummaries[tool.id]));assert.ok(toolSummaries[tool.id].length<=100);assert.ok(!document.body.textContent.includes('暂无'));}
clickTool('TANG_T004');clickOption('TANG_V2_M002');assert.ok(document.body.querySelector('.fixed-knowledge').textContent.includes('桃花妆'));assert.equal(getState().makeup.blush,'TANG_V2_M002');
clickTool('TANG_T009');assert.ok(document.body.querySelector('.hair-lock'));assert.equal(document.body.querySelectorAll('[data-group]').length,4);for(const key of ['flower','comb','buyao','hairpin']){document.body.querySelector('[data-group='+key+']').click();assert.equal(document.body.querySelectorAll('[data-makeup]').filter(o=>o.disabled).length,makeupByCategory[key].length);} 
document.body.querySelector('.hair-lock__button').click();assert.equal(getState().drawer.toolId,'TANG_T008');
const hair=makeupByCategory.hair[0].id;clickOption(hair);
clickTool('TANG_T009');assert.equal(document.body.querySelectorAll('.hair-lock').length,0);
document.body.querySelector('[data-group=flower]').click();const accessory=makeupByCategory.flower[0].id;clickOption(accessory);assert.equal(getState().makeup.flower,accessory);
assert.ok(resolveLayers(getState().makeup).some(o=>o.key==='flower'));
clickTool('TANG_T008');clickOption(hair);assert.equal(getState().makeup.hair,null);assert.equal(getState().makeup.flower,null);
applyMakeupState({flower:accessory});assert.equal(getState().makeup.flower,null);
clickTool('TANG_T002');assert.equal(document.body.querySelectorAll('[data-group]').length,2);document.body.querySelector('[data-group=eye]').click();assert.equal(document.body.querySelectorAll('[data-makeup]').length,makeupByCategory.eye.length);clickOption(makeupByCategory.eye[0].id);assert.equal(getState().makeup.eye,makeupByCategory.eye[0].id);document.body.querySelector('[data-group=eyebrow]').click();assert.equal(document.body.querySelectorAll('[data-makeup]').length,makeupByCategory.eyebrow.length);clickOption('TANG_V2_M008');const oldtext=document.body.querySelector('.fixed-knowledge').textContent;clickOption('TANG_V2_M008__2');assert.notEqual(document.body.querySelector('.fixed-knowledge').textContent,oldtext);
assert.equal(scene.stage.style.transform,original);
clickTool('TANG_T006');for(const key of ['huadian','mianye','xiehong']){document.body.querySelector('[data-group='+key+']').click();assert.equal(document.body.querySelectorAll('[data-makeup]').length,makeupByCategory[key].length);clickOption(makeupByCategory[key][0].id);assert.ok(!document.body.textContent.includes('暂无'));}
for(const option of tangMakeups){
  assert.ok(makeupKnowledge[option.id],option.id);
  for(const src of [option.assetPath,...Object.values(option.variants||{})])assert.ok(existsSync(fileURLToPath(new URL('../'+src,import.meta.url))),src);
}
for(const k of [...Object.values(makeupKnowledge),...Object.values(toolKnowledge)])for(const i of [...(k.images||[]),...(k.chapters||[]).flatMap(c=>c.images||[])])if(i.src)assert.ok(existsSync(fileURLToPath(new URL('../'+i.src,import.meta.url))),i.src);
await import('../src/finale/main.js');
const entries=window.TZL_TANG.selectedArchives({base:'powder',blush:'TANG_V2_M002',hair,flower:accessory});
assert.equal(entries.length,4);assert.ok(entries.every(e=>e.intro.length));assert.ok(entries.flatMap(e=>e.images).every(i=>i.src.startsWith('vanity/')));
assert.equal(window.TZL_TANG.selectedArchives({base:'bare',flower:accessory}).length,0);
console.log('PASS: 10妆具、86选项（含素颜）、全部图层及史料路径、固定画面、发饰锁定、换妆史料更新、结篇档案');
