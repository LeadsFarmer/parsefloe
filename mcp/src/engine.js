import {normalizeOcrLanguage} from '../generated/ocr-languages.js';
import {readFile,readdir} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {smartRoute} from '../generated/router.js';
import {assessExtraction,inspectionEvidence,tokenAgreement} from '../generated/quality.js';
const MAX_NATIVE_PAGES=50,MAX_OCR_PAGES=20,MAX_OUTPUT=2_000_000;
const hints=new Set(['pdf','doc','docx','ppt','pptx','xls','xlsx','odt','ods','odp','rtf','epub','csv']);
let anydocInit,liteparseInit,doclingInit;
const isPdf=bytes=>new TextDecoder().decode(bytes.subarray(0,5))==='%PDF-';
async function initWasm(specifier){
  const module=await import(specifier);
  const dir=dirname(fileURLToPath(import.meta.resolve(specifier)));
  const matches=(await readdir(dir)).filter(n=>n.endsWith('_bg.wasm'));
  if(matches.length!==1)throw Error('Missing local WASM module: '+specifier);
  const binary=await readFile(join(dir,matches[0]));
  if(typeof module.initSync==='function')module.initSync({module:binary});
  else await module.default({module_or_path:binary});
  return module;
}
async function anydoc(bytes,name){
  anydocInit??=initWasm('@firecrawl/anydoc-wasm');const m=await anydocInit;
  const ext=name.split('.').pop()?.toLowerCase(),detected=m.formatFromBytes(bytes),hint=detected||(hints.has(ext)?ext:undefined);
  const markdown=m.toMarkdownBytes(bytes,hint);
  if(typeof markdown!=='string'||!markdown.trim())throw Error('No extractable text found. The document may require OCR.');
  return {engine:'AnyDoc',format:detected||hint||null,markdown,bytes:bytes.length};
}
async function docling(bytes,name){
  doclingInit??=initWasm('docling.rs-wasm/web');const m=await doclingInit;
  const filename=isPdf(bytes)&&!/\.pdf$/i.test(name)?name+'.pdf':name;
  const markdown=m.convert(bytes,filename,'md','placeholder');
  if(typeof markdown!=='string'||!markdown.trim())throw Error('No extractable text found. The document may require OCR.');
  return {engine:'Docling.rs',format:isPdf(bytes)?'pdf':filename.split('.').pop()?.toLowerCase()||null,markdown,bytes:bytes.length,ocr:false,complete:false,quality:'native_or_declarative_conversion'};
}
async function inspectPdf(bytes){
  if(!isPdf(bytes))throw Error('PDF required');
  liteparseInit??=initWasm('@llamaindex/liteparse-wasm');const m=await liteparseInit;
  const parser=new m.LiteParse({ocrEnabled:false,outputFormat:'json',maxPages:MAX_NATIVE_PAGES,numWorkers:1});
  try{const p=await parser.isComplex(bytes);if(!Array.isArray(p)||!p.length)throw Error('Unable to inspect PDF');return p}
  finally{parser.free?.()}
}
async function makeOcr(language){
  const {createWorker}=await import('tesseract.js');
  const langPath=fileURLToPath(new URL('../generated/lang/',import.meta.url));
  return createWorker(normalizeOcrLanguage(language).split('+'),1,{langPath,cacheMethod:'none',gzip:true,logger:()=>{}});
}
async function recognize(recognizer,image,width,height){
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||width*height>30_000_000)throw Error('OCR raster exceeds local safety limit.');
  const {data}=await recognizer.recognize(Buffer.from(image),{}, {blocks:true,text:true});
  const words=[];
  for(const block of data.blocks||[])for(const para of block.paragraphs||[])for(const line of para.lines||[])for(const word of line.words||[]){
    const b=word.bbox;
    if(word.text?.trim()&&b&&[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite))words.push({text:word.text,bbox:[b.x0,b.y0,b.x1,b.y1],confidence:Math.max(0,Math.min(1,(word.confidence||0)/100))});
  }
  if(!words.length&&data.text?.trim())throw Error('OCR did not return usable word positions.');
  return words;
}
async function liteparse(bytes,ocr,language,inspection=null){
  if(!isPdf(bytes))throw Error('LiteParse requires PDF');
  liteparseInit??=initWasm('@llamaindex/liteparse-wasm');const m=await liteparseInit;
  const maxPages=ocr?MAX_OCR_PAGES:MAX_NATIVE_PAGES;let attempted=0,succeeded=0,failed=0,recognizer=null,recognizerInit;
  const config={ocrEnabled:ocr,outputFormat:'json',maxPages,numWorkers:1,ocrLanguage:language};
  if(ocr)config.ocrEngine={async recognize(image,width,height){
    attempted++;
    try{recognizerInit??=makeOcr(language).then(w=>(recognizer=w));const w=await recognizerInit;const words=await recognize(w,new Uint8Array(image).slice(),width,height);succeeded++;return words}
    catch(e){failed++;throw e}
  }};
  const parser=new m.LiteParse(config);
  try{
    const complexity=inspection??await parser.isComplex(bytes);
    if(!Array.isArray(complexity)||!complexity.length||complexity.length>maxPages)throw Error('PDF page inspection failed or exceeded page limit');
    const result=await parser.parse(bytes);
    if(typeof result.text!=='string'||!result.text.trim())throw Error('No extractable text found. Scanned pages require OCR.');
    return {engine:'LiteParse',format:'pdf',ocr,ocrLanguage:ocr?language:null,complete:false,text:result.text,complexity,ocrPages:complexity.filter(x=>x.needsOcr).map(x=>x.pageNumber),ocrAttempted:attempted,ocrSucceeded:succeeded,ocrFailed:failed,totalPagesInspected:complexity.length};
  }finally{parser.free?.();if(recognizer)await recognizer.terminate().catch(()=>{})}
}
export const engineIds=['auto','anydoc','docling','liteparse','liteparse-ocr'];
function boundedText(result){const text=result.markdown??result.text;if(typeof text!=='string'||!text.trim()||text.length>MAX_OUTPUT)throw Error('Output is empty or exceeds local text limit');return text}
async function parse(bytes,name,mode,language){
  if(!engineIds.includes(mode))throw Error('Unsupported engine');
  let result,routing,inspection=null;
  if(mode==='auto')({result,routing,inspection}=await smartRoute({bytes,name,inspect:inspectPdf,anydoc,docling,liteparse,language,assess:assessExtraction,maxOcrPages:MAX_OCR_PAGES}));
  else{
    result=mode==='anydoc'?await anydoc(bytes,name):mode==='docling'?await docling(bytes,name):await liteparse(bytes,mode==='liteparse-ocr',language);
    routing={mode:'manual',selected:mode,reason:'user_selected',attempts:[{engine:mode,status:'success'}],warnings:[]};
  }
  const text=boundedText(result);
  return {text,engine:result.engine,format:result.format,extension:typeof result.markdown==='string'?'md':'txt',ocrLanguage:result.ocrLanguage??null,complete:false,routing,qualityReport:assessExtraction(result,inspection)};
}
function safeFailure(e){const detail=String(e?.message||e);if(/encrypt|password/i.test(detail)||e?.code==='encrypted')return 'encrypted_document';if(/OCR|scanned|no extractable text/i.test(detail))return 'ocr_required_or_unavailable';if(/page limit|page inspection/i.test(detail))return 'page_limit_or_inspection_failed';if(/output.*limit/i.test(detail))return 'output_limit';return 'conversion_failed'}
export async function perform({bytes,name,operation,engine='auto',language='eng'}){
  bytes=new Uint8Array(bytes);language=normalizeOcrLanguage(language);
  if(operation==='inspect'){
    anydocInit??=initWasm('@firecrawl/anydoc-wasm');const m=await anydocInit;
    const format=isPdf(bytes)?'pdf':m.formatFromBytes(bytes)||name.split('.').pop()?.toLowerCase()||null;
    const pages=isPdf(bytes)?await inspectPdf(bytes):null;
    return {format,inputBytes:bytes.length,inspection:inspectionEvidence(pages),pages:pages?.slice(0,50).map(p=>({pageNumber:p.pageNumber,needsOcr:!!p.needsOcr,reasons:Array.isArray(p.reasons)?p.reasons.slice(0,16).map(String):[],textLength:p.textLength??null}))??null};
  }
  if(operation==='compare'){
    const modes=isPdf(bytes)?['auto','anydoc','docling','liteparse','liteparse-ocr']:['auto','anydoc','docling'];
    const results=[];let reference=null;
    for(const mode of modes){
      const start=performance.now();
      try{
        const r=await parse(bytes,name,mode,language);
        if(mode==='auto')reference=r.text;
        results.push({mode,status:'done',selected:r.routing.selected,elapsedMs:Math.round(performance.now()-start),characters:r.text.length,qualityReport:r.qualityReport,routing:r.routing,wordOverlapWithAuto:reference===null?null:tokenAgreement(reference,r.text),preview:r.text.slice(0,1500)});
      }catch(e){results.push({mode,status:'error',elapsedMs:Math.round(performance.now()-start),error:safeFailure(e)})}
    }
    return {results,disclaimer:'Times include initialization; word overlap and quality indicators are not verified accuracy. Use parse_document with an explicit engine to read its full result.'};
  }
  return parse(bytes,name,engine,language);
}
export {safeFailure};
