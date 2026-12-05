import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {readdir,mkdir,copyFile} from 'node:fs/promises';
const require=createRequire(import.meta.url);
const dir=dirname(require.resolve('@firecrawl/anydoc-wasm'));
const files=(await readdir(dir)).filter(x=>x.endsWith('_bg.wasm'));
if(files.length!==1)throw Error('Expected exactly one WASM binary');
await mkdir('src/generated',{recursive:true});
await copyFile(join(dir,files[0]),'src/generated/anydoc.wasm');
