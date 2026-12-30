(function(){
"use strict";
const db=window.__supplyDB;
const PRIMARY="1abf992f-8b73-4faa-9465-ff0b3569148f";
const syncURL="https://waiyncvhkzdaeitlmxdk.supabase.co/functions/v1/supply-payment-sync";
const $=id=>document.getElementById(id);
const e=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=v=>Number(v).toLocaleString("zh-CN",{style:"currency",currency:"CNY"});
const cents=v=>Math.round(Number(v)*100);
const date=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const shop=()=>{const x=window.__supplyCurrentStore?.();return !x||x==="__legacy__"?PRIMARY:x};
const selectStore=()=>shop();
let rows=[],events=[],plans=[],selected="",scope="",confirmations=new Map(),syncMessage="",request=0,loading=null;
const check=r=>{if(r.error)throw Error(r.error.message);return r.data||[]};
async function all(table,columns,store,sections=false){
 let a=[];for(let offset=0;;offset+=500){
  let q=db.from(table).select(columns).eq("store_id",store);
  if(sections)q=q.in("section",["purchase_orders","material_purchase_orders"]);
  let batch=check(await q.order(sections?"id":table==="supply_po_payment_plans"?"order_id":"id").range(offset,offset+499));a.push(...batch);if(batch.length<500)return a;
 }
}
function orderTotal(o){
 if(Object.hasOwn(o,"total_cents"))return o.total_cents==null?null:Number(o.total_cents);
 const d=o.data||{},it=d.items;
 if(!Array.isArray(it)||!it.length||it.some(x=>x.quantity==null||x.unit_price==null||!Number.isFinite(+x.quantity)||+x.quantity<=0||!Number.isFinite(+x.unit_price)||+x.unit_price<0))return null;
 if(d.currency&&!["CNY","RMB"].includes(d.currency))return null;
 const n=it.reduce((s,x)=>s+(+x.quantity)*(+x.unit_price),0)+Number(d.shipping_fee||0);
 return Number.isFinite(n)&&n>=0?cents(n):null;
}
function summary(o){
 const total=orderTotal(o),plan=plans.find(p=>p.order_id===o.id),rate=Number(plan?.deposit_rate??((o.data.contract_fields?.deposit_percent!=null&&o.data.contract_fields?.deposit_percent!==""&&Number.isFinite(Number(o.data.contract_fields.deposit_percent))&&Number(o.data.contract_fields.deposit_percent)>=0&&Number(o.data.contract_fields.deposit_percent)<=100)?o.data.contract_fields.deposit_percent:30)),pay=events.filter(p=>p.order_id===o.id);
 const paid=pay.reduce((a,b)=>a+cents(b.amount),0),deposit=total==null?null:Math.round(total*rate/100);
 const paidDeposit=pay.reduce((a,b)=>a+(b.kind==="定金"?cents(b.amount):(b.kind==="冲销"&&pay.find(x=>x.id===b.reversal_of)?.kind==="定金"?cents(b.amount):0)),0);
 return {total,rate,plan,pay,paid,deposit,paidDeposit,tail:total==null?null:total-deposit,remaining:total==null?null:total-paid};
}
const moneyC=v=>v==null?"待核对":fmt(v/100);
function tag(s){if(s.total==null)return "合同金额待核对";if(!s.plan?.verified)return "历史付款待核对";if(s.remaining===0)return "已结清";if(s.paid===0)return "待支付";if(s.paidDeposit>=s.deposit)return "定金已付 · 尾款待付";return "部分付款";}
function paintChips(){
 document.querySelectorAll("[data-supply-pay-order]").forEach(el=>{
  const o=rows.find(x=>x.id===el.dataset.supplyPayOrder);if(!o)return;
  const s=summary(o);el.textContent="已登记 "+moneyC(s.paid)+" / 剩余 "+moneyC(s.remaining)+(s.plan?.verified?"":"（待核对）");
 });
}
let lastRead=0,ownerScope="",lastSync=0,syncFlight=null;
const scopeKey=()=>String(window.__supplyAuthUserId||"")+":"+selectStore();
function restore(){const k=scopeKey();if(!window.__supplyAuthUserId)return false;if(ownerScope===k&&scope===selectStore())return true;try{const c=JSON.parse(sessionStorage.getItem("sp-cache-v2:"+k)||"null");if(c){[rows,plans,events]=[c.rows,c.plans,c.events];scope=selectStore();ownerScope=k;lastRead=0;return true}}catch{}return false}
async function readAll(force=false){
 const store=selectStore(),key=scopeKey();if(!window.__supplyAuthUserId)return false;
 if(loading?.key===key)return loading.promise;
 if(!force&&ownerScope===key&&Date.now()-lastRead<20000)return true;
 const serial=++request;
 const promise=(async()=>{const a=check(await db.rpc("supply_payment_dashboard",{p_store:store}));if(serial!==request||key!==scopeKey())return false;
 const changed=JSON.stringify([rows,plans,events])!==JSON.stringify([a.rows,a.plans,a.events])||ownerScope!==key;
 rows=a.rows||[];plans=a.plans||[];events=a.events||[];scope=store;ownerScope=key;lastRead=Date.now();try{sessionStorage.setItem("sp-cache-v2:"+key,JSON.stringify({rows,plans,events}))}catch{}paintChips();return changed||true})();
 loading={key,promise};try{return await promise}finally{if(loading?.promise===promise)loading=null}
}
async function refreshSync(force=false){if(syncFlight)return syncFlight;if(!force&&Date.now()-lastSync<30000)return;syncFlight=sync().then(()=>{lastSync=Date.now()}).catch(err=>{syncMessage="同步待重试："+err.message}).finally(()=>{syncFlight=null;const el=$("spPaySyncMsg");if(el)el.textContent=syncMessage});return syncFlight}
async function sync(){
 const session=(await db.auth.getSession()).data.session;
 if(!session)throw Error("请先登录采购系统");
 const r=await fetch(syncURL,{method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:"{}"});
 const d=await r.json();if(!r.ok)throw Error(d.error||"同步失败");
 confirmations=new Map((d.confirmations||[]).map(x=>[x.payment_id,x]));syncMessage="财务已接收 "+d.synced+" 笔付款/冲销记录（未自动入账）";return d;
}
function statusEvent(p){const x=confirmations.get(p.id);return x?.linked_tx_id?"财务已核销":p.finance_tx_id?"来自财务 · 已关联":(p.kind==="冲销"&&x?.reviewed_at)?"财务已复核":x?"财务待核销":"待同步/待确认";}
function renderList(){
 const el=$("supplyPaymentPage");if(!el||scope!==selectStore()||ownerScope!==scopeKey())return;
 const filter=$("spPayFilter")?.value||"",type=$("spPayType")?.value||"",status=$("spPayStatus")?.value||"";
 const table=rows.filter(o=>(!type||o.section===type)&&(!status||tag(summary(o))===status)&&(!filter||[o.data.order_no,o.data.supplier_name].some(x=>String(x||"").toLowerCase().includes(filter.toLowerCase())))).sort((a,b)=>String(b.data.order_date||"").localeCompare(String(a.data.order_date||"")));
 const summaries=rows.map(summary),known=summaries.filter(s=>s.plan?.verified&&s.total!=null);
 const total=summaries.reduce((a,s)=>a+(s.total||0),0),paid=summaries.reduce((a,s)=>a+s.paid,0),remaining=known.reduce((a,s)=>a+s.remaining,0);
 el.innerHTML='<div class="sp-work"><div class="sp-kpis">'+[["采购合同总额",moneyC(total),rows.length+" 张采购单"],["累计已登记付款",moneyC(paid),"实际付款 · 含冲销净额"],["已核对未付",known.length?moneyC(remaining):"待核对",known.length+" 张已核对订单"],["历史待核对",String(summaries.length-known.length)+" 单","避免误把历史付款当欠款"]].map((x,i)=>'<div class="sp-kpi sp-kpi-'+i+'"><span>'+x[0]+'</span><strong>'+x[1]+'</strong><small>'+x[2]+'</small></div>').join("")+'</div><div class="sp-sheet"><div class="sp-toolbar"><div><h3>付款明细</h3><small id="spPaySyncMsg">'+e(syncMessage||"后台自动同步 · 不阻塞页面")+'</small></div><div class="sp-actions"><button class="btn" id="spPaySync">刷新同步</button><a class="btn" href="https://beajom.github.io/picture/amazon-finance-cloud/?v=20261230-crosspay1#supplypayments" target="_blank" rel="noopener">财务系统 ↗</a></div></div><div class="sp-filters"><input id="spPayFilter" class="field" value="'+e(filter)+'" placeholder="搜索采购单、供应商"><select id="spPayType" class="field"><option value="">全部采购</option><option value="purchase_orders">成品采购</option><option value="material_purchase_orders">包材采购</option></select><select id="spPayStatus" class="field"><option value="">全部状态</option>'+["历史付款待核对","合同金额待核对","待支付","部分付款","定金已付 · 尾款待付","已结清"].map(x=>'<option>'+x+'</option>').join("")+'</select><button class="btn" id="spPaySearch">查询</button><span class="sp-count">'+table.length+' 张订单</span></div><div class="sp-scroll"><table class="sp-pay-table"><thead><tr><th>采购单 / 供应商</th><th>合同金额</th><th>定金计划</th><th>尾款计划</th><th>累计已付</th><th>剩余未付</th><th>付款状态</th><th>操作</th></tr></thead><tbody>'+table.map(o=>{const s=summary(o),t=tag(s),cls=!s.plan?.verified?"warn":s.remaining===0?"done":s.paid>0?"progress":"neutral";return '<tr><td><b>'+e(o.data.order_no)+'</b><small>'+e(o.data.supplier_name||"待核对供应商")+' · '+(o.section==="purchase_orders"?"成品":"包材")+'</small></td><td>'+moneyC(s.total)+'</td><td>'+moneyC(s.deposit)+'<small>'+s.rate+'%</small></td><td>'+moneyC(s.tail)+'</td><td class="sp-paid">'+moneyC(s.paid)+'</td><td><b>'+ (s.plan?.verified?moneyC(s.remaining):"待核对")+'</b></td><td><span class="sp-tag '+cls+'">'+e(t)+'</span></td><td><button class="btn primary" data-open-pay="'+e(o.id)+'">管理付款</button></td></tr>'}).join("")+(table.length?"":'<tr><td colspan="8" style="text-align:center;padding:32px">没有符合条件的采购单</td></tr>')+'</tbody></table></div><div class="sp-foot">未核对历史付款的订单不计入确认欠款。定金默认为 30%，可逐单调整；金额为人民币含运费合同金额。</div></div></div>';
 $("spPayType").value=type;$("spPayStatus").value=status;$("spPaySearch").onclick=renderList;$("spPayType").onchange=renderList;$("spPayStatus").onchange=renderList;$("spPayFilter").onkeydown=ev=>{if(ev.key==="Enter")renderList()};
 $("spPaySync").onclick=async()=>{const b=$("spPaySync");b.disabled=true;try{await readAll(true);renderList();await refreshSync(true)}catch(err){syncMessage=err.message;const m=$("spPaySyncMsg");if(m)m.textContent=syncMessage}finally{b.disabled=false}};
 el.querySelectorAll("[data-open-pay]").forEach(b=>b.onclick=()=>open(b.dataset.openPay));
}
async function proof(id){
 const panel=$("spProofPanel");if(!panel)return;
 const p=events.find(x=>x.id===id);if(!p)return;
 const prefix=p.owner_id+"/"+p.id, bucket=db.storage.from("supply-payment-proofs");
 panel.innerHTML='<div class="panel" style="padding:12px"><b>付款凭证（私有归档）</b><div id="spProofFiles">加载中…</div><input id="spProofInput" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp"><button type="button" class="btn" id="spProofUpload">上传回单</button><small class="muted">PDF 或图片，单个不超过10MB。不会自动公开或发送给供应商。</small></div>';
 const refresh=async()=>{try{const files=check(await bucket.list(prefix,{limit:100}));const links=await Promise.all(files.filter(x=>x.id).map(async x=>{const y=await bucket.createSignedUrl(prefix+"/"+x.name,120);if(y.error)return e(x.name)+"（无法打开）";return '<a target="_blank" rel="noopener" href="'+e(y.data.signedUrl)+'">'+e(x.name.replace(/^[a-f0-9-]{36}_/,""))+'</a>'}));if($("spProofFiles"))$("spProofFiles").innerHTML=links.join("　")||"尚无回单"}catch(err){if($("spProofFiles"))$("spProofFiles").textContent=err.message}};
 $("spProofUpload").onclick=async()=>{const f=$("spProofInput").files[0],button=$("spProofUpload");if(!f){alert("请选择付款凭证");return}if(f.size>10485760||!["application/pdf","image/png","image/jpeg","image/webp"].includes(f.type)){alert("仅支持 PDF、JPG、PNG、WEBP，最大10MB");return}button.disabled=true;try{const name=crypto.randomUUID()+"_"+f.name.replace(/[^a-zA-Z0-9._\u4e00-\u9fa5-]/g,"_");check(await bucket.upload(prefix+"/"+name,f,{upsert:false,contentType:f.type}));await refresh();alert("付款回单已归档")}catch(err){alert(err.message)}finally{button.disabled=false}};
 await refresh();
}
function open(id){
 const o=rows.find(x=>x.id===id);if(!o)return;
 const s=summary(o);if(s.total==null){alert("合同明细金额异常，请先核对合同");return;}
 const planForm='<form id="spPlan"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label>定金比例（%） <input class="field" type="number" min="0" max="100" step="0.01" name="rate" value="'+s.rate+'" style="width:100px" required></label><label><input type="checkbox" name="verified" '+(s.plan?.verified?"checked":"")+'> 已核对以前全部付款记录</label><button class="btn">保存付款条件</button></div></form>';
 const hist=s.pay.slice().sort((a,b)=>b.created_at.localeCompare(a.created_at)).map(p=>'<tr><td>'+e(p.payment_date)+'</td><td>'+e(p.kind)+'</td><td>'+fmt(p.amount)+'</td><td>'+e(p.account_label)+'<br><small>'+e(p.bank_ref||"无交易号")+'</small></td><td>'+e(statusEvent(p))+'</td><td>'+e(p.note)+'</td><td><button class="btn" data-proof-id="'+e(p.id)+'">回单</button> '+(p.kind!=="冲销"&&!s.pay.some(x=>x.reversal_of===p.id)?'<button class="btn" data-reverse-id="'+e(p.id)+'">冲销</button>':'—')+'</td></tr>').join("");
 openModal("采购付款 · "+o.data.order_no,'<div class="panel" style="padding:14px;margin-bottom:12px"><b>'+e(o.data.supplier_name||"待核对供应商")+'</b><p>合同金额 <b>'+moneyC(s.total)+'</b>　已登记付款 <b>'+moneyC(s.paid)+'</b>　剩余 <b style="color:#b45309">'+moneyC(s.remaining)+'</b></p><div style="background:#e5e7eb;height:9px;border-radius:8px"><div style="background:#16a34a;height:9px;border-radius:8px;width:'+Math.max(0,Math.min(100,100*s.paid/(s.total||1)))+'%"></div></div><p>定金 '+moneyC(s.deposit)+' · 已付定金 '+moneyC(s.paidDeposit)+' · 未付定金 '+moneyC(Math.max(0,s.deposit-s.paidDeposit))+' · 约定尾款 '+moneyC(s.tail)+'</p>'+planForm+'<p class="small muted">'+e(tag(s))+'</p></div><div class="row" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3>登记真实付款</h3><button type="button" class="btn primary" id="spCrossPay">美元 / 跨币种付款 · 财务一次录入</button></div><p class="small muted">人民币付款可直接登记；美元扣款、人民币汇出请使用跨币种入口，财务确认后自动回写本采购单，无需再次登记。</p><form class="form" id="spEvent"><label>类型<select class="field" name="kind"><option>定金</option><option>尾款</option><option>分期</option></select></label><label>付款日期<input class="field" type="date" name="date" value="'+date()+'" max="'+date()+'" required></label><label>金额（元）<input class="field" name="amount" type="number" min="0.01" max="'+Math.max(0,s.remaining/100)+'" step="0.01" value="'+(Math.min(Math.max(0,s.deposit-s.paidDeposit),Math.max(0,s.remaining))/100||"")+'" required></label><label>付款账户<select class="field" name="account" required><option value="">请选择实际付款账户</option><option>公司对公银行账户</option><option>万里汇 CNY</option><option>个人账户代付</option><option>支付宝</option><option>微信</option><option>其他账户</option></select></label><label class="full">银行流水号 / 交易号（用于防重复）<input class="field" name="ref" maxlength="120"></label><label class="full">付款备注 / 凭证索引<input class="field" name="note" maxlength="500" placeholder="例如回单文件名、付款用途"></label><label class="full"><input type="checkbox" required> 确认款项已实际支付，不是付款计划</label><div class="actions full"><button type="submit" class="btn primary" '+(s.remaining<=0?"disabled":"")+'>保存付款并同步财务</button></div></form><h3>实际付款历史</h3><div id="spProofPanel"></div><div style="overflow:auto"><table><thead><tr><th>日期</th><th>类型</th><th>金额</th><th>账户 / 流水号</th><th>财务状态</th><th>备注</th><th>操作</th></tr></thead><tbody>'+hist+'</tbody></table></div><p class="small muted">冲销仅纠正登记错误，不代表银行退款；已入账记录需要财务另行核对、处理凭证。</p>');
 const pf=$("spPlan");pf.onsubmit=async ev=>{ev.preventDefault();const b=pf.querySelector("button");b.disabled=true;try{const f=new FormData(pf);check(await db.from("supply_po_payment_plans").upsert({order_id:id,store_id:o.store_id,deposit_rate:Number(f.get("rate")),verified:f.has("verified"),updated_at:new Date().toISOString()},{onConflict:"order_id"}));await readAll(true);open(id);renderList()}catch(err){alert(err.message);b.disabled=false}};
 const form=$("spEvent");const requestedID=crypto.randomUUID();$("spCrossPay").onclick=()=>{const q=new URLSearchParams({v:"20261230-crosspay1",purchase:id,kind:form.elements.kind.value});window.open("https://beajom.github.io/picture/amazon-finance-cloud/?"+q.toString()+"#entry","_blank","noopener")};
 form.elements.kind.onchange=()=>{const k=form.elements.kind.value;form.elements.amount.value=(k==="定金"?Math.min(Math.max(0,s.deposit-s.paidDeposit),Math.max(0,s.remaining)):k==="尾款"?Math.max(0,s.remaining):0)/100||""};
 form.onsubmit=async ev=>{ev.preventDefault();if(o.store_id!==selectStore()){alert("店铺已切换，请重新打开");return}const b=form.querySelector('button[type="submit"]');b.disabled=true;const f=new FormData(form);
 try{const amount=Number(f.get("amount"));if(!Number.isFinite(amount)||cents(amount)<=0||cents(amount)>s.remaining)throw Error("付款金额超出剩余应付");
 const payload={id:requestedID,order_id:id,store_id:o.store_id,order_no:"",supplier_name:"",order_section:o.section,amount:cents(amount)/100,payment_date:f.get("date"),kind:f.get("kind"),account_label:f.get("account"),bank_ref:f.get("ref"),note:f.get("note")};
 const r=await db.from("supply_po_payment_events").insert(payload);
 if(r.error){const old=await db.from("supply_po_payment_events").select("id,amount,bank_ref,kind,payment_date,account_label,order_id").eq("id",requestedID).maybeSingle();const x=old.data;if(!x||cents(x.amount)!==cents(payload.amount)||x.bank_ref!==String(payload.bank_ref).trim()||x.kind!==payload.kind||x.payment_date!==payload.payment_date||x.account_label!==payload.account_label||x.order_id!==id)throw Error(r.error.message);}
 await readAll(true);try{await sync()}catch(err){syncMessage="付款已保存；"+err.message}renderList();open(id);alert(syncMessage||"付款已保存");
 }catch(err){alert(err.message);b.disabled=false}};
 document.querySelectorAll("[data-proof-id]").forEach(b=>b.onclick=()=>proof(b.dataset.proofId));
 document.querySelectorAll("[data-reverse-id]").forEach(b=>b.onclick=async()=>{const p=s.pay.find(x=>x.id===b.dataset.reverseId);if(!p||!confirm("冲销仅用于登记错误，不是银行退款。已入账的付款需财务另行冲销。确认继续？"))return;
 const why=prompt("请填写冲销原因");if(!why?.trim())return;b.disabled=true;
 try{check(await db.from("supply_po_payment_events").insert({id:crypto.randomUUID(),order_id:id,store_id:o.store_id,order_no:"",supplier_name:"",order_section:o.section,amount:-Number(p.amount),payment_date:date(),kind:"冲销",account_label:p.account_label,bank_ref:"",note:why,reversal_of:p.id}));await readAll(true);try{await sync()}catch(err){syncMessage=err.message}renderList();open(id)}catch(err){alert(err.message);b.disabled=false}});
}
window.supplyPaymentsPage=async function(){
 const el=$("supplyPaymentPage");if(!el)return;
 if(restore()){renderList();if(selected){const id=selected;selected="";open(id)}}
 const before=JSON.stringify([rows,plans,events]);try{if(!await readAll(true))return;if(!$("spPayFilter")||before!==JSON.stringify([rows,plans,events]))renderList();if(selected){const id=selected;selected="";open(id)}refreshSync()}catch(err){if($("spPaySyncMsg"))$("spPaySyncMsg").textContent="云端刷新失败，当前为上次数据："+err.message;else if($("supplyPaymentPage"))$("supplyPaymentPage").textContent="付款记录加载失败："+err.message;}
};
const auto=()=>{if(document.visibilityState==="visible"&&$("supplyPaymentPage")&&!$("spEvent")&&document.activeElement?.id!=="spPayFilter")window.supplyPaymentsPage()};
setInterval(auto,30000);window.addEventListener("focus",auto);window.addEventListener("online",auto);
window.supplyPaymentOpen=function(id){selected=id;go("payments")};
window.supplyPaymentChips=function(){if(restore())paintChips();readAll().catch(()=>{})};
if(document.querySelector("#supplyPaymentPage"))window.supplyPaymentsPage();
})();