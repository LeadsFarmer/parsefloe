import {normalizeOcrLanguage} from './ocr-languages.js';
import {MAX_BYTES,MAX_MIB,MAX_NATIVE_PAGES,MAX_OCR_PAGES} from './limits.js';
import {smartRoute} from './router.js';
import {convertDocling} from './docling.js';
import {assessExtraction} from './quality.js';
const hints=new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','odt','ods','odp','rtf','epub','csv']);
let anydocInit,liteparseInit,ocrSequence=0;
const pending=new Map();
function fail(message){throw new Error(message)}
async function anydoc(bytes,name){
  anydocInit ??= import('@firecrawl/anydoc-wasm').then(async m=>{await m.default();return m;});
  const m=await anydocInit;
  const extension=name.split('.').pop()?.toLowerCase();
  const detected=m.formatFromBytes(bytes);
  const hint=detected || (hints.has(extension)?extension:undefined);
  const markdown=m.toMarkdownBytes(bytes,hint);
  if(typeof markdown!=='string'||!markdown.trim())fail('No extractable text found. The document may require OCR.');
  return {engine:'AnyDoc',format:detected||hint||null,markdown,bytes:bytes.length};
}
function requestOcr(imageData,width,height){
  // Copy out of WASM memory before transferring to the UI's dedicated Tesseract worker.
  const image=new Uint8Array(imageData).slice().buffer;
  const id=++ocrSequence;
  return new Promise((resolve,reject)=>{
    pending.set(id,{resolve,reject});
    self.postMessage({kind:'ocr',id,image,width,height},[image]);
  });
}
async function inspectPdf(bytes){
  liteparseInit ??= import('@llamaindex/liteparse-wasm').then(async m=>{await m.default();return m;});
  const m=await liteparseInit,parser=new m.LiteParse({ocrEnabled:false,outputFormat:'json',maxPages:MAX_NATIVE_PAGES,numWorkers:1});
  try{return await parser.isComplex(bytes)}finally{if(typeof parser.free==='function')parser.free()}
}
async function liteparse(bytes,ocr,language,inspection=null){
  if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')fail('LiteParse requires a PDF file. Choose AnyDoc for Office documents.');
  liteparseInit ??= import('@llamaindex/liteparse-wasm').then(async m=>{await m.default();return m;});
  const m=await liteparseInit;
  const maxPages=ocr?MAX_OCR_PAGES:MAX_NATIVE_PAGES;
  let attempted=0,succeeded=0,failed=0;
  const config={ocrEnabled:ocr,outputFormat:'json',maxPages,numWorkers:1,ocrLanguage:language};
  if(ocr)config.ocrEngine={async recognize(imageData,width,height){
    attempted++;
    try{const words=await requestOcr(imageData,width,height);succeeded++;return words}
    catch(e){failed++;throw e}
  }};
  const parser=new m.LiteParse(config);
  try{
    const complexity=inspection??await parser.isComplex(bytes);
    if(!Array.isArray(complexity)||!complexity.length)fail('Unable to inspect PDF pages.');
    if(complexity.length>maxPages)fail('This mode supports PDFs of up to '+maxPages+' pages.');
    const result=await parser.parse(bytes);
    const ocrPages=complexity.filter(x=>x.needsOcr).map(x=>x.pageNumber);
    if(typeof result.text!=='string'||!result.text.trim())fail(ocr?'No text was recognized. Try a clearer scan or another OCR language.':'No native PDF text found. Scanned pages require OCR.');
    return {engine:'LiteParse',format:'pdf',ocr,ocrLanguage:ocr?language:null,complete:false,quality:ocr?(failed?'ocr_partial':attempted?'ocr_experimental':'native_text_only'):(ocrPages.length?'native_text_ocr_recommended':'native_text_only'),ocrPages,ocrAttempted:attempted,ocrSucceeded:succeeded,ocrFailed:failed,totalPagesInspected:complexity.length,text:result.text,pages:result.pages,complexity};
  }finally{if(typeof parser.free==='function')parser.free();}
}
self.onmessage=async({data})=>{
  if(data.kind==='ocr-result'){
    const request=pending.get(data.id);if(!request)return;pending.delete(data.id);
    if(data.error)request.reject(new Error(data.error));else request.resolve(data.words);return;
  }
  try{
    const bytes=new Uint8Array(data.buffer);
    if(!bytes.length||bytes.length>MAX_BYTES)fail('Choose a non-empty document of up to '+MAX_MIB+' MiB.');
    const language=normalizeOcrLanguage(data.language);
    let selected=data.engine,result,routing,inspection=data.qualityContext??null;
    if(selected==='auto'){
      const routed=await smartRoute({bytes,name:data.name,inspect:inspectPdf,anydoc,liteparse,docling:convertDocling,language,assess:assessExtraction,maxOcrPages:MAX_OCR_PAGES,progress:engine=>self.postMessage({kind:'routing',engine})});
      ({selected,result,routing,inspection}=routed);
    }else{
      result=selected==='anydoc'?await anydoc(bytes,data.name):selected==='docling'?await convertDocling(bytes,data.name):await liteparse(bytes,selected==='liteparse-ocr',language);
      routing={mode:'manual',selected,reason:'user_selected',attempts:[{engine:selected,status:'success'}],warnings:[]};
    }
    const markdown=selected==='anydoc'||selected==='docling',ocr=selected==='liteparse-ocr';
    const notice=selected==='docling'?'Docling.rs lightweight mode. PDF extraction uses the native text layer, without ML layout or OCR. Review the output.':markdown?'Review the extracted text. For scanned PDFs choose the local OCR mode.':ocr?(result.ocrFailed?'Some OCR pages failed. Review the partial output.':result.ocrAttempted?'Local OCR attempted on '+result.ocrAttempted+' page(s). Review the experimental output; completeness is not guaranteed.':'No OCR was required by the parser. Review the extracted text.'):(result.ocrPages.length?'OCR is recommended for '+result.ocrPages.length+' page(s). Choose the local OCR mode.':'Native text only; completeness is not guaranteed.');
    const text=markdown?result.markdown:result.text;
    const qualityReport=assessExtraction(result,inspection);
    const json=JSON.stringify({...result,routing,qualityReport},null,2);
    self.postMessage({ok:true,text,json,extension:markdown?'md':'txt',engine:result.engine,format:result.format,routing,qualityReport,noticeMessage:notice,notice:[...routing.warnings,notice].join(' ')});
  }catch(error){
    const detail=String(error?.message||error);
    const code=error?.code;
    let message='This document could not be converted. Try another supported file or parser.';
    if(/Unsupported OCR language/i.test(detail))message=detail;
    else if(/No text was recognized/i.test(detail))message=detail;
    else if(code==='needsOcr'||/needs OCR|requires OCR|scanned pages|no native PDF text|No extractable text/i.test(detail))message='This document may contain scanned or image-only pages. Choose LiteParse + local OCR.';
    else if(code==='encrypted'||/encrypt|password/i.test(detail))message='The file is encrypted or password protected.';
    else if(/LiteParse requires|up to \d+ pages|non-empty document|Unable to inspect|automatic OCR could not finish/i.test(detail))message=detail;
    self.postMessage({ok:false,message});
  }
};
