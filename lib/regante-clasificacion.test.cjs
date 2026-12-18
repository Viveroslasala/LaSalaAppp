const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function fragment(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, 'No se encontró el fragmento');
  return html.slice(a, b);
}
const ctx = vm.createContext({document: {getElementById: () => null}});
vm.runInContext(fragment('function resumenComposicionRiego(', 'function renderRiegosRegante('), ctx);
vm.runInContext("let filtroRiegosRegante='todos'; let currentUserRole='REGANTE';" +
  fragment('function filtrarRiegosRegante(', 'function seleccionarDiaRiegosRegante('), ctx);

test('el agua y el abono se identifican juntos', () => {
  assert.equal(ctx.resumenComposicionRiego([{tipo:'agua'}, {tipo:'abono'}]), 'Agua y abono');
  assert.equal(ctx.resumenComposicionRiego([{tipo:'agua'}]), 'Agua');
  assert.equal(ctx.resumenComposicionRiego([{tipo:'abono'}]), 'Abono');
  assert.equal(ctx.resumenComposicionRiego([]), 'Sin detalle');
});
test('se muestra el origen registrado y no se inventa uno', () => {
  assert.equal(ctx.procedenciaTareaRegante({categoria:'especifico',origenTarea:'especificos'}), 'Específicos');
  assert.equal(ctx.procedenciaTareaRegante({categoria:'riego'}), 'Hoja de riego');
  assert.equal(ctx.procedenciaTareaRegante({origenFito:{serieId:'1'}}), 'Pistola');
  assert.equal(ctx.procedenciaTareaRegante({}), 'Sin origen registrado');
});
test('el filtro acepta exactamente los estados ofrecidos en Riegos', () => {
  for (const estado of ['todos','pendiente','iniciada','completada']) {
    ctx.filtrarRiegosRegante(estado);
    assert.equal(vm.runInContext('filtroRiegosRegante', ctx), estado);
  }
  ctx.filtrarRiegosRegante('ejecutado');
  assert.equal(vm.runInContext('filtroRiegosRegante', ctx), 'todos');
});
test('las vistas siguen utilizando sus circuitos de ejecución existentes', () => {
  assert.match(fragment('function renderRiegosRegante(', 'function abrirFirmaRiegoRegante('), /accionRiegoRegante/);
  assert.match(fragment('function renderIndiceAbonos(', 'let filtroEspecificosRegante='), /guardarCampoIndiceAbonos/);
});
