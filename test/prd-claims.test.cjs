'use strict';
require('./prd-test-env.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {verifyFirebaseIdToken} = require('../api/admin-users')._adminCatalogHelpers;

test('PRD rechaza tokens TEST y configuración ausente', async () => {
  const {privateKey, publicKey} = crypto.generateKeyPairSync('rsa', {modulusLength:2048});
  const jwk = {...publicKey.export({format:'jwk'}), kid:'unit'};
  const previous = process.env.VIGUERAPP_ENV;
  const fetchBefore = global.fetch;
  global.fetch = async () => ({ok:true,json:async()=>({keys:[jwk]})});
  function token(env) {
    const now = Math.floor(Date.now()/1000), user = 'ADMIN';
    const uid = 'lasala-' + crypto.createHash('sha256').update(user).digest('hex').slice(0,40);
    const enc = x => Buffer.from(JSON.stringify(x)).toString('base64url');
    const body = enc({alg:'RS256',kid:'unit'})+'.'+enc({
      iss:'https://securetoken.google.com/viguerapp-prd-test', aud:'viguerapp-prd-test',
      sub:uid, appUser:user, viguerappEnv:env, iat:now, auth_time:now, exp:now+3600
    });
    return body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),privateKey).toString('base64url');
  }
  try {
    process.env.VIGUERAPP_ENV = 'prd';
    assert.equal(await verifyFirebaseIdToken(token('prd')), 'ADMIN');
    await assert.rejects(verifyFirebaseIdToken(token('test')), e => e.httpStatus === 403);
    delete process.env.VIGUERAPP_ENV;
    await assert.rejects(verifyFirebaseIdToken(token('prd')), e => e.httpStatus === 403);
  } finally {
    global.fetch = fetchBefore;
    if (previous === undefined) delete process.env.VIGUERAPP_ENV;
    else process.env.VIGUERAPP_ENV = previous;
  }
});
