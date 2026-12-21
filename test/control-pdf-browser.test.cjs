'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const crypto=require('node:crypto'),{TextEncoder}=require('node:util');
test('navegador guarda y reconstruye PDF por partes y detecta corrupci�n',async()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const start=html.indexOf('const CONTROL_PDF_CHUNK=');
  const end=html.indexOf('async function migrarControlPdfLegacyEntradaSiFalta',start);
  assert.ok(start>=0&&end>start);
  const db=new Map();
  const context={
    crypto:crypto.webcrypto,TextEncoder,
    databaseUrlForStorageKey:k=>k,
    appFetch:async()=>({ok:true,headers:{get:()=> 'null_etag'}}),
    guardarNodoPlanificacionPrd:async(k,etag,value)=>{db.set(k,value);return {ok:true};},
    window:{storage:{get:async k=>db.has(k)?{value:db.get(k)}:null}}
  };
  const api=vm.runInNewContext(html.slice(start,end)+';({subirControlPdfPartes,materializarControlPdf})',context);
  const pdf='data:application/pdf;base64,'+Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(1200000,65)]).toString('base64');
  const manifest=await api.subirControlPdfPartes('carga',42,pdf);
  assert.equal(manifest.count,3);
  const result=await api.materializarControlPdf('carga',42,{pdfChunks:manifest});
  assert.equal(result.pdfB64,pdf);
  const first=db.keys().next().value;
  db.set(first,JSON.stringify({data:'AAAA'}));
  await assert.rejects(()=>api.materializarControlPdf('carga',42,{pdfChunks:manifest}));
});
