/* Production specifications: independent, authenticated, store-scoped cloud records. */
(function(){
'use strict';
const table='supply_v2_production_specs';
const db=()=>window.__supplyDB;
const primary='1abf992f-8b73-4faa-9465-ff0b3569148f';
const $=id=>document.getElementById(id);
const clean=v=>String(v??'').trim();
const E=v=>esc(v??'');
const state=new Map();
const scope=()=>{const owner=window.__supplyAuthUserId;const shop=window.__supplyCurrentStore?.()||'__legacy__';const store=shop==='__legacy__'?primary:shop;return owner&&store?{owner,store,key:owner+':'+store}:null};
const same=s=>!!s&&scope()?.key===s.key;
function get(s){if(!state.has(s.key))state.set(s.key,{rows:null,loading:null,error:'',time:0,q:'',status:'all',archived:false});return state.get(s.key)}
async function auth(s){const res=await db()?.auth.getSession();if(!same(s)||res?.error||res?.data?.session?.user?.id!==s.owner)throw Error('账号或店铺已切换，请重新打开记录。');}
const check=r=>{if(r.error)throw Error(r.error.message);return r.data};
function view(){
 return '<div class="title" style="align-items:center;flex-wrap:wrap"><div><h1>生产规格</h1><p>按型号、颜色、尺码、批次记录样品与大货色号及尺寸 · 不影响库存</p></div><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn" id="specSync" onclick="supplySpecs.refresh()">同步记录</button><button class="btn primary" id="specAdd" onclick="supplySpecs.edit()">＋ 新建规格</button></div></div><div id="specBody"><div class="panel"><div class="empty">正在读取生产规格…</div></div></div>';
}
function mount(){const s=scope();if(!s){if($('specBody'))$('specBody').innerHTML='<div class="panel"><div class="empty">请先登录并选择店铺。</div></div>';return;}
 const st=get(s);draw(s);if(st.rows===null&&!st.loading&&!st.error)void refresh();
}
async function refresh(){
 const s=scope();if(!s||!db()){toastMsg('请先登录并选择店铺');return;}
 const st=get(s);if(st.loading)return st.loading;
 st.error='';
 st.loading=(async()=>{try{
   await auth(s);const rows=[];
   for(let i=0;;i+=500){
     const arr=check(await db().from(table).select('*').eq('owner_id',s.owner).eq('store_id',s.store).order('updated_at',{ascending:false}).order('id').range(i,i+499))||[];
     rows.push(...arr);if(arr.length<500)break;
   }
   if(!same(s))return;st.rows=rows;st.time=Date.now();
 }catch(err){st.error=err.message||String(err);if(same(s))toastMsg('生产规格同步失败：'+st.error);}
 finally{st.loading=null;if(same(s))draw(s);}})();
 draw(s);return st.loading;
}
function mark(row){
 const dims=Array.isArray(row.dimensions)?row.dimensions:[];
 let pass=0,fail=0,waiting=0;
 for(const d of dims){const target=num(d.target),actual=num(d.actual),tol=num(d.tolerance);
  if(target===null){if(actual!==null||num(d.sample)!==null||tol!==null)waiting++;continue;}
  if(actual===null||tol===null){waiting++;continue;}
  if(Math.abs(actual-target)>tol+1e-8)fail++;else pass++;
 }
 return {pass,fail,waiting};
}
function num(x){if(x===null||x===undefined||clean(x)==='')return null;const n=Number(x);return Number.isFinite(n)?n:null;}
function resultHtml(r){
 const t=mark(r);
 if(t.fail)return '<span class="status bad">'+t.fail+' 项超差</span>';
 if(t.waiting)return '<span class="status warn">待核对</span>';
 return t.pass?'<span class="status ok">'+t.pass+' 项在公差内</span>':'<span class="muted">未录入</span>';
}
function selected(st){const q=clean(st.q).toLowerCase();return (st.rows||[]).filter(r=>(st.archived||!r.archived_at)&&(st.status==='all'||r.status===st.status)&&(!q||[r.model,r.color,r.size,r.sku,r.supplier_name,r.batch_no,r.sample_no,r.sample_color_code,r.bulk_color_code].join(' ').toLowerCase().includes(q)));}
function draw(s){
 if(!same(s)||route!=='productionSpecs'||!$('specBody'))return;
 const st=get(s),all=st.rows||[],active=all.filter(r=>!r.archived_at);
 $('specSync').disabled=!!st.loading;$('specSync').textContent=st.loading?'同步中…':'同步记录';
 $('specAdd').disabled=st.rows===null||!!st.loading||!!st.error;
 const search=$('specSearch');const caret=search&&document.activeElement===search?search.selectionStart:null;
 $('specBody').innerHTML=
 (st.error?'<div class="panel" style="padding:14px;color:#b91c1c">同步失败：'+E(st.error)+'。已有记录仅供查看，请点击“同步记录”重试。</div>':'')+
 '<div class="cards"><div class="card"><span>有效规格</span><b>'+active.length+'</b></div><div class="card"><span>已确认标准</span><b>'+active.filter(r=>r.status==='已确认').length+'</b></div><div class="card"><span>大货尺寸超差</span><b style="color:#b91c1c">'+active.filter(r=>mark(r).fail).length+'</b></div></div>'+
 '<div class="toolbar" style="flex-wrap:wrap;align-items:center"><input id="specSearch" aria-label="搜索规格" class="field" style="min-width:180px" placeholder="搜索型号、色号、批次、尺码、供应商…" value="'+E(st.q)+'"><select id="specStatus" class="field" style="flex:0 1 auto"><option value="all">全部状态</option><option>草稿</option><option>已确认</option></select><label class="small muted"><input id="specArchived" type="checkbox" '+(st.archived?'checked':'')+'> 显示归档</label><span class="small muted">'+(st.time?'云端读取 '+E(new Date(st.time).toLocaleString('zh-CN')):'尚未读取')+'</span></div>'+
 '<div id="specList"></div>';
 $('specStatus').value=st.status;
 $('specSearch').oninput=e=>{st.q=e.target.value;drawRows(s)};
 $('specStatus').onchange=e=>{st.status=e.target.value;drawRows(s)};
 $('specArchived').onchange=e=>{st.archived=e.target.checked;drawRows(s)};
 if(caret!==null){$('specSearch').focus();$('specSearch').setSelectionRange(caret,caret);}
 drawRows(s);
}
function drawRows(s){
 if(!same(s)||!$('specList'))return;const st=get(s),rows=selected(st);
 if(st.rows===null){$('specList').innerHTML='<div class="panel"><div class="empty">'+(st.loading?'正在读取云端记录…':'未能读取记录，请同步后重试。')+'</div></div>';return;}
 if(!rows.length){$('specList').innerHTML='<div class="panel"><div class="empty">'+(st.rows.length?'没有符合条件的规格记录。':'暂无生产规格。点击“新建规格”，开始保存样品与大货标准。')+'</div></div>';return;}
 $('specList').innerHTML='<div class="panel table"><table style="min-width:1000px"><thead><tr><th>型号 / 颜色 / 尺码</th><th>供应商 / 批次</th><th>样品色号</th><th>大货色号</th><th>尺寸核对</th><th>标准状态</th><th>操作</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b style="font-size:14px">'+E(r.model)+' · '+E(r.color)+' · '+E(r.size)+'</b><div class="small muted">'+E(r.sku||'未关联 SKU')+'</div></td><td>'+E(r.supplier_name||'—')+'<div class="small muted">'+E(r.batch_no||'未填批次')+' · '+E(r.record_date||'')+'</div></td><td>'+E(r.sample_color_code||'—')+'<div class="small muted">'+E(r.sample_no||'')+'</div></td><td>'+E(r.bulk_color_code||'—')+'</td><td>'+resultHtml(r)+'</td><td><span class="status '+(r.status==='已确认'?'ok':'warn')+'">'+E(r.status)+'</span>'+(r.archived_at?' <span class="muted">归档</span>':'')+'</td><td style="white-space:nowrap"><button class="link" data-id="'+E(r.id)+'" onclick="supplySpecs.edit(this.dataset.id)">查看 / 编辑</button><button class="link" data-id="'+E(r.id)+'" onclick="supplySpecs.edit(this.dataset.id,true)" '+(st.error?'disabled':'')+'>复制</button><button class="link '+(r.archived_at?'':'red')+'" data-id="'+E(r.id)+'" onclick="supplySpecs.archive(this)" '+(st.error?'disabled':'')+'>'+ (r.archived_at?'恢复':'归档')+'</button></td></tr>').join('')+'</tbody></table></div>';
}
const templates={
 tube:[['top_opening_cm','上罗口平铺宽'],['bottom_opening_cm','下罗口平铺宽'],['total_length_cm','总长'],['cuff_width_cm','上罗口边高'],['lower_cuff_width_cm','下罗口边高']],
 sock:[['top_opening_cm','上罗口平铺宽'],['bottom_opening_cm','脚踝平铺宽'],['total_length_cm','筒长'],['foot_length_cm','袜底长'],['cuff_width_cm','上罗口边高']],
 other:[['','自定义测量部位']]
};
const blank=(key,label)=>({key,label,sample:null,target:null,actual:null,tolerance:null});
const defaults=type=>(templates[type]||templates.tube).map(([key,label])=>blank(key,label));
const ftext=(title,name,val,extra='')=>'<label>'+title+'<input class="field" name="'+name+'" value="'+E(val)+'" '+extra+'></label>';
const options=(items,selected,format)=>items.map(x=>'<option value="'+E(x.id)+'" '+(x.id===selected?'selected':'')+'>'+E(format(x))+'</option>').join('');
function linkedOption(items,id,label){return id&&!items.some(x=>x.id===id)?'<option value="'+E(id)+'" selected>'+E(label||'历史关联记录')+'</option>':'';}
function edit(id,copy=false){
 const s=scope();if(!s)return;const st=get(s);
 if(st.rows===null||st.loading){toastMsg('请先同步生产规格');return;}
 const original=id?st.rows.find(x=>x.id===id):null;if(id&&!original)return;
 const r=original?{...original}:{};const readonly=!!st.error;
 if(copy){if(readonly)return;r.id=undefined;r.archived_at=null;r.batch_no='';r.bulk_color_code='';r.status='草稿';r.record_date=sampleToday();r.dimensions=(r.dimensions||[]).map(x=>({...x,actual:null}));}
 const isNew=!id||copy,draftId=isNew?crypto.randomUUID():id;
 const products=cache.products.filter(p=>!Number(p.archived)).slice().sort((a,b)=>String(a.internal_code).localeCompare(String(b.internal_code),'zh-CN',{numeric:true}));
 const suppliers=cache.suppliers||[],samples=(cache.samples||[]).filter(x=>!x.archived_at);
 let type=r.measure_type||'tube';
 openModal(copy?'复制生产规格':isNew?'新建生产规格':'查看 / 编辑生产规格',
 '<form id="specForm" class="form" style="gap:12px"><div class="full" style="background:#f8fafc;border:1px solid #e2e8f0;padding:12px;border-radius:9px;font-size:12px;color:#475569">一条记录对应一个型号、颜色、尺码及生产批次。可关联已有商品或手动填写尚未上架的样品。</div>'+
 '<label class="full">关联商品 / SKU（可选）<select class="field" name="product_id"><option value="">手动填写 / 未上架</option>'+linkedOption(products,r.product_id,r.sku||'已归档商品')+options(products,r.product_id,p=>model(p)+' · '+p.color+' · '+p.size+' | '+p.sku)+'</select></label>'+
 ftext('型号','model',r.model,'required maxlength="100" placeholder="如 3036"')+
 ftext('颜色','color',r.color,'required maxlength="100" placeholder="如 Natural Beige"')+
 ftext('尺码','size',r.size,'required maxlength="100" placeholder="如 M"')+
 ftext('生产批次 / 纱线批号','batch_no',r.batch_no,'maxlength="200" placeholder="可选"')+
 '<label>供应商 / 工厂（可选）<select class="field" name="supplier_id"><option value="">未选择</option>'+linkedOption(suppliers,r.supplier_id,r.supplier_name)+options(suppliers,r.supplier_id,x=>x.company_name)+'</select></label>'+
 ftext('登记日期','record_date',r.record_date||sampleToday(),'type="date" required')+
 '<label class="full">关联样品（可选）<div style="display:flex;gap:8px;align-items:center;margin-top:5px"><select class="field" style="flex:1;margin:0" name="sample_id"><option value="">未关联样品</option>'+linkedOption(samples,r.sample_id,r.sample_no)+options(samples,r.sample_id,x=>[x.sample_no,x.model,x.color,x.size,x.name].filter(Boolean).join(' · '))+'</select><button type="button" class="btn" id="specUseSample">带入样品测量</button></div></label>'+
 '<div class="full" style="border-top:1px solid #e2e8f0;padding-top:12px;font-size:15px;font-weight:700">色号记录</div>'+
 ftext('样品色号','sample_color_code',r.sample_color_code,'maxlength="200" placeholder="工厂纱线号 / Pantone 等"')+
 ftext('大货确认色号','bulk_color_code',r.bulk_color_code,'maxlength="200" placeholder="实际生产使用的色号"')+
 '<div class="full" style="border-top:1px solid #e2e8f0;padding-top:12px"><div style="font-size:15px;font-weight:700;margin-bottom:8px">生产尺寸对照（cm）</div><label>测量类型<select class="field" name="measure_type"><option value="tube">两端开口（小腿套 / 护臂）</option><option value="sock">有脚袜（长筒袜 / 压力袜）</option><option value="other">其他 / 自定义尺寸</option></select></label>'+
 '<div class="small muted" style="line-height:1.6;margin:10px 0">自然平铺、不拉伸。宽度是平铺宽，不是周长；罗口边高为织边纵向高度。公差填写允许的 ± cm；空白不视为 0。</div>'+
 '<div style="overflow-x:auto;border:1px solid #e2e8f0;border-radius:8px"><table style="border-collapse:collapse;width:100%;min-width:650px"><thead style="background:#f8fafc;color:#475569;font-size:12px"><tr><th style="padding:10px;text-align:left">测量部位</th><th>样品实测</th><th>生产标准</th><th>大货实测</th><th>公差 ±</th><th>结果</th><th></th></tr></thead><tbody id="specDims"></tbody></table></div>'+
 '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" type="button" id="specAddDim">＋ 自定义尺寸</button><button class="btn" type="button" id="specCopySampleDims">样品实测 → 生产标准</button><button class="btn" type="button" id="specToggleDiagram">测量位置示意</button></div><div id="specDiagram" hidden style="max-width:400px;margin:10px auto"></div></div>'+
 '<label>标准确认状态<select class="field" name="status"><option>草稿</option><option>已确认</option></select></label>'+
 '<label class="full">工艺要求 / 备注<textarea class="field" name="notes" rows="3" maxlength="10000" placeholder="如纱线材质、颜色确认、洗后尺寸、质检要求">'+E(r.notes)+'</textarea></label>'+
 '<div class="full small muted" id="specError" role="alert" style="color:#b91c1c"></div><div class="actions full"><button type="button" class="btn" onclick="closeModal()">关闭</button><button type="submit" class="btn primary">保存规格</button></div></form>');
 const form=$('specForm');form.elements.measure_type.value=type;form.elements.status.value=r.status||'草稿';
 const body=$('specDims');
 function rows(){return [...body.querySelectorAll('tr')].map(tr=>({key:tr.dataset.key,label:clean(tr.querySelector('.spec-label').value),...Object.fromEntries(['sample','target','actual','tolerance'].map(k=>[k,num(tr.querySelector('[data-k="'+k+'"]').value)]))}));}
 function outcome(tr){const target=num(tr.querySelector('[data-k="target"]').value),actual=num(tr.querySelector('[data-k="actual"]').value),tol=num(tr.querySelector('[data-k="tolerance"]').value);
   const node=tr.querySelector('.spec-result');if(target===null||actual===null||tol===null){node.textContent='待核对';node.style.color='#64748b';return;}
   const diff=actual-target,pass=Math.abs(diff)<=tol+1e-8;
   node.textContent=(pass?'合格 ':'超差 ')+(diff>0?'+':'')+Number(diff.toFixed(2));node.style.color=pass?'#047857':'#b91c1c';
 }
 function diagram(){if($('specDiagram').hidden)return;const vals={};for(const d of rows())if(d.key)vals[d.key]=d.target; $('specDiagram').innerHTML=sampleMeasurementDiagram(type,vals);}
 function setRows(list){
  body.innerHTML=list.map(d=>'<tr data-key="'+E(d.key||'')+'" style="border-top:1px solid #edf1f5"><td style="padding:5px;width:24%;min-width:130px"><input class="field spec-label" aria-label="测量部位" required maxlength="100" value="'+E(d.label)+'" '+(d.key?'readonly':'')+'></td>'+['sample','target','actual','tolerance'].map(k=>'<td style="padding:5px;width:14%;min-width:75px"><input class="field" type="number" min="'+(k==='tolerance'?'0':'0.01')+'" max="500" step="0.01" data-k="'+k+'" aria-label="'+({sample:'样品实测',target:'生产标准',actual:'大货实测',tolerance:'允许误差'}[k])+'" value="'+E(d[k]??'')+'" placeholder="—"></td>').join('')+'<td class="spec-result" style="padding:5px;font-size:12px;min-width:80px"></td><td style="padding:4px">'+(d.key?'':'<button type="button" class="link red spec-remove" aria-label="移除测量部位">移除</button>')+'</td></tr>').join('');
  body.querySelectorAll('tr').forEach(outcome);diagram();
 }
 setRows(Array.isArray(r.dimensions)&&r.dimensions.length?r.dimensions:defaults(type));
 body.addEventListener('input',e=>{if(e.target.closest('tr'))outcome(e.target.closest('tr'));diagram()});
 body.addEventListener('click',e=>{if(e.target.closest('.spec-remove')){if(body.rows.length<=1)return toastMsg('至少保留一个测量部位');e.target.closest('tr').remove();diagram()}});
 $('specAddDim').onclick=()=>{const list=rows();if(list.length>=24)return toastMsg('最多24个测量部位');setRows([...list,blank('','')]);body.lastElementChild.querySelector('input').focus()};
 $('specToggleDiagram').onclick=()=>{$('specDiagram').hidden=!$('specDiagram').hidden;diagram()};
 form.elements.measure_type.onchange=()=>{const next=form.elements.measure_type.value;if(next===type)return;if(rows().some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null))&&!confirm('切换测量类型会清空当前尺寸表，确认切换？')){form.elements.measure_type.value=type;return;}type=next;setRows(defaults(type));};
 form.elements.product_id.onchange=()=>{const p=products.find(x=>x.id===form.elements.product_id.value);if(p){form.elements.model.value=model(p)||p.internal_code;form.elements.color.value=p.color;form.elements.size.value=p.size;}};
 $('specUseSample').onclick=()=>{
  const samp=samples.find(x=>x.id===form.elements.sample_id.value);
  if(!samp)return toastMsg('请先选择可用的样品');
  if(['model','color','size'].some(k=>clean(form.elements[k].value)&&clean(samp[k])&&clean(form.elements[k].value)!==clean(samp[k]))&&!confirm('所选样品与当前型号、颜色或尺码不一致，仍然导入实测值？'))return;
  const next=sampleMeasurementType(samp);let list=rows();
  if(next!==type){if(list.some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null))&&!confirm('样品测量类型不同，导入会重建尺寸表，确认继续？'))return;type=next;form.elements.measure_type.value=type;list=defaults(type);}
  if(list.some(d=>d.sample!==null)&&!confirm('导入将覆盖已有样品实测列，保留生产标准及大货实测，确认继续？'))return;
  for(const k of ['model','color','size'])if(!clean(form.elements[k].value))form.elements[k].value=samp[k]||'';
  if(!form.elements.supplier_id.value&&suppliers.some(x=>x.id===samp.supplier_id))form.elements.supplier_id.value=samp.supplier_id;
  setRows(list.map(d=>d.key?{...d,sample:num(samp[d.key])}:d));toastMsg('已带入样品实测值');
 };
 $('specCopySampleDims').onclick=()=>{const list=rows();if(!list.some(d=>d.sample!==null))return toastMsg('请先填写样品实测');if(list.some(d=>d.target!==null)&&!confirm('有实测值的项目将覆盖生产标准，确认继续？'))return;setRows(list.map(d=>({...d,target:d.sample===null?d.target:d.sample})));};
 if(readonly){form.querySelectorAll('input,select,textarea,button:not([onclick="closeModal()"])').forEach(x=>x.disabled=true);$('specError').textContent='同步失败后的记录仅供查看。';}
 form.onsubmit=async ev=>{
  ev.preventDefault();const submit=form.querySelector('button[type=submit]');if(submit.disabled||readonly)return;
  const data=Object.fromEntries(new FormData(form));const dims=rows();const err=$('specError');err.textContent='';
  for(const k of ['model','color','size'])if(!clean(data[k])){err.textContent='型号、颜色和尺码必填。';return;}
  if(dims.some(d=>!d.label)||new Set(dims.map(d=>d.label)).size!==dims.length){err.textContent='测量部位必须填写且不可重复。';return;}
  if(dims.some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null&&(d[k]>(500)||d[k]<(k==='tolerance'?0:0.01))))){err.textContent='尺寸范围须为 0.01–500 cm，公差允许 0。';return;}
  if(data.status==='已确认'&&!dims.some(d=>d.target!==null)&&!clean(data.bulk_color_code)){err.textContent='确认前至少填写生产标准尺寸或大货色号。';return;}
  const product=products.find(x=>x.id===data.product_id),sample=samples.find(x=>x.id===data.sample_id),supplier=suppliers.find(x=>x.id===data.supplier_id);
  if(product&&[model(product)||product.internal_code,product.color,product.size].some((value,i)=>clean(value)!==clean(data[['model','color','size'][i]]))){err.textContent='型号、颜色或尺码与关联商品不一致。请选择正确商品，或取消关联后手动登记。';return;}
  const payload={...data,id:draftId,owner_id:s.owner,store_id:s.store,product_id:data.product_id||null,sku:product?.sku||(data.product_id===r.product_id?r.sku:'')||'',sample_id:data.sample_id||null,sample_no:sample?.sample_no||(data.sample_id===r.sample_id?r.sample_no:'')||'',supplier_id:data.supplier_id||null,supplier_name:supplier?.company_name||(data.supplier_id===r.supplier_id?r.supplier_name:'')||'',dimensions:dims,updated_at:new Date().toISOString()};
  for(const k of ['model','color','size','batch_no','sample_color_code','bulk_color_code','notes'])payload[k]=clean(payload[k]);
  submit.disabled=true;submit.textContent='保存中…';
  try{
    await auth(s);let saved;
    if(isNew){
      const res=await db().from(table).insert(payload).select('*').single();
      if(res.error?.code==='23505'){
        saved=check(await db().from(table).select('*').eq('id',draftId).eq('owner_id',s.owner).eq('store_id',s.store).single());
        const fields=Object.keys(payload).filter(k=>!['updated_at','dimensions'].includes(k));
        const ordered=list=>JSON.stringify((list||[]).map(d=>[d.key,d.label,d.sample,d.target,d.actual,d.tolerance]));
        if(fields.some(k=>String(saved[k]??'')!==String(payload[k]??''))||ordered(saved.dimensions)!==ordered(payload.dimensions))throw Error('上次请求已保存记录，但内容与当前表单不同。请关闭窗口并同步后重新编辑。');
      }
      else saved=check(res);
    }else{
      const {id:ignored,owner_id:ignoredOwner,store_id:ignoredStore,...updates}=payload;
      saved=check(await db().from(table).update(updates).eq('id',id).eq('owner_id',s.owner).eq('store_id',s.store).eq('updated_at',original.updated_at).select('*').maybeSingle());
      if(!saved)throw Error('此记录已在其他设备修改。请关闭窗口、同步后重试。');
    }
    st.rows=[saved,...(st.rows||[]).filter(x=>x.id!==saved.id)];st.time=Date.now();
    if(same(s)){if(form.isConnected)closeModal();draw(s);toastMsg('生产规格已保存至云端');}
  }catch(e){if(form.isConnected){err.textContent='保存失败：'+e.message;toastMsg(err.textContent);submit.disabled=false;submit.textContent='重新保存';}}
 };
}
async function archive(btn){
 const s=scope();if(!s)return;const st=get(s),r=st.rows?.find(x=>x.id===btn.dataset.id);
 if(!r||st.error||btn.disabled)return;
 if(!confirm((r.archived_at?'恢复':'归档')+' '+r.model+' / '+r.color+' / '+r.size+'？不会永久删除记录。'))return;
 btn.disabled=true;
 try{await auth(s);const saved=check(await db().from(table).update({archived_at:r.archived_at?null:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('owner_id',s.owner).eq('store_id',s.store).eq('id',r.id).eq('updated_at',r.updated_at).select('*').maybeSingle());if(!saved)throw Error('记录已变更，请同步后重试');st.rows=st.rows.map(x=>x.id===saved.id?saved:x);st.time=Date.now();if(same(s)){draw(s);toastMsg(r.archived_at?'已恢复':'已归档');}}
 catch(e){toastMsg('操作失败：'+e.message);btn.disabled=false;}
}
window.supplySpecs={view,mount,refresh,edit,archive};
})();