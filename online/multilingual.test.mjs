import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {OCR_CODES} from './src/ocr-languages.js';
import {makePdf,scan} from './benchmarks/corpus.mjs';
import {scoreOutput} from './benchmarks/metrics.mjs';
const fixtures={
  eng:['DOCUMENT REFERENCE','The archive contains seven records.'],
  fra:['RÉFÉRENCE DU DOCUMENT','Le musée possède sept pièces.'],
  spa:['REFERENCIA DEL DOCUMENTO','El museo conserva siete documentos.'],
  deu:['DOKUMENT REFERENZ','Das Archiv enthält sieben Berichte.'],
  ita:['RIFERIMENTO DEL DOCUMENTO','Il museo conserva sette documenti.'],
  por:['REFERÊNCIA DO DOCUMENTO','O museu conserva sete documentos.'],
  nld:['DOCUMENT REFERENTIE','Het archief bevat zeven documenten.'],
  pol:['DOKUMENT ARCHIWALNY','Archiwum zawiera siedem dokumentów.'],
  tur:['BELGE REFERANSI','Arşiv yedi belge içeriyor.'],
  ara:['مرجع الوثيقة','يحتوي المتحف على سبع وثائق'],
  rus:['АРХИВНЫЙ ДОКУМЕНТ','В архиве хранится семь документов.'],
  ukr:['АРХІВНИЙ ДОКУМЕНТ','В архіві зберігається сім документів.'],
  hin:['दस्तावेज़ संदर्भ','संग्रहालय में सात दस्तावेज़ हैं।'],
  chi_sim:['档案文件','博物馆保存七份文件。'],
  chi_tra:['檔案文件','博物館保存七份文件。'],
  jpn:['資料の参照','博物館には七つの資料があります。'],
  kor:['문서 참조','박물관에 일곱 개의 문서가 있습니다.']
};
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({serviceWorkers:'block'}),unexpected=[],models=new Set();
  await context.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!==new URL(base).origin||!['GET','HEAD'].includes(req.method())||u.search){unexpected.push(req.url());await route.abort();return}
    const m=/\/lang\/([a-z_]+)\.traineddata\.gz$/.exec(u.pathname);if(m)models.add(m[1]);
    await route.continue();
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base);
  assert.equal(await page.locator('#ocr-language option').count(),17);
  await page.locator('#engine').selectOption('liteparse-ocr');
  const results=[];
  async function convert(primary,secondary,lines){
    await page.locator('#ocr-language').selectOption(primary);
    await page.locator('#ocr-secondary').selectOption(secondary);
    const bytes=makePdf([await scan(page,lines)]);
    await page.locator('#file').setInputFiles({name:'ocr-'+primary+'.pdf',mimeType:'application/pdf',buffer:bytes});
    await page.locator('#convert').click();
    await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:90000});
    assert.equal(await page.locator('#status').getAttribute('data-state'),'done',primary+': '+await page.locator('#status').innerText());
    const text=await page.locator('#output').inputValue();
    await page.locator('#json-tab').click();const json=JSON.parse(await page.locator('#output').inputValue());
    assert.equal(json.ocrLanguage,[primary,secondary].filter(Boolean).join('+'));
    assert.ok(json.ocrSucceeded>=1&&json.ocrFailed===0,primary+': OCR call failed');
    assert.ok(text.trim().length>0,primary+': empty output');
    const metrics=scoreOutput(lines.join('\n'),text);
    const result={language:json.ocrLanguage,ocrSucceeded:json.ocrSucceeded,normalizedCER:metrics.characterErrorRate,normalizedWER:metrics.wordErrorRate};
    console.log('MULTILINGUAL_OCR '+JSON.stringify(result));results.push(result);
  }
  for(const code of OCR_CODES)await convert(code,'',fixtures[code]);
  await convert('eng','fra',['DOCUMENT REFERENCE','Le musée possède sept pièces.']);
  assert.deepEqual([...models].sort(),[...OCR_CODES].sort());
  assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
  console.log('MULTILINGUAL_SUMMARY '+JSON.stringify({models:models.size,successfulConversions:results.length,results}));
}finally{await browser.close()}
