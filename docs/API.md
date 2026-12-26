# ClaimPoint API v1 Reference

Base URL: `/api/v1`
Success envelope: `{ "data": ..., "meta": ... }`
Error envelope: `{ "error": { "code", "message", "details" } }`

## Health
- `GET /health` — Process liveness check (no cloud calls).
- `GET /ready` — Checks IBM Cloudant & COS readiness (`200` or `503`).

## Authentication (`/auth`)
- `POST /auth/register` — `{ name, email, password }` (exact domain match against `ALLOWED_EMAIL_DOMAINS`, min 10 chars).
- `POST /auth/verify-email` — `{ email, code }` (6-digit OTP, 10-min expiry, single-use).
- `POST /auth/resend-otp` — `{ email }`.
- `POST /auth/login` — `{ email, password }` (sets `HttpOnly`, `SameSite=Strict` cookie `claimpoint_token`).
- `POST /auth/logout` — Clears session cookie.
- `GET /auth/me` — Returns current authenticated user.
- `POST /auth/forgot-password` / `POST /auth/reset-password` — Increments `sessionVersion` on reset.

## Super Admin Auth (`/admin/auth`)
- `POST /admin/auth/login` — `{ email, password }` → sets challenge cookie + emails OTP.
- `POST /admin/auth/verify-otp` — `{ code }` → issues 4h admin session cookie.

## Reports (`/reports` & `/admin/reports`)
- `GET /reports` — Public browse/search (`kind`, `q`, `category`, `locationId`, `sort`, `bookmark`, `limit`).
- `GET /reports/mine` — Authenticated owner's reports.
- `POST /reports` — Create report (verified, active user).
- `GET /reports/:id` — Public if published; owner/admin see full details + `matches`.
- `PATCH /reports/:id` — Owner edit while `under_review` or `changes_requested`.
- `POST /reports/:id/resubmit`, `/resolve`, `/renew` — Owner state transitions.
- `GET /admin/reports` — Admin moderation queue.
- `POST /admin/reports/:id/approve`, `/reject`, `/request-changes`, `/hide`, `/unhide`, `/extend` — Admin actions (audit-logged).

## Files (`/files`)
- `POST /files/reports/:reportId` — Upload up to 3 images (5 MB max, JPEG/PNG/WebP, EXIF stripped, saved as WebP).
- `GET /files/:id` — Streams file if public, owner, or admin (returns `404` otherwise).

## Notifications (`/notifications`)
- `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/:id/read`, `POST /notifications/read-all`.
