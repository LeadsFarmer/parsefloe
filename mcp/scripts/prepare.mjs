import {OCR_CODES} from '../../online/src/ocr-languages.js';
import {mkdir,copyFile,readdir,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url),repo=new URL('../',root),generated=new URL('generated/',root);
await mkdir(generated,{recursive:true});
for(const name of ['router.js','quality.js','ocr-guard.js','ocr-languages.js'])await copyFile(new URL('online/src/'+name,repo),new URL(name,generated));
await copyFile(new URL('LICENSE',repo),new URL('LICENSE',root));
// Models installed as npm dependencies; ship a stable local directory (no CDN or runtime download).
await mkdir(new URL('lang/',generated),{recursive:true});
await mkdir(new URL('model-licenses/',generated),{recursive:true});
for(const lang of OCR_CODES){
  const source=new URL('node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz',root);
  await access(source);await copyFile(source,new URL('lang/'+lang+'.traineddata.gz',generated));
  const pkg=new URL('node_modules/@tesseract.js-data/'+lang+'/',root);
  for(const name of (await readdir(pkg)).filter(n=>/^(license|notice|copying)(\.|$)/i.test(n)))await copyFile(new URL(name,pkg),new URL('model-licenses/'+lang+'-'+name,generated));
}
console.log('Prepared shared router, quality modules and '+OCR_CODES.length+' local OCR language models.');
