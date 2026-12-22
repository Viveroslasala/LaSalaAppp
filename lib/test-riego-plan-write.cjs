'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'riego-plan-write-handler.js'),'utf8');
function setup({actor='ANA',role='TECNICO',active=true,etag='E1',conflict=false}={}) {
  const calls=[];
  const error=(httpStatus,code)=>Object.assign(new Error(code),{httpStatus,code});
  const helpers={verifyFirebaseIdToken:async()=>actor,serviceAccount:()=>({}),serviceAccessToken:async()=> 'service',
    readKey:async k=>k.includes('users')?{[actor]:active?'active':'disabled'}:{[actor]:role},
    validHash:x=>x==='active',httpError:error};
  const fetch=async (url,options)=>{
    calls.push({url,options});
    if(options.method==='PUT')return {ok:!conflict,status:conflict?412:200};
    return {ok:true,headers:{get:()=>etag},json:async()=>JSON.stringify({})};
  };
  const mod={exports:{}};
  vm.runInNewContext(source,{module:mod,require:n=>n.includes('admin-users')?{_adminCatalogHelpers:helpers}:
    {getFirebaseConfig:()=>({databaseUrl:'https://prd.invalid'})},fetch,AbortSignal});
  return {handler:mod.exports,calls};
}
async function request(handler,body) {
  const res={code:0,setHeader(){},status(n){this.code=n;return this;},json(x){this.data=x;return this;}};
  await handler({method:'POST',headers:{authorization:'Bearer token'},body},res);return res;
}
test('autoriza una celda propia y rechaza suplantación',()=>{
  const {handler:h}=setup();
  const cell={texto:'Agua',marcadoPor:'ANA',rol:'TECNICO'};
  h.validateChange('lasala-riego-v2-28','{}',JSON.stringify({'123':{'1':cell}}),'ANA','TECNICO');
  assert.throws(()=>h.validateChange('lasala-riego-v2-28','{}',
    JSON.stringify({'123':{'1':{...cell,marcadoPor:'OTRO'}}}),'ANA','TECNICO'));
  assert.throws(()=>h.validateChange('lasala-riego-v2-28','{}',
    JSON.stringify({'123':{'1':{...cell,revisadoPorVigueras:true}}}),'ANA','TECNICO'));
});
test('permite revisión de Vigueras y conserva celdas antiguas',()=>{
  const {handler:h}=setup();
  const old={'123':{'1':{texto:'Agua',marcadoPor:'ANA',rol:'TECNICO'},'2':'antiguo'}};
  const next=JSON.parse(JSON.stringify(old));next['123']['1'].revisadoPorVigueras=true;
  h.validateChange('lasala-riego-v2-28',JSON.stringify(old),JSON.stringify(next),'VIGUERAS','ADMIN');
});
test('índice solo admite añadir un invernadero conocido',()=>{
  const {handler:h}=setup();
  h.validateChange('lasala-riego-v2-index','["28"]','["28","29"]','ANA','TECNICO');
  assert.throws(()=>h.validateChange('lasala-riego-v2-index','["28"]','["29"]','ANA','TECNICO'));
  assert.throws(()=>h.validateChange('lasala-riego-v2-index','[]','["otro"]','ANA','TECNICO'));
});
test('rechaza roles y nodos ajenos, respeta ETag',async()=>{
  const body={key:'lasala-riego-v2-28',etag:'E1',value:JSON.stringify({'123':{'1':{texto:'Agua',marcadoPor:'ANA',rol:'TECNICO'}}})};
  const a=setup({role:'REGANTE'});assert.equal((await request(a.handler,body)).code,403);assert.equal(a.calls.length,0);
  const b=setup({active:false});assert.equal((await request(b.handler,body)).code,403);
  const c=setup();assert.equal((await request(c.handler,{...body,key:'lasala-users-v1'})).code,400);
  assert.equal((await request(c.handler,{...body,etag:'E0'})).code,412);
  assert.equal((await request(c.handler,body)).code,200);
  assert.equal(c.calls.at(-1).options.headers['if-match'],'E1');
  const d=setup({conflict:true});assert.equal((await request(d.handler,body)).code,412);
});
