'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const DB=require('./firebase-prd').getFirebaseConfig().databaseUrl;
const INVS=new Set('0A 0B 1A 1B 2A 2B 3A 3B 4A 4B 7A 7B 28 29 30 8 5 10A 10B 11A 11B 12 15 16 17 18 19 20 21 22 31 32 33 34 35 36 37 40 41 42 43 44 45 51 52 53 54 55 56'.split(' '));
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
function decode(raw,fallback){
  if(raw==null)return fallback;
  if(typeof raw==='string')try{return JSON.parse(raw);}catch(_){throw httpError(400,'INVALID_DATA');}
  return raw;
}
function stable(x){
  if(Array.isArray(x))return x.map(stable);
  if(object(x))return Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])]));
  return x;
}
function safe(x,depth=0){
  if(depth>16)throw httpError(400,'INVALID_DATA');
  if(Array.isArray(x)){for(const v of x)safe(v,depth+1);return;}
  if(object(x))for(const [k,v] of Object.entries(x)){
    if(['__proto__','prototype','constructor'].includes(k))throw httpError(400,'INVALID_DATA');
    safe(v,depth+1);
  }
}
function classify(key){
  const chunk=require('./control-pdf-chunks').classify(key);
  if(chunk)return chunk;
  if(key==='lasala-control-pdfs-indice-v1')return {module:'pdf',kind:'pdf-index'};
  const pdf=typeof key==='string'&&/^lasala-control-pdf-v1-(tunel|carga|carga_injerto|preinjerto_patron|preinjerto_variedad)-([0-9]{1,4})$/.exec(key);
  if(pdf)return {module:'pdf',kind:'pdf-entry',tipo:pdf[1],dia:Number(pdf[2])};
  const operations={
    'lasala-presencia-v1':'presence',
    'lasala-indice-abonos-estado-v1':'abonos-state',
    'lasala-indice-abonos-orden-v1':'abonos-order',
    'lasala-injerto-asignacion-v1':'assignment',
    'lasala-cargas-asignacion-v1':'assignment',
    'lasala-sala-en-vivo-manual-v1':'live',
    'lasala-checks-v1':'checks'
  };
  if(key==='lasala-partidas-v1')return {module:'partidas',kind:'partidas',legacy:key};
  if(Object.hasOwn(operations,key))return {module:'operaciones',kind:operations[key],legacy:key};
  if(key==='lasala-propuestas-riego-v1')return {module:'propuestas-riego',kind:'propuestas',legacy:key};
  if(key==='lasala-trabajos-v1')return {module:'trabajos',kind:'operational-list',legacy:key};
  if(key==='lasala-control-invernadero-v1')return {module:'control-invernadero',kind:'operational-list',legacy:key};
  if(key==='lasala-conteo-tuta-v1')return {module:'conteo-tuta',kind:'conteo',legacy:key};
  if(key==='lasala-mantenimiento-v1')return {module:'mantenimiento',kind:'mantenimiento',legacy:key};
  if(key==='lasala-clima-v1')return {module:'clima',kind:'clima-grid',legacy:key};
  if(key==='lasala-clima-cuadros-v1')return {module:'clima',kind:'clima-cuadros',legacy:key};
  if(key==='lasala-especificos-partida-v1')
    return {module:'especificos-partida',kind:'partida-legacy',legacy:key};
  if(typeof key==='string'&&/^lasala-especificos-partida-v2-b[0-9]{2}$/.test(key))
    return {module:'especificos-partida',kind:'partida-bucket',bucket:Number(key.slice(-2)),
      legacy:'lasala-especificos-partida-v1'};
  for(const module of ['fito','especificos']){
    const legacy='lasala-'+module+'-v1';
    if(key===legacy)return {module,kind:'legacy',legacy};
    if(key==='lasala-'+module+'-v2-index')return {module,kind:'index',legacy};
    const prefix='lasala-'+module+'-v2-';
    if(typeof key==='string'&&key.startsWith(prefix)&&INVS.has(key.slice(prefix.length)))
      return {module,kind:'shard',inv:key.slice(prefix.length),legacy};
  }
  return null;
}
function fnv(text){
  let h=0x811c9dc5;
  for(const byte of Buffer.from(text,'utf8')){h^=byte;h=Math.imul(h,0x01000193)>>>0;}
  return h>>>0;
}
const sameChunk=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
function validate(info,before,value,source,index,actor,role){
  if(typeof value!=='string'||value.length>3000000)throw httpError(400,'INVALID_DATA');
  const next=decode(value,null), old=decode(before,info.kind==='index'?[]:{});
  safe(next);
  if(info.kind==='pdf-chunk'){
    const {validChunk}=require('./control-pdf-chunks');
    if(!object(next)||Object.keys(next).some(k=>k!=='data')||!validChunk(next.data,info.index)||
      (before!=null&&!sameChunk(old,next)))throw httpError(400,'INVALID_PDF_CHUNK');
    return;
  }
  if(info.kind==='pdf-entry'){
    if(object(next)&&Object.hasOwn(next,'pdfChunks')){
      if(typeof next.nombre!=='string'||next.nombre.length>250||next.subidoPor!==actor||
        typeof next.subidoEn!=='string'||!require('./control-pdf-chunks').validManifest(next.pdfChunks)||
        Object.keys(next).some(k=>!['nombre','pdfChunks','subidoPor','subidoEn'].includes(k)))throw httpError(400,'INVALID_PDF');
      return;
    }
    if(!object(next)||typeof next.nombre!=='string'||next.nombre.length>250||
      typeof next.pdfB64!=='string'||!/^data:application\/pdf;base64,JVBERi0[A-Za-z0-9+/=]+$/.test(next.pdfB64)||
      next.subidoPor!==actor||typeof next.subidoEn!=='string'||
      Object.keys(next).some(k=>!['nombre','pdfB64','subidoPor','subidoEn'].includes(k)))
      throw httpError(400,'INVALID_PDF');
    return;
  }
  if(info.kind==='pdf-index'){
    const previous=before==null?[]:old;
    if(!Array.isArray(previous)||!Array.isArray(next)||next.length>20000||
      !previous.every(x=>next.includes(x))||new Set(next).size!==next.length||
      next.some(x=>typeof x!=='string'||!/^(tunel|carga|carga_injerto|preinjerto_patron|preinjerto_variedad)\|[0-9]{1,4}$/.test(x))||
      (role==='CARGADOR'&&next.some(x=>!previous.includes(x)&&!/^carga(?:_injerto)?\|/.test(x))))
      throw httpError(400,'INVALID_INDEX');
    return;
  }
  if(info.kind==='partidas'){
    require('./partidas-write-policy').validate(before==null?[]:old,next,role);
    return;
  }
  if(info.module==='operaciones'){
    require('./operaciones-write-policy').validateOperation(info.kind,old,next,actor,role);
    return;
  }
  if(info.kind==='propuestas'){
    const previous=before==null?[]:old;
    if(!Array.isArray(previous)||!Array.isArray(next)||next.length>20000||
      next.some(x=>!object(x)||!x.id)||new Set(next.map(x=>String(x.id))).size!==next.length)
      throw httpError(400,'INVALID_DATA');
    const byId=new Map(previous.map(x=>[String(x.id),x]));
    if(previous.some(x=>!next.some(y=>String(y.id)===String(x.id))))throw httpError(403,'FORBIDDEN_CHANGE');
    for(const p of next){
      const a=byId.get(String(p.id));
      if(JSON.stringify(stable(a))===JSON.stringify(stable(p)))continue;
      if(!a){
        if(p.estado!=='pendiente'||p.propuestoPor!==actor||!INVS.has(String(p.invId))||
          !Number.isSafeInteger(Number(p.dia))||!Array.isArray(p.calles)||!p.calles.length||
          p.calles.some(c=>!Number.isInteger(c)||c<0||c>999)||
          typeof p.textoPropuesto!=='string'||!p.textoPropuesto.trim()||p.textoPropuesto.length>500)
          throw httpError(403,'FORBIDDEN_CHANGE');
      }else{
        const allowed=['aceptada','rechazada'].includes(p.estado)&&a.estado==='pendiente'&&actor==='VIGUERAS';
        const unchanged={...p,estado:a.estado,textoPropuesto:a.textoPropuesto};
        if(!allowed||JSON.stringify(stable(unchanged))!==JSON.stringify(stable(a))||
          typeof p.textoPropuesto!=='string'||!p.textoPropuesto.trim()||p.textoPropuesto.length>500||
          (p.estado==='rechazada'&&p.textoPropuesto!==a.textoPropuesto))throw httpError(403,'FORBIDDEN_CHANGE');
      }
    }
    return;
  }
  if(info.kind==='operational-list'){
    if(!Array.isArray(next)||next.length>50000||next.some(x=>!object(x)||!x.id)||
      new Set(next.map(x=>String(x.id))).size!==next.length)throw httpError(400,'INVALID_DATA');
    return;
  }
  if(info.kind==='conteo'){
    if(!object(next)||Object.entries(next).some(([day,entries])=>!/^\d{1,4}$/.test(day)||!object(entries)))
      throw httpError(400,'INVALID_DATA');
    return;
  }
  if(info.kind==='mantenimiento'){
    require('./mantenimiento-write-policy').validateMaintenance(
      Array.isArray(old)?old:old && Object.keys(old).length===0?[]:old,next,actor,role);
    return;
  }
  if(info.kind==='clima-cuadros'){
    if(!Array.isArray(next)||next.length>20000||next.some(x=>!object(x)||!x.id))
      throw httpError(400,'INVALID_DATA');
    return;
  }
  if(info.kind==='clima-grid'){
    if(!object(next))throw httpError(400,'INVALID_DATA');
    for(const [type,invs] of Object.entries(next)){
      if(JSON.stringify(stable(invs))===JSON.stringify(stable(old?.[type])))continue;
      if(!['fog','cooling'].includes(type)||!object(invs))throw httpError(400,'INVALID_DATA');
      for(const days of Object.values(invs)){
        if(!object(days))throw httpError(400,'INVALID_DATA');
        for(const [day,streets] of Object.entries(days)){
          if(!/^[0-9]{1,4}$/.test(day)||!object(streets))throw httpError(400,'INVALID_DATA');
          for(const [street,cell] of Object.entries(streets))
            if(!/^[0-9]{1,3}$/.test(street)||typeof cell!=='string')throw httpError(400,'INVALID_CELL');
        }
      }
    }
    return;
  }
  if(info.kind==='partida-legacy'||info.kind==='partida-bucket'){
    if(!object(next)||!object(old))throw httpError(400,'INVALID_DATA');
    if(info.kind==='partida-bucket'&&(!index||index.version!==2||index.hash!=='fnv1a32-utf8'||
      !Number.isInteger(index.bucketCount)||index.bucketCount<1||index.bucketCount>100||
      info.bucket>=index.bucketCount))throw httpError(400,'INVALID_INDEX');
    for(const id of new Set([...Object.keys(old),...Object.keys(next)])){
      if(JSON.stringify(stable(old[id]??[]))===JSON.stringify(stable(next[id]??[])))continue;
      if(!id||id.length>120||!Array.isArray(next[id]??[]))throw httpError(400,'INVALID_ENTRY');
      if(info.kind==='partida-bucket'&&(fnv(id)%index.bucketCount!==info.bucket||
        JSON.stringify(stable(next[id]??[]))!==JSON.stringify(stable(source?.[id]||[]))))
        throw httpError(409,'SOURCE_CHANGED');
    }
    return;
  }
  if(info.kind==='index'){
    if(!Array.isArray(next)||!Array.isArray(old)||next.slice(old.length).some(x=>!INVS.has(String(x)))||
      new Set(next.map(String)).size!==next.length||next.length<old.length||next.length>old.length+1||
      !old.every((x,i)=>String(x)===String(next[i])))throw httpError(400,'INVALID_INDEX');
    return;
  }
  if(!object(next))throw httpError(400,'INVALID_DATA');
  if(info.kind==='shard'){
    const expected=decode(source,{})?.[info.inv]||{};
    if(JSON.stringify(stable(next))!==JSON.stringify(stable(expected)))throw httpError(409,'SOURCE_CHANGED');
  }
  const invs=info.kind==='legacy'?Object.entries(next):[[null,next]];
  for(const [inv,days] of invs){
    if(info.kind==='legacy'&&JSON.stringify(stable(days))===JSON.stringify(stable(old?.[inv])))continue;
    if(inv!==null&&!INVS.has(inv))throw httpError(400,'INVALID_INV');
    if(!object(days))throw httpError(400,'INVALID_DATA');
    for(const [day,streets] of Object.entries(days)){
      if(!/^[0-9]{1,4}$/.test(day)||!object(streets))throw httpError(400,'INVALID_DAY');
      for(const [street,cell] of Object.entries(streets)){
        if(!/^[0-9]{1,3}$/.test(street)||!(typeof cell==='string'||object(cell)))
          throw httpError(400,'INVALID_CELL');
      }
    }
  }
}
async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'METHOD_NOT_ALLOWED'});}
  const auth=req.headers.authorization||'';
  if(!auth.startsWith('Bearer '))return res.status(401).json({error:'UNAUTHORIZED'});
  try{
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}
    const info=classify(b?.key);
    if(!info||typeof b.etag!=='string'||!b.etag||b.etag.length>256||typeof b.value!=='string'||b.value.length>3000000)
      throw httpError(400,'INVALID_BODY');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    const allowed=info.kind==='mantenimiento'||info.kind==='presence'?['ADMIN','TECNICO','TECNICO_TAREAS','PEON','REGANTE','CARGADOR']:
      ['checks','partidas','pdf-index','pdf-entry','pdf-chunk'].includes(info.kind)?['ADMIN','TECNICO','TECNICO_TAREAS','CARGADOR']:
      info.kind==='abonos-state'?['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE']:
      info.module==='trabajos'?['ADMIN']:['ADMIN','TECNICO','TECNICO_TAREAS'];
    if(!validHash(users?.[actor])||!allowed.includes(roles?.[actor]))
      throw httpError(403,'FORBIDDEN');
    if(roles[actor]==='CARGADOR'&&['pdf-entry','pdf-chunk'].includes(info.kind)&&!['carga','carga_injerto'].includes(info.tipo))
      throw httpError(403,'FORBIDDEN');
    const url=DB+'/'+encodeURIComponent(b.key)+'.json';
    const current=await fetch(url,{headers:{Authorization:'Bearer '+token,'X-Firebase-ETag':'true'},
      cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!current.ok)throw httpError(503,'READ_FAILED');
    const etag=current.headers.get('ETag');if(!etag)throw httpError(503,'ETAG_UNAVAILABLE');
    if(etag!==b.etag)return res.status(412).json({error:'CONCURRENT_MODIFICATION'});
    const source=['shard','partida-bucket'].includes(info.kind)?await readKey(info.legacy,token):null;
    const index=info.kind==='partida-bucket'?await readKey('lasala-especificos-partida-v2-index',token):null;
    validate(info,await current.json(),b.value,source,index,actor,roles[actor]);
    if(info.kind==='pdf-entry'){
      const entry=decode(b.value,null);
      if(entry?.pdfChunks&&!await require('./control-pdf-chunks').verifyManifest(info.tipo,info.dia,entry.pdfChunks,k=>readKey(k,token)))
        throw httpError(400,'INCOMPLETE_PDF');
    }
    if(info.kind==='partidas'){
      const raw=await readKey(b.key,token),old=decode(raw,[]);
      const photos=require('./partidas-write-policy').validate(old,decode(b.value,[]),roles[actor]);
      for(const p of photos){
        const record=await readKey('lasala-partidas-foto-'+p.id,token);
        if(!record||record.num!==p.num||record.inv!==p.inv||record.tipo!==p.tipo)
          throw httpError(409,'PHOTO_REFERENCE_MISMATCH');
      }
    }
    const saved=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,
      'Content-Type':'application/json','if-match':etag},body:JSON.stringify(b.value),signal:AbortSignal.timeout(10000)});
    if(saved.status===412)return res.status(412).json({error:'CONCURRENT_MODIFICATION'});
    if(!saved.ok)throw httpError(503,'WRITE_FAILED');
    return res.status(200).json({ok:true});
  }catch(err){return res.status(err.httpStatus||503).json({error:err.code||'SERVICE_UNAVAILABLE'});}
}
module.exports=handler;
module.exports._test={classify,validate};
