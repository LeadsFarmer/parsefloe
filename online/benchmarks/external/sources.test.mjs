import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gitBlobSha,verifyBlob,omniReference,omniDocBench} from './sources.mjs';
test('Git blob verification rejects altered source files',()=>{
  const b=Buffer.from('abc'),entry={bytes:3,gitBlobSha:gitBlobSha(b),path:'sample'};
  assert.equal(verifyBlob(b,entry),b);
  assert.throws(()=>verifyBlob(Buffer.from('abd'),entry),/integrity/);
});
test('OmniDoc text adapter respects order and ignored blocks',()=>{
  const p={layout_dets:[{category_type:'text_block',text:'last',order:2},{category_type:'title',text:'first',order:0},{category_type:'table',text:'excluded',order:1},{category_type:'text_block',text:'ignored',ignore:true,order:1}]};
  assert.equal(omniReference(p),'first\nlast');
});
test('OmniDoc requires explicit local research acknowledgement and blocks CI',async()=>{
  await assert.rejects(omniDocBench({}),/Confirm authorized/);
  await assert.rejects(omniDocBench({CI:'true',OMNIDOC_RESEARCH_ACK:'1'}),/blocked in CI/);
});
