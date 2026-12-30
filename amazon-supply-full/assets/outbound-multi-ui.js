/* OUTBOUND_MULTI_SKU_V1 */
(function(){
'use strict';
const e=s=>esc(s??'');
const n=x=>Number(x)||0;
const fmt=x=>n(x).toLocaleString('zh-CN');
const products=()=>cache.products.filter(p=>inventoryQty(p.id)>0&&model(p));
const productBy=id=>cache.products.find(p=>p.id===id);
const uniq=a=>[...new Set(a)];
const sorted=a=>a.slice().sort((x,y)=>String(x).localeCompare(String(y),'zh-CN',{numeric:true}));
const $=q=>document.querySelector(q);
const qs=(el,q)=>[...el.querySelectorAll(q)];
let rowSeq=0;
function cellOptions(values){return values.map(v=>'<option value="'+e(v.id||v)+'">'+e(v.label||v)+'</option>').join('')}
function outboundItemHTML(data={}){
  const ms=sorted(uniq(products().map(model)));
  return '<section class="outmulti-line" data-index="'+(++rowSeq)+'">'+
  '<div class="outmulti-line-head"><strong>SKU 明细 <span class="outmulti-line-no">'+rowSeq+'</span></strong><span class="outmulti-sku"></span>'+
  '<button class="btn outmulti-remove" type="button">移除</button></div>'+
  '<div class="outmulti-line-fields">'+
  '<label>型号<select class="field outmulti-model">'+cellOptions(ms)+'</select></label>'+
  '<label>颜色<select class="field outmulti-color"></select></label>'+
  '<label>尺码 / Merchant SKU<select class="field outmulti-product"></select></label>'+
  '<label>可用库存<div class="outmulti-stock">—</div></label>'+
  '<label>出库数量（双）<input class="field outmulti-quantity" type="number" min="1" step="1" value="'+e(data.quantity||1)+'"></label>'+
  '<label>每套双数<select class="field outmulti-per-set">'+
    Array.from({length:20},(_,i)=>i+1).map(v=>'<option value="'+v+'"'+(Number(data.pairs_per_sale_unit||1)===v?' selected':'')+'>'+v+' 双/套</option>').join('')+
  '</select></label>'+
  '<label>每箱装量（双）<input class="field outmulti-units" type="number" min="1" step="1" value="'+e(data.units_per_box||200)+'"></label>'+
  '<label>预计箱数<div class="outmulti-boxes">—</div></label></div>'+
  '<details class="outmulti-more"'+(data.box_length_in?' open':'')+'><summary>单箱箱规、重量、批次及有效期（可选）</summary>'+
  '<div class="outmulti-pack-fields">'+
  '<label>箱长 (in)<input class="field outmulti-length" type="number" step="0.001" min="0" value="'+e(data.box_length_in??'')+'"></label>'+
  '<label>箱宽 (in)<input class="field outmulti-width" type="number" step="0.001" min="0" value="'+e(data.box_width_in??'')+'"></label>'+
  '<label>箱高 (in)<input class="field outmulti-height" type="number" step="0.001" min="0" value="'+e(data.box_height_in??'')+'"></label>'+
  '<label>单箱重量 (lb)<input class="field outmulti-weight" type="number" step="0.001" min="0" value="'+e(data.box_weight_lb??'')+'"></label>'+
  '<label>Manufacturing lot code<input class="field outmulti-lot" value="'+e(data.manufacturing_lot||'')+'"></label>'+
  '<label>Expiration date<input class="field outmulti-expiration" type="date" value="'+e(data.expiration_date||'')+'"></label>'+
  '</div></details></section>';
}
function lines(){const root=$('#outmulti-lines');return root?qs(root,'.outmulti-line'):[]}
function syncRow(el,mode,preferred){
  const modelEl=el.querySelector('.outmulti-model'),colorEl=el.querySelector('.outmulti-color'),skuEl=el.querySelector('.outmulti-product');
  if(mode==='model'){
    const colors=sorted(uniq(products().filter(p=>model(p)===modelEl.value).map(p=>p.color||'')));
    const was=preferred?.color||colorEl.value;
    colorEl.innerHTML=cellOptions(colors);
    if(colors.includes(was))colorEl.value=was;
  }
  const options=products().filter(p=>model(p)===modelEl.value&&(p.color||'')===colorEl.value).sort((a,b)=>sizeRank(a.size)-sizeRank(b.size));
  const old=preferred?.product_id||skuEl.value;
  skuEl.innerHTML=options.map(p=>'<option value="'+e(p.id)+'">'+e((p.size||'—')+' / '+(p.sku||p.internal_code||'—'))+'</option>').join('');
  if(options.some(p=>p.id===old))skuEl.value=old;
  syncRowQty(el);
}
function syncRowQty(el){
  const p=productBy(el.querySelector('.outmulti-product').value);
  const stock=p?inventoryQty(p.id):0;
  const qty=n(el.querySelector('.outmulti-quantity').value),units=n(el.querySelector('.outmulti-units').value);
  const mixed=$('#outmulti-mode')?.value==='混装';
  const boxEl=el.querySelector('.outmulti-boxes'),stockEl=el.querySelector('.outmulti-stock');
  stockEl.textContent=fmt(stock)+' 双';
  stockEl.classList.toggle('invalid',qty>stock);
  el.querySelector('.outmulti-sku').textContent=p?(p.sku||p.internal_code):'未找到SKU';
  boxEl.textContent=mixed?'混装':qty>0&&units>0?fmt(Math.ceil(qty/units))+' 箱':'—';
  boxEl.classList.toggle('invalid',!mixed&&qty>0&&units>0&&qty%units!==0);
  summary();
}
function appendLine(data={}){
  if(lines().length>=120){toastMsg('一张出库单最多120行');return}
  $('#outmulti-lines').insertAdjacentHTML('beforeend',outboundItemHTML(data));
  const el=lines().at(-1);
  if(data.model)el.querySelector('.outmulti-model').value=data.model;
  syncRow(el,'model',data);
  renumber()
}
function renumber(){
  lines().forEach((el,i)=>el.querySelector('.outmulti-line-no').textContent=i+1);
  summary()
}
function summary(){
  const rows=lines();
  const mode=$('#outmulti-mode')?.value||'独立装箱';
  const qty=rows.reduce((sum,el)=>sum+n(el.querySelector('.outmulti-quantity').value),0);
  const boxes=mode==='混装'?n($('#outmulti-actual-boxes')?.value):
    rows.reduce((sum,el)=>sum+Math.ceil(n(el.querySelector('.outmulti-quantity').value)/Math.max(1,n(el.querySelector('.outmulti-units').value))),0);
  const skus=uniq(rows.map(el=>el.querySelector('.outmulti-product').value).filter(Boolean));
  const result=$('#outmulti-summary');
  if(result)result.innerHTML='<span>行数 <b>'+rows.length+'</b></span><span>SKU <b>'+skus.length+'</b></span>'+
    '<span>出库总双数 <b>'+fmt(qty)+'</b></span><span>总箱数 <b>'+fmt(boxes)+'</b></span>';
  const actual=$('#outmulti-actual-wrap');
  if(actual)actual.hidden=mode!=='混装';
  const info=$('#outmulti-mode-note');
  if(info)info.textContent=mode==='混装'?'混装纸箱不可按SKU逐行加总，请填写真实的整票箱数。':
    '各SKU独立装箱。箱数=该行数量÷每箱装量向上取整；最后一箱可能不足整箱。';
}
function excelDate(val){
  const s=String(val||'').trim();if(!s)return '';
  const m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  return m?m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'):
    /^\d{4}-\d{2}-\d{2}$/.test(s)?s:''
}
function pasteExcel(){
  const raw=$('#outmulti-excel')?.value.trim();
  if(!raw)return toastMsg('请粘贴亚马逊模板的SKU明细行');
  const incoming=[],unknown=[];
  for(const line of raw.split(/\r?\n/).filter(Boolean)){
    const col=line.split('\t').map(x=>x.trim());
    if(/Merchant\s*SKU/i.test(col[0]))continue;
    if(col.length<2)continue;
    const p=products().find(x=>String(x.sku||'').toLowerCase()===col[0].toLowerCase());
    if(!p){unknown.push(col[0]);continue}
    const quantity=Number(col[1]),units=Number(col[4]||200);
    if(!Number.isInteger(quantity)||quantity<=0||!Number.isInteger(units)||units<=0){
      unknown.push(col[0]+'（数量错误）');continue
    }
    incoming.push({product_id:p.id,model:model(p),color:p.color,quantity,units_per_box:units,
      expiration_date:excelDate(col[2]),manufacturing_lot:col[3]||'',
      box_length_in:col[6]||'',box_width_in:col[7]||'',box_height_in:col[8]||'',box_weight_lb:col[9]||''});
  }
  const message=$('#outmulti-import-msg');
  if(unknown.length){message.textContent='未匹配的SKU：'+unknown.slice(0,8).join('、')+'。请先核对商品资料，未导入任何行。';message.classList.add('invalid');return}
  if(!incoming.length)return toastMsg('没有识别到SKU明细');
  if(lines().length+incoming.length>120)return toastMsg('明细不能超过120行');
  if(lines().length===1&&n(lines()[0].querySelector('.outmulti-quantity').value)===1)lines()[0].remove();
  incoming.forEach(appendLine);
  message.textContent='已载入 '+incoming.length+' 行，确认每行库存后点击出库。此操作尚未扣库存。';
  message.classList.remove('invalid')
}
function collect(){
  const records=lines().map((el,i)=>{
    const val=key=>el.querySelector('.outmulti-'+key)?.value?.trim()||'';
    const row={product_id:val('product'),quantity:Number(val('quantity')),units_per_box:Number(val('units')),
      box_length_in:val('length'),box_width_in:val('width'),box_height_in:val('height'),
      box_weight_lb:val('weight'),manufacturing_lot:val('lot'),expiration_date:val('expiration')};
    if(!el.dataset.amazonFbaUnits){
      // Manual outbound requires a confirmed packing unit, rather than inventing
      // a set count from the number of pairs.
      const perSet=Number(val('per-set'));
      if(!Number.isInteger(perSet)||perSet<1||perSet>20 ||
         row.quantity%perSet!==0 || row.units_per_box%perSet!==0)
        throw Error('第'+(i+1)+'行双数与每套双数不整除，请调整每套双数（例如1或2双/套）');
      row.fba_units=row.quantity/perSet;
      row.pairs_per_sale_unit=perSet;
      row.fba_units_per_box=row.units_per_box/perSet;
      row.source_box_count=Math.ceil(row.fba_units/row.fba_units_per_box);
    }
    if(el.dataset.amazonFbaUnits){
      row.fba_units=Number(el.dataset.amazonFbaUnits);
      row.pairs_per_sale_unit=Number(el.querySelector('.outxlsx-ratio')?.value||2);
      row.fba_units_per_box=Number(el.dataset.amazonPerBox);
      row.source_box_count=Number(el.dataset.amazonBoxes);
      if(row.fba_units*row.pairs_per_sale_unit!==row.quantity||
         row.fba_units_per_box*row.pairs_per_sale_unit!==row.units_per_box)
        throw Error('第'+(i+1)+'行 FBA件数与国内库存双数换算不一致，请调整每件双数');
    }
    if(!row.product_id||!Number.isInteger(row.quantity)||row.quantity<=0||!Number.isInteger(row.units_per_box)||row.units_per_box<=0)
      throw Error('第'+(i+1)+'行SKU、数量或每箱装量无效');
    return row
  });
  if(!records.length)throw Error('请至少添加一个SKU');
  const totals=new Map();records.forEach(it=>totals.set(it.product_id,(totals.get(it.product_id)||0)+it.quantity));
  for(const [id,qty] of totals){
    const p=productBy(id),stock=inventoryQty(id);
    if(qty>stock)throw Error((p?.sku||id)+'：合计 '+qty+' 双，超过可用库存 '+stock+' 双')
  }
  return records
}
function setup(prefill=[],reportRef=""){
  const form=$('#f'),holder=$('#outmulti-lines');
  $('#outmulti-add').onclick=()=>appendLine();
  $('#outmulti-import').onclick=pasteExcel;
  $('#outmulti-mode').onchange=()=>{lines().forEach(syncRowQty);summary()};
  $('#outmulti-actual-boxes').oninput=summary;
  holder.addEventListener('click',ev=>{
    if(!ev.target.closest('.outmulti-remove'))return;
    if(lines().length<=1)return toastMsg('至少保留一个SKU');
    ev.target.closest('.outmulti-line').remove();renumber()
  });
  holder.addEventListener('change',ev=>{
    const el=ev.target.closest('.outmulti-line');if(!el)return;
    if(ev.target.classList.contains('outmulti-model'))syncRow(el,'model');
    else if(ev.target.classList.contains('outmulti-color'))syncRow(el,'color');
    else syncRowQty(el)
  });
  holder.addEventListener('input',ev=>{
    const el=ev.target.closest('.outmulti-line');
    if(el&&(ev.target.classList.contains('outmulti-quantity')||ev.target.classList.contains('outmulti-units')))syncRowQty(el)
  });
  form.addEventListener('submit',async ev=>{
    ev.preventDefault();const btn=$('#outmulti-submit');
    try{
      applyAmazonShipmentText();
      const d=Object.fromEntries(new FormData(form).entries());
      d.items=collect();if(reportRef){d.restock_report_ref=reportRef;d.source="智能补货"}
      const manifest=$('#outxlsx-panel')?.dataset.manifest;
      d.forwarder_boxes=manifest?JSON.parse(manifest):[];
      d.packing_mode=$('#outmulti-mode').value;
      d.actual_box_count=n($('#outmulti-actual-boxes').value);
      if(d.packing_mode==='混装'&&(!Number.isInteger(d.actual_box_count)||d.actual_box_count<1))
        throw Error('混装货件必须填写实际总箱数');
      const total=d.items.reduce((s,x)=>s+x.quantity,0);
      const boxes=d.packing_mode==='混装'?d.actual_box_count:d.items.reduce((s,x)=>s+Math.ceil(x.quantity/x.units_per_box),0);
      if(!confirm('确认一次性出库 '+d.items.length+' 行SKU、'+fmt(total)+' 双、'+boxes+' 箱？\n提交后将按每个SKU扣减云端库存并生成对应流水。'))return;
      btn.disabled=true;btn.textContent='正在保存并核对库存…';
      const result=await api('/outbound-orders',{method:'POST',body:JSON.stringify(d)});
      closeModal();render();toastMsg('出库成功：'+result.total_qty+' 双 / '+result.box_count+' 箱'+(result.needs_inventory_refresh?'；请刷新库存核对':''))
    }catch(err){
      const error=$('#outmulti-error');if(error){error.hidden=false;error.textContent=err.message}
      toastMsg('出库失败：'+err.message);btn.disabled=false;btn.textContent='确认整票出库'
    }
  });
  if(prefill.length)prefill.forEach(x=>appendLine(x));else appendLine()
}
window.newOutbound=function(prefill=[],reportRef=""){
  if(!products().length)return toastMsg('没有可用库存的SKU，请先检查库存中心');
  openModal('新建出库单 · 多SKU明细',
    '<form id="f" class="form outmulti-form">'+
    '<label>出库单号<input class="field" name="outbound_no" value="OUT-'+Date.now().toString().slice(-8)+'" required></label>'+
    '<label>出库日期<input class="field" type="date" name="outbound_date" value="'+new Date().toLocaleDateString('sv-SE')+'" required></label>'+
    '<label>目的地<input class="field" name="destination" value="FBA"></label>'+
    '<label>运输方式<select class="field" name="transport_method"><option value="海运">海运</option><option value="空运">空运</option><option value="快递">快递</option></select></label>'+
    '<label>承运商 / 货代<input class="field" name="carrier"></label>'+
    '<label>FBA货件编号<input class="field" name="fba_shipment_id"></label>'+
    '<label>货件追踪编号<input class="field" name="tracking_no"></label>'+
    '<label>亚马逊仓库<input class="field" name="warehouse_code"></label>'+
    '<label class="full">粘贴亚马逊货件信息（自动识别）<textarea class="field" name="raw_fba_text" rows="3" oninput="applyAmazonShipmentText()"></textarea>'+
    '<span id="fbaParseStatus" class="small muted">可识别货件、追踪号、仓库及地址</span></label>'+
    '<label class="full">发货地址<textarea class="field" name="ship_from_address" rows="2"></textarea></label>'+
    '<label class="full">收货地址<textarea class="field" name="ship_to_address" rows="2"></textarea></label>'+
    '<section class="full outmulti-section"><div class="outmulti-section-head"><div><h3>出库 SKU 明细</h3>'+
    '<p>参考 Send to Amazon 模板，可在一张出库单中录入多个型号、颜色和尺码。</p></div>'+
    '<button class="btn primary" type="button" id="outmulti-add">＋ 添加一行 SKU</button></div>'+
    '<div class="outmulti-mode"><label>装箱方式<select class="field" id="outmulti-mode">'+
    '<option value="独立装箱">每个SKU独立装箱</option><option value="混装">多个SKU混装</option></select></label>'+
    '<label id="outmulti-actual-wrap" hidden>混装实际总箱数<input class="field" type="number" id="outmulti-actual-boxes" min="1" step="1" value="1"></label>'+
    '<span id="outmulti-mode-note"></span></div>'+
    '<div id="outmulti-lines" class="outmulti-lines"></div>'+
    '<div class="outmulti-summary" id="outmulti-summary"></div>'+
    '<details class="outmulti-excel"><summary>从 Excel / WPS 粘贴多行 SKU（可选）</summary>'+
    '<p>复制模板「Create workflow – template」中 A:J 的商品行（Merchant SKU、Quantity、Units per box、Number of boxes、箱规）。</p>'+
    '<textarea id="outmulti-excel" class="field" rows="4" placeholder="从Excel复制多行SKU，按 Ctrl+V 粘贴到这里"></textarea>'+
    '<div><button type="button" class="btn" id="outmulti-import">识别并添加</button><span id="outmulti-import-msg"></span></div></details></section>'+
    '<div id="outmulti-error" class="full outmulti-error" hidden></div>'+
    '<div class="actions full outmulti-actions"><button class="btn" type="button" onclick="closeModal()">取消</button>'+
    '<button class="btn primary" type="submit" id="outmulti-submit">确认整票出库</button></div></form>'
  );setup(Array.isArray(prefill)?prefill:[],reportRef)
};
const boxText=(o,i)=>o.packing_mode==='混装'?'混装':fmt(i.number_of_boxes??Math.ceil(n(i.quantity)/Math.max(1,n(i.units_per_box))));
const dimensions=i=>[i.box_length_in,i.box_width_in,i.box_height_in].every(x=>x!==null&&x!==undefined&&x!=='')?
  [i.box_length_in,i.box_width_in,i.box_height_in].join(' × '):'—';
// Documents are shared with warehouses and freight partners: internal Merchant SKU
// is deliberately omitted from both the on-screen outbound record and the PDF.
function outboundSets(item){
  if(item.fba_units!==null&&item.fba_units!==undefined&&Number.isInteger(Number(item.fba_units))&&Number(item.fba_units)>0)
    return Number(item.fba_units);
  const perSet=Number(item.pairs_per_sale_unit),pairs=Number(item.quantity);
  return Number.isInteger(perSet)&&perSet>0&&Number.isInteger(pairs)&&pairs%perSet===0?pairs/perSet:null;
}
function outboundSetTotal(o){
  const rows=o.items||[],sets=rows.map(outboundSets);
  return rows.length&&sets.every(x=>x!==null)?fmt(sets.reduce((sum,x)=>sum+x,0)):'待确认';
}
function outboundImage(item){
  // Some older SKUs have no image field but another size in the SAME
  // model/color shares a verified product photo. Do not use another color.
  const catalogue=Array.isArray(cache?.products)?cache.products:[];
  const sameItem=catalogue.find(p=>p.id===item.product_id);
  const sameColor=catalogue.find(p=>p.color===item.color&&
    ((item.parent_asin&&p.parent_asin===item.parent_asin)||
     (!item.parent_asin&&model(p)===model(item)))&&
    [p.resolved_image_url,p.image_url].some(Boolean));
  const candidates=[
    item.resolved_image_url,item.image_url,
    sameItem?.resolved_image_url,sameItem?.image_url,
    sameColor?.resolved_image_url,sameColor?.image_url,
    item.resolved_parent_image_url,item.parent_image_url,
    sameItem?.resolved_parent_image_url,sameItem?.parent_image_url
  ];
  const uri=candidates.find(raw=>{
    const u=String(raw||'').trim();
    return /^https:\/\//i.test(u)||u.startsWith('/api/image/')||u.startsWith('/api/images/');
  });
  if(!uri)return '';
  return String(uri).startsWith('/')?location.origin+String(uri):String(uri);
}
function outboundPhoto(item){
  const url=outboundImage(item);
  if(!url)return '<span class="outmulti-photo-placeholder">未上传</span>';
  return '<span class="outmulti-photo-wrap"><img class="outmulti-product-photo" loading="eager" decoding="sync" src="'+e(url)+
    '" alt="'+e([item.product_name||'商品',model(item),item.color||'',item.size||''].filter(Boolean).join(' '))+
    '" onerror="this.hidden=true;this.nextElementSibling.hidden=false">'+
    '<span class="outmulti-photo-placeholder" hidden>图片加载失败</span></span>';
}
function table(o){
  return '<div class="table"><table class="outmulti-table"><thead><tr>'+
    '<th>序号</th><th>产品图片</th><th>型号 / 品名</th><th>颜色</th><th>尺码</th>'+
    '<th>套数</th><th>双数</th><th>每箱装量(双)</th><th>箱数</th><th>箱规(in)</th><th>重量(lb)</th>'+
    '</tr></thead><tbody>'+
    (o.items||[]).map((i,k)=>'<tr><td>'+(k+1)+'</td><td class="outmulti-photo-cell">'+outboundPhoto(i)+'</td>'+
      '<td><strong>'+e(model(i))+'</strong><small class="outmulti-product-name">'+e(i.product_name||'')+'</small></td>'+
      '<td>'+e(i.color||'—')+'</td><td>'+e(i.size||'—')+'</td>'+
      '<td class="outmulti-number">'+(outboundSets(i)===null?'待确认':fmt(outboundSets(i)))+'</td>'+
      '<td class="outmulti-number">'+fmt(i.quantity)+'</td>'+
      '<td>'+fmt(i.units_per_box||200)+'</td><td>'+boxText(o,i)+'</td><td>'+e(dimensions(i))+'</td>'+
      '<td>'+e(i.box_weight_lb??'—')+'</td></tr>').join('')+
    '<tr class="outmulti-total"><td colspan="5">合计</td><td class="outmulti-number">'+outboundSetTotal(o)+'</td>'+
    '<td class="outmulti-number">'+fmt(o.total_qty)+'</td><td></td><td>'+fmt(o.box_count)+'</td><td colspan="2"></td></tr>'+
    '</tbody></table></div>'
}
// OUTBOUND_INLINE_EDIT_V6: a clean document, with an explicit edit mode that
// saves corrections to the existing order rather than creating another shipment.
const editInput=(name,value,type='text',attr='')=>
  '<input class="field outedit-input" name="'+name+'" type="'+type+'" '+attr+' value="'+e(value??'')+'">';
const editCell=(key,item,label,width='')=>'<label class="outedit-field">'+
  '<span>'+label+'</span>'+editInput(key,item[key]??'','text',width)+'</label>';
function editRow(item,index){
  const val=(key)=>item[key]??'';
  const sets=outboundSets(item);
  const ratio=Number(item.pairs_per_sale_unit)||(sets?Number(item.quantity)/sets:0);
  return '<tr class="outedit-row" data-index="'+index+'" data-product-id="'+e(item.product_id)+'" data-ratio="'+e(ratio)+'" data-original-qty="'+e(item.quantity)+'">'+
    '<td>'+(index+1)+'</td><td class="outmulti-photo-cell">'+outboundPhoto(item)+'</td>'+
    '<td><strong>'+e(model(item))+'</strong><small class="outmulti-product-name">'+e(item.product_name||'')+'</small></td>'+
    '<td>'+e(item.color||'—')+'</td><td>'+e(item.size||'—')+'</td>'+
    '<td>'+editInput('sets',sets===null?'':sets,'number','min="1" step="1" required')+'</td>'+
    '<td>'+editInput('quantity',val('quantity'),'number','min="1" step="1" required')+'</td>'+
    '<td>'+editInput('units_per_box',val('units_per_box')||200,'number','min="1" step="1" required')+'</td>'+
    '<td>'+editInput('number_of_boxes',(val('number_of_boxes')===''?Math.ceil(Number(item.quantity)/Math.max(1,Number(item.units_per_box)||200)):val('number_of_boxes')),'number','min="0" step="1" required')+'</td>'+
    '<td><div class="outedit-dimensions">'+
       editInput('box_length_in',val('box_length_in'),'number','min="0.001" step="0.001" placeholder="长"')+
       editInput('box_width_in',val('box_width_in'),'number','min="0.001" step="0.001" placeholder="宽"')+
       editInput('box_height_in',val('box_height_in'),'number','min="0.001" step="0.001" placeholder="高"')+
     '</div></td>'+
    '<td>'+editInput('box_weight_lb',val('box_weight_lb'),'number','min="0.001" step="0.001" placeholder="lb"')+'</td>'+
    '<td class="outedit-operation"><button type="button" class="outedit-remove" aria-label="删除第'+(index+1)+'行">删除</button></td>'+
  '</tr>';
}
function editSummary(){
  const all=qs(document,'.outedit-row'),rows=all.filter(x=>!x.classList.contains('outedit-removed'));
  const removed=all.filter(x=>x.classList.contains('outedit-removed'));
  const restored=removed.reduce((s,x)=>s+Number(x.dataset.originalQty||0),0);
  const qty=rows.reduce((sum,x)=>sum+(Number(x.querySelector('[name="quantity"]')?.value)||0),0);
  const sets=rows.reduce((sum,x)=>sum+(Number(x.querySelector('[name="sets"]')?.value)||0),0);
  const mode=document.querySelector('#outedit-mode')?.value;
  const cartons=mode==='混装'?Number(document.querySelector('#outedit-actual')?.value||0):
    rows.reduce((sum,x)=>sum+(Number(x.querySelector('[name="number_of_boxes"]')?.value)||0),0);
  const sum=document.querySelector('#outedit-summary');
  if(sum)sum.innerHTML='<span>产品 <b>'+rows.length+' 行</b></span>'+
    '<span>合计 <b>'+fmt(sets)+' 套</b></span><span>合计 <b>'+fmt(qty)+' 双</b></span>'+
    '<span>总箱数 <b>'+fmt(cartons)+' 箱</b></span>'+(removed.length?'<span class="outedit-removed-hint">待删除 <b>'+removed.length+' 行</b> · 恢复 '+fmt(restored)+' 双</span>':'');
  all.forEach(row=>{const button=row.querySelector('.outedit-remove');if(button)button.disabled=rows.length<=1&&!row.classList.contains('outedit-removed');});
  const mixed=document.querySelector('#outedit-mixed-wrap');
  if(mixed)mixed.hidden=mode!=='混装';
}
function collectEditOutbound(o){
  const f=document.querySelector('#outedit-form');
  const form=new FormData(f);
  const values=Object.fromEntries(form.entries());
  const items=qs(f,'.outedit-row').map(row=>{
    const val=name=>row.querySelector('[name="'+name+'"]')?.value??'';
    return {row_index:Number(row.dataset.index),product_id:row.dataset.productId,original_quantity:Number(row.dataset.originalQty),removed:row.classList.contains('outedit-removed'),quantity:Number(val('quantity')),sets:Number(val('sets')),
      units_per_box:Number(val('units_per_box')),number_of_boxes:Number(val('number_of_boxes')),
      box_length_in:val('box_length_in'),box_width_in:val('box_width_in'),
      box_height_in:val('box_height_in'),box_weight_lb:val('box_weight_lb')};
  });
  const updated={
    expected_revision:Number(o.edit_revision||0),expected_updated_at:o._edit_version,
    outbound_date:values.outbound_date,destination:values.destination,
    transport_method:values.transport_method,carrier:values.carrier,
    fba_shipment_id:values.fba_shipment_id,tracking_no:values.tracking_no,
    warehouse_code:values.warehouse_code,ship_from_address:values.ship_from_address,
    ship_to_address:values.ship_to_address,notes:values.notes,
    packing_mode:values.packing_mode,actual_box_count:Number(values.actual_box_count||0),items
  };
  const removed=items.filter(row=>row.removed),kept=items.filter(row=>!row.removed);
  if(!kept.length)throw Error('至少保留一行商品；如需撤销整单请在列表操作。');
  const delta=items.reduce((s,row)=>s+row.original_quantity-(row.removed?0:row.quantity),0);
  const modified=items.some(row=>row.removed||row.quantity!==row.original_quantity);
  return {updated,modified,removed,delta};
}
window.editOutbound=async function(id){
  try{
    const o=await api('/outbound-orders/'+id);
    const summary='<div id="outedit-summary" class="outmulti-summary outedit-summary"></div>';
    const header='<div class="outedit-meta">'+
      '<label>出库日期'+editInput('outbound_date',o.outbound_date,'date','required')+'</label>'+
      '<label>FBA 货件编号'+editInput('fba_shipment_id',o.fba_shipment_id)+'</label>'+
      '<label>亚马逊仓库'+editInput('warehouse_code',o.warehouse_code)+'</label>'+
      '<label>物流追踪号'+editInput('tracking_no',o.tracking_no)+'</label>'+
      '<label>运输方式<select class="field" name="transport_method">'+
        ['海运','空运','快递','其他'].map(x=>'<option value="'+x+'"'+(o.transport_method===x?' selected':'')+'>'+x+'</option>').join('')+
      '</select></label>'+
      '<label>承运商 / 货代'+editInput('carrier',o.carrier)+'</label>'+
      '<label>目的地'+editInput('destination',o.destination)+'</label>'+
      '<label>装箱方式<select id="outedit-mode" class="field" name="packing_mode">'+
        ['独立装箱','混装'].map(x=>'<option value="'+x+'"'+(o.packing_mode===x?' selected':'')+'>'+x+'</option>').join('')+
      '</select></label>'+
      '<label id="outedit-mixed-wrap" hidden>混装总箱数'+editInput('actual_box_count',o.box_count,'number','id="outedit-actual" min="1" step="1"')+'</label>'+
    '</div>';
    const detail='<div class="outedit-addresses">'+
      '<label>发货地址<textarea class="field" name="ship_from_address" rows="2">'+e(o.ship_from_address||'')+'</textarea></label>'+
      '<label>收货地址<textarea class="field" name="ship_to_address" rows="2">'+e(o.ship_to_address||'')+'</textarea></label>'+
      '<label class="outedit-notes">备注 / 需要补充的内容<textarea class="field" name="notes" rows="2">'+e(o.notes||'')+'</textarea></label>'+
    '</div>';
    const tbl='<div class="table outedit-table-scroll"><table class="outmulti-table outedit-table">'+
      '<thead><tr><th>序号</th><th>图片</th><th>型号 / 品名</th><th>颜色</th><th>尺码</th>'+
      '<th>套数</th><th>双数</th><th>每箱装量(双)</th><th>箱数</th><th>箱规 长×宽×高 (in)</th><th>重量(lb)</th><th class="outedit-operation">操作</th>'+
      '</tr></thead><tbody>'+(o.items||[]).map(editRow).join('')+'</tbody></table></div>';
    openModal('编辑出库单 '+e(o.outbound_no),
      '<form id="outedit-form" class="outedit-form">'+
      '<p class="outedit-tip">直接修改数量、箱规；点击每行「删除」移除不发货的 SKU，保存前可撤销。已实际发运商品请勿删除。</p>'+
      summary+header+tbl+detail+
      '<p class="outedit-inventory-note">删除仅适用于未实际发运或已取消发运的明细；保存后自动按数量差额更正国内库存并保留原始流水。亚马逊后台货件需另行同步调整。</p>'+
      '<div id="outedit-error" class="outedit-error" hidden></div>'+
      '<div class="actions outedit-actions"><button type="button" class="btn" id="outedit-cancel">取消</button>'+
      '<button type="submit" class="btn primary" id="outedit-save">保存修改到云端</button></div></form>');
    const form=document.querySelector('#outedit-form');
    document.querySelector('#outedit-cancel').addEventListener('click',()=>window.viewOutbound(id));
    form.addEventListener('click',event=>{
      const button=event.target.closest('.outedit-remove');if(!button)return;
      const row=button.closest('.outedit-row'),removed=row.classList.contains('outedit-removed');
      if(!removed&&qs(form,'.outedit-row:not(.outedit-removed)').length<=1)return toastMsg('至少保留一行商品');
      row.classList.toggle('outedit-removed',!removed);
      row.querySelectorAll('input').forEach(input=>input.disabled=!removed);
      button.textContent=removed?'删除':'撤销';button.setAttribute('aria-label',(removed?'删除':'撤销删除')+'第'+(Number(row.dataset.index)+1)+'行');
      if(form.elements.packing_mode.value==='混装'){
        const actual=form.elements.actual_box_count;
        if(!removed)actual.value='';else if(!qs(form,'.outedit-removed').length)actual.value=o.box_count;
        actual.placeholder='请重新核对实际总箱数';
      }
      editSummary();
    });
    form.addEventListener('input',event=>{
      const row=event.target.closest('.outedit-row'),key=event.target.name;
      if(row&&!row.classList.contains('outedit-removed')){
        const ratio=Number(row.dataset.ratio),q=row.querySelector('[name="quantity"]'),s=row.querySelector('[name="sets"]'),u=row.querySelector('[name="units_per_box"]'),b=row.querySelector('[name="number_of_boxes"]');
        if(ratio>0&&key==='sets')q.value=Number(s.value)>0?Number(s.value)*ratio:'';
        if(ratio>0&&key==='quantity')s.value=Number(q.value)>0&&Number(q.value)%ratio===0?Number(q.value)/ratio:'';
        if(['sets','quantity','units_per_box'].includes(key)&&form.elements.packing_mode.value==='独立装箱'&&Number(q.value)>0&&Number(u.value)>0)b.value=Math.ceil(Number(q.value)/Number(u.value));
      }
      editSummary();
    });
    form.addEventListener('change',editSummary);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const btn=document.querySelector('#outedit-save');
      if(!btn||btn.disabled)return;
      const error=document.querySelector('#outedit-error');
      let updated,modified,removed,delta;
      try{({updated,modified,removed,delta}=collectEditOutbound(o));if(updated.packing_mode==='混装'&&updated.actual_box_count<1)throw Error('请重新核对混装实际总箱数');}catch(ex){if(error){error.hidden=false;error.textContent=ex.message}return}
      if(modified&&!confirm((removed.length?'本次将删除 '+removed.length+' 行 SKU。\n':'你修改了出库数量。\n')+'库存净变化：'+(delta>=0?'+':'')+fmt(delta)+' 双（按各 SKU 分别更正）。\n仅在确认未实际发运或已取消发运时保存；亚马逊货件需自行核对。确认继续？'))return;
      btn.disabled=true;btn.textContent='正在保存…';if(error)error.hidden=true;
      try{
        await api('/outbound-orders/'+id,{method:'PATCH',body:JSON.stringify(updated)});
        toastMsg('出库单已保存到云端'+(modified?'，库存更正流水已记录':'（未更改库存）'));
        await refresh();
        await window.viewOutbound(id);
      }catch(ex){
        if(error){error.hidden=false;error.textContent='保存失败：'+ex.message}
        toastMsg('保存失败：'+ex.message);
      }finally{if(btn.isConnected){btn.disabled=false;btn.textContent='保存修改到云端'}}
    });
    editSummary();
  }catch(ex){toastMsg('编辑出库单失败：'+ex.message)}
};
let amazonExportLoad=null;
window.openAmazonOutboundExport=async function(id,fromList=false){
 try{
  if(typeof window.exportAmazonShipmentTemplate!=='function'){
   if(!amazonExportLoad)amazonExportLoad=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=location.origin+'/picture/amazon-supply-full/assets/outbound-amazon-export.js?v=20261229-outbound-quick2';
    script.onload=()=>typeof window.exportAmazonShipmentTemplate==='function'?resolve():reject(Error('模板模块未初始化'));
    script.onerror=()=>reject(Error('模板模块加载失败'));document.head.appendChild(script);
   }).catch(err=>{amazonExportLoad=null;throw err});
   await amazonExportLoad;
  }
  await window.exportAmazonShipmentTemplate(id,fromList);
 }catch(err){toastMsg('无法打开亚马逊发货模板：'+err.message)}
};
let ttInvoiceLoad=null;
window.openTianTuoForwarder=async function(id,fromList=false){
 try{
  if(typeof window.openForwarderInvoice!=='function'){
   if(!ttInvoiceLoad)ttInvoiceLoad=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src=location.origin+'/picture/amazon-supply-full/assets/outbound-forwarder-invoice.js?v=20261229-outbound-quick2';
    script.onload=()=>typeof window.openForwarderInvoice==='function'?resolve():reject(Error('发票模块未初始化'));
    script.onerror=()=>reject(Error('发票模块加载失败'));document.head.appendChild(script);
   }).catch(err=>{ttInvoiceLoad=null;throw err});
   await ttInvoiceLoad;
  }
  await window.openForwarderInvoice(id,fromList);
 }catch(err){toastMsg('无法打开货代发票：'+err.message)}
};
window.viewOutbound=async function(id){
  try{
    const o=await api('/outbound-orders/'+id);
    openModal('出库单 '+e(o.outbound_no),'<div class="outmulti-detail"><div class="outmulti-summary">'+
      '<span>款式明细 <b>'+o.items.length+' 行</b></span><span>合计套数 <b>'+outboundSetTotal(o)+' 套</b></span>'+
      '<span>合计双数 <b>'+fmt(o.total_qty)+' 双</b></span>'+
      '<span>总箱数 <b>'+fmt(o.box_count)+' 箱</b></span><span>模式 <b>'+e(o.packing_mode)+'</b></span></div>'+
      '<p>货件：'+e(o.fba_shipment_id||'—')+'　仓库：'+e(o.warehouse_code||'—')+'　日期：'+e(o.outbound_date)+'</p>'+
      table(o)+(o.notes?'<p class="outedit-saved-notes"><b>备注：</b>'+e(o.notes)+'</p>':'')+
      '<div class="actions"><button class="btn" onclick="closeModal()">关闭</button>'+
      '<button class="btn" onclick="editOutbound(\''+e(o.id)+'\')">直接编辑 / 补充</button>'+
      '<button class="btn" onclick="openAmazonOutboundExport(\''+e(o.id)+'\')">亚马逊批量发货模板</button>'+
      '<button class="btn" onclick="openTianTuoForwarder(\''+e(o.id)+'\')">货代发货发票</button>'+
      '<button class="btn primary" onclick="printOutbound(\''+e(o.id)+'\')">A4 打印 / PDF</button></div></div>')
  }catch(err){toastMsg('无法查看出库单：'+err.message)}
};
const OUTBOUND_PRINT_CSS="/* A4 landscape printable multi-SKU outbound record */\n:root{font-family:\"Microsoft YaHei\",\"Noto Sans CJK SC\",Arial,sans-serif;color:#182437}\n*{box-sizing:border-box}\nhtml,body{margin:0;background:#eef2f7}\n.outmulti-print-bar{position:sticky;top:0;z-index:5;background:white;border-bottom:1px solid #d9e0ec;box-shadow:0 2px 12px #243a5b12;padding:10px 24px;display:flex;justify-content:space-between;align-items:center;gap:16px}\n.outmulti-print-bar strong{font-size:15px;color:#223957}\n.outmulti-print-bar button{background:#fff;border:1px solid #cfdaec;border-radius:7px;color:#233e60;font-size:12px;padding:9px 13px;margin-left:6px;cursor:pointer}\n.outmulti-print-bar .primary{background:#245ccd;color:#fff;border-color:#245ccd}\n.outmulti-print-page{width:297mm;min-height:210mm;padding:13mm 14mm;margin:22px auto 36px;background:#fff;box-shadow:0 6px 30px #253b571a;color:#20242d;font-size:9.4pt}\n.outmulti-print-page header{display:flex;justify-content:space-between;align-items:end;border-bottom:1.4pt solid #334155;padding-bottom:5mm;gap:10mm}\n.outmulti-print-page header small{letter-spacing:1px;color:#5b7895;font-size:8pt;font-weight:700}\n.outmulti-print-page header h1{font-size:19pt;margin:1mm 0 0;letter-spacing:1.2pt}\n.outmulti-print-page header b{font-size:10.5pt}\n.outmulti-print-meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2mm 6mm;margin:5mm 0 4mm;font-size:9pt}\n.outmulti-print-meta span{min-width:0;overflow-wrap:anywhere}\n.outmulti-print-stats{display:flex;flex-wrap:wrap;justify-content:space-between;gap:9px;background:#f3f7fd;border:1px solid #dce5f2;padding:2.8mm 4mm;font-size:9pt;margin:0 0 4mm}\n.outmulti-print-page .table{overflow:visible}\n.outmulti-print-table{table-layout:auto;width:100%;border-collapse:collapse;font-size:8.2pt}\n.outmulti-print-table th,.outmulti-print-table td{border:.2mm solid #7e8b9a;padding:2.1mm 1.1mm;text-align:center;vertical-align:middle;overflow-wrap:anywhere}\n.outmulti-print-table thead th{background:#eaf0f7;color:#26384f;font-weight:750;white-space:normal}\n.outmulti-print-table tbody td:nth-child(2){text-align:left;font-size:7.9pt;max-width:39mm}\n.outmulti-print-table thead{display:table-header-group}\n.outmulti-print-table tfoot{display:table-row-group;font-weight:750;background:#f2f5fa}\n.outmulti-print-table tr{break-inside:avoid;page-break-inside:avoid}\n.outmulti-print-address{border:1px solid #d9e0e8;padding:3mm 4mm;margin-top:5mm;line-height:1.6;overflow-wrap:anywhere}\n.outmulti-print-address p{margin:1mm 0 0}\n.outmulti-print-footer{display:flex;justify-content:space-around;gap:10mm;margin-top:9mm;font-size:9pt}\n@page{size:A4 landscape;margin:0}\n@media print{\n html,body{background:#fff!important;margin:0!important;padding:0!important}\n .outmulti-print-bar{display:none!important}\n .outmulti-print-page{width:297mm;min-height:0;margin:0!important;padding:11mm 13mm!important;box-shadow:none!important;break-after:auto}\n .outmulti-print-table thead th,.outmulti-print-stats{\n   -webkit-print-color-adjust:exact;print-color-adjust:exact;\n }\n}\n@media(max-width:1000px){.outmulti-print-page{margin:12px 10px}}\n\n.outmulti-fba-qty{font-size:7pt;color:#526783;line-height:1.4;margin-top:2px}\n.outmulti-forwarder{border:1px solid #d5dde7;padding:2.8mm 3mm;margin-top:4mm;font-size:8pt;line-height:1.5;break-inside:avoid}\n.outmulti-forwarder strong{font-weight:700}\n.outmulti-forwarder p{margin:1mm 0 0}\n\n\n/* OUTBOUND_PHOTO_SETS_PRINT_V3\n   Target the table actually rendered by outbound-multi-ui.js; previous\n   .outmulti-print-table styles never applied to that markup. */\n.outmulti-print-page .table{\n  width:100%;\n  max-width:100%;\n  overflow:visible!important;\n  margin:0;\n}\n.outmulti-print-page table.outmulti-table{\n  border-collapse:collapse;\n  table-layout:fixed;\n  width:100%;\n  min-width:0!important;\n  font-size:8pt;\n  line-height:1.35;\n  border:.22mm solid #8b96a6;\n}\n.outmulti-print-page .outmulti-table th,\n.outmulti-print-page .outmulti-table td{\n  border:.22mm solid #8b96a6;\n  vertical-align:middle;\n  text-align:center;\n  padding:1mm .7mm;\n  overflow-wrap:anywhere;\n  font-variant-numeric:tabular-nums;\n}\n.outmulti-print-page .outmulti-table thead{\n  display:table-header-group;\n}\n.outmulti-print-page .outmulti-table thead th{\n  background:#edf2f8;\n  color:#253951;\n  font-weight:750;\n  font-size:7.9pt;\n  line-height:1.24;\n  padding:2mm .6mm;\n  white-space:normal;\n}\n.outmulti-print-page .outmulti-table tbody tr{\n  break-inside:avoid;\n  page-break-inside:avoid;\n}\n.outmulti-print-page .outmulti-table th:nth-child(1){width:5%}\n.outmulti-print-page .outmulti-table th:nth-child(2){width:9%}\n.outmulti-print-page .outmulti-table th:nth-child(3){width:16%}\n.outmulti-print-page .outmulti-table th:nth-child(4){width:9%}\n.outmulti-print-page .outmulti-table th:nth-child(5){width:7%}\n.outmulti-print-page .outmulti-table th:nth-child(6){width:8%}\n.outmulti-print-page .outmulti-table th:nth-child(7){width:9%}\n.outmulti-print-page .outmulti-table th:nth-child(8){width:10%}\n.outmulti-print-page .outmulti-table th:nth-child(9){width:6%}\n.outmulti-print-page .outmulti-table th:nth-child(10){width:13%}\n.outmulti-print-page .outmulti-table th:nth-child(11){width:8%}\n.outmulti-print-page .outmulti-table td:nth-child(3){text-align:left}\n.outmulti-print-page .outmulti-table .outmulti-photo-cell{padding:.65mm .5mm}\n.outmulti-print-page .outmulti-photo-wrap{\n  display:block;\n  width:12mm;\n  height:12mm;\n  margin:0 auto;\n}\n.outmulti-print-page .outmulti-product-photo{\n  display:block;\n  width:12mm;\n  height:12mm;\n  max-width:100%;\n  object-fit:contain;\n  object-position:center;\n  margin:auto;\n}\n.outmulti-print-page .outmulti-photo-placeholder{\n  display:inline-block;\n  color:#7e8b9b;\n  font-size:7pt;\n  line-height:1.3;\n}\n.outmulti-print-page .outmulti-photo-placeholder[hidden],\n.outmulti-print-page .outmulti-product-photo[hidden]{display:none!important}\n.outmulti-print-page .outmulti-product-name{\n  display:block;\n  color:#526783;\n  font-weight:400;\n  font-size:7.2pt;\n  line-height:1.3;\n  margin-top:1mm;\n}\n.outmulti-print-page .outmulti-number{font-weight:750;white-space:nowrap}\n.outmulti-print-page .outmulti-total{font-weight:750;background:#edf2f8}\n.outmulti-print-page .outmulti-print-stats{font-size:8.2pt;gap:6px}\n@media print{\n  .outmulti-print-page .outmulti-table thead th,\n  .outmulti-print-page .outmulti-total{\n    -webkit-print-color-adjust:exact!important;\n    print-color-adjust:exact!important;\n  }\n}\n\n/* OUTBOUND_EDIT_PRINT_NOTES_V6 */\n.outedit-saved-notes{\n border:1px solid #dae1eb;\n padding:2.5mm 3mm;\n margin:4mm 0;\n font-size:8.5pt;\n line-height:1.55;\n white-space:pre-wrap;\n overflow-wrap:anywhere;\n break-inside:avoid;\n}\n\n/* Self-contained A4 preview; identical print and screen table sizing. */\n.outmulti-print-page{width:min(297mm,calc(100% - 24px));min-height:210mm;padding:9mm;margin:16px auto 24px}\n.outmulti-print-page header{gap:6mm;padding-bottom:2.5mm;align-items:center}\n.outmulti-print-page header h1{font-size:17pt;letter-spacing:.5pt}\n.outmulti-print-meta{margin:3mm 0 2.5mm;gap:1.2mm 4mm;font-size:8.5pt}\n.outmulti-print-page .outmulti-print-stats{padding:2mm 3mm;margin:0 0 2.5mm;gap:4px;font-size:8.2pt}\n.outmulti-print-page .outmulti-table th,.outmulti-print-page .outmulti-table td{padding:.7mm .6mm}\n.outmulti-print-page .outmulti-table thead th{padding:1.5mm .6mm}\n.outmulti-print-page .outmulti-photo-wrap,.outmulti-print-page .outmulti-product-photo{width:9mm;height:9mm}\n.outmulti-print-page .outmulti-product-name{margin-top:.5mm}\n.outmulti-print-page .outmulti-table tr{break-inside:avoid;page-break-inside:avoid}\n.outmulti-print-address{margin-top:3mm;padding:2mm 3mm;font-size:8pt;break-inside:avoid}\n.outmulti-print-footer{margin-top:4mm;font-size:8pt;break-inside:avoid}\n.outedit-saved-notes{margin:2.5mm 0;padding:1.5mm 2mm}\n@page{size:A4 landscape;margin:9mm}\n@media print{\n .outmulti-print-page{width:100%!important;min-height:0!important;padding:0!important;margin:0!important;box-shadow:none!important}\n html,body{width:auto!important;height:auto!important}\n}\n@media(max-width:760px){.outmulti-print-page{padding:5mm}.outmulti-print-page header{flex-wrap:wrap}.outmulti-print-stats{justify-content:flex-start}.outmulti-print-meta{grid-template-columns:repeat(2,minmax(0,1fr))}}\n\n@media print{\n .outmulti-print-page .outmulti-photo-wrap,.outmulti-print-page .outmulti-product-photo{width:8.5mm;height:8.5mm}\n .outmulti-print-page .outmulti-table .outmulti-photo-cell{padding:.45mm .5mm}\n .outmulti-print-address{padding:1.5mm 3mm;margin-top:2mm}\n .outmulti-print-footer{margin-top:2.5mm}\n}\n";
window.printOutbound=function(id){
  const w=window.open('','_blank','width=1260,height=880');
  if(!w)return toastMsg('请允许浏览器弹窗预览出库单');
  w.document.write('<p style="padding:24px;font-family:Arial">正在加载出库明细…</p>');
  api('/outbound-orders/'+id).then(o=>{
    if(w.closed)return;
    const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+
      '<title>出库单 '+e(o.outbound_no)+' · A4</title>'+
      '<style>'+OUTBOUND_PRINT_CSS+'</style></head><body>'+
      '<nav class="outmulti-print-bar"><strong>Amazon Supply · 出库明细预览</strong>'+
      '<div><button onclick="window.close()">关闭</button>'+
      '<button class="primary" onclick="window.printWithImages()">打印 / 保存PDF</button></div></nav>'+
      '<main class="outmulti-print-page"><header><div><small>AMAZON SUPPLY / FBA</small><h1>出库单 · 产品装箱明细</h1></div>'+
      '<div>单号：<b>'+e(o.outbound_no)+'</b></div></header>'+
      '<div class="outmulti-print-meta"><span>日期：'+e(o.outbound_date)+'</span>'+
      '<span>货件：'+e(o.fba_shipment_id||'—')+'</span>'+
      '<span>仓库：'+e(o.warehouse_code||'—')+'</span>'+
      '<span>运输：'+e(o.transport_method||'—')+'</span>'+
      '<span>承运商：'+e(o.carrier||'—')+'</span></div>'+
      '<div class="outmulti-print-stats"><b>产品 '+o.items.length+' 行</b><b>合计 '+outboundSetTotal(o)+' 套</b><b>总数量 '+fmt(o.total_qty)+' 双</b>'+
      '<b>总箱数 '+fmt(o.box_count)+' 箱</b><b>装箱方式 '+e(o.packing_mode)+'</b></div>'+
      table(o)+(o.notes?'<p class="outedit-saved-notes"><b>备注：</b>'+e(o.notes)+'</p>':'')+
      '<div class="outmulti-print-address">发货：'+e(o.ship_from_address||'—')+
      '<p>收货：'+e(o.ship_to_address||'—')+'</p></div>'+
      '<div class="outmulti-print-footer">制单人：____________　　复核人：____________</div>'+
      '</main></body></html>';
    w.document.open();w.document.write(html);w.document.close();
    w.printWithImages=async function(){
      const images=[...w.document.querySelectorAll('img.outmulti-product-photo')];
      await Promise.all(images.map(img=>img.complete?Promise.resolve():new Promise(resolve=>{
        img.addEventListener('load',resolve,{once:true});
        img.addEventListener('error',resolve,{once:true});
      })));
      if(w.document.fonts?.ready)await w.document.fonts.ready;
      const bad=images.filter(img=>!img.naturalWidth).length,
        missing=w.document.querySelectorAll('.outmulti-photo-placeholder:not([hidden])').length;
      if((bad||missing)&&!w.confirm('部分商品图片没有上传或加载失败，PDF 中对应位置会显示缺图提示。是否仍要打印？'))return;
      w.focus();w.print();
    };
  }).catch(err=>{if(!w.closed)w.document.body.textContent='预览失败：'+err.message})
};
})();