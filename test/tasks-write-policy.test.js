'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateTaskWrite } = require('../lib/tasks-write-policy');

const roles = { ADMIN: 'ADMIN', TECH: 'TECNICO', MANAGER: 'TECNICO_TAREAS', PEON1: 'PEON', REGANTE1: 'REGANTE', REGANTE2: 'REGANTE', REGANTE3: 'REGANTE', PEON2: 'PEON' };
const task = (overrides = {}) => ({
  id: 't-1', titulo: 'Revisar', categoria: 'manual', origenTarea: 'manual',
  asignadoA: 'PEON1', estado: 'pendiente', visto: false, ...overrides
});
const allow = (before, after, actor = 'MANAGER', role = 'TECNICO_TAREAS') =>
  validateTaskWrite({ before, after, actor, role, roles });
const deny = (before, after, actor = 'PEON1', role = 'PEON') =>
  assert.throws(() => validateTaskWrite({ before, after, actor, role, roles }), { httpStatus: 403 });

test('ADMIN/gestor crea una tarea manual con un único responsable elegible', () => {
  assert.equal(allow([], [task()]), true);
});

test('rechaza tareas con varios destinatarios o rol incompatible', () => {
  deny([], [task({ asignados: ['PEON1', 'PEON2'] })], 'MANAGER', 'TECNICO_TAREAS');
  assert.throws(() => allow([], [task({ asignadoA: 'REGANTE1', categoria: 'riego', origenTarea: 'riego' })]));
});

test('solo ADMIN/gestor puede reasignar una tarea pendiente', () => {
  const before = [task()];
  const after = [task({ asignadoA: 'REGANTE1' })];
  assert.equal(allow(before, after), true);
  deny(before, after);
});

test('PEÓN solo puede iniciar y completar su propia tarea', () => {
  const pending = task();
  const started = task({ estado: 'iniciada', horaInicio: '16/11/2026, 10:00', horaInicioTs: 1 });
  const completed = task({ estado: 'completada', horaInicio: '16/11/2026, 10:00', horaInicioTs: 1,
    horaFin: '16/11/2026, 10:10', horaFinTs: 2, completadoISO: '2026-11-16', firmante: 'Gines' });
  assert.equal(allow([pending], [started], 'PEON1', 'PEON'), true);
  assert.equal(allow([started], [completed], 'PEON1', 'PEON'), true);
  deny([pending], [started], 'PEON2', 'PEON');
  deny([pending], [task({ ...started, asignadoA: 'PEON2' })], 'PEON1', 'PEON');
});

test('REGANTE sincroniza un específico vinculado a Partidas sin reasignarlo', () => {
  const before = task({ categoria: 'especifico', origenTarea: 'especificos', asignadoA: 'REGANTE1',
    inv: '28', especificoPartidaRegistroId: 'r-1' });
  const after = { ...before, titulo: 'Tratamiento actualizado' };
  // Cambios de contenido de la ficha vinculada proceden de la sincronización administrativa.
  assert.equal(allow([before], [{ ...before, calles: 'C/1' }], 'REGANTE1', 'REGANTE'), true);
  deny([before], [{ ...after, asignadoA: 'REGANTE2' }], 'REGANTE1', 'REGANTE');
});

test('Regantes pueden crear específicos de cualquier sala sin asignar tareas', () => {
  const created = task({ categoria: 'especifico', origenTarea: 'especificos', asignadoA: 'REGANTE1', inv: '28' });
  assert.throws(() => allow([], [created], 'REGANTE1', 'REGANTE'));
  assert.equal(allow([], [{ ...created, asignadoA: null }], 'REGANTE1', 'REGANTE'), true);
  assert.equal(allow([], [{ ...created, id: 't-2', asignadoA: null, inv: '10A' }], 'REGANTE2', 'REGANTE'), true);
  assert.throws(() => allow([], [{ ...created, id: 't-3', asignadoA: null, inv: 'desconocido' }], 'REGANTE1', 'REGANTE'));
  assert.equal(allow([created], [{ ...created, calles: 'C/1-C/2' }], 'REGANTE1', 'REGANTE'), true);
  assert.throws(() => validateTaskWrite({ before: [created], after: [{ ...created, titulo: 'Cambio ajeno' }],
    actor: 'REGANTE1', role: 'REGANTE', roles }));
});

test('Pistola histórica fusiona objetivos solo si no está enlazada y conserva estado y responsable', () => {
  const base = task({ categoria: 'fumigacion', asignadoA: 'PEON1', fechaISO: '2026-11-17', objetivos: [{ inv: '28', calles: '1' }] });
  const merged = { ...base, objetivos: [{ inv: '28', calles: '1-2' }, { inv: '29', calles: '3' }], horario: '10:00' };
  assert.equal(allow([base], [merged]), true);
  assert.throws(() => allow([base], [{ ...merged, asignadoA: 'PEON2' }]));
  assert.throws(() => allow([base], [{ ...merged, estado: 'iniciada' }]));
  assert.throws(() => allow([{ ...base, origenFito: { serieId: 's1', jornadaId: 'j1' } }],
    [{ ...base, origenFito: { serieId: 's1', jornadaId: 'j1' }, objetivos: merged.objetivos }]));
});

test('Plaguicidas puede reservar y cerrar una conciliación Pistola pendiente de forma acotada', () => {
  const before = task({ id: 'fito-task-1', categoria: 'fumigacion', origenTarea: 'fito',
    origenFito: { serieId: 's1', jornadaId: 'j1' }, asignadoA: 'PEON2', inv: '20', visto: true,
    producto: 'DOMARK', dosis: '0.4cc/L', horario: '', caldoLitros: 100, caldoLabel: '100L CUBA DE RUEDAS',
    objetivos: [{ inv: '20', calles: '1-30' }] });
  const desired = { fechaISO: '2026-11-30', titulo: 'DOMARK 0.4cc/L + CLOSER 0.4cc/L',
    producto: 'DOMARK + CLOSER', dosis: '0.4cc/L + 0.4cc/L', horario: '',
    caldoLitros: 100, caldoLabel: '100L CUBA DE RUEDAS', objetivos: [{ inv: '20', calles: '1-30' }] };
  const op = { id: 'fc_1796054036614_abc123', serieId: 's1', jornadaId: 'j1', tipo: 'edicion',
    deseado: desired, antesFirma: '["firma"]', usuario: 'JULIO', fecha: '2026-11-30T15:43:00.000Z' };
  const reserved = { ...before, conciliacionFito: op };
  assert.equal(allow([before], [reserved]), true);
  const { conciliacionFito, ...base } = reserved;
  assert.equal(allow([reserved], [{ ...base, ...desired, visto: false }]), true);
  assert.throws(() => allow([before], [{ ...before, conciliacionFito: op, asignadoA: 'PEON1' }]));
  assert.throws(() => allow([reserved], [{ ...base, ...desired, titulo: 'Modificado fuera de la reserva', visto: false }]));
});

test('conciliación de anulación Pistola archiva solo la jornada previamente reservada', () => {
  const before = task({ id: 'fito-task-2', categoria: 'fumigacion', origenTarea: 'fito',
    origenFito: { serieId: 's2', jornadaId: 'j2' }, asignadoA: 'PEON2', inv: '20' });
  const op = { id: 'fc_1796054036614_abc123', serieId: 's2', jornadaId: 'j2', tipo: 'anulacion',
    deseado: null, antesFirma: '["firma"]', usuario: 'JULIO', fecha: '2026-11-30T15:43:00.000Z' };
  const reserved = { ...before, conciliacionFito: op };
  assert.equal(allow([before], [reserved]), true);
  const { conciliacionFito, ...base } = reserved;
  assert.equal(allow([reserved], [{ ...base, estado: 'anulada', archivadaEn: '2026-11-30T15:44:00.000Z',
    anuladaPor: 'JULIO', motivoAnulacion: 'Jornada Pistola anulada' }]), true);
  assert.throws(() => allow([reserved], [{ ...base, estado: 'anulada', archivadaEn: '2026-11-30T15:44:00.000Z',
    anuladaPor: 'JULIO', motivoAnulacion: 'Otro motivo' }]));
});

test('la regeneración solo puede retirar tareas pendientes de Riego', () => {
  assert.throws(() => allow([task({ categoria: 'riego', origenTarea: 'riego' })], []), { code: 'TASK_DELETE_FORBIDDEN' });
  assert.throws(() => allow([task()], []));
  assert.throws(() => allow([task({ categoria: 'riego', origenTarea: 'riego', estado: 'iniciada' })], []));
});

test('Un regante nuevo puede registrar específicos en las cinco salas', () => {
  for (const inv of ['0A','12','31','40','51']) {
    const nueva = task({ categoria: 'especifico', asignadoA: null, inv });
    assert.equal(validateTaskWrite({before: [], after: [nueva], actor: 'LPEREZ',
      role: 'REGANTE', roles: {...roles, LPEREZ: 'REGANTE'}}), true);
  }
});
