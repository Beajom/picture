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
 const d=o.data||{},it=d.items;
 if(!Array.isArray(it)||!it.length||it.some(x=>x.quantity==null||x.unit_price==null||!Number.isFinite(+x.quantity)||+x.quantity<=0||!Number.isFinite(+x.unit_price)||+x.unit_price<0))return null;
 if(d.currency&&!["CNY","RMB"].includes(d.currency))return null;
 const n=it.reduce((s,x)=>s+(+x.quantity)*(+x.unit_price),0)+Number(d.shipping_fee||0);
 return Number.isFinite(n)&&n>=0?cents(n):null;
}
function summary(o){
 const total=orderTotal(o),plan=plans.find(p=>p.order_id===o.id),rate=Number(plan?.deposit_rate??((o.data.contract_fields?.deposit_percent!==undefined&&o.data.contract_fields?.deposit_percent!==""&&Number.isFinite(Number(o.data.contract_fields.deposit_percent))&&Number(o.data.contract_fields.deposit_percent)>=0&&Number(o.data.contract_fields.deposit_percent)<=100)?o.data.contract_fields.deposit_percent:30)),pay=events.filter(p=>p.order_id===o.id);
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
async function readAll(force=false){
 const store=selectStore();if(!force&&loading?.store===store)return loading.promise;
 const serial=++request;
 const promise=(async()=>{const a=await Promise.all([all("supply_v2_business_records","id,section,data,store_id",store,true),all("supply_po_payment_plans","*",store),all("supply_po_payment_events","*",store)]);
 if(serial!==request||store!==selectStore())return false;
 [rows,plans,events]=a;scope=store;paintChips();return true;})();
 loading={store,promise};try{return await promise}finally{if(loading?.promise===promise)loading=null}
}
async function sync(){
 const session=(await db.auth.getSession()).data.session;
 if(!session)throw Error("请先登录采购系统");
 const r=await fetch(syncURL,{method:"POST",headers:{Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:"{}"});
 const d=await r.json();if(!r.ok)throw Error(d.error||"同步失败");
 confirmations=new Map((d.confirmations||[]).map(x=>[x.payment_id,x]));syncMessage="财务已接收 "+d.synced+" 笔付款/冲销记录（未自动入账）";return d;
}
function statusEvent(p){const x=confirmations.get(p.id);return x?.linked_tx_id?"财务已核销":(p.kind==="冲销"&&x?.reviewed_at)?"财务已复核":x?"财务待核销":"待同步/待确认";}
function renderList(){
 const el=$("supplyPaymentPage");if(!el||scope!==selectStore())return;
 const filter=$("spPayFilter")?.value||"",type=$("spPayType")?.value||"";
 const table=rows.filter(o=>(!type||o.section===type)&&(!filter||[o.data.order_no,o.data.supplier_name].some(x=>String(x||"").toLowerCase().includes(filter.toLowerCase()))));
 const summaries=rows.map(summary),known=summaries.filter(s=>s.plan?.verified&&s.total!=null);
 const total=summaries.reduce((a,s)=>a+(s.total||0),0),paid=summaries.reduce((a,s)=>a+s.paid,0),remaining=known.reduce((a,s)=>a+s.remaining,0);
 el.innerHTML='<div class="grid3" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:12px 0"><div class="panel" style="padding:16px">采购合同金额<h2>'+moneyC(total)+'</h2></div><div class="panel" style="padding:16px">已登记净付款<h2>'+moneyC(paid)+'</h2></div><div class="panel" style="padding:16px">已核对剩余未付<h2>'+moneyC(remaining)+'</h2><small>另有 '+(summaries.length-known.length)+' 单历史付款待核对</small></div></div><div class="panel" style="padding:15px"><div class="row" style="gap:8px;flex-wrap:wrap"><input id="spPayFilter" class="field" value="'+e(filter)+'" placeholder="搜索采购单、供应商" style="max-width:250px"><select id="spPayType" class="field" style="max-width:160px"><option value="">全部采购</option><option value="purchase_orders">成品采购</option><option value="material_purchase_orders">包材采购</option></select><button class="btn" id="spPaySearch">查询</button><button class="btn" id="spPaySync">同步财务 / 刷新状态</button><a class="btn" href="https://beajom.github.io/picture/amazon-finance-cloud/?v=20261224-payments#supplypayments" target="_blank" rel="noopener">打开财务系统</a></div><p class="small muted" id="spPaySyncMsg">'+e(syncMessage||"登记真实付款后同步；已接收不等于已记账。")+'</p><div style="overflow:auto"><table><thead><tr><th>采购单 / 供应商</th><th>合同金额</th><th>定金计划</th><th>尾款计划</th><th>累计已付</th><th>剩余未付*</th><th>付款状态</th><th>操作</th></tr></thead><tbody>'+table.map(o=>{const s=summary(o);return '<tr><td><b>'+e(o.data.order_no)+'</b><br><small>'+e(o.data.supplier_name||"待核对供应商")+' · '+(o.section==="purchase_orders"?"成品":"包材")+'</small></td><td>'+moneyC(s.total)+'</td><td>'+moneyC(s.deposit)+' <small>('+s.rate+'%)</small></td><td>'+moneyC(s.tail)+'</td><td>'+moneyC(s.paid)+'</td><td><b>'+moneyC(s.remaining)+'</b></td><td>'+e(tag(s))+'</td><td><button class="btn primary" data-open-pay="'+e(o.id)+'">付款管理</button></td></tr>'}).join("")+'</tbody></table></div><p class="small muted">* 未核对历史付款的订单，剩余金额仅按系统内已登记记录计算，不代表真实欠款。初始定金比例30%，可逐单修改。款项以人民币合同含运费金额计算。</p></div>';
 $("spPayType").value=type;$("spPaySearch").onclick=renderList;$("spPayType").onchange=renderList;$("spPayFilter").onkeydown=ev=>{if(ev.key==="Enter")renderList()};
 $("spPaySync").onclick=async()=>{const b=$("spPaySync");b.disabled=true;try{await readAll(true);await sync()}catch(err){syncMessage=err.message}finally{renderList()}};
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
 openModal("采购付款 · "+o.data.order_no,'<div class="panel" style="padding:14px;margin-bottom:12px"><b>'+e(o.data.supplier_name||"待核对供应商")+'</b><p>合同金额 <b>'+moneyC(s.total)+'</b>　已登记付款 <b>'+moneyC(s.paid)+'</b>　剩余 <b style="color:#b45309">'+moneyC(s.remaining)+'</b></p><div style="background:#e5e7eb;height:9px;border-radius:8px"><div style="background:#16a34a;height:9px;border-radius:8px;width:'+Math.max(0,Math.min(100,100*s.paid/(s.total||1)))+'%"></div></div><p>定金 '+moneyC(s.deposit)+' · 已付定金 '+moneyC(s.paidDeposit)+' · 未付定金 '+moneyC(Math.max(0,s.deposit-s.paidDeposit))+' · 约定尾款 '+moneyC(s.tail)+'</p>'+planForm+'<p class="small muted">'+e(tag(s))+'</p></div><h3>登记真实付款</h3><form class="form" id="spEvent"><label>类型<select class="field" name="kind"><option>定金</option><option>尾款</option><option>分期</option></select></label><label>付款日期<input class="field" type="date" name="date" value="'+date()+'" max="'+date()+'" required></label><label>金额（元）<input class="field" name="amount" type="number" min="0.01" max="'+Math.max(0,s.remaining/100)+'" step="0.01" value="'+(Math.min(Math.max(0,s.deposit-s.paidDeposit),Math.max(0,s.remaining))/100||"")+'" required></label><label>付款账户<select class="field" name="account" required><option value="">请选择实际付款账户</option><option>公司对公银行账户</option><option>个人账户代付</option><option>支付宝</option><option>微信</option><option>其他账户</option></select></label><label class="full">银行流水号 / 交易号（用于防重复）<input class="field" name="ref" maxlength="120"></label><label class="full">付款备注 / 凭证索引<input class="field" name="note" maxlength="500" placeholder="例如回单文件名、付款用途"></label><label class="full"><input type="checkbox" required> 确认款项已实际支付，不是付款计划</label><div class="actions full"><button type="submit" class="btn primary" '+(s.remaining<=0?"disabled":"")+'>保存付款并同步财务</button></div></form><h3>实际付款历史</h3><div id="spProofPanel"></div><div style="overflow:auto"><table><thead><tr><th>日期</th><th>类型</th><th>金额</th><th>账户 / 流水号</th><th>财务状态</th><th>备注</th><th>操作</th></tr></thead><tbody>'+hist+'</tbody></table></div><p class="small muted">冲销仅纠正登记错误，不代表银行退款；已入账记录需要财务另行核对、处理凭证。</p>');
 const pf=$("spPlan");pf.onsubmit=async ev=>{ev.preventDefault();const b=pf.querySelector("button");b.disabled=true;try{const f=new FormData(pf);check(await db.from("supply_po_payment_plans").upsert({order_id:id,store_id:o.store_id,deposit_rate:Number(f.get("rate")),verified:f.has("verified"),updated_at:new Date().toISOString()},{onConflict:"order_id"}));await readAll(true);open(id);renderList()}catch(err){alert(err.message);b.disabled=false}};
 const form=$("spEvent");const requestedID=crypto.randomUUID();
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
 try{if(!await readAll(true))return;renderList();if(selected){const id=selected;selected="";open(id)}try{await sync();renderList()}catch(err){syncMessage=err.message;renderList()}}catch(err){if($("supplyPaymentPage"))$("supplyPaymentPage").textContent="付款记录加载失败："+err.message;}
};
window.supplyPaymentOpen=function(id){selected=id;go("payments")};
window.supplyPaymentChips=function(){readAll().catch(()=>{})};
if(document.querySelector("#supplyPaymentPage"))window.supplyPaymentsPage();
})();