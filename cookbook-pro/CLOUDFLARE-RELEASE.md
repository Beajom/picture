# CookBook Pro · Cloudflare / GitHub 发布说明

版本 1.0.0-preview.4：基于上一轮移动端源码的 Cloudflare 迁移版本，仍不是经过全部验收的 V1.0 正式发行版。

## 1. 本次改动

- 保留独立 Supabase 项目 `cookbook-pro-cloud`（ref `xzgdkynnbwwrtwfhhxgy`）；没有改动 PassVault 或其他系统。
- 不再使用 Lovable、Vercel 发布；`wrangler.jsonc` 固定 Worker 名称 `cookbook-pro-cloud`，`public/` 作为静态资源，`worker/index.mjs` 提供服务端 API。
- `/install.html` 为统一安装入口：只有实际存在且格式有效的 APK 清单及可访问的 APK 才显示下载按钮。
- Android APK 包名保持 `com.cookbookpro.kitchen`。网页版本及 Android versionName 为 `1.0.0-preview.4`，建议初始 versionCode 10004。
- APK 下载与更新清单由固定 Worker 同源提供；安装包必须小于或等于 25 MiB，超过上限时停止发布，不擅自开通对象存储或付费服务。
- Android 原生 AI 使用构建时验证的 HTTPS Worker 地址，CSP 只放行该地址；AI 默认关闭，需单独授权模型费用并设置账号白名单及预算/限流后启用。

## 2. 最少步骤：首次发布网页版

在 Windows 电脑解压完整源码，安装 Node.js 20+，双击 `发布Cloudflare网页版.bat`。在 Wrangler 打开的 Cloudflare 官方登录页面完成授权并选择正确的账号。命令固定发布 `cookbook-pro-cloud`，不得选择或替换原 PassVault Worker。首次发布前请在 Cloudflare 后台确认同名项目未被其他用途占用。

命令脚本执行本地检查后运行 `npx --yes wrangler@4.50.0 login` 和 `npx --yes wrangler@4.50.0 deploy --config wrangler.jsonc`。若机器已经获得有效 Cloudflare API Token 可直接使用 `npm run deploy:cloudflare`（需本地安装 Wrangler）。运行 `npx --yes wrangler@4.50.0 deploy --config wrangler.jsonc` 也可直接部署。Cloudflare 账号和权限选择由真实授权决定；不预填不存在的正式 URL。

部署后以 Wrangler 返回的 HTTPS 地址为准。打开根路径检查登录页、`/version.json` 检查版本、`/install.html` 检查安装入口。独立 Supabase Authentication 的 Site URL/Redirect URLs 也应设置为实际部署地址。注册邮件是否正常送达、跨设备同步仍须实测。

**重要：** 首次部署脚本仅适用于从未发布过 APK 的新 Worker；已经有安装包后，必须通过下方 CI 保存当前 APK 和清单，不可直接裸部署导致安装包消失。

## 3. GitHub Actions 签名构建及发布（独立仓库根目录）

创建新的 GitHub 私有仓库 `cookbook-pro`，上传本项目文件到仓库根目录（包含隐藏目录 `.github`，不要上传真实 `.env`、签名库、生成的 assets 或构建目录）。已连接的 `Beajom/picture` 是公开仓库；为避免公开私人应用维护源码及影响现有系统，此独立项目不写入该仓库的主分支。当前 GitHub 工具可以读写已有仓库但没有新建私有仓库的操作，因此新仓库尚未创建。

创建独立 GitHub Environments：`android-release` 和 `cookbook-production`。在后者设置审批保护，确保正式发布前已验收安装包。

`android-release` 的 secrets：`COOKBOOK_KEYSTORE_B64`、`COOKBOOK_STORE_PASSWORD`、`COOKBOOK_KEY_ALIAS`、`COOKBOOK_KEY_PASSWORD`。签名密钥在安全环境生成并备份，绝不使用 PassVault 的密钥。

两个 Environment 的 variables：`COOKBOOK_RELEASE_ORIGIN`（真实部署的 HTTPS 源站，仅域名，不含路径）。`cookbook-production` 额外配置 `COOKBOOK_SIGNING_CERT_SHA256`（发布证书的 SHA-256），以及 secrets `COOKBOOK_CLOUDFLARE_API_TOKEN`、`COOKBOOK_CLOUDFLARE_ACCOUNT_ID`。如通过 CI 第一次发布 Web，设置 `COOKBOOK_FIRST_WEB_DEPLOY=true`，首次发布后改回 false。

1. `Verify source`：检查源码。
2. `Publish CookBook Pro to Cloudflare`：手动发布 Web，更新时先下载并校验既有 APK 与清单。
3. `Android signed release`：手动构建候选版，使用独立固定证书签名，保存 APK 和 SHA-256 清单为 workflow artifact。版本号必须单调递增；每次发布前同步修改 `public/core.mjs`、`public/version.json`、`public/sw.js`、`android/app/build.gradle`、`package.json`。
4. 下载 candidate artifact 后在 Android 手机实测，验证安装、登录、库存与菜谱数据、图片、同步、更新、重新登录与覆盖安装保留数据。
5. `Publish approved Android APK`：输入已通过实机测试的构建 run ID，要求构建来自同一提交；核对固定签名证书、版本号及哈希，再整体部署 Worker 静态资源。初次安装访问 `/install.html`；以后 APP「我的 → 检查更新」使用同一个 Worker 源站。可另行在 GitHub Releases 存档版本，但本次更新源站使用 Cloudflare，不依赖 GitHub 下载重定向。

本工程没有运行远程 CI、没有生成签名 APK，没有部署成功的 Worker URL。脚本并不等于完成发布。

## 4. 已知限制

- 原始功能需求尚未全部实现：AI 多模态导入、语义搜索、原生生物识别、原生 iOS、自动备份、完整多设备/离线同步验收等仍有缺口。
- Cloudflare 插件未发现，当前执行环境无 Cloudflare CLI 授权、无 GitHub CLI 凭证、无 Android SDK/Gradle，网络 DNS 无法解析 github.com。当前已确认 GitHub 账号可访问 Beajom/picture，但尚未建立独立 GitHub 仓库或远程提交。
- 20 项本地 JS 单元/模拟 Worker 测试及 HTTP smoke test 通过，不代替真实 Worker 部署、Supabase Auth 或手机实机验收。AI 未调用真实模型，没有新增收费。
