/* Shared restock calculator and UI: both entry points load this same file. */
const restockStyle=document.createElement('style');restockStyle.textContent="\n:root{--ink:#152638;--muted:#6c7b8b;--line:#dce4ed;--blue:#175ad1;--bg:#f3f6fa;--green:#087956;--red:#b93835;--amber:#9b620f}*{box-sizing:border-box}body{margin:0;background:var(--bg);font:14px/1.5 -apple-system,BlinkMacSystemFont,\"Microsoft YaHei\",\"PingFang SC\",sans-serif;color:var(--ink)}button,input,select{font:inherit}button{cursor:pointer;border:1px solid var(--line);background:white;color:var(--ink);border-radius:8px;padding:9px 14px;font-weight:600}button:hover{border-color:#7b9ed3}button.primary{background:var(--blue);color:white;border-color:var(--blue)}header{background:#142d4c;color:white;padding:24px 32px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}header h1{font-size:23px;margin:0}header p{margin:4px 0 0;color:#c1d3e8;font-size:13px}header .tag{border:1px solid #5a7796;border-radius:20px;padding:6px 12px;font-size:12px}main{max-width:1680px;margin:auto;padding:22px 28px}nav{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 18px}nav button.active{background:#e1ebfc;border-color:#b8cdf4;color:var(--blue)}.panel{background:white;border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:16px}.panel h2{font-size:18px;margin:0 0 6px}.small{font-size:12px;color:var(--muted)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:16px}.kpi{background:white;border:1px solid var(--line);border-radius:12px;padding:17px 19px}.kpi .label{font-size:12px;color:var(--muted)}.kpi strong{display:block;font-size:29px;line-height:1.3;margin-top:8px;font-variant-numeric:tabular-nums}.red{color:var(--red)}.green{color:var(--green)}.muted{color:var(--muted)}.amber{color:var(--amber)}.toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:14px 0}.toolbar input,.toolbar select,.settings input,.settings select{border:1px solid var(--line);border-radius:7px;padding:9px;background:white;min-width:0}input[type=search]{width:240px;max-width:100%}.tablebox{overflow:auto;max-height:65vh;border:1px solid var(--line);border-radius:9px}table{width:100%;border-collapse:separate;border-spacing:0;white-space:nowrap;font-variant-numeric:tabular-nums}th,td{padding:10px 11px;text-align:right;border-bottom:1px solid #e8edf3}th{position:sticky;top:0;z-index:2;background:#edf2f8;font-size:12px;color:#506478}td:nth-child(-n+4),th:nth-child(-n+4){text-align:left}tbody tr:hover td{background:#edf5ff}tbody tr.group td{border-top:2px solid #9cb3d1}tbody tr:nth-child(even){background:#f9fbfd}.pill{font-size:12px;padding:4px 8px;border-radius:5px;display:inline-block;background:#e8eef4;color:#58697b}.pill.urgent{background:#fde9e7;color:#ad2525}.pill.need{background:#fff1d8;color:#8e560c}.pill.ok{background:#e3f5ed;color:#087956}.pill.review{background:#e8eef4;color:#536477}.notice{border-left:3px solid #e3a23f;padding:10px 14px;background:#fff9ef;color:#765721;margin:12px 0;border-radius:4px}.uploads{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}.drop{border:1px dashed #9ab1cd;border-radius:10px;background:#f8fbff;padding:18px;min-height:150px;display:flex;flex-direction:column;justify-content:space-between;gap:8px}.drop.drag{background:#e2edff;border-color:var(--blue)}.drop b{font-size:14px}.filename{overflow-wrap:anywhere}.settings{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin:14px 0}.settings label{display:flex;flex-direction:column;gap:6px;font-weight:600}.settings input{width:100%}.settings label small{font-weight:400;color:var(--muted)}.hide{display:none!important}.edit{padding:4px 8px;font-size:12px}.bars{display:grid;gap:9px;margin-top:15px}.barrow{display:grid;grid-template-columns:95px 1fr 80px;gap:8px;align-items:center}.bartrack{height:12px;background:#e7edf4;border-radius:8px;overflow:hidden}.barfill{height:100%;background:#356ec8;border-radius:8px}.right{margin-left:auto}.foot{font-size:12px;color:var(--muted);margin:12px 0}.modal{position:fixed;inset:0;background:#142d4c80;display:grid;place-items:center;z-index:20}.modal .panel{width:min(460px,95vw);max-height:90vh;overflow:auto;box-shadow:0 18px 70px #142d4c33}.modal input{width:100%;padding:9px;border:1px solid var(--line);border-radius:6px;margin:4px 0 12px}#toast{position:fixed;bottom:20px;right:20px;background:#142d4c;color:white;padding:14px 20px;border-radius:9px;max-width:90vw;z-index:99}.split{display:grid;grid-template-columns:1fr 1fr;gap:16px}@media(max-width:850px){main{padding:12px}header{padding:18px} .split{grid-template-columns:1fr}.panel{padding:13px}.kpi strong{font-size:24px}.tablebox{max-height:70vh}}\n.coverage-guide{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 14px}.coverage-guide>div{flex:1 1 240px;background:#f5f8fc;border:1px solid #dce4ed;border-radius:8px;padding:10px 12px;color:#506478;font-size:12px}.coverage-guide b{display:block;color:#183b60;font-size:13px;margin-bottom:3px}.coverage-guide .current{border-left:3px solid #b93835}.coverage-guide .incoming{border-left:3px solid #175ad1}.cover-now,.cover-incoming{font-weight:700;font-size:14px}.cover-incoming{color:#175ad1;background:#f2f7fe}.cover-now{background:#f7f9fc}.cover-note{display:block;font-size:11px;color:#63768a;font-weight:400;line-height:1.3;margin-top:2px}.cover-head{background:#e5edf8;color:#183b60}.tablebox td.status-cell,.tablebox th.status-cell{text-align:center}.status-cell .pill{white-space:nowrap}#detailTable th,#detailTable td,#replenishTable th,#replenishTable td{padding:9px 8px}.priority-table th,.priority-table td{padding:8px 7px}.priority-table td:first-child,.priority-table th:first-child{text-align:left}.priority-table td:not(:first-child),.priority-table th:not(:first-child){text-align:right}.tablebox tbody tr:hover .cover-incoming{background:#e3efff}.tablebox tbody tr:hover .cover-now{background:#edf5ff}\n\nbody.embedded header{display:none}body.embedded{background:transparent}body.embedded main{max-width:none;padding:4px 2px 16px}body.embedded nav{margin-bottom:12px}body.embedded nav button{padding:8px 13px}body.embedded .panel,body.embedded .kpi{border-color:#e5e7eb}body.embedded .tablebox{max-height:58vh}#linkedStockStatus{margin:8px 0;color:#64748b;font-size:12px} @media(max-width:850px){body.embedded main{padding:4px 0}body.embedded .kpi{padding:12px}}";document.head.appendChild(restockStyle);
document.body.innerHTML="<header><div><h1>Amazon · 智能补货工作台</h1><p>美国站 / ASIN 销量、库存与补货决策</p></div><div class=\"tag\">在线工具 · 数据在本机处理</div></header><main><nav id=\"nav\"><button data-tab=\"dash\" class=\"active\">经营总览</button><button data-tab=\"detail\">型号库存明细</button><button data-tab=\"replenish\">补货清单</button><button data-tab=\"import\">数据导入</button><button data-tab=\"domestic\">国内库存</button><button data-tab=\"mapping\">ASIN档案</button></nav><div id=\"storageNotice\" class=\"notice hide\"></div><div id=\"shopContext\" class=\"small\" style=\"margin:0 0 12px\"></div><section id=\"dash\"><div id=\"kpis\" class=\"grid\"></div><div class=\"split\"><div class=\"panel\"><h2>优先处理</h2><div class=\"small\">按当前 FBA 可售天数从少到多，显示前8个需要关注的ASIN</div><div id=\"priority\"></div><button onclick=\"tab('replenish')\" style=\"margin-top:12px\">查看完整补货清单</button></div><div class=\"panel\"><h2>各型号销量</h2><div class=\"small\">单位：销售包装 / 当前统计周期</div><div id=\"bars\" class=\"bars\"></div></div></div><div class=\"panel\"><h2>数据状态</h2><div id=\"dataStatus\"></div><div class=\"toolbar\"><button class=\"primary\" onclick=\"tab('import')\">导入最新报表</button><button onclick=\"tab('detail')\">查看全部ASIN</button></div></div></section><section id=\"detail\" class=\"hide\"><div class=\"panel\"><h2>型号 · 颜色 · 尺码库存明细</h2><div class=\"small\">同型号按肤色、黑色、白色及其他颜色排列；尺码按 S / M / L / XL / 2XL / 3XL 排序。</div><div class=\"coverage-guide\"><div class=\"current\"><b>当前 FBA 可售天数</b>按每日预测消耗现货，低于到仓周期加预留天数时预警。</div><div class=\"incoming\"><b>含在途预计覆盖天数</b>可售、已发货和接收中按逐日需求折算，未保证及时到仓。</div></div><div id=\"detailTools\" class=\"toolbar\"></div><div id=\"detailTable\" class=\"tablebox\"></div><div id=\"detailCount\" class=\"foot\"></div></div></section><section id=\"replenish\" class=\"hide\"><div class=\"panel\"><h2>补货执行清单</h2><div id=\"ruleText\" class=\"small\"></div><div class=\"coverage-guide\"><div class=\"current\"><b>当前 FBA 可售天数</b>按每日预测消耗现货，低于到仓周期加预留天数时预警。</div><div class=\"incoming\"><b>含在途预计覆盖天数</b>可售、已发货和接收中按逐日需求折算，未保证及时到仓。</div></div><div id=\"replenishTools\" class=\"toolbar\"></div><div id=\"supplyPlan\" class=\"hide\" style=\"margin:14px 0 20px\"></div><div id=\"replenishTable\" class=\"tablebox\"></div><div id=\"replenishCount\" class=\"foot\"></div><div class=\"notice\">断货风险与补货建议独立判断：当前 FBA 覆盖低于到仓周期加预留天数即提示风险，即使在途足够也不代表不会断货。两种覆盖天数均不含预留、处理中；若在设置中勾选处理中，只有补货量会扣减该库存。</div></div></section><section id=\"import\" class=\"hide\"><div class=\"panel\"><h2>导入最新 Amazon 报表</h2><div class=\"small\">支持 CSV、TXT、XLSX。可拖拽文件或点击选择；每次替换对应报表，不会累计旧销量。三份报表成功导入后统一更新。</div><div id=\"uploads\" class=\"uploads\" style=\"margin-top:15px\"></div><div id=\"importMsg\" class=\"notice hide\"></div><div class=\"toolbar\"><button class=\"primary\" id=\"apply\" onclick=\"applyImports()\">应用本次导入</button><button onclick=\"cancelImports()\">取消本次选择</button><span class=\"small\">现有数据在成功应用前不会被覆盖。</span></div></div><div class=\"panel\"><h2>共享补货策略设置</h2><div class=\"notice\">主工作台按账号、店铺保存策略；独立工作台仅本机保存。</div><div class=\"settings\"><label>销量统计天数<input id=\"days\" type=\"number\" min=\"1\" max=\"365\" step=\"1\"><small>与导出的业务报告实际周期一致</small></label><label>目标库存天数<input id=\"target\" type=\"number\" min=\"1\" max=\"365\" step=\"1\"><small>默认90天，含预计覆盖周期</small></label><label>预计到仓周期（天）<input id=\"lead\" type=\"number\" min=\"1\" max=\"365\" step=\"1\"><small>默认45天；当前FBA覆盖低于此值为断货风险</small></label><label>需求调整系数<input id=\"factor\" type=\"number\" min=\"0.1\" max=\"5\" step=\"0.1\"><small>1=原销量；促销高峰可设0.8</small></label></div><label><input type=\"checkbox\" id=\"working\"> 将入库处理中（尚未发货）计入预计库存</label><div class=\"toolbar\"><button class=\"primary\" onclick=\"saveSettings()\">保存并重新计算</button></div><div class=\"small\">建议补货 = 向上取整（目标期逐日预测需求之和） − 可售库存 − 已发货在途 − 接收中（可选扣减入库处理中），最小为0；预留不计入可售。</div></div><div class=\"panel\"><h2>数据备份与恢复</h2><div class=\"toolbar\"><button onclick=\"backup()\">下载完整备份 JSON</button><button onclick=\"document.getElementById('restore').click()\">恢复备份</button><input class=\"hide\" type=\"file\" id=\"restore\" accept=\".json\" onchange=\"restoreBackup(this)\"><button onclick=\"resetSeed()\">清空当前补货数据</button><button id=\"legacyImport\" class=\"hide\" onclick=\"importLegacyRestock()\">导入独立工作台本机数据</button></div><div class=\"small\">报表保存在当前浏览器本地并按入口/店铺隔离；备份恢复及清空不会覆盖共享策略。换设备需重新设置策略并恢复报表。</div></div></section><section id=\"domestic\" class=\"hide\"><div class=\"panel\"><h2>国内库存 · 供应链库存中心</h2><div class=\"small\">单位为双；此处仅查看库存，不会修改正式库存。国内库存不会自动抵扣 FBA 补货需求。</div><div id=\"linkedStockStatus\">正在读取当前店铺库存快照…</div><div class=\"toolbar\"><button class=\"primary\" onclick=\"requestSupplyStock(true)\">同步最新国内库存</button><button id=\"domesticMode\" onclick=\"toggleDomesticMode()\">查看本机手工库存</button><button id=\"manualAdd\" class=\"hide\" onclick=\"addDomestic()\">新增手工库存</button><button onclick=\"exportDomestic()\">导出国内库存</button><span class=\"right\" id=\"domesticTotal\"></span></div><div class=\"tablebox\" id=\"domesticTable\"></div></div></section><section id=\"mapping\" class=\"hide\"><div class=\"panel\"><h2>ASIN档案与规格映射</h2><div class=\"small\">通过SKU辅助识别型号，未确认项目可手动维护。编辑后会保存，导入新报表时按ASIN自动复用。未确认型号请手动补全。</div><div class=\"toolbar\"><input type=\"search\" id=\"mapSearch\" placeholder=\"搜索 ASIN、SKU、型号…\" oninput=\"renderMapping()\"><label><input type=\"checkbox\" id=\"mapMissing\" onchange=\"renderMapping()\"> 仅待确认</label><button onclick=\"exportMapping()\">导出映射表</button></div><div id=\"mapTable\" class=\"tablebox\"></div></div></section><div class=\"foot\">统计口径：Business Reports 的 Units Ordered（销售包装）与 FBA 库存报告的可售数量；不等于实际双数或利润。数据日期以导出时选定周期为准。</div></main><div id=\"modal\" class=\"modal hide\"><div class=\"panel\" id=\"modalContent\"></div></div><div id=\"toast\" class=\"hide\"></div>";

const SEED={"sales":[],"inv":[],"listing":[],"map":{},"names":{"sales":"未导入","inv":"未导入","listing":"未导入"},"settings":{"days":30,"target":90,"lead":45,"factor":1,"working":false},"domestic":[]};
const $=id=>document.getElementById(id), clone=x=>JSON.parse(JSON.stringify(x));
const embedded=location.pathname.endsWith('/amazon-supply-full/assets/restock-workbench.html');
let hostOwner='',hostShop='';
if(embedded){try{if(parent!==window&&parent.location.origin===location.origin){hostOwner=String(parent.__supplyAuthUserId||'');hostShop=String(parent.__supplyCurrentStore?.()||'__legacy__')}}catch(e){}}
if(embedded&&(!hostOwner||!hostShop)){document.querySelector('main').innerHTML='<div class="panel">请先登录 Amazon Supply，并从左侧「智能补货」打开本模块。</div>';throw Error('Supply session required')}
document.body.classList.toggle('embedded',embedded);
const scope=hostOwner+':'+hostShop,key=embedded?'amazon-restock-supply-v1:'+scope:'amazon-restock-v1',policyKey='amazon-restock-shared-policy-v1';
let linkedDomestic=[],linkedCatalog=[],linkedReady=false,linkedFresh=false,linkedInfo='正在读取当前店铺库存快照…',manualDomestic=!embedded;
function domesticRows(){return manualDomestic?state.domestic:linkedDomestic}
$('shopContext').textContent=embedded?'本店报表与策略 · 云端保存':'本机报表 · 基础策略共享';
$('legacyImport').classList.toggle('hide',!embedded);
if(!embedded){$('domestic').querySelector('h2').textContent='国内库存 · 按型号维护';$('domestic').querySelector('.small').textContent='单位为双；国内库存不会自动抵扣 FBA 补货需求。';$('domestic').querySelector('button[onclick="requestSupplyStock(true)"]').classList.add('hide');$('domesticMode').classList.add('hide')}
let state=clone(SEED),pending={},active='dash';
function storageWarning(msg){$('storageNotice').classList.remove('hide');$('storageNotice').textContent=msg}
function validPolicy(v){return !!v&&['days','target','lead'].every(k=>Number.isInteger(v[k])&&v[k]>=1&&v[k]<=365)&&Number.isFinite(v.factor)&&v.factor>=.1&&v.factor<=5&&v.target>=v.lead}
function cleanPolicy(v){return {days:v.days,target:v.target,lead:v.lead,factor:v.factor,working:!!v.working}}
function readPolicy(){let raw=localStorage.getItem(policyKey);if(!raw)return null;let v=JSON.parse(raw);return validPolicy(v)?cleanPolicy(v):null}
try{let raw=localStorage.getItem(key);if(raw)state=JSON.parse(raw)}catch(e){storageWarning('浏览器本地报表无法读取，请使用备份恢复。')}
try{
 if(embedded){state.settings=validPolicy(state.settings)?cleanPolicy(state.settings):clone(SEED.settings)}else{
 let shared=readPolicy();
 if(!shared){
  // Adopt the standalone's previous valid settings first, otherwise use the agreed 90/45 defaults.
  let old=null;try{old=JSON.parse(localStorage.getItem('amazon-restock-v1')||'null')}catch(e){}
  shared=validPolicy(old?.settings)?cleanPolicy(old.settings):clone(SEED.settings);
  localStorage.setItem(policyKey,JSON.stringify(shared));
 }
 state.settings=shared;}
}catch(e){state.settings=validPolicy(state.settings)?cleanPolicy(state.settings):clone(SEED.settings);storageWarning('共享策略无法读写，当前仅在本页使用，请检查浏览器本地存储。')}
function saveSharedPolicy(v){
 if(embedded){state.settings=cleanPolicy(v);return true}
 try{localStorage.setItem(policyKey,JSON.stringify(cleanPolicy(v)));state.settings=cleanPolicy(v);return true}
 catch(e){storageWarning('共享策略保存失败，未应用新设置。请检查浏览器本地存储。');return false}
}
window.addEventListener('storage',e=>{
 if(embedded||e.key!==policyKey&&e.key!==null)return;
 try{
  const next=readPolicy();if(!next||JSON.stringify(next)===JSON.stringify(state.settings))return;
  state.settings=next;update();toast('共享补货策略已同步并重新计算');
 }catch(err){storageWarning('共享策略读取失败，请刷新后重试。')}
});
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),num=x=>Number(String(x??'').replace(/[^\d.\-]/g,''))||0,fmt=x=>x==null?'—':Number(x).toLocaleString('en-US',{maximumFractionDigits:1}),valid=x=>/^[A-Z0-9]{10}$/.test(x),norm=x=>String(x??'').trim().toUpperCase(),get=(r,...ks)=>{for(let k of ks)if(Object.hasOwn(r,k)&&r[k]!==''&&r[k]!=null)return r[k];return ''}, colorOrder=['肤色','黑色','白色','灰色','海军蓝','蓝色','粉色'],sizeOrder=['XS','S','M','L','XL','2XL','3XL','4XL','5XL','6XL','2X','3X','4X','5X'];function ord(a,b,arr){let x=arr.indexOf(a),y=arr.indexOf(b);return (x<0?999:x)-(y<0?999:y)||String(a).localeCompare(String(b),'zh',{numeric:true})}function compare(a,b){return String(a.model||'待确认').localeCompare(String(b.model||'待确认'),'zh',{numeric:true})||ord(a.color,b.color,colorOrder)||ord(a.size,b.size,sizeOrder)||a.asin.localeCompare(b.asin)}
function save(){if(embedded){queueCloudSave();return}try{localStorage.setItem(key,JSON.stringify(state));$('storageNotice').classList.add('hide')}catch(e){$('storageNotice').classList.remove('hide');$('storageNotice').textContent='数据已在当前页面更新，但无法写入浏览器存储。请下载备份。'}}let toastTimer;function toast(s){$('toast').textContent=s;$('toast').classList.remove('hide');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hide'),3500)}
function inferred(sku,title){let s=String(sku),model='',color='',size='',pack='';if(/BCCS02/i.test(s))model='3036';else if(/CCS01/i.test(s))model='3037';else if(/SHEER5001/i.test(s))model='1697';else if(/3321/.test(s))model='3321';else if(/TEDTH2125/.test(s))model='2125';else if(/3389|3405/.test(s))model=s.match(/3389|3405/)[0];let m=s.match(/(?:^|[-_])(Nude|Beige|Skin|Black|White|Navy|Pink|Gray|Grey|Dot)(?:[-_]|$)/i);if(m)color=({nude:'肤色',beige:'肤色',skin:'肤色',black:'黑色',white:'白色',navy:'海军蓝',pink:'粉色',gray:'灰色',grey:'灰色',dot:'波点'})[m[1].toLowerCase()];let q=s.match(/(?:\d{4})([FH])(2XL|3XL|XL|S|M|L)$/i);if(q){color=q[1].toUpperCase()==='F'?'肤色':'黑色';size=q[2].toUpperCase()}else {let z=s.match(/[-_](XS|S|M|L|XL|[2-6]XL|[2-6]X)$/i);if(z)size=z[1].toUpperCase()}let p=String(title).match(/\b(\d+)\s*pairs?\b/i);if(p)pack=Number(p[1]);return {model:model||'待确认',color:color||'待确认',size:size||'待确认',pack,note:model?'SKU推断，需核对':'新ASIN待确认'}}
function build(){let all=new Map();function row(a){if(!valid(a))return null;if(!all.has(a))all.set(a,{asin:a,skuSet:new Set(),title:'',sales:null,revenue:null,fba:null,res:0,ship:0,recv:0,work:0,unsell:0,salesConflict:false});return all.get(a)}
for(let x of state.listing){let r=row(norm(get(x,'asin1','asin','ASIN')));if(!r)continue;let sku=get(x,'seller-sku','sku','SKU');if(sku)r.skuSet.add(sku);r.title=get(x,'item-name','product-name','Title')||r.title}
let seenSale=new Map();for(let x of state.sales){let r=row(norm(get(x,'（子）ASIN','(Child) ASIN','Child ASIN','子ASIN')));if(!r)continue;let u=num(get(x,'已订购商品数量','Units Ordered')),v=num(get(x,'已订购商品销售额','Ordered Product Sales'));let sig=u+'|'+v;if(seenSale.has(r.asin)){if(seenSale.get(r.asin)!==sig)r.salesConflict=true;continue}seenSale.set(r.asin,sig);r.sales=u;r.revenue=v;r.title=get(x,'标题','Title')||r.title}
let seenInv=new Set();for(let x of state.inv){let r=row(norm(get(x,'asin','ASIN')));if(!r)continue;let sku=get(x,'sku','SKU');if(sku)r.skuSet.add(sku);r.title=get(x,'product-name','Product Name')||r.title;let k=r.asin+'|'+sku+'|'+get(x,'fnsku','FNSKU')+'|'+get(x,'condition');if(seenInv.has(k))continue;seenInv.add(k);if(get(x,'condition')&&String(get(x,'condition')).toLowerCase()!=='new')continue;r.fba=(r.fba??0)+num(get(x,'afn-fulfillable-quantity'));r.res+=num(get(x,'afn-reserved-quantity'));r.ship+=num(get(x,'afn-inbound-shipped-quantity'));r.recv+=num(get(x,'afn-inbound-receiving-quantity'));r.work+=num(get(x,'afn-inbound-working-quantity'));r.unsell+=num(get(x,'afn-unsellable-quantity'))}
let s=state.settings;return [...all.values()].map(r=>{r.sku=[...r.skuSet].join(' / ');let m=state.map[r.asin]||inferred(r.sku,r.title);Object.assign(r,m);r.model=r.model||'待确认';r.color=r.color||'待确认';r.size=r.size||'待确认';r.pack=num(r.pack)||null;r.daily=r.sales==null||r.salesConflict?null:r.sales/s.days*s.factor;r.cover=r.fba==null||!r.daily?null:r.fba/r.daily;r.coverIncoming=r.cover==null?null:(r.fba+r.ship+r.recv)/r.daily;r.incoming=r.ship+r.recv+(s.working?r.work:0);r.need=r.daily==null||r.fba==null||r.salesConflict?null:Math.max(0,Math.ceil(r.sales*s.factor*s.target/s.days-1e-10)-r.fba-r.incoming);return applySeason(r,s)}).sort(compare)}
let rows=[];function tab(t){active=t;if(t==='strategy')renderStrategy();if(t==='schedule')renderSchedule();for(let s of document.querySelectorAll('main>section'))s.classList.toggle('hide',s.id!==t);for(let b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.dataset.tab===t);if(t==='import'){renderImport();renderHistoryHub()}if(t==='mapping')renderMapping();if(t==='domestic')renderDomestic();if(t==='detail'||t==='replenish')renderTable(t)}$('nav').addEventListener('click',e=>{if(e.target.dataset.tab)tab(e.target.dataset.tab)})
function riskLabel(r){return r.cover==null?r.status:r.kind==='urgent'?'断货风险':'暂无风险'}function needLabel(r){return r.need==null?'数据待核对':r.sales===0?'零销量':r.need>0?'建议补货':'无需补货'}function riskBadge(r){return `<span class="pill ${r.cover==null?'review':r.kind==='urgent'?'urgent':'ok'}">${esc(riskLabel(r))}</span>`}function needBadge(r){return `<span class="pill ${r.need==null||r.sales===0?'review':r.need>0?'need':'ok'}">${esc(needLabel(r))}</span>`}function update(){outboundPick.clear();rows=build();renderSchedule();renderDash();renderTable('detail');renderTable('replenish');renderMapping();renderDomestic();renderImport();renderHistoryHub()}
function renderDash(){let sum=(k)=>rows.reduce((a,r)=>a+(r[k]??0),0),risks=rows.filter(r=>r.kind==='urgent'),needs=rows.filter(r=>r.need>0),reviews=rows.filter(r=>r.salesConflict||r.sales===null||r.fba===null).length;let items=[['统计周期销量（件）',fmt(sum('sales'))],['销售额（USD）','$'+sum('revenue').toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})],['FBA可售（件）',fmt(sum('fba'))],['断货风险 ASIN',risks.length,'red'],['建议补货 ASIN',needs.length,'amber'],['建议补货（件）',fmt(sum('need')),'amber']];$('kpis').innerHTML=items.map(([l,v,c])=>`<div class="kpi"><div class="label">${l}</div><strong class="${c||''}">${v}</strong></div>`).join('');let p=rows.filter(r=>r.kind==='urgent'||r.kind==='need').sort((a,b)=>a.cover-b.cover).slice(0,8);$('priority').innerHTML=p.length?`<div class="tablebox" style="max-height:none;margin-top:10px"><table class="priority-table"><thead><tr><th>规格</th><th class="cover-head">FBA天数<span class="cover-note">仅可售</span></th><th class="cover-head">含在途天数<span class="cover-note">预计</span></th><th>补货件数</th><th>断货风险</th><th>补货建议</th></tr></thead><tbody>${p.map(r=>`<tr><td>${esc(r.model)} · ${esc(r.color)} · ${esc(r.size)}<div class="small">${r.asin}</div></td><td class="cover-now ${r.kind==='urgent'?'red':''}">${fmt(r.cover)}</td><td class="cover-incoming">${fmt(r.coverIncoming)}</td><td><b>${fmt(r.need)}</b></td><td>${riskBadge(r)}</td><td>${needBadge(r)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="green">暂无建议补货商品。</p>';let groups={};for(let r of rows)groups[r.model]=(groups[r.model]||0)+(r.sales||0);let g=Object.entries(groups).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]),max=g[0]?.[1]||1;$('bars').innerHTML=g.map(([m,v])=>`<div class="barrow"><span>${esc(m)}</span><div class="bartrack"><div class="barfill" style="width:${v/max*100}%"></div></div><b style="text-align:right">${fmt(v)}</b></div>`).join('')||'无销量记录';$('dataStatus').innerHTML=`<p>共 <b>${rows.length}</b> 个子ASIN · 有销量 ${rows.filter(r=>r.sales>0).length} 个 · 数据待核对 ${reviews} 个 · 国内库存 ${fmt(domesticRows().reduce((a,r)=>a+num(r.qty),0))} 双</p><div class="small">${Object.values(state.names).map(esc).join(' ｜ ')}<br>销量周期：${state.settings.days}天；目标库存：${state.settings.target}天；到仓周期：${state.settings.lead}天。${state.updated?' 最近更新：'+esc(state.updated):' 当前已载入初始报表。'}</div>`;$('ruleText').textContent=`${state.settings.days}天销量 · ${state.settings.target}天目标 · ${state.settings.lead}天到仓 · 系数 ${state.settings.factor}`}
function initTools(t){$(t+'Tools').innerHTML=`<input type="search" id="${t}Search" placeholder="搜索 ASIN / 型号 / SKU" oninput="renderTable('${t}')"><select id="${t}Model" onchange="renderTable('${t}')"><option value="">全部型号</option></select><select id="${t}Color" onchange="renderTable('${t}')"><option value="">全部颜色</option></select><select id="${t}Status" onchange="renderTable('${t}')"><option value="">全部断货状态</option><option value="urgent">断货风险</option><option value="safe">暂无风险</option><option value="review">数据待核对 / 零销量</option></select><select id="${t}Need" aria-label="补货建议" onchange="renderTable('${t}')"><option value="">全部补货建议</option><option value="need">建议补货</option><option value="none">无需补货</option><option value="review">数据待核对 / 零销量</option></select><button class="right" onclick="exportTable('${t}')">导出当前清单 CSV</button>`}initTools('detail');initTools('replenish');function options(id,values,label){let el=$(id),old=el.value;el.innerHTML=`<option value="">${label}</option>`+values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');el.value=values.includes(old)?old:''}function filtered(t){let q=$(t+'Search').value.toLowerCase().trim(),m=$(t+'Model').value,c=$(t+'Color').value,s=$(t+'Status').value,n=$(t+'Need').value;return rows.filter(r=>(t!=='replenish'||r.kind==='urgent'||r.need>0)&&(!m||r.model===m)&&(!c||r.color===c)&&(!s||(s==='urgent'?r.kind==='urgent':s==='safe'?r.cover!=null&&r.kind!=='urgent':r.cover==null))&&(!n||(n==='need'?r.need>0:n==='none'?r.need===0&&r.sales>0:r.need==null||r.sales===0))&&(!q||[r.asin,r.sku,r.model,r.color,r.size].join(' ').toLowerCase().includes(q)))}
// Supply allocation operates on a verified SKU match and never changes the shared FBA calculation.
// All factory/warehouse quantities below are physical pairs, not Amazon selling packs.
let reportCache=null,reportId='',excludedPlan=new Set();
function reportReference(){
 if(reportCache===state.inv&&reportId)return reportId;
 let h=2166136261;const raw=JSON.stringify(state.inv);
 for(let i=0;i<raw.length;i++){h^=raw.charCodeAt(i);h=Math.imul(h,16777619)}
 reportCache=state.inv;reportId='inv-'+(h>>>0).toString(16).padStart(8,'0');return reportId
}
function supplyAllocation(r){
 const no=label=>({label,product:null,need:r.need!=null&&r.pack?r.need*r.pack:null,stock:null,shipped:null,ready:null,pending:null,buy:null});
 if(!embedded)return no('请在 Amazon Supply 查看');
 if(!linkedReady)return no('库存未同步');
 const skus=[...new Set([...r.skuSet].map(x=>String(x).trim().toUpperCase()).filter(Boolean))];
 if(skus.length!==1)return no('SKU 未确认或同ASIN多SKU');
 const matches=linkedCatalog.filter(p=>String(p.asin||'').toUpperCase()===r.asin&&String(p.sku||'').trim().toUpperCase()===skus[0]);
 if(matches.length!==1)return no(matches.length?'商品档案重复':'未匹配商品档案');
 const p=matches[0],pack=r.pack,stock=p.qty;
 if(!Number.isSafeInteger(stock)||stock<0)return no('国内库存待核对');
 if(!Number.isInteger(pack)||pack<1||pack>20)return {...no('每包双数待确认'),product:p,stock};
 if(r.need==null)return {...no('FBA或销量数据待核对'),product:p,stock};
 const need=r.need*pack,pending=Number(p.pending_qty||0);
 if(!Number.isSafeInteger(need)||!Number.isSafeInteger(pending)||pending<0)return no('数量待核对');
 const shipped=Math.min(need,Math.floor(Number(p.shipped_refs?.[reportReference()]||0)/pack)*pack),remaining=need-shipped;
 const ready=Math.min(remaining,Math.floor(stock/pack)*pack),buy=Math.max(0,remaining-stock-pending);
 let label=need===0?(r.kind==='urgent'?'核对在途时效':'无需补货'):remaining===0?'本报表已出库':ready>0&&buy>0?'发货 + 工厂采购':buy>0?'需工厂采购':ready>0?'仓库可直接发货':pending>0?'等待已下厂到货':'库存零散待凑套';
 if(buy===0&&remaining>ready&&pending>0&&ready>0)label='发货 + 等待工厂';
 return {label,product:p,need,stock,shipped,ready,pending,buy}
}
function renderSupplyPlan(list){
 const box=$('supplyPlan');if(!embedded)return;box.classList.remove('hide');
 const lines=list.map(r=>({r,a:supplyAllocation(r)})),picked=lines.filter(x=>!excludedPlan.has(x.r.asin));
 const sum=k=>picked.reduce((n,x)=>n+(x.a[k]??0),0),act=x=>x.a.ready>0||x.a.buy>0;
 const count=lines.filter(x=>x.r.need>0&&(x.a.buy==null||x.a.ready==null)).length;
 const pill=a=>a.buy>0?'need':a.ready>0?'ok':'review';
 box.innerHTML=`<div class="panel" style="padding:14px;margin:0;border-color:#d6e4f5;background:#f9fbfe"><h2>发货与采购分配</h2><div class="small">${esc(linkedInfo)} · 按双分配，先用国内现货，再扣未入库采购。</div>
 <div class="coverage-guide"><div><b>可直接发货：${fmt(sum('ready'))} 双</b>已选SKU，当前可组成完整销售包装</div><div><b>新下厂采购：${fmt(sum('buy'))} 双</b>扣减国内现货及已下厂未入库数量</div><div><b>待核对：${count} 个 ASIN</b>缺少精确匹配、可用库存或每包双数时不自动分配</div></div>
 <div class="toolbar"><button onclick="requestSupplyStock(true)">核对最新云端库存</button><button onclick="selectPlanRows(true)">全选当前清单</button><button onclick="selectPlanRows(false)">取消全选</button><button class="primary" onclick="openSupplyPlan('outbound')" ${sum('ready')?'':'disabled'}>转多SKU出库单</button><button class="primary" onclick="openSupplyPlan('purchase')" ${sum('buy')?'':'disabled'}>转工厂采购单</button><button class="right" onclick="exportSupplyPlan()">导出补货分配 CSV</button></div>
 <div class="tablebox" style="max-height:340px"><table><thead><tr><th>选择</th><th>型号</th><th>颜色 / 尺码</th><th>ASIN / SKU</th><th>基准 → 预测（件/日）</th><th>最晚发货</th><th>补货需求（双）</th><th>国内可用（双）</th><th>本报表已出库（双）</th><th>可直接发货（双）</th><th>已下厂未入库（双）</th><th>新采购（双）</th><th>执行建议</th></tr></thead><tbody>${lines.map(({r,a})=>`<tr><td><input type="checkbox" aria-label="选择 ${esc(r.asin)}" ${excludedPlan.has(r.asin)?'':'checked'} ${act({a})?'':'disabled'} onchange="setPlanRow('${r.asin}',this.checked)"></td><td><b>${esc(r.model)}</b></td><td>${esc(r.color)} / ${esc(r.size)}</td><td>${r.asin}<div class="small">${esc(r.sku)}</div></td><td>${fmt(r.daily)} → ${fmt(r.fc.demand/state.settings.target)}<div class="small">${esc(r.fc.label)}</div></td><td class="${r.fc.shipBy!=null&&r.fc.shipBy<=today()?"red":""}">${deadline(r.fc.shipBy)}</td><td>${fmt(a.need)}<div class="small">${r.pack&&r.fc.delta?"较固定 "+signed(r.fc.delta*r.pack):""}</div></td><td>${fmt(a.stock)}</td><td>${fmt(a.shipped)}</td><td class="green"><b>${fmt(a.ready)}</b></td><td>${fmt(a.pending)}</td><td class="amber"><b>${fmt(a.buy)}</b></td><td><span class="pill ${pill(a)}">${esc(a.label)}</span></td></tr>`).join('')||'<tr><td colspan="13">暂无需处理商品</td></tr>'}</tbody></table></div>
 <div class="small" style="margin-top:8px">已出库仅扣除通过本批补货报表生成的出库记录；更换 FBA 报表后请核对新在途是否已入账。国内库存零散余数可参与后续凑套，但不可直接整套发货。两种操作均先打开草稿，确认保存才会生成单据。</div></div>`
}
function setPlanRow(asin,checked){if(checked)excludedPlan.delete(asin);else excludedPlan.add(asin);renderSupplyPlan(filtered('replenish'))}
function selectPlanRows(checked){for(const r of filtered('replenish')){if(checked)excludedPlan.delete(r.asin);else excludedPlan.add(r.asin)}renderSupplyPlan(filtered('replenish'))}
function openSupplyPlan(action,explicitRows){
 if(!embedded||!['outbound','purchase'].includes(action))return;
 const field=action==='outbound'?'ready':'buy',items=(explicitRows||filtered('replenish').filter(r=>!excludedPlan.has(r.asin))).map(r=>({r,a:supplyAllocation(r)})).filter(x=>x.a[field]>0).map(({r,a})=>({product_id:a.product.product_id,asin:r.asin,sku:a.product.sku,pack:r.pack,quantity:a[field],need_pairs:a.need}));
 if(!items.length)return toast('没有选中的可执行数量');
 if(items.length>120)return toast('每次最多120个SKU，请按型号筛选后执行');
 parent.postMessage({type:'asw-restock-plan-open',scope,action,report_ref:reportReference(),items},location.origin);
 toast('正在核对当前店铺云端数据…')
}
function exportSupplyPlan(){csvOut('国内发货与工厂采购分配.csv',[['型号','颜色','尺码','子ASIN','SKU','每包双数','FBA补货需求（件）','补货需求（双）','国内可用（双）','本报表已出库（双）','可直接发货（双）','已下厂未入库（双）','新采购（双）','执行建议'],...filtered('replenish').map(r=>{const a=supplyAllocation(r);return [r.model,r.color,r.size,r.asin,r.sku,r.pack,r.need,a.need,a.stock,a.shipped,a.ready,a.pending,a.buy,a.label]})])}

// Explicit picks in the detail list are independent of the warehouse/purchase allocation.
const outboundPick=new Map();
function outboundLine(r){
 const a=supplyAllocation(r);
 return {r,a,key:JSON.stringify([a.product?.product_id,a.product?.sku,r.pack,a.need,a.ready])}
}
function outboundCell(r){
 const {a}=outboundLine(r),ok=a.ready>0;
 return '<td class="obCell"><label title="'+esc(a.label)+'"><input type="checkbox" data-pick="'+esc(r.asin)+'" aria-label="出库选择 '+esc(r.asin)+'" '+(ok?'':'disabled')+' onchange="toggleOutboundPick(this)"><span>'+(ok?fmt(a.ready)+' 双':esc(a.label))+'</span></label></td>'
}
function toggleOutboundPick(el){
 const r=rows.find(x=>x.asin===el.dataset.pick);
 if(!r)return;
 const line=outboundLine(r);
 if(el.checked&&line.a.ready>0)outboundPick.set(r.asin,line.key);else outboundPick.delete(r.asin);
 paintOutboundPick();
}
function changeOutboundPick(all){
 if(!all)outboundPick.clear();
 else for(const r of filtered('replenish')){const line=outboundLine(r);if(line.a.ready>0)outboundPick.set(r.asin,line.key)}
 paintOutboundPick();
}
function paintOutboundPick(){
 const bar=$('obActions');if(!bar||!embedded)return;
 const visible=new Set(filtered('replenish').map(r=>r.asin)),chosen=[],available=[];
 for(const r of rows){
  if(!visible.has(r.asin)&&!outboundPick.has(r.asin))continue;
  const line=outboundLine(r);
  if(visible.has(r.asin)&&line.a.ready>0)available.push(r.asin);
  if(outboundPick.has(r.asin)&&line.a.ready>0&&outboundPick.get(r.asin)===line.key)chosen.push(line);
 }
 if(chosen.length!==outboundPick.size){outboundPick.clear();for(const x of chosen)outboundPick.set(x.r.asin,x.key);toast('库存或商品有变化，已取消相关勾选，请重新核对')}
 const hidden=chosen.filter(x=>!visible.has(x.r.asin)).length;
 for(const el of $('replenishTable').querySelectorAll('[data-pick]')){
  el.checked=outboundPick.has(el.dataset.pick);
  el.closest('tr').classList.toggle('obChosen',el.checked);
 }
 $('obCount').textContent='已选 '+chosen.length+' 个 SKU · '+fmt(chosen.reduce((n,x)=>n+x.a.ready,0))+' 双'+(hidden?'（含筛选外 '+hidden+' 项）':'');
 $('obAdd').disabled=!chosen.length;
 $('obAll').disabled=!available.length||available.every(k=>outboundPick.has(k));
 $('obClear').disabled=!chosen.length;
 return {chosen,hidden};
}
function addOutboundPick(){
 const count=outboundPick.size,res=paintOutboundPick();
 if(!res||!res.chosen.length||res.chosen.length!==count)return;
 if(res.hidden&&!confirm('已选 '+count+' 个 SKU，其中 '+res.hidden+' 个不在当前筛选内。全部加入出库草稿？'))return;
 openSupplyPlan('outbound',res.chosen.map(x=>x.r));
}
if(embedded){
 $('replenishTable').insertAdjacentHTML('beforebegin','<div id="obActions" class="toolbar"><strong>补货明细</strong><button id="obAll" onclick="changeOutboundPick(true)">全选当前可发</button><button id="obClear" onclick="changeOutboundPick(false)">清空选择</button><b id="obCount" class="right" aria-live="polite"></b><button class="primary" id="obAdd" onclick="addOutboundPick()" disabled>加入出库单</button></div>');
 restockStyle.textContent+='#obActions{padding:12px;background:#f1f6ff;border:1px solid #d8e5fa;border-radius:10px;gap:10px;margin-bottom:8px}#obCount{color:#164da5;font-size:14px}#obActions button:disabled{opacity:.52;cursor:default}#replenishTable .obCell{position:sticky;left:0;background:white;z-index:1;border-right:1px solid #dce4ed;text-align:left}#replenishTable th.obCell{background:#edf2f8;z-index:3}#replenishTable .obCell label{display:flex;align-items:center;gap:6px;color:#08775c;cursor:pointer;font-weight:650}#replenishTable .obCell input{width:17px;height:17px;accent-color:#175ad1;cursor:pointer}#replenishTable .obCell input:disabled+span{color:#68798c;font-size:11px;font-weight:400;max-width:95px;white-space:normal}#replenishTable tr.obChosen td{background:#eaf3ff}';
}
function renderTable(t){options(t+'Model',[...new Set(rows.map(r=>r.model))],'全部型号');options(t+'Color',[...new Set(rows.map(r=>r.color))].sort((a,b)=>ord(a,b,colorOrder)),'全部颜色');let a=filtered(t);if(t==='replenish')renderSupplyPlan(a);let headers=['型号','颜色','尺码','ASIN','每包双数','销量（件）','销量（双）','基准件/日','预测件/日','FBA可售','预留','在途/接收','处理中','当前FBA天数','含在途天数','补货（件）','补货（双）','断货风险','补货建议','SKU'];let prev='',picking=embedded&&t==='replenish';$(t+'Table').innerHTML=`<table><thead><tr>${picking?'<th class="obCell">选择 / 可发量</th>':''}${headers.map(h=>h==='当前FBA天数'?`<th class="cover-head">${h}<span class="cover-note">仅可售</span></th>`:h==='含在途天数'?`<th class="cover-head">${h}<span class="cover-note">预计覆盖</span></th>`:`<th>${h}</th>`).join('')}</tr></thead><tbody>${a.map(r=>{let grp=prev!==r.model+'|'+r.color;prev=r.model+'|'+r.color;return `<tr class="${grp?'group':''}">${picking?outboundCell(r):''}<td><b>${esc(r.model)}</b></td><td>${esc(r.color)}</td><td>${esc(r.size)}</td><td><button class="edit" onclick="editMap('${r.asin}')">${r.asin}</button></td><td>${fmt(r.pack)}</td><td>${fmt(r.sales)}</td><td>${fmt(r.sales!=null&&r.pack?r.sales*r.pack:null)}</td><td>${fmt(r.daily)}</td><td>${fmt(r.fc.demand==null?null:r.fc.demand/state.settings.target)}</td><td>${fmt(r.fba)}</td><td>${fmt(r.fba==null?null:r.res)}</td><td>${fmt(r.fba==null?null:r.ship+r.recv)}</td><td>${fmt(r.fba==null?null:r.work)}</td><td class="cover-now ${r.kind==='urgent'?'red':''}">${fmt(r.cover)}</td><td class="cover-incoming">${fmt(r.coverIncoming)}</td><td><b class="${r.need>0?'amber':''}">${fmt(r.need)}</b></td><td>${fmt(r.need!=null&&r.pack?r.need*r.pack:null)}</td><td class="status-cell">${riskBadge(r)}</td><td class="status-cell">${needBadge(r)}</td><td class="small">${esc(r.sku)}</td></tr>`}).join('')}</tbody></table>`;if(picking)paintOutboundPick();$(t+'Count').textContent=`显示 ${a.length} 个 ASIN · 断货风险 ${a.filter(r=>r.kind==='urgent').length} 个 · 建议补货 ${a.filter(r=>r.need>0).length} 个 / ${fmt(a.reduce((v,r)=>v+(r.need??0),0))} 件（缺失数据不计入）`}
function download(name,body,type='text/csv;charset=utf-8'){let u=URL.createObjectURL(new Blob([body],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000)}function csvOut(name,a){let safe=x=>{let s=String(x??'');if(/^[=+@\-]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};download(name,'\uFEFF'+a.map(r=>r.map(safe).join(',')).join('\r\n'))}function exportTable(t){csvOut((t==='detail'?'型号库存明细':'补货执行清单')+'.csv',[['型号','颜色','尺码','ASIN','SKU','每包双数','销量件数','销量双数','日均件数','FBA可售','预留','在途已发货','接收中','处理中','当前FBA可售天数','含在途预计覆盖天数','建议补货件数','建议补货双数','断货风险','补货建议','策略','预测日均件','相对固定方案变化件','最晚发货','最晚下单'],...filtered(t).map(r=>[r.model,r.color,r.size,r.asin,r.sku,r.pack,r.sales,r.pack&&r.sales!=null?r.pack*r.sales:'',r.daily==null?'':r.daily.toFixed(2),r.fba,r.fba==null?'':r.res,r.fba==null?'':r.ship,r.fba==null?'':r.recv,r.fba==null?'':r.work,r.cover==null?'':r.cover.toFixed(1),r.coverIncoming==null?'':r.coverIncoming.toFixed(1),r.need,r.need!=null&&r.pack?r.need*r.pack:'',riskLabel(r),needLabel(r),r.fc.label,r.fc.demand==null?null:r.fc.demand/state.settings.target,r.fc.delta,deadline(r.fc.shipBy),deadline(r.fc.orderBy)])])}
function renderMapping(){let q=$('mapSearch').value.toLowerCase(),only=$('mapMissing').checked;let a=rows.filter(r=>(!q||[r.asin,r.model,r.color,r.size,r.sku].join(' ').toLowerCase().includes(q))&&(!only||[r.model,r.color,r.size].some(x=>x.includes('待确认'))||!r.pack||/推断|待确认|需核对/.test(r.note||'')));$('mapTable').innerHTML=`<table><thead><tr><th>型号</th><th>颜色</th><th>尺码</th><th>ASIN</th><th>每包双数</th><th>SKU</th><th>映射依据</th><th>操作</th></tr></thead><tbody>${a.map(r=>`<tr><td>${esc(r.model)}</td><td>${esc(r.color)}</td><td>${esc(r.size)}</td><td>${r.asin}</td><td>${fmt(r.pack)}</td><td>${esc(r.sku)}</td><td class="small">${esc(r.note)}</td><td><button class="edit" onclick="editMap('${r.asin}')">编辑</button></td></tr>`).join('')}</tbody></table>`}function modal(html){$('modalContent').innerHTML=html;$('modal').classList.remove('hide')}function closeModal(){$('modal').classList.add('hide')}function editMap(a){let r=rows.find(x=>x.asin===a);modal(`<h2>编辑 ASIN 档案</h2><p class="small">${a} · ${esc(r.sku)}</p><label>工厂型号<input id="em" value="${esc(r.model)}"></label><label>颜色<input id="ec" value="${esc(r.color)}"></label><label>尺码<input id="es" value="${esc(r.size)}"></label><label>每销售包装双数<input type="number" min="1" step="1" id="ep" value="${r.pack||''}"></label><div class="toolbar"><button class="primary" onclick="commitMap('${a}')">保存</button><button onclick="closeModal()">取消</button></div>`)}function commitMap(a){let p=$('ep').value;if(p&&(!Number.isInteger(Number(p))||Number(p)<1)){toast('包装双数应为正整数');return}state.map[a]={model:$('em').value.trim()||'待确认',color:$('ec').value.trim()||'待确认',size:$('es').value.trim().toUpperCase()||'待确认',pack:p?Number(p):'',note:'人工确认'};save();closeModal();update();toast('ASIN规格已保存')}function exportMapping(){csvOut('ASIN规格档案.csv',[['ASIN','型号','颜色','尺码','每包双数','SKU','依据'],...rows.map(r=>[r.asin,r.model,r.color,r.size,r.pack,r.sku,r.note])])}
function renderDomestic(){let a=domesticRows().map((r,i)=>({...r,i,asin:r.asin||''})).sort(compare);$('linkedStockStatus').textContent=manualDomestic?'当前显示本机手工库存，与正式库存分开。':linkedInfo;$('manualAdd').classList.toggle('hide',!manualDomestic);$('domesticMode').textContent=manualDomestic?'返回供应链库存':'查看本机手工库存';$('domesticTotal').textContent='总计 '+fmt(a.reduce((v,r)=>v+num(r.qty),0))+' 双';$('domesticTable').innerHTML=`<table><thead><tr><th>型号</th><th>颜色</th><th>尺码</th><th>对应ASIN</th><th>国内库存（双）</th><th>操作</th></tr></thead><tbody>${a.map(r=>`<tr><td>${esc(r.model)}</td><td>${esc(r.color)}</td><td>${esc(r.size)}</td><td>${esc(r.asin||rows.filter(x=>x.model===r.model&&x.color===r.color&&x.size===r.size).map(x=>x.asin).join(' / ')||'未匹配')}</td><td>${fmt(r.qty)}</td><td>${manualDomestic?`<button class="edit" onclick="editDomestic(${r.i})">编辑</button> <button class="edit" onclick="delDomestic(${r.i})">删除</button>`:"只读"}</td></tr>`).join('')}</tbody></table>`}function addDomestic(){if(manualDomestic)editDomestic(-1)}function editDomestic(i){if(!manualDomestic)return;let r=state.domestic[i]||{model:'',color:'',size:'',qty:0};modal(`<h2>国内库存规格</h2><label>型号<input id="dm" value="${esc(r.model)}"></label><label>颜色<input id="dc" value="${esc(r.color)}"></label><label>尺码<input id="ds" value="${esc(r.size)}"></label><label>库存双数<input type="number" min="0" step="1" id="dq" value="${r.qty}"></label><div class="toolbar"><button class="primary" onclick="commitDomestic(${i})">保存</button><button onclick="closeModal()">取消</button></div>`)}function commitDomestic(i){if(!manualDomestic)return;let r={model:$('dm').value.trim(),color:$('dc').value.trim(),size:$('ds').value.trim().toUpperCase(),qty:Number($('dq').value)};if(!r.model||!r.color||!r.size||!Number.isInteger(r.qty)||r.qty<0){toast('请填写有效型号、颜色、尺码及非负整数库存');return}if(state.domestic.some((x,j)=>j!==i&&x.model===r.model&&x.color===r.color&&x.size===r.size)){toast('该规格已经存在，请编辑原记录');return}if(i<0)state.domestic.push(r);else state.domestic[i]=r;save();closeModal();update()}function delDomestic(i){if(!manualDomestic)return;if(confirm('删除该库存规格？')){state.domestic.splice(i,1);save();update()}}function exportDomestic(){csvOut('国内库存.csv',[['型号','颜色','尺码','库存双数'],...domesticRows().map(r=>[r.model,r.color,r.size,r.qty])])}
const TYPES={sales:['子ASIN销量报告','业务报告 · 按子商品'],inv:['FBA库存报告','管理亚马逊物流库存'],listing:['在售商品报告','ASIN与SKU对应资料']};function renderImport(){for(let k of ['days','target','lead','factor'])$(k).value=state.settings[k];$('working').checked=state.settings.working;$('uploads').innerHTML=Object.entries(TYPES).map(([k,[title,desc]])=>`<div class="drop" data-kind="${k}"><div><b>${title}</b><div class="small">${desc}</div></div><div class="filename ${pending[k]?'green':'small'}">${pending[k]?'待应用：'+esc(displayReportName(pending[k].name))+'（'+pending[k].rows.length+'行）':'当前：'+esc(displayReportName(state.names[k]||'未导入'))+'（'+state[k].length+'行）'}</div><button onclick="$('file-${k}').click()">选择文件 / 拖入此处</button><input id="file-${k}" type="file" accept=".csv,.txt,.xlsx,.tsv" class="hide" onchange="selectFile('${k}',this.files[0])"></div>`).join('');for(let d of document.querySelectorAll('.drop')){d.ondragover=e=>{e.preventDefault();d.classList.add('drag')};d.ondragleave=()=>d.classList.remove('drag');d.ondrop=e=>{e.preventDefault();d.classList.remove('drag');selectFile(d.dataset.kind,e.dataTransfer.files[0])}}$('apply').disabled=Object.keys(pending).length!==3;const summary=$('compactPolicySummary');if(summary)summary.textContent=state.settings.days+'天销量 · '+state.settings.target+'天目标 · '+state.settings.lead+'天到仓 · ×'+state.settings.factor}
function parseText(s){s=s.replace(/^\uFEFF/,'');let first=s.split(/\r?\n/)[0],sep=first.includes('\t')?'\t':',';let rows=[],r=[],v='',q=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++}else if(q||v==='')q=!q;else v+=c}else if(!q&&c===sep){r.push(v);v=''}else if(!q&&(c==='\r'||c==='\n')){if(c==='\r'&&s[i+1]==='\n')i++;r.push(v);if(r.some(x=>x!==''))rows.push(r);r=[];v=''}else v+=c}if(q)throw Error('CSV引号未闭合');r.push(v);if(r.some(x=>x!==''))rows.push(r);return rows}
async function parseXlsx(buf){let a=new Uint8Array(buf),dv=new DataView(buf),u16=i=>dv.getUint16(i,true),u32=i=>dv.getUint32(i,true),end=-1;for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(u32(i)===0x06054b50){end=i;break}if(end<0)throw Error('不是有效的XLSX文件');let pos=u32(end+16),n=u16(end+10),files=new Map(),dec=new TextDecoder();for(let i=0;i<n;i++){if(u32(pos)!==0x02014b50)throw Error('XLSX目录损坏');let method=u16(pos+10),size=u32(pos+20),nl=u16(pos+28),el=u16(pos+30),cl=u16(pos+32),off=u32(pos+42),name=dec.decode(a.slice(pos+46,pos+46+nl));files.set(name,{method,size,off});pos+=46+nl+el+cl}async function read(name){let f=files.get(name);if(!f)return '';let p=f.off;if(u32(p)!==0x04034b50)throw Error('XLSX条目损坏');let start=p+30+u16(p+26)+u16(p+28),data=a.slice(start,start+f.size);if(f.method===0)return dec.decode(data);if(f.method!==8)throw Error('不支持该XLSX压缩方式');if(typeof DecompressionStream==='undefined')throw Error('浏览器不支持XLSX解压，请改用CSV或新版Chrome/Edge');let stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return await new Response(stream).text()}let xml=s=>new DOMParser().parseFromString(s,'application/xml'),tags=(el,t)=>Array.from(el.getElementsByTagNameNS('*',t)),texts=(el,t)=>tags(el,t).map(x=>x.textContent).join('');let shared=await read('xl/sharedStrings.xml'),ss=shared?tags(xml(shared),'si').map(x=>texts(x,'t')):[];let book=xml(await read('xl/workbook.xml')),sheet=tags(book,'sheet')[0];let relid=sheet?.getAttribute('r:id')||sheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),rels=xml(await read('xl/_rels/workbook.xml.rels')),target=tags(rels,'Relationship').find(x=>x.getAttribute('Id')===relid)?.getAttribute('Target');let path=target?(target.startsWith('/')?target.slice(1):'xl/'+target):'xl/worksheets/sheet1.xml',raw=await read(path);if(!raw)throw Error('找不到工作表');return tags(xml(raw),'row').map(r=>{let out=[];for(let c of tags(r,'c')){let ref=c.getAttribute('r')||'A1',i=0;for(let ch of ref.match(/^[A-Z]+/)[0])i=i*26+ch.charCodeAt(0)-64;let typ=c.getAttribute('t'),v=texts(c,'v');out[i-1]=typ==='s'?ss[Number(v)]||'':typ==='inlineStr'?texts(c,'t'):v}return out})}
function normalizeRows(a,k){let required={sales:[['（子）ASIN','(Child) ASIN','Child ASIN','子ASIN'],['已订购商品数量','Units Ordered']],inv:[['asin','ASIN'],['afn-fulfillable-quantity']],listing:[['asin1','asin','ASIN'],['seller-sku','sku','SKU']]}[k],header=-1,heads;for(let i=0;i<Math.min(10,a.length);i++){let h=Array.from(a[i],x=>String(x??'').trim());if(required.every(g=>g.some(x=>h.includes(x)))){header=i;heads=h;break}}if(header<0)throw Error('报表字段不符合此类型，请检查是否选择正确报表');let idkeys=required[0],out=[];for(let r of a.slice(header+1)){let x={};heads.forEach((h,i)=>{if(h)x[h]=String(r[i]??'').trim()});let a=norm(get(x,...idkeys));if(valid(a)){let count=k==='sales'?get(x,'已订购商品数量','Units Ordered'):k==='inv'?get(x,'afn-fulfillable-quantity'):'';if(k==='sales'&&(count===''||!/^\d[\d,]*$/.test(String(count))))throw Error('存在非数字销量：'+a);if(k==='inv'&&count!==''&&!/^\d[\d,]*$/.test(String(count)))throw Error('存在非数字库存：'+a);out.push(x)}}if(!out.length)throw Error('未找到有效ASIN记录');return out}
async function selectFile(k,f){if(!f)return;delete pending[k];renderImport();try{let buf=await f.arrayBuffer(),a;if(/\.xlsx$/i.test(f.name))a=await parseXlsx(buf);else{let s=new TextDecoder('utf-8').decode(buf);if(s.includes('\uFFFD'))s=new TextDecoder('gb18030').decode(buf);a=parseText(s)}let r=normalizeRows(a,k);pending[k]={name:f.name,rows:r};$('importMsg').classList.add('hide');renderImport();toast('已识别 '+f.name+'：'+r.length+' 行')}catch(e){$('importMsg').classList.remove('hide');$('importMsg').textContent=f.name+'：'+e.message;renderImport()}}function applyImports(){if(Object.keys(pending).length!==3){toast('请先选择全部三份报告');return}for(let k of Object.keys(TYPES)){state[k]=pending[k].rows;state.names[k]=pending[k].name}delete state.historyEnd;delete state.restoredReports;state.updated=new Date().toLocaleString('zh-CN');pending={};save();update();tab('dash');toast('报表已更新，销量截止日默认昨天，请在数据导入核对')}function cancelImports(){pending={};$('importMsg').classList.add('hide');renderImport()}function saveSettings(){let v={days:Number($('days').value),target:Number($('target').value),lead:Number($('lead').value),factor:Number($('factor').value),working:$('working').checked};if(!['days','target','lead'].every(k=>Number.isInteger(v[k])&&v[k]>=1&&v[k]<=365)||!Number.isFinite(v.factor)||v.factor<.1||v.factor>5||v.target<v.lead){toast('天数须为1–365整数，目标天数不小于到仓周期，系数0.1–5');return}if(!saveSharedPolicy(v)){toast('共享策略未保存');return}save();update();toast(embedded?'本店策略已应用，正在确认云端保存':'共享补货策略已保存')}function backup(){download('Amazon补货系统备份.json',JSON.stringify(state),'application/json')}async function restoreBackup(input){try{let s=JSON.parse(await input.files[0].text());if(!['sales','inv','listing','domestic'].every(k=>Array.isArray(s[k]))||!s.map||!s.settings||!s.names||!['days','target','lead','factor'].every(k=>Number.isFinite(s.settings[k])&&s.settings[k]>0))throw Error('备份格式无效');if(confirm('恢复备份将替换当前店铺报表及手工库存。主工作台也会恢复有效补货参数。确定继续？')){s.settings=embedded&&validPolicy(s.settings)?cleanPolicy(s.settings):clone(state.settings);state=s;pending={};save();update();toast(embedded?'备份已应用，等待云端保存确认':'备份已恢复，共享策略保持不变')}}catch(e){toast('恢复失败：'+e.message)}finally{input.value=''}}function resetSeed(){if(confirm('清空当前店铺报表及编辑数据，补货参数保留。云端历史版本不会删除。是否继续？')){let policy=clone(state.settings);state=clone(SEED);state.settings=policy;pending={};save();update();toast(embedded?'已清空当前报表，等待云端保存确认':'已清空当前报表，共享策略保持不变')}}function toggleDomesticMode(){manualDomestic=!manualDomestic;renderDomestic();renderDash()}
function requestSupplyStock(force=false){if(!embedded)return;
 if(force){linkedInfo='正在同步当前店铺库存…';renderDomestic();renderSupplyPlan(filtered('replenish'))}
 parent.postMessage({type:'asw-restock-stock-request',scope,force:!!force},location.origin);
}
function importLegacyRestock(){if(!embedded)return;
 try{
  const raw=localStorage.getItem('amazon-restock-v1');
  if(!raw){toast('本浏览器没有旧工作台数据，请使用备份恢复');return}
  const next=JSON.parse(raw);
  if(!['sales','inv','listing','domestic'].every(k=>Array.isArray(next[k]))||!next.map||!next.settings||!next.names||!['days','target','lead','factor'].every(k=>Number.isFinite(next.settings[k])&&next.settings[k]>0))throw Error('旧数据格式无效');
  if(!confirm('确认旧工作台的报表全部属于当前选中的店铺？导入将替换本店铺补货报表和手工库存，共享策略保持不变，原工作台数据不会删除。建议先下载当前备份。'))return;
  next.settings=clone(state.settings);state=next;pending={};save();update();toast('旧数据已复制到当前店铺，共享策略保持不变');
 }catch(e){toast('导入失败：'+e.message)}
}
window.addEventListener('message',e=>{
 if(!embedded||e.source!==parent||e.origin!==location.origin||e.data?.scope!==scope||e.data?.type!=='asw-restock-stock')return;
 const d=e.data;
 if(d.error){linkedInfo='库存同步失败：'+String(d.error)+'；保留之前的库存快照。';linkedFresh=false;renderDomestic();renderTable('replenish');return}
 if(!d.available){linkedInfo='当前店铺库存尚未读取，请点击同步最新国内库存。';linkedReady=false;renderDomestic();renderTable('replenish');return}
 linkedCatalog=Array.isArray(d.rows)?d.rows:[];linkedDomestic=linkedCatalog.filter(r=>Number.isSafeInteger(r.qty)&&r.qty>=0);linkedFresh=!!d.fresh;
 linkedReady=true;linkedInfo=(d.fresh?'已读取云端库存':'上次同步的库存快照')+(d.time?' · '+d.time:'')+' · '+linkedDomestic.length+' 个 SKU · 只读';
 renderDomestic();renderDash();renderTable('replenish');renderSchedule();
});

// Calendar forecasting. All input sales and forecast quantities are selling units.
const DAY=86400000, iso=d=>new Date(d*DAY).toISOString().slice(0,10);
function dayOf(x){const d=Date.parse(x+'T00:00:00Z')/DAY;return Number.isInteger(d)&&iso(d)===x?d:null}
function today(){const n=new Date();return Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/DAY}
const monthAt=d=>new Date(d*DAY).getUTCMonth();
const seasonKeys=r=>['a:'+r.asin,'c:'+JSON.stringify([r.model,r.color]),'m:'+r.model,'*'];
const rulesFor=()=>state.seasons||{};
function validRule(p){
 return p&&['flat','step','month','auto'].includes(p.mode)&&Number.isInteger(p.prod)&&p.prod>=0&&p.prod<=365&&Number.isInteger(p.buffer)&&p.buffer>=0&&p.buffer<=90&&Number.isInteger(p.box)&&p.box>=0&&p.box<=100000&&Array.isArray(p.months)&&p.months.length===12&&[p.rate,...p.months].every(n=>Number.isFinite(n)&&n>=0.1&&n<=5)&&dayOf(p.start)!=null&&(!p.end||dayOf(p.end)>=dayOf(p.start)&&dayOf(p.end)!=null)
}
function getRule(r){return seasonKeys(r).map(k=>rulesFor()[k]).find(validRule)}

function monthBack(d,n){
 const dt=new Date(d*DAY);
 return new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()-n,1)).toISOString().slice(0,7)
}
function monthDays(m){const d=dayOf(m+'-01');if(d==null)return 0;const dt=new Date(d*DAY);return (Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,1)/DAY)-d}
function monthlyCurve(id,end){
 const sums=Array(12).fill(0),days=sums.slice();let count=0;
 for(const [month,report] of Object.entries(state.monthlyHistory||{})){
  const d=dayOf(month+'-01'),n=monthDays(month),v=report?.sales?.[id];
  if(d==null||!n||d+n-1>end||month<monthBack(end,24)||report.excluded||!Number.isSafeInteger(v)||v<0)continue;
  const m=monthAt(d);sums[m]+=v;days[m]+=n;count++;
 }
 const total=sums.reduce((a,b)=>a+b,0),n=days.reduce((a,b)=>a+b,0);
 return {count,curve:days.every(x=>x>0)&&total>0?sums.map((v,i)=>Math.min(5,Math.max(.1,v/days[i]/(total/n)))):null};
}
/* Annual coverage is a display filter only; stored historical data and forecasting remain unchanged. */
function historyYearModel(day,reports={},selected=''){
 const month=iso(day).slice(0,7),current=month.slice(0,4),latest=monthBack(day,1).slice(0,4);
 const validMonths=Array.from({length:24},(_,i)=>monthBack(day,i+1));
 const years=[...new Set([current,latest,...validMonths.filter(m=>reports[m]).map(m=>m.slice(0,4))])].sort().reverse();
 const year=years.includes(selected)?selected:latest;
 const cards=Array.from({length:12},(_,i)=>{
  const m=year+'-'+String(i+1).padStart(2,'0'),report=reports[m],eligible=validMonths.includes(m);
  const kind=m===month?'pending':m>month?'future':!eligible?'outside':report?(report.excluded?'excluded':'loaded'):'blank';
  return {month:m,kind,eligible,report};
 });
 return {year,years,cards,eligible:cards.filter(c=>c.eligible).map(c=>c.month).reverse(),count:cards.filter(c=>c.kind==='loaded').length};
}
let historyYearChoice='';
function displayReportName(name){const value=String(name||'');try{return decodeURIComponent(value)}catch{return value}}
function renderHistoryHub(){
 if(!$('sxMonthPick'))return;
 const old=$('sxMonthPick').value,reports=state.monthlyHistory||{},view=historyYearModel(today(),reports,historyYearChoice);
 const {year,years,cards,eligible:months,count}=view;
 const yearPick=$('sxHistoryYear');
 yearPick.innerHTML=years.map(y=>sxOpt(y,y+' 年')).join('');
 yearPick.value=year;yearPick.disabled=years.length===1;
 yearPick.onchange=()=>{historyYearChoice=yearPick.value;renderHistoryHub()};
 $('sxMonthPick').innerHTML=months.map(m=>sxOpt(m,m+(reports[m]?' · 已导入':''))).join('')||'<option value="">暂无已结束月份</option>';
 $('sxMonthPick').value=months.includes(old)?old:(months.find(m=>!reports[m])||months[0]||'');
 $('sxMonthPick').disabled=!months.length;
 $('sxMonthUpload').disabled=!months.length;
 $('sxAnomaly').disabled=!months.length;
 const statuses={pending:'本月未结束',future:'未到月份',outside:'超出导入范围',blank:'未导入',excluded:'已排除'};
 $('sxMonthCoverage').innerHTML='<div class="historyCount"><b>'+count+'</b> / 12 个月有效</div><div class="historyMonths">'+cards.map(c=>{
  const label=c.kind==='loaded'?Object.keys(c.report.sales||{}).length+' ASIN':statuses[c.kind];
  return '<button type="button" class="'+c.kind+'" data-month="'+c.month+'" '+(c.eligible?'':'disabled')+' title="'+esc(c.eligible?displayReportName(c.report?.name||label):label)+'">'+c.month+'<small>'+label+'</small></button>';
 }).join('')+'</div>';
 for(const b of $('sxMonthCoverage').querySelectorAll('button[data-month]:not([disabled])'))b.onclick=()=>{$('sxMonthPick').value=b.dataset.month;showMonthStatus()};
 $('sxMonthPick').onchange=showMonthStatus;
 showMonthStatus();
 $('sxDate').value=state.historyEnd||iso(today()-1);
 $('sxHistory').textContent='已导入每日记录：'+Object.keys(state.dailyHistory||{}).length+' 个 ASIN。日销量文件会替换已有日销量，不影响月度历史。';
}
function saveMonthFlag(){const m=$('sxMonthPick').value,r=state.monthlyHistory?.[m];if(!r)return;const excluded=$('sxAnomaly').checked;if(sxSave({monthlyHistory:{...state.monthlyHistory,[m]:{...r,excluded}}}))toast('已更新 '+m+' 异常标记')}
function showMonthStatus(){
 const r=state.monthlyHistory?.[$('sxMonthPick').value];
 $('sxAnomaly').checked=!!r?.excluded;$('sxSaveAnomaly').disabled=!r;
 const msg=$('sxMonthMsg');msg.title=r?displayReportName(r.name):'';msg.textContent=r?'已导入 · '+Object.keys(r.sales||{}).length+' 个 ASIN · 重传替换本月':$('sxMonthPick').value?'未导入 · 请上传完整月报':'暂无可导入月份';
 for(const b of $('sxMonthCoverage').querySelectorAll('button[data-month]')){const on=b.dataset.month===$('sxMonthPick').value;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))}
}
function monthRecords(parsed,ids){
 const sales={};let ignored=0;
 for(const item of parsed){
  const id=norm(get(item,'（子）ASIN','(Child) ASIN','Child ASIN','子ASIN')),qty=num(get(item,'已订购商品数量','Units Ordered'));
  if(!ids.has(id)){ignored++;continue}
  if(!Number.isSafeInteger(qty)||qty<0)throw Error('销量无效 '+id);
  if(Object.hasOwn(sales,id)&&sales[id]!==qty)throw Error('重复 ASIN 的销量不一致：'+id);
  sales[id]=qty;
 }
 if(!Object.keys(sales).length)throw Error('没有与当前店铺匹配的 ASIN，请检查店铺和报表');
 return {sales,ignored};
}
let monthlyBusy=false;
async function readMonthFile(el){
 const file=el.files[0],month=$('sxMonthPick').value,excluded=$('sxAnomaly').checked;
 if(!file||monthlyBusy||!validHistoryMonths().includes(month)){el.value='';return;}
 monthlyBusy=true;
 try{
  const buf=await file.arrayBuffer();let raw;
  if(/\.xlsx$/i.test(file.name))raw=await parseXlsx(buf);else{let str=new TextDecoder('utf-8').decode(buf);if(str.includes('\uFFFD'))str=new TextDecoder('gb18030').decode(buf);raw=parseText(str)}
  const {sales,ignored}=monthRecords(normalizeRows(raw,'sales'),new Set(rows.map(r=>r.asin)));
  if(!confirm('确认报表为 '+month+' 的完整自然月？匹配 '+Object.keys(sales).length+' 个本店 ASIN，忽略 '+ignored+' 行未匹配记录。'+(state.monthlyHistory?.[month]?'替换同月历史，不叠加。':'新增该月历史。')+(excluded?'该月排除预测。':'')))return;
  const next={...(state.monthlyHistory||{}),[month]:{name:file.name,sales,excluded}};
  if(sxSave({monthlyHistory:next})){toast(month+' 历史报表已导入');renderHistoryHub()}
 }catch(e){$('sxMonthMsg').textContent='导入失败：'+e.message;toast(e.message)}finally{el.value='';monthlyBusy=false}
}

let batchHistory=[],batchReading=false;
const dateHeads=['日期','Date','date','销售日期','订单日期'],monthHeads=['月份','Month','month','年月','Year-Month','year-month','统计月份'];
const asinHeads=['ASIN','asin','（子）ASIN','(Child) ASIN','Child ASIN','子ASIN'];
const qtyHeads=['销量件数','已订购商品数量','Units Ordered','销量','Units','units'];
const validHistoryMonths=()=>Array.from({length:24},(_,i)=>monthBack(today(),i+1));
function historyDate(v,monthly){
 let s=String(v??'').trim();
 if(/^\d{5}(?:\.0+)?$/.test(s)){const d=Number(s)-25569;if(Number.isInteger(d))s=iso(d)}
 s=s.replace(/年|\//g,'-').replace(/月$/,'').replace(/月/g,'-').replace(/日$/,'');
 const a=s.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/);
 if(!a)return null;
 const m=a[1]+'-'+a[2].padStart(2,'0');
 if(monthly)return validHistoryMonths().includes(m)&&(!a[3]||dayOf(m+'-'+a[3].padStart(2,'0'))!=null)?m:null;
 if(!a[3])return null;
 const d=dayOf(m+'-'+a[3].padStart(2,'0'));
 return d!=null&&d<=today()&&d>=dayOf(monthBack(today(),24)+'-01')?d:null;
}
function monthFromName(name){
 const stem=name.replace(/\.[^.]+$/,'').trim();
 // Recognize a deliberate month label, never a generic report download date.
 const a=stem.match(/(?:^|[ _（(])((?:19|20)\d{2})[-_年](0?[1-9]|1[0-2])月?(?=$|[ _）)\u4e00-\u9fa5])/g)||[];
 if(a.length!==1)return '';
 const m=a[0].match(/(\d{4})[-_年](\d{1,2})/);if(!m)return '';
 // Do not mistake year_month_day for a month.
 if(/\d{4}[-_]\d{1,2}[-_]\d{1,2}/.test(stem))return '';
 const value=m[1]+'-'+m[2].padStart(2,'0');return validHistoryMonths().includes(value)?value:'';
}
function parseHistoryBatch(raw,name,ids){
 const blank=x=>x==null||String(x).trim()==='';
 let heads=null,header=-1,cols;
 for(let i=0;i<Math.min(raw.length,10);i++){
  const hh=Array.from(raw[i],x=>String(x??'').trim().replace(/^\uFEFF/,''));
  const find=keys=>hh.findIndex(x=>keys.includes(x));
  const c={a:find(asinHeads),q:find(qtyHeads),m:find(monthHeads),d:find(dateHeads),flag:find(['异常','异常标记','Flag'])};
  if(c.a>=0&&c.q>=0){heads=hh;header=i;cols=c;break}
 }
 if(header<0)throw Error('找不到子 ASIN 和销量件数字段');
 if(cols.m<0&&cols.d<0){
  const {sales,ignored}=monthRecords(normalizeRows(raw,'sales'),ids);
  return {kind:'single',name,month:monthFromName(name),sales,ignored,excluded:null};
 }
 const monthly=cols.m>=0,out={},seen=new Set();let ignored=0,count=0;
 for(let i=header+1;i<raw.length;i++){
  const r=raw[i];if(!r||r.every(blank))continue;
  const id=norm(r[cols.a]);if(!valid(id))throw Error('第 '+(i+1)+' 行 ASIN 不正确');
  if(!ids.has(id)){ignored++;continue}
  const period=historyDate(r[monthly?cols.m:cols.d],monthly);
  const q=String(r[cols.q]??'').trim(),flag=String(r[cols.flag]??'').trim();
  if(period==null||!/^\d+(?:,\d{3})*$/.test(q)||!Number.isSafeInteger(num(q))||!['','正常','断货','促销'].includes(flag))throw Error('第 '+(i+1)+' 行日期、月份、销量或异常字段无效');
  const k=id+'|'+period;if(seen.has(k))throw Error('第 '+(i+1)+' 行 ASIN 与时间重复');seen.add(k);
  if(monthly){const report=out[period]??={name,sales:{},excluded:false};if(!flag||flag==='正常')report.sales[id]=num(q)}
  else{(out[id]??={})[period]=flag==='断货'||flag==='促销'?null:num(q)}
  count++;
 }
 if(!count)throw Error('未匹配当前店铺 ASIN');
 return {kind:monthly?'monthly':'daily',name,out,ignored,count};
}
async function readHistoryBatch(el){
 const files=[...el.files];el.value='';if(!files.length||batchReading)return;
 if(files.length>24)return toast('一次最多选择 24 份文件');
 batchReading=true;batchHistory=[];
 $('sxBatchReview').classList.add('hide');
 const ids=new Set(rows.map(r=>r.asin));
 try{
 for(const f of files.sort((a,b)=>a.name.localeCompare(b.name,'zh',{numeric:true}))){
  $('sxBatchStatus').textContent='正在读取 '+(batchHistory.length+1)+' / '+files.length+'：'+f.name;
  try{
   const buf=await f.arrayBuffer();let raw;
   if(/\.xlsx$/i.test(f.name))raw=await parseXlsx(buf);else{let v=new TextDecoder('utf-8').decode(buf);if(v.includes('\uFFFD'))v=new TextDecoder('gb18030').decode(buf);raw=parseText(v)}
   batchHistory.push(parseHistoryBatch(raw,f.name,ids))
  }catch(e){batchHistory.push({kind:'error',name:f.name,error:e.message})}
 }
 }finally{batchReading=false;paintHistoryBatch()}
}
function collectHistoryBatch(){
 const monthly={},daily={},days=new Set();let rowsCount=0,ignored=0;
 for(const b of batchHistory){
  if(b.kind==='error')throw Error('请移除解析失败的文件，或重新选择');
  ignored+=b.ignored||0;
  const merge=(m,report)=>{if(!validHistoryMonths().includes(m))throw Error('请为每份月报确认月份');if(Object.hasOwn(monthly,m))throw Error(m+' 有重复报表，请核对');monthly[m]=report;rowsCount+=Object.keys(report.sales).length};
  if(b.kind==='single')merge(b.month,{name:b.name,sales:b.sales,excluded:b.excluded??!!state.monthlyHistory?.[b.month]?.excluded});
  else if(b.kind==='monthly')for(const [m,report] of Object.entries(b.out))merge(m,{...report,excluded:!!state.monthlyHistory?.[m]?.excluded});
  else if(b.kind==='daily')for(const [id,records] of Object.entries(b.out))for(const [d,q] of Object.entries(records)){
   let r=daily[id]??={};if(Object.hasOwn(r,d))throw Error('多份文件的日期与 ASIN 重复：'+id+' '+iso(+d));r[d]=q;days.add(d);rowsCount++;
  }
 }
 if(!rowsCount&&!Object.keys(monthly).length)throw Error('没有可导入的记录');
 return {monthly,daily,rowsCount,ignored,days:days.size};
}
function paintHistoryBatch(){
 const box=$('sxBatchReview'),status=$('sxBatchStatus');
 if(!batchHistory.length){box.classList.add('hide');status.textContent='';return}
 box.classList.remove('hide');let error='',summary='';
 try{const a=collectHistoryBatch();summary=Object.keys(a.monthly).length+' 个月报 · '+a.days+' 个日销量日期 · '+a.rowsCount+' 条明细；未匹配记录 '+a.ignored+' 行'}catch(e){error=e.message}
 status.textContent=summary||error;
 box.innerHTML=(batchHistory.length>1&&batchHistory.every(b=>b.kind==='single')?'<div class="sxFlex batchActions"><label>按文件名排序，从此月开始<select id="sxBatchStart"><option value="">请选择起始月份</option>'+validHistoryMonths().slice().reverse().map(m=>'<option>'+m+'</option>').join('')+'</select></label><button onclick="assignBatchMonths()">顺序分配月份</button><small>请确认文件名排序与实际月份一致。</small></div>':'')+'<div class="tablebox"><table><thead><tr><th>文件名</th><th>报告类型</th><th>月份 / 明细</th><th>操作</th></tr></thead><tbody>'+batchHistory.map((b,i)=>'<tr><td>'+esc(b.name)+'</td><td>'+({single:'单月汇总',monthly:'跨月明细',daily:'逐日明细',error:'解析失败'}[b.kind])+'</td><td>'+(b.kind==='single'?'<select aria-label="报告月份 '+esc(b.name)+'" onchange="batchMonth('+i+',this.value)"><option value="">请选择完整月份</option>'+validHistoryMonths().map(m=>'<option '+(m===b.month?'selected':'')+'>'+m+'</option>').join('')+'</select>':b.kind==='error'?'<span class="batchProblem">'+esc(b.error)+'</span>':b.kind==='monthly'?Object.keys(b.out).sort().join('、'):b.count+' 行日销量')+'</td><td><button onclick="batchHistory.splice('+i+',1);paintHistoryBatch()">移除</button></td></tr>').join('')+'</tbody></table></div><div class="sxFlex batchActions"><button class="primary" '+(error?'disabled':'')+' onclick="applyHistoryBatch()">确认批量导入</button><button onclick="batchHistory=[];paintHistoryBatch()">取消</button><small>确认前不修改历史数据。相同月份整月替换，日销量按 ASIN 和日期覆盖。</small></div>';
}
function assignBatchMonths(){
 const m=$('sxBatchStart').value,months=validHistoryMonths().slice().reverse(),i=months.indexOf(m);
 if(i<0||i+batchHistory.length>months.length)return toast('起始月份无法覆盖所选文件数量');
 if(!confirm('按当前表格文件名顺序，从 '+months[i]+' 到 '+months[i+batchHistory.length-1]+' 依次分配？请核对真实报告月份。'))return;
 batchHistory.forEach((b,j)=>b.month=months[i+j]);paintHistoryBatch()
}
function batchMonth(i,m){batchHistory[i].month=m;paintHistoryBatch()}
function applyHistoryBatch(){
 try{
 const a=collectHistoryBatch(),months=Object.keys(a.monthly),old=state.monthlyHistory||{},replace=months.filter(m=>Object.hasOwn(old,m)).length;
 if(!confirm('请确认所有月度报表都是对应的完整自然月。即将导入 '+months.length+' 个月（其中 '+replace+' 个月覆盖旧数据）及 '+a.days+' 个日期的日销量，忽略 '+a.ignored+' 条非本店 ASIN 记录。当前销量和 FBA 库存报表不会改变。'))return;
 const daily={...(state.dailyHistory||{})};
 for(const [id,v] of Object.entries(a.daily))daily[id]={...(daily[id]||{}),...v};
 if(sxSave({monthlyHistory:{...old,...a.monthly},dailyHistory:daily})){batchHistory=[];paintHistoryBatch();toast('历史销量批量导入完成，请进入季节策略选择历史预测')}
 }catch(e){toast(e.message)}
}
function historyStats(id,end){
 const data=state.dailyHistory?.[id]||{}, sums=Array(12).fill(0),counts=sums.slice(),windows=[7,15,30,60,90].map(days=>({days,total:0,count:0,seen:0}));
 let total=0,count=0;
 for(const [key,v] of Object.entries(data)){
  const d=Number(key),age=end-d;if(!Number.isInteger(d)||age<0||age>=731)continue;
  const ok=Number.isSafeInteger(v)&&v>=0;
  for(const w of windows)if(age<w.days){w.seen++;if(ok){w.count++;w.total+=v}}
  if(!ok)continue;
  const m=monthAt(d);sums[m]+=v;counts[m]++;total+=v;count++;
 }
 const enough=counts.every(x=>x>=14)&&count>=270&&total>0;
 if(enough)return {windows,curve:sums.map((v,i)=>Math.min(5,Math.max(.1,v/counts[i]/(total/count)))),source:'日销量'};
 const monthly=monthlyCurve(id,end);
 return {windows,curve:monthly.curve,source:monthly.curve?'月度报告':'',monthly:monthly.count};
}
function forecast(r,s,p=getRule(r),day=today()){
 const end=dayOf(state.historyEnd)??(day-1);
 const hist=historyStats(r.asin,end);
 const raw=r.daily, auto=p?.mode==='auto', w=hist.windows.find(x=>x.days===s.days);
 const clean=auto&&raw!=null&&r.sales>0&&w&&w.seen===w.days&&w.count>=Math.ceil(w.days*.5)&&w.count<w.days&&w.total>0;
 const base=clean?w.total/w.count*s.factor:raw;
 const curve=auto?hist.curve:p?.mode==='month'?p.months:null;
 let normFactor=1;
 if(curve){
   let sum=0,n=0;
   for(let i=0;i<s.days;i++){if(clean&&state.dailyHistory[r.asin][end-i]===null)continue;sum+=curve[monthAt(end-i)];n++}
   normFactor=sum/n;
 }
 const step=p?.mode==='step',start=step?dayOf(p.start):0,stop=step&&p.end?dayOf(p.end):Infinity;
 const weight=i=>curve?curve[monthAt(day+i)]/normFactor:step&&day+i>=start&&day+i<=stop?p.rate:1;
 const extra=(p?.buffer||0),prod=p?.prod||0;
 const validBase=base!=null&&!r.salesConflict;
 const total=n=>{if(!validBase)return null;let t=0;for(let i=0;i<n;i++)t+=weight(i);return t*base};
 const coverage=qty=>{
   if(qty==null||!base)return null;
   if(!curve&&!step)return qty/base;
   let rem=qty;
   for(let i=0;i<1096;i++){const v=weight(i)*base;if(rem<v-1e-9)return i+Math.max(0,rem/v);rem-=v}
   return 1096;
 };
 const demand=total(s.target),stock=r.fba==null?null:r.fba+r.incoming;
 const need=!step&&!curve&&!clean?r.need:demand==null||stock==null?null:Math.max(0,Math.ceil(demand-1e-9)-stock);
 const cover=coverage(r.fba),incoming=coverage(r.fba==null?null:r.fba+r.ship+r.recv);
 const exhausted=cover==null||cover>=1096?null:day+Math.floor(cover+1e-9);
 const shipBy=exhausted==null?null:exhausted-s.lead-extra;
 const orderBy=shipBy==null||!prod?null:shipBy-prod;
 const peak=Array.from({length:s.target},(_,i)=>i).find(i=>weight(i)>1.001);
 return {day,need,demand,cover,incoming,shipBy,orderBy,exhausted,prod,extra,peak,weight,total,base,hist,
  label:!p||p.mode==='flat'?'固定':step?'分阶段':auto?(curve?'历史季节 · '+hist.source:'历史不足，固定')+(clean?' · 已剔除异常日':''):'月度',
  delta:need==null?null:need-r.need,original:r.need,box:p?.box||0};
}
function applySeason(r,s){
 const f=forecast(r,s);
 r.fc=f;r.need=f.need;r.cover=f.cover;r.coverIncoming=f.incoming;
 r.status=r.salesConflict?'重复销量待核对':r.sales==null?'无销量记录':r.fba==null?'无FBA记录':r.sales===0?'零销量':r.cover<s.lead+f.extra?'断货风险':r.need>0?'建议补货':'库存充足';
 r.kind=r.status==='断货风险'?'urgent':r.status==='建议补货'?'need':r.status==='库存充足'?'ok':'review';
 return r;
}
function forecastPreview(r,p){return forecast({...r,need:r.fc.original},state.settings,p)}
function historyMatrix(a){
 if(!a?.length)throw Error('文件为空');
 const head=a[0].map(x=>String(x).trim()),cols=['日期','ASIN','销量件数','异常'].map(x=>head.indexOf(x));
 if(cols.slice(0,3).some(i=>i<0))throw Error('请使用历史销量模板');
 const out={},ids=new Set(rows.map(x=>x.asin));let latest=0,count=0;
 for(const [i,line] of a.slice(1).entries()){
  if(!line.some(x=>String(x??'').trim()))continue;
  const [date,id,q,flag]=cols.map(c=>String(line[c]??'').trim()),asin=norm(id),d=dayOf(date);
  if(!valid(asin)||!ids.has(asin)||d==null||d>today()||d<today()-1095||!/^\d+$/.test(q)||!Number.isSafeInteger(+q)||!['','断货','促销','正常'].includes(flag))throw Error('第 '+(i+2)+' 行格式、日期或本店 ASIN 有误');
  const data=out[asin]??={};if(Object.hasOwn(data,d))throw Error('第 '+(i+2)+' 行日期与 ASIN 重复');
  data[d]=flag==='断货'||flag==='促销'?null:+q;latest=Math.max(latest,d);count++;
 }
 if(!count)throw Error('缺少销量明细');
 return {out,latest,count};
}

restockStyle.textContent+=`

.sxGenSummary{display:grid;gap:4px;margin:12px 0;color:#24466c}.sxGenSummary span{font-size:12px;color:#65778e}.sxGenTable{max-height:420px}.sxGenTable th,.sxGenTable td{padding:8px 7px;text-align:center;vertical-align:top}.sxGenTable input[type=checkbox]{width:auto}.sxGenTable input[type=number]{width:65px;padding:7px 4px;border:1px solid #b8c8dd;border-radius:6px;background:white;text-align:center}.sxGenTable small{display:block;white-space:nowrap;font-size:11px;color:#64748b;margin-top:3px}.sxGenTable .sxGen-estimate{background:#fff6e5}.sxGenTable .sxGen-excluded,.sxGenTable .sxGen-missing,.sxGenTable .sxGen-future{background:#f2f4f7}.sxGenTable td:nth-child(2){text-align:left;min-width:145px}#strategy .sx,#historyHub{padding:22px;border-radius:12px;box-shadow:0 3px 12px #102f5808}
#strategy .sxFlex:first-child,.sxHeader{margin:0 0 16px;justify-content:space-between}
#strategy .sxFlex h2,.sxHeader h2{font-size:21px;letter-spacing:.01em}
.sxHeader p{margin:3px 0}
#strategy .sxSelectRow{display:grid;grid-template-columns:minmax(180px,1fr) minmax(240px,1.4fr) minmax(160px,auto);align-items:end;gap:18px}
#strategy .sxNote{margin-top:12px;font-size:12px;color:#64748b}
.sx :is(input:not([type=checkbox]):not([type=file]),select),.sxCutoff input{box-sizing:border-box;border:1px solid #cbd8e7;border-radius:8px;padding:10px 12px;min-height:42px;background:#fff;color:#18334e;font:inherit;font-size:14px;outline:none}
.sx label,.sxCutoff label{font-size:13px;font-weight:600;color:#435a74}
.sx :is(input,select):focus-visible,.sx button:focus-visible,.sxCutoff input:focus-visible{border-color:#5184da;outline:3px solid #b8d4ff}
.sx select{appearance:auto}
.sxDataBadge{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:9px;background:#f0f6ff;min-height:42px}
.sxDataBadge b{white-space:nowrap;font-size:16px}.sxDataBadge button{font-size:12px;padding:6px 10px;white-space:nowrap}
#strategy .sxSplit{grid-template-columns:minmax(430px,0.92fr) minmax(0,1.35fr);gap:18px;align-items:start}
#strategy .sxSplit>.sx{margin:0;min-width:0}
.sxModes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0}
.sxModes button{display:flex;flex-direction:column;text-align:left;gap:5px;border:1px solid #dce5ef;border-radius:9px;padding:14px;background:#fff;min-height:74px;font-size:15px;color:#243f60}
.sxModes button[aria-pressed=true]{border-color:#4f81d8;background:#edf4ff;box-shadow:0 0 0 1px #4f81d8 inset;color:#184baf}
.sxModes small{font-size:12px;color:#64748b;font-weight:400}
.sxQuick{margin:8px 0 16px}.sxQuick button{background:#f6f9ff;color:#2859af}
#sxStep .sxGrid,#sxForm>.sxGrid{grid-template-columns:repeat(3,minmax(0,1fr))}
#sxMonths{grid-template-columns:repeat(4,minmax(0,1fr))}
.sxSubhead{border-top:1px solid #e5edf6;padding-top:18px;margin-top:18px!important}
#sxForm .sxSave{position:static;border-top:1px solid #e3e9f2;margin-top:18px;padding:16px 0 0}
#sxForm .sxSave .primary{flex:1;min-height:42px}
#sxPreview>.sxGrid{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#sxPreview>.sxGrid>div{padding:16px;background:#f3f7fd;border:1px solid #e3ecf9}
#sxPreview>.sxGrid>div:last-child{background:#fff5e9;border-color:#f7e3c7}
#sxPreview .sxChart{height:170px;padding:12px 4px 0;gap:8px}
#sxPreview .tablebox{max-height:250px}
#sxPreview th,#sxPreview td{padding:10px 12px}
#sxPreview>p{margin:14px 0 8px}
#historyHub{margin:14px 0}
.batchHistory{background:#f2f7ff;border:1px solid #ccdef7;border-radius:10px;padding:16px;margin:0 0 16px}.batchHistory h3{margin:0;font-size:17px;color:#163557}.batchHistory p{margin:5px 0}.batchHistory .sxFlex{justify-content:space-between}.batchHistory .tablebox{max-height:360px;margin:12px 0}.batchHistory td{vertical-align:middle;overflow-wrap:anywhere}.batchHistory td select{min-width:150px}.batchHistory .batchActions{justify-content:flex-start}.batchProblem{color:#a62924;font-weight:600}.batchHistory .batchConfirm{display:flex;align-items:center;gap:10px;margin:8px 0}.batchHistory .batchConfirm input{width:auto}.historyLayout{display:grid;grid-template-columns:minmax(300px,.9fr) minmax(420px,1.7fr);gap:18px}
.historyEntry,.historyCoverage{border:1px solid #dce5ef;border-radius:10px;background:#f9fbff;padding:16px;min-width:0}
.historyEntry h3,.historyCoverage h3{margin:0 0 12px;font-size:16px;color:#18334e}
.historyEntry select{max-width:330px}
.sx .sxCheck{display:flex;align-items:center;font-weight:400;margin-top:14px;gap:8px}
.sx .sxCheck input{width:auto}
.historyCoverageHead{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px}.historyCoverageHead h3{margin:0}.historyCoverageHead select{width:auto;min-width:100px;border:1px solid #dce5ef;border-radius:8px;padding:7px 10px;background:white;color:#18334e}.historyMonths button.pending{background:#fff6e8;border-color:#ead4ab;color:#966019;opacity:1}.historyMonths button.future,.historyMonths button.outside{background:#f3f5f8;color:#8894a4}.historyMonths button:disabled{cursor:default}.historyCount{color:#58708e;font-size:13px;margin-bottom:10px}.historyCount b{font-size:22px;color:#174ea0}
.historyMonths{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}
.historyMonths button{font-size:13px;padding:8px 4px;min-width:0;border-radius:8px;background:white;color:#63758a}
.historyMonths button small{display:block;font-size:11px;white-space:nowrap}
.historyMonths button.loaded{background:#ebf8f0;color:#166644;border-color:#b9dfc5}
.historyMonths button.excluded{background:#fff4e3;color:#a05c0f;border-color:#f1d2a7}
.historyDaily{margin-top:16px;padding:13px 0 0;border-top:1px solid #dce5ef}
.historyDaily summary{cursor:pointer;color:#2157a8;font-weight:600}
.sxCutoff{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#f5f8fd;border:1px solid #e0e9f4;padding:12px;border-radius:8px;margin:12px 0}
.sxCutoff label{display:flex;gap:10px;align-items:center}
.sxCutoff small{color:#64748b}
@media(max-width:1190px){#strategy .sxSelectRow{grid-template-columns:1fr 1fr}.sxDataBadge{grid-column:1/-1;width:max-content;max-width:100%}#strategy .sxSplit,.historyLayout{grid-template-columns:1fr}#strategy .sxSplit>.sx{margin-bottom:14px}}
@media(max-width:700px){#strategy .sx,#historyHub{padding:12px}#strategy .sxSelectRow,#sxStep .sxGrid,#sxForm>.sxGrid{grid-template-columns:1fr}#sxMonths{grid-template-columns:repeat(3,minmax(0,1fr))}.historyMonths{grid-template-columns:repeat(3,minmax(0,1fr))}.sxCutoff label{flex-wrap:wrap}#sxPreview>.sxGrid{grid-template-columns:1fr}}
\nmain{max-width:none}#replenish .coverage-guide{display:none}.sx{padding:18px;border-radius:13px;background:white;border:1px solid #dbe5f2;margin:12px 0}
.sx h2{font-size:18px;margin:0 0 10px}.sx p,.sx small,.sxNote{font-size:13px;line-height:1.65;color:#546984}
.sxGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}
.sx label{display:grid;gap:6px;color:#344c69;font-size:13px;min-width:0}.sx :is(input,select){width:100%;min-width:0}
.sxGrid>div{background:#f2f7ff;border-radius:10px;padding:12px 15px;color:#445978}
.sxGrid strong{display:block;font-size:21px;margin-top:5px;color:#102f58}
.sxSplit{display:grid;grid-template-columns:minmax(340px,2fr) minmax(470px,3fr);gap:14px;align-items:start}
#sxMonths{grid-template-columns:repeat(4,1fr)}.sxChart{display:flex;gap:5px;height:140px;align-items:end;margin:14px 0 6px;border-bottom:1px solid #bcd1ec}
.sxChart div{flex:1;background:#497bd5;border-radius:5px 5px 0 0;position:relative;min-height:2px}
.sxChart b{position:absolute;bottom:100%;width:100%;text-align:center;color:#324b70;font-size:12px}
.sxFlex{display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin:10px 0}
.sxFlex h2{margin:0 auto 0 0}.sx .amber{color:#ac510c}.sxSave{position:sticky;bottom:0;background:white;padding:10px 0}
#supplyPlan .tablebox{max-height:57vh!important}#supplyPlan .toolbar{position:sticky;top:0;background:#f9fbfe;padding:8px 0;z-index:4}
#supplyPlan td,#sxPlan td{padding:12px 10px}#supplyPlan .small{font-size:12px}
#sxPlan table td,#sxPlan table th{white-space:nowrap}
#sxPlan .sxGrid{margin-bottom:15px}.sx input[type=file]{width:auto;max-width:100%}
@media(max-width:960px){.sxSplit{display:block}.sx{padding:12px}.sxGrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
$('nav').querySelector('[data-tab="replenish"]').insertAdjacentHTML('afterend','<button data-tab="strategy">季节策略</button><button data-tab="schedule">补货计划</button>');
$('dash').insertAdjacentHTML('beforeend','<div id="sxOverview" class="sx"></div>');
$('dash').insertAdjacentHTML('afterend',`<section id="strategy" class="hide">
<div class="sx" id="sxGen"><div class="sxFlex sxHeader"><div><h2>生成淡旺季指数</h2><p>按型号生成月度指数，核对后保存。</p></div><button class="primary" onclick="previewGeneratedSeason()">根据历史销量生成</button></div><div id="sxGenReview" class="hide" aria-live="polite"></div></div>
<div class="sx"><div class="sxFlex"><h2>季节策略</h2><button onclick="tab('schedule')">查看补货计划 →</button></div>
<div class="sxSelectRow"><label>适用范围<select id="sxScope" onchange="loadEditor()"></select></label><label>试算商品<select id="sxSku" onchange="previewSeason()"></select></label><div class="sxDataBadge" id="sxDataBadge"></div></div>
<div class="sxNote" id="sxApplied"></div></div>
<div class="sxSplit"><div class="sx" id="sxForm"><h2>需求变化</h2>
<label class="hide">预测方式<select id="sxMode"><option value="flat">固定日销</option><option value="step">指定日期调高或调低</option><option value="month">逐月设置指数</option><option value="auto">历史销量自动分析</option></select></label>
<div class="sxModes" role="group" aria-label="预测方式"><button data-mode="flat" type="button" onclick="chooseMode('flat')"><b>固定日销</b><small>维持当前需求</small></button><button data-mode="step" type="button" onclick="chooseMode('step')"><b>分阶段</b><small>指定日期转旺或转淡</small></button><button data-mode="month" type="button" onclick="chooseMode('month')"><b>月度指数</b><small>手动设置 12 个月</small></button><button data-mode="auto" type="button" onclick="chooseMode('auto')"><b>历史预测</b><small>根据已导入报表</small></button></div><div class="sxFlex sxQuick"><button onclick="quickStep()">60 天后转旺</button><button id="sxCopyMonths" onclick="setMonths()">复制其他型号指数</button></div>
<div id="sxStep"><div class="sxGrid"><label>开始日期<input id="sxStart" type="date"></label><label>结束日期（含，可留空）<input id="sxEnd" type="date"></label><label>相对当前日销倍数<input id="sxRate" type="number" min="0.1" max="5" step="0.05"></label></div><p>1.5 表示增长 50%，0.8 表示下降 20%。日期保存后固定，结束后恢复基准日销。</p></div>
<div id="sxMonthly"><div class="sxGrid" id="sxMonths"></div><p>指数范围 0.1–5。未来指数除以销量统计期平均指数，避免淡季重复折减。</p></div>
<p id="sxAuto">优先使用有效日销量；否则使用覆盖 12 个不同自然月的完整月度报表。历史不足时采用固定日销。 <button type="button" onclick="tab('import')">导入历史销量</button></p>
<h2 class="sxSubhead">备货参数</h2><div class="sxGrid"><label>生产天数（0 未设）<input id="sxProd" type="number" min="0"></label><label>预留天数<input id="sxBuffer" type="number" min="0"></label><label>每箱双数（0 未设）<input id="sxBox" type="number" min="0"></label></div>
<p id="sxLead"></p><div class="sxFlex sxSave"><button class="primary" onclick="commitSeason(false)">保存并重算</button><button onclick="commitSeason(true)">移除本级策略</button></div></div>
<div class="sx" id="sxPreview"></div></div>
</section>
<section id="schedule" class="hide"><div class="sx" id="sxPlan"></div></section>`);
$('import').firstElementChild.insertAdjacentHTML('afterend',`<div class="sx historyHub" id="historyHub">
<div class="sxFlex sxHeader"><h2>历史销量</h2><button onclick="tab('strategy')">前往季节策略 →</button></div>
<div class="batchHistory">
 <div class="sxFlex"><div><h3>批量导入</h3><p>支持多份月报或含月份、日期的明细。</p></div>
 <button class="primary" onclick="$('sxBatchFiles').click()">批量选择文件</button><input type="file" id="sxBatchFiles" class="hide" multiple accept=".csv,.xlsx,.txt,.tsv" onchange="readHistoryBatch(this)"></div>
 <details class="compactTemplates"><summary>下载模板及导入说明</summary><div class="sxFlex"><button onclick="csvOut('历史销量月度模板.csv',[['月份','ASIN','销量件数']])">下载月度明细模板</button><button onclick="csvOut('日销量模板.csv',[['日期','ASIN','销量件数','异常']])">下载每日明细模板</button></div>
 <p class="small">汇总报表需含月份或日期。单月报表文件名可使用 YYYY-MM.csv 格式。</p></details>
 <div id="sxBatchStatus" aria-live="polite"></div><div id="sxBatchReview" class="hide"></div>
 </div><div class="historyLayout"><div class="historyEntry"><h3>单月导入</h3><label>报告月份<select id="sxMonthPick"></select></label><label class="sxCheck"><input id="sxAnomaly" type="checkbox"> 排除异常月（断货 / 促销）</label><button type="button" id="sxSaveAnomaly" onclick="saveMonthFlag()">保存标记</button>
<div class="sxFlex"><button class="primary" id="sxMonthUpload" onclick="$('sxMonthFile').click()">上传月报</button><input id="sxMonthFile" type="file" accept=".csv,.txt,.xlsx,.tsv" class="hide" onchange="readMonthFile(this)"></div><p id="sxMonthMsg" aria-live="polite">相同月份重新导入会替换该月，其他月份保留。</p></div>
<div class="historyCoverage"><div class="historyCoverageHead"><h3>年度覆盖</h3><select id="sxHistoryYear" aria-label="历史销量年度"></select></div><div id="sxMonthCoverage"></div></div></div>
<details class="historyDaily"><summary>导入每日销量</summary><p>下载模板，按日期、ASIN、销量件数填写；异常可填断货、促销、正常或留空。每日记录更适合剔除异常日。</p>
<div class="sxFlex"><button onclick="csvOut('日销量模板.csv',[['日期','ASIN','销量件数','异常']])">下载日销量模板</button><button onclick="$('sxFile').click()">选择日销量文件</button><input id="sxFile" type="file" accept=".csv,.tsv,.txt" class="hide" onchange="readSeasonFile(this)"></div><p id="sxHistory"></p></details></div>`);
$('import').firstElementChild.querySelector('#uploads').insertAdjacentHTML('afterend',`<div class="sxCutoff"><label>销量截止日 <input id="sxDate" type="date"></label><button onclick="saveCutoff()">保存日期</button><small>与最新销量报告一致</small></div>`);
$('replenishTools').insertAdjacentHTML('beforebegin','<div class="sxFlex"><button onclick="tab(\'strategy\')">调整淡旺季</button><button onclick="tab(\'schedule\')">查看最晚发货日</button><span id="sxSummary" class="sxNote"></span></div>');
if(embedded){
 const more=document.createElement('details');more.innerHTML='<summary style="cursor:pointer;padding:12px;color:#2159a9">查看完整 FBA 明细与单独出库选择</summary>';
 $('supplyPlan').after(more);
 for(const id of ['obActions','replenishTable','replenishCount'])if($(id))more.append($(id));
}
function sxSave(patch){
 const next={...state,...patch};
 if(!embedded){try{localStorage.setItem(key,JSON.stringify(next))}catch{toast('本机空间不足，未保存，请先备份');return false}}
 state=next;if(embedded)queueCloudSave();excludedPlan.clear();update();return true;
}
function saveCutoff(){
 const d=dayOf($('sxDate').value);if(!d||d>today())return toast('请选择有效的报告截止日');
 if(sxSave({historyEnd:iso(d)})){renderHistoryHub();toast('销量截止日已保存并重算')}
}
async function readSeasonFile(el){
 const file=el.files[0];if(!file)return;
 try{
  const {out,latest,count}=historyMatrix(parseText(await file.text()));
  if(confirm('共 '+count+' 行，最近日期 '+iso(latest)+'。替换当前店铺历史日销量并重算？')&&sxSave({dailyHistory:out})){renderHistoryHub();toast('历史日销量已更新')}
 }catch(e){toast(e.message)}finally{el.value=''}
}
const sxOpt=(k,t)=>'<option value="'+esc(k)+'">'+esc(t)+'</option>';
const sxLabel=r=>[r.model,r.color,r.size,r.asin].join(' · ');

/* Read-only seasonal index proposal: comparable ASIN cohort, no invented historical sales. */
function suggestModelIndices({year,todayDay,endDay,salesDays,reports={},products=[]}){
 const ok=n=>Number.isSafeInteger(n)&&n>=0,nowMonth=iso(todayDay).slice(0,7);
 const periods=Array.from({length:12},(_,i)=>{const m=year+'-'+String(i+1).padStart(2,'0');return {m,days:monthDays(m),report:reports[m]}});
 const models=new Map();
 for(const p of products){
  if(!valid(p.asin)||typeof p.model!=='string'||!p.model.trim()||p.model==='待确认')continue;
  const group=models.get(p.model)||new Map();group.set(p.asin,p);models.set(p.model,group);
 }
 const useRecent=Number.isInteger(endDay)&&Number.isInteger(salesDays)&&salesDays>0&&salesDays<=365&&endDay<todayDay&&todayDay-endDay<=7&&iso(endDay).slice(0,7)===nowMonth&&nowMonth.startsWith(year+'-')&&
  (endDay-Math.max(endDay-salesDays+1,dayOf(nowMonth+'-01'))+1)/salesDays>=2/3&&endDay-dayOf(nowMonth+'-01')+1>=Math.ceil(monthDays(nowMonth)*2/3);
 const proposals=[];
 for(const [model,group] of [...models].sort((a,b)=>a[0].localeCompare(b[0],'zh',{numeric:true}))){
  const ids=[...group.keys()],eligible=periods.filter(p=>p.m<nowMonth&&p.report&&!p.report.excluded&&p.days&&ids.some(id=>ok(p.report.sales?.[id])));
  const all=ids.filter(id=>eligible.every(p=>ok(p.report.sales?.[id])));
  let cohort=eligible.length?all:[];
  const recentIds=cohort.filter(id=>{const r=group.get(id);return ok(r.sales)&&!r.salesConflict});
  const proxy=useRecent&&recentIds.length>=Math.max(1,Math.ceil(cohort.length/2));
  if(proxy)cohort=recentIds;
  const sampled=periods.map(p=>{
   if(eligible.includes(p)&&cohort.length){const q=cohort.reduce((n,id)=>n+p.report.sales[id],0);return {month:p.m,status:'actual',daily:q/p.days,days:p.days,quantity:q}}
   if(p.report?.excluded)return {month:p.m,status:'excluded',daily:null,days:0,quantity:null};
   if(p.m===nowMonth&&proxy&&cohort.length){const q=cohort.reduce((n,id)=>n+group.get(id).sales,0);return {month:p.m,status:'estimate',daily:q/salesDays,days:0,quantity:Math.round(q/salesDays*p.days)}}
   return {month:p.m,status:p.m>nowMonth?'future':'missing',daily:null,days:0,quantity:null};
  });
  const actual=sampled.filter(p=>p.status==='actual'),total=actual.reduce((n,p)=>n+p.quantity,0),days=actual.reduce((n,p)=>n+p.days,0);
  const baseline=days?total/days:0,ready=actual.length>=6&&cohort.length>0&&baseline>0;
  const months=sampled.map(p=>({...p,index:ready&&p.daily!==null?Math.min(5,Math.max(.1,Math.round(p.daily/baseline*20)/20)):1}));
  proposals.push({model,mapped:ids.length,cohort:cohort.length,actual:actual.length,ready,months,reason:ready?'':!cohort.length?'没有跨月可比 ASIN':actual.length<6?'至少需要6个可比完整月份':'有效销量为零'});
 }
 return proposals;
}
// End seasonal index proposal

let generatedSeason=null;
function resetGeneratedSeason(){
 generatedSeason=null;const panel=$('sxGenReview');if(panel){panel.innerHTML='';panel.classList.add('hide')}
}
function previewGeneratedSeason(){
 const end=dayOf(state.historyEnd),year=historyYearModel(today(),state.monthlyHistory||{},historyYearChoice).year;
 const data=suggestModelIndices({year,todayDay:today(),endDay:end,salesDays:state.settings.days,reports:state.monthlyHistory||{},products:rows});
 generatedSeason={data,year,rowsRef:rows,historyRef:state.monthlyHistory,salesRef:state.sales,mapRef:state.map,days:state.settings.days,historyEnd:state.historyEnd};
 const panel=$('sxGenReview');panel.classList.remove('hide');
 const labels={actual:'实绩',estimate:'预估',excluded:'已排除',missing:'缺数据',future:'未到月份'};
 const overrides=model=>rows.filter(r=>r.model===model&&seasonKeys(r).slice(0,2).some(k=>validRule(rulesFor()[k]))).length;
 const num=n=>Number(n).toFixed(2);
 panel.innerHTML='<div class="sxGenSummary"><b>'+year+' 年 · '+data.filter(r=>r.ready).length+' 个型号可生成</b><span>按同一批有完整记录的 ASIN 日均销量计算；当月预估仅使用已确认截止日、以本月为主的近期报表；缺失、未到或排除月份暂置 1.00（非实际销量）。</span></div>'+
 '<div class="tablebox sxGenTable"><table><thead><tr><th>应用</th><th>型号 / 有效样本</th>'+Array.from({length:12},(_,i)=>'<th>'+(i+1)+'月</th>').join('')+'</tr></thead><tbody>'+
 data.map((r,i)=>'<tr data-model-row="'+i+'"><td><input type="checkbox" aria-label="应用 '+esc(r.model)+'" '+(r.ready?'checked':'disabled')+'></td><td><b>'+esc(r.model)+'</b><small>'+r.cohort+' / '+r.mapped+' ASIN · '+r.actual+'个月'+(overrides(r.model)?' · '+overrides(r.model)+'个独立策略优先':'')+'</small>'+(!r.ready?'<small class="amber">'+esc(r.reason)+'</small>':'')+'</td>'+
 r.months.map(m=>'<td class="sxGen-'+m.status+'"><input type="number" aria-label="'+esc(r.model)+' '+m.month+' 指数" min="0.1" max="5" step=".05" value="'+num(m.index)+'" '+(!r.ready?'disabled':'')+'><small>'+labels[m.status]+'</small><small>'+ (m.daily===null?'待核对':fmt(m.daily)+'件/日')+'</small></td>').join('')+'</tr>').join('')+
 (!data.length?'<tr><td colspan="14">暂无已匹配的型号，请先导入最新三份报表并核对 ASIN 档案。</td></tr>':'')+'</tbody></table></div><div class="sxFlex"><button class="primary" onclick="applyGeneratedSeason()" '+(data.some(r=>r.ready)?'':'disabled')+'>保存选中型号并重算</button><button onclick="resetGeneratedSeason()">取消</button><small>保存前可以修改指数。不会生成采购或出库单。</small></div>';
}
function applyGeneratedSeason(){
 const g=generatedSeason;if(!g)return;
 if(g.rowsRef!==rows||g.historyRef!==state.monthlyHistory||g.salesRef!==state.sales||g.mapRef!==state.map||g.days!==state.settings.days||g.historyEnd!==state.historyEnd){resetGeneratedSeason();return toast('数据已变化，请重新生成')}
 const selected=[],next={...rulesFor()};
 for(const row of $('sxGenReview').querySelectorAll('[data-model-row]')){
  const r=g.data[Number(row.dataset.modelRow)],check=row.querySelector('input[type=checkbox]');
  if(!check.checked||!r?.ready)continue;
  const fields=[...row.querySelectorAll('input[type=number]')],months=fields.map(el=>el.value.trim()===''?NaN:Number(el.value));
  if(months.length!==12||months.some(v=>!Number.isFinite(v)||v<.1||v>5))return toast('请检查 '+r.model+' 的月度指数（0.1–5）');
  const prior=next['m:'+r.model],fallback=next['*'],cfg=validRule(prior)?prior:validRule(fallback)?fallback:{prod:0,buffer:0,box:0};
  const p={mode:'month',start:iso(today()),end:'',rate:1,months,prod:cfg.prod,buffer:cfg.buffer,box:cfg.box};
  if(!validRule(p))return toast('请核对 '+r.model+' 的备货参数');
  next['m:'+r.model]=p;selected.push(r);
 }
 if(!selected.length)return toast('请选择需要保存的型号');
 const provisional=selected.reduce((n,r)=>n+r.months.filter(m=>m.status!=='actual').length,0);
 if(!confirm('保存 '+selected.map(r=>r.model).join('、')+' 的月度指数？'+(provisional?'共有 '+provisional+' 个预估或待核对月份，请确认已检查。':'')+' 原型号策略会更新，生产/预留/箱规参数及颜色、ASIN独立策略保留。不会生成单据。'))return;
 if(sxSave({seasons:next})){resetGeneratedSeason();renderStrategy();toast('已保存 '+selected.length+' 个型号策略并重算')}
}

function renderStrategy(){
 const prev=$('sxScope').value,opts=new Map([['*','本店全部商品']]);
 for(const level of [2,1,0])for(const r of rows)opts.set(seasonKeys(r)[level],level===2?'型号 · '+r.model:level===1?'颜色 · '+r.model+' / '+r.color:sxLabel(r));
 $('sxScope').innerHTML=[...opts].map(([k,t])=>sxOpt(k,t)).join('');
 if(opts.has(prev))$('sxScope').value=prev;
 renderHistoryHub();
 $('sxDataBadge').innerHTML='<small>历史报表</small><b>'+Object.keys(state.monthlyHistory||{}).length+' 个月</b><button onclick="tab(\'import\')">管理数据</button>';
 loadEditor();
}
function loadEditor(){
 const k=$('sxScope').value,prev=$('sxSku').value,group=rows.filter(r=>seasonKeys(r).includes(k));
 $('sxSku').innerHTML=group.map(r=>sxOpt(r.asin,sxLabel(r))).join('');
 if(group.some(r=>r.asin===prev))$('sxSku').value=prev;
 const p=validRule(rulesFor()[k])?rulesFor()[k]:null;
 $('sxApplied').textContent=(p?'本级已保存':'本级未设置')+' · 优先级：ASIN > 颜色 > 型号 > 店铺';
 $('sxMode').value=p?.mode||'flat';$('sxStart').value=p?.start||iso(today()+60);$('sxEnd').value=p?.end||'';$('sxRate').value=p?.rate||1;
 for(const id of ['Prod','Buffer','Box'])$('sx'+id).value=p?.[id.toLowerCase()]||0;
 $('sxMonths').innerHTML=Array.from({length:12},(_,i)=>'<label>'+(i+1)+'月<input type="number" step=".05" min=".1" max="5" value="'+(p?.months[i]||1)+'"></label>').join('');
 $('sxLead').textContent='到仓 '+state.settings.lead+' 天；预留仅用于提前提醒。';
 previewSeason();
}
function chooseMode(mode){$('sxMode').value=mode;previewSeason()}
function quickStep(){$('sxMode').value='step';$('sxStart').value=iso(today()+60);$('sxEnd').value='';$('sxRate').value='';$('sxRate').focus();previewSeason()}
function setMonths(){
 const m=Object.entries(rulesFor()).filter(([k,p])=>k.startsWith('m:')&&p.mode==='month'&&validRule(p));
 if(!m.length)return toast('请先保存一个型号的月度指数');
 const x=prompt('输入要参考的型号 '+m.map(([k])=>k.slice(2)).join('、'));if(!x)return;
 const p=m.find(([k])=>k==='m:'+x.trim())?.[1];if(!p)return toast('未找到该型号');
 $('sxMode').value='month';$('sxMonths').querySelectorAll('input').forEach((el,i)=>el.value=p.months[i]);previewSeason()
}
function draftRule(){
 const val=id=>$('sx'+id).value,mode=val('Mode');
 return {mode,start:mode==='step'?val('Start'):iso(today()),end:mode==='step'?val('End'):'',rate:mode==='step'?+val('Rate'):1,months:Array.from($('sxMonths').querySelectorAll('input'),x=>mode==='month'?+x.value:1),prod:+val('Prod'),buffer:+val('Buffer'),box:+val('Box')};
}
function commitSeason(remove){
 const k=$('sxScope').value,p=draftRule(),next={...rulesFor()};
 if(remove){if(!next[k]||!confirm('移除当前范围策略并恢复上一级设置？'))return;delete next[k]}
 else{if(!validRule(p))return toast('请核对日期、倍数和备货参数');next[k]=p}
 if(sxSave({seasons:next})){renderStrategy();toast('已保存并重新计算，未生成单据')}
}
function tile(label,value){return '<div>'+label+'<strong>'+value+'</strong></div>'}
function signed(n){return n==null?'—':(n>0?'+':'')+fmt(n)}
$('sxForm').addEventListener('input',previewSeason);
function previewSeason(){
 const p=draftRule(),box=$('sxPreview'),r=rows.find(x=>x.asin===$('sxSku').value);
 for(const b of document.querySelectorAll('.sxModes [data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===p.mode));
 $('sxCopyMonths').classList.toggle('hide',p.mode!=='month');
 for(const [id,m] of [['Step','step'],['Monthly','month'],['Auto','auto']])$('sx'+id).classList.toggle('hide',p.mode!==m);
 if(!validRule(p)){box.textContent='请输入 0.1–5 之间的需求倍数，并核对日期、生产天数和箱规。';return}
 if(!r){box.textContent='导入销量和库存报表后可试算。';return}
 const f=forecastPreview(r,p),s=state.settings,k=$('sxScope').value,keys=seasonKeys(r);
 const overridden=keys.slice(0,keys.indexOf(k)).some(x=>validRule(rulesFor()[x]));
 const points=Array.from({length:12},(_,i)=>f.base==null?0:(f.total((i+1)*15)-f.total(i*15))/15),max=Math.max(.01,...points);
 const yearBack=(start,n)=>{
 const table=state.dailyHistory?.[r.asin]||{};let v=0,count=0;
 for(let i=0;i<n;i++){const date=new Date((start+i)*DAY);if(date.getUTCMonth()===1&&date.getUTCDate()===29)continue;date.setUTCFullYear(date.getUTCFullYear()-1);const q=table[date.getTime()/DAY];if(Number.isSafeInteger(q)&&q>=0){count++;v+=q}}
 return count?fmt(v/count)+' 件/日（有效 '+count+' 天）':'—'
};
const periods=[];for(let i=0;i<s.target;){let j=i+1;while(j<s.target&&j-i<30&&f.weight(i)===f.weight(j))j++;
 periods.push('<tr><td>'+iso(f.day+i).slice(5)+' 至 '+iso(f.day+j-1).slice(5)+'</td><td>'+f.weight(i).toFixed(2)+'×</td><td>'+fmt(f.base==null?null:f.base*f.weight(i))+'</td><td>'+fmt(f.base==null?null:f.total(j)-f.total(i))+'</td></tr>');i=j}
 box.innerHTML=`<h2>试算 · ${esc(r.asin)}</h2><p>${esc(f.label)} · 当前已生效 ${esc(r.fc.label)} · 未保存前不影响清单</p>
 ${overridden?'<p class="amber">本商品有更高优先级的策略，保存此范围不会覆盖它。</p>':''}
 <div class="sxGrid">${tile('固定方案（件）',fmt(f.original))}${tile('试算补货（件）',fmt(f.need))}${tile('变化（双）',signed(r.pack&&f.delta!=null?f.delta*r.pack:null))}</div>
 <p>未来 180 天日均销量（件） · 每柱 15 天，橙色高于基准</p>
 <div class="sxChart">${points.map((v,i)=>'<div title="'+iso(f.day+i*15)+' 起" style="height:'+v/max*82+'%;background:'+(v>f.base+1e-7?'#eb913f':'#4676ce')+'"><b>'+fmt(f.base==null?null:v)+'</b></div>').join('')}</div>
 <p>目标 ${s.target} 天 · 预计需求 ${fmt(f.demand)} 件 · FBA 可售 ${fmt(r.fba)} 件 · 预计入库 ${fmt(r.incoming)} 件</p>
 <div class="tablebox"><table><thead><tr><th>预测区间</th><th>倍数</th><th>日均件数</th><th>需求件数</th></tr></thead><tbody>${periods.join('')}</tbody></table></div>
 <p>${f.hist.source?'历史曲线来源：'+esc(f.hist.source):'暂无足够历史曲线'}${f.hist.monthly!=null?' · 有效月报 '+f.hist.monthly+' 个月':''}</p><p>去年销售同期 ${yearBack((dayOf(state.historyEnd)??(today()-1))-s.days+1,s.days)} ｜ 去年目标同期 ${yearBack(f.day,s.target)}</p><p>历史日均（件） · ${f.hist.windows.map(w=>w.days+'天 '+(w.count?fmt(w.total/w.count)+'（有效 '+w.count+' 天）':'—')).join(' ｜ ')}</p>`;
}

function deadline(d){return d==null?'—':iso(d)}
function planData(){
 const list=rows.filter(r=>r.need>0||r.kind==='urgent'||(r.fc.orderBy!=null&&r.fc.orderBy<=r.fc.day)).sort((a,b)=>(a.fc.shipBy??Infinity)-(b.fc.shipBy??Infinity));
 let price=0,boxes=0,untagged=0,unknown=0,ship=0,buy=0;
 const lines=list.map(r=>{
  const a=supplyAllocation(r),f=r.fc;
  ship+=a.ready||0;buy+=a.buy||0;
  if(a.buy>0){if(a.product?.pair_price>0)price+=a.buy*a.product.pair_price;else unknown++}
  if(a.ready>0){if(f.box)boxes+=Math.ceil(a.ready/f.box);else untagged++}
  const diff=f.delta!=null&&r.pack?f.delta*r.pack:null;
  return [r.model,r.color+' / '+r.size,r.asin,f.label,r.daily?.toFixed(2),f.demand==null?'':(f.demand/state.settings.target).toFixed(2),r.need!=null&&r.pack?r.need*r.pack:null,diff,a.ready,a.buy,deadline(f.exhausted),deadline(f.shipBy),deadline(f.orderBy),deadline(f.day+state.settings.lead),f.prod?deadline(f.day+f.prod+state.settings.lead):'—',f.peak==null?'—':iso(f.day+f.peak),f.peak==null||r.fba==null||!f.base?'—':Math.floor(r.fba-f.total(f.peak)+1e-8),a.label];
 });
 const heads=['型号','颜色 / 尺码','ASIN','策略','基准件/日','预测件/日','需求双','变化双','可发双','新购双','预计缺货','最晚发货','最晚下单','现发到仓','新购到仓','需求升高日','升高前结余件','执行建议'];
 const peak=rows.filter(r=>r.fc.delta>0).length;
 return {lines,heads,peak,tiles:tile('断货风险 ASIN',rows.filter(r=>r.kind==='urgent').length)+tile('增补 ASIN',peak)+
 (embedded&&linkedReady?tile('可发（双）',fmt(ship))+tile('新购（双）',fmt(buy))+tile('未税采购估算'+(unknown?' · 缺价 '+unknown+' 项':''),'¥'+price.toFixed(2))+tile('分 SKU 箱数'+(untagged?' · 缺箱规 '+untagged+' 项':''),untagged&&!boxes?'—':fmt(boxes)):'')};
}
function renderSchedule(){
 const {lines,heads,peak,tiles}=planData();
 $('sxOverview').innerHTML='<div class="sxFlex"><h2>未来 '+state.settings.target+' 天补货计划</h2><button onclick="tab(\'strategy\')">季节策略</button><button onclick="tab(\'schedule\')">查看计划 →</button></div><div class="sxGrid">'+tiles+'</div>';
 $('sxSummary').textContent='已配置 '+Object.keys(rulesFor()).length+' 条策略 · 增补 '+peak+' 个 ASIN · 减补 '+rows.filter(r=>r.fc.delta<0).length+' 个 ASIN';
 $('sxPlan').innerHTML=`<div class="sxFlex"><h2>补货计划 · ${iso(today())}</h2><button onclick="tab('strategy')">调整策略</button><button onclick="exportSchedule()">导出计划 CSV</button><button class="primary" onclick="tab('replenish')">去执行 →</button></div><div class="sxGrid">${tiles}</div>
 <p>日期按现货耗尽日倒推；未设生产周期不推算下单日。在途未确认，请执行前核对。</p>
 <div class="tablebox"><table><thead><tr>${heads.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${lines.map(line=>'<tr>'+line.map((v,i)=>'<td class="'+([11,12].includes(i)&&v<=iso(today())?'red':i===7&&v>0?'amber':'')+'">'+esc(v??'—')+'</td>').join('')+'</tr>').join('')||'<tr><td colspan="18">暂无待补货或风险商品</td></tr>'}</tbody></table></div>
 <p>变化双对比固定日销；负结余为预计缺口。缺价、箱规或匹配的项目不计入对应估算。</p>`;
}
function exportSchedule(){const {heads,lines}=planData();csvOut('季节补货计划.csv',[heads,...lines])}
/* Compact presentation only: move existing controls, never reset their state. */
function compactRestockLayout(){
 const settings=$('days').closest('.panel'),backupPanel=$('restore').closest('.panel');
 const collapse=(panel,title,statusId)=>{
  const details=document.createElement('details');details.className='panel compactFold';
  const summary=document.createElement('summary'),label=document.createElement('b');label.textContent=title;summary.append(label);
  if(statusId){const status=document.createElement('span');status.id=statusId;summary.append(status)}
  panel.before(details);details.append(summary);const content=document.createElement('div');content.className='compactFoldBody';details.append(content);
  for(const node of [...panel.childNodes]){if(node.nodeName==='H2')continue;content.append(node)}panel.remove();
 };
 collapse(settings,embedded?'本店补货参数':'共享补货参数','compactPolicySummary');collapse(backupPanel,'备份与恢复');
 const layout=$('historyHub').querySelector('.historyLayout');layout.prepend(layout.querySelector('.historyCoverage'));
 const month=$('sxMonthPick').closest('label');month.title='完整月份的按子商品业务报告；重传替换当月';
 const anomaly=$('sxAnomaly').closest('label');const marker=$('sxSaveAnomaly');const markRow=document.createElement('div');markRow.className='compactMark';anomaly.before(markRow);markRow.append(anomaly,marker);
 const importPanel=$('uploads').closest('.panel');importPanel.classList.add('compactLatest');
 const foot=document.querySelector('main>.foot');if(foot){const info=document.createElement('details');info.className='compactFoot';const sum=document.createElement('summary');sum.textContent='数据口径';foot.before(info);info.append(sum,foot)}
}
restockStyle.textContent+=`
/* Compact workbench: consistent spacing, readable status and accessible disclosures. */
main{padding:14px 18px}.embedded main{padding:0 2px 16px}.panel,.sx,#strategy .sx,#historyHub{padding:16px;border-radius:10px;box-shadow:none;margin:10px 0}.panel h2,.sx h2,#strategy .sxFlex h2,.sxHeader h2{font-size:17px;line-height:1.35;margin-bottom:6px}.sxHeader,#strategy .sxFlex:first-child{margin-bottom:10px}.sx p,.sxNote,.sx small{font-size:12px;line-height:1.5}.sxFlex{gap:8px;margin:8px 0}button{padding:7px 12px;min-height:34px}nav{gap:6px;margin-bottom:10px}nav button{padding:8px 13px}.toolbar{gap:8px;margin:10px 0}
.compactLatest .uploads{gap:10px}.compactLatest .drop{min-width:0;padding:12px}.compactLatest .filename{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:100%}.sxCutoff{background:transparent;border:0;border-radius:0;padding:8px 0;margin:8px 0;border-bottom:1px solid var(--line)}.sxCutoff input{min-height:34px;padding:6px 9px}.sxCutoff small{font-size:12px}
.batchHistory{padding:12px 14px;margin:0 0 12px;background:#f4f8ff}.batchHistory .sxFlex{margin:0;align-items:center}.batchHistory h3{font-size:15px}.batchHistory p{margin:3px 0}.compactTemplates summary,.historyDaily summary,.compactFoot summary{cursor:pointer;color:#2455a4;font-size:12px;font-weight:600}.compactTemplates{margin-top:8px}.compactTemplates[open] .sxFlex{margin:8px 0}
.historyLayout{grid-template-columns:minmax(0,1.65fr) minmax(260px,1fr);align-items:start;gap:12px}.historyEntry,.historyCoverage{padding:12px;background:#fff}.historyEntry h3,.historyCoverage h3{font-size:15px;white-space:nowrap;margin-bottom:8px}.historyCoverageHead{gap:8px}.historyCoverageHead h3{margin:0;flex:none}.historyCoverageHead #sxHistoryYear{width:112px;min-width:0;max-width:100%;min-height:34px;padding:6px 9px;flex:none}.historyCount{margin:0 0 8px}.historyCount b{font-size:20px}.historyMonths{gap:6px}.historyMonths button{min-height:48px;padding:5px 2px;font-size:12px}.historyMonths button.selected{outline:2px solid #3977d7;outline-offset:-2px}.historyMonths button small{font-size:11px}.historyEntry #sxMonthPick{max-width:none;min-height:36px;padding:7px 10px}.compactMark{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:8px 0}.compactMark .sxCheck{margin:0;font-size:12px}.compactMark button{font-size:12px;padding:5px 8px}.historyEntry .sxFlex{margin:8px 0}.historyEntry #sxMonthMsg{margin:0;overflow-wrap:anywhere;font-size:12px}.historyDaily{margin-top:10px;padding-top:9px}
.compactFold{padding:0;overflow:visible}.compactFold>summary{display:flex;cursor:pointer;gap:12px;align-items:center;padding:12px 16px;list-style:none;flex-wrap:wrap}.compactFold>summary:before{content:'›';font-size:20px;color:#567392;line-height:1}.compactFold[open]>summary:before{transform:rotate(90deg)}.compactFold>summary b{font-size:15px}.compactFold>summary span{color:#64748b;font-size:12px;margin-left:auto}.compactFoldBody{padding:0 16px 14px}.compactFoldBody .notice{margin:4px 0 10px;padding:8px 10px;font-size:12px}.compactFoldBody .settings{gap:10px}.compactFoldBody .settings small{font-size:11px}.compactFoldBody .toolbar{margin-bottom:6px}.compactFoot{margin:10px 3px}.compactFoot .foot{padding:8px 0}
#strategy .sxSplit{gap:12px}#strategy .sxSelectRow{gap:12px;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr) auto}.sxModes{gap:7px;margin:9px 0}.sxModes button{min-height:42px;padding:9px 11px;font-size:13px}.sxModes small{display:none}.sxSubhead{padding-top:12px;margin-top:12px!important}#sxForm .sxSave{margin-top:10px;padding-top:9px}#sxPreview .sxChart{height:132px}#sxPreview>.sxGrid>div{padding:12px}.sx :is(input:not([type=checkbox]):not([type=file]),select){min-height:36px;padding:7px 10px}
@media(max-width:1190px){.historyLayout{grid-template-columns:minmax(0,1.4fr) minmax(235px,1fr)}.historyMonths{grid-template-columns:repeat(4,minmax(0,1fr))}#strategy .sxSelectRow{grid-template-columns:1fr 1fr}.sxDataBadge{grid-column:1/-1}#strategy .sxSplit{grid-template-columns:1fr}}
@media(max-width:780px){main{padding:10px}.historyLayout{grid-template-columns:1fr}.historyMonths{grid-template-columns:repeat(4,minmax(0,1fr))}.compactFold>summary span{margin-left:0;flex:1 1 100%;padding-left:17px}#strategy .sxSelectRow{grid-template-columns:1fr}.compactLatest .uploads{grid-template-columns:1fr}.compactFoldBody .settings{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:420px){.historyMonths{grid-template-columns:repeat(3,minmax(0,1fr))}.compactFoldBody .settings{grid-template-columns:1fr}.panel,.sx,#strategy .sx,#historyHub{padding:12px}.compactFold{padding:0}.sxModes{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;
compactRestockLayout();
let cloudStore=hostShop,cloudRevision=0,cloudReady=false,cloudStopped=false,cloudQueue=Promise.resolve(),cloudDraftKey=key+':unsynced-v1',cloudSeq=0;
const cloudBar=document.createElement('div');cloudBar.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 2px 10px;padding:9px 12px;border-radius:8px;background:#eaf2ff;color:#244d83;font-size:13px';
const cloudLabel=document.createElement('span');cloudBar.append(cloudLabel);
const cloudBackup=document.createElement('button');cloudBackup.textContent='下载未同步备份';cloudBackup.hidden=true;cloudBackup.onclick=()=>{try{const raw=localStorage.getItem(cloudDraftKey);if(raw)download('Amazon补货未同步备份.json',raw,'application/json');else backup()}catch{backup()}};
cloudBar.append(cloudBackup);if(embedded)document.querySelector('main').before(cloudBar);
function cloudStatus(message,problem=false){cloudLabel.textContent=message;cloudBar.style.background=problem?'#fff3e0':'#eaf2ff';cloudBar.style.color=problem?'#875711':'#244d83';try{cloudBackup.hidden=!localStorage.getItem(cloudDraftKey)}catch{cloudBackup.hidden=false}}
function cloudClient(){if(parent.__supplyAuthUserId!==hostOwner||String(parent.__supplyCurrentStore?.()||'__legacy__')!==hostShop)throw Error('店铺或账号已切换');const db=parent.__supplyDB;if(!db)throw Error('云端连接未就绪');return db}
function cloudValid(v){return v&&['sales','inv','listing','domestic'].every(k=>Array.isArray(v[k]))&&v.map&&v.names&&validPolicy(v.settings)}
function cloudHasData(v){return ['sales','inv','listing','domestic'].some(k=>v[k]?.length)||Object.keys(v.monthlyHistory||{}).length||Object.keys(v.dailyHistory||{}).length||Object.keys(v.seasons||{}).length||Object.keys(v.map||{}).length}
function recoveredNotice(){return state.restoredReports?' · 已恢复旧报表，请更新最新销量及 FBA 库存；销售截止日暂按文件日期，需核对':''}
function cacheCloud(v){try{localStorage.setItem(key,JSON.stringify(v))}catch{}}
function queueCloudSave(){
 const snapshot=clone(state),seq=++cloudSeq;
 try{localStorage.setItem(cloudDraftKey,JSON.stringify(snapshot))}catch{}
 cacheCloud(snapshot);
 if(!cloudReady||cloudStopped){cloudStatus('未同步：云端未就绪。请下载备份后刷新。',true);return}
 cloudStatus('正在保存到云端…'+recoveredNotice());
 cloudQueue=cloudQueue.then(async()=>{
  if(cloudStopped)return;
  try{
   const db=cloudClient(),next=cloudRevision+1;
   const {error}=await db.from('supply_restock_snapshots').insert({owner_id:hostOwner,store_id:cloudStore,revision:next,payload:snapshot});
   if(error)throw error;
   cloudRevision=next;
   if(seq===cloudSeq){try{localStorage.removeItem(cloudDraftKey)}catch{}cloudStatus('云端已保存 · 版本 '+next+recoveredNotice())}
  }catch(err){cloudStopped=true;cloudStatus('云端保存未确认（可能有其他页面已更新）。未同步备份已保留；请下载备份并刷新核对。',true)}
 });
}
async function initCloud(){
 const main=document.querySelector('main');main.inert=true;cloudStatus('正在读取本店云端报表…');
 try{
  const db=cloudClient();
  if(hostShop==='__legacy__'){
   const {data:shop,error:shopError}=await db.from('supply_v2_stores').select('id').eq('owner_id',hostOwner).eq('name','BSERA 美国站（原有商品）').eq('marketplace','US').is('archived_at',null).maybeSingle();
   if(shopError||!shop?.id)throw Error('原有店铺未匹配正式云端店铺');cloudStore=shop.id;
  }
  if(!/^[0-9a-f-]{36}$/i.test(cloudStore))throw Error('请选择已迁移的店铺');
  const {data,error}=await db.from('supply_restock_snapshots').select('revision,payload,updated_at').eq('owner_id',hostOwner).eq('store_id',cloudStore).order('revision',{ascending:false}).limit(1).maybeSingle();
  if(error)throw error;cloudClient();
  if(data){if(!cloudValid(data.payload)||!Number.isSafeInteger(Number(data.revision)))throw Error('云端数据格式异常');cloudRevision=Number(data.revision);state={...clone(SEED),...data.payload};cacheCloud(state)}
  cloudReady=true;main.inert=false;update();requestSupplyStock(false);
  let draft=false;try{draft=!!localStorage.getItem(cloudDraftKey)}catch{}
  cloudStatus((data?'云端已读取 · 版本 '+cloudRevision:'本店暂未保存报表')+recoveredNotice()+(draft?' · 存在未同步备份，建议下载核对':''),draft);
  if(!data&&!draft&&cloudHasData(state))queueCloudSave();
 }catch(err){cloudStopped=true;cloudStatus('云端读取失败：未覆盖任何报表。请刷新重试或下载本机备份。',true);cloudBackup.hidden=false;update()}
}
if(embedded)initCloud();else update();
