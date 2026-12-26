# What I Learned in Phase 1

## Key Concepts in Plain Language

1. **Fail-Fast Environment Validation (`backend/src/config/env.js`)**
   Instead of letting the server crash later when a missing key is used, `zod` checks all required environment variables at startup and stops immediately with a clear error message.

2. **Health vs. Readiness (`/api/v1/health` vs. `/api/v1/ready` in `backend/src/app.js`)**
   - `/health` only checks if the Node.js process is alive (fast, no cloud calls).
   - `/ready` checks if Cloudant and IBM COS are reachable, returning `503` if a dependency is down.

3. **Optimistic Concurrency & Conflict Retry (`backend/src/repositories/cloudant.repository.js`)**
   Cloudant has no multi-document transactions. Every update sends `_rev`. If someone else updated the document first, Cloudant returns `409 Conflict`, and `updateWithConflictRetry` re-reads the latest document and retries.

4. **Log Redaction (`backend/src/utils/logger.js`)**
   Structured JSON logs automatically replace values for keys like `password`, `otp`, `cookie`, and `apikey` with `[REDACTED]` so secrets never leak into logs.

5. **Single-Container Architecture (`Dockerfile`)**
   A multi-stage Docker build compiles the React frontend into static files and copies them into a lightweight Node.js runtime where Express serves both `/api/v1/*` and the UI on port `8080`.

## Something to Demonstrate to Faculty
Show `GET /api/v1/health` returning `200 OK` and `GET /api/v1/ready` returning `503` when Cloudant/COS credentials are not configured, plus `npm test` passing unit tests for `sessionVersion` revocation and log redaction.

## 5 Likely Viva Questions & Answers
1. **Why use `HttpOnly` cookies instead of `localStorage` for JWTs?**
   `HttpOnly` cookies cannot be read by JavaScript, protecting tokens from XSS attacks.
2. **What is `sessionVersion` in the JWT?**
   A counter stored on the user document. Incrementing it (e.g., on password reset or block) immediately invalidates all previously issued tokens.
3. **Why does Express proxy file uploads/downloads to IBM COS?**
   So buckets stay 100% private with no public URLs, and Express enforces ownership/role permissions before streaming any file.
4. **Why non-partitioned Cloudant databases?**
   Campus-wide queries (like browsing all published reports or finding expiring reports) span all users and work best with standard JSON indexes.
5. **Why `app.set('trust proxy', 1)`?**
   IBM Cloud Code Engine sits behind a reverse proxy; trusting 1 hop lets Express read the real client IP for rate limiting.
