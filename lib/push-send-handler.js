'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('../api/admin-users')._adminCatalogHelpers;
const {subscription}=require('./push-write-policy');
module.exports=async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  try{
    const auth=req.headers.authorization||'';
    if(!auth.startsWith('Bearer '))throw httpError(401,'UNAUTHORIZED');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [users,roles,subs]=await Promise.all([readKey('lasala-users-v1',token),
      readKey('lasala-roles-v1',token),readKey('lasala-push-subs-v1',token)]);
    if(!validHash(users?.[actor])||!['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE','PEON','CARGADOR'].includes(roles?.[actor]))
      throw httpError(403,'FORBIDDEN');
    let b=req.body;if(typeof b==='string')try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}
    if(typeof b?.target!=='string'||!validHash(users[b.target])||typeof b.title!=='string'||b.title.length>250||
      typeof b.body!=='string'||b.body.length>2000)throw httpError(400,'INVALID_BODY');
    const {VAPID_TEST_PUBLIC_KEY:pub,VAPID_TEST_PRIVATE_KEY:priv,VAPID_TEST_SUBJECT:subject}=process.env;
    if(!pub||!priv||!subject)throw httpError(503,'PUSH_NOT_CONFIGURED');
    const webpush=require('web-push');
    webpush.setVapidDetails(subject,pub,priv);
    const list=Array.isArray(subs?.[b.target])?subs[b.target].slice(0,20):[];
    const results=await Promise.allSettled(list.map(s=>webpush.sendNotification(subscription(s),
      JSON.stringify({title:b.title,body:b.body}),{TTL:300,timeout:10000})));
    return res.status(200).json({ok:true,sent:results.filter(x=>x.status==='fulfilled').length,
      failed:results.filter(x=>x.status==='rejected').length});
  }catch(e){return res.status(e.httpStatus||503).json({error:e.code||'SERVICE_UNAVAILABLE'});}
};
