# CookBook Pro · 我的厨房

当前版本 `1.0.0-preview.4`。独立 Supabase 后端 + 原生 Android WebView 工程 + Cloudflare Workers + GitHub Actions。保留既有应用业务代码，不再依赖 Lovable 或 Vercel。尚未达到原始 V1.0 完整功能验收标准。

## 本地使用

Node.js 20+，解压后双击 `启动厨房.bat`，或运行 `npm start` 后打开 http://localhost:4173/。本地接口默认禁用真实 AI 调用。登录/注册使用实际 Supabase 服务；网络及邮件验证需要真实环境。

## 正式发布

Windows 首次发布网页版可使用 `发布Cloudflare网页版.bat`，需自己在 Cloudflare 官方页面授权。完整流程及限制见 [CLOUDFLARE-RELEASE.md](CLOUDFLARE-RELEASE.md)。未提供虚构的在线地址或 APK；真正的 Android 安装包通过 GitHub Actions 构建签名、实机验证并发布至固定 Worker 同源。Android 与 Web 共用一个独立云数据库。iOS 可在 HTTPS 网页部署后使用 Safari 添加到主屏幕，不是原生 IPA。

## 验证

`npm run check && npm test`，本轮 20 项测试通过，另有 HTTP smoke test 和 Android 静态资产准备测试通过。见 TEST-RESULTS.txt。数据库表与 RPC 见 DATABASE.md。旧版移动端说明已整合到 CLOUDFLARE-RELEASE.md。
