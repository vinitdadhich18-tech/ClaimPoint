# Phase 3: Cloud Operations Behind "Submit a Found Report"

When a verified user submits a Found report with a photo:

1. **Report Document (`POST /api/v1/reports`)**:
   - Express validates the payload with `zod`, sets `status: "under_review"` and `custody: "awaiting_deposit"`, and writes `report:<uuid>` to IBM Cloudant (`claimpoint` database).
2. **Image Processing & Object Storage (`POST /api/v1/files/reports/:reportId`)**:
   - `multer` buffers the image in memory (max 5 MB).
   - Magic bytes are checked (JPEG/PNG/WebP).
   - `sharp` re-encodes to WebP and strips EXIF/GPS metadata.
   - `putObject` uploads to the private IBM Cloud Object Storage bucket (`reports/<reportId>/<uuid>.webp`).
   - A `file:<uuid>` document is inserted into Cloudant with `visibility: "private"`, and `imageIds` is updated on the report.
3. **Admin Approval (`POST /api/v1/admin/reports/:id/approve`)**:
   - Transitions `under_review` → `published`, sets `expiresAt` (+60 days), writes an `audit:<timestamp>:<uuid>` record to `claimpoint_audit`, and sends an in-app + email notification.
