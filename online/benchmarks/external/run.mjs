import {chromium} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import os from 'node:os';
import {dpBench,omniDocBench} from './sources.mjs';
import {scoreOutput,mean,median,METRICS_VERSION} from '../metrics.mjs';
const selected=process.env.EXTERNAL_SOURCE||'dp-bench';
if(!['dp-bench','omnidoc'].includes(selected))throw Error('Unknown source');
const base=process.env.TEST_URL||'http://127.0.0.1:4173/parsefloe/online/';
const baseOrigin=new URL(base).origin;
if(!['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname))throw Error('Use a locally hosted ParseFloe build.');
const output=resolve(process.env.EXTERNAL_OUTPUT_DIR||'external-benchmark-output');
const split=process.env.EXTERNAL_SPLIT||'pilot';
const {source,fixtures}=await (selected==='dp-bench'?dpBench(split):omniDocBench());
const baseline=process.env.BASELINE_TEST_URL||null;
const baselineCommit=process.env.BASELINE_COMMIT||null;
if(baseline&&(new URL(baseline).origin!==baseOrigin||!baselineCommit||source.localOnly))throw Error('Baseline must be a pinned, same-origin local build; not available for OmniDocBench');
const modes=baseline?['anydoc','auto-v1','auto']:['anydoc','docling','liteparse','liteparse-ocr','auto'];
const browser=await chromium.launch({headless:true});
try{
  const context=await browser.newContext({serviceWorkers:'block'});
  const unexpected=[];
  await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==baseOrigin||!['GET','HEAD'].includes(req.method())||url.search){unexpected.push('blocked');await route.abort();return}
    await route.continue();
  });
  const page=await context.newPage();let pageErrors=0;
  page.on('pageerror',()=>pageErrors++);
  await page.goto(base);
  const cases=[];
  async function convert(f,mode){
    const target=mode==='auto-v1'?baseline:base;
    if(page.url()!==target)await page.goto(target);
    if(await page.locator('#clear').isEnabled())await page.locator('#clear').click();
    const engine=mode==='auto-v1'?'auto':mode;
    await page.locator('#engine').selectOption(engine);
    if(engine==='auto'||engine==='liteparse-ocr')await page.locator('#ocr-language').selectOption('eng');
    await page.locator('#file').setInputFiles({name:f.id+'.pdf',mimeType:'application/pdf',buffer:f.bytes});
    const start=performance.now();
    try{
      await page.locator('#convert').click({timeout:5000});
      await page.waitForFunction(()=>['done','error'].includes(document.querySelector('#status').dataset.state),null,{timeout:45000});
      const elapsedMs=Math.round(performance.now()-start);
      if(await page.locator('#status').getAttribute('data-state')!=='done')return {id:f.id,mode,status:'error',elapsedMs,error:'conversion_failed'};
      const text=await page.locator('#output').inputValue();
      await page.locator('#json-tab').click();
      const parsed=JSON.parse(await page.locator('#output').inputValue());
      const metrics=scoreOutput(f.reference,text);
      return {id:f.id,mode,status:'done',elapsedMs,selected:parsed.routing.selected,referenceWords:metrics.referenceWords,outputWords:metrics.outputWords,wer:metrics.wordErrorRate,cer:metrics.characterErrorRate,referenceScore:metrics.referenceScore,qualityIndicator:parsed.qualityReport?.score??null,ocrRecommendedPages:parsed.qualityReport?.evidence?.ocrRecommendedPages??null,routerVersion:parsed.routing.version??(engine==='auto'?'1.0':null),ocrGuard:parsed.routing.ocrGuard??null};
    }catch{
      const elapsedMs=Math.round(performance.now()-start);
      await page.goto(target);
      return {id:f.id,mode,status:'error',elapsedMs,error:'timeout_or_metric_error'};
    }
  }
  // Rotate order by fixture, to reduce fixed-order advantage. One measured run per case, no warm-up.
  for(const [index,f] of fixtures.entries()){
    const rotation=index%modes.length;
    for(const mode of [...modes.slice(rotation),...modes.slice(0,rotation)]){
      const row=await convert(f,mode);cases.push(row);
      if(!source.localOnly)console.log('EXTERNAL_CASE '+JSON.stringify(row));
    }
  }
  if(unexpected.length||pageErrors)throw Error('Browser network or runtime invariant failed');
  if(cases.length!==fixtures.length*modes.length||!cases.some(c=>c.mode==='auto'&&c.status==='done'))throw Error('Benchmark infrastructure invalid');
  const summaries=modes.map(mode=>{
    const list=cases.filter(x=>x.mode===mode),ok=list.filter(x=>x.status==='done');
    return {mode,successes:ok.length,attempts:list.length,referenceScore:mean(list.map(x=>x.status==='done'?x.referenceScore:0)),wer:mean(ok.map(x=>x.wer)),cer:mean(ok.map(x=>x.cer)),medianMs:median(ok.map(x=>x.elapsedMs)),routes:Object.fromEntries(['anydoc','docling','liteparse','liteparse-ocr'].map(m=>[m,ok.filter(x=>x.selected===m).length]))};
  }).sort((a,b)=>b.referenceScore-a.referenceScore||a.mode.localeCompare(b.mode));
  const pkg=JSON.parse(await readFile(new URL('../../package.json',import.meta.url),'utf8'));
  const meta={schemaVersion:1,metricsVersion:METRICS_VERSION,generatedAt:new Date().toISOString(),commit:process.env.GITHUB_SHA||null,runUrl:process.env.GITHUB_RUN_ID?'https://github.com/LeadsFarmer/parsefloe/actions/runs/'+process.env.GITHUB_RUN_ID:null,source,environment:{chromium:browser.version(),node:process.version,platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model||'unknown',logicalCpus:os.cpus().length},dependencies:pkg.dependencies,method:'One measured conversion per fixture/mode, rotated mode order, no warm-up, localhost, fresh parser worker, service workers blocked, no external browser requests. English OCR setting; not a multilingual evaluation.',fixtureCount:fixtures.length,caseCount:cases.length,fixtures:fixtures.map(f=>({id:f.id,...f.metadata}))};
  if(baseline){
    const paired=fixtures.map(f=>{
      const a=cases.find(c=>c.id===f.id&&c.mode==='auto-v1'),b=cases.find(c=>c.id===f.id&&c.mode==='auto');
      const score1=a?.referenceScore??0,score2=b?.referenceScore??0;
      return {id:f.id,v1:score1,v2:score2,delta:score2-score1,v1Route:a?.selected??null,v2Route:b?.selected??null,guard:b?.ocrGuard?.reason??null,v1Status:a?.status,v2Status:b?.status};
    });
    meta.baselineCommit=baselineCommit;meta.pairedComparison={improved:paired.filter(p=>p.delta>1e-8).length,tied:paired.filter(p=>Math.abs(p.delta)<=1e-8).length,worse:paired.filter(p=>p.delta< -1e-8).length,meanDelta:mean(paired.map(p=>p.delta)),worstDelta:Math.min(...paired.map(p=>p.delta)),pairs:paired};
  }
  const report={...meta,summaries,cases};
  await mkdir(output,{recursive:true});
  await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
  if(!source.localOnly){console.log('EXTERNAL_META '+JSON.stringify(meta));console.log('EXTERNAL_SUMMARY '+JSON.stringify(summaries))}
  else console.log('Local research evaluation finished; report stays in '+output);
}finally{await browser.close()}
