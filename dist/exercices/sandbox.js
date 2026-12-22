'use strict';
// This script lives in a sandboxed opaque-origin iframe. The worker inherits its restrictive CSP.
let started=false;
window.addEventListener('message',event=>{
 if(started||event.source!==parent||!event.data||typeof event.data.sourceCode!=='string')return;
 started=true;
 const {token,sourceCode,stdin}=event.data;
 let worker,url,done=false;
 function finish(result){if(done)return;done=true;worker?.terminate();if(url)URL.revokeObjectURL(url);parent.postMessage({token,result},'*');}
 try{
  const prefix=`(()=>{const send=postMessage.bind(self);let stdout='',stderr='';const lines=${JSON.stringify(stdin)}.split(/\\r?\\n/);
const readline=()=>lines.shift()??'';
function append(old,args){return (old+args.map(x=>typeof x==='string'?x:typeof x==='object'?JSON.stringify(x):String(x)).join(' ')+'\\n').slice(0,20000);}
const console={log:(...a)=>stdout=append(stdout,a),info:(...a)=>stdout=append(stdout,a),warn:(...a)=>stderr=append(stderr,a),error:(...a)=>stderr=append(stderr,a)};
try{(()=>{\n`;
  const suffix=`\n})();send({ok:true,kind:'success',stdout,stderr});}catch(e){send({ok:false,kind:'runtime',stdout,stderr:stderr+String(e)});}})();`;
  url=URL.createObjectURL(new Blob([prefix,sourceCode,suffix],{type:'text/javascript'}));
  worker=new Worker(url);
  worker.onmessage=e=>finish(e.data);
  worker.onerror=e=>{e.preventDefault();finish({ok:false,kind:'runtime',stdout:'',stderr:e.message||'Erreur JavaScript.'});};
 }catch(e){finish({ok:false,kind:'unavailable',stdout:'',stderr:String(e)});}
});
parent.postMessage({type:'ready'},'*');
