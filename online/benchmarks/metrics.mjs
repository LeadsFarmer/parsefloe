// Reference-based metrics for a small synthetic text corpus, independent of Quality v1.0.
export const METRICS_VERSION='1.0';
export function tokens(text){
  return String(text??'').normalize('NFKC').toLowerCase()
    .replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/g,' ')
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g,'$1')
    .replace(/<\/?[a-z][^>]*>/gi,' ')
    .match(/[\p{L}\p{N}]+/gu)||[];
}
export function editDistance(a,b){
  // O(min(a,b)) memory; references are deliberately short.
  if(a.length>b.length)[a,b]=[b,a];
  let prev=Array.from({length:a.length+1},(_,i)=>i),next=new Array(a.length+1);
  for(let j=1;j<=b.length;j++){
    next[0]=j;
    for(let i=1;i<=a.length;i++)next[i]=Math.min(next[i-1]+1,prev[i]+1,prev[i-1]+(a[i-1]===b[j-1]?0:1));
    [prev,next]=[next,prev];
  }
  return prev[a.length];
}
const equal=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
const includes=(haystack,needle)=>needle.length>0&&haystack.some((_,i)=>i+needle.length<=haystack.length&&needle.every((x,j)=>haystack[i+j]===x));
const ratio=(n,d)=>d?n/d:null;
export function scoreOutput(reference,output,rows=[],markdown=false){
  const expected=tokens(reference),actual=tokens(output);
  if(!expected.length)throw Error('Empty ground-truth reference');
  const expectedChars=Array.from(expected.join(' ')),actualChars=Array.from(actual.join(' '));
  if(actual.length>10000||actualChars.length>50000)throw Error('Output exceeds benchmark metric limits');
  const wordEdits=editDistance(expected,actual),charEdits=editDistance(expectedChars,actualChars);
  const observed=rows.filter(row=>includes(actual,tokens(row.join(' ')))).length;
  // A deliberately strict Markdown pipe-row proxy, not a table-structure benchmark.
  const pipeRows=markdown?String(output).split(/\r?\n/).filter(l=>l.includes('|')).map(l=>{
    const stripped=l.trim().replace(/^\|/,'').replace(/\|$/,'');
    return stripped.split('|').map(c=>tokens(c).join(' '));
  }):[];
  const markdownRows=markdown&&rows.length?rows.filter(row=>pipeRows.some(r=>equal(r,row.map(c=>tokens(c).join(' '))))).length:null;
  return {referenceWords:expected.length,outputWords:actual.length,wordEdits,referenceCharacters:expectedChars.length,characterEdits:charEdits,
    wordErrorRate:wordEdits/expected.length,characterErrorRate:charEdits/expectedChars.length,
    referenceScore:Math.max(0,1-wordEdits/expected.length),
    rowRecall:ratio(observed,rows.length),rowsFound:rows.length?observed:null,rowsExpected:rows.length||null,
    markdownRowRecall:markdownRows===null?null:ratio(markdownRows,rows.length)};
}
export const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export const median=xs=>{if(!xs.length)return null;const a=[...xs].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length%2?a[i]:(a[i-1]+a[i])/2};
export function summarizeTrials(trials){
  const successes=trials.filter(t=>t.status==='done');
  const scores=trials.map(t=>t.status==='done'?t.metrics.referenceScore:0);
  return {successes:successes.length,attempts:trials.length,referenceScore:mean(scores),
    wordErrorRate:mean(successes.map(t=>t.metrics.wordErrorRate)),characterErrorRate:mean(successes.map(t=>t.metrics.characterErrorRate)),
    medianMs:median(successes.map(t=>t.elapsedMs)),minMs:successes.length?Math.min(...successes.map(t=>t.elapsedMs)):null,maxMs:successes.length?Math.max(...successes.map(t=>t.elapsedMs)):null,
    rowRecall:mean(successes.map(t=>t.metrics.rowRecall).filter(x=>x!==null)),
    markdownRowRecall:mean(successes.map(t=>t.metrics.markdownRowRecall).filter(x=>x!==null))};
}
