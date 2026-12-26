# ClaimPoint Security Verification Checklist

| Control | Implementation | Verification |
|---|---|---|
| Unauthenticated & wrong-role access | `requireAuth`, `requireRole('super_admin')`, `adminOtpVerified` | Verified in `phase3.test.js`, `phase4.test.js`, `phase5.test.js` |
| Object-level access (privacy matrix) | `claimAccess(user, claim, report)` + `404` for unauthorized | Verified in `phase4.test.js` |
| Forged / expired / revoked JWT | `verifyAuthToken` + `sessionVersion` reload | Verified in `phase1.test.js` |
| Rate limits & OTP cooldown | `express-rate-limit` + 60s per-account `OTP_COOLDOWN` | Verified in `phase4.test.js` |
| File upload validation & EXIF strip | `multer` 5MB limit, magic-byte check, `sharp` WebP re-encode | Implemented in `file.routes.js` |
| Admin image redaction | `POST /admin/reports/:id/redact` keeps original private | Verified in `phase4.test.js` |
| CSRF / Origin check | `requireSameOrigin(APP_BASE_URL)` on state-changing methods | Verified in `phase5.test.js` |
| Security headers | `helmet()` (`nosniff`, `SAMEORIGIN`) | Verified in `phase5.test.js` |
| CSV formula injection | `neutralizeCsvCell` prefixes `= + - @` with `'` | Verified in `phase4.test.js` |
| Secret exclusion | `.gitignore` excludes `.env`, `*.pem`, `*.key`, `/prompts/` | Verified via `git check-ignore` |
