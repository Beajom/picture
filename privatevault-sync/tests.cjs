'use strict';
const assert=require('node:assert/strict');
const core=require('./sync-core.js');
const {createTransport}=require('./sync-transport.js');
const A={format:'private-vault',version:2,kdf:'PBKDF2-SHA256',iterations:600000,salt:'AAAAAAAAAAAAAAAAAAAAAA==',iv:'AAAAAAAAAAAAAAAA',ciphertext:'AAAAAAAAAAAAAAAAAAAAAA==',updatedAt:'2026-12-05T00:00:00.000Z'};
const B={...A,iv:'BBBBBBBBBBBBBBBB',ciphertext:'BBBBBBBBBBBBBBBBBBBBBB=='};
const C={...A,iv:'CCCCCCCCCCCCCCCC',ciphertext:'CCCCCCCCCCCCCCCCCCCCCC=='};
const K={...B,salt:'BBBBBBBBBBBBBBBBBBBBBB=='};
const row=(revision,envelope)=>({revision,envelope});
const cases=[
[null,null,null,'empty'],[A,null,null,'confirm_initial_upload'],[null,row(1,A),null,'confirm_initial_download'],
[A,row(1,A),null,'checkpoint'],[A,row(1,B),null,'initial_conflict'],
[A,row(1,A),row(1,A),'checkpoint'],[B,row(1,A),row(1,A),'push'],
[A,row(2,B),row(1,A),'pull'],[B,row(2,C),row(1,A),'conflict'],
[B,row(2,B),row(1,A),'checkpoint'],[B,null,row(1,A),'remote_missing'],
[null,row(1,A),row(1,A),'local_missing'],[A,row(1,A),row(2,B),'rollback_detected'],
[A,row(1,B),row(1,A),'revision_mismatch'],[K,row(1,A),row(1,A),'key_change_requires_resolution'],
[A,row(2,K),row(1,A),'key_change_requires_resolution']
];
for(const [l,r,b,a] of cases)assert.equal(core.plan(l,r,b).action,a);
assert.equal(core.validEnvelope({...A,password:'plain'}),false);
assert.equal(core.validEnvelope({...A,iterations:1}),false);
assert.equal(core.validEnvelope({...A,ciphertext:'plaintext!'}),false);
const source={id:'same',name:'test',username:'u',password:'p1',website:'',notes:'',category:'其他',favorite:false,updated:'old'};
const other={...source,password:'p2'};
const merged=core.mergeRecords([source,{...source,id:'local-only'}],[other,{...source,id:'remote-only'}],()=> 'fresh-id');
assert.equal(merged.records.length,4);
assert.equal(merged.conflicts,1);
assert.equal(merged.records[0].password,'p2');
assert.equal(merged.records[2].password,'p1');
assert.equal(merged.records[2].id,'fresh-id');
assert.equal(core.mergeRecords([source],[{...source,updated:'new'}],()=> 'unused').duplicates,1);
assert.equal(source.id,'same');
const user='12345678-1234-1234-1234-123456789abc';
const requests=[];let next=[];
const request=async(url,options)=>{requests.push({url,options});return {status:200,ok:true,json:async()=>next};};
(async()=>{
const t=createTransport({url:'https://example.supabase.co',key:'sb_publishable_test'},request);
await assert.rejects(()=>t.read(core),/sign-in/);
next={user:{id:user},access_token:'mock-token',refresh_token:'mock-refresh',expires_in:3600};await t.signIn('test@example.invalid','test-cloud-password');
assert.equal(requests.at(-1).options.headers.Authorization,undefined);
next=[{user_id:user,revision:2,envelope:B}];assert.equal((await t.push(core,B,1)).revision,2);
assert.match(requests.at(-1).url,/revision=eq.1/);
assert.deepEqual(Object.keys(JSON.parse(requests.at(-1).options.body)).sort(),['envelope','revision']);
next=[];assert.deepEqual(await t.push(core,C,1),{conflict:true});
next=[{user_id:'other',revision:2,envelope:B}];await assert.rejects(()=>t.read(core),/Invalid cloud response/);
const saved=t.exportSession();assert.equal(saved.refreshToken,'mock-refresh');const other=createTransport({url:'https://example.supabase.co',key:'sb_publishable_test'},request);await other.resume(saved);next=[{user_id:user,revision:2,envelope:B}];assert.equal((await other.read(core)).revision,2);t.signOut();await assert.rejects(()=>t.read(core),/sign-in/);
console.log('PassVault sync tests passed: '+cases.length+' planning cases plus envelope, auth and CAS checks');
})().catch(e=>{console.error(e);process.exitCode=1;});
