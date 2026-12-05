import { mkdir, readdir, copyFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
const root='public/ocr-assets';
await rm(root,{recursive:true,force:true});
for(const dir of ['core','lang','licenses']) await mkdir(join(root,dir),{recursive:true});
await copyFile('node_modules/tesseract.js/dist/worker.min.js',join(root,'worker.min.js'));
const core='node_modules/tesseract.js-core';
const assets=(await readdir(core)).filter(n=>/^tesseract-core.*\.(?:wasm|js)$/.test(n));
if(!assets.some(n=>n.endsWith('.wasm.js')))throw Error('Missing Tesseract core assets');
for(const n of assets) await copyFile(join(core,n),join(root,'core',n));
for(const lang of ['eng','fra'])await copyFile('node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz',join(root,'lang',lang+'.traineddata.gz'));
for(const [id,path] of [['tesseract-js','tesseract.js'],['tesseract-core','tesseract.js-core'],['eng-data','@tesseract.js-data/eng'],['fra-data','@tesseract.js-data/fra'],['liteparse','@llamaindex/liteparse-wasm'],['anydoc','@firecrawl/anydoc-wasm']]){
  for(const name of (await readdir('node_modules/'+path)).filter(n=>/^(license|notice|copying)(\.|$)/i.test(n)))await copyFile('node_modules/'+path+'/'+name,join(root,'licenses',id+'-'+name));
}
console.log('Prepared locally hosted OCR runtime and language assets.');
