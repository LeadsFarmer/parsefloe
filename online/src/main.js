import {t,currentLocale,initialPreset,translateStatus} from './i18n.js';
import {OCR_LANGUAGES,normalizeOcrLanguage} from './ocr-languages.js';
import './style.css';
import './pwa.js';
import {sampleFile} from './sample.js';
import {LARGE_FILE_BYTES,NATIVE_TIMEOUT_MS,OCR_TIMEOUT_MS,MAX_RESULT_BYTES,MAX_COMPARE_BYTES,MAX_COMPARE_FILES} from './limits.js';
import {compareDocument} from './comparison.js';
import {makeOcrWorker,recognizeWords} from './ocr.js';
import {validateSelection,resultBytes,safeBase,archiveEntries} from './batch.js';
const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['drop','file','folder','selected','queue','batch-progress','sample','engine','ocr-language','ocr-secondary','ocr-options','convert','cancel','clear','status','details','text-tab','json-tab','output','download','download-all','copy','notice','quality-panel','quality-score','quality-meter','quality-flags','comparison-panel','comparison-rows','comparison-note'].map(id=>[id,$(id)]));
let items=[],activeIndex=-1,sequence=0,busy=false,view='text',cancelActive=null,retainedBytes=0,archiving=false;
const mode=()=>ui.engine.value;
for(const item of OCR_LANGUAGES){
  const label=item.label===item.native?item.label:item.label+' · '+item.native;
  for(const id of ['ocr-language','ocr-secondary']){
    if(id==='ocr-language'&&item.code==='eng')continue;
    ui[id].add(new Option(label,item.code));
  }
}
function syncOcrSelection(){
  const primary=ui['ocr-language'].value,secondary=ui['ocr-secondary'];
  for(const option of secondary.options)option.disabled=option.value===primary;
  if(secondary.value===primary)secondary.value='';
}
function selectedLanguage(){
  syncOcrSelection();
  return normalizeOcrLanguage([ui['ocr-language'].value,ui['ocr-secondary'].value].filter(Boolean).join('+'));
}
syncOcrSelection();
if(initialPreset)ui.engine.value=initialPreset==='ocr'?'liteparse-ocr':initialPreset;
const autoOrOcr=()=>['auto','compare','liteparse-ocr'].includes(mode());
const current=()=>items[activeIndex];
let lastStatus='Choose a file to begin.';
function status(message,state='idle'){lastStatus=message;ui.status.textContent=translateStatus(message);ui.status.dataset.state=state}
function buttons(){
  const result=current()?.result;
  ui.convert.disabled=busy||archiving||!items.some(i=>i.file.size>0&&i.error!== 'invalid_input' && i.valid);
  ui.convert.textContent=items.length>1?t('Convert {n} files locally',{n:items.filter(i=>i.valid).length}):t('Convert locally');
  document.querySelector('#ui-language').disabled=busy||archiving;
  ui.cancel.hidden=!busy;ui.clear.disabled=archiving||(!items.length&&!busy);
  ui.engine.disabled=busy||archiving;ui.file.disabled=busy||archiving;ui.folder.disabled=busy||archiving;ui.sample.disabled=busy||archiving;
  ui['ocr-language'].disabled=busy||archiving;ui['ocr-secondary'].disabled=busy||archiving;ui['ocr-options'].hidden=!autoOrOcr();
  for(const id of ['text-tab','json-tab','download','copy'])ui[id].disabled=!result||busy||archiving;
  ui['download-all'].disabled=busy||archiving||!items.some(i=>i.result);ui['download-all'].hidden=items.length<2;
  ui['batch-progress'].hidden=items.length<2;
}
const engineLabel=id=>({'auto':'Smart Router','anydoc':'AnyDoc','docling':'Docling.rs','liteparse':'LiteParse','liteparse-ocr':'LiteParse + OCR'}[id]||id);
function renderQuality(item){
  const report=item?.result?.qualityReport,comparison=item?.result?.comparison;
  ui['quality-panel'].hidden=!report;
  ui['quality-flags'].replaceChildren();
  if(report){
    ui['quality-score'].textContent=report.score+'/100 · '+t({'high_risk':'High risk','review':'Review suggested','no_obvious_warning':'No obvious warning'}[report.level]||report.level);
    ui['quality-meter'].value=report.score;ui['quality-meter'].dataset.level=report.level;
    const notices=report.flags.map(x=>x.message);
    if(!notices.length)notices.push('No obvious text corruption or repetition indicators in the sample.');
    if(report.evidence.inspectedPages===null)notices.push('Page coverage was not independently inspected.');
    if(report.metrics.sampled)notices.push('Long output: indicators use the beginning and end of the text.');
    for(const message of notices){const li=document.createElement('li');li.textContent=t(message);ui['quality-flags'].append(li)}
  }
  ui['comparison-panel'].hidden=!comparison;
  ui['comparison-rows'].replaceChildren();
  if(comparison){
    const recommended=comparison.candidates.find(c=>c.id===comparison.recommended);
    ui['comparison-note'].textContent=t('Suggested:')+' '+engineLabel(recommended?.engine||recommended?.id||comparison.recommended)+' · '+t({'preserve_automatic_route':'keeping the automatic route; no stronger evidence for switching','fewer_severe_text_indicators':'fewer severe text indicators; review the output','automatic_route_failed_review_required':'automatic route failed; manually review the available outputs'}[comparison.reason]||'review the output')+'. '+t('Overlap is against the suggested result, not a reference document.');
    for(const c of comparison.candidates){
      const row=document.createElement('tr');row.dataset.candidate=c.id;
      const label=document.createElement('td');label.textContent=engineLabel(c.id)+(c.id==='auto'&&c.engine?' → '+engineLabel(c.engine):'')+(c.id===comparison.recommended?' ★':'');
      const score=document.createElement('td');score.textContent=c.score===null?'—':String(c.score);
      const time=document.createElement('td');time.textContent=(c.elapsedMs/1000).toFixed(2)+' s';
      const agreement=document.createElement('td');agreement.textContent=c.agreement===null?'—':c.agreement+'%';
      const action=document.createElement('td');
      if(c.status==='done'){
        const button=document.createElement('button');button.type='button';button.className='button secondary compare-pick';button.textContent=t(c.id===comparison.selected?'Selected':'View');button.disabled=busy||archiving||c.id===comparison.selected;button.onclick=()=>{if(busy||archiving)return;const variant=item.variants?.find(v=>v.id===c.id);if(!variant)return;item.result=variant.result;view='text';renderQueue();render()};action.append(button)
      }else{action.textContent=t('Failed');action.title=t(c.error||'Conversion failed.')}
      row.append(label,score,time,agreement,action);ui['comparison-rows'].append(row);
    }
  }
}
function render(){
  const item=current(),result=item?.result;
  ui.output.value=result?(view==='json'?result.json:result.text):'';ui.output.dir=view==='json'?'ltr':'auto';
  ui.details.textContent=result?item.name+' · '+result.engine+' · '+(result.format||t('detected document'))+' · '+result.text.length.toLocaleString(currentLocale())+' '+t('characters'):item?item.name+' · '+t(item.state):t('Your output will appear here.');
  ui.notice.textContent=result?([...(result.routing?.mode==='auto'?[t('Smart Router selected {engine}.',{engine:result.routing.selected})]:[]),...(result.routing?.warnings||[]).map(x=>t(x)),t(result.noticeMessage||result.notice)].join(' ')):translateStatus(item?.error||'');
  renderQuality(item);
  ui['text-tab'].setAttribute('aria-pressed',String(view==='text'));ui['json-tab'].setAttribute('aria-pressed',String(view==='json'));buttons();
}
const sizeLabel=n=>n>=1024*1024?(n/(1024*1024)).toFixed(1)+' MiB':(n/1024).toFixed(1)+' KiB';
function renderSelection(){ui.selected.textContent=!items.length?t('No document selected'):items.length===1?items[0].name+' · '+sizeLabel(items[0].file.size):t('{n} files',{n:items.length})+' · '+sizeLabel(items.reduce((n,i)=>n+i.file.size,0));ui.selected.dir='auto'}
function renderQueue(){
  ui.queue.replaceChildren();
  for(const item of items){
    const row=document.createElement('button');row.type='button';row.className='queue-item';row.dataset.state=item.state;row.dataset.index=String(item.id);row.setAttribute('aria-pressed',String(item.id===activeIndex));
    const name=document.createElement('span');name.className='queue-name';name.textContent=item.name;
    const state=document.createElement('span');state.className='queue-state';state.textContent=t(item.state)+(item.result?' · '+item.result.routing.selected:'');
    row.append(name,state);row.title=item.error?translateStatus(item.error):item.name;name.dir='auto';row.onclick=()=>{activeIndex=item.id;view='text';renderQueue();render()};ui.queue.append(row);
  }
  ui.queue.hidden=items.length<2;
  const processed=items.filter(i=>['done','error','cancelled'].includes(i.state)).length;
  ui['batch-progress'].max=Math.max(1,items.length);ui['batch-progress'].value=processed;
}
function clearResults(){
  retainedBytes=0;view='text';
  for(const i of items){i.result=null;i.variants=null;i.state=i.valid?'queued':'error';i.error=i.valid?null:'Choose a non-empty file of up to 50 MiB.'}
  renderQueue();render();
}
function cancel(){
  sequence++;if(cancelActive)cancelActive();cancelActive=null;busy=false;
  for(const item of items)if(item.state==='queued'||item.state==='processing'){item.state='cancelled';item.error='Cancelled by user'}
}
function choose(input){
  cancel();items=[];activeIndex=-1;retainedBytes=0;view='text';
  try{items=validateSelection(input).map(i=>({...i,valid:i.state==='queued'}))}
  catch(e){ui.file.value='';ui.folder.value='';ui.selected.textContent=t('No documents selected');status(e.message,'error');renderQueue();render();return}
  if(!items.length){ui.selected.textContent=t('No document selected');status('Choose a file to begin.');renderQueue();render();return}
  activeIndex=items.findIndex(i=>i.valid);if(activeIndex<0)activeIndex=0;
  const valid=items.filter(i=>i.valid);
  renderSelection();
  status(!valid.length?items[0].error:valid.some(i=>i.file.size>LARGE_FILE_BYTES)?'Large files: a desktop browser is recommended. Files stay on this device.':valid.length<items.length?'Some files exceed the size limit or are empty. Valid files can still be converted.':'Ready. Your files stay on this device.',valid.length?'idle':'error');
  renderQueue();render();
}
function convertOne(item,id,prefix,engine,language,qualityContext=null){
  return new Promise(resolve=>{
    let worker=null,ocrWorker=null,ocrPromise=null,timer=null,finished=false;
    const live=()=>!finished&&id===sequence;
    const cleanup=()=>{
      if(timer!==null)clearTimeout(timer);timer=null;
      if(worker)worker.terminate();worker=null;
      if(ocrWorker)void ocrWorker.terminate().catch(()=>{});ocrWorker=null;
    };
    const finish=data=>{if(finished)return;finished=true;cleanup();cancelActive=null;resolve(data)};
    cancelActive=()=>finish({ok:false,cancelled:true,message:'Cancelled'});
    timer=setTimeout(()=>finish({ok:false,message:'Conversion timed out. Try a smaller document or desktop browser.'}),engine==='auto'||engine==='liteparse-ocr'?OCR_TIMEOUT_MS:NATIVE_TIMEOUT_MS);
    (async()=>{
      try{
        const buffer=await item.file.arrayBuffer();if(!live())return;
        worker=new Worker(new URL('./parser.worker.js',import.meta.url),{type:'module'});
        worker.onmessage=async({data})=>{
          if(!live())return;
          if(data.kind==='routing'){status(prefix+'Smart Router: '+({'inspection':'inspecting PDF','anydoc':'AnyDoc','docling':'Docling.rs','liteparse':'LiteParse','liteparse-ocr':'local OCR'}[data.engine]||data.engine)+'…','busy');return}
          if(data.kind==='ocr'){
            try{
              if(!ocrPromise)ocrPromise=makeOcrWorker(language,progress=>{if(live()&&progress.status)status(prefix+'Local OCR: '+progress.status+(Number.isFinite(progress.progress)?' '+Math.round(progress.progress*100)+'%':'')+'…','busy')}).then(w=>{if(!live()){void w.terminate().catch(()=>{});throw Error('Cancelled')}ocrWorker=w;return w});
              const recognizer=await ocrPromise;if(!live())return;
              const words=await recognizeWords(recognizer,data.image,data.width,data.height);
              if(live())worker.postMessage({kind:'ocr-result',id:data.id,words});
            }catch{if(live())worker.postMessage({kind:'ocr-result',id:data.id,error:'Local OCR failed'})}
            return;
          }
          finish(data);
        };
        worker.onerror=()=>finish({ok:false,message:'The local parser could not start or ran out of resources. Try a smaller file.'});
        worker.postMessage({buffer,name:item.file.name,engine,language,qualityContext},[buffer]);
      }catch{if(live())finish({ok:false,message:'Unable to read or process this file.'})}
    })();
  });
}
ui.file.addEventListener('change',()=>{ui.folder.value='';choose(ui.file.files)});
ui.folder.addEventListener('change',()=>{ui.file.value='';choose(ui.folder.files)});
ui.sample.addEventListener('click',()=>{ui.file.value='';ui.folder.value='';choose([sampleFile()])});
ui.drop.addEventListener('dragover',e=>{e.preventDefault();if(!busy&&!archiving)ui.drop.classList.add('active')});
ui.drop.addEventListener('dragleave',()=>ui.drop.classList.remove('active'));
ui.drop.addEventListener('drop',e=>{e.preventDefault();ui.drop.classList.remove('active');if(!busy&&!archiving){ui.file.value='';ui.folder.value='';choose(e.dataTransfer.files)}});
window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
ui.clear.addEventListener('click',()=>{ui.file.value='';ui.folder.value='';choose([])});
ui.cancel.addEventListener('click',()=>{cancel();status('Conversion cancelled. Completed results are kept.','idle');renderQueue();render()});
for(const el of [ui.engine,ui['ocr-language'],ui['ocr-secondary']])el.addEventListener('change',()=>{syncOcrSelection();clearResults();if(items.some(i=>i.valid))status('Ready. Choose Convert locally.');buttons()});
ui.convert.addEventListener('click',async()=>{
  if(busy||archiving||!items.some(i=>i.valid))return;
  if(mode()==='compare'&&(items.filter(i=>i.valid).length>MAX_COMPARE_FILES||items.some(i=>i.valid&&i.file.size>MAX_COMPARE_BYTES))){status('Compare engines supports up to 5 files of 10 MiB each. Use Smart Router for larger batches.','error');return}
  clearResults();busy=true;const id=++sequence,engine=mode(),language=selectedLanguage();
  const eligible=items.filter(i=>i.valid);buttons();
  for(const [index,item] of eligible.entries()){
    if(id!==sequence)return;
    item.state='processing';activeIndex=item.id;view='text';renderQueue();render();
    const prefix=eligible.length>1?'File '+(index+1)+'/'+eligible.length+' · ':'';
    status(prefix+'Loading the local parser and converting…','busy');
    let data;
    if(engine==='compare'){
      const signature=await item.file.slice(0,5).text();if(id!==sequence)return;
      data=await compareDocument({isPdf:signature==='%PDF-',remaining:MAX_RESULT_BYTES-retainedBytes,isActive:()=>id===sequence,run:(candidate,context)=>{status(prefix+'Comparing '+engineLabel(candidate)+'…','busy');return convertOne(item,id,prefix+'Compare · '+engineLabel(candidate)+' · ',candidate,language,context)}});
    }else data=await convertOne(item,id,prefix,engine,language);
    if(id!==sequence)return;
    if(data.ok&&data.variants){item.variants=data.variants;item.result=data.variants.find(v=>v.id===data.selected).result;retainedBytes+=data.retainedBytes;item.state='done'}
    else if(data.ok&&retainedBytes+resultBytes(data)<=MAX_RESULT_BYTES){item.result=data;retainedBytes+=resultBytes(data);item.state='done'}
    else{item.state='error';item.error=data.ok?'Batch output memory limit reached. Convert fewer files at a time.':data.message||'Conversion failed.'}
    renderQueue();render();
  }
  if(id!==sequence)return;
  busy=false;const completed=items.filter(i=>i.result).length,failed=items.length-completed;
  activeIndex=items.findIndex(i=>i.result);if(activeIndex<0)activeIndex=0;
  if(items.length===1)status(completed?'Conversion complete on your device.':items[0].error,completed?'done':'error');
  else status(completed+' converted · '+failed+' failed. All processing stayed on your device.',completed?'done':'error');
  view='text';renderQueue();render();
});
ui['text-tab'].addEventListener('click',()=>{view='text';render()});ui['json-tab'].addEventListener('click',()=>{view='json';render()});
function save(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
ui.download.addEventListener('click',()=>{
  const item=current(),result=item?.result;if(!result)return;const ext=view==='json'?'json':result.extension;
  save(new Blob([ui.output.value],{type:view==='json'?'application/json;charset=utf-8':'text/plain;charset=utf-8'}),safeBase(item.name)+(result.comparison?'-'+result.routing.selected:'')+'.'+ext);
});
ui['download-all'].addEventListener('click',async()=>{
  if(archiving||busy||!items.some(i=>i.result))return;
  archiving=true;buttons();try{const {zipSync}=await import('fflate');const bytes=zipSync(archiveEntries(items),{level:0});save(new Blob([bytes],{type:'application/zip'}),'parsefloe-results.zip')}
  catch(e){ui.notice.textContent=t(e.message||'Unable to create ZIP. Download individual results.')}
  finally{archiving=false;buttons()}
});
ui.copy.addEventListener('click',async()=>{if(!current()?.result)return;try{await navigator.clipboard.writeText(ui.output.value);ui.notice.textContent=t('Copied to clipboard.')}catch{ui.output.focus();ui.output.select();ui.notice.textContent=t('Text selected. Use your device’s Copy command.')}});
function refreshOcrLabels(){
  const tags={eng:'en',fra:'fr',spa:'es',deu:'de',ita:'it',por:'pt',nld:'nl',pol:'pl',tur:'tr',ara:'ar',rus:'ru',ukr:'uk',hin:'hi',chi_sim:'zh-Hans',chi_tra:'zh-Hant',jpn:'ja',kor:'ko'};
  let names;try{names=new Intl.DisplayNames([currentLocale()],{type:'language'})}catch{}
  for(const id of ['ocr-language','ocr-secondary'])for(const option of ui[id].options){
    const item=OCR_LANGUAGES.find(x=>x.code===option.value);if(!item){option.textContent=t('None');continue}
    const name=names?.of(tags[item.code])||item.label;option.textContent=name===item.native?name:name+' · '+item.native;
  }
}
window.addEventListener('parsefloe:locale',()=>{refreshOcrLabels();renderSelection();renderQueue();render();status(lastStatus,ui.status.dataset.state)});
refreshOcrLabels();buttons();
