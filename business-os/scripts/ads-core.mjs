import {parseDelimited} from './import-adapters.mjs';
const aliases={
 campaign:['Campaign Name','Campaign','广告活动','广告活动名称'],group:['Ad Group Name','Ad Group','广告组','广告组名称'],target:['Targeting','Keyword','Keyword Text','投放','关键词','投放目标'],match:['Match Type','匹配类型','匹配方式'],term:['Customer Search Term','Search Term','客户搜索词','顾客搜索词','搜索词'],impressions:['Impressions','展示量','曝光量'],clicks:['Clicks','点击量','点击次数'],spend:['Spend','Cost','花费','广告花费'],sales:['7 Day Total Sales','7 Day Total Sales ($)','7天总销售额','7天总销售额 ($)','7天总销售额（美元）'],orders:['7 Day Total Orders (#)','7 Day Total Orders','7天总订单数','7天总订单量','7天总订单数 (#)'],bid:['Current Bid','当前竞价'],currency:['Currency','币种'],start:['Start Date','开始日期'],end:['End Date','结束日期'],campaignId:['Campaign ID','广告活动ID'],groupId:['Ad Group ID','广告组ID'],targetId:['Targeting ID','Keyword ID','投放ID','关键词ID']};
const norm=x=>String(x??'').trim().toLowerCase();
function integer(s,label){if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))throw Error(label+'必须是非负整数');const n=Number(s.replace(/,/g,''));if(!Number.isSafeInteger(n))throw Error(label+'超出范围');return n}
function cents(s,label,optional=false){if(!s&&optional)return null;s=s.replace(/^\$\s*/,'');if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s))throw Error(label+'需为非负美元金额');const [a,b='']=s.replace(/,/g,'').split('.'),n=Number(a)*100+Number(b.padEnd(2,'0'));if(!Number.isSafeInteger(n))throw Error(label+'超出范围');return n}
function date(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+'T00:00:00Z').toISOString().slice(0,10)!==s)throw Error('日期无效：'+s);return Date.parse(s)}
function readAds(text,mode,w){
 const rows=parseDelimited(text),required=['campaign','group','target','match','impressions','clicks','spend','sales','orders',...(mode==='term'?['term']:[])];let h=-1,cols={};
 for(let i=0;i<Math.min(rows.length,10);i++){const head=rows[i].map(norm),m={};for(const [k,a] of Object.entries(aliases)){const ix=head.flatMap((x,j)=>a.map(norm).includes(x)?[j]:[]);if(ix.length>1)throw Error('重复或歧义字段：'+k);if(ix.length)m[k]=ix[0]}if(required.every(k=>k in m)){h=i;cols=m;break}}
 if(h<0)throw Error('缺少SP汇总字段或7天归因销售/订单字段；请使用模板，不混用14天归因');
 if(mode==='target'&&'term' in cols)throw Error('搜索词报表不能当作投放报告');
 const out=new Map();
 for(const r of rows.slice(h+1)){const get=k=>String(r[cols[k]]??'').trim(),campaign=get('campaign'),group=get('group'),target=get('target'),match=get('match').toUpperCase(),term=mode==='term'?get('term'):'';
 if(!campaign||!group||!target||!match||(mode==='term'&&!term))throw Error('缺少活动、广告组、投放、匹配类型或搜索词');
 if(get('currency')&&get('currency').toUpperCase()!=='USD')throw Error('仅接受USD');
 if((get('start')&&get('start')!==w.start)||(get('end')&&get('end')!==w.end))throw Error('报告日期不匹配，须为同一结束日的汇总报表，日期YYYY-MM-DD');
 const id=JSON.stringify([campaign,group,target,match,term]);if(out.has(id))throw Error('重复汇总行：'+campaign+' / '+target+' / '+term+'；请核对名称及汇总维度');
 const impressions=integer(get('impressions'),'展示'),clicks=integer(get('clicks'),'点击'),spend=cents(get('spend'),'花费'),sales=cents(get('sales'),'7天销售额'),orders=integer(get('orders'),'订单');if(clicks>impressions)throw Error('点击不能大于展示');
 out.set(id,{campaign,group,target,match,term,ids:[get('campaignId'),get('groupId'),get('targetId')],impressions,clicks,spend,sales,orders,bid:mode==='target'?cents(get('bid'),'当前竞价',true):null});
 }if(!out.size)throw Error('没有有效记录');return out
}
function metrics(r){return r?{...r,acos:r.sales>0?r.spend/r.sales:null,ctr:r.impressions>0?r.clicks/r.impressions:null,cvr:r.clicks>0?r.orders/r.clicks:null,cpc:r.clicks>0?r.spend/r.clicks:null}:null}
function analyzeAds(input,c){
 if(!c||!['target','term'].includes(c.mode)||typeof c.store!=='string'||!c.store.trim())throw Error('请确认店铺和报表类型');
 if(!Number.isFinite(c.targetAcos)||c.targetAcos<=0||c.targetAcos>1||!Number.isSafeInteger(c.minSpend)||c.minSpend<=0||!Number.isSafeInteger(c.minClicks)||c.minClicks<=0||!Number.isSafeInteger(c.minOrders)||c.minOrders<2||!Number.isFinite(c.maxChange)||c.maxChange<=0||c.maxChange>.2)throw Error('阈值无效，单次建议调整最多20%');
 const end=date(c.end),asOf=date(c.asOf);if(end>asOf||asOf-end>10*86400000)throw Error('报告截止日须在分析日前10天内');
 const ws={};for(const n of [7,14,30]){if(!input[n])throw Error('缺少'+n+'天报表');ws[n]=readAds(input[n],c.mode,{start:new Date(end-(n-1)*86400000).toISOString().slice(0,10),end:c.end})}
 const rows=[],actions=[],keys=new Set([...ws[7].keys(),...ws[14].keys(),...ws[30].keys()]);
 for(const id of keys){const a=metrics(ws[7].get(id)),b=metrics(ws[14].get(id)),d=metrics(ws[30].get(id)),r=d||b||a;let action='observe';
 const add=(code,reason,suggestedBid=null)=>{actions.push({campaign:r.campaign,group:r.group,target:r.target,match:r.match,term:r.term,code,reason,currentBid:c.bidVerified?r.bid:null,suggestedBid});action=code};
 const bid=(factor)=>{if(!c.bidVerified||!d||!Number.isSafeInteger(d.bid)||d.bid<=0)return null;const next=Math.floor(d.bid*factor);return Number.isSafeInteger(next)&&next>0&&next!==d.bid&&Math.abs(next-d.bid)/d.bid<=c.maxChange+1e-9?next:null};
 if(!a||!b||!d||[0,1,2].some(i=>new Set([a.ids[i],b.ids[i],d.ids[i]].filter(Boolean)).size>1)||['impressions','clicks','spend','sales','orders'].some(k=>a[k]>b[k]||b[k]>d[k]))add('data_review','窗口缺行、身份冲突或累计指标不一致，先核对原报表');
 else if(d.clicks>=c.minClicks&&d.spend>=c.minSpend&&d.orders===0&&d.sales===0)add(c.mode==='term'?'negative_exact_review':'reduce_pause_review',c.mode==='term'?'30天无归因销售及订单，人工核对相关性后考虑精准否定':'30天无归因销售及订单，复核归因与相关性后考虑降价或暂停',c.mode==='target'?bid(1-c.maxChange):null);
 else if(c.mode==='target'&&d.spend>=c.minSpend&&d.acos!==null&&b.acos!==null&&d.acos>c.targetAcos*1.2&&b.acos>c.targetAcos*1.2)add('bid_down_review','14/30天ACOS均高于目标20%以上',bid(1-Math.min(c.maxChange,.1)));
 else if(c.mode==='target'&&d.orders>=c.minOrders&&b.orders>=2&&a.orders>=1&&[a,b,d].every(x=>x.acos!==null&&x.acos<c.targetAcos*.8))add('bid_up_review','三个重叠窗口ACOS均低于目标80%，先核对利润、库存与预算',bid(1+Math.min(c.maxChange,.05)));
 else if(c.mode==='term'&&d.orders>=c.minOrders&&b.orders>0&&d.acos!==null&&b.acos!==null&&d.acos<=c.targetAcos&&b.acos<=c.targetAcos&&['BROAD','PHRASE','广泛','词组'].includes(d.match))add('exact_keyword_review','14/30天ACOS达标，核对是否已有精准投放及搜索词相关性');
 rows.push({campaign:r.campaign,group:r.group,target:r.target,match:r.match,term:r.term,windows:{7:a,14:b,30:d},action});
 }
 const totals={};for(const n of [7,14,30]){const t={impressions:0,clicks:0,spend:0,sales:0,orders:0};for(const r of ws[n].values())for(const k of Object.keys(t)){t[k]+=r[k];if(!Number.isSafeInteger(t[k]))throw Error('汇总金额超出范围')}totals[n]=metrics(t)}
 return {store:c.store,marketplace:'US',currency:'USD',mode:c.mode,end:c.end,attribution:'7-day',totals,rows,actions};
}
function reviewCsv(r){const safe=x=>{let s=String(x??'');if(/^[\s]*[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const h=['store','window_end','campaign','ad_group','target','match_type','search_term','action_review','reason','current_bid_usd','proposed_bid_usd','approval'];return '\ufeff'+[h,...r.actions.map(a=>[r.store,r.end,a.campaign,a.group,a.target,a.match,a.term,a.code,a.reason,a.currentBid===null?'':(a.currentBid/100).toFixed(2),a.suggestedBid===null?'':(a.suggestedBid/100).toFixed(2),'PENDING'])].map(row=>row.map(safe).join(',')).join('\r\n')}
export {readAds,analyzeAds,reviewCsv};
