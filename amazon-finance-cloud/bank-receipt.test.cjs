const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||__dirname+'/index.html','utf8');
const parser=html.split('// BANK_RECEIPT_V1_START')[1].split('// BANK_RECEIPT_V1_END')[0].replace(/^.*\n/,'');
const nameParser=html.split('// BANK_NAME_OCR_V2_START')[1].split('// BANK_NAME_OCR_V2_END')[0];
const ctx={state:{companyName:'示例电子商务有限公司',defaultFx:7.2,rules:{工资:{direction:'out'},采购货款:{direction:'out'}}},accountById:id=>id==='bank_cny'?{id,currency:'CNY'}:null,classifyBusiness:()=>({score:0})};
vm.createContext(ctx);vm.runInContext(parser+'\n'+nameParser,ctx);
const receipt=`业务回单
交易时间：2025-10-13 09:53 流水号：12345678 经办机构：12345
付款户名：示例电子商务有限公司 收款户名：测试甲
付款账号：100000000000000001 收款账号：200000000000000002
付款行名称：示例商业银行 收款行名称：中国工商银行
币种钞汇：人民币 金额：CNY8,642.35
用途：工资 交易渠道：企业网上银行系统
微信扫码验证
客服热线：123456
业务回单，请注意重复`;
const parse=t=>ctx.bankReceiptFields(t,ctx.state.companyName);
const suggest=t=>ctx.bankSuggestion(t);
let b=parse(receipt);
assert.equal(b.amount,8642.35);assert.equal(b.party,'测试甲');assert.equal(b.direction,'out');assert.equal(b.ref,'12345678');assert.equal(b.date,'2025-10-13');assert.equal(b.currency,'CNY');
let x=suggest(receipt);assert.equal(x.accountId,'bank_cny');assert.equal(x.category,'工资');assert.equal(x.source,'bank');
assert.equal(parse(receipt.replace('CNY8,642.35','CNY8.642.35')).amount,8642.35);
assert.equal(parse(receipt.replace('CNY8,642.35','8')).amount,0);
assert.equal(parse(receipt.replace('CNY8,642.35','2026')).amount,0);
assert.equal(parse(receipt.replace('收款户名：测试甲','收款户名：业务')).party,'');
assert.equal(parse(receipt.replace('收款户名：测试甲','收款户名：')).party,'');
assert.equal(parse(receipt.replace('2025-10-13','2025-02-30')).date,'');
assert.equal(parse(receipt.replace('金额：CNY8,642.35','金额：8')+'\n[银行金额行专项]\nCNY8,642.35').amount,8642.35);
assert.equal(parse(receipt+'\n[银行回单专项]\n金额：CNY9,999.99').amount,0);
assert.equal(parse(receipt+'\n[银行回单专项]\n收款户名：测试乙').party,'');
assert.equal(parse(receipt.replace('付款户名：示例电子商务有限公司 收款户名：测试甲','付款户名：测试甲 收款户名：示例电子商务有限公司')).party,'测试甲');
assert.equal(suggest(receipt.replace('付款户名：示例电子商务有限公司 收款户名：测试甲','付款户名：测试甲 收款户名：示例电子商务有限公司')).category,'');
ctx.state.companyName='未配置公司';assert.equal(suggest(receipt).accountId,'bank_cny');assert.equal(suggest(receipt.replace('用途：工资','用途：采购货款')).accountId,'');
assert.equal(ctx.bankReceiptKind('微信支付成功\n付款金额:8.00\n商户:测试'),false);
assert.equal(ctx.bankReceiptKind('万里汇\n扣款金额 199 USD\n服务费 0 USD\n最终汇出金额 1380 CNY'),false);
assert.equal(ctx.bankMoney('CNY8,642.35'), 'CNY|8642.35');
assert.equal(ctx.bankReceiptHint('业务\n工资\n微信扫码验证'),true);
assert.equal(parse(receipt.replace('收款户名：测试甲','\n收款户名测试甲')).party,'测试甲');
assert.equal(ctx.bankReceiptKind('普通支付\n[银行回单专项]\n付款户名：测试甲'),false);
// Actual OCR label substitutions and conflicting whole-page vs isolated row.
const bad=receipt.replace('收款户名：测试甲','收 哉 户 名 : 测试乙');
assert.equal(parse(bad+'\n[银行收款户名单行专项]\n收款户名: 测试甲').party,'测试甲');
assert.equal(parse(receipt.replace('付款户名：示例电子商务有限公司','付 喜 户 名：示例电子商务有限公司')).payer,'示例电子商务有限公司');
assert.equal(suggest(receipt.replace('付款户名：示例电子商务有限公司','付款户名：')).category,'工资');
assert.equal(suggest(receipt.replace('用途：工资','用途：采购货款')+'\n[银行用途单行专项]\n用途: 工资').category,'工资');
assert.equal(ctx.bankChooseName([{text:'收 哉 户 名: 赵小明',pass:'column',confidence:0},{text:'赵小明',pass:'value13',confidence:75},{text:'收款户名: 赵晓明',pass:'row7',confidence:55}],'payee',''),'赵小明');
assert.equal(ctx.bankChooseName([{text:'赵小明',pass:'value13',confidence:60},{text:'赵晓明',pass:'row13',confidence:60}],'payee',''),'');
assert.equal(ctx.bankChooseName([{text:'付款户名: 示例甲电子商务有限公司',pass:'row13',confidence:72},{text:'示例乙电子商务有限公司',pass:'value13',confidence:74}],'payer',''),'示例甲电子商务有限公司');
const g=(text,x0,y0,x1,y1,words=[])=>({text,bbox:{x0,y0,x1,y1},words});
const geo=ctx.bankNameRowBounds({lines:[g('收喜账号: 123456789012345678',30,60,380,80),g('收哉户名: 赵小明',30,90,165,110,[g('收哉户名:',30,90,105,110),g('赵小明',112,90,165,110)]),g('收喜行名称: 示例银行',30,120,200,140)]},'payee',400,300);
assert.ok(geo&&geo.value&&geo.value[0]>100&&geo.row[1]<90&&geo.row[3]<=120);
assert.equal(ctx.bankNameRowBounds({lines:[g('微信扫码',10,10,100,30)]},'payee',400,300),null);
console.log('Bank receipt parser and spatial Chinese-name OCR regression assertions passed.');
