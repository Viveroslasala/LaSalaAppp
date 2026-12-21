'use strict';
const crypto=require('node:crypto');
const CHUNK=700000,MAX_CHARS=27962028,MAX_COUNT=40;
const TYPES='tunel|carga|carga_injerto|preinjerto_patron|preinjerto_variedad';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const key=(tipo,dia,id,i)=>'lasala-control-pdf-chunk-v1-'+tipo+'-'+dia+'-'+id+'-'+i;
const validManifest=m=>m&&typeof m==='object'&&!Array.isArray(m)&&
  Object.keys(m).every(k=>['id','count','chars','sha256'].includes(k))&&uuid.test(m.id)&&
  Number.isInteger(m.chars)&&m.chars>0&&m.chars<=MAX_CHARS&&m.chars%4===0&&
  Number.isInteger(m.count)&&m.count===Math.ceil(m.chars/CHUNK)&&m.count<=MAX_COUNT&&
  typeof m.sha256==='string'&&/^[a-f0-9]{64}$/.test(m.sha256);
function classify(k){
  if(typeof k!=='string')return null;
  const m=new RegExp('^lasala-control-pdf-chunk-v1-('+TYPES+')-([0-9]{1,4})-([0-9a-f-]{36})-([0-9]{1,2})$').exec(k);
  if(!m||!uuid.test(m[3])||Number(m[4])>=MAX_COUNT||String(Number(m[4]))!==m[4])return null;
  return {module:'pdf',kind:'pdf-chunk',tipo:m[1],dia:m[2],id:m[3],index:Number(m[4])};
}
function validChunk(data,index){
  return typeof data==='string'&&data.length>0&&data.length<=CHUNK&&data.length%4===0&&
    /^[A-Za-z0-9+/]+={0,2}$/.test(data)&&(index!==0||data.startsWith('JVBERi0'));
}
async function verifyManifest(tipo,dia,m,read){
  if(!validManifest(m))return false;
  const hash=crypto.createHash('sha256');let chars=0;
  for(let start=0;start<m.count;start+=8){
    const indexes=Array.from({length:Math.min(8,m.count-start)},(_,i)=>start+i);
    const chunks=await Promise.all(indexes.map(i=>read(key(tipo,dia,m.id,i))));
    for(let n=0;n<chunks.length;n++){
      const i=indexes[n],data=chunks[n]?.data,expected=Math.min(CHUNK,m.chars-i*CHUNK);
      if(!validChunk(data,i)||data.length!==expected||(i<m.count-1&&data.includes('=')))return false;
      hash.update(data,'ascii');chars+=data.length;
    }
  }
  return chars===m.chars&&hash.digest('hex')===m.sha256;
}
module.exports={CHUNK,MAX_CHARS,MAX_COUNT,key,classify,validManifest,validChunk,verifyManifest};
