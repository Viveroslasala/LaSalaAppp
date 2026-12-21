'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Module=require('node:module'),crypto=require('node:crypto');
const chunks=require('../lib/control-pdf-chunks');

test('carga por partes: autorizaci�n, integridad, concurrencia y formato anterior',async()=>{
  const db=new Map(),versions=new Map();
  const roles={ANA:'TECNICO',JULIO:'CARGADOR',PEON:'PEON'};
  const error=(httpStatus,code)=>Object.assign(new Error(code),{httpStatus,code});
  const helpers={
    verifyFirebaseIdToken:async token=>token,
    serviceAccount:()=>({}),serviceAccessToken:async()=> 'service',
    validHash:x=>!!x,httpError:error,
    readKey:async key=>{
      if(key==='lasala-users-v1')return roles;
      if(key==='lasala-roles-v1')return roles;
      const raw=db.get(key);return raw==null?{}:JSON.parse(raw);
    }
  };
  const originalLoad=Module._load;
  let handler;
  try{
    Module._load=function(name,parent,...rest){
      if(parent?.filename.endsWith('planificaciones-write-handler.js')){
        if(name==='../api/admin-users')return {_adminCatalogHelpers:helpers};
        if(name==='./firebase-prd')return {getFirebaseConfig:()=>({databaseUrl:'https://isolated.invalid'})};
      }
      return originalLoad.call(this,name,parent,...rest);
    };
    handler=require('../lib/planificaciones-write-handler');
  }finally{Module._load=originalLoad;}
  const originalFetch=global.fetch;
  const etag=k=>db.has(k)?'"v'+versions.get(k)+'"':'null_etag';
  global.fetch=async(url,options={})=>{
    const key=decodeURIComponent(new URL(url).pathname.slice(1).replace(/\.json$/,''));
    if(options.method==='PUT'){
      if(options.headers['if-match']!==etag(key))return new Response('',{status:412});
      db.set(key,JSON.parse(options.body));versions.set(key,(versions.get(key)||0)+1);
      return new Response('null',{status:200});
    }
    return new Response(JSON.stringify(db.get(key)??null),{status:200,headers:{ETag:etag(key)}});
  };
  async function send(key,value,actor='ANA',tag=etag(key)){
    const req={method:'POST',headers:{authorization:'Bearer '+actor},body:{key,etag:tag,value:JSON.stringify(value)}};
    const res={status(n){this.code=n;return this;},setHeader(){},json(v){this.body=v;return this;}};
    await handler(req,res);return res;
  }
  try{
    const data=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(600000,65)]).toString('base64');
    const id='123e4567-e89b-42d3-a456-426614174000',tipo='carga',dia='42';
    const count=Math.ceil(data.length/chunks.CHUNK);
    const m={id,count,chars:data.length,sha256:crypto.createHash('sha256').update(data).digest('hex')};
    const entry='lasala-control-pdf-v1-carga-42';
    const meta={nombre:'carga.pdf',subidoPor:'JULIO',subidoEn:'21/12/2026',pdfChunks:m};
    assert.equal((await send(entry,meta,'JULIO')).code,400);
    for(let i=0;i<count;i++){
      const key=chunks.key(tipo,dia,id,i),value={data:data.slice(i*chunks.CHUNK,(i+1)*chunks.CHUNK)};
      assert.equal((await send(key,value,'PEON')).code,403);
      assert.equal((await send(key,value,'JULIO')).code,200);
      assert.equal((await send(key,{data:'AAAA'},'JULIO')).code,400);
      assert.equal((await send(key,value,'JULIO','null_etag')).code,412);
    }
    assert.equal((await send(entry,{...meta,pdfChunks:{...m,sha256:'0'.repeat(64)}},'JULIO')).code,400);
    assert.equal((await send(entry,meta,'JULIO')).code,200);
    const forbidden=chunks.key('tunel',dia,id,0);
    assert.equal((await send(forbidden,{data:data.slice(0,chunks.CHUNK)},'JULIO')).code,403);
    const legacy={nombre:'pequeno.pdf',pdfB64:'data:application/pdf;base64,JVBERi0xLjc=',subidoPor:'ANA',subidoEn:'hoy'};
    assert.equal((await send('lasala-control-pdf-v1-tunel-43',legacy)).code,200);
  }finally{global.fetch=originalFetch;}
});
