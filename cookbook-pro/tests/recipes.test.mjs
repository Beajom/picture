import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {RECIPES,findRecipe,searchRecipes,stockSuggestions} from '../public/recipes.mjs';
test('100 recipes have cuisine tags, ingredients, seasonings and practical steps',()=>{assert.ok(RECIPES.length>=100);assert.equal(new Set(RECIPES.map(x=>x.id)).size,RECIPES.length);assert.ok(new Set(RECIPES.map(x=>x.data.cuisine)).size>=10);for(const r of RECIPES){assert.ok(r.data.ingredients.length>0);assert.ok(r.data.ingredients.every(x=>Number(x.quantity)>0&&x.unit));assert.ok(r.data.seasonings);assert.ok(r.data.steps.length>=3);assert.equal(typeof r.data.notes,'string')}});
test('dish and alias lookup prioritizes own recipe',()=>{assert.equal(findRecipe('家常豆腐怎么做？').id,'tofu');assert.equal(findRecipe('西红柿炒鸡蛋').id,'tomato');assert.equal(findRecipe('不存在的菜'),null);assert.equal(findRecipe('家常豆腐',[{id:'mine',title:'家常豆腐',data:{}}]).id,'mine')});
test('search ingredient and category',()=>{assert.ok(searchRecipes('木耳').some(x=>x.id==='tofu'));assert.ok(searchRecipes('','汤类').every(x=>x.data.category==='汤类'))});
test('stock suggestions exclude zero stock',()=>{assert.equal(stockSuggestions([{title:'老豆腐',data:{quantity:1}}])[0].r.id,'tofu');assert.equal(stockSuggestions([{title:'老豆腐',data:{quantity:0}}]).length,0)});
test('recipe form and library actions exist',()=>{const s=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');assert.ok(!s.includes(String.fromCharCode(92,36,123)));assert.ok(s.includes("case'template-add'"));assert.ok(s.includes("askLocal(q)"));assert.ok(s.includes("case'delete'"))});

test('Enshi Tujia family recipes are included with practical ingredients and steps',()=>{
 const local=RECIPES.filter(x=>x.data.cuisine==='恩施土家菜');
 assert.equal(local.length,50);assert.equal(RECIPES.length,150);
 assert.ok(local.some(x=>x.id==='enshi-hezha'));
 assert.ok(local.some(x=>x.id==='enshi-zha-bacon'));
 assert.ok(local.some(x=>x.id==='enshi-kang-potato'));
 for(const r of local){assert.ok(r.data.ingredients.length>=3);assert.ok(r.data.ingredients.every(i=>Number(i.quantity)>0&&i.unit));assert.ok(r.data.steps.length>=3);assert.ok(r.data.seasonings)}
});
test('family cookbook supports hiding and restoring built-in recipes per space',()=>{
 const s=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');
 assert.ok(s.includes("hiddenTemplateIds"));
 assert.ok(s.includes("case'template-hide'"));
 assert.ok(s.includes("case'template-restore'"));
 assert.ok(s.includes("已删除的参考菜谱"));
 assert.ok(s.includes("kind==='enshimenu'"));
 assert.ok(s.includes("Math.min(30,Math.max(1,Number(people[1])))"));
});

test('Enshi quick filter and hidden stock suggestions',()=>{const s=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');assert.ok(s.includes("case'library-local'"));assert.ok(s.includes("case'template-restore'"));assert.ok(!stockSuggestions([{title:'老豆腐',data:{quantity:1}}],[],new Set(['tofu'])).some(x=>x.r.id==='tofu'));});
