/* Amazon Supply: integrated multi-store products + Excel/CSV import for ORIGINAL full UI.
   Legacy (Cloudflare) store remains unchanged, secondary stores live in Supabase RLS tables. */
(function(){
"use strict";
const sup=window.__supplyDB;
const LEGACY="__legacy__";
let account=null,shops=[],active=localStorage.getItem("supply_full_store")||LEGACY,items=[],busy=false,showArchived=false,parsed=[],mapping={},headers=[],previewErrors=[],importStats=null;
const fields=[
 ["store_name","店铺",["店铺","店铺名称","store","storename","shop","店铺名"]],
 ["parent_asin","父ASIN",["父asin","parentasin","parent_asin","父体asin"]],
 ["parent_sku","父SKU",["父sku","parent-sku","parentsku","parent_sku"]],
 ["child_asin","子ASIN",["子asin","childasin","child_asin","asin","子体asin","asin1"]],
 ["sku","SKU",["sku","seller-sku","seller sku","merchant-sku","卖家sku","商家sku"]],
 ["internal_code","内部编码",["内部编码","内部型号","型号","货号","款号","model"]],
 ["name","商品名称",["商品名称","商品标题","产品名称","item-name","itemname","title","productname"]],
 ["color","颜色",["颜色","color","colorname","color-name"]],
 ["size","尺码",["尺码","size","sizename","size-name"]],
 ["untaxed_price","未税单价（元/双）",["未税单价（元/双）","未税单价(元/双)","未税双价","档案套价","不含税价","不含税价格","不含税单价","采购单价","purchaseprice","cost"]],
 ["tax_rate","税率%",["税率%","税率","taxrate"]],
 ["safety_stock","安全库存",["安全库存","safetystock"]],
 ["inventory","初始库存",["初始库存","库存","available","quantity","可售库存","库存数量"]],
 ["image_url","图片网址",["图片网址","图片链接","imageurl","main-image-url"]]
];
const norm=s=>String(s==null?"":s).toLowerCase().replace(/[\s　_：:()（）.\-\/%％]/g,"");
const h=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const q=id=>document.getElementById(id);
const notify=(s)=>typeof toastMsg==="function"?toastMsg(s):alert(s);
const shopId=()=>active===LEGACY?null:active;
const current=()=>shops.find(s=>s.id===active);
const saveActive=id=>{active=id;localStorage.setItem("supply_full_store",id);};
async function verify(){if(!sup)throw Error("Supabase 组件加载失败");let a=await sup.auth.getUser();if(a.error||!a.data?.user)throw Error("请使用 Bsera Supabase 账号登录");account=a.data.user;return account}
const STORE_LIST_CACHE_PREFIX='asw_shop_directory_v3_';
const STORE_LIST_CACHE_TTL=30*24*60*60*1000;
async function localSessionAccount(){
 if(!sup)throw Error("Supabase 组件尚未加载");
 const result=await sup.auth.getSession();
 if(result.error||!result.data?.session?.user)throw Error("请使用原有的 Bsera 登录账号");
 account=result.data.session.user;
 return account;
}
function readStoreList(uid){
 try{
  const entry=JSON.parse(localStorage.getItem(STORE_LIST_CACHE_PREFIX+uid)||'null');
  if(entry?.owner!==uid||!Array.isArray(entry.stores)||!entry.time||Date.now()-entry.time>STORE_LIST_CACHE_TTL)return null;
  return entry.stores;
 }catch(e){return null}
}
function persistStoreList(){
 if(!account?.id)return;
 try{localStorage.setItem(STORE_LIST_CACHE_PREFIX+account.id,JSON.stringify({owner:account.id,time:Date.now(),stores:shops}))}catch(e){}
}
async function loadShops(force=false){
 await localSessionAccount();
 const cached=!force?readStoreList(account.id):null;
 if(cached){
   shops=cached;
 }else{
   const res=await sup.from("supply_v2_stores").select("id,name,marketplace").is("archived_at",null).order("created_at",{ascending:true});
   if(res.error)throw res.error;
   // The original Cloudflare store is shown separately; the Supabase BSERA mirror stays untouched.
   shops=(res.data||[]).filter(x=>x.name!=="BSERA 美国站（原有商品）");
   persistStoreList();
 }
 if(active!==LEGACY&&!shops.some(x=>x.id===active))saveActive(LEGACY);
 if(window.__supplyBootCompleted)render();
}
async function loadItems(){
 if(active===LEGACY)return;
 busy=true;
 try{
  if(!window.__supplyWorkspaceRefresh)throw Error("当前店铺的业务模块未加载");
  await window.__supplyWorkspaceRefresh();
  if(active!==LEGACY)items=cache.products.map(p=>({...p,name:p.name||p.product_name||""}));
 }finally{busy=false}
}
const originalView=views.products.bind(views);
function topBar(){
 let storeOpts='<option value="'+LEGACY+'" '+(active===LEGACY?'selected':'')+'>Bsera·US</option>';
 for(const s of shops)storeOpts+='<option value="'+h(s.id)+'" '+(s.id===active?'selected':'')+'>'+h(s.name)+' · '+h(s.marketplace)+'</option>';
 return '<div class="panel" style="margin-bottom:14px;padding:15px;border:1px solid #dbe5f3;background:#fff">'+
 '<div class="row" style="justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap">'+
 '<label style="flex:1;min-width:260px;font-weight:600">当前店铺 <select class="field" id="supplyStoreSelect" style="display:block;width:100%;margin-top:6px" onchange="supplySelectStore(this.value)">'+storeOpts+'</select></label>'+
 '<div class="row" style="gap:8px;flex-wrap:wrap">'+
 '<button class="btn" onclick="supplyCreateStore()">＋ 新增店铺</button>'+
 '<button class="btn" onclick="supplyOpenImport()">⬆ Excel / CSV 批量导入</button>'+
 '<button class="btn" onclick="supplyDownloadTemplate()">下载商品资料模板</button>'+
 ''+
 '</div></div></div>';
}
function styleAppend(){
 if(q("supplyStyle"))return;
 const s=document.createElement("style");s.id="supplyStyle";
 s.textContent=".supply-child-table{width:100%;border-collapse:collapse;min-width:850px;font-size:12px}.supply-child-table th,.supply-child-table td{padding:10px;border-top:1px solid #e8edf4;text-align:left}.supply-child-table th{background:#f8fafc;color:#64748b}.supply-table-scroll{overflow-x:auto}.supply-imp-preview{max-height:255px;overflow:auto;border:1px solid #e4eaf3;margin-top:10px}.supply-imp-preview table{border-collapse:collapse;width:100%;min-width:750px;font-size:12px}.supply-imp-preview td,.supply-imp-preview th{padding:7px 9px;border-bottom:1px solid #e6edf4;text-align:left}.supply-drop{border:2px dashed #b6c7e4;border-radius:10px;padding:25px;text-align:center;background:#f7faff;cursor:pointer}.supply-drop.over{background:#eaf2ff}.supply-tag{background:#edf3ff;color:#2460ba;border-radius:100px;padding:4px 7px;font-size:11px}.supply-status{border-radius:7px;background:#eff6ff;padding:10px;color:#2e568a;margin:10px 0;font-size:12px;line-height:1.7}.supply-alert{color:#b42318}.supply-import-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.supply-import-grid label{font-size:11px;color:#64748b}.supply-import-grid select{width:100%;margin-top:3px}@media(max-width:720px){.supply-import-grid{grid-template-columns:repeat(2,1fr)}}";
 document.head.append(s);
}
function productView(){
 let bar=topBar();
 if(active===LEGACY)return bar+originalView();
 let all=items.filter(p=>showArchived?true:!p.archived_at),groups=new Map();
 for(const p of all){let key=p.parent_asin||p.parent_sku||(p.internal_code||"").split("-")[0]||p.sku;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}
 let cards="";
 let n=0;
 for(const [key,rows] of groups){
  const index=n++;
  const title=rows[0]?.internal_code?.split("-")[0]||key;
  const photo=rows.find(x=>x.image_url)?.image_url;
  const img=photo&&/^https:\/\//i.test(photo)?'<img src="'+h(photo)+'" style="height:45px;width:45px;object-fit:contain;border-radius:7px" loading="lazy">':'<div style="width:45px;height:45px;background:#edf2f8;border-radius:7px;display:grid;place-items:center">🧦</div>';
  let trs=rows.map(p=>'<tr><td>'+h(p.child_asin||"—")+'</td><td class="mono">'+h(p.sku)+'</td><td>'+h(p.internal_code||"—")+'</td><td>'+h(p.color||"—")+'</td><td>'+h(p.size||"—")+'</td><td>'+h(p.inventory||0)+'</td><td>'+h(p.untaxed_price==null?"—":supplyPairPrice(p))+'</td><td><button class="link" onclick="supplyEdit('+JSON.stringify(p.id)+')">编辑</button> '+(p.archived_at?'<button class="link" onclick="supplyArchive('+JSON.stringify(p.id)+',false)">恢复</button>':'<button class="link red" onclick="supplyArchive('+JSON.stringify(p.id)+',true)">归档</button>')+'</td></tr>').join("");
  cards+='<div class="panel pcard" data-supply-key="'+h((key+" "+title+" "+rows.map(r=>r.sku+" "+r.child_asin).join(" ")).toLowerCase())+'" style="margin-bottom:11px"><div class="ph" onclick="supplyToggleGroup('+index+')" style="cursor:pointer"><div class="row" style="gap:12px">'+img+'<div><b style="font-size:17px">'+h(title)+'</b> <span class="supply-tag">'+rows.length+' 个子体</span><div>'+h(rows[0].name||"商品")+'</div><div class="small muted">父 ASIN / 父 SKU：'+h(key)+'</div></div></div><span class="small muted">点击展开子体</span></div><div id="supplyGroup'+index+'" hidden class="supply-table-scroll"><table class="supply-child-table"><thead><tr><th>子ASIN</th><th>SKU</th><th>内部编码</th><th>颜色</th><th>尺码</th><th>库存</th><th>未税单价（元/双）</th><th>操作</th></tr></thead><tbody>'+trs+'</tbody></table></div></div>';
 }
 const search='<div class="toolbar" style="margin-bottom:12px"><input class="field" style="width:100%" placeholder="搜索父ASIN、父SKU、子ASIN、SKU、型号" oninput="supplyFilter(this.value)"></div>';
 return '<div class="title"><div><h1>商品 / ASIN</h1><p>'+h(current()?.name||"当前店铺")+' · 父体分组、子体、SKU 独立管理</p></div><div class="small muted">总 SKU '+items.filter(p=>!p.archived_at).length+' · 父体 '+groups.size+'</div></div>'+bar+
 (busy?'<div class="supply-status">正在同步 Supabase 商品…</div>':'')+
 '<div class="row" style="margin:12px 0;gap:10px"><button class="btn" onclick="supplyShowArchived()">'+(showArchived?"隐藏":"显示")+'已归档 ('+items.filter(p=>p.archived_at).length+')</button><span class="small muted">点击每个父体卡片，展开不同尺码 / 颜色 / 子 ASIN</span></div>'+search+
 '<div id="supplyGroups">'+(cards||'<div class="panel"><div class="empty">此店铺暂无商品。点击“批量导入”或“新增商品”即可添加。</div></div>')+'</div>';
}
views.products=productView;
const originalEditProduct=window.editProduct;
window.editProduct=function(id){
 if(active!==LEGACY)return window.supplyEdit(id);
 originalEditProduct(id);
 if(!id&&q("f"))q("f").insertAdjacentHTML("afterbegin",'<div class="supply-status full" style="margin:0 0 10px"><b>当前店铺：</b>Bsera·US。也可以先切换店铺，再新增该店铺下的父体 / 子体。<div style="margin-top:8px"><button type="button" class="btn" onclick="closeModal();supplyOpenImport()">⬆ Excel / CSV 批量导入</button></div></div>');
};
window.supplyToggleGroup=i=>{let e=q("supplyGroup"+i);if(e)e.hidden=!e.hidden};
window.supplyFilter=term=>{term=String(term).toLowerCase().trim();document.querySelectorAll("[data-supply-key]").forEach(e=>{let yes=!term||e.dataset.supplyKey.includes(term);e.style.display=yes?"":"none";if(term&&yes){let body=e.querySelector(".supply-table-scroll");if(body)body.hidden=false}})};
window.supplySelectStore=async id=>{
 if(id===active)return;saveActive(id);showArchived=false;
 if(id!==LEGACY){try{await loadItems()}catch(e){notify("加载店铺失败："+e.message)}}
 render();
};
window.supplyShowArchived=()=>{showArchived=!showArchived;render()};
window.supplyCreateStore=async()=>{
 try{await verify()}catch(e){notify(e.message);return}
 openModal("新增亚马逊店铺",'<form id="supplyCreateStoreForm" class="form"><label>店铺名称<input name="name" class="field" required maxlength="90" placeholder="例如：第二店铺 · 美国站"></label><label>亚马逊站点<select class="field" name="marketplace">'+["US","UK","DE","FR","CA","AU","JP","SA","BR"].map(x=>'<option>'+x+'</option>').join("")+'</select></label><div class="actions full"><button class="btn" type="button" onclick="closeModal()">取消</button><button class="btn primary">创建并切换</button></div></form>');
 q("supplyCreateStoreForm").onsubmit=async e=>{
  e.preventDefault();const fd=new FormData(e.currentTarget),btn=e.currentTarget.querySelector("button.primary");btn.disabled=true;
  try{const v=await sup.from("supply_v2_stores").insert({owner_id:account.id,name:String(fd.get("name")).trim(),marketplace:fd.get("marketplace")}).select("id").single();if(v.error)throw v.error;closeModal();await loadShops(true);saveActive(v.data.id);await loadItems();render();notify("店铺创建成功")}catch(err){notify("创建失败："+err.message)}finally{btn.disabled=false}
 };
};
function formField(label,k,v,typ){let type=typ||"text";return '<label>'+label+'<input class="field" name="'+k+'" type="'+type+'" '+(type==="number"?'min="0" step="any"':'')+' value="'+h(v==null?"":v)+'"></label>'}
window.supplyEdit=async id=>{
 if(active===LEGACY){editProduct(id);return}
 const p=items.find(x=>x.id===id)||{};
 const html='<form id="supplyEditForm" class="form">'+
 formField("父ASIN","parent_asin",p.parent_asin)+formField("父SKU","parent_sku",p.parent_sku)+
 formField("子ASIN","child_asin",p.child_asin)+formField("SKU *","sku",p.sku)+
 formField("内部编码 / 型号","internal_code",p.internal_code)+formField("商品名称","name",p.name)+
 formField("颜色","color",p.color)+formField("尺码","size",p.size)+
 formField("未税单价（元/双）","untaxed_price",supplyPairPrice(p),"number")+formField("税率%","tax_rate",p.tax_rate,"number")+
 formField("安全库存","safety_stock",p.safety_stock,"number")+
 (!id?formField("初始库存","inventory",0,"number"):'<div class="small muted" style="padding:12px">已存在商品的库存不会通过编辑商品覆盖；请通过库存业务流程调整。</div>')+
 formField("图片网址（https）","image_url",p.image_url)+
 '<label class="full">商品图片<input class="field" name="imageFile" type="file" accept="image/jpeg,image/png,image/webp"></label>'+
 '<div class="actions full"><button type="button" class="btn" onclick="closeModal()">取消</button><button class="btn primary">保存</button></div></form>';
 openModal((id?"编辑子体商品":"新增子体商品")+" · "+(current()?.name||"当前店铺"),html);
 q("supplyEditForm").onsubmit=async e=>{
  e.preventDefault();let button=e.currentTarget.querySelector("button.primary");button.disabled=true;
  try{
   let fd=new FormData(e.currentTarget),data={};for(const [k] of fields){if(k==="store_name")continue;if(k==="inventory"&&id)continue;let v=String(fd.get(k)||"").trim();if(["untaxed_price","tax_rate","safety_stock","inventory"].includes(k)){const num=v===""?0:Number(v);if(!Number.isFinite(num)||num<0)throw Error(k+" 不能为负数");data[k]=num}else data[k]=v}
   data.untaxed_price=supplyStoredPrice(data,data.untaxed_price);if(!data.sku)throw Error("SKU 不能为空");
   if(data.tax_rate>100)throw Error("税率不得超过 100%");
   if(data.image_url&&!/^https:\/\//i.test(data.image_url))throw Error("图片网址必须 https 开头");
   const file=fd.get("imageFile");if(file&&file.size){data.image_url=await uploadImage(file,id||crypto.randomUUID())}
   data.updated_at=new Date().toISOString();
   if(id){let out=await sup.from("supply_v2_products").update(data).eq("id",id).eq("store_id",active).select("id");if(out.error)throw out.error;if(!out.data?.length)throw Error("未成功修改记录")}
   else{let out=await sup.from("supply_v2_products").insert({...data,owner_id:account.id,store_id:active}).select("id");if(out.error)throw out.error}
   closeModal();await loadItems();render();notify("商品保存成功");
  }catch(err){notify("保存失败："+err.message)}finally{button.disabled=false}
 };
};
async function uploadImage(file,id){
 if(file.size>9*1024*1024)throw Error("原图不能超过 9MB");
 let bmp=await createImageBitmap(file),ratio=Math.min(1,740/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");
 c.width=Math.max(1,Math.round(bmp.width*ratio));c.height=Math.max(1,Math.round(bmp.height*ratio));c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);bmp.close?.();
 let blob=await new Promise(r=>c.toBlob(r,"image/webp",.75));if(!blob||blob.size>2*1024*1024)throw Error("压缩后图片仍超过 2MB");
 let path=account.id+"/"+active+"/"+id+"/"+Date.now()+".webp";
 let out=await sup.storage.from("supply-v2-images").upload(path,blob,{upsert:false,contentType:"image/webp"});if(out.error)throw out.error;
 return sup.storage.from("supply-v2-images").getPublicUrl(path).data.publicUrl;
}
window.supplyArchive=async(id,archive)=>{
 const p=items.find(x=>x.id===id);if(!p)return;
 if(archive&&!confirm("归档 "+p.sku+"？不会删除库存或历史记录，可随时恢复。"))return;
 try{let out=await sup.from("supply_v2_products").update({archived_at:archive?new Date().toISOString():null,updated_at:new Date().toISOString()}).eq("id",id).eq("store_id",active).select("id");if(out.error)throw out.error;if(!out.data?.length)throw Error("后台未确认成功");p.archived_at=archive?new Date().toISOString():null;render();notify(archive?"已归档，可恢复":"商品已恢复")}catch(e){notify("操作失败："+e.message)}
};
window.supplyDownloadTemplate=()=>{
 const cols=["店铺","父ASIN","父SKU","子ASIN","SKU","内部编码","商品名称","颜色","尺码","未税单价（元/双）","税率%","安全库存","初始库存","图片网址","当前国内库存（双）"];
 const shopName=active===LEGACY?"Bsera·US":current()?.name||"";
 const source=Array.isArray(cache?.products)?cache.products.filter(p=>!p.archived_at&&!Number(p.archived)):items.filter(p=>!p.archived_at);
 const rows=source.map(p=>[shopName,p.parent_asin||"",p.parent_sku||"",p.child_asin||"",p.sku||"",p.internal_code||"",p.product_name||p.name||"",p.color||"",p.size||"",p.untaxed_price==null?"":supplyPairPrice(p),p.tax_rate??"",p.safety_stock??"", "",p.image_url||"",cache.inventory.find(x=>x.product_id===p.id)?.available_qty??p.inventory??""]);
 const safe=v=>{let x=String(v??"");if(/^[=+@\-]/.test(x)&&!/^[-+]?\d+(\.\d+)?$/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};
 const csv="\ufeff"+[cols,...rows].map(row=>row.map(safe).join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="Amazon-Supply-"+(shopName||"当前店铺")+"-ASIN-批量导入模板.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 notify(rows.length?"已导出当前店铺 "+rows.length+" 条真实规格；初始库存留空，当前库存仅供参考":"当前店铺无商品，已下载空白模板");
};
function splitCSV(t){
 let first=(t.split(/\r?\n/)[0]||"");let sep=first.includes("\t")?"\t":",",rows=[],row=[],cell="",quoted=false;
 for(let i=0;i<t.length;i++){let c=t[i];if(c==='"'){if(quoted&&t[i+1]==='"'){cell+='"';i++}else quoted=!quoted}
 else if(c===sep&&!quoted){row.push(cell);cell=""}
 else if((c==="\r"||c==="\n")&&!quoted){if(c==="\r"&&t[i+1]==="\n")i++;row.push(cell);rows.push(row);row=[];cell=""}
 else cell+=c}
 row.push(cell);rows.push(row);return rows;
}
async function sheetLib(){
 if(window.XLSX)return window.XLSX;
 await new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";s.onload=resolve;s.onerror=()=>reject(Error("Excel 组件未能加载，请另存为 CSV 重新上传"));document.head.append(s)});
 return window.XLSX;
}
function cleanStoreName(value){return String(value||"").normalize("NFKC").trim().replace(/\s+/g," ")}
function resolveStore(row){
 const name=cleanStoreName(row.store_name);if(!name)return active;
 if(["原有店铺","cloudflare","原系统","旧店铺","bsera·us","bsera us","bsera-us"].includes(name.toLowerCase()))return LEGACY;
 const normalized=name.toLowerCase();
 const found=shops.find(s=>cleanStoreName(s.name).toLowerCase()===normalized);
 if(found)return found.id;
 if(active!==LEGACY&&cleanStoreName(current()?.name).toLowerCase()===normalized)return active;
 return null;
}
function rowMap(row,i){
 const o={_line:i+2};for(const [k] of fields){let idx=mapping[k];if(idx!==undefined&&idx!==null&&String(row[idx]||"").trim())o[k]=String(row[idx]).trim()}
 return o;
}
function getRows(){return parsed.map((r,i)=>rowMap(r,i)).filter(o=>Object.keys(o).length>1)}
function parseNumbers(obj){
 const out={};for(const [key] of fields){if(key==="store_name")continue;const val=obj[key];if(val===undefined||val==="")continue;
  if(["untaxed_price","tax_rate","safety_stock","inventory"].includes(key)){let s=String(val).replace(/[,%％，￥¥]/g,"").trim();let n=Number(s);if(!Number.isFinite(n)||n<0||((key==="inventory"||key==="safety_stock")&&!Number.isInteger(n)))throw Error("第 "+obj._line+" 行 "+key+" 不是有效数值");if(key==="tax_rate"&&n>100)throw Error("第 "+obj._line+" 行税率超过 100%");out[key]=n}
  else out[key]=String(val).slice(0,500)}
 if(out.image_url&&!/^https:\/\//i.test(out.image_url))throw Error("第 "+obj._line+" 行图片网址必须以 https 开头");
 return out;
}
async function readFile(file){
 if(!file)return;if(file.size>20*1024*1024)return notify("文件超过 20MB");
 let p=q("supplyImportProgress");p.textContent="正在识别表格…";
 try{
  let raw;
  if(/\.(xlsx|xls)$/i.test(file.name)){const lib=await sheetLib();const workbook=lib.read(await file.arrayBuffer(),{type:"array"});raw=lib.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]],{header:1,raw:false,defval:""})}
  else if(/\.(csv|txt|tsv)$/i.test(file.name))raw=splitCSV((await file.text()).replace(/^\ufeff/,""));
  else throw Error("仅支持 XLS、XLSX、CSV、TXT、TSV");
  let best=-1,hdr=0;
  for(let i=0;i<Math.min(18,raw.length);i++){let hits=raw[i].filter(x=>fields.some(f=>f[2].some(a=>norm(x)===norm(a)))).length;if(hits>best){best=hits;hdr=i}}
  if(best<2)throw Error("表头未匹配，请至少包含 SKU、ASIN 或父 SKU 等列");
  headers=raw[hdr];parsed=raw.slice(hdr+1).filter(r=>r.some(v=>String(v||"").trim()));
  mapping={};headers.forEach((v,i)=>{const match=fields.find(f=>f[2].some(x=>norm(x)===norm(v)));if(match&&mapping[match[0]]===undefined)mapping[match[0]]=i});
  if(parsed.length>10000)throw Error("单次请导入不超过 10000 行");
  drawMapping();await preview();
 }catch(e){p.textContent="读取失败："+e.message;q("supplyApplyImport").disabled=true}
}
function selectPriceUnit(){
 const unit=q("importPriceUnit"),title=String(headers[mapping.untaxed_price]||"");
 unit.value=title.includes("双")?"pair":title.includes("套")?"set":"";
 unit.disabled=mapping.untaxed_price==null||!!unit.value;
}
function drawMapping(){
 selectPriceUnit();
 let html='<details><summary style="cursor:pointer;color:#275fd6">调整 Excel 表头映射</summary><div class="supply-import-grid" style="margin-top:10px">'+fields.map(([k,label])=>'<label>'+label+'<select class="field" data-k="'+k+'"><option value="">忽略此列</option>'+headers.map((title,i)=>'<option value="'+i+'" '+(mapping[k]===i?"selected":"")+'>'+h(title||"列"+(i+1))+'</option>').join("")+'</select></label>').join("")+'</div></details>';
 q("supplyImportMap").innerHTML=html;q("supplyImportMap").querySelectorAll("select").forEach(el=>el.onchange=async()=>{let k=el.dataset.k;if(el.value==="")delete mapping[k];else mapping[k]=Number(el.value);if(k==="untaxed_price")selectPriceUnit();await preview()});
}
async function preview(){
 const entries=getRows(),found=new Set(),errs=[],counts=new Map(),newStores=new Set();
 const autoCreate=q("supplyAutoStore")?.checked===true;
 let first=[];for(const r of entries){
  const store=resolveStore(r),name=cleanStoreName(r.store_name);
  const shop=store===LEGACY?"Bsera·US":(shops.find(x=>x.id===store)?.name||"待新建："+name);
  if(!store){
   if(!name||name.length>90){errs.push("第 "+r._line+" 行店铺名称无效");continue}
   if(!autoCreate){errs.push("第 "+r._line+" 行未创建店铺："+name+"（可勾选自动创建）");continue}
   newStores.add(name);
  }
  if(!r.sku){errs.push("第 "+r._line+" 行 SKU 为空");continue}
  const key=(store||"new-store:"+name.toLowerCase())+"|"+r.sku.toLowerCase();if(found.has(key)){errs.push("第 "+r._line+" 行同店铺重复 SKU："+r.sku);continue}found.add(key);
  if(store===LEGACY){for(const f of ["parent_asin","internal_code","name","color","size"])if(!r[f])errs.push("第 "+r._line+" 行原店铺缺少 "+f)}
  try{const d=parseNumbers(r);if(d.untaxed_price!=null){
 if(!q('importPriceUnit').value)throw Error('价格列未标注单位，请选择元/双或元/套');
 if(!d.internal_code)throw Error('第 '+r._line+' 行需填写内部编码以确认每套双数');
 r.pairPreview=q('importPriceUnit').value==='pair'?d.untaxed_price:supplyPairPrice(d);
 }}catch(e){errs.push(e.message)}
  counts.set(shop,(counts.get(shop)||0)+1);
  if(first.length<18)first.push({shop,price:r.pairPreview,sku:r.sku,parent:r.parent_asin||r.parent_sku||"",child:r.child_asin||"",color:r.color||"",size:r.size||""});
 }
 previewErrors=errs;
 const parts=[...counts.entries()].map(([k,n])=>h(k)+" "+n+" 条").join("；");
 const p=q("supplyImportProgress");p.innerHTML="解析 "+entries.length+" 行｜"+(parts||"未找到有效店铺")+"｜待创建店铺 "+newStores.size+" 个"+(newStores.size?"（"+[...newStores].map(h).join("、")+"）":"")+"｜错误 "+errs.length+(errs.length?'<div class="supply-alert">'+errs.slice(0,4).map(h).join("；")+"</div>":"");
 q("supplyImportPreview").innerHTML="<table><thead><tr><th>店铺</th><th>父体</th><th>子ASIN</th><th>SKU</th><th>颜色</th><th>尺码</th><th>未税单价（元/双）</th></tr></thead><tbody>"+first.map(r=>"<tr><td>"+h(r.shop)+"</td><td>"+h(r.parent)+"</td><td>"+h(r.child)+"</td><td>"+h(r.sku)+"</td><td>"+h(r.color)+"</td><td>"+h(r.size)+"</td><td>"+h(r.price??"—")+"</td></tr>").join("")+"</tbody></table>";
 q("supplyApplyImport").disabled=!entries.length||!!errs.length;
}
window.supplyPreview=preview;
window.supplyOpenImport=()=>{
 parsed=[];mapping={};headers=[];previewErrors=[];
 openModal("批量导入亚马逊 ASIN / SKU",
 '<div class="supply-status"><b>支持多店铺 + 父体 / 子体：</b>先选择店铺，也可以在 Excel 中增加“店铺”一列，让每一行自动分配到对应店铺。没有创建过的店铺可以在确认后自动创建，相同 SKU 可存在于不同店铺，同店铺重复 SKU 默认跳过。</div>'+
 '<label class="supply-drop" id="supplyDrop">拖拽 Excel / CSV / TXT 到这里，或点击选择文件<input type="file" id="supplyFile" accept=".xlsx,.xls,.csv,.txt,.tsv" hidden></label>'+
 '<p class="small muted" style="margin-top:10px">导入前预览全部校验结果，库存只在新增 SKU 时录入，不会覆盖已有库存。</p>'+
 '<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn" type="button" onclick="supplyDownloadTemplate()">下载标准模板</button><label>同店铺重复 SKU：<select class="field" id="supplyDuplicateMode"><option value="skip">跳过已有商品（推荐）</option><option value="update">更新 Supabase 商品资料（不更新库存）</option></select></label></div>'+
 '<div class="row" style="align-items:center;gap:12px;flex-wrap:wrap;margin:10px 0"><label><input id="supplyAutoStore" type="checkbox" checked onchange="supplyPreview()"> 自动创建 Excel 中不存在的店铺</label><label>新建店铺站点 <select class="field" id="supplyNewMarketplace"><option>US</option><option>UK</option><option>DE</option><option>FR</option><option>CA</option><option>AU</option><option>JP</option><option>SA</option><option>BR</option></select></label></div>'+
 '<label>文件中的价格单位 <select id="importPriceUnit" class="field" onchange="supplyPreview()"><option value="">请选择价格单位</option><option value="pair">元/双</option><option value="set">元/套（旧模板）</option></select></label><div id="supplyImportMap"></div><div id="supplyImportProgress" class="supply-status">尚未选择文件</div><div class="supply-imp-preview" id="supplyImportPreview"></div>'+
 '<div class="actions" style="margin-top:14px"><button class="btn" onclick="closeModal()">取消</button><button class="btn primary" id="supplyApplyImport" disabled onclick="supplyApplyImport()">确认批量导入</button></div>');
 let inp=q("supplyFile"),drop=q("supplyDrop");inp.onchange=()=>readFile(inp.files[0]);
 drop.ondragover=e=>{e.preventDefault();drop.classList.add("over")};drop.ondragleave=()=>drop.classList.remove("over");
 drop.ondrop=e=>{e.preventDefault();drop.classList.remove("over");readFile(e.dataTransfer.files[0])};
};
window.supplyApplyImport=async()=>{
 if(previewErrors.length||!parsed.length)return;
 const importUnit=q("importPriceUnit").value;let rows=getRows();
 if(active!==LEGACY && rows.some(r=>resolveStore(r)===LEGACY)){
   notify("本表包含 Cloudflare 原店铺商品。请先切换到“Bsera·US”再执行混合店铺导入，避免错用新店铺缓存。");
   return;
 }
 const missingNames=[...new Set(rows.filter(r=>!resolveStore(r)).map(r=>cleanStoreName(r.store_name)))];
 if(missingNames.length&&!q("supplyAutoStore")?.checked){notify("部分店铺尚未创建，请启用自动创建或先手动创建");return}
 const newMarketplace=q("supplyNewMarketplace")?.value||"US";
 if(!confirm("确认批量导入 "+rows.length+" 行？"+(missingNames.length?"\n将自动创建 "+missingNames.length+" 个店铺（"+missingNames.join("、")+"，站点 "+newMarketplace+"）。":"")+"\nCloudflare 原店铺和 Supabase 新店铺分别保存数据，已有 SKU 默认不覆盖。"))return;
 const btn=q("supplyApplyImport");btn.disabled=true;let created=0,updated=0,skipped=0,failed=[],mode=q("supplyDuplicateMode").value;
 try{
  await verify();
  // Create missing stores once, before inserting any SKUs, with explicit user confirmation.
  for(const name of missingNames){
   if(resolveStore({store_name:name}))continue;
   let a=await sup.from("supply_v2_stores").insert({owner_id:account.id,name,marketplace:newMarketplace}).select("id,name,marketplace").single();
   if(a.error){
     if(a.error.code!=="23505")throw Error("创建店铺 "+name+" 失败："+a.error.message);
     const again=await sup.from("supply_v2_stores").select("id,name,marketplace").eq("owner_id",account.id).eq("name",name).single();
     if(again.error)throw Error("店铺 "+name+" 已存在但无法读取："+again.error.message);
     a=again;
   }
   if(!shops.some(s=>s.id===a.data.id))shops.push(a.data);
  }
  persistStoreList();
  // Existing SKU checks: tenant-scoped; this is also an idempotency check.
  let targets=[...new Set(rows.map(x=>resolveStore(x)))],existing=new Map();
  for(const id of targets){
   let m=new Map();if(id===LEGACY){cache.products.forEach(p=>m.set(String(p.sku||"").toLowerCase(),p));}
   else{for(let offset=0;offset<10000;offset+=500){let out=await sup.from("supply_v2_products").select("id,sku").eq("store_id",id).range(offset,offset+499);if(out.error)throw out.error;(out.data||[]).forEach(p=>m.set(String(p.sku).toLowerCase(),p));if((out.data||[]).length<500)break}}
   existing.set(id,m);
  }
  let processed=0;const progress=()=>{if(q("supplyImportProgress"))q("supplyImportProgress").textContent="处理中 "+processed+"/"+rows.length+"｜新增 "+created+"｜更新 "+updated+"｜跳过 "+skipped+"｜失败 "+failed.length};
  for(const row of rows){
   const target=resolveStore(row),isOld=target===LEGACY,old=existing.get(target)?.get(row.sku.toLowerCase());
   try{
    let d=parseNumbers(row);
    if(d.untaxed_price!=null){
     if(!importUnit||!d.internal_code)throw Error("价格单位或内部编码缺失");
     if(importUnit==="pair")d.untaxed_price=supplyStoredPrice(d,d.untaxed_price);
    }
    if(old&&mode==="skip"){skipped++;processed++;progress();continue}
    if(old&&isOld){skipped++;processed++;progress();continue} // Existing Cloudflare records must never be overwritten by bulk import.
    if(isOld){
      const data={parent_asin:d.parent_asin||"",child_asin:d.child_asin||"",sku:d.sku,internal_code:d.internal_code||"",product_name:d.name||"",color:d.color||"",size:d.size||"",untaxed_price:d.untaxed_price||0,tax_rate:d.tax_rate||0,safety_stock:d.safety_stock||0};
      data.taxed_price=data.untaxed_price*(1+data.tax_rate/100);
      const res=await api("/products",{method:"POST",body:JSON.stringify(data)});
      if(!res?.id)throw Error("旧系统未确认保存");
      existing.get(target).set(row.sku.toLowerCase(),res);created++;
    }else if(old&&mode==="update"){
      delete d.inventory;delete d.sku;
      let a=await sup.from("supply_v2_products").update({...d,updated_at:new Date().toISOString()}).eq("store_id",target).eq("id",old.id).select("id");
      if(a.error)throw a.error;if(!a.data?.length)throw Error("没有更新确认");updated++;
    }else{
      let a=await sup.from("supply_v2_products").insert({...d,owner_id:account.id,store_id:target,sku:row.sku}).select("id").single();
      if(a.error)throw a.error;existing.get(target).set(row.sku.toLowerCase(),a.data);created++;
    }
   }catch(e){failed.push("第 "+row._line+" 行 "+row.sku+"："+e.message)}
   processed++;progress();
  }
  q("supplyImportProgress").innerHTML="<b>完成：</b>新增 "+created+"，更新 "+updated+"，跳过 "+skipped+"，失败 "+failed.length+(failed.length?'<div class="supply-alert">'+failed.slice(0,8).map(h).join("<br>")+"</div>":"");
  try{
    const targets=[...new Set(rows.map(r=>resolveStore(r)))];
    if(targets.length===1&&targets[0]&&targets[0]!==LEGACY){saveActive(targets[0]);await loadItems();}
    else if(active===LEGACY){if(created||updated)await load(true);}
    else await loadItems();
    render();
  }catch(e){notify("商品已保存，但列表刷新失败："+e.message)}
  notify("导入完成：新增 "+created+"，更新 "+updated+"，跳过 "+skipped+"，失败 "+failed.length);
 }catch(e){notify("导入出错："+e.message)}finally{btn.disabled=false}
};
// Cross-module store context for the original Cloudflare business layout.
window.__supplyCurrentStore=()=>active;
window.__supplyGetStores=()=>shops.slice();
window.__supplyStoreChoose=(id)=>{saveActive(id);};
window.__supplyOriginalProductsView=()=>originalView();
window.__supplyStoreTopbar=()=>topBar();
window.__supplyReloadStores=loadShops;
window.__supplyReloadProducts=loadItems;
window.__supplyCurrentProductRows=()=>items.slice();
window.__supplySyncItemsFromCache=()=>{items=cache.products.map(p=>({...p,name:p.name||p.product_name||""}))};
styleAppend();
async function start(){try{await loadShops()}catch(e){console.warn("Multi-store initialization",e);if(route==="products")notify("店铺列表读取失败："+e.message)}}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start();
})();