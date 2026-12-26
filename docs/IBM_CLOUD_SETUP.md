# IBM Cloud Setup & Reality Check

Checked on: **2026-12-26**

## 1. Account Type
- **IBM Cloud Code Engine** has no Lite plan; it requires a **Pay-As-You-Go** account with a payment card. Academic Trial accounts expire and may not include Code Engine.
- If an account cannot be upgraded to Pay-As-You-Go, local Docker + real IBM Cloudant and IBM Cloud Object Storage can still be demonstrated, but Code Engine deployment cannot be claimed.
- **Action:** Set up a **billing spending notification** in IBM Cloud Console → Manage → Billing and usage → Spending notifications before creating billable resources.

## 2. IBM Cloudant
- **Catalog:** [IBM Cloudant](https://cloud.ibm.com/catalog/services/cloudant)
- **Lite Plan:** Reported as 1 GB storage, 20 reads/sec, 10 writes/sec, 5 global queries/sec, and 20 databases. Confirm current instance generation and limits in the catalog at provisioning time.
- **Authentication:** Provision with **IAM-only** authentication.
- **Credentials:** Create two service credentials:
  - `claimpoint-setup` (**Manager** role) — used only from the developer machine for `scripts/setup-db.js` and restore scripts.
  - `claimpoint-app` (**Writer** role) — used by the Express server.

## 3. IBM Cloud Object Storage (COS)
- **Catalog:** [IBM Cloud Object Storage](https://cloud.ibm.com/catalog/services/cloud-object-storage)
- **Plan:** The old Lite plan was withdrawn. The documented Free Tier is a **Smart Tier bucket in a Standard-plan instance** with monthly allowances for 12 months, then standard usage charges. Confirm current terms in the catalog.
- **Buckets:** Create two private Smart Tier buckets with globally unique names (one for files, one for backups). Disable public access.
- **Credentials:** Use a **Writer** service credential scoped to the instance/buckets.

## 4. IBM Cloud Code Engine
- **Catalog:** [IBM Cloud Code Engine](https://cloud.ibm.com/catalog/services/code-engine)
- Usage-based pricing with a monthly free allowance. Container Registry and builds count separately.
