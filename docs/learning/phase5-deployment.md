# What I Learned in Phase 5 — Integration, Docker & Deployment

1. **Multi-Stage Docker Build (`Dockerfile`)**
   Stage 1 builds the React frontend into static files (`frontend/dist`); Stage 2 copies only production backend dependencies and `frontend/dist` into a lightweight `node:22-alpine` image running as a non-root user (`appuser`) on port `8080`.
2. **Single-Container Trade-offs on IBM Cloud Code Engine**
   Setting `max-scale 1` keeps the in-memory rate limiter accurate across requests, while `min-scale 0` scales to zero when idle to save cost (at the expense of a brief cold start).
3. **Scheduled Jobs on Serverless Containers**
   Because a scaled-to-zero Code Engine app cannot run `setInterval` timers, scheduled tasks (`expiry`, `email-retry`, `cleanup`) are packaged in `backend/src/jobs/run.js` to be triggered by Code Engine cron subscriptions.
