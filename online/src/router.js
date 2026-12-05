// Routing is deterministic and local. No AI API or external service is involved.
import {needsOcrPage,inspectionEvidence,mayPrefer} from './quality.js';
import {evaluateOcrAlternative,hasReadableTokens,OCR_GUARD_VERSION} from './ocr-guard.js';
export async function smartRoute({bytes,name,inspect,anydoc,liteparse,docling,language,assess=null,maxOcrPages=20,progress=()=>{}}){
  const pdf=new TextDecoder().decode(bytes.subarray(0,5))==='%PDF-';
  const attempts=[],warnings=[];
  let pages=null,qualityGuard=null,ocrGuard=null;
  const attempt=async(engine,fn)=>{
    progress(engine);
    try{const result=await fn();attempts.push({engine,status:'success'});return result}
    catch(e){attempts.push({engine,status:'failed'});throw e}
  };
  const finish=(result,selected,reason)=>({result,selected,inspection:inspectionEvidence(pages),routing:{version:OCR_GUARD_VERSION,mode:'auto',selected,reason,attempts,warnings,...(qualityGuard?{qualityGuard}:{}),...(ocrGuard?{ocrGuard}:{})}});
  async function guard(result,reason){
    const primary=assess?.(result,inspectionEvidence(pages));
    if(!docling||!primary?.severeTextIssue)return finish(result,'anydoc',reason);
    warnings.push('AnyDoc output contains substantial suspect characters; checking Docling.rs once.');
    try{
      const alternate=await attempt('docling',()=>docling(bytes,name));
      const report=assess(alternate,inspectionEvidence(pages));
      const preferred=mayPrefer(primary,report);
      qualityGuard={primary:'anydoc',alternative:'docling',primaryScore:primary.score,alternativeScore:report.score,selected:preferred?'docling':'anydoc'};
      if(preferred){warnings.push('Docling.rs returned fewer text corruption indicators. Review both results in Compare engines.');return finish(alternate,'docling','quality_guard_prefer_docling')}
    }catch{qualityGuard={primary:'anydoc',alternative:'docling',primaryScore:primary.score,alternativeStatus:'failed',selected:'anydoc'}}
    warnings.push('The extra check did not establish a less risky result; keeping AnyDoc. Review the output.');
    return finish(result,'anydoc',reason);
  }
  if(!pdf){
    try{return await guard(await attempt('anydoc',()=>anydoc(bytes,name)),'non_pdf_document')}
    catch(e){
      if(!docling||/encrypted|password/i.test(String(e?.message||e))||e?.code==='encrypted')throw e;
      warnings.push('AnyDoc could not convert this document; attempting Docling.rs.');
      return finish(await attempt('docling',()=>docling(bytes,name)),'docling','anydoc_failed_docling_fallback');
    }
  }
  try{progress('inspection');pages=await inspect(bytes);if(!Array.isArray(pages)||!pages.length)throw Error('No page metadata')}
  catch{pages=null;warnings.push('PDF inspection unavailable; using parser fallback.')}
  // Sparse native text alone is not evidence that a page is scanned.
  // LiteParse may flag ordinary short text pages (e.g. cover pages) as sparse.
  const needsOcr=pages?.some(needsOcrPage);
  if(needsOcr){
    let native=null;
    try{
      const candidate=await attempt('anydoc',()=>anydoc(bytes,name));
      if(hasReadableTokens(candidate))native=candidate;
      else warnings.push('Native extraction returned no readable words.');
    }catch(e){
      if(/encrypted|password/i.test(String(e?.message||e))||e?.code==='encrypted')throw e;
      warnings.push('Native Markdown was unavailable; OCR or native-text fallback will be attempted.');
    }
    const evidence=inspectionEvidence(pages);
    if(pages.length<=maxOcrPages){
      try{
        const ocr=await attempt('liteparse-ocr',()=>liteparse(bytes,true,language,pages));
        if(!native){
          ocrGuard={version:OCR_GUARD_VERSION,selected:'liteparse-ocr',reason:'native_unavailable'};
          return finish(ocr,'liteparse-ocr','ocr_native_unavailable');
        }
        ocrGuard=evaluateOcrAlternative(native,ocr,{nativeReport:assess?.(native,evidence),ocrReport:assess?.(ocr,evidence),expectedPages:evidence?.ocrRecommendedPages??null});
        if(ocrGuard.selected==='liteparse-ocr'){
          warnings.push('OCR passed the native-text preservation guard. Recognition and layout still require review.');
          return finish(ocr,'liteparse-ocr','ocr_guard_prefer_ocr');
        }
        warnings.push('OCR was not selected ('+ocrGuard.reason+'). Native Markdown is retained; OCR-recommended pages may contain missing text. Review both in Compare engines.');
        return finish(native,'anydoc','ocr_guard_preserve_native');
      }catch{
        warnings.push('Automatic OCR failed; retaining or attempting native extraction. Partial text may be returned.');
        if(native){
          ocrGuard={version:OCR_GUARD_VERSION,selected:'anydoc',reason:'ocr_failed'};
          return finish(native,'anydoc','ocr_failed_preserve_native');
        }
      }
    }else{
      warnings.push('OCR is recommended but the PDF exceeds the '+maxOcrPages+'-page OCR limit. Only native text will be attempted; split the PDF to OCR all pages.');
      if(native){
        ocrGuard={version:OCR_GUARD_VERSION,selected:'anydoc',reason:'ocr_page_limit'};
        return finish(native,'anydoc','ocr_page_limit_preserve_native');
      }
    }
    try{return finish(await attempt('liteparse',()=>liteparse(bytes,false,language,pages)),'liteparse','ocr_unavailable_native_fallback')}
    catch{throw Error('This PDF needs OCR, but automatic OCR could not finish within the page or device limits. Try splitting the PDF or selecting OCR manually.')}
  }
  try{return await guard(await attempt('anydoc',()=>anydoc(bytes,name)),pages?'native_pdf_prefer_markdown':'pdf_inspection_unavailable')}
  catch(e){
    if(/encrypted|password/i.test(String(e?.message||e))||e?.code==='encrypted')throw e;
    if(/needs OCR|requires OCR|No extractable text/i.test(String(e?.message||e))||e?.code==='needsOcr'){
      if(!pages||pages.length<=maxOcrPages){
        try{return finish(await attempt('liteparse-ocr',()=>liteparse(bytes,true,language,pages)),'liteparse-ocr','anydoc_reported_ocr_required')}
        catch{warnings.push('OCR fallback failed; attempting native PDF text.')}
      }else warnings.push('OCR page limit exceeded; attempting native PDF text only.');
    }
    if(docling){
      try{
        const result=await attempt('docling',()=>docling(bytes,name));
        warnings.push('AnyDoc could not convert this PDF; Docling.rs extracted its native text layer.');
        return finish(result,'docling','anydoc_failed_docling_fallback');
      }catch{warnings.push('Docling.rs fallback also failed.')}
    }
    warnings.push('AnyDoc could not convert this PDF; LiteParse was used as a fallback.');
    return finish(await attempt('liteparse',()=>liteparse(bytes,false,language,pages)),'liteparse','anydoc_failed_native_fallback');
  }
}
