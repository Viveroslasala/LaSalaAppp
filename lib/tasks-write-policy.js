'use strict';

const { isDeepStrictEqual } = require('node:util');

function fail(code = 'TASK_WRITE_FORBIDDEN') {
  const error = new Error(code);
  error.code = code;
  error.httpStatus = 403;
  throw error;
}
function indexTasks(list) {
  if (!Array.isArray(list) || list.length > 20000) fail('INVALID_TASKS_DATA');
  const map = new Map();
  for (const task of list) {
    if (!task || typeof task !== 'object' || Array.isArray(task) ||
        typeof task.id !== 'string' || !task.id || task.id.length > 180 || map.has(task.id))
      fail('INVALID_TASK');
    map.set(task.id, task);
  }
  return map;
}
function source(task) {
  if (task.origenFito?.serieId || task.categoria === 'fumigacion') return 'pistola';
  if (task.categoria === 'especifico') return 'especifico';
  if (task.categoria === 'riego' || task.origenTarea === 'riego') return 'riego';
  if (task.categoria === 'manual' || task.origenTarea === 'manual' || !task.categoria) return 'manual';
  return 'otro';
}
function validateAssignment(task, roles) {
  if (Object.hasOwn(task, 'asignados') && Array.isArray(task.asignados) && task.asignados.length > 1)
    fail('MULTIPLE_ASSIGNEES_NOT_ALLOWED');
  if (Object.hasOwn(task, 'operacionesEspecificosManual')) {
    const keys = task.operacionesEspecificosManual;
    if (!Array.isArray(keys) || keys.length > 20 || keys.some(x => typeof x !== 'string' || !x || x.length > 100) ||
        new Set(keys).size !== keys.length) fail('INVALID_TASK_IDEMPOTENCY_KEYS');
  }
  const assignee = task.asignadoA;
  const kind = source(task);
  if ((assignee == null || assignee === '') && ['pendiente','anulada'].includes(task.estado)) return;
  if (typeof assignee !== 'string' || !assignee.trim() || assignee.length > 80)
    fail('INVALID_ASSIGNEE');
  const assigneeRole = roles[assignee];
  const allowed = kind === 'riego' || kind === 'pistola' ? ['PEON']
    : kind === 'especifico' ? ['REGANTE']
      : kind === 'manual' ? ['PEON', 'REGANTE'] : [];
  if (!allowed.includes(assigneeRole)) fail('INVALID_ASSIGNEE_ROLE');
}
function isManager(role) { return ['ADMIN','TECNICO','TECNICO_TAREAS'].includes(role); }
function taskActive(task) { return task && !task.archivadaEn && task.estado !== 'anulada'; }
function validFitoReconciliation(op, task) {
  if (!op || typeof op !== 'object' || Array.isArray(op) ||
      typeof op.id !== 'string' || !/^fc_\d{10,}_[a-z0-9]{6}$/.test(op.id) ||
      op.serieId !== task.origenFito?.serieId || op.jornadaId !== task.origenFito?.jornadaId ||
      !['edicion', 'anulacion'].includes(op.tipo) ||
      typeof op.antesFirma !== 'string' || !op.antesFirma || op.antesFirma.length > 30000 ||
      typeof op.usuario !== 'string' || !op.usuario.trim() || op.usuario.length > 80 ||
      typeof op.fecha !== 'string' || !Number.isFinite(Date.parse(op.fecha))) return false;
  if (op.tipo === 'anulacion') return op.deseado === null;
  const desired = op.deseado;
  const desiredKeys = ['fechaISO', 'titulo', 'producto', 'dosis', 'horario', 'caldoLitros', 'caldoLabel', 'objetivos'];
  return !!desired && typeof desired === 'object' && !Array.isArray(desired) &&
    isDeepStrictEqual(Object.keys(desired).sort(), desiredKeys.sort()) &&
    typeof desired.fechaISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(desired.fechaISO) &&
    typeof desired.titulo === 'string' && typeof desired.producto === 'string' &&
    typeof desired.dosis === 'string' && typeof desired.horario === 'string' &&
    (desired.caldoLitros === null || (Number.isFinite(desired.caldoLitros) && desired.caldoLitros > 0)) &&
    typeof desired.caldoLabel === 'string' && Array.isArray(desired.objetivos) && desired.objetivos.length > 0;
}
function validatePistolaReconciliation(oldTask, nextTask, changed, roles) {
  const linked = !!oldTask.origenFito?.serieId && !!oldTask.origenFito?.jornadaId &&
    isDeepStrictEqual(oldTask.origenFito, nextTask.origenFito);
  if (!linked) return false;

  // Solo se admite reservar una tarea Pistola pendiente vinculada, añadiendo
  // el registro de conciliación generado por el editor de Plaguicidas.
  if (changed.length === 1 && changed[0] === 'conciliacionFito' &&
      !oldTask.conciliacionFito && nextTask.estado === 'pendiente' && taskActive(oldTask) &&
      taskActive(nextTask) && validFitoReconciliation(nextTask.conciliacionFito, oldTask)) {
    validateAssignment(nextTask, roles);
    return true;
  }

  // La liberación solo puede completar la operación previamente reservada:
  // aplicar sus valores en una edición o archivar la jornada en una anulación.
  const op = oldTask.conciliacionFito;
  if (!op || nextTask.conciliacionFito || !validFitoReconciliation(op, oldTask) ||
      oldTask.estado !== 'pendiente' || !taskActive(oldTask) ||
      oldTask.asignadoA !== nextTask.asignadoA || oldTask.inv !== nextTask.inv ||
      !isDeepStrictEqual(oldTask.origenFito, nextTask.origenFito)) return false;

  if (op.tipo === 'edicion') {
    const allowed = new Set(['conciliacionFito', 'fechaISO', 'titulo', 'producto', 'dosis', 'horario', 'caldoLitros', 'caldoLabel', 'objetivos', 'visto']);
    if (nextTask.estado !== 'pendiente' || !taskActive(nextTask) || !onlyKeys(changed, allowed) ||
        op.deseado.fechaISO !== nextTask.fechaISO || op.deseado.titulo !== nextTask.titulo ||
        op.deseado.producto !== nextTask.producto || op.deseado.dosis !== nextTask.dosis ||
        op.deseado.horario !== nextTask.horario || op.deseado.caldoLitros !== (nextTask.caldoLitros ?? null) ||
        op.deseado.caldoLabel !== nextTask.caldoLabel ||
        !isDeepStrictEqual(op.deseado.objetivos, nextTask.objetivos) ||
        (Object.hasOwn(nextTask, 'visto') && nextTask.visto !== false)) return false;
    validateAssignment(nextTask, roles);
    return true;
  }

  const allowed = new Set(['conciliacionFito', 'estado', 'archivadaEn', 'anuladaPor', 'motivoAnulacion']);
  if (!onlyKeys(changed, allowed) || nextTask.estado !== 'anulada' || !nextTask.archivadaEn ||
      nextTask.anuladaPor !== op.usuario || nextTask.motivoAnulacion !== 'Jornada Pistola anulada') return false;
  return true;
}
function keysChanged(before, after) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter(key => !isDeepStrictEqual(before[key], after[key]));
}
function onlyKeys(keys, allowed) { return keys.every(key => allowed.has(key)); }

const REGANTE_BY_INV = Object.freeze({"5":"REGANTE1","8":"REGANTE1","12":"REGANTE2","15":"REGANTE2","16":"REGANTE2","17":"REGANTE2","18":"REGANTE2","19":"REGANTE2","20":"REGANTE2","21":"REGANTE2","22":"REGANTE2","28":"REGANTE1","29":"REGANTE1","30":"REGANTE1","31":"REGANTE3","32":"REGANTE3","33":"REGANTE3","34":"REGANTE3","35":"REGANTE3","36":"REGANTE3","37":"REGANTE3","40":"REGANTE3","41":"REGANTE3","42":"REGANTE3","43":"REGANTE3","44":"REGANTE3","45":"REGANTE3","51":"REGANTE3","52":"REGANTE3","53":"REGANTE3","54":"REGANTE3","55":"REGANTE3","56":"REGANTE3","0A":"REGANTE1","0B":"REGANTE1","1A":"REGANTE1","1B":"REGANTE1","2A":"REGANTE1","2B":"REGANTE1","3A":"REGANTE1","3B":"REGANTE1","4A":"REGANTE1","4B":"REGANTE1","7A":"REGANTE1","7B":"REGANTE1","10A":"REGANTE2","10B":"REGANTE2","11A":"REGANTE2","11B":"REGANTE2"});
function isReganteForTask(task,actor){return task.asignadoA===actor;}

function validateManagerChange(oldTask, nextTask, roles) {
  if (!oldTask) {
    if (nextTask.estado !== 'pendiente' || !['manual', 'riego', 'pistola', 'especifico'].includes(source(nextTask)))
      fail('INVALID_NEW_TASK');
    validateAssignment(nextTask, roles);

    return;
  }
  if (!nextTask) {
    if (source(oldTask) !== 'riego' || oldTask.estado !== 'pendiente' || !taskActive(oldTask))
      fail('TASK_DELETE_FORBIDDEN');
    return;
  }
  const changed = keysChanged(oldTask, nextTask);
  if (!changed.length) return;
  const assignmentKeys = new Set(['asignadoA','visto','asignadoPor','asignadoEn','reasignadoPor','reasignadoEn','asignadoAnterior','asignacionManualRiego']);
  if (oldTask.estado === 'pendiente' && nextTask.estado === 'pendiente' &&
      taskActive(oldTask) && taskActive(nextTask) && onlyKeys(changed, assignmentKeys)) {
    validateAssignment(nextTask, roles);
    return;
  }
  const specificMergeKeys = new Set(['calles', 'horario', 'producto', 'dosis', 'caldoLabel', 'gastoLabel', 'operacionesEspecificosManual']);
  if (source(oldTask) === 'especifico' && source(nextTask) === 'especifico' &&
      ['pendiente', 'iniciada'].includes(oldTask.estado) && nextTask.estado === oldTask.estado &&
      oldTask.asignadoA === nextTask.asignadoA && oldTask.inv === nextTask.inv &&
      taskActive(oldTask) && taskActive(nextTask) && onlyKeys(changed, specificMergeKeys)) {
    validateAssignment(nextTask, roles);
    return;
  }
  if (oldTask.estado !== 'pendiente' || !taskActive(oldTask)) fail('TASK_ALREADY_IN_PROGRESS');
  if (nextTask.estado !== 'pendiente' && nextTask.estado !== 'anulada') fail('INVALID_TASK_TRANSITION');

  // La sincronización histórica de Pistola puede añadir objetivos/calles y
  // completar un horario en una tarea no vinculada. No puede tocar firmas,
  // datos de producto, responsable ni una jornada Pistola enlazada.
  const oldLinked = !!oldTask.origenFito?.serieId;
  if (source(oldTask) === 'pistola') {
    if (validatePistolaReconciliation(oldTask, nextTask, changed, roles)) return;
    if (!oldLinked && oldTask.estado === nextTask.estado &&
        source(nextTask) === 'pistola' &&
        onlyKeys(changed, new Set(['objetivos', 'horario']))) {
      validateAssignment(nextTask, roles);
      return;
    }
    if (changed.some(key => key !== 'visto')) fail('PISTOLA_TASK_PROTECTED');
  }
  validateAssignment(nextTask, roles);
  if (source(nextTask) !== source(oldTask)) fail('TASK_ORIGIN_IMMUTABLE');
}
function validateWorkerChange(oldTask, nextTask, actor, role, roles) {
  if (!oldTask || !nextTask || oldTask.asignadoA !== actor || nextTask.asignadoA !== actor)
    fail('TASK_NOT_ASSIGNED_TO_USER');
  if (!isDeepStrictEqual(oldTask.asignadoA, nextTask.asignadoA) || source(oldTask) !== source(nextTask))
    fail('TASK_ASSIGNMENT_IMMUTABLE');
  const changed = keysChanged(oldTask, nextTask);
  if (!changed.length) return;
  if (changed.length === 1 && changed[0] === 'visto' && oldTask.visto === false && nextTask.visto === true)
    return;

  const startKeys = new Set(['estado', 'horaInicio', 'horaInicioTs']);
  if (oldTask.estado === 'pendiente' && nextTask.estado === 'iniciada' && onlyKeys(changed, startKeys) &&
      changed.includes('estado') &&
      (role === 'PEON' ? ['riego', 'manual', 'pistola'].includes(source(oldTask)) : ['manual', 'especifico'].includes(source(oldTask))))
    return;

  const completeKeys = source(oldTask) === 'pistola'
    ? new Set(['estado', 'horaFin', 'horaFinTs', 'completadoISO', 'caldoSobrante', 'firmaPreparador', 'firmaAplicador', 'firmante'])
    : new Set(['estado', 'horaFin', 'horaFinTs', 'completadoISO', 'firmante']);
  if (oldTask.estado === 'iniciada' && nextTask.estado === 'completada' &&
      onlyKeys(changed, completeKeys) && changed.includes('estado') &&
      (source(oldTask) !== 'pistola' || role === 'PEON')) return;

  // Un REGANTE puede completar el auto-merge de específicos de su sala,
  // tanto los genéricos del módulo como los enlazados a Partidas.
  const specificMergeKeys = new Set(['calles', 'horario', 'producto', 'dosis', 'caldoLabel', 'gastoLabel', 'operacionesEspecificosManual']);
  if (role === 'REGANTE' && source(oldTask) === 'especifico' && source(nextTask) === 'especifico' &&
      ['pendiente', 'iniciada'].includes(oldTask.estado) && nextTask.estado === oldTask.estado &&
      taskActive(oldTask) && taskActive(nextTask) && isReganteForTask(oldTask, actor) &&
      isReganteForTask(nextTask, actor) && onlyKeys(changed, specificMergeKeys)) {
    validateAssignment(nextTask, roles);
    return;
  }
  fail('TASK_WRITE_FORBIDDEN');
}

function validateGestionNominal(oldTask,nextTask,actor,role) {
  if (!['ADMIN','TECNICO_TAREAS'].includes(role) || !oldTask || !nextTask ||
      oldTask.estado!=='pendiente' || !taskActive(oldTask)) return false;
  const changed=keysChanged(oldTask,nextTask);
  if (!changed.length) return false;
  if (nextTask.estado==='anulada' && nextTask.anuladaPorGestor===true &&
      nextTask.anuladaPor===actor && typeof nextTask.motivoAnulacion==='string' &&
      nextTask.motivoAnulacion.trim() && typeof nextTask.archivadaEn==='string' &&
      onlyKeys(changed,new Set(['estado','anuladaPorGestor','anuladaPor','motivoAnulacion','archivadaEn']))) return true;
  return nextTask.estado==='pendiente' &&
    ['normal','alta'].includes(nextTask.prioridad) &&
    (nextTask.notaGestor==null || typeof nextTask.notaGestor==='string' && nextTask.notaGestor.length<=1000) &&
    onlyKeys(changed,new Set(['prioridad','notaGestor']));
}

function validateTaskWrite({ before, after, actor, role, roles }) {
  const oldMap = indexTasks(before);
  const newMap = indexTasks(after);
  for (const next of newMap.values()) {
    const old = oldMap.get(next.id);
    if (!old || !isDeepStrictEqual(old, next)) validateAssignment(next, roles);
  }
  if (role === 'TECNICO') {
    for (const [id,next] of newMap) {
      const old=oldMap.get(id);
      if ((!old && next.asignadoA) || (old && (old.asignadoA||null)!==(next.asignadoA||null)))
        fail('TASK_ASSIGNMENT_REQUIRES_TASKS_MANAGER');
    }
  }
  const manager = isManager(role);
  if (!manager && !['PEON', 'REGANTE'].includes(role)) fail();
  for (const [id, oldTask] of oldMap) {
    const nextTask = newMap.get(id) || null;
    if (isDeepStrictEqual(oldTask, nextTask)) continue;
    if (!['ADMIN','TECNICO_TAREAS'].includes(role) && keysChanged(oldTask,nextTask).some(k=>['anuladaPorGestor','notaGestor'].includes(k))) fail('TASKS_MANAGER_REQUIRED');
    if (validateGestionNominal(oldTask,nextTask,actor,role)) continue;
    if (manager) validateManagerChange(oldTask, nextTask, roles);
    else validateWorkerChange(oldTask, nextTask, actor, role, roles);
  }
  for (const [id, nextTask] of newMap) {
    if (oldMap.has(id)) continue;
    if (manager) validateManagerChange(null, nextTask, roles);
    else if (role === 'REGANTE' && source(nextTask) === 'especifico' && nextTask.estado === 'pendiente' &&
        !nextTask.asignadoA && Object.hasOwn(REGANTE_BY_INV, String(nextTask.inv))) validateAssignment(nextTask, roles);
    else fail('TASK_CREATE_FORBIDDEN');
  }
  return true;
}

module.exports = { validateTaskWrite, source, isReganteForTask };
