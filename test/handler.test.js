import {test} from 'node:test';import assert from 'node:assert/strict';import {makeHandler} from '../src/handler.js';
const app=makeHandler({init(){},formatFromBytes(){return 'pdf';},toMarkdownBytes(){return '# Test';}});
const env={API_TOKEN:'test-token'};
const req=(path,body,token='test-token')=>new Request('https://example.test'+path,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/octet-stream'},body});
test('health',async()=>assert.equal((await (await app.fetch(new Request('https://example.test/health'))).json()).parserReady,true));
test('reject missing config',async()=>assert.equal((await app.fetch(req('/parse','abc'))).status,503));
test('reject unauthorized',async()=>assert.equal((await app.fetch(req('/parse','abc','wrong'),env)).status,401));
test('parse with mocked engine',async()=>assert.equal((await (await app.fetch(req('/parse','abc'),env)).json()).markdown,'# Test'));
test('reject empty',async()=>assert.equal((await app.fetch(req('/parse',''),env)).status,400));
test('reject oversized',async()=>assert.equal((await app.fetch(req('/parse',new Uint8Array(5*1024*1024+1)),env)).status,413));
test('detect',async()=>assert.equal((await (await app.fetch(req('/detect','abc'),env)).json()).format,'pdf'));

test('reject example deployment token',async()=>assert.equal((await app.fetch(req('/parse','abc','REPLACE_WITH_RANDOM_TOKEN'),{API_TOKEN:'REPLACE_WITH_RANDOM_TOKEN'})).status,503));
