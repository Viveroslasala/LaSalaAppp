'use strict';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>JSON.stringify(stable(a??null))===JSON.stringify(stable(b??null));
const fail=()=>{throw Object.assign(new Error('FORBIDDEN_CHANGE'),{httpStatus:403,code:'FORBIDDEN_CHANGE'});};
const keysChanged=(a,b)=>[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>!same(a?.[k],b?.[k]));
const validName=s=>typeof s==='string'&&/^[A-Z0-9][A-Z0-9._ -]{0,79}$/.test(s)&&!['__PROTO__','CONSTRUCTOR','PROTOTYPE'].includes(s);
function scope(root,actor,role){
  if(role==='ADMIN')return structuredClone(root);
  return {[actor]:Array.isArray(root[actor])?structuredClone(root[actor]):[]};
}
function apply(root,next,actor,role,users){
  if(!obj(root)||!obj(next))fail();
  const visible=scope(root,actor,role),result=structuredClone(root);
  for(const name of keysChanged(visible,next)){
    if(!validName(name)||!Array.isArray(next[name])||next[name].length>30)fail();
    const prior=Array.isArray(root[name])?root[name]:[],submitted=next[name];
    if(name===actor){
      for(let i=0;i<submitted.length;i++){
        const n=submitted[i];if(!obj(n))fail();
        let old=n.id?prior.find(x=>x.id===n.id):null;
        if(!old&&!prior[i]?.id)old=prior[i];
        if(!old)continue;
        if(keysChanged(old,n).some(k=>!['id','visto','leido','evaluacion','observaciones','evaluadoPor','fechaEvaluacion','resuelto'].includes(k)))fail();
        if(n.evaluadoPor&&n.evaluadoPor!==actor)fail();
      }
      result[name]=submitted;
      continue;
    }
    if(!users[name])fail();
    const baseline=Array.isArray(visible[name])?visible[name]:[];
    const additions=submitted.filter(n=>!baseline.some(o=>same(o,n)));
    if(!additions.length||additions.some(n=>!obj(n)||typeof n.id!=='string'||!/^aviso_[0-9]+_[a-z0-9]+$/.test(n.id)||
      typeof n.mensaje!=='string'||n.mensaje.length>5000||typeof n.titulo!=='string'||n.titulo.length>250||
      n.visto!==false||n.leido!==false||n.evaluacion!=null))fail();
    if(!same(submitted,[...baseline,...additions].slice(-30)))fail();
    if(additions.some(n=>prior.some(o=>o.id===n.id)))fail();
    result[name]=[...prior,...additions].slice(-30);
  }
  return result;
}
module.exports={scope,apply};
