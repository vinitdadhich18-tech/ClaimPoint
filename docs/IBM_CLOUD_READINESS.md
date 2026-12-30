# IBM Cloud Integration Readiness Audit

Last updated: **2026-12-26**

## 1. Current Status & Verification Boundary

| Category | Status | Evidence |
|---|---|---|
| **Locally tested functionality** | Passing | 41/41 Vitest + Supertest tests, ESLint (0 errors), Vite production build, Docker `claimpoint:1.0` serving `/api/v1/health` (`200`) and `/` (`200`) on port `8080`. |
| **Mocked functionality (dev/test only)** | Active in tests | `USE_MOCK_DB=true` (in-memory Cloudant & COS `Map`) and `MAIL_DRIVER=console`. Refused when `NODE_ENV=production`. |
| **Verified live IBM Cloud functionality** | **Not yet tested** | No `.env` credentials configured locally; `npm run check:cloud` and `npm run setup-db` have not been run against live services. |

## 2. Exact Required Environment Variables (`.env.example`)
- **Server & Auth**: `NODE_ENV`, `PORT` (`8080`), `APP_BASE_URL`, `CAMPUS_TZ`, `ALLOWED_EMAIL_DOMAINS`, `JWT_SECRET`, `OTP_PEPPER`, `CODE_ENCRYPTION_KEY` (32 random bytes, base64).
- **IBM Cloudant**: `CLOUDANT_URL`, `CLOUDANT_SETUP_APIKEY` (Manager, setup only), `CLOUDANT_APIKEY` (Writer, runtime), `CLOUDANT_DB` (`claimpoint`), `CLOUDANT_AUDIT_DB` (`claimpoint_audit`).
- **IBM Cloud Object Storage**: `COS_ENDPOINT`, `COS_APIKEY`, `COS_INSTANCE_CRN`, `COS_FILES_BUCKET`, `COS_BACKUP_BUCKET`.
- **Mailer**: `MAIL_DRIVER` (`console` or `smtp`), `SMTP_HOST`, `SMTP_PORT` (`587`/`465`), `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`.
- **Initial Admin**: `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD` (used only by `scripts/seed-admin.js`).

## 3. Service Readiness
- **IBM Cloudant (Active)**:
  - `backend/src/integrations/cloudant/client.js` uses `@ibm-cloud/cloudant` + `IamAuthenticator`.
  - `scripts/setup-db.js` exclusively uses `getCloudantSetupClient()` (requiring `CLOUDANT_SETUP_APIKEY` with **Manager** permissions), while the Express runtime uses `getCloudantClient()` (`CLOUDANT_APIKEY` with **Writer** permissions).
  - **Action**: Create `claimpoint-setup` (Manager → `CLOUDANT_SETUP_APIKEY`) and `claimpoint-app` (Writer → `CLOUDANT_APIKEY`) IAM service credentials in IBM Cloudant, configure both in `.env`, and run `npm run setup-db`.
- **IBM Cloud Object Storage (Not Found)**:
  - `backend/src/integrations/cos/client.js` uses `ibm-cos-sdk-v2` with IAM (`apiKeyId`, `serviceInstanceId`, `endpoint`).
  - **Operations used at runtime**: `putObject`, `getObjectStream`, `headObject`, `deleteObject`, `listObjects`, and `headBucket` (`checkCosHealth`).
  - **Minimum IAM**: **Writer** (or **Object Writer** + **Content Reader**) scoped to `COS_FILES_BUCKET` only.
  - **Buckets**: Only `COS_FILES_BUCKET` is required for current runtime operations; `COS_BACKUP_BUCKET` is **planned** for future backup/restore jobs and is not accessed by the Express runtime.
  - **Action**: Provision a Standard-plan COS instance, create a private Smart Tier `COS_FILES_BUCKET` (and optionally `COS_BACKUP_BUCKET` for future use) with public access disabled, and add the bucket-scoped Writer credential to `.env`.
- **IBM Cloud Code Engine (Requires Pay-As-You-Go / Subscription)**:
  - `Dockerfile` is Code Engine-ready (multi-stage `node:22-alpine`, non-root `appuser`, `EXPOSE 8080`, `CMD ["node", "backend/server.js"]`).
  - **Blocker**: Account must be upgraded to Pay-As-You-Go (with a billing spending notification) and `ibmcloud` CLI installed before deploying.

## 4. Safe Connection & Testing Order
1. Populate `.env` with `CLOUDANT_URL`, `CLOUDANT_SETUP_APIKEY` (Manager), and `CLOUDANT_APIKEY` (Writer).
2. Run `npm run setup-db` to create `claimpoint`, `claimpoint_audit`, indexes, and `settings:app`.
3. Provision COS buckets + Writer key, add `COS_*` to `.env`, and run `npm run check:cloud`.
4. Run `node scripts/seed-admin.js` to create the Super Admin.
5. Upgrade account (if desired) and deploy `claimpoint:1.0` to IBM Cloud Code Engine.

## 5. Zero-Cost / Free-Only Architecture Strategy

Under a **strict zero-chargeable-services** policy (no billing card, no Pay-As-You-Go upgrade):

| Service | Free-Only Status | Notes |
|---|---|---|
| **IBM Cloudant (Lite)** | **Keep / Use** | Genuinely free Lite plan (1 GB, no credit card). `claimpoint` and `claimpoint_audit` are preserved. |
| **IBM Cloud Object Storage** | **Avoid** | Lite plan withdrawn; Standard plan requires Pay-As-You-Go and becomes chargeable after 12 months / beyond free allowance. |
| **IBM Cloud Code Engine** | **Avoid** | No Lite plan; requires Pay-As-You-Go or Subscription account. |

### Free Alternatives
- **File / Image Storage**: **Cloudinary** (free tier, no credit card) or **Supabase Storage** (free tier, no credit card), or local Docker volume for offline/viva demo.
- **Docker Hosting**: **Local Docker** (`docker run -p 8080:8080 --env-file .env claimpoint:1.0`) for viva demonstration, or a free-tier Docker host (e.g., Render free web service).
