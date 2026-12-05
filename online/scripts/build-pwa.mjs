import {readdir,readFile,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {Resvg} from '@resvg/resvg-js';
const dist='dist';
const svg=await readFile(join(dist,'icon.svg'),'utf8');
for(const size of [192,512]){
  const png=new Resvg(svg,{fitTo:{mode:'width',value:size}}).render().asPng();
  await writeFile(join(dist,'icon-'+size+'.png'),png);
}
async function walk(dir,base=''){
  const output=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=base+entry.name;
    if(entry.isDirectory())output.push(...await walk(join(dir,entry.name),path+'/'));
    else output.push(path);
  }
  return output;
}
const entries=(await walk(dist)).filter(p=>p!=='sw.js'&&!p.endsWith('.map')).sort();
const hash=createHash('sha256');
const list=[];
for(const path of entries){
  // Only release assets. No user files or dynamically supplied URLs.
  const bytes=await readFile(join(dist,path));hash.update(path+'\0');hash.update(bytes);list.push({path,bytes:bytes.length});
}
const template=await readFile('scripts/sw.template.js','utf8');hash.update(template);
const version=hash.digest('hex').slice(0,16);
const shell=entries.filter(p=>p==='index.html'||p==='manifest.webmanifest'||p.startsWith('icon')||(/^assets\/.*\.(js|css)$/.test(p)));
if(!shell.includes('index.html')||!entries.some(p=>p.endsWith('.wasm')))throw Error('Offline asset manifest incomplete');
await writeFile(join(dist,'sw.js'),'const VERSION='+JSON.stringify(version)+';\nconst ASSETS='+JSON.stringify(list)+';\nconst SHELL='+JSON.stringify(shell)+';\n'+template);
console.log('PWA release '+version+': '+list.length+' assets, '+(list.reduce((n,x)=>n+x.bytes,0)/1048576).toFixed(1)+' MiB uncompressed offline pack.');
