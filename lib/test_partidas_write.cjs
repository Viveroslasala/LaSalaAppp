'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validate}=require('./partidas-write-policy');
const {reference,image}=require('./partidas-foto-policy');
const p={num:'26C03248',inv:'44',fechaTecnico:null};
const ref='prd-photo:123e4567-e89b-42d3-a456-426614174000';
test('partidas conserva fotos históricas y exige referencias para nuevas fotos',()=>{
  assert.equal(reference(ref),'123e4567-e89b-42d3-a456-426614174000');
  assert.deepEqual(validate([p],[{...p,fotoEntradaB64:ref}],'TECNICO'),[
    {id:reference(ref),num:p.num,inv:p.inv,tipo:'entrada'}]);
  assert.throws(()=>validate([p],[{...p,fotoEntradaB64:'data:image/jpeg;base64,abc'}],'TECNICO'));
  const legacy={...p,fotoEntradaB64:{f:'data:image/jpeg;base64,old'}};
  validate([legacy],[{...legacy,fechaTecnico:'2026-12-21'}],'TECNICO');
  assert.throws(()=>validate([p],[{...p,num:'otra'}],'TECNICO'));
});
test('cargador solo modifica fecha técnico de partida existente',()=>{
  validate([p],[{...p,fechaTecnico:'2026-12-21'}],'CARGADOR');
  assert.throws(()=>validate([p],[{...p,cliente:'OTRO'}],'CARGADOR'));
  assert.throws(()=>validate([],[p],'CARGADOR'));
  assert.throws(()=>image('data:image/jpeg;base64,AAAA'));
});
