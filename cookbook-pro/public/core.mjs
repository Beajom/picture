export const VERSION='1.0.0-preview.4';
export const CATEGORIES='家常菜 下饭菜 早餐 荤菜 素菜 凉菜 汤类 海鲜 主食 面食 炖菜 烧烤 空气炸锅 电饭煲 烤箱料理 减脂餐 快手菜 甜品 饮品 宴客菜 年夜饭 其他'.split(' ');
export const today=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const uid=()=>crypto.randomUUID();
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function ingredients(s){return s.split('\n').filter(x=>x.trim()).map(x=>{let m=x.trim().match(/^(.+?)\s+(\d+(?:\.\d+)?)\s+(.+)$/);if(!m||Number(m[2])<=0)throw Error('食材格式：名称 数量 单位，例如 鸡蛋 2 个');return {name:m[1].trim(),quantity:Number(m[2]),unit:m[3].trim()}})}
export const ingredientText=a=>(a||[]).map(x=>`${x.name} ${x.quantity} ${x.unit}`).join('\n');
export function needs(recipes,stock){let m=new Map;for(let r of recipes)for(let i of r.ingredients||[]){let k=JSON.stringify([i.name.trim(),i.unit]);let v=m.get(k)||{name:i.name.trim(),unit:i.unit,quantity:0};v.quantity+=i.quantity*(r.factor||1);m.set(k,v)}for(let s of stock){let k=JSON.stringify([s.title.trim(),s.data.unit]);if(m.has(k))m.get(k).quantity-=s.data.quantity}return [...m.values()].filter(x=>x.quantity>0).map(x=>({...x,quantity:Math.round(x.quantity*1000)/1000}))}
export const daysLeft=d=>d?Math.round((Date.parse(d+'T00:00:00Z')-Date.parse(today()+'T00:00:00Z'))/86400000):Infinity;
export function mergeRows(rows,queue){let m=new Map(rows.map(r=>[r.id,r]));for(let op of queue)m.set(op.row.id,op.row);return [...m.values()]}
export function updatePayload(op){return {title:op.row.title,data:op.row.data,deleted_at:op.row.deleted_at??null,version:op.base+1}}
