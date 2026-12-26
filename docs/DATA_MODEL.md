# ClaimPoint Data Model

Main database: `claimpoint` | Audit database: `claimpoint_audit`

Every document includes `_id`, `_rev`, `type`, `createdAt`, `updatedAt`, and `schemaVersion` (UTC ISO 8601 timestamps).

## Example Documents

### `user`
```json
{
  "_id": "user:<sha256(lowercased email)>",
  "type": "user",
  "name": "Student Name",
  "email": "student@example.edu",
  "passwordHash": "$2a$12$...",
  "role": "student",
  "emailVerified": true,
  "accountStatus": "active",
  "sessionVersion": 1,
  "schemaVersion": 1
}
```

### `report`
```json
{
  "_id": "report:<uuid>",
  "type": "report",
  "kind": "found",
  "reporterId": "user:<sha256>",
  "itemName": "Black Wallet",
  "category": "Wallets & Bags",
  "description": "Found near library entrance",
  "locationId": "loc-library",
  "status": "published",
  "custody": "stored",
  "privateDetails": "Contains student ID ending in 42",
  "approvedClaimId": null,
  "schemaVersion": 1
}
```

### `claim`
```json
{
  "_id": "claim:<reportUuid>:<userId>",
  "type": "claim",
  "reportId": "report:<uuid>",
  "claimantId": "user:<sha256>",
  "explanation": "Lost it around 2 PM",
  "status": "submitted",
  "schemaVersion": 1
}
```
