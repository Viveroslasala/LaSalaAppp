'use strict';
const crypto=require('node:crypto');
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const {validatePhotoConfig}=require('./sharepoint-prd');
const HASH=/^[a-f0-9]{64}$/;
const TYPES=['tunel','carga','carga_injerto','preinjerto_patron','preinjerto_variedad'];
function validRecord(record,drive,hash){
  return HASH.test(hash)&&record&&record.driveId===drive&&
    /^[A-Za-z0-9!_=-]{8,220}$/.test(record.itemId||'')&&
    /^image\/(jpeg|png|webp)$/.test(record.mime||'');
}
async function graphToken(){
  const {GRAPH_QC_TENANT_ID:tenant,GRAPH_QC_CLIENT_ID:client,GRAPH_QC_CLIENT_SECRET:secret}=process.env;
  if(!/^[0-9a-f-]{36}$/i.test(tenant||'')||!secret)throw httpError(503,'GRAPH_NOT_CONFIGURED');
  const r=await fetch('https://login.microsoftonline.com/'+tenant+'/oauth2/v2.0/token',{
    method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({client_id:client,client_secret:secret,grant_type:'client_credentials',
      scope:'https://graph.microsoft.com/.default'}).toString(),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw httpError(502,'GRAPH_TOKEN_FAILED');
  const p=await r.json();if(!p.access_token)throw httpError(502,'GRAPH_TOKEN_FAILED');
  return p.access_token;
}
async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  try{
    const auth=req.headers.authorization||'';
    if(!auth.startsWith('Bearer '))throw httpError(401,'UNAUTHORIZED');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim()),token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    if(!validHash(users?.[actor])||!['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE','PEON','CARGADOR'].includes(roles?.[actor]))
      throw httpError(403,'FORBIDDEN');
    if(req.query?.nodo!==undefined){
      const nodo=req.query.nodo;
      if(typeof nodo!=='string'||!/^lasala-control-fotos-(?:indice-v1|shards-index|v1(?:-[1-9][0-9]*)?)$/.test(nodo))
        throw httpError(400,'INVALID_NODE');
      const db=require('./firebase-prd').getFirebaseConfig().databaseUrl;
      const r=await fetch(db+'/'+encodeURIComponent(nodo)+'.json',{headers:{Authorization:'Bearer '+token},
        cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(!r.ok)throw httpError(502,'NODE_READ_FAILED');
      const value=await r.json();
      return res.status(200).json({value:value==null?null:typeof value==='string'?value:JSON.stringify(value)});
    }
    if(req.query?.tipo!==undefined||req.query?.registro!==undefined){
      const {tipo,registro}=req.query;
      if(!TYPES.includes(tipo)||typeof registro!=='string'||!/^[A-Za-z0-9_-]{1,180}$/.test(registro))
        throw httpError(400,'INVALID_REFERENCE');
      const all=await readKey('lasala-qc-multifotos-v1',token);
      return res.status(200).json({fotos:all?.[tipo]?.[registro]?.fotos||{}});
    }
    const hash=req.query?.hash;
    if(typeof hash!=='string'||!HASH.test(hash))throw httpError(400,'INVALID_HASH');
    const cfg=validatePhotoConfig(),record=await readKey('lasala-fotos-legacy-prd-v1-'+hash,token);
    if(!validRecord(record,cfg.driveId,hash))throw httpError(404,'PHOTO_NOT_FOUND');
    const gt=await graphToken();
    const r=await fetch('https://graph.microsoft.com/v1.0/drives/'+encodeURIComponent(cfg.driveId)+
      '/items/'+encodeURIComponent(record.itemId)+'/content',{headers:{Authorization:'Bearer '+gt},
      cache:'no-store',signal:AbortSignal.timeout(25000)});
    if(!r.ok)throw httpError(502,'GRAPH_READ_FAILED');
    const bytes=Buffer.from(await r.arrayBuffer());
    if(bytes.length>20000000||crypto.createHash('sha256').update(bytes).digest('hex')!==hash)
      throw httpError(502,'PHOTO_INTEGRITY_FAILED');
    res.setHeader('Content-Type',record.mime);return res.status(200).send(bytes);
  }catch(e){return res.status(e.httpStatus||503).json({error:e.code||'SERVICE_UNAVAILABLE'});}
}
module.exports=handler;
module.exports.validRecord=validRecord;
