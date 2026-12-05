import {normalizeOcrLanguage} from './ocr-languages.js';
// OCR runtime and models are served from the same origin. Never send image bytes via HTTP.
export async function makeOcrWorker(language,logger){
  const {createWorker}=await import('tesseract.js');
  const root=new URL('ocr-assets/',document.baseURI);
  return createWorker(normalizeOcrLanguage(language).split('+'),1,{
    workerPath:new URL('worker.min.js',root).href,
    corePath:new URL('core/',root).href.replace(/\/$/,''),
    langPath:new URL('lang/',root).href.replace(/\/$/,''),
    workerBlobURL:false,cacheMethod:'none',gzip:true,logger
  });
}
export async function recognizeWords(worker,image,width,height){
  // Guard raster size before OCR; LiteParse renders one page at a time.
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||width*height>30_000_000)throw Error('OCR raster exceeds local safety limit.');
  const {data}=await worker.recognize(new Blob([image],{type:'image/png'}),{}, {blocks:true,text:true});
  const words=[];
  for(const block of data.blocks||[])for(const para of block.paragraphs||[])for(const line of para.lines||[])for(const word of line.words||[]){
    const b=word.bbox;
    if(word.text?.trim()&&b&&[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)){
      words.push({text:word.text,bbox:[b.x0,b.y0,b.x1,b.y1],confidence:Math.max(0,Math.min(1,(word.confidence||0)/100))});
    }
  }
  if(!words.length&&data.text?.trim())throw Error('OCR did not return usable word positions.');
  return words;
}
