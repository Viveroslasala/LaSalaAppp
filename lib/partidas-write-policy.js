'use strict';
const {reference}=require('./partidas-foto-policy');
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const stable=x=>Array.isArray(x)?x.map(stable):obj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>JSON.stringify(stable(a??null))===JSON.stringify(stable(b??null));
const fail=()=>{throw Object.assign(new Error('FORBIDDEN_CHANGE'),{httpStatus:403,code:'FORBIDDEN_CHANGE'});};
const key=p=>JSON.stringify([p?.num,p?.inv]);
function validate(before,next,role){
  if(!Array.isArray(before)||!Array.isArray(next)||next.length>50000)fail();
  const old=new Map(before.map(p=>[key(p),p])),ids=new Set(),photos=[];
  if(next.length<before.length)fail();
  for(const p of next){
    if(!obj(p)||typeof p.num!=='string'||!/^[A-Za-z0-9/._-]{1,100}$/.test(p.num)||
      typeof p.inv!=='string'||(!/^[A-Z0-9]{1,4}$/.test(p.inv)&&!(p.inv===''&&p.pendienteSalida===true))||ids.has(key(p)))fail();
    ids.add(key(p));const a=old.get(key(p))||{};
    if(same(a,p))continue;
    const changed=[...new Set([...Object.keys(a),...Object.keys(p)])].filter(k=>!same(a[k],p[k]));
    if(role==='CARGADOR'){
      if(old.has(key(p))){
        if(changed.some(k=>k!=='fechaTecnico'))fail();
      }else{
        // La ficha inicial puede no estar en RTDB todavía. Solo se admite
        // su contenido exacto del catálogo de la candidata, más la fecha.
        const {fechaTecnico,...base}=p;
        if(!fechaTecnico||!require('./partidas-base-test.json').some(seed=>same(seed,base)))fail();
      }
    }
    for(const field of changed){
      const v=p[field];
      if(field==='fechaTecnico'&&v!=null&&v!==''){
        if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||
          !Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail();
      }
      if(field==='fotoEntradaB64'||field==='fotoSalida'){
        if(v==null)continue;
        const id=reference(v);if(!id)fail();
        photos.push({id,num:p.num,inv:p.inv,tipo:field==='fotoSalida'?'salida':'entrada'});
      }else if(typeof v==='string'&&/^data:image\//i.test(v)||obj(v)&&JSON.stringify(v).includes('data:image/'))fail();
    }
  }
  if(before.some(p=>!ids.has(key(p))))fail();
  return photos;
}
module.exports={validate};
