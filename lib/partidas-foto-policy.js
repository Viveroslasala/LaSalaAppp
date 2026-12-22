'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REF=/^tst-photo:([0-9a-f-]{36})$/i;
const fail=()=>{throw Object.assign(new Error('INVALID_PHOTO'),{httpStatus:400,code:'INVALID_PHOTO'});};
function reference(value){const m=typeof value==='string'&&REF.exec(value);return m&&UUID.test(m[1])?m[1]:null;}
function image(data){
  if(typeof data!=='string'||data.length>3700000)fail();
  const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if(!m)fail();
  const bytes=Buffer.from(m[2],'base64');
  if(bytes.length<100||bytes.length>2700000||bytes.toString('base64').replace(/=+$/,'')!==m[2].replace(/=+$/,''))fail();
  const ext=m[1]==='image/jpeg'&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255?'jpg':
    m[1]==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))?'png':
    m[1]==='image/webp'&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'webp':null;
  if(!ext)fail();
  return {bytes,mime:m[1],ext};
}
module.exports={UUID,reference,image};
