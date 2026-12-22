'use strict';
const {verifyFirebaseIdToken, serviceAccount, serviceAccessToken, readKey, validHash, httpError} =
  require('../api/admin-users')._adminCatalogHelpers;
const DB = 'https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const INVS = new Set('0A 0B 1A 1B 2A 2B 3A 3B 4A 4B 7A 7B 28 29 30 8 5 10A 10B 11A 11B 12 15 16 17 18 19 20 21 22 31 32 33 34 35 36 37 40 41 42 43 44 45 51 52 53 54 55 56'.split(' '));
const INDEX = 'lasala-riego-v2-index';
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const same = (a,b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
function decode(raw, fallback) {
  if (raw == null) return fallback;
  if (typeof raw === 'string') {
    try { return JSON.parse(raw); } catch (_) { throw httpError(400,'INVALID_DATA'); }
  }
  return raw;
}
function validateChange(key, rawBefore, rawAfter, actor, role) {
  if (typeof rawAfter !== 'string' || rawAfter.length > 2000000) throw httpError(400,'INVALID_DATA');
  const before = decode(rawBefore, key === INDEX ? [] : {});
  const after = decode(rawAfter, null);
  if (key === INDEX) {
    if (!Array.isArray(before) || !Array.isArray(after) || after.slice(before.length).some(x=>!INVS.has(String(x))) ||
        new Set(after.map(String)).size !== after.length || after.length < before.length ||
        !before.every((x,i)=>String(x)===String(after[i])) || after.length > before.length+1)
      throw httpError(400,'INVALID_INDEX');
    return;
  }
  if (!object(before) || !object(after)) throw httpError(400,'INVALID_DATA');
  const canonicalRole = role === 'TECNICO_TAREAS' ? 'TECNICO' : role;
  for (const day of new Set([...Object.keys(before),...Object.keys(after)])) {
    if (same(before[day],after[day])) continue;
    if (!/^[0-9]{1,4}$/.test(day) || !object(before[day] ?? {}) || !object(after[day] ?? {}))
      throw httpError(400,'INVALID_DAY');
    const old = before[day] || {}, next = after[day] || {};
    for (const street of new Set([...Object.keys(old),...Object.keys(next)])) {
      if (same(old[street],next[street])) continue;
      if (!/^[0-9]{1,3}$/.test(street)) throw httpError(400,'INVALID_STREET');
      const value = next[street], previous = old[street];
      if (value == null) continue;
      if (!object(value) || typeof value.texto !== 'string' || !value.texto.trim() ||
          value.texto.length > 2000) throw httpError(400,'INVALID_CELL');
      const keys = new Set(['texto','marcadoPor','rol','anterior','revisadoPorVigueras','origenPropuesta']);
      if (Object.keys(value).some(k=>!keys.has(k))) throw httpError(400,'INVALID_CELL');
      const markedOnly = actor === 'VIGUERAS' && object(previous) &&
        same({...previous,revisadoPorVigueras:true}, value);
      if (!markedOnly && (value.marcadoPor !== actor || value.rol !== canonicalRole))
        throw httpError(403,'INVALID_AUTHOR');
      if (value.revisadoPorVigueras && actor !== 'VIGUERAS' && !previous?.revisadoPorVigueras)
        throw httpError(403,'INVALID_REVIEW');
    }
  }
}
async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if (req.method !== 'POST') { res.setHeader('Allow','POST'); return res.status(405).json({error:'METHOD_NOT_ALLOWED'}); }
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return res.status(401).json({error:'UNAUTHORIZED'});
  try {
    let b=req.body;
    if (typeof b === 'string') try { b=JSON.parse(b); } catch (_) { throw httpError(400,'INVALID_BODY'); }
    const key=b?.key, inv=typeof key==='string' && key.startsWith('lasala-riego-v2-') ? key.slice(16) : null;
    if (!(key===INDEX || (inv && INVS.has(inv))) || typeof b.etag!=='string' || !b.etag ||
        b.etag.length>256 || typeof b.value!=='string' || b.value.length>2000000)
      throw httpError(400,'INVALID_BODY');
    const actor=await verifyFirebaseIdToken(auth.slice(7).trim());
    const token=await serviceAccessToken(serviceAccount());
    const [users,roles]=await Promise.all([readKey('lasala-users-v1',token),readKey('lasala-roles-v1',token)]);
    if (!validHash(users?.[actor]) || !['ADMIN','TECNICO','TECNICO_TAREAS'].includes(roles?.[actor]))
      throw httpError(403,'FORBIDDEN');
    const url=DB+'/'+encodeURIComponent(key)+'.json';
    const current=await fetch(url,{headers:{Authorization:'Bearer '+token,'X-Firebase-ETag':'true'},
      cache:'no-store',signal:AbortSignal.timeout(10000)});
    if (!current.ok) throw httpError(503,'READ_FAILED');
    const etag=current.headers.get('ETag');
    if (!etag) throw httpError(503,'ETAG_UNAVAILABLE');
    if (etag!==b.etag) return res.status(412).json({error:'CONCURRENT_MODIFICATION'});
    validateChange(key,await current.json(),b.value,actor,roles[actor]);
    const saved=await fetch(url,{method:'PUT',headers:{Authorization:'Bearer '+token,
      'Content-Type':'application/json','if-match':etag},body:JSON.stringify(b.value),signal:AbortSignal.timeout(10000)});
    if (saved.status===412) return res.status(412).json({error:'CONCURRENT_MODIFICATION'});
    if (!saved.ok) throw httpError(503,'WRITE_FAILED');
    return res.status(200).json({ok:true});
  } catch (err) {
    return res.status(err.httpStatus || 503).json({error:err.code || 'SERVICE_UNAVAILABLE'});
  }
}
module.exports=handler;
module.exports.validateChange=validateChange;
