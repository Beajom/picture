import { materialPurchaseHandler } from "./material-purchase.js";
function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store'}})}
function err(e,status=400){return json({error:e instanceof Error?e.message:String(e)},status)}
const id=()=>crypto.randomUUID();
const modelOf=(code='')=>String(code).split('-')[0]||'';
async function enrichProductionOrders(env,orders){
  return await Promise.all((orders||[]).map(async o=>{
    const items=await all(env.DB,`SELECT i.quantity,p.internal_code
      FROM production_order_items i
      JOIN products p ON p.id=i.product_id
      WHERE i.production_order_id=?`,o.id);
    const grouped={};
    for(const it of items){
      const mdl=modelOf(it.internal_code||'');
      if(!mdl)continue;
      grouped[mdl]=(grouped[mdl]||0)+num(it.quantity);
    }
    const material_requirements=[];
    for(const [mdl,qty] of Object.entries(grouped)){
      const mats=await all(env.DB,'SELECT id,material_code,name,unit,finished_units_per_material FROM materials WHERE applicable_model=? ORDER BY material_code',mdl);
      for(const mat of mats){
        const pairsPerMaterial=Math.max(num(mat.finished_units_per_material)||2,0.0001);
        const need=Math.ceil(qty/pairsPerMaterial);
        material_requirements.push({
          material_id:mat.id,
          material_code:mat.material_code||'',
          name:mat.name||mat.material_code||'耗材',
          unit:mat.unit||'个',
          model:mdl,
          finished_pairs:qty,
          consumed:need,
          pairs_per_material:pairsPerMaterial
        });
      }
    }
    return {...o,material_requirements};
  }));
}
async function all(db,sql,...args){return (await db.prepare(sql).bind(...args).all()).results||[]}
async function one(db,sql,...args){return await db.prepare(sql).bind(...args).first()}
async function exec(db,sql,...args){return await db.prepare(sql).bind(...args).run()}
function num(v){const n=Number(v);return Number.isFinite(n)?n:0}
function cleanMaterialText(v,max){return String(v??'').trim().slice(0,max)}
async function ensureMaterialDetailFields(env){
  // Existing production D1 tables are migrated in place; no stock updates or resets.
  const fields=await all(env.DB,"PRAGMA table_info(materials)");
  const existing=new Set(fields.map(x=>x.name));
  for(const name of ['material_grade','material_spec']){
    if(existing.has(name))continue;
    try{await exec(env.DB,'ALTER TABLE materials ADD COLUMN '+name+" TEXT NOT NULL DEFAULT ''")}
    catch(e){if(!/duplicate column name/i.test(String(e?.message||e)))throw e}
  }
}

function csvCell(v){
  const s=String(v??'');
  return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s
}
function inventoryStatus(qty,safety){
  qty=num(qty);safety=Math.max(0,num(safety));
  if(qty<=0)return '缺货';
  if(safety<=0)return '未设置预警';
  if(qty<=Math.max(1,Math.floor(safety*.5)))return '严重预警';
  if(qty<=safety)return '库存预警';
  if(qty<=Math.ceil(safety*1.25))return '接近预警';
  return '正常'
}
function suggestPurchase(qty,safety){
  qty=num(qty);safety=Math.max(0,num(safety));
  return safety>0?Math.max(0,Math.ceil(safety*2-qty)):0
}
async function ensureOutboundMetaTables(env){
  await exec(env.DB,`CREATE TABLE IF NOT EXISTS outbound_shipping_meta(
    outbound_order_id TEXT PRIMARY KEY,
    transport_method TEXT NOT NULL DEFAULT '',
    fba_shipment_id TEXT NOT NULL DEFAULT '',
    tracking_no TEXT NOT NULL DEFAULT '',
    warehouse_code TEXT NOT NULL DEFAULT '',
    ship_from_address TEXT NOT NULL DEFAULT '',
    ship_to_address TEXT NOT NULL DEFAULT '',
    raw_fba_text TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  // Keep the original outbound_order_items schema untouched; all per-line box
  // details are additive and remain compatible with existing single-SKU orders.
  await exec(env.DB,`CREATE TABLE IF NOT EXISTS outbound_item_packing(
    item_id TEXT PRIMARY KEY REFERENCES outbound_order_items(id) ON DELETE CASCADE,
    units_per_box INTEGER NOT NULL DEFAULT 200,
    number_of_boxes INTEGER NOT NULL DEFAULT 0,
    box_length_in REAL,
    box_width_in REAL,
    box_height_in REAL,
    box_weight_lb REAL,
    expiration_date TEXT NOT NULL DEFAULT '',
    manufacturing_lot TEXT NOT NULL DEFAULT ''
  )`);
  await exec(env.DB,`CREATE TABLE IF NOT EXISTS outbound_pack_config(
    outbound_order_id TEXT PRIMARY KEY REFERENCES outbound_orders(id) ON DELETE CASCADE,
    packing_mode TEXT NOT NULL DEFAULT '独立装箱'
  )`);
  // A batch is atomic in D1. This guard aborts the whole transaction if a SKU
  // has insufficient inventory, including when it appears on multiple lines.
  // Additive migrations for imported FBA units and forwarder carton specifications.
  for(const [table,column,type] of [
    ['outbound_shipping_meta','forwarder_box_manifest',"TEXT NOT NULL DEFAULT '[]'"],
    ['outbound_item_packing','fba_units','INTEGER'],
    ['outbound_item_packing','pairs_per_sale_unit','INTEGER'],
    ['outbound_item_packing','fba_units_per_box','INTEGER'],
    ['outbound_item_packing','source_box_count','INTEGER']
  ]){
    const columns=new Set((await all(env.DB,'PRAGMA table_info('+table+')')).map(x=>x.name));
    if(!columns.has(column)){
      try{await exec(env.DB,'ALTER TABLE '+table+' ADD COLUMN '+column+' '+type)}
      catch(e){if(!/duplicate column/i.test(String(e?.message||e)))throw e}
    }
  }
  await exec(env.DB,"CREATE TABLE IF NOT EXISTS outbound_edit_revisions(outbound_order_id TEXT PRIMARY KEY REFERENCES outbound_orders(id) ON DELETE CASCADE,version INTEGER NOT NULL DEFAULT 0,modified_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
  await exec(env.DB,"CREATE TABLE IF NOT EXISTS outbound_edit_inventory_guard(id TEXT PRIMARY KEY,product_id TEXT NOT NULL,delta_qty INTEGER NOT NULL)");
  await exec(env.DB,"CREATE TRIGGER IF NOT EXISTS outbound_edit_stock_guard BEFORE INSERT ON outbound_edit_inventory_guard BEGIN SELECT CASE WHEN COALESCE((SELECT available_qty FROM inventory WHERE product_id=NEW.product_id),-1)<NEW.delta_qty THEN RAISE(ABORT,'库存不足，整张出库单未保存') END; END");
  await exec(env.DB,"CREATE TRIGGER IF NOT EXISTS outbound_edit_stock_guard_v2 BEFORE INSERT ON outbound_edit_inventory_guard BEGIN SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM inventory WHERE product_id=NEW.product_id) OR COALESCE((SELECT available_qty FROM inventory WHERE product_id=NEW.product_id),-1)<NEW.delta_qty THEN RAISE(ABORT,'SKU库存记录不存在或可用库存不足，未保存') END; END");
  await exec(env.DB,`CREATE TRIGGER IF NOT EXISTS outbound_multi_stock_guard
    BEFORE INSERT ON outbound_order_items BEGIN
      SELECT CASE WHEN
        (SELECT COALESCE(SUM(quantity),0) FROM outbound_order_items
         WHERE outbound_order_id=NEW.outbound_order_id AND product_id=NEW.product_id)
          + NEW.quantity >
        COALESCE((SELECT available_qty FROM inventory WHERE product_id=NEW.product_id),-1)
        THEN RAISE(ABORT,'库存不足，出库未创建')
      END;
    END`);
}
async function ensureProfessionalPurchaseContractTable(env){
  await exec(env.DB,`CREATE TABLE IF NOT EXISTS purchase_contract_documents(
    purchase_order_id TEXT PRIMARY KEY REFERENCES purchase_orders(id) ON DELETE CASCADE,
    fields_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
}
const PROFESSIONAL_CONTRACT_KEYS=new Set(['contract_no','contract_title','sign_date','sign_location','buyer_company','buyer_address','buyer_phone','buyer_representative','supplier_company','supplier_address','supplier_phone','supplier_representative','supplier_bank','supplier_account','delivery_address','transport_terms','payment_terms','quality_terms','packaging_terms','acceptance_terms','supplier_liability','buyer_liability','invoice_terms','amendment_terms','dispute_terms','other_terms','signed_on_buyer','signed_on_supplier','show_buyer_stamp','stamp_choice_confirmed','sign_note']);
function normalizeProfessionalContract(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('合同信息格式错误');
  const result={};
  for(const [key,val] of Object.entries(raw)){
    if(!PROFESSIONAL_CONTRACT_KEYS.has(key))continue;
    if(key==='show_buyer_stamp'||key==='stamp_choice_confirmed'){result[key]=val===true;continue}
    if(typeof val!=='string')throw new Error('合同字段必须填写文字');
    if(val.length>5000)throw new Error('单个合同条款不能超过5000字符');
    result[key]=val.trim();
  }
  if(JSON.stringify(result).length>30000)throw new Error('合同内容过长，请精简文本');
  return result;
}

async function ensureProductArchiveTable(env){
  await exec(env.DB,"CREATE TABLE IF NOT EXISTS product_archives(product_id TEXT PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,archived_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,reason TEXT NOT NULL DEFAULT '历史单据保护')");
}
async function ensureProductVisibilityTable(env){
  await exec(env.DB,`CREATE TABLE IF NOT EXISTS product_visibility(
    product_id TEXT PRIMARY KEY,
    hidden INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
}

async function ensureInventoryReportTables(env){
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS inventory_report_settings(
      id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      frequency TEXT NOT NULL DEFAULT 'daily',
      time_local TEXT NOT NULL DEFAULT '09:00',
      weekday INTEGER NOT NULL DEFAULT 1,
      day_of_month INTEGER NOT NULL DEFAULT 1,
      timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
      last_run_period TEXT,
      last_run_at TEXT,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS inventory_reports(
      id TEXT PRIMARY KEY,
      generated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      reason TEXT NOT NULL DEFAULT 'manual',
      period_key TEXT,
      total_qty INTEGER NOT NULL DEFAULT 0,
      total_value REAL NOT NULL DEFAULT 0,
      sku_count INTEGER NOT NULL DEFAULT 0,
      low_stock_count INTEGER NOT NULL DEFAULT 0,
      file_key TEXT NOT NULL,
      file_name TEXT NOT NULL
    )`)
  ]);
  await exec(env.DB,`INSERT OR IGNORE INTO inventory_report_settings(id,enabled,frequency,time_local,weekday,day_of_month,timezone)
    VALUES('default',0,'daily','09:00',1,1,'Asia/Shanghai')`);
}
function zonedParts(ts,timezone){
  const d=new Date(ts);
  const parts=new Intl.DateTimeFormat('en-CA',{
    timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',hour12:false,weekday:'short'
  }).formatToParts(d).reduce((o,p)=>(o[p.type]=p.value,o),{});
  const wd={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[parts.weekday]??0;
  return {year:parts.year,month:parts.month,day:parts.day,hour:Number(parts.hour)%24,minute:Number(parts.minute),weekday:wd,
    dateKey:parts.year+'-'+parts.month+'-'+parts.day}
}
function schedulePeriodKey(settings,z){
  if(settings.frequency==='monthly')return 'monthly:'+z.year+'-'+z.month;
  if(settings.frequency==='weekly')return 'weekly:'+z.dateKey;
  return 'daily:'+z.dateKey
}
function reportDue(settings,ts){
  if(!num(settings.enabled))return {due:false};
  let z;
  try{z=zonedParts(ts,settings.timezone||'Asia/Shanghai')}catch(e){z=zonedParts(ts,'Asia/Shanghai')}
  const hm=String(settings.time_local||'09:00').split(':').map(Number);
  const targetMinutes=Math.max(0,Math.min(1439,(hm[0]||0)*60+(hm[1]||0)));
  const nowMinutes=z.hour*60+z.minute;
  if(nowMinutes<targetMinutes)return {due:false,z};
  if(settings.frequency==='weekly'&&z.weekday!==Number(settings.weekday))return {due:false,z};
  if(settings.frequency==='monthly'&&Number(z.day)!==Number(settings.day_of_month))return {due:false,z};
  const period=schedulePeriodKey(settings,z);
  return {due:String(settings.last_run_period||'')!==period,period,z}
}
async function inventoryReportRows(env){
  return await all(env.DB,`SELECT
    p.parent_asin,p.child_asin,p.sku,p.internal_code,p.product_name,p.color,p.size,
    COALESCE(i.available_qty,0) available_qty,
    COALESCE(i.safety_stock,p.safety_stock,0) safety_stock,
    COALESCE(p.untaxed_price,0) unit_cost
    FROM products p
    LEFT JOIN inventory i ON i.product_id=p.id
    ORDER BY p.internal_code,p.color,
    CASE p.size WHEN 'S' THEN 1 WHEN 'M' THEN 2 WHEN 'L' THEN 3 WHEN 'XL' THEN 4 WHEN '2XL' THEN 5 WHEN '3XL' THEN 6 WHEN '4XL' THEN 7 ELSE 99 END`)
}
async function generateInventoryReport(env,reason='manual',periodKey=''){
  await ensureInventoryReportTables(env);
  const rows=await inventoryReportRows(env);
  let totalQty=0,totalValue=0,low=0;
  const lines=[['型号','父ASIN','子ASIN','SKU','商品名称','颜色','尺码','当前库存(双)','安全库存(双)','单价/库存成本(CNY)','库存货值(CNY)','库存状态','建议采购数量(双)']];
  for(const r of rows){
    const qty=num(r.available_qty),safety=num(r.safety_stock),unit=num(r.unit_cost),value=qty*unit,status=inventoryStatus(qty,safety),suggest=suggestPurchase(qty,safety);
    totalQty+=qty;totalValue+=value;
    if(qty<=safety)low++;
    lines.push([
      modelOf(r.internal_code||''),r.parent_asin||'',r.child_asin||'',r.sku||'',r.product_name||'',r.color||'',r.size||'',
      Math.trunc(qty),Math.trunc(safety),unit.toFixed(2),value.toFixed(2),status,suggest
    ])
  }
  const csv='\ufeff'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n');
  const now=new Date();
  const stamp=now.toISOString().replace(/[:.]/g,'-');
  const rid=id(),fileName='inventory-report-'+stamp.slice(0,19)+'.csv',fileKey='inventory-reports/'+now.toISOString().slice(0,7)+'/'+rid+'.csv';
  await env.IMAGES.put(fileKey,csv,{metadata:{contentType:'text/csv;charset=utf-8',fileName}});
  await exec(env.DB,`INSERT INTO inventory_reports(id,generated_at,reason,period_key,total_qty,total_value,sku_count,low_stock_count,file_key,file_name)
    VALUES(?,?,?,?,?,?,?,?,?,?)`,rid,now.toISOString(),reason,periodKey,Math.trunc(totalQty),totalValue,rows.length,low,fileKey,fileName);
  return {id:rid,generated_at:now.toISOString(),reason,period_key:periodKey,total_qty:Math.trunc(totalQty),total_value:totalValue,sku_count:rows.length,low_stock_count:low,file_name:fileName}
}
export async function runScheduledInventoryReports(env,scheduledTime=Date.now()){
  await ensureInventoryReportTables(env);
  const settings=await one(env.DB,"SELECT * FROM inventory_report_settings WHERE id='default'");
  const due=reportDue(settings||{},scheduledTime);
  if(!due.due)return {ok:true,generated:false};
  const report=await generateInventoryReport(env,'scheduled',due.period);
  await exec(env.DB,`UPDATE inventory_report_settings SET last_run_period=?,last_run_at=?,updated_at=CURRENT_TIMESTAMP WHERE id='default'`,
    due.period,report.generated_at);
  return {ok:true,generated:true,report}
}

async function createDailyBackup(env){
  try{
    const day=new Date().toISOString().slice(0,10);
    const key='system-backups/'+day+'.json';
    const exists=await env.IMAGES.get(key);
    if(exists)return;
    const tables=['products','inventory','suppliers','materials','purchase_orders','purchase_order_items','production_orders','production_order_items','outbound_orders','outbound_order_items','inventory_ledger','material_movements','image_refs'];
    const snapshot={created_at:new Date().toISOString(),version:1,tables:{}};
    for(const t of tables)snapshot.tables[t]=await all(env.DB,'SELECT * FROM '+t);
    const body=JSON.stringify(snapshot);
    await Promise.all([
      env.IMAGES.put(key,body,{metadata:{contentType:'application/json'}}),
      env.IMAGES.put('system-backups/latest.json',body,{metadata:{contentType:'application/json'}})
    ]);
  }catch(e){}
}

export async function onRequest(ctx){
  const {request,env}=ctx, url=new URL(request.url), p=url.pathname.replace(/^\/api/,'')||'/', method=request.method;
  try{
    if(p==='/material-contract-profile'||p==='/material-contract-profile/stamp'||p==='/material-purchase-orders'||p.startsWith('/material-purchase-orders/')){
      return materialPurchaseHandler({request,env,path:p,method});
    }
    const purchaseContractPath=p.match(/^\/purchase-orders\/([^/]+)\/contract$/);
    if(purchaseContractPath&&['GET','PUT'].includes(method)){
      const orderId=purchaseContractPath[1];
      if(!/^[a-zA-Z0-9-]{8,100}$/.test(orderId))return err('采购单编号无效',400);
      const exists=await one(env.DB,'SELECT id,order_no FROM purchase_orders WHERE id=?',orderId);
      if(!exists)return err('采购单不存在',404);
      await ensureProfessionalPurchaseContractTable(env);
      if(method==='GET'){
        const row=await one(env.DB,'SELECT fields_json,updated_at FROM purchase_contract_documents WHERE purchase_order_id=?',orderId);
        let fields={};try{fields=JSON.parse(row?.fields_json||'{}')}catch(_){}
        return json({order_no:exists.order_no,fields,updated_at:row?.updated_at||null,saved:!!row});
      }
      const requestBody=await request.json(),fields=normalizeProfessionalContract(requestBody.fields||{});
      await exec(env.DB,`INSERT INTO purchase_contract_documents(purchase_order_id,fields_json)
        VALUES(?,?) ON CONFLICT(purchase_order_id) DO UPDATE SET
        fields_json=excluded.fields_json,updated_at=CURRENT_TIMESTAMP`,orderId,JSON.stringify(fields));
      const row=await one(env.DB,'SELECT updated_at FROM purchase_contract_documents WHERE purchase_order_id=?',orderId);
      return json({ok:true,saved:true,order_no:exists.order_no,updated_at:row?.updated_at||null});
    }
    if(p==='/bootstrap'&&method==='GET'){
      await ensureOutboundMetaTables(env);
      await ensureProductVisibilityTable(env);
      await ensureProductArchiveTable(env);
      await ensureMaterialDetailFields(env);
      const [products,inventory,suppliers,materials,purchase_orders,production_orders,outbound_orders,ledger]=await Promise.all([
        all(env.DB,`SELECT p.*,
          COALESCE((SELECT pv.hidden FROM product_visibility pv WHERE pv.product_id=p.id),0) AS hidden,
          COALESCE((SELECT 1 FROM product_archives pa WHERE pa.product_id=p.id),0) AS archived,
          COALESCE(NULLIF(p.image_url,''),(SELECT ir.public_url FROM image_refs ir WHERE ((ir.product_id=p.id) OR (ir.parent_asin=p.parent_asin AND ir.color=p.color)) AND ir.public_url IS NOT NULL ORDER BY ir.created_at DESC LIMIT 1)) AS resolved_image_url,
          COALESCE(NULLIF(p.parent_image_url,''),(SELECT ir.public_url FROM image_refs ir WHERE ir.parent_asin=p.parent_asin AND ir.kind='parent' AND ir.public_url IS NOT NULL ORDER BY ir.created_at DESC LIMIT 1)) AS resolved_parent_image_url
          FROM products p ORDER BY parent_asin,color,
          CASE size WHEN 'S' THEN 1 WHEN 'M' THEN 2 WHEN 'L' THEN 3 WHEN 'XL' THEN 4 WHEN '2XL' THEN 5 WHEN '3XL' THEN 6 WHEN '4XL' THEN 7 ELSE 99 END`),
        all(env.DB,'SELECT * FROM inventory'),
        all(env.DB,'SELECT * FROM suppliers ORDER BY company_name'),
        all(env.DB,`SELECT m.*,
          COALESCE(NULLIF(m.image_url,''),(SELECT ir.public_url FROM image_refs ir WHERE ir.material_id=m.id AND ir.public_url IS NOT NULL ORDER BY ir.created_at DESC LIMIT 1)) AS resolved_image_url
          FROM materials m ORDER BY material_code`),
        all(env.DB,`SELECT po.*,s.company_name supplier_name,
          COALESCE((SELECT SUM(quantity) FROM purchase_order_items x WHERE x.purchase_order_id=po.id),0) total_qty
          FROM purchase_orders po LEFT JOIN suppliers s ON s.id=po.supplier_id ORDER BY po.created_at DESC`),
        all(env.DB,`SELECT pr.*,po.order_no purchase_order_no,s.company_name supplier_name,
          COALESCE((SELECT SUM(quantity) FROM production_order_items x WHERE x.production_order_id=pr.id),0) total_qty
          FROM production_orders pr LEFT JOIN purchase_orders po ON po.id=pr.purchase_order_id
          LEFT JOIN suppliers s ON s.id=pr.supplier_id ORDER BY pr.created_at DESC`),
        all(env.DB,`SELECT o.*,200 AS units_per_carton,CAST((o.total_qty+199)/200 AS INTEGER) AS box_count,\n          COALESCE(m.transport_method,'') transport_method,COALESCE(m.fba_shipment_id,'') fba_shipment_id,\n          COALESCE(m.tracking_no,'') tracking_no,COALESCE(m.warehouse_code,'') warehouse_code,\n          COALESCE(m.ship_from_address,'') ship_from_address,COALESCE(m.ship_to_address,'') ship_to_address\n          FROM outbound_orders o LEFT JOIN outbound_shipping_meta m ON m.outbound_order_id=o.id ORDER BY o.created_at DESC`),
        all(env.DB,`SELECT l.*,p.sku FROM inventory_ledger l LEFT JOIN products p ON p.id=l.product_id ORDER BY l.created_at DESC LIMIT 500`)
      ]);
      ctx.waitUntil?.(createDailyBackup(env));
      const production_orders_enriched=await enrichProductionOrders(env,production_orders);
      return json({products,inventory,suppliers,materials,purchase_orders,production_orders:production_orders_enriched,outbound_orders,ledger});
    }

    if(p==='/inventory-report/settings'&&method==='GET'){
      await ensureInventoryReportTables(env);
      const settings=await one(env.DB,"SELECT * FROM inventory_report_settings WHERE id='default'");
      return json(settings||{});
    }
    if(p==='/inventory-report/settings'&&method==='POST'){
      await ensureInventoryReportTables(env);
      const d=await request.json();
      const frequency=['daily','weekly','monthly'].includes(String(d.frequency))?String(d.frequency):'daily';
      const timeLocal=/^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.time_local||''))?String(d.time_local):'09:00';
      let timezone=String(d.timezone||'Asia/Shanghai');
      try{new Intl.DateTimeFormat('en-US',{timeZone:timezone}).format(new Date())}catch(e){timezone='Asia/Shanghai'}
      const weekday=Math.max(0,Math.min(6,Math.trunc(num(d.weekday))));
      const dayOfMonth=Math.max(1,Math.min(28,Math.trunc(num(d.day_of_month)||1)));
      await exec(env.DB,`UPDATE inventory_report_settings
        SET enabled=?,frequency=?,time_local=?,weekday=?,day_of_month=?,timezone=?,updated_at=CURRENT_TIMESTAMP
        WHERE id='default'`,d.enabled?1:0,frequency,timeLocal,weekday,dayOfMonth,timezone);
      return json(await one(env.DB,"SELECT * FROM inventory_report_settings WHERE id='default'"));
    }
    if(p==='/inventory-report/generate'&&method==='POST'){
      const report=await generateInventoryReport(env,'manual','manual:'+new Date().toISOString());
      return json(report);
    }
    if(p==='/inventory-report/list'&&method==='GET'){
      await ensureInventoryReportTables(env);
      const rows=await all(env.DB,'SELECT * FROM inventory_reports ORDER BY generated_at DESC LIMIT 100');
      return json({reports:rows});
    }
    let reportMatch=p.match(/^\/inventory-report\/download\/([^/]+)$/);
    if(reportMatch&&method==='GET'){
      await ensureInventoryReportTables(env);
      const row=await one(env.DB,'SELECT * FROM inventory_reports WHERE id=?',reportMatch[1]);
      if(!row)return new Response('Not found',{status:404});
      const obj=await env.IMAGES.getWithMetadata(row.file_key,'arrayBuffer');
      if(!obj.value)return new Response('Report file not found',{status:404});
      return new Response(obj.value,{headers:{
        'content-type':'text/csv;charset=utf-8',
        'content-disposition':'attachment; filename="'+String(row.file_name||'inventory-report.csv').replace(/[^a-zA-Z0-9._-]/g,'_')+'"',
        'cache-control':'no-store'
      }});
    }
    if(p==='/debug-recovery-3036'&&method==='GET'){
      const rows=await all(env.DB,`SELECT p.id product_id,p.internal_code,p.color,p.size,p.sku,
        COALESCE(i.available_qty,0) current_qty,
        l.business_type,l.reference_no,l.qty_change,l.balance_after,l.notes,l.created_at
        FROM products p
        LEFT JOIN inventory i ON i.product_id=p.id
        LEFT JOIN inventory_ledger l ON l.product_id=p.id
        WHERE p.parent_asin='B0927KVX9K'
        ORDER BY p.color,p.size,l.created_at ASC`);
      return json({rows});
    }

    if(p==='/backup-status'&&method==='GET'){
      const latest=await env.IMAGES.getWithMetadata('system-backups/latest.json','text');
      return json({ok:!!latest.value,metadata:latest.metadata||null,size:latest.value?latest.value.length:0});
    }

    if(p==='/products'&&method==='POST'){
      const d=await request.json(), pid=id();
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO products(id,parent_asin,child_asin,sku,internal_code,product_name,color,size,untaxed_price,tax_rate,taxed_price,safety_stock)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).bind(pid,d.parent_asin,d.child_asin||'',d.sku,d.internal_code,d.product_name,d.color,d.size,num(d.untaxed_price),num(d.tax_rate),num(d.taxed_price),num(d.safety_stock)),
        env.DB.prepare('INSERT INTO inventory(id,product_id,available_qty,safety_stock) VALUES(?,?,0,?)').bind(id(),pid,num(d.safety_stock))
      ]);
      return json({id:pid});
    }
    let m=p.match(/^\/products\/([^/]+)$/);
    if(m&&method==='PUT'){
      const d=await request.json();
      await env.DB.batch([
        env.DB.prepare(`UPDATE products SET parent_asin=?,child_asin=?,sku=?,internal_code=?,product_name=?,color=?,size=?,untaxed_price=?,tax_rate=?,taxed_price=?,safety_stock=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`)
          .bind(d.parent_asin,d.child_asin||'',d.sku,d.internal_code,d.product_name,d.color,d.size,num(d.untaxed_price),num(d.tax_rate),num(d.taxed_price),num(d.safety_stock),m[1]),
        env.DB.prepare('UPDATE inventory SET safety_stock=?,updated_at=CURRENT_TIMESTAMP WHERE product_id=?').bind(num(d.safety_stock),m[1])
      ]);
      return json({id:m[1]});
    }
    if(m&&method==='DELETE'){
      await ensureProductArchiveTable(env);
      const product=await one(env.DB,'SELECT id,sku,internal_code FROM products WHERE id=?',m[1]);
      if(!product)return err('商品不存在或已被删除，请刷新列表',404);
      const qty=await one(env.DB,'SELECT COALESCE(available_qty,0) qty FROM inventory WHERE product_id=?',m[1]);
      if(Number(qty?.qty||0)!==0)return err('当前仍有 '+Number(qty.qty)+' 双库存，不能删除或归档。请先在库存中心核对并处理库存。',409);
      // A referenced product must remain queryable by old contracts, invoices,
      // stock movements, production and outbound orders. Archive it instead.
      const deps=await one(env.DB,`SELECT
        EXISTS(SELECT 1 FROM purchase_order_items WHERE product_id=? LIMIT 1) AS purchased,
        EXISTS(SELECT 1 FROM production_order_items WHERE product_id=? LIMIT 1) AS produced,
        EXISTS(SELECT 1 FROM outbound_order_items WHERE product_id=? LIMIT 1) AS shipped,
        EXISTS(SELECT 1 FROM inventory_ledger WHERE product_id=? LIMIT 1) AS ledger`,
        m[1],m[1],m[1],m[1]);
      const referenced=Object.values(deps||{}).some(x=>Number(x)>0);
      if(referenced){
        await exec(env.DB,`INSERT INTO product_archives(product_id,reason) VALUES(?,'保留历史采购、生产、出库与库存流水')
          ON CONFLICT(product_id) DO UPDATE SET archived_at=CURRENT_TIMESTAMP`,m[1]);
        return json({ok:true,action:'archived',sku:product.sku,
          message:'已从商品列表归档；原有采购、生产、出库和库存流水仍保留，可在“显示已归档”中恢复。'});
      }
      try{
        await env.DB.batch([
          env.DB.prepare('DELETE FROM image_refs WHERE product_id=?').bind(m[1]),
          env.DB.prepare('DELETE FROM product_visibility WHERE product_id=?').bind(m[1]),
          env.DB.prepare('DELETE FROM products WHERE id=?').bind(m[1])
        ]);
      }catch(e){
        return err('商品存在其他业务关联，无法物理删除；未修改任何数据。请联系管理员检查关联单据：'+String(e?.message||e),409);
      }
      return json({ok:true,action:'deleted',sku:product.sku,message:'已永久删除没有库存且没有业务历史的商品。'});
    }
    const restore=p.match(/^\/products\/([^/]+)\/restore$/);
    if(restore&&method==='POST'){
      await ensureProductArchiveTable(env);
      const product=await one(env.DB,'SELECT id FROM products WHERE id=?',restore[1]);
      if(!product)return err('商品不存在，不能恢复',404);
      await exec(env.DB,'DELETE FROM product_archives WHERE product_id=?',restore[1]);
      return json({ok:true,action:'restored',id:restore[1]});
    }

    if(p==='/suppliers'&&method==='POST'){
      const d=await request.json(), sid=id();
      await exec(env.DB,`INSERT INTO suppliers(id,company_name,website,company_address,contact_name,phone,payment_method,bank_type,account_name,bank_name,bank_account,notes)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,sid,d.company_name,d.website||'',d.company_address||'',d.contact_name||'',d.phone||'',d.payment_method||'',d.bank_type||'',d.account_name||'',d.bank_name||'',d.bank_account||'',d.notes||'');
      return json({id:sid});
    }
    m=p.match(/^\/suppliers\/([^/]+)$/);
    if(m&&method==='PUT'){
      const d=await request.json();
      await exec(env.DB,`UPDATE suppliers SET company_name=?,website=?,company_address=?,contact_name=?,phone=?,payment_method=?,bank_type=?,account_name=?,bank_name=?,bank_account=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        d.company_name,d.website||'',d.company_address||'',d.contact_name||'',d.phone||'',d.payment_method||'',d.bank_type||'',d.account_name||'',d.bank_name||'',d.bank_account||'',d.notes||'',m[1]);
      return json({id:m[1]});
    }

    if(p==='/materials'&&method==='POST'){
      const d=await request.json(),mid=String(d.id||id());
      await ensureMaterialDetailFields(env);
      await exec(env.DB,`INSERT INTO materials(id,material_code,name,material_grade,material_spec,unit,applicable_model,purchase_price,current_stock,safety_stock,target_stock,finished_units_per_material,notes)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        mid,d.material_code,d.name,cleanMaterialText(d.material_grade,200),cleanMaterialText(d.material_spec,300),
        d.unit||'个',d.applicable_model||'',num(d.purchase_price),num(d.current_stock),num(d.safety_stock),num(d.target_stock),
        Math.max(num(d.finished_units_per_material),0.0001),d.notes||'');
      return json({id:mid});
    }
    m=p.match(/^\/materials\/([^/]+)$/);
    if(m&&method==='PUT'){
      const d=await request.json();
      await ensureMaterialDetailFields(env);
      // When older clients update a material, keep previously stored specification fields.
      const old=await one(env.DB,'SELECT material_grade,material_spec FROM materials WHERE id=?',m[1]);
      if(!old)return err('辅料不存在，请刷新页面',404);
      const grade=Object.prototype.hasOwnProperty.call(d,'material_grade')?cleanMaterialText(d.material_grade,200):old.material_grade;
      const spec=Object.prototype.hasOwnProperty.call(d,'material_spec')?cleanMaterialText(d.material_spec,300):old.material_spec;
      await exec(env.DB,`UPDATE materials SET material_code=?,name=?,material_grade=?,material_spec=?,unit=?,applicable_model=?,purchase_price=?,current_stock=?,safety_stock=?,target_stock=?,finished_units_per_material=?,notes=?,updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        d.material_code,d.name,grade,spec,d.unit||'个',d.applicable_model||'',
        num(d.purchase_price),num(d.current_stock),num(d.safety_stock),num(d.target_stock),
        Math.max(num(d.finished_units_per_material),0.0001),d.notes||'',m[1]);
      return json({id:m[1]});
    }

    if(p==='/images'&&method==='POST'){
      const fd=await request.formData(), file=fd.get('file');
      if(!(file instanceof File))throw new Error('没有选择图片');
      const type=String(fd.get('type')||'color'), parent=String(fd.get('parent_asin')||''), color=String(fd.get('color')||'');
      const productId=String(fd.get('product_id')||''), materialId=String(fd.get('material_id')||'');
      const ext=(file.name.split('.').pop()||'jpg').replace(/[^a-z0-9]/gi,'').toLowerCase();
      const key=`${type}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      const contentType=file.type||'image/jpeg';
      const bytes=await file.arrayBuffer();
      await env.IMAGES.put(key, bytes, {metadata:{contentType}});
      const publicUrl='/api/image/'+encodeURIComponent(key);
      try{
        const absolute=new URL(publicUrl,request.url).href;
        const resp=new Response(bytes.slice(0),{headers:{
          'content-type':contentType,
          'cache-control':'public,max-age=31536000,s-maxage=31536000,immutable',
          'etag':'"'+key+'"'
        }});
        ctx.waitUntil?.(caches.default.put(new Request(absolute,{method:'GET'}),resp));
      }catch(e){}
      await exec(env.DB,'INSERT INTO image_refs(id,kind,parent_asin,color,product_id,material_id,r2_key,public_url) VALUES(?,?,?,?,?,?,?,?)',id(),type,parent,color,productId||null,materialId||null,key,publicUrl);
      if(type==='parent'&&parent)await exec(env.DB,'UPDATE products SET parent_image_url=? WHERE parent_asin=?',publicUrl,parent);
      if(type==='color'&&parent&&color)await exec(env.DB,'UPDATE products SET image_url=? WHERE parent_asin=? AND color=?',publicUrl,parent,color);
      if(type==='material'&&materialId)await exec(env.DB,'UPDATE materials SET image_url=? WHERE id=?',publicUrl,materialId);
      return json({url:publicUrl});
    }
    m=p.match(/^\/image\/(.+)$/);
    if(m&&method==='GET'){
      const cacheApi=caches.default, cacheKey=new Request(request.url,{method:'GET'});
      const hit=await cacheApi.match(cacheKey);
      if(hit)return hit;
      const key=decodeURIComponent(m[1]), obj=await env.IMAGES.getWithMetadata(key,'arrayBuffer');
      if(!obj.value)return new Response('Not found',{status:404,headers:{'cache-control':'no-store'}});
      const h=new Headers({
        'content-type':obj.metadata?.contentType||'application/octet-stream',
        'cache-control':'public,max-age=31536000,s-maxage=31536000,immutable',
        'etag':'"'+key+'"'
      });
      const resp=new Response(obj.value,{headers:h});
      ctx.waitUntil?.(cacheApi.put(cacheKey,resp.clone()));
      return resp;
    }

    if(p==='/migrate-images'&&method==='POST'){
      const limit=Math.max(1,Math.min(10,Math.trunc(num(url.searchParams.get('limit')||6))));
      const rows=await all(env.DB,"SELECT image_url,parent_image_url FROM products WHERE (image_url LIKE 'http%') OR (parent_image_url LIKE 'http%')");
      const mats=await all(env.DB,"SELECT image_url FROM materials WHERE image_url LIKE 'http%'");
      const urls=[...new Set([...rows.flatMap(r=>[r.image_url,r.parent_image_url]),...mats.map(r=>r.image_url)].filter(u=>/^https?:\/\//i.test(u)))];
      const batchUrls=urls.slice(0,limit), updates=[];let moved=0,failed=0;
      for(const oldUrl of batchUrls){
        try{
          const rr=await fetch(oldUrl,{cf:{cacheEverything:true,cacheTtl:86400}});
          if(!rr.ok){failed++;continue}
          const ct=rr.headers.get('content-type')||'image/jpeg';
          if(!ct.startsWith('image/')){failed++;continue}
          const ext=(ct.split('/')[1]||'jpg').replace('jpeg','jpg').replace(/[^a-z0-9]/gi,'')||'jpg';
          const key='migrated/'+crypto.randomUUID()+'.'+ext;
          await env.IMAGES.put(key,await rr.arrayBuffer(),{metadata:{contentType:ct}});
          const nu='/api/image/'+encodeURIComponent(key);
          updates.push(env.DB.prepare('UPDATE products SET image_url=? WHERE image_url=?').bind(nu,oldUrl));
          updates.push(env.DB.prepare('UPDATE products SET parent_image_url=? WHERE parent_image_url=?').bind(nu,oldUrl));
          updates.push(env.DB.prepare('UPDATE materials SET image_url=? WHERE image_url=?').bind(nu,oldUrl));
          moved++;
        }catch(e){failed++}
      }
      if(updates.length)await env.DB.batch(updates);
      const remaining=Math.max(0,urls.length-moved);
      return json({ok:true,moved,failed,remaining,total_external:urls.length});
    }
    if(p==='/inventory/visibility'&&method==='POST'){
      await ensureProductVisibilityTable(env);
      const d=await request.json();
      const ids=[...new Set((Array.isArray(d.product_ids)?d.product_ids:[d.product_id]).map(x=>String(x||'').trim()).filter(Boolean))];
      if(!ids.length)throw new Error('缺少商品');
      const hidden=d.hidden?1:0;
      const valid=await all(env.DB,'SELECT id FROM products WHERE id IN ('+ids.map(()=>'?').join(',')+')',...ids);
      if(valid.length!==ids.length)throw new Error('部分商品不存在，请刷新后重试');
      await env.DB.batch(ids.map(pid=>env.DB.prepare(`INSERT INTO product_visibility(product_id,hidden,updated_at)
        VALUES(?,?,CURRENT_TIMESTAMP)
        ON CONFLICT(product_id) DO UPDATE SET hidden=excluded.hidden,updated_at=CURRENT_TIMESTAMP`).bind(pid,hidden)));
      return json({ok:true,product_ids:ids,hidden});
    }

    if(p==='/inventory/safety-stock'&&method==='POST'){
      const d=await request.json(), productId=String(d.product_id||''), safety=Math.max(0,Math.trunc(num(d.safety_stock)));
      if(!productId)throw new Error('缺少产品');
      const prod=await one(env.DB,'SELECT id FROM products WHERE id=?',productId);
      if(!prod)throw new Error('商品不存在');
      await env.DB.batch([
        env.DB.prepare('UPDATE inventory SET safety_stock=?,updated_at=CURRENT_TIMESTAMP WHERE product_id=?').bind(safety,productId),
        env.DB.prepare('UPDATE products SET safety_stock=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(safety,productId)
      ]);
      return json({ok:true,product_id:productId,safety_stock:safety});
    }

    if(p==='/inventory/adjust'&&method==='POST'){
      const d=await request.json(), q=Math.trunc(num(d.qty_change));
      if(!q)throw new Error('调整数量不能为0');
      const inv=await one(env.DB,'SELECT available_qty FROM inventory WHERE product_id=?',d.product_id);
      if(!inv)throw new Error('库存记录不存在');
      const after=num(inv.available_qty)+q;if(after<0)throw new Error('库存不足，不能调整为负数');
      await env.DB.batch([
        env.DB.prepare('UPDATE inventory SET available_qty=?,updated_at=CURRENT_TIMESTAMP WHERE product_id=?').bind(after,d.product_id),
        env.DB.prepare('INSERT INTO inventory_ledger(id,business_type,reference_no,product_id,qty_change,balance_after,notes) VALUES(?,?,?,?,?,?,?)')
          .bind(id(),d.business_type||'库存调整','ADJ-'+Date.now(),d.product_id,q,after,d.notes||'')
      ]);
      return json({balance_after:after});
    }

    if(p==='/purchase-orders'&&method==='POST'){
      const d=await request.json(), poid=id(), prdid=id(), piid=id(), priid=id();
      const prod=await one(env.DB,'SELECT * FROM products WHERE id=?',d.product_id);if(!prod)throw new Error('商品不存在');
      const quantity=Math.trunc(num(d.quantity));if(quantity<=0)throw new Error('采购数量必须大于0');
      const model=modelOf(prod.internal_code);
      const mats=await all(env.DB,'SELECT * FROM materials WHERE applicable_model=?',model);
      const batch=[
        env.DB.prepare('INSERT INTO purchase_orders(id,order_no,supplier_id,order_date,expected_date,payment_terms,shipping_fee,status) VALUES(?,?,?,?,?,?,?,?)')
          .bind(poid,d.order_no,d.supplier_id||null,d.order_date,d.expected_date||null,d.payment_terms||'',num(d.shipping_fee),'已下单'),
        env.DB.prepare('INSERT INTO purchase_order_items(id,purchase_order_id,product_id,quantity,unit_price) VALUES(?,?,?,?,?)')
          .bind(piid,poid,d.product_id,quantity,num(d.unit_price)),
        env.DB.prepare('INSERT INTO production_orders(id,production_no,purchase_order_id,supplier_id,planned_finish_date,status) VALUES(?,?,?,?,?,?)')
          .bind(prdid,'PRD-'+Date.now().toString().slice(-8),poid,d.supplier_id||null,d.expected_date||null,'待生产'),
        env.DB.prepare('INSERT INTO production_order_items(id,production_order_id,product_id,quantity) VALUES(?,?,?,?)')
          .bind(priid,prdid,d.product_id,quantity)
      ];
      await env.DB.batch(batch);
      const material_requirements=mats.map(mat=>{
        const pairsPerMaterial=Math.max(num(mat.finished_units_per_material)||2,0.0001);
        const need=Math.ceil(quantity/pairsPerMaterial),stock=num(mat.current_stock),shortage=Math.max(0,need-stock);
        return {id:mat.id,name:mat.name,material_code:mat.material_code,unit:mat.unit||'个',need,stock,shortage,pairs_per_material:pairsPerMaterial,sets:Math.ceil(quantity/2)}
      });
      return json({
        id:poid,
        material_requirements,
        material_shortages:material_requirements.filter(x=>x.shortage>0).map(x=>x.name)
      });
    }
    m=p.match(/^\/purchase-orders\/([^/]+)$/);
    if(m&&method==='GET'){
      const po=await one(env.DB,`SELECT po.*,s.company_name supplier_name,s.company_address,s.website supplier_website,s.contact_name supplier_contact,
        s.phone supplier_phone,s.payment_method supplier_payment_method,s.bank_type,s.account_name,s.bank_name,s.bank_account
        FROM purchase_orders po LEFT JOIN suppliers s ON s.id=po.supplier_id WHERE po.id=?`,m[1]);
      if(!po)return err('采购单不存在',404);
      // Use the same product-image resolution as /bootstrap: exact SKU -> color -> parent.
      // Older POs can have image_refs even when products.image_url is blank.
      po.items=await all(env.DB,`SELECT i.*,p.sku,p.internal_code,p.product_name,p.color,p.size,p.parent_asin,
        p.image_url,p.parent_image_url,
        COALESCE(NULLIF(p.image_url,''),
          (SELECT ir.public_url FROM image_refs ir
           WHERE ir.product_id=p.id OR (ir.parent_asin=p.parent_asin AND ir.color=p.color AND ir.kind='color')
           ORDER BY CASE WHEN ir.product_id=p.id THEN 0 ELSE 1 END,ir.created_at DESC LIMIT 1)
        ) AS resolved_image_url,
        COALESCE(NULLIF(p.parent_image_url,''),
          (SELECT ir.public_url FROM image_refs ir
           WHERE ir.parent_asin=p.parent_asin AND ir.kind='parent'
           ORDER BY ir.created_at DESC LIMIT 1)
        ) AS resolved_parent_image_url
        FROM purchase_order_items i
        JOIN products p ON p.id=i.product_id
        WHERE i.purchase_order_id=?
        ORDER BY i.rowid`,m[1]);
      return json(po);
    }
    if(m&&method==='DELETE'){
      const po=await one(env.DB,'SELECT * FROM purchase_orders WHERE id=?',m[1]);if(!po)return err('采购单不存在',404);
      const inbound=await one(env.DB,`SELECT COUNT(*) c FROM production_orders WHERE purchase_order_id=? AND status='已入库'`,m[1]);
      if(num(inbound?.c)>0)throw new Error('该采购单已完成生产入库，不能直接删除');
      const moves=await all(env.DB,'SELECT material_id,SUM(qty_change) net FROM material_movements WHERE purchase_order_id=? GROUP BY material_id',m[1]);
      const batch=[];
      for(const mv of moves){if(num(mv.net)!==0)batch.push(env.DB.prepare('UPDATE materials SET current_stock=current_stock-? WHERE id=?').bind(num(mv.net),mv.material_id))}
      batch.push(env.DB.prepare('DELETE FROM purchase_orders WHERE id=?').bind(m[1]));
      await env.DB.batch(batch);
      return json({ok:true});
    }

    m=p.match(/^\/production-orders\/([^/]+)\/advance$/);
    if(m&&method==='POST'){
      const o=await one(env.DB,'SELECT * FROM production_orders WHERE id=?',m[1]);if(!o)return err('生产单不存在',404);
      const seq=['待生产','生产中','待质检','待包装','生产完成','已入库'], i=seq.indexOf(o.status);
      if(i<0||i===seq.length-1)return json({status:o.status});
      const next=seq[i+1];
      const material_consumptions=[];
      if(next==='已入库'){
        const items=await all(env.DB,'SELECT * FROM production_order_items WHERE production_order_id=?',o.id),batch=[];
        for(const it of items){
          const inv=await one(env.DB,'SELECT available_qty FROM inventory WHERE product_id=?',it.product_id), after=num(inv?.available_qty)+num(it.quantity);
          batch.push(env.DB.prepare('UPDATE inventory SET available_qty=?,updated_at=CURRENT_TIMESTAMP WHERE product_id=?').bind(after,it.product_id));
          batch.push(env.DB.prepare('INSERT INTO inventory_ledger(id,business_type,reference_no,product_id,qty_change,balance_after,notes) VALUES(?,?,?,?,?,?,?)')
            .bind(id(),'生产入库',o.production_no,it.product_id,num(it.quantity),after,'生产完成验收入库'));
        }

        // New rule: packaging/material inventory is consumed when finished goods are actually received.
        // Legacy protection: old purchase orders may already have negative material movements from the previous "purchase reservation" rule.
        // If such movement exists for this PO, do not deduct a second time.
        const legacy=await one(env.DB,'SELECT COUNT(*) c FROM material_movements WHERE purchase_order_id=? AND qty_change<0',o.purchase_order_id);
        if(num(legacy?.c)===0){
          const grouped={};
          for(const it of items){
            const prod=await one(env.DB,'SELECT internal_code FROM products WHERE id=?',it.product_id);
            const mdl=modelOf(prod?.internal_code||'');
            if(!mdl)continue;
            grouped[mdl]=(grouped[mdl]||0)+num(it.quantity);
          }
          const po=await one(env.DB,'SELECT order_no FROM purchase_orders WHERE id=?',o.purchase_order_id);
          for(const [mdl,qty] of Object.entries(grouped)){
            const mats=await all(env.DB,'SELECT * FROM materials WHERE applicable_model=?',mdl);
            for(const mat of mats){
              const pairsPerMaterial=Math.max(num(mat.finished_units_per_material)||2,0.0001);
              const need=Math.ceil(qty/pairsPerMaterial);
              const before=num(mat.current_stock), after=before-need;
              material_consumptions.push({material_id:mat.id,name:mat.name,material_code:mat.material_code,model:mdl,finished_pairs:qty,sets:Math.ceil(qty/2),consumed:need,before,after,unit:mat.unit||'个'});
              batch.push(env.DB.prepare('UPDATE materials SET current_stock=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(after,mat.id));
              batch.push(env.DB.prepare('INSERT INTO material_movements(id,material_id,purchase_order_id,movement_type,qty_change,balance_after,reference_no,notes) VALUES(?,?,?,?,?,?,?,?)')
                .bind(id(),mat.id,o.purchase_order_id,'成品入库消耗',-need,after,o.production_no,'成品入库时按2双=1套、每套1个包材自动扣减；关联采购单 '+(po?.order_no||'')));
            }
          }
        }

        batch.push(env.DB.prepare("UPDATE production_orders SET status='已入库',inbound_at=CURRENT_TIMESTAMP WHERE id=?").bind(o.id));
        batch.push(env.DB.prepare("UPDATE purchase_orders SET status='已入库',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(o.purchase_order_id));
        await env.DB.batch(batch);
      }else{
        await exec(env.DB,'UPDATE production_orders SET status=?,production_completed_at=CASE WHEN ?=\'生产完成\' THEN CURRENT_TIMESTAMP ELSE production_completed_at END WHERE id=?',next,next,o.id);
        await exec(env.DB,'UPDATE purchase_orders SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?',next==='生产完成'?'生产完成':'生产中',o.purchase_order_id);
      }
      return json({status:next,material_consumptions});
    }

    if(p==='/outbound-orders'&&method==='POST'){
      const d=await request.json();
      const lines=Array.isArray(d.items)?d.items:[{
        product_id:d.product_id,quantity:d.quantity,units_per_box:d.units_per_carton||200
      }];
      if(!lines.length||lines.length>120)return err('出库明细必须为1至120行',400);
      if(!/^.{1,80}$/.test(String(d.outbound_no||'').trim()))return err('请填写有效的出库单号',400);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(String(d.outbound_date||'')))return err('请选择出库日期',400);
      const mode=d.packing_mode==='混装'?'混装':'独立装箱';
      const cleanNum=(v,desc,min,max)=>{
        const n=Number(v);
        if(!Number.isFinite(n)||!Number.isInteger(n)||n<min||n>max)throw new Error(desc+'必须是'+min+'到'+max+'之间的整数');
        return n;
      };
      const optionalSize=(v,desc)=>{
        if(v===null||v===undefined||v==='')return null;
        const n=Number(v);
        if(!Number.isFinite(n)||n<=0||n>2000)throw new Error(desc+'必须为有效的正数');
        return Math.round(n*1000)/1000;
      };
      const items=[],grouped=new Map();
      for(let i=0;i<lines.length;i++){
        const it=lines[i],productId=String(it?.product_id||'').trim();
        if(!/^[a-zA-Z0-9-]{8,100}$/.test(productId))return err('第'+(i+1)+'行没有选择有效的商品',400);
        const quantity=cleanNum(it.quantity,'第'+(i+1)+'行数量',1,5000000);
        const unitsPerBox=cleanNum(it.units_per_box||200,'第'+(i+1)+'行每箱装量',1,5000000);
        const expectedBoxes=Math.ceil(quantity/unitsPerBox);
        const boxes=mode==='混装'?0:expectedBoxes;
        const expire=String(it.expiration_date||'').trim();
        if(expire&&!/^\d{4}-\d{2}-\d{2}$/.test(expire))return err('第'+(i+1)+'行到期日期格式应为YYYY-MM-DD',400);
        const lot=String(it.manufacturing_lot||'').trim().slice(0,120);
        let fbaUnits=null,pairsPerUnit=null,fbaPerBox=null,sourceBoxes=null;
        if(it.fba_units!==undefined&&it.fba_units!==null&&it.fba_units!==''){
          fbaUnits=cleanNum(it.fba_units,'第'+(i+1)+'行FBA商品单位数量',1,5000000);
          pairsPerUnit=cleanNum(it.pairs_per_sale_unit,'第'+(i+1)+'行每件双数',1,20);
          fbaPerBox=cleanNum(it.fba_units_per_box,'第'+(i+1)+'行FBA每箱件数',1,5000000);
          sourceBoxes=cleanNum(it.source_box_count,'第'+(i+1)+'行FBA原始箱数',1,100000);
          if(fbaUnits*pairsPerUnit!==quantity||fbaPerBox*pairsPerUnit!==unitsPerBox||
             Math.ceil(fbaUnits/fbaPerBox)!==sourceBoxes)
            throw new Error('第'+(i+1)+'行 FBA件数和国内库存双数的换算不一致');
        }
        const row={
          product_id:productId,quantity,units_per_box:unitsPerBox,number_of_boxes:boxes,
          fba_units:fbaUnits,pairs_per_sale_unit:pairsPerUnit,fba_units_per_box:fbaPerBox,source_box_count:sourceBoxes,
          box_length_in:optionalSize(it.box_length_in,'箱长'),
          box_width_in:optionalSize(it.box_width_in,'箱宽'),
          box_height_in:optionalSize(it.box_height_in,'箱高'),
          box_weight_lb:optionalSize(it.box_weight_lb,'箱重'),
          expiration_date:expire,manufacturing_lot:lot
        };
        items.push(row);
        grouped.set(productId,(grouped.get(productId)||0)+quantity);
      }
      const ids=[...grouped.keys()],marks=ids.map(()=>'?').join(',');
      const stock=await all(env.DB,'SELECT product_id,available_qty FROM inventory WHERE product_id IN ('+marks+')',...ids);
      const byId=new Map(stock.map(x=>[x.product_id,Number(x.available_qty)]));
      const tooMuch=ids.find(productId=>!byId.has(productId)||grouped.get(productId)>byId.get(productId));
      if(tooMuch)return err('所选 SKU 的出库合计数量超过云端可用库存，请刷新并检查',409);
      const totalQty=items.reduce((sum,x)=>sum+x.quantity,0);
      const computedBoxes=items.reduce((sum,x)=>sum+x.number_of_boxes,0);
      const boxes=mode==='混装'?cleanNum(d.actual_box_count,'混装实际总箱数',1,100000):computedBoxes;
      if(totalQty>100000000)return err('出库数量过大，请分批创建',400);
      await ensureOutboundMetaTables(env);
      const rawManifest=Array.isArray(d.forwarder_boxes)?d.forwarder_boxes:[];
      if(rawManifest.length>200)return err('货代箱规记录不能超过200条',400);
      const manifest=rawManifest.map(x=>({
        length_cm:optionalSize(x.length_cm,'货代箱长'),
        width_cm:optionalSize(x.width_cm,'货代箱宽'),
        height_cm:optionalSize(x.height_cm,'货代箱高'),
        weight_kg:optionalSize(x.weight_kg,'货代箱重'),
        declaration_qty_per_box:Math.max(0,Math.trunc(num(x.declaration_qty_per_box)))
      }));
      const oid=id(),batch=[
        env.DB.prepare('INSERT INTO outbound_orders(id,outbound_no,outbound_date,destination,carrier,total_qty,units_per_carton,box_count,status) VALUES(?,?,?,?,?,?,?,?,?)')
          .bind(oid,String(d.outbound_no).trim(),d.outbound_date,String(d.destination||'').slice(0,300),String(d.carrier||'').slice(0,200),totalQty,items.length===1?items[0].units_per_box:0,boxes,'已出库'),
        env.DB.prepare('INSERT INTO outbound_shipping_meta(outbound_order_id,transport_method,fba_shipment_id,tracking_no,warehouse_code,ship_from_address,ship_to_address,raw_fba_text,forwarder_box_manifest) VALUES(?,?,?,?,?,?,?,?,?)')
          .bind(oid,String(d.transport_method||'').slice(0,100),String(d.fba_shipment_id||'').slice(0,100),String(d.tracking_no||'').slice(0,120),
            String(d.warehouse_code||'').slice(0,100),String(d.ship_from_address||'').slice(0,1000),String(d.ship_to_address||'').slice(0,1000),String(d.raw_fba_text||'').slice(0,8000),JSON.stringify(manifest)),
        env.DB.prepare('INSERT INTO outbound_pack_config(outbound_order_id,packing_mode) VALUES(?,?)').bind(oid,mode)
      ];
      for(const it of items){
        const lineId=id();
        batch.push(env.DB.prepare('INSERT INTO outbound_order_items(id,outbound_order_id,product_id,quantity) VALUES(?,?,?,?)')
          .bind(lineId,oid,it.product_id,it.quantity));
        batch.push(env.DB.prepare('INSERT INTO outbound_item_packing(item_id,units_per_box,number_of_boxes,box_length_in,box_width_in,box_height_in,box_weight_lb,expiration_date,manufacturing_lot,fba_units,pairs_per_sale_unit,fba_units_per_box,source_box_count) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .bind(lineId,it.units_per_box,it.number_of_boxes,it.box_length_in,it.box_width_in,it.box_height_in,it.box_weight_lb,it.expiration_date,it.manufacturing_lot,it.fba_units,it.pairs_per_sale_unit,it.fba_units_per_box,it.source_box_count));
      }
      // Group duplicate SKU rows and deduct each unique product only once.
      for(const [productId,quantity] of grouped){
        batch.push(env.DB.prepare('UPDATE inventory SET available_qty=available_qty-?,updated_at=CURRENT_TIMESTAMP WHERE product_id=? AND available_qty>=?')
          .bind(quantity,productId,quantity));
        batch.push(env.DB.prepare(`INSERT INTO inventory_ledger(id,business_type,reference_no,product_id,qty_change,balance_after,notes)
          SELECT ?,?,?,?,-?,available_qty,? FROM inventory WHERE product_id=?`)
          .bind(id(),'出库',String(d.outbound_no).trim(),productId,quantity,'一票多SKU出库，按型号颜色尺码扣减',productId));
      }
      try{await env.DB.batch(batch)}
      catch(e){return err('出库失败，库存未扣减：'+String(e?.message||e),409)}
      return json({id:oid,total_qty:totalQty,box_count:boxes,sku_count:grouped.size,packing_mode:mode});
    }
    m=p.match(/^\/outbound-orders\/([^/]+)$/);
    if(m&&method==='GET'){
      await ensureOutboundMetaTables(env);
      const o=await one(env.DB,`SELECT o.*,COALESCE(x.transport_method,'') transport_method,COALESCE(x.fba_shipment_id,'') fba_shipment_id,
        COALESCE(x.tracking_no,'') tracking_no,COALESCE(x.warehouse_code,'') warehouse_code,
        COALESCE(x.ship_from_address,'') ship_from_address,COALESCE(x.ship_to_address,'') ship_to_address,
        COALESCE(x.raw_fba_text,'') raw_fba_text,COALESCE(x.forwarder_box_manifest,'[]') forwarder_box_manifest,COALESCE(c.packing_mode,'独立装箱') packing_mode
        FROM outbound_orders o
        LEFT JOIN outbound_shipping_meta x ON x.outbound_order_id=o.id
        LEFT JOIN outbound_pack_config c ON c.outbound_order_id=o.id
        WHERE o.id=?`,m[1]);
      if(!o)return err('出库单不存在',404);
      await exec(env.DB,'INSERT OR IGNORE INTO outbound_edit_revisions(outbound_order_id,version) VALUES(?,0)',m[1]);
      const editRev=await one(env.DB,'SELECT version FROM outbound_edit_revisions WHERE outbound_order_id=?',m[1]);
      o.edit_revision=Number(editRev?.version||0);
      // Old one-SKU records have no packing metadata and retain their original 200-pair rule.
      o.items=await all(env.DB,`SELECT i.*,p.sku,p.internal_code,p.product_name,p.color,p.size,p.image_url,p.parent_image_url,p.parent_asin,p.child_asin,
        COALESCE(NULLIF(p.image_url,''),
          (SELECT ir.public_url FROM image_refs ir
           WHERE ir.public_url IS NOT NULL AND (ir.product_id=p.id OR
             (ir.parent_asin=p.parent_asin AND ir.color=p.color AND ir.kind='color'))
           ORDER BY CASE WHEN ir.product_id=p.id THEN 0 ELSE 1 END,ir.created_at DESC LIMIT 1)
        ) AS resolved_image_url,
        COALESCE(NULLIF(p.parent_image_url,''),
          (SELECT ir.public_url FROM image_refs ir
           WHERE ir.parent_asin=p.parent_asin AND ir.kind='parent' AND ir.public_url IS NOT NULL
           ORDER BY ir.created_at DESC LIMIT 1)
        ) AS resolved_parent_image_url,
        COALESCE(pk.units_per_box,200) units_per_box,
        COALESCE(pk.number_of_boxes,CAST((i.quantity+199)/200 AS INTEGER)) number_of_boxes,
        pk.box_length_in,pk.box_width_in,pk.box_height_in,pk.box_weight_lb,pk.expiration_date,pk.manufacturing_lot,
        pk.fba_units,pk.pairs_per_sale_unit,pk.fba_units_per_box,pk.source_box_count
        FROM outbound_order_items i JOIN products p ON p.id=i.product_id
        LEFT JOIN outbound_item_packing pk ON pk.item_id=i.id
        WHERE i.outbound_order_id=? ORDER BY p.internal_code,i.rowid`,m[1]);
      return json(o);
    }
    if(m&&method==='PATCH'){
      await ensureOutboundMetaTables(env);
      const order=await one(env.DB,'SELECT * FROM outbound_orders WHERE id=?',m[1]);
      if(!order)return err('出库单不存在',404);
      const d=await request.json();
      const int=(v,label,min,max)=>{
        const x=Number(v);
        if(!Number.isSafeInteger(x)||x<min||x>max)throw new Error(label+'必须为'+min+'至'+max+'的整数');
        return x;
      };
      const positive=(v,label)=>{
        if(v===null||v===undefined||v==='')return null;
        const x=Number(v);
        if(!Number.isFinite(x)||x<=0||x>2000)throw new Error(label+'必须为有效的正数');
        return Math.round(x*1000)/1000;
      };
      const st=(v,max)=>String(v??'').trim().slice(0,max);
      const rev=int(d.expected_revision,'保存版本',0,999999999);
      await exec(env.DB,'INSERT OR IGNORE INTO outbound_edit_revisions(outbound_order_id,version) VALUES(?,0)',m[1]);
      const current=await one(env.DB,'SELECT version FROM outbound_edit_revisions WHERE outbound_order_id=?',m[1]);
      if(Number(current?.version)!==rev)return err('其他窗口已修改该出库单，请刷新后重新编辑；当前内容未保存',409);
      const originals=await all(env.DB,
        'SELECT i.id,i.product_id,i.quantity,pk.expiration_date,pk.manufacturing_lot FROM outbound_order_items i LEFT JOIN outbound_item_packing pk ON pk.item_id=i.id WHERE i.outbound_order_id=?',m[1]);
      if(!Array.isArray(d.items)||!originals.length||d.items.length!==originals.length)
        return err('这里只允许编辑已有明细，不支持新增或删除产品行',400);
      const byId=new Map(originals.map(row=>[row.id,row]));
      const seen=new Set(),rows=[],before=new Map(),after=new Map();
      for(const old of originals)before.set(old.product_id,(before.get(old.product_id)||0)+Number(old.quantity));
      let totalQty=0;
      for(const [index,input] of d.items.entries()){
        const rowId=st(input?.id,128),old=byId.get(rowId);
        if(!old||seen.has(rowId))return err('第'+(index+1)+'行不存在或重复，未保存',400);
        seen.add(rowId);
        const pairs=int(input.quantity,'第'+(index+1)+'行双数',1,5000000);
        const sets=int(input.sets,'第'+(index+1)+'行套数',1,5000000);
        if(pairs%sets!==0||pairs/sets>20)return err('第'+(index+1)+'行套数与双数不匹配：每套须为1至20双',400);
        const perSet=pairs/sets;
        const units=int(input.units_per_box,'第'+(index+1)+'行每箱双数',1,5000000);
        if(units%perSet!==0)return err('第'+(index+1)+'行每箱双数必须为整套数',400);
        const cartons=int(input.number_of_boxes,'第'+(index+1)+'行箱数',0,100000);
        const row={id:rowId,product_id:old.product_id,pairs,sets,perSet,units,cartons,
          length:positive(input.box_length_in,'箱长'),
          width:positive(input.box_width_in,'箱宽'),
          height:positive(input.box_height_in,'箱高'),
          weight:positive(input.box_weight_lb,'箱重'),
          expiration:st(old.expiration_date,30),lot:st(old.manufacturing_lot,120)};
        rows.push(row);
        totalQty+=pairs;
        after.set(old.product_id,(after.get(old.product_id)||0)+pairs);
      }
      if(totalQty>100000000)return err('出库数量超过限制',400);
      const mode=d.packing_mode==='混装'?'混装':'独立装箱';
      if(mode==='独立装箱'&&rows.some(x=>x.cartons<1))
        return err('独立装箱时每行至少填写1箱',400);
      const boxes=mode==='混装'?int(d.actual_box_count,'混装总箱数',1,100000):
        rows.reduce((total,x)=>total+x.cartons,0);
      if(boxes<1||boxes>100000)return err('整张出库单的箱数必须在1至100000之间',400);
      const outboundDate=st(d.outbound_date,30);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(outboundDate))return err('出库日期格式错误',400);
      const adjustments=[...after].map(([productId,value])=>({
        productId,delta:value-(before.get(productId)||0),before:before.get(productId)||0,after:value
      })).filter(x=>x.delta!==0);
      const batch=[
        // Compare-and-swap is inside the SAME D1 transaction. A stale revision
        // causes a NOT NULL violation and rolls back all other changes.
        env.DB.prepare("UPDATE outbound_edit_revisions SET version=CASE WHEN version=? THEN version+1 ELSE NULL END,modified_at=CURRENT_TIMESTAMP WHERE outbound_order_id=?")
          .bind(rev,m[1]),
        env.DB.prepare("UPDATE outbound_orders SET outbound_date=?,destination=?,carrier=?,total_qty=?,units_per_carton=?,box_count=?,notes=? WHERE id=?")
          .bind(outboundDate,st(d.destination,300),st(d.carrier,200),totalQty,
            rows.length===1?rows[0].units:0,boxes,st(d.notes,500),m[1]),
        env.DB.prepare("INSERT INTO outbound_shipping_meta(outbound_order_id,transport_method,fba_shipment_id,tracking_no,warehouse_code,ship_from_address,ship_to_address) VALUES(?,?,?,?,?,?,?) ON CONFLICT(outbound_order_id) DO UPDATE SET transport_method=excluded.transport_method,fba_shipment_id=excluded.fba_shipment_id,tracking_no=excluded.tracking_no,warehouse_code=excluded.warehouse_code,ship_from_address=excluded.ship_from_address,ship_to_address=excluded.ship_to_address,updated_at=CURRENT_TIMESTAMP")
          .bind(m[1],st(d.transport_method,100),st(d.fba_shipment_id,100),st(d.tracking_no,120),
            st(d.warehouse_code,100),st(d.ship_from_address,1000),st(d.ship_to_address,1000)),
        env.DB.prepare("INSERT INTO outbound_pack_config(outbound_order_id,packing_mode) VALUES(?,?) ON CONFLICT(outbound_order_id) DO UPDATE SET packing_mode=excluded.packing_mode")
          .bind(m[1],mode)
      ];
      for(const row of rows){
        batch.push(env.DB.prepare('UPDATE outbound_order_items SET quantity=? WHERE id=? AND outbound_order_id=?').bind(row.pairs,row.id,m[1]));
        batch.push(env.DB.prepare("INSERT INTO outbound_item_packing(item_id,units_per_box,number_of_boxes,box_length_in,box_width_in,box_height_in,box_weight_lb,expiration_date,manufacturing_lot,fba_units,pairs_per_sale_unit,fba_units_per_box,source_box_count) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(item_id) DO UPDATE SET units_per_box=excluded.units_per_box,number_of_boxes=excluded.number_of_boxes,box_length_in=excluded.box_length_in,box_width_in=excluded.box_width_in,box_height_in=excluded.box_height_in,box_weight_lb=excluded.box_weight_lb,fba_units=excluded.fba_units,pairs_per_sale_unit=excluded.pairs_per_sale_unit,fba_units_per_box=excluded.fba_units_per_box,source_box_count=excluded.source_box_count")
          .bind(row.id,row.units,row.cartons,row.length,row.width,row.height,row.weight,row.expiration,row.lot,
            row.sets,row.perSet,row.units/row.perSet,row.cartons||null));
      }
      for(const {productId,delta,before:oldQty,after:newQty} of adjustments){
        const guardId=id();
        batch.push(env.DB.prepare('INSERT INTO outbound_edit_inventory_guard(id,product_id,delta_qty) VALUES(?,?,?)')
          .bind(guardId,productId,delta));
        batch.push(env.DB.prepare('UPDATE inventory SET available_qty=available_qty-?,updated_at=CURRENT_TIMESTAMP WHERE product_id=?')
          .bind(delta,productId));
        batch.push(env.DB.prepare("INSERT INTO inventory_ledger(id,business_type,reference_no,product_id,qty_change,balance_after,notes) SELECT ?,?,?,?,-?,available_qty,? FROM inventory WHERE product_id=?")
          .bind(id(),'出库更正',order.outbound_no,productId,delta,
            '修改出库数量：'+oldQty+'双→'+newQty+'双',productId));
        batch.push(env.DB.prepare('DELETE FROM outbound_edit_inventory_guard WHERE id=?').bind(guardId));
      }
      try{await env.DB.batch(batch)}
      catch(e){return err('出库单未保存：'+String(e?.message||e),409)}
      return json({ok:true,edit_revision:rev+1,total_qty:totalQty,box_count:boxes,
        inventory_adjusted:adjustments.length>0});
    }
    if(m&&method==='DELETE'){
      await ensureOutboundMetaTables(env);
      const o=await one(env.DB,'SELECT * FROM outbound_orders WHERE id=?',m[1]);
      if(!o)return err('出库单不存在',404);
      const items=await all(env.DB,`SELECT product_id,SUM(quantity) quantity
        FROM outbound_order_items WHERE outbound_order_id=? GROUP BY product_id`,o.id);
      const batch=[];
      for(const it of items){
        const quantity=num(it.quantity);
        batch.push(env.DB.prepare('UPDATE inventory SET available_qty=available_qty+?,updated_at=CURRENT_TIMESTAMP WHERE product_id=?').bind(quantity,it.product_id));
        batch.push(env.DB.prepare(`INSERT INTO inventory_ledger(id,business_type,reference_no,product_id,qty_change,balance_after,notes)
          SELECT ?,?,?,?, ?,available_qty,? FROM inventory WHERE product_id=?`)
          .bind(id(),'撤销出库',o.outbound_no,it.product_id,quantity,'撤销多SKU出库单，自动恢复库存',it.product_id));
      }
      batch.push(env.DB.prepare('DELETE FROM outbound_item_packing WHERE item_id IN (SELECT id FROM outbound_order_items WHERE outbound_order_id=?)').bind(o.id));
      batch.push(env.DB.prepare('DELETE FROM outbound_pack_config WHERE outbound_order_id=?').bind(o.id));
      batch.push(env.DB.prepare('DELETE FROM outbound_shipping_meta WHERE outbound_order_id=?').bind(o.id));
      batch.push(env.DB.prepare('DELETE FROM outbound_order_items WHERE outbound_order_id=?').bind(o.id));
      batch.push(env.DB.prepare('DELETE FROM outbound_orders WHERE id=?').bind(o.id));
      await env.DB.batch(batch);
      return json({ok:true,restored_sku_count:items.length});
    }

    return err('Not found',404);
  }catch(e){return err(e,400)}
}