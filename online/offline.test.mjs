import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {samplePdf} from '../scripts/sample-pdf.mjs';
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'allow'});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller&&document.querySelector('#offline-status').dataset.state!=='loading',null,{timeout:60000});
  const manifest=await page.evaluate(async()=>await (await fetch('./manifest.webmanifest')).json());
  assert.equal(manifest.display,'standalone');assert.equal(manifest.scope,'./');assert.ok(manifest.icons.some(i=>i.sizes==='512x512'));
  await page.locator('#offline-download').click();
  await page.waitForFunction(()=>['ready','error'].includes(document.querySelector('#offline-status').dataset.state),null,{timeout:300000});
  assert.equal(await page.locator('#offline-status').getAttribute('data-state'),'ready',await page.locator('#offline-status').innerText());
  await page.locator('#ui-language').selectOption('fr');
  // A hard reload and new conversions with the browser context fully offline.
  await context.setOffline(true);
  await page.reload({waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelector('#offline-status').dataset.state==='ready',null,{timeout:30000});
  assert.equal(await page.locator('html').getAttribute('lang'),'fr');
  assert.match(await page.locator('#offline-status').innerText(),/Mode hors ligne prêt/);
  await page.locator('#ui-language').selectOption('ar');
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  assert.equal(await page.locator('#convert').innerText(),'حوّل محليًا');
  await page.locator('#ui-language').selectOption('en');
  assert.equal(await page.locator('html').getAttribute('dir'),'ltr');
  async function convert(engine,name,buffer,mimeType){
    await page.locator('#engine').selectOption(engine);
    await page.locator('#file').setInputFiles({name,buffer,mimeType});
    await page.locator('#convert').click();
    await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:250000});
    assert.equal(await page.locator('#status').getAttribute('data-state'),'done',await page.locator('#status').innerText());
    return page.locator('#output').inputValue();
  }
  assert.match(await convert('auto','offline.pdf',samplePdf(),'application/pdf'),/ParseFloe\s+sample\s+document/i);
  assert.match(await convert('docling','offline.csv',Buffer.from('name,qty\nOfflineDocling,3\n'),'text/csv'),/OfflineDocling/);
  assert.match(await convert('compare','offline-compare.csv',Buffer.from('name,qty\nCompareOffline,8\n'),'text/csv'),/CompareOffline/);
  assert.equal(await page.locator('#comparison-panel').isVisible(),true);
  // Construct an image-only PDF entirely in the browser/test process.
  const jpg=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1200;c.height=450;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='bold 64px Arial';g.fillText('OFFLINE PARSEFLOE OCR',40,160);return c.toDataURL('image/jpeg',.95).split(',')[1]}),'base64');
  const stream='q 600 0 0 225 0 0 cm /Im0 Do Q\n';
  const objs=[Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 225] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>'),Buffer.from('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'),Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width 1200 /Height 450 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n'),jpg,Buffer.from('\nendstream')])];
  let scanned=Buffer.from('%PDF-1.4\n');const offsets=[0];
  for(const [i,o] of objs.entries()){offsets.push(scanned.length);scanned=Buffer.concat([scanned,Buffer.from((i+1)+' 0 obj\n'),o,Buffer.from('\nendobj\n')])}
  const xref=scanned.length;scanned=Buffer.concat([scanned,Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')]);
  assert.match(await convert('liteparse-ocr','offline-scan.pdf',scanned,'application/pdf'),/OFFLINE\s+PARSEFLOE\s+OCR/i);
  const keys=await page.evaluate(async()=>{const all=[];for(const k of await caches.keys())for(const r of await (await caches.open(k)).keys())all.push(r.url);return all});
  assert.ok(keys.some(k=>k.endsWith('.wasm')));assert.ok(keys.some(k=>k.endsWith('eng.traineddata.gz')));for(const code of ['ara','spa','chi_sim','hin','kor'])assert.ok(keys.some(k=>k.endsWith('/'+code+'.traineddata.gz')),code+' not cached');
  assert.ok(keys.every(k=>k.startsWith(base)&&!k.includes('offline-scan.pdf')&&!k.includes('offline.csv')));
  assert.deepEqual(errors,[]);
  console.log('Offline PWA smoke test passed: manifest, complete static pack, offline reload, native PDF, Docling CSV, engine comparison, English OCR and static-only cache.');
}finally{await browser.close()}
