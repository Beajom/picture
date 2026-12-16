export const VERSION='1.3.0';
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


export function parseRecipeText(text){
 const lines=String(text||'').replace(/\r/g,'').split('\n').map(x=>x.trim()).filter(Boolean);
 if(!lines.length)throw Error('请粘贴菜谱文字');
 const clean=x=>x.replace(/^\s*(?:[-*•·]|\d+[.、．)]?)\s*/,'').trim();
 const result={title:clean(lines[0]),ingredients:[],steps:[],seasonings:'',notes:'',rawImport:String(text)};
 let section='notes',notes=[],seasonings=[];
 const addIngredient=line=>{
  const value=clean(line);
  const m=value.match(/^(.+?)\s*(?:[:：])?\s*(\d+(?:\.\d+)?)\s*(g|kg|ml|l|克|千克|毫升|升|个|只|根|片|瓣|勺|汤匙|茶匙|杯|把|条|块)$/i);
  if(m)result.ingredients.push({name:m[1].trim(),quantity:Number(m[2]),unit:m[3]});
  else if(value)notes.push('食材待确认：'+value);
 };
 for(let i=1;i<lines.length;i++){
  let line=lines[i];
  let inline=line.match(/^(食材|用料|原料|配料|所需食材|ingredients)\s*[:：]\s*(.+)$/i);
  if(inline){section='ingredients';addIngredient(inline[2]);continue}
  inline=line.match(/^(调料|调味料|调味品|seasonings)\s*[:：]\s*(.+)$/i);
  if(inline){section='seasonings';seasonings.push(clean(inline[2]));continue}
  inline=line.match(/^(步骤|做法|制作步骤|烹饪步骤|instructions|directions)\s*[:：]\s*(.+)$/i);
  if(inline){section='steps';result.steps.push(clean(inline[2]));continue}
  if(/^(食材|用料|原料|配料|所需食材|ingredients)\s*[:：]?$/i.test(line)){section='ingredients';continue}
  if(/^(调料|调味料|调味品|seasonings)\s*[:：]?$/i.test(line)){section='seasonings';continue}
  if(/^(步骤|做法|制作步骤|烹饪步骤|instructions|directions)\s*[:：]?$/i.test(line)){section='steps';continue}
  if(section==='ingredients')addIngredient(line);
  else if(section==='steps')result.steps.push(clean(line));
  else if(section==='seasonings')seasonings.push(clean(line));
  else notes.push(line);
 }
 result.seasonings=seasonings.join('\n');
 result.notes=notes.join('\n');
 return result;
}

export function portionCount(value,fallback=2){
 const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=30?n:fallback;
}
function roundTo(value,step){return Math.round(value/step)*step}
function smartQuantity(amount,from,to,unit='',name='',seasoning=false){
 const old=portionCount(from),n=portionCount(to,old),q=Number(amount);
 if(!Number.isFinite(q)||q<=0||old===n)return q;
 const ratio=n/old;
 const power=seasoning?0.62:(/肉|牛|猪|鸡|鸭|鱼|虾|排骨|豆腐|蛋|海蛎/.test(name)?0.9:0.78);
 const raw=q*Math.pow(ratio,power);
 const u=String(unit).toLowerCase();
 if(/^(个|只|根|片|瓣|颗|朵|把|条|块|头|段|张|盒|碗|枚|杯)$/.test(u)){
  const step=q<1||raw<1?0.5:1;
  return Math.max(step,roundTo(raw,step));
 }
 if(/^(克|g|千克|公斤|kg)$/.test(u)){
  const step=seasoning?(raw>=15?5:raw>=4?1:0.5):(raw>=500?50:raw>=200?25:raw>=70?10:5);
  return Math.max(step,roundTo(raw,step));
 }
 if(/^(毫升|ml|升|l)$/.test(u)){
  const step=seasoning?(raw>=15?5:raw>=5?2:1):(raw>=100?10:5);
  return Math.max(step,roundTo(raw,step));
 }
 return Math.max(0.5,Math.round(raw*2)/2);
}
export function scaleAmount(amount,from,to,unit='',name=''){return smartQuantity(amount,from,to,unit,name,false)}
export function scaleRecipeText(text,from,to){
 if(portionCount(from)===portionCount(to))return String(text??'');
 // 调味料用较缓的增量并取厨房常用刻度；步骤里的火候、时间和温度不改。
 return String(text??'').replace(/(?<![\d./])(\d+(?:\.\d+)?)(?:([–—~-])(\d+(?:\.\d+)?))?(\s*)(千克|公斤|毫升|汤匙|茶匙|大勺|小勺|克|升|个|只|根|片|瓣|勺|杯|把|条|块|kg\b|ml\b|g\b|l\b)/gi,(_,a,sep,b,space,unit)=>{
  const x=smartQuantity(a,from,to,unit,'',true);
  const y=sep?smartQuantity(b,from,to,unit,'',true):null;
  return String(x)+(sep?sep+y:'')+space+unit;
 });
}
export function scaleRecipe(data,to){
 const from=portionCount(data.servings),n=portionCount(to,from);
 return {...data,servings:n,ingredients:(data.ingredients||[]).map(i=>({...i,quantity:smartQuantity(i.quantity,from,n,i.unit,i.name,false)})),seasonings:scaleRecipeText(data.seasonings,from,n),steps:[...(data.steps||[])]};
}

export function clipboardImages(data){
 const out=[],seen=new Set();
 const add=file=>{
  if(!file||!String(file.type||'').toLowerCase().startsWith('image/'))return;
  const key=[file.name||'',file.size||0,file.type||'',file.lastModified||0].join('|');
  if(!seen.has(key)){seen.add(key);out.push(file)}
 };
 for(const file of Array.from(data?.files||[]))add(file);
 for(const item of Array.from(data?.items||[])){
  if(item?.kind==='file'&&String(item.type||'').toLowerCase().startsWith('image/')){
   try{add(item.getAsFile?.())}catch{}
  }
 }
 return out;
}
