'use strict';
(function(){
  const el=id=>document.getElementById(id);
  const SESSION='lasala-firebase-auth-v1',API_KEY='AIzaSyDdDdMg6M1jVIssvGYKsdRA-mRug31Yt_g';
  let data=null;
  function madridDay(d){
    const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
    const v=k=>p.find(x=>x.type===k).value;return v('year')+'-'+v('month')+'-'+v('day');
  }
  async function token(){
    let s;try{s=JSON.parse(localStorage.getItem(SESSION)||'null');}catch(_){}
    if(!s?.refreshToken) throw new Error('Inicia sesión como ADMIN en ViguerAPP.');
    const r=await fetch('https://securetoken.googleapis.com/v1/token?key='+encodeURIComponent(API_KEY),{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'refresh_token',refresh_token:s.refreshToken})});
    if(!r.ok) throw new Error('Vuelve a iniciar sesión.');
    const j=await r.json();if(!j.id_token||!j.refresh_token)throw new Error('Sesión no válida.');
    localStorage.setItem(SESSION,JSON.stringify({user:s.user,refreshToken:j.refresh_token}));return j.id_token;
  }
  async function request(jwt,options={}){
    const r=await fetch('/api/usage-history'+(options.query||''),{
      method:options.body?'POST':'GET',headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},
      ...(options.body?{body:JSON.stringify(options.body)}:{}),cache:'no-store'});
    if(r.status===401||r.status===403)throw new Error('Se requiere una cuenta ADMIN activa.');
    if(!r.ok)throw new Error('Consulta no disponible ('+r.status+').');
    return r.json();
  }
  function tr(target,values){
    const row=document.createElement('tr');
    for(const v of values){const td=document.createElement('td');td.textContent=String(v??'');row.append(td);}
    el(target).append(row);
  }
  const visible=user=>!el('exclude').checked||!/^DOYO/i.test(user);
  function render(){
    if(!data)return;
    el('rows').replaceChildren();el('events').replaceChildren();
    const users=data.users.filter(x=>visible(x.user));
    for(const u of users){
      const breakdown=Object.entries(u.byCategory||{}).filter(([,n])=>n>0).map(([k,n])=>k+' '+n).join(' · ');
      tr('rows',[u.user,u.actions,u.logins,u.days,breakdown||'—']);
    }
    el('summary').textContent=users.length+' usuarios · '+users.filter(x=>x.actions>0).length+' con acciones · '+users.reduce((s,x)=>s+x.actions,0)+' acciones';
    const events=data.events.filter(x=>visible(x.user));
    for(const e of events)tr('events',[new Date(e.at).toLocaleString('es-ES',{timeZone:'Europe/Madrid'}),e.user,e.action]);
    el('event-note').textContent='Hasta 200 movimientos recientes, antes del filtro DOYO.';
  }
  async function load(){
    el('message').textContent='Consultando…';
    try{
      const jwt=await token();
      const from=el('from').value,to=el('to').value;
      const a=Date.parse(from+'T00:00:00Z'),z=Date.parse(to+'T00:00:00Z');
      if(!Number.isFinite(a)||!Number.isFinite(z)||z<a||z-a>365*86400000)
        throw new Error('Selecciona un periodo de hasta 366 días.');
      const users=new Map(),events=[];let eventCount=0;
      for(let d=a;d<=z;d+=31*86400000){
        const q=new URLSearchParams({from:new Date(d).toISOString().slice(0,10),
          to:new Date(Math.min(z,d+30*86400000)).toISOString().slice(0,10),source:el('source').value});
        const part=await request(jwt,{query:'?'+q});
        for(const u of part.users){
          const prev=users.get(u.user)||{...u,actions:0,logins:0,days:0,byCategory:{}};
          prev.actions+=u.actions;prev.logins+=u.logins;prev.days+=u.days;
          if(!prev.byCategory)prev.byCategory={};
          for(const [k,v] of Object.entries(u.byCategory||{}))
            prev.byCategory[k]=(prev.byCategory[k]||0)+v;
          users.set(u.user,prev);
        }
        events.push(...part.events);eventCount+=part.eventCount;
      }
      data={users:[...users.values()].sort((a,b)=>b.actions-a.actions||a.user.localeCompare(b.user)),
        events:events.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).slice(0,200),eventCount};render();
      el('message').textContent='Consulta completada.';
    }catch(e){data=null;el('rows').replaceChildren();el('events').replaceChildren();el('summary').textContent='';el('message').textContent=e.message;}
  }
  el('filters').addEventListener('submit',e=>{e.preventDefault();void load();});
  el('exclude').addEventListener('change',render);
  async function migrate(source,button){
    const b=el(button);b.disabled=true;
    try{
      const jwt=await token();let cursor=null,processed=0,added=0;
      do{
        const r=await request(jwt,{body:{operation:'migrate',cursor,source}});
        processed+=r.processed;added+=r.added;cursor=r.next;
        el('message').textContent='Importados '+added+' nuevos · '+processed+' revisados.';
      }while(cursor);
      await load();el('message').textContent='Importación terminada. '+added+' nuevos, '+processed+' revisados.';
    }catch(e){el('message').textContent=e.message+' Se puede reintentar la importación.';}
    finally{b.disabled=false;}
  }
  el('migrate').addEventListener('click',()=>void migrate('test','migrate'));
  el('migrate-original').addEventListener('click',()=>void migrate('original','migrate-original'));
  el('source').addEventListener('change',()=>void load());
  const now=new Date();el('to').value=madridDay(now);
  const start=new Date(el('to').value+'T12:00:00Z');start.setUTCDate(start.getUTCDate()-13);
  el('from').value=start.toISOString().slice(0,10);void load();
})();
