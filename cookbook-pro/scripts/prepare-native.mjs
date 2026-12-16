import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
const origin=process.env.COOKBOOK_RELEASE_ORIGIN||'';
if(!/^https:\/\/[A-Za-z0-9.-]+$/.test(origin))throw Error('COOKBOOK_RELEASE_ORIGIN 必须是已确认的 HTTPS 源站');
const dest='android/app/src/main/assets';await rm(dest,{recursive:true,force:true});await mkdir(dest,{recursive:true});
await cp('public',dest,{recursive:true,filter:p=>!/(^|[/\\])(releases|android-release\.json)$/.test(p)});
const file=dest+'/index.html';let s=await readFile(file,'utf8');s=s.replace('connect-src \'self\' https://xzgdkynnbwwrtwfhhxgy.supabase.co',"connect-src 'self' https://xzgdkynnbwwrtwfhhxgy.supabase.co "+origin);await writeFile(file,s);
