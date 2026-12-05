/* Dedicated Supabase REST adapter. Auth uses a separate cloud password.
   Access and refresh tokens are memory-only here. Device-secure persistence is
   deliberately left to platform integration. Never pass master passwords here. */
(function(root){
'use strict';
function createTransport(config,request){
  if(!config||!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(config.url)||typeof config.key!=='string'||!config.key.startsWith('sb_publishable_'))throw Error('Dedicated project configuration required');
  if(typeof request!=='function')throw Error('Missing HTTPS transport');
  let session=null;
  async function call(path,method,body,auth=true){
    if(auth&&(!session||session.expiresAt<=Date.now()+5000))throw Error('Cloud sign-in required');
    const headers={'apikey':config.key,'Content-Type':'application/json','Accept':'application/json'};
    if(auth)headers.Authorization='Bearer '+session.token;
    if(method==='POST'||method==='PATCH')headers.Prefer='return=representation';
    const r=await request(config.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',credentials:'omit'});
    if(r.status===409)return {conflict:true};
    if(!r.ok)throw Error('Cloud request failed ('+r.status+')');
    return await r.json();
  }
  async function signIn(email,cloudPassword){
    session=null;
    const s=await call('/auth/v1/token?grant_type=password','POST',{email,password:cloudPassword},false);
    if(!s.user||!/^[-a-f0-9]{36}$/i.test(s.user.id)||typeof s.access_token!=='string'||!Number.isFinite(s.expires_in))throw Error('Invalid session');
    session={userId:s.user.id,token:s.access_token,expiresAt:Date.now()+s.expires_in*1000};
    return {userId:session.userId};
  }
  async function signUp(email,cloudPassword){
    session=null;
    await call('/auth/v1/signup','POST',{email,password:cloudPassword},false);
    return true;
  }
  function signOut(){session=null;}
  const table='/rest/v1/passvault_vaults';
  function filter(){if(!session)throw Error('Cloud sign-in required');return '?user_id=eq.'+encodeURIComponent(session.userId);}
  function verify(row,core){
    if(!row||row.user_id!==session.userId||!Number.isSafeInteger(row.revision)||row.revision<1||!core.validEnvelope(row.envelope))throw Error('Invalid cloud response');
    return {revision:row.revision,envelope:row.envelope};
  }
  async function read(core){
    const rows=await call(table+filter()+'&select=user_id,revision,envelope','GET');
    if(!Array.isArray(rows)||rows.length>1)throw Error('Unexpected cloud response');
    return rows.length?verify(rows[0],core):null;
  }
  async function push(core,envelope,expectedRevision){
    if(!core.validEnvelope(envelope)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision>=Number.MAX_SAFE_INTEGER)throw Error('Invalid encrypted write');
    if(!session)throw Error('Cloud sign-in required');
    const body={revision:expectedRevision+1,envelope};
    const response=expectedRevision===0
      ?await call(table,'POST',{...body,user_id:session.userId})
      :await call(table+filter()+'&revision=eq.'+expectedRevision,'PATCH',body);
    if(response&&response.conflict)return {conflict:true};
    if(!Array.isArray(response)||response.length===0)return {conflict:true};
    if(response.length!==1)throw Error('Unexpected cloud response');
    const row=verify(response[0],core);
    if(row.revision!==expectedRevision+1||core.canonical(row.envelope)!==core.canonical(envelope))throw Error('Cloud write verification failed');
    return row;
  }
  return Object.freeze({signIn,signUp,signOut,read,push});
}
const api={createTransport};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PassVaultSyncTransport=Object.freeze(api);
})(typeof globalThis==='object'?globalThis:this);
