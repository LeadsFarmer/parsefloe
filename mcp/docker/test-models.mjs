import {createWorker} from 'tesseract.js';
import {OCR_CODES} from './generated/ocr-languages.js';
import assert from 'node:assert/strict';
assert.equal(OCR_CODES.length,17);
for(const code of OCR_CODES){
  const w=await createWorker([code],1,{langPath:'/opt/parsefloe/generated/lang',cacheMethod:'none',gzip:true,logger:()=>{}});
  try{assert(w);console.log('PASS model '+code)}finally{await w.terminate()}
}
const w=await createWorker(['ara','fra'],1,{langPath:'/opt/parsefloe/generated/lang',cacheMethod:'none',gzip:true,logger:()=>{}});
await w.terminate();console.log('PASS mixed ara+fra');
