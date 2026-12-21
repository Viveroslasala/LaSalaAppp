'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('todas las rutas API usadas por la interfaz existen y cargan sin red',()=>{
  const root=path.join(__dirname,'..');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const names=new Set([...html.matchAll(/\/api\/([a-z0-9-]+)/g)].map(m=>m[1]));
  assert.ok(names.size>0);
  const fetch=global.fetch;
  global.fetch=()=>{throw Error('Red deshabilitada en pruebas');};
  try{
    for(const name of names){
      const file=path.join(root,'api',name+'.js');
      assert.ok(fs.existsSync(file),'Falta '+name);
      assert.equal(typeof require(file),'function','Handler inválido '+name);
    }
  }finally{global.fetch=fetch;}
});
