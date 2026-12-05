import {zipSync,strToU8} from 'fflate';
import {createHash} from 'node:crypto';
export const CORPUS_VERSION='1.0';
const pdfString=s=>s.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
function stream(content,extra=''){
  const b=Buffer.isBuffer(content)?content:Buffer.from(content,'ascii');
  return Buffer.concat([Buffer.from('<< /Length '+b.length+' '+extra+' >>\nstream\n'),b,Buffer.from('\nendstream')]);
}
// Every fixture is original synthetic content. No real records, fonts or external files.
export function makePdf(pages){
  const objects=[Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),null,Buffer.from('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')];
  const refs=[];
  const push=b=>{objects.push(Buffer.isBuffer(b)?b:Buffer.from(b));return objects.length};
  for(const p of pages){
    const commands=p.commands??'q 600 0 0 225 0 0 cm /Im0 Do Q\n';
    const img=p.jpeg?push(stream(p.jpeg,'/Type /XObject /Subtype /Image /Width 1600 /Height 600 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode')):null;
    const c=push(stream(commands));
    const resource=img?' /XObject << /Im0 '+img+' 0 R >>':'';
    refs.push(push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+(p.jpeg?'600 225':'612 792')+'] /Resources << /Font << /F1 3 0 R >>'+resource+' >> /Contents '+c+' 0 R >>'));
  }
  objects[1]=Buffer.from('<< /Type /Pages /Kids [ '+refs.map(x=>x+' 0 R').join(' ')+' ] /Count '+refs.length+' >>');
  const parts=[Buffer.from('%PDF-1.4\n')],offsets=[0];let length=parts[0].length;
  for(const [i,obj] of objects.entries()){
    offsets.push(length);const chunk=Buffer.concat([Buffer.from((i+1)+' 0 obj\n'),obj,Buffer.from('\nendobj\n')]);parts.push(chunk);length+=chunk.length;
  }
  const xref=length;
  parts.push(Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n'));
  return Buffer.concat(parts);
}
const textPage=lines=>({commands:lines.map((l,i)=>'BT /F1 '+(i===0?22:14)+' Tf 58 '+(720-i*34)+' Td ('+pdfString(l)+') Tj ET\n').join('')});
function tablePage(rows){
  const xs=[65,285,420];let commands='0.5 w\n';
  for(let i=0;i<=rows.length;i++)commands+='50 '+(740-i*40)+' m 550 '+(740-i*40)+' l S\n';
  for(const x of [50,260,395,550])commands+=x+' 740 m '+x+' '+(740-rows.length*40)+' l S\n';
  for(const [i,row] of rows.entries())for(const [j,cell] of row.entries())commands+='BT /F1 14 Tf '+xs[j]+' '+(715-i*40)+' Td ('+pdfString(cell)+') Tj ET\n';
  return {commands};
}
const xml=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function docx(paragraphs,rows){
  const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const para=s=>'<w:p><w:r><w:t xml:space="preserve">'+xml(s)+'</w:t></w:r></w:p>';
  const grid='<w:tblGrid>'+rows[0].map(()=>'<w:gridCol w:w="2500"/>').join('')+'</w:tblGrid>';
  const table='<w:tbl><w:tblPr><w:tblW w:w="7500" w:type="dxa"/></w:tblPr>'+grid+rows.map(r=>'<w:tr>'+r.map(c=>'<w:tc><w:tcPr><w:tcW w:w="2500" w:type="dxa"/></w:tcPr>'+para(c)+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
  const entries={
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml':'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="'+ns+'"><w:body>'+paragraphs.map(para).join('')+table+'<w:sectPr/></w:body></w:document>'
  };
  return Buffer.from(zipSync(Object.fromEntries(Object.entries(entries).map(([k,v])=>[k,strToU8(v)])),{level:6,mtime:new Date('2020-01-01T00:00:00Z')}));
}
export async function scan(page,lines){
  const b64=await page.evaluate(lines=>{
    const c=document.createElement('canvas');c.width=1600;c.height=600;const g=c.getContext('2d');
    g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.textBaseline='alphabetic';
    lines.forEach((line,i)=>{g.font=(i===0?'bold 64px':'48px')+' Arial, sans-serif';g.fillText(line,60,100+i*100)});
    return c.toDataURL('image/jpeg',.95).split(',')[1];
  },lines);
  return {jpeg:Buffer.from(b64,'base64')};
}
const mime={pdf:'application/pdf',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
const nativeModes=['anydoc','docling','liteparse','auto'],officeModes=['anydoc','docling','auto'],scanModes=['anydoc','docling','liteparse','liteparse-ocr','auto'];
export async function makeCorpus(page){
  const files=[];
  const add=(id,group,format,bytes,reference,{rows=[],language='eng',pages=null,modes}={})=>{
    files.push({id,group,format,filename:id+'.'+format,mimeType:mime[format],bytes,reference:reference.join('\n'),rows,language,pages,modes:modes??(group==='ocr'?scanModes:format==='pdf'?nativeModes:officeModes),sha256:createHash('sha256').update(bytes).digest('hex')});
  };
  const n1=['ParseFloe native benchmark','The observatory recorded forty seven clear nights.','Station Alpha reported 128 observations.','The final review confirmed the original log.'];
  const n2=['Second page reference','Station Delta recorded 315 measurements.','The archive contains a separate register.','End of the synthetic report.'];
  add('native-two-page','native_pdf','pdf',makePdf([textPage(n1),textPage(n2)]),[...n1,...n2],{pages:2});
  const table=[['Item','Quantity','Price'],['Copper bolt','17','345'],['Maple board','29','816'],['Quartz tile','43','927']];
  add('native-table','native_pdf','pdf',makePdf([tablePage(table)]),table.map(r=>r.join(' ')),{rows:table,pages:1});
  const csv=[['Product','Count','Code'],['Blue lantern','12','LQ81'],['Silver ribbon','34','SR26'],['Amber vessel','56','AV39']];
  add('data-table','office','csv',Buffer.from(csv.map(r=>r.join(',')).join('\n')+'\n'),csv.map(r=>r.join(' ')),{rows:csv});
  const paras=['ParseFloe Word reference','The coastal research group catalogued seven instruments.','All recorded values are synthetic.'];
  const wordRows=[['Instrument','Units','Code'],['Compass','21','CP41'],['Barometer','38','BM73']];
  add('word-table','office','docx',docx(paras,wordRows),[...paras,...wordRows.map(r=>r.join(' '))],{rows:wordRows});
  const eng=['LOCAL SCAN REFERENCE','The archive contains 246 verified records.','The blue cabinet holds seven notebooks.','Final review completed on Monday.'];
  const fra=['RÉFÉRENCE DU DOCUMENT','Le musée possède 318 pièces répertoriées.','Les élèves préparent une réunion à Lyon.','Vérification terminée après la visite.'];
  add('scan-english','ocr','pdf',makePdf([await scan(page,eng)]),eng,{pages:1,language:'eng'});
  add('scan-french','ocr','pdf',makePdf([await scan(page,fra)]),fra,{pages:1,language:'fra'});
  const mixedNative=['Mixed document native page','The harbour recorded 872 shipments.','This page contains a selectable text layer.','The next page is a scanned attachment.'];
  const mixedScan=['MIXED DOCUMENT ATTACHMENT','The warehouse stored 193 sealed boxes.','The delivery team signed the final register.','End of the scanned attachment.'];
  add('mixed-native-scan','ocr','pdf',makePdf([textPage(mixedNative),await scan(page,mixedScan)]),[...mixedNative,...mixedScan],{pages:2,language:'eng'});
  return files;
}
