'use strict';
const {verifyFirebaseIdToken,serviceAccount,serviceAccessToken,readKey,validHash,httpError}=
  require('./admin-users')._adminCatalogHelpers;
const {dayAt,daysBetween,userKey,eventId,category,addEvent,legacyEvent}=require('../lib/usage-history');
const DB='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const ROOT='lasala-usage-history-v1';
const ORIGINAL_ROOT='lasala-usage-original-v1';
const ORIGINAL_DB='https://la-sala-app-default-rtdb.europe-west1.firebasedatabase.app/lasala-historial-v1.json';
const headers=token=>({Authorization:'Bearer '+token});
const url=path=>DB+'/'+path+'.json';
async function get(path,token,etag=false) {
  const r=await fetch(url(path),{headers:{...headers(token),...(etag?{'X-Firebase-ETag':'true'}:{})},
    cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(!r.ok) throw new Error('DATABASE_READ');
  return {value:await r.json(),etag:r.headers.get('etag')};
}
async function saveGroup(day,user,events,token,root=ROOT) {
  const path=root+'/'+day+'/'+userKey(user);
  for(let attempt=0;attempt<8;attempt++) {
    const {value,etag}=await get(path,token,true);
    if(!etag) throw new Error('DATABASE_ETAG');
    let bucket=value,added=0;
    for(const event of events) {
      const result=addEvent(bucket,event);bucket=result.bucket;
      if(!result.duplicate) added++;
    }
    if(!added) return 0;
    const r=await fetch(url(path),{method:'PUT',headers:{...headers(token),'Content-Type':'application/json','if-match':etag},
      body:JSON.stringify(bucket),signal:AbortSignal.timeout(10000)});
    if(r.status===412) continue;
    if(!r.ok) throw new Error('DATABASE_WRITE');
    return added;
  }
  throw new Error('DATABASE_CONFLICT');
}
async function saveEvents(events,token,root=ROOT) {
  const groups=new Map();
  for(const event of events) {
    const day=dayAt(event.at),key=day+'|'+event.user;
    if(!groups.has(key)) groups.set(key,{day,user:event.user,events:[]});
    groups.get(key).events.push(event);
  }
  const list=[...groups.values()];let added=0;
  for(let i=0;i<list.length;i+=4) {
    const results=await Promise.all(list.slice(i,i+4).map(g=>saveGroup(g.day,g.user,g.events,token,root)));
    added+=results.reduce((a,b)=>a+b,0);
  }
  return added;
}
function bodyOf(req) {
  let b=req.body;
  if(typeof b==='string') {try{b=JSON.parse(b);}catch(_){throw httpError(400,'INVALID_BODY');}}
  if(!b||typeof b!=='object'||Array.isArray(b)) throw httpError(400,'INVALID_BODY');
  return b;
}
module.exports=async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(!['GET','POST'].includes(req.method)) {res.setHeader('Allow','GET, POST');return res.status(405).json({error:'METHOD_NOT_ALLOWED'});}
  // Este endpoint escribe exclusivamente en TEST.
  if(String(process.env.VIGUERAPP_ENV||'test').toLowerCase()!=='test')
    return res.status(503).json({error:'TEST_ONLY'});
  try {
    const auth=req.headers.authorization||'';
    if(!auth.startsWith('Bearer ')) throw httpError(401,'UNAUTHORIZED');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [accounts,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    if(!validHash(accounts[actor])||!roles[actor]) throw httpError(403,'FORBIDDEN');
    if(req.method==='POST') {
      const b=bodyOf(req);
      if(b.operation==='migrate') {
        if(roles[actor]!=='ADMIN') throw httpError(403,'FORBIDDEN');
        const original=b.source==='original';
        let value;
        if(original) {
          const r=await fetch(ORIGINAL_DB,{cache:'no-store',signal:AbortSignal.timeout(10000)});
          if(!r.ok) throw new Error('ORIGINAL_READ');
          value=await r.json();
        } else ({value}=await get('lasala-historial-v1',token));
        const raw=typeof value==='string'?JSON.parse(value):value;
        if(raw!=null&&!Array.isArray(raw)) throw new Error('LEGACY_FORMAT');
        const occurrences=new Map(),items=[];
        for(const row of raw||[]) {
          const signature=JSON.stringify([row?.fecha,row?.hora,row?.usuario,row?.rol,row?.accion]);
          const n=occurrences.get(signature)||0;occurrences.set(signature,n+1);
          const event=legacyEvent(row,n);
          if(event) items.push(event);
        }
        items.sort((a,b)=>a.id.localeCompare(b.id));
        const cursor=typeof b.cursor==='string'?b.cursor:'';
        const remaining=items.filter(e=>!cursor||e.id.localeCompare(cursor)>0);
        const batch=remaining.slice(0,40);
        if(original) for(const event of batch) event.source='original-legacy';
        const added=await saveEvents(batch,token,original?ORIGINAL_ROOT:ROOT);
        return res.status(200).json({added,processed:batch.length,total:items.length,
          next:remaining.length>batch.length?batch.at(-1).id:null});
      }
      if(!eventId(b.id)||typeof b.action!=='string'||!b.action.trim()||b.action.length>500)
        throw httpError(400,'INVALID_EVENT');
      const at=new Date(b.at);
      if(!Number.isFinite(at.getTime())||at.getTime()>Date.now()+300000||at.getTime()<Date.now()-7*86400000)
        throw httpError(400,'INVALID_DATE');
      const event={id:b.id,user:actor,role:roles[actor],action:b.action.trim(),category:category(b.action.trim()),
        at:at.toISOString(),source:'test-live'};
      await saveEvents([event],token);
      return res.status(200).json({ok:true});
    }
    if(roles[actor]!=='ADMIN') throw httpError(403,'FORBIDDEN');
    let days;
    try {days=daysBetween(req.query.from,req.query.to,31);}catch(_){throw httpError(400,'INVALID_RANGE');}
    const original=req.query.source==='original';
    const root=original?ORIGINAL_ROOT:ROOT;
    const rows=new Map(original?[]:Object.keys(accounts).map(user=>[user,{user,role:roles[user]||'',actions:0,logins:0,days:0,byCategory:{}}]));
    const recent=[];
    for(let i=0;i<days.length;i+=6) {
      const data=await Promise.all(days.slice(i,i+6).map(day=>get(root+'/'+day,token)));
      for(const {value} of data) for(const bucket of Object.values(value||{})) {
        if(!bucket||!bucket.user) continue;
        if(!rows.has(bucket.user)) rows.set(bucket.user,{user:bucket.user,role:'',actions:0,logins:0,days:0,byCategory:{}});
        const row=rows.get(bucket.user),counts=bucket.counts||{};
        const logins=Number(counts.acceso)||0;
        const actions=Object.entries(counts).reduce((sum,[k,v])=>sum+(k==='acceso'?0:Number(v)||0),0);
        row.actions+=actions;row.logins+=logins;if(actions+logins>0) row.days++;
        for(const [k,v] of Object.entries(counts)) if(k!=='acceso')
          row.byCategory[k]=(row.byCategory[k]||0)+(Number(v)||0);
        recent.push(...Object.values(bucket.events||{}));
      }
    }
    recent.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
    return res.status(200).json({users:[...rows.values()].sort((a,b)=>b.actions-a.actions||a.user.localeCompare(b.user)),
      events:recent.slice(0,200),eventCount:recent.length,from:days[0],to:days.at(-1)});
  } catch(e) {
    if(!e.httpStatus) console.error('USAGE_HISTORY_TEST_FAILED',e.message);
    return res.status(e.httpStatus||503).json({error:e.httpStatus?e.code:'SERVICE_UNAVAILABLE'});
  }
};
module.exports._saveGroup=saveGroup;
module.exports._saveEvents=saveEvents;
