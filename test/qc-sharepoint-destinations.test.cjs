const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../api/qc-fotos-sharepoint.js'), 'utf8');
const start = source.indexOf('async function assessPhotoDestinations(');
const end = source.indexOf('function bodyOf(', start);
assert.ok(start >= 0 && end > start);
const assess = vm.runInNewContext('(' + source.slice(start, end).trim() + ')');
const fail = async () => { const error = new Error('denied'); error.code = 'DENIED'; throw error; };
const ready = async () => ({ estado: 'LECTURA_CONFIRMADA' });
test('new destination remains ready when legacy fails', async () => {
  const result = await assess({ legacy: fail, newLibrary: ready, useNew: true });
  assert.equal(result.ready, true);
  assert.equal(result.carpetaAnterior.codigo, 'DENIED');
});
test('new destination failure blocks readiness even if legacy works', async () => {
  const result = await assess({ legacy: ready, newLibrary: fail, useNew: true });
  assert.equal(result.ready, false);
});
test('legacy remains ready when new destination fails', async () => {
  const result = await assess({ legacy: ready, newLibrary: fail, useNew: false });
  assert.equal(result.ready, true);
});
test('invalid new library schema blocks readiness', async () => {
  const result = await assess({ legacy: ready, newLibrary: async () => ({ estado: 'REVISAR_COLUMNAS_O_BIBLIOTECA' }), useNew: true });
  assert.equal(result.ready, false);
});
