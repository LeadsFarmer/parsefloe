import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {mean,median} from '../metrics.mjs';
import {manifestFor} from './sources.mjs';
const input=resolve(process.argv[2]||'full-artifacts'),output=resolve(process.argv[3]||'full-output');
const expected=Array.from({length:10},(_,i)=>'full-'+String(i+1).padStart(2,'0'));
const modes=['anydoc','auto-v1','auto'],reports=[];
for(const split of expected){
 const report=JSON.parse(await readFile(join(input,'router-validation-'+split,'report.json'),'utf8'));
 const manifest=manifestFor(split),ids=manifest.sample.map(x=>x.id);
 assert.equal(report.source.revision,manifest.revision);assert.equal(report.source.split,split);
 assert.equal(report.fixtureCount,20);assert.equal(report.caseCount,60);
 assert.deepEqual(report.fixtures.map(x=>x.id),ids);
 assert.equal(new Set(report.cases.map(x=>x.id+'|'+x.mode)).size,60);
 for(const id of ids)for(const mode of modes)assert.ok(report.cases.some(x=>x.id===id&&x.mode===mode));
 reports.push(report);
}
assert.equal(new Set(reports.map(r=>r.commit)).size,1);assert.equal(new Set(reports.map(r=>r.baselineCommit)).size,1);
const rows=reports.flatMap(r=>r.cases.map(c=>({...c,split:r.source.split})));
assert.equal(new Set(rows.map(x=>x.id)).size,200);assert.equal(rows.length,600);
function summarize(name,cases){
 const ids=[...new Set(cases.map(c=>c.id))];
 const summaries=modes.map(mode=>{const all=cases.filter(x=>x.mode===mode),ok=all.filter(x=>x.status==='done');return {mode,attempts:all.length,successes:ok.length,referenceScore:mean(all.map(x=>x.status==='done'?x.referenceScore:0)),werSuccessfulOnly:mean(ok.map(x=>x.wer)),cerSuccessfulOnly:mean(ok.map(x=>x.cer)),medianMsDescriptive:median(ok.map(x=>x.elapsedMs)),routes:Object.fromEntries(['anydoc','docling','liteparse','liteparse-ocr'].map(m=>[m,ok.filter(x=>x.selected===m).length]))}});
 const comparisons=['anydoc','auto-v1'].map(mode=>{const pairs=ids.map(id=>{const a=cases.find(x=>x.id===id&&x.mode===mode),b=cases.find(x=>x.id===id&&x.mode==='auto');return {id,delta:(b.referenceScore??0)-(a.referenceScore??0),bothSucceeded:a.status==='done'&&b.status==='done',baselineWer:a.wer,v2Wer:b.wer}});const both=pairs.filter(p=>p.bothSucceeded);const a=mean(both.map(p=>p.baselineWer)),b=mean(both.map(p=>p.v2Wer));return {baseline:mode,improved:pairs.filter(p=>p.delta>1e-8).length,tied:pairs.filter(p=>Math.abs(p.delta)<=1e-8).length,worse:pairs.filter(p=>p.delta< -1e-8).length,meanDelta:mean(pairs.map(p=>p.delta)),worstDelta:Math.min(...pairs.map(p=>p.delta)),pairedSuccessful:both.length,pairedMeanBaselineWer:a,pairedMeanV2Wer:b,relativeWerReduction:a>0?(a-b)/a:null,pairs}});
 return {name,pages:ids.length,cases:cases.length,summaries,comparisons};
}
const groups=[summarize('full-200',rows),summarize('previously-evaluated-40',rows.filter(r=>['full-05','full-10'].includes(r.split))),summarize('new-160',rows.filter(r=>!['full-05','full-10'].includes(r.split)))];
const report={schemaVersion:1,commit:reports[0].commit,baselineCommit:reports[0].baselineCommit,revision:reports[0].source.revision,metricsVersion:reports[0].metricsVersion,method:reports[0].method,limitations:'Text-only diagnostics, not official DP-Bench evaluation. No threshold tuning. Failed conversions score zero; WER comparisons use paired successful cases. Pooled timings are descriptive across runners; compare latency within each shard.',groups,shards:reports.map(r=>({split:r.source.split,environment:r.environment,fixtureCount:r.fixtureCount,summaries:r.summaries})),cases:rows};
await mkdir(output,{recursive:true});await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');
console.log('FULL_SUMMARY '+JSON.stringify(groups.map(g=>({...g,comparisons:g.comparisons.map(({pairs,...rest})=>rest)}))));
