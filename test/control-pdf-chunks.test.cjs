'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {CHUNK,key,classify,validManifest,verifyManifest}=require('../lib/control-pdf-chunks');
test('PDF por partes íntegro y rechazo de fragmentos alterados',async()=>{
  const data=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(600000,65)]).toString('base64');
  const id='123e4567-e89b-42d3-a456-426614174000',tipo='carga',dia='42';
  const m={id,count:Math.ceil(data.length/CHUNK),chars:data.length,
    sha256:crypto.createHash('sha256').update(data).digest('hex')};
  const chunks=new Map();
  for(let i=0;i<m.count;i++)chunks.set(key(tipo,dia,id,i),{data:data.slice(i*CHUNK,(i+1)*CHUNK)});
  assert.equal(classify(key(tipo,dia,id,0)).kind,'pdf-chunk');
  assert.equal(classify(key(tipo,dia,id,40)),null);
  assert.equal(validManifest({...m,count:41}),false);
  assert.equal(await verifyManifest(tipo,dia,m,async k=>chunks.get(k)),true);
  chunks.set(key(tipo,dia,id,1),{data:'AAAA'});
  assert.equal(await verifyManifest(tipo,dia,m,async k=>chunks.get(k)),false);
});
