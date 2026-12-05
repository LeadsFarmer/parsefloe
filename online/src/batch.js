import {MAX_BYTES,MAX_MIB,MAX_BATCH_FILES,MAX_BATCH_BYTES,MAX_RESULT_BYTES} from './limits.js';
export function validateSelection(input){
  const files=Array.from(input);
  if(files.length>MAX_BATCH_FILES)throw Error('Select up to '+MAX_BATCH_FILES+' files at a time.');
  if(files.reduce((sum,f)=>sum+f.size,0)>MAX_BATCH_BYTES)throw Error('Select up to 200 MiB in total per batch.');
  return files.map((file,index)=>({id:index,file,name:file.webkitRelativePath||file.name,state:!file.size||file.size>MAX_BYTES?'error':'queued',error:!file.size||file.size>MAX_BYTES?'Choose a non-empty file of up to '+MAX_MIB+' MiB.':null,result:null}));
}
export const resultBytes=r=>2*(r.text.length+r.json.length);
export const safeBase=name=>(name.split(/[\\/]/).pop().replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9._-]/g,'_').replace(/^\.+/,'').slice(0,100)||'document');
export function archiveEntries(items){
  const encode=new TextEncoder(),entries=Object.create(null),manifest=[];
  let bytes=0;
  for(const item of items){
    const row={name:item.name,status:item.state,error:item.error||null};
    if(item.result){
      const base=String(item.id+1).padStart(3,'0')+'-'+safeBase(item.name);
      const textName=base+'.'+item.result.extension,jsonName=base+'.json';
      entries[textName]=encode.encode(item.result.text);entries[jsonName]=encode.encode(item.result.json);
      bytes+=entries[textName].byteLength+entries[jsonName].byteLength;
      if(bytes>MAX_RESULT_BYTES)throw Error('Archive output is too large. Download individual results instead.');
      row.engine=item.result.engine;row.routing=item.result.routing;row.qualityReport=item.result.qualityReport??null;if(item.result.comparison)row.comparison=item.result.comparison;row.files=[textName,jsonName];
    }
    manifest.push(row);
  }
  entries['manifest.json']=encode.encode(JSON.stringify({version:1,files:manifest},null,2));
  return entries;
}
