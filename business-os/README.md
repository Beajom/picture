# Business OS V1 foundation
Public, synthetic-data-only foundation. Existing ERP and finance apps are unchanged. Includes data contract, ten local playbooks, read-only daily exception report and tests. Not a live data connector.
Requires Node.js 20+, no dependencies.
```sh
node --test business-os/tests/report.test.mjs
node business-os/scripts/daily-report.mjs business-os/fixtures/demo.json
```
Use a private authorized JSON snapshot instead of demo.json for real business analysis. Never commit it. Output is a review report, not a write operation. See data-contract.md, workflows/daily-review.md, roadmap.md and skills/README.md.
