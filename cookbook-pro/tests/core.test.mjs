import test from'node:test';import assert from'node:assert/strict';import{ingredients,needs,today,mergeRows,updatePayload,esc}from'../public/core.mjs';
test('结构化食材解析',()=>assert.deepEqual(ingredients('鸡蛋 2 个\n番茄 250 g'),[{name:'鸡蛋',quantity:2,unit:'个'},{name:'番茄',quantity:250,unit:'g'}]));
test('拒绝不明确及非正数用量',()=>{assert.throws(()=>ingredients('鸡蛋 随意'));assert.throws(()=>ingredients('鸡蛋 0 个'))});
test('同单位合并、多人用量、扣除库存',()=>assert.deepEqual(needs([{ingredients:[{name:'米',quantity:100,unit:'g'}],factor:2},{ingredients:[{name:'米',quantity:30,unit:'g'}]}],[{title:'米',data:{quantity:50,unit:'g'}}]),[{name:'米',unit:'g',quantity:180}]));
test('不同单位不强行扣除',()=>assert.deepEqual(needs([{ingredients:[{name:'米',quantity:100,unit:'g'}]}],[{title:'米',data:{quantity:1,unit:'kg'}}]),[{name:'米',unit:'g',quantity:100}]));
test('库存充足时不采购',()=>assert.deepEqual(needs([{ingredients:[{name:'米',quantity:10,unit:'g'}]}],[{title:'米',data:{quantity:100,unit:'g'}}]),[]));
test('离线队列覆盖旧缓存并保留新记录',()=>assert.deepEqual(mergeRows([{id:'a',version:1}],[{row:{id:'a',version:2}},{row:{id:'b',version:1}}]),[{id:'a',version:2},{id:'b',version:1}]));
test('更新仅包含允许变更字段且递增版本',()=>assert.deepEqual(updatePayload({base:3,row:{title:'菜',data:{},owner_id:'forbidden'}}),{title:'菜',data:{},deleted_at:null,version:4}));
test('日期及 HTML 转义',()=>{assert.equal(today(new Date(2026,11,16)),'2026-12-16');assert.equal(esc('<script>"'), '&lt;script&gt;&quot;')});
