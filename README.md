# ClaimPoint — Campus Lost & Found Platform

ClaimPoint is a full-stack campus lost-and-found web application designed to help students and campus administrators report lost or found items, verify ownership claims privately, redact sensitive item photos before publication, and complete OTP-verified physical handovers through a single authorised campus office.

---

## Implemented Architecture & Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS, React Router, Framer Motion, Lucide Icons
- **Backend:** Node.js 22, Express, Zod validation, Helmet CSP, rate limiting, Sharp (WebP re-encoding & metadata stripping), Nodemailer (SMTP)
- **Database:** **IBM Cloudant Lite** (NoSQL JSON documents + Mango indexes) with IAM API-key authentication and separate `claimpoint` (application data) and `claimpoint_audit` (separate audit-log database) databases
- **File Storage:** Local Docker named-volume storage (`STORAGE_PROVIDER=local` at `/var/lib/claimpoint/uploads`) with path-traversal protection; an optional IBM Cloud Object Storage adapter (`STORAGE_PROVIDER=cos`) is also implemented in the codebase
- **Containerization:** Multi-stage production `Dockerfile` + `docker-compose.yml` serving both the API and built React SPA on port `8080`

---

## Implemented Features

- **Student Authentication:** Campus email domain allowlist (`ALLOWED_EMAIL_DOMAINS`), 6-digit email OTP verification with resend cooldown, login/logout, password reset with session revocation (`sessionVersion`), and protected routes (`RequireAuth`).
- **Lost & Found Reporting:** Public browse/search/filter (`/listings`), item details (`/items/:id`), and authenticated Lost/Found submission (`/report`) with photo upload.
- **Admin Moderation & Privacy:** Super Admin two-step login (password + email OTP), report approval/rejection, physical office custody tracking (`awaiting_deposit` → `stored`), interactive image redaction (or explicit approval without redaction) generating separate public WebP copies while keeping originals private, user moderation, and audit logs (`/admin`).
- **Claims & Handover:** Ownership claim submission on `stored` found items, private moderated claim discussions, single-claim approval concurrency guard, encrypted 6-digit collection OTP generation, and physical handover confirmation.

---

## Project Structure

```text
ClaimPoint/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment validation
│   │   ├── integrations/    # Cloudant, COS, storage adapters, SMTP mailer
│   │   ├── jobs/            # Scheduled maintenance/retention tasks
│   │   ├── middleware/      # Auth, CSRF origin check, rate limiter, error handler
│   │   ├── repositories/    # Cloudant repository & test mock store
│   │   ├── routes/          # Auth, reports, claims, files, notifications, admin APIs
│   │   ├── serializers/     # Public/private field sanitization
│   │   ├── services/        # OTP, crypto, audit, state machine, scoring
│   │   └── utils/           # Structured logger
│   ├── tests/               # Vitest + Supertest integration & storage tests
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/      # Auth guards, layout, UI primitives
│   │   ├── constants/       # Catalog categories & campus locations
│   │   ├── i18n/            # UI copy
│   │   ├── pages/           # Landing, Listings, ItemDetail, Auth, Report, Dashboard, Admin
│   │   ├── services/        # Cookie-based API client
│   │   └── styles/          # Design tokens & Tailwind entry
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── scripts/
│   ├── setup-db.js          # Idempotent Cloudant DB & Mango index setup (Manager key)
│   ├── seed-admin.js        # Idempotent Super Admin account seeding
│   └── check-cloud.js       # Live Cloudant/storage connectivity verification
├── docs/                    # Architecture, API, Data Model, Security, IAM, IBM Cloud guides
├── postman/                 # Postman API collection
├── Dockerfile               # Multi-stage production build (frontend + backend on port 8080)
├── docker-compose.yml       # Production container + persistent claimpoint_uploads volume
├── .dockerignore
├── .env.example             # Environment variable template (no real secrets)
├── .gitignore
└── package.json             # Root scripts (dev, build, test, lint, setup-db)
```

---

## Local Setup & Running

### 1. Install Dependencies

From the repository root (`ClaimPoint/`):

```powershell
npm run install:all
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` at the project root and populate your local secrets (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Required Cloudant credentials (least-privilege separation):
- `CLOUDANT_URL`: Your IBM Cloudant service URL
- `CLOUDANT_SETUP_APIKEY`: **Manager** IAM API key (used only by `scripts/setup-db.js`)
- `CLOUDANT_APIKEY`: **Writer** IAM API key (used by the Express runtime)
- `CLOUDANT_DB=claimpoint` and `CLOUDANT_AUDIT_DB=claimpoint_audit`

### 3. Initialize Cloudant & Seed Super Admin

```powershell
npm run setup-db
node scripts/seed-admin.js
```

### 4. Run with Docker Compose (Recommended Production Runtime)

Build and start the production container on `http://localhost:8080`:

```powershell
docker compose up -d --build
```

Docker Compose configures `NODE_ENV=production`, `PORT=8080`, `STORAGE_PROVIDER=local`, and mounts the persistent named volume `claimpoint_uploads` at `/var/lib/claimpoint/uploads`.

Verify health and readiness:
- Process health: `http://localhost:8080/api/v1/health`
- Cloudant & storage readiness: `http://localhost:8080/api/v1/ready`

### Deployment Status

The application currently runs as a production Docker Compose deployment at `http://localhost:8080`, connected to IBM Cloudant Lite for database operations. Public cloud deployment (for example, using IBM Cloud Code Engine) is pending. Uploaded files currently use a persistent local Docker named volume; external cloud object storage is optional and not currently active.

### 5. Local Development Mode (Without Docker)

Run the backend and Vite dev server concurrently:

```powershell
npm run dev
```

### 6. Tests, Lint & Build

```powershell
npm test
npm run lint
npm run build
```

---

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API Reference](docs/API.md)
- [Data Model](docs/DATA_MODEL.md)
- [Security Controls](docs/SECURITY.md)
- [IBM Cloud IAM](docs/IAM.md)
- [IBM Cloud Readiness](docs/IBM_CLOUD_READINESS.md)
- [IBM Cloud Setup](docs/IBM_CLOUD_SETUP.md)
- [Recovery Drill](docs/RECOVERY_DRILL.md)
