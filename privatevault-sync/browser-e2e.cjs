const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 let row=null;
 const user='12345678-1234-1234-1234-123456789abc',master='Test-master-passphrase-2026!',cloudPass='Test-cloud-passphrase-2026!',email='test@example.invalid';
 const base=process.env.PV_WEB_URL;
 const syncHost='https://bsowbjoufjdsvmwxgyim.supabase.co';
 async function newDevice(){
  const context=await browser.newContext({serviceWorkers:'block'});
  const page=await context.newPage();page.on('dialog',d=>d.accept());page.on('pageerror',e=>console.error('PAGE ERROR',e.message));
  await page.route(syncHost+'/**',async route=>{
   const r=route.request(),u=new URL(r.url()),method=r.method();
   const headers={'access-control-allow-origin':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'*','content-type':'application/json'};
   const send=(status,body)=>route.fulfill({status,headers,body:JSON.stringify(body)});
   if(method==='OPTIONS')return route.fulfill({status:204,headers});
   if(u.pathname==='/auth/v1/token'){
    const data=r.postDataJSON();assert.equal(data.password,cloudPass);assert.equal(data.email,email);
    return send(200,{user:{id:user,email,email_confirmed_at:'2026-12-05T00:00:00Z'},access_token:'mock-token',refresh_token:'mock-refresh',expires_in:3600});
   }
   assert.equal(r.headers().authorization,'Bearer mock-token');
   if(method==='GET')return send(200,row?[row]:[]);
   const data=r.postDataJSON();
   assert.equal(data.envelope.format,'private-vault');assert.equal(data.envelope.version,2);assert.ok(data.envelope.ciphertext);
   assert.ok(!JSON.stringify(data).includes('dummy-password'));assert.ok(!JSON.stringify(data).includes(master));
   if(method==='POST'){if(row)return send(409,{});row={user_id:user,revision:data.revision,envelope:data.envelope};return send(201,[row]);}
   if(method==='PATCH'){if(!row||u.searchParams.get('revision')!=='eq.'+row.revision)return send(200,[]);row={...row,revision:data.revision,envelope:data.envelope};return send(200,[row]);}
   return send(404,{});
  });
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.locator('#unlockButton').waitFor({state:'visible'});
  return {context,page};
 }
 async function visible(p,id){await p.locator(id).waitFor({state:'visible',timeout:20000});}
 async function fill(p,id,value){await p.locator(id).fill(value);}
 async function status(p,re){try{await p.locator('#cloudStatus').filter({hasText:new RegExp(re)}).waitFor({state:'visible',timeout:25000});}catch(e){console.error('Sync test status:',await p.locator('#cloudStatus').textContent(),'merge dialog:',await p.locator('#cloudMergeDialog').isVisible(),'merge message:',await p.locator('#cloudMergeError').textContent());throw e;}}
 const d1=await newDevice(),a=d1.page;
 await fill(a,'#masterPassword',master);await fill(a,'#confirmPassword',master);await a.locator('#unlockButton').click();
 await visible(a,'#bottomNav');await a.getByRole('button',{name:/政务与税务，/}).waitFor({state:'visible'});assert.equal(await a.locator('#entryCategory option[value="供应商"]').textContent(),'政务与税务');await a.locator('.hero-add').click();await fill(a,'#entryName','Test account A');await fill(a,'#entryUsername','fake-account');await fill(a,'#entryPassword','dummy-password-123');await a.evaluate(()=>{document.getElementById('entryCategory').value='供应商';});await a.locator('#entryForm button[type=submit]').click();
 await a.locator('#heroCount').filter({hasText:/^1$/}).waitFor({state:'visible'});
 await a.locator('#bottomNav [data-nav=settings]').click();await a.locator('#cloudConnect').click();
 await fill(a,'#cloudEmail',email);await fill(a,'#cloudPassword',cloudPass);await a.locator('#cloudForm button[type=submit]').click();await status(a,'已同步');assert.equal(row.revision,1);
 const d2=await newDevice(),b=d2.page;await b.locator('#cloudRestoreAtGate').click();
 await fill(b,'#cloudEmail',email);await fill(b,'#cloudPassword',cloudPass);await fill(b,'#cloudMaster',master);await b.locator('#cloudForm button[type=submit]').click();
 await b.locator('#heroCount').filter({hasText:/^1$/}).waitFor({state:'visible'});await b.getByRole('button',{name:/政务与税务，1 个账号/}).waitFor({state:'visible'});
 await b.locator('.hero-add').click();await fill(b,'#entryName','Test account B');await fill(b,'#entryPassword','dummy-password-456');await b.locator('#entryForm button[type=submit]').click();
 await b.locator('#heroCount').filter({hasText:/^2$/}).waitFor({state:'visible'});
 await b.locator('#bottomNav [data-nav=settings]').click();await b.locator('#cloudNow').click();await status(b,'已同步');assert.equal(row.revision,2);
 await a.locator('#cloudNow').click();await status(a,'已同步');
 await a.locator('#bottomNav [data-nav=home]').click();await a.locator('#heroCount').filter({hasText:/^2$/}).waitFor({state:'visible'});
 await a.evaluate(()=>{window.pvActivityBackground();window.pvActivityForeground();});await visible(a,'#bottomNav');assert.equal(await a.locator('#gateScreen').isVisible(),false);
 await a.evaluate(()=>{window.pvActivityBackground();lastActivityAt=Date.now()-31*60000;window.pvActivityForeground();});await visible(a,'#unlockButton');await fill(a,'#masterPassword',master);await a.locator('#unlockButton').click();await a.locator('#bottomNav').waitFor({state:'visible'});await a.locator('#bottomNav [data-nav=settings]').click();await status(a,'已同步');const d3=await newDevice(),c=d3.page,localMaster='Different-local-master-2026!';
 await fill(c,'#masterPassword',localMaster);await fill(c,'#confirmPassword',localMaster);await c.locator('#unlockButton').click();
 await visible(c,'#bottomNav');await c.locator('.hero-add').click();await fill(c,'#entryName','Test local only');await fill(c,'#entryPassword','dummy-password-789');await c.locator('#entryForm button[type=submit]').click();
 await c.locator('#heroCount').filter({hasText:/^1$/}).waitFor({state:'visible'});
 await c.locator('#bottomNav [data-nav=settings]').click();await c.locator('#cloudConnect').click();
 await fill(c,'#cloudEmail',email);await fill(c,'#cloudPassword',cloudPass);await c.locator('#cloudForm button[type=submit]').click();
 await visible(c,'#cloudMerge');await c.locator('#cloudMerge').click();
 await fill(c,'#cloudMergeMaster','wrong-password');await c.locator('#cloudMergeForm button[type=submit]').click();
 await c.locator('#cloudMergeError').filter({hasText:'主密码错误'}).waitFor({state:'visible'});assert.equal(row.revision,2);
 await fill(c,'#cloudMergeMaster',master);await c.locator('#cloudMergeForm button[type=submit]').click();await status(c,'已同步');
 assert.equal(row.revision,3);await c.locator('#bottomNav [data-nav=home]').click();await c.locator('#heroCount').filter({hasText:/^3$/}).waitFor({state:'visible'});
 await c.locator('#lockNow').click();await fill(c,'#masterPassword',master);await c.locator('#unlockButton').click();await visible(c,'#bottomNav');await c.locator('#bottomNav [data-nav=settings]').click();await status(c,'已同步');
 await a.locator('#cloudNow').click();await status(a,'已同步');await a.locator('#bottomNav [data-nav=home]').click();await a.locator('#heroCount').filter({hasText:/^3$/}).waitFor({state:'visible'});
 await a.locator('#recentList .account-main').filter({hasText:'Test account A'}).click();
 await a.locator('#moveEntryCategory').click();await a.locator('#entryCategoryOptions button[data-category="邮箱"]').click();await a.locator('#categorySheetCancel').click();
 await a.locator('#detailFields').filter({hasText:'政务与税务'}).waitFor({state:'visible'});
 await a.locator('#moveEntryCategory').click();await a.locator('#entryCategoryOptions button[data-category="邮箱"]').click();await a.locator('#categorySheetConfirm').click();
 await a.getByRole('button',{name:/邮箱，1 个账号/}).waitFor({state:'visible'});
 const moved=await a.evaluate(()=>{const r=records.find(x=>x.name==='Test account A');return {category:r.category,unchanged:r.password==='dummy-password-123'&&r.username==='fake-account'};});assert.deepEqual(moved,{category:'邮箱',unchanged:true});
 await a.locator('#bottomNav [data-nav=settings]').click();await a.locator('#cloudNow').click();await status(a,'已同步');assert.equal(row.revision,4);
 await c.locator('#cloudNow').click();await status(c,'已同步');await c.locator('#bottomNav [data-nav=home]').click();await c.getByRole('button',{name:/邮箱，1 个账号/}).waitFor({state:'visible'});
 await c.locator('#heroCount').filter({hasText:/^3$/}).waitFor({state:'visible'});
 console.log('Category move, cancel, preservation and remote sync PASS');
 await d1.context.close();await d2.context.close();await d3.context.close();await browser.close();
 console.log('E2E PASS: encrypted sync, session reconnect, independent vault merge, wrong master rejection, merged vault unlock and remote pull (mock transport).');
})().catch(e=>{console.error(e);process.exitCode=1;process.exit(1)});
