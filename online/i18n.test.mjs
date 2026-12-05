import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UI_LOCALES,UI_MESSAGES} from './src/i18n-messages.js';
import {EXTRA_MESSAGES} from './src/i18n-extra.js';
import {translate,resolveLocale,fragmentOptions} from './src/i18n.js';
test('every UI entry is populated in every locale and preserves its parameters',()=>{
  const keys=new Set();
  for(const row of [...UI_MESSAGES,...EXTRA_MESSAGES]){
    assert.equal(row.length,UI_LOCALES.length,row[0]);assert.ok(!keys.has(row[0]),row[0]);keys.add(row[0]);
    const placeholders=s=>[...s.matchAll(/\{\w+\}/g)].map(x=>x[0]).sort();
    for(const text of row){assert.ok(text.trim().length,row[0]);assert.deepEqual(placeholders(text),placeholders(row[0]),row[0])}
  }
});
test('locale priority, explicit fragments, original engine fragments and fallbacks',()=>{
  assert.equal(resolveLocale('xx','fr-CA','en-US'),'fr');
  assert.equal(resolveLocale(null,['zh-CN','ar-DZ']),'ar');
  assert.equal(resolveLocale('xx'),'en');
  assert.deepEqual(fragmentOptions('#ocr'),{locale:null,mode:'ocr'});
  assert.deepEqual(fragmentOptions('#lang=pt&mode=ocr'),{locale:'pt',mode:'ocr'});
  assert.deepEqual(fragmentOptions('#lang=evil&mode=evil'),{locale:null,mode:null});
  assert.equal(translate('Convert locally','fr'),'Convertir localement');
  assert.equal(translate('Convert 3 files locally','es'),'Convertir 3 archivos localmente');
  assert.equal(translate('Convert {n} files locally','en',{n:3}),'Convert 3 files locally');
  assert.equal(translate('unknown technical diagnostic','de'),'unknown technical diagnostic');
});
