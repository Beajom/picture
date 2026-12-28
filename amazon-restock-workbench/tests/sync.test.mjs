import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const js=readFileSync(new URL('../workbench.js',import.meta.url),'utf8');
const code=js.slice(js.indexOf('function validateRestockSnapshot('),js.indexOf('// END validated snapshot integration'));
const validate=runInNewContext(code+'\nvalidateRestockSnapshot');
const now=Date.parse('2026-12-28T16:00:00Z');
function good(){return {version:1,source:'lingxing',marketplace:'US',unit:'sales_package',fetched_at:'2026-12-28T15:00:00Z',sales_start:'2026-11-28',sales_end:'2026-12-27',sales:[{asin:'B000000001',units:12,revenue_usd:48}],inventory:[{asin:'B000000001',sku:'demo',available:8,reserved:1,shipped:2,receiving:3,working:4,unsellable:0}],listing:[{asin:'B000000001',sku:'demo'}],monthly:{'2026-11':{complete:true,sales:{B000000001:20}}}}}
test('keeps sales packages and inventory categories separate',()=>{const r=validate(good(),30,now);assert.equal(r.sales[0]['Units Ordered'],12);assert.equal(r.inv[0]['afn-inbound-shipped-quantity'],2);assert.equal(r.history['2026-11'].sales.B000000001,20)});
for(const [name,modify] of [['wrong marketplace',p=>p.marketplace='UK'],['pairs not packages',p=>p.unit='pairs'],['stale',p=>p.fetched_at='2026-12-20T12:00:00Z'],['bad date',p=>p.sales_start='2026-11-30'],['missing inventory',p=>delete p.inventory[0].receiving],['duplicated sales',p=>p.sales.push(p.sales[0])],['partial month',p=>p.monthly['2026-11'].complete=false],['partial SKU inventory',p=>p.listing.push({asin:'B000000001',sku:'demo2'})]])test('reject '+name,()=>{let p=good();modify(p);assert.throws(()=>validate(p,30,now))});
test('missing data is not invented',()=>{let p=good();p.listing.push({asin:'B000000002',sku:'missing'});const r=validate(p,30,now);assert.equal(r.sales.length,1);assert.equal(r.inv.length,1)});
