import {portionCount,scaleRecipe} from './core.mjs';
// Local meal recommendations: no model calls and no automatic database writes.
const meat=/猪|牛|羊|鸡肉|鸡腿|鸡胸|鸡块|鸭|鱼|虾|排骨|肉|香肠|乳鸽|海蛎|火腿|虾皮|腊味/;
export function mealRole(r){
 const d=r.data||{},c=d.category||'',names=(d.ingredients||[]).map(i=>i.name).join(' ');
 if(/汤|羹/.test(c))return '汤';
 if(/主食|早餐|小吃/.test(c))return '主食';
 if(meat.test(names)||/荤菜|海鲜|炖菜|宴客菜/.test(c))return '荤';
 return '素';
}
export function mealPool(builtin,personal=[],hidden=new Set(),excluded=''){
 const tokens=String(excluded||'').split(/[,，、;；\s]+/).map(x=>x.trim().toLowerCase()).filter(Boolean);
 const own=personal.filter(x=>!x.deleted_at).map(x=>({...x,personal:true}));
 const ownTemplates=new Set(own.map(x=>x.data?.templateId).filter(Boolean));
 return [...own,...builtin.filter(x=>!hidden.has(x.id)&&!ownTemplates.has(x.id))].filter(r=>r.data?.ingredients?.length&&r.data?.steps?.length&&!tokens.some(t=>JSON.stringify([r.title,r.data.ingredients,r.data.seasonings]).toLowerCase().includes(t)));
}
export const dishKey=r=>(r.personal?'own:':'builtin:')+r.id;
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
export function recommendMeal(pool,{date='',meal='午餐',people=2,round=0,avoid=[],local=true}={}){
 const n=portionCount(people,2),roles=n===1?['荤','素']:n<=2?['荤','素','汤']:n<=4?['荤','素','荤','汤']:n<=6?['荤','荤','素','素','汤']:n<=10?['荤','荤','荤','素','素','汤','素']:['荤','荤','荤','荤','素','素','素','汤','素'];
 const selected=[],used=new Set(avoid),seed=[date,meal,round].join('|');
 const rank=r=>(local&&r.data.cuisine==='恩施土家菜'?0:1)+(r.personal?-.15:0);
 const sort=(a,b)=>rank(a)-rank(b)||hash(seed+dishKey(a))-hash(seed+dishKey(b));
 for(const role of roles){
  const candidates=pool.filter(r=>!used.has(dishKey(r))&&!selected.some(x=>x.title===r.title)&&mealRole(r)===role).sort(sort);
  if(candidates.length){const r=candidates[0];selected.push(r);used.add(dishKey(r))}
 }
 return selected;
}
export function menuRefs(recipes){return {recipeIds:recipes.filter(x=>x.personal).map(x=>x.id),templateIds:recipes.filter(x=>!x.personal).map(x=>x.id)}}
export function resolveMenu(data,personal,builtin){
 return [...(data.recipeIds||[]).map(id=>personal.find(r=>r.id===id)).filter(Boolean).map(r=>({...r,personal:true})),...(data.templateIds||[]).map(id=>builtin.find(r=>r.id===id)).filter(Boolean)];
}
export function mealIngredients(menu,personal,builtin){
 return resolveMenu(menu,personal,builtin).map(r=>({ingredients:scaleRecipe(r.data,portionCount(menu.servings,2)).ingredients,factor:1}));
}
