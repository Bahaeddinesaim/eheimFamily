import {languages,runCode,validateSolution} from './runner.js';
import {progress} from './progress.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const option=(select,value,label)=>{const o=el('option',label);o.value=value;select.append(o);};
let exercises=[],current=null,busy=false;
const filters=['language','difficulty','category'];
const source=$('source'),input=$('stdin'),highlight=$('highlight');
function renderCatalogue(){
 $('progress').replaceChildren();
 for(const [id,lang] of Object.entries(languages)){
  const all=exercises.filter(e=>e.language===id),done=all.filter(e=>progress.done(e.id)).length;
  const b=el('button');b.type='button';b.setAttribute('aria-pressed',String($('language').value===id));
  const meter=el('progress');meter.max=all.length||1;meter.value=done;meter.setAttribute('aria-label',lang.label+' : '+done+' sur '+all.length);
  b.append(el('strong',lang.label),el('span',done+' / '+all.length),meter);
  b.onclick=()=>{$('language').value=$('language').value===id?'':id;renderCatalogue();};$('progress').append(b);
 }
 const entries=exercises.filter(e=>(!$('language').value||e.language===$('language').value)&&(!$('difficulty').value||e.difficulty===$('difficulty').value)&&(!$('category').value||e.category===$('category').value));
 $('count').textContent=entries.length+' exercice'+(entries.length===1?'':'s');
 $('exercise-list').replaceChildren();
 for(const e of entries){
  const a=el('a',undefined,'exercise-card');a.href='?id='+encodeURIComponent(e.id);
  a.append(el('p',languages[e.language].label+' · '+e.difficulty+' · '+e.category),el('h3',e.title),el('p',e.statement),el('span',progress.done(e.id)?'✓ Réussi':'Commencer →'));
  $('exercise-list').append(a);
 }
 if(!entries.length)$('exercise-list').append(el('p','Aucun exercice ne correspond à ces filtres.'));
}
function paint(){
 const text=source.value, lang=current?.language;
 const pattern=lang==='python'?/(#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:def|return|if|else|elif|for|while|in|import|from|class|print|True|False|None|and|or|not|break|continue|pass)\b|\b\d+(?:\.\d+)?\b)/g:/(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:int|char|float|double|void|long|unsigned|const|let|var|function|return|if|else|for|while|class|public|private|new|using|namespace|include|true|false|null|break|continue|struct|auto|switch|case|bool)\b|\b\d+(?:\.\d+)?\b)/g;
 highlight.replaceChildren();let pos=0;
 for(const match of text.matchAll(pattern)){highlight.append(document.createTextNode(text.slice(pos,match.index)));const token=match[0];highlight.append(el('span',token,/^(#|\/\/|\/\*)/.test(token)?'tok-comment':/^["']/.test(token)?'tok-string':/^\d/.test(token)?'tok-number':'tok-key'));pos=match.index+token.length;}
 highlight.append(document.createTextNode(text.slice(pos)+'\n'));syncScroll();
}
function syncScroll(){highlight.scrollTop=source.scrollTop;highlight.scrollLeft=source.scrollLeft;}
function setSave(ok){$('save-status').textContent=ok?'Code enregistré dans ce navigateur.':'Stockage local indisponible : votre progression pourrait être perdue.';}
function updateComplete(){
 const done=progress.done(current.id),next=$('next-exercise');
 $('completed').textContent=done?'✅ Exercice réussi':'';
 next.hidden=!done;
 const sameLanguage=exercises.filter(e=>e.language===current.language);
 const following=sameLanguage[sameLanguage.findIndex(e=>e.id===current.id)+1];
 next.href=following?'?id='+encodeURIComponent(following.id):'?lang='+encodeURIComponent(current.language);
 next.textContent=following?'Exercice suivant →':'Terminer et revenir au catalogue →';
 next.setAttribute('aria-label',following?'Exercice suivant : '+following.title:'Revenir au catalogue '+languages[current.language].label);
}
function show(e){
 current=e;$('catalogue').hidden=true;$('exercise').hidden=false;
 document.title=e.title+' — EHEIM Family';$('title').textContent=e.title;$('meta').textContent=languages[e.language].label+' · '+e.difficulty+' · '+e.category;
 $('statement').textContent=e.statement;$('explanation').textContent=e.explanation;$('solution').textContent=e.solution;$('solution').closest('details').open=false;
 $('examples').replaceChildren();
 for(const t of e.tests.slice(0,2)){$('examples').append(el('pre','Entrée :\n'+t.stdin+'\n\nSortie :\n'+t.expected));}
 $('ide-language').value=e.language;source.value=progress.code(e.id,e.starterCode);input.value=e.tests[0].stdin;paint();updateComplete();
 $('console').textContent='La sortie du programme apparaîtra ici.';$('run-status').textContent='';$('test-results').textContent='Aucun test lancé.';$('save-status').textContent='';
 $('engine-note').textContent=e.language==='javascript'?'Exécution JavaScript locale, dans un bac à sable isolé. Utilisez readline() pour lire une ligne.':'Python, C et C++ : code et stdin transmis à Wandbox pour exécution. Ne saisissez aucune information confidentielle.';
}
function setBusy(value){
 busy=value;for(const id of ['run','test','reset','ide-language','source','stdin'])$(id).disabled=value;
}
function consoleResult(r){
 $('run-status').textContent=r.ok?'✅ Exécution terminée':r.kind==='unavailable'?'⚠️ Moteur indisponible':r.kind==='compilation'?'⚠️ Erreur de compilation':r.kind==='timeout'?'⚠️ Délai dépassé':'⚠️ Erreur d’exécution';
 $('console').textContent='stdout :\n'+(r.stdout||'(vide)')+'\n\nstderr :\n'+(r.stderr||'(vide)');
}
source.addEventListener('input',()=>{if(current){paint();setSave(progress.write(current.id,source.value));}});
source.addEventListener('scroll',syncScroll);
$('run').onclick=async()=>{
 if(!current||busy)return;setBusy(true);$('run-status').textContent='Exécution…';$('console').textContent='';try{consoleResult(await runCode(current.language,source.value,input.value));}finally{setBusy(false);}
};
$('test').onclick=async()=>{
 if(!current||busy)return;setBusy(true);$('test-results').replaceChildren();$('run-status').textContent='Tests en cours…';$('console').textContent='';
 try{
  const results=await validateSolution(current,source.value,(r,i)=>{
   const row=el('details',undefined,'test-row');
   row.append(el('summary','Test '+i+' — '+(r.passed?'✅ Réussi':r.ok?'❌ Incorrect':'⚠️ Erreur d’exécution')),el('pre','Entrée :\n'+r.stdin+'\nAttendu :\n'+r.expected+'\nObtenu :\n'+(r.stdout||'(vide)')+(r.stderr?'\nstderr :\n'+r.stderr:'')));
   if(!r.passed)row.open=true;$('test-results').append(row);
   consoleResult(r);
  });
  const pass=results.filter(r=>r.passed).length, total=current.tests.length;
  const all=pass===total;
  $('run-status').textContent=all?'✅ Réussi — '+pass+'/'+total:results.some(r=>!r.ok)?'⚠️ Erreur d’exécution — '+pass+'/'+total:'❌ Incorrect — '+pass+'/'+total;
  if(results.length<total)$('test-results').append(el('p',(total-results.length)+' test(s) non exécuté(s).'));
  if(all){setSave(progress.complete(current.id));updateComplete();}
 }finally{setBusy(false);}
};
$('reset').onclick=()=>{if(!current||busy)return;if(source.value!==current.starterCode&&!confirm('Remplacer votre code par le code de départ ?'))return;source.value=current.starterCode;input.value=current.tests[0].stdin;paint();setSave(progress.write(current.id,source.value));$('test-results').textContent='Aucun test lancé.';$('run-status').textContent='';$('console').textContent='Code réinitialisé.';};
$('ide-language').onchange=()=>{const lang=$('ide-language').value;if(lang===current.language)return;location.href='./?lang='+encodeURIComponent(lang);};
for(const id of filters)$(id).onchange=renderCatalogue;
$('clear').onclick=()=>{for(const id of filters)$(id).value='';renderCatalogue();};
try{
 const r=await fetch('./catalog.json');if(!r.ok)throw Error('Catalogue indisponible');exercises=await r.json();if(!Array.isArray(exercises))throw Error('Catalogue invalide');
 for(const [id,lang] of Object.entries(languages)){option($('language'),id,lang.label);option($('ide-language'),id,lang.label);}
 for(const category of [...new Set(exercises.map(x=>x.category))].sort())option($('category'),category,category);
 const params=new URLSearchParams(location.search),e=exercises.find(x=>x.id===params.get('id'));
 if(e)show(e);else{if(Object.hasOwn(languages,params.get('lang')))$('language').value=params.get('lang');renderCatalogue();if(params.has('id'))$('count').textContent='Exercice introuvable. Choisissez un exercice du catalogue.';}
}catch(e){$('count').textContent='Le catalogue est indisponible. Rechargez la page pour réessayer.';console.error(e);}
