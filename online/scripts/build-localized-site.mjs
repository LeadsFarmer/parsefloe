import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {UI_LOCALES,translate} from '../src/i18n.js';
import {SEO_CONTENT} from './seo-content.mjs';
const root=resolve(process.argv[2]||'site');
const origin='https://leadsfarmer.github.io/parsefloe/';
const tools=['home','pdf-to-markdown','word-to-markdown','pdf-to-json','scanned-pdf-ocr'];
const toolKeys={'pdf-to-markdown':'PDF TO MARKDOWN','word-to-markdown':'WORD TO MARKDOWN','pdf-to-json':'PDF TO JSON','scanned-pdf-ocr':'PRIVATE PDF OCR'};
const modes={'pdf-to-markdown':'anydoc','word-to-markdown':'anydoc','pdf-to-json':'liteparse','scanned-pdf-ocr':'ocr'};
const langs=UI_LOCALES.map(x=>x.code);
const lookup=new Map(SEO_CONTENT.map(([lang,tool,...copy])=>[lang+':'+tool,copy]));
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function pathFor(lang,tool){return (lang==='en'?'':lang+'/')+(tool==='home'?'':tool+'/')}
function alternates(tool){return [...UI_LOCALES.map(l=>'<link rel="alternate" hreflang="'+l.code+'" href="'+origin+pathFor(l.code,tool)+'">'),'<link rel="alternate" hreflang="x-default" href="'+origin+pathFor('en',tool)+'">'].join('\n')}
function languageLinks(tool,prefix,current){return '<nav class="language-links" aria-label="'+esc(translate('Language',current))+'">'+UI_LOCALES.map(l=>'<a lang="'+l.code+'" hreflang="'+l.code+'" dir="'+l.dir+'" href="'+prefix+pathFor(l.code,tool)+'"'+(current===l.code?' aria-current="page"':'')+'>'+esc(l.label)+'</a>').join(' · ')+'</nav>'}
const css=':root{color-scheme:dark;--bg:#081827;--panel:#102b3b;--fg:#eaf7fb;--muted:#a3bfce;--accent:#80e7d9;--line:#355565;font:16px/1.65 system-ui,-apple-system,sans-serif}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg)}header,main,footer{max-width:980px;margin:auto;padding:24px}header{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}a{color:var(--accent);text-decoration:none}a:hover{text-decoration:underline}.brand{font-weight:750;color:var(--fg);font-size:25px}.brand span{color:var(--accent)}.language-links{display:flex;gap:7px;flex-wrap:wrap;font-size:13px}.language-links a[aria-current=page]{font-weight:700;color:var(--fg)}h1{font-size:clamp(35px,6.2vw,58px);line-height:1.13;letter-spacing:-.03em}html[dir=rtl] h1{letter-spacing:normal}.lead{font-size:20px;max-width:800px;color:var(--muted)}.btn{display:inline-block;padding:12px 19px;background:var(--accent);color:#08202b;border-radius:8px;font-weight:700}section{border-top:1px solid var(--line);margin:30px 0;padding-top:20px}.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}.card{padding:18px;border:1px solid var(--line);border-radius:12px;background:var(--panel)}.card h3{margin:0;font-size:18px}.card p,footer,.hint{color:var(--muted);font-size:14px}.card a{overflow-wrap:anywhere}ol{padding-inline-start:24px}li{margin:9px 0}footer{border-top:1px solid var(--line)}';
function render(lang,tool){
  const copy=lookup.get(lang+':'+tool);if(!copy||copy.some(x=>!x))throw Error('Missing localized SEO content');
  const [title,description,one,two,three]=copy;
  const dir=UI_LOCALES.find(l=>l.code===lang).dir,prefix=tool==='home'?'../':'../../',localePrefix=prefix+lang+'/';
  const converter=prefix+'online/#lang='+lang+(modes[tool]?'&mode='+modes[tool]:'');
  const loc=s=>translate(s,lang);
  const related=tools.filter(x=>x!=='home'&&x!==tool).map(x=>{
    const [heading,body]=lookup.get(lang+':'+x);
    return '<article class="card"><h3><a href="'+localePrefix+x+'/">'+esc(heading)+'</a></h3><p>'+esc(body)+'</p></article>';
  }).join('');
  return '<!doctype html>\n<html lang="'+lang+'" dir="'+dir+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | ParseFloe</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+origin+pathFor(lang,tool)+'">\n'+alternates(tool)+'\n<meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:type" content="website"><link rel="icon" href="'+prefix+'online/icon.svg" type="image/svg+xml"><style>'+css+'</style></head><body><header><a dir="ltr" class="brand" href="'+localePrefix+'">Parse<span>Floe</span></a>'+languageLinks(tool,prefix,lang)+'</header><main><p class="hint">'+esc(loc('PRIVATE BY DESIGN · OPEN SOURCE'))+'</p><h1>'+esc(title)+'</h1><p class="lead">'+esc(description)+'</p><a class="btn" href="'+esc(converter)+'">'+esc(loc('Convert locally'))+'</a><section><h2>'+esc(loc('1. Choose documents'))+'</h2><ol><li>'+esc(one)+'</li><li>'+esc(two)+'</li><li>'+esc(three)+'</li></ol><p class="hint">'+esc(loc('PDF, Word, Excel, PowerPoint, CSV and more · 50 MiB per file · 20 files / 200 MiB per batch'))+'</p></section><section><h2>'+esc(loc('More document tools'))+'</h2><div class="cards">'+related+'</div></section><section><h2>'+esc(loc('Local processing'))+'</h2><p>'+esc(loc('Files are read into memory and processed in an isolated Web Worker. The parser assets are downloaded from this site; document bytes are not sent back.'))+'</p><p>'+esc(loc('Powered by Firecrawl AnyDoc, LlamaIndex LiteParse, Docling.rs and Tesseract.js. Experimental; verify extracted content before relying on it.'))+'</p></section></main><footer><a href="'+prefix+'benchmarks/">'+esc(loc('MEASURED BENCHMARKS'))+'</a> · <a href="https://github.com/LeadsFarmer/parsefloe">'+esc(loc('Source & license'))+'</a> · <a href="https://scalemesh.org">ScaleMesh</a></footer></body></html>\n';
}
if(lookup.size!==langs.length*tools.length)throw Error('Incomplete SEO catalog');
const generated=[];
for(const tool of tools){
  const english=join(root,pathFor('en',tool),'index.html');
  let html=await readFile(english,'utf8');
  if(html.includes('hreflang='))throw Error('English page already has alternate tags: '+tool);
  const prefix=tool==='home'?'./':'../';
  html=html.replace('</head>',alternates(tool)+'\n</head>').replace('</body>','<footer>'+languageLinks(tool,prefix,'en')+'</footer></body>');
  await writeFile(english,html);
  for(const lang of langs.filter(l=>l!=='en')){
    const path=pathFor(lang,tool);await mkdir(join(root,path),{recursive:true});
    await writeFile(join(root,path,'index.html'),render(lang,tool));generated.push(path);
  }
}
let sitemap=await readFile(join(root,'sitemap.xml'),'utf8');
sitemap=sitemap.replace('</urlset>',generated.map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>');
await writeFile(join(root,'sitemap.xml'),sitemap);
// Verify every linked locale variant exists before upload.
for(const lang of langs)for(const tool of tools){
  const route=pathFor(lang,tool),file=join(root,route,'index.html');
  await access(file);
  const html=await readFile(file,'utf8');
  if(!html.includes('<html lang="'+lang+'"')||!html.includes('<link rel="canonical" href="'+origin+route+'">'))throw Error('Missing language/canonical: '+route);
  for(const other of langs)if(!html.includes('hreflang="'+other+'" href="'+origin+pathFor(other,tool)+'"'))throw Error('Missing reciprocal alternate: '+route+' '+other);
  if(!html.includes('hreflang="x-default" href="'+origin+pathFor('en',tool)+'"')||!sitemap.includes('<loc>'+origin+route+'</loc>'))throw Error('Missing x-default or sitemap: '+route);
  if(lang!=='en'){
    if(!html.includes('dir="'+UI_LOCALES.find(l=>l.code===lang).dir+'"')||!html.includes('online/#lang='+lang))throw Error('Missing RTL or converter locale link: '+route);
  }
}
console.log('LOCALIZED_SEO_PASS '+generated.length+' new localized static pages, reciprocal alternates, canonical URLs and sitemap.');
