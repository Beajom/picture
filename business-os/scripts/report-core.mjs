function buildReport(s){
 const fail=m=>{throw Error(m)},int=x=>Number.isSafeInteger(x)&&x>=0,num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
 const stamp=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(x)&&Number.isFinite(Date.parse(x));
 if(!s||s.schema_version!==1||!stamp(s.as_of)||!Array.isArray(s.rows))fail('invalid snapshot');
 const t=s.thresholds||{};if(!num(t.max_age_hours)||t.max_age_hours<1||!num(t.safety_days)||!num(t.target_acos)||!int(t.min_ad_spend_cents)||!num(t.low_margin)||t.low_margin>1)fail('invalid thresholds');
 const asOf=Date.parse(s.as_of),keys=new Set(),windows=new Set(),alerts=[],results=[];
 for(const r of s.rows){
  if(!r||!['company_id','store_id','sku_id','unit'].every(k=>typeof r[k]==='string'&&r[k].trim()===r[k]&&r[k].length>0)||!['USD','CNY'].includes(r.currency)||!int(r.window_days)||!r.window_days)fail('invalid row');
  const key=JSON.stringify([r.company_id,r.store_id,r.sku_id]);if(keys.has(key))fail('duplicate row '+key);keys.add(key);windows.add(r.window_days);
  const fields=['sales_units','sales_cents','ads_cents','ad_sales_cents','available_units','eligible_inbound_units','lead_days'];
  for(const k of fields)if(r[k]!==null&&!int(r[k]))fail('invalid '+k);
  if(r.contribution_cents!==null&&!Number.isSafeInteger(r.contribution_cents))fail('invalid contribution');
  const add=(type,detail)=>alerts.push({company_id:r.company_id,store_id:r.store_id,sku_id:r.sku_id,type,detail});
  const fresh=k=>{if(r[k]===null){add('missing_source',k);return false}if(!stamp(r[k])||Date.parse(r[k])>asOf)fail('invalid timestamp '+k);if((asOf-Date.parse(r[k]))/3600000>t.max_age_hours){add('stale_source',k);return false}return true};
  const inv=fresh('inventory_at'),ads=fresh('ads_at'),missing=[...fields,'contribution_cents'].filter(k=>r[k]===null);if(missing.length)add('missing_fields',missing.join(','));
  const pace=r.sales_units===null?null:r.sales_units/r.window_days;
  const coverage=inv&&pace>0&&r.available_units!==null?r.available_units/pace:null;
  const qty=inv&&pace>0&&r.available_units!==null&&r.eligible_inbound_units!==null&&r.lead_days!==null?Math.max(0,Math.ceil(pace*(r.lead_days+t.safety_days)-r.available_units-r.eligible_inbound_units)):null;
  if(qty!==null&&!Number.isSafeInteger(qty))fail('reorder overflow');if(qty>0)add('replenishment_review',String(qty)+' '+r.unit);
  if(coverage!==null&&r.lead_days!==null&&coverage<r.lead_days)add('coverage_below_lead','verify inbound arrival');
  const acos=ads&&r.ads_cents!==null&&r.ad_sales_cents>0?r.ads_cents/r.ad_sales_cents:null;
  if(ads&&r.ads_cents>0&&r.ads_cents>=t.min_ad_spend_cents&&r.ad_sales_cents===0)add('ads_no_attributed_sales','review attribution lag');
  if(acos!==null&&r.ads_cents>=t.min_ad_spend_cents&&acos>t.target_acos)add('acos_review',String(acos));
  const margin=r.sales_cents>0&&r.contribution_cents!==null?r.contribution_cents/r.sales_cents:null;if(margin!==null&&margin<t.low_margin)add('margin_review',String(margin));
  results.push({company_id:r.company_id,store_id:r.store_id,sku_id:r.sku_id,currency:r.currency,unit:r.unit,coverage_days:coverage,replenishment_estimate:qty,acos,contribution_margin:margin});
 }
 if(windows.size>1)fail('mixed reporting windows');
 return {schema_version:1,as_of:s.as_of,mode:'read-only-review',rows:results,alerts};
}
export {buildReport};
