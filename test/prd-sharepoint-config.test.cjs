'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validatePhotoConfig,isPhotoUrl}=require('../lib/sharepoint-prd');
test('rechaza destino TEST y limita enlaces a la biblioteca PRD',()=>{
  const keys=['GRAPH_QC_DRIVE_ID','GRAPH_QC_LIST_ID','GRAPH_QC_SITE_ID','GRAPH_QC_LIBRARY_WEB_URL','GRAPH_QC_CLIENT_ID'];
  const old=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  try{
    process.env.GRAPH_QC_CLIENT_ID='11111111-2222-3333-4444-555555555555';
    process.env.GRAPH_QC_DRIVE_ID='b!independent-prd-drive';
    process.env.GRAPH_QC_LIST_ID='11111111-2222-3333-4444-555555555555';
    process.env.GRAPH_QC_SITE_ID='viveroslasala.sharepoint.com,site,web';
    process.env.GRAPH_QC_LIBRARY_WEB_URL='https://viveroslasala.sharepoint.com/sites/Tecnologia/ViguerAPP%20Fotos%20QC%20PRD';
    assert.ok(validatePhotoConfig());
    assert.equal(isPhotoUrl(process.env.GRAPH_QC_LIBRARY_WEB_URL+'/foto.jpg'),true);
    assert.equal(isPhotoUrl('https://viveroslasala.sharepoint.com/sites/Tecnologia/Documentos%20compartidos/foto.jpg'),false);
    process.env.GRAPH_QC_DRIVE_ID='b!ltDlxMPStUSPKosa8hjEBT4XEdc922lLvESLlmS3tQy9OIm9vYUbQaLFfZMlWFvb';
    assert.throws(validatePhotoConfig);
    process.env.GRAPH_QC_DRIVE_ID='b!independent-prd-drive';
    process.env.GRAPH_QC_LIST_ID='bac69068-31e2-4df6-8734-8c42049600d7';
    assert.throws(validatePhotoConfig);
    process.env.GRAPH_QC_LIST_ID='11111111-2222-3333-4444-555555555555';
    process.env.GRAPH_QC_DRIVE_ID='b!ltDlxMPStUSPKosa8hjEBT4XEdc922lLvESLlmS3tQxokMa64jH2TYc0jEIElgDX';
    assert.throws(validatePhotoConfig);
    process.env.GRAPH_QC_DRIVE_ID='b!independent-prd-drive';
    process.env.GRAPH_QC_LIBRARY_WEB_URL='https://viveroslasala.sharepoint.com/sites/Tecnologia/ViguerAPP%20Fotos%20QC';
    assert.throws(validatePhotoConfig);
  }finally{for(const k of keys){if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}}
});
