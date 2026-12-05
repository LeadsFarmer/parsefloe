const MAX_BYTES=5*1024*1024;
const hints=new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','odt','ods','odp','rtf','epub','csv']);
let anydocInit, liteparseInit;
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
async function liteparse(bytes){
  if(new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')fail('LiteParse requires a PDF file. Choose AnyDoc for Office documents.');
  liteparseInit ??= import('@llamaindex/liteparse-wasm').then(async m=>{await m.default();return m;});
  const m=await liteparseInit;
  const parser=new m.LiteParse({ocrEnabled:false,outputFormat:'json',maxPages:50});
  try {
    const complexity=await parser.isComplex(bytes);
    if(!Array.isArray(complexity)||!complexity.length)fail('Unable to inspect PDF pages.');
    if(complexity.length>50)fail('This version supports PDFs of up to 50 pages in LiteParse.');
    const result=await parser.parse(bytes);
    const ocrPages=complexity.filter(x=>x.needsOcr).map(x=>x.pageNumber);
    if(typeof result.text!=='string'||!result.text.trim())fail('No native PDF text found. Scanned pages require OCR.');
    return {engine:'LiteParse',format:'pdf',ocr:false,complete:false,quality:ocrPages.length?'native_text_ocr_recommended':'native_text_only',ocrPages,totalPagesInspected:complexity.length,text:result.text,pages:result.pages,complexity};
  }finally{if(typeof parser.free==='function')parser.free();}
}
self.onmessage=async({data})=>{
  try{
    const bytes=new Uint8Array(data.buffer);
    if(!bytes.length||bytes.length>MAX_BYTES)fail('Choose a non-empty document of up to 5 MiB.');
    const result=data.engine==='liteparse'?await liteparse(bytes):await anydoc(bytes,data.name);
    const markdown=data.engine!=='liteparse';
    self.postMessage({ok:true,text:markdown?result.markdown:result.text,json:JSON.stringify(result,null,2),extension:markdown?'md':'txt',engine:result.engine,format:result.format,notice:markdown?'Review the extracted text. Scanned pages may require OCR.':(result.ocrPages.length?'OCR is recommended for '+result.ocrPages.length+' page(s). Output is incomplete.':'Native text only. OCR is disabled; completeness is not guaranteed.')});
  }catch(error){
    const detail=String(error?.message||error);
    const code=error?.code;
    let message='This document could not be converted. Try another supported file or parser.';
    if(code==='needsOcr'||/needs OCR|requires OCR|scanned pages|no native PDF text|No extractable text/i.test(detail))message='This document contains scanned or image-only pages. OCR is not available in this version.';
    else if(code==='encrypted'||/encrypt|password/i.test(detail))message='The file is encrypted or password protected.';
    else if(/LiteParse requires|up to 50 pages|non-empty document|Unable to inspect/i.test(detail))message=detail;
    self.postMessage({ok:false,message});
  }
};
