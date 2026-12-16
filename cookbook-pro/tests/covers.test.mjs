import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {recipeCover} from '../public/cover-catalog.mjs';
import {RECIPES} from '../public/recipes.mjs';
test('all built-in recipes have no automatic cover',()=>{assert.ok(RECIPES.length>=100);for(const r of RECIPES)assert.equal(recipeCover(r),null)});
test('private photos are preserved including previously saved template recipes',()=>{const r={kind:'recipe',id:'own',data:{templateId:'tofu',hideBuiltinCover:true,images:['user/uid/own.jpg']}};assert.deepEqual(recipeCover(r),{kind:'private',path:'user/uid/own.jpg'});r.data.images=[];assert.equal(recipeCover(r),null)});
test('no photos for a recipe without uploaded images',()=>{assert.equal(recipeCover(null),null);assert.equal(recipeCover({data:{templateId:'chicken'}}),null)});
test('no bundled recipe photos or cached automatic photo URLs',()=>{for(const p of ['recipe-covers','recipe-covers-hd'])assert.equal(existsSync(new URL('../public/'+p,import.meta.url)),false);const sw=readFileSync(new URL('../public/sw.js',import.meta.url),'utf8');assert.ok(!sw.includes('/recipe-covers'));const app=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');assert.ok(!app.includes('builtinCover('));assert.ok(app.includes("uploadFiles("));});
