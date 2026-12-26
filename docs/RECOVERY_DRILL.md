# Backup & Recovery Drill

**Status:** Restore untested (awaiting live IBM Cloudant credentials in `.env`).

## Planned Drill Procedure
1. Run `node backend/src/jobs/run.js backup` (when live Cloudant & COS backup bucket are configured).
2. Restore into a **new** Cloudant database (`claimpoint_restore_test`)—never overwrite the live database.
3. Verify document counts, recreate JSON indexes, run smoke tests, and record the date and duration here.
