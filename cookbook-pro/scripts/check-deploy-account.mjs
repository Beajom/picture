import {appendFile} from 'node:fs/promises';
const token=process.env.CLOUDFLARE_API_TOKEN;
if(!token)throw Error('Existing Cloudflare deployment token not configured.');
const api=async path=>{const r=await fetch('https://api.cloudflare.com/client/v4'+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)});return {status:r.status,data:await r.json()}};
let account=process.env.CLOUDFLARE_ACCOUNT_ID||'';
if(!account){
 const {status,data}=await api('/accounts?per_page=50');if(status!==200||!data.success)throw Error('Cannot discover authorized Cloudflare account');
 const choices=[];for(const a of data.result||[]){if(!/^[a-f0-9]{32}$/.test(a.id))continue;const p=await api('/accounts/'+a.id+'/workers/scripts/amazon-supply-workbench-free/settings');if(p.status===200&&p.data.success)choices.push(a.id)}
 if(choices.length!==1)throw Error('Cannot identify the previously authorized account unambiguously');account=choices[0];
}
if(!/^[a-f0-9]{32}$/.test(account))throw Error('Invalid Cloudflare account identifier');
const sub=await api('/accounts/'+account+'/workers/subdomain');
if(sub.status!==200||!sub.data.success||sub.data.result?.subdomain!=='chongyu0502')throw Error('Cloudflare account/subdomain mismatch; refusing to deploy');
const origin='https://cookbook-pro-cloud.chongyu0502.workers.dev';
const settings=await api('/accounts/'+account+'/workers/scripts/cookbook-pro-cloud/settings');
const existing=settings.status===200&&settings.data.success;
if(!existing&&settings.status!==404)throw Error('Worker lookup failed; refusing to overwrite');
if(existing){const page=await fetch(origin+'/cloud.mjs',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000)});if(!page.ok||!(await page.text()).includes('xzgdkynnbwwrtwfhhxgy'))throw Error('Existing Worker belongs to an unverified project; no modification');}
await appendFile(process.env.GITHUB_ENV,'CLOUDFLARE_ACCOUNT_ID='+account+'\nCOOKBOOK_RELEASE_ORIGIN='+origin+'\nCOOKBOOK_EXISTING_WORKER='+existing+'\n');
console.log('Independent Worker target confirmed; existing deployment = '+existing);
