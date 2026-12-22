'use strict';

// El cliente aporta la descripción. La identidad y la fecha se fijan en el servidor.
const { verifyFirebaseIdToken, serviceAccount, serviceAccessToken, readKey, validHash, httpError } =
  require('../api/admin-users')._adminCatalogHelpers;
const DB = 'https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
const KEY = 'lasala-historial-v1';
const ROLES = new Set(['ADMIN','TECNICO','TECNICO_TAREAS','REGANTE','PEON','CARGADOR']);

function appendHistory(raw, actor, role, action, now) {
  if (typeof action !== 'string' || !action.trim() || action.length > 1000 ||
      /[\u0000-\u001f\u007f]/.test(action)) throw httpError(400, 'INVALID_ACTION');
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch (_) { throw httpError(503, 'INVALID_HISTORY'); }
  }
  if (raw == null) raw = [];
  if (!Array.isArray(raw)) throw httpError(503, 'INVALID_HISTORY');
  const fecha = now.toLocaleDateString('es-ES', {timeZone:'Europe/Madrid'});
  const hora = now.toLocaleTimeString('es-ES', {timeZone:'Europe/Madrid',hour:'2-digit',minute:'2-digit',second:'2-digit'});
  return [...raw, {usuario:actor, rol:role, accion:action.trim(), fecha, hora}].slice(-1000);
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  }
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return res.status(401).json({error:'UNAUTHORIZED'});
  try {
    let input = req.body;
    if (typeof input === 'string') {
      try { input = JSON.parse(input); } catch (_) { throw httpError(400, 'INVALID_BODY'); }
    }
    const actor = await verifyFirebaseIdToken(auth.slice(7).trim());
    const token = await serviceAccessToken(serviceAccount());
    const [users, roles] = await Promise.all([readKey('lasala-users-v1', token), readKey('lasala-roles-v1', token)]);
    if (!validHash(users?.[actor]) || !ROLES.has(roles?.[actor])) throw httpError(403, 'FORBIDDEN');
    const url = DB + '/' + KEY + '.json';
    for (let attempt = 0; attempt < 4; attempt++) {
      const current = await fetch(url, {headers:{Authorization:'Bearer '+token,'X-Firebase-ETag':'true'},
        cache:'no-store', signal:AbortSignal.timeout(10000)});
      if (!current.ok) throw httpError(503, 'READ_FAILED');
      const etag = current.headers.get('ETag');
      if (!etag) throw httpError(503, 'ETAG_UNAVAILABLE');
      const next = appendHistory(await current.json(), actor, roles[actor], input?.accion, new Date());
      const saved = await fetch(url, {method:'PUT', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','if-match':etag},
        body:JSON.stringify(JSON.stringify(next)), signal:AbortSignal.timeout(10000)});
      if (saved.status === 412) continue;
      if (!saved.ok) throw httpError(503, 'WRITE_FAILED');
      return res.status(200).json({ok:true});
    }
    throw httpError(409, 'CONCURRENT_MODIFICATION');
  } catch (err) {
    return res.status(err.httpStatus || 503).json({error:err.code || 'SERVICE_UNAVAILABLE'});
  }
}
module.exports = handler;
module.exports.appendHistory = appendHistory;
