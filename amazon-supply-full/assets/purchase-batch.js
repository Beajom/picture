/* Batch finished-goods purchase and restock handoff. Existing single-item contracts/receipt APIs remain compatible. */
(function(){
"use strict";
const moneyFmt=n=>Number(n||0).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const validProducts=()=>cache.products.filter(p=>!Number(p.archived)&&!p.archived_at);
function csvDownload(name,rows){
 const cell=v=>{let x=String(v??'');if(/^[=+@\-]/.test(x)&&!/^[-+]?\d+(\.\d+)?$/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function parseCSV(raw){
 raw=String(raw||'').replace(/^\uFEFF/,'');const sep=raw.split(/\r?\n/)[0].includes('\t')?'\t':',';
 let rows=[],line=[],v='',quoted=false;
 for(let i=0;i<raw.length;i++){const c=raw[i];if(c==='"'){if(quoted&&raw[i+1]==='"'){v+='"';i++}else if(quoted||v==='')quoted=!quoted;else v+=c}
 else if(!quoted&&c===sep){line.push(v);v=''}else if(!quoted&&(c==='\r'||c==='\n')){if(c==='\r'&&raw[i+1]==='\n')i++;line.push(v);if(line.some(x=>x.trim()))rows.push(line);line=[];v=''}else v+=c}
 if(quoted)throw Error('CSV 引号未闭合');line.push(v);if(line.some(x=>x.trim()))rows.push(line);return rows
}
window.newPO=function(prefill=[]){
 const products=validProducts(),byId=new Map(products.map(p=>[String(p.id),p]));
 if(!products.length)return toastMsg('当前店铺没有可采购商品，请先维护商品档案');
 if(!cache.suppliers.length)return toastMsg('请先新增供应商');
 const initial=Array.isArray(prefill)?prefill:[],scope=restockScope(),data=new Map();
 const models=[...new Set(products.map(model).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}));
 let requestId=crypto.randomUUID(),productionId=crypto.randomUUID();
 for(const line of initial){const p=byId.get(String(line.product_id));if(p&&Number.isSafeInteger(line.quantity)&&line.quantity>0)data.set(String(p.id),{qty:String(line.quantity),price:String(p.untaxed_price??'')})}
 const orderNo='PO-'+new Date().toISOString().slice(0,10).replace(/-/g,'')+'-'+requestId.slice(0,6).toUpperCase();
 const opts=arr=>arr.map(v=>'<option value="'+esc(v)+'">'+esc(v)+'</option>').join('');
 openModal('新建成品采购单 · 多颜色 / 多尺码',
 '<form id="f" class="form batch-po">'+procurementTypeSwitch('finished')+
 '<label>采购单号<input class="field" name="order_no" value="'+esc(orderNo)+'" required></label>'+
 '<label>供应商<select class="field" name="supplier_id" required><option value="">选择供应商</option>'+cache.suppliers.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.company_name)+'</option>').join('')+'</select></label>'+
 '<label>下单日期<input class="field" type="date" name="order_date" value="'+new Date().toLocaleDateString('sv-SE')+'" required></label>'+
 '<label>预计交期<input class="field" type="date" name="expected_date"></label>'+
 '<label>付款条件<input class="field" name="payment_terms" placeholder="30%定金，70%尾款"></label>'+
 '<label>运费（整单）<input class="field" name="shipping_fee" type="number" min="0" step="0.01" value="0"></label>'+
 '<section class="full batch-po-details"><div class="batch-po-bar"><strong>采购明细（双）</strong><select id="bpoModel" class="field"><option value="">全部型号</option>'+opts(models)+'</select><input id="bpoSearch" class="field" type="search" placeholder="颜色、尺码、SKU"><label class="batch-po-check"><input id="bpoSelected" type="checkbox">仅已录入</label><button class="btn" type="button" id="bpoTemplate">下载采购模板</button></div>'+
 '<div class="small muted">在同一张采购单直接填写多个颜色、尺码的数量；未填数量的商品不下单，单价按商品档案带入，可修改。切换型号不会丢失已填写明细。'+(initial.length?' 已带入智能补货的工厂缺口，请核对后保存。':'')+'</div>'+
 '<div class="batch-po-scroll"><table><thead><tr><th>型号</th><th>颜色</th><th>尺码</th><th>SKU / ASIN</th><th>仓库可用（双）</th><th>采购双数</th><th>未税单价</th><th>小计</th></tr></thead><tbody id="bpoRows"></tbody></table></div>'+
 '<details><summary>从 Excel / WPS 批量录入</summary><div class="small muted">下载模板后填数量；可上传CSV，或复制带表头的 SKU、数量（双）、未税单价三列。只导入非空数量，其他行保留。</div><textarea class="field" id="bpoPaste" rows="3" placeholder="粘贴含表头的表格"></textarea><div class="batch-po-bar"><button type="button" class="btn" id="bpoImport">识别并填入</button><label class="btn">选择CSV<input id="bpoFile" type="file" accept=".csv,.tsv,.txt" hidden></label></div></details></section>'+
 '<div class="full"><b>包材需求预估</b><div id="bpoMaterials" class="small muted"></div><div class="small muted">按型号汇总；这里只做需求提示，不自动扣减包材。实际收货前核对包材库存。</div></div>'+
 '<div class="full batch-po-summary"><div id="bpoSummary"></div><div class="actions"><button type="button" class="btn" onclick="closeModal()">取消</button><button type="submit" id="bpoSave" class="btn primary">保存整张采购单</button></div></div></form>');
 const el=id=>document.getElementById(id),form=el('f');
 if(initial.length){el('bpoSelected').checked=true;el('bpoModel').value=''}else el('bpoModel').value=models.includes('3037')?'3037':models[0]||'';
 function rec(p){return data.get(String(p.id))||{qty:'',price:String(p.untaxed_price??'')}}
 function selected(){return [...data.entries()].filter(([,v])=>v.qty!==''&&Number(v.qty)!==0).map(([id,v])=>({product_id:id,quantity:Number(v.qty),unit_price:v.price===''?null:Number(v.price)}))}
 function visible(){const m=el('bpoModel').value,q=el('bpoSearch').value.trim().toLowerCase(),only=el('bpoSelected').checked;return products.filter(p=>(!m||model(p)===m)&&(!only||!!rec(p).qty)&&(!q||[model(p),p.color,p.size,p.sku,p.child_asin].join(' ').toLowerCase().includes(q))).sort((a,b)=>model(a).localeCompare(model(b),'zh-CN',{numeric:true})||String(a.color).localeCompare(String(b.color),'zh-CN')||sizeRank(a.size)-sizeRank(b.size))}
 function renderRows(){
  const list=visible();el('bpoRows').innerHTML=list.length?list.map(p=>{const v=rec(p);return '<tr data-pid="'+esc(p.id)+'"><td><b>'+esc(model(p))+'</b></td><td>'+esc(p.color)+'</td><td>'+esc(p.size)+'</td><td class="small">'+esc(p.sku||'')+'<br>'+esc(p.child_asin||'')+'</td><td>'+Number(inventoryQty(p.id)).toLocaleString()+'</td><td><input class="field bpo-qty" aria-label="'+esc([model(p),p.color,p.size].join(' ')+' 数量')+'" type="number" min="0" step="1" value="'+esc(v.qty)+'" placeholder="0"></td><td><input class="field bpo-price" type="number" min="0" step="0.01" value="'+esc(v.price)+'"></td><td class="bpo-amount">'+moneyFmt(Number(v.qty||0)*Number(v.price||0))+'</td></tr>'}).join(''):'<tr><td colspan="8" class="muted">没有符合筛选的商品</td></tr>';summary()
 }
 function summary(){
   const sel=selected(),qty=sel.reduce((a,x)=>a+x.quantity,0),amount=sel.reduce((a,x)=>a+x.quantity*(x.unit_price||0),0);
   el('bpoSummary').innerHTML='<b>已录入 '+sel.length+' 个SKU · '+qty.toLocaleString()+' 双</b><span>货款 ¥'+moneyFmt(amount)+' · 含运费 ¥'+moneyFmt(amount+Number(form.elements.shipping_fee.value||0))+'</span>';
   const totals=new Map();for(const x of sel){const m=model(byId.get(x.product_id));totals.set(m,(totals.get(m)||0)+x.quantity)}
   const mats=(cache.materials||[]).filter(m=>totals.has(String(m.applicable_model||''))).map(m=>{const ratio=Number(m.finished_units_per_material||2);const n=ratio>0?Math.ceil(totals.get(String(m.applicable_model))/ratio):0,stock=Number(m.current_stock||0);return '<div class="bpo-material">'+esc(m.name||m.material_code)+'：需 '+n+' '+esc(m.unit||'个')+' · 库存 '+stock+' · <b class="'+(n>stock?'red':'')+'">'+(n>stock?'缺 '+(n-stock):'充足')+'</b></div>'});
   el('bpoMaterials').innerHTML=mats.join('')||'暂无关联包材需求'
 }
 el('bpoRows').addEventListener('input',ev=>{const tr=ev.target.closest('tr[data-pid]');if(!tr)return;const id=tr.dataset.pid,v={qty:tr.querySelector('.bpo-qty').value,price:tr.querySelector('.bpo-price').value};data.set(id,v);tr.querySelector('.bpo-amount').textContent=moneyFmt(Number(v.qty||0)*Number(v.price||0));summary()});
 for(const id of ['bpoModel','bpoSearch','bpoSelected'])el(id).addEventListener(id==='bpoSearch'?'input':'change',renderRows);
 form.elements.shipping_fee.addEventListener('input',summary);
 el('bpoTemplate').onclick=()=>csvDownload('成品采购批量模板.csv',[['型号','颜色','尺码','子ASIN','SKU','国内可用库存（双）','数量（双）','未税单价'],...visible().map(p=>[model(p),p.color,p.size,p.child_asin,p.sku,inventoryQty(p.id),rec(p).qty,rec(p).price])]);
 function importRaw(raw){
   const rows=parseCSV(raw);if(rows.length<2)throw Error('需要表头和商品明细');
   const head=rows.shift().map(v=>v.trim().toLowerCase().replace(/\s/g,''));
   const sku=head.indexOf('sku'),qty=head.findIndex(x=>['数量（双）','数量(双)','采购数量（双）','数量','quantity','采购双数'].includes(x)),price=head.findIndex(x=>['未税单价','不含税价','unit_price'].includes(x));
   if(sku<0||qty<0)throw Error('缺少 SKU 或数量（双）列');
   const index=new Map(products.map(p=>[String(p.sku||'').trim().toLowerCase(),p])),next=new Map(),seen=new Set();
   for(let i=0;i<rows.length;i++){const r=rows[i],q=String(r[qty]??'').trim();if(!q||q==='0')continue;const p=index.get(String(r[sku]??'').trim().toLowerCase());
    if(!p||seen.has(p.id))throw Error('第'+(i+2)+'行SKU不存在或重复');
    const n=Number(q),v=price>=0&&String(r[price]??'').trim()!==''?Number(r[price]):Number(p.untaxed_price);
    if(!Number.isSafeInteger(n)||n<1||n>1000000||!Number.isFinite(v)||v<0)throw Error('第'+(i+2)+'行数量或价格错误');
    seen.add(p.id);next.set(String(p.id),{qty:String(n),price:String(v)})
   }
   if(!next.size)throw Error('没有填写有效采购数量');for(const [k,v] of next)data.set(k,v);
   el('bpoModel').value='';el('bpoSearch').value='';el('bpoSelected').checked=true;renderRows();toastMsg('已填入 '+next.size+' 行采购明细')
 }
 el('bpoImport').onclick=()=>{try{importRaw(el('bpoPaste').value)}catch(e){toastMsg(e.message)}};
 el('bpoFile').onchange=async e=>{try{if(e.target.files[0])importRaw(await e.target.files[0].text())}catch(err){toastMsg(err.message)}finally{e.target.value=''}};
 form.onsubmit=async e=>{e.preventDefault();const button=el('bpoSave');if(button.disabled)return;
  try{if(restockScope()!==scope)throw Error('店铺已切换，请重新新建');
    const items=selected();if(!items.length||items.length>120)throw Error('请填写1至120个SKU的采购数量');
    for(const x of items)if(!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>1000000||x.unit_price===null||!Number.isFinite(x.unit_price)||x.unit_price<0)throw Error('请核对所有行的数量及未税单价');
    const d={...Object.fromEntries(new FormData(form).entries()),items,request_id:requestId,production_request_id:productionId,source:initial.length?'restock':'manual'};
    if(!d.supplier_id)throw Error('请选择供应商');
    if(!confirm('确认生成1张采购单，包含 '+items.length+' 个SKU、'+items.reduce((n,x)=>n+x.quantity,0)+' 双？将创建生产任务但不会立即增加库存。'))return;
    button.disabled=true;button.textContent='正在保存…';
    const result=await api('/purchase-orders',{method:'POST',body:JSON.stringify(d)});
    if(restockScope()===scope){closeModal();render();toastMsg('采购单 '+result.order_no+' 已保存 · '+items.length+' 个SKU')}
  }catch(err){toastMsg('保存失败：'+err.message);button.disabled=false;button.textContent='保存整张采购单'}
 };
 renderRows();
};
const css=document.createElement('style');css.textContent='.modal:has(.batch-po){width:min(1180px,96vw);max-width:1180px}.batch-po-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px}.batch-po-bar .field{width:auto;max-width:220px}.batch-po-check{display:flex!important;align-items:center;gap:4px}.batch-po-scroll{max-height:48vh;overflow:auto;border:1px solid #e2e8f0;border-radius:8px;margin:10px 0}.batch-po-scroll table{width:100%;border-collapse:collapse;white-space:nowrap;min-width:760px}.batch-po-scroll th{position:sticky;top:0;background:#f1f5f9;z-index:1}.batch-po-scroll th,.batch-po-scroll td{padding:8px;border-bottom:1px solid #e5e7eb;text-align:left}.batch-po-scroll input{width:88px;padding:7px}.batch-po-summary{position:sticky;bottom:-16px;z-index:2;background:white;border-top:1px solid #e2e8f0;padding:12px 0;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.batch-po-summary #bpoSummary{display:grid;gap:3px}.bpo-material{padding:6px 0;border-bottom:1px solid #eee}.batch-po details{margin-top:8px}.batch-po details textarea{width:100%;margin-top:8px}';document.head.appendChild(css);
})();
