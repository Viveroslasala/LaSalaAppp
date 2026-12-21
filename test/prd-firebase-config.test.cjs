'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {getFirebaseConfig}=require('../lib/firebase-prd');
test('rechaza TEST, URL ajena y configuración ausente',()=>{
  const oldId=process.env.FIREBASE_PROJECT_ID,oldUrl=process.env.FIREBASE_DATABASE_URL;
  try{
    process.env.FIREBASE_PROJECT_ID='la-sala-app-test';
    process.env.FIREBASE_DATABASE_URL='https://la-sala-app-test-default-rtdb.europe-west1.firebasedatabase.app';
    assert.throws(getFirebaseConfig);
    process.env.FIREBASE_PROJECT_ID='viguerapp-prd-test';
    assert.throws(getFirebaseConfig);
    delete process.env.FIREBASE_DATABASE_URL;
    assert.throws(getFirebaseConfig);
    process.env.FIREBASE_DATABASE_URL='https://viguerapp-prd-test-default-rtdb.europe-west1.firebasedatabase.app/prd';
    assert.throws(getFirebaseConfig);
  }finally{
    if(oldId===undefined)delete process.env.FIREBASE_PROJECT_ID;else process.env.FIREBASE_PROJECT_ID=oldId;
    if(oldUrl===undefined)delete process.env.FIREBASE_DATABASE_URL;else process.env.FIREBASE_DATABASE_URL=oldUrl;
  }
});
