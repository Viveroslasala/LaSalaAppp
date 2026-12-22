'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../lib/planificaciones-write-handler');
const {classify,validate}=handler._test;
const index={version:2,hash:'fnv1a32-utf8',bucketCount:32};
const id='26P04146';
function bucket(text){
  let h=0x811c9dc5;
  for(const byte of Buffer.from(text,'utf8')){h^=byte;h=Math.imul(h,0x01000193)>>>0;}
  return h%index.bucketCount;
}
test('específicos admite cambios válidos en el nodo principal',()=>{
  const info=classify('lasala-especificos-partida-v1');
  assert.equal(info.kind,'partida-legacy');
  assert.doesNotThrow(()=>validate(info,null,JSON.stringify({[id]:[{valor:'A'}]}),null,null,'TECNICO','TECNICO'));
  assert.throws(()=>validate(info,null,JSON.stringify({[id]:'incorrecto'}),null,null,'TECNICO','TECNICO'));
});
test('fragmentos exigen índice válido y coincidencia con el origen',()=>{
  const n=bucket(id);
  const info=classify('lasala-especificos-partida-v2-b'+String(n).padStart(2,'0'));
  const source={[id]:[{valor:'A'}]},value=JSON.stringify(source);
  assert.doesNotThrow(()=>validate(info,null,value,source,index,'TECNICO','TECNICO'));
  assert.throws(()=>validate(info,null,value,source,null,'TECNICO','TECNICO'));
  assert.throws(()=>validate(info,null,JSON.stringify({[id]:[{valor:'B'}]}),source,index,'TECNICO','TECNICO'));
  const wrong=classify('lasala-especificos-partida-v2-b'+String((n+1)%32).padStart(2,'0'));
  assert.throws(()=>validate(wrong,null,value,source,index,'TECNICO','TECNICO'));
  assert.equal(classify('lasala-especificos-partida-v2-b99x'),null);
});
test('la escritura rechaza peticiones sin sesión antes de acceder a red',async()=>{
  const fetch=global.fetch;
  global.fetch=()=>{throw Error('Red inesperada');};
  let status,body;
  const res={setHeader(){},status(s){status=s;return this;},json(b){body=b;return this;}};
  try{
    await handler({method:'POST',headers:{},body:{}},res);
    assert.equal(status,401);
    assert.equal(body.error,'UNAUTHORIZED');
  }finally{global.fetch=fetch;}
});
