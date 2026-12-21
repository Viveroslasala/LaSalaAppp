'use strict';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const stable=x=>Array.isArray(x)?x.map(stable):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>JSON.stringify(stable(a??null))===JSON.stringify(stable(b??null));
const fail=()=>{throw Object.assign(new Error('FORBIDDEN_CHANGE'),{httpStatus:403,code:'FORBIDDEN_CHANGE'});};
const SALAS={
  sala1:['0A','0B','1A','1B','2A','2B','3A','3B','4A','4B','7A','7B','28','29','30','8','5'],
  sala2:['10A','10B','11A','11B','12','15','16','17','18','19','20','21','22'],
  sala3:['31','32','33','34','35','36','37'],sala4:['40','41','42','43','44','45'],
  sala5:['51','52','53','54','55','56']
};
const ALL=new Set(Object.values(SALAS).flat());
const REG={REGANTE1:['sala1'],REGANTE2:['sala2'],REGANTE3:['sala3','sala4','sala5']};
const technical=role=>['ADMIN','TECNICO','TECNICO_TAREAS'].includes(role);
const changed=(a,b)=>[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>!same(a?.[k],b?.[k]));
const only=(a,b,keys)=>changed(a,b).every(k=>keys.includes(k));
function validateOperation(kind,before,after,actor,role,now=Date.now()){
  const a=before??{},b=after;
  if(!object(a)||!object(b))fail();
  if(kind==='checks'){
    const fields=['pinzado','pinzadoFechaReal','color','tamano','sanidad','flores','raices','obs'];
    const carga=['color_carga','tamano_carga','sanidad_carga','flores_carga','raices_carga','obs_carga'];
    if(!technical(role)&&role!=='CARGADOR')fail();
    for(const key of changed(a,b)){
      const split=key.lastIndexOf('|'),inv=key.slice(split+1),v=b[key],old=a[key]||{};
      if(split<1||key.length>180||!ALL.has(inv)||!object(v))fail();
      for(const field of changed(old,v)){
        if(!(role==='CARGADOR'?carga:[...fields,...carga]).includes(field)||
          (v[field]!==undefined&&(typeof v[field]!=='string'||v[field].length>2000)))fail();
      }
    }
    return;
  }
  if(kind==='presence'){
    for(const mod of changed(a,b)){
      const permitted=technical(role)?['fito','especifico','carga','fog','cooling']:role==='CARGADOR'?['carga']:[];
      if(!permitted.includes(mod)||!object(b[mod]))fail();
      for(const inv of changed(a[mod],b[mod])){
        const v=b[mod][inv];
        if(!ALL.has(inv)||!object(v)||v.usuario!==actor||!Number.isSafeInteger(v.ts)||Math.abs(v.ts-now)>300000||
          !only({},v,['usuario','ts']))fail();
      }
    }
    return;
  }
  if(kind==='abonos-state'){
    if(!technical(role)&&role!=='REGANTE')fail();
    for(const key of changed(a,b)){
      const [day,inv]=key.split('||'),v=b[key],old=a[key]||{};
      if(!/^\d{1,4}$/.test(day||'')||!ALL.has(inv)||!object(v)||
        !only(old,v,['estado','horaInicio','horaFin','programado','preparado','revisado']))fail();
      if(role==='REGANTE'&&!REG[actor]?.some(s=>SALAS[s].includes(inv)))fail();
      if(!['sin_marcar','programado','preparado','revisado'].includes(v.estado))fail();
      for(const k of ['horaInicio','horaFin'])if(v[k]&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v[k]))fail();
      for(const k of ['programado','preparado','revisado'])if(v[k]!==undefined&&v[k] !== (v.estado===k))fail();
    }
    return;
  }
  if(!technical(role))fail();
  if(kind==='assignment'){
    for(const key of changed(a,b)){
      const [day,inv,...rest]=key.split('|'),v=b[key];
      if(rest.length||!/^\d{1,4}$/.test(day)||!ALL.has(inv))fail();
      if(v==null)continue;
      if(!object(v)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.horaInicio||'')||
        (v.horaFinPrevista&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.horaFinPrevista))||
        v.asignadoPor!==actor||!only({},v,['horaInicio','horaFinPrevista','asignadoPor','asignadoEn']))fail();
    }
    return;
  }
  if(kind==='live'){
    for(const inv of changed(a,b)){
      if(!ALL.has(inv)||!Array.isArray(b[inv]))fail();
      const previous=new Map((a[inv]||[]).map(x=>[x.id,x]));
      for(const note of b[inv]){
        if(!object(note)||!note.id||typeof note.texto!=='string'||note.texto.length>1000)fail();
        if(!same(previous.get(note.id),note)&&note.creadoPor!==actor)fail();
      }
    }
    return;
  }
  if(kind==='abonos-order'){
    for(const [day,v] of Object.entries(b)){
      if(!/^\d{1,4}$/.test(day)||!object(v))fail();
      for(const [sala,orden] of Object.entries(v)){
        if(!Object.hasOwn(SALAS,sala)||!Array.isArray(orden)||orden.length>5000||
          new Set(orden).size!==orden.length||orden.some(k=>{
            if(typeof k!=='string')return true;
            const [d,inv]=k.split('||');
            return d!==day||!SALAS[sala].includes(inv);
          }))fail();
      }
    }
    return;
  }
  fail();
}
module.exports={validateOperation};
