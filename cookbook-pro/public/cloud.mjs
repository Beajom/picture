import {updatePayload} from './core.mjs';
export const URL_BASE='https://xzgdkynnbwwrtwfhhxgy.supabase.co';
export const KEY='sb_publishable_QNZ1QJnHcAXglDeQqgT9Yg_LaGLWpaf'; // deliberately public, not service-role
const SESSION='cookbook-pro-session-v2';
let session;try{session=JSON.parse(localStorage.getItem(SESSION)||'null')}catch{}
export const getSession=()=>session;
function setSession(x){session=x;if(x)localStorage.setItem(SESSION,JSON.stringify(x));else localStorage.removeItem(SESSION)}
async function request(path,{method='GET',body,token,headers={}}={}){let h={apikey:KEY,...headers};if(token)h.Authorization='Bearer '+token;if(body!==undefined&&!(body instanceof Blob)){h['Content-Type']='application/json';body=JSON.stringify(body)}let r=await fetch(URL_BASE+path,{method,body,headers:h});let raw=await r.text(),d;try{d=JSON.parse(raw)}catch{d=raw}if(!r.ok)throw Error(d?.msg||d?.message||d?.error_description||d?.error||`HTTP ${r.status}`);return d}
export async function signIn(email,password){let s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});setSession({...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+s.expires_in});return session}
export async function signUp(email,password){let s=await request('/auth/v1/signup',{method:'POST',body:{email,password}});if(s.access_token)setSession({...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+s.expires_in});return s}
let refreshing;export async function token(){if(!session)throw Error('请登录');if(session.expires_at>Date.now()/1000+60)return session.access_token;if(!refreshing)refreshing=(async()=>{let s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}});setSession({...s,expires_at:s.expires_at||Math.floor(Date.now()/1000)+s.expires_in});return s.access_token})().finally(()=>refreshing=null);return refreshing}
export async function signOut(){try{await request('/auth/v1/logout',{method:'POST',token:await token()})}catch{}setSession(null)}
export async function rest(path,opts={}){return request('/rest/v1/'+path,{...opts,token:await token()})}
export async function readAll(){let rows=[];for(let from=0;;from+=500){let d=await rest('cb_records?select=*&order=id',{headers:{Range:`${from}-${from+499}`}});rows.push(...d);if(d.length<500)return rows}}
export async function send(op){let result;if(op.action==='insert'){try{result=await rest('cb_records',{method:'POST',body:{id:op.row.id,owner_id:op.row.owner_id,household_id:op.row.household_id,kind:op.row.kind,title:op.row.title,data:op.row.data,deleted_at:op.row.deleted_at??null},headers:{Prefer:'return=representation'}})}catch(e){let existing=await rest('cb_records?id=eq.'+op.row.id);if(existing[0]&&existing[0].version===1&&existing[0].title===op.row.title&&JSON.stringify(existing[0].data)===JSON.stringify(op.row.data))return existing[0];throw e}}else result=await rest(`cb_records?id=eq.${op.row.id}&version=eq.${op.base}`,{method:'PATCH',body:updatePayload(op),headers:{Prefer:'return=representation'}});if(!result?.length)throw Error('版本冲突或无权限，请导出待同步记录后处理');return result[0]}
export const rpc=(name,body)=>rest('rpc/'+name,{method:'POST',body});
export async function upload(file,user,house){if(!file.type.startsWith('image/')||file.size>10485760)throw Error('仅支持10MB以内图片');let path=(house?'household/'+house:'user/'+user)+'/'+crypto.randomUUID()+'.'+(file.name.split('.').pop()||'jpg').replace(/[^a-z0-9]/gi,'');await request('/storage/v1/object/cookbook-media/'+path,{method:'POST',body:file,token:await token(),headers:{'Content-Type':file.type}});return path}
export async function signed(path){let d=await request('/storage/v1/object/sign/cookbook-media/'+path,{method:'POST',body:{expiresIn:3600},token:await token()});return URL_BASE+'/storage/v1'+d.signedURL}
function open(){return new Promise((res,rej)=>{let r=indexedDB.open('cookbook-pro-cache-v2',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
export async function getCache(k){let d=await open();return new Promise((res,rej)=>{let tx=d.transaction('kv'),r=tx.objectStore('kv').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);tx.oncomplete=()=>d.close()})}
export async function setCache(k,v){let d=await open();return new Promise((res,rej)=>{let tx=d.transaction('kv','readwrite');tx.objectStore('kv').put(v,k);tx.oncomplete=()=>{d.close();res()};tx.onerror=()=>rej(tx.error)})}


// Supabase Realtime: push invalidation for records and household membership.
// The existing periodic sync remains as a recovery path when WebSocket is unavailable.
export function subscribeRealtime(onChange=()=>{},onState=()=>{}){
 let stopped=false,socket=null,retryTimer=null,heartbeatTimer=null,authTimer=null,retryMs=1000,ref=0;
 const topics=['cb_records','cb_households','cb_members'].map(table=>({table,topic:'realtime:public:'+table,joinRef:null}));
 const send=(message)=>{if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message))};
 const connect=async()=>{
  if(stopped)return;
  try{
   const access=await token();
   const host=new URL(URL_BASE).host;
   socket=new WebSocket('wss://'+host+'/realtime/v1/websocket?apikey='+encodeURIComponent(KEY)+'&vsn=1.0.0');
   socket.onopen=()=>{
    if(stopped){socket.close();return}
    retryMs=1000;onState('实时同步已连接');
    for(const item of topics){
     const id=String(++ref);item.joinRef=id;
     send({topic:item.topic,event:'phx_join',payload:{config:{broadcast:{ack:false,self:false},presence:{key:''},postgres_changes:[{event:'*',schema:'public',table:item.table}]},access_token:access},ref:id,join_ref:id});
    }
   };
   socket.onmessage=(event)=>{
    let message;try{message=JSON.parse(event.data)}catch{return}
    if(message.event==='postgres_changes'&&topics.some(x=>x.topic===message.topic)){onChange(message);return}
    if(message.event==='phx_reply'&&message.payload?.status==='error'){onState('实时订阅异常，正在重连')}
   };
   socket.onerror=()=>onState('实时连接中断，定时同步继续工作');
   socket.onclose=()=>{
    clearInterval(heartbeatTimer);clearInterval(authTimer);
    if(stopped)return;
    onState('实时连接断开，正在重连');
    retryTimer=setTimeout(connect,retryMs);retryMs=Math.min(retryMs*2,30000);
   };
   heartbeatTimer=setInterval(()=>send({topic:'phoenix',event:'heartbeat',payload:{},ref:String(++ref)}),25000);
   authTimer=setInterval(async()=>{try{const fresh=await token();for(const item of topics)send({topic:item.topic,event:'access_token',payload:{access_token:fresh},ref:String(++ref),join_ref:item.joinRef})}catch{onState('登录状态需要刷新，请重新连接')}},30000);
  }catch(error){onState('实时连接不可用，定时同步继续工作');retryTimer=setTimeout(connect,retryMs);retryMs=Math.min(retryMs*2,30000)}
 };
 connect();
 return ()=>{
  stopped=true;clearTimeout(retryTimer);clearInterval(heartbeatTimer);clearInterval(authTimer);
  for(const item of topics)send({topic:item.topic,event:'phx_leave',payload:{},ref:String(++ref),join_ref:item.joinRef});
  try{socket?.close(1000,'client stopped')}catch{}
  socket=null;
 };
}
