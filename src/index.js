import {initSync,toMarkdownBytes,formatFromBytes} from '@firecrawl/anydoc-wasm';
import wasm from './generated/anydoc.wasm';
import {makeHandler} from './handler.js';
let ready=false;
export default makeHandler({init(){if(!ready){initSync({module:wasm});ready=true;}},toMarkdownBytes,formatFromBytes});
