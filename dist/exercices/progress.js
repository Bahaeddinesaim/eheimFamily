const KEY='eheim-family-exercises-v1';
let state={completed:[],code:{}};
try {
 const raw=JSON.parse(localStorage.getItem(KEY)||'null');
 if(raw && Array.isArray(raw.completed) && raw.code && typeof raw.code==='object'){
  state={completed:raw.completed.filter(x=>typeof x==='string'),code:Object.fromEntries(Object.entries(raw.code).filter(([k,v])=>/^[a-z0-9-]+$/.test(k)&&typeof v==='string'&&v.length<=20000))};
 }
}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
export const progress={
 done:id=>state.completed.includes(id),
 code:(id,fallback)=>Object.hasOwn(state.code,id)?state.code[id]:fallback,
 write(id,source){state.code[id]=source;return save();},
 complete(id){if(!state.completed.includes(id))state.completed.push(id);return save();}
};
