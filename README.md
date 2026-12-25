# ClaimPoint — A Campus Lost & Found Platform

ClaimPoint is a campus lost-and-found platform designed to help students and staff report lost or found items, submit and verify claims, coordinate handovers, and track notifications.

> **Status:** Initial project foundation only. Application features, authentication, and cloud integrations are not yet implemented.

## Planned Technology Stack

- **Frontend:** React, Vite, JavaScript
- **Styling:** Maintainable CSS architecture (Tailwind CSS planned)
- **Animation & Scrolling:** GSAP / Framer Motion, Lenis
- **Backend:** Node.js, Express
- **Database:** IBM Cloudant (planned)
- **File Storage:** IBM Cloud Object Storage (planned)
- **Containerization & Deployment:** Docker, IBM Cloud Code Engine (planned)
- **Version Control:** Git & GitHub

## Project Structure

```text
ClaimPoint/
├── frontend/        # React + Vite client application
├── backend/         # Node.js + Express API server
├── docs/            # Architecture, API, database, and IBM Cloud docs
├── prompts/         # Project prompts and notes
├── docker/          # Dockerfiles for frontend and backend
├── docker-compose.yml
├── .env.example
├── .gitignore
└── package.json     # Root convenience scripts
```

## Getting Started (Local Development)

### 1. Install Dependencies

From the root directory (`ClaimPoint/`):

```powershell
npm run install:all
```

Or install individually:

```powershell
npm --prefix frontend install
npm --prefix backend install
```

### 2. Environment Variables

Copy `.env.example` to `.env` (and/or `backend/.env` and `frontend/.env` as needed) and adjust values for local development. Never commit `.env` files.

### 3. Run Locally

Start the backend server (port `5000`):

```powershell
npm run dev:backend
```

Start the frontend development server (port `5173`) in another terminal:

```powershell
npm run dev:frontend
```

Verify the backend health-check endpoint at `http://localhost:5000/api/health`.

## Future IBM Cloud Integration

Placeholder environment variables for **IBM Cloudant** and **IBM Cloud Object Storage** are defined in `.env.example`. Database connections and object storage clients will be configured in `backend/src/config/` and `backend/src/services/` in a future phase.

## Docker Preparation

Dockerfiles for the frontend and backend are located in `docker/`, orchestrated by `docker-compose.yml` at the project root for containerized local development and future deployment to **IBM Cloud Code Engine**.
