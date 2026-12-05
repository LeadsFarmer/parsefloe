import {mkdir,copyFile,readFile,writeFile,access} from 'node:fs/promises';
const root=new URL('../',import.meta.url),repo=new URL('../',root),generated=new URL('generated/',root);
await mkdir(generated,{recursive:true});
for(const name of ['router.js','quality.js','ocr-guard.js'])await copyFile(new URL('online/src/'+name,repo),new URL(name,generated));
await copyFile(new URL('LICENSE',repo),new URL('LICENSE',root));
// Models installed as npm dependencies; ship a stable local directory (no CDN or runtime download).
await mkdir(new URL('lang/',generated),{recursive:true});
for(const lang of ['eng','fra']){
  const source=new URL('node_modules/@tesseract.js-data/'+lang+'/4.0.0_best_int/'+lang+'.traineddata.gz',root);
  await access(source);await copyFile(source,new URL('lang/'+lang+'.traineddata.gz',generated));
}
console.log('Prepared shared router, quality modules and local OCR assets.');
