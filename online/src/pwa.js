import {t} from './i18n.js';
const status=document.getElementById('offline-status'),button=document.getElementById('offline-download'),progress=document.getElementById('offline-progress'),install=document.getElementById('install-app'),hint=document.getElementById('install-hint');
let deferredInstall=null,registration=null,busy=false;
const mib=n=>(n/1048576).toFixed(1)+' MiB';
let lastStatus='Checking offline availability…',lastButton='Download offline pack',lastHint='On iPhone or iPad, use Safari Share → Add to Home Screen. Offline data may be removed by your browser.';
function show(message,state){lastStatus=message;status.textContent=t(message);status.dataset.state=state}
function setButton(message){lastButton=message;button.textContent=t(message)}
function setHint(message){lastHint=message;hint.textContent=t(message)}
window.addEventListener('parsefloe:locale',()=>{show(lastStatus,status.dataset.state);setButton(lastButton);setHint(lastHint)});
function updateButtons(){button.disabled=busy||!navigator.serviceWorker?.controller||!navigator.onLine}
function message(type,onMessage,timeout=30000){
  return new Promise((resolve,reject)=>{
    const target=navigator.serviceWorker.controller;
    if(!target){reject(Error('Offline support is not ready yet. Reload the page.'));return}
    const channel=new MessageChannel();
    const timer=setTimeout(()=>{channel.port1.close();reject(Error('Offline check timed out. Reconnect and retry.'))},timeout);
    const finish=(fn,value)=>{clearTimeout(timer);channel.port1.close();fn(value)};
    channel.port1.onmessage=({data})=>{
      if(data.type==='error'){finish(reject,Error(data.message));return}
      if(data.type==='progress'){onMessage?.(data);return}
      finish(resolve,data);
    };
    target.postMessage({type},[channel.port2]);
  });
}
function display(s){
  if(s.ready){show('Offline ready — all four engines and 17 OCR language models are saved on this device.','ready');setButton('Verify offline pack')}
  else{show('Offline pack: '+mib(s.bytes)+' / '+mib(s.total)+' saved. Download the remaining static assets before disconnecting.','partial');setButton('Download offline pack ('+mib(s.total-s.bytes)+')')}
}
async function refresh(){
  if(busy)return;
  try{if(navigator.serviceWorker.controller)display(await message('status'))}
  catch(e){show(e.message,'error')}
  updateButtons();
}
button.addEventListener('click',async()=>{
  if(busy||!navigator.serviceWorker.controller)return;
  busy=true;updateButtons();progress.hidden=false;progress.value=0;
  show('Preparing the offline pack. Keep this page open…','loading');
  try{
    if(navigator.storage?.persist)void navigator.storage.persist().catch(()=>{});
    const state=await message('download',s=>{
      progress.max=Math.max(1,s.total);progress.value=s.bytes;
      show('Saving offline assets: '+mib(s.bytes)+' / '+mib(s.total)+'…','loading');
    },600000);
    display(state);
  }catch(e){show(e.message,'error')}
  finally{busy=false;progress.hidden=true;updateButtons()}
});
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstall=event;install.hidden=false});
install.addEventListener('click',async()=>{
  if(!deferredInstall)return;
  const event=deferredInstall;deferredInstall=null;install.hidden=true;
  try{await event.prompt()}catch{setHint('Use your browser’s Install app or Add to Home Screen option.')}
});
window.addEventListener('appinstalled',()=>{deferredInstall=null;install.hidden=true;setHint('ParseFloe installed. Download the offline pack before going offline.')});
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)setHint('ParseFloe is running as an installed app. Offline assets can be removed by your browser.');
if('serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.addEventListener('controllerchange',()=>void refresh());
  window.addEventListener('online',()=>void refresh());window.addEventListener('offline',()=>void refresh());
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(reg=>{
    registration=reg;
    if(reg.waiting)setHint('A new version is available. Close all ParseFloe tabs and reopen to update the offline pack.');
    reg.addEventListener('updatefound',()=>{const candidate=reg.installing;candidate?.addEventListener('statechange',()=>{if(candidate.state==='installed'&&navigator.serviceWorker.controller&&reg.waiting)setHint('New version available. Close all ParseFloe tabs and reopen.')})});
    return navigator.serviceWorker.ready;
  }).then(()=>refresh()).catch(()=>show('Offline setup unavailable in this browser. Online local conversion still works.','error'));
}else show('Offline installation needs a supported browser and HTTPS. Online local conversion still works.','error');
