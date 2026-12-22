'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const DB='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const TYPES=['tunel','carga','ubicacion'];
const ITEM_TYPES=[...TYPES,'carga_injerto','preinjerto_patron','preinjerto_variedad'];
function shard(key){
  const m=typeof key==='string'&&/^lasala-control-items-v2-(tunel|carga|ubicacion)-q([0-9]{1,5})$/.exec(key);
  return m?{tipo:m[1],q:Number(m[2]),key}:null;
}
function itemType(item){
  if(!item||!ITEM_TYPES.includes(item.tipo)||item.dia==null||!Number.isSafeInteger(Number(item.dia)))
    throw httpError(400,'INVALID_ITEM');
  return item.tipo;
}
function checkRole(role,type){
  if(!['ADMIN','TECNICO','TECNICO_TAREAS'].includes(role)&&!(role==='CARGADOR'&&['carga','carga_injerto'].includes(type)))
    throw httpError(403,'FORBIDDEN');
}
function validId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(id);}
function pathUrl(key,id){return DB+'/'+encodeURIComponent(key)+(id?'/'+encodeURIComponent(id):'')+'.json';}
async function get(url,token,etag=false){
  const r=await fetch(url,{headers:{Authorization:'Bearer '+token,...(etag?{'X-Firebase-ETag':'true'}:{})},
    cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw httpError(503,'READ_FAILED');
  return {value:await r.json(),etag:r.headers.get('ETag')};
}
async function put(url,token,value,etag){
  if(!etag)throw httpError(503,'ETAG_UNAVAILABLE');
  const r=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','if-match':etag},
    body:JSON.stringify(value),signal:AbortSignal.timeout(10000)});
  if(r.status===412)throw httpError(409,'CONCURRENT_MODIFICATION');
  if(!r.ok)throw httpError(503,'WRITE_FAILED');
}
async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'METHOD_NOT_ALLOWED'});}
  const auth=req.headers.authorization||'';
  if(!auth.startsWith('Bearer '))return res.status(401).json({error:'UNAUTHORIZED'});
  try{
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    if(!validHash(users?.[actor]))throw httpError(403,'FORBIDDEN');
    const role=roles?.[actor];
    if(b?.action==='index'){
      if(!Array.isArray(b.keys)||!b.keys.length||b.keys.length>12)throw httpError(400,'INVALID_BODY');
      const keys=[...new Set(b.keys)].map(shard);
      if(keys.some(k=>!k))throw httpError(400,'INVALID_SHARD');
      keys.forEach(k=>checkRole(role,k.tipo));
      const counts=await Promise.all(keys.map(async k=>{
        const r=await get(pathUrl(k.key)+'?shallow=true',token);
        return {...k,count:r.value&&typeof r.value==='object'?Object.keys(r.value).length:0};
      }));
      for(let attempt=0;attempt<4;attempt++){
        const url=pathUrl('lasala-control-items-v2-index'),current=await get(url,token,true);
        const idx=current.value;if(!idx||typeof idx!=='object'||!idx.shards)throw httpError(503,'INVALID_INDEX');
        for(const k of counts)idx.shards[k.tipo+'|'+k.q]={...(idx.shards[k.tipo+'|'+k.q]||{}),...k};
        try{await put(url,token,idx,current.etag);return res.status(200).json({ok:true,index:idx});}
        catch(e){if(e.httpStatus!==409||attempt===3)throw e;}
      }
    }
    const sh=shard(b?.key),legacy=b?.key==='lasala-control-items-v1';
    if((!sh&&!legacy)||!validId(b?.id)||!['put','delete'].includes(b.action))throw httpError(400,'INVALID_BODY');
    if(sh)checkRole(role,sh.tipo);
    const url=pathUrl(b.key,b.id),current=await get(url,token,true);
    if(current.value)checkRole(role,itemType(current.value));
    if(b.action==='delete'){
      if(!current.value){
        if(legacy&&!['ADMIN','TECNICO','TECNICO_TAREAS','CARGADOR'].includes(role))throw httpError(403,'FORBIDDEN');
        return res.status(200).json({ok:true});
      }
      await put(url,token,null,current.etag);
    }else{
      const item=b.item,type=itemType(item);checkRole(role,type);
      if(item.id!==b.id||JSON.stringify(item).length>1000000)throw httpError(400,'INVALID_ITEM');
      if(sh&&(sh.tipo!==type||sh.q!==Math.max(0,Math.floor((Number(item.dia)-15)/14))))
        throw httpError(400,'INVALID_SHARD');
      await put(url,token,item,current.etag);
    }
    return res.status(200).json({ok:true});
  }catch(err){return res.status(err.httpStatus||503).json({error:err.code||'SERVICE_UNAVAILABLE'});}
}
module.exports=handler;
module.exports._test={shard,itemType,checkRole,validId};
