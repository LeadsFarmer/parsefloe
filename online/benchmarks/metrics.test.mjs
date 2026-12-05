import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tokens,editDistance,scoreOutput,summarizeTrials} from './metrics.mjs';
test('normalization retains accents and order, ignores case and Markdown punctuation',()=>{
  assert.deepEqual(tokens('# ÉLÈVE\n| Prix | 42 |'),'élève prix 42'.split(' '));
  assert.equal(scoreOutput('Élève prix 42','# élève | prix | 42').wordErrorRate,0);
  assert.ok(scoreOutput('Élève prix 42','Eleve prix 42').wordErrorRate>0);
  assert.ok(scoreOutput('first second','second first').wordErrorRate>0);
});
test('edit operations and insertions are counted; WER may exceed one',()=>{
  assert.equal(editDistance(['a','b'],['b']),1);
  assert.equal(editDistance(['a'],['b','c','d']),3);
  assert.equal(scoreOutput('a','b c d').wordErrorRate,3);
  assert.equal(scoreOutput('a','b c d').referenceScore,0);
});
test('table content and markdown row proxy are distinct',()=>{
  const rows=[['Item','Qty'],['Bolt','12']];
  const flat=scoreOutput('Item Qty Bolt 12','Item Qty Bolt 12',rows,false);
  assert.equal(flat.rowRecall,1);assert.equal(flat.markdownRowRecall,null);
  assert.equal(scoreOutput('Item Qty Bolt 12','| Item | Qty |\n| --- | --- |\n| Bolt | 12 |',rows,true).markdownRowRecall,1);
  assert.equal(scoreOutput('Item Qty Bolt 12','| Item Qty Bolt 12 |',rows,true).markdownRowRecall,0);
});
test('failed trials contribute zero to ranking score, not fabricated error or latency',()=>{
  const done={status:'done',elapsedMs:100,metrics:scoreOutput('a','a')};
  const failed={status:'error',elapsedMs:900,message:'failed'};
  const s=summarizeTrials([done,failed]);assert.equal(s.referenceScore,.5);assert.equal(s.wordErrorRate,0);assert.equal(s.medianMs,100);assert.equal(s.successes,1);
  const e=summarizeTrials([failed]);assert.equal(e.referenceScore,0);assert.equal(e.medianMs,null);assert.equal(e.wordErrorRate,null);
});
