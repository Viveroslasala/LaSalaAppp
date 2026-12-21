'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'planificaciones-write-handler.js'),'utf8');
const error=(httpStatus,code)=>Object.assign(new Error(code),{httpStatus,code});
const mod={exports:{}};
vm.runInNewContext(source,{module:mod,Buffer,require:n=>n.includes('admin-users')?{_adminCatalogHelpers:{httpError:error}}:
  n.includes('mantenimiento-write-policy')?require('./mantenimiento-write-policy'):
  {getFirebaseConfig:()=>({databaseUrl:'https://prd.invalid'})}});
const {classify,validate}=mod.exports._test;
test('limita claves e índices a los módulos autorizados',()=>{
  assert.equal(classify('lasala-users-v1'),null);
  assert.equal(classify('lasala-fito-v2-28').inv,'28');
  assert.equal(classify('lasala-fito-v2-desconocido'),null);
  validate(classify('lasala-fito-v2-index'),'["28"]','["28","29"]');
  assert.throws(()=>validate(classify('lasala-fito-v2-index'),'["28"]','["29"]'));
});
test('un fragmento debe coincidir con la fuente vigente',()=>{
  const info=classify('lasala-especificos-v2-28');
  const source={'28':{'123':{'1':{texto:'Agua'}}}};
  validate(info,null,JSON.stringify(source['28']),source);
  assert.throws(()=>validate(info,null,'{}',source));
});
test('rechaza estructuras y claves peligrosas',()=>{
  const info=classify('lasala-fito-v1');
  validate(info,'{}',JSON.stringify({'28':{'123':{'1':{texto:'Tratamiento'}}}}));
  assert.throws(()=>validate(info,'{}','{"28":{"123":{"1":{"__proto__":{}}}}}'));
  assert.throws(()=>validate(info,'{}','{"28":{"abc":{}}}'));
});
test('comprueba la partida y su bloque antes de sincronizar',()=>{
  const legacy=classify('lasala-especificos-partida-v1');
  const bucket=classify('lasala-especificos-partida-v2-b00');
  const data={'B26/8712':[{texto:'Tratamiento'}]};
  const index={version:2,hash:'fnv1a32-utf8',bucketCount:1};
  validate(legacy,null,JSON.stringify(data));
  validate(bucket,'{}',JSON.stringify(data),data,index);
  assert.throws(()=>validate(bucket,'{}',JSON.stringify(data),{},index));
  assert.throws(()=>validate(bucket,'{}',JSON.stringify(data),data,{...index,bucketCount:0}));
});
test('valida las cuadrículas y cuadros de clima',()=>{
  const grid=classify('lasala-clima-v1'),cuadros=classify('lasala-clima-cuadros-v1');
  validate(grid,'{}',JSON.stringify({fog:{'28':{'123':{'1':'20'}}}}));
  assert.throws(()=>validate(grid,'{}','{"otro":{}}'));
  validate(cuadros,'[]','[{"id":"c1","cuadro":"cuadroSala1"}]');
  assert.throws(()=>validate(cuadros,'[]','[{}]'));
});
test('valida trabajos, control de invernadero y conteo',()=>{
  for(const key of ['lasala-trabajos-v1','lasala-control-invernadero-v1']){
    const info=classify(key);
    validate(info,'[]','[{"id":"1","descripcion":"Control"}]');
    assert.throws(()=>validate(info,'[]','[{"id":"1"},{"id":"1"}]'));
  }
  const conteo=classify('lasala-conteo-tuta-v1');
  validate(conteo,'{}','{"123":{"28":{"conteo":2}}}');
  assert.throws(()=>validate(conteo,'{}','{"fecha":{}}'));
});
test('propuestas solo del autor y resolución de Vigueras',()=>{
  const info=classify('lasala-propuestas-riego-v1');
  const p={id:'p1',invId:'28',dia:123,calles:[1],textoPropuesto:'Agua',propuestoPor:'ANA',estado:'pendiente'};
  validate(info,null,JSON.stringify([p]),null,null,'ANA','TECNICO');
  assert.throws(()=>validate(info,null,JSON.stringify([p]),null,null,'OTRO','TECNICO'));
  const accepted={...p,estado:'aceptada',textoPropuesto:'Agua 30'};
  validate(info,JSON.stringify([p]),JSON.stringify([accepted]),null,null,'VIGUERAS','ADMIN');
  assert.throws(()=>validate(info,JSON.stringify([p]),JSON.stringify([accepted]),null,null,'ANA','TECNICO'));
});
test('el controlador aplica identidad y ETag antes de escribir',async()=>{
  const calls=[];
  const helpers={httpError:error,verifyFirebaseIdToken:async()=> 'ANA',serviceAccount:()=>({}),
    serviceAccessToken:async()=> 'token',validHash:x=>x==='active',
    readKey:async key=>key.includes('users')?{ANA:'active'}:{ANA:'PEON'}};
  const m={exports:{}};
  const fetch=async(url,options)=>{
    calls.push(options);
    if(options.method==='PUT')return {ok:true,status:200};
    return {ok:true,headers:{get:()=> 'E1'},json:async()=>JSON.stringify([])};
  };
  vm.runInNewContext(source,{module:m,Buffer,AbortSignal,fetch,require:n=>n.includes('admin-users')?
    {_adminCatalogHelpers:helpers}:n.includes('mantenimiento-write-policy')?require('./mantenimiento-write-policy'):
    {getFirebaseConfig:()=>({databaseUrl:'https://prd.invalid'})}});
  const res={code:0,setHeader(){},status(n){this.code=n;return this;},json(x){this.data=x;return this;}};
  await m.exports({method:'POST',headers:{authorization:'Bearer token'},
    body:{key:'lasala-clima-v1',etag:'E1',value:'{}'}},res);
  assert.equal(res.code,403);assert.equal(calls.length,0);
  await m.exports({method:'POST',headers:{authorization:'Bearer token'},
    body:{key:'lasala-mantenimiento-v1',etag:'E0',value:'[]'}},res);
  assert.equal(res.code,412);assert.equal(calls.length,1);
});
