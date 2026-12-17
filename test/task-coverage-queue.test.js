'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
function section(start,end){
  const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'No se encontró '+start);
  return html.slice(a,b);
}
const context={
  INV_LAYOUT:{'22':{row1:[1,2,3],row2:[4,5,6]}},
  formatCallesParaTareaPeon:(_,cs)=>cs.join(','),
  formatRangoConInvPeon:(_,a,b)=>a===b?'C/'+a:'C/'+a+'-'+b,
  prioridadHorarioRiego:h=>({primera:0,tarde:1}[h]??2),
  INV_LAYOUT_SALA1:{'1A':{}},INV_LAYOUT_SALA2:{'22':{}},
  INV_LAYOUT_SALA3:{'37':{}},INV_LAYOUT_SALA4:{'40':{}},INV_LAYOUT_SALA5:{'51':{}}
};
vm.createContext(context);
vm.runInContext(
  section('function formatCallesConEnteroParaTareaPeon(','function formatCallesConEnteroParaImprimir(')+
  section('function ordenarTareasPorHorario(','async function limpiarTareasVencidas(')+
  section('function salaDeInv(','const FITO_KEY ='),context);
test('una calle marcada nunca equivale a todo el invernadero',()=>{
  assert.equal(context.formatCallesConEnteroParaTareaPeon('22',[1],[1]),'C/1');
});
test('entero y entero menos usan las calles físicas',()=>{
  assert.equal(context.formatCallesConEnteroParaTareaPeon('22',[1,2,3,4,5,6]),'ENTERO');
  assert.equal(context.formatCallesConEnteroParaTareaPeon('22',[1,3,4,5,6]),'ENTERO MENOS C/2');
});
test('iniciada primero, después fecha, prioridad y horario',()=>{
  const xs=[
    {id:'a',estado:'pendiente',fechaISO:'2026-12-19',horario:'primera'},
    {id:'b',estado:'iniciada',fechaISO:'2026-10-31'},
    {id:'c',estado:'pendiente',fechaISO:'2026-12-18',horario:'tarde'},
    {id:'d',estado:'pendiente',fechaISO:'2026-12-18',prioridad:'alta',horario:'tarde'}
  ];
  assert.equal(context.ordenarTareasPorHorario(xs).map(x=>x.id).join(''),'bdca');
});
test('asignación por sala y rechazo de desconocidos',()=>{
  for(const [inv,n] of [['1A',1],['22',2],['37',3],['40',3],['51',3]]){
    assert.equal(context.responsableAutomatico(inv,'PEON'),'PEON'+n);
    assert.equal(context.responsableAutomatico(inv,'REGANTE'),'REGANTE'+n);
  }
  assert.throws(()=>context.responsableAutomatico('desconocido','PEON'));
  assert.throws(()=>context.responsableAutomatico('desconocido','REGANTE'));
});
const {validateTaskWrite}=require('../lib/tasks-write-policy');
const roles={ADMIN:'ADMIN',PEON1:'PEON',PEON2:'PEON',PEON3:'PEON',REGANTE1:'REGANTE',REGANTE2:'REGANTE',REGANTE3:'REGANTE'};
function create(inv,categoria,asignadoA){
  return validateTaskWrite({before:[],after:[{id:'test',inv,categoria,asignadoA,estado:'pendiente'}],actor:'ADMIN',role:'ADMIN',roles});
}
test('servidor valida responsable automático por invernadero',()=>{
  assert.equal(create('22','riego','PEON2'),true);
  assert.equal(create('37','especifico','REGANTE3'),true);
  assert.throws(()=>create('22','riego','PEON1'));
  assert.throws(()=>create('37','especifico','REGANTE2'));
  assert.throws(()=>create('desconocido','riego','PEON1'));
});
