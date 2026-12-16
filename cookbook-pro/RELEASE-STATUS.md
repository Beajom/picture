# CookBook Pro V1.0.0 核心正式版发布状态

## 已部署/已验证
- 独立目录 `cookbook-pro/` 已提交到公开仓库 `Beajom/picture`；无私人菜谱、账号数据、service-role key 或 Android 私钥。
- 独立 Cloudflare Worker `cookbook-pro-cloud` 已成功部署，网页版可访问。
- 独立 Supabase 项目 `xzgdkynnbwwrtwfhhxgy` 状态 ACTIVE_HEALTHY，区域 ap-northeast-1。
- 业务表启用 RLS；家庭共享和邀请码 RPC 存在；图片桶私有；Realtime publication 包含业务记录、家庭和成员。
- 已补充三个缺失外键索引。
- Android 临时预览 APK 构建成功并验证 APK v2 签名；这不是正式固定签名安装包。
- 正式独立签名密钥已生成并校验，证书 SHA-256：`beb9a13d272f201e93c1fd92dc6c9045dd0b7cb2ed4761016b7f1af562a21bf0`。密钥文件必须保存在用户安全位置并配置 GitHub Secret。
- 已增加 Supabase Realtime 订阅与 20 秒轮询恢复机制；已增加中文菜谱文本解析和浏览器语音录入。

## 正式 Android 发布阻塞
GitHub Actions Secret `COOKBOOK_SIGNING_CONFIG` 需由仓库所有者在 GitHub Settings → Secrets and variables → Actions 添加。已连接的 GitHub 工具没有写入 Actions Secrets 的权限；不把私钥提交到公开仓库。Secret 配置完成后，触发 CookBook Pro 工作流，固定签名候选 APK 经校验后自动部署。若未配置 Secret，Android 正式构建会跳过，不会生成或误发布临时签名包；发布工作流已修正 GitHub artifact 子目录定位及 Android SDK 验证。

## 当前未完成（不能虚报）
- Supabase Auth leaked-password protection 仍为关闭状态（Security Advisor WARN）。
- 注册/邮件验证、真实用户登录、双设备实时同步、家庭成员权限、图片上传/签名 URL、离线队列冲突恢复尚未做完整真实设备端到端验收。
- AI 模型默认关闭，尚无用户授权的供应商密钥/预算；不会调用付费模型。
- 截图/PDF OCR、社交平台链接自动读取、图片食材识别、完整 AI 菜单/语义搜索、原生生物识别、原生 iOS IPA、自动云端备份等原始需求尚未实现。
- 需要用户完成真实 Android 安装与 iOS Safari PWA 安装验证；本版本不宣称为全部原始需求已完成的最终全功能版。
