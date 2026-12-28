# 领星补货同步（预备分支）
状态：客户端读取和验证已实现，服务器端领星 API 尚未连接，数据库脚本尚未执行。不得将其描述为已自动同步。
## 上线前
1. 确认 Bsera 美国站的领星店铺 SID、开放平台 App ID / App Secret、只读权限和 IP 白名单要求。密钥仅存服务器秘密管理器，绝不在浏览器或公共仓库。
2. 在固定出口的后端实现并验证领星的按子 ASIN 销量（自然订单且未取消）、完整 FBA 库存、在售商品及逐月历史。对照卖家后台确认字段、日期、站点、单位和分页。建议每日读取重叠的近期销售区间以修正状态，不累计重叠报表；历史完整月可回补，缺少数据不补零。不得把 2024 至今的合计报表作为近期销量。
3. 在隔离环境验证备份与恢复、RLS、误配店铺和权限，再执行本目录的 SQL；浏览器无写权限。服务端以 owner_id/store_id 作为明确的管理员维护映射，不从不可信输入接受任意租户。在每次成功写入时生成新 revision，只有全量校验成功才替换；失败保留上一版本并记录告警。禁止写订单或库存流水。
4. 将计划任务设置为每日运行（美国站自然日期），按授权和实际接口限额回补最近24个完整月，随后用真实脱敏数据和登录态验证；未授权不可认为已经启用。客户端在嵌入的工作台每15分钟检查新快照，首次必须确认；自动应用可暂停。手动导入后会要求再次确认。
## 私有 snapshot 合约
字段：version=1、source=lingxing、marketplace=US、unit=sales_package、fetched_at（ISO UTC 时间）、sales_start/sales_end（美国站自然日期，均含，匹配当前销量统计天数，截止最近已完成日）、sales（asin,units,revenue_usd；按 ASIN 汇总一次）、inventory（asin,sku,available,reserved,shipped,receiving,working,unsellable；按 SKU 汇总且所有库存类别经验证）、listing（asin,sku,title）、monthly（对象，键 YYYY-MM；值 complete:true 与 sales:{ASIN:销量件数}）。未查询到的销量/库存不能填0。不得把双数当销售包装。只有明确的完整月份才允许写入 monthly。若某 ASIN 已有多个 SKU 的库存，必须完整覆盖。
仅在本地验证通过后发布快照。无需将真实数据保存至仓库。按实际账号权限的数据库写入使用服务角色，用户只能读自己账号的快照。
## 测试
`node --check amazon-restock-workbench/workbench.js`
`node --test amazon-restock-workbench/tests/sync.test.mjs`
仅合成数据测试；真实 API、DB、浏览器和线上未验证。
## 回滚
未修改线上。若将来部署，先关闭自动应用，撤回前端变更；暂停服务器任务。保留历史数据和已生成的单据。不自动删除表。
