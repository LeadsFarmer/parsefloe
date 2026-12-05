import {test} from 'node:test';
import assert from 'node:assert/strict';
import {smartRoute} from './src/router.js';
const pdf=new TextEncoder().encode('%PDF-1.4'),csv=new TextEncoder().encode('a,b');
const bad=async()=>{throw Error('conversion failed')};
const good=async()=>({markdown:'sample'});
test('Office/CSV fallback uses Docling',async()=>{
  const r=await smartRoute({bytes:csv,name:'a.csv',anydoc:bad,docling:good});
  assert.equal(r.selected,'docling');assert.deepEqual(r.routing.attempts,[{engine:'anydoc',status:'failed'},{engine:'docling',status:'success'}]);
});
test('native PDF fallback uses Docling then LiteParse if needed',async()=>{
  const args={bytes:pdf,name:'a.pdf',inspect:async()=>[{needsOcr:false}],anydoc:bad,docling:good,liteparse:good};
  assert.equal((await smartRoute(args)).selected,'docling');
  assert.equal((await smartRoute({...args,docling:bad})).selected,'liteparse');
});
test('scanned PDF still uses local OCR first',async()=>{
  const r=await smartRoute({bytes:pdf,name:'scan.pdf',inspect:async()=>[{needsOcr:true}],anydoc:bad,docling:bad,liteparse:async(_,ocr)=>{assert.equal(ocr,true);return {text:'recognized'}}});
  assert.equal(r.selected,'liteparse-ocr');
});
test('encrypted documents do not silently retry another parser',async()=>{
  await assert.rejects(()=>smartRoute({bytes:csv,name:'secret.docx',anydoc:async()=>{throw Error('encrypted')},docling:good}),/encrypted/);
});
