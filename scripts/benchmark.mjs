import { samplePdf } from './sample-pdf.mjs';
import { performance } from 'node:perf_hooks';
import { writeFile } from 'node:fs/promises';

const token = process.env.PARSEFLOE_TOKEN || 'local-test-only';
const trials = Number(process.env.TRIALS || 5);
if (!Number.isInteger(trials) || trials < 1 || trials > 100) throw Error('TRIALS must be 1–100');
const pdf = samplePdf();
const targets = [
  {name:'AnyDoc', base:process.env.ANYDOC_URL || 'http://127.0.0.1:8787', endpoint:'/parse?format=pdf', field:'markdown'},
  {name:'LiteParse', base:process.env.LITEPARSE_URL || 'http://127.0.0.1:8789', endpoint:'/parse', field:'text'}
];
async function parse(t) {
  const start = performance.now();
  const response = await fetch(t.base+t.endpoint, {method:'POST', headers:{authorization:'Bearer '+token,'content-type':'application/pdf'}, body:pdf, signal:AbortSignal.timeout(60000)});
  const result = await response.json();
  const ms = performance.now()-start;
  if (!response.ok) throw Error(t.name+' HTTP '+response.status+': '+(result.error || 'unknown'));
  const output = result[t.field];
  if (typeof output !== 'string' || !/ParseFloe\s+sample\s+document/i.test(output) || !/Document\s+parsing\s+at\s+the\s+edge/i.test(output)) throw Error(t.name+': expected fixture text not found');
  return {ms, chars:output.length, complete:result.complete ?? null};
}
const results = [];
for (const t of targets) {
  await parse(t); // unmeasured warmup
  const samples = [];
  for(let i=0;i<trials;i++) samples.push(await parse(t));
  const sorted = samples.map(s=>s.ms).sort((a,b)=>a-b);
  const median = sorted.length%2 ? sorted[(sorted.length-1)/2] : (sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
  results.push({engine:t.name, trials, medianMs:Math.round(median*10)/10, minMs:Math.round(sorted[0]*10)/10, maxMs:Math.round(sorted.at(-1)*10)/10, outputChars:samples[0].chars, complete:samples[0].complete, allExpectedTextFound:true});
}
const report = {fixture:'synthetic native-text PDF, one page', bytes:pdf.length, node:process.version, platform:process.platform, arch:process.arch, methodology:'sequential HTTP wall-clock latency after one warmup per engine; not CPU or memory usage', results};
console.log(JSON.stringify(report,null,2));
if (process.env.BENCHMARK_OUTPUT) await writeFile(process.env.BENCHMARK_OUTPUT,JSON.stringify(report,null,2)+'\n');
