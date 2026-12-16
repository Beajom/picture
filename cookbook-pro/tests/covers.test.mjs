import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {COVER_CATALOG,COVER_IDS,builtinCover,recipeCover} from '../public/cover-catalog.mjs';
import {RECIPES} from '../public/recipes.mjs';
test('ten generated covers match exact recipe ids and titles',()=>{assert.equal(COVER_IDS.length,10);for(const id of COVER_IDS){const r=RECIPES.find(x=>x.id===id);assert.equal(r.title,COVER_CATALOG[id]);assert.equal(builtinCover(r),'/recipe-covers/'+id+'.webp')}});
test('private uploads take priority and clearing a cover disables the fallback',()=>{const r={kind:'recipe',id:'own',data:{templateId:'tofu',images:['user/uid/own.jpg']}};assert.deepEqual(recipeCover(r),{kind:'private',path:'user/uid/own.jpg'});r.data.images=[];assert.equal(recipeCover(r).kind,'builtin');r.data.hideBuiltinCover=true;assert.equal(recipeCover(r),null);assert.equal(recipeCover({kind:'ingredient',id:'tofu',data:{}}),null)});
test('uncovered recipes have no guessed image',()=>{assert.equal(recipeCover({kind:'recipe',id:'own',data:{templateId:'unknown'}}),null)});
test('when asset archive is supplied all ten WebP images are available',()=>{if(!existsSync(new URL('../CookBook-Pro-10-covers-web.zip',import.meta.url)))return;for(const id of COVER_IDS){const b=readFileSync(new URL('../public/recipe-covers/'+id+'.webp',import.meta.url));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP')}});
