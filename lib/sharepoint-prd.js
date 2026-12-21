'use strict';
const OLD_DRIVE='b!ltDlxMPStUSPKosa8hjEBT4XEdc922lLvESLlmS3tQy9OIm9vYUbQaLFfZMlWFvb';
// La biblioteca QC existente pertenece a TEST, aunque su nombre no incluya TEST.
const TEST_QC_DRIVE='b!ltDlxMPStUSPKosa8hjEBT4XEdc922lLvESLlmS3tQxokMa64jH2TYc0jEIElgDX';
const TEST_QC_LIST='bac69068-31e2-4df6-8734-8c42049600d7';
function photoConfig(){
  return {driveId:process.env.GRAPH_QC_DRIVE_ID||'',listId:process.env.GRAPH_QC_LIST_ID||'',
    siteId:process.env.GRAPH_QC_SITE_ID||'',webUrl:process.env.GRAPH_QC_LIBRARY_WEB_URL||''};
}
function validatePhotoConfig(){
  const c=photoConfig();
  const client=String(process.env.GRAPH_QC_CLIENT_ID||'').toLowerCase();
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(client)||client==='30160dc5-85af-4134-b865-86d1ff8fadbd')
    throw new Error('Aplicación Graph PRD independiente requerida');
  let url;
  try{url=new URL(c.webUrl);}catch(_){throw new Error('Destino SharePoint PRD sin configurar');}
  if(!/^[A-Za-z0-9!_-]{10,250}$/.test(c.driveId)||c.driveId===OLD_DRIVE||c.driveId===TEST_QC_DRIVE||
     c.listId.toLowerCase()===TEST_QC_LIST||
     !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c.listId)||
     !c.siteId.startsWith('viveroslasala.sharepoint.com,')||
     url.protocol!=='https:'||url.hostname!=='viveroslasala.sharepoint.com'||
     url.username||url.password||url.search||url.hash||!url.pathname.startsWith('/sites/')||
     /\/ViguerAPP Fotos QC\/?$/i.test(decodeURIComponent(url.pathname))||
     decodeURIComponent(url.pathname).includes('/Documentos compartidos/'))
    throw new Error('Destino SharePoint PRD inválido');
  return c;
}
function isPhotoUrl(value){
  try{
    const c=validatePhotoConfig(),u=new URL(value),base=new URL(c.webUrl);
    const prefix=base.pathname.replace(/\/$/,'')+'/';
    return u.origin===base.origin&&!u.username&&!u.password&&!u.search&&!u.hash&&
      u.pathname.startsWith(prefix);
  }catch(_){return false;}
}
module.exports={photoConfig,validatePhotoConfig,isPhotoUrl};
