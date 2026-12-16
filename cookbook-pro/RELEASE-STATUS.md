# CookBook Pro 独立发布

本目录经用户明确授权放在公开仓库；只有应用源码及 Supabase publishable key，不包含私人菜谱、账号记录或签名密钥。数据库项目 xzgdkynnbwwrtwfhhxgy。

独立工作流 `.github/workflows/cookbook-pro-release.yml` 使用现有 Cloudflare 部署授权，仅部署 cookbook-pro-cloud，默认不调用付费 AI。Android 候选构建使用独立 COOKBOOK_SIGNING_CONFIG；无此 secret 时只生成临时签名、独立包名的测试 APK，不能覆盖升级到生产包。需实际验收后再发布正式安装包及更新清单。旧的独立仓库部署说明仅保留作为历史参考。
