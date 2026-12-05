import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { samplePdf } from '../scripts/sample-pdf.mjs';
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const origin=new URL(base).origin;
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({acceptDownloads:true});
  const unexpected=[];
  await context.route('**/*',async route=>{
    const req=route.request(), url=new URL(req.url());
    if(url.origin!==origin||!['GET','HEAD'].includes(req.method())||url.search){unexpected.push(req.method()+' '+url.href);await route.abort();return}
    await route.continue();
  });
  const page=await context.newPage();
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base);
  async function convert(){
    await page.locator('#convert').click();
    await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:100000});
    assert.equal(await page.locator('#status').getAttribute('data-state'),'done',await page.locator('#status').innerText());
    return page.locator('#output').inputValue();
  }
  await page.locator('#sample').click();
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();
  const parsed=JSON.parse(await page.locator('#output').inputValue());assert.equal(parsed.engine,'AnyDoc');assert.match(parsed.markdown,/Document\s+parsing\s+at\s+the\s+edge/i);
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  assert.equal(download.suggestedFilename(),'parsefloe-sample.json');
  await page.locator('#file').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('name,quantity\nWidget,42\n')});
  assert.match(await convert(),/Widget/);
  await page.locator('#engine').selectOption('liteparse');
  await page.locator('#file').setInputFiles({name:'actual.pdf',mimeType:'application/pdf',buffer:samplePdf()});
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();const lite=JSON.parse(await page.locator('#output').inputValue());
  assert.equal(lite.engine,'LiteParse');assert.equal(lite.ocr,false);assert.equal(lite.complete,false);
  await page.locator('#clear').click();assert.equal(await page.locator('#output').inputValue(),'');
  await page.locator('#file').setInputFiles({name:'too-big.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(5*1024*1024+1)});
  assert.equal(await page.locator('#status').getAttribute('data-state'),'error');
  assert.equal(await page.locator('#convert').isDisabled(),true);
  assert.deepEqual(unexpected,[],'Unexpected outbound requests');
  assert.deepEqual(errors,[],'Unhandled page errors');
  console.log('Browser smoke tests passed: PDF (both engines), CSV, JSON export, size limit, no outbound requests.');
}finally{await browser.close()}
