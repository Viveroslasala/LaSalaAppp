'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validate}=require('../lib/partidas-write-policy');
const pending={num:'26C03248',inv:'',pendienteSalida:true,fechaTecnico:null};
test('técnico puede crear salida pendiente sin invernadero',()=>{
  assert.deepEqual(validate([],[pending],'TECNICO'),[]);
  assert.throws(()=>validate([],[{...pending,pendienteSalida:false}],'TECNICO'));
});
test('cargador solo modifica la fecha de una partida existente',()=>{
  const existing={num:'26C03248',inv:'44',fechaTecnico:null};
  assert.deepEqual(validate([existing],[{...existing,fechaTecnico:'2026-12-21'}],'CARGADOR'),[]);
  assert.throws(()=>validate([],[existing],'CARGADOR'));
  assert.throws(()=>validate([existing],[{...existing,cliente:'OTRO'}],'CARGADOR'));
  assert.throws(()=>validate([existing],[{...existing,fechaTecnico:'2026-02-31'}],'CARGADOR'));
  assert.throws(()=>validate([existing],[{...existing,fechaTecnico:'no-fecha'}],'CARGADOR'));
});
