'use strict';
// PRD nunca utiliza una configuración de respaldo de TEST.
function getFirebaseConfig(){
  const projectId=String(process.env.FIREBASE_PROJECT_ID||'').trim();
  const rawUrl=String(process.env.FIREBASE_DATABASE_URL||'').trim();
  if(projectId!=='viguerapp-prd')
    throw new Error('Proyecto Firebase PRD independiente requerido');
  let url;
  try{url=new URL(rawUrl);}catch(_){throw new Error('URL Firebase PRD inválida');}
  const host=url.hostname;
  if(url.origin!=='https://viguerapp-prd-default-rtdb.europe-west1.firebasedatabase.app')
    throw new Error('Destino Firebase PRD incorrecto');
  if(url.protocol!=='https:'||url.port||url.username||url.password||url.search||url.hash||
     url.pathname!=='/'||
     !(host.endsWith('.firebasedatabase.app')||host.endsWith('.firebaseio.com'))||
     !(host.startsWith(projectId+'-')||host.startsWith(projectId+'.')))
    throw new Error('La base Firebase no pertenece al proyecto PRD');
  return {projectId,databaseUrl:url.origin};
}
module.exports={getFirebaseConfig};
