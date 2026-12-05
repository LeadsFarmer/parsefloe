import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessExtraction,tokenAgreement,mayPrefer,inspectionEvidence} from './src/quality.js';
import {smartRoute} from './src/router.js';
import {compareDocument,recommend} from './src/comparison.js';
const clean={markdown:'Bonjour, élève. 東京 2026.'};
const damaged={markdown:'broken \uFFFD\uFFFD\uFFFD\uFFFD text'};
test('Unicode, short clean text, and damage indicators',()=>{
  const a=assessExtraction(clean),b=assessExtraction(damaged);
  assert.equal(a.level,'no_obvious_warning');assert.equal(a.kind,'heuristic_not_accuracy');
  assert.equal(b.severeTextIssue,true);assert.ok(b.score<a.score);assert.ok(mayPrefer(b,a));
});
test('OCR coverage and sparse native false positives',()=>{
  assert.equal(inspectionEvidence([{needsOcr:true,reasons:['sparse-text'],textLength:20}]).ocrRecommendedPages,0);
  const ctx={inspectedPages:2,ocrRecommendedPages:1};
  const a=assessExtraction(clean,ctx);assert.equal(a.unresolvedOcr,true);
  const b=assessExtraction({text:'recognized',ocr:true,ocrAttempted:1,ocrSucceeded:1},ctx);
  assert.equal(b.unresolvedOcr,false);assert.ok(b.flags.some(f=>f.code==='ocr_unverified'));
  assert.ok(!mayPrefer(assessExtraction(damaged),a));
});
test('length is not rewarded and repeat/sample warnings are bounded',()=>{
  const a=assessExtraction({text:'a'}),b=assessExtraction({text:'a'.repeat(150000)});
  assert.equal(a.score,b.score);assert.equal(b.metrics.sampled,true);
  assert.ok(assessExtraction({text:('An identical line of extracted text.\n').repeat(8)}).flags.some(f=>f.code==='repeated_lines'));
});
test('word overlap is not order or accuracy',()=>{
  assert.equal(tokenAgreement('# Alpha beta','beta alpha'),100);
  assert.equal(tokenAgreement('a a b','a b'),67);
  assert.equal(tokenAgreement('a','z'),0);assert.equal(tokenAgreement('!','?'),null);
});
const csv=new TextEncoder().encode('a,b');
test('Smart Router checks a severely damaged output once and can retain the original',async()=>{
  let calls=0;
  const args={bytes:csv,name:'a.csv',anydoc:async()=>damaged,docling:async()=>{calls++;return clean},assess:assessExtraction};
  const fixed=await smartRoute(args);
  assert.equal(fixed.selected,'docling');assert.equal(fixed.routing.reason,'quality_guard_prefer_docling');assert.equal(calls,1);
  assert.equal((await smartRoute({...args,docling:async()=>damaged})).selected,'anydoc');
  assert.equal((await smartRoute({...args,anydoc:async()=>clean})).selected,'anydoc');assert.equal(calls,1);
});
test('comparison preserves healthy auto output and records selectable metadata',async()=>{
  function data(id,text){const qualityReport=assessExtraction({text});return {ok:true,text,json:JSON.stringify({text,qualityReport}),extension:'txt',routing:{selected:id},qualityReport}}
  const r=await compareDocument({isPdf:false,remaining:100000,isActive:()=>true,run:async id=>data(id==='auto'?'anydoc':id,id==='auto'?'a b':'a b c')});
  assert.equal(r.selected,'auto');assert.equal(r.variants.length,2);
  assert.equal(JSON.parse(r.variants[1].result.json).comparison.selected,'docling');
  assert.equal(recommend([{id:'auto',result:data('anydoc','a b')},{id:'docling',result:data('docling','more text here')}]).id,'auto');
});
test('comparison respects retention limits',async()=>{
  const r=await compareDocument({isPdf:false,remaining:1,isActive:()=>true,run:async()=>({ok:true,text:'x',json:'{}',routing:{selected:'anydoc'}})});
  assert.equal(r.ok,false);
});
