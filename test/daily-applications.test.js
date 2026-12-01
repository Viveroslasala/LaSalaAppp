'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {buildReport:buildFito}=require('../lib/admin-plaguicidas-read')._test;
const {buildReport:buildEspecificos}=require('../lib/admin-especificos-read')._test;

function loadCells(){
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/daily-applications.js'),'utf8'),context);
  return context.window.DailyApplicationCells;
}

test('application cell helper preserves legacy data and supports append, update and remove',()=>{
  const cells=loadCells();
  const legacy={texto:'Registro antiguo',caldoLitros:100};
  let value=cells.upsert(legacy,'aplicacionesManual',{id:'a',texto:'Mañana',horario:'PRIMERA HORA'},'id');
  value=cells.upsert(value,'aplicacionesManual',{id:'b',texto:'Tarde',horario:'POR LA TARDE'},'id');
  assert.equal(cells.entries(value,'aplicacionesManual').length,3);
  assert.equal(value.texto,'Tarde');
  value=cells.upsert(value,'aplicacionesManual',{id:'a',texto:'Mañana corregido'},'id');
  assert.equal(cells.entries(value,'aplicacionesManual').length,3);
  assert.equal(cells.entries(value,'aplicacionesManual')[1].texto,'Mañana corregido');
  value=cells.remove(value,'aplicacionesManual',item=>item.id==='a');
  assert.equal(cells.entries(value,'aplicacionesManual').length,2);
  assert.equal(value.caldoLitros,100);
  assert.equal(cells.remove(value,'aplicacionesManual',()=>true),null);
});

test('annulling one application preserves its audit record and every sibling application',()=>{
  const cells=loadCells();
  const raw={texto:'Original latest',caldoLitros:100,aplicaciones:[
    {serieId:'s1',jornadaId:'j1',texto:'PENDIENTE 1 cc/L',estadoRegistro:'registrado'},
    {serieId:'s1',jornadaId:'j2',texto:'TARDE 2 cc/L',estadoRegistro:'registrado'}
  ]};
  const updated=cells.annul(raw,'aplicaciones',item=>item?.jornadaId==='j2',{
    anuladaEn:'2026-12-01T10:00:00Z',anuladoPor:'tecnico'
  });
  const entries=cells.entries(updated,'aplicaciones');
  assert.equal(entries.length,2);
  assert.equal(entries[0].estadoRegistro,'registrado');
  assert.equal(entries[1].estadoRegistro,'anulado');
  assert.equal(entries[1].anuladaEn,'2026-12-01T10:00:00Z');
  assert.equal(entries[1].anuladoPor,'tecnico');
  assert.equal(updated.texto,'PENDIENTE 1 cc/L');
  assert.equal(updated.caldoLitros,100);
  assert.equal(cells.annul(updated,'aplicaciones',item=>item?.jornadaId==='missing',{}),null);
});

test('Plaguicidas report returns every application in a cell and retains legacy rows',()=>{
  const report=buildFito({inv:'20',data:{179:{5:{texto:'LEGACY',caldoLitros:100},6:{texto:'Último valor',aplicaciones:[
    {texto:'PRODUCTO A 1 cc/L PRIMERA HORA',horario:'PRIMERA HORA',serieId:'s1',jornadaId:'j1'},
    {texto:'PRODUCTO B 2 cc/L POR LA TARDE',horario:'POR LA TARDE',serieId:'s2',jornadaId:'j2'}
  ]}}}},{from:179,to:179,inv:'20',buscar:''});
  assert.equal(report.totals.celdas,2);
  assert.equal(report.totals.aplicaciones,3);
  assert.deepEqual(report.rows.map(row=>row.horario),['','PRIMERA HORA','POR LA TARDE']);
});

test('Específicos report returns applications separately and counts linked cells once',()=>{
  const report=buildEspecificos({inv:'20',data:{179:{6:{texto:'Último valor',partidaRegistros:{x:{partida:'P1'}},aplicacionesManual:[
    {id:'a',texto:'Producto mañana',horario:'MEDIA MAÑANA'},
    {id:'b',texto:'Producto tarde',horario:'POR LA TARDE'}
  ]}}}},{from:179,to:179,inv:'20',buscar:''});
  assert.equal(report.totals.celdas,1);
  assert.equal(report.totals.aplicaciones,2);
  assert.equal(report.totals.vinculadas,1);
  assert.deepEqual(report.rows.map(row=>row.horario),['MEDIA MAÑANA','POR LA TARDE']);
});
