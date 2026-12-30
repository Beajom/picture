(function(root){
'use strict';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',enc=new TextEncoder(),dec=new TextDecoder();
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val=s=>String(s??'').trim(),round=n=>Math.round(n*100)/100;
const positive=n=>Number.isFinite(Number(n))&&Number(n)>0;
const int=n=>positive(n)&&Number.isSafeInteger(Number(n));
const parse=s=>{const d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))throw Error('模板 XML 无法读取');return d};
const all=(d,n)=>[...d.getElementsByTagNameNS(ns,n)];
const one=(d,n)=>all(d,n)[0];
const serial=d=>enc.encode(new XMLSerializer().serializeToString(d));
async function unzip(data){
 const b=new Uint8Array(data),v=new DataView(b.buffer);if(b.length>15000000)throw Error('模板文件过大');
 let e=b.length-22;while(e>=Math.max(0,b.length-65557)&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0||v.getUint32(e,true)!==0x06054b50)throw Error('不是有效 XLSX');
 let pos=v.getUint32(e+16,true),count=v.getUint16(e+10,true),total=0;const out={};
 for(let i=0;i<count;i++){
  if(v.getUint32(pos,true)!==0x02014b50)throw Error('ZIP目录异常');
  const method=v.getUint16(pos+10,true),size=v.getUint32(pos+20,true),len=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),xl=v.getUint16(pos+30,true),cl=v.getUint16(pos+32,true),off=v.getUint32(pos+42,true),name=dec.decode(b.slice(pos+46,pos+46+nl));pos+=46+nl+xl+cl;
  if(name.endsWith('/'))continue;total+=len;if(total>50000000||name.includes('..')||v.getUint32(off,true)!==0x04034b50)throw Error('模板压缩包异常');
  const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true),raw=b.slice(start,start+size);
  if(method===0)out[name]=raw;else if(method===8)out[name]=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());else throw Error('不支持的压缩方式');
  if(out[name].length!==len)throw Error('模板压缩长度不一致');
 }return out;
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
function crc32(b){let c=0xffffffff;for(const n of b)c=crcTable[(c^n)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function zip(parts){
 const local=[],central=[];let offset=0,cs=0;
 for(const [name,data] of Object.entries(parts)){const p=enc.encode(name),crc=crc32(data),a=new Uint8Array(30+p.length),v=new DataView(a.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,p.length,true);a.set(p,30);local.push(a,data);
 const c=new Uint8Array(46+p.length),w=new DataView(c.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,crc,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,p.length,true);w.setUint32(42,offset,true);c.set(p,46);central.push(c);cs+=c.length;offset+=a.length+data.length}
 const z=new Uint8Array(22),v=new DataView(z.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);v.setUint32(12,cs,true);v.setUint32(16,offset,true);return new Blob([...local,...central,z],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const readPart=(p,k)=>{if(!p[k])throw Error('模板缺少 '+k);return parse(dec.decode(p[k]))};
function readTemplate(parts){
 const wb=readPart(parts,'xl/workbook.xml'),sheets=all(wb,'sheet').map(s=>s.getAttribute('name'));
 if(sheets.join('|')!=='模板|亚马逊地址库|下拉表')throw Error('请选择天拓原始三工作表模板');
 const ss=all(readPart(parts,'xl/sharedStrings.xml'),'si').map(s=>all(s,'t').map(t=>t.textContent).join(''));
 const value=c=>c?.getAttribute('t')==='s'?ss[Number(one(c,'v')?.textContent)]??'':c?.getAttribute('t')==='inlineStr'?all(c,'t').map(t=>t.textContent).join(''):one(c,'v')?.textContent??'';
 const rows=path=>all(readPart(parts,path),'row').map(r=>({n:Number(r.getAttribute('r')),cells:Object.fromEntries(all(r,'c').map(c=>[c.getAttribute('r').replace(/\d+$/,''),value(c)]))}));
 const a=rows('xl/worksheets/sheet1.xml'),d=rows('xl/worksheets/sheet2.xml'),c=rows('xl/worksheets/sheet3.xml');
 const profiles={};for(const {n,cells:x} of a)if(n>=17&&val(x.P)&&positive(x.I)&&x.G&&x.H&&x.K&&x.L&&x.M){const m=val(x.P);if(profiles[m]&&['G','H','I','K','L','M'].some(k=>profiles[m].cells[k]!==x[k]))throw Error(m+' 有多套不同申报资料，先在模板中确认');profiles[m]={row:n,cells:x}}
 const addresses={};for(const {n,cells:x} of d)if(n>1&&x.B&&x.H&&x.K&&x.M&&x.N){const code=val(x.B).toUpperCase();(addresses[code]??=[]).push(x)}
 const disabled=new Set(c.filter(r=>r.n>1).map(r=>val(r.cells.H)).filter(Boolean)),channels=[...new Set(c.filter(r=>r.n>1).map(r=>val(r.cells.A)).filter(x=>x&&!disabled.has(x)))];
 if(!channels.length||!Object.keys(addresses).length||!Object.keys(profiles).length)throw Error('地址库、运输渠道或历史申报资料为空');
 return {parts,profiles,addresses,channels,currency:val(a.find(r=>r.n===7)?.cells.F)};
}
function plan(order,t,defaults={}){
 if(order.packing_mode!=='独立装箱')throw Error('混装或未知装箱方式需先确认每箱实际商品');
 const groups=new Map();let pairs=0,qty=0,boxes=0,amount=0;
 for(const i of order.items||[]){
  const model=val(i.model||i.model_no||i.internal_code).match(/^\d+/)?.[0];
  const original=t.profiles[model];if(!original)throw Error('模板没有型号 '+(model||i.sku)+' 的完整历史申报资料');
  const configured=defaults.declaration_prices_usd?.[model];
  if(positive(configured)&&t.currency!=='美元')throw Error('历史天拓模板币种不是美元，请先核对');
  const p=positive(configured)?{...original,cells:{...original.cells,I:String(Number(configured))}}:original;
  const q=Number(i.fba_units),rr=Number(i.pairs_per_sale_unit),b=Number(i.number_of_boxes??i.source_box_count),u=Number(i.fba_units_per_box),dim=[i.box_length_in,i.box_width_in,i.box_height_in,i.box_weight_lb].map(Number);
  if(![q,rr,b,u].every(int)||q!==b*u||q*rr!==Number(i.quantity)||Number(i.units_per_box)!==u*rr||!dim.every(positive)||(i.number_of_boxes!=null&&i.source_box_count!=null&&Number(i.number_of_boxes)!==Number(i.source_box_count)))throw Error('SKU '+i.sku+' 箱规、套数或箱数不一致');
  const dims=dim.map((n,k)=>round(n*(k===3?.45359237:2.54))),key=JSON.stringify([model,u,...dims]),g=groups.get(key)||{model,profile:p,perBox:u,boxes:0,qty:0,dims};g.boxes+=b;g.qty+=q;groups.set(key,g);qty+=q;pairs+=q*rr;boxes+=b;amount+=q*Number(p.cells.I);
 }
 if(!qty||boxes!==Number(order.box_count)||pairs!==Number(order.total_qty))throw Error('出库单箱数/双数合计不一致');
 return {rows:[...groups.values()],qty,boxes,pairs,amount:round(amount)};
}
function findAddress(t,code){const rows=t.addresses[val(code).toUpperCase()]||[];if(rows.length!==1)throw Error(rows.length?'地址库有重复仓库编码，请核对':'地址库中未找到仓库 '+code);return rows[0]}
function extract(text){
 const m=(regex)=>val(text.match(regex)?.[1]);
 return {shipment:m(/(?:货件编号|shipment\s*id)\s*[:：]\s*(FBA[A-Z0-9]+)/i),tracking:m(/(?:货件追踪编号|追踪编号|Amazon Reference ID|Reference ID)\s*[:：][^\S\r\n]*([A-Z0-9-]+)/i),warehouse:m(/(?:收货地址|ship to)\s*[:：]\s*([A-Z0-9]{3,8})\s*[-－,，]/i)};
}
function exportFile(t,p,fields,allowDraft=false){
 const {shipment,tracking,warehouse,channel,customs,outbound}=fields;
 if(!/^FBA[A-Z0-9]+$/i.test(shipment)||!val(tracking)||!val(warehouse))throw Error('请核对货件编号、追踪编号、仓库代码');
 if((!allowDraft||channel)&&!t.channels.includes(channel))throw Error('请选择启用运输渠道');
 if((!allowDraft||customs)&&!['买单报关','报关退税'].includes(customs))throw Error('请选择报关方式');
 const a=findAddress(t,warehouse),parts={...t.parts},path='xl/worksheets/sheet1.xml',doc=readPart(parts,path),data=one(doc,'sheetData');
 const getRow=n=>all(data,'row').find(r=>Number(r.getAttribute('r'))===n);
 function write(row,col,value,numeric=false){const k=row.getAttribute('r'),ref=col+k;let c=all(row,'c').find(x=>x.getAttribute('r')===ref);if(!c){c=doc.createElementNS(ns,'c');c.setAttribute('r',ref);const colNum=x=>[...x].reduce((v,y)=>v*26+y.charCodeAt(0)-64,0);const next=all(row,'c').find(x=>colNum(x.getAttribute('r').replace(/\d+$/,''))>colNum(col));row.insertBefore(c,next||null)}while(c.firstChild)c.removeChild(c.firstChild);c.removeAttribute('t');if(value===''||value==null)return;if(numeric){const v=doc.createElementNS(ns,'v');v.textContent=String(value);c.append(v)}else{c.setAttribute('t','inlineStr');const s=doc.createElementNS(ns,'is'),tt=doc.createElementNS(ns,'t');tt.textContent=String(value);s.append(tt);c.append(s)}}
 const headers={B1:outbound||'',B2:channel||'',B3:warehouse,B4:a.D||warehouse,B5:a.E||'AMAZON',B6:a.H,B7:[a.I,a.J].filter(Boolean).join(' '),B8:a.K,B9:a.L,B10:a.N,B11:a.M,B12:a.F||'0',B13:'',B14:p.boxes,B15:'',F6:customs||'',F7:'美元'};
 for(const [k,v] of Object.entries(headers)){const n=Number(k.match(/\d+/)[0]);write(getRow(n),k.replace(/\d+$/,''),v,k==='B14')}
 const clones=p.rows.map(g=>getRow(g.profile.row).cloneNode(true));
 for(const r of all(data,'row'))if(Number(r.getAttribute('r'))>=17)r.remove();
 for(const [j,g] of p.rows.entries()){const r=clones[j],n=17+j;r.setAttribute('r',String(n));for(const c of all(r,'c'))c.setAttribute('r',c.getAttribute('r').replace(/\d+$/,String(n)));data.append(r);const values={A:shipment,B:tracking,C:g.dims[0],D:g.dims[1],E:g.dims[2],F:g.dims[3],G:g.profile.cells.G,H:g.profile.cells.H,I:Number(g.profile.cells.I),J:g.perBox,K:g.profile.cells.K,L:g.profile.cells.L,M:g.profile.cells.M,O:g.profile.cells.O||'',P:g.model,Q:'',R:'',S:'',T:'',U:g.boxes};for(const [k,v] of Object.entries(values))write(r,k,v,'CDEF IJU'.replace(/ /g,'').includes(k));}
 for(const v of all(doc,'dataValidation'))if(v.getAttribute('sqref')==='R17'){const parent=v.parentNode;v.remove();parent.setAttribute('count',String(all(parent,'dataValidation').length))}
 one(doc,'dimension')?.setAttribute('ref','A1:U'+(16+p.rows.length));
 parts[path]=serial(doc);return zip(parts);
}
root.SupplyForwarder={unzip,readTemplate,plan,findAddress,extract,exportFile};
if(typeof document==='undefined')return;
const cloudTable='supply_forwarder_templates';
const encode64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)};
const decode64=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)).buffer;
async function loadShippingDefaults(owner,store){
 const {data,error}=await root.__supplyDB.from(cloudTable).select('shipping_defaults').eq('owner_id',owner).eq('store_id',store).eq('provider','shipping_import').maybeSingle();
 if(error)throw Error('读取报关配置失败：'+error.message);
 return data?.shipping_defaults||{};
}
async function cloudTemplate(owner,store,buffer,filename){
 if(!owner||!store||store==='__legacy__'||!root.__supplyDB)throw Error('请登录并选择云端店铺');
 const db=root.__supplyDB;
 if(buffer){const bytes=new Uint8Array(buffer);if(bytes.length>1500000)throw Error('模板超出 1.5 MB');const {error}=await db.from(cloudTable).upsert({owner_id:owner,store_id:store,provider:'tiantuo',filename:filename||'天拓模板.xlsx',xlsx_base64:encode64(bytes),updated_at:new Date().toISOString()},{onConflict:'owner_id,store_id,provider'});if(error)throw Error('云端保存失败：'+error.message);return}
 const {data,error}=await db.from(cloudTable).select('filename,xlsx_base64').eq('owner_id',owner).eq('store_id',store).eq('provider','tiantuo').maybeSingle();
 if(error)throw Error('云端加载失败：'+error.message);return data?{filename:data.filename,buffer:decode64(data.xlsx_base64)}:null;
}

const customsProductNames={'3036':['压力腿套','Calf compression sleeves','腿部支撑'],'3037':['压力腿套','Calf compression sleeves','腿部支撑'],'1697':['压力袜','Sheer compression stockings','腿部支撑'],'3389':['压力袖套','Compression arm sleeves','手臂支撑'],'3405':['压力袖套','Compression arm sleeves','手臂支撑']};
function customsShippingRows(o,cfg,history){
 const mixed=/混/.test(o.packing_mode),items=o.items,boxes=Number(mixed?(o.actual_box_count||o.box_count):o.box_count);
 if(!items?.length||!int(boxes)||items.some(i=>!int(i.quantity)))throw Error('请先核对出库数量与箱数');
 if(positive(o.actual_box_count)&&Number(o.actual_box_count)!==Number(o.box_count))throw Error('实际箱数与出库总箱数不一致，请先核对');
 const detailRows=items.map((i,j)=>{
  const model=val(i.model||i.model_no||i.internal_code).match(/^\d+/)?.[0]||val(i.internal_code).split('-')[0];
  const name=customsProductNames[model],profile=history?.profiles?.[model]?.cells,details=cfg.declaration_profiles?.[model];
  const qty=Number(i.quantity),storedSets=Number(i.fba_units),storedRatio=Number(i.pairs_per_sale_unit);
  const ratio=int(storedRatio)?storedRatio:int(storedSets)&&qty%storedSets===0?qty/storedSets:0;
  const sets=int(storedSets)?storedSets:ratio&&qty%ratio===0?qty/ratio:0;
  if(!int(sets)||!int(ratio)||sets*ratio!==qty)throw Error('SKU '+i.sku+' 套数与双数不一致或缺少每套双数，请先编辑出库单核对');
  const b=mixed?(j?0:boxes):Number(i.number_of_boxes??i.source_box_count);
  if(!mixed){
   const units=Number(i.units_per_box);
   if(!int(b)||!int(units)||Math.ceil(qty/units)!==b||units%ratio!==0||
       (i.source_box_count!=null&&Number(i.source_box_count)!==b)||
       (i.fba_units_per_box!=null&&Number(i.fba_units_per_box)!==units/ratio))throw Error('SKU '+i.sku+' 分行箱数、每箱装量或套数不一致');
  }
  const size=[i.box_length_in,i.box_width_in,i.box_height_in];
  const configured=cfg.declaration_prices_usd?.[model];
  const price=positive(configured)?Number(configured):history?.currency==='美元'&&positive(profile?.I)?Number(profile.I):'';
  const hs=/^\d{10}$/.test(val(details?.hs))?val(details.hs):/^\d{10}$/.test(val(profile?.M))?val(profile.M):(['1697','3036','3037'].includes(model)?'6115960000':'');
  const brand=val(profile?.O)||(['1697','3036','3037'].includes(model)?cfg.brand:'');
  const purpose=val(details?.purpose)||name?.[2]||'';
  const gross=!mixed&&positive(i.box_weight_lb)?b*i.box_weight_lb*.45359237:'';
  const actualNet=positive(i.net_weight_kg)?Number(i.net_weight_kg):!mixed&&positive(i.box_net_weight_kg)?b*i.box_net_weight_kg:'';
  const net=positive(actualNet)&&(!positive(gross)||actualNet<=gross)?actualNet:'';
  const elements=details?['1.品牌类型：境内自主品牌','2.出口享惠情况：'+val(details.preferential),'3.品牌（中文或外文名称）：'+val(brand),'4.规格型号：'+model,'5.用途：'+purpose,'6.织造方法（针织、钩编）：'+val(details.knit),'7.种类（短袜、长袜、袜套等）：'+val(details.kind),'8.成分含量：'+val(details.composition),'9.货号：'+model].join('\n'):'';
  return {ratio,mergeable:!!name,cells:[4,name?.[0]||'',name?.[1]||'',hs,name?'境内自主品牌':'',brand,model,b,sets,'套',price,gross,net,!mixed&&size.every(positive)?b*size.reduce((a,v)=>a*v,1)*.0254**3:'',purpose,['1697','3036','3037'].includes(model)?'浙江省金华市义乌市':'',i.sku,elements]}
 });
 const originalRows=detailRows.map(r=>r.cells);
 if(originalRows.reduce((a,r)=>a+r[7],0)!==boxes||items.reduce((a,i)=>a+Number(i.quantity),0)!==Number(o.total_qty))throw Error('出库总箱数或总双数与商品明细不一致，请先核对');
 // Only consolidate known product models with identical declaration attributes and identical retail-pack units.
 // Individual carton sizes can differ: accumulate their actual weights and volumes instead of averaging.
 const groups=new Map();
 detailRows.forEach(({ratio,mergeable,cells:r},index)=>{
  const fields=[0,1,2,3,4,5,6,9,10,14,15,17].map(k=>r[k]??'');
  const key=JSON.stringify([ratio,fields,mergeable?'':index]);
  let g=groups.get(key);
  if(!g){g={cells:r.slice(),ratio,mergeable};groups.set(key,g);return}
  const out=g.cells;
  out[7]+=r[7];out[8]+=r[8];
  // An incomplete group must not report a partial amount as its full weight or volume.
  for(const k of [11,12,13])out[k]=positive(out[k])&&positive(r[k])?Number(out[k])+Number(r[k]):'';
 });
 const modelCounts=new Map();
 for(const g of groups.values())modelCounts.set(g.cells[6],(modelCounts.get(g.cells[6])||0)+1);
 const rows=[...groups.values()].map(({cells:r,ratio,mergeable})=>{
  if(mergeable)r[16]=modelCounts.get(r[6])===1?'':r[6]+'-'+ratio+'双每套-'+val(r[16]);
  for(const k of [11,12])if(positive(r[k]))r[k]=round(r[k]);
  if(positive(r[13]))r[13]=+r[13].toFixed(4);
  return r;
 });
 const sum=(list,k)=>list.reduce((a,r)=>a+Number(r[k]||0),0);
 const value=list=>round(list.reduce((a,r)=>a+r[8]*Number(r[10]||0),0));
 if(sum(rows,7)!==boxes||sum(rows,8)!==sum(originalRows,8)||value(rows)!==value(originalRows))throw Error('报关汇总数量、箱数或金额不一致，请先核对');
 return {rows,boxes,sets:rows.reduce((a,r)=>a+r[8],0),pairs:items.reduce((a,i)=>a+Number(i.quantity),0),currency:rows.some(r=>positive(r[10]))?'美元':''};
}
root.SupplyForwarder.customsShippingRows=customsShippingRows;
function writeShippingRows(parts,n,rows){
 const path='xl/worksheets/sheet'+n+'.xml',d=readPart(parts,path),body=one(d,'sheetData'),old=all(body,'row').filter(r=>+r.getAttribute('r')>=4),sample=old[0];
 if(!sample||all(sample,'c').length<18)throw Error('请检查发货模板列数');
 old.forEach(r=>r.remove());
 rows.forEach((values,i)=>{
  const r=sample.cloneNode(true),number=String(i+4);r.setAttribute('r',number);
  all(r,'c').forEach(c=>{
   const col=c.getAttribute('r').replace(/\d/g,''),v=values[col.charCodeAt(0)-65];
   c.setAttribute('r',col+number);c.replaceChildren();c.removeAttribute('t');
   if(v==null||v==='')return;
   if(typeof v==='number'){const x=d.createElementNS(ns,'v');x.textContent=String(v);c.append(x)}
   else{c.setAttribute('t','inlineStr');const x=d.createElementNS(ns,'is'),t=d.createElementNS(ns,'t');t.textContent=String(v);x.append(t);c.append(x)}
  });body.append(r)
 });
 one(d,'dimension')?.setAttribute('ref','A1:R'+(rows.length+3));
 for(const dv of all(d,'dataValidation')){const k=dv.getAttribute('sqref')[0];dv.setAttribute('sqref',n===2?'E4:E1048576':k+'4:'+k+'55')}
 parts[path]=serial(d)
}
function estimatedCustomsDates(now=Date.now()){
 const bj=now+8*3600000;
 const date=days=>new Date(bj+days*86400000).toISOString().slice(0,10);
 return [date(1),date(2)+' '+new Date(bj).toISOString().slice(11,16)];
}
root.openShippingImport=async function(id){
 try{
 const owner=root.__supplyAuthUserId,shop=root.__supplyCurrentStore?.(),store=shop==='__legacy__'?'1abf992f-8b73-4faa-9465-ff0b3569148f':shop;
 const active=()=>owner===root.__supplyAuthUserId&&shop===root.__supplyCurrentStore?.();
 const o=await api('/outbound-orders/'+id);
 const {data,error}=await root.__supplyDB.from('supply_forwarder_templates').select('xlsx_base64,shipping_defaults').eq('owner_id',owner).eq('store_id',store).eq('provider','shipping_import').maybeSingle();
 if(error||!data)throw Error(error?.message||'本店尚未配置报关信息模板');
 const parts=await unzip(decode64(data.xlsx_base64)),cfg=data.shipping_defaults||{};
 if(!active())return;
 let history=null,historyError='';
 try{const source=await cloudTemplate(owner,store);if(source)history=readTemplate(await unzip(source.buffer));else historyError='未找到历史天拓申报模板';}
 catch(e){historyError='历史申报模板读取失败：'+e.message}
 if(!active())return;
 if(history&&history.currency!=='美元')historyError='历史申报币种非美元或未明确，请核对';
 const {rows,boxes,sets,pairs,currency}=customsShippingRows(o,cfg,history);
 const head=[cfg.sender,'',o.fba_shipment_id,cfg.receiver,o.ship_to_address,'Amazon',({海运:'水路/海运',空运:'航空运输',铁路:'铁路运输',公路:'公路运输'})[o.transport_method],cfg.regime,cfg.terms,cfg.country,cfg.country,'',currency,'','',cfg.agent,...estimatedCustomsDates()];
 const missing=(names,lines)=>names.split('|').filter((x,i)=>x&&lines.some(r=>!val(r[i]))).join('、')||'已填齐';
 const a=missing('境内发货人||货件号|境外收货人|收货地址|平台|运输方式|监管方式|成交方式|贸易国|运抵国||报关商品币种|纯海运费/空运费|运费币种|货代|预估进仓时间|预估截单时间',[head]);
 const priceSummary=[...new Map(rows.map(r=>[r[6],positive(r[10])?'USD '+Number(r[10]).toFixed(2)+'/套':'待补'])).entries()].map(([m,p])=>m+'：'+p).join('；');
 const missingComposition=[...new Set(rows.map(r=>r[6]).filter(m=>cfg.declaration_profiles?.[m]&&!val(cfg.declaration_profiles[m].composition)))];
 const missingNet=rows.some(r=>!positive(r[12]));
 const b=missing('关联行|开票商品中文名||HS编码|品牌类型|品牌名|型号|箱数|数量|单位|报关单价||||用途|货源地（区县）',rows);
 writeShippingRows(parts,2,rows);
 openModal('报关信息 · '+h(o.outbound_no),'<div style="line-height:1.9"><b>'+h(head[2]||'货件号待补')+'　'+boxes+' 箱　'+rows.length+' 行（按型号及申报属性汇总）　'+sets+' 套 / '+pairs+' 双</b><br>'+h(head[0])+' · '+h(head[8])+' · '+h(head[15])+'<br>'+h(head[4])+'<div class="form"><label>预估进仓时间<input class="field" type="date" id="customs-arrive" value="'+head[16]+'"></label><label>预估截单时间（北京时间）<input class="field" type="datetime-local" id="customs-cutoff" value="'+head[17].replace(' ','T')+'"></label></div><hr><b>请在 Excel 补齐红色必填项</b><br>报关信息　'+a+'<br>商品信息　'+b+(historyError?'<p class="muted">'+h(historyError)+'；未匹配字段请核对。</p>':'')+'<p><b>报关参考单价：</b>'+h(priceSummary)+'</p>'+(missingComposition.length?'<p class="muted">成分含量待确认：'+h(missingComposition.join('、'))+'。</p>':'')+(missingNet?'<p class="muted">未记录实测净重的商品留空，请按实际净重补充。</p>':'')+'<p class="muted">数量按套（原出库双数保留），优先使用本店设置的参考单价；请核实本票价格、申报币种、申报要素及采购发票计量单位。</p><button id="ship-dl" class="btn primary">下载报关信息 XLSX</button></div>');
 document.querySelector('#ship-dl').onclick=()=>{
  if(!active())return toastMsg('请重新选择店铺');
  const arrive=document.getElementById('customs-arrive'),cutoff=document.getElementById('customs-cutoff');
  const fresh=estimatedCustomsDates();
  if(fresh[0]===arrive.defaultValue)fresh[1]=cutoff.defaultValue.replace('T',' ');
  head[16]=arrive.value===arrive.defaultValue?fresh[0]:arrive.value;
  head[17]=cutoff.value===cutoff.defaultValue?fresh[1]:cutoff.value.replace('T',' ').slice(0,16);
  if(!head[16]||!head[17])return toastMsg('请补齐预估进仓及截单时间');
  arrive.value=head[16];cutoff.value=head[17].replace(' ','T');
  try{writeShippingRows(parts,1,[head])}catch(e){return toastMsg('报关信息导出失败：'+e.message)}
  const url=URL.createObjectURL(zip(parts)),link=document.createElement('a');
  link.href=url;link.download=val(o.outbound_date).replace(/\D/g,'')+'-'+boxes+'箱-报关信息.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 }catch(e){toastMsg('报关信息导出失败：'+e.message)}
};

root.openForwarderInvoice=async function(id,fromList=false){
 try{
 const o=await api('/outbound-orders/'+id);
 openModal('货代发货发票 · '+h(o.outbound_no),'<div class="form"><label class="full">更换天拓 Excel 模板（可选）<input class="field" id="tt-file" type="file" accept=".xlsx"><span class="small muted" id="tt-template-status">正在加载该店铺的云端模板…</span></label><label class="full">粘贴亚马逊货件信息<textarea class="field" id="tt-paste" rows="4" placeholder="粘贴货件编号、追踪编号和收货地址"></textarea></label><div class="full"><button class="btn" type="button" id="tt-parse">识别并匹配</button> <button type="button" class="btn" id="tt-sync">同步到出库单</button> <span id="tt-sync-status" role="status">识别后自动同步</span></div><label>货件编号<input class="field" id="tt-ship" value="'+h(o.fba_shipment_id||'')+'"></label><label>货件追踪编号<input class="field" id="tt-track" value="'+h(o.tracking_no||o.fba_tracking_id||'')+'"></label><label>仓库代码<input class="field" id="tt-warehouse" value="'+h(o.warehouse_code||'')+'"></label><div style="min-width:0"><label for="tt-channel">运输渠道</label><div style="position:relative"><input class="field" id="tt-channel" role="combobox" aria-autocomplete="list" aria-controls="tt-channel-results" aria-expanded="false" autocomplete="off" placeholder="正在加载渠道…" disabled style="width:100%;padding-right:34px"><button type="button" id="tt-channel-toggle" aria-label="展开运输渠道" disabled style="position:absolute;right:3px;top:5px;height:30px;width:30px;background:transparent;border:0;color:#526783;cursor:pointer">▾</button><div id="tt-channel-results" role="listbox" hidden style="position:absolute;top:100%;left:0;right:0;z-index:20;max-height:220px;overflow:auto;background:#fff;color:#24364b;border:1px solid #d3dbe6;border-radius:6px;box-shadow:0 6px 18px #1f293722"></div></div><div class="small muted" id="tt-channel-hint"></div></div><label>报关方式<select class="field" id="tt-customs"><option value="">请选择</option><option>买单报关</option><option>报关退税</option></select></label><div class="full" id="tt-preview"></div><div class="full" id="tt-error" style="color:#b91c1c"></div><label class="full"><input type="checkbox" id="tt-confirm"> 已核对本货件全部箱数、历史申报资料、收货地址及实际运输/报关方式</label><div class="actions full"><button class="btn" type="button" id="tt-back">返回</button><button class="btn primary" type="button" id="tt-export" disabled>下载天拓发票 XLSX</button></div></div>');
 const $=s=>document.querySelector('#tt-'+s),field=()=>({shipment:val($('ship').value).toUpperCase(),tracking:val($('track').value),warehouse:val($('warehouse').value).toUpperCase(),channel:$('channel').value,customs:$('customs').value,outbound:o.outbound_no});
 let t,p,defaults={},defaultsRequest=null,importError='',owner=val(root.__supplyAuthUserId),logicalStore=val(root.__supplyCurrentStore?.()),store=logicalStore==='__legacy__'?'1abf992f-8b73-4faa-9465-ff0b3569148f':logicalStore,scope=owner+'|'+logicalStore;
 const fileEl=$('file'),active=()=>fileEl.isConnected&&fileEl===$('file')&&scope===val(root.__supplyAuthUserId)+'|'+val(root.__supplyCurrentStore?.());
 const getDefaults=()=>defaultsRequest||(defaultsRequest=loadShippingDefaults(owner,store).then(x=>defaults=x).catch(e=>{defaultsRequest=null;throw e}));
 function refresh(){try{const f=field();$('error').textContent=importError;$('export').disabled=true;if(!t||!p)return;const a=f.warehouse?findAddress(t,f.warehouse):null;$('preview').innerHTML='<p class="small">启用渠道 '+t.channels.length+' 项 · 地址编码 '+Object.keys(t.addresses).length+' 个</p>'+(a?'<p><b>'+h(f.warehouse)+'</b> '+h([a.H,a.I,a.J,a.K,a.L,a.N,a.M].filter(Boolean).join(', '))+'</p>':'')+'<table><thead><tr><th>型号</th><th>套数</th><th>箱数</th><th>单价 USD</th><th>箱规 cm / kg</th></tr></thead><tbody>'+p.rows.map(g=>'<tr><td>'+h(g.model)+'</td><td>'+g.qty+'</td><td>'+g.boxes+'</td><td>'+h(g.profile.cells.I)+'</td><td>'+g.dims.slice(0,3).join(' × ')+' / '+g.dims[3]+'</td></tr>').join('')+'</tbody></table><p>共 '+p.boxes+' 箱 / '+p.qty+' 套 / USD '+p.amount.toFixed(2)+'</p>';$('export').disabled=!(a&&/^FBA[A-Z0-9]+$/.test(f.shipment)&&f.tracking&&t.channels.includes(f.channel)&&f.customs&&$('confirm').checked)}catch(e){$('error').textContent=e.message;$('export').disabled=true}}
 const channelInput=$('channel'),channelMenu=$('channel-results'),channelToggle=$('channel-toggle'),channelHint=$('channel-hint');
 let channelMatches=[],channelIndex=-1;
 const normRoute=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
 const matchRoutes=(routes,q)=>{const words=String(q||'').trim().split(/\s+/).map(normRoute).filter(Boolean);return routes.filter(s=>words.every(w=>normRoute(s).includes(w)))};
 function channelClose(){channelMenu.hidden=true;channelInput.setAttribute('aria-expanded','false');channelInput.removeAttribute('aria-activedescendant');channelIndex=-1}
 function channelStatus(){const v=channelInput.value;channelHint.textContent=v&&t&&!t.channels.includes(v)?'请选择匹配的启用渠道（不接受未登记的名称）':''}
 function channelHighlight(i){channelIndex=i;const opts=[...channelMenu.querySelectorAll('[role=option]')];opts.forEach((b,j)=>{b.style.background=j===i?'#e6efff':'#fff';b.setAttribute('aria-selected',j===i?'true':'false')});if(opts[i]){channelInput.setAttribute('aria-activedescendant',opts[i].id);opts[i].scrollIntoView({block:'nearest'})}}
 function channelChoose(s){channelInput.value=s;channelClose();channelStatus();$('confirm').checked=false;refresh()}
 function channelShow(all=false){
   if(!t||channelInput.disabled)return;
   channelMatches=matchRoutes(t.channels,all?'':channelInput.value);channelIndex=-1;channelInput.removeAttribute('aria-activedescendant');channelMenu.replaceChildren();
   if(!channelMatches.length){const empty=document.createElement('div');empty.textContent='没有匹配的运输渠道';empty.style.cssText='padding:10px;color:#64748b;font-size:12px';channelMenu.append(empty)}
   channelMatches.forEach((s,i)=>{const opt=document.createElement('button');opt.type='button';opt.id='tt-route-'+i;opt.tabIndex=-1;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');opt.textContent=s;opt.style.cssText='display:block;width:100%;text-align:left;padding:8px 10px;border:0;background:white;color:inherit;cursor:pointer;font-size:13px';opt.onpointerdown=e=>e.preventDefault();opt.onmouseenter=()=>channelHighlight(i);opt.onclick=()=>channelChoose(s);channelMenu.append(opt)});
   channelMenu.hidden=false;channelInput.setAttribute('aria-expanded','true');channelStatus();
 }
 channelInput.onfocus=()=>channelShow(!channelInput.value||!!t?.channels.includes(channelInput.value));
 channelInput.onblur=()=>{channelClose();channelStatus()};
 channelToggle.onpointerdown=e=>e.preventDefault();
 channelToggle.onclick=()=>{if(!channelMenu.hidden){channelClose();return}channelInput.focus();channelShow(true)};
 channelInput.onkeydown=e=>{if(e.key==='Escape'){if(!channelMenu.hidden){e.preventDefault();e.stopPropagation();channelClose()}return}if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(channelMenu.hidden)channelShow(!channelInput.value||!!t?.channels.includes(channelInput.value));if(channelMatches.length)channelHighlight(channelIndex<0?(e.key==='ArrowDown'?0:channelMatches.length-1):(channelIndex+(e.key==='ArrowDown'?1:-1)+channelMatches.length)%channelMatches.length)}else if(e.key==='Enter'&&!channelMenu.hidden){e.preventDefault();if(channelMatches[channelIndex])channelChoose(channelMatches[channelIndex]);else if(channelMatches.length===1)channelChoose(channelMatches[0]);else if(t?.channels.includes(channelInput.value))channelClose()}};
 function applyTemplate(next,filename){if(!active())return;t=next;p=null;$('confirm').checked=false;if(!t.channels.includes(channelInput.value))channelInput.value='';channelClose();channelInput.disabled=false;channelToggle.disabled=false;channelInput.placeholder='输入关键词，如 洛杉矶、普船、海派';channelStatus();$('template-status').textContent='已加载云端模板 · '+filename+' · '+t.channels.length+' 个启用渠道';try{p=plan(o,t,defaults)}catch(e){importError='出库明细核验失败：'+e.message}refresh()}
 async function init(){try{const [saved]=await Promise.all([cloudTemplate(owner,store),getDefaults()]);if(!active())return;if(!saved){$('template-status').textContent='此店铺尚未保存天拓模板，请上传原始 Excel。';channelInput.placeholder='请先导入模板';return}const next=readTemplate(await unzip(saved.buffer));if(active())applyTemplate(next,saved.filename)}catch(e){if(active()){$('template-status').textContent='云端模板加载失败，请重新打开或上传有效原始模板。';importError=e.message;channelInput.placeholder='加载失败';refresh()}}}
 $('file').onchange=async()=>{try{const f=fileEl.files[0];if(!f)return;const buffer=await f.arrayBuffer(),next=readTemplate(await unzip(buffer));if(!active())return;await getDefaults();if(!active())return;plan(o,next,defaults);if(t&&!confirm('确定将此有效模板替换为当前店铺的云端天拓模板吗？'))return;await cloudTemplate(owner,store,buffer,f.name);if(!active())return;importError='';applyTemplate(next,f.name)}catch(e){if(active()){importError='所选模板未保存：'+e.message+(t?'；继续使用原云端模板。':'');refresh()}}finally{if(active())fileEl.value=''}};

 let syncing=false;
 async function sync(extra={}){
  if(!active()||syncing)throw Error('请等待同步完成或重新打开');
  const f=field(),patch={fba_shipment_id:f.shipment,tracking_no:f.tracking.toUpperCase(),warehouse_code:f.warehouse,...extra};
  if(!/^FBA[A-Z0-9]{7,16}$/.test(f.shipment))throw Error('请先填写有效的 FBA 货件编号');
  if(o.fba_shipment_id&&o.fba_shipment_id!==f.shipment)throw Error('与已关联货件不符。如需更换，请先在出库单编辑页核对并修改货件资料');
  const changed=Object.keys(patch).filter(k=>patch[k]&&patch[k]!==o[k]);
  if(!changed.length){
   const row=cache.outbound_orders?.find(r=>r.id===id);
   if(row)Object.assign(row,o);else cache.outbound_orders?.unshift({...o,id});
   root.__supplyWorkspacePersistCurrentSnapshot?.();
   render();
   if(active())$('sync-status').textContent='已与云端出库单一致';
   return
  }
  if(changed.some(k=>val(o[k]))&&!confirm('将更新出库单中已有的货件资料，请核对后确认：\n'+changed.map(k=>(o[k]||'空')+' → '+patch[k]).join('\n')))throw Error('已取消同步');
  syncing=true;$('sync-status').textContent='正在同步…';
  try{
   const {data,error}=await root.__supplyDB.rpc('supply_sync_shipment',{p_store:store,p_id:id,p_version:o._edit_version,p_fields:patch});
   if(error)throw Error(error.message);
   if(scope!==val(root.__supplyAuthUserId)+'|'+val(root.__supplyCurrentStore?.()))return;
   Object.assign(o,data.order,{_edit_version:data.version});
   const row=cache.outbound_orders?.find(r=>r.id===id);
   if(row)Object.assign(row,o);else cache.outbound_orders?.unshift({...o,id});
   root.__supplyWorkspacePersistCurrentSnapshot?.();
   render();
   if(active())$('sync-status').textContent='已同步到出库单'+(o.tracking_no?'':'，追踪编号待补')
  }finally{syncing=false;if(active()&&$('sync-status').textContent==='正在同步…')$('sync-status').textContent='同步未完成'}
 }
 $('sync').onclick=()=>sync().catch(e=>{if(active())$('sync-status').textContent=e.message});
 $('parse').onclick=async()=>{
  if(syncing)return;
  try{
   const text=$('paste').value.replace(/\*/g,'').replace(/\r/g,''),f=extract(text);
   if((text.match(/货件编号\s*[:：]|shipment\s*id\s*[:：]/gi)||[]).length>1)throw Error('请一次粘贴一个货件');
   if(!f.shipment&&!f.tracking)throw Error('未识别到货件编号或追踪编号');
   if(f.shipment&&o.fba_shipment_id&&f.shipment.toUpperCase()!==o.fba_shipment_id)throw Error('货件号不一致，未同步');
   if(!f.shipment&&!o.fba_shipment_id)throw Error('请同时粘贴货件编号');
   const address=val(text.match(/(?:收货地址|ship to)\s*[:：]\s*([^\n]+)/i)?.[1]);
   if(f.shipment&&f.shipment.toUpperCase()!==field().shipment){$('track').value='';$('warehouse').value=''}
   for(const [k,v] of Object.entries({ship:f.shipment,track:f.tracking,warehouse:f.warehouse}))if(v)$(k).value=v.toUpperCase();
   $('confirm').checked=false;refresh();
   await sync(f.warehouse&&address.length>14?{ship_to_address:address}:{})
  }catch(e){if(active())$('sync-status').textContent=e.message}
 };
 for(const k of ['ship','track','warehouse','customs'])$(k).oninput=()=>{$('sync-status').textContent='修改后请同步';$('confirm').checked=false;refresh()};channelInput.oninput=()=>{$('confirm').checked=false;channelShow();refresh()};$('confirm').onchange=refresh;
 $('back').onclick=()=>fromList?closeModal():root.viewOutbound(id);init();
 $('export').onclick=async()=>{try{if(scope!==val(root.__supplyAuthUserId)+'|'+val(root.__supplyCurrentStore?.()))throw Error('店铺已切换，请重新打开');if(!$('confirm').checked)throw Error('请确认资料');const f=field(),b=exportFile(t,p,f);await sync();if(!active())return;const url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download=f.shipment+'-'+f.warehouse+'-'+p.boxes+'箱-天拓发货发票.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);toastMsg('发货发票已生成')}catch(e){$('error').textContent=e.message}};
 }catch(e){toastMsg('无法生成货代发票：'+e.message)}
};
})(typeof window==='undefined'?globalThis:window);
