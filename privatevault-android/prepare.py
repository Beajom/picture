from pathlib import Path
import shutil, re
src=Path('password-manager')
out=Path('privatevault-android/assets/web')
out.mkdir(parents=True,exist_ok=True)
for f in ['style.css','icon.svg','icon-192.png','icon-512.png']:
    shutil.copyfile(src/f,out/f)
html=(src/'index.html').read_text()
html=re.sub(r'<link rel="manifest"[^>]+>','',html)
html=re.sub(r'<script src="./install-v3.js"></script>','',html)
html=re.sub(r'<details id="installGuide".*?</details>','',html,flags=re.S)
html=html.replace('./style.css?v=3','./style.css').replace('./app.js?v=3','./app.js')
html=html.replace('PrivateVault · 密码管家','PrivateVault · 安卓测试版')
html=html.replace('数据只保存在当前浏览器的本机加密存储中','数据只保存在当前 APP 的本机加密存储中')
html=html.replace('请把加密备份保存在安全的位置。','请把加密备份保存在安全的位置。本安装包为测试签名版，未经独立安全审计，请勿用于真实高价值账号。')
(out/'index.html').write_text(html)
js=(src/'app.js').read_text()
js=js.replace("if ('serviceWorker' in navigator && location.protocol.startsWith('http'))", "if (false)")
js=js.replace("function downloadText(text, filename, type) {","function downloadText(text, filename, type) {\n  if (window.VaultNative) { VaultNative.exportBackup(text); return; }")
js=js.replace("async function copyText(value) {","async function copyText(value) {\n  if (value && window.VaultNative) { VaultNative.copy(value); toast('已复制，系统允许时30秒后清理'); return; }")
js=js.replace("toast('已导出加密备份，请妥善保管文件');","toast('请选择备份文件保存位置');")
(out/'app.js').write_text(js)
assert 'install-v3.js' not in html and 'id="installGuide"' not in html
assert 'VaultNative.exportBackup' in js
res=Path('privatevault-android/res/drawable-nodpi')
res.mkdir(parents=True,exist_ok=True)
shutil.copyfile(src/'icon-512.png',res/'vault_icon.png')
