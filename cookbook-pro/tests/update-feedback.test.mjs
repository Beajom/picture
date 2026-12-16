import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkUpdate} from '../public/update.mjs';
test('native update forwards the manual flag to bridge',async()=>{let seen;globalThis.window={CookBookNative:{checkUpdate(v){seen=v}}};try{await checkUpdate({manual:true,notify:()=>{}});assert.equal(seen,true)}finally{delete globalThis.window}});
test('native bridge failure is surfaced rather than silently ignored',async()=>{let message='';globalThis.window={CookBookNative:{checkUpdate(){throw Error('bridge unavailable')}}};try{await checkUpdate({manual:true,notify:x=>message=x});assert.match(message,/无法启动更新检查/)}finally{delete globalThis.window}});
test('Android update source includes busy feedback, cache busting, fallback and original signature verification',()=>{const s=readFileSync(new URL('../android/app/src/main/java/com/cookbookpro/kitchen/MainActivity.java',import.meta.url),'utf8');assert.ok(s.includes('manualCheckRequested.set(true)'));assert.ok(s.includes('正在检查更新'));assert.ok(s.includes('android-release.json?check='));assert.ok(s.includes('showCheckFailure'));assert.ok(s.includes('public void openInstallPage()'));assert.ok(s.includes('if(!certs(next).equals(certs(current)))'));assert.ok(s.includes('hex(digest.digest()).equals(expected)'))});
