'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {dayAt,daysBetween,userKey,eventId,category,addEvent,legacyEvent}=require('../lib/usage-history');
test('fechas operativas y rangos incluyendo cambio de hora',()=>{
  assert.equal(dayAt('2026-12-20T23:30:00Z'),'2026-12-21');
  assert.deepEqual(daysBetween('2026-03-28','2026-03-30'),['2026-03-28','2026-03-29','2026-03-30']);
  assert.throws(()=>daysBetween('2026-02-30','2026-03-01'));
  assert.throws(()=>daysBetween('2026-01-01','2026-03-01'));
});
test('acciones, accesos e idempotencia',()=>{
  assert.equal(category('Inicio de sesión'),'acceso');
  assert.equal(category('Riego INV 1'),'riego');
  assert.equal(category('Control de calidad'),'calidad');
  assert.equal(category('Tarea de mantenimiento'),'mantenimiento');
  assert.equal(userKey('ANA').length,64);
  assert.equal(eventId('../escape'),false);
  const e={id:'a'.repeat(32),user:'ANA',category:'riego'};
  const first=addEvent(null,e),second=addEvent(first.bucket,e);
  assert.equal(second.duplicate,true);
  assert.equal(second.bucket.counts.riego,1);
});
test('importación conserva instantes y distingue eventos repetidos',()=>{
  const row={usuario:'ana',rol:'PEON',accion:'Riego',fecha:'14/10/2026',hora:'15:57:48'};
  const a=legacyEvent(row),b=legacyEvent(row,1);
  assert.equal(a.at,'2026-10-14T13:57:48.000Z');
  assert.equal(a.user,'ANA');
  assert.notEqual(a.id,b.id);
  assert.equal(legacyEvent(row).id,a.id);
  assert.equal(legacyEvent({...row,fecha:'31/02/2026'}),null);
  const live=legacyEvent({...row,id:'a'.repeat(32),at:'2026-10-14T13:57:48Z'});
  assert.equal(live.id,'a'.repeat(32));
});
