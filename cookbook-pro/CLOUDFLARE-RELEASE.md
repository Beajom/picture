# CookBook Pro V1.0.0 核心正式版发布说明

## 运行架构

- GitHub：`Beajom/picture/cookbook-pro/` 独立目录。
- Cloudflare Worker：`cookbook-pro-cloud`，固定地址 <https://cookbook-pro-cloud.chongyu0502.workers.dev/>。
- Supabase：独立项目 `xzgdkynnbwwrtwfhhxgy`，不与 PassVault 共用数据库。
- Android 包名：`com.cookbookpro.kitchen`；正式版本号 `1.0.0`；初始正式 versionCode `10005`。
- AI：`AI_ENABLED=false`，未设置模型密钥，不产生模型调用费用。

## 发布保护

1. 主工作流先运行 JS 静态检查及自动化测试。
2. 网页部署前核验 Cloudflare 账号、Worker 名称及现有项目归属。
3. 若 Worker 已有 APK，先下载并验证旧 APK 与清单，再部署，避免更新时覆盖/丢失旧安装包。
4. Android 使用独立 `COOKBOOK_SIGNING_CONFIG` 密钥构建。没有该 Secret 时只构建独立包名的临时测试 APK，不发布正式安装包。
5. 正式发布工作流校验 APK 包名、versionCode、固定证书 SHA-256 和 SHA-256 文件摘要；同一签名证书才能覆盖更新。
6. Worker 部署后重新下载线上 APK 与清单逐字节比对；GitHub Release 仅作版本存档。
7. Cloudflare 单文件 25 MiB 限制，超限即停止，不自动开通收费对象存储。

## 首次正式 Android 签名授权（需要仓库所有者完成一次）

GitHub 仓库 Settings → Secrets and variables → Actions → New repository secret：
- Name：`COOKBOOK_SIGNING_CONFIG`
- Secret：使用单独生成的 `CookBook-Pro-Android-Signing-Config.json` 全部 JSON 内容。

该文件内含私钥和密码，仅放入 GitHub Secret；不得上传至公开仓库、聊天或源码。其证书 SHA-256 应为 `beb9a13d272f201e93c1fd92dc6c9045dd0b7cb2ed4761016b7f1af562a21bf0`。这是 CookBook Pro 专用证书，不是 PassVault 证书。GitHub Secret 只能由仓库所有者在 GitHub 安全设置中写入；当前已连接的 GitHub 工具没有写入 Actions Secrets 的权限。

设置完成后，向项目提交一次 CookBook Pro 源码变更，主工作流将自动构建持久签名候选 APK；成功后独立发布工作流自动校验证书并部署 APK 与 `android-release.json`。之后用户在 APP「我的 → 检查更新」即可检测同签名升级。每次升级必须递增 versionCode，不能换签名或降级。

## 数据库

- RLS：`cb_records`、`cb_profiles`、`cb_households`、`cb_members`、`cb_invites`、`cb_mutations` 均启用。
- 图片桶 `cookbook-media` 为私有桶，单文件 10 MiB。
- Realtime publication 包含 `cb_records`、`cb_households`、`cb_members`。
- 已补充家庭和邀请码外键索引。
- Supabase Security Advisor 仍提示 leaked-password protection 未开启，需在 Supabase Auth 安全设置启用后才可消除此警告。

## 已实现与未实现

当前核心正式版包含菜谱/食材/菜单/购物/日记/家庭共享/图片上传/离线队列/Realtime 与轮询恢复/JSON 备份/Android 做菜模式及更新框架。原始完整需求中的截图/PDF OCR、社交平台链接自动读取、AI 多模态、完整 AI 菜单、原生生物识别、原生 iOS IPA、自动云备份等不在本版范围；不得把这些标成已完成。

## 验收范围

CI 的 JS 单元与 Worker 测试不等同于真实手机/平板/电脑的多设备验收。正式签名 APK 发布后仍须验证：首次安装、注册邮件、登录保持、菜谱/图片双向同步、家庭权限、离线编辑恢复、删除恢复、库存事务、更新覆盖后数据保留。iOS 当前为 PWA 安装方式，不提供 IPA。
