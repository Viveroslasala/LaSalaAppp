'use strict';
module.exports=async function(req,res){
  const tipo=req.query?.tipo;
  if(tipo==='config'){
    res.setHeader('Cache-Control','no-store');
    if(req.method!=='GET')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
    const publicKey=process.env.VAPID_TEST_PUBLIC_KEY||'';
    try{
      const privateKey=process.env.VAPID_TEST_PRIVATE_KEY||'';
      const subject=process.env.VAPID_TEST_SUBJECT||'';
      if(!/^[A-Za-z0-9_-]{80,100}$/.test(publicKey))throw Error();
      const ecdh=require('node:crypto').createECDH('prime256v1');
      ecdh.setPrivateKey(Buffer.from(privateKey,'base64url'));
      if(ecdh.getPublicKey().toString('base64url')!==publicKey)throw Error();
      require('web-push').setVapidDetails(subject,publicKey,privateKey);
    }catch(_){return res.status(503).json({error:'PUSH_NOT_CONFIGURED'});}
    return res.status(200).json({publicKey});
  }
  return (tipo==='enviar'?require('../lib/push-send-handler'):require('../lib/push-suscripciones-handler'))(req,res);
};
