'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {updateKey}=require('../api/admin-users')._adminCatalogHelpers;

test('CAS administrativo conserva identidad en raíz y catálogos en PRD',async()=>{
  const oldEnv=process.env.VIGUERAPP_ENV, oldFetch=global.fetch;
  try{
    process.env.VIGUERAPP_ENV='prd';
    const calls=[];
    global.fetch=async (url,options)=>{
      calls.push({url,method:options.method||'GET'});
      return {ok:true,status:200,headers:{get:()=> 'etag'},json:async()=>JSON.stringify({})};
    };
    for(const key of ['lasala-users-v1','lasala-roles-v1','lasala-config-infra-v1','lasala-config-riego-opciones-v1']){
      await updateKey(key,'fake',map=>{map.test=true;});
      const pair=calls.splice(0);
      assert.deepEqual(pair.map(x=>x.method),['GET','PUT']);
      for(const call of pair)assert.equal(new URL(call.url).pathname,
        (key==='lasala-users-v1'||key==='lasala-roles-v1'?'':'/prd')+'/'+key+'.json');
    }
    delete process.env.VIGUERAPP_ENV;
    await assert.rejects(updateKey('lasala-config-infra-v1','fake',()=>{}));
    assert.equal(calls.length,0);
  }finally{
    global.fetch=oldFetch;
    if(oldEnv===undefined)delete process.env.VIGUERAPP_ENV;else process.env.VIGUERAPP_ENV=oldEnv;
  }
});
