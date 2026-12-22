'use strict';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const stable=x=>Array.isArray(x)?x.map(stable):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>JSON.stringify(stable(a??null))===JSON.stringify(stable(b??null));
const fail=()=>{throw Object.assign(new Error('FORBIDDEN_CHANGE'),{httpStatus:403,code:'FORBIDDEN_CHANGE'});};
function today(now){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=k=>parts.find(p=>p.type===k).value;
  return get('year')+'-'+get('month')+'-'+get('day');
}
function nextDate(iso,rec){
  if(!rec||!Number.isSafeInteger(Number(rec.cada))||Number(rec.cada)<1||Number(rec.cada)>1000||
    !['dias','semanas','meses','anos'].includes(rec.unidad))return null;
  const n=Number(rec.cada),d=new Date(iso+'T00:00:00Z');
  if(!Number.isFinite(d.getTime()))return null;
  if(rec.unidad==='meses'||rec.unidad==='anos'){
    const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+n*(rec.unidad==='anos'?12:1));
    const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
    d.setUTCDate(Math.min(day,last));
  }else d.setUTCDate(d.getUTCDate()+n*(rec.unidad==='semanas'?7:1));
  return d.toISOString().slice(0,10);
}
function changedKeys(a,b){return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>!same(a[k],b[k]));}
function only(keys,allowed){return keys.every(k=>allowed.includes(k));}
function recurrence(a,b,day){
  if(a.archivadaEn||a.estado!=='cerrado'||!/^\d{4}-\d{2}-\d{2}$/.test(a.proximaFecha||'')||a.proximaFecha>day||!a.recurrencia)return false;
  const keys=changedKeys(a,b);
  if(!only(keys,['historialEjecuciones','estado','asignados','visto','horaInicio','horaFin','horaInicioTs','horaFinTs','firmante','completadoISO','proximaFecha']))return false;
  const history=Array.isArray(a.historialEjecuciones)?a.historialEjecuciones:[];
  const entry=b.historialEjecuciones?.[history.length];
  if(!Array.isArray(b.historialEjecuciones)||b.historialEjecuciones.length!==history.length+1||
    !same(b.historialEjecuciones.slice(0,-1),history)||!object(entry))return false;
  const expected={id:'ejecucion_'+(a.horaFinTs||a.completadoISO||a.proximaFecha),
    completadoISO:a.completadoISO||entry.completadoISO||null,horaInicio:a.horaInicio||null,
    horaInicioTs:a.horaInicioTs||null,horaFin:a.horaFin||null,horaFinTs:a.horaFinTs||null,
    firmante:a.firmante||null,asignados:Array.isArray(a.asignados)?a.asignados:[],
    fechaProgramada:a.fechaProgramada||null,siguienteVencimiento:a.proximaFecha};
  if(!a.completadoISO&&entry.completadoISO!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(entry.completadoISO||''))return false;
  return same(entry,expected)&&b.estado==='sin_asignar'&&same(b.asignados,[])&&same(b.visto,{})&&
    ['horaInicio','horaFin','horaInicioTs','horaFinTs','firmante','completadoISO'].every(k=>b[k]===null)&&
    b.proximaFecha===nextDate(day,a.recurrencia);
}
function worker(a,b,actor,role,now){
  if(a.archivadaEn||a.estado==='anulada'||!Array.isArray(a.asignados)||!a.asignados.includes(actor))return false;
  const keys=changedKeys(a,b);
  if(a.estado==='asignado'&&b.estado==='asignado'&&only(keys,['visto'])&&
    same(b.visto,{...(a.visto||{}),[actor]:true}))return true;
  if(role!=='PEON')return false;
  const timeOk=ts=>Number.isSafeInteger(ts)&&Math.abs(ts-now.getTime())<300000;
  if(a.estado==='asignado'&&b.estado==='en_proceso'&&only(keys,['estado','horaInicio','horaInicioTs']))
    return typeof b.horaInicio==='string'&&b.horaInicio.length<=50&&timeOk(b.horaInicioTs);
  if(a.estado==='en_proceso'&&b.estado==='cerrado'&&only(keys,['estado','horaFin','horaFinTs','completadoISO','firmante']))
    return typeof b.horaFin==='string'&&b.horaFin.length<=50&&timeOk(b.horaFinTs)&&
      /^\d{4}-\d{2}-\d{2}$/.test(b.completadoISO||'')&&typeof b.firmante==='string'&&b.firmante.trim().length>0&&b.firmante.length<=120;
  return false;
}
function validateMaintenance(before,after,actor,role,now=new Date()){
  if(!Array.isArray(before)||!Array.isArray(after)||after.length>50000)fail();
  const ids=new Set();
  for(const t of after){if(!object(t)||!t.id||ids.has(String(t.id)))fail();ids.add(String(t.id));}
  if(['ADMIN','TECNICO','TECNICO_TAREAS'].includes(role)){
    const previous=new Map(before.map(t=>[String(t.id),t]));
    if(before.some(t=>!ids.has(String(t.id))))fail();
    for(const b of after){
      const a=previous.get(String(b.id));
      if(a?.archivadaEn&&!same(a,b))fail();
      if(['en_proceso','cerrado'].includes(b.estado)&&a?.estado!==b.estado)fail();
    }
    return;
  }
  if(before.length!==after.length)fail();
  const day=today(now);
  for(let i=0;i<before.length;i++){
    const a=before[i],b=after[i];
    if(same(a,b))continue;
    if(!object(a)||!object(b)||String(a.id)!==String(b.id)||
      !(recurrence(a,b,day)||worker(a,b,actor,role,now)))fail();
  }
}
module.exports={validateMaintenance,nextDate};
