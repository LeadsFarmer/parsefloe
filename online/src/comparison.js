import {tokenAgreement,mayPrefer} from './quality.js';
import {resultBytes} from './batch.js';
// Prefer the automatic route unless a severe text issue and material improvement are observed.
// Agreement is a diagnostic only; it is never used as ground truth or for automatic ranking.
export function recommend(candidates){
  const successes=candidates.filter(c=>c.result);
  if(!successes.length)return null;
  let pick=successes.find(c=>c.id==='auto')||successes[0];
  const initial=pick;
  for(const c of successes)if(c!==pick&&mayPrefer(pick.result.qualityReport,c.result.qualityReport))pick=c;
  return {id:pick.id,reason:pick!==initial?'fewer_severe_text_indicators':initial.id==='auto'?'preserve_automatic_route':'automatic_route_failed_review_required'};
}
const metaFor=(rows,rec,selected)=>({
  version:1,recommended:rec.id,reason:rec.reason,selected,
  method:'Reference-free quality indicators and sampled word-multiset overlap; not verified accuracy.',
  candidates:rows
});
export async function compareDocument({run,isPdf,remaining,isActive}){
  let used=0;const candidates=[];
  async function attempt(id,context=null){
    if(!isActive())return;
    const start=performance.now(),data=await run(id,context);
    if(!isActive())return;
    const row={id,elapsedMs:Math.round(performance.now()-start),result:null,error:null};
    if(data?.ok){
      // Reserve a small allowance for the shared comparison metadata appended to each JSON.
      const cost=resultBytes(data)+16384;
      if(used+cost<=remaining){used+=cost;row.result=data}
      else row.error='Output retention budget reached; compare fewer or smaller documents.';
    }else row.error=data?.message||'Conversion failed.';
    candidates.push(row);
  }
  await attempt('auto');
  const primary=candidates[0]?.result;
  const context=primary?.qualityReport?.evidence;
  const shared=context?.inspectedPages!=null?{inspectedPages:context.inspectedPages,ocrRecommendedPages:context.ocrRecommendedPages}:null;
  const requested=isPdf?['anydoc','docling','liteparse']:['anydoc','docling'];
  // When auto ran OCR but preserved native, make the rejected alternative reviewable.
  if(isPdf&&primary?.routing?.attempts?.some(a=>a.engine==='liteparse-ocr'))requested.push('liteparse-ocr');
  for(const id of requested){
    if(primary?.routing?.selected===id)continue;
    await attempt(id,shared);
  }
  const rec=recommend(candidates);
  if(!rec)return {ok:false,message:'No comparison engine returned a usable result. '+(candidates[0]?.error||'')};
  const reference=candidates.find(c=>c.id===rec.id).result;
  const rows=candidates.map(c=>({id:c.id,engine:c.result?.routing?.selected??null,status:c.result?'done':'error',elapsedMs:c.elapsedMs,error:c.error,score:c.result?.qualityReport?.score??null,level:c.result?.qualityReport?.level??null,characters:c.result?.qualityReport?.metrics.characters??null,agreement:c.result?tokenAgreement(reference.text,c.result.text):null}));
  // Do not switch a result just because it has more text or better word overlap.
  const variants=candidates.filter(c=>c.result).map(c=>{
    const comparison=metaFor(rows,rec,c.id);
    const json=c.result.json.trimEnd().slice(0,-1)+',\n  "comparison": '+JSON.stringify(comparison,null,2)+'\n}';
    return {id:c.id,result:{...c.result,json,comparison}};
  });
  const retainedBytes=variants.reduce((n,v)=>n+resultBytes(v.result),0);
  if(retainedBytes>remaining)return {ok:false,message:'Comparison output exceeds the memory budget. Convert fewer or smaller documents.'};
  return {ok:true,variants,selected:rec.id,retainedBytes};
}
