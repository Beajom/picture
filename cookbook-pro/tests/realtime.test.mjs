import test from 'node:test';
import assert from 'node:assert/strict';

class MemoryStorage {
  data=new Map();
  getItem(key){return this.data.get(key)??null}
  setItem(key,value){this.data.set(key,String(value))}
  removeItem(key){this.data.delete(key)}
}
class FakeWebSocket {
  static OPEN=1;
  static instances=[];
  readyState=0;
  sent=[];
  constructor(url){this.url=url;FakeWebSocket.instances.push(this);queueMicrotask(()=>{this.readyState=1;this.onopen?.()})}
  send(value){this.sent.push(JSON.parse(value))}
  close(){this.readyState=3;this.onclose?.()}
  receive(value){this.onmessage?.({data:JSON.stringify(value)})}
}

test('authenticated Realtime joins records, household and membership channels and forwards changes',async()=>{
  globalThis.localStorage=new MemoryStorage();
  globalThis.WebSocket=FakeWebSocket;
  globalThis.fetch=async()=>new Response(JSON.stringify({access_token:'test-access',refresh_token:'test-refresh',expires_in:3600,user:{id:'test-user'}}),{status:200,headers:{'Content-Type':'application/json'}});
  const cloud=await import('../public/cloud.mjs?realtime-test='+Date.now());
  await cloud.signIn('test@example.com','correct-horse-battery');
  let changes=0,state='';
  const stop=cloud.subscribeRealtime(()=>changes++,value=>state=value);
  await new Promise(resolve=>setTimeout(resolve,0));
  const ws=FakeWebSocket.instances.at(-1);
  assert.ok(ws.url.startsWith('wss://xzgdkynnbwwrtwfhhxgy.supabase.co/realtime/v1/websocket?'));
  const joins=ws.sent.filter(x=>x.event==='phx_join');
  assert.deepEqual(joins.map(x=>x.topic).sort(),['realtime:public:cb_households','realtime:public:cb_members','realtime:public:cb_records']);
  assert.ok(joins.every(x=>x.payload.access_token==='test-access'));
  ws.receive({topic:'realtime:public:cb_records',event:'postgres_changes',payload:{data:{type:'INSERT'}}});
  assert.equal(changes,1);
  assert.equal(state,'实时同步已连接');
  stop();
  assert.equal(ws.readyState,3);
});
