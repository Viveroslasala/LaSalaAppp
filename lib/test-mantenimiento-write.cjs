'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateMaintenance,nextDate}=require('./mantenimiento-write-policy');
const now=new Date('2026-12-21T11:00:00Z');
const assigned={id:'M1',estado:'asignado',asignados:['ANA'],visto:{}};
test('el peón asignado inicia y cierra su ticket',()=>{
  const started={...assigned,estado:'en_proceso',horaInicio:'21/12/2026, 12:00:00',horaInicioTs:now.getTime()};
  validateMaintenance([assigned],[started],'ANA','PEON',now);
  const closed={...started,estado:'cerrado',horaFin:'21/12/2026, 12:00:00',
    horaFinTs:now.getTime(),completadoISO:'2026-12-21',firmante:'Ana'};
  validateMaintenance([started],[closed],'ANA','PEON',now);
  assert.throws(()=>validateMaintenance([assigned],[started],'OTRO','PEON',now));
  assert.throws(()=>validateMaintenance([assigned],[{...started,asignados:['OTRO']}],'ANA','PEON',now));
  assert.throws(()=>validateMaintenance([assigned],[started],'ANA','ADMIN',now));
});
test('solo marca su propio aviso y conserva otros tickets',()=>{
  validateMaintenance([assigned],[{...assigned,visto:{ANA:true}}],'ANA','PEON',now);
  assert.throws(()=>validateMaintenance([assigned],[{...assigned,visto:{OTRO:true}}],'ANA','PEON',now));
  assert.throws(()=>validateMaintenance([assigned],[],'ANA','PEON',now));
});
test('reactivación programada conserva el historial y limita fechas',()=>{
  const a={id:'M2',estado:'cerrado',asignados:['ANA'],visto:{},recurrencia:{cada:1,unidad:'meses'},
    proximaFecha:'2026-12-21',completadoISO:'2026-12-20'};
  const entry={id:'ejecucion_2026-12-20',completadoISO:'2026-12-20',horaInicio:null,horaInicioTs:null,
    horaFin:null,horaFinTs:null,firmante:null,asignados:['ANA'],fechaProgramada:null,siguienteVencimiento:'2026-12-21'};
  const b={...a,historialEjecuciones:[entry],estado:'sin_asignar',asignados:[],visto:{},horaInicio:null,
    horaFin:null,horaInicioTs:null,horaFinTs:null,firmante:null,completadoISO:null,proximaFecha:'2027-01-21'};
  validateMaintenance([a],[b],'ANA','PEON',now);
  assert.throws(()=>validateMaintenance([a],[{...b,proximaFecha:'2030-01-01'}],'ANA','PEON',now));
  assert.equal(nextDate('2026-01-31',{cada:1,unidad:'meses'}),'2026-02-28');
});
