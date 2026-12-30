/* Amazon Supply · Full shared business layout, store-isolated data.
 * Original Cloudflare shop stays on its existing API. Secondary stores use owner-scoped Supabase RLS.
 * Anything not yet supported MUST fail rather than sending a request to the Cloudflare shop.
 */
(function(){
"use strict";
const OLD="__legacy__";
const PRIMARY_STORE_ID="1abf992f-8b73-4faa-9465-ff0b3569148f";
const db=window.__supplyDB;
const current=()=>window.__supplyCurrentStore?.()||OLD;
const physicalStore=(id=current())=>id===OLD?PRIMARY_STORE_ID:id;
window.__supplyPrimaryMigrated=true;
let loading=null, loadingStore=null;
const SNAPSHOT_PREFIX='asw_secondary_snapshot_v1_';
const SNAPSHOT_TTL=30*24*60*60*1000;
// Company-wide directory, independent of the selected shop; existing RLS still restricts every row to its owner.
const SHARED_SECTIONS=["suppliers","samples"];
const sharedSection=section=>SHARED_SECTIONS.includes(section);
const sharedMemory=new Map();
const sharedKey=uid=>"asw_company_directory_v1_"+uid;
let sharedGeneration=0;
function sharedSnapshot(uid){
 if(!uid)return null;
 if(sharedMemory.has(uid))return sharedMemory.get(uid);
 try{
  const x=JSON.parse(localStorage.getItem(sharedKey(uid))||"null");
  if(x?.owner===uid&&Date.now()-x.time<=SNAPSHOT_TTL&&SHARED_SECTIONS.every(k=>Array.isArray(x.data?.[k]))){
    sharedMemory.set(uid,x.data);return x.data;
  }
 }catch(e){}
 return null;
}
function rememberShared(uid,data){
 if(!uid)return;
 const safe={suppliers:data.suppliers||[],samples:data.samples||[]};
 sharedMemory.set(uid,safe);
 try{localStorage.setItem(sharedKey(uid),JSON.stringify({owner:uid,time:Date.now(),data:safe}))}catch(e){}
}
function attachShared(uid,target){
 const saved=sharedSnapshot(uid);
 if(!saved)return false;
 for(const section of SHARED_SECTIONS)target[section]=saved[section].slice();
 return true;
}
function snapshotKey(uid,store){return SNAPSHOT_PREFIX+uid+'_'+store}
function persistShopSnapshot(uid,store,payload){
 try{localStorage.setItem(snapshotKey(uid,store),JSON.stringify({owner:uid,store,time:Date.now(),data:payload}))}
 catch(e){ /* Read-through cache is optional. Supabase remains authoritative. */ }
}
window.__supplyWorkspaceRestoreSnapshot=(uid,store)=>{
 if(!uid||!store||current()!==store)return false;
 try{
  const raw=localStorage.getItem(snapshotKey(uid,store));
  if(!raw)return false;
  const saved=JSON.parse(raw);
  if(saved?.owner!==uid||saved?.store!==store||!saved.data||Date.now()-saved.time>SNAPSHOT_TTL)return false;
  const restored=clone(saved.data);
  // One cloud sync on upgrade is needed to load the shared directory. Afterwards startup stays cache-first.
  if(!attachShared(uid,restored))return false;
  cache=restored;
  window.__supplySyncItemsFromCache?.();
  lastCloudSync=saved.time;
  supplyCloudFresh=false;
  setCloudSyncStatus(false,'本地记录 · 按需同步');
  return true;
 }catch(e){return false}
};
const keys=["products","inventory","suppliers","samples","purchase_orders","materials","production_orders","outbound_orders","ledger"];
const clone=data=>normalizeCache(data);
const user=async()=>{if(!db)throw Error("Supabase 登录不可用");const {data,error}=await db.auth.getSession();if(error||!data?.session?.user)throw Error("请先登录 Bsera Supabase 账号");return data.session.user;};
const moneyValue=x=>{const n=Number(x);if(!Number.isFinite(n)||n<0)throw Error("数量或价格无效");return n;};
const fail=e=>{throw e instanceof Error?e:new Error(e?.message||String(e))};
const check=o=>{if(o.error)fail(o.error);return o.data};
const sectionType=s=>["suppliers","materials","purchase_orders","production_orders","outbound_orders","ledger","material_purchase_orders","material_contracts","samples"].includes(s);
function adaptedProduct(p){
 return {...p, product_name:p.name||"",archived:p.archived_at?1:0,hidden:p.hidden?1:0,
  image_url:p.image_url||"",parent_image_url:p.image_url||"",taxed_price:Number(p.untaxed_price||0)*(1+Number(p.tax_rate||0)/100),
  inventory:Number(p.inventory||0)};
}
function inventoryRecord(p){
 return {id:p.id,product_id:p.id,available_qty:Number(p.inventory||0),safety_stock:Number(p.safety_stock||0)};
}
async function fetchSection(store,section){
 let all=[];
 const sharedOwner=sharedSection(section)?(await user()).id:null;
 for(let start=0;start<10000;start+=500){
  let query=db.from("supply_v2_business_records").select("id,data").eq("section",section);
  query=sharedOwner?query.eq("owner_id",sharedOwner):query.eq("store_id",store);
  let r=check(await query.order("created_at",{ascending:false}).order("id").range(start,start+499))||[];
  all.push(...r.map(x=>({...x.data,id:x.id})));
  if(r.length<500)break;
 }
 return all;
}
// One query retrieves all lightweight business sections rather than six separate requests.
async function fetchBusinessSnapshot(store){
 const allowed=["materials","purchase_orders","production_orders","outbound_orders","ledger"];
 const groups=Object.fromEntries(allowed.map(x=>[x,[]]));
 for(let offset=0;offset<10000;offset+=500){
   const rows=check(await db.from("supply_v2_business_records")
     .select("id,section,data").eq("store_id",store).in("section",allowed)
     .order("created_at",{ascending:false}).range(offset,offset+499))||[];
   for(const row of rows)if(groups[row.section])groups[row.section].push({...row.data,id:row.id});
   if(rows.length<500)break;
 }
 return groups;
}
async function fetchSharedDirectory(uid){
 const groups={suppliers:[],samples:[]};
 for(let offset=0;;offset+=500){
   const rows=check(await db.from("supply_v2_business_records").select("id,section,data")
     .eq("owner_id",uid).in("section",SHARED_SECTIONS)
     .order("created_at",{ascending:false}).order("id").range(offset,offset+499))||[];
   for(const row of rows)groups[row.section].push({...row.data,id:row.id});
   if(rows.length<500)break;
 }
 return groups;
}
async function fetchRows(store){
 let all=[];
 for(let offset=0;offset<10000;offset+=500){
  const result=check(await db.from("supply_v2_products").select("*").eq("store_id",store).order("created_at",{ascending:true}).range(offset,offset+499))||[];
  all.push(...result);
  if(result.length<500)break;
 }
 return all;
}
async function fetchMovements(store){
 const a=check(await db.from("supply_v2_stock_movements").select("id,product_id,delta,reason,created_at,balance_after").eq("store_id",store).order("created_at",{ascending:false}).limit(1000))||[];
 return a.map(x=>({...x,qty_change:x.delta,business_type:x.reason,notes:x.reason,movement_date:x.created_at}));
}
window.__supplyWorkspaceRefresh=async function(){
 const store=current(), actualStore=physicalStore(store);
 if(loading && loadingStore===store)return loading;
 const request=(async()=>{
  const startingStore=store,account=await user(),generation=sharedGeneration;
  const [products,records,stockMovements,directory]=await Promise.all([
   fetchRows(actualStore),fetchBusinessSnapshot(actualStore),fetchMovements(actualStore),fetchSharedDirectory(account.id)
  ]);
  if(generation===sharedGeneration||!sharedSnapshot(account.id))rememberShared(account.id,directory);
  const {suppliers,samples}=sharedSnapshot(account.id)||directory;
  const {materials,purchase_orders:purchases,production_orders:productions,
         outbound_orders:outbounds,ledger}=records;
  if(current()!==startingStore)return null;
  // Historical Cloudflare document line items reference original product IDs.
  // Resolve them to Supabase product IDs while preserving all original document IDs.
  const bySource=new Map(products.map(p=>[p.source_product_id||p.id,p.id]));
  const restoreIds=x=>{
   const d={...x};
   if(d.product_id && bySource.has(d.product_id))d.product_id=bySource.get(d.product_id);
   if(Array.isArray(d.items))d.items=d.items.map(line=>({...line,product_id:bySource.get(line.product_id)||line.product_id}));
   return d;
  };
  const incoming=clone({
   products:products.map(adaptedProduct),
   inventory:products.map(inventoryRecord),
   suppliers,samples,materials,purchase_orders:purchases.map(restoreIds),production_orders:productions.map(restoreIds),
   outbound_orders:outbounds.map(restoreIds),ledger:[...stockMovements,...ledger.map(restoreIds)]
  });
  cache=incoming;
  window.__supplySyncItemsFromCache?.();
  supplyCloudFresh=true;
  lastCloudSync=Date.now();
  const session=await db.auth.getSession();
  const uid=session.data?.session?.user?.id;
  if(uid)persistShopSnapshot(uid,store,incoming);
  setCloudSyncStatus(true);
  // All status text is owned by the single compact header indicator.
  return incoming;
 })();
 loading=request;loadingStore=store;
 try{return await request}finally{if(loading===request){loading=null;loadingStore=null}}
};
window.__supplyWorkspaceLoad=async function(force){
 return await window.__supplyWorkspaceRefresh();
};
function topBar(){
 if(route==="suppliers"||route==="samples")return "";
 const content=window.__supplyStoreTopbar?.()||"";
 if(current()===OLD)return content;
 return content.replace("当前店铺商品保存于 Supabase。父体和子体可独立管理；原采购、生产、出库等模块暂仍对应 Cloudflare 旧店铺，请勿将不同店铺的单据混用。",
 "本店铺使用与原系统一致的完整业务布局，商品、库存和新建的业务记录分别存入 Supabase。合同附件、自动库存报告和部分高级出库功能仍在适配，暂不允许访问其他店铺数据。");
}
window.__supplyWorkspaceTopbar=topBar;
async function selectStore(next){
 if(next===current())return;
 closeModal();
 window.__supplyStoreChoose(next);
 supplyCloudFresh=false;
 setCloudSyncStatus(false,'本地记录 · 按需同步');
 const session=await db.auth.getSession();
 const uid=session.data?.session?.user?.id;
 if(uid&&window.__supplyWorkspaceRestoreSnapshot(uid,next)){
   render();
   return;
 }
 // No cached data for this shop: clear the old shop immediately to avoid cross-shop exposure.
 cache=clone(Object.fromEntries(keys.map(x=>[x,[]])));
 attachShared(uid,cache);
 render();
 try{
   await window.__supplyWorkspaceRefresh();
   if(current()===next)render();
 }catch(e){
   if(current()===next)toastMsg('该店铺首次读取失败：'+e.message);
 }
}
window.supplySelectStore=id=>selectStore(id);
function toJSON(opt){if(!opt?.body)return {};try{return JSON.parse(opt.body)}catch(e){throw Error("数据格式不正确")}}
function applyConfirmedDoc(section,record,expectedStore){
 if(current()!==expectedStore)return;
 const collection=cache[section];
 if(!Array.isArray(collection))return;
 const ix=collection.findIndex(x=>x.id===record.id);
 const previous=ix<0?{}:collection[ix];
 const merged={...previous,...record};
 if(ix>=0)collection[ix]=merged;else collection.unshift(merged);
 window.__supplyWorkspacePersistCurrentSnapshot?.();
}
async function saveSharedDoc(section,data,id){
 const account=await user(),uid=account.id;
 if(!sharedSection(section))throw Error("非公共资料");
 let record;
 if(id){
   const prior=check(await db.from("supply_v2_business_records").select("id,data").eq("owner_id",uid).eq("section",section).eq("id",id).single());
   record=check(await db.from("supply_v2_business_records").update({data:{...prior.data,...data,id},updated_at:new Date().toISOString()})
    .eq("owner_id",uid).eq("section",section).eq("id",id).select("id,data").single());
 }else{
   // New shared records retain a valid owned store as a physical FK, not a visibility filter.
   const stores=check(await db.from("supply_v2_stores").select("id").eq("owner_id",uid).is("archived_at",null))||[];
   const preferred=physicalStore(OLD);
   const sharedHome=stores.some(x=>x.id===preferred)?preferred:stores[0]?.id;
   if(!sharedHome)throw Error("当前账号没有可用店铺");
   const newId=data.id||crypto.randomUUID();
   const result=await db.from("supply_v2_business_records").insert({id:newId,owner_id:uid,store_id:sharedHome,section,data:{...data,id:newId}}).select("id,data").single();
   if(result.error?.code==="23505"&&section==="samples"&&data.id){
     // Retry the same receipt safely after an uncertain response, never add a duplicate row.
     record=check(await db.from("supply_v2_business_records").select("id,data").eq("owner_id",uid).eq("section",section).eq("id",newId).single());
   }else record=check(result);
 }
 const saved={...record.data,id:record.id};
 sharedGeneration++;
 const all=sharedSnapshot(uid)||await fetchSharedDirectory(uid);
 const next={...all,[section]:[saved,...all[section].filter(x=>x.id!==saved.id)]};
 rememberShared(uid,next);
 if(window.__supplyAuthUserId===uid){
   attachShared(uid,cache);
   window.__supplyWorkspacePersistCurrentSnapshot?.();
 }
 return saved;
}
async function saveDoc(section,data,id){
 if(sharedSection(section))return saveSharedDoc(section,data,id);
 // Compare and swap against cloud revision: a concurrent receipt must not be overwritten by a material form.
 if(section==="materials"&&id){
   const selectedShop=current(),store=physicalStore(selectedShop),owner=(await user()).id;
   const prior=check(await db.from("supply_v2_business_records").select("id,data,updated_at").eq("id",id).eq("store_id",store).eq("owner_id",owner).eq("section","materials").single());
   const patch={...data},expected=patch.expected_stock;delete patch.expected_stock;
   if(Object.hasOwn(patch,"current_stock")){
     if(expected===undefined||!Number.isFinite(Number(expected))||Number(expected)!==Number(prior.data.current_stock))throw Error("包材库存已变化，请刷新后重新编辑，避免覆盖收货或耗用");
     if(!Number.isSafeInteger(Number(patch.current_stock))||Number(patch.current_stock)<0)throw Error("包材库存必须为非负整数");
   }
   const merged={...prior.data,...patch,id};
   const saved=check(await db.from("supply_v2_business_records").update({data:merged,updated_at:new Date().toISOString()}).eq("id",id).eq("store_id",store).eq("owner_id",owner).eq("section","materials").eq("updated_at",prior.updated_at).select("id,data").maybeSingle());
   if(!saved)throw Error("包材已被其他操作更新，请刷新后再试");
   const record={...saved.data,id:saved.id};applyConfirmedDoc(section,record,selectedShop);return record;
 }
 const selectedShop=current(),store=physicalStore(selectedShop);
 if(!sectionType(section))throw Error("不支持的业务记录类型");
 if(id){
  const record=check(await db.from("supply_v2_business_records").update({data,updated_at:new Date().toISOString()})
   .eq("id",id).eq("store_id",store).eq("section",section).select("id").single());
  const saved={...data,id:record.id};
  applyConfirmedDoc(section,saved,selectedShop);
  return saved;
 }
 const owner=(await user()).id;
 const forcedId=/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(String(data.id||''))?data.id:crypto.randomUUID();
 const record=check(await db.from("supply_v2_business_records").insert({id:forcedId,owner_id:owner,store_id:store,section,data:{...data,id:forcedId}}).select("id").single());
 const saved={...data,id:record.id};
 applyConfirmedDoc(section,saved,selectedShop);
 return saved;
}

// Material PO records historically store the contract lines and total, not list summary fields.
// Derive the quantities from the actual lines; preserve explicitly stored contract amounts.
function materialPurchaseSummary(o){
 const items=o.items;
 const valid=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))&&Number(v)>=0;
 const round=v=>Math.round((v+Number.EPSILON)*100)/100;
 if(!Array.isArray(items)||!items.length||items.some(it=>!valid(it.quantity)||!valid(it.unit_price))){
   throw Error("包材采购单 "+(o.order_no||o.id||"")+" 明细缺失或数量/单价格式异常，请核对原始合同");
 }
 const total_qty=items.reduce((sum,it)=>sum+Number(it.quantity),0);
 const received_qty=items.reduce((sum,it)=>{
   if(it.received_qty!=null&&it.received_qty!==""&&!valid(it.received_qty))throw Error("包材采购单 "+(o.order_no||o.id||"")+" 入库数量异常");
   return sum+Number(it.received_qty||0);
 },0);
 const subtotal=valid(o.subtotal)?Number(o.subtotal):round(items.reduce((sum,it)=>sum+Number(it.quantity)*Number(it.unit_price),0));
 const shipping_fee=valid(o.shipping_fee)?Number(o.shipping_fee):0;
 const total=valid(o.total)?Number(o.total):round(subtotal+shipping_fee);
 return {...o,line_count:items.length,total_qty,received_qty,subtotal,shipping_fee,total,total_amount:total};
}
async function readDoc(section,id){
 let q=db.from("supply_v2_business_records").select("id,data,updated_at").eq("section",section).eq("id",id);
 q=sharedSection(section)?q.eq("owner_id",(await user()).id):q.eq("store_id",physicalStore());
 const x=check(await q.single());
 return {...x.data,id:x.id,...(section==="outbound_orders"?{_edit_version:x.updated_at}:{})};
}
async function removeDoc(section,id){
 if(sharedSection(section))throw Error("公共资料不支持直接永久删除");
 const selectedShop=current();
 check(await db.from("supply_v2_business_records").delete().eq("store_id",physicalStore(selectedShop)).eq("section",section).eq("id",id).select("id").single());
 if(current()===selectedShop&&Array.isArray(cache[section])){
   cache[section]=cache[section].filter(x=>x.id!==id);
   window.__supplyWorkspacePersistCurrentSnapshot?.();
 }
 return {ok:true};
}
async function editStock(productId,change,reason,note,requestId){
 const delta=Number(change);
 if(!Number.isSafeInteger(delta)||delta===0||Math.abs(delta)>1000000)throw Error("调整数量必须为非零整数（不超过100万）");
 const req=requestId||crypto.randomUUID();
 const store=current();
 const response=check(await db.rpc("supply_v2_adjust_inventory_quick",{
   p_store:physicalStore(store),p_product:productId,p_delta:delta,
   p_reason:reason||"库存调整",p_note:note||"",p_request_id:req
 }));
 if(!response?.ok||!Number.isInteger(Number(response.available_qty)))throw Error("云端未确认库存保存");
 // The transaction has already committed. Only patch the affected SKU; never reload all sections.
 if(current()===store){
   const qty=Number(response.available_qty);
   const p=cache.products.find(x=>x.id===productId);
   if(p)p.inventory=qty;
   let inv=cache.inventory.find(x=>x.product_id===productId);
   if(!inv){inv={id:productId,product_id:productId,available_qty:qty,safety_stock:p?.safety_stock||0};cache.inventory.push(inv)}
   inv.available_qty=qty;
   if(!response.already){
     cache.ledger.unshift({
       id:response.movement_id,product_id:productId,sku:response.sku||p?.sku||"",
       qty_change:delta,delta,balance_after:qty,
       business_type:reason||"库存调整",notes:note||"",
       created_at:response.created_at,movement_date:response.created_at,
       reference_no:"库存调整"
     });
   }
   if(cache.ledger.length>1250)cache.ledger.length=1250;
   window.__supplyWorkspacePersistCurrentSnapshot?.();
 }
 return response;
}
async function productMutate(path,method,data){
 const id=path.split("/")[2],store=physicalStore();
 if(method==="POST"&&path.endsWith("/restore")){
  const chosen=current();
  check(await db.from("supply_v2_products").update({archived_at:null,updated_at:new Date().toISOString()}).eq("store_id",store).eq("id",id).select("id").single());
  if(current()===chosen){
    const p=cache.products.find(x=>x.id===id);if(p){p.archived=0;p.archived_at=null;}
    window.__supplyWorkspacePersistCurrentSnapshot?.();
  }
  return {ok:true,action:"restored"};
 }
 if(method==="DELETE"){
  return window.__supplyArchiveInventoryProducts([id]);
 }
 const cols=["parent_asin","parent_sku","child_asin","sku","internal_code","color","size","untaxed_price","tax_rate","safety_stock","image_url"];
 const out={};for(const k of cols)if(data[k]!==undefined)out[k]=data[k];
 if(data.product_name!==undefined)out.name=data.product_name;
 const chosenShop=current();
 let row;
 if(!id){
  row=check(await db.from("supply_v2_products").insert({...out,owner_id:(await user()).id,store_id:store,inventory:0}).select("id").single());
 }else{
  row=check(await db.from("supply_v2_products").update(out).eq("store_id",store).eq("id",id).select("id").single());
 }
 if(current()===chosenShop){
   const index=cache.products.findIndex(x=>x.id===row.id);
   const before=index>=0?cache.products[index]:{};
   const saved={...before,...out,id:row.id,product_name:out.name??before.product_name??"",archived:before.archived||0,hidden:before.hidden||0};
   if(index>=0)cache.products[index]=saved;else cache.products.unshift(saved);
   if(index<0)cache.inventory.push({id:row.id,product_id:row.id,available_qty:0,safety_stock:Number(out.safety_stock||0)});
   else if(out.safety_stock!==undefined){
     const inv=cache.inventory.find(x=>x.product_id===row.id);if(inv)inv.safety_stock=Number(out.safety_stock);
   }
   window.__supplyWorkspacePersistCurrentSnapshot?.();
 }
 return {id:row.id,...out};
}
function knownSupplier(id){return cache.suppliers.find(s=>s.id===id);}
function knownProduct(id){return cache.products.find(p=>p.id===id);}
async function handlePostOrder(d,editId=null){
 const selectedShop=current(),store=physicalStore(selectedShop),uid=(await user()).id;
 const raw=Array.isArray(d.items)?d.items:[d];
 if(!raw.length||raw.length>120)throw Error("采购明细必须为1至120行");
 const ids=new Set(), input=raw.map((line,i)=>{
   const id=String(line.product_id||"");
   if(!id||ids.has(id))throw Error("第"+(i+1)+"行商品缺失或重复，请合并同一SKU");
   ids.add(id);
   const qty=Number(line.quantity),price=Number(line.unit_price);
   if(!Number.isSafeInteger(qty)||qty<1||qty>1000000)throw Error("第"+(i+1)+"行数量必须为1至1000000整数双");
   if(line.unit_price===""||line.unit_price==null||!Number.isFinite(price)||price<0||price>10000000)throw Error("第"+(i+1)+"行未税单价无效");
   return {product_id:id,quantity:qty,unit_price:price};
 });
 const vendor=knownSupplier(d.supplier_id);if(!vendor)throw Error("请选择供应商");
 if(current()!==selectedShop)throw Error("店铺已切换，取消保存");
 const [productsResult,supplierResult]=await Promise.all([
   db.from("supply_v2_products").select("id,sku,child_asin,internal_code,name,color,size,image_url,parent_asin,parent_sku,untaxed_price,tax_rate")
     .eq("store_id",store).eq("owner_id",uid).in("id",[...ids]).is("archived_at",null),
   db.from("supply_v2_business_records").select("id,data").eq("owner_id",uid).eq("section","suppliers").eq("id",vendor.id).single()
 ]);
 const found=new Map((check(productsResult)||[]).map(p=>[String(p.id),p])),nowVendor={...vendor,...check(supplierResult).data};
 if(found.size!==input.length)throw Error("部分商品已归档或不属于当前店铺，取消整单保存");
 if(current()!==selectedShop)throw Error("店铺已切换，取消保存");
 const items=input.map(x=>{const p=found.get(x.product_id);return {...p,...x,product_name:p.name,price_unit:'双'}});
 const shipping=moneyValue(d.shipping_fee||0),qty=items.reduce((sum,x)=>sum+x.quantity,0),now=new Date().toISOString();
 if(!Number.isSafeInteger(qty)||qty>10000000)throw Error("采购总数量过大");
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const poid=uuid.test(String(d.request_id||""))?d.request_id:crypto.randomUUID();
 const prodid=uuid.test(String(d.production_request_id||""))?d.production_request_id:crypto.randomUUID();
 if(poid===prodid)throw Error("单据编号无效");
 const body={
  id:poid,order_no:String(d.order_no||"PO-"+Date.now()),supplier_id:vendor.id,
  supplier_name:nowVendor.company_name,supplier_contact:nowVendor.contact_name||"",supplier_phone:nowVendor.phone||"",
  company_address:nowVendor.company_address||"",total_qty:qty,order_date:d.order_date||now.slice(0,10),
  expected_date:d.expected_date||"",payment_terms:d.payment_terms||"",shipping_fee:shipping,
  status:"待生产",created_at:now,items,source:d.source==="restock"?"智能补货":"手工采购",
  product_id:items.length===1?items[0].product_id:null,quantity:qty,unit_price:items.length===1?items[0].unit_price:null
 };
 const estimated=[];const byModel=new Map();
 for(const x of items){const m=String(x.internal_code||"").split("-")[0];byModel.set(m,(byModel.get(m)||0)+x.quantity)}
 for(const mat of cache.materials||[]){const n=byModel.get(String(mat.applicable_model||""));if(!n)continue;
   const ratio=Number(mat.finished_units_per_material||2);if(!Number.isFinite(ratio)||ratio<=0)continue;
   const consumed=Math.ceil(n/ratio),stock=Number(mat.current_stock||0);estimated.push({name:mat.name||mat.material_code,unit:mat.unit||"个",consumed,stock,shortage:Math.max(0,consumed-stock)})}
 const production={id:prodid,production_no:"PROD-"+Date.now().toString().slice(-8),purchase_order_id:poid,purchase_order_no:body.order_no,
   supplier_name:nowVendor.company_name,product_id:items.length===1?items[0].product_id:null,quantity:qty,total_qty:qty,planned_qty:qty,
   status:"待生产",created_at:now,expected_date:body.expected_date,planned_finish_date:body.expected_date,
   product_name:items.length===1?items[0].product_name:"多规格成品",items,estimated_material_requirements:estimated};
 if(editId){const result=check(await db.rpc('supply_v2_edit_pending_purchase',{p_store:store,p_order:editId,p_revision:d.revision||'',p_payload:body,p_estimated:estimated}));if(!result?.order||!result?.production)throw Error('未确认采购单修改');applyConfirmedDoc('purchase_orders',result.order,selectedShop);applyConfirmedDoc('production_orders',result.production,selectedShop);return result.order;}
 // Single database statement: order and ONE production task are either both created or neither is created.
 // Existing receipt RPC locks the purchase order and receives ALL items once.
 const result=await db.from("supply_v2_business_records").insert([
   {id:poid,owner_id:uid,store_id:store,section:"purchase_orders",data:body},
   {id:prodid,owner_id:uid,store_id:store,section:"production_orders",data:production}
 ]).select("id,section,data");
 let saved=body,task=production;
 if(result.error){
   if(result.error.code!=="23505")throw result.error;
   const prior=check(await db.from("supply_v2_business_records").select("id,section,data").eq("owner_id",uid).eq("store_id",store).in("id",[poid,prodid]))||[];
   const p=prior.find(x=>x.id===poid&&x.section==="purchase_orders"),q=prior.find(x=>x.id===prodid&&x.section==="production_orders");
   if(!p||!q||q.data.purchase_order_id!==poid||p.data.order_no!==body.order_no||JSON.stringify((p.data.items||[]).map(x=>[x.product_id,x.quantity,x.unit_price]))!==JSON.stringify(items.map(x=>[x.product_id,x.quantity,x.unit_price])))throw result.error;
   saved=p.data;task=q.data;
 }else if(result.data?.length!==2)throw Error("采购保存结果未确认，请刷新采购列表核对后再试");
 applyConfirmedDoc("purchase_orders",saved,selectedShop);
 applyConfirmedDoc("production_orders",task,selectedShop);
 return {...saved,material_requirements:estimated};
}
async function docHandler(path,method,d){
 const parts=path.split("/").filter(Boolean),section=parts[0],id=parts[1];
 if(!sectionType(section))throw Error("暂不支持该模块的跨店铺操作");
 if(method==="GET")return id?readDoc(section,id):fetchSection(physicalStore(),section);
 if(method==="DELETE"){
  if(section==="purchase_orders"){
   const selectedShop=current(),store=physicalStore(selectedShop);
   const result=check(await db.rpc("supply_v2_delete_purchase_and_archive",{p_store:store,p_order:id}));
   if(!result?.ok||result.id!==id)throw Error("采购单删除结果未确认，请刷新核对");
   if(current()===selectedShop){
     cache.purchase_orders=cache.purchase_orders.filter(x=>x.id!==id);
     for(const record of result.production_orders||[])applyConfirmedDoc("production_orders",record,selectedShop);
     window.__supplyWorkspacePersistCurrentSnapshot?.();
   }
   return result;
  }
  return removeDoc(section,id);
 }
 if(method==="POST"||method==="PUT"){
  if(section==="purchase_orders"&&method==="POST")return handlePostOrder(d);
  if(section==="purchase_orders"&&method==="PUT"&&id)return handlePostOrder(d,id);
  if(section==="outbound_orders"&&method==="POST"){
    const r=await db.rpc("supply_v2_create_outbound",{p_store:physicalStore(),p_payload:d});
    return check(r);
  }
  if(section==="production_orders")throw Error("生产入库流程尚未完成适配，请先使用当前店铺的库存调整记录真实到货");
  if(section==="material_purchase_orders")throw Error("包材采购高级流程尚未完成适配，当前店铺不可借用原 Cloudflare 单据");
  if(section==="samples"){
    if(!String(d.name||"").trim())throw Error("请填写样品名称");
    if(!d.supplier_id)throw Error("请选择供应商");
    if(!Number.isSafeInteger(Number(d.quantity))||Number(d.quantity)<1)throw Error("样品数量必须为正整数");
    if(!["待评估","测试中","已通过","需改样","不采用"].includes(d.status))throw Error("样品状态无效");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d.received_date||""))throw Error("请填写收样日期");
    const vendor=await readDoc("suppliers",d.supplier_id);
    const fee=d.sample_fee===""||d.sample_fee==null?null:Number(d.sample_fee);
    if(fee!==null&&(!Number.isFinite(fee)||fee<0))throw Error("样品费用无效");
    return saveDoc(section,{...d,quantity:Number(d.quantity),sample_fee:fee,supplier_name:vendor.company_name,...(id?{}:{created_at:new Date().toISOString()})},id);
  }
  if(section==="suppliers"||section==="materials")return saveDoc(section,{...d,...(id?{}:{created_at:new Date().toISOString()})},id);
  return saveDoc(section,d,id);
 }
 throw Error("不支持的请求方式");
}
// These routes enforce current-store ownership and validity directly in Postgres/RLS.
window.__supplyCanWriteWithoutBootstrap=function(path,method){
 const route=new URL(path,"https://shop.invalid").pathname;
 const verb=String(method||"GET").toUpperCase();
 if(!["POST","PUT","PATCH","DELETE"].includes(verb))return false;
 return route==="/inventory/adjust"||
   route==="/inventory/safety-stock"||
   route==="/inventory/visibility"||
   /^\/(suppliers|materials|samples)(\/|$)/.test(route)||
   /^\/products(\/|$)/.test(route)||
   (route==="/purchase-orders"&&verb==="POST")||
   (route.startsWith("/purchase-orders/")&&(verb==="DELETE"||verb==="PUT"&&!route.endsWith("/contract")))||
   (route==="/outbound-orders"&&verb==="POST")||
   (route.startsWith("/outbound-orders/")&&["DELETE","PATCH"].includes(verb))||
   (route.startsWith("/production-orders/")&&route.endsWith("/advance")&&verb==="POST")||
   route.startsWith("/material-purchase-orders/")||
   (route==="/material-purchase-orders"&&verb==="POST");
};
async function fastUpdateAffectedStock(ids,selectedShop){
 const list=[...new Set((ids||[]).filter(Boolean))];
 if(!list.length||current()!==selectedShop)return;
 const store=physicalStore(selectedShop);
 const [changed,ledger]=await Promise.all([
   db.from("supply_v2_products").select("id,inventory").eq("store_id",store).in("id",list),
   db.from("supply_v2_stock_movements").select("id,product_id,delta,reason,created_at,balance_after")
     .eq("store_id",store).order("created_at",{ascending:false}).limit(80)
 ]);
 const rows=check(changed);
 const moves=check(ledger);
 if(rows.length!==list.length)throw Error("有SKU未能核对库存");
 if(current()!==selectedShop)return;
 for(const row of rows){
   const product=cache.products.find(x=>x.id===row.id);
   if(product)product.inventory=Number(row.inventory);
   let inv=cache.inventory.find(x=>x.product_id===row.id);
   if(!inv){inv={product_id:row.id,available_qty:Number(row.inventory),safety_stock:product?.safety_stock||0};cache.inventory.push(inv)}
   else inv.available_qty=Number(row.inventory);
 }
 const existing=new Set(cache.ledger.map(x=>x.id));
 for(const line of moves.slice().reverse()){
   if(existing.has(line.id))continue;
   cache.ledger.unshift({
     id:line.id,product_id:line.product_id,
     sku:cache.products.find(x=>x.id===line.product_id)?.sku||"",
     qty_change:line.delta,delta:line.delta,balance_after:line.balance_after,
     reason:line.reason,business_type:line.reason,notes:line.reason,
     created_at:line.created_at,movement_date:line.created_at,reference_no:"库存业务"
   });
   existing.add(line.id);
 }
 if(cache.ledger.length>1250)cache.ledger.length=1250;
 window.__supplyWorkspacePersistCurrentSnapshot?.();
}
window.__supplyWorkspaceApi=async(path,opt={})=>{
 const store=physicalStore();
 if(!store)throw Error("没有选中有效店铺");
 const method=String(opt.method||"GET").toUpperCase();
 const uri=new URL(path,"https://shop.invalid");
 const route=uri.pathname;
 const d=toJSON(opt);
 if(route==="/bootstrap")return window.__supplyWorkspaceRefresh();
 if(route==="/material-contract-profile"&&(method==="GET"||method==="PUT")){
   const rows=await fetchSection(store,"material_contracts");
   const previous=rows.find(x=>x.kind==="shop_profile")||null;
   if(method==="GET"){
     const profile={...(previous||{})};
     if(profile.stamp_path){
       const signed=await db.storage.from("supply-v2-contracts").createSignedUrl(profile.stamp_path,3600);
       if(!signed.error)profile.stamp_url=signed.data.signedUrl;
     }
     return {profile};
   }
   const profile={...(previous||{}),...d,kind:"shop_profile",updated_at:new Date().toISOString()};
   return {profile:await saveDoc("material_contracts",profile,previous?.id)};
 }
 if(route==="/material-contract-profile/stamp"&&method==="DELETE"){
   const rows=await fetchSection(store,"material_contracts");
   const profile=rows.find(x=>x.kind==="shop_profile");
   if(!profile)throw Error('尚未保存公章资料');
   await saveDoc("material_contracts",{...profile,has_stamp:false,stamp_path:null,updated_at:new Date().toISOString()},profile.id);
   return {ok:true};
 }
 if(route.startsWith("/purchase-orders/")&&route.endsWith("/contract")){
   const id=route.split("/")[2];
   const order=await readDoc("purchase_orders",id);
   if(method==="GET")return {fields:order.contract_fields||{},saved:!!order.contract_saved,updated_at:order.updated_at||null};
   if(method==="PUT"){
     if(!d.fields||typeof d.fields!=="object")throw Error('合同字段无效');
     await saveDoc("purchase_orders",{...order,contract_fields:d.fields,contract_saved:true,updated_at:new Date().toISOString()},id);
     return {ok:true,updated_at:new Date().toISOString()};
   }
 }

 if(route==="/material-purchase-orders"&&method==="GET"){
   const orders=await fetchSection(store,"material_purchase_orders");
   return {orders:orders.map(materialPurchaseSummary)};
 }
 if(route==="/material-purchase-orders"&&method==="POST"){
   if(!Array.isArray(d.items)||!d.items.length)throw Error('包材采购单必须有明细');
   const saved=await saveDoc("material_purchase_orders",{...d,status:"已下单",created_at:new Date().toISOString()});
   return {order:saved};
 }
 if(route.startsWith("/material-purchase-orders/")){
   const parts=route.split("/").filter(Boolean),id=parts[1];
   if(parts[2]==="receive"&&method==="POST"){
     return check(await db.rpc("supply_v2_receive_materials",{p_store:store,p_order:id,p_payload:d}));
   }
   if(parts[2]==="returned-contracts"&&method==="GET"){
     const all=await fetchSection(store,"material_contracts");
     return {files:all.filter(x=>x.order_id===id)};
   }
   if(parts.length>2)throw Error('回传合同文件内容尚未完成 Supabase 存储迁移，请在迁移验收后操作');
   if(method==="GET")return {order:materialPurchaseSummary(await readDoc("material_purchase_orders",id))};
   if(method==="PUT")return {order:await saveDoc("material_purchase_orders",d,id)};
   if(method==="DELETE"){
     const old=await readDoc("material_purchase_orders",id);
     const files=await fetchSection(store,"material_contracts");
     if(["已入库","部分到货"].includes(old.status)||files.some(x=>x.order_id===id))throw Error('该采购合同已收货或有回传文件，禁止直接删除');
     await removeDoc("material_purchase_orders",id);
     return {ok:true};
   }
   throw Error('包材采购单的到货联动或附件操作尚未迁移，已阻止修改');
 }

 if(route==="/inventory/adjust"&&method==="POST")return editStock(d.product_id,d.qty_change,d.business_type,d.notes,d.request_id);
 if(route==="/inventory/safety-stock"&&method==="POST"){
  const n=Number(d.safety_stock);if(!Number.isInteger(n)||n<0)throw Error("安全库存必须是非负整数");
  check(await db.from("supply_v2_products").update({safety_stock:n}).eq("store_id",store).eq("id",d.product_id));
  return {ok:true};
 }
 if(route==="/inventory/visibility"&&method==="POST"){
  if(!Array.isArray(d.product_ids)||!d.product_ids.length)throw Error("没有选择商品");
  check(await db.from("supply_v2_products").update({hidden:!!d.hidden}).eq("store_id",store).in("id",d.product_ids));
  return {ok:true};
 }
 if(route.startsWith("/products")&&(method!=="GET"))return productMutate(route,method,d);
 if(route==="/outbound-orders"&&method==="POST"){
   const selectedShop=current();
   const saved=check(await db.rpc("supply_v2_create_outbound",{p_store:store,p_payload:d}));
   if(current()===selectedShop){
     if(!cache.outbound_orders.some(x=>x.id===saved.id))cache.outbound_orders.unshift(saved);
     try{await fastUpdateAffectedStock((saved.items||[]).map(x=>x.product_id),selectedShop)}
     catch(error){
       supplyCloudFresh=false;setCloudSyncStatus(false);
       saved.needs_inventory_refresh=true;
       console.warn("出库已保存，库存增量刷新失败",error);
     }
   }
   return saved;
 }
 if(/^\/outbound-orders\/[^/]+$/.test(route)&&method==="PATCH"){
   const selectedShop=current(),id=route.split("/")[2];
   const result=check(await db.rpc("supply_v2_edit_outbound",{p_store:store,p_outbound:id,p_payload:d}));
   if(!result?.ok||result.order?.id!==id)throw Error("未确认修改结果，请刷新后核对");
   if(current()===selectedShop){
     applyConfirmedDoc("outbound_orders",result.order,selectedShop);
     try {await fastUpdateAffectedStock(Object.keys(result.stock_deltas||{}).filter(k=>Number(result.stock_deltas[k])!==0),selectedShop)}
     catch(error){supplyCloudFresh=false;setCloudSyncStatus(false);result.needs_inventory_refresh=true;console.warn("出库更正已保存，库存刷新待重试",error)}
   }
   return result;
 }
 if(route.startsWith("/outbound-orders/")&&method==="DELETE"){
   return check(await db.rpc("supply_v2_cancel_outbound",{p_store:store,p_outbound:route.split("/")[2]}));
 }
 if(route.startsWith("/production-orders/")&&route.endsWith("/advance")&&method==="POST"){
   const selectedShop=current(),id=route.split("/")[2];
   const result=check(await db.rpc("supply_v2_advance_production",{p_store:store,p_production:id}));
   if(current()===selectedShop){
     if(result.production)applyConfirmedDoc("production_orders",result.production,selectedShop);
     if(result.purchase)applyConfirmedDoc("purchase_orders",result.purchase,selectedShop);
     if(result.status==="已入库"){
       try{await window.__supplyWorkspaceRefresh()}
       catch(error){
         supplyCloudFresh=false;setCloudSyncStatus(false);result.needs_inventory_refresh=true;
         console.warn("生产入库已完成，库存和包材需要重新同步",error);
       }
     }
     window.__supplyWorkspacePersistCurrentSnapshot?.();
   }
   return result;
 }
 if(route==="/inventory-report/settings"&&method==="GET")return {enabled:0,frequency:"daily",time_local:"09:00",weekday:1,day_of_month:1,timezone:"Asia/Shanghai"};
 if(route==="/inventory-report/list"&&method==="GET")return {reports:[]};
 if(route.startsWith("/inventory-report/"))throw Error("新店铺的自动库存报告还没有启用，旧店铺报告不会被混用");
 const prefix=route.slice(1).replaceAll("-","_").split("/")[0];
 if(sectionType(prefix)){
  if(method==="POST"&&route.endsWith("/advance"))throw Error("该生产状态操作尚未适配");
  return docHandler(route.replace("/"+route.split("/")[1],"/"+prefix),method,d);
 }
 throw Error("新店铺暂不支持："+route+"。为保护数据，已阻止访问旧店铺后台。");
};
// Use the identical original products-card view for both stores.
if(window.__supplyOriginalProductsView)views.products=window.__supplyOriginalProductsView;
// Product editing remains in the existing shop-aware extension; protect product deletion/restoration.
const oldDelete=window.delProduct,oldRestore=window.restoreProduct,oldUploadParent=window.uploadParentImage;
const fastProductBusy=new Set();
window.delProduct=async function(id,button){
 if(!window.__supplyPrimaryMigrated&&current()===OLD)return oldDelete(id,button);
 if(fastProductBusy.has(id))return;
 const p=cache.products.find(x=>x.id===id);
 if(!p)return;
 if(Number(cache.inventory.find(x=>x.product_id===id)?.available_qty||0)>0){toastMsg("当前仍有库存，不能删除");return}
 if(!confirm("归档 "+p.sku+"？采购、出库和库存流水不会被删除，可在已归档中恢复。"))return;
 fastProductBusy.add(id);if(button){button.disabled=true;button.textContent="处理中…"}
 try{
   const out=await window.__supplyArchiveInventoryProducts([id]);
   if(!out?.ok)throw Error("云端未确认归档");
   p.archived=1;p.archived_at=new Date().toISOString();
   window.__supplyWorkspacePersistCurrentSnapshot?.();render();toastMsg("归档成功，历史数据保留");
 }catch(e){toastMsg("归档失败："+e.message)}
 finally{fastProductBusy.delete(id);if(button?.isConnected){button.disabled=false;button.textContent="删除"}}
};
window.restoreProduct=async function(id,button){
 if(!window.__supplyPrimaryMigrated&&current()===OLD)return oldRestore(id,button);
 if(fastProductBusy.has(id))return;
 fastProductBusy.add(id);if(button){button.disabled=true;button.textContent="恢复中…"}
 try{
   await window.__supplyWorkspaceApi("/products/"+encodeURIComponent(id)+"/restore",{method:"POST"});
   render();toastMsg("商品已恢复");
 }catch(e){toastMsg("恢复失败："+e.message)}
 finally{fastProductBusy.delete(id);if(button?.isConnected){button.disabled=false;button.textContent="恢复"}}
};
// Images uploaded by either shop are stored directly in the tenant's Supabase Storage folder.
window.uploadImage=async function(file,meta={}){
 const account=await user(),store=physicalStore();
 if(meta.type==='shade'){
  if(meta.owner!==account.id||meta.shop!==current()||!meta.ids?.length||meta.ids.length>150)throw Error('请核对登录店铺及商品数量（最多 150 个）');
  const live=check(await db.from('supply_v2_products').select('id,internal_code').eq('owner_id',account.id).eq('store_id',store).eq('parent_asin',meta.parent_asin).eq('color',meta.color).is('archived_at',null).in('id',meta.ids));
  if(live.length!==meta.ids.length||live.some(x=>model(x)!==meta.model))throw Error('商品信息有变化，请刷新后重新选择');
 }
 if(!file||!file.type?.startsWith('image/'))throw Error('请选择 JPG、PNG 或 WebP 图片');
 let optimized=await compressImageForUpload(file);
 if(optimized.size>2*1024*1024){
   optimized=await compressImageForUpload(file,700,.65);
   if(optimized.size>2*1024*1024)throw Error('图片超过 2MB，请先压缩后上传');
 }
 const key=account.id+'/'+store+'/'+Date.now()+'-'+crypto.randomUUID()+'.webp';
 const result=await db.storage.from('supply-v2-images').upload(key,optimized,{contentType:optimized.type||'image/webp',upsert:false});
 check(result);
 const link=db.storage.from('supply-v2-images').getPublicUrl(key).data.publicUrl;
 if(meta.type==='shade'){
   if(current()!==meta.shop||window.__supplyAuthUserId!==account.id)throw Error('账号或店铺已切换');
   const saved=check(await db.from('supply_v2_products').update({image_url:link,updated_at:new Date().toISOString()}).eq('owner_id',account.id).eq('store_id',store).eq('parent_asin',meta.parent_asin).eq('color',meta.color).is('archived_at',null).in('id',meta.ids).select('id'));
   return {url:link,ids:saved.map(x=>x.id)};
 }
 if(meta.type==='parent'){
   const p=await db.from('supply_v2_products').update({image_url:link,updated_at:new Date().toISOString()})
     .eq('store_id',store).eq('parent_asin',meta.parent_asin).select('id');
   check(p);
 }else if(meta.type==='color'){
   const q=db.from('supply_v2_products').update({image_url:link,updated_at:new Date().toISOString()}).eq('store_id',store);
   if(meta.product_id)check(await q.eq('id',meta.product_id).select('id'));
   else check(await q.eq('parent_asin',meta.parent_asin).eq('color',meta.color).select('id'));
 }else if(meta.type==='material'&&meta.material_id){
   await saveDoc('materials',{image_url:link},meta.material_id);
 }
 return {url:link,public_url:link};
};
window.uploadParentImage=async function(parent){
 if(!confirm('父体换图会替换该父体下所有颜色及尺码的图片。只换一种颜色请取消，使用「同色换图」。继续吗？'))return;
 const inp=document.createElement('input');inp.type='file';inp.accept='image/jpeg,image/png,image/webp';
 inp.onchange=async()=>{
   if(!inp.files?.[0])return;
   try{await window.uploadImage(inp.files[0],{type:'parent',parent_asin:parent});await refresh();toastMsg('父体图片已保存到 Supabase');}
   catch(e){toastMsg('图片保存失败：'+e.message)}
 };
 inp.click();
};
// Signed, private Supabase storage for authorized company stamps.
window.uploadMaterialContractStamp=async function(){
 const input=document.getElementById('mpoStampFile'),file=input?.files?.[0];
 if(!file)return;
 if(file.size>2*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type)){
   toastMsg('公章仅支持2MB以内PNG/JPG/WebP');return;
 }
 if(!confirm('确认已获公章使用授权，并将文件保存在当前店铺的 Supabase 私有存储？'))return;
 const status=document.getElementById('mpoStampStatus');
 if(input)input.disabled=true;
 if(status)status.textContent='正在保存公章…';
 try{
   const owner=await user(),store=physicalStore();
   const ext=file.type==='image/png'?'png':file.type==='image/jpeg'?'jpg':'webp';
   const path=owner.id+'/'+store+'/stamps/'+crypto.randomUUID()+'.'+ext;
   check(await db.storage.from('supply-v2-contracts').upload(path,file,{contentType:file.type,upsert:false}));
   const docs=await fetchSection(store,'material_contracts');
   const profile=docs.find(x=>x.kind==='shop_profile')||{};
   await saveDoc('material_contracts',{...profile,kind:'shop_profile',has_stamp:true,stamp_path:path,updated_at:new Date().toISOString()},profile.id);
   await window.editMaterialContractProfile();
   toastMsg('公章已保存到 Supabase 私有存储');
 }catch(e){if(status)status.textContent='保存失败：'+e.message;toastMsg('公章保存失败：'+e.message)}
 finally{if(input){input.disabled=false;input.value='';}}
};
window.deleteMaterialContractStamp=async function(){
 if(!confirm('确认停用本店铺公章？历史文件不会被擅自删除。'))return;
 try{await window.__supplyWorkspaceApi('/material-contract-profile/stamp',{method:'DELETE'});await window.editMaterialContractProfile();toastMsg('公章已停用')}
 catch(e){toastMsg('操作失败：'+e.message)}
};
// Atomic archived-product removal. Stock and shop permission checks happen inside Postgres.
window.__supplyArchiveInventoryProducts=async function(ids){
 if(!Array.isArray(ids)||ids.length<1)throw Error('请选择商品');
 const originalShop=current(),store=physicalStore(originalShop);
 const response=await db.rpc('supply_v2_archive_inventory_products',{p_store:store,p_product_ids:ids});
 const result=check(response);
 if(current()!==originalShop)throw Error('操作期间切换了店铺，请重新查看');
 return result;
};
window.__supplyWorkspacePersistCurrentSnapshot=function(){
 const uid=window.__supplyAuthUserId;
 if(!uid)return;
 persistShopSnapshot(uid,current(),clone(cache));
 window.__supplySyncItemsFromCache?.();
};
window.__supplyWorkspaceReady=true;
// Start only after both the store selector and business adapters are installed.
window.__supplyStartBoot?.();
})();