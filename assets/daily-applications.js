// Helpers for several independent treatments on one greenhouse/street/day.
// Existing cell fields stay mirrored from the latest entry for compatibility
// with older readers; the collection retains every individual application.
(function installDailyApplicationCells(){
 'use strict';
 const clone=value=>value==null?null:JSON.parse(JSON.stringify(value));
 function entries(raw,collection){
  if(raw&&typeof raw==='object'&&Array.isArray(raw[collection])&&raw[collection].length)
   return raw[collection].map(clone);
  if(raw==null)return [];
  if(typeof raw==='string')return raw.trim()?[{texto:raw}]:[];
  return raw.texto?[clone(raw)]:[];
 }
 function write(raw,collection,list){
  const base=raw&&typeof raw==='object'?clone(raw):{};
  if(!list.length)return null;
  const latest=clone(list[list.length-1]);
  return {...base,...latest,[collection]:list.map(clone)};
 }
 function upsert(raw,collection,item,idField){
  const list=entries(raw,collection);
  const id=item?.[idField];
  const index=id?list.findIndex(x=>x?.[idField]===id):-1;
  if(index<0)list.push(clone(item));else list[index]=clone(item);
  return write(raw,collection,list);
 }
 function remove(raw,collection,predicate){
  const list=entries(raw,collection).filter(item=>!predicate(item));
  return write(raw,collection,list);
 }
 window.DailyApplicationCells=Object.freeze({entries,write,upsert,remove});
})();
