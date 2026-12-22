'use strict';
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {initializeTestEnvironment, assertFails, assertSucceeds} =
  require('@firebase/rules-unit-testing');

test('PRD aislada: identidad activa, revocación y nodos cerrados', async () => {
  if (!['127.0.0.1:9000', 'localhost:9000'].includes(process.env.FIREBASE_DATABASE_EMULATOR_HOST))
    throw new Error('Solo se permite el emulador local');
  const env = await initializeTestEnvironment({
    projectId: 'demo-viguerapp-prd',
    database: {host: '127.0.0.1', port: 9000,
      rules: fs.readFileSync(path.join(__dirname, 'reglas_prd_aislada.borrador.json'), 'utf8')}
  });
  try {
    await env.withSecurityRulesDisabled(async context => {
      await context.database().ref().set({
        'lasala-users-v1': {A: 'a'.repeat(64), P: 'b'.repeat(64), D: 'disabled:' + 'c'.repeat(64)},
        'lasala-roles-v1': {A: 'ADMIN', P: 'PEON', D: 'ADMIN'},
        'lasala-tareas-v1': {t1: {estado: 'pendiente'}},
        'lasala-riego-v2-index': '["28"]',
        'lasala-riego-v2-28': '{"123":{"1":"Agua"}}',
        'lasala-fito-v2-28': '{}',
        'lasala-especificos-v1': '{}',
        'lasala-especificos-partida-v2-b00': '{}',
        'lasala-clima-v1': '{}',
        'lasala-mantenimiento-v1': '[]',
        'lasala-trabajos-v1': '[]',
        'lasala-control-items-v2-carga-q12': {c1: {tipo:'carga'}},
        'lasala-control-items-v2-tunel-q12': {t1: {tipo:'tunel'}},
        'lasala-qc-mediciones-v1': {q1: true}
      });
    });
    const ref = (user, role, environment, node) =>
      env.authenticatedContext(user, {appUser: user, role, viguerappEnv: environment})
        .database().ref(node);
    await assertFails(env.unauthenticatedContext().database().ref('lasala-tareas-v1').once('value'));
    await assertSucceeds(ref('A', 'ADMIN', 'prd', 'lasala-tareas-v1').once('value'));
    await assertSucceeds(ref('P', 'PEON', 'prd', 'lasala-tareas-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'test', 'lasala-tareas-v1').once('value'));
    await assertFails(ref('P', 'ADMIN', 'prd', 'lasala-tareas-v1').once('value'));
    await assertFails(ref('D', 'ADMIN', 'prd', 'lasala-tareas-v1').once('value'));
    await assertFails(ref('P', 'PEON', 'prd', 'lasala-qc-mediciones-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-users-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-tareas-v1').set({}));
    await assertSucceeds(ref('P', 'PEON', 'prd', 'lasala-riego-v2-28').once('value'));
    await assertSucceeds(ref('A', 'ADMIN', 'prd', 'lasala-riego-v2-index').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-riego-v2-inventado').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-riego-v2-28').set('alterado'));
    await assertFails(ref('A', 'ADMIN', 'test', 'lasala-riego-v2-28').once('value'));
    await assertSucceeds(ref('P', 'PEON', 'prd', 'lasala-fito-v2-28').once('value'));
    await assertSucceeds(ref('A', 'ADMIN', 'prd', 'lasala-especificos-v1').once('value'));
    await assertFails(ref('P', 'PEON', 'prd', 'lasala-especificos-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-fito-v2-28').set('alterado'));
    await assertSucceeds(ref('P', 'PEON', 'prd', 'lasala-especificos-partida-v2-b00').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-especificos-partida-v2-b00').set('alterado'));
    await assertSucceeds(ref('P', 'PEON', 'prd', 'lasala-mantenimiento-v1').once('value'));
    await assertFails(ref('P', 'PEON', 'prd', 'lasala-mantenimiento-v1').set('alterado'));
    await assertFails(ref('P', 'PEON', 'prd', 'lasala-clima-v1').once('value'));
    await assertSucceeds(ref('A', 'ADMIN', 'prd', 'lasala-trabajos-v1').once('value'));
    await assertFails(ref('P', 'PEON', 'prd', 'lasala-trabajos-v1').once('value'));
    await env.withSecurityRulesDisabled(async context => {
      await context.database().ref('lasala-users-v1/C').set('c'.repeat(64));
      await context.database().ref('lasala-roles-v1/C').set('CARGADOR');
    });
    await assertSucceeds(ref('C', 'CARGADOR', 'prd', 'lasala-control-items-v2-carga-q12').once('value'));
    await assertFails(ref('C', 'CARGADOR', 'prd', 'lasala-control-items-v2-tunel-q12').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-control-items-v2-carga-q12').set({}));
    await assertSucceeds(ref('P', 'PEON', 'prd', 'lasala-presencia-v1').once('value'));
    await assertSucceeds(ref('A', 'ADMIN', 'prd', 'lasala-partidas-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-partidas-v1').set('alterado'));
    await assertSucceeds(ref('C', 'CARGADOR', 'prd', 'lasala-control-pdf-v1-carga-123').once('value'));
    await assertFails(ref('C', 'CARGADOR', 'prd', 'lasala-control-pdf-v1-tunel-123').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-riego-sync-v1/28').set({}));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-avisos-usuario-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'lasala-push-subs-v1').once('value'));
    await assertFails(ref('A', 'ADMIN', 'prd', 'desconocido').set(true));
    await env.withSecurityRulesDisabled(async context => {
      await context.database().ref('lasala-users-v1/P').set('disabled:' + 'b'.repeat(64));
    });
    await assertFails(ref('P', 'PEON', 'prd', 'lasala-tareas-v1').once('value'));
  } finally {
    await env.cleanup();
  }
});
