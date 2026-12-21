'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');

test('login PRD exige entorno explícito y firma claims PRD con identidad raíz',async()=>{
  const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
  const oldEnv=process.env.VIGUERAPP_ENV,oldAccount=process.env.FIREBASE_SERVICE_ACCOUNT_JSON,oldFetch=global.fetch;
  const password='synthetic-password';
  const hash=crypto.createHash('sha256').update(password).digest('hex');
  try{
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON=JSON.stringify({
      project_id:'viguerapp-prd-test',client_email:'test@example.invalid',
      private_key:privateKey.export({type:'pkcs8',format:'pem'})
    });
    const paths=[];
    global.fetch=async url=>{
      if(url==='https://oauth2.googleapis.com/token')return {ok:true,json:async()=>({access_token:'fake'})};
      const path=new URL(url).pathname;paths.push(path);
      if(path==='/lasala-users-v1.json')return {ok:true,json:async()=>JSON.stringify({ADMIN:hash})};
      if(path==='/lasala-roles-v1.json')return {ok:true,json:async()=>JSON.stringify({ADMIN:'ADMIN'})};
      throw Error('Unexpected request');
    };
    const handler=require('../api/firebase-auth');
    async function login(){
      const res={setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};
      await handler({method:'POST',body:{user:'ADMIN',password}},res);return res;
    }
    process.env.VIGUERAPP_ENV='prd';
    const result=await login();
    assert.equal(result.code,200);
    const parts=result.body.customToken.split('.');
    assert.equal(parts.length,3);
    assert.ok(crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),publicKey,Buffer.from(parts[2],'base64url')));
    const payload=JSON.parse(Buffer.from(parts[1],'base64url'));
    assert.equal(payload.claims.viguerappEnv,'prd');
    assert.equal(payload.claims.appUser,'ADMIN');
    assert.deepEqual(new Set(paths),new Set(['/lasala-users-v1.json','/lasala-roles-v1.json']));
    delete process.env.VIGUERAPP_ENV;
    assert.equal((await login()).code,503);
    process.env.VIGUERAPP_ENV='test';
    assert.equal((await login()).code,503);
  }finally{
    global.fetch=oldFetch;
    if(oldEnv===undefined)delete process.env.VIGUERAPP_ENV;else process.env.VIGUERAPP_ENV=oldEnv;
    if(oldAccount===undefined)delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;else process.env.FIREBASE_SERVICE_ACCOUNT_JSON=oldAccount;
  }
});
