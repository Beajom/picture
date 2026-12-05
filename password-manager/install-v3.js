'use strict';
(() => {
  let pending = null;
  let ready = false;
  const $ = id => document.getElementById(id);
  const installed = () => (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const refresh = () => {
    if (!ready) return;
    const guide = $('installGuide'), state = $('installState'), button = $('nativeInstall');
    if (!guide || !state || !button) return;
    guide.hidden = installed();
    button.hidden = !pending;
    if (installed()) state.textContent = '应用已安装。';
    else if (pending) state.textContent = '浏览器已允许安装，点击下方按钮即可。';
    else if (!window.isSecureContext) state.textContent = '当前页面不是安全连接，请使用 HTTPS 网址。';
    else if (/MicroMessenger|QQBrowser|UCBrowser|AlipayClient/i.test(navigator.userAgent)) state.textContent = '当前可能是内置浏览器。请复制网址到系统 Chrome 或 Safari。';
    else state.textContent = '当前浏览器尚未提供安装弹窗，请按下方对应系统的方式安装。';
  };
  window.addEventListener('beforeinstallprompt', event => {event.preventDefault(); pending = event; refresh();});
  window.addEventListener('appinstalled', () => {pending=null; refresh();});
  document.addEventListener('DOMContentLoaded', () => {
    ready=true; refresh();
    $('closeInstallGuide').addEventListener('click', () => { $('installGuide').open=false; });
    $('nativeInstall').addEventListener('click', async () => {
      if (!pending) {refresh();return;}
      const prompt=pending; pending=null;
      $('nativeInstall').disabled=true;
      try {
        await prompt.prompt();
        const result=await prompt.userChoice;
        refresh();
        if(result && result.outcome==='accepted') $('installState').textContent='已接受安装请求，请查看系统安装提示。';
        else $('installState').textContent='安装已取消，可通过浏览器菜单再次安装。';
      } catch (_) {
        refresh(); $('installState').textContent='系统没有打开安装窗口，请按下方浏览器菜单方式安装。';
      } finally { $('nativeInstall').disabled=false; }
    });
    if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js',{scope:'./'}).then(r=>r.update()).catch(()=>{});
  });
})();