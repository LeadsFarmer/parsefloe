import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,join,basename,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {tokens} from '../metrics.mjs';
export const MAX_INPUT=10*1024*1024;
const sha256=b=>createHash('sha256').update(b).digest('hex');
export const gitBlobSha=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const pilot=JSON.parse(await readFile(new URL('./dp-bench-manifest.json',import.meta.url),'utf8'));
const holdout=JSON.parse(await readFile(new URL('./dp-bench-holdout.json',import.meta.url),'utf8'));
const full=JSON.parse(await readFile(new URL('./dp-bench-full.json',import.meta.url),'utf8'));
export const manifestFor=split=>{if(split==='pilot')return pilot;if(split==='holdout')return holdout;const match=/^full-(0[1-9]|10)$/.exec(split);if(match){const n=Number(match[1]);return {...full,selection:full.selection+' Shard '+n+'.',sample:full.sample.filter((_,i)=>i%10===n-1)}}throw Error('Unknown DP-Bench split')};
export function verifyBlob(bytes,entry){
  if(bytes.length!==entry.bytes||gitBlobSha(bytes)!==entry.gitBlobSha)throw Error('Source integrity mismatch: '+entry.path);
  return bytes;
}
async function retrieve(entry,manifest){
  const url='https://raw.githubusercontent.com/opendataloader-project/opendataloader-bench/'+manifest.revision+'/'+entry.path;
  if(entry.bytes>MAX_INPUT)throw Error('Source exceeds input limit');
  for(let i=0;i<3;i++){
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      const data=Buffer.from(await response.arrayBuffer());
      return verifyBlob(data,entry);
    }catch(error){if(i===2)throw error;await new Promise(r=>setTimeout(r,500*(i+1)))}
  }
}
function fixture(id,bytes,reference,metadata={}){
  if(bytes.length>MAX_INPUT||bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('Invalid PDF: '+id);
  if(!tokens(reference).length)throw Error('Empty reference: '+id);
  return {id,bytes,reference,metadata:{...metadata,pdfSha256:sha256(bytes),referenceSha256:sha256(Buffer.from(reference)),bytes:bytes.length}};
}
export async function dpBench(split='pilot'){
  const manifest=manifestFor(split),fixtures=[];
  for(const entry of manifest.sample){
    const [pdf,reference]=await Promise.all([retrieve(entry.pdf,manifest),retrieve(entry.reference,manifest)]);
    fixtures.push(fixture(entry.id,pdf,reference.toString('utf8'),{pdfPath:entry.pdf.path,referencePath:entry.reference.path}));
  }
  return {source:{dataset:manifest.dataset,datasetSource:manifest.datasetSource,datasetLicense:manifest.datasetLicense,mirror:manifest.mirror,mirrorLicense:manifest.mirrorLicense,revision:manifest.revision,corpusSize:manifest.corpusSize,selection:manifest.selection,split,pilot:split==='pilot'||split==='full-05'},fixtures};
}
// A local research-only adapter for image-derived PDFs. Does not download or redistribute OmniDocBench.
const TEXT_CATEGORIES=new Set(['title','text_block','list_group','reference','figure_caption','figure_footnote','table_caption','table_footnote','equation_caption','equation_explanation','header','footer','page_number','page_footnote','code_txt','code_txt_caption']);
export function omniReference(page){
  if(!Array.isArray(page?.layout_dets))throw Error('Invalid OmniDocBench annotation page');
  return page.layout_dets.map((block,index)=>({block,index})).filter(({block})=>!block.ignore&&TEXT_CATEGORIES.has(block.category_type)&&typeof block.text==='string'&&block.text.trim()).sort((a,b)=>{
    const ao=Number.isFinite(a.block.order)?a.block.order:Number.MAX_SAFE_INTEGER;
    const bo=Number.isFinite(b.block.order)?b.block.order:Number.MAX_SAFE_INTEGER;
    return ao-bo||a.index-b.index;
  }).map(({block})=>block.text).join('\n');
}
async function pdfIndex(dir){
  const map=new Map();
  async function walk(root){
    for(const entry of await readdir(root,{withFileTypes:true})){
      if(entry.isSymbolicLink())continue;
      const path=join(root,entry.name);
      if(entry.isDirectory())await walk(path);
      else if(entry.isFile()&&entry.name.toLowerCase().endsWith('.pdf')){
        const key=entry.name.slice(0,-4);
        if(map.has(key))throw Error('Ambiguous PDF basename in supplied directory');
        map.set(key,path);
      }
    }
  }
  await walk(dir);return map;
}
export async function omniDocBench(env=process.env){
  if(env.CI||env.GITHUB_ACTIONS)throw Error('OmniDocBench adapter is local research only; blocked in CI.');
  if(env.OMNIDOC_RESEARCH_ACK!=='1')throw Error('Confirm authorized noncommercial research via OMNIDOC_RESEARCH_ACK=1 after reading the dataset terms.');
  if(!env.OMNIDOC_ANNOTATIONS||!env.OMNIDOC_PDF_DIR||!env.OMNIDOC_REVISION)throw Error('Supply OMNIDOC_ANNOTATIONS, OMNIDOC_PDF_DIR and OMNIDOC_REVISION.');
  const annotations=JSON.parse(await readFile(resolve(env.OMNIDOC_ANNOTATIONS),'utf8'));
  if(!Array.isArray(annotations))throw Error('Expected OmniDocBench JSON array');
  const index=await pdfIndex(resolve(env.OMNIDOC_PDF_DIR));
  const eligible=annotations.map((page,i)=>({page,i})).filter(({page})=>page.page_info?.page_attribute?.language==='english'&&tokens(omniReference(page)).length>0);
  const limit=Number(env.OMNIDOC_LIMIT||20);
  if(!Number.isInteger(limit)||limit<1||limit>50||eligible.length<limit)throw Error('Set OMNIDOC_LIMIT to 1–50, no larger than eligible English pages.');
  const fixtures=[];
  for(let i=0;i<limit;i++){
    const {page,i:annotationIndex}=eligible[Math.floor((i+.5)*eligible.length/limit)];
    const image=basename(String(page.page_info.image_path||'').replace(/\\/g,'/'));
    const stem=image.slice(0,image.length-extname(image).length);
    const path=index.get(stem);
    if(!stem||!path)throw Error('Missing matching image-derived PDF at annotation index '+annotationIndex);
    if((await stat(path)).size>MAX_INPUT)throw Error('PDF exceeds 10 MiB at annotation index '+annotationIndex);
    const bytes=await readFile(path);
    fixtures.push(fixture('omni-'+String(annotationIndex).padStart(5,'0'),bytes,omniReference(page),{annotationIndex}));
  }
  return {source:{dataset:'OmniDocBench local research subset',datasetSource:'https://huggingface.co/datasets/opendatalab/OmniDocBench',datasetLicense:'Research only / noncommercial (upstream terms)',revision:env.OMNIDOC_REVISION,corpusSize:annotations.length,eligible:eligible.length,selection:'Evenly spaced eligible English pages in annotation order; text-only diagnostic; not official evaluator.',pilot:true,localOnly:true},fixtures};
}
