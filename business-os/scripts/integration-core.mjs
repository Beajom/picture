import {buildReport} from './report-core.mjs';
import {parseDelimited} from './import-adapters.mjs';
const text=x=>typeof x==='string'&&x.trim()!==''&&x.length<=300;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const time=x=>typeof x==='string'&&/(Z|[+-]\d{2}:\d{2})$/.test(x)&&Number.isFinite(Date.parse(x));
const fail=m=>{throw Error(m)};
const fresh=(t,asOf,h)=>time(t)&&Date.parse(t)<=Date.parse(asOf)&&(Date.parse(asOf)-Date.parse(t))/3600000<=h;
function readMapping(csv){
 const rows=parseDelimited(csv);if(!rows.length)fail('映射为空');
 const h=rows[0].map(x=>x.trim().toLowerCase()),needed=['asin','supply_sku','finance_sku','pairs_per_pack'];
 if(new Set(h).size!==h.length||!needed.every(x=>h.includes(x)))fail('映射缺少字段或表头重复');
 const maps=new Map(),supply=new Set(),finance=new Set();
 for(const r of rows.slice(1)){const v=k=>String(r[h.indexOf(k)]??'').trim(),a=v('asin').toUpperCase(),s=v('supply_sku'),f=v('finance_sku'),p=v('pairs_per_pack');
 if(!/^[A-Z0-9]{10}$/.test(a)||!text(s)||!text(f)||!/^[1-9]\d*$/.test(p)||!int(Number(p)))fail('映射无效：'+a);
 if(maps.has(a)||supply.has(s)||finance.has(f))fail('存在重复或共享映射：'+a+'；请先明确库存分配，不能重复占用库存');
 supply.add(s);finance.add(f);maps.set(a,{asin:a,supplySku:s,financeSku:f,pairs:Number(p)});
 }if(!maps.size)fail('映射无有效记录');return maps;
}
function validateSupply(x){
 if(!x||x.format!=='bsera-supply-finance-v1'||!text(x.store)||!time(x.capturedAt)||!Array.isArray(x.inventory)||!Array.isArray(x.orders)||x.inventory.length>10000||x.orders.length>5000)fail('不是有效的Supply核对资料');
 const ids=new Set(),sku=new Map(),ambiguous=new Set();
 for(const r of x.inventory){if(!r||!text(r.id)||ids.has(r.id)||!int(r.quantity))fail('库存记录ID或双数无效');ids.add(r.id);
 if(!text(r.sku))continue;if(sku.has(r.sku))ambiguous.add(r.sku);else sku.set(r.sku,r)}
 const orders=new Set();for(const r of x.orders){if(!r||!text(r.id)||orders.has(r.id)||!text(r.orderNo))fail('采购记录无效或重复');orders.add(r.id)}
 return {sku,ambiguous,orders:x.orders.map(r=>({orderNo:r.orderNo,date:String(r.date??''),status:String(r.status??''),quantity:int(r.quantity)?r.quantity:null,expectedDate:String(r.expectedDate??'')}))};
}
function validateFinance(x){
 if(!x||x.format!=='business-os-finance-v1'||!text(x.orgId)||!text(x.company)||!time(x.capturedAt)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(x.month)||x.currency!=='CNY'||!Array.isArray(x.rows)||x.rows.length>10000)fail('不是有效的财务SKU核对资料');
 const bySku=new Map();for(const r of x.rows){if(!r||!text(r.sku)||bySku.has(r.sku)||!['revenue','cost','expense','contribution'].every(k=>Number.isSafeInteger(r[k]))||r.revenue-r.cost-r.expense!==r.contribution||typeof r.costEvidence!=='boolean')fail('财务行重复或金额不平：'+String(r?.sku||''));bySku.set(r.sku,r)}
 return bySku;
}
function integrate(snapshot,supply,finance,mapping,cfg){
 const report=buildReport(snapshot);if(!report.rows.length)fail('经营快照为空');
 const orgs=new Set(snapshot.rows.map(r=>r.company_id)),stores=new Set(snapshot.rows.map(r=>r.store_id));if(orgs.size!==1||stores.size!==1||!cfg||!cfg.confirmScope||![...orgs].includes(cfg.companyId)||![...stores].includes(cfg.storeId))fail('仅允许同一公司和店铺，经确认后分析');
 if(snapshot.rows.some(r=>r.unit!=='pack'||!/^ASIN:[A-Z0-9]{10}$/.test(r.sku_id)))fail('需导入ASIN销售包装维度的经营快照');
 const asOf=cfg.asOf;if(!time(asOf)||Date.parse(asOf)<Date.parse(snapshot.as_of))fail('分析时间无效');
 const hours=snapshot.thresholds.max_age_hours;
 if(supply&&supply.store!==cfg.supplyStore)fail('Supply店铺标识不匹配');
 if(finance&&finance.orgId!==cfg.financeOrg)fail('财务账套标识不匹配');
 const inv=supply?validateSupply(supply):null,fin=finance?validateFinance(finance):null, maps=readMapping(mapping);
 const invFresh=!!supply&&fresh(supply.capturedAt,asOf,hours),baseFresh=fresh(snapshot.as_of,asOf,hours),finFresh=!!finance&&fresh(finance.capturedAt,asOf,hours);
 const tasks=[],rows=[];const add=(key,type,detail)=>tasks.push({id:JSON.stringify([cfg.companyId,cfg.storeId,key,type]),key,type,detail,status:'pending',note:''});
 if(!baseFresh)add('全局','经营快照过期','更新经营数据后再作决策');
 if(!invFresh)add('全局','Supply数据缺失或过期','国内库存不能作为采购抵扣依据');
 if(!finFresh)add('全局','财务资料缺失或过期','重新从财务系统导出已同步账套');
 if(finance&&!cfg.confirmFinanceStore)add('全局','账套店铺范围待确认','财务按公司SKU汇总，不能自动归属到店铺');
 const raw=new Map(snapshot.rows.map(r=>[r.sku_id,r]));
 for(const a of report.alerts){const r=raw.get(a.sku_id),inventoryAction=['replenishment_review','coverage_below_lead'].includes(a.type),adsAction=['acos_review','ads_no_attributed_sales'].includes(a.type);if((inventoryAction&&(!baseFresh||!fresh(r?.inventory_at,asOf,hours)))||(adsAction&&(!baseFresh||!fresh(r?.ads_at,asOf,hours)))||(!baseFresh&&a.type==='margin_review'))continue;add(a.sku_id,a.type,a.detail)}
 for(const r of snapshot.rows){if(r.inventory_at&&!fresh(r.inventory_at,asOf,hours)&&fresh(r.inventory_at,snapshot.as_of,hours))add(r.sku_id,'库存资料已过期','重新导入FBA库存');if(r.ads_at&&!fresh(r.ads_at,asOf,hours)&&fresh(r.ads_at,snapshot.as_of,hours))add(r.sku_id,'广告资料已过期','重新导入广告数据')}
 for(const r of report.rows){const a=r.sku_id.slice(5),m=maps.get(a),source=raw.get(r.sku_id);
 let domestic=null,packs=null,procure=null,ledger=null;
 if(!m)add(a,'缺少产品映射','需核对内部SKU、财务SKU及每包双数');
 else{
 if(invFresh&&inv&&!inv.ambiguous.has(m.supplySku)&&inv.sku.has(m.supplySku)){domestic=inv.sku.get(m.supplySku).quantity;packs=Math.floor(domestic/m.pairs)}
 else if(invFresh)add(a,'国内库存未匹配','SKU不存在或重复，不能视为零库存');
 const demand=r.replenishment_estimate;
 if(baseFresh&&fresh(source.inventory_at,asOf,hours)&&demand!==null&&packs!==null&&cfg.confirmDomesticAvailable){
 procure=Math.max(0,demand-packs)*m.pairs;if(!int(procure))fail('采购估算溢出');if(procure>0)add(a,'采购计划草稿','建议核查采购 '+procure+' 双，尚未扣未交付采购订单')
 }
 if(finFresh&&cfg.confirmFinanceStore&&fin.has(m.financeSku)){const row=fin.get(m.financeSku);ledger={...row,month:finance.month,currency:'CNY'};if(!row.costEvidence)add(a,'销售成本证据缺失','账面贡献不能视为实际利润')}
 else if(finFresh&&cfg.confirmFinanceStore)add(a,'财务SKU未匹配','不估算利润');
 }
 rows.push({asin:a,supplySku:m?.supplySku??null,financeSku:m?.financeSku??null,pairsPerPack:m?.pairs??null,fbaPacks:source.available_units,domesticPairs:domestic,domesticPacks:packs,restockPacks:baseFresh&&fresh(source.inventory_at,asOf,hours)?r.replenishment_estimate:null,procurementPairs:procure,ledger});
 }
 const valid=new Set(report.rows.map(r=>r.sku_id.slice(5)));for(const a of maps.keys())if(!valid.has(a))add(a,'映射未使用','当前经营快照无此ASIN');
 return {format:'business-os-review-v2',asOf,scope:{company:cfg.companyId,store:cfg.storeId,supplyStore:supply?.store??null,financeOrg:finance?.orgId??null},rows,tasks,orders:invFresh?inv.orders:[],financeMonth:finance?.month??null,financeCurrency:'CNY',sources:{business:snapshot.as_of,supply:supply?.capturedAt??null,finance:finance?.capturedAt??null}};
}
function reviewTask(packet,id,status,note){
 if(!['pending','approved_draft','rejected','deferred'].includes(status)||typeof note!=='string'||note.length>1000)fail('审核状态无效');
 if(status!=='pending'&&!note.trim())fail('请填写审核依据');
 if(!packet.tasks.some(t=>t.id===id))fail('任务不存在');
 return {...packet,tasks:packet.tasks.map(t=>t.id===id?{...t,status,note:note.trim()}:t)}
}
function taskCsv(packet){
 const safe=x=>{let s=String(x??'');if(/^[\s]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 return '\ufeff'+[['company','store','source','task','detail','review','note'],...packet.tasks.map(t=>[packet.scope.company,packet.scope.store,t.key,t.type,t.detail,t.status,t.note])].map(r=>r.map(safe).join(',')).join('\r\n')
}
export {readMapping,validateSupply,validateFinance,integrate,reviewTask,taskCsv};
