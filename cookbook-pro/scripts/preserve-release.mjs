import {createHash} from 'node:crypto';import {mkdir,writeFile} from 'node:fs/promises';
const origin=process.argv[2];if(!/^https:\/\/[A-Za-z0-9.-]+$/.test(origin||''))throw Error('invalid trusted release origin');
const response=await fetch(origin+'/android-release.json',{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000)});
if(response.status===404){console.log('No currently published APK');process.exit(0)}
if(!response.ok)throw Error('Cannot verify existing update manifest; stop deployment');
const release=await response.json();if(!Number.isSafeInteger(release.versionCode)||!/^\/releases\/[A-Za-z0-9._-]+\.apk$/.test(release.apkPath)||!/^[0-9a-f]{64}$/.test(release.sha256))throw Error('Invalid existing release');
const apk=await fetch(origin+release.apkPath,{redirect:'error',signal:AbortSignal.timeout(60000)});if(!apk.ok)throw Error('Cannot retrieve existing APK');
const bytes=Buffer.from(await apk.arrayBuffer());if(bytes.length>25*1024*1024||createHash('sha256').update(bytes).digest('hex')!==release.sha256)throw Error('Existing APK validation failed');
await mkdir('public/releases',{recursive:true});await writeFile('public'+release.apkPath,bytes);await writeFile('public/android-release.json',JSON.stringify(release,null,2)+'\n');
