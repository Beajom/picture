/* Production specifications and reusable Pantone reference cards. */
(function(){
'use strict';
const table='supply_v2_production_specs',cardTable='supply_v2_pantone_cards',bucket='supply-pantone-cards';
const db=()=>window.__supplyDB;
const primary='1abf992f-8b73-4faa-9465-ff0b3569148f';
const $=id=>document.getElementById(id);
const clean=v=>String(v??'').trim();
const E=v=>esc(v??'');
const state=new Map(),signed=new Map();
const names={all:'全部档案',sample:'打样档案',bulk:'大货档案',comparison:'样品 / 大货对照',cards:'潘通色卡'};
const scope=()=>{const owner=window.__supplyAuthUserId;const shop=window.__supplyCurrentStore?.()||'__legacy__';const store=shop==='__legacy__'?primary:shop;return owner&&store?{owner,store,key:owner+':'+store}:null};
const same=s=>!!s&&scope()?.key===s.key;
function get(s){if(!state.has(s.key))state.set(s.key,{rows:null,cards:[],loading:null,error:'',time:0,q:'',cardQ:'',status:'all',model:'',color:'',size:'',quality:'all',sort:'recent',archived:false,tab:'all'});return state.get(s.key)}
async function auth(s){const res=await db()?.auth.getSession();if(!same(s)||res?.error||res?.data?.session?.user?.id!==s.owner)throw Error('账号或店铺已切换，请重新打开记录。');}
const check=r=>{if(r.error)throw Error(r.error.message);return r.data};
function num(x){if(x===null||x===undefined||clean(x)==='')return null;const n=Number(x);return Number.isFinite(n)?n:null;}
const isHex=x=>/^#[0-9a-f]{6}$/i.test(clean(x));
function kind(r){
 if(['sample','bulk','comparison'].includes(r.record_kind))return r.record_kind;
 const d=r.dimensions||[],sample=!!(r.sample_id||r.sample_color_code||r.sample_pantone_code||d.some(x=>num(x.sample)!==null)),bulk=!!(r.bulk_color_code||r.bulk_pantone_code||d.some(x=>num(x.actual)!==null));
 return sample&&!bulk?'sample':bulk&&!sample?'bulk':'comparison';
}
function style(){
 if($('specStyleV2'))return;
 const node=document.createElement('style');node.id='specStyleV2';node.textContent=
 '.spec-shell{color:#172b43}.spec-tabs{display:flex;gap:6px;overflow:auto;border-bottom:1px solid #dce4ef;padding:0 0 5px;margin:8px 0 16px}.spec-tab{border:0;background:transparent;color:#63748c;padding:10px 14px;white-space:nowrap;cursor:pointer;border-radius:7px;font-weight:600}.spec-tab.on{background:#e7efff;color:#235acf}.spec-tab small{margin-left:5px;font-weight:400}.spec-tools{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px}.spec-tools .field{min-height:38px}.spec-search{flex:1;min-width:180px}.spec-table table{min-width:780px}.spec-table th{font-size:13px!important}.spec-table td{font-size:13px!important;vertical-align:middle}.spec-sub{color:#64748b;font-size:12px;margin-top:5px;overflow-wrap:anywhere}.spec-kind{display:inline-flex;align-items:center;border-radius:6px;padding:4px 8px;background:#f1f5f9;color:#52637a;font-size:12px}.spec-kind.sample{background:#eef2ff;color:#5146a5}.spec-kind.bulk{background:#e5f4ef;color:#207657}.spec-kind.comparison{background:#e6efff;color:#2857b8}.spec-swatch{display:inline-flex;align-items:center;gap:7px;font-size:12px;vertical-align:middle}.spec-swatch-dot{flex-shrink:0;width:24px;height:24px;border:1px solid #cbd5e1;border-radius:5px;background:#f1f5f9}.spec-color-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}.spec-palette-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;display:flex;flex-direction:column}.spec-palette-image{height:140px;background:#f1f5f9;position:relative;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;overflow:hidden}.spec-palette-image img{width:100%;height:100%;object-fit:contain;background:#f8fafc}.spec-palette-info{padding:14px;flex:1}.spec-palette-info h3{font-size:16px;margin:0 0 5px}.spec-palette-info .actions{justify-content:flex-start;margin-top:12px}.modal:has(#specForm),.modal:has(#pantoneForm){width:min(1100px,96vw)}#specForm,#pantoneForm{display:block}.spec-mode-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:16px}.spec-mode{border:1px solid #dce4ef;border-radius:10px;display:block;padding:13px;background:#fff;cursor:pointer;font-size:13px!important}.spec-mode input{width:auto!important;margin:0 6px 0 0!important;accent-color:#235acf}.spec-mode strong{color:#243953;font-size:15px}.spec-mode span{display:block;margin:6px 0 0 20px;color:#64748b;font-size:12px;line-height:1.5}.spec-mode.on{border-color:#7ba4f6;background:#f2f7ff;box-shadow:0 0 0 1px #d9e7ff}.spec-section{border:1px solid #dce4ef;border-radius:12px;padding:16px;margin-bottom:14px;background:#fff}.spec-section h3{font-size:16px;margin:0 0 13px;color:#1e3553}.spec-section-title{font-size:16px;font-weight:700;margin-bottom:12px;color:#1e3553}.spec-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.spec-fields label,.spec-color-fields label{font-size:13px!important;display:block;color:#475569}.spec-fields label.wide{grid-column:span 2}.spec-color-fields{display:grid;gap:12px}.spec-side-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.spec-side-grid.single{grid-template-columns:1fr}.spec-side-grid.single .spec-color-fields{grid-template-columns:repeat(2,minmax(0,1fr))}.spec-side-grid.single [data-side="sample"] .spec-color-fields label:first-child,.spec-side-grid.single .spec-inline-picture{grid-column:1/-1}.spec-side{border:1px solid #e2e8f0;border-radius:10px;padding:14px;background:#fafcff;min-width:0}.spec-side h4{font-size:15px;margin:0 0 12px;color:#203a58}.spec-side[hidden]{display:none!important}.spec-pantone-row{display:flex;align-items:center;gap:8px}.spec-pantone-row .field{flex:1}.spec-hex-picker{width:42px!important;height:40px;padding:4px;margin:5px 0 0!important;cursor:pointer;border:1px solid #dce4ef;border-radius:6px;background:#fff}.spec-inline-picture{display:flex;align-items:center;gap:8px;margin-top:6px}.spec-inline-picture img{width:68px;height:68px;object-fit:contain;border:1px solid #dbe3ed;border-radius:7px}.spec-measure-wrap{overflow:auto;border:1px solid #dce4ef;border-radius:9px}.spec-dims{width:100%;border-collapse:collapse;min-width:560px}.spec-dims th{background:#f8fafc;font-size:12px;color:#475569;padding:10px 6px}.spec-dims td{padding:5px;border-top:1px solid #edf1f5;min-width:85px}.spec-dims td:first-child{min-width:132px;width:24%}.spec-dims .field{margin:0!important;padding:8px 7px}.spec-dims [hidden]{display:none!important}.spec-mode-note{padding:10px 12px;background:#f7f9fc;border:1px solid #e5ebf3;border-radius:8px;color:#52637a;line-height:1.6;font-size:12px;margin:0 0 14px}.spec-form-actions{position:sticky;bottom:0;background:#fff;padding:12px 0;margin-top:5px;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;z-index:2}.spec-photo-drop{border:1px dashed #9db2d2;border-radius:10px;background:#f8fafc;padding:18px;text-align:center;cursor:pointer}.spec-photo-drop img{width:100%;max-height:230px;object-fit:contain;margin-bottom:8px}.spec-photo-drop.drag{background:#e8f0ff;border-color:#235acf}@media(max-width:800px){.spec-mode-grid{grid-template-columns:1fr}.spec-mode{padding:10px}.spec-fields{grid-template-columns:1fr 1fr}.spec-fields label.wide{grid-column:span 2}.spec-side-grid{grid-template-columns:1fr}.spec-section{padding:12px}.spec-form-actions{bottom:0}.spec-side-grid.single .spec-color-fields{grid-template-columns:1fr}.spec-dims{min-width:530px}}@media(max-width:480px){.spec-fields{grid-template-columns:1fr}.spec-fields label.wide{grid-column:auto}.spec-color-grid{grid-template-columns:1fr 1fr;gap:8px}.spec-palette-image{height:105px}.spec-palette-info{padding:9px}.spec-tab{padding:9px 11px}}';
 node.textContent+=`
.spec-tools{background:#fff;border:1px solid #dce4ef;border-radius:10px;padding:13px;margin-bottom:14px}.spec-tools .field{width:auto;min-width:0}.spec-tools .spec-search{flex:1 1 320px}.spec-filter-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;width:100%}.spec-filter-bar .field{flex:1 1 120px;max-width:220px}.spec-list-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 8px;color:#64748b;font-size:13px}.spec-table th{position:sticky;top:0;background:#f5f7fa;z-index:1}.spec-table td{padding:12px 10px}.spec-record-info{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0}.spec-record-info div{border:1px solid #e1e7ef;border-radius:8px;padding:10px;overflow-wrap:anywhere}.spec-record-info span{display:block;font-size:12px;color:#64748b;margin-bottom:6px}.spec-record-actions{display:flex;justify-content:flex-end;flex-wrap:wrap;gap:8px;margin-top:15px}.spec-record-dims{width:100%;border-collapse:collapse;font-size:13px}.spec-record-dims th,.spec-record-dims td{text-align:center;border:1px solid #e1e7ef;padding:9px 5px}.spec-record-dims th{background:#f5f7fa}.spec-record-dims th:first-child,.spec-record-dims td:first-child{text-align:left}.spec-record-notes{white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f7fa;border-radius:8px;padding:12px;line-height:1.7}.spec-record h3{font-size:16px;margin:18px 0 10px}.spec-record .spec-meta{color:#64748b;font-size:12px}.spec-actions-cell{white-space:nowrap}.spec-actions-cell .link{padding:5px 6px}.spec-record .good{color:#047857}.spec-record .bad{color:#b91c1c}@media(max-width:600px){.spec-tools{padding:10px}.spec-filter-bar .field{max-width:none;flex:1 1 42%}.spec-record-info{grid-template-columns:repeat(2,minmax(0,1fr))}.spec-record-dims{min-width:430px}.spec-list-meta{flex-wrap:wrap}}
`;
 document.head.appendChild(node);
}
function view(){
 style();
 return '<div class="title" style="align-items:center;flex-wrap:wrap"><div><h1>生产规格管理</h1><p>从打样到大货：保存色号、潘通色卡、生产尺寸和批次记录</p></div><div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn" id="specSync" onclick="supplySpecs.refresh()">同步记录</button><button class="btn primary" id="specAdd" onclick="supplySpecs.add()">＋ 新建档案</button></div></div><div class="spec-shell" id="specBody"><div class="panel"><div class="empty">正在读取生产规格…</div></div></div>';
}
function mount(){const s=scope();if(!s){if($('specBody'))$('specBody').innerHTML='<div class="panel"><div class="empty">请先登录并选择店铺。</div></div>';return;}
 const st=get(s);draw(s);if(st.rows===null&&!st.loading&&!st.error)void refresh();
}
async function readRows(s,t){
 const rows=[];for(let i=0;;i+=500){const arr=check(await db().from(t).select('*').eq('owner_id',s.owner).eq('store_id',s.store).order('updated_at',{ascending:false}).order('id').range(i,i+499))||[];rows.push(...arr);if(arr.length<500)break;}return rows;
}
async function refresh(){
 const s=scope();if(!s||!db()){toastMsg('请先登录并选择店铺');return;}const st=get(s);if(st.loading)return st.loading;st.error='';
 st.loading=(async()=>{try{await auth(s);const [rows,cards]=await Promise.all([readRows(s,table),readRows(s,cardTable)]);if(!same(s))return;st.rows=rows;st.cards=cards;st.time=Date.now();}
 catch(err){st.error=err.message||String(err);if(same(s))toastMsg('同步失败：'+st.error);}finally{st.loading=null;if(same(s))draw(s);}})();
 draw(s);return st.loading;
}
function mark(row){
 let pass=0,fail=0,waiting=0,sample=0,actual=0,target=0;
 for(const d of row.dimensions||[]){const t=num(d.target),a=num(d.actual),tol=num(d.tolerance);
 if(num(d.sample)!==null)sample++;if(a!==null)actual++;if(t!==null)target++;
 if(t===null&&a===null&&tol===null)continue;
 if(t===null||a===null||tol===null||tol<0){waiting++;continue;}
 if(Math.abs(a-t)>tol+1e-8)fail++;else pass++;
 }return {pass,fail,waiting,sample,actual,target};
}
function resultHtml(r){
 const t=mark(r);if(kind(r)==='sample')return t.sample||t.target?'<span class="muted">'+(t.sample?'样品 '+t.sample+' 项':'打样目标 '+t.target+' 项')+'</span>':'<span class="muted">未录入尺寸</span>';
 if(t.fail)return '<span class="status bad">'+t.fail+' 项超差</span>';
 if(t.actual&&!t.target)return '<span class="muted">大货实测 '+t.actual+' 项</span>';
 if(t.target&&!t.actual)return '<span class="muted">生产标准 '+t.target+' 项</span>';
 if(t.waiting)return '<span class="status warn">部分待核对</span>';
 return t.pass?'<span class="status ok">'+t.pass+' 项在公差内</span>':'<span class="muted">未录入尺寸</span>';
}
function quality(r){
 const m=mark(r);if(!m.sample&&!m.target&&!m.actual)return 'empty';
 if(kind(r)==='sample')return 'sample';
 if(m.fail)return 'fail';if(m.waiting||!m.pass)return 'waiting';return 'pass';
}
const qualityNames={empty:'未录入尺寸',sample:'已有打样尺寸',fail:'存在超差',waiting:'待核对',pass:'已测项目在公差内'};
function selected(st){const terms=clean(st.q).toLowerCase().split(/\s+/).filter(Boolean);
 const list=(st.rows||[]).filter(r=>(st.archived||!r.archived_at)&&(st.tab==='all'||kind(r)===st.tab)&&(st.status==='all'||r.status===st.status)&&(!st.model||clean(r.model)===st.model)&&(!st.color||clean(r.color)===st.color)&&(!st.size||clean(r.size)===st.size)&&(st.quality==='all'||quality(r)===st.quality)&&terms.every(q=>[r.model,r.color,r.size,r.sku,r.supplier_name,r.batch_no,r.sample_no,r.sample_color_code,r.bulk_color_code,r.sample_pantone_code,r.bulk_pantone_code].join(' ').toLowerCase().includes(q)));
 const recent=(a,b)=>String(b.updated_at||b.record_date||'').localeCompare(String(a.updated_at||a.record_date||''));
 const cmp=(a,b)=>clean(a).localeCompare(clean(b),'zh-CN',{numeric:true});
 const rank=x=>{const i=['XS','S','M','L','XL','2XL','3XL','4XL','5XL'].indexOf(clean(x).toUpperCase());return i<0?99:i};
 return list.sort(st.sort==='product'?(a,b)=>cmp(a.model,b.model)||cmp(a.color,b.color)||rank(a.size)-rank(b.size)||cmp(a.size,b.size)||recent(a,b):st.sort==='record'?(a,b)=>String(b.record_date||'').localeCompare(String(a.record_date||''))||recent(a,b):recent);
}
function filterOptions(rows,key,label,current){
 const vals=[...new Set(rows.map(x=>clean(x[key])).filter(Boolean))];if(current&&!vals.includes(current))vals.push(current);vals.sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true}));
 return '<select class="field" aria-label="'+label+'" data-filter="'+key+'"><option value="">全部'+label+'</option>'+vals.map(v=>'<option value="'+E(v)+'" '+(current===v?'selected':'')+'>'+E(v)+'</option>').join('')+'</select>';
}
function selectedCards(st){const q=clean(st.cardQ).toLowerCase();return st.cards.filter(x=>(st.archived||!x.archived_at)&&(!q||[x.code,x.color_name,x.hex,x.notes].join(' ').toLowerCase().includes(q)));}
function swatch(code,hex,extra=''){
 return isHex(hex)||clean(code)?'<span class="spec-swatch">'+(isHex(hex)?'<span class="spec-swatch-dot" style="background:'+E(hex)+'" title="用户设置的屏幕参考色"></span>':'')+'<span>'+E(code||'参考色')+'</span></span>'+extra:'';
}
function colorCell(r,side){const factory=r[side+'_color_code'],pantone=r[side+'_pantone_code'],hex=r[side+'_pantone_hex'];
 if(!factory&&!pantone&&!hex)return '<span class="muted">—</span>';
 return (factory?'<b>'+E(factory)+'</b>':'')+(pantone||hex?'<div class="spec-sub">'+swatch(pantone,hex)+'</div>':'');
}
function draw(s){
 if(!same(s)||route!=='productionSpecs'||!$('specBody'))return;
 const st=get(s),active=(st.rows||[]).filter(r=>!r.archived_at),filterRows=st.archived?(st.rows||[]):active,cardsActive=st.cards.filter(x=>!x.archived_at),isCards=st.tab==='cards';
 $('specSync').disabled=!!st.loading;$('specSync').textContent=st.loading?'同步中…':'同步记录';
 $('specAdd').disabled=st.rows===null||!!st.loading||!!st.error;$('specAdd').textContent=isCards?'＋ 添加潘通色卡':'＋ 新建档案';
 $('specBody').innerHTML=(st.error?'<div class="panel" style="padding:14px;color:#b91c1c">同步失败：'+E(st.error)+'。已有记录仅供查看，请同步后重试。</div>':'')+
 '<div class="spec-tabs" role="tablist" aria-label="生产档案分类">'+Object.keys(names).map(k=>'<button role="tab" aria-selected="'+(st.tab===k)+'" class="spec-tab '+(st.tab===k?'on':'')+'" data-tab="'+k+'">'+names[k]+'<small>'+ (k==='cards'?cardsActive.length:k==='all'?active.length:active.filter(r=>kind(r)===k).length)+'</small></button>').join('')+'</div>'+
 (isCards?'<div class="spec-mode-note">保存工厂使用的真实潘通编号（含 TCX、TPG、C、U 等系列），可上传色卡实拍照片，再在打样或大货档案中引用。自设颜色仅用于屏幕参考。</div>':'')+
 '<div class="spec-tools"><input id="specSearch" aria-label="'+(isCards?'搜索色卡':'搜索档案')+'" class="field spec-search" placeholder="'+(isCards?'搜索潘通编号、色名、备注…':'搜索型号 / 颜色 / 尺码 / 色号 / 批次…')+'" value="'+E(isCards?st.cardQ:st.q)+'">'+
 (isCards?'':'<select id="specStatus" aria-label="档案状态" class="field"><option value="all">全部状态</option><option>草稿</option><option>已确认</option></select>')+
 (isCards?'':'<div class="spec-filter-bar">'+filterOptions(filterRows,'model','型号',st.model)+filterOptions(filterRows,'color','颜色',st.color)+filterOptions(filterRows,'size','尺码',st.size)+'<select class="field" data-filter="quality" aria-label="尺寸状态"><option value="all">全部尺寸状态</option>'+Object.entries(qualityNames).map(([k,v])=>'<option value="'+k+'" '+(st.quality===k?'selected':'')+'>'+v+'</option>').join('')+'</select><select class="field" data-filter="sort" aria-label="排序"><option value="recent">最近更新</option><option value="product" '+(st.sort==='product'?'selected':'')+'>按型号 / 颜色 / 尺码</option><option value="record" '+(st.sort==='record'?'selected':'')+'>登记日期</option></select><button class="btn" id="specReset">清除筛选</button><button class="btn" id="specExport" '+(st.rows===null||st.loading||st.error?'disabled':'')+'>导出 CSV</button></div>')+
 '<label class="small muted"><input id="specArchived" type="checkbox" '+(st.archived?'checked':'')+'> 显示归档</label><span class="small muted">'+(st.time?'云端读取 '+E(new Date(st.time).toLocaleString('zh-CN')):'尚未读取')+'</span></div><div id="specList"></div>';
 $('specBody').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{st.tab=b.dataset.tab;draw(s)});
 if($('specStatus')){$('specStatus').value=st.status;$('specStatus').onchange=e=>{st.status=e.target.value;drawRows(s)}}
 $('specBody').querySelectorAll('[data-filter]').forEach(el=>el.onchange=()=>{st[el.dataset.filter]=el.value;drawRows(s)});
 if($('specReset'))$('specReset').onclick=()=>{Object.assign(st,{q:'',model:'',color:'',size:'',quality:'all',status:'all',sort:'recent'});draw(s)};
 if($('specExport'))$('specExport').onclick=()=>exportRows(s);
 $('specSearch').oninput=e=>{if(isCards)st.cardQ=e.target.value;else st.q=e.target.value;drawRows(s)};
 $('specArchived').onchange=e=>{st.archived=e.target.checked;draw(s)};
 drawRows(s);
}
function drawRows(s){
 if(!same(s)||!$('specList'))return;const st=get(s);
 if(st.rows===null){$('specList').innerHTML='<div class="panel"><div class="empty">'+(st.loading?'正在读取云端记录…':'未能读取记录，请同步后重试。')+'</div></div>';return;}
 if(st.tab==='cards'){renderCards(s);return;}
 const rows=selected(st),showSample=st.tab!=='bulk',showBulk=st.tab!=='sample';
 if(!rows.length){$('specList').innerHTML='<div class="panel"><div class="empty">'+(st.rows.length?'没有符合条件的档案。':'暂无档案。点击右上角「新建档案」，选择打样或大货。')+'</div></div>';return;}
 $('specList').innerHTML='<div class="spec-list-meta"><span>共 '+rows.length+' 条符合条件的档案</span><span>点击「查看规格」可核对和打印</span></div><div class="panel table spec-table"><table><thead><tr><th>产品 / 颜色 / 尺码</th><th>档案类型</th>'+(showSample?'<th>样品色号 / 潘通</th>':'')+(showBulk?'<th>大货色号 / 潘通</th>':'')+'<th>工厂 / 批次</th><th>尺寸 / 状态</th><th>操作</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><b style="font-size:15px">'+E(r.model)+'</b> · '+E(r.color)+' · '+E(r.size)+'<div class="spec-sub">'+E(r.sku||'未关联 SKU')+'</div></td><td><span class="spec-kind '+kind(r)+'">'+names[kind(r)]+'</span>'+(r.archived_at?'<div class="spec-sub">已归档</div>':'')+'</td>'+(showSample?'<td>'+colorCell(r,'sample')+'</td>':'')+(showBulk?'<td>'+colorCell(r,'bulk')+'</td>':'')+'<td>'+E(r.supplier_name||'—')+'<div class="spec-sub">'+E(r.batch_no||'未填批次')+' · '+E(r.record_date||'')+'</div></td><td>'+resultHtml(r)+'<div class="spec-sub"><span class="status '+(r.status==='已确认'?'ok':'warn')+'">'+E(r.status)+'</span></div></td><td style="white-space:nowrap"><button class="link" data-id="'+E(r.id)+'" onclick="supplySpecs.viewRecord(this.dataset.id)">查看规格</button><button class="link" data-id="'+E(r.id)+'" onclick="supplySpecs.edit(this.dataset.id)" '+(st.error?'disabled':'')+'>编辑</button><button class="link '+(r.archived_at?'':'red')+'" data-id="'+E(r.id)+'" onclick="supplySpecs.archive(this)" '+(st.error?'disabled':'')+'>'+ (r.archived_at?'恢复':'归档')+'</button></td></tr>').join('')+'</tbody></table></div>';
}
async function hydratePhotos(s,container){
 if(!container||!same(s))return;const nodes=[...container.querySelectorAll('[data-pantone-photo]')],prefix=s.owner+'/'+s.store+'/',valid=nodes.filter(x=>x.dataset.pantonePhoto.startsWith(prefix));
 const keys=[...new Set(valid.map(x=>x.dataset.pantonePhoto))],missing=keys.filter(x=>!(signed.get(x)?.until>Date.now()));
 if(missing.length)try{await auth(s);const list=check(await db().storage.from(bucket).createSignedUrls(missing,1800))||[];for(const entry of list)if(entry.signedUrl&&!entry.error)signed.set(entry.path,{url:entry.signedUrl,until:Date.now()+1600000});}catch(e){console.warn('潘通照片未加载',e.message);}
 if(!same(s))return;
 for(const node of valid){const url=signed.get(node.dataset.pantonePhoto)?.url;if(url&&node.isConnected){node.src=url;node.hidden=false;}}
}
function renderCards(s){
 const st=get(s),cards=selectedCards(st);
 if(!cards.length){$('specList').innerHTML='<div class="panel"><div class="empty">'+(st.cards.length?'没有匹配的色卡。':'还没有潘通色卡。点击「添加潘通色卡」，登记真实色号。')+'</div></div>';return;}
 $('specList').innerHTML='<div class="spec-color-grid">'+cards.map(c=>'<article class="spec-palette-card"><div class="spec-palette-image" '+(isHex(c.hex)?'style="background:'+E(c.hex)+'"':'')+'>'+(c.photo_path?'<img hidden data-pantone-photo="'+E(c.photo_path)+'" alt="潘通色卡照片">':isHex(c.hex)?'':'<span>未上传色卡</span>')+'</div><div class="spec-palette-info"><h3>'+E(c.code)+'</h3><div class="spec-sub">'+E(c.color_name||'未命名')+(c.hex?' · '+E(c.hex):'')+(c.archived_at?' · 已归档':'')+'</div>'+(c.notes?'<div class="spec-sub" style="max-height:48px;overflow:hidden">'+E(c.notes)+'</div>':'')+'<div class="actions"><button class="btn" data-id="'+E(c.id)+'" onclick="supplySpecs.editCard(this.dataset.id)">查看 / 编辑</button><button class="link '+(c.archived_at?'':'red')+'" data-id="'+E(c.id)+'" onclick="supplySpecs.archiveCard(this)" '+(st.error?'disabled':'')+'>'+ (c.archived_at?'恢复':'归档')+'</button></div></div></article>').join('')+'</div>';
 void hydratePhotos(s,$('specList'));
}
function add(){const s=scope();if(!s)return;const st=get(s);if(st.tab==='cards')editCard();else edit(undefined,false,st.tab==='all'?'sample':st.tab);}
const templates={
 tube:[['top_opening_cm','上罗口平铺宽'],['bottom_opening_cm','下罗口平铺宽'],['total_length_cm','总长'],['cuff_width_cm','上罗口边高'],['lower_cuff_width_cm','下罗口边高']],
 sock:[['top_opening_cm','A · 上罗口平铺宽'],['bottom_opening_cm','B · 脚踝平铺宽'],['total_length_cm','C · 筒长'],['foot_length_cm','D · 袜底长'],['cuff_width_cm','E · 上罗口边高'],['calf_width_cm','F · 小腿肚平铺宽']],
 other:[['','自定义测量部位']]
};
const blank=(key,label)=>({key,label,sample:null,target:null,actual:null,tolerance:null});
const defaults=type=>(templates[type]||templates.tube).map(([key,label])=>blank(key,label));
// Add the new calf measure to existing closed-foot records without changing any saved numeric values.
function withSockDimensions(type,list){
 if(type!=='sock')return list;
 const labels=new Map(templates.sock);let hasCalf=list.some(d=>d.key==='calf_width_cm');const mapped=list.map(d=>{
  let key=d.key;
  if(!hasCalf&&!key&&/^(?:F\s*[·.：:]?\s*)?小腿肚平铺宽$/.test(clean(d.label))){key='calf_width_cm';hasCalf=true;}
  return labels.has(key)?{...d,key,label:labels.get(key)}:d;
 });
 if(!mapped.some(d=>d.key==='calf_width_cm'))mapped.push(blank('calf_width_cm',labels.get('calf_width_cm')));
 return mapped;
}
const ftext=(title,name,val,extra='')=>'<label>'+title+'<input class="field" name="'+name+'" value="'+E(val)+'" '+extra+'></label>';
const options=(items,selected,format)=>items.map(x=>'<option value="'+E(x.id)+'" '+(x.id===selected?'selected':'')+'>'+E(format(x))+'</option>').join('');
function linkedOption(items,id,label){return id&&!items.some(x=>x.id===id)?'<option value="'+E(id)+'" selected>'+E(label||'历史关联记录')+'</option>':'';}
function sideFields(side,r,cards){
 const isSample=side==='sample',title=isSample?'样品颜色':'大货颜色',active=cards.filter(c=>!c.archived_at),id=r[side+'_pantone_card_id'];
 return '<section class="spec-side" data-side="'+side+'"><h4>'+title+'</h4><div class="spec-color-fields">'+
 (isSample?'<label>关联已有样品（可选）<div style="display:flex;gap:8px;align-items:center;margin-top:5px"><select class="field" style="flex:1;margin:0" name="sample_id"><option value="">未关联样品</option>'+linkedOption((cache.samples||[]).filter(x=>!x.archived_at),r.sample_id,r.sample_no)+options((cache.samples||[]).filter(x=>!x.archived_at),r.sample_id,x=>[x.sample_no,x.model,x.color,x.size,x.name].filter(Boolean).join(' · '))+'</select><button type="button" class="btn" id="specUseSample">带入测量</button></div></label>':'')+
 ftext(isSample?'样品 / 工厂色号':'大货 / 实际纱线色号',side+'_color_code',r[side+'_color_code'],'maxlength="200" placeholder="内部色号、纱线色号（选填）"')+
 '<label>引用潘通色卡（可选）<select class="field" name="'+side+'_pantone_card_id"><option value="">手动输入 / 未关联</option>'+linkedOption(active,id,r[side+'_pantone_code'])+options(active,id,x=>x.code+(x.color_name?' · '+x.color_name:''))+'</select></label>'+
 ftext('潘通编号',side+'_pantone_code',r[side+'_pantone_code'],'maxlength="100" placeholder="例如 15-1213 TCX（填写实际编号）"')+
 '<label>屏幕参考色（选填）<div class="spec-pantone-row"><input name="'+side+'_pantone_hex" class="field" placeholder="#RRGGBB，可不填" maxlength="7" value="'+E(r[side+'_pantone_hex'])+'" pattern="#[0-9A-Fa-f]{6}"><input type="color" class="spec-hex-picker" data-picker="'+side+'" value="'+(isHex(r[side+'_pantone_hex'])?E(r[side+'_pantone_hex']):'#ffffff')+'" aria-label="选择'+title+'参考色"><button class="btn" type="button" data-clearhex="'+side+'" style="margin-top:5px">清空</button></div></label><div class="spec-inline-picture" id="specPic_'+side+'"></div></div></section>';
}
function edit(id,copy=false,initialKind='sample',sourceSample=null){
 const s=scope();if(!s)return;const st=get(s);
 if(st.rows===null||st.loading){toastMsg('请先同步生产规格');return;}
 const original=id?st.rows.find(x=>x.id===id):null;if(id&&!original)return;
 const r=original?{...original}:sourceSample?{model:sourceSample.model,color:sourceSample.color,size:sourceSample.size,supplier_id:sourceSample.supplier_id,supplier_name:sourceSample.supplier_name||sampleSupplierName(sourceSample),sample_id:sourceSample.id,sample_no:sourceSample.sample_no||sampleNumberFor(sourceSample,sourceSample.id),measure_type:sampleMeasurementType(sourceSample),dimensions:defaults(sampleMeasurementType(sourceSample)).map(d=>({...d,sample:num(sourceSample[d.key])})),status:'草稿',record_date:sampleToday()}:{};const readonly=!!st.error;
 if(copy){if(readonly)return;r.id=undefined;r.archived_at=null;r.batch_no='';r.status='草稿';r.record_date=sampleToday();r.dimensions=(r.dimensions||[]).map(x=>({...x,actual:null}));if(copy==='size'){Object.assign(r,{size:'',product_id:null,sku:'',sample_id:null,sample_no:''});r.dimensions=r.dimensions.map(x=>({...x,sample:null,target:null,actual:null,tolerance:null}));}}
 const isNew=!id||copy,draftId=isNew?crypto.randomUUID():id;
 const products=cache.products.filter(p=>!Number(p.archived)).slice().sort((a,b)=>String(a.internal_code).localeCompare(String(b.internal_code),'zh-CN',{numeric:true}));
 const suppliers=cache.suppliers||[],samples=(cache.samples||[]).filter(x=>!x.archived_at),cards=st.cards;
 let type=r.measure_type||'tube',mode=original?kind(r):initialKind;
 const modeInfo=[['sample','打样档案','仅记录打样参数、色号及样品实测'],['bulk','大货档案','直接登记大货，不要求已有样品'],['comparison','样品与大货对照','保留两阶段数据，便于核对差异']];
 openModal(copy==='size'?'复制新尺码（重新填写尺寸）':copy?'复制新批次':isNew?'新建生产档案':'查看 / 编辑生产档案',
 '<form id="specForm" class="form">'+(copy==='size'?'<div class="spec-mode-note">已保留型号、颜色、工厂与色号；新尺码的样品、标准、大货尺寸和公差均已清空，请重新填写。</div>':sourceSample?'<div class="spec-mode-note">已带入样品基础信息与实测尺寸。生产标准、色号和大货尺寸需按实际情况确认。</div>':'')+'<div class="spec-mode-grid" role="radiogroup" aria-label="档案类型">'+modeInfo.map(([k,title,desc])=>'<label class="spec-mode '+(mode===k?'on':'')+'"><input name="record_kind" type="radio" value="'+k+'" '+(mode===k?'checked':'')+'><strong>'+title+'</strong><span>'+desc+'</span></label>').join('')+'</div>'+
 '<div class="spec-section"><h3>产品信息</h3><div class="spec-fields"><label class="wide">关联已有商品 / SKU（可选）<select class="field" name="product_id"><option value="">手动填写 / 未上架</option>'+linkedOption(products,r.product_id,r.sku||'已归档商品')+options(products,r.product_id,p=>model(p)+' · '+p.color+' · '+p.size+' | '+p.sku)+'</select></label><label>档案状态<select class="field" name="status"><option>草稿</option><option>已确认</option></select></label>'+
 ftext('型号','model',r.model,'required maxlength="100" placeholder="如 3036"')+ftext('产品颜色','color',r.color,'required maxlength="100" placeholder="如 Natural Beige"')+ftext('尺码','size',r.size,'maxlength="100" placeholder="选填，如 M"')+
 '<label>供应商 / 工厂（可选）<select class="field" name="supplier_id"><option value="">未选择</option>'+linkedOption(suppliers,r.supplier_id,r.supplier_name)+options(suppliers,r.supplier_id,x=>x.company_name)+'</select></label>'+
 '<label><span id="specBatchLabel">批次 / 纱线批号</span><input class="field" name="batch_no" maxlength="200" value="'+E(r.batch_no)+'" placeholder="可选"></label>'+
 ftext('登记日期','record_date',r.record_date||sampleToday(),'type="date" required')+'</div></div>'+
 '<div class="spec-section"><h3>颜色档案</h3><div class="spec-side-grid" id="specSides">'+sideFields('sample',r,cards)+sideFields('bulk',r,cards)+'</div><div class="small muted" style="margin:10px 0 0">潘通编号按真实色卡填写；若要上传实体色卡照片，请先在「潘通色卡」保存后引用。屏幕参考色不等于实际潘通标准。</div></div>'+
 '<div class="spec-section"><h3 id="specMeasureTitle">尺寸参数（cm）</h3><div style="display:flex;gap:8px;align-items:end;flex-wrap:wrap"><label style="flex:1;min-width:180px">测量类型<select class="field" name="measure_type"><option value="tube">两端开口（小腿套 / 护臂）</option><option value="sock">有脚及膝压力袜（薄款 / 长筒袜）</option><option value="other">其他 / 自定义尺寸</option></select></label><button class="btn" type="button" id="specToggleDiagram">测量位置示意</button></div><div id="specMeasureGuideText" class="small muted" style="margin:10px 0;line-height:1.6">自然平铺，不拉伸；宽度为横向平铺宽，罗口边高为织边纵向高度。未测量的尺寸留空。</div>'+
 '<div class="spec-measure-wrap"><table class="spec-dims"><thead><tr><th style="text-align:left;padding-left:10px">测量部位</th><th data-col="sample">样品实测</th><th data-col="target" id="specTargetTitle">生产标准</th><th data-col="actual">大货实测</th><th data-col="tolerance">公差 ±</th><th data-col="result">结果</th><th></th></tr></thead><tbody id="specDims"></tbody></table></div>'+
 '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" type="button" id="specAddDim">＋ 自定义尺寸</button><button class="btn" type="button" id="specCopySampleDims">样品实测 → 标准</button></div><div id="specDiagram" hidden style="max-width:400px;margin:10px auto"></div></div>'+
 '<div class="spec-section"><h3>备注与工艺要求</h3><textarea class="field" name="notes" rows="3" maxlength="10000" placeholder="纱线材质、颜色确认、洗后尺寸、工艺要求或其他备注">'+E(r.notes)+'</textarea></div>'+
 '<div class="small muted" id="specError" role="alert" style="color:#b91c1c"></div><div class="spec-form-actions"><button type="button" class="btn" onclick="closeModal()">取消</button><button type="submit" class="btn primary">保存档案</button></div></form>');
 const form=$('specForm');form.elements.measure_type.value=type;form.elements.status.value=r.status||'草稿';const body=$('specDims');
 function rows(){return [...body.querySelectorAll('tr')].map(tr=>({key:tr.dataset.key,label:clean(tr.querySelector('.spec-label').value),...Object.fromEntries(['sample','target','actual','tolerance'].map(k=>[k,num(tr.querySelector('[data-k="'+k+'"]').value)]))}));}
 function outcome(tr){const target=num(tr.querySelector('[data-k="target"]').value),actual=num(tr.querySelector('[data-k="actual"]').value),tol=num(tr.querySelector('[data-k="tolerance"]').value);
   const node=tr.querySelector('.spec-result');if(target===null||actual===null||tol===null){node.textContent='待核对';node.style.color='#64748b';return;}
   const diff=actual-target,pass=Math.abs(diff)<=tol+1e-8;node.textContent=(pass?'合格 ':'超差 ')+(diff>0?'+':'')+Number(diff.toFixed(2));node.style.color=pass?'#047857':'#b91c1c';
 }
 function diagram(){if($('specDiagram').hidden)return;const vals={};for(const d of rows())if(d.key)vals[d.key]=d.target??(mode==='sample'?d.sample:d.actual);$('specDiagram').innerHTML=sampleMeasurementDiagram(type,vals);}
 function applyMode(){
  form.querySelectorAll('.spec-mode').forEach(el=>el.classList.toggle('on',el.querySelector('input').value===mode));
  form.querySelectorAll('[data-side]').forEach(el=>el.hidden=(mode==='sample'&&el.dataset.side==='bulk')||(mode==='bulk'&&el.dataset.side==='sample'));
  $('specSides').classList.toggle('single',mode!=='comparison');
  form.querySelectorAll('[data-col]').forEach(el=>el.hidden=(mode==='sample'&&['actual','tolerance','result'].includes(el.dataset.col))||(mode==='bulk'&&el.dataset.col==='sample'));
  $('specCopySampleDims').hidden=mode==='bulk';$('specTargetTitle').textContent=mode==='sample'?'打样目标':'生产标准';
  $('specMeasureTitle').textContent=mode==='sample'?'打样参数与实测（cm）':mode==='bulk'?'生产标准与大货实测（cm）':'样品 / 生产标准 / 大货对照（cm）';
  $('specBatchLabel').textContent=mode==='sample'?'样品批次 / 纱线批号':'生产批次 / 纱线批号';
  $('specMeasureGuideText').textContent=type==='sock'?'薄款及膝有脚袜：A 量袜口、F 量小腿肚最宽处、B 量袜跟上方脚踝最窄处的平铺宽；C 为袜口至袜跟底线垂直长度；D 为袜跟后缘至袜尖水平长度；E 为上罗口织边高度。自然平铺、不拉伸，宽度不是周长。':'自然平铺，不拉伸；宽度为横向平铺宽，罗口边高为织边纵向高度。未测量的尺寸留空。';
 }
 function hasSide(side){
  return [side+'_color_code',side+'_pantone_code',side+'_pantone_hex',side+'_pantone_card_id',...(side==='sample'?['sample_id']:[])].some(k=>clean(form.elements[k]?.value))||rows().some(d=>num(d[side==='sample'?'sample':'actual'])!==null);
 }
 form.querySelectorAll('[name="record_kind"]').forEach(input=>input.onchange=()=>{if(!input.checked)return;const next=input.value,hiddenSide=next==='sample'?'bulk':next==='bulk'?'sample':null;
   if(hiddenSide&&hasSide(hiddenSide)){form.querySelector('[name="record_kind"][value="'+mode+'"]').checked=true;toastMsg('另一阶段已有资料，请保留对照模式，或先清空对应阶段再切换。');return;}mode=next;applyMode();diagram();
 });
 function setRows(list){
  list=withSockDimensions(type,list);
  body.innerHTML=list.map(d=>'<tr data-key="'+E(d.key||'')+'"><td><input class="field spec-label" aria-label="测量部位" required maxlength="100" value="'+E(d.label)+'" '+(d.key?'readonly':'')+'></td>'+['sample','target','actual','tolerance'].map(k=>'<td data-col="'+k+'"><input class="field" type="number" min="'+(k==='tolerance'?'0':'0.01')+'" max="500" step="0.01" data-k="'+k+'" aria-label="'+({sample:'样品实测',target:'生产标准',actual:'大货实测',tolerance:'允许误差'}[k])+'" value="'+E(d[k]??'')+'" placeholder="—"></td>').join('')+'<td data-col="result" class="spec-result" style="font-size:12px"></td><td>'+ (d.key?'':'<button type="button" class="link red spec-remove" aria-label="移除测量部位">移除</button>')+'</td></tr>').join('');
  body.querySelectorAll('tr').forEach(outcome);applyMode();diagram();
 }
 setRows(Array.isArray(r.dimensions)&&r.dimensions.length?r.dimensions:defaults(type));
 body.addEventListener('input',e=>{if(e.target.closest('tr'))outcome(e.target.closest('tr'));diagram()});
 body.addEventListener('click',e=>{if(e.target.closest('.spec-remove')){if(body.rows.length<=1)return toastMsg('至少保留一个测量部位');e.target.closest('tr').remove();diagram()}});
 $('specAddDim').onclick=()=>{const list=rows();if(list.length>=24)return toastMsg('最多24个测量部位');setRows([...list,blank('','')]);body.lastElementChild.querySelector('input').focus()};
 $('specToggleDiagram').onclick=()=>{$('specDiagram').hidden=!$('specDiagram').hidden;diagram()};
 function switchType(next){if(next===type)return;if(rows().some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null))&&!confirm('切换测量类型会清空当前尺寸表，确认切换？')){form.elements.measure_type.value=type;return;}type=next;form.elements.measure_type.value=type;setRows(defaults(type));}
 form.elements.measure_type.onchange=()=>switchType(form.elements.measure_type.value);
 form.elements.product_id.onchange=()=>{const p=products.find(x=>x.id===form.elements.product_id.value);if(p){form.elements.model.value=model(p)||p.internal_code;form.elements.color.value=p.color;form.elements.size.value=p.size;if(!rows().some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null)))switchType(['3036','3037'].includes(model(p))?'tube':model(p)==='1697'?'sock':sampleMeasurementType({model:model(p),name:p.product_name||p.name}));}};
 $('specUseSample').onclick=()=>{
  const samp=samples.find(x=>x.id===form.elements.sample_id.value);
  if(!samp)return toastMsg('请先选择可用的样品');
  if(['model','color','size'].some(k=>clean(form.elements[k].value)&&clean(samp[k])&&clean(form.elements[k].value)!==clean(samp[k]))&&!confirm('所选样品与当前型号、颜色或尺码不一致，仍然导入实测值？'))return;
  const next=sampleMeasurementType(samp);let list=rows();
  if(next!==type){if(list.some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null))&&!confirm('样品测量类型不同，导入会重建尺寸表，确认继续？'))return;type=next;form.elements.measure_type.value=type;list=defaults(type);}
  if(list.some(d=>d.sample!==null)&&!confirm('导入将覆盖已有样品实测列，确认继续？'))return;
  for(const k of ['model','color','size'])if(!clean(form.elements[k].value))form.elements[k].value=samp[k]||'';
  if(!form.elements.supplier_id.value&&suppliers.some(x=>x.id===samp.supplier_id))form.elements.supplier_id.value=samp.supplier_id;
  setRows(list.map(d=>d.key?{...d,sample:num(samp[d.key])}:d));toastMsg('已带入样品实测值');
 };
 $('specCopySampleDims').onclick=()=>{const list=rows();if(!list.some(d=>d.sample!==null))return toastMsg('请先填写样品实测');if(list.some(d=>d.target!==null)&&!confirm('有实测值的项目将覆盖目标尺寸，确认继续？'))return;setRows(list.map(d=>({...d,target:d.sample===null?d.target:d.sample})));};
 function updateCardPic(side){
   const card=cards.find(c=>c.id===form.elements[side+'_pantone_card_id'].value),hex=form.elements[side+'_pantone_hex'].value,pic=$('specPic_'+side);
   pic.innerHTML=(card?.photo_path?'<img hidden data-pantone-photo="'+E(card.photo_path)+'" alt="引用的色卡照片">':'')+(isHex(hex)?swatch('参考色',hex):'');
   void hydratePhotos(s,pic);
 }
 for(const side of ['sample','bulk']){
  const cardSelect=form.elements[side+'_pantone_card_id'],code=form.elements[side+'_pantone_code'],hex=form.elements[side+'_pantone_hex'],picker=form.querySelector('[data-picker="'+side+'"]');
  cardSelect.onchange=()=>{const c=cards.find(x=>x.id===cardSelect.value);if(c){code.value=c.code;hex.value=c.hex||'';if(isHex(hex.value))picker.value=hex.value;}updateCardPic(side)};
  code.oninput=()=>{const card=cards.find(x=>x.id===cardSelect.value);if(card&&clean(code.value)!==card.code)cardSelect.value='';updateCardPic(side)};
  hex.oninput=()=>{if(isHex(hex.value))picker.value=hex.value;updateCardPic(side)};
  picker.oninput=()=>{hex.value=picker.value;updateCardPic(side)};
  form.querySelector('[data-clearhex="'+side+'"]').onclick=()=>{hex.value='';updateCardPic(side)};
  updateCardPic(side);
 }
 if(readonly){form.querySelectorAll('input,select,textarea,button:not([onclick="closeModal()"])').forEach(x=>x.disabled=true);$('specError').textContent='同步失败后的记录仅供查看。';}
 form.onsubmit=async ev=>{
  ev.preventDefault();const submit=form.querySelector('button[type=submit]');if(submit.disabled||readonly)return;const data=Object.fromEntries(new FormData(form));const dims=rows(),err=$('specError');err.textContent='';
  for(const k of ['model','color'])if(!clean(data[k])){err.textContent='请填写型号与产品颜色。';return;}
  if(dims.some(d=>!d.label)||new Set(dims.map(d=>d.label)).size!==dims.length){err.textContent='测量部位必须填写且不可重复。';return;}
  if(dims.some(d=>['sample','target','actual','tolerance'].some(k=>d[k]!==null&&(d[k]>500||d[k]<(k==='tolerance'?0:0.01))))){err.textContent='尺寸范围须为 0.01–500 cm，公差允许 0。';return;}
  for(const k of ['sample_pantone_hex','bulk_pantone_hex'])if(clean(data[k])&&!isHex(data[k])){err.textContent='屏幕参考色需为 #RRGGBB 格式，或留空。';return;}
  if(data.status==='已确认'&&!dims.some(d=>['sample','target','actual'].some(k=>d[k]!==null))&&!['sample_color_code','bulk_color_code','sample_pantone_code','bulk_pantone_code'].some(k=>clean(data[k]))){err.textContent='确认前至少填写一项色号或尺寸。';return;}
  const product=products.find(x=>x.id===data.product_id),sample=samples.find(x=>x.id===data.sample_id),supplier=suppliers.find(x=>x.id===data.supplier_id);
  if(product&&[model(product)||product.internal_code,product.color,product.size].some((value,i)=>clean(value)!==clean(data[['model','color','size'][i]]))){err.textContent='型号、颜色或尺码与关联商品不一致。请选择正确商品，或取消关联后手动登记。';return;}
  const payload={id:draftId,owner_id:s.owner,store_id:s.store,record_kind:mode,product_id:data.product_id||null,sku:product?.sku||(data.product_id===r.product_id?r.sku:'')||'',sample_id:data.sample_id||null,sample_no:sample?.sample_no||(data.sample_id===r.sample_id?r.sample_no:'')||'',supplier_id:data.supplier_id||null,supplier_name:supplier?.company_name||(data.supplier_id===r.supplier_id?r.supplier_name:'')||'',dimensions:dims,updated_at:new Date().toISOString(),record_date:data.record_date,status:data.status,measure_type:type};
  for(const k of ['model','color','size','batch_no','sample_color_code','bulk_color_code','sample_pantone_code','bulk_pantone_code','sample_pantone_hex','bulk_pantone_hex','notes'])payload[k]=clean(data[k]);
  // Historical schema required a non-empty size. A genuinely not-yet-selected sample size uses an explicit placeholder.
  if(!payload.size)payload.size='未定';
  for(const side of ['sample','bulk'])payload[side+'_pantone_card_id']=data[side+'_pantone_card_id']||null;
  submit.disabled=true;submit.textContent='保存中…';
  try{await auth(s);let saved;
    if(isNew){
     const res=await db().from(table).insert(payload).select('*').single();
     if(res.error?.code==='23505'){
      saved=check(await db().from(table).select('*').eq('id',draftId).eq('owner_id',s.owner).eq('store_id',s.store).single());
      const fields=Object.keys(payload).filter(k=>!['updated_at','dimensions'].includes(k));const ordered=list=>JSON.stringify((list||[]).map(d=>[d.key,d.label,d.sample,d.target,d.actual,d.tolerance]));
      if(fields.some(k=>String(saved[k]??'')!==String(payload[k]??''))||ordered(saved.dimensions)!==ordered(payload.dimensions))throw Error('上次请求已保存记录，但内容与当前表单不同。请关闭窗口并同步后重新编辑。');
     }else saved=check(res);
    }else{
     const {id:ignored,owner_id:ignoredOwner,store_id:ignoredStore,...updates}=payload;
     saved=check(await db().from(table).update(updates).eq('id',id).eq('owner_id',s.owner).eq('store_id',s.store).eq('updated_at',original.updated_at).select('*').maybeSingle());
     if(!saved)throw Error('此记录已在其他设备修改，请关闭窗口、同步后重试。');
    }
    st.rows=[saved,...(st.rows||[]).filter(x=>x.id!==saved.id)];st.time=Date.now();if(same(s)){if(form.isConnected)closeModal();if(st.tab!=='all'&&st.tab!==kind(saved))st.tab=kind(saved);draw(s);toastMsg('生产档案已保存至云端');}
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
function editCard(id){
 const s=scope();if(!s)return;const st=get(s);if(st.rows===null||st.loading)return toastMsg('请先同步色卡');
 const old=id?st.cards.find(c=>c.id===id):null;if(id&&!old)return;const c=old||{},readonly=!!st.error,draftId=id||crypto.randomUUID();
 let photoPath=c.photo_path||'',pendingFile=null,uploadedPath='',reading=0;
 openModal(id?'查看 / 编辑潘通色卡':'添加潘通色卡','<form id="pantoneForm" class="form"><div class="spec-mode-note">请输入实体潘通色卡的真实编号和系列。例如完整编号含 TCX、TPG、C 或 U；没有官方色值时可以只填编号、上传照片。</div>'+
 '<div class="spec-section"><h3>色卡信息</h3><div class="spec-fields">'+ftext('潘通完整编号（必填）','code',c.code,'required maxlength="100" placeholder="编号 + 系列"')+ftext('自定义色名','color_name',c.color_name,'maxlength="100" placeholder="例如 自然肤色"')+
 '<label>屏幕参考色（选填）<div class="spec-pantone-row"><input name="hex" class="field" placeholder="#RRGGBB" maxlength="7" pattern="#[0-9A-Fa-f]{6}" value="'+E(c.hex)+'"><input id="pantonePicker" type="color" class="spec-hex-picker" aria-label="选择屏幕参考色" value="'+(isHex(c.hex)?E(c.hex):'#ffffff')+'"><button type="button" id="pantoneClearHex" class="btn" style="margin-top:5px">清空</button></div></label></div><label style="display:block;margin-top:12px">备注<textarea name="notes" class="field" maxlength="2000" rows="3" placeholder="例如供应商、布样说明、确认时间、色差备注">'+E(c.notes)+'</textarea></label></div>'+
 '<div class="spec-section"><h3>实体色卡 / 纱线色样照片（选填）</h3><input hidden id="pantoneFile" type="file" accept="image/jpeg,image/png,image/webp"><div class="spec-photo-drop" id="pantoneDrop" role="button" tabindex="0" aria-label="上传潘通色卡照片"><div id="pantonePreview">'+(photoPath?'<img hidden data-pantone-photo="'+E(photoPath)+'" alt="已保存的色卡照片">':'')+'</div><b id="pantoneDropLabel">'+(photoPath?'点击更换图片':'点击选择、拖拽或粘贴色卡照片')+'</b><div class="small muted" style="margin-top:5px">JPG / PNG / WebP，最大 5 MB；照片仅作参考，可能受光线和屏幕影响。</div></div><div style="display:flex;align-items:center;gap:10px;margin-top:8px"><button type="button" id="pantoneRemove" class="btn">移除照片</button><span id="pantoneFileNote" class="small muted"></span></div></div>'+
 '<div class="small" style="color:#b91c1c" role="alert" id="pantoneError"></div><div class="spec-form-actions"><button class="btn" type="button" onclick="closeModal()">取消</button><button class="btn primary" type="submit">保存色卡</button></div></form>');
 const f=$('pantoneForm'),file=$('pantoneFile'),drop=$('pantoneDrop'),preview=$('pantonePreview'),err=$('pantoneError'),picker=$('pantonePicker');
 void hydratePhotos(s,f);
 f.elements.hex.oninput=()=>{if(isHex(f.elements.hex.value))picker.value=f.elements.hex.value};
 picker.oninput=()=>f.elements.hex.value=picker.value;
 $('pantoneClearHex').onclick=()=>f.elements.hex.value='';
 function choose(img){
   if(readonly||!img)return;
   if(!['image/jpeg','image/png','image/webp'].includes(img.type)||img.size>5242880){err.textContent='请选择不超过 5 MB 的 JPG、PNG 或 WebP 图片。';return;}
   err.textContent='';pendingFile=img;uploadedPath='';const seq=++reading;const reader=new FileReader();
   reader.onload=()=>{if(seq===reading&&f.isConnected){preview.innerHTML='';const el=document.createElement('img');el.src=String(reader.result);el.alt='待保存的色卡照片';preview.appendChild(el);}};
   reader.readAsDataURL(img);$('pantoneDropLabel').textContent='点击更换图片';$('pantoneFileNote').textContent=img.name+'（尚未保存）';$('pantoneRemove').disabled=false;
 }
 file.onchange=()=>{choose(file.files[0]);file.value='';};
 drop.onclick=()=>{if(!readonly)file.click()};drop.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!readonly)file.click()}};
 drop.ondragover=e=>{e.preventDefault();if(!readonly)drop.classList.add('drag')};drop.ondragleave=()=>drop.classList.remove('drag');drop.ondrop=e=>{e.preventDefault();drop.classList.remove('drag');choose(e.dataTransfer.files[0]);};
 f.addEventListener('paste',e=>{const img=[...(e.clipboardData?.items||[])].find(x=>x.kind==='file'&&x.type.startsWith('image/'))?.getAsFile();if(img){e.preventDefault();choose(img)}});
 $('pantoneRemove').disabled=!photoPath;
 $('pantoneRemove').onclick=()=>{reading++;pendingFile=null;uploadedPath='';photoPath='';preview.innerHTML='';$('pantoneFileNote').textContent='';$('pantoneDropLabel').textContent='点击选择、拖拽或粘贴色卡照片';$('pantoneRemove').disabled=true;};
 if(readonly){f.querySelectorAll('input,textarea,button:not([onclick="closeModal()"])').forEach(x=>x.disabled=true);err.textContent='同步失败后的色卡仅供查看。';}
 f.onsubmit=async e=>{
   e.preventDefault();const btn=f.querySelector('button[type=submit]');if(btn.disabled||readonly)return;
   const d=Object.fromEntries(new FormData(f)),code=clean(d.code),hex=clean(d.hex);
   if(!code){err.textContent='请填写实际潘通编号。';return;}
   if(hex&&!isHex(hex)){err.textContent='参考色需为 #RRGGBB 格式或留空。';return;}
   if(!same(s)){err.textContent='店铺已切换，请重新打开。';return;}
   btn.disabled=true;btn.textContent='保存中…';err.textContent='';
   const controls=[...f.querySelectorAll('input,textarea,button')].filter(x=>x!==btn&&!x.disabled);
   controls.forEach(x=>x.disabled=true);
   try{
    await auth(s);
    if(pendingFile&&!uploadedPath){
      const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[pendingFile.type];
      const path=s.owner+'/'+s.store+'/'+draftId+'/'+crypto.randomUUID()+'.'+ext;
      check(await db().storage.from(bucket).upload(path,pendingFile,{contentType:pendingFile.type,upsert:false}));uploadedPath=path;
    }
    if(!same(s))throw Error('店铺已切换，请重新打开');
    const payload={code,color_name:clean(d.color_name),hex,notes:clean(d.notes),photo_path:uploadedPath||photoPath,updated_at:new Date().toISOString()};
    let saved;
    if(id){saved=check(await db().from(cardTable).update(payload).eq('id',id).eq('owner_id',s.owner).eq('store_id',s.store).eq('updated_at',old.updated_at).select('*').maybeSingle());if(!saved)throw Error('色卡已在其他设备修改，请同步后重试。');}
    else{
      const res=await db().from(cardTable).insert({...payload,id:draftId,owner_id:s.owner,store_id:s.store}).select('*').single();
      if(res.error?.code==='23505'){
       saved=check(await db().from(cardTable).select('*').eq('id',draftId).eq('owner_id',s.owner).eq('store_id',s.store).single());
       if(Object.keys(payload).filter(k=>k!=='updated_at').some(k=>String(saved[k]??'')!==String(payload[k]??'')))throw Error('上次请求已经保存色卡，请同步后编辑。');
      }else saved=check(res);
    }
    st.cards=[saved,...st.cards.filter(x=>x.id!==saved.id)];st.time=Date.now();if(same(s)){if(f.isConnected)closeModal();draw(s);toastMsg('潘通色卡已保存');}
   }catch(e){if(f.isConnected){err.textContent='保存失败：'+e.message;btn.disabled=false;btn.textContent='重新保存';controls.forEach(x=>x.disabled=false);}}
 };
}
async function archiveCard(btn){
 const s=scope();if(!s)return;const st=get(s),r=st.cards.find(x=>x.id===btn.dataset.id);if(!r||st.error||btn.disabled)return;
 if(!confirm((r.archived_at?'恢复':'归档')+'色卡 '+r.code+'？已有生产档案中的引用和历史色号不会删除。'))return;
 btn.disabled=true;
 try{await auth(s);const saved=check(await db().from(cardTable).update({archived_at:r.archived_at?null:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',r.id).eq('owner_id',s.owner).eq('store_id',s.store).eq('updated_at',r.updated_at).select('*').maybeSingle());if(!saved)throw Error('色卡已变更，请同步后重试');st.cards=st.cards.map(x=>x.id===saved.id?saved:x);st.time=Date.now();if(same(s)){draw(s);toastMsg(r.archived_at?'色卡已恢复':'色卡已归档');}}
 catch(e){toastMsg('操作失败：'+e.message);btn.disabled=false;}
}

function record(s,id){return s?get(s).rows?.find(x=>x.id===id):null}
function dimState(d){const t=num(d.target),a=num(d.actual),tol=num(d.tolerance);
 const diff=t===null||a===null?null:Number((a-t).toFixed(4));if(t===null&&a===null&&tol===null)return {diff,status:'—',tone:''};
 if(diff===null||tol===null||tol<0)return {diff,status:'待核对',tone:''};
 const pass=Math.abs(a-t)<=tol+1e-8;return {diff,status:pass?'公差内':'超差',tone:pass?'good':'bad'};
}
const dimDisplay=x=>num(x)===null?'—':String(num(x));
const diffDisplay=x=>x===null?'—':(x>0?'+':'')+String(x);
function detailHtml(r){
 const k=kind(r),sample=k!=='bulk',bulk=k!=='sample',cols=2+(sample?1:0)+(bulk?4:0);
 const typeNames={tube:'两端开口（小腿套 / 护臂）',sock:'有脚及膝压力袜（薄款 / 长筒袜）',other:'其他 / 自定义尺寸'};
 const fields=[['型号',r.model],['产品颜色',r.color],['尺码',r.size],['SKU',r.sku],['供应商 / 工厂',r.supplier_name],['批次 / 纱线批号',r.batch_no],['登记日期',r.record_date],['档案类型',names[k]],['状态',(r.status||'草稿')+(r.archived_at?' · 已归档':'')],['测量类型',typeNames[r.measure_type]||'未指定']];
 if(sample)fields.push(['关联样品编号',r.sample_no],['样品工厂色号',r.sample_color_code],['样品潘通色号',r.sample_pantone_code]);
 if(bulk)fields.push(['大货工厂色号',r.bulk_color_code],['大货潘通色号',r.bulk_pantone_code]);
 const dims=(r.dimensions||[]).filter(d=>[...(sample?['sample']:[]),'target',...(bulk?['actual','tolerance']:[])].some(key=>num(d[key])!==null));
 return '<div class="spec-record"><div class="spec-record-info">'+fields.map(([label,value])=>'<div><span>'+E(label)+'</span><b>'+E(value||'—')+'</b></div>').join('')+'</div>'+
 '<h3>尺寸参数（cm）</h3><div style="overflow:auto"><table class="spec-record-dims"><thead><tr><th>测量部位</th>'+(sample?'<th>样品实测</th>':'')+'<th>'+(sample&&!bulk?'打样目标':'生产标准')+'</th>'+(bulk?'<th>大货实测</th><th>公差 ±</th><th>偏差</th><th>结果</th>':'')+'</tr></thead><tbody>'+
 (dims.length?dims.map(d=>{const out=dimState(d);return '<tr><td>'+E(d.label||d.key)+'</td>'+(sample?'<td>'+dimDisplay(d.sample)+'</td>':'')+'<td>'+dimDisplay(d.target)+'</td>'+(bulk?'<td>'+dimDisplay(d.actual)+'</td><td>'+dimDisplay(d.tolerance)+'</td><td>'+diffDisplay(out.diff)+'</td><td class="'+out.tone+'">'+out.status+'</td>':'')+'</tr>'}).join(''):'<tr><td colspan="'+cols+'">暂无尺寸数据</td></tr>')+'</tbody></table></div>'+
 '<p class="spec-meta">自然平铺测量，不拉伸；宽度为横向平铺宽。空白代表未填写，不代表 0。'+(bulk?'仅在生产标准、大货实测和公差均已填写时判定尺寸结果。':'')+' 潘通色号以实体色卡为准。</p>'+
 (r.notes?'<h3>备注与工艺要求</h3><div class="spec-record-notes">'+E(r.notes)+'</div>':'')+'</div>';
}
function viewRecord(id){const s=scope(),r=record(s,id);if(!r)return;const st=get(s);
 const button=(label,act)=>'<button class="btn" type="button" data-id="'+E(id)+'" onclick="'+act+'" '+(st.error&&act!=='supplySpecs.printRecord(this.dataset.id)'?'disabled':'')+'>'+label+'</button>';
 openModal('生产规格详情 · '+[r.model,r.color,r.size].filter(Boolean).join(' / '),detailHtml(r)+'<div class="spec-record-actions">'+
 button('复制新批次','supplySpecs.edit(this.dataset.id,true)')+button('复制新尺码',"supplySpecs.edit(this.dataset.id,'size')")+button('打印 / 保存 PDF','supplySpecs.printRecord(this.dataset.id)')+button('编辑档案','supplySpecs.edit(this.dataset.id)')+'<button class="btn primary" onclick="closeModal()">关闭</button></div>');
}
function printRecord(id){const s=scope(),r=record(s,id);if(!r)return;const w=window.open('','_blank');if(!w)return toastMsg('浏览器阻止了打印窗口，请允许弹出窗口。');
 try{w.opener=null;w.document.open();w.document.write('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>生产规格单</title><style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font:14px/1.5 Arial,"Microsoft YaHei",sans-serif;color:#172b43;margin:24px auto;max-width:820px;padding:0 12px}h1{font-size:24px;margin:12px 0 8px}h3{font-size:16px;margin:16px 0 8px}.spec-record-info{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.spec-record-info div{border:1px solid #ccc;padding:8px;overflow-wrap:anywhere;break-inside:avoid}.spec-record-info span{display:block;color:#555;font-size:12px}.spec-record-dims{width:100%;border-collapse:collapse;font-size:13px}.spec-record-dims td,.spec-record-dims th{border:1px solid #bbb;padding:7px 5px;text-align:center}.spec-record-dims td:first-child,.spec-record-dims th:first-child{text-align:left}.spec-record-dims th{background:#eee}tr{break-inside:avoid}thead{display:table-header-group}.spec-record-notes{white-space:pre-wrap;overflow-wrap:anywhere;border:1px solid #ccc;padding:10px}.spec-meta{font-size:11px;color:#555}.good{color:#047857}.bad{color:#b91c1c}button{padding:10px 22px;cursor:pointer}@media print{body{max-width:none;margin:0;padding:0}.no-print{display:none}}</style></head><body><button class="no-print" id="print">打印 / 保存 PDF</button><h1>生产规格单</h1><p>'+E(r.model)+' · '+E(r.color)+' · '+E(r.size)+'</p>'+detailHtml(r)+'</body></html>');w.document.close();w.document.getElementById('print').onclick=()=>w.print();}
 catch(e){w.close();toastMsg('无法打开打印预览。');}
}
function csvCell(v){let t=String(v??'');if(typeof v!=='number'&&/^[\s\uFEFF]*[=+\-@]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'}
function exportRows(s){if(!same(s))return;const st=get(s);if(st.loading||st.error)return toastMsg('请先完成同步');const rows=selected(st);if(!rows.length)return toastMsg('没有可导出的档案');
 const matrix=[['型号','颜色','尺码','SKU','档案类型','状态','是否归档','登记日期','供应商','批次','样品编号','样品色号','样品潘通','大货色号','大货潘通','测量部位','样品实测(cm)','目标标准(cm)','大货实测(cm)','公差±(cm)','偏差(cm)','尺寸结果','备注']];
 for(const r of rows){const k=kind(r),sample=k!=='bulk',bulk=k!=='sample';const base=[r.model,r.color,r.size,r.sku,names[k],r.status,r.archived_at?'是':'否',r.record_date,r.supplier_name,r.batch_no,sample?r.sample_no:'',sample?r.sample_color_code:'',sample?r.sample_pantone_code:'',bulk?r.bulk_color_code:'',bulk?r.bulk_pantone_code:''];const dims=r.dimensions?.length?r.dimensions:[{}];for(const d of dims){const out=dimState(d);matrix.push([...base,d.label||d.key,sample?num(d.sample):null,num(d.target),bulk?num(d.actual):null,bulk?num(d.tolerance):null,bulk?out.diff:null,bulk?out.status:'',r.notes]);}}
 const blob=new Blob(['\uFEFF'+matrix.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='生产规格_'+sampleToday()+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);toastMsg('已导出 '+rows.length+' 条档案');
}
async function fromSample(id){const s=scope();if(!s)return toastMsg('请先选择店铺');const samp=(cache.samples||[]).find(x=>x.id===id&&!x.archived_at);if(!samp)return toastMsg('找不到该样品');const st=get(s);st.tab='sample';go('productionSpecs');
 if(st.rows===null||st.error||st.loading)await refresh();
 if(!same(s)||route!=='productionSpecs')return;if(st.rows===null||st.error)return toastMsg('生产规格未能同步，请重试');
 if(st.rows.some(r=>r.sample_id===id&&!r.archived_at)&&!confirm('该样品已有生产档案，仍要创建新的打样档案吗？'))return;
 edit(undefined,false,'sample',samp);
}
window.supplySpecs={view,mount,refresh,add,edit,archive,editCard,archiveCard,viewRecord,printRecord,fromSample};
})();