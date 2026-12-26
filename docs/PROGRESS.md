# ClaimPoint Progress Log

## Phase 1 — Project Foundation and Architecture (2026-12-26)

### Completed
- Express foundation (`helmet`, `cookie-parser`, request ID, structured redacting logger, rate limiter, central error & 404 handlers, `trust proxy = 1`, `/api/v1/health`, `/api/v1/ready`).
- Environment validation (`backend/src/config/env.js`) using `zod` that fails fast with missing variable names.
- IBM Cloudant client & repository helpers (`getDoc`, `insertDoc`, `updateWithConflictRetry`, `findWithBookmark` with 409 retry and 429 backoff).
- IBM Cloud Object Storage (`ibm-cos-sdk-v2`) client & helpers (`putObject`, `getObjectStream`, `headObject`, `deleteObject`, `listObjects`).
- Auth foundations (`hashPassword`, `verifyPassword`, `signAuthToken`, `verifyAuthToken`, `requireAuth`, `requireVerified`, `requireRole`, `requireOwnership`, `requireSameOrigin`).
- Frontend foundation with Tailwind CSS v4, `react-router-dom`, API client (`credentials: 'include'`, `X-Requested-With: ClaimPoint`), i18n (`en.json`), and Vite `/api` proxy to port `8080`.
- `scripts/setup-db.js` (idempotent DB, index, and `settings:app` seeder) and `scripts/check-cloud.js`.
- Multi-stage `Dockerfile`, `.dockerignore`, `docker-compose.yml`.
- Documentation: `IBM_CLOUD_SETUP.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`, `DECISIONS.md`, `learning/phase1.md`.

### Deferred
- Live IBM Cloudant & COS verification (`npm run check:cloud` and `npm run setup-db`) — requires the developer to provision IBM Cloud services and populate `.env`.
- Full authentication flows, report CRUD, claims, and UI pages — scheduled for Phases 2–5.

## Phase 2 — Design System and Frontend (2026-12-26)

### Completed
- Created `docs/DESIGN_SYSTEM.md` and configured exact CSS tokens (`#F7F4EC` ivory, `#FFFDF8` paper, `#DDE5D7` sage, `#2F4A3A` forest, `#22261F` charcoal, etc.) and self-hosted `@fontsource/fraunces` + `@fontsource/instrument-sans` in `frontend/src/styles/index.css`.
- Built reusable, accessible UI component library in `frontend/src/components/ui/` (`Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `SegmentedControl`, `StatusBadge`, `Modal`, `ConfirmDialog`, `Drawer`, `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `ImageFrame`, `Table`, `Tabs`, `Pagination`, `Breadcrumbs`, `Timeline`, `FileUpload`).
- Built `Layout.jsx` with skip-link, responsive navigation, `MOCK DATA` banner (when `VITE_USE_MOCKS=true`), and footer.
- Built `/dev/styleguide` (`StyleguidePage.jsx`), `LandingPage.jsx` (with Lenis + Motion honouring `prefers-reduced-motion`), `ListingsPage.jsx` (URL-synced filters + mobile drawer), `ItemDetailPage.jsx`, `AuthPage.jsx`, `ReportFormPage.jsx` (localStorage draft excluding `privateDetails`), `DashboardPage.jsx`, and `ErrorPages.jsx`.
- Configured `frontend/vite.config.js` to fail production builds if `VITE_USE_MOCKS=true`.
- Verified `npm test` (7/7), `npm run lint` (0 errors), and `npm run build` (lazy-loaded chunks).

### Deferred
- Wiring Auth, Reports, Claims, and Super Admin screens to live backend endpoints (Phases 3–4).

## Phase 3 — Core Backend and User Workflows (2026-12-26)

### Completed
- Implemented `backend/src/repositories/store.js` (real Cloudant by default; explicit `USE_MOCK_DB=true` in-memory mock for local dev/tests, refused in production).
- Implemented `backend/src/integrations/mailer/index.js` (`console` dev driver and `smtp` Nodemailer driver).
- Implemented `backend/src/services/otp.service.js`, `auth.routes.js`, and `adminAuth.routes.js` (exact domain check, 6-digit HMAC-SHA256 OTP, 10-min expiry, 5 attempts, single-use, 2-step Super Admin OTP login).
- Implemented `reportStateMachine.js`, `report.serializer.js` (strict public allow-list), `scoring.service.js`, `audit.service.js`, `notification.service.js`, `report.routes.js`, `adminReport.routes.js`, `file.routes.js` (`multer` + `sharp` WebP/EXIF-strip), and `notification.routes.js`.
- Wired `AuthPage.jsx` and `ReportFormPage.jsx` to `/api/v1/*`.
- Added `scripts/seed-admin.js`, `backend/src/jobs/run.js`, `docs/API.md`, `postman/ClaimPoint.postman_collection.json`, and `docs/learning/phase3-cloud-operations.md`.
- Added unit + Supertest integration tests in `backend/tests/phase3.test.js`.

### Deferred
- Claims, private discussion threads, collection OTP, and physical handover confirmation (Phase 4).
- Live IBM Cloudant & COS integration test run (pending developer `.env` credentials).

## Phase 4 — Claims, Administration and Handover (2026-12-26)

### Completed
- Implemented `crypto.service.js` (AES-256-GCM collection code encryption + contact info masking), `claimAccess.js` (privacy matrix), `claim.routes.js`, `adminClaim.routes.js` (receive, approve with `approvedClaimId` conflict check, reject, 2-step OTP verify + handover confirm).
- Implemented `adminTools.routes.js` (user moderation, read-only audit log, analytics, CSV export with formula-injection neutralization, settings).
- Deleted `frontend/src/api/mock/`, wired `LandingPage.jsx`, `ListingsPage.jsx`, `ItemDetailPage.jsx`, `ReportFormPage.jsx` to `/api/v1/*`, and added `AdminPage.jsx` (`/admin`).
- Added `docs/ANALYTICS.md`, `docs/learning/phase4-claims-and-security.md`, and `backend/tests/phase4.test.js`.

### Deferred
- Cloudant backup/restore CLI (`scripts/restore.js` — restore untested until live Cloudant credentials are configured in `.env`).

## Phase 5 — Integration, Testing and Deployment (2026-12-26)

### Completed
- Added `backend/tests/phase5.test.js` covering unauthenticated route protection, CSRF Origin check, Helmet headers, and the full end-to-end ClaimPoint journey (report → approve → receive → claim → approve → OTP → confirm handover → `returned`).
- Created `docs/SECURITY.md`, `docs/IAM.md`, `docs/RECOVERY_DRILL.md`, and `docs/learning/phase5-deployment.md`.
- Verified `docker build -t claimpoint:1.0 .` and container runtime `/api/v1/health` on port `8080`.

### Blocked / Deferred (Requires Developer Credentials & CLI)
- Live IBM Cloudant & COS verification (`npm run check:cloud`) — no `.env` credentials present.
- IBM Cloud Code Engine deployment & scheduled jobs — `ibmcloud` CLI is not installed on this machine and no IBM Cloud account credentials are configured.
- Live backup & recovery drill — marked "restore untested" in `docs/RECOVERY_DRILL.md`.
