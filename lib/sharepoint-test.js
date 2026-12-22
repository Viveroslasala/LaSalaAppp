'use strict';
const drive='b!ltDlxMPStUSPKosa8hjEBT4XEdc922lLvESLlmS3tQxokMa64jH2TYc0jEIElgDX';
const web='https://viveroslasala.sharepoint.com/sites/Tecnologia/ViguerAPP%20Fotos%20QC';
function validatePhotoConfig(){
 const client=String(process.env.GRAPH_QC_CLIENT_ID||'').toLowerCase();
 if(client!=='30160dc5-85af-4134-b865-86d1ff8fadbd'||process.env.GRAPH_QC_NEW_LIBRARY_ENABLED!=='true')
   throw new Error('Destino SharePoint TEST no configurado');
 return {driveId:drive,webUrl:web};
}
function isPhotoUrl(value){try{const u=new URL(value);return u.origin===new URL(web).origin&&!u.search&&!u.hash&&u.pathname.startsWith(new URL(web).pathname+'/')}catch(_){return false}}
module.exports={validatePhotoConfig,isPhotoUrl};
