'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateOperation:validate}=require('./operaciones-write-policy');
test('presencia limitada al módulo y al autor',()=>{
  const now=Date.now(),v={usuario:'JULIO',ts:now};
  validate('presence',{}, {carga:{'28':v}},'JULIO','CARGADOR',now);
  assert.throws(()=>validate('presence',{}, {fito:{'28':v}},'JULIO','CARGADOR',now));
  assert.throws(()=>validate('presence',{}, {carga:{'28':v}},'OTRO','TECNICO',now));
  validate('presence',{}, {fog:{'28':{usuario:'ANA',ts:now}}},'ANA','TECNICO',now);
});
test('regante modifica únicamente abonos de sus salas',()=>{
  const entry={estado:'preparado',programado:false,preparado:true,revisado:false};
  validate('abonos-state',{}, {'123||28||Agua||mañana':entry},'REGANTE1','REGANTE');
  assert.throws(()=>validate('abonos-state',{}, {'123||44||Agua||mañana':entry},'REGANTE1','REGANTE'));
  assert.throws(()=>validate('abonos-state',{}, {'123||28||Agua||mañana':{...entry,revisado:true}},'REGANTE1','REGANTE'));
});
test('asignaciones, notas y orden requieren permisos técnicos',()=>{
  const assignment={'123|28':{horaInicio:'08:00',horaFinPrevista:'09:00',asignadoPor:'ANA',asignadoEn:'hoy'}};
  validate('assignment',{},assignment,'ANA','TECNICO');
  assert.throws(()=>validate('assignment',{},assignment,'OTRO','TECNICO'));
  assert.throws(()=>validate('assignment',{},assignment,'ANA','REGANTE'));
  validate('live',{}, {'28':[{id:'n1',texto:'Prueba',creadoPor:'ANA'}]},'ANA','ADMIN');
  assert.throws(()=>validate('live',{}, {'28':[{id:'n1',texto:'Prueba',creadoPor:'OTRO'}]},'ANA','ADMIN'));
  validate('abonos-order',{}, {'123':{sala1:['123||28||Agua||08:00']}},'ANA','TECNICO');
  assert.throws(()=>validate('abonos-order',{}, {'123':{sala1:['123||44||Agua||08:00']}},'ANA','TECNICO'));
});
test('comprobaciones de carga separadas de calidad técnica',()=>{
  validate('checks',{}, {'26C03248|44':{color_carga:'VERDE'}},'JULIO','CARGADOR');
  assert.throws(()=>validate('checks',{}, {'26C03248|44':{color:'VERDE'}},'JULIO','CARGADOR'));
  validate('checks',{}, {'26C03248|44':{pinzado:'SI',pinzadoFechaReal:'2026-12-21'}},'ANA','TECNICO');
});
