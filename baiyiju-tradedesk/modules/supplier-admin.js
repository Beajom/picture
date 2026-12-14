export function installSupplierPortalAdmin(ctx){
  const {supabase,supplier,toast,niceError,loadCloud,render,esc}=ctx;
  const state=()=>ctx.getState();

  function statusLabel(s){return ({pending:'待绑定',active:'已启用',disabled:'已停用'})[s]||s||'未创建'}
  function inputStatusLabel(s){return ({pending:'未填写',submitted:'待审核',approved:'已通过',rejected:'需修改'})[s]||s||'-'}
  function reviewProductHtml(r){
    const img=String(r?.image_url||'').trim();
    const pic=img
      ? '<button type="button" title="点击查看大图" onclick="window.openSupplierReviewImage(\''+encodeURIComponent(img)+'\')" style="width:58px;height:58px;border:1px solid #dfe5ee;border-radius:9px;background:#fff;padding:2px;overflow:hidden;cursor:zoom-in;flex:0 0 auto"><img src="'+esc(img)+'" alt="" style="width:100%;height:100%;object-fit:contain;display:block"></button>'
      : '<div style="width:58px;height:58px;border:1px solid #e4e7ec;border-radius:9px;background:#f8fafc;display:grid;place-items:center;color:#98a2b3;font-size:9px;flex:0 0 auto">无图片</div>';
    return '<div style="display:flex;align-items:center;gap:9px;min-width:190px">'+pic+'<div style="min-width:0"><b style="display:block">'+esc(r?.sku||'')+'</b><span class="muted" style="display:block;max-width:180px;white-space:normal;line-height:1.35">'+esc(r?.product_name||'')+'</span></div></div>';
  }
  window.openSupplierReviewImage=encoded=>{const url=decodeURIComponent(String(encoded||''));if(url)window.open(url,'_blank','noopener,noreferrer')};
  function portalLink(){
    const base=location.origin+location.pathname.replace(/index\.html$/,'').replace(/\/$/,'');
    return base+'/supplier.html';
  }
  async function copyText(id){
    const el=document.getElementById(id);if(!el)return;
    const value=el.value||el.textContent||'';
    if(!value)return toast('暂无可复制内容，请先生成邀请码','warn');
    try{await navigator.clipboard.writeText(value);toast('已复制','ok')}
    catch(e){el.focus?.();el.select?.();let ok=false;try{ok=!!document.execCommand?.('copy')}catch(_){}toast(ok?'已复制':'自动复制失败，请按 Ctrl+C 或 Command+C 手动复制',ok?'ok':'warn')}
  }

  window.copySupplierPortalText=copyText;

  window.supplierPortalModal=async id=>{
    const sp=supplier(id);if(!sp)return;
    toast('正在读取供应商账号...','warn',sp.company);
    const [aRes,iRes,pRes]=await Promise.all([
      supabase.from('trade_supplier_accounts').select('*').eq('supplier_id',id).maybeSingle(),
      supabase.from('trade_supplier_invites').select('*').eq('supplier_id',id).order('created_at',{ascending:false}).limit(1),
      supabase.from('trade_supplier_product_inputs').select('*').eq('supplier_id',id).eq('is_active',true).order('sku',{ascending:true})
    ]);
    if(aRes.error||iRes.error||pRes.error)return toast('供应商账号读取失败','err',niceError(aRes.error||iRes.error||pRes.error));
    const acc=aRes.data,inv=Array.isArray(iRes.data)?iRes.data[0]:null,rows=pRes.data||[];
    const submitted=rows.filter(x=>x.status==='submitted').length;
    const lastCode=inv&&inv.accepted_at==null&&new Date(inv.expires_at)>new Date()?String(inv.token||'').toUpperCase():'';
    const expiryInfo=lastCode?'有效期至 '+new Date(inv.expires_at).toLocaleString('zh-CN'):'暂无有效邀请码';
    const accountInfo=acc
      ? '<div class="notice"><b>登录状态：</b>'+esc(statusLabel(acc.status))+'<br><b>登录邮箱：</b>'+esc(acc.email||'未绑定')+'<br><b>产品总数：</b>'+rows.length+' 个 · <b>自主新增：</b>'+rows.filter(x=>x.source_type==='supplier').length+' 个 · <b>待审核：</b>'+submitted+' 个</div>'
      : '<div class="notice">该供应商还没有登录账号。生成邀请码后，把“固定登录入口 + 邀请码”发给供应商即可。</div>';

    const inviteBox='<div class="card" style="box-shadow:none;margin-top:12px"><div class="card-pad"><h4 style="margin:0 0 10px">供应商登录邀请码</h4><div class="form-grid">'+
      '<div class="field"><label>登录邮箱（可留空）</label><input id="spPortalEmail" type="email" value="'+esc(acc?.email||sp.email||'')+'" placeholder="supplier@example.com"></div>'+
      '<div class="field"><label>邀请码</label><div class="row"><input id="spInviteCode" style="flex:1;font-weight:800;letter-spacing:1.5px" readonly value="'+esc(lastCode)+'" placeholder="点击“生成邀请码”">'+
      '<button class="btn" onclick="window.copySupplierPortalText(\'spInviteCode\')">复制</button>'+
      '<button class="btn primary" onclick="window.createSupplierPortalInvite(\''+id+'\')">生成邀请码</button></div><div class="hint" id="spInviteExpiry">'+esc(expiryInfo)+'。邀请码有效期 14 天；新生成邀请码会使之前未使用的旧码失效。</div></div>'+
      '<div class="field full"><label>固定登录入口</label><div class="row"><input id="spPortalUrl" style="flex:1" readonly value="'+esc(portalLink())+'"><button class="btn" onclick="window.copySupplierPortalText(\'spPortalUrl\')">复制网址</button><a class="btn" href="'+esc(portalLink())+'" target="_blank" rel="noopener">打开入口 ↗</a></div><div class="hint">以后所有供应商都使用同一个登录网址，只需要给不同供应商不同的邀请码。</div></div>'+
      '</div></div></div>';

    const accountActions=acc
      ? '<div class="row" style="margin-top:10px"><a class="btn" href="'+esc(portalLink())+'" target="_blank" rel="noopener">打开供应商入口 ↗</a>'+
        (acc.status==='active'
          ? '<button class="btn danger" onclick="window.setSupplierPortalStatus(\''+id+'\',\'disabled\')">停用账号</button>'
          : acc.status==='disabled'
            ? '<button class="btn primary" onclick="window.setSupplierPortalStatus(\''+id+'\',\'active\')">启用账号</button>'
            : '<span class="muted">等待供应商接受邀请并绑定账号</span>')+
        '</div>'
      : '';

    const reviewRows=rows.length
      ? '<div class="table-wrap" style="margin-top:14px"><table class="table"><tr><th>产品</th><th>来源</th><th>采购价</th><th>重量 KG/箱</th><th>装箱</th><th>箱规 cm</th><th>CBM</th><th>MOQ</th><th>交期</th><th>状态</th><th>审核</th></tr>'+
        rows.map(r=>'<tr><td>'+reviewProductHtml(r)+'</td><td><span class="badge">'+(r.source_type==='supplier'?'供应商自主新增':'采购方分配')+'</span></td>'+
          '<td>'+esc(r.purchase_currency)+' '+Number(r.purchase_price||0).toFixed(4)+'</td>'+
          '<td>NW '+Number(r.net_weight||0)+'<br>GW '+Number(r.gross_weight||0)+'</td>'+
          '<td>'+Number(r.pcs_carton||0)+' / 箱</td>'+
          '<td>'+Number(r.carton_length_cm||0)+' × '+Number(r.carton_width_cm||0)+' × '+Number(r.carton_height_cm||0)+'</td>'+
          '<td>'+Number(r.carton_cbm||0).toFixed(6)+'</td>'+
          '<td>'+Number(r.moq||0)+'</td><td>'+Number(r.lead_time_days||0)+' 天</td>'+
          '<td>'+esc(inputStatusLabel(r.status))+(r.review_note?'<br><span class="muted">'+esc(r.review_note)+'</span>':'')+'</td>'+
          '<td>'+(r.status==='submitted'
            ? '<button class="btn small primary" onclick="window.reviewSupplierPortalInput(\''+r.id+'\',true,\''+id+'\')">通过</button> <button class="btn small danger" onclick="window.reviewSupplierPortalInput(\''+r.id+'\',false,\''+id+'\')">驳回</button>'
            : '<span class="muted">—</span>')+'</td></tr>').join('')+
        '</table></div>'
      : '<div class="empty" style="padding:24px">暂无产品。供应商也可以登录后自主添加产品并提交审核。</div>';

    state().modal='<div class="modal-bg"><div class="modal" style="max-width:1180px"><div class="modal-head"><div><h3>供应商账号 · '+esc(sp.company)+'</h3>'+
      '<div class="muted">供应商只能看到分配给自己的产品，不会看到客户、销售订单、销售价、利润或其他供应商资料。</div></div>'+
      '<button class="x" onclick="window.closeModal()">×</button></div><div class="modal-body">'+accountInfo+inviteBox+accountActions+
      '<div class="section-head" style="padding:18px 0 6px"><div><h3>供应商填报 / 审核</h3><p>采购方分配产品通过后更新正式产品；供应商自主新增产品通过后才创建/关联正式产品。</p></div>'+
      '<span class="badge">'+rows.length+' 个产品 · '+submitted+' 待审核</span></div>'+reviewRows+
      '</div><div class="modal-foot"><span class="save-state">供应商权限由 Supabase RLS 隔离</span><button class="btn primary" onclick="window.closeModal()">关闭</button></div></div></div>';
    render();
  };


  window.supplierReviewCenter=async()=>{
    toast('正在读取供应商待审核产品...','warn');
    const {data,error}=await supabase
      .from('trade_supplier_product_inputs')
      .select('*')
      .eq('is_active',true)
      .eq('status','submitted')
      .order('supplier_updated_at',{ascending:false});
    if(error)return toast('待审核产品读取失败','err',niceError(error));
    const rows=data||[];

    const body=rows.length
      ? '<div class="table-wrap"><table class="table"><tr><th>供应商</th><th>产品</th><th>来源</th><th>采购价</th><th>重量 KG/箱</th><th>装箱</th><th>箱规 cm</th><th>CBM</th><th>MOQ</th><th>交期</th><th>备注</th><th>操作</th></tr>'+
        rows.map(r=>'<tr>'+
          '<td><b>'+esc(supplier(r.supplier_id)?.company||'未命名供应商')+'</b></td>'+
          '<td>'+reviewProductHtml(r)+'</td>'+
          '<td><span class="badge">'+(r.source_type==='supplier'?'供应商自主新增':'采购方分配')+'</span></td>'+
          '<td>'+esc(r.purchase_currency||'CNY')+' '+Number(r.purchase_price||0).toFixed(4)+'</td>'+
          '<td>NW '+Number(r.net_weight||0)+'<br>GW '+Number(r.gross_weight||0)+'</td>'+
          '<td>'+Number(r.pcs_carton||0)+' / 箱</td>'+
          '<td>'+Number(r.carton_length_cm||0)+' × '+Number(r.carton_width_cm||0)+' × '+Number(r.carton_height_cm||0)+'</td>'+
          '<td>'+Number(r.carton_cbm||0).toFixed(6)+'</td>'+
          '<td>'+Number(r.moq||0)+'</td>'+
          '<td>'+Number(r.lead_time_days||0)+' 天</td>'+
          '<td>'+esc(r.note||'-')+'</td>'+
          '<td><button class="btn small primary" onclick="window.reviewSupplierCenterInput(\''+r.id+'\',true)">通过</button> <button class="btn small danger" onclick="window.reviewSupplierCenterInput(\''+r.id+'\',false)">驳回</button></td>'+
        '</tr>').join('')+
        '</table></div>'
      : '<div class="empty" style="padding:42px"><b>当前没有待审核产品</b><br><span class="muted">供应商提交新产品或修改资料后，会自动出现在这里。</span></div>';

    state().modal='<div class="modal-bg"><div class="modal" style="max-width:1500px;width:min(96vw,1500px)"><div class="modal-head"><div><h3>供应商产品审核</h3><div class="muted">集中审核所有供应商提交的产品。自主新增产品只有通过后才会进入正式产品库。</div></div><button class="x" onclick="window.closeModal()">×</button></div><div class="modal-body">'+
      '<div class="notice" style="margin-bottom:12px"><b>待审核：'+rows.length+' 条</b> · 路径：供应商 → 产品审核</div>'+
      body+
      '</div><div class="modal-foot"><span class="save-state">审核通过后才写入正式产品资料</span><button class="btn primary" onclick="window.closeModal()">关闭</button></div></div></div>';
    render();
  };

  window.reviewSupplierCenterInput=async(inputId,approve)=>{
    const note=approve?'':(prompt('请输入驳回原因（供应商登录后会看到）：','请核对后重新提交')||'');
    if(!approve&&!note)return;
    if(approve&&!confirm('确认通过这条供应商填报？\n供应商自主新增产品通过后会创建/关联正式产品；已分配产品则更新正式产品资料。'))return;
    if(state().saving)return;
    state().saving=true;
    const {error}=await supabase.rpc('review_trade_supplier_product_input',{p_input_id:inputId,p_approve:!!approve,p_review_note:note});
    state().saving=false;
    if(error)return toast('审核失败','err',niceError(error));
    await loadCloud();
    toast(approve?'审核通过，正式产品资料已更新':'已驳回，供应商可重新修改提交','ok');
    window.supplierReviewCenter();
  };

  window.createSupplierPortalInvite=async id=>{
    if(state().saving)return;
    const emailInput=document.getElementById('spPortalEmail');
    if(emailInput&&!emailInput.checkValidity()){emailInput.reportValidity();return;}
    const email=String(emailInput?.value||'').trim();
    state().saving=true;
    const {data,error}=await supabase.rpc('create_trade_supplier_invite',{p_supplier_id:id,p_email:email||null});
    state().saving=false;
    if(error)return toast('邀请码生成失败','err',niceError(error));
    const result=Array.isArray(data)?data[0]:data;
    const raw=typeof result==='string'?result:result?.code||result?.token||'';
    const clean=String(raw).toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(clean.length!==12)return toast('服务端没有返回有效的 12 位邀请码','err');
    const code=clean.match(/.{4}/g).join('-');
    const el=document.getElementById('spInviteCode');if(el)el.value=code;
    const expiry=document.getElementById('spInviteExpiry');if(expiry){const date=result?.expires_at?new Date(result.expires_at):null;expiry.textContent=date&&!Number.isNaN(date.getTime())?'有效期至 '+date.toLocaleString('zh-CN')+'。请在有效期内使用。':'新邀请码已生成。有效期以服务端记录为准；重新打开窗口可查看。';}
    try{await navigator.clipboard.writeText(code);toast('邀请码已生成并复制','ok')}
    catch(e){toast('邀请码已生成，请点击复制按钮','ok')}
  };

  window.setSupplierPortalStatus=async(id,status)=>{
    if(state().saving)return;
    state().saving=true;
    const {error}=await supabase.rpc('set_trade_supplier_account_status',{p_supplier_id:id,p_status:status});
    state().saving=false;
    if(error)return toast('账号状态更新失败','err',niceError(error));
    toast(status==='disabled'?'供应商账号已停用':'供应商账号已启用','ok');
    window.supplierPortalModal(id);
  };

  window.reviewSupplierPortalInput=async(inputId,approve,supplierId)=>{
    const note=approve?'':(prompt('请输入驳回原因（供应商登录后会看到）：','请核对后重新提交')||'');
    if(!approve&&!note)return;
    if(approve&&!confirm('确认通过这条供应商填报？\n通过后会更新产品库中的采购价、重量、装箱数量、箱规和 MOQ。'))return;
    if(state().saving)return;
    state().saving=true;
    const {error}=await supabase.rpc('review_trade_supplier_product_input',{p_input_id:inputId,p_approve:!!approve,p_review_note:note});
    state().saving=false;
    if(error)return toast('审核失败','err',niceError(error));
    await loadCloud();
    toast(approve?'供应商资料已审核并更新产品库':'已驳回，供应商可重新修改提交','ok');
    window.supplierPortalModal(supplierId);
  };
}
