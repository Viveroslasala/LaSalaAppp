'use strict';
// Recibe credencial OAuth y snapshot por stdin. Nunca los escribe en disco.
const {legacyEvent}=require('../lib/usage-history');
const {_saveEvents}=require('../api/usage-history');
let input='';
process.stdin.setEncoding('utf8');
process.stdin.on('data',chunk=>{input+=chunk;});
process.stdin.on('end',async()=>{
  try{
    const {token,raw,source,apply}=JSON.parse(input);
    if(!['test','original'].includes(source)||!Array.isArray(raw)) throw new Error('INVALID_INPUT');
    const counts=new Map(),events=[];
    for(const row of raw){
      const signature=JSON.stringify([row?.fecha,row?.hora,row?.usuario,row?.rol,row?.accion]);
      const n=counts.get(signature)||0;counts.set(signature,n+1);
      const event=legacyEvent(row,n);
      if(event){if(source==='original')event.source='original-legacy';events.push(event);}
    }
    let added=0;
    if(apply){
      if(!token) throw new Error('TOKEN_REQUIRED');
      added=await _saveEvents(events,token,source==='original'?'lasala-usage-original-v1':'lasala-usage-history-v1');
    }
    console.log(JSON.stringify({source,read:raw.length,valid:events.length,added,applied:!!apply}));
  }catch(e){console.error(e.message);process.exitCode=1;}
});
