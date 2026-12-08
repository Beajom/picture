package com.beajom.privatevault;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.content.Intent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ClipDescription;
import android.content.Context;
import android.net.Uri;
import android.view.WindowManager;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import org.json.JSONObject;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.biometrics.BiometricManager;
import android.os.Build;
import android.os.CancellationSignal;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/assets/";
    private WebView web;
    private boolean screenLockedPending=false;
    private boolean screenReceiverRegistered=false;
    private final android.content.BroadcastReceiver screenReceiver=new android.content.BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){
            if(Intent.ACTION_SCREEN_OFF.equals(intent.getAction())){screenLockedPending=true;if(web!=null)web.evaluateJavascript("if(window.pvDeviceLocked)window.pvDeviceLocked()",null);}
        }
    };
    private boolean updateBusy=false;
    private boolean manualUpdateRequested=false;
    private boolean checkingUpdate=false;
    private int updateGeneration=0;
    private volatile boolean cancelUpdateDownload=false;
    private android.app.ProgressDialog updateProgress;
    private JSONObject cachedVersion;
    private long cachedVersionAt=0;
    private long lastAutoCheck=0;
    private final String metadataFast="https://raw.githubusercontent.com/Beajom/picture/passvault-updates/passvault-version.json";
    private final String metadataFallback="https://github.com/Beajom/picture/releases/download/privatevault-updates/privatevault-version.json";
    private void updateMessage(String message){runOnUiThread(()->{if(!isFinishing()&&!isDestroyed())Toast.makeText(this,message,Toast.LENGTH_SHORT).show();});}
    private void updateState(String message,boolean busy){
        runOnUiThread(()->{if(web!=null&&!isFinishing()&&!isDestroyed())web.evaluateJavascript("if(window.pvUpdateStatus)window.pvUpdateStatus("+JSONObject.quote(message)+","+busy+")",null);});
    }
    private java.net.HttpURLConnection openUpdateConnection(String address,boolean metadata,long deadline)throws Exception{
        java.net.URL url=new java.net.URL(address);
        for(int i=0;i<6;i++){
            String host=url.getHost().toLowerCase(java.util.Locale.ROOT);
            if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||!(url.getPort()==-1||url.getPort()==443)||!(host.equals("github.com")||host.equals("release-assets.githubusercontent.com")||host.equals("objects.githubusercontent.com")||(metadata&&host.equals("raw.githubusercontent.com"))))throw new IOException("Unexpected download host");
            long remaining=deadline-android.os.SystemClock.elapsedRealtime();
            if(remaining<=0)throw new java.net.SocketTimeoutException("Update timeout");
            int limit=(int)Math.min(remaining,metadata?3500:12000);
            java.net.HttpURLConnection c=(java.net.HttpURLConnection)url.openConnection();
            c.setConnectTimeout(limit);c.setReadTimeout(limit);c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            if(metadata){c.setRequestProperty("Cache-Control","no-cache, no-store, max-age=0");c.setRequestProperty("Pragma","no-cache");}
            int status;
            try{status=c.getResponseCode();}catch(Exception e){c.disconnect();throw e;}
            if(status>=300&&status<400){String target=c.getHeaderField("Location");c.disconnect();if(target==null)throw new IOException("Missing redirect");url=new java.net.URL(url,target);continue;}
            if(status!=200){c.disconnect();throw new IOException("HTTP "+status);}
            return c;
        }
        throw new IOException("Too many redirects");
    }
    private JSONObject fetchUpdateMetadata(String address,long deadline)throws Exception{
        java.net.HttpURLConnection c=openUpdateConnection(address,true,deadline);
        try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){if(out.size()+n>32768||android.os.SystemClock.elapsedRealtime()>deadline)throw new IOException("Version response exceeded limits");out.write(buf,0,n);}
            JSONObject o=new JSONObject(new String(out.toByteArray(),StandardCharsets.UTF_8));
            long v=o.getLong("versionCode");String label=o.getString("versionName"),digest=o.getString("sha256"),url=o.getString("apkUrl");
            if(!getPackageName().equals(o.getString("packageName"))||v<1||!digest.matches("(?i)[0-9a-f]{64}")||!url.equals("https://github.com/Beajom/picture/releases/download/privatevault-v"+v+"/PrivateVault.apk")||label.length()>40)throw new IOException("Invalid metadata");
            return o;
        }finally{c.disconnect();}
    }
    private long installedVersion()throws Exception{
        android.content.pm.PackageInfo p=getPackageManager().getPackageInfo(getPackageName(),0);
        return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;
    }
    private boolean sameSigner(android.content.pm.PackageInfo archive)throws Exception{
        int flags=Build.VERSION.SDK_INT>=28?android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES:android.content.pm.PackageManager.GET_SIGNATURES;
        android.content.pm.PackageInfo current=getPackageManager().getPackageInfo(getPackageName(),flags);
        android.content.pm.Signature[] a=Build.VERSION.SDK_INT>=28?archive.signingInfo.getApkContentsSigners():archive.signatures;
        android.content.pm.Signature[] b=Build.VERSION.SDK_INT>=28?current.signingInfo.getApkContentsSigners():current.signatures;
        return a!=null&&b!=null&&a.length==1&&b.length==1&&a[0].equals(b[0]);
    }
    private String hex(byte[] bytes){StringBuilder b=new StringBuilder();for(byte x:bytes)b.append(String.format(java.util.Locale.ROOT,"%02x",x&255));return b.toString();}

    private void clearCheck(int request,String message,boolean toast){
        if(request!=updateGeneration)return;
        updateGeneration++;checkingUpdate=false;updateBusy=false;
        updateState(message,false);if(toast)updateMessage(message);
        manualUpdateRequested=false;
    }
    private void checkUpdate(boolean manual){
        if(!"com.beajom.privatevault".equals(getPackageName())){if(manual)updateMessage("请安装正式签名版本");return;}
        if(updateBusy){
            if(manual){manualUpdateRequested=true;updateMessage(checkingUpdate?"正在检查新版本…":"更新正在进行中");if(checkingUpdate)updateState("正在检查新版本…",true);}
            return;
        }
        long now=android.os.SystemClock.elapsedRealtime();
        if(!manual&&lastAutoCheck!=0&&now-lastAutoCheck<60000)return;
        if(!manual)lastAutoCheck=now;
        updateBusy=true;checkingUpdate=true;manualUpdateRequested=manual;
        final int request=++updateGeneration;
        if(manual)updateMessage("正在检查新版本…");
        updateState("正在检查新版本…",true);
        if(!manual&&cachedVersion!=null&&now-cachedVersionAt<15000){
            showVersionResult(request,cachedVersion);return;
        }
        final long deadline=now+12000;
        handler.postDelayed(()->{if(request==updateGeneration&&checkingUpdate)clearCheck(request,"检查超时，请稍后重试",manualUpdateRequested);},12000);
        new Thread(()->{
            try{
                JSONObject o;
                JSONObject primary=null;
                long current=installedVersion();
                String nonce="?t="+System.currentTimeMillis();
                try{primary=fetchUpdateMetadata(metadataFast+nonce,Math.min(deadline,android.os.SystemClock.elapsedRealtime()+4500));}catch(Exception ignored){}
                if(primary!=null&&primary.getLong("versionCode")>current){o=primary;}
                else{
                    JSONObject secondary=null;
                    try{secondary=fetchUpdateMetadata(metadataFallback+nonce,deadline);}catch(Exception ignored){}
                    if(secondary==null)throw new IOException("Unable to confirm latest version");
                    o=primary!=null&&primary.getLong("versionCode")>secondary.getLong("versionCode")?primary:secondary;
                }
                final JSONObject result=o;
                runOnUiThread(()->{if(request!=updateGeneration||!checkingUpdate)return;cachedVersion=result;cachedVersionAt=android.os.SystemClock.elapsedRealtime();showVersionResult(request,result);});
            }catch(Exception e){runOnUiThread(()->{if(request==updateGeneration&&checkingUpdate)clearCheck(request,"网络连接失败，请重试",manualUpdateRequested);});}
        },"pv-update-check").start();
    }
    private void showVersionResult(int request,JSONObject o){
        if(request!=updateGeneration||!checkingUpdate)return;
        try{
            long version=o.getLong("versionCode");String label=o.getString("versionName"),digest=o.getString("sha256").toLowerCase(java.util.Locale.ROOT),url=o.getString("apkUrl");
            if(version<=installedVersion()){clearCheck(request,"当前已是最新版本 "+label,manualUpdateRequested);return;}
            checkingUpdate=false;manualUpdateRequested=false;
            updateState("发现新版本 "+label,true);
            if(!foreground||isFinishing()||isDestroyed()||bioActive){clearCheck(request,"发现新版，请在设置中检查更新",false);return;}
            new android.app.AlertDialog.Builder(this).setTitle("发现新版本 "+label).setMessage("下载并验证签名后，由系统确认安装。原有账号和密码保持不变。").setNegativeButton("稍后",(d,x)->clearCheck(request,"发现新版 "+label,false)).setPositiveButton("立即更新",(d,x)->downloadUpdate(request,url,digest,version)).setOnCancelListener(d->clearCheck(request,"发现新版 "+label,false)).show();
        }catch(Exception e){clearCheck(request,"版本信息异常，请重试",manualUpdateRequested);}
    }
    private void downloadUpdate(int request,String url,String digest,long version){
        if(request!=updateGeneration)return;
        cancelUpdateDownload=false;
        updateState("正在下载更新…",true);
        updateProgress=new android.app.ProgressDialog(this);
        updateProgress.setTitle("正在更新 PassVault");
        updateProgress.setMessage("正在连接下载服务器…");
        updateProgress.setProgressStyle(android.app.ProgressDialog.STYLE_HORIZONTAL);
        updateProgress.setMax(100);updateProgress.setIndeterminate(true);
        updateProgress.setCancelable(false);
        updateProgress.setButton(android.content.DialogInterface.BUTTON_NEGATIVE,"取消",(d,x)->{cancelUpdateDownload=true;updateState("正在取消下载…",true);});
        updateProgress.show();
        new Thread(()->{
            File file=new File(getCacheDir(),"privatevault-update.apk");
            File part=new File(getCacheDir(),"privatevault-update.part");
            try{
                final long deadline=android.os.SystemClock.elapsedRealtime()+120000;
                java.net.HttpURLConnection c=openUpdateConnection(url,false,deadline);
                long length=c.getContentLengthLong();
                java.security.MessageDigest hash=java.security.MessageDigest.getInstance("SHA-256");
                try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(part)){
                    byte[] buf=new byte[16384];int n;long total=0,lastProgress=0;
                    while((n=in.read(buf))!=-1){
                        if(cancelUpdateDownload||android.os.SystemClock.elapsedRealtime()>deadline)throw new IOException("Download cancelled or timed out");
                        total+=n;if(total>40L*1024*1024)throw new IOException("APK too large");hash.update(buf,0,n);out.write(buf,0,n);
                        long now=android.os.SystemClock.elapsedRealtime();
                        if(now-lastProgress>=150){
                            lastProgress=now;final long count=total;final int percent=length>0?(int)Math.min(100,total*100/length):-1;
                            runOnUiThread(()->{if(request!=updateGeneration||updateProgress==null)return;String status=percent>=0?"下载中 "+percent+"%":"已下载 "+(count/1024)+" KB";updateProgress.setMessage(status);if(percent>=0){updateProgress.setIndeterminate(false);updateProgress.setProgress(percent);}updateState(status,true);});
                        }
                    }
                }finally{c.disconnect();}
                if(cancelUpdateDownload)throw new IOException("Cancelled");
                runOnUiThread(()->{if(request==updateGeneration&&updateProgress!=null){updateProgress.setProgress(100);updateProgress.setMessage("正在验证安装包签名…");updateState("正在验证签名…",true);}});
                if(!digest.equals(hex(hash.digest())))throw new IOException("Hash mismatch");
                int flags=Build.VERSION.SDK_INT>=28?android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES:android.content.pm.PackageManager.GET_SIGNATURES;
                android.content.pm.PackageInfo a=getPackageManager().getPackageArchiveInfo(part.getAbsolutePath(),flags);
                if(a==null||!getPackageName().equals(a.packageName)||(Build.VERSION.SDK_INT>=28?a.getLongVersionCode():a.versionCode)!=version||version<=installedVersion()||!sameSigner(a))throw new SecurityException("Package or signer mismatch");
                if(cancelUpdateDownload)throw new IOException("Cancelled");
                if(file.exists()&&!file.delete())throw new IOException("Unable to replace cached APK");
                if(!part.renameTo(file))throw new IOException("Unable to stage APK");
                runOnUiThread(()->{
                    if(request!=updateGeneration)return;
                    dismissUpdateProgress();clearCheck(request,"下载完成，签名验证通过",false);
                    if(!foreground||isFinishing()||isDestroyed())return;
                    if(!getPackageManager().canRequestPackageInstalls()){
                        new android.app.AlertDialog.Builder(this).setTitle("允许应用内更新").setMessage("请允许 PassVault 安装应用，授权后返回即可继续。").setNegativeButton("取消",null).setPositiveButton("打开系统设置",(d,x)->{try{startActivityForResult(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())),42);}catch(Exception e){updateMessage("无法打开系统设置");}}).show();return;
                    }
                    installVerifiedUpdate();
                });
            }catch(Exception e){part.delete();runOnUiThread(()->{if(request!=updateGeneration)return;dismissUpdateProgress();clearCheck(request,cancelUpdateDownload?"已取消更新":"下载或安全验证失败，请重试",true);});}
        },"pv-update-download").start();
    }
    private void dismissUpdateProgress(){if(updateProgress!=null){try{updateProgress.dismiss();}catch(Exception ignored){}updateProgress=null;}}
    private void installVerifiedUpdate(){
        if(!new File(getCacheDir(),"privatevault-update.apk").isFile()){updateMessage("更新文件不存在，请重新检查");return;}
        Intent i=new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(Uri.parse("content://"+getPackageName()+".updates/verified.apk"),"application/vnd.android.package-archive");
        i.setFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try{startActivity(i);}catch(Exception e){updateMessage("系统未能打开安装器");}
    }
    private static final String BIO_ALIAS="privatevault_biometric_key_v1";
    private static final String BIO_PREF="privatevault_bio";
    private CancellationSignal bioCancel;
    private boolean bioActive=false;
    private boolean foreground=false;
    private int bioGeneration=0;
    private byte[] bioPending;
    private void clearPending(){
        if(bioPending!=null){Arrays.fill(bioPending,(byte)0);bioPending=null;}
    }
    private android.content.SharedPreferences bioPrefs(){return getSharedPreferences(BIO_PREF,MODE_PRIVATE);}
    private KeyStore bioStore() throws Exception {KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);return store;}
    private int bioStatus(){
        if(Build.VERSION.SDK_INT<30)return 0;
        try{
            if(Build.VERSION.SDK_INT>=30){
                BiometricManager m=getSystemService(BiometricManager.class);
                return m!=null && m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)==BiometricManager.BIOMETRIC_SUCCESS?1:0;
            }
            return 0;
        }catch(Exception e){return 0;}
    }
    private void bioNotify(String type,String value,String salt,String token){
        if(web==null||!foreground)return;
        web.evaluateJavascript("window.pvBiometricResult&&window.pvBiometricResult("+JSONObject.quote(type)+","+JSONObject.quote(value)+","+JSONObject.quote(salt)+","+JSONObject.quote(token)+")",null);
    }
    private void removeBio(){
        bioGeneration++;
        if(bioCancel!=null)bioCancel.cancel();
        bioCancel=null;bioActive=false;clearPending();
        bioPrefs().edit().clear().commit();
        try{bioStore().deleteEntry(BIO_ALIAS);}catch(Exception ignored){}
    }
    private String b64(byte[] b){return Base64.encodeToString(b,Base64.NO_WRAP);}
    private byte[] unb64(String s){return Base64.decode(s,Base64.NO_WRAP);}
    private void startBio(boolean enroll,String raw,String salt,String token){
        if(!foreground||bioActive||bioStatus()!=1){bioNotify("error","设备暂不支持安全指纹验证，或尚未录入指纹。",salt,token);return;}
        try{
            if(unb64(salt).length!=16)throw new Exception("salt");
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            if(enroll){
                byte[] data=unb64(raw);
                if(data.length!=32){Arrays.fill(data,(byte)0);throw new Exception("key");}
                removeBio();bioPending=data;
                KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
                KeyGenParameterSpec.Builder spec=new KeyGenParameterSpec.Builder(BIO_ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256).setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true);
                if(Build.VERSION.SDK_INT>=30)spec.setUserAuthenticationParameters(0,KeyProperties.AUTH_BIOMETRIC_STRONG);
                else spec.setUserAuthenticationValidityDurationSeconds(-1);
                gen.init(spec.build());SecretKey k=gen.generateKey();cipher.init(Cipher.ENCRYPT_MODE,k);
            }else{
                if(!salt.equals(bioPrefs().getString("salt","")))throw new Exception("vault changed");
                SecretKey k=(SecretKey)bioStore().getKey(BIO_ALIAS,null);
                if(k==null)throw new Exception("key missing");
                cipher.init(Cipher.DECRYPT_MODE,k,new GCMParameterSpec(128,unb64(bioPrefs().getString("iv",""))));
            }
            bioActive=true;bioCancel=new CancellationSignal();
            final int request=++bioGeneration;
            BiometricPrompt.Builder b=new BiometricPrompt.Builder(this).setTitle(enroll?"启用指纹解锁":"解锁密码保险箱").setSubtitle("PrivateVault · 本机安全验证").setNegativeButton("使用主密码",getMainExecutor(),(d,w)->{});
            if(Build.VERSION.SDK_INT>=30)b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG);
            b.build().authenticate(new BiometricPrompt.CryptoObject(cipher),bioCancel,getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r){
                    if(request!=bioGeneration||!foreground||!bioActive)return;
                    bioActive=false;bioCancel=null;
                    byte[] plaintext=null;
                    try{
                        Cipher c=r.getCryptoObject().getCipher();
                        c.updateAAD(salt.getBytes(StandardCharsets.UTF_8));
                        if(enroll){
                            if(bioPending==null)throw new Exception("cancelled");
                            byte[] ct=c.doFinal(bioPending);
                            boolean ok=bioPrefs().edit().putString("salt",salt).putString("iv",b64(c.getIV())).putString("wrapped",b64(ct)).commit();
                            if(!ok)throw new Exception("save");
                            bioNotify("enabled","指纹解锁已开启",salt,token);
                        }else{
                            plaintext=c.doFinal(unb64(bioPrefs().getString("wrapped","")));
                            if(plaintext.length!=32)throw new Exception("key");
                            bioNotify("unlock",b64(plaintext),salt,token);
                        }
                    }catch(Exception e){removeBio();bioNotify("error","指纹密钥已失效，请使用主密码并重新开启指纹。",salt,token);}
                    finally{clearPending();if(plaintext!=null)Arrays.fill(plaintext,(byte)0);}
                }
                @Override public void onAuthenticationError(int code,CharSequence msg){
                    if(request!=bioGeneration)return;
                    bioActive=false;bioCancel=null;clearPending();
                    if(enroll)removeBio();
                    bioNotify("error","指纹验证未完成，可使用主密码解锁。",salt,token);
                }
            });
        }catch(Exception e){
            removeBio();bioNotify("error","指纹安全密钥不可用，请使用主密码重新开启。",salt,token);
        }
    }

    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingBackup;
    private boolean pickerActive;
    private final Handler handler = new Handler(Looper.getMainLooper());
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        foreground=true;
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
        getWindow().setStatusBarColor(0xff123f45);
        getWindow().setNavigationBarColor(0xfff4f8f7);
        web = new WebView(this);
        web.setSaveEnabled(false);
        if (android.os.Build.VERSION.SDK_INT >= 26) web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebView.setWebContentsDebuggingEnabled(false);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // The resource interceptor permits only bundled assets; all other requests are denied.
        s.setSaveFormData(false);
        CookieManager.getInstance().setAcceptCookie(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return resource(r.getUrl()); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) { request.deny(); }
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCallback!=null) fileCallback.onReceiveValue(null);
                fileCallback=cb;
                try {
                    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    pickerActive=true;
                    startActivityForResult(i, 31);
                    return true;
                } catch(Exception e) {
                    pickerActive=false; fileCallback=null; cb.onReceiveValue(null); return true;
                }
            }
        });
        web.addJavascriptInterface(new NativeBridge(),"VaultNative");
        setContentView(web);
        web.loadUrl(ORIGIN+"index.html");
        try{android.content.IntentFilter f=new android.content.IntentFilter(Intent.ACTION_SCREEN_OFF);if(Build.VERSION.SDK_INT>=33)registerReceiver(screenReceiver,f,Context.RECEIVER_NOT_EXPORTED);else registerReceiver(screenReceiver,f);screenReceiverRegistered=true;}catch(Exception ignored){}
    }
    private WebResourceResponse denied() {
        return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
    }
    private WebResourceResponse resource(Uri u) {
        if (!"https".equals(u.getScheme()) || !"appassets.androidplatform.net".equals(u.getHost()) || u.getPort()!=-1) return denied();
        String p=u.getPath();
        if(p==null || !p.startsWith("/assets/")) return denied();
        String file=p.substring(8);
        String mime;
        switch(file) {
            case "index.html":mime="text/html";break;
            case "app.js":case "sync-core.js":case "sync-transport.js":mime="application/javascript";break;
            case "style.css":mime="text/css";break;
            case "icon.svg":mime="image/svg+xml";break;
            case "icon-192.png":case "icon-512.png":mime="image/png";break;
            default:return denied();
        }
        try { return new WebResourceResponse(mime,file.endsWith(".png")?null:"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),getAssets().open("web/"+file)); }
        catch(IOException e){ return denied(); }
    }
    private static final String CLOUD_ORIGIN="https://bsowbjoufjdsvmwxgyim.supabase.co";
    private static final String CLOUD_PUBLIC_KEY="sb_publishable_zN3tPJ4t7clNruACIkVK-g_UR_AMIPf";
    private final java.util.concurrent.ExecutorService cloudExecutor=java.util.concurrent.Executors.newSingleThreadExecutor();
    private boolean allowedCloudPath(String path,String method){
        if("POST".equals(method)&&("/auth/v1/token?grant_type=password".equals(path)||"/auth/v1/token?grant_type=refresh_token".equals(path)||"/auth/v1/signup".equals(path)))return true;
        if("POST".equals(method)&&"/rest/v1/passvault_vaults".equals(path))return true;
        if("GET".equals(method))return path.matches("/rest/v1/passvault_vaults[?]user_id=eq[.][0-9a-fA-F-]{36}&select=user_id,revision,envelope");
        if("PATCH".equals(method))return path.matches("/rest/v1/passvault_vaults[?]user_id=eq[.][0-9a-fA-F-]{36}&revision=eq[.][0-9]{1,16}");
        return false;
    }
    private void cloudResult(String id,int status,String body){
        runOnUiThread(()->{if(web!=null&&!isFinishing()&&!isDestroyed())web.evaluateJavascript("window.pvCloudResponse&&window.pvCloudResponse("+JSONObject.quote(id)+","+status+","+JSONObject.quote(body)+")",null);});
    }
    private void performCloudRequest(String id,String path,String method,String auth,String body){
        java.net.HttpURLConnection c=null;
        try{
            c=(java.net.HttpURLConnection)new java.net.URL(CLOUD_ORIGIN+path).openConnection();
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(5000);c.setReadTimeout(10000);c.setUseCaches(false);
            c.setRequestMethod(method);
            c.setRequestProperty("apikey",CLOUD_PUBLIC_KEY);c.setRequestProperty("Content-Type","application/json");c.setRequestProperty("Accept","application/json");c.setRequestProperty("Prefer","return=representation");
            if(!auth.isEmpty())c.setRequestProperty("Authorization",auth);
            if(!"GET".equals(method)){c.setDoOutput(true);try(OutputStream out=c.getOutputStream()){out.write(body.getBytes(StandardCharsets.UTF_8));}}
            int status=c.getResponseCode();
            if(status<200||status>=300){
                String safe="{}";
                try(InputStream err=c.getErrorStream()){
                    if(err!=null){ByteArrayOutputStream b=new ByteArrayOutputStream();byte[] buf=new byte[1024];int n;while((n=err.read(buf))!=-1&&b.size()+n<=8192)b.write(buf,0,n);
                    JSONObject raw=new JSONObject(new String(b.toByteArray(),StandardCharsets.UTF_8));String code=raw.optString("error_code",raw.optString("code",""));
                    if(code.matches("[A-Za-z0-9_]{1,80}"))safe=new JSONObject().put("error_code",code).toString();}
                }catch(Exception ignored){}
                cloudResult(id,status,safe);return;
            }
            try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){
                byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(out.size()+n>2200000)throw new IOException("response too large");out.write(buf,0,n);}
                cloudResult(id,status,new String(out.toByteArray(),StandardCharsets.UTF_8));
            }
        }catch(Exception e){cloudResult(id,503,"{}");}finally{if(c!=null)c.disconnect();}
    }
    public final class NativeBridge {
        @JavascriptInterface public void cloudRequest(String id,String path,String method,String auth,String body){
            if(id==null||path==null||method==null||auth==null||body==null||id.length()>40||path.length()>250||auth.length()>8192||body.length()>2200000||!allowedCloudPath(path,method)){return;}
            if(!path.startsWith("/auth/")&&!auth.matches("Bearer [A-Za-z0-9_.-]+")){cloudResult(id,403,"{}");return;}
            if(path.startsWith("/auth/")&&(!auth.isEmpty()||body.length()>2048)){cloudResult(id,403,"{}");return;}
            try{cloudExecutor.execute(()->performCloudRequest(id,path,method,auth,body));}catch(Exception e){cloudResult(id,503,"{}");}
        }
        @JavascriptInterface public void checkForUpdate(){runOnUiThread(()->checkUpdate(true));}
        @JavascriptInterface public void autoCheckUpdate(){runOnUiThread(()->{if(foreground&&!bioActive)checkUpdate(false);});}
        @JavascriptInterface public boolean isForeground(){return foreground;}
        @JavascriptInterface public boolean biometricAvailable(){return bioStatus()==1;}
        @JavascriptInterface public boolean biometricEnabled(String salt){return salt!=null&&salt.equals(bioPrefs().getString("salt",""))&&bioPrefs().contains("wrapped");}
        @JavascriptInterface public void enableBiometric(String raw,String salt,String token){
            if(raw==null||salt==null||token==null||raw.length()>64||salt.length()>40||token.length()>80)return;
            runOnUiThread(()->startBio(true,raw,salt,token));
        }
        @JavascriptInterface public void unlockBiometric(String salt,String token){
            if(salt==null||token==null||salt.length()>40||token.length()>80)return;
            runOnUiThread(()->startBio(false,null,salt,token));
        }
        @JavascriptInterface public void disableBiometric(){runOnUiThread(()->removeBio());}

        @JavascriptInterface public void exportBackup(String payload) {
            if(payload==null || payload.length()>30000000) return;
            try {
                JSONObject j=new JSONObject(payload);
                if(j.optInt("version")!=2 || !"private-vault".equals(j.optString("format")) || !j.has("ciphertext") || !j.has("salt") || !j.has("iv") || j.has("records")) return;
            }catch(Exception e){return;}
            runOnUiThread(()->{
                if(pickerActive) return;
                pendingBackup=payload.getBytes(StandardCharsets.UTF_8);
                Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE,"PrivateVault-backup.vault.json");
                pickerActive=true;
                try {startActivityForResult(i,32);}
                catch(Exception e){pendingBackup=null;pickerActive=false;Toast.makeText(MainActivity.this,"无法打开备份保存窗口",Toast.LENGTH_SHORT).show();}
            });
        }
        @JavascriptInterface public void copy(String value) {
            if(value==null || value.length()>6000)return;
            runOnUiThread(()->{
                ClipboardManager cm=(ClipboardManager)getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData clip=ClipData.newPlainText("PrivateVault",value);
                if(android.os.Build.VERSION.SDK_INT>=24){
                    android.os.PersistableBundle extras=new android.os.PersistableBundle();
                    extras.putBoolean("android.content.extra.IS_SENSITIVE",true);
                    clip.getDescription().setExtras(extras);
                }
                cm.setPrimaryClip(clip);
                handler.postDelayed(()->{
                    try{
                        ClipDescription d=cm.getPrimaryClipDescription();
                        if(d!=null && "PrivateVault".contentEquals(d.getLabel()) && cm.hasPrimaryClip()){
                            ClipData c=cm.getPrimaryClip();
                            if(c!=null && c.getItemCount()>0 && value.contentEquals(c.getItemAt(0).getText())){
                                if(android.os.Build.VERSION.SDK_INT>=28)cm.clearPrimaryClip();
                                else cm.setPrimaryClip(ClipData.newPlainText("",""));
                            }
                        }
                    }catch(Exception ignored){}
                },30000);
            });
        }
    }
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        if(req==42){if(getPackageManager().canRequestPackageInstalls())installVerifiedUpdate();else updateMessage("未授权安装，可稍后重试");return;}
        pickerActive=false;
        if(req==31 && fileCallback!=null){
            Uri uri=result==RESULT_OK && data!=null ? data.getData():null;
            fileCallback.onReceiveValue(uri==null?null:new Uri[]{uri});fileCallback=null;
        }else if(req==32){
            byte[] payload=pendingBackup;pendingBackup=null;
            if(result==RESULT_OK && data!=null && data.getData()!=null && payload!=null){
                try(OutputStream out=getContentResolver().openOutputStream(data.getData(),"wt")){
                    if(out==null)throw new IOException("no output");
                    out.write(payload);Toast.makeText(this,"加密备份已保存",Toast.LENGTH_SHORT).show();
                }catch(Exception e){Toast.makeText(this,"保存失败，请重试",Toast.LENGTH_LONG).show();}
            }
        }
    }
    @Override protected void onResume(){
        super.onResume();foreground=true;
        boolean locked=screenLockedPending;screenLockedPending=false;
        if(web!=null)web.evaluateJavascript((locked?"if(window.pvDeviceLocked)window.pvDeviceLocked();":"")+"if(window.pvActivityForeground)window.pvActivityForeground();if(window.pvForeground)window.pvForeground()",null);
    }
    @Override protected void onStop(){
        foreground=false;
        bioGeneration++;
        if(bioCancel!=null)bioCancel.cancel();
        bioCancel=null;bioActive=false;clearPending();
        if(web!=null)web.evaluateJavascript("if(window.pvBackground)window.pvBackground();if(window.pvActivityBackground)window.pvActivityBackground()",null);
        super.onStop();
    }
    @Override protected void onPause(){
        android.os.PowerManager pm=(android.os.PowerManager)getSystemService(Context.POWER_SERVICE);
        if(pm!=null&&!pm.isInteractive()){screenLockedPending=true;if(web!=null)web.evaluateJavascript("if(window.pvDeviceLocked)window.pvDeviceLocked()",null);}
        super.onPause();
    }
    @Override protected void onDestroy(){
        if(screenReceiverRegistered){try{unregisterReceiver(screenReceiver);}catch(Exception ignored){}}
        cloudExecutor.shutdownNow();
        cancelUpdateDownload=true;updateGeneration++;dismissUpdateProgress();
        handler.removeCallbacksAndMessages(null);
        if(web!=null){web.removeJavascriptInterface("VaultNative");web.destroy();}
        super.onDestroy();
    }
}