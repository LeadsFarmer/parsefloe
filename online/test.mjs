import { chromium } from 'playwright';
import {readFile} from 'node:fs/promises';
import {unzipSync,strFromU8} from 'fflate';
import assert from 'node:assert/strict';
import { samplePdf } from '../scripts/sample-pdf.mjs';
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const origin=new URL(base).origin;
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'});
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
    await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:250000});
    assert.equal(await page.locator('#status').getAttribute('data-state'),'done',await page.locator('#status').innerText());
    return page.locator('#output').inputValue();
  }
  await page.locator('#sample').click();
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();
  const parsed=JSON.parse(await page.locator('#output').inputValue());assert.equal(parsed.engine,'AnyDoc');assert.equal(parsed.routing.mode,'auto');assert.equal(parsed.routing.selected,'anydoc');assert.equal(parsed.qualityReport.kind,'heuristic_not_accuracy');assert.equal(typeof parsed.qualityReport.score,'number');assert.match(parsed.markdown,/Document\s+parsing\s+at\s+the\s+edge/i);
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  assert.equal(download.suggestedFilename(),'parsefloe-sample.json');
  await page.locator('#file').setInputFiles({name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('name,quantity\nWidget,42\n')});
  assert.match(await convert(),/Widget/);
  await page.locator('#engine').selectOption('liteparse');
  await page.locator('#file').setInputFiles({name:'actual.pdf',mimeType:'application/pdf',buffer:samplePdf()});
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();const lite=JSON.parse(await page.locator('#output').inputValue());
  assert.equal(lite.engine,'LiteParse');assert.equal(lite.ocr,false);assert.equal(lite.complete,false);
  // A real, valid PDF larger than the old 5 MiB threshold; padding is a PDF comment before xref.
  const source=samplePdf().toString('ascii'), pad='% filler\n'.repeat(Math.ceil(6*1024*1024/9));
  const large=source.replace('\nxref\n','\n'+pad+'xref\n').replace(/startxref\n(\d+)/,(_,n)=>'startxref\n'+(Number(n)+pad.length));
  await page.locator('#engine').selectOption('anydoc');
  await page.locator('#file').setInputFiles({name:'large.pdf',mimeType:'application/pdf',buffer:Buffer.from(large)});
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  // A genuinely image-only PDF (no PDF text operators).
  const jpeg=Buffer.from(await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=1200;c.height=450;
    const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle='black';ctx.font='bold 64px Arial';ctx.fillText('PARSEFLOE LOCAL OCR',60,145);ctx.font='44px Arial';ctx.fillText('Document parsing at the edge.',60,240);
    return c.toDataURL('image/jpeg',.95).split(',')[1];
  }),'base64');
  const stream='q 600 0 0 225 0 0 cm /Im0 Do Q\n';
  const objects=[Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 225] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>'),Buffer.from('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'),Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width 1200 /Height 450 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,Buffer.from('\nendstream')])];
  let scanned=Buffer.from('%PDF-1.4\n');const offsets=[0];
  for(const [i,o] of objects.entries()){offsets.push(scanned.length);scanned=Buffer.concat([scanned,Buffer.from((i+1)+' 0 obj\n'),o,Buffer.from('\nendobj\n')]);}
  const xref=scanned.length;scanned=Buffer.concat([scanned,Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')]);
  await page.locator('#engine').selectOption('liteparse-ocr');
  await page.locator('#ocr-language').selectOption('eng');
  await page.locator('#file').setInputFiles({name:'scan.pdf',mimeType:'application/pdf',buffer:scanned});
  assert.match(await convert(),/PARSEFLOE\s+LOCAL\s+OCR/i);
  await page.locator('#json-tab').click();const ocr=JSON.parse(await page.locator('#output').inputValue());
  assert.equal(ocr.ocr,true);assert.ok(ocr.ocrSucceeded>=1);assert.equal(ocr.ocrFailed,0);
  // Real Docling browser bindings: native PDF and CSV, no remote model or upload.
  await page.locator('#engine').selectOption('docling');
  await page.locator('#file').setInputFiles({name:'docling.pdf',mimeType:'application/pdf',buffer:samplePdf()});
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();const docling=JSON.parse(await page.locator('#output').inputValue());
  assert.equal(docling.engine,'Docling.rs');assert.equal(docling.routing.selected,'docling');assert.equal(docling.ocr,false);assert.ok(docling.document);
  await page.locator('#file').setInputFiles({name:'docling.csv',mimeType:'text/csv',buffer:Buffer.from('name,quantity\nDoclingWidget,17\n')});
  assert.match(await convert(),/DoclingWidget/);
  // Real comparison across all native PDF engines and manual output selection.
  await page.locator('#engine').selectOption('compare');
  await page.locator('#file').setInputFiles({name:'compare.pdf',mimeType:'application/pdf',buffer:samplePdf()});
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  assert.equal(await page.locator('#quality-panel').isVisible(),true);
  assert.equal(await page.locator('#comparison-panel').isVisible(),true);
  assert.equal(await page.locator('#comparison-rows tr').count(),3);
  await page.locator('#comparison-rows tr[data-candidate="docling"] button').click();
  assert.match(await page.locator('#output').inputValue(),/ParseFloe\s+sample\s+document/i);
  await page.locator('#json-tab').click();const compared=JSON.parse(await page.locator('#output').inputValue());
  assert.equal(compared.routing.selected,'docling');assert.equal(compared.comparison.selected,'docling');assert.equal(compared.comparison.recommended,'auto');
  assert.equal(compared.comparison.candidates.filter(c=>c.status==='done').length,3);
  assert.ok(compared.comparison.candidates.every(c=>c.agreement===null||c.agreement>=0&&c.agreement<=100));
  const [comparisonDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download').click()]);
  assert.equal(comparisonDownload.suggestedFilename(),'compare-docling.json');
  // Mixed batch: text PDF, CSV, scanned PDF, invalid file. Keep successful results when one fails.
  await page.locator('#engine').selectOption('auto');
  await page.locator('#file').setInputFiles([
    {name:'duplicate.pdf',mimeType:'application/pdf',buffer:samplePdf()},
    {name:'sample.csv',mimeType:'text/csv',buffer:Buffer.from('name,quantity\nBatchWidget,17\n')},
    {name:'duplicate.pdf',mimeType:'application/pdf',buffer:scanned},
    {name:'empty.pdf',mimeType:'application/pdf',buffer:Buffer.alloc(0)}
  ]);
  assert.match(await convert(),/ParseFloe\s+sample\s+document/i);
  assert.equal(await page.locator('.queue-item[data-state="done"]').count(),3);
  assert.equal(await page.locator('.queue-item[data-state="error"]').count(),1);
  await page.locator('.queue-item[data-index="2"]').click();
  assert.match(await page.locator('#output').inputValue(),/PARSEFLOE\s+LOCAL\s+OCR/i);
  await page.locator('#json-tab').click();const routed=JSON.parse(await page.locator('#output').inputValue());
  assert.equal(routed.routing.selected,'liteparse-ocr');assert.equal(routed.routing.mode,'auto');
  const [zipDownload]=await Promise.all([page.waitForEvent('download'),page.locator('#download-all').click()]);
  assert.equal(zipDownload.suggestedFilename(),'parsefloe-results.zip');
  const zip=unzipSync(new Uint8Array(await readFile(await zipDownload.path()))),manifest=JSON.parse(strFromU8(zip['manifest.json']));
  assert.equal(manifest.files.length,4);assert.equal(manifest.files[0].qualityReport.kind,'heuristic_not_accuracy');assert.deepEqual(manifest.files.map(f=>f.status),['done','done','done','error']);
  assert.ok(zip['001-duplicate.md']);assert.ok(zip['003-duplicate.txt']);assert.ok(zip['003-duplicate.json']);
  assert.match(strFromU8(zip['002-sample.md']),/BatchWidget/);
  await page.locator('#clear').click();assert.equal(await page.locator('#output').inputValue(),'');
  await page.evaluate(()=>{const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(50*1024*1024+1)],'too-big.pdf',{type:'application/pdf'}));const input=document.querySelector('#file');input.files=dt.files;input.dispatchEvent(new Event('change',{bubbles:true}));});
  assert.equal(await page.locator('#status').getAttribute('data-state'),'error');
  assert.equal(await page.locator('#convert').isDisabled(),true);
  assert.deepEqual(unexpected,[],'Unexpected outbound requests');
  assert.deepEqual(errors,[],'Unhandled page errors');
  console.log('Browser smoke tests passed: native PDF (both engines), CSV, actual image-only PDF OCR, >5 MiB conversion, JSON export, 50 MiB limit, Docling native PDF and CSV, Smart Router, quality indicators, selectable engine comparison, mixed batch and ZIP, no outbound requests.');
}finally{await browser.close()}
