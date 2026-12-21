'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

test('registros de riego consulta el espacio PRD',async()=>{
  const source=fs.readFileSync(require.resolve('../admin/registros.js'),'utf8');
  const start=source.indexOf('async function dbRead(');
  const end=source.indexOf('function dayFromISO(',start);
  assert.ok(start>=0&&end>start);
  const urls=[];
  const base='https://viguerapp-prd-test-default-rtdb.europe-west1.firebasedatabase.app';
  const context={TEST:base,encodeURIComponent,fetch:async url=>{
    urls.push(url);return {ok:true,json:async()=>null};
  }};
  vm.runInNewContext(source.slice(start,end),context);
  await context.dbRead('lasala-riego-v2-index','fake');
  assert.equal(new URL(urls[0]).pathname,'/lasala-riego-v2-index.json');
});

test('galería QC busca la ficha operativa en PRD',async()=>{
  const helpers=require('../api/admin-users')._adminCatalogHelpers;
  const original={...helpers}, oldFetch=global.fetch;
  try{
    Object.assign(helpers,{verifyFirebaseIdToken:async()=> 'ADMIN',
      serviceAccount:()=>({}),serviceAccessToken:async()=> 'fake',
      readKey:async key=>key.includes('roles')?{ADMIN:'ADMIN'}:{ADMIN:'a'.repeat(64)}});
    const urls=[];
    global.fetch=async url=>{urls.push(url);return {ok:true,json:async()=>null};};
    const handler=require('../api/qc-fotos-galeria');
    const res={setHeader(){},status(code){this.code=code;return this;},json(body){this.body=body;return this;}};
    await handler({method:'GET',headers:{authorization:'Bearer fake'},query:{id:'r1',tipo:'tunel',dia:'20'}},res);
    assert.equal(res.code,409);
    assert.match(new URL(urls[0]).pathname,/^\/lasala-control-items-v2-tunel-q0\/r1\.json$/);
  }finally{Object.assign(helpers,original);global.fetch=oldFetch;}
});
