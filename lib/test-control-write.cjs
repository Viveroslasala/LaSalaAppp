'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'control-write-handler.js'),'utf8');
const error=(httpStatus,code)=>Object.assign(new Error(code),{httpStatus,code});
const mod={exports:{}};
vm.runInNewContext(source,{module:mod,require:n=>n.includes('admin-users')?
  {_adminCatalogHelpers:{httpError:error}}:{getFirebaseConfig:()=>({databaseUrl:'https://prd.invalid'})}});
const {shard,itemType,checkRole,validId}=mod.exports._test;
test('cargador solo opera en carga',()=>{
  checkRole('CARGADOR','carga');
  checkRole('CARGADOR','carga_injerto');
  assert.throws(()=>checkRole('CARGADOR','preinjerto_patron'));
  assert.throws(()=>checkRole('CARGADOR','tunel'));
  assert.throws(()=>checkRole('PEON','carga'));
  checkRole('TECNICO','ubicacion');
});
test('valida tipo, quincena e identificador',()=>{
  assert.equal(shard('lasala-control-items-v2-carga-q12').q,12);
  assert.equal(shard('lasala-control-items-v2-otro-q12'),null);
  assert.equal(itemType({tipo:'tunel',dia:123}),'tunel');
  assert.throws(()=>itemType({tipo:'otro',dia:123}));
  assert.equal(validId('../users'),false);
  assert.equal(validId('control_123'),true);
});
