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
    if(!r.ok){
      let info={};try{info=await r.json();}catch(_){}
      const code=String(info.error_code||info.code||'');
      const known={invalid_credentials:'云账户不存在或密码错误。首次使用请先创建云账户。',email_not_confirmed:'邮箱尚未验证，请先完成邮件确认。',email_address_not_authorized:'免费邮件服务无法向此邮箱发送验证邮件。请使用项目团队邮箱，或由项目管理员在 Supabase 创建账户。',over_email_send_rate_limit:'邮件发送次数达到限制，请稍后重试。',over_request_rate_limit:'请求过于频繁，请稍后重试。',signup_disabled:'当前项目关闭了自助注册，请由管理员创建云账户。',weak_password:'云账户密码强度不足。',user_already_exists:'账户已经存在，请尝试登录。',refresh_token_not_found:'登录会话已失效，请重新登录。',refresh_token_already_used:'登录会话已失效，请重新登录。',session_not_found:'登录会话已失效，请重新登录。'};
      const err=new Error(known[code]|| (r.status===400?'请求未通过验证，请核对邮箱与密码。':r.status===503?'连接服务器失败，请检查网络。':'云端请求失败 ('+r.status+')'));
      err.code=code;err.status=r.status;throw err;
    }
    return await r.json();
  }
  async function signIn(email,cloudPassword){
    session=null;
    const s=await call('/auth/v1/token?grant_type=password','POST',{email,password:cloudPassword},false);
    if(!s.user||!/^[-a-f0-9]{36}$/i.test(s.user.id)||typeof s.access_token!=='string'||!Number.isFinite(s.expires_in))throw Error('Invalid session');
    return installSession(s);
  }
  function installSession(s){
    if(!s.user||!/^[-a-f0-9]{36}$/i.test(s.user.id)||typeof s.access_token!=='string'||!Number.isFinite(s.expires_in))throw Error('云端登录响应无效');
    session={userId:s.user.id,token:s.access_token,refreshToken:typeof s.refresh_token==='string'?s.refresh_token:null,expiresAt:Date.now()+s.expires_in*1000};
    return {userId:session.userId};
  }
  async function resume(saved){
    if(!saved||!/^[-a-f0-9]{36}$/i.test(saved.userId)||typeof saved.token!=='string'||typeof saved.refreshToken!=='string'||!Number.isFinite(saved.expiresAt))throw Error('无效登录会话');
    if(saved.expiresAt>Date.now()+60000){session={...saved};return {userId:session.userId};}
    return refresh(saved.refreshToken,saved.userId);
  }
  async function refresh(token,expectedUser){
    const s=await call('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:token},false);
    const result=installSession(s);
    if(result.userId!==expectedUser){session=null;throw Error('云账户身份不一致');}
    return result;
  }
  async function refreshIfNeeded(){
    if(!session)throw Error('Cloud sign-in required');
    if(session.expiresAt<=Date.now()+60000){
      if(!session.refreshToken)throw Error('Cloud sign-in required');
      await refresh(session.refreshToken,session.userId);
      return true;
    }
    return false;
  }
  function exportSession(){return session&&session.refreshToken?{...session}:null;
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
  return Object.freeze({signIn,signUp,signOut,read,push,resume,refreshIfNeeded,exportSession});
}
const api={createTransport};
if(typeof module==='object'&&module.exports)module.exports=api;else root.PassVaultSyncTransport=Object.freeze(api);
})(typeof globalThis==='object'?globalThis:this);
