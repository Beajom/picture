package com.cookbookpro.kitchen;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.*;
import android.widget.Toast;
import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String LOCAL = "appassets.androidplatform.net";
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final AtomicBoolean checking = new AtomicBoolean();
    private final AtomicBoolean manualCheckRequested = new AtomicBoolean();
    private volatile boolean checkingManifest;
    private WebView web;
    private ValueCallback<Uri[]> files;
    private File pendingInstall;
    private static final int PICK_FILE = 2001, ALLOW_INSTALL = 2002;
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder().addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web = new WebView(this);
        setContentView(web);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setJavaScriptCanOpenWindowsAutomatically(false);s.setSupportMultipleWindows(false);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();
                if (LOCAL.equals(u.getHost()) && "https".equals(u.getScheme())) {
                    WebResourceResponse response=loader.shouldInterceptRequest(u);
                    if(response!=null && u.getPath()!=null && u.getPath().endsWith(".mjs"))response.setMimeType("text/javascript");
                    return response==null?new WebResourceResponse("text/plain","UTF-8",404,"Not found",java.util.Collections.emptyMap(),new ByteArrayInputStream(new byte[0])):response;
                }
                return null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();return !("https".equals(u.getScheme())&&LOCAL.equals(u.getHost()));}
            @Override public void onReceivedSslError(WebView v,SslErrorHandler h,android.net.http.SslError e){h.cancel();}
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){
                if(files!=null)files.onReceiveValue(null);files=cb;
                try{startActivityForResult(p.createIntent(),PICK_FILE);return true;}catch(Exception ex){files.onReceiveValue(null);files=null;return false;}
            }
        });
        web.addJavascriptInterface(new Bridge(),"CookBookNative");
        web.loadUrl("https://"+LOCAL+"/index.html");
    }
    private final class Bridge {
        @JavascriptInterface public String releaseOrigin(){return BuildConfig.RELEASE_ORIGIN;}
        @JavascriptInterface public void checkUpdate(boolean manual){runOnUiThread(()->beginUpdate(manual));}
        @JavascriptInterface public void openInstallPage(){runOnUiThread(()->openInstallCenter());}
    }
    private void toast(String message){runOnUiThread(()->{if(!isFinishing())Toast.makeText(this,message,Toast.LENGTH_LONG).show();});}
    private void openInstallCenter(){
        if(BuildConfig.RELEASE_ORIGIN.isEmpty()){toast("安装中心尚未配置");return;}
        try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(BuildConfig.RELEASE_ORIGIN+"/install.html")));}
        catch(Exception e){toast("无法打开浏览器，请手动访问 "+BuildConfig.RELEASE_ORIGIN+"/install.html");}
    }
    private void showCheckFailure(String reason){
        runOnUiThread(()->{if(isFinishing()||isDestroyed())return;
            new AlertDialog.Builder(this).setTitle("检查更新失败")
                .setMessage(reason+"\n可尝试使用浏览器安装中心下载同签名新版本，不需要卸载当前 APP。")
                .setNegativeButton("关闭",null).setPositiveButton("打开安装中心",(d,w)->openInstallCenter()).show();
        });
    }
    private void beginUpdate(boolean manual){
        if(BuildConfig.RELEASE_ORIGIN.isEmpty()){if(manual)toast("更新服务器尚未配置，当前为联调版");return;}
        if(!checking.compareAndSet(false,true)){
            if(manual){if(checkingManifest)manualCheckRequested.set(true);toast(checkingManifest?"正在检查更新，请留意结果":"正在下载更新，请留意安装提示");}
            return;
        }
        checkingManifest=true;
        manualCheckRequested.set(manual);
        if(manual)toast("正在检查更新…");
        worker.execute(()->{
            try {
                JSONObject manifest=new JSONObject(readText(new URL(BuildConfig.RELEASE_ORIGIN+"/android-release.json?check="+System.currentTimeMillis())));
                long code=manifest.getLong("versionCode");
                if(code<=BuildConfig.VERSION_CODE){if(manualCheckRequested.get())toast("当前已是最新安装版本 "+BuildConfig.VERSION_NAME);return;}
                String name=manifest.getString("versionName"),sha=manifest.getString("sha256").toLowerCase(java.util.Locale.ROOT);
                if(!sha.matches("[0-9a-f]{64}"))throw new IOException("更新摘要无效");
                String path=manifest.getString("apkPath");
                if(!path.matches("/releases/[A-Za-z0-9._-]+\\.apk"))throw new IOException("安装包地址无效");
                URL apk=new URL(BuildConfig.RELEASE_ORIGIN+path);
                runOnUiThread(()->{if(isFinishing())return;new AlertDialog.Builder(this).setTitle("发现新版本 "+name).setMessage("保存当前编辑后再升级。安装包将验证摘要、应用包名和签名，安装需你确认。").setNegativeButton("稍后",null).setPositiveButton("下载更新",(d,w)->downloadUpdate(apk,sha,code)).show();});
            }catch(Exception e){if(manualCheckRequested.get())showCheckFailure(e.getMessage()==null?"更新服务器暂时不可用":e.getMessage());}finally{checkingManifest=false;manualCheckRequested.set(false);checking.set(false);}
        });
    }
    private HttpURLConnection connection(URL url)throws Exception{
        URL origin=new URL(BuildConfig.RELEASE_ORIGIN);
        if(!"https".equals(url.getProtocol())||!origin.getHost().equalsIgnoreCase(url.getHost())||url.getPort()!=origin.getPort())throw new IOException("禁止非可信更新地址");
        HttpURLConnection c=(HttpURLConnection)url.openConnection();c.setConnectTimeout(15000);c.setReadTimeout(30000);c.setInstanceFollowRedirects(false);c.setUseCaches(false);c.setRequestProperty("Cache-Control","no-cache");
        if(c.getResponseCode()!=200){int code=c.getResponseCode();c.disconnect();throw new IOException("HTTP "+code);}return c;
    }
    private String readText(URL url)throws Exception{
        HttpURLConnection c=connection(url);try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[4096];int n;while((n=in.read(b))!=-1){if(out.size()+n>65536)throw new IOException("更新信息过大");out.write(b,0,n);}return out.toString("UTF-8");}finally{c.disconnect();}
    }
    private void downloadUpdate(URL url,String expected,long code){
        if(!checking.compareAndSet(false,true)){toast("已有更新任务正在进行");return;}toast("正在下载并校验更新");
        worker.execute(()->{File target=null;try{
            File dir=new File(getCacheDir(),"updates");if(!dir.exists()&&!dir.mkdirs())throw new IOException("无法创建下载目录");
            target=new File(dir,"cookbook-update.apk");MessageDigest digest=MessageDigest.getInstance("SHA-256");HttpURLConnection c=connection(url);
            try(InputStream in=c.getInputStream();OutputStream out=new FileOutputStream(target)){byte[] b=new byte[65536];int n;long total=0;while((n=in.read(b))!=-1){total+=n;if(total>200L*1024*1024)throw new IOException("安装包过大");digest.update(b,0,n);out.write(b,0,n);}}finally{c.disconnect();}
            if(!hex(digest.digest()).equals(expected))throw new IOException("安装包校验失败");
            verifyPackage(target,code);File verified=target;runOnUiThread(()->requestInstall(verified));
        }catch(Exception e){if(target!=null)target.delete();toast("更新失败："+e.getMessage());}finally{checking.set(false);}});
    }
    private static String hex(byte[] data){StringBuilder b=new StringBuilder();for(byte v:data)b.append(String.format(java.util.Locale.ROOT,"%02x",v&255));return b.toString();}
    @SuppressWarnings("deprecation") private Set<String> certs(PackageInfo p)throws Exception{
        android.content.pm.Signature[] signatures=Build.VERSION.SDK_INT>=28?(p.signingInfo==null?null:p.signingInfo.getApkContentsSigners()):p.signatures;
        if(signatures==null||signatures.length==0)throw new IOException("无法读取签名");Set<String> result=new HashSet<>();for(android.content.pm.Signature s:signatures)result.add(hex(MessageDigest.getInstance("SHA-256").digest(s.toByteArray())));return result;
    }
    @SuppressWarnings("deprecation") private void verifyPackage(File apk,long expectedCode)throws Exception{
        PackageManager pm=getPackageManager();int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo next=pm.getPackageArchiveInfo(apk.getAbsolutePath(),flags),current=pm.getPackageInfo(getPackageName(),flags);
        if(next==null||!getPackageName().equals(next.packageName))throw new IOException("安装包不是本应用");
        long code=Build.VERSION.SDK_INT>=28?next.getLongVersionCode():next.versionCode;
        if(code!=expectedCode||code<=BuildConfig.VERSION_CODE)throw new IOException("版本号无效或不允许降级");
        if(!certs(next).equals(certs(current)))throw new IOException("签名不匹配，禁止安装");
    }
    private void requestInstall(File apk){
        if(isFinishing())return;pendingInstall=apk;
        if(!getPackageManager().canRequestPackageInstalls()){
            new AlertDialog.Builder(this).setTitle("允许安装应用更新").setMessage("Android 需要你手动允许本应用安装更新。可随时在系统设置关闭。").setNegativeButton("取消",(d,w)->pendingInstall=null).setPositiveButton("前往设置",(d,w)->startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getPackageName())),ALLOW_INSTALL)).show();return;
        }
        Uri uri=FileProvider.getUriForFile(this,getPackageName()+".updates",apk);Intent i=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);try{startActivity(i);}catch(Exception e){toast("无法打开系统安装器");}
    }
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==PICK_FILE&&files!=null){files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));files=null;}else if(request==ALLOW_INSTALL&&pendingInstall!=null){if(getPackageManager().canRequestPackageInstalls())requestInstall(pendingInstall);else toast("未授权安装，更新已取消");pendingInstall=null;}}
    @Override public void onDestroy(){if(files!=null)files.onReceiveValue(null);web.removeJavascriptInterface("CookBookNative");web.destroy();worker.shutdownNow();super.onDestroy();}
}
