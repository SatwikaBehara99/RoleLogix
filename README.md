# RoleLogix — Full-Stack AI Job Application Tracker

RoleLogix is a full-stack, AI-powered personal job application management platform built with React, Vite, TypeScript, Tailwind CSS, Express.js, MongoDB Atlas (Mongoose), JWT Authentication, Cloudinary PDF storage, Recharts, and the Google Gemini API.

## Architecture & Implemented Features

### 1. Dashboard & Analytics
- Live KPI cards computed directly from MongoDB records: **Total Applications**, **Applied**, **In Progress**, **Interviews**, **Offers**, and **Rejected**.
- **Application Status Breakdown** bar chart and **Weekly Application Activity** area chart powered by Recharts.
- **Recent Applications** and **Upcoming Reminders** panels.

### 2. Job Application Management
- Full CRUD (`POST`, `GET`, `PATCH`, `DELETE`) with user-scoped JWT isolation.
- Tracks company name, job role, job description, location, job type, salary, application date, portal (`LinkedIn`, `Naukri`, `Indeed`, `Wellfound`, `Company Website`, `Other`), posting URL, status, notes, and automatic `statusHistory` timeline.
- Supports all 12 lifecycle statuses: `Wishlist`, `Applied`, `Viewed`, `Recruiter Contacted`, `Shortlisted`, `Assessment`, `Interview Scheduled`, `Interview Completed`, `Offer Received`, `Rejected`, `Withdrawn`, `No Response`.
- Search, status/portal/job-type filters, and pagination.

### 3. Resume Manager (Immutable Versioning)
- Upload PDF resumes (enforces `.pdf` extension, `application/pdf` MIME type, `%PDF-` magic header signature, and configurable file-size limit).
- Stored on **Cloudinary** (`raw` resource storage).
- Uploading under an existing resume title automatically increments `versionNumber` (`v1`, `v2`, ...) and never overwrites historical versions.
- Authenticated in-app PDF preview modal and download endpoint (`GET /api/resumes/:id/file`).
- Associates the exact uploaded resume version with each job application and prevents accidental deletion while linked to applications.

### 4. Job Description Manager
- Save full job descriptions, source URLs, location, notes, and link them to applications.
- Extract required technical skills using Google Gemini structured JSON output (`POST /api/job-descriptions/:id/extract-skills` & `/extract-preview`).

### 5. AI Career Assistant (Google Gemini + Validated Tools)
- Uses `@google/genai` function calling bound strictly to predefined, Zod-validated backend retrieval tools (`get_application_summary`, `list_applications`, `get_company_applications`, `get_weekly_activity`, `get_applications_with_no_response`, `get_resumes_summary`, `get_upcoming_reminders`).
- Never executes arbitrary MongoDB queries and never fabricates database statistics.
- Persists conversations and tool execution audits in the `chatHistory` MongoDB collection.

### 6. Reminders
- Follow-up and interview prep reminders linked to applications, with priority levels (`Low`, `Medium`, `High`) and completion toggles.

### 7. MongoDB Collections & Indexes
- `users`
- `applications`
- `resumes`
- `jobDescriptions`
- `reminders`
- `chatHistory`

---

## Project Structure

```text
RoleLogix/
├── package.json              # Root scripts (dev, build, typecheck, lint, test)
├── server/                   # Express + TypeScript + Mongoose API
│   ├── .env.example
│   ├── src/
│   │   ├── config/           # env, MongoDB, Cloudinary
│   │   ├── middleware/       # JWT auth, Zod validation, sanitization, PDF upload, error handler
│   │   ├── models/           # 6 Mongoose models & indexes
│   │   ├── routes/           # REST API endpoints
│   │   └── services/         # Analytics, Cloudinary storage, Gemini assistant & tools, JD extraction
│   └── tests/                # Vitest + Supertest + mongodb-memory-server test suite
└── client/                   # React + Vite + TypeScript + Tailwind CSS UI
    ├── .env.example
    └── src/
        ├── components/       # Layout, modals, table, PDF viewer, UI primitives
        ├── context/          # AuthContext, ToastContext
        ├── lib/              # API client, constants, date/size formatters
        ├── pages/            # Dashboard, Applications, Resumes, JDs, Reminders, AI Assistant, Auth
        └── types/
```

---

## Setup Instructions

### Prerequisites
- Node.js 20+
- MongoDB Atlas cluster (or local MongoDB URI)
- Cloudinary account (for PDF resume storage)
- Google AI Studio / Gemini API key (for AI Assistant & AI JD skill extraction)

### 1. Install Dependencies
```bash
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables
Copy the example environment files and fill in your credentials:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env`:
- `MONGODB_URI`: Your MongoDB Atlas connection string.
- `JWT_SECRET`: A strong random string (at least 32 characters).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`: From your Cloudinary dashboard.
- `GEMINI_API_KEY`: From Google AI Studio (`https://aistudio.google.com/`).

> **Note:** If `CLOUDINARY_*` or `GEMINI_API_KEY` are not configured yet, the application still runs cleanly for Auth, Dashboard, Applications, JDs, and Reminders, and returns explicit `503` setup instructions on PDF upload or AI actions without faking responses.

### 3. Run Locally
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5000/api`

### 4. Typecheck, Lint, Build, and Test
```bash
npm run typecheck
npm run lint
npm run build
npm test
```

---

## Deployment Readiness Guide

### 1. External Service Setup

#### MongoDB Atlas Network Access & Database User
1. Create a cluster in **MongoDB Atlas** and a dedicated database user (`readWrite` on the `rolelogix` database).
2. Under **Security → Network Access**, add your backend host's outbound IP addresses (or `0.0.0.0/0` temporarily if your PaaS uses dynamic IPs, paired with strong credentials and TLS).
3. Copy the SRV connection string into `MONGODB_URI` (replacing `<username>`, `<password>`, and setting the database name to `/rolelogix`).

#### Cloudinary (PDF Resume Storage)
1. Sign in to **Cloudinary** and copy **Cloud Name**, **API Key**, and **API Secret** from the dashboard.
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_FOLDER=rolelogix/resumes`.
3. Resumes are uploaded as `raw` resources with `overwrite: false`, MIME + `%PDF-` signature validation, and authenticated streaming via `/api/resumes/:id/file`.

#### Google Gemini API
1. Generate an API key in **Google AI Studio** (`https://aistudio.google.com/`).
2. Set `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite` in backend environment variables.

### 2. Backend Deployment (Render Blueprint or Docker)
- **Render Blueprint**: [render.yaml](render.yaml) is preconfigured for the `server/` Node service (`npm ci --include=dev && npm run build`, `npm start`, `/api/health`).
- **Docker**: [server/Dockerfile](server/Dockerfile) builds a multi-stage Node 20 Alpine production image.
- **Root Directory**: `server`
- **Build Command**: `npm ci --include=dev && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health` (returns HTTP `200` when MongoDB is connected, `503` when disconnected)
- **CORS Allowlist**: Set `CLIENT_URL` to your exact deployed Vercel frontend origin(s), comma-separated (e.g., `https://your-app.vercel.app`). In `NODE_ENV=production`, `CLIENT_URL` and a 32+ character `JWT_SECRET` are strictly required at startup.
- **Exact Required Render Environment Variables**:
  - `NODE_ENV=production`
  - `CLIENT_URL=https://your-app.vercel.app`
  - `MONGODB_URI` (Atlas SRV URI targeting `/rolelogix` with least-privilege `readWrite` DB user)
  - `JWT_SECRET` (random 32+ character secret)
  - `JWT_EXPIRES_IN=7d`
  - `CLOUDINARY_CLOUD_NAME`
  - `CLOUDINARY_API_KEY`
  - `CLOUDINARY_API_SECRET`
  - `CLOUDINARY_FOLDER=rolelogix/resumes`
  - `GEMINI_API_KEY`
  - `GEMINI_MODEL=gemini-3.5-flash-lite`
  - `MAX_RESUME_SIZE_MB=5`
  *(Note: Render automatically injects `PORT`; do not hardcode a conflicting port in production.)*

### 3. Frontend Deployment (Vercel)
- **Root Directory**: `client`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Configured in [client/vercel.json](client/vercel.json) so client-side routes (`/applications`, `/resumes`, `/assistant`, etc.) resolve to `/index.html` on refresh.
- **Exact Required Vercel Environment Variable**:
  - `VITE_API_URL=https://your-render-service.onrender.com/api`

---

## Verified Integrations & Known Limitations

### Verified Live Integrations
- **MongoDB Atlas (`rolelogix` database)**: Verified connection, `GET /api/health` (`200 OK`), JWT registration/login, CRUD persistence, dashboard aggregations, reminders, and cross-user isolation (`404` on foreign resources).
- **Cloudinary PDF Storage**: Verified `.pdf` + `%PDF-` validation, immutable resume versioning (`v1`, `v2`), `409` delete protection for linked resumes, and authenticated inline preview & attachment download using signed `private_download_url` fallback when public CDN delivery returns `401`/`403`.
- **Google Gemini (`gemini-3.5-flash-lite`)**: Verified structured JD skill extraction and all 7 read-only function-calling tools (`get_application_summary`, `list_applications`, `get_company_applications`, `get_weekly_activity`, `get_applications_with_no_response`, `get_resumes_summary`, `get_upcoming_reminders`) with user-scoped data isolation.

### Known Limitations
- **File size & format**: Resumes are restricted to `.pdf` files with valid `%PDF-` signatures up to `MAX_RESUME_SIZE_MB` (default `5` MB).
- **External API quotas**: Live AI extraction and assistant chat depend on your Google Gemini API key quota and model availability (`GEMINI_MODEL`).
- **Browser UI automation**: Automated Chrome DevTools testing requires running Chrome with remote debugging enabled (`DevToolsActivePort`); when disabled, run `npm run dev` and verify the UI manually in a browser.



