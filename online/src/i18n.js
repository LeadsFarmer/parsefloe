import {UI_LOCALES,UI_MESSAGES} from './i18n-messages.js';
import {EXTRA_MESSAGES} from './i18n-extra.js';
export {UI_LOCALES};
const locales=UI_LOCALES.map(x=>x.code);
const rows=[...UI_MESSAGES,...EXTRA_MESSAGES];
const exact=new Map(rows.map(row=>[row[0],row]));
const escapeRe=s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
const patterns=rows.filter(row=>/\{\w+\}/.test(row[0])).map(row=>{
  const names=[];let source='',cursor=0;
  for(const m of row[0].matchAll(/\{(\w+)\}/g)){source+=escapeRe(row[0].slice(cursor,m.index))+'(.+?)';names.push(m[1]);cursor=m.index+m[0].length}
  return {row,names,re:new RegExp('^'+source+escapeRe(row[0].slice(cursor))+'$','u')};
});
export function resolveLocale(...preferences){
  for(const candidate of preferences.flat()){
    if(typeof candidate!=='string')continue;
    const value=candidate.toLowerCase().split(/[-_]/)[0];
    if(locales.includes(value))return value;
  }
  return 'en';
}
export function translate(message,lang='en',params=null){
  if(typeof message!=='string'||lang==='en'&&!params)return message;
  const column=locales.indexOf(lang);
  const row=exact.get(message);
  const format=(row,values)=>(row[column]||row[0]).replace(/\{(\w+)\}/g,(m,k)=>values?.[k]??m);
  if(row)return format(row,params);
  if(message.length>1800)return message;
  for(const p of patterns){
    const match=p.re.exec(message);if(match)return format(p.row,Object.fromEntries(p.names.map((n,i)=>[n,match[i+1]])));
  }
  return message;
}
export function fragmentOptions(hash){
  const value=String(hash||'').replace(/^#/,'');
  const presets=['ocr','liteparse','anydoc','docling','compare'];
  if(presets.includes(value))return {locale:null,mode:value};
  const p=new URLSearchParams(value),locale=p.get('lang'),mode=p.get('mode');
  return {locale:locales.includes(locale)?locale:null,mode:presets.includes(mode)?mode:null};
}
const key='parsefloe.uiLocale.v1';
export const initialPreset=typeof location!=='undefined'?fragmentOptions(location.hash).mode:null;
let active='en',staticNodes=[],staticAttrs=[],title='',description='',selector=null;
export const currentLocale=()=>active;
export const t=(message,params=null)=>translate(message,active,params);
export function translateStatus(message){
  if(!message)return message;
  const prefix=/^File (\d+)\/(\d+) · /.exec(message);
  if(prefix)return t('File {i}/{n} ·',{i:prefix[1],n:prefix[2]})+' '+translateStatus(message.slice(prefix[0].length));
  const compare=/^Compare · ([^·]+) · /.exec(message);
  if(compare)return t('Compare')+' · '+compare[1].trim()+' · '+translateStatus(message.slice(compare[0].length));
  const routing=/^Smart Router: (.+)…$/.exec(message);
  if(routing)return t('Smart Router: {engine}…',{engine:t(routing[1])});
  const ocr=/^Local OCR: (.+?)( \d+%)?…$/.exec(message);
  if(ocr)return t('Local OCR: {stage}…',{stage:t(ocr[1])+(ocr[2]||'')});
  const noResult='No comparison engine returned a usable result.';
  if(message.startsWith(noResult))return t(noResult)+' '+t(message.slice(noResult.length).trim());
  return t(message);
}
function stored(){try{return localStorage.getItem(key)}catch{return null}}
function remember(value){try{localStorage.setItem(key,value)}catch{}}
function localizeLinks(){
  const prefix=active==='en'?'../':'../'+active+'/';
  for(const el of document.querySelectorAll('[data-locale-page]'))el.href=prefix+(el.dataset.localePage||'');
}
function apply(){
  document.documentElement.lang=active;
  document.documentElement.dir=UI_LOCALES.find(x=>x.code===active).dir;
  document.title=t(title);
  const meta=document.querySelector('meta[name=description]');if(meta)meta.content=t(description);
  for(const {node,value} of staticNodes){const text=value.trim();if(node.isConnected)node.nodeValue=value.replace(text,t(text))}
  for(const {element,attr,value} of staticAttrs)element.setAttribute(attr,t(value));
  selector.value=active;
  localizeLinks();
}
function initialize(){
  selector=document.querySelector('#ui-language');
  if(!selector)throw Error('Missing language selector');
  title=document.title;description=document.querySelector('meta[name=description]')?.content||'';
  // Capture only known static labels before user files and results exist. Never translate document data.
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=walker.nextNode();n;n=walker.nextNode()){
    if(!n.parentElement?.closest('script,style,noscript,#output')&&exact.has(n.nodeValue.trim()))staticNodes.push({node:n,value:n.nodeValue});
  }
  for(const attr of ['aria-label','placeholder','title'])for(const el of document.querySelectorAll('['+attr+']')){
    const value=el.getAttribute(attr);if(exact.has(value))staticAttrs.push({element:el,attr,value});
  }
  for(const entry of UI_LOCALES)selector.add(new Option(entry.label,entry.code));
  active=resolveLocale(fragmentOptions(location.hash).locale,stored(),navigator.languages||[navigator.language]);
  apply();
  selector.addEventListener('change',()=>{
    active=resolveLocale(selector.value);remember(active);
    const p=new URLSearchParams({lang:active});
    const mode=fragmentOptions(location.hash).mode;if(mode)p.set('mode',mode);
    history.replaceState(null,'','#'+p.toString());
    apply();window.dispatchEvent(new Event('parsefloe:locale'));
  });
}
if(typeof document!=='undefined')initialize();
