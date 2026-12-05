// Private IPC child: stdout/stderr are isolated from the MCP protocol.
// No document paths are given to parsers. Block fetch; all runtime assets are installed locally.
globalThis.fetch=async()=>{throw Error('Network disabled for parser')};
const {perform,safeFailure}=await import('./engine.js');
process.once('message',async task=>{
  let reply;
  try{reply={ok:true,result:await perform(task)}}catch(e){reply={ok:false,error:safeFailure(e)}}
  if(process.connected)process.send(reply,()=>process.exit(0));else process.exit(1);
});
process.on('disconnect',()=>process.exit(0));
