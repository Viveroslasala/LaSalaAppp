'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const helpers = require('../api/admin-users')._adminCatalogHelpers;

test('PRD separa identidad y datos operativos', async () => {
  const previousEnv = process.env.VIGUERAPP_ENV;
  const previousFetch = global.fetch;
  try {
    process.env.VIGUERAPP_ENV = 'prd';
    const urls = [];
    global.fetch = async url => {
      urls.push(url);
      return { ok: true, json: async () => ({}) };
    };
    await helpers.readKey('lasala-users-v1', 'test-token');
    await helpers.readKey('lasala-roles-v1', 'test-token');
    await helpers.readKey('lasala-tareas-v1', 'test-token');
    assert(!urls[0].includes('/prd/'));
    assert(!urls[1].includes('/prd/'));
    assert(urls[2].includes('/prd/'));
    process.env.VIGUERAPP_ENV = 'test';
    assert.throws(() => helpers.operationalDatabaseUrl());
  } finally {
    if (previousEnv === undefined) delete process.env.VIGUERAPP_ENV;
    else process.env.VIGUERAPP_ENV = previousEnv;
    global.fetch = previousFetch;
  }
});
