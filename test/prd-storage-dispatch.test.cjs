'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
test('específicos por partida usa API y nodos desconocidos nunca hacen PUT directo',async()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const start=html.indexOf('async function actualizarStorageJsonConEtag(');
  const end=html.indexOf('// Antes de guardar',start);
  assert.ok(start>=0&&end>start);
  const requests=[],writes=[];
  const context={
    CLOUD_DB_URL:'https://example.invalid',TAREAS_KEY:'lasala-tareas-v1',
    appFetch:async(url,options)=>{
      requests.push(options?.method||'GET');
      return {ok:true,headers:{get:()=> 'etag'},json:async()=>({})};
    },
    guardarNodoPlanificacionPrd:async(key,etag,value)=>{writes.push(key);return {ok:true};}
  };
  vm.createContext(context);
  vm.runInContext(html.slice(start,end),context);
  const result=await context.actualizarStorageJsonConEtag('lasala-especificos-partida-v1',{},()=>({a:1}));
  assert.equal(result.ok,true);
  assert.deepEqual(writes,['lasala-especificos-partida-v1']);
  const unknown=await context.actualizarStorageJsonConEtag('lasala-desconocido',{},()=>({a:1}));
  assert.equal(unknown.ok,false);
  assert.ok(requests.every(x=>x==='GET'));
});
