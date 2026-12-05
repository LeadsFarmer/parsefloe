import {initSync, LiteParse} from '@llamaindex/liteparse-wasm';
import wasm from './liteparse.wasm';
const MAX=5*1024*1024;
let initialized=false;
function init(){if(!initialized){initSync({module:wasm});initialized=true;}}
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
async function auth(req,token){
 const encoder=new TextEncoder();
 const [a,b]=await Promise.all([req.headers.get('authorization')||'','Bearer '+token].map(v=>crypto.subtle.digest('SHA-256',encoder.encode(v))));
 return crypto.subtle.timingSafeEqual(a,b);
}
async function bounded(req){
 if(Number(req.headers.get('content-length'))>MAX)throw new RangeError();
 if(!req.body)return new Uint8Array();
 const reader=req.body.getReader(), chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX){await reader.cancel();throw new RangeError();}chunks.push(value);}}finally{reader.releaseLock();}
 const out=new Uint8Array(size);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out;
}
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(path==='/health'&&req.method==='GET'){try{init();return json({ready:true,engine:'liteparse',version:'2.21.5',ocr:false});}catch{return json({ready:false},503);}}
 if(path!=='/parse')return json({error:'not_found'},404);
 if(req.method!=='POST')return json({error:'method_not_allowed'},405);
 if(!env.API_TOKEN||env.API_TOKEN==='REPLACE_WITH_RANDOM_TOKEN')return json({error:'service_not_configured'},503);
 if(!await auth(req,env.API_TOKEN))return json({error:'unauthorized'},401);
 let bytes;try{bytes=await bounded(req);}catch(e){return json({error:'invalid_or_oversized_body'},e instanceof RangeError?413:400);}
 if(!bytes.length)return json({error:'empty_document'},400);
 if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')return json({error:'pdf_required'},415);
 let parser;
 try{
  init();
  parser=new LiteParse({ocrEnabled:false,outputFormat:'json',maxPages:50});
  const complexity=await parser.isComplex(bytes);
  if(!Array.isArray(complexity)||!complexity.length)return json({error:'page_inspection_failed'},422);
  if(complexity.length>50)return json({error:'page_limit',maxPages:50},413);
  const result=await parser.parse(bytes);
  const ocrPages=complexity.filter(x=>x.needsOcr).map(x=>x.pageNumber);
  return json({engine:'liteparse',ocr:false,complete:false,quality:ocrPages.length?'native_text_ocr_recommended':'native_text_only',ocrPages,totalPagesInspected:complexity.length,text:result.text,pages:result.pages,complexity});
 }catch(e){console.error(JSON.stringify({event:'parse_failed',type:e?.name||'Error',bytes:bytes.length}));return json({error:'conversion_failed'},422);}
 finally{if(parser&&typeof parser.free==='function')parser.free();}
}};
