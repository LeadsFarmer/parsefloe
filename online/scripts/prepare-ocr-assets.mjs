import {OCR_CODES} from '../src/ocr-languages.js';
import { mkdir, readdir, copyFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const root='public/ocr-assets';
await rm(root,{recursive:true,force:true});
for(const dir of ['core','lang','licenses']) await mkdir(join(root,dir),{recursive:true});
await copyFile('node_modules/tesseract.js/dist/worker.min.js',join(root,'worker.min.js'));
const core='node_modules/tesseract.js-core';
const assets=(await readdir(core)).filter(n=>/^tesseract-core.*\.(?:wasm|js)$/.test(n));
if(!assets.some(n=>n.endsWith('.wasm.js')))throw Error('Missing Tesseract core assets');
for(const n of assets) await copyFile(join(core,n),join(root,'core',n));
for(const lang of OCR_CODES)await copyFile('node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz',join(root,'lang',lang+'.traineddata.gz'));
for(const [id,path] of [['tesseract-js','tesseract.js'],['tesseract-core','tesseract.js-core'],...OCR_CODES.map(lang=>[lang+'-data','@tesseract.js-data/'+lang]),['liteparse','@llamaindex/liteparse-wasm'],['anydoc','@firecrawl/anydoc-wasm'],['docling','docling.rs-wasm']]){
  for(const name of (await readdir('node_modules/'+path)).filter(n=>/^(license|notice|copying)(\.|$)/i.test(n)))await copyFile('node_modules/'+path+'/'+name,join(root,'licenses',id+'-'+name));
}
console.log('Prepared locally hosted OCR runtime and '+OCR_CODES.length+' language models.');

const licenses=(await readdir(join(root,'licenses'))).sort();
const list=licenses.map(n=>'<li><a href="'+encodeURIComponent(n)+'">'+n+'</a></li>').join('');
await writeFile(join(root,'licenses','index.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><title>ParseFloe third-party licenses</title><h1>Third-party licenses</h1><p>ParseFloe integration code: MIT. Upstream engines and language data retain their own licenses.</p><ul>'+list+'</ul><p>See <a href="https://github.com/tesseract-ocr/tessdata_best">Tesseract traineddata source</a>, <a href="https://github.com/naptha/tessdata">tessdata packaging</a>, <a href="https://github.com/naptha/tesseract.js">Tesseract.js</a>, <a href="https://github.com/run-llama/liteparse">LiteParse</a> and <a href="https://www.npmjs.com/package/@firecrawl/anydoc-wasm">AnyDoc WASM</a> and <a href="https://github.com/docling-project/docling.rs">Docling.rs (MIT)</a> for further notices.</p></html>');
