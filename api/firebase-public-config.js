'use strict';
const {getFirebaseConfig}=require('../lib/firebase-prd');
// Solo se publican los valores públicos necesarios para Firebase Auth y RTDB.
module.exports=function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/javascript; charset=utf-8');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method!=='GET')return res.status(405).send('');
  try{
    if(String(process.env.VIGUERAPP_ENV||'').toLowerCase()!=='prd')throw Error('Entorno incorrecto');
    const {projectId,databaseUrl}=getFirebaseConfig();
    const webApiKey=String(process.env.FIREBASE_WEB_API_KEY||'').trim();
    if(!/^AIza[0-9A-Za-z_-]{35}$/.test(webApiKey))throw Error('Clave pública no configurada');
    return res.status(200).send('window.VIGUERAPP_FIREBASE=Object.freeze('+JSON.stringify({projectId,databaseUrl,webApiKey})+');');
  }catch(_){
    return res.status(503).send('throw new Error("Configuración Firebase PRD no disponible");');
  }
};
