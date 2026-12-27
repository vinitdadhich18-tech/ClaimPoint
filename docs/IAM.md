# IBM Cloud IAM & Service Credentials Plan

| Identity / Credential | Service | Role | Scope | Secret Storage | Rotation Steps |
|---|---|---|---|---|---|
| `claimpoint-setup` | IBM Cloudant | Manager | `claimpoint` & `claimpoint_audit` | Developer `.env` only | Create new key → update `.env` → delete old key |
| `claimpoint-app` | IBM Cloudant | Writer | `claimpoint` & `claimpoint_audit` | Code Engine Secret (`claimpoint-env`) | Create new key → update CE secret → redeploy → delete old key |
| `claimpoint-cos-app` | IBM Cloud Object Storage | **Writer** (or custom role with exact 5 actions below) | `COS_FILES_BUCKET` only (bucket-scoped) | Code Engine Secret (`claimpoint-env`) | Create new key → update CE secret → redeploy → delete old key |
| `claimpoint-cos-backup` *(planned)* | IBM Cloud Object Storage | **Writer** | `COS_BACKUP_BUCKET` only | Job Secret *(future)* | Rotate when backup job is enabled |
| `claimpoint-registry` | IBM Container Registry | Reader | `claimpoint` namespace | Code Engine Registry Secret | Create new IAM key → update CE secret → delete old key |

## COS SDK Operation Permission Matrix (`COS_FILES_BUCKET`)

> **Note:** `Object Writer` + `Content Reader` does **not** include `deleteObject`. The minimum standard IBM Cloud IAM service role that supports all 6 runtime operations is **Writer**, scoped to `COS_FILES_BUCKET` (`Resource Type: bucket`).

| SDK Operation | Required IBM COS IAM Action | Minimum Standard Role |
|---|---|---|
| `putObject` | `cloud-object-storage.object.create` | **Writer** |
| `getObjectStream` | `cloud-object-storage.object.get` | **Writer** |
| `headObject` | `cloud-object-storage.object.head` | **Writer** |
| `deleteObject` | `cloud-object-storage.object.delete` | **Writer** |
| `listObjects` | `cloud-object-storage.bucket.list_bucket` | **Writer** |
| `headBucket` (`checkCosHealth`) | `cloud-object-storage.bucket.head` | **Writer** |
