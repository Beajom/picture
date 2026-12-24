/* OUTBOUND_DUAL_XLSX_IMPORT_V1
 * Offline-capable, browser-native XLSX reader for two specific logistics sources:
 * - Amazon Send to Amazon "Create workflow – template"
 * - Freight forwarder packing list sheet "模板"
 * Stages outbound rows only. Never writes inventory or uploads source files.
 */
(function(){
'use strict';
const sourceLabel='Excel 智能识别';
const MAX_ZIP=20*1024*1024,MAX_ENTRY=12*1024*1024;
const $=q=>document.querySelector(q);
const qAll=(root,q)=>[...root.querySelectorAll(q)];
const safe=t=>esc(String(t??''));
const str=t=>String(t??'').trim();
const num=t=>Number(t);
const number=t=>Number.isFinite(num(t))?num(t):0;
const normSKU=t=>str(t).toUpperCase().replace(/\s/g,'').replace(/[–—−]/g,'-');
const MAX_ROWS=120;
let importState={unmatched:[],warnings:[],active:false};
let stagedFiles={amazon:null,freight:null};
let isStaging=false;
const recognizedKind=book=>{
  if(book.sheets.includes('Create workflow – template'))return 'amazon';
  if(book.sheets.includes('模板'))return 'freight';
  return null;
};
const formatFileSize=size=>size>=1048576?(size/1048576).toFixed(1)+' MB':Math.max(1,Math.round(size/1024))+' KB';
function renderStagedFiles(){
  for(const kind of ['amazon','freight']){
    const slot=$('#outxlsx-slot-'+kind),status=$('#outxlsx-file-'+kind);
    const staged=stagedFiles[kind];
    if(slot)slot.classList.toggle('has-file',!!staged);
    if(status)status.textContent=staged?'✓ '+staged.file.name+' · '+formatFileSize(staged.file.size):
      kind==='amazon'?'待添加亚马逊 SKU 发货模板':'待添加货代装箱表';
  }
  const panel=$('#outxlsx-panel');
  if(panel)panel.classList.toggle('files-ready',!!(stagedFiles.amazon&&stagedFiles.freight));
}
function setImportError(message){
  const status=$('#outxlsx-status');if(status)status.textContent=message;
  const result=$('#outxlsx-result');
  if(result){result.hidden=false;result.textContent=message;result.classList.add('outxlsx-needs-check')}
}
async function stageFiles(files){
  const list=Array.from(files||[]).filter(Boolean);
  if(!list.length)return;
  if(isStaging){setImportError('正在读取文件，请完成本次识别后再拖入。');return}
  isStaging=true;
  const panel=$('#outxlsx-panel'),button=$('#outxlsx-run');
  if(button)button.disabled=true;
  if(panel)panel.classList.add('is-processing');
  try{
    if(list.length>2)throw Error('一次最多拖入两份表格：亚马逊模板和货代表。');
    const pairs=await Promise.all(list.map(async file=>{
      if(!/\.xlsx$/i.test(file.name))throw Error('只支持 .xlsx 格式：'+file.name);
      const book=await parseWorkbook(file);
      const kind=recognizedKind(book);
      if(!kind)throw Error('无法判断 '+file.name+' 的类型。需要包含「Create workflow – template」或「模板」工作表。');
      return {kind,file,book};
    }));
    if(new Set(pairs.map(x=>x.kind)).size!==pairs.length)
      throw Error('拖入的两份表格属于同一种类型，请分别使用一份亚马逊模板和一份货代表。');
    // Stage only after all supplied files are successfully validated.
    for(const entry of pairs)stagedFiles[entry.kind]={file:entry.file,book:entry.book};
    renderStagedFiles();
    const status=$('#outxlsx-status');
    if(status)status.textContent='已识别 '+pairs.map(x=>x.kind==='amazon'?'亚马逊模板':'货代表').join('、')+
      (stagedFiles.amazon&&stagedFiles.freight?'，正在自动填写出库单…':'；再拖入另一份表格即可自动填写。');
    if(stagedFiles.amazon&&stagedFiles.freight){
      const result=$('#outxlsx-result');if(result)result.hidden=false;
      await importBoth();
    }
  }catch(err){
    setImportError('识别失败：'+err.message+'。请重新拖入正确的 Excel 文件（不会扣库存）。');
  }finally{
    isStaging=false;
    if(button)button.disabled=false;
    if(panel)panel.classList.remove('is-processing','is-dragging');
  }
}
function enableDropArea(){
  const panel=$('#outxlsx-panel'),zone=$('#outxlsx-dropzone'),picker=$('#outxlsx-dnd-picker');
  if(!panel||!zone||!picker)return;
  renderStagedFiles();
  zone.addEventListener('click',event=>{
    if(event.target.closest('button,input,label'))return;
    picker.click();
  });
  zone.addEventListener('keydown',event=>{
    if((event.key==='Enter'||event.key===' ')&&event.target===zone){
      event.preventDefault();picker.click();
    }
  });
  $('#outxlsx-choose').addEventListener('click',()=>picker.click());
  const chooseFiles=event=>{stageFiles(event.target.files).finally(()=>{event.target.value=''})};
  picker.addEventListener('change',chooseFiles);
  for(const id of ['outxlsx-amazon','outxlsx-freight']){
    const input=$('#'+id);
    if(input)input.addEventListener('change',chooseFiles);
  }
  let dragDepth=0;
  panel.addEventListener('dragenter',event=>{
    if(!event.dataTransfer?.types?.includes('Files'))return;
    event.preventDefault();dragDepth++;panel.classList.add('is-dragging');
  });
  panel.addEventListener('dragover',event=>{
    if(!event.dataTransfer?.types?.includes('Files'))return;
    event.preventDefault();event.dataTransfer.dropEffect='copy';
    panel.classList.add('is-dragging');
  });
  panel.addEventListener('dragleave',event=>{
    if(!event.dataTransfer?.types?.includes('Files'))return;
    event.preventDefault();dragDepth=Math.max(0,dragDepth-1);
    if(!dragDepth)panel.classList.remove('is-dragging');
  });
  panel.addEventListener('drop',event=>{
    event.preventDefault();event.stopPropagation();dragDepth=0;
    panel.classList.remove('is-dragging');
    stageFiles(event.dataTransfer?.files||[]);
  });
}

function bytesToText(data){return new TextDecoder('utf-8').decode(data)}
function findEndOfCentralDirectory(buf){
  const v=new DataView(buf),start=Math.max(0,v.byteLength-65557);
  for(let i=v.byteLength-22;i>=start;i--)if(v.getUint32(i,true)===0x06054b50)return i;
  throw Error('不是有效的 .xlsx 文件（找不到 ZIP 文件目录）');
}
async function readZip(file){
  if(!file||file.size>MAX_ZIP||file.size<50)throw Error('只支持不超过20MB的有效 XLSX 文件');
  const buffer=await file.arrayBuffer(),v=new DataView(buffer),raw=new Uint8Array(buffer),end=findEndOfCentralDirectory(buffer);
  const count=v.getUint16(end+10,true),offset=v.getUint32(end+16,true);
  if(count>2000||count===0||offset>v.byteLength)throw Error('XLSX 压缩包内容不正常');
  const entries=new Map();let pos=offset;
  for(let i=0;i<count;i++){
    if(pos+46>v.byteLength||v.getUint32(pos,true)!==0x02014b50)throw Error('XLSX ZIP 目录已损坏');
    const method=v.getUint16(pos+10,true),compressed=v.getUint32(pos+20,true),uncompressed=v.getUint32(pos+24,true);
    const nameLength=v.getUint16(pos+28,true),extraLength=v.getUint16(pos+30,true);
    const commentLength=v.getUint16(pos+32,true),headerOffset=v.getUint32(pos+42,true);
    const name=bytesToText(raw.subarray(pos+46,pos+46+nameLength));
    if(!name.includes('..')&&name.startsWith('xl/')&&uncompressed<=MAX_ENTRY)
      entries.set(name,{method,compressed,uncompressed,offset:headerOffset});
    pos+=46+nameLength+extraLength+commentLength;
  }
  async function xml(filename){
    const info=entries.get(filename);if(!info)return null;
    if(info.offset+30>v.byteLength||v.getUint32(info.offset,true)!==0x04034b50)throw Error('ZIP 文件项不完整');
    const nameSize=v.getUint16(info.offset+26,true),extraSize=v.getUint16(info.offset+28,true);
    const from=info.offset+30+nameSize+extraSize,to=from+info.compressed;
    if(to>v.byteLength)throw Error('ZIP 项超过文件大小');
    let unzipped;
    if(info.method===0)unzipped=raw.subarray(from,to);
    else if(info.method===8){
      if(typeof DecompressionStream!=='function')throw Error('当前浏览器不支持解压XLSX，请升级 Chrome、Edge 或 Safari');
      const stream=new Blob([raw.subarray(from,to)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      unzipped=new Uint8Array(await new Response(stream).arrayBuffer());
    }else throw Error('不支持的XLSX压缩方式');
    if(unzipped.length>MAX_ENTRY||unzipped.length!==info.uncompressed)
      throw Error('XLSX 数据长度异常，已停止解析');
    return bytesToText(unzipped);
  }
  return {xml};
}
function parseXml(text){
  const dom=new DOMParser().parseFromString(text,'application/xml');
  if(dom.querySelector('parsererror'))throw Error('Excel XML 结构无效');
  return dom;
}
const nodes=(parent,name)=>[...parent.getElementsByTagNameNS('*',name)];
const child=(parent,name)=>nodes(parent,name)[0]||null;
function sheetRows(dom,sharedStrings){
  const data=child(dom,'sheetData');if(!data)return [];
  const out=[];
  for(const r of nodes(data,'row')){
    const values=[];
    for(const c of nodes(r,'c')){
      const ref=c.getAttribute('r')||'',alpha=ref.match(/^[A-Z]+/i);
      if(!alpha)continue;
      let col=0;for(const ch of alpha[0].toUpperCase())col=col*26+(ch.charCodeAt(0)-64);
      col--;
      if(col>80)continue;
      const kind=c.getAttribute('t')||'n',v=child(c,'v');
      let value=v?v.textContent:'';
      if(kind==='s')value=sharedStrings[Number(value)]??'';
      else if(kind==='inlineStr')value=nodes(child(c,'is')||c,'t').map(x=>x.textContent).join('');
      else if(kind==='n'&&value!==''&&Number.isFinite(Number(value)))value=Number(value);
      else if(kind==='b')value=value==='1';
      if(value!=='')values[col]=value;
    }
    out.push({number:Number(r.getAttribute('r')||out.length+1),values});
  }
  return out;
}
async function parseWorkbook(file){
  const zip=await readZip(file);
  const [bookText,relsText,sharedText]=await Promise.all([
    zip.xml('xl/workbook.xml'),zip.xml('xl/_rels/workbook.xml.rels'),zip.xml('xl/sharedStrings.xml')
  ]);
  if(!bookText||!relsText)throw Error('XLSX缺少工作簿结构');
  const workbook=parseXml(bookText),rels=parseXml(relsText);
  const relationships=new Map(nodes(rels,'Relationship').map(el=>[el.getAttribute('Id'),el.getAttribute('Target')]));
  const strings=sharedText?nodes(parseXml(sharedText),'si').map(si=>nodes(si,'t').map(t=>t.textContent).join('')):[];
  const sheets=nodes(workbook,'sheet').map((s,i)=>{
    const rId=s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
    let target=relationships.get(rId)||('worksheets/sheet'+(i+1)+'.xml');
    if(target.startsWith('/'))target=target.replace(/^\//,'');
    else target='xl/'+target.replace(/^(\.\.\/)+/,'');
    target=target.replace(/^xl\/xl\//,'xl/');
    return {name:s.getAttribute('name')||'',path:target}
  });
  async function rowsOf(target){
    const sheet=sheets.find(x=>x.name===target);
    if(!sheet)throw Error('找不到工作表：'+target+'（已有：'+sheets.map(x=>x.name).join('、')+'）');
    const xmlText=await zip.xml(sheet.path);
    if(!xmlText)throw Error('无法读取工作表 '+target+'：'+sheet.path);
    return sheetRows(parseXml(xmlText),strings)
  }
  return {sheets:sheets.map(x=>x.name),rowsOf,fileName:file.name};
}
function amazonRows(records){
  const headerRow=records.find(row=>str(row.values[0]).toLowerCase()==='merchant sku');
  if(!headerRow)throw Error('Amazon表中未找到 Merchant SKU 表头');
  const header=headerRow.values.map(x=>str(x).toLowerCase().replace(/\s+/g,' '));
  const index=part=>header.findIndex(x=>x.startsWith(part));
  const sku=index('merchant sku'),qty=index('quantity'),per=index('units per box'),box=index('number of boxes');
  const len=index('box length'),width=index('box width'),height=index('box height'),weight=index('box weight');
  const expiry=index('expiration date'),lot=index('manufacturing lot');
  if(sku<0||qty<0||per<0)throw Error('Amazon模板缺少SKU、数量或每箱装量字段');
  const items=[];
  for(const row of records){
    if(row.number<=headerRow.number)continue;
    const v=row.values,s=str(v[sku]);
    if(!s)continue;
    const q=Number(v[qty]),u=Number(v[per]),b=box<0?null:Number(v[box]||0);
    if(!Number.isInteger(q)||q<1||!Number.isInteger(u)||u<1)
      throw Error('Amazon模板第'+row.number+'行的数量或每箱装量无效');
    if(b!==null&&(!Number.isInteger(b)||b<1||u*b!==q))
      throw Error('Amazon模板第'+row.number+'行 SKU '+s+' 的数量不等于每箱装量×箱数，请核对');
    items.push({
      sku:s,fba_units:q,units_per_box:u,boxes:b??Math.ceil(q/u),
      box_length_in:len>=0?v[len]??'':'',box_width_in:width>=0?v[width]??'':'',
      box_height_in:height>=0?v[height]??'':'',box_weight_lb:weight>=0?v[weight]??'':'',
      expiration_date:expiry>=0?str(v[expiry]):'',manufacturing_lot:lot>=0?str(v[lot]):''
    })
  }
  if(!items.length)throw Error('Amazon模板没有有效SKU数据');
  if(items.length>MAX_ROWS)throw Error('超过120行SKU的导入上限');
  return {items,box_count:items.reduce((s,x)=>s+x.boxes,0),total_units:items.reduce((s,x)=>s+x.fba_units,0)}
}
function freightData(records){
  const map=new Map();
  for(const row of records.slice(0,28)){
    const key=str(row.values[0]).replace(/[\s*：]/g,'');
    if(key)map.set(key,row.values[1]??'');
  }
  const find=(...keys)=>{
    for(const key of keys)for(const [name,value] of map)
      if(name.includes(key))return value;
    return '';
  };
  const shipmentRows=records.filter(x=>x.number>=17&&/^FBA[A-Z0-9-]+$/i.test(str(x.values[0])));
  const shipments=[...new Set(shipmentRows.map(x=>str(x.values[0])))];
  if(shipments.length!==1)throw Error('货代文件中货件编号不存在或出现多个不同编号');
  const boxCount=Number(find('箱数')),warehouse=str(find('地址库编码')),service=str(find('服务'));
  const addr=[find('收件人地址一'),find('收件人地址二'),find('收件人城市'),find('收件人省份'),find('收件人邮编'),find('收件人国家代码')].filter(x=>str(x)!=='').join(', ');
  const logisticsId=[...new Set(shipmentRows.map(x=>str(x.values[1])).filter(Boolean))];
  const boxSpecs=shipmentRows.map(row=>({
    length_cm:row.values[2],width_cm:row.values[3],
    height_cm:row.values[4],weight_kg:row.values[5],
    declaration_qty_per_box:row.values[9],shipment:row.values[0]
  }));
  return {
    shipment_id:shipments[0],tracking_candidate:logisticsId.length===1?logisticsId[0]:'',
    warehouse_code:warehouse,service,receiver_address:addr,
    box_count:Number.isInteger(boxCount)&&boxCount>0?boxCount:null,
    box_specs:boxSpecs
  }
}
function setFormValue(form,name,value){
  const field=form.elements.namedItem(name);
  if(field&&value!==undefined&&value!==null&&str(value)!=='')field.value=String(value);
}
function fire(el,type='change'){el?.dispatchEvent(new Event(type,{bubbles:true}))}
function setItemField(row,selector,value){
  if(value===undefined||value===null||value==='')return;
  const inp=row.querySelector(selector);if(inp)inp.value=String(value)
}
function fillItem(item,product,ratio){
  $('#outmulti-add').click();
  const row=qAll($('#outmulti-lines'),'.outmulti-line').at(-1);
  const m=row.querySelector('.outmulti-model'),color=row.querySelector('.outmulti-color'),sku=row.querySelector('.outmulti-product');
  m.value=model(product);fire(m);
  color.value=product.color||'';fire(color);
  sku.value=product.id;fire(sku);
  const pairs=item.fba_units*ratio,perBox=item.units_per_box*ratio;
  setItemField(row,'.outmulti-per-set',ratio);
  setItemField(row,'.outmulti-quantity',pairs);
  setItemField(row,'.outmulti-units',perBox);
  setItemField(row,'.outmulti-length',item.box_length_in);
  setItemField(row,'.outmulti-width',item.box_width_in);
  setItemField(row,'.outmulti-height',item.box_height_in);
  setItemField(row,'.outmulti-weight',item.box_weight_lb);
  setItemField(row,'.outmulti-lot',item.manufacturing_lot);
  // Excel expiration date can be stored as a numeric serial, never blindly guess.
  if(/^\d{4}-\d{2}-\d{2}$/.test(item.expiration_date))
    setItemField(row,'.outmulti-expiration',item.expiration_date);
  row.dataset.amazonFbaUnits=String(item.fba_units);
  row.dataset.amazonPerBox=String(item.units_per_box);
  row.dataset.amazonBoxes=String(item.boxes);
  row.insertAdjacentHTML('beforeend',
    '<div class="outxlsx-conversion">FBA模板：<strong>'+item.fba_units+' 件</strong>，每箱 '+item.units_per_box+' 件，共 '+item.boxes+' 箱'+
    '　<label>每件实际包含 <select class="field outxlsx-ratio">'+
    [1,2,3,4,5,6].map(x=>'<option value="'+x+'"'+(x===ratio?' selected':'')+'>'+x+' 双</option>').join('')+
    '</select></label><span>→ 国内库存扣减 <b class="outxlsx-pairs">'+pairs+'</b> 双</span></div>');
  const convert=row.querySelector('.outxlsx-ratio');
  convert.addEventListener('change',()=>{
    const current=Number(convert.value);
    setItemField(row,'.outmulti-per-set',current);
    setItemField(row,'.outmulti-quantity',item.fba_units*current);
    setItemField(row,'.outmulti-units',item.units_per_box*current);
    fire(row.querySelector('.outmulti-quantity'),'input');
    fire(row.querySelector('.outmulti-units'),'input');
    row.querySelector('.outxlsx-pairs').textContent=String(item.fba_units*current);
    refreshResultSummary()
  });
  fire(row.querySelector('.outmulti-quantity'),'input');
  fire(row.querySelector('.outmulti-units'),'input');
}
function refreshResultSummary(){
  const result=$('#outxlsx-result');if(!result)return;
  const rows=qAll($('#outmulti-lines'),'.outmulti-line').filter(r=>r.dataset.amazonFbaUnits);
  const pairs=rows.reduce((s,row)=>s+Number(row.querySelector('.outmulti-quantity').value||0),0);
  const count=$('#outxlsx-count');if(count)count.textContent=rows.length+' 行 · '+pairs.toLocaleString('zh-CN')+' 双（按当前换算设置）';
}
function acknowledgeMatchMessages(rows,amazon,freight){
  const issues=[];
  if(amazon.box_count!==freight.box_count)
    issues.push('箱数不一致：Amazon '+amazon.box_count+' 箱，货代 '+freight.box_count+' 箱。请先核对。');
  else issues.push('✓ Amazon 与货代表的总箱数一致：'+amazon.box_count+' 箱。');
  if(freight.box_specs.length)
    issues.push('货代文件有 '+freight.box_specs.length+' 种/行箱规明细，但没有SKU对应关系；已保留Amazon各行箱规，未擅自重新分配。');
  if(importState.unmatched.length)
    issues.push('以下SKU没有在商品档案中准确匹配，不能直接确认出库：'+importState.unmatched.join('、'));
  const result=$('#outxlsx-result');result.innerHTML='<strong>已识别当前货件：</strong> '+
    safe(freight.shipment_id)+' · '+amazon.items.length+' 行 SKU · '+amazon.total_units+' FBA单位 · '+amazon.box_count+' 箱'+
    '<div id="outxlsx-count"></div>'+issues.map(t=>'<p>'+safe(t)+'</p>').join('')+
    '<p class="outxlsx-risk">重要：Amazon Quantity 是销售单位，不是国内库存的“双”；已根据下方每件双数换算，点击确认出库前请逐行核对。</p>';
  result.classList.toggle('outxlsx-needs-check',importState.unmatched.length>0||amazon.box_count!==freight.box_count);
  refreshResultSummary()
}
async function importBoth(){
  const a=stagedFiles.amazon,b=stagedFiles.freight,status=$('#outxlsx-status'),button=$('#outxlsx-run');
  if(!a||!b)throw Error('请拖入 Amazon SKU 模板和货代装箱表');
  const already=qAll($('#outmulti-lines'),'.outmulti-line').some(x=>x.dataset.amazonFbaUnits);
  if(already&&!confirm('将替换上一批从Excel导入的SKU行，继续吗？'))return;
  status.textContent='正在本地读取两个 Excel 文件，不会上传到云端…';
  button.disabled=true;
  try{
    const amazonBook=a.book,freightBook=b.book;
    if(!amazonBook.sheets.includes('Create workflow – template'))throw Error('未识别到 Amazon Send to Amazon 模板');
    if(!freightBook.sheets.includes('模板'))throw Error('未识别到货代「模板」工作表');
    const [amazon,freight]=await Promise.all([
      amazonBook.rowsOf('Create workflow – template').then(amazonRows),
      freightBook.rowsOf('模板').then(freightData)
    ]);
    if(!freight.warehouse_code)throw Error('货代文件未识别到亚马逊仓库代码');
    const catalogue=cache.products,matched=[],unmatched=[];
    for(const item of amazon.items){
      const matches=catalogue.filter(p=>normSKU(p.sku)===normSKU(item.sku));
      if(matches.length!==1||inventoryQty(matches[0].id)<=0)
        unmatched.push(item.sku+(matches.length>1?'（对应多个商品档案）':matches.length===1?'（国内库存为0）':''));

      else matched.push({item,product:matches[0]})
    }
    // No deletion of existing manual edits unless all files have parsed successfully.
    const current=qAll($('#outmulti-lines'),'.outmulti-line');
    const hadImported=current.some(x=>x.dataset.amazonFbaUnits);
    if(hadImported){
      if(current.length!==current.filter(x=>x.dataset.amazonFbaUnits).length)
        throw Error('当前草稿还有手动SKU行，为避免覆盖已填写数据，请先移除或另开一张出库单');
      current.forEach(el=>el.remove());
    }else if(current.length===1&&Number(current[0].querySelector('.outmulti-quantity').value)===1)
      current[0].remove();
    if(qAll($('#outmulti-lines'),'.outmulti-line').length+matched.length>MAX_ROWS)
      throw Error('导入会超过120行上限，请分票导入');
    const ratio=Number($('#outxlsx-default-ratio').value)||2;
    matched.forEach(({item,product})=>fillItem(item,product,ratio));
    if(!qAll($('#outmulti-lines'),'.outmulti-line').length)$('#outmulti-add').click();
    const form=$('#f');
    setFormValue(form,'fba_shipment_id',freight.shipment_id);
    setFormValue(form,'warehouse_code',freight.warehouse_code);
    setFormValue(form,'ship_to_address',freight.receiver_address);
    if(/船|海/i.test(freight.service))setFormValue(form,'transport_method','海运');
    // PO Number / ID code is not a verified tracking number: fill as a suggestion
    // and require explicit manual verification before stock is deducted.
    if(freight.tracking_candidate){
      setFormValue(form,'tracking_no',freight.tracking_candidate);
    }
    $('#outxlsx-panel').dataset.manifest=JSON.stringify(freight.box_specs);
    importState={unmatched,warnings:[],active:true,boxConflict:amazon.box_count!==freight.box_count,
      sourceShipment:freight.shipment_id};
    $('#outxlsx-tracking-note').textContent=freight.tracking_candidate?
      '已把货代表的 PO Number / ID 编码 '+freight.tracking_candidate+' 暂填追踪编号，请人工确认是否真是物流追踪号。':
      '未提供明确的物流追踪号，保留空白。';
    $('#outxlsx-declared-specs').innerHTML=freight.box_specs.map((s,i)=>
      '<span>箱规记录 '+(i+1)+'：'+safe([s.length_cm,s.width_cm,s.height_cm].join('×'))+
      'cm / '+safe(s.weight_kg)+'kg / 申报数量（单箱）'+safe(s.declaration_qty_per_box)+'</span>').join('');
    $('#outxlsx-import-ok').checked=false;
    acknowledgeMatchMessages(matched,amazon,freight);
    status.textContent='识别完成。请确认未匹配SKU、每件双数和追踪号，再勾选已核对。';
  }finally{button.disabled=false}
}
function guardSubmit(e){
  if(!importState.active)return;
  if(importState.unmatched.length||importState.boxConflict||!$('#outxlsx-import-ok').checked){
    e.preventDefault();e.stopImmediatePropagation();
    const problems=[];
    if(importState.unmatched.length)problems.push('存在未匹配的商品SKU，请先到商品档案补充/核对。');
    if(importState.boxConflict)problems.push('货代与Amazon总箱数不一致，暂不能出库。');
    if(!$('#outxlsx-import-ok').checked)problems.push('请勾选已核对销售单位双数、仓库及箱规。');
    $('#outxlsx-status').textContent=problems.join(' ');
    toastMsg('自动填写尚未通过出库前核对');
  }
}
function extendForm(){
  const section=$('.outmulti-section');
  if(!section||$('#outxlsx-panel'))return;
  section.insertAdjacentHTML('afterbegin',
    '<section class="outxlsx-panel" id="outxlsx-panel">'+
    '<div class="outxlsx-head"><strong>自动识别两份 Excel → 填写整张出库单</strong>'+
    '<span>本地解析，不自动扣库存</span></div>'+
    '<div id="outxlsx-dropzone" class="outxlsx-dropzone" role="button" tabindex="0" aria-label="拖入亚马逊模板和货代装箱表，或点击选择文件">'+
    '<div class="outxlsx-drop-icon">⇪</div><strong>把两份 Excel 直接拖到这里</strong>'+
    '<span>可一次拖入两份，也可以分两次拖入；自动识别表格类型并填写出库单</span>'+
    '<button type="button" id="outxlsx-choose" class="btn">选择 Excel 文件</button>'+
    '<input id="outxlsx-dnd-picker" type="file" accept=".xlsx" multiple hidden></div>'+
    '<div class="outxlsx-inputs">'+
    '<label id="outxlsx-slot-amazon" class="outxlsx-file-slot">① 亚马逊 SKU 发货模板 (.xlsx)'+
    '<input class="field" id="outxlsx-amazon" type="file" accept=".xlsx">'+
    '<span class="outxlsx-file-status" id="outxlsx-file-amazon">待添加亚马逊 SKU 发货模板</span></label>'+
    '<label id="outxlsx-slot-freight" class="outxlsx-file-slot">② 货代装箱 / 发货表 (.xlsx)'+
    '<input class="field" id="outxlsx-freight" type="file" accept=".xlsx">'+
    '<span class="outxlsx-file-status" id="outxlsx-file-freight">待添加货代装箱表</span></label>'+
    '<label>默认每个FBA销售单位含几双？<select class="field" id="outxlsx-default-ratio">'+
    '<option value="2" selected>2 双/件（常用）</option><option value="1">1 双/件</option>'+
    '<option value="3">3 双/件</option><option value="4">4 双/件</option></select></label></div>'+
    '<div class="outxlsx-actions"><button id="outxlsx-run" type="button" class="btn primary">重新识别并填写</button>'+
    '<span id="outxlsx-status" role="status" aria-live="polite">选择两份文件后点击识别。</span></div>'+
    '<div id="outxlsx-result" class="outxlsx-result" hidden></div>'+
    '<div class="outxlsx-specs" id="outxlsx-declared-specs"></div>'+
    '<p class="outxlsx-tracking" id="outxlsx-tracking-note"></p>'+
    '<label class="outxlsx-confirm"><input type="checkbox" id="outxlsx-import-ok">'+
    '我已核对每个销售单位的双数、SKU匹配、箱数、货件编号、追踪号和收货仓库。</label></section>');
  enableDropArea();
  $('#outxlsx-run').addEventListener('click',async()=>{
    const result=$('#outxlsx-result');result.hidden=false;
    try{await importBoth()}catch(err){
      $('#outxlsx-status').textContent='识别失败：'+err.message;
      $('#outxlsx-result').textContent='文件读取失败，尚未提交或扣减库存。原因：'+err.message;
      $('#outxlsx-result').classList.add('outxlsx-needs-check');
    }
  });
  $('#f').addEventListener('submit',guardSubmit,true);
}
const originalNewOutbound=window.newOutbound;
if(typeof originalNewOutbound!=='function')throw Error('多SKU出库功能尚未加载');
window.newOutbound=function(...args){
  importState={unmatched:[],warnings:[],active:false};
  stagedFiles={amazon:null,freight:null};
  isStaging=false;
  originalNewOutbound(...args);
  if($('#outmulti-lines'))extendForm();
};
})();