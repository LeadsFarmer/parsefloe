import {chromium} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import {zipSync,strToU8} from 'fflate';
import {makeCorpus,CORPUS_VERSION} from './corpus.mjs';
import {scoreOutput,summarizeTrials,METRICS_VERSION} from './metrics.mjs';
import {renderReport,groupSummaries} from './report.mjs';
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const baseOrigin=new URL(base).origin;
const output=resolve(process.env.BENCHMARK_OUTPUT_DIR||'benchmark-output');
const trialsPerCase=Number(process.env.BENCHMARK_TRIALS||3);
if(!Number.isInteger(trialsPerCase)||trialsPerCase<1||trialsPerCase>10)throw Error('BENCHMARK_TRIALS must be an integer from 1 to 10');
await mkdir(join(output,'fixtures'),{recursive:true});
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const unexpected=[];
  await context.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!==baseOrigin||!['GET','HEAD'].includes(request.method())||url.search){unexpected.push(request.method()+' '+url.href);await route.abort();return}
    await route.continue();
  });
  const page=await context.newPage();const pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  await page.goto(base);
  const corpus=await makeCorpus(page);
  const metadata=corpus.map(({bytes,mimeType,...rest})=>({...rest,mimeType,bytes:bytes.length}));
  const manifest={version:CORPUS_VERSION,license:'MIT',description:'Original synthetic documents; scan bytes can vary by platform. Exact reference and SHA-256 for each released file.',fixtures:metadata};
  const manifestJson=JSON.stringify(manifest,null,2)+'\n';
  const zipEntries={'corpus.json':strToU8(manifestJson),'LICENSE':new Uint8Array(await readFile(fileURLToPath(new URL('../../LICENSE',import.meta.url))))};
  for(const f of corpus){
    await writeFile(join(output,'fixtures',f.filename),f.bytes);
    zipEntries['fixtures/'+f.filename]=new Uint8Array(f.bytes);
  }
  await writeFile(join(output,'corpus.json'),manifestJson);
  await writeFile(join(output,'corpus.zip'),zipSync(zipEntries,{level:6,mtime:new Date('2020-01-01T00:00:00Z')}));
  async function convert(f,mode,trial){
    if(await page.locator('#clear').isEnabled())await page.locator('#clear').click();
    await page.locator('#engine').selectOption(mode);
    // Set hidden OCR selector via the auto/explicit OCR mode only; native modes ignore it.
    if(mode==='auto'||mode==='liteparse-ocr')await page.locator('#ocr-language').selectOption(f.language);
    await page.locator('#file').setInputFiles({name:f.filename,mimeType:f.mimeType,buffer:f.bytes});
    const start=performance.now();
    try{
      await page.locator('#convert').click({timeout:5000});
      await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:35000});
      const elapsedMs=Math.round(performance.now()-start);
      const state=await page.locator('#status').getAttribute('data-state');
      if(state!=='done')return {trial,status:'error',elapsedMs,message:await page.locator('#status').innerText()};
      const text=await page.locator('#output').inputValue();
      await page.locator('#json-tab').click();
      const parsed=JSON.parse(await page.locator('#output').inputValue());
      const metrics=scoreOutput(f.reference,text,f.rows,typeof parsed.markdown==='string');
      return {trial,status:'done',elapsedMs,selected:parsed.routing.selected,metrics,
        qualityIndicator:parsed.qualityReport?.score??null,output:text.slice(0,50000),outputTruncated:text.length>50000};
    }catch(e){
      const elapsedMs=Math.round(performance.now()-start);
      const message=String(e?.message||e).split('\n')[0].slice(0,250);
      // Reset the app after a timeout so later cases remain independent.
      await page.goto(base);
      return {trial,status:'error',elapsedMs,message};
    }
  }
  const cases=[];
  for(const f of corpus)for(const mode of f.modes){
    const warmup=await convert(f,mode,0),trials=[];
    for(let i=1;i<=trialsPerCase;i++)trials.push(await convert(f,mode,i));
    const summary=summarizeTrials(trials);
    cases.push({fixture:f.id,group:f.group,mode,warmup:{status:warmup.status,message:warmup.message??null},trials,summary});
    console.log('BENCH_CASE '+JSON.stringify({fixture:f.id,mode,successes:summary.successes,attempts:summary.attempts,score:summary.referenceScore,wer:summary.wordErrorRate,cer:summary.characterErrorRate,ms:summary.medianMs,rows:summary.rowRecall,mdRows:summary.markdownRowRecall}));
  }
  if(unexpected.length)throw Error('Unexpected network requests: '+unexpected.join(', '));
  if(pageErrors.length)throw Error('Unhandled page errors: '+pageErrors.join(', '));
  // Engine-specific failures are results, not hidden. Guard against wholly broken infrastructure.
  if(!cases.some(c=>c.fixture==='native-two-page'&&c.mode==='auto'&&c.summary.successes>0))throw Error('Baseline automatic native conversion did not succeed');
  const environment={chromium:browser.version(),node:process.version,platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model||'unknown',logicalCpus:os.cpus().length,totalMemoryBytes:os.totalmem(),cache:'service worker blocked, route interception; fresh parser worker per conversion'};
  const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  const report={schemaVersion:1,corpusVersion:CORPUS_VERSION,metricsVersion:METRICS_VERSION,generatedAt:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,runUrl:process.env.GITHUB_RUN_ID?'https://github.com/LeadsFarmer/parsefloe/actions/runs/'+process.env.GITHUB_RUN_ID:null,environment,dependencies:pkg.dependencies,trialsPerCase,corpus:metadata,cases,groupResults:groupSummaries(cases)};
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  await writeFile(join(output,'index.html'),renderReport(report));
  console.log('BENCH_SUMMARY '+JSON.stringify({fixtures:metadata.length,cases:cases.length,trials:cases.length*trialsPerCase,groups:report.groupResults}));
}finally{await browser.close()}
