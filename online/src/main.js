import './style.css';
import { sampleFile } from './sample.js';
import { MAX_BYTES, MAX_MIB, LARGE_FILE_BYTES, NATIVE_TIMEOUT_MS, OCR_TIMEOUT_MS } from './limits.js';
import { makeOcrWorker, recognizeWords } from './ocr.js';
const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['drop','file','selected','sample','engine','ocr-language','ocr-options','convert','cancel','clear','status','details','text-tab','json-tab','output','download','copy','notice'].map(id=>[id,$(id)]));
let file=null, result=null, worker=null, ocrWorker=null, ocrPromise=null, timer=null, sequence=0, busy=false, view='text';
const ocrMode=()=>ui.engine.value==='liteparse-ocr';
if(location.hash==='#ocr')ui.engine.value='liteparse-ocr';else if(location.hash==='#liteparse')ui.engine.value='liteparse';
function status(message,state='idle'){ui.status.textContent=message;ui.status.dataset.state=state}
function buttons(){
  ui.convert.disabled=busy||!file;ui.cancel.hidden=!busy;ui.clear.disabled=!file&&!result&&!busy;
  ui.engine.disabled=busy;ui.file.disabled=busy;ui.sample.disabled=busy;ui['ocr-language'].disabled=busy;ui['ocr-options'].hidden=!ocrMode();
  for(const id of ['text-tab','json-tab','download','copy'])ui[id].disabled=!result||busy;
}
function stop(){sequence++;if(timer!==null)clearTimeout(timer);timer=null;if(worker)worker.terminate();worker=null;if(ocrWorker)void ocrWorker.terminate().catch(()=>{});ocrWorker=null;ocrPromise=null;busy=false}
function resetResult(){result=null;view='text';ui.output.value='';ui.details.textContent='Your output will appear here.';ui.notice.textContent='';ui['text-tab'].setAttribute('aria-pressed','true');ui['json-tab'].setAttribute('aria-pressed','false')}
function choose(next){
  stop();resetResult();file=null;
  if(!next){ui.selected.textContent='No document selected';status('Choose a file to begin.');buttons();return}
  if(!next.size||next.size>MAX_BYTES){ui.file.value='';ui.selected.textContent='No document selected';status('Choose a non-empty file of up to '+MAX_MIB+' MiB.','error');buttons();return}
  file=next;ui.selected.textContent=next.name+' · '+(next.size>=1024*1024?(next.size/(1024*1024)).toFixed(1)+' MiB':(next.size/1024).toFixed(1)+' KiB');status(next.size>LARGE_FILE_BYTES?'Large file: use a desktop browser for best results. Your file stays on this device.':'Ready. Your file is still on your device.');buttons();
}
function render(){if(!result)return;ui.output.value=view==='json'?result.json:result.text;ui['text-tab'].setAttribute('aria-pressed',String(view==='text'));ui['json-tab'].setAttribute('aria-pressed',String(view==='json'))}
ui.file.addEventListener('change',()=>choose(ui.file.files[0]));
ui.sample.addEventListener('click',()=>{ui.file.value='';choose(sampleFile())});
ui.drop.addEventListener('dragover',e=>{e.preventDefault();if(!busy)ui.drop.classList.add('active')});
ui.drop.addEventListener('dragleave',()=>ui.drop.classList.remove('active'));
ui.drop.addEventListener('drop',e=>{e.preventDefault();ui.drop.classList.remove('active');if(!busy){ui.file.value='';choose(e.dataTransfer.files[0])}});
window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
ui.clear.addEventListener('click',()=>{ui.file.value='';choose(null)});
ui.cancel.addEventListener('click',()=>{stop();status('Conversion cancelled.','idle');buttons()});
ui.engine.addEventListener('change',()=>{resetResult();if(file)status('Ready. Choose Convert locally.');buttons()});
ui.convert.addEventListener('click',async()=>{
  if(!file||busy)return;
  stop();resetResult();busy=true;const id=sequence;buttons();status('Loading the local parser and converting…','busy');
  try{
    const buffer=await file.arrayBuffer();if(id!==sequence)return;
    worker=new Worker(new URL('./parser.worker.js',import.meta.url),{type:'module'});
    const finish=(message,state)=>{if(id!==sequence)return;stop();status(message,state);buttons()};
    worker.onmessage=async({data})=>{if(id!==sequence)return;
      if(data.kind==='ocr'){
        try{
          if(!ocrPromise)ocrPromise=makeOcrWorker(ui['ocr-language'].value,progress=>{if(id===sequence&&progress.status)status('Local OCR: '+progress.status+(Number.isFinite(progress.progress)?' '+Math.round(progress.progress*100)+'%':'')+'…','busy')}).then(w=>{if(id!==sequence){void w.terminate().catch(()=>{});throw Error('Cancelled')}ocrWorker=w;return w});
          const recognizer=await ocrPromise;if(id!==sequence)return;
          const words=await recognizeWords(recognizer,data.image,data.width,data.height);
          if(id===sequence)worker.postMessage({kind:'ocr-result',id:data.id,words});
        }catch{if(id===sequence)worker.postMessage({kind:'ocr-result',id:data.id,error:'Local OCR failed'});}
        return;
      }
      if(!data.ok){finish(data.message,'error');return}
      result=data;view='text';render();ui.details.textContent=data.engine+' · '+(data.format||'detected document')+' · '+data.text.length.toLocaleString()+' characters';ui.notice.textContent=data.notice;finish('Conversion complete on your device.','done');
    };
    worker.onerror=()=>finish('The local parser could not start or ran out of resources. Try again with a smaller file.','error');
    timer=setTimeout(()=>finish('Conversion timed out. Try a smaller document or a desktop browser.','error'),ocrMode()?OCR_TIMEOUT_MS:NATIVE_TIMEOUT_MS);
    worker.postMessage({buffer,name:file.name,engine:ui.engine.value,language:ui['ocr-language'].value},[buffer]);
  }catch{if(id===sequence){stop();status('Unable to read or process this file.','error');buttons()}}
});
ui['text-tab'].addEventListener('click',()=>{view='text';render()});ui['json-tab'].addEventListener('click',()=>{view='json';render()});
ui.download.addEventListener('click',()=>{
  if(!result)return;const ext=view==='json'?'json':result.extension;
  const blob=new Blob([ui.output.value],{type:view==='json'?'application/json;charset=utf-8':'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=(file.name.replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]/g,'_')||'document')+'.'+ext;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
ui.copy.addEventListener('click',async()=>{if(!result)return;try{await navigator.clipboard.writeText(ui.output.value);ui.notice.textContent='Copied to clipboard.'}catch{ui.output.focus();ui.output.select();ui.notice.textContent='Text selected. Use your device’s Copy command.'}});
buttons();
