'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {apply,subscription}=require('./push-write-policy');
const sub={endpoint:'https://fcm.googleapis.com/fcm/send/abc',expirationTime:null,
  keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}};
test('suscripciones propias y destinos HTTPS conocidos',()=>{
  assert.deepEqual(apply({OTRO:[sub]},[sub],'ANA'),{OTRO:[sub],ANA:[sub]});
  assert.throws(()=>subscription({...sub,endpoint:'https://localhost/private'}));
  assert.throws(()=>apply({},[sub,sub],'ANA'));
});
