'use strict';
const fail=()=>{throw Object.assign(new Error('INVALID_SUBSCRIPTION'),{httpStatus:403,code:'INVALID_SUBSCRIPTION'});};
function subscription(s){
  if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.endpoint!=='string'||s.endpoint.length>2048||
    !s.keys||typeof s.keys.auth!=='string'||typeof s.keys.p256dh!=='string'||
    !/^[A-Za-z0-9_-]{16,100}={0,2}$/.test(s.keys.auth)||!/^[A-Za-z0-9_-]{60,150}={0,2}$/.test(s.keys.p256dh))fail();
  let u;try{u=new URL(s.endpoint);}catch(_){fail();}
  if(u.protocol!=='https:'||u.username||u.password||u.port||
    !['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','notify.windows.com']
      .some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))fail();
  return {endpoint:s.endpoint,expirationTime:s.expirationTime??null,keys:{auth:s.keys.auth,p256dh:s.keys.p256dh}};
}
function apply(root,submitted,actor){
  if(!Array.isArray(submitted)||submitted.length>20)fail();
  const list=submitted.map(subscription);
  if(new Set(list.map(s=>s.endpoint)).size!==list.length)fail();
  return {...root,[actor]:list};
}
module.exports={subscription,apply};
