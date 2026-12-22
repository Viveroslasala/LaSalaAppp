'use strict';
const crypto=require('node:crypto');
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const DB='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const {validatePhotoConfig,isPhotoUrl}=require('./sharepoint-test');
const {UUID,image}=require('./partidas-foto-policy');
const GRAPH='https://graph.microsoft.com/v1.0';
async function graphToken(){
  validatePhotoConfig();
  const {GRAPH_QC_TENANT_ID:tenant,GRAPH_QC_CLIENT_ID:client,GRAPH_QC_CLIENT_SECRET:secret}=process.env;
  if(!/^[0-9a-f-]{36}$/i.test(tenant||'')||!secret)throw httpError(503,'GRAPH_NOT_CONFIGURED');
  const r=await fetch('https://login.microsoftonline.com/'+tenant+'/oauth2/v2.0/token',{method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({
      client_id:client,client_secret:secret,grant_type:'client_credentials',scope:'https://graph.microsoft.com/.default'
    }).toString(),signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw httpError(502,'GRAPH_TOKEN_FAILED');
  const p=await r.json();if(!p.access_token)throw httpError(502,'GRAPH_TOKEN_FAILED');return p.access_token;
}
async function graph(token,path,method='GET',body,headers={}){
  return fetch(GRAPH+path,{method,headers:{Authorization:'Bearer '+token,...headers},body,
    cache:'no-store',signal:AbortSignal.timeout(25000)});
}
async function folder(token,drive){
  const root=await graph(token,'/drives/'+encodeURIComponent(drive)+'/root?$select=id,folder,webUrl');
  if(!root.ok)throw httpError(502,'GRAPH_ROOT_FAILED');
  const base=await root.json();
  if(!base.id||!base.folder||!isPhotoUrl(base.webUrl?.replace(/\/?$/,'/')+'archivo'))throw httpError(409,'GRAPH_ROOT_MISMATCH');
  const path='/drives/'+encodeURIComponent(drive)+'/items/'+encodeURIComponent(base.id);
  let r=await graph(token,path+':/Partidas');
  if(r.status===404){
    r=await graph(token,path+'/children','POST',JSON.stringify({name:'Partidas',folder:{},'@microsoft.graph.conflictBehavior':'fail'}),{'Content-Type':'application/json'});
    if(r.status===409)r=await graph(token,path+':/Partidas');
  }
  if(!r.ok)throw httpError(502,'GRAPH_FOLDER_FAILED');
  const f=await r.json();
  if(!f.id||!f.folder||f.name!=='Partidas'||f.parentReference?.id!==base.id)throw httpError(409,'GRAPH_FOLDER_MISMATCH');
  return f.id;
}
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  try{
    const auth=req.headers.authorization||'';if(!auth.startsWith('Bearer '))throw httpError(401,'UNAUTHORIZED');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim()),token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    if(!validHash(users?.[actor])||!['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE','PEON','CARGADOR'].includes(roles?.[actor]))
      throw httpError(403,'FORBIDDEN');
    const cfg=validatePhotoConfig();
    if(req.method==='GET'){
      const id=req.query?.id;if(typeof id!=='string'||!UUID.test(id))throw httpError(400,'INVALID_ID');
      const record=await readKey('lasala-partidas-foto-'+id,token);
      if(!record||record.driveId!==cfg.driveId||!/^[A-Za-z0-9!_=-]{8,220}$/.test(record.itemId)||!/^image\/(jpeg|png|webp)$/.test(record.mime))
        throw httpError(404,'PHOTO_NOT_FOUND');
      const r=await graph(await graphToken(),'/drives/'+encodeURIComponent(cfg.driveId)+'/items/'+encodeURIComponent(record.itemId)+'/content');
      if(!r.ok)throw httpError(502,'GRAPH_READ_FAILED');
      const bytes=Buffer.from(await r.arrayBuffer());if(bytes.length>2700000)throw httpError(502,'PHOTO_TOO_LARGE');
      res.setHeader('Content-Type',record.mime);return res.status(200).send(bytes);
    }
    if(!['ADMIN','TECNICO','TECNICO_TAREAS'].includes(roles[actor]))throw httpError(403,'FORBIDDEN');
    if(process.env.GRAPH_QC_UPLOAD_ENABLED!=='true')throw httpError(423,'PHOTO_UPLOAD_DISABLED');
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}
    if(!b||typeof b.num!=='string'||!/^[A-Za-z0-9/._-]{1,100}$/.test(b.num)||
      typeof b.inv!=='string'||!/^[A-Z0-9]{1,4}$/.test(b.inv)||!['entrada','salida'].includes(b.tipo))
      throw httpError(400,'INVALID_REFERENCE');
    const photo=image(b.imageData),id=crypto.randomUUID(),gt=await graphToken(),parent=await folder(gt,cfg.driveId);
    const name=id+'.'+photo.ext;
    const path='/drives/'+encodeURIComponent(cfg.driveId)+'/items/'+encodeURIComponent(parent)+':/'+name+':/content';
    const upload=await graph(gt,path,'PUT',photo.bytes,{'Content-Type':photo.mime,'If-None-Match':'*'});
    if(!upload.ok)throw httpError(502,'GRAPH_UPLOAD_FAILED');
    const item=await upload.json();
    if(!item.id||item.name!==name||!item.file||item.parentReference?.id!==parent)throw httpError(502,'GRAPH_UPLOAD_UNCONFIRMED');
    const record={driveId:cfg.driveId,itemId:item.id,mime:photo.mime,num:b.num,inv:b.inv,tipo:b.tipo,
      actor,createdAt:new Date().toISOString()};
    const w=await fetch(DB+'/lasala-partidas-foto-'+id+'.json',{method:'PUT',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','if-match':'null_etag'},
      body:JSON.stringify(record),signal:AbortSignal.timeout(10000)});
    if(!w.ok)throw httpError(503,'PHOTO_INDEX_FAILED');
    return res.status(200).json({reference:'tst-photo:'+id});
  }catch(e){return res.status(e.httpStatus||503).json({error:e.code||'SERVICE_UNAVAILABLE'});}
};
