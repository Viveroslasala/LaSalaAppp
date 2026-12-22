'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateChange}=require('../lib/riego-plan-write-handler');
const key='lasala-riego-v2-28', index='lasala-riego-v2-index';
const cell=(actor='ANA',role='TECNICO')=>({texto:'08:00',marcadoPor:actor,rol:role});
const raw=x=>JSON.stringify(x);
test('valida autor, rol y cambios de celdas',()=>{
  validateChange(key,null,raw({'123':{'1':cell()}}),'ANA','TECNICO');
  validateChange(key,null,raw({'123':{'1':cell()}}),'ANA','TECNICO_TAREAS');
  assert.throws(()=>validateChange(key,null,raw({'123':{'1':cell('OTRO')}}),'ANA','TECNICO'));
  assert.throws(()=>validateChange(key,null,raw({'bad':{'1':cell()}}),'ANA','TECNICO'));
  assert.throws(()=>validateChange(key,null,raw({'123':{'1':{...cell(),extra:1}}}),'ANA','TECNICO'));
});
test('solo VIGUERAS confirma una celda sin cambiar su autor',()=>{
  const before={'123':{'1':cell()}},after={'123':{'1':{...cell(),revisadoPorVigueras:true}}};
  validateChange(key,raw(before),raw(after),'VIGUERAS','ADMIN');
  assert.throws(()=>validateChange(key,raw(before),raw(after),'ANA','TECNICO'));
});
test('el indice solo admite una ampliacion valida sin reordenar',()=>{
  validateChange(index,raw(['28']),raw(['28','29']),'ANA','TECNICO');
  assert.throws(()=>validateChange(index,raw(['28']),raw(['29','28']),'ANA','TECNICO'));
  assert.throws(()=>validateChange(index,raw(['28']),raw(['28','999']),'ANA','TECNICO'));
});
