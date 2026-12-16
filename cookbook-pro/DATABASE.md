# 已部署数据库数据契约

Supabase 项目：xzgdkynnbwwrtwfhhxgy，独立于 PassVault。已执行两份迁移：cookbook_core_security_sync、cookbook_invitation_inventory_transactions。迁移 SQL 以云端实际历史为准，不要用说明替代迁移。

- cb_households: id UUID, owner_id UUID (auth.uid), name, created_at。
- cb_members: household_id, user_id, role editor/viewer, created_at；owner 由家庭 owner_id 决定。
- cb_profiles: user_id, display_name, preferences JSONB, updated_at；本人可见。
- cb_records: id UUID, owner_id, household_id 可空, kind, title, data JSONB, version bigint, created_at, updated_at, deleted_at；kind: recipe/ingredient/menu/shopping/journal/category/equipment/cooking_session/recipe_version/favorite/settings。
- cb_invites: id, household_id, token_hash（客户端不能读取）, role, expires_at, created_at, used_at, used_by, revoked_at。
- cb_mutations: actor_id, id, kind, created_at；按操作者和操作ID去重。
- 全部业务表 RLS；更新必须按 id、旧 version 过滤，并提交旧 version+1；owner_id、household_id、kind、id 不可修改；软删除使用 deleted_at。
- 私有图片桶 cookbook-media，路径 user/<uid>/<filename> 或 household/<id>/<filename>，10 MB 图片上限。
- 实时发布包含 cb_records、cb_households、cb_members；本地备用客户端采用轮询。
- RPC cb_create_invite(household, member_role, valid_hours) -> token；cb_join_household(invite_token) -> household UUID；cb_revoke_invite(invite_id) -> boolean。
- RPC cb_apply_stock_changes(operation_id, operation_kind, changes) -> boolean；changes=[{record_id,delta,unit}]，ingredient.data.quantity 为数字、unit 为字符串，禁止负库存及跨单位直接扣减。操作重复返回 false。

前次真实数据库测试：权限隔离、编辑者/查看者、版本冲突、归属不可改、邀请码、库存事务、同操作者去重、负库存、单位校验通过，测试记录回滚；安全检查无告警。浏览器端到端不在此范围。
