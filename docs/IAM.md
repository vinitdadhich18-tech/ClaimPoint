# IBM Cloud IAM & Service Credentials Plan

| Identity / Credential | Service | Role | Scope | Secret Storage | Rotation Steps |
|---|---|---|---|---|---|
| `claimpoint-setup` | IBM Cloudant | Manager | `claimpoint` & `claimpoint_audit` | Developer `.env` only | Create new key → update `.env` → delete old key |
| `claimpoint-app` | IBM Cloudant | Writer | `claimpoint` & `claimpoint_audit` | Code Engine Secret (`claimpoint-env`) | Create new key → update CE secret → redeploy → delete old key |
| `claimpoint-cos-app` | IBM Cloud Object Storage | Writer | Files & Backup buckets | Code Engine Secret (`claimpoint-env`) | Create new key → update CE secret → redeploy → delete old key |
| `claimpoint-registry` | IBM Container Registry | Reader | `claimpoint` namespace | Code Engine Registry Secret | Create new IAM key → update CE secret → delete old key |
