# ClaimPoint Analytics Formulas

All metrics are computed from live Cloudant documents in `GET /api/v1/admin/analytics`:

- **Total Lost**: count of `report` documents with `kind === "lost"`.
- **Total Found**: count of `report` documents with `kind === "found"`.
- **Returned**: count of `report` documents with `status === "returned"`.
- **Unclaimed**: count of `report` documents with `kind === "found"`, `custody === "stored"`, and `status === "published"`.
- **Active Claims**: count of `claim` documents with `status` in `["submitted", "under_review", "approved"]`.
