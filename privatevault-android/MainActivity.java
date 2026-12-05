package com.beajom.privatevault.trial;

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

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net/assets/";
    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private byte[] pendingBackup;
    private boolean pickerActive;
    private final Handler handler = new Handler(Looper.getMainLooper());
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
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
            case "app.js":mime="application/javascript";break;
            case "style.css":mime="text/css";break;
            case "icon.svg":mime="image/svg+xml";break;
            case "icon-192.png":case "icon-512.png":mime="image/png";break;
            default:return denied();
        }
        try { return new WebResourceResponse(mime,file.endsWith(".png")?null:"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),getAssets().open("web/"+file)); }
        catch(IOException e){ return denied(); }
    }
    public final class NativeBridge {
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
    @Override protected void onPause(){
        if(web!=null && !pickerActive) web.evaluateJavascript("if(typeof lockVault==='function' && typeof masterKey!=='undefined' && masterKey)lockVault(false)",null);
        super.onPause();
    }
    @Override protected void onDestroy(){
        handler.removeCallbacksAndMessages(null);
        if(web!=null){web.removeJavascriptInterface("VaultNative");web.destroy();}
        super.onDestroy();
    }
}