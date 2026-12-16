# CookBook Pro · 我的厨房

版本：**1.0.0 核心正式版**。独立 Supabase 后端、Cloudflare Workers 网页端、Android WebView 客户端及 GitHub Actions 自动构建/发布流程。与 PassVault 数据库、应用包名和签名完全隔离。

## 已实现的核心能力

- 个人菜谱新增、编辑、复制、删除、收藏、分类、食材用量、步骤、调料、厨具、备注及图片。
- 菜谱文字导入与可编辑草稿；支持浏览器语音录入（取决于浏览器及麦克风权限）。
- 冰箱库存、购买日期、保质期、存放位置、价格及临期提醒。
- 每日菜单、购物清单、库存合并/扣减、做菜日记。
- 家庭空间、邀请成员、编辑者/查看者权限；私人数据与共享数据分离。
- 离线缓存和待同步队列；Supabase Realtime 推送变更，20 秒轮询作为恢复机制。
- 私有图片存储、JSON 备份导出及导入、回收站、网页 PWA 安装。
- Android 做菜步骤模式、人数换算、语音播报、多计时器、屏幕常亮请求及同签名在线更新框架。

## 发布地址

- 网页版：<https://cookbook-pro-cloud.chongyu0502.workers.dev/>
- Android 安装入口：<https://cookbook-pro-cloud.chongyu0502.workers.dev/install.html>
- GitHub 源码：<https://github.com/Beajom/picture/tree/main/cookbook-pro>
- Supabase：独立项目 `xzgdkynnbwwrtwfhhxgy`，区域 `ap-northeast-1`。

## 运行与验证

Node.js 20+：`npm run check && npm test`。CI 同时构建 Android APK，并验证 Cloudflare Worker、更新清单和 AI 默认关闭状态。

## 本版边界（如实说明）

本版不是原始需求中所有设想功能的完整实现。截图/PDF OCR、抖音/小红书等平台链接自动读取、图片食材识别、AI 多模态/菜单生成、完整营养分析、原生生物识别、原生 iOS IPA、自动云端备份与完整真实多设备验收仍未完成。AI API 默认关闭，启用前须另行确认模型供应商、预算和限流；当前不产生模型费用。iPhone 可通过 Safari 添加网页到主屏幕，不等于原生 iOS APP。

## 安全

仅公开 Supabase publishable key；不提交 service-role key、AI API key、签名库或签名密码。用户数据存放在私有 Supabase 表与私有 `cookbook-media` 存储桶，RLS 按用户/家庭权限隔离。正式 Android 签名使用独立密钥，严禁复用 PassVault 密钥。
