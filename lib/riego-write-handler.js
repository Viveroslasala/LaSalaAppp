'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError} =
  require('../api/admin-users')._adminCatalogHelpers;
const DB='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app/prd';
const SALAS={"sala1":["5","8","28","29","30","0A","0B","1A","1B","2A","2B","3A","3B","4A","4B","7A","7B"],"sala2":["12","15","16","17","18","19","20","21","22","10A","10B","11A","11B"],"sala3":["31","32","33","34","35","36","37"],"sala4":["40","41","42","43","44","45"],"sala5":["51","52","53","54","55","56"]};
const PERMISOS={REGANTE1:['sala1'],REGANTE2:['sala2'],REGANTE3:['sala3','sala4','sala5']};
const KEY='lasala-riego-ejecutado-v1';
function decode(raw){
  if(raw==null)return {};
  if(typeof raw==='string')try{raw=JSON.parse(raw)}catch(_){throw httpError(503,'INVALID_DATA')}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw httpError(503,'INVALID_DATA');
  return raw;
}
function url(key){return DB+'/'+encodeURIComponent(key)+'.json'}
function clave(texto,horario){return Buffer.from(JSON.stringify([texto,horario]),'utf8').toString('hex')}
async function leer(key,token,etag=false){
  const r=await fetch(url(key),{headers:{Authorization:'Bearer '+token,...(etag?{'X-Firebase-ETag':'true'}:{})},cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw httpError(503,'READ_FAILED');
  return {data:decode(await r.json()),etag:r.headers.get('ETag')};
}
function aplicar(data,tramos,dia,horario,accion,actor,firma,ahora,destino=null){
  for(const t of tramos){
    const previo=data[t.inv]?.[dia]?.[t.callesKey]?.tareasRegante?.[clave(t.texto,horario)];
    if(['asignar','anular'].includes(accion)&&!previo&&(data[t.inv]?.[dia]?.[t.callesKey]?.agua||data[t.inv]?.[dia]?.[t.callesKey]?.abono))throw httpError(409,'LEGACY_EXECUTION_REVIEW');
    if(['asignar','anular'].includes(accion)&&previo&&previo.estado!=='pendiente')throw httpError(409,'STATE_CHANGED');
    if(accion==='ver'&&(!previo||previo.estado!=='pendiente'||previo.asignadoA!==actor))throw httpError(409,'STATE_CHANGED');
    if(accion==='iniciar'&&(!previo||previo.estado!=='pendiente'||previo.asignadoA!==actor))
      throw httpError(409,'STATE_CHANGED');
    if(accion==='completar'&&(!previo||previo.estado!=='iniciada'||(previo.asignadoA||previo.iniciadoPor)!==actor))
      throw httpError(409,'STATE_CHANGED');
  }
  for(const t of tramos){
    data[t.inv]??={};data[t.inv][dia]??={};data[t.inv][dia][t.callesKey]??={};
    const celda=data[t.inv][dia][t.callesKey], k=clave(t.texto,horario);
    celda.tareasRegante??={};
    const previo=celda.tareasRegante[k];
    if(accion==='anular')celda.tareasRegante[k]={...previo,texto:t.texto,horario,estado:'anulada',anuladoPor:actor,anuladoEn:ahora,firma};
    else if(accion==='asignar')celda.tareasRegante[k]={...previo,texto:t.texto,horario,estado:'pendiente',
      asignadoA:destino,asignadoPor:actor,asignadoEn:ahora,visto:false,asignadoAnterior:previo?.asignadoA||null};
    else if(accion==='ver')celda.tareasRegante[k]={...previo,visto:true};
    else if(accion==='iniciar')celda.tareasRegante[k]={...previo,estado:'iniciada',iniciadoPor:actor,iniciadoEn:ahora};
    else celda.tareasRegante[k]={...previo,estado:'completada',firmadoPor:actor,firma,finalizadoEn:ahora};
  }
  return data;
}
module.exports=async function riegoWrite(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'METHOD_NOT_ALLOWED'});}
  const auth=req.headers.authorization||'';
  if(!auth.startsWith('Bearer '))return res.status(401).json({error:'UNAUTHORIZED'});
  try{
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b)}catch(_){throw httpError(400,'INVALID_BODY')}
    if(!b||!['asignar','anular','iniciar','completar','ver'].includes(b.accion)||!Number.isSafeInteger(b.dia)||
       typeof b.horario!=='string'||b.horario.length>100||!Array.isArray(b.tramos)||!b.tramos.length||b.tramos.length>300)
      throw httpError(400,'INVALID_BODY');
    const firma=typeof b.firma==='string'?b.firma.trim():'';
    if(['completar','anular'].includes(b.accion)&&(!firma||firma.length>120))throw httpError(400,'INVALID_SIGNATURE');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [roles,users]=await Promise.all([readKey('lasala-roles-v1',token),readKey('lasala-users-v1',token)]);
    const gestor=['asignar','anular'].includes(b.accion);
    if(!validHash(users[actor])||(gestor?!['ADMIN','TECNICO_TAREAS'].includes(roles[actor]):roles[actor]!=='REGANTE'))
      throw httpError(403,'FORBIDDEN');
    const destino=gestor&&typeof b.destino==='string'?b.destino:null;
    if(b.accion==='asignar'&&(!destino||roles[destino]!=='REGANTE'||!validHash(users[destino])))throw httpError(400,'INVALID_ASSIGNEE');
    const allowed=new Set(Object.values(SALAS).flat());
    const seen=new Set(), sources=new Map();
    for(const t of b.tramos){
      if(!t||typeof t.inv!=='string'||!allowed.has(t.inv)||typeof t.callesKey!=='string'||
         !/^\d+(,\d+)*$/.test(t.callesKey)||t.callesKey.length>3000||
         typeof t.texto!=='string'||!t.texto||t.texto.length>500)
        throw httpError(400,'INVALID_SOURCE');
      const id=t.inv+'|'+t.callesKey;
      if(seen.has(id))throw httpError(400,'DUPLICATE_SOURCE');
      seen.add(id);
      if(!sources.has(t.inv))sources.set(t.inv,await leer('lasala-riego-v2-'+t.inv,token));
      const dia=sources.get(t.inv).data[String(b.dia)]||{};
      for(const calle of t.callesKey.split(',')){
        const raw=dia[calle], texto=typeof raw==='string'?raw:raw?.texto;
        if(typeof texto!=='string'||texto.trim()!==t.texto)throw httpError(409,'SOURCE_CHANGED');
      }
    }
    const tramos=b.tramos.map(t=>({inv:t.inv,callesKey:t.callesKey,texto:t.texto}));
    const current=await leer(KEY,token,true);
    if(!current.etag)throw httpError(503,'ETAG_UNAVAILABLE');
    const next=aplicar(current.data,tramos,String(b.dia),b.horario,b.accion,actor,firma,new Date().toISOString(),destino);
    const saved=await fetch(url(KEY),{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','if-match':current.etag},
      body:JSON.stringify(JSON.stringify(next)),signal:AbortSignal.timeout(10000)});
    if(saved.status===412)throw httpError(409,'STATE_CHANGED');
    if(!saved.ok)throw httpError(503,'WRITE_FAILED');
    return res.status(200).json({ok:true,registros:tramos.map(t=>({inv:t.inv,callesKey:t.callesKey,registro:next[t.inv][String(b.dia)][t.callesKey].tareasRegante[clave(t.texto,b.horario)]}))});
  }catch(err){
    const status=err.httpStatus||503;
    if(status===503)console.error('riego-write:',err.message);
    return res.status(status).json({error:err.code||'SERVICE_UNAVAILABLE'});
  }
};
module.exports.aplicar=aplicar;
module.exports.clave=clave;
