'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {scope,apply}=require('./avisos-write-policy');
const aviso=id=>({id:'aviso_'+id+'_abc',titulo:'Aviso',mensaje:'Texto',visto:false,leido:false,evaluacion:null});
test('lectura propia y envío sin acceso al buzón ajeno',()=>{
  const root={ANA:[aviso(1)],OTRO:[aviso(2)]};
  const view=scope(root,'ANA','TECNICO');
  assert.deepEqual(Object.keys(view),['ANA']);
  const next=apply(root,{...view,OTRO:[aviso(3)]},'ANA','TECNICO',{ANA:true,OTRO:true});
  assert.deepEqual(next.OTRO,[aviso(2),aviso(3)]);
  assert.throws(()=>apply(root,{...view,OTRO:[{...aviso(3),leido:true}]},'ANA','TECNICO',{OTRO:true}));
});
test('el usuario puede marcar o borrar sus avisos',()=>{
  const root={ANA:[aviso(1)]};
  assert.equal(apply(root,{ANA:[{...aviso(1),leido:true}]},'ANA','TECNICO',{ANA:true}).ANA[0].leido,true);
  assert.deepEqual(apply(root,{ANA:[]},'ANA','TECNICO',{ANA:true}).ANA,[]);
  assert.throws(()=>apply(root,{ANA:[{...aviso(1),mensaje:'Alterado'}]},'ANA','TECNICO',{ANA:true}));
  assert.throws(()=>apply(root,{ANA:[{...aviso(1),evaluadoPor:'OTRO'}]},'ANA','TECNICO',{ANA:true}));
});
test('administración lee todos sin modificar avisos ajenos',()=>{
  const root={ANA:[aviso(1)]};
  assert.deepEqual(scope(root,'ADMIN','ADMIN'),root);
  assert.throws(()=>apply(root,{ANA:[]},'ADMIN','ADMIN',{ANA:true}));
  const next=apply(root,{ANA:[aviso(1),aviso(2)]},'ADMIN','ADMIN',{ANA:true});
  assert.equal(next.ANA.length,2);
});
