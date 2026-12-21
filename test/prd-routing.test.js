'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const helpers=require('../api/admin-users')._adminCatalogHelpers;
test('identidad y datos se consultan en la raíz del proyecto PRD independiente',async()=>{
  const previousEnv=process.env.VIGUERAPP_ENV,previousFetch=global.fetch;
  try{
    process.env.VIGUERAPP_ENV='prd';
    const urls=[];
    global.fetch=async url=>{urls.push(url);return {ok:true,json:async()=>({})};};
    for(const key of ['lasala-users-v1','lasala-roles-v1','lasala-tareas-v1']){
      await helpers.readKey(key,'fake');
      const url=new URL(urls.at(-1));
      assert.equal(url.hostname,'viguerapp-prd-test-default-rtdb.europe-west1.firebasedatabase.app');
      assert.equal(url.pathname,'/'+key+'.json');
    }
    process.env.VIGUERAPP_ENV='test';
    assert.throws(()=>helpers.operationalDatabaseUrl());
  }finally{
    global.fetch=previousFetch;
    if(previousEnv===undefined)delete process.env.VIGUERAPP_ENV;else process.env.VIGUERAPP_ENV=previousEnv;
  }
});
