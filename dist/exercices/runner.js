export const languages={
 python:{label:'Python',compiler:'cpython-3.12.16'},
 c:{label:'C',compiler:'gcc-13.2.0-c'},
 cpp:{label:'C++',compiler:'gcc-13.2.0'},
 javascript:{label:'JavaScript',compiler:'nodejs-20.17.0'}
};
const failure=(kind,stderr)=>({ok:false,kind,stdout:'',stderr});
const truncate=s=>String(s??'').slice(0,20000);
async function remote(language,sourceCode,stdin){
 const controller=new AbortController(), timer=setTimeout(()=>controller.abort(),25000);
 try{
  const code=language==='javascript'?"const __lines=require('fs').readFileSync(0,'utf8').split(/\\r?\\n/);const readline=()=>__lines.shift()??'';\n"+sourceCode:sourceCode;
  const response=await fetch('https://wandbox.org/api/compile.json',{
   method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
   body:JSON.stringify({compiler:languages[language].compiler,code,stdin:stdin.endsWith('\n')?stdin:stdin+'\n',save:false})
  });
  if(!response.ok)return failure('unavailable','Moteur distant indisponible (HTTP '+response.status+'). Réessayez plus tard.');
  const r=await response.json();
  if(!r||(!('status' in r)&&!r.signal))return failure('unavailable','Réponse inattendue du moteur.');
  const stdout=truncate(r.program_output),stderr=truncate([r.compiler_error,r.program_error,r.signal].filter(Boolean).join('\n'));
  const ok=String(r.status)==='0'&&!r.signal;
  return {ok,stdout,stderr,kind:ok?'success':r.signal?'runtime':r.compiler_error&&!r.program_output?'compilation':'runtime'};
 }catch(e){return failure(e.name==='AbortError'?'timeout':'unavailable',e.name==='AbortError'?'Délai dépassé (25 s).':'Impossible de joindre Wandbox. Vérifiez votre connexion ou réessayez.');}
 finally{clearTimeout(timer);}
}
function localJS(sourceCode,stdin){
 return new Promise(resolve=>{
  const frame=document.createElement('iframe');frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.title='Bac à sable JavaScript';
  const token=crypto.randomUUID();let ready=false;
  const finish=result=>{clearTimeout(timer);window.removeEventListener('message',onMessage);frame.remove();resolve(result);};
  function onMessage(event){
   if(event.source!==frame.contentWindow||event.origin!=='null'||!event.data)return;
   if(event.data.type==='ready'&&!ready){ready=true;frame.contentWindow.postMessage({token,sourceCode,stdin},'*');}
   else if(event.data.token===token&&event.data.result){const r=event.data.result;finish({ok:r.ok===true,kind:r.kind,stdout:truncate(r.stdout),stderr:truncate(r.stderr)});}
  }
  const timer=setTimeout(()=>finish(failure(ready?'timeout':'unavailable',ready?'Délai dépassé (5 s). Boucle infinie possible.':'Bac à sable local indisponible.')),5000);
  window.addEventListener('message',onMessage);
  // Opaque origin, no storage access, no network, no forms or navigation privileges.
  frame.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src '+location.origin+'; worker-src blob:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><script src="'+location.origin+'/exercices/sandbox.js"><\/script>';
  document.body.append(frame);
 });
}
export async function runCode(language,sourceCode,stdin=''){
 if(!Object.hasOwn(languages,language))return failure('unavailable','Langage non pris en charge.');
 if(sourceCode.length>20000||stdin.length>10000)return failure('runtime','Code ou entrée trop longue.');
 return language==='javascript'?localJS(sourceCode,stdin):remote(language,sourceCode,stdin);
}
export const equalOutput=(actual,expected)=>actual.trim().replace(/\s+/g,' ')===expected.trim().replace(/\s+/g,' ');
export async function validateSolution(exercise,source,onResult){
 const results=[];
 for(const test of exercise.tests){
  const run=await runCode(exercise.language,source,test.stdin);
  const result={...test,...run,passed:run.ok&&equalOutput(run.stdout,test.expected)};
  results.push(result);onResult(result,results.length);
  if(!run.ok&&['unavailable','timeout','compilation'].includes(run.kind))break;
 }
 return results;
}
