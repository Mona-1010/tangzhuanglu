// Bundle the site's named ES-module imports/exports into dependency-free classic scripts.
// 用法：node tools/build-local.mjs            → 依次打包下面 ENTRIES 中的全部入口
//       node tools/build-local.mjs src/x.js   → 只打包指定入口（输出名由 ENTRIES 决定）
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

// 两个离线入口：梳妆台本体、结篇页的展镜与导出
const ENTRIES=[
  {entry:'src/main.js',out:'src/site.bundle.js'},
  {entry:'src/finale/main.js',out:'src/jiepian.bundle.js'},
];

function bundle(entry,out){
  const modules=new Map();
  function visit(id){
   if(modules.has(id))return;
   let source=fs.readFileSync(path.join(root,id),'utf8');
   modules.set(id,'');
   const exports=[];
   source=source.replace(/^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"];?/gm,(_,names,spec)=>{
     const dep=path.posix.normalize(path.posix.join(path.posix.dirname(id),spec));visit(dep);
     return `const {${names}} = require(${JSON.stringify(dep)});`;
   });
   source=source.replace(/^export\s+(const|function|let|class)\s+(\w+)/gm,(_,type,name)=>{exports.push(name);return `${type} ${name}`;});
   if(/^\s*(import|export)\s/m.test(source))throw new Error('Unsupported syntax in '+id);
   modules.set(id,`function(require){\n${source}\nreturn {${exports.join(',')}};\n}`);
  }
  visit(entry);
  const output='/* Generated from the editable modules by tools/build-local.mjs. */\n(()=>{\nconst modules={\n'+[...modules].map(([id,fn])=>`${JSON.stringify(id)}:${fn}`).join(',\n')+'\n};\nconst cache={}; function require(id){return cache[id]||(cache[id]=modules[id](require));}\nrequire('+JSON.stringify(entry)+');\n})();\n';
  fs.writeFileSync(path.join(root,out),output);
  console.log(`Bundled ${modules.size} modules → ${out}`);
}

const only=process.argv[2];
const targets=only?ENTRIES.filter((item)=>item.entry===only||path.posix.basename(item.entry)===only):ENTRIES;
if(!targets.length){
  console.error('Unknown entry: '+only);
  process.exit(1);
}
for(const {entry,out} of targets) bundle(entry,out);
