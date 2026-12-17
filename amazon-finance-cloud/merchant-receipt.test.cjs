const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||__dirname+'/index.html','utf8');
const code=html.slice(html.indexOf('// BANK_RECEIPT_V1_START'),html.indexOf('function renderSmartVoucher'));
const ctx={state:{companyName:'示例公司',defaultFx:7.2,rules:{'插件会员/软件':{direction:'out'},'其他经营支出':{direction:'out'}}},accountById:id=>({id,currency:'CNY'}),today:()=> '2000-01-01',smartSuggestion:null,renderSmartSuggestion:()=>{},v41ApplyPartnerHint:()=>{}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const receipt=`示例软件
-56.00
当前状态 支付成功
支付时间 2025年10月13日 10:12:30
商品 示例软件会员
商户全称 示例软件科技有限公司
收单机构 示例支付科技有限公司
支付方式 示例银行储蓄卡(1234)
交易单号 12345678901234567890
商户单号 20251013DEMO123`;
assert.equal(ctx.extractParty(receipt),'示例软件科技有限公司');
assert.equal(ctx.merchantReceiptFields(receipt).acquirer,'示例支付科技有限公司');
assert.equal(ctx.extractParty(receipt.replace('商户全称 示例软件科技有限公司','商户全称 支付')),'');
assert.equal(ctx.extractParty(receipt.replace('商户全称 示例软件科技有限公司','商户全称\n收单机构')),'');
assert.equal(ctx.extractParty(receipt.replace('商户全称 示例软件科技有限公司','')),'');
assert.equal(ctx.extractParty(receipt+'\n商户名称 示例商店'),'示例软件科技有限公司');
assert.equal(ctx.extractParty(receipt+'\n商户全称 示例其他有限公司'),'');
assert.equal(ctx.extractParty(receipt+'\n商户全称 示例其他有限公司\n[支付账单商户单行专项]\n商户全称: 示例软件科技有限公司'),'示例软件科技有限公司');
assert.equal(ctx.extractParty(receipt.replace('商户全称 示例软件科技有限公司','商 户 全 称 示 例 软 件 科 技 有 限 公 司')),'示例软件科技有限公司');
assert.equal(ctx.extractParty(receipt.replace('商户全称 示例软件科技有限公司\n收单机构','商户全称 示例软件科技有限公司 收单机构')),'示例软件科技有限公司');
assert.equal(ctx.extractParty('支付\n支付\n付款成功\n收款人：示例商行'),'示例商行');
assert.equal(ctx.partyCandidateScore('支付'),-999);
assert.equal(ctx.extractParty('支付\n支付\n付款成功'),'');
assert.equal(ctx.merchantChooseParty([{pass:'column',text:'商户全称 示例软件科技有限公司'},{pass:'row13',text:'商户全称, 示例软件科技有限公司'},{pass:'row7',text:'收单机构 示例支付科技有限公司'}]),'示例软件科技有限公司');
ctx.analyzeOCRText(receipt);assert.equal(ctx.smartSuggestion.party,'示例软件科技有限公司');assert.equal(ctx.smartSuggestion.category,'插件会员/软件');assert.equal(ctx.smartSuggestion.amount,56);assert.equal(ctx.smartSuggestion.date,'2025-10-13');assert.equal(ctx.smartSuggestion.ref,'12345678901234567890');
ctx.analyzeOCRText(receipt.replace('商户全称 示例软件科技有限公司',''));assert.equal(ctx.smartSuggestion.party,'');assert.equal(ctx.smartSuggestion.source,'merchant');
console.log('Merchant receipt tests passed: explicit legal name, acquirer exclusion, invalid/ambiguous names, field priority and transaction parsing.');
