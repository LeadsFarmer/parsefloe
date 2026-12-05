import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gitBlobSha,verifyBlob,omniReference,omniDocBench,manifestFor} from './sources.mjs';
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

test('holdout is fixed, disjoint, and uses the same pinned upstream revision',()=>{
  const p=manifestFor('pilot'),h=manifestFor('holdout');
  assert.equal(p.revision,h.revision);assert.equal(h.sample.length,20);
  assert.equal(new Set(h.sample.map(x=>x.id)).size,20);
  assert.equal(p.sample.some(x=>h.sample.some(y=>y.id===x.id)),false);
  assert.deepEqual(h.sample.map(x=>Number(x.id.slice(-3))),Array.from({length:20},(_,i)=>(i+1)*10));
});

test('all ten full-corpus shards cover 200 unique pages and preserve the original samples',()=>{
  const shards=Array.from({length:10},(_,i)=>manifestFor('full-'+String(i+1).padStart(2,'0')));
  for(const s of shards){assert.equal(s.sample.length,20);assert.equal(s.revision,manifestFor('pilot').revision);}
  assert.equal(new Set(shards.flatMap(s=>s.sample.map(x=>x.id))).size,200);
  assert.deepEqual(shards[4].sample,manifestFor('pilot').sample);
  assert.deepEqual(shards[9].sample,manifestFor('holdout').sample);
});
