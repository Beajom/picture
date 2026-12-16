const state=document.querySelector('#state'),download=document.querySelector('#download');
try{
 const res=await fetch('/android-release.json',{cache:'no-store'});if(!res.ok)throw Error('没有已发布安装包');
 const release=await res.json();if(!Number.isSafeInteger(release.versionCode)||release.versionCode<=0||typeof release.versionName!=='string'||!/^\/releases\/[A-Za-z0-9._-]+\.apk$/.test(release.apkPath)||!/^[0-9a-f]{64}$/.test(release.sha256))throw Error('安装清单无效');
 const check=await fetch(release.apkPath,{method:'HEAD',cache:'no-store'});if(!check.ok||!check.headers.get('Content-Type')?.includes('application/vnd.android.package-archive'))throw Error('安装包尚未上线');
 state.textContent='可下载版本：'+release.versionName;download.href=release.apkPath;download.hidden=false;
}catch(e){state.textContent='当前尚未发布 Android APK。可以先使用网页版；不会提供假安装包。'}
