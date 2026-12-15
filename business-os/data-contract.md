# Data contract v1
Stable keys: company_id, store_id, marketplace, product_id, sku_id. Internal variant is not Amazon listing: keep internal SKU, ASIN/MSKU/FNSKU and store mapping separately. Use effective-dated pack conversion (piece/pair/pack), immutable historical cost and currency records. Do not aggregate across legal entities or currencies.
| Dataset | Owner | Required concepts |
|---|---|---|
| Company/store | Finance/operations | legal entity, store, market, currency, timezone |
| Product/listing | Supply/operations | variant ID, model/color/size, marketplace IDs, pack units |
| Inventory | Supply/platform | location, quantity, unit, event ID, batch/date |
| Costs | Finance | actual unit cost, currency, method, effective date, source |
| Ads | Platform | window, currency, target ID, spend, attributed sales |
| Settlement | Finance | batch, date, currency, SKU, type, original evidence |
| Invoice | Finance | invoice ID, counterparty, allocation, original evidence |

Daily snapshot JSON: see fixtures/demo.json. Root schema_version=1, as_of ISO timestamp with timezone, thresholds, rows. One row per company/store/SKU and same window. USD/CNY integer cents only. Fields company_id, store_id, sku_id, currency, unit, window_days, sales_units, sales_cents, ads_cents, ad_sales_cents, contribution_cents (approved cost basis, net of ads), available_units, eligible_inbound_units, lead_days, inventory_at, ads_at. Explicit null for missing values. Inventory in same sales unit; inbound not already available and expected within lead time. Sales pace is descriptive; review stockout/promotion distortion. Contribution requires aligned actual cost basis.
Thresholds: max_age_hours, safety_days, target_acos ratio, min_ad_spend_cents, low_margin ratio. No cross-currency aggregation. as_of caller-provided. Timestamps are source extraction times.
