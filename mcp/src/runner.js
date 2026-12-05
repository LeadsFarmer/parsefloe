import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {LocalError} from './safe-files.js';
const path=fileURLToPath(new URL('./parser-child.js',import.meta.url));
export async function runParser(task,{signal,timeoutMs=240000}={}){
  if(signal?.aborted)throw new LocalError('cancelled','Request cancelled.');
  return new Promise((resolve,reject)=>{
    const child=fork(path,[],{stdio:['ignore','ignore','ignore','ipc'],serialization:'advanced',execArgv:['--max-old-space-size=512'],windowsHide:true});
    let settled=false;
    const finish=(error,result)=>{
      if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);
      if(child.connected)child.disconnect();
      if(child.exitCode===null&&!child.killed)child.kill('SIGKILL');
      if(error)reject(error);else resolve(result);
    };
    const cancel=()=>finish(new LocalError('cancelled','Request cancelled.'));
    const timer=setTimeout(()=>finish(new LocalError('timeout','Local conversion exceeded its time limit.')),timeoutMs);
    child.once('error',()=>finish(new LocalError('parser_failed','Local parser could not start.')));
    child.once('exit',()=>finish(new LocalError('parser_failed','Local parser exited before returning a result.')));
    child.once('message',msg=>{
      if(msg?.ok)finish(null,msg.result);
      else finish(new LocalError(msg?.error||'conversion_failed','Local conversion failed: '+(msg?.error||'conversion_failed')+'.'));
    });
    signal?.addEventListener('abort',cancel,{once:true});
    if(signal?.aborted){cancel();return}
    child.send(task,e=>{if(e)finish(new LocalError('parser_failed','Unable to send document to local parser.'))});
  });
}
