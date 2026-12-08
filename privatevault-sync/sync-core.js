/* PassVault 3 sync core. No network or storage access in this module.
   Never call a cloud write without checking current local revision and remote CAS.
   A base checkpoint must be committed atomically with the local encrypted envelope. */
(function(root){
'use strict';
const fields=['format','version','kdf','iterations','salt','iv','ciphertext','updatedAt'];
function validEnvelope(e){
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==fields.length||!fields.every(k=>Object.prototype.hasOwnProperty.call(e,k)))return false;
  return e.format==='private-vault'&&e.version===2&&e.kdf==='PBKDF2-SHA256'&&e.iterations===600000
    &&typeof e.salt==='string'&&/^[A-Za-z0-9+/]{22}==$/.test(e.salt)
    &&typeof e.iv==='string'&&/^[A-Za-z0-9+/]{16}$/.test(e.iv)
    &&typeof e.ciphertext==='string'&&e.ciphertext.length>=24&&e.ciphertext.length<=2097152&&e.ciphertext.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(e.ciphertext)
    &&typeof e.updatedAt==='string'&&e.updatedAt.length>=20&&e.updatedAt.length<=40;
}
function canonical(e){
  if(!validEnvelope(e))throw Error('Invalid encrypted envelope');
  return JSON.stringify(fields.map(k=>e[k]));
}
function equal(a,b){return a!==null&&b!==null&&canonical(a)===canonical(b);}
function validateRow(row){
  if(row===null)return;
  if(!row||!Number.isSafeInteger(row.revision)||row.revision<1||!validEnvelope(row.envelope))throw Error('Invalid cloud row');
}
function plan(local, remote, base){
  if(local!==null&&!validEnvelope(local))throw Error('Invalid local envelope');
  validateRow(remote);
  if(base!==null){validateRow(base);if(!base)throw Error('Invalid checkpoint');}
  if(base===null){
    if(!remote&&!local)return {action:'empty'};
    if(!remote&&local)return {action:'confirm_initial_upload'};
    if(remote&&!local)return {action:'confirm_initial_download',revision:remote.revision};
    if(equal(local,remote.envelope))return {action:'checkpoint',revision:remote.revision};
    return {action:'initial_conflict'};
  }
  if(!local)return {action:'local_missing'};
  if(!remote)return {action:'remote_missing'};
  if(remote.revision<base.revision)return {action:'rollback_detected'};
  if(remote.revision===base.revision&&!equal(remote.envelope,base.envelope))return {action:'revision_mismatch'};
  const localChanged=!equal(local,base.envelope);
  const remoteChanged=remote.revision!==base.revision||!equal(remote.envelope,base.envelope);
  if(equal(local,remote.envelope))return {action:'checkpoint',revision:remote.revision};
  if(!localChanged&&!remoteChanged)return {action:'noop'};
  if(localChanged&&!remoteChanged)return local.salt===base.envelope.salt?{action:'push',expectedRevision:remote.revision}:{action:'key_change_requires_resolution'};
  if(!localChanged&&remoteChanged)return remote.envelope.salt===base.envelope.salt?{action:'pull',revision:remote.revision}:{action:'key_change_requires_resolution'};
  return {action:'conflict'};
}
function mergeRecords(local,remote,newId){
  if(!Array.isArray(local)||!Array.isArray(remote)||typeof newId!=='function')throw Error('Invalid merge inputs');
  const all=remote.map(item=>({...item}));
  const used=new Map(all.map(item=>[item.id,item]));
  const fields=['name','username','password','website','notes','category','favorite'];
  let added=0,duplicates=0,conflicts=0;
  for(const item of local){
    const existing=used.get(item.id);
    if(existing&&fields.every(k=>existing[k]===item[k])){duplicates++;continue;}
    let copy={...item};
    if(existing){
      let id;
      for(let i=0;i<10;i++){id=newId();if(typeof id==='string'&&id.length>0&&id.length<=100&&!used.has(id)&&!local.some(x=>x.id===id))break;id=null;}
      if(!id)throw Error('Unable to allocate unique record ID');
      copy.id=id;conflicts++;
    }
    all.push(copy);used.set(copy.id,copy);added++;
  }
  if(all.length>10000)throw Error('Combined vault exceeds record limit');
  return {records:all,added,duplicates,conflicts};
}
const api={validEnvelope,canonical,plan,mergeRecords};
if(typeof module==='object'&&module.exports)module.exports=api;
else root.PassVaultSyncCore=Object.freeze(api);
})(typeof globalThis==='object'?globalThis:this);
