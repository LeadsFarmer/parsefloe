import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {UI_LOCALES} from './src/i18n-messages.js';
import {translate} from './src/i18n.js';
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const browser=await chromium.launch();
try{
  const context=await browser.newContext({locale:'fr-FR',serviceWorkers:'block',acceptDownloads:true});
  const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  assert.equal(await page.locator('html').getAttribute('lang'),'fr');
  assert.equal(await page.locator('#convert').innerText(),'Convertir localement');
  await page.locator('#sample').click();await page.locator('#convert').click();
  await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:60000});
  assert.equal(await page.locator('#status').getAttribute('data-state'),'done');
  assert.equal(await page.locator('#status').innerText(),translate('Conversion complete on your device.','fr'));
  const original=await page.locator('#output').inputValue();
  assert.match(original,/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();const json=await page.locator('#output').inputValue();
  for(const {code,dir} of UI_LOCALES){
    await page.locator('#ui-language').selectOption(code);
    assert.equal(await page.locator('html').getAttribute('lang'),code);
    assert.equal(await page.locator('html').getAttribute('dir'),dir);
    assert.equal(await page.locator('#convert').innerText(),translate('Convert locally',code));
    assert.equal(await page.locator('#output').inputValue(),json);
    assert.equal(await page.locator('#output').getAttribute('dir'),'ltr');
    assert.equal(await page.locator('#status').innerText(),translate('Conversion complete on your device.',code));
    await page.locator('#text-tab').click();assert.equal(await page.locator('#output').inputValue(),original);
    await page.locator('#json-tab').click();
  }
  await page.locator('#ui-language').selectOption('es');await page.goto(base);
  assert.equal(await page.locator('html').getAttribute('lang'),'es');
  await page.goto(base+'#lang=ar&mode=ocr');await page.reload();
  assert.equal(await page.locator('html').getAttribute('lang'),'ar');assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  assert.equal(await page.locator('#engine').inputValue(),'liteparse-ocr');
  assert.equal(await page.locator('#ocr-language').inputValue(),'eng');
  await page.locator('#ui-language').selectOption('fr');
  assert.equal(await page.locator('#engine').inputValue(),'liteparse-ocr');
  await page.locator('#file').setInputFiles({name:'empty.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)});
  assert.equal(await page.locator('#status').innerText(),translate('Choose a non-empty file of up to 50 MiB.','fr'));
  assert.deepEqual(errors,[]);
  console.log('I18N_BROWSER_PASS 8 locales; browser detection, fragment, preference persistence, RTL, independent OCR language, preserved text/JSON, localized error.');
}finally{await browser.close()}
