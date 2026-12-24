/* Professional purchase contract, attached to existing Amazon Supply finished-goods POs. */
(function(){
'use strict';
const VERSION='20261224-a4document4';
const CONTRACT_CSS="\n*{box-sizing:border-box}\nhtml,body{margin:0;padding:0;color:#172332;font-family:\"Microsoft YaHei\",\"PingFang SC\",\"Noto Sans CJK SC\",Arial,sans-serif;background:#edf1f6}\nbutton,input,textarea{font:inherit}\n.contract-toolbar{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #dce3eb;display:flex;align-items:center;justify-content:space-between;padding:12px 20px;gap:12px;flex-wrap:wrap}\n.contract-toolbar-title strong{display:block;font-size:15px}.contract-toolbar-title small{display:block;font-size:11px;color:#64748b;margin-top:3px}\n.contract-actions{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.contract-btn{padding:8px 11px;background:#fff;color:#263449;border:1px solid #cfd8e3;border-radius:6px;cursor:pointer;font-size:12px;font-weight:600}.contract-btn.primary{background:#2158bd;border-color:#2158bd;color:#fff}.contract-btn:disabled{opacity:.55;cursor:wait}.contract-save-state,.contract-page-check{font-size:12px;color:#64748b}.contract-save-state.saved{color:#16764c}.contract-save-state.error,.contract-page-check.warn{color:#b42318}\n.contract-layout{display:grid;grid-template-columns:minmax(310px,380px) minmax(0,1fr);align-items:start;gap:20px;padding:20px}\n.contract-editor{background:#fff;border:1px solid #dde4ed;border-radius:8px;padding:16px;max-height:calc(100vh - 100px);position:sticky;top:80px;overflow:auto}\n.contract-editor h2{font-size:16px;margin:0 0 6px}.contract-editor p{font-size:12px;line-height:1.65;color:#64748b;margin:0 0 12px}.contract-editor h3{margin:16px 0 8px;font-size:13px;padding-top:12px;border-top:1px solid #e2e8f0}\n.contract-edit-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.contract-edit-fields label{min-width:0;font-size:12px;color:#43536a;display:block}.contract-edit-fields .wide{grid-column:1/-1}.contract-edit-fields input:not([type=checkbox]),.contract-edit-fields textarea{display:block;width:100%;border:1px solid #cfd8e3;border-radius:4px;padding:7px;margin-top:4px;color:#162337;background:white;font-size:12px;line-height:1.5;resize:vertical}.contract-checkbox{display:flex!important;align-items:center;gap:7px}.contract-editor-note{margin-top:10px!important}\n.contract-document-wrap{min-width:0;overflow:auto;padding:0 0 24px}.contract-paper{width:210mm;min-height:297mm;background:white;color:#111;padding:11mm 12mm;margin:0 auto;box-shadow:0 3px 16px #17233220;font-family:\"Microsoft YaHei\",\"SimSun\",\"Noto Sans CJK SC\",Arial,sans-serif;font-size:10pt;line-height:1.42;overflow-wrap:anywhere}\n.contract-paper header{text-align:center;border-bottom:1.4px solid #222;padding-bottom:2.5mm;margin-bottom:3mm}.contract-company{font-size:10pt;letter-spacing:.3px}.contract-document-title{font-size:19pt;font-weight:750;letter-spacing:1.3px;margin:1.5mm 0 0;line-height:1.25}\n.contract-head{margin-bottom:2.5mm}.contract-opening{font-size:9.5pt;text-indent:2em;line-height:1.5;margin-bottom:2mm}.contract-head-meta{display:grid;grid-template-columns:1fr 1fr;gap:1mm 5mm;font-size:9.5pt}.contract-head-meta>div{display:flex;gap:1mm;min-width:0}.contract-head-meta strong{flex-shrink:0}.contract-head-meta span{min-width:0;overflow-wrap:anywhere}\n.contract-section-title{font-size:10.5pt;margin:2.5mm 0 1.5mm;line-height:1.3;break-after:avoid;page-break-after:avoid}\n.contract-line-table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:9pt;line-height:1.3;border:1px solid #555}.contract-line-table th,.contract-line-table td{border:1px solid #777;padding:1.15mm 1mm;vertical-align:middle;overflow-wrap:anywhere}.contract-line-table th{background:#f2f4f6;font-weight:700;text-align:center;font-size:8.5pt}.contract-line-table td.center{text-align:center}.contract-line-table .money{text-align:right;font-variant-numeric:tabular-nums}.contract-line-table .sku{font-size:7pt;color:#444;margin-top:.6mm;overflow-wrap:anywhere}.contract-product-image{width:12mm;height:12mm;object-fit:contain;display:block;margin:auto}.contract-product-image-missing{font-size:7.5pt;color:#555}.contract-line-table tfoot{font-weight:bold}.contract-line-table tr{break-inside:avoid;page-break-inside:avoid}\n.contract-total-row{display:flex;align-items:baseline;justify-content:space-between;gap:2mm;flex-wrap:wrap;border:1px solid #777;border-top:0;padding:1.6mm 2mm;font-size:9pt}.contract-total-row strong{font-size:10pt}.contract-uppercase-row{display:flex;justify-content:space-between;gap:2mm;flex-wrap:wrap;padding:1.6mm 0;font-size:9.5pt;border-bottom:1px solid #aaa;margin-bottom:2mm}\n.contract-clauses{font-size:9.5pt;line-height:1.44}.contract-clause{margin:0 0 1mm;break-inside:avoid;page-break-inside:avoid;white-space:pre-wrap;overflow-wrap:anywhere}.contract-clause strong{margin-right:1.2mm;font-weight:700}\n.contract-signatures{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin-top:2.5mm;break-inside:avoid;page-break-inside:avoid}.party{position:relative;min-width:0;border:1px solid #777;padding:2.5mm;min-height:29mm;font-size:9pt;line-height:1.45}.party h4{font-size:10pt;margin:0 0 1.5mm;padding-bottom:1mm;border-bottom:1px solid #bbb}.contract-party-detail{display:flex;gap:1mm;margin:0 0 .6mm;min-width:0}.contract-party-detail label{flex-shrink:0;white-space:nowrap;font-weight:600}.contract-party-detail span{min-width:0;overflow-wrap:anywhere}.contract-signature-bottom{margin-top:3.5mm;min-height:9mm}.contract-stamp{position:absolute;bottom:1.5mm;right:2mm;width:29mm;height:29mm;object-fit:contain;pointer-events:none}.contract-print-note{font-size:8pt;color:#444;margin:2mm 0 0;line-height:1.4}.preview-only .contract-editor{display:none}.preview-only .contract-layout{grid-template-columns:1fr}\n@media(max-width:1050px){.contract-layout{grid-template-columns:1fr}.contract-editor{position:static;max-height:50vh}.contract-toolbar{position:relative}.contract-document-wrap{overflow:auto}.contract-paper{margin:0 auto}}\n@page{size:A4 portrait;margin:11mm 12mm}\n@media print{\n html,body{background:white!important;margin:0!important;padding:0!important;height:auto!important;overflow:visible!important}\n .contract-toolbar,.contract-editor,.contract-print-frame{display:none!important}\n .contract-layout,.contract-document-wrap{display:block!important;padding:0!important;margin:0!important;width:auto!important;overflow:visible!important}\n .contract-paper{width:auto!important;min-height:0!important;height:auto!important;margin:0!important;padding:0!important;box-shadow:none!important;overflow:visible!important;color:#000!important}\n .contract-line-table thead{display:table-header-group}.contract-line-table tfoot{display:table-row-group}\n .contract-line-table th{background:#f2f4f6!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}\n .contract-head,.contract-total-row,.contract-uppercase-row{break-inside:avoid;page-break-inside:avoid}\n}\n\n.contract-parties-info{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid #777;margin:2mm 0;font-size:8.8pt;line-height:1.35;break-inside:avoid}.contract-parties-info>div{min-width:0;padding:2mm}.contract-parties-info>div+div{border-left:1px solid #777}.contract-parties-info h4,.contract-bank h4{font-size:10pt;margin:0 0 1.2mm;padding-bottom:1mm;border-bottom:1px solid #aaa}.contract-parties-info .contract-party-detail{margin:0 0 .4mm}.contract-draft{font-size:8pt;color:#a4261b;margin:1mm 0 0}.contract-product-image{width:21mm;height:21mm}.contract-line-table td{padding:1mm .8mm}.contract-line-table .sku{font-size:6.8pt}.contract-spec-note{display:flex;gap:2mm;align-items:center;border:1px solid #888;padding:1.5mm;margin:1.5mm 0;font-size:9pt;break-inside:avoid}.contract-size-chart{max-width:52mm;max-height:27mm;object-fit:contain}.contract-bank{display:grid;grid-template-columns:1fr 1fr;gap:.8mm 3mm;border:1px solid #777;padding:2mm;margin-top:2mm;font-size:9pt;break-inside:avoid}.contract-bank h4{grid-column:1/-1}.contract-bank .contract-party-detail{margin:0}.contract-bank .contract-party-detail:last-child{grid-column:auto}.pay-row{font-size:9pt}.contract-signatures .party{min-height:32mm}.contract-clauses{line-height:1.4}.contract-signature-bottom{min-height:13mm}@media print{.contract-draft{color:#555!important}.contract-product-image{max-height:21mm}.contract-parties-info,.contract-bank,.contract-spec-note{break-inside:avoid;page-break-inside:avoid}}";
const fields=[
  ['contract_no','合同编号'],['contract_title','合同名称'],['sign_date','签约日期'],['sign_location','签约地点'],
  ['buyer_company','需方公司'],['buyer_address','需方地址'],['buyer_phone','需方电话'],['buyer_representative','需方代表'],['buyer_email','需方邮箱'],['buyer_fax','需方传真'],
  ['supplier_company','供方公司'],['supplier_address','供方地址'],['supplier_phone','供方电话'],['supplier_representative','供方代表'],
  ['supplier_website','供方网址'],['supplier_email','供方邮箱'],['supplier_fax','供方传真'],['supplier_bank','供方开户行'],['supplier_account_name','供方收款人'],['supplier_account','供方收款账号'],['supplier_bank_type','账户类型'],
  ['delivery_address','交货地点'],['delivery_terms','交货期限/起算条件'],['transport_terms','运输方式及费用'],['payment_terms','付款时间与方式'],['deposit_percent','定金比例（%）'],['deposit_due','定金付款节点'],['balance_due','尾款付款节点'],['price_basis','价格及税费口径'],['size_chart_url','尺码表图片网址'],['size_chart_note','尺寸/样品备注'],
  ['quality_terms','质量标准'],['packaging_terms','包装及标识'],['acceptance_terms','检验与验收'],
  ['supplier_liability','供方责任'],['buyer_liability','需方责任'],['invoice_terms','单据及发票'],
  ['amendment_terms','合同变更'],['dispute_terms','争议解决'],['other_terms','其他条款'],
  ['signed_on_buyer','需方签署日期'],['signed_on_supplier','供方签署日期'],['sign_note','附件及补充约定']
];
const groups=[
 ['合同信息',['contract_no','contract_title','sign_date','sign_location']],
 ['需方（采购方）',['buyer_company','buyer_address','buyer_phone','buyer_representative','buyer_email','buyer_fax']],
 ['供方（供应商）',['supplier_company','supplier_address','supplier_phone','supplier_representative','supplier_website','supplier_email','supplier_fax','supplier_bank','supplier_account_name','supplier_account','supplier_bank_type']],
 ['交付与付款',['delivery_address','delivery_terms','transport_terms','payment_terms','deposit_percent','deposit_due','balance_due','price_basis','size_chart_url','size_chart_note']],
 ['质量、责任与其他合同条款',['quality_terms','packaging_terms','acceptance_terms','supplier_liability','buyer_liability','invoice_terms','amendment_terms','dispute_terms','other_terms']],
 ['签署信息',['signed_on_buyer','signed_on_supplier','sign_note']]
];
const multi=new Set(['transport_terms','payment_terms','quality_terms','packaging_terms','acceptance_terms','supplier_liability','buyer_liability','invoice_terms','amendment_terms','dispute_terms','other_terms','sign_note']);
const wide=new Set(['buyer_company','buyer_address','supplier_company','supplier_address','supplier_bank','supplier_account','delivery_address','contract_title']);
const escapeText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cleanCurrency=n=>'¥'+(Number(n)||0).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
const readDate=s=>String(s||'').slice(0,10);
const dateCN=v=>{const m=readDate(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[1]+'年'+Number(m[2])+'月'+Number(m[3])+'日':String(v||'')};
const currencyUpper=v=>{
 const n=Math.round(Number(v)*100);
 if(!Number.isSafeInteger(n)||n<0)return '待确认';
 const digits='零壹贰叁肆伍陆柒捌玖',small=['','拾','佰','仟'],large=['','万','亿','兆'];
 let integer=Math.floor(n/100), result='', groups=[], gap=false;
 do{groups.push(integer%10000);integer=Math.floor(integer/10000)}while(integer);
 for(let k=groups.length-1;k>=0;k--){
  const g=groups[k];if(!g){if(result)gap=true;continue}
  if(result&&(gap||g<1000))result+='零';gap=false;
  let part='',zero=false;
  for(let j=3;j>=0;j--){const d=Math.floor(g/10**j)%10;if(d){if(zero&&part)part+='零';part+=digits[d]+small[j];zero=false}else if(part)zero=true}
  result+=part+large[k];
 }
 const jiao=Math.floor(n%100/10),fen=n%10;
 result=(result||'零')+'元';
 if(!jiao&&!fen)return result+'整';
 if(jiao)result+=digits[jiao]+'角';else if(fen)result+='零';
 if(fen)result+=digits[fen]+'分';
 return result;
};
async function getJSON(url,options){
  // Use the store-aware Supabase API for records, never fetch Cloudflare D1 directly.
  if(String(url).startsWith('/api/') && typeof api==='function')return api(String(url).slice(4),options||{});
  const response=await fetch(url,{cache:'no-store',...options});
  const body=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(body.error||'云端请求失败（HTTP '+response.status+'）');
  return body;
}
function defaults(order,profile,vendor={}){
  const day=readDate(order.order_date)||'';
  return {
    contract_no:'CGHT-'+String(order.order_no||'').replace(/^PO-/,''),
    contract_title:'出口产品购货合同',sign_date:day,sign_location:'',
    buyer_company:profile.company_name||'义乌市时盈电子商务有限公司',
    buyer_address:profile.address||'',buyer_phone:profile.phone||'',buyer_representative:profile.representative||'',buyer_email:profile.email||'',buyer_fax:profile.fax||'',
    supplier_company:order.supplier_name||vendor.company_name||'',supplier_address:order.company_address||vendor.company_address||'',
    supplier_phone:order.supplier_phone||vendor.phone||'',supplier_representative:order.supplier_contact||vendor.contact_name||'',
    supplier_website:order.supplier_website||vendor.website||'',supplier_email:order.supplier_email||vendor.email||'',supplier_fax:vendor.fax||'',
    supplier_bank:order.bank_name||vendor.bank_name||'',supplier_account_name:order.account_name||vendor.account_name||'',supplier_account:order.bank_account||vendor.bank_account||'',supplier_bank_type:order.bank_type||vendor.bank_type||'',
    delivery_address:'',delivery_terms:'',deposit_percent:'',deposit_due:'',balance_due:'',price_basis:'货款按未税双价计算，运费单列；税票及其他费用以双方明确约定为准。',size_chart_url:'',size_chart_note:'',
    transport_terms:'货物运输方式、运费承担、运输保险及风险转移，以双方书面确认的发货安排为准。',
    payment_terms:order.payment_terms||'待双方书面确认付款比例、付款节点、收款账户及付款条件。',
    quality_terms:'按双方确认的样品、产品规格、技术要求和适用的产品质量标准生产。供方应对交付产品的质量负责。',
    packaging_terms:'内外包装、标签、条码、装箱数量和印刷样稿，以双方最终确认的包装文件为准；费用承担由双方书面约定。',
    acceptance_terms:'需方按双方确认的产品规格、数量及质量要求验收；如发现数量短缺、规格不符或质量问题，双方应及时核实并协商退换、补货或其他处理方式。',
    supplier_liability:'供方应按约定时间、质量和数量交货。因供方原因发生延期、缺货或质量问题，应及时采取合理补救措施，并依法承担相应责任。',
    buyer_liability:'需方应及时确认生产资料、指定收货安排并按约定付款；因需方变更产品或交付要求而产生的影响，由双方书面协商处理。',
    invoice_terms:'送货单、出库单、检验资料及发票类型、含税方式、税率和开票时间，以双方明确的书面约定为准。',
    amendment_terms:'合同变更、解除或补充，应经双方协商一致并以书面方式确认；双方最后确认的书面文件可作为本合同附件。',
    dispute_terms:'履行本合同发生争议，双方先协商解决；协商不成时，依法向有管辖权的人民法院提起诉讼。',
    other_terms:'本合同一式两份，供需双方各执一份。双方签字或依法加盖印章后生效；电子签署及其他签订方式按适用法律及双方约定办理。',
    signed_on_buyer:'',signed_on_supplier:'',sign_note:'',
    show_buyer_stamp:!!profile.has_stamp,
    stamp_choice_confirmed:false
  };
}
function safeProductImage(value){
  const str=String(value||'').trim();
  // Product gallery images are served from /api/image/<KV key>, singular.
  // Keep the URL unchanged so the existing Cloudflare image endpoint can serve it.
  if(/^https:\/\//i.test(str)||str.startsWith('/api/image/')||str.startsWith('/api/images/'))return str;
  return '';
}
function contractMissing(f,order){
 const required=[['contract_no','合同编号'],['sign_date','签约日期'],['sign_location','签约地点'],['buyer_company','甲方名称'],['buyer_address','甲方地址'],['buyer_phone','甲方电话'],['buyer_representative','甲方联系人'],['supplier_company','乙方名称'],['supplier_address','乙方地址'],['supplier_phone','乙方电话'],['supplier_representative','乙方联系人'],['delivery_address','交货地点'],['payment_terms','付款条件'],['supplier_account_name','收款人'],['supplier_bank','开户行'],['supplier_account','账号']];
 const missing=required.filter(([k])=>!String(f[k]??'').trim()||(k==='payment_terms'&&String(f[k]).startsWith('待双方'))).map(x=>x[1]);
 if(!order.expected_date&&!f.delivery_terms)missing.push('交货日期/期限');
 if(String(f.deposit_percent??'').trim()!==''){const n=Number(f.deposit_percent);if(!Number.isFinite(n)||n<0||n>100||!f.deposit_due||!f.balance_due)missing.push('定金尾款比例或节点')}
 return missing;
}
function renderContract(order,profile,f){
  const cents=n=>Math.round((Number(n)||0)*100+1e-7);
  const subtotal=(order.items||[]).reduce((sum,item)=>sum+cents(Number(item.quantity||0)*Number(item.unit_price||0)),0)/100;
  const freight=cents(order.shipping_fee)/100,total=cents(subtotal+freight)/100,totalQty=(order.items||[]).reduce((s,x)=>s+Number(x.quantity||0),0);
  const value=v=>String(v??'').trim()||'待确认';
  const colLabel=(label,text)=>'<div class="contract-party-detail"><label>'+escapeText(label)+'</label><span>'+escapeText(value(text))+'</span></div>';
  const deposit=String(f.deposit_percent??'').trim(),ratio=Number(deposit),hasPlan=deposit!==''&&Number.isFinite(ratio)&&ratio>=0&&ratio<=100;
  const depositCents=hasPlan?Math.round(cents(total)*ratio/100):0,balanceCents=cents(total)-depositCents;
  const paymentRows=hasPlan?'<tr class="pay-row"><td colspan="7">'+escapeText(deposit)+'% 定金 · '+escapeText(value(f.deposit_due))+'</td><td></td><td class="money">'+cleanCurrency(depositCents/100)+'</td></tr><tr class="pay-row"><td colspan="7">'+escapeText(Math.round((100-ratio)*100)/100)+'% 尾款 · '+escapeText(value(f.balance_due))+'</td><td></td><td class="money">'+cleanCurrency(balanceCents/100)+'</td></tr>':'<tr class="pay-row"><td colspan="9">定金 / 尾款：待双方确认付款比例及节点</td></tr>';
  const chart=safeProductImage(f.size_chart_url);
  const missing=contractMissing(f,order);
  const pair=(title,name,rep,date,stamp)=>
   '<div class="party"><h4>'+title+'</h4>'+colLabel('单位名称：',name)+colLabel('委托代表：',rep)+colLabel('签署日期：',dateCN(date))+'<div class="contract-signature-bottom">签字 / 盖章：</div>'+
   (stamp?'<img class="contract-stamp" alt="甲方已上传的公章" src="'+escapeText(profile.stamp_url||('/api/material-contract-profile/stamp?v='+VERSION))+'">':'')+'</div>';
  const partyInfo='<div class="contract-parties-info"><div><h4>甲方（需方 / 采购方）</h4>'+
  colLabel('公司名称：',f.buyer_company)+colLabel('联系人：',f.buyer_representative)+colLabel('电话：',f.buyer_phone)+colLabel('邮箱：',f.buyer_email)+colLabel('传真：',f.buyer_fax)+colLabel('地址：',f.buyer_address)+'</div>'+
  '<div><h4>乙方（供方 / 供应商）</h4>'+colLabel('公司名称：',f.supplier_company)+colLabel('联系人：',f.supplier_representative)+colLabel('电话：',f.supplier_phone)+colLabel('邮箱：',f.supplier_email)+colLabel('网址：',f.supplier_website)+colLabel('传真：',f.supplier_fax)+colLabel('地址：',f.supplier_address)+'</div></div>';
  const clauses=[
    ['二、质量标准、验收方法',f.quality_terms+'\n'+f.acceptance_terms],
    ['三、包装要求及费用负担',f.packaging_terms],
    ['四、收货单位及交付地点',f.delivery_address||'交付地点待双方书面确认。'],
    ['五、运输方式及费用负担',f.transport_terms],
    ['六、付款时间及付款方式',f.payment_terms+(hasPlan?'；定金 '+deposit+'%，'+value(f.deposit_due)+'；尾款 '+(Math.round((100-ratio)*100)/100)+'%，'+value(f.balance_due):'')],
    ['七、供方经济责任',f.supplier_liability],
    ['八、需方经济责任',f.buyer_liability],
    ['九、交付文件及发票',f.invoice_terms],
    ['十、合同变更与解除',f.amendment_terms],
    ['十一、争议解决',f.dispute_terms],
    ['十二、其他条款及补充说明',f.other_terms+(f.sign_note?'\n补充约定：'+f.sign_note:'')]
  ];
  // Group adjacent identical model/name/color/image; merge the photo only, retain every actual SKU and size.
  const groupsOfItems=[];
  for(const item of order.items||[]){
    const image=safeProductImage(item.resolved_image_url)||safeProductImage(item.image_url)||safeProductImage(item.resolved_parent_image_url)||safeProductImage(item.parent_image_url);
    const mdl=String(item.internal_code||'').split('-')[0],name=item.product_name||item.name||'',color=item.color||'';
    const key=JSON.stringify([mdl,name,color,image]);let g=groupsOfItems[groupsOfItems.length-1];
    if(!g||g.key!==key||g.items.length>=5){g={key,mdl,name,color,image,items:[]};groupsOfItems.push(g)}
    g.items.push(item);
  }
  let seq=0;
  const items=groupsOfItems.map(g=>g.items.map((item,j)=>{
    const first=j===0,span=g.items.length;
    return '<tr><td class="center">'+(++seq)+'</td>'+
      (first?'<td rowspan="'+span+'" class="center contract-product-image-cell">'+(g.image?'<img class="contract-product-image" loading="eager" src="'+escapeText(g.image)+'" alt="'+escapeText(g.name+' '+g.color)+'产品图">':'<span class="contract-product-image-missing">待上传</span>')+'</td>':'')+
      '<td>'+escapeText(value(g.name))+'</td><td>'+escapeText(value(g.mdl))+'<div class="sku">'+escapeText(item.sku||'')+'</div></td><td class="center">'+escapeText(value(g.color))+'</td><td class="center">'+escapeText(value(item.size))+'</td><td class="money">'+Number(item.quantity||0).toLocaleString('zh-CN')+'</td><td class="money">'+cleanCurrency(item.unit_price)+'</td><td class="money">'+cleanCurrency(cents(Number(item.quantity||0)*Number(item.unit_price||0))/100)+'</td></tr>'
  }).join('')).join('');
  return '<header><div class="contract-company">'+escapeText(f.buyer_company||'需方单位')+'</div>'+
    '<h1 class="contract-document-title">'+escapeText(f.contract_title||'出口产品购货合同')+'</h1>'+(missing.length?'<div class="contract-draft">草稿 · 待确认：'+escapeText(missing.join('、'))+'</div>':'')+'</header>'+
    '<div class="contract-head"><div class="contract-opening">根据《中华人民共和国民法典》及其他适用法律法规，供需双方本着平等、自愿和诚实信用原则，经友好协商，就下列产品采购事宜签订本合同，双方共同遵守。</div>'+
    '<div class="contract-head-meta">'+
    '<div><strong>合同编号：</strong><span>'+escapeText(f.contract_no)+'</span></div>'+
    '<div><strong>签约日期：</strong><span>'+escapeText(dateCN(f.sign_date))+'</span></div>'+
    '<div><strong>签约地点：</strong><span>'+escapeText(f.sign_location||'待双方确认')+'</span></div>'+
    '<div><strong>采购单号：</strong><span>'+escapeText(order.order_no||'')+'</span></div></div></div>'+
    partyInfo+'<h3 class="contract-section-title">一、品名、规格、数量、金额、交货日期</h3>'+
    '<table class="contract-line-table"><colgroup><col style="width:5%"><col style="width:15%"><col style="width:14%"><col style="width:14%"><col style="width:9%"><col style="width:8%"><col style="width:11%"><col style="width:11%"><col style="width:13%"></colgroup>'+
    '<thead><tr><th>编号</th><th>图片</th><th>品名</th><th>型号 / SKU</th><th>颜色</th><th>尺码</th><th>数量（双）</th><th>未税双价<br>（RMB）</th><th>未税金额<br>（RMB）</th></tr></thead>'+
    '<tbody>'+items+'</tbody><tfoot><tr><td colspan="6">货款合计（未税）</td><td class="money">'+totalQty.toLocaleString('zh-CN')+'</td><td></td><td class="money">'+cleanCurrency(subtotal)+'</td></tr><tr><td colspan="8">运费</td><td class="money">'+cleanCurrency(freight)+'</td></tr><tr><td colspan="8">采购总额（人民币；含运费）</td><td class="money">'+cleanCurrency(total)+'</td></tr>'+paymentRows+'</tfoot></table>'+
    '<div class="contract-total-row"><span>预计交货日期：'+escapeText(dateCN(order.expected_date)||'待双方确认')+'</span><span>交货期限：'+escapeText(value(f.delivery_terms))+'</span></div>'+
    '<div class="contract-uppercase-row"><span>采购总额（人民币大写，含运费）：<strong>'+escapeText(currencyUpper(total))+'</strong></span><span>小写：<strong>'+cleanCurrency(total)+'</strong></span></div>'+
    '<div class="contract-spec-note">'+(chart?'<img class="contract-size-chart" alt="尺码参考图" src="'+escapeText(chart)+'">':'')+'<div><b>价格口径：</b>'+escapeText(value(f.price_basis))+'<br><b>尺寸及样品：</b>'+escapeText(value(f.size_chart_note))+'</div></div>'+
    '<div class="contract-clauses">'+clauses.map(([name,value])=>
      '<div class="contract-clause"><strong>'+escapeText(name)+'</strong><span>'+escapeText(value)+'</span></div>'
    ).join('')+'</div>'+
    '<div class="contract-bank"><h4>供方收款信息（付款前请核对）</h4>'+colLabel('收款人：',f.supplier_account_name)+colLabel('开户银行：',f.supplier_bank)+colLabel('银行账号：',f.supplier_account)+colLabel('账户类型：',f.supplier_bank_type)+'</div>'+
    '<div class="contract-signatures">'+
    pair('甲方（需方）',f.buyer_company,f.buyer_representative,f.signed_on_buyer,profile.has_stamp&&f.show_buyer_stamp&&!missing.length)+
    pair('乙方（供方）',f.supplier_company,f.supplier_representative,f.signed_on_supplier,false)+
    '</div>'+
    '<p class="contract-print-note">本合同与采购单及双方确认的样品、技术文件、包装资料和补充协议共同使用；具体签署内容以双方最终确认的文件为准。</p>';
}
function formMarkup(f,profile){
  return '<h2>专业购货合同 · 编辑</h2><p>填写或修改条款，右侧 A4 预览会同步更新。保存后可在其他设备读取相同合同。</p>'+
  groups.map(([group,keys])=>
    '<h3>'+escapeText(group)+'</h3><div class="contract-edit-fields">'+keys.map(key=>{
      const info=fields.find(x=>x[0]===key),title=info?.[1]||key;
      return '<label class="'+(wide.has(key)||multi.has(key)?'wide':'')+'">'+escapeText(title)+
        (multi.has(key)?
          '<textarea data-field="'+key+'" rows="'+(key==='other_terms'?4:3)+'">'+escapeText(f[key]||'')+'</textarea>':
          '<input data-field="'+key+'" value="'+escapeText(f[key]||'')+'">')+'</label>'
    }).join('')+'</div>'
  ).join('')+
  '<h3>付款方案</h3><button class="contract-btn" type="button" id="contractPaymentPreset">套用参考：30% 定金 / 70% 尾款</button><p class="contract-editor-note">仅在双方确认该付款方案后使用，金额自动按采购总额拆分。</p>'+
  '<h3>公章及合同保存</h3><div class="contract-edit-fields">'+
    '<label class="contract-checkbox wide"><input type="checkbox" data-field="show_buyer_stamp" '+(f.show_buyer_stamp?'checked':'')+' '+(profile.has_stamp?'':'disabled')+'>'+
    '<span>打印显示已上传的甲方真实公章'+(profile.has_stamp?'':'（尚未上传）')+'</span></label></div>'+
    '<p class="contract-editor-note">合同金额和产品明细直接读取采购单，不在合同里单独改价。未税单价、运费、交期等如需变更，请先核对原采购单。合同涉及法律责任，签署前应由双方审阅确认。</p>';
}
async function loadContract(id,windowHandle){
  const base='/api/purchase-orders/'+encodeURIComponent(id);
  const [order,contract,profResponse]=await Promise.all([
    getJSON(base),getJSON(base+'/contract'),
    getJSON('/api/material-contract-profile').catch(()=>({profile:{}}))
  ]);
  const profile=profResponse.profile||{};
  const storedFields=contract.fields||{};
  const vendor=order.supplier_id?await getJSON('/api/suppliers/'+encodeURIComponent(order.supplier_id)).catch(()=>({})):{};
  const fieldsValue=Object.assign(defaults(order,profile,vendor),storedFields);
  // Apply a recorded purchase payment plan only to an unsaved contract; never silently overwrite a saved agreement.
  if(!contract.saved&&!String(fieldsValue.deposit_percent??'').trim()){try{const p=await window.__supplyDB.from('supply_po_payment_plans').select('deposit_rate').eq('order_id',id).maybeSingle();if(!p.error&&p.data)fieldsValue.deposit_percent=String(p.data.deposit_rate)}catch(_){}}
  // Earlier saved drafts always defaulted to 'no stamp'. Show an authorized saved stamp
  // unless the user explicitly opts out in the upgraded editor.
  if(profile.has_stamp && storedFields.show_buyer_stamp===false && storedFields.stamp_choice_confirmed!==true)
    fieldsValue.show_buyer_stamp=true;
  if(!profile.has_stamp)fieldsValue.show_buyer_stamp=false;
  const w=windowHandle;
  if(w.closed)return;
  // Inline the document stylesheet; GitHub Pages is hosted under /picture/, not the domain root.
  const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><base href="'+escapeText(location.href)+'">'+
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeText(fieldsValue.contract_no)+' 出口产品购货合同</title>'+
    '<style>'+CONTRACT_CSS+'</style></head><body>'+
    '<div class="contract-toolbar"><div class="contract-toolbar-title"><strong>出口产品购货合同 · '+escapeText(order.order_no)+'</strong>'+
    '<small>编辑与打印独立 · 打印仅包含正式合同</small></div>'+
    '<div class="contract-actions"><span class="contract-save-state '+(contract.saved?'saved':'')+'" id="contractSaveStatus">'+(contract.saved?'已读取云端合同':'尚未保存合同')+'</span>'+
    '<span class="contract-page-check" id="contractPageCheck">A4 纵向 · 自动分页</span>'+
    '<button id="contractShowPreview" class="contract-btn" type="button">只看 A4</button>'+
    '<button id="contractSave" class="contract-btn" type="button">保存到云端</button>'+
    '<button id="contractPrint" class="contract-btn primary" type="button">A4 打印 / 保存 PDF</button>'+
    '<button id="contractClose" class="contract-btn" type="button">关闭</button></div></div>'+
    '<div class="contract-layout"><aside class="contract-editor" id="contractEditor">'+formMarkup(fieldsValue,profile)+'</aside>'+
    '<div class="contract-document-wrap"><article class="contract-paper" id="contractPaper">'+renderContract(order,profile,fieldsValue)+'</article></div></div>'+
    '</body></html>';
  w.document.open();w.document.write(html);w.document.close();
  const doc=w.document,saveStatus=doc.getElementById('contractSaveStatus');
  const schedulePageCheck=()=>{
    const label=doc.getElementById('contractPageCheck');
    if(!label)return;
    label.textContent='A4 纵向 · 内容过长自动分页';
  };
  const refresh=()=>{
    doc.getElementById('contractPaper').innerHTML=renderContract(order,profile,fieldsValue);
    doc.title=(fieldsValue.contract_no||order.order_no)+' 出口产品购货合同';
    saveStatus.textContent='有未保存修改';saveStatus.className='contract-save-state';
    schedulePageCheck();
  };
  doc.querySelectorAll('[data-field]').forEach(input=>{
    input.addEventListener('input',()=>{
      const name=input.dataset.field;
      fieldsValue[name]=input.type==='checkbox'?input.checked:input.value;
      if(name==='show_buyer_stamp')fieldsValue.stamp_choice_confirmed=true;
      refresh();
    });
  });
  doc.getElementById('contractPaymentPreset').addEventListener('click',()=>{if(!w.confirm('按参考合同填入30%定金、70%尾款（生产前/发货前）？请先确认双方约定。'))return;Object.assign(fieldsValue,{deposit_percent:'30',deposit_due:'生产前',balance_due:'发货前',payment_terms:'30%定金于生产前支付，70%尾款于发货前支付。'});for(const key of ['deposit_percent','deposit_due','balance_due','payment_terms'])doc.querySelector('[data-field="'+key+'"]').value=fieldsValue[key];refresh()});
  const persist=async()=>{
    const save=doc.getElementById('contractSave'),print=doc.getElementById('contractPrint');
    save.disabled=true;print.disabled=true;saveStatus.textContent='正在保存云端合同…';
    try{
      const result=await getJSON(base+'/contract',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({fields:fieldsValue})});
      saveStatus.textContent='✓ 云端已保存'+(result.updated_at?' · '+result.updated_at.replace('T',' ').slice(0,19):'');
      saveStatus.className='contract-save-state saved';
      return true;
    }catch(e){
      saveStatus.textContent='保存失败：'+e.message;saveStatus.className='contract-save-state error';
      return false;
    }finally{save.disabled=false;print.disabled=false}
  };
  doc.getElementById('contractSave').addEventListener('click',persist);
  doc.getElementById('contractPrint').addEventListener('click',async()=>{
    if(!(await persist())){
      if(!w.confirm('合同尚未保存到云端。仍要打印当前草稿吗？'))return;
    }
    const missing=contractMissing(fieldsValue,order);
    if(missing.length&&!w.confirm('以下关键合同信息尚未填写或确认：'+missing.join('、')+'。继续打印只生成标注为草稿的合同，不显示公章。是否继续？'))return;
    // Print only the generated contract, never the editing interface.
    const frame=doc.createElement('iframe');frame.className='contract-print-frame';
    frame.setAttribute('title','A4 合同打印文档');
    frame.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;opacity:0;pointer-events:none';
    doc.body.appendChild(frame);
    const printDoc=frame.contentDocument,printWin=frame.contentWindow;
    printDoc.open();printDoc.write('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><base href="'+escapeText(location.href)+'"><title>'+escapeText(fieldsValue.contract_no)+' '+escapeText(fieldsValue.contract_title)+'</title><style>'+CONTRACT_CSS+'</style></head><body><article class="contract-paper">'+renderContract(order,profile,fieldsValue)+'</article></body></html>');printDoc.close();
    const waitImages=()=>Promise.all([...printDoc.images].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true})})));
    await Promise.race([Promise.all([printDoc.fonts?.ready||Promise.resolve(),waitImages()]),new Promise(resolve=>setTimeout(resolve,5000))]);
    const broken=[...printDoc.querySelectorAll('.contract-product-image')].filter(img=>!img.complete||!img.naturalWidth);
    broken.forEach(img=>{const span=printDoc.createElement('span');span.className='contract-product-image-missing';span.textContent='图片未加载';img.replaceWith(span)});
    if(broken.length&&!w.confirm('有 '+broken.length+' 张商品图片未加载，继续打印将明确标记。是否继续？')){frame.remove();return}
    const stamp=printDoc.querySelector('.contract-stamp');
    if(stamp&&(!stamp.complete||!stamp.naturalWidth)){frame.remove();w.alert('公章未成功加载，请重新打开合同或取消显示公章后再打印。');return}
    printWin.addEventListener('afterprint',()=>frame.remove(),{once:true});
    printWin.focus();printWin.print();
  });
  doc.getElementById('contractShowPreview').addEventListener('click',()=>{
    const active=doc.body.classList.toggle('preview-only');
    doc.getElementById('contractShowPreview').textContent=active?'显示编辑区':'只看 A4';
  });
  doc.getElementById('contractClose').addEventListener('click',()=>w.close());
  if(doc.fonts?.ready)doc.fonts.ready.then(schedulePageCheck);
  else schedulePageCheck();
}
window.openProfessionalPurchaseContract=function(id){
  const popup=window.open('','_blank','width=1380,height=900');
  if(!popup){alert('请允许弹出窗口，以打开专业采购合同');return}
  popup.document.write('<!doctype html><meta charset="utf-8"><p style="font:14px Microsoft YaHei,Arial;padding:28px;color:#526783">正在读取采购单、供应商信息及云端合同…</p>');
  loadContract(id,popup).catch(err=>{
    if(popup.closed)return;
    popup.document.body.innerHTML='<p style="font:14px Microsoft YaHei,Arial;padding:30px;color:#b42318">合同打开失败：'+escapeText(err.message)+'</p>';
  });
};
// Keep the ordinary purchase-order PDF available; route “采购合同” to this professional template.
window.previewPurchaseContract=window.openProfessionalPurchaseContract;
})();