# Architecture Decision Records (ADR)

## ADR-001: Keep `frontend/` and `backend/` directory names
- **Context:** The initial repository was scaffolded with `frontend/` and `backend/`. Phase 1 prompt templates reference `client/` and `server/`.
- **Decision:** Keep `frontend/` and `backend/` to preserve existing working configurations and avoid unnecessary churn.
- **Consequences:** All scripts, Dockerfiles, and docs reference `frontend/` and `backend/`.

## ADR-002: Non-partitioned Cloudant databases
- **Context:** IBM Cloudant supports partitioned and non-partitioned databases.
- **Decision:** Use non-partitioned databases (`claimpoint` and `claimpoint_audit`).
- **Consequences:** Cross-entity queries (e.g., listing published reports across all users, expiring reports by date, admin moderation queues) work cleanly with standard JSON indexes without partition-key constraints.

## ADR-003: Single-container deployment on Code Engine
- **Context:** Express serves `/api/v1/*` and the built React static bundle (`frontend/dist`).
- **Decision:** Package both into one Docker image listening on port `8080`.
- **Consequences:** No CORS complexity in production, simpler deployment, and single-service scaling.

## ADR-004: Privacy-preserving reading of "finder may review"
- **Context:** Finders should be able to ask/answer questions about a found item without seeing claimant identity, answers, or evidence.
- **Decision:** Enforce `claimAccess(user, claim, report)` so finders see "Claimant" and visible discussion messages only.
