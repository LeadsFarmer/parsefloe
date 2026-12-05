let ready;
export async function convertDocling(bytes,name){
  // The /web target initializes from a same-origin WASM asset, without a Vite WASM plugin.
  ready ??= import('docling.rs-wasm/web').then(async m=>{await m.default();return m});
  const m=await ready;
  const isPdf=new TextDecoder().decode(bytes.subarray(0,5))==='%PDF-';
  const filename=isPdf&&!/\.pdf$/i.test(name)?name+'.pdf':name;
  const markdown=m.convert(bytes,filename,'md','placeholder');
  if(typeof markdown!=='string'||!markdown.trim())throw Error('No extractable text found. The document may require OCR.');
  const document=JSON.parse(m.convert(bytes,filename,'json'));
  return {engine:'Docling.rs',format:isPdf?'pdf':filename.split('.').pop()?.toLowerCase()||null,markdown,document,bytes:bytes.length,ocr:false,complete:false,quality:isPdf?'native_text_only':'declarative_conversion'};
}
