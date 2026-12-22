'use strict';
require('./prd-test-env.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const {validRecord}=require('../lib/fotos-legacy-handler');
test('legacy records require the configured drive, item and supported MIME',()=>{
  const hash='a'.repeat(64),record={driveId:'prd-drive',itemId:'123456789',mime:'image/jpeg'};
  assert.ok(validRecord(record,'prd-drive',hash));
  assert.ok(!validRecord(record,'test-drive',hash));
  assert.ok(!validRecord(record,'prd-drive','../users'));
  assert.ok(!validRecord({...record,itemId:'../secret'},'prd-drive',hash));
  assert.ok(!validRecord({...record,mime:'text/html'},'prd-drive',hash));
});
