import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluateOcrAlternative,hasReadableTokens,OCR_GUARD_POLICY} from './src/ocr-guard.js';
import {smartRoute} from './src/router.js';
import {assessExtraction} from './src/quality.js';
const native=markdown=>({markdown});
const ocr=(text,extra={})=>({text,ocr:true,ocrAttempted:1,ocrSucceeded:1,ocrFailed:0,...extra});
const phrase='Alpha beta gamma delta epsilon zeta eta theta iota kappa';
test('similar word counts do not excuse reordered text',()=>{
  const alternative=phrase.split(' ').reverse().join(' ');
  const r=evaluateOcrAlternative(native(phrase),ocr(alternative),{expectedPages:1});
  assert.equal(r.nativeWordRetention,1);assert.ok(r.nativeOrderedRetention<.8);
  assert.equal(r.reason,'ocr_reading_order_disagreement');assert.equal(r.selected,'anydoc');
});
test('OCR can add content while preserving native order',()=>{
  const r=evaluateOcrAlternative(native(phrase),ocr(phrase+' Newly recognized scanned attachment'),{expectedPages:1});
  assert.equal(r.selected,'liteparse-ocr');assert.equal(r.nativeOrderedRetention,1);
});
test('identical normalized text preserves native Markdown',()=>{
  const r=evaluateOcrAlternative(native('# '+phrase),ocr(phrase.toUpperCase()),{expectedPages:1});
  assert.equal(r.reason,'native_preferred_no_new_ocr_words');
});
test('large content loss, failed OCR, and a comparison above budget retain native',()=>{
  assert.equal(evaluateOcrAlternative(native(phrase),ocr('Alpha beta')).reason,'ocr_native_content_loss_risk');
  assert.equal(evaluateOcrAlternative(native(phrase),ocr(phrase,{ocrFailed:1})).reason,'ocr_completion_unverified');
  assert.equal(evaluateOcrAlternative(native(phrase),ocr(phrase),{expectedPages:2}).reason,'ocr_completion_unverified');
  assert.equal(evaluateOcrAlternative(native('a '.repeat(OCR_GUARD_POLICY.maxTokens+1)),ocr(phrase)).reason,'comparison_budget_exceeded');
});
test('damaged native text can prefer clean completed OCR; never reward damaged OCR',()=>{
  const n=native('bad \uFFFD\uFFFD\uFFFD'),o=ocr(phrase);
  assert.equal(evaluateOcrAlternative(n,o,{nativeReport:assessExtraction(n),ocrReport:assessExtraction(o),expectedPages:1}).selected,'liteparse-ocr');
  const b=ocr(phrase+' \uFFFD\uFFFD\uFFFD');
  assert.equal(evaluateOcrAlternative(native(phrase),b,{ocrReport:assessExtraction(b)}).selected,'anydoc');
  assert.equal(hasReadableTokens(native('<!-- image -->')),false);
});
const args={bytes:new TextEncoder().encode('%PDF-1.4'),name:'sample.pdf',inspect:async()=>[{needsOcr:true,textLength:50}],anydoc:async()=>native(phrase),assess:assessExtraction};
test('router compares risky PDFs and logs the decision without storing alternative text',async()=>{
  const r=await smartRoute({...args,liteparse:async()=>ocr(phrase.split(' ').reverse().join(' '))});
  assert.equal(r.selected,'anydoc');assert.equal(r.routing.version,'2.0');assert.equal(r.routing.ocrGuard.reason,'ocr_reading_order_disagreement');
  assert.deepEqual(r.routing.attempts.map(a=>a.engine),['anydoc','liteparse-ocr']);
  assert.ok(r.routing.warnings.length);assert.equal(JSON.stringify(r.routing.ocrGuard).includes(phrase),false);
});
test('image-only input still uses OCR, and OCR failure retains available native',async()=>{
  const a=await smartRoute({...args,anydoc:async()=>{throw Error('needs OCR')},liteparse:async()=>ocr(phrase)});
  assert.equal(a.selected,'liteparse-ocr');assert.equal(a.routing.ocrGuard.reason,'native_unavailable');
  const b=await smartRoute({...args,liteparse:async()=>{throw Error('OCR failed')}});
  assert.equal(b.selected,'anydoc');assert.equal(b.routing.ocrGuard.reason,'ocr_failed');
});
test('OCR page limit retains native output without calling OCR',async()=>{
  const r=await smartRoute({...args,inspect:async()=>Array.from({length:21},()=>({needsOcr:true})),liteparse:async()=>{throw Error('must not call OCR')}});
  assert.equal(r.selected,'anydoc');assert.equal(r.routing.ocrGuard.reason,'ocr_page_limit');
});
