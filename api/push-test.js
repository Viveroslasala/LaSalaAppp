'use strict';
module.exports=async function(req,res){
  const tipo=req.query?.tipo;
  if(tipo==='config'){
    res.setHeader('Cache-Control','no-store');
    if(req.method!=='GET')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
    const publicKey=process.env.VAPID_TEST_PUBLIC_KEY||'';
    if(!/^[A-Za-z0-9_-]{80,100}$/.test(publicKey))return res.status(503).json({error:'PUSH_NOT_CONFIGURED'});
    return res.status(200).json({publicKey});
  }
  return (tipo==='enviar'?require('../lib/push-send-handler'):require('../lib/push-suscripciones-handler'))(req,res);
};
