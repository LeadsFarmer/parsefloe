import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateSync} from 'node:zlib';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {samplePdf} from '../../scripts/sample-pdf.mjs';
function pdf(objects){
  let parts=[Buffer.from('%PDF-1.4\n')],offsets=[0],length=parts[0].length;
  for(const [i,obj] of objects.entries()){offsets.push(length);const chunk=Buffer.concat([Buffer.from((i+1)+' 0 obj\n'),Buffer.from(obj),Buffer.from('\nendobj\n')]);parts.push(chunk);length+=chunk.length}
  parts.push(Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+length+'\n%%EOF\n'));return Buffer.concat(parts);
}
// Original 5x7 pixel font, enlarged into a real raster-only PDF. No fonts, GUI or network required.
const glyphs={P:['11110','10001','10001','11110','10000','10000','10000'],A:['01110','10001','10001','11111','10001','10001','10001'],R:['11110','10001','10001','11110','10100','10010','10001'],S:['01111','10000','10000','01110','00001','00001','11110'],E:['11111','10000','10000','11110','10000','10000','11111'],F:['11111','10000','10000','11110','10000','10000','10000'],L:['10000','10000','10000','10000','10000','10000','11111'],O:['01110','10001','10001','10001','10001','10001','01110'],C:['01111','10000','10000','10000','10000','10000','01111'],D:['11110','10001','10001','10001','10001','10001','11110'],T:['11111','00100','00100','00100','00100','00100','00100'],' ':Array(7).fill('00000')};
function scannedPdf(){
  const lines=['PARSEFLOE OCR','LOCAL TEST'],scale=9,width=900,height=300,pixels=Buffer.alloc(width*height,255);
  for(const [row,line] of lines.entries())for(const [i,ch] of [...line].entries())for(const [y,bits] of glyphs[ch].entries())for(const [x,bit] of [...bits].entries())if(bit==='1')for(let dy=0;dy<scale;dy++)pixels.fill(0,(50+row*105+y*scale+dy)*width+50+i*6*scale+x*scale,(50+row*105+y*scale+dy)*width+50+i*6*scale+(x+1)*scale);
  const raster=deflateSync(pixels),commands='q 450 0 0 150 0 0 cm /Im0 Do Q\n';
  return pdf(['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 450 150] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>','<< /Length '+commands.length+' >>\nstream\n'+commands+'endstream',Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length '+raster.length+' >>\nstream\n'),raster,Buffer.from('\nendstream')])]);
}
test('real MCP stdio: six read-only tools, WASM engines, local OCR and scope enforcement',{timeout:240000},async()=>{
  const base=await mkdtemp(join(tmpdir(),'parsefloe-mcp-')),dir=join(base,'allowed');await mkdir(dir);
  const native=join(dir,'native.pdf'),csv=join(dir,'table.csv'),scan=join(dir,'scan.pdf'),outside=join(base,'outside.csv');
  await writeFile(native,samplePdf());await writeFile(csv,'name,quantity\nMcpWidget,42\n');await writeFile(scan,scannedPdf());await writeFile(outside,'outside');
  const server=process.env.MCP_TEST_SERVER||fileURLToPath(new URL('../src/server.js',import.meta.url));
  const transport=new StdioClientTransport({command:process.execPath,args:[server,'--allow-dir',dir],stderr:'pipe'});
  const client=new Client({name:'parsefloe-integration-test',version:'1.0.0'});
  try{
    await client.connect(transport);
    const listed=await client.listTools();assert.deepEqual(listed.tools.map(t=>t.name).sort(),['chunk_document','compare_engines','extract_quality','inspect_document','parse_batch','parse_document']);
    assert.ok(listed.tools.every(t=>t.annotations?.readOnlyHint===true));
    async function call(name,args,expectError=false){const r=await client.callTool({name,arguments:args},undefined,{timeout:180000});assert.equal(!!r.isError,expectError,JSON.stringify(r));return JSON.parse(r.content[0].text)}
    const a=await call('parse_document',{path:csv});assert.match(a.text,/McpWidget/);assert.equal(a.routing.selected,'anydoc');
    for(const engine of ['anydoc','docling','liteparse','auto']){
      const r=await call('parse_document',{path:native,engine});assert.match(r.text,/ParseFloe\s+sample\s+document/i);assert.equal(r.qualityReport.kind,'heuristic_not_accuracy');
    }
    const i=await call('inspect_document',{path:native});assert.equal(i.format,'pdf');assert.equal(i.inspection.inspectedPages,1);
    const q=await call('extract_quality',{path:csv});assert.equal(q.qualityReport.kind,'heuristic_not_accuracy');assert.equal('text' in q,false);
    const c=await call('compare_engines',{path:native});assert.ok(c.results.filter(r=>r.status==='done').length>=4);assert.ok(c.results.some(r=>r.mode==='docling'&&r.status==='done'));
    const b=await call('parse_batch',{paths:[csv,outside,native]});assert.deepEqual(b.results.map(r=>r.status),['done','error','done']);
    const chunks=await call('chunk_document',{path:native});assert.match(chunks.chunks[0].text,/ParseFloe/i);
    const denied=await call('parse_document',{path:outside},true);assert.equal(denied.error,'access_denied');
    const o=await call('parse_document',{path:scan,engine:'liteparse-ocr',language:'eng'});assert.match(o.text,/LOCAL\s+TEST/i);assert.ok(o.qualityReport.evidence.ocrSucceeded>=1);assert.equal(o.ocrLanguage,'eng');
    const mixed=await call('parse_document',{path:scan,engine:'liteparse-ocr',language:'eng+spa'});assert.match(mixed.text,/LOCAL\s+TEST/i);assert.equal(mixed.ocrLanguage,'eng+spa');
    const auto=await call('parse_document',{path:scan,language:'eng'});assert.match(auto.text,/LOCAL\s+TEST/i);assert.equal(auto.routing.selected,'liteparse-ocr');
    console.log('MCP stdio smoke passed: 6 tools, AnyDoc, Docling, LiteParse, auto, raster PDF OCR, allow-list and batch/chunks.');
  }finally{await client.close();await transport.close().catch(()=>{});await rm(base,{recursive:true,force:true})}
});
