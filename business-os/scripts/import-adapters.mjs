// Local-only adapters. Each run is one company, one store, one marketplace.
function parseDelimited(text){
 const s=String(text).replace(/^\uFEFF/,'');if(!s.trim())throw Error('空文件');
 const first=s.split(/\r?\n/).find(x=>x.trim())||'',sep=first.includes('\t')?'\t':',';
 const out=[];let row=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false};
 const end=()=>{push();if(row.some(x=>x.trim()!==''))out.push(row);row=[]};
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
 if(c===sep){push();continue}if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;end();continue}
 if(closed)throw Error('引号后存在无效字符');if(c==='"'){if(field!=='')throw Error('无效CSV引号');quoted=true}else field+=c}
 if(quoted)throw Error('CSV引号未闭合');end();return out;
}
const key=x=>String(x??'').trim().toLowerCase();
function records(text,required){
 const rows=parseDelimited(text);let n=-1,head;
 for(let i=0;i<Math.min(rows.length,10);i++){const h=rows[i].map(key);if(required.every(g=>g.some(x=>h.includes(key(x))))){n=i;head=h;break}}
 if(n<0)throw Error('报表缺少必需字段：'+required.map(g=>g[0]).join(' / '));
 if(new Set(head.filter(Boolean)).size!==head.filter(Boolean).length)throw Error('报表表头重复');
 return rows.slice(n+1).map((r,i)=>{if(r.length>head.length&&r.slice(head.length).some(x=>x.trim()))throw Error('第 '+(i+n+2)+' 行列数超出表头');return Object.fromEntries(head.filter(Boolean).map(h=>[h,String(r[head.indexOf(h)]??'').trim()]))});
}
const pick=(r,aliases)=>{for(const a of aliases)if(Object.hasOwn(r,key(a)))return r[key(a)];return ''};
const ASIN=['asin','（子）ASIN','(Child) ASIN','Child ASIN','子ASIN'];
function asin(r){const a=pick(r,ASIN).toUpperCase();if(!/^[A-Z0-9]{10}$/.test(a))throw Error('ASIN无效：'+a);return a}
function quantity(x,label){if(x==='')return null;if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(x))throw Error(label+' 必须为非负整数');const n=Number(x.replace(/,/g,''));if(!Number.isSafeInteger(n))throw Error(label+' 超出范围');return n}
function cents(x,label,currency,signed=false){if(x==='')return null;let s=x.trim();if(s.startsWith('$')){if(currency!=='USD')throw Error(label+' 币种不符');s=s.slice(1)}else if(/^[¥￥]/.test(s)){if(currency!=='CNY')throw Error(label+' 币种不符');s=s.slice(1)}
 if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)||(!signed&&s.startsWith('-')))throw Error(label+' 金额格式无效');
 const negative=s.startsWith('-');const [major,minor='']=s.replace(/^-|,/g,'').split('.');const n=Number(major)*100+Number(minor.padEnd(2,'0'));if(!Number.isSafeInteger(n))throw Error(label+' 超出范围');return negative?-n:n}
const uniq=(map,id,row)=>{if(map.has(id))throw Error('重复ASIN：'+id);map.set(id,row)};
function readSales(text,currency){
 const units=['已订购商品数量','Units Ordered'],revenue=['已订购商品销售额','Ordered Product Sales'];const map=new Map();
 for(const r of records(text,[ASIN,units])){const a=asin(r);uniq(map,a,{units:quantity(pick(r,units),'销量'),revenue:cents(pick(r,revenue),'销售额',currency)})}
 if(!map.size)throw Error('销量报表为空');return map;
}
function readInventory(text){
 const avail=['afn-fulfillable-quantity'],sku=['sku','seller-sku'],fn=['fnsku'],cond=['condition'];const map=new Map(),seen=new Set();
 for(const r of records(text,[['asin'],avail,sku,fn,cond])){const a=asin(r),s=pick(r,sku),f=pick(r,fn),c=pick(r,cond).toLowerCase();if(!s||!f||!c)throw Error('库存记录缺少SKU、FNSKU或商品状况：'+a);if(c!=='new')continue;
 const k=JSON.stringify([a,s,f,c]);if(seen.has(k))throw Error('库存重复记录：'+a+' '+s);seen.add(k);const q=quantity(pick(r,avail),'FBA可售');if(q===null)throw Error('库存缺少可售数量：'+a);const total=(map.get(a)||0)+q;if(!Number.isSafeInteger(total))throw Error('库存超出范围');map.set(a,total)}
 if(!map.size)throw Error('无New状态库存行');return map;
}
function readRestock(text){const map=new Map();
 for(const r of records(text,[['asin'],['销量件数'],['FBA可售']])){const a=asin(r);uniq(map,a,{units:quantity(pick(r,['销量件数']),'销量'),available:quantity(pick(r,['FBA可售']),'FBA可售')})}
 if(!map.size)throw Error('补货明细为空');return map;
}
// Standardized, one ASIN per row; these are NOT raw Amazon Ads reports.
function readExtra(text,currency){const map=new Map();if(!text||!text.trim())return map;
 for(const r of records(text,[['asin']])){const a=asin(r),cur=pick(r,['currency']).toUpperCase();if(cur!==currency)throw Error('补充数据币种不符：'+a);uniq(map,a,{ads:cents(pick(r,['ads_spend']),'广告花费',currency),adSales:cents(pick(r,['ads_sales']),'广告归因销售额',currency),contribution:cents(pick(r,['contribution']),'贡献利润',currency,true),inbound:quantity(pick(r,['eligible_inbound_units']),'已确认有效在途')})}
 return map;
}
function validDate(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s}
function timestamp(s){if(typeof s!=='string'||!/(Z|[+-]\d{2}:\d{2})$/.test(s)||!Number.isFinite(Date.parse(s)))throw Error('数据时间必须包含时区');return new Date(s).toISOString()}
function makeSnapshot(input,cfg){
 const {company_id,store_id,currency,lead_days,thresholds}=cfg;
 if(![company_id,store_id].every(x=>typeof x==='string'&&x.trim()===x&&x.length>0)||!['USD','CNY'].includes(currency)||!Number.isSafeInteger(lead_days)||lead_days<0)throw Error('请确认公司、店铺、币种及交期');
 const as_of=timestamp(cfg.as_of),inventory_at=timestamp(cfg.inventory_at);
 if(Date.parse(inventory_at)>Date.parse(as_of))throw Error('库存时间晚于分析时间');
 if(!validDate(cfg.sales_start)||!validDate(cfg.sales_end)||cfg.sales_start>cfg.sales_end||cfg.sales_end>as_of.slice(0,10))throw Error('销量统计区间无效');
 const window_days=(Date.parse(cfg.sales_end)-Date.parse(cfg.sales_start))/86400000+1;
 if(window_days>365)throw Error('统计区间不得超过365天');
 if((Date.parse(as_of.slice(0,10))-Date.parse(cfg.sales_end))/86400000>3)throw Error('销量报告截止日超过3天，请更新报告');
 const extra=readExtra(input.extra,currency),hasAds=[...extra.values()].some(x=>x.ads!==null||x.adSales!==null),ads_at=hasAds?timestamp(cfg.ads_at):null;
 if(hasAds&&(cfg.ads_start!==cfg.sales_start||cfg.ads_end!==cfg.sales_end))throw Error('广告与销量统计区间必须相同');
 if(ads_at&&Date.parse(ads_at)>Date.parse(as_of))throw Error('广告时间晚于分析时间');
 const hasRestock=!!input.restock?.trim();if(hasRestock&&(input.sales?.trim()||input.inventory?.trim()))throw Error('补货明细与原始报表不能同时导入');
 let sales,inv;if(hasRestock){const r=readRestock(input.restock);sales=new Map([...r].map(([k,v])=>[k,{units:v.units,revenue:null}]));inv=new Map([...r].filter(([,v])=>v.available!==null).map(([k,v])=>[k,v.available]))}else{if(!input.sales?.trim()||!input.inventory?.trim())throw Error('请选择销量和库存两份报告，或补货明细');sales=readSales(input.sales,currency);inv=readInventory(input.inventory)}
 const ids=new Set([...sales.keys(),...inv.keys()]);for(const k of extra.keys())if(!ids.has(k))throw Error('补充数据ASIN无法匹配：'+k);
 return {schema_version:1,as_of,thresholds,source:{dimension:'ASIN',sales_start:cfg.sales_start,sales_end:cfg.sales_end,mode:hasRestock?'restock-export':'amazon-reports',inventory_at,ads_at},rows:[...ids].sort().map(a=>{const s=sales.get(a),e=extra.get(a);return {company_id,store_id,sku_id:'ASIN:'+a,currency,unit:'pack',window_days,sales_units:s?.units??null,sales_cents:s?.revenue??null,ads_cents:e?.ads??null,ad_sales_cents:e?.adSales??null,contribution_cents:e?.contribution??null,available_units:inv.get(a)??null,eligible_inbound_units:e?.inbound??null,lead_days,inventory_at:inv.has(a)?inventory_at:null,ads_at:e&&(e.ads!==null||e.adSales!==null)?ads_at:null}})};
}
export {parseDelimited,readSales,readInventory,readRestock,readExtra,makeSnapshot};
