import {realpath,stat,lstat,open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {isAbsolute,relative,resolve,dirname,extname,basename,sep} from 'node:path';
export const MAX_INPUT=20*1024*1024;
export const MAX_COMPARE=10*1024*1024;
export const MAX_BATCH_TOTAL=50*1024*1024;
const formats=new Set(['.pdf','.doc','.docx','.ppt','.pptx','.xls','.xlsx','.odt','.ods','.odp','.rtf','.epub','.csv','.md','.txt','.html','.htm','.eml','.ipynb','.adoc','.tex','.mhtml']);
export class LocalError extends Error{constructor(code,message){super(message);this.code=code}}
const deny=()=>new LocalError('access_denied','Only supported, non-hidden files inside an explicitly allowed directory are accessible.');
const validAbsolute=p=>typeof p==='string'&&p.length>0&&p.length<=4096&&isAbsolute(p)&&!p.includes('\0')&&!/^(?:\\\\|\/\/)/.test(p)&&!(process.platform==='win32'&&p.slice(2).includes(':'));
const inside=(root,file)=>{const r=relative(root,file);return r!==''&&!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep)&&!r.split(sep).some(x=>x.startsWith('.'))};
export async function allowedRoots(paths){
  if(!Array.isArray(paths)||!paths.length||paths.length>16)throw new LocalError('configuration','Configure one to sixteen --allow-dir absolute local directories.');
  const roots=[];
  for(const p of paths){
    if(!validAbsolute(p))throw deny();
    const root=await realpath(p).catch(()=>{throw deny()});
    if(dirname(root)===root||!(await stat(root)).isDirectory())throw deny();
    if(!roots.includes(root))roots.push(root);
  }
  return roots;
}
export async function readAllowed(path,roots,maxBytes=MAX_INPUT){
  if(!validAbsolute(path)||!formats.has(extname(path).toLowerCase()))throw deny();
  const supplied=resolve(path);
  if(!roots.some(root=>inside(root,supplied)))throw deny();
  const canonical=await realpath(supplied).catch(()=>{throw deny()});
  if(!roots.some(root=>inside(root,canonical))||!formats.has(extname(canonical).toLowerCase()))throw deny();
  const before=await lstat(canonical).catch(()=>{throw deny()});
  // Refuse special files, symlinks at the opened target, and hard-link aliases.
  if(!before.isFile()||before.nlink!==1)throw deny();
  if(before.size<1||before.size>maxBytes)throw new LocalError('file_size','File is empty or exceeds the operation size limit.');
  let handle;
  try{
    handle=await open(canonical,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0));
    const actual=await handle.stat();
    const after=await realpath(supplied);
    if(!actual.isFile()||actual.nlink!==1||actual.dev!==before.dev||actual.ino!==before.ino||after!==canonical||!roots.some(root=>inside(root,after)))throw deny();
    if(actual.size<1||actual.size>maxBytes)throw new LocalError('file_size','File is empty or exceeds the operation size limit.');
    // Read through the checked descriptor, with a hard allocation bound even if file grows.
    const bytes=Buffer.alloc(actual.size);
    let offset=0;
    while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)break;offset+=bytesRead}
    const end=await handle.stat();
    if(offset!==bytes.length||end.size!==actual.size||end.mtimeMs!==actual.mtimeMs)throw new LocalError('file_changed','File changed during reading; retry.');
    return {name:basename(supplied),bytes};
  }catch(e){if(e instanceof LocalError)throw e;throw deny()}
  finally{await handle?.close().catch(()=>{})}
}
