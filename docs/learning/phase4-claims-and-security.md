# What I Learned in Phase 4 — Claims, Privacy & Handover Security

1. **Privacy Matrix (`backend/src/services/claimAccess.js`)**
   Finders can see that a claim exists ("Claimant") and participate in the discussion thread, but never see the claimant's answers, evidence files, or real identity. Unauthorised callers receive `404` instead of `403` so existence is not leaked.
2. **AES-256-GCM Collection OTP (`backend/src/services/crypto.service.js`)**
   The 6-digit collection code is stored both as an HMAC-SHA256 hash (for verification) and AES-256-GCM encrypted (so only the approved claimant can view it in-app).
3. **Two-Step Physical Handover (`backend/src/routes/adminClaim.routes.js`)**
   Verifying the collection OTP (`POST /admin/handovers/:claimId/verify-otp`) never marks an item `returned` by itself. A separate `POST /admin/handovers/:claimId/confirm` with `acknowledged: true` within 30 minutes completes the return.
4. **CSV Formula-Injection Neutralization (`backend/src/routes/adminTools.routes.js`)**
   Cells starting with `=`, `+`, `-`, or `@` are prefixed with `'` before quoting so spreadsheet apps cannot execute formulas.
