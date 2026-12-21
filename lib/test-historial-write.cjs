'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, 'historial-write-handler.js'), 'utf8');

function setup({role='PEON', hash='active', conflicts=0}={}) {
  const calls = [];
  const error = (httpStatus, code) => Object.assign(new Error(code), {httpStatus, code});
  const helpers = {
    verifyFirebaseIdToken: async token => { if (token !== 'valid') throw error(401,'UNAUTHORIZED'); return 'ANA'; },
    serviceAccount: () => ({}), serviceAccessToken: async () => 'service',
    readKey: async key => key.includes('users') ? {ANA:hash} : {ANA:role},
    validHash: value => value === 'active', httpError: error
  };
  const mod = {exports:{}};
  const fetch = async (url, options) => {
    calls.push({url, options});
    if (options.method === 'PUT') return {status:conflicts-- > 0 ? 412 : 200, get ok(){return conflicts < 0;}};
    return {ok:true, headers:{get:()=> 'etag'}, json:async()=>JSON.stringify([{accion:'anterior'}])};
  };
  vm.runInNewContext(source, {module:mod, require: name =>
    name.includes('admin-users') ? {_adminCatalogHelpers:helpers} :
    {getFirebaseConfig:()=>({databaseUrl:'https://prd.invalid'})}, fetch, AbortSignal, Date});
  return {handler:mod.exports, calls};
}
async function request(handler, body, token='valid', method='POST') {
  const res = {code:0, setHeader(){}, status(code){this.code=code;return this;}, json(data){this.data=data;return this;}};
  await handler({method, headers:{authorization:token ? 'Bearer '+token : ''}, body},res);
  return res;
}
test('rechaza acceso sin identidad o con cuenta desactivada', async () => {
  const a=setup(); assert.equal((await request(a.handler,{accion:'x'},'')).code,401);
  assert.equal((await request(a.handler,{accion:'x'},'invalid')).code,401);
  const b=setup({hash:'disabled'}); assert.equal((await request(b.handler,{accion:'x'})).code,403);
  const c=setup({role:'OTHER'}); assert.equal((await request(c.handler,{accion:'x'})).code,403);
});
test('reintenta conflictos y fija la identidad del servidor', async () => {
  const {handler,calls}=setup({conflicts:1});
  assert.equal((await request(handler,{accion:'  Inicio de sesión  ',usuario:'OTRO',rol:'ADMIN'})).code,200);
  const puts=calls.filter(c=>c.options.method==='PUT');
  assert.equal(puts.length,2);
  const entries=JSON.parse(JSON.parse(puts[1].options.body));
  assert.equal(entries.length,2); assert.equal(entries[1].usuario,'ANA');
  assert.equal(entries[1].rol,'PEON'); assert.equal(entries[1].accion,'Inicio de sesión');
});
test('rechaza acciones inválidas y conserva límite', async () => {
  const {handler}=setup();
  assert.equal((await request(handler,{accion:'x\ny'})).code,400);
  assert.equal((await request(handler,{accion:'x'.repeat(1001)})).code,400);
  const entries=handler.appendHistory(Array(1000).fill({}), 'ANA','PEON','x',new Date());
  assert.equal(entries.length,1000);
  assert.throws(()=>handler.appendHistory('{}','ANA','PEON','x',new Date()));
});
