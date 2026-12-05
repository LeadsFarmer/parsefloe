import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stat} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {OCR_CODES,normalizeOcrLanguage} from '../generated/ocr-languages.js';
test('all 17 pinned models initialize locally, including from extracted release packages',{timeout:240000},async()=>{
  const entry=process.env.MCP_TEST_SERVER||fileURLToPath(new URL('../src/server.js',import.meta.url));
  const root=resolve(dirname(entry),'..'),langPath=join(root,'generated','lang');
  const require=createRequire(join(root,'package.json'));
  const {createWorker}=await import(pathToFileURL(require.resolve('tesseract.js')).href);
  for(const code of OCR_CODES){
    const path=join(langPath,code+'.traineddata.gz'),info=await stat(path);
    assert.ok(info.size>10000,code+' missing or invalid');
    const worker=await createWorker([code],1,{langPath,cacheMethod:'none',gzip:true,logger:()=>{}});
    try{assert.ok(worker)}finally{await worker.terminate()}
  }
  const combined=await createWorker(normalizeOcrLanguage('ara+fra').split('+'),1,{langPath,cacheMethod:'none',gzip:true,logger:()=>{}});
  await combined.terminate();
  console.log('OCR model initialization passed: '+OCR_CODES.length+' local models and ara+fra.');
});
