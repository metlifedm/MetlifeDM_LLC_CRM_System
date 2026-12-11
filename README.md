# MetlifeDM CRM

Enterprise CRM and business management platform for MetlifeDM LLC. This repository is an npm
workspaces monorepo and currently contains the completed Phase 1 foundation.

## Phase 1 status

- React 19 + Vite CRM application in `apps/crm`
- Tailwind CSS v4, Redux Toolkit, React Router, Recharts, and Socket.IO client dependencies
- Express API in `server`, using `/api/v1` REST conventions
- Validated environment configuration with secrets kept outside source control
- MongoDB Atlas connection through Mongoose, connection pooling, and graceful shutdown
- Helmet, CORS allow-listing, rate limiting, compression, request logging, and body limits
- Readiness and liveness endpoints
- Root lint, format, build, and concurrent development commands

No live credentials, production data, database migrations, or seed data are used in this phase.

## Repository structure

```text
metlifedm-crm-platform/
├── apps/
│   └── crm/                    # React CRM frontend
│       ├── src/app/            # App shell and Redux store
│       └── src/config/         # Browser-safe environment config
├── server/
│   └── src/
│       ├── config/             # Environment, logging, and MongoDB
│       ├── middleware/         # Shared Express middleware
│       └── routes/             # Versioned API routes
├── eslint.config.js
└── package.json                # Workspace scripts and shared tooling
```

The public website and its admin panel are intentionally not represented because no existing
applications were present in this workspace. They can later be added as independent workspaces
without coupling them to the CRM.

## Prerequisites

- Node.js 20.19 or newer (an active LTS release is recommended)
- npm 10 or newer
- MongoDB Atlas cluster or a local MongoDB instance

## Setup

1. Install all workspace dependencies:

   ```bash
   npm install
   ```

2. Create local environment files:

   ```powershell
   Copy-Item server/.env.example server/.env
   Copy-Item apps/crm/.env.example apps/crm/.env
   ```

3. In `server/.env`, set `MONGODB_URI` to the development database URI. For Atlas, create a
   least-privilege database user, allow only necessary development IP addresses, and URL-encode
   special characters in the password.

4. Replace both JWT example secrets with different cryptographically random strings. PowerShell:

   ```powershell
   [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
   ```

5. Start both applications:

   ```bash
   npm run dev
   ```

- CRM: `http://localhost:5173`
- API: `http://localhost:5000`
- Readiness: `http://localhost:5000/api/v1/health`
- Liveness: `http://localhost:5000/api/v1/health/live`

The API intentionally fails to start when configuration is invalid or MongoDB cannot be reached.
It never silently falls back to a different database.

## Environment rules

- `server/.env` contains server-only secrets and is never exposed to Vite.
- `apps/crm/.env` may contain only public browser configuration; every `VITE_*` value is bundled
  into client code.
- `.env*` files are ignored except `.env.example` templates.
- Cloudinary and Brevo values are optional until their modules are implemented.
- In production, set `MONGODB_AUTO_INDEX=false`, `COOKIE_SECURE=true`, the correct `COOKIE_DOMAIN`,
  an explicit `CORS_ORIGINS` allow-list, and an accurate reverse-proxy `TRUST_PROXY` value.

## Commands

| Command                | Purpose                               |
| ---------------------- | ------------------------------------- |
| `npm run dev`          | Run CRM and API together              |
| `npm run dev:crm`      | Run only the Vite frontend            |
| `npm run dev:server`   | Run only the API with Node watch mode |
| `npm run build`        | Create the production frontend bundle |
| `npm start`            | Run the production API process        |
| `npm run lint`         | Run ESLint across all workspaces      |
| `npm run format:check` | Check Prettier formatting             |
| `npm run check`        | Lint, format-check, and build         |

## Planned implementation phases

1. **Foundation (complete):** monorepo, dependencies, MongoDB, environment, API baseline.
2. **Identity and authorization:** user model, login/logout, refresh-token rotation, password reset,
   session management, RBAC/resource permissions, security audit events, and automated tests.
3. **Application shell and dashboards:** design system, navigation, route guards, shared API layer,
   notifications shell, and CEO/supervisor/employee dashboards.
4. **Organization and HR:** employees, departments, teams, reporting hierarchy, profiles, documents,
   and compensation access controls.
5. **Sales and clients:** leads, follow-ups, proposals, pipeline, conversion, and client records.
6. **Projects and tasks:** projects, milestones, work assignment, workflow review, time tracking, and
   complete activity history.
7. **Workforce operations:** attendance, schedules, leave balances, approvals, payroll records, and
   company calendar.
8. **Communication:** Socket.IO messaging, announcements, presence, in-app notifications, and Brevo
   transactional email.
9. **Finance and documents:** invoices, payments, expenses, profitability, Cloudinary-backed files,
   validation, and access-controlled downloads.
10. **Analytics and administration:** reports, exports, performance, settings, permission management,
    retention controls, and audit/log-in history.
11. **Release hardening:** integration and security tests, performance/accessibility review, backup and
    recovery documentation, CI/CD, monitoring, and deployment guides.

Each later phase will add domain code under isolated feature modules with models, validation,
services, controllers, routes, permission definitions, tests, and matching frontend features.

## Troubleshooting

- **PowerShell blocks `npm`:** run `npm.cmd` instead of changing machine-wide execution policy.
- **MongoDB selection timeout:** verify the Atlas IP access list, URI, database user, DNS/network,
  and that the password is URL-encoded.
- **CORS rejection:** add the exact browser origin (scheme, host, and port) to `CORS_ORIGINS`.
- **Invalid environment configuration:** startup lists the invalid variable names without printing
  their secret values.
