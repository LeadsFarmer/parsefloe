import {copyFile,access} from 'node:fs/promises';
// The package exports ESM only. Use the same verified npm layout as the successful lab.
const source=new URL('./node_modules/@llamaindex/liteparse-wasm/pkg/liteparse_wasm_bg.wasm',import.meta.url);
await access(source);
await copyFile(source,new URL('./liteparse.wasm',import.meta.url));
