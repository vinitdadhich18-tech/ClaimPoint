# ClaimPoint Architecture

## System Overview

```mermaid
flowchart LR
  Browser["Browser (React + Vite)"] -->|HTTPS| CE["IBM Cloud Code Engine (Express + Static UI)"]
  CE -->|IAM API Key| Cloudant["IBM Cloudant (claimpoint & claimpoint_audit)"]
  CE -->|IAM API Key| COS["IBM Cloud Object Storage (Private Buckets)"]
  CE -->|SMTP / Console| Mail["Email Provider"]
```

## Request Flow
1. The browser loads the React application (served by Express in production, or Vite dev server with `/api` proxy in development).
2. API requests go to `/api/v1/*` with `credentials: 'include'` and `X-Requested-With: ClaimPoint`.
3. Express applies security middleware (`helmet`, CORS, Origin check, rate limiting, request ID, cookie parser), routes the request to a controller, and executes business rules in a service.
4. Repositories are the only layer that talks to IBM Cloudant. File uploads/downloads stream through Express to/from private IBM Cloud Object Storage buckets after permission checks.

## Why Not Microservices?
ClaimPoint is a single-campus Lost & Found platform with a unified domain model (users, reports, claims, handovers). A modular monolith (one Express + React container) avoids distributed transaction complexity, reduces cold-start and networking overhead on IBM Cloud Code Engine, and is straightforward to maintain, test, and explain.
