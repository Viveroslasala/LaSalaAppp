'use strict';
const crypto=require('node:crypto');
const ZONE='Europe/Madrid';
function dayAt(value) {
  const d=new Date(value);
  if(!Number.isFinite(d.getTime())) throw new Error('INVALID_DATE');
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
  const p=k=>parts.find(x=>x.type===k).value;
  return p('year')+'-'+p('month')+'-'+p('day');
}
function daysBetween(from,to,max=31) {
  const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&
    Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
  if(!valid(from)||!valid(to)) throw new Error('INVALID_RANGE');
  const a=Date.parse(from+'T00:00:00Z'),b=Date.parse(to+'T00:00:00Z');
  const n=(b-a)/86400000+1;
  if(n<1||n>max) throw new Error('INVALID_RANGE');
  return Array.from({length:n},(_,i)=>new Date(a+i*86400000).toISOString().slice(0,10));
}
function userKey(user){return crypto.createHash('sha256').update(user).digest('hex');}
function eventId(id){return typeof id==='string'&&/^[a-zA-Z0-9_-]{16,80}$/.test(id);}
function category(action) {
  if(/^inicio de sesi[oó]n$/i.test(action)) return 'acceso';
  if(/mantenimiento/i.test(action)) return 'mantenimiento';
  if(/riego/i.test(action)) return 'riego';
  if(/calidad|\bqc\b|partida/i.test(action)) return 'calidad';
  if(/tarea/i.test(action)) return 'tareas';
  return 'otros';
}
function addEvent(bucket,event) {
  const b=bucket||{};
  if(b.events&&Object.prototype.hasOwnProperty.call(b.events,event.id)) return {bucket:b,duplicate:true};
  const counts={...(b.counts||{})};
  counts[event.category]=(counts[event.category]||0)+1;
  return {duplicate:false,bucket:{user:event.user,counts,events:{...(b.events||{}),[event.id]:event}}};
}
function legacyEvent(row,occurrence=0) {
  if(!row||typeof row.usuario!=='string'||!row.usuario.trim()||typeof row.accion!=='string') return null;
  const f=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(row.fecha||'');
  const h=/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(row.hora||'');
  let at;
  if(row.at&&Number.isFinite(Date.parse(row.at))) at=new Date(row.at).toISOString();
  else {
    if(!f||!h) return null;
    const pad=n=>String(n).padStart(2,'0');
    const day=f[3]+'-'+pad(f[2])+'-'+pad(f[1]);
    const local=day+'T'+pad(h[1])+':'+h[2]+':'+(h[3]||'00');
    const base=Date.parse(local+'Z');
    if(!Number.isFinite(base)) return null;
    // Busca el instante que corresponde a la hora local peninsular.
    const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
    for(const offset of [2,1]) {
      const d=new Date(base-offset*3600000);
      if(fmt.format(d).replace(' ','T')===local){at=d.toISOString();break;}
    }
    if(!at) return null;
  }
  const user=row.usuario.trim().toUpperCase().slice(0,80),action=row.accion.slice(0,500);
  const fingerprint=JSON.stringify([row.fecha,row.hora,row.usuario,row.rol,row.accion,occurrence]);
  const id=eventId(row.id)?row.id:'legacy_'+crypto.createHash('sha256').update(fingerprint).digest('hex');
  return {id,user,role:String(row.rol||'').slice(0,60),action,category:category(action),at,source:'test-legacy'};
}
module.exports={dayAt,daysBetween,userKey,eventId,category,addEvent,legacyEvent};
