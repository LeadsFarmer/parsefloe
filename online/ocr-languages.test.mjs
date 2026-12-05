import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OCR_CODES,normalizeOcrLanguage,isOcrLanguage} from './src/ocr-languages.js';
import {readFile} from 'node:fs/promises';
test('all supported models have unique codes and pinned build dependencies',async()=>{
  assert.equal(OCR_CODES.length,17);
  assert.equal(new Set(OCR_CODES).size,17);
  const pkg=JSON.parse(await readFile(new URL('./package.json',import.meta.url),'utf8'));
  const mcp=JSON.parse(await readFile(new URL('../mcp/package.json',import.meta.url),'utf8'));
  for(const code of OCR_CODES){assert.equal(pkg.dependencies['@tesseract.js-data/'+code],'1.0.0');assert.equal(mcp.devDependencies['@tesseract.js-data/'+code],'1.0.0')}
});
test('one or two distinct models, no silent fallback or unsafe language paths',()=>{
  assert.equal(normalizeOcrLanguage(),'eng');
  for(const code of OCR_CODES)assert.equal(normalizeOcrLanguage(code),code);
  assert.equal(normalizeOcrLanguage('ara+fra'),'ara+fra');
  for(const x of ['','eng+eng','eng+fra+spa','unknown','../../eng','eng/ara','ENG',null]){assert.equal(isOcrLanguage(x),false);assert.throws(()=>normalizeOcrLanguage(x),/Unsupported OCR language/)}
});
