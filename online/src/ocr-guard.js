// Conservative native-vs-OCR acceptance guard. No reference text, model, or API.
// The thresholds are policy v2.0, frozen before the holdout evaluation.
export const OCR_GUARD_VERSION='2.0';
export const OCR_GUARD_POLICY=Object.freeze({maxCharacters:240000,maxTokens:4096,minWordRetention:.85,minOrderedRetention:.80,minLengthRatio:.85});
function words(value){
  const text=String(value??'');
  if(text.length>OCR_GUARD_POLICY.maxCharacters)return null;
  const normalized=text.normalize('NFKC').toLowerCase()
    .replace(/<!--[\s\S]*?-->/g,' ')
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/g,' ')
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g,'$1')
    .replace(/<\/?[a-z][^>]*>/gi,' ');
  const out=[];
  for(const match of normalized.matchAll(/[\p{L}\p{N}]+/gu)){
    if(out.length>=OCR_GUARD_POLICY.maxTokens)return null;
    out.push(match[0]);
  }
  return out;
}
const textOf=result=>result?.markdown??result?.text??'';
export function hasReadableTokens(result){const a=words(textOf(result));return a===null||a.length>0}
function intersection(a,b){
  const counts=new Map();
  for(const word of a)counts.set(word,(counts.get(word)||0)+1);
  let count=0;
  for(const word of b){const n=counts.get(word)||0;if(n>0){counts.set(word,n-1);count++}}
  return count;
}
// Longest common subsequence; bounded to 4096 words each, O(min(n,m)) memory.
function lcs(a,b){
  if(a.length>b.length)[a,b]=[b,a];
  let prev=new Uint16Array(a.length+1),next=new Uint16Array(a.length+1);
  for(const word of b){
    next[0]=0;
    for(let i=1;i<=a.length;i++)next[i]=a[i-1]===word?prev[i-1]+1:Math.max(prev[i],next[i-1]);
    [prev,next]=[next,prev];
  }
  return prev[a.length];
}
const round=x=>Math.round(x*10000)/10000;
export function evaluateOcrAlternative(native,ocr,{nativeReport=null,ocrReport=null,expectedPages=null}={}){
  const policy=OCR_GUARD_POLICY;
  const attempted=Number(ocr?.ocrAttempted||0),succeeded=Number(ocr?.ocrSucceeded||0),failed=Number(ocr?.ocrFailed||0);
  const a=words(textOf(native)),b=words(textOf(ocr));
  const result={version:OCR_GUARD_VERSION,selected:'anydoc',reason:null,nativeWords:a?.length??null,ocrWords:b?.length??null,
    ocrAttempted:attempted,ocrSucceeded:succeeded,ocrFailed:failed,expectedPages,
    nativeWordRetention:null,nativeOrderedRetention:null,lengthRatio:null,novelOcrWords:null,policy};
  const choose=(selected,reason)=>({...result,selected,reason});
  if(!b?.length&&b!==null)return choose('anydoc','ocr_no_readable_tokens');
  if(failed>0||succeeded<1||(expectedPages!==null&&succeeded<expectedPages)||ocrReport?.unresolvedOcr)return choose('anydoc','ocr_completion_unverified');
  if(ocrReport?.severeTextIssue)return choose('anydoc','ocr_text_corruption');
  if(a!==null&&a.length===0)return choose('liteparse-ocr','native_no_readable_tokens');
  if(a===null||b===null)return choose('anydoc','comparison_budget_exceeded');
  if(nativeReport?.severeTextIssue)return choose('liteparse-ocr','native_text_corruption_ocr_clear');
  const shared=intersection(a,b),ordered=lcs(a,b);
  const retention=shared/a.length,order=ordered/a.length,length=b.length/a.length;
  result.nativeWordRetention=round(retention);result.nativeOrderedRetention=round(order);result.lengthRatio=round(length);result.novelOcrWords=b.length-shared;
  if(length<policy.minLengthRatio||retention<policy.minWordRetention)return choose('anydoc','ocr_native_content_loss_risk');
  if(order<policy.minOrderedRetention)return choose('anydoc','ocr_reading_order_disagreement');
  const repeated=report=>report?.flags?.some(f=>f.code==='repeated_lines')||false;
  if(repeated(ocrReport)&&!repeated(nativeReport))return choose('anydoc','ocr_repetition_risk');
  // If the alternative adds no new normalized words, retain native Markdown.
  if(result.novelOcrWords===0)return choose('anydoc','native_preferred_no_new_ocr_words');
  return choose('liteparse-ocr','ocr_preserves_native_text_with_changes');
}
