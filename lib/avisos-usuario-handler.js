'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const DB='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const {scope,apply}=require('./avisos-write-policy');
const KEY='lasala-avisos-usuario-v1';
function decode(raw){
  if(raw==null)return {};
  if(typeof raw==='string')try{raw=JSON.parse(raw);}catch(_){throw httpError(503,'INVALID_DATA');}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw httpError(503,'INVALID_DATA');
  return raw;
}
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(!['GET','POST'].includes(req.method)){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'METHOD_NOT_ALLOWED'});}
  try{
    const auth=req.headers.authorization||'';
    if(!auth.startsWith('Bearer '))throw httpError(401,'UNAUTHORIZED');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    if(!validHash(users?.[actor])||!['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE','PEON','CARGADOR'].includes(roles?.[actor]))
      throw httpError(403,'FORBIDDEN');
    const url=DB+'/'+KEY+'.json';
    const r=await fetch(url,{headers:{Authorization:'Bearer '+token,'X-Firebase-ETag':'true'},cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!r.ok||!r.headers.get('ETag'))throw httpError(503,'READ_FAILED');
    const etag=r.headers.get('ETag'),root=decode(await r.json());
    if(req.method==='GET')return res.status(200).json({etag,value:scope(root,actor,roles[actor])});
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}
    if(!b||typeof b.etag!=='string'||!b.value||JSON.stringify(b.value).length>3000000)throw httpError(400,'INVALID_BODY');
    if(b.etag!==etag)return res.status(412).json({error:'CONCURRENT_MODIFICATION'});
    const active=Object.fromEntries(Object.entries(users).filter(([,v])=>validHash(v)));
    const next=apply(root,b.value,actor,roles[actor],active);
    const w=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','if-match':etag},
      body:JSON.stringify(JSON.stringify(next)),signal:AbortSignal.timeout(10000)});
    if(w.status===412)return res.status(412).json({error:'CONCURRENT_MODIFICATION'});
    if(!w.ok)throw httpError(503,'WRITE_FAILED');
    return res.status(200).json({ok:true});
  }catch(e){return res.status(e.httpStatus||503).json({error:e.code||'SERVICE_UNAVAILABLE'});}
};
