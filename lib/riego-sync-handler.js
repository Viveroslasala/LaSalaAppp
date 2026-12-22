'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const DB='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const INVS=new Set('0A 0B 1A 1B 2A 2B 3A 3B 4A 4B 7A 7B 28 29 30 8 5 10A 10B 11A 11B 12 15 16 17 18 19 20 21 22 31 32 33 34 35 36 37 40 41 42 43 44 45 51 52 53 54 55 56'.split(' '));
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  try{
    const auth=req.headers.authorization||'';if(!auth.startsWith('Bearer '))throw httpError(401,'UNAUTHORIZED');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim()),token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    const role=roles?.[actor];
    if(!validHash(users?.[actor])||!['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE','PEON'].includes(role))
      throw httpError(403,'FORBIDDEN');
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}
    if(!INVS.has(b?.invId)||typeof b.id!=='string'||!/^rs_[0-9]+_[a-z0-9]+$/.test(b.id)||
      typeof b.resumen!=='string'||b.resumen.length>4000||typeof b.accion!=='string'||b.accion.length>50||
      !Number.isSafeInteger(b.ts)||Math.abs(Date.now()-b.ts)>300000)throw httpError(400,'INVALID_EVENT');
    const event={id:b.id,invId:b.invId,usuario:actor,rol:role,accion:b.accion,resumen:b.resumen,
      avisoSupervisor:!!b.avisoSupervisor,ts:b.ts};
    const r=await fetch(DB+'/lasala-riego-sync-v1/'+encodeURIComponent(b.invId)+'.json',{
      method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(event),signal:AbortSignal.timeout(10000)});
    if(!r.ok)throw httpError(503,'WRITE_FAILED');
    return res.status(200).json({ok:true});
  }catch(e){return res.status(e.httpStatus||503).json({error:e.code||'SERVICE_UNAVAILABLE'});}
};
