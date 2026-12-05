import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,symlink,link,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {allowedRoots,readAllowed} from '../src/safe-files.js';
import {windowText,chunkText} from '../src/tools.js';
test('allow-list rejects outside roots, traversal, secrets, special paths and link aliases',async()=>{
  const base=await mkdtemp(join(tmpdir(),'parsefloe-safety-'));
  try{
    const dir=join(base,'docs'),sibling=join(base,'docs-other');await mkdir(dir);await mkdir(sibling);
    const good=join(dir,'ok.csv'),outside=join(sibling,'outside.csv');
    await writeFile(good,'a,b\n1,2');await writeFile(outside,'secret');
    await writeFile(join(dir,'.private.csv'),'secret');await writeFile(join(dir,'key.pem'),'secret');
    const roots=await allowedRoots([dir]);
    assert.equal((await readAllowed(good,roots)).bytes.toString(),'a,b\n1,2');
    for(const p of [outside,join(dir,'..','docs-other','outside.csv'),join(dir,'.private.csv'),join(dir,'key.pem'),'relative.csv','https://example.com/file.pdf'])await assert.rejects(readAllowed(p,roots),/allowed directory/);
    await assert.rejects(readAllowed(good,roots,1),/size limit/);
    await assert.rejects(allowedRoots([]),/Configure/);
    if(process.platform!=='win32'){
      const alias=join(dir,'alias.csv');await symlink(outside,alias);await assert.rejects(readAllowed(alias,roots),/allowed directory/);
      const hard=join(dir,'hard.csv');await link(outside,hard);await assert.rejects(readAllowed(hard,roots),/allowed directory/);
    }
  }finally{await rm(base,{recursive:true,force:true})}
});
test('bounded text windows and chunk pagination preserve text offsets',()=>{
  const text='Alpha 😀 beta gamma. '.repeat(400);
  const first=windowText(text,0,1000);assert.ok(first.text.length<=1000);assert.ok(first.nextOffset>0);
  assert.equal(first.text+windowText(text,first.nextOffset,30000).text,text);
  const a=chunkText(text,{chunkSize:400,overlap:50,maxChunks:2}),b=chunkText(text,{chunkSize:400,overlap:50,maxChunks:2,startIndex:a.nextIndex});
  assert.equal(a.chunks.length,2);assert.equal(b.chunks[0].index,2);
  for(const c of [...a.chunks,...b.chunks])assert.equal(text.slice(c.start,c.end),c.text);
  assert.throws(()=>chunkText(text,{chunkSize:300,overlap:300}),/Overlap/);
});
