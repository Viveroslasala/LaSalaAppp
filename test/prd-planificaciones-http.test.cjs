'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const helpers=require('../api/admin-users')._adminCatalogHelpers;
const original={...helpers};
let role='TECNICO',writes=[],writeStatus=200;
helpers.verifyFirebaseIdToken=async()=> 'OPERADOR';
helpers.serviceAccount=()=>({});
helpers.serviceAccessToken=async()=> 'fake';
helpers.readKey=async key=>key==='lasala-users-v1'?{OPERADOR:'a'.repeat(64)}:
  key==='lasala-roles-v1'?{OPERADOR:role}:null;
const handler=require('../lib/planificaciones-write-handler');
async function request(etag='current'){
  writes=[];
  const previous=global.fetch;
  global.fetch=async(url,options={})=>{
    assert.ok(String(url).startsWith('https://viguerapp-prd-default-rtdb.europe-west1.firebasedatabase.app/'));
    if(options.method==='PUT'){
      writes.push(options);
      return {ok:writeStatus===200,status:writeStatus};
    }
    return {ok:true,headers:{get:()=> 'current'},json:async()=>null};
  };
  let status,body;
  const res={setHeader(){},status(s){status=s;return this;},json(b){body=b;return this;}};
  try{
    await handler({method:'POST',headers:{authorization:'Bearer fake'},body:{
      key:'lasala-especificos-partida-v1',etag,value:JSON.stringify({'26P04146':[{valor:'A'}]})
    }},res);
    return {status,body};
  }finally{global.fetch=previous;}
}
test('escritura autorizada conserva ETag y serialización',async()=>{
  role='TECNICO';writeStatus=200;
  const result=await request();
  assert.equal(result.status,200);
  assert.equal(writes.length,1);
  assert.equal(writes[0].headers['if-match'],'current');
  assert.equal(typeof JSON.parse(writes[0].body),'string');
});
test('rol revocado o ETag antiguo bloquean la escritura',async()=>{
  role='PEON';
  assert.equal((await request()).status,403);
  assert.equal(writes.length,0);
  role='TECNICO';
  assert.equal((await request('stale')).status,412);
  assert.equal(writes.length,0);
});
test('conflicto durante PUT se devuelve al cliente',async()=>{
  role='TECNICO';writeStatus=412;
  try{assert.equal((await request()).status,412);assert.equal(writes.length,1);}
  finally{writeStatus=200;Object.assign(helpers,original);}
});
