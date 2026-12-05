// Versioned, reference-free risk indicators. Not accuracy, confidence, or ground truth.
export const QUALITY_VERSION='1.0';
const SAMPLE_LIMIT=120000;
export function needsOcrPage(p){
  if(!p?.needsOcr)return false;
  const reasons=Array.isArray(p.reasons)?p.reasons:[];
  return !(reasons.length&&reasons.every(r=>r==='sparse-text')&&p.textLength>0&&!p.hasSubstantialImages&&!p.fullPageImage&&!p.isGarbled);
}
export function inspectionEvidence(pages){
  return Array.isArray(pages)&&pages.length?{inspectedPages:pages.length,ocrRecommendedPages:pages.filter(needsOcrPage).length}:null;
}
function sample(text){
  return text.length<=SAMPLE_LIMIT?text:text.slice(0,SAMPLE_LIMIT/2)+'\n'+text.slice(-SAMPLE_LIMIT/2);
}
function content(text){
  return sample(String(text??'')).normalize('NFKC').replace(/<!--[\s\S]*?-->/g,' ').replace(/!\[[^\]\n]*\]\([^)\n]*\)/g,' ').replace(/\[([^\]\n]+)\]\([^)\n]*\)/g,'$1');
}
const round=n=>Math.round(n*1000)/1000;
export function assessExtraction(result,context=null){
  const text=String(result.markdown??result.text??'');
  const examined=content(text);
  let visible=0,letters=0,damaged=0;
  for(const ch of examined){
    if(/\s/u.test(ch))continue;
    visible++;
    if(/[\p{L}\p{N}]/u.test(ch))letters++;
    if(/[\uFFFD\u0000-\u0008\u000B\u000E-\u001F\u007F-\u009F]/u.test(ch))damaged++;
  }
  const lines=examined.split(/\r?\n/).map(x=>x.trim()).filter(x=>x.length>=24);
  const counts=new Map();
  for(const line of lines)counts.set(line,(counts.get(line)||0)+1);
  let repeats=0;for(const count of counts.values())if(count>=4)repeats+=count-1;
  const damageRate=damaged/Math.max(1,visible),repeatRate=repeats/Math.max(1,lines.length);
  const own=inspectionEvidence(result.complexity);
  const evidence=own??context??null;
  const expected=evidence?.ocrRecommendedPages??null;
  const attempted=Number(result.ocrAttempted||0),succeeded=Number(result.ocrSucceeded||0),failed=Number(result.ocrFailed||0);
  const flags=[];
  const flag=(code,severity,penalty,message)=>flags.push({code,severity,penalty,message});
  const severeTextIssue=damaged>=2&&damageRate>=.02;
  if(severeTextIssue)flag('damaged_text','high',60,'A significant share of the sampled output contains replacement or control characters.');
  else if(damaged>0)flag('suspect_characters','review',12,'Replacement or control characters were found in the sampled output.');
  if(letters===0)flag('no_alphanumeric_text','review',25,'No letters or numbers found in the text sample; this may be intentional.');
  if(lines.length>=4&&repeatRate>=.3)flag('repeated_lines','review',15,'Many identical long lines repeat; review for duplicate extraction.');
  const unresolvedOcr=expected!==null&&expected>0&&(!result.ocr||attempted===0||failed>0||succeeded<expected);
  if(unresolvedOcr)flag('ocr_coverage_risk','high',45,'Inspection recommended OCR on one or more pages; native text or partial OCR may omit content.');
  else if(failed>0)flag('ocr_failures','high',40,'At least one OCR call failed.');
  if(result.ocr&&attempted>0)flag('ocr_unverified','review',10,'OCR was used. Recognition accuracy has not been verified against a reference.');
  const score=Math.max(0,100-flags.reduce((n,f)=>n+f.penalty,0));
  return {version:QUALITY_VERSION,kind:'heuristic_not_accuracy',score,level:flags.some(f=>f.severity==='high')?'high_risk':flags.length?'review':'no_obvious_warning',severeTextIssue,unresolvedOcr,
    metrics:{characters:text.length,sampleCharacters:examined.length,sampled:text.length>SAMPLE_LIMIT,visibleCharacters:visible,alphanumericCharacters:letters,suspectCharacters:damaged,suspectRatio:round(damageRate),repeatedLongLineRatio:round(repeatRate)},
    evidence:{inspectedPages:evidence?.inspectedPages??null,ocrRecommendedPages:expected,ocrAttempted:attempted,ocrSucceeded:succeeded,ocrFailed:failed},
    flags,disclaimer:'Reference-free indicators only; a high score does not establish accuracy, completeness or correct reading order.'};
}
// Multiset Jaccard of sampled Unicode words/numbers; deliberately ignores order and layout.
export function tokenAgreement(a,b){
  const tokens=text=>{const out=new Map();for(const m of content(text).toLowerCase().matchAll(/[\p{L}\p{N}]+/gu)){const w=m[0];out.set(w,(out.get(w)||0)+1)}return out};
  const aa=tokens(a),bb=tokens(b);
  let intersection=0,union=0;
  for(const [w,n] of aa){const m=bb.get(w)||0;intersection+=Math.min(n,m);union+=Math.max(n,m)}
  for(const [w,n] of bb)if(!aa.has(w))union+=n;
  return union?Math.round(100*intersection/union):null;
}
export function mayPrefer(primary,alternative){
  return !!primary?.severeTextIssue&&!alternative?.severeTextIssue&&!alternative?.unresolvedOcr&&alternative.score>=primary.score+15;
}
