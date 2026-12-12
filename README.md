# MetlifeDM CRM

Enterprise CRM and business management platform for MetlifeDM LLC. This npm-workspaces monorepo
contains the completed platform foundation, identity system, CRM workspace, organization/HR core,
sales/delivery operations, workforce HR operations, communication, finance, and release hardening
through Phase 9.

## Completed phases

### Phase 1: foundation

- React 19, Vite, Tailwind CSS v4, Redux Toolkit, React Router, Recharts, and Socket.IO client
- Express API using `/api/v1` REST conventions
- Validated environment configuration with secrets outside source control
- MongoDB Atlas connection through Mongoose with pooling and graceful shutdown
- Helmet, CORS allow-listing, rate limiting, compression, request logging, and body limits
- Readiness/liveness endpoints and root lint, test, format, build, and development commands

### Phase 2: authentication and authorization

- Passwords protected with bcrypt and strict password validation
- One-time setup-key-protected initial CEO creation
- Short-lived JWT access tokens held only in frontend memory
- JWT refresh tokens in scoped `HttpOnly` cookies with server-side hashing and rotation
- Refresh-token family reuse detection and session-family revocation
- Login attempt lockout, account state enforcement, and constant-work unknown-user checks
- CEO, supervisor, and employee roles with centralized permission definitions
- Per-user permission grants and denials, with denials taking precedence
- Resource checks for self, authorized departments, and company-wide CEO access
- Forced temporary-password changes and session invalidation after password or role changes
- Immutable security audit records for sensitive identity actions
- Redux login, automatic session restoration, protected routes, and password-change UI
- Automated password, JWT separation/tampering, and permission-boundary tests

### Phase 3: CRM shell and dashboards

- Responsive desktop sidebar with persisted collapsed state and mobile drawer navigation
- Sticky top navigation, breadcrumbs, keyboard-accessible route search, and profile menu
- Persisted light/dark theme and accessible focus/skip-navigation behavior
- Functional profile, security, password, sign-out, and sign-out-all-devices routes
- Role-specific CEO, supervisor, and employee dashboard presentations
- Real MongoDB-backed metrics instead of fabricated revenue, project, or task numbers
- CEO company-wide account, role-distribution, active-session, and audit summaries
- Supervisor metrics restricted to authorized departments and their team activity
- Employee-only account, profile completion, session, security, and activity summaries
- Recharts visualization, loading skeletons, empty states, errors, and retry behavior
- Route-level code splitting so dashboard/chart code does not block the initial login bundle

### Phase 4: employees, departments, and teams

- Searchable, filtered, paginated employee directory with role-scoped results
- Secure employee onboarding with generated employee IDs and forced temporary-password changes
- Employment details, job titles, contact information, locations, skills, managers, and status
- Self-service profile fields, supervisor department controls, and CEO-wide management
- Immutable employee profile and team-allocation history
- Department creation, manager assignment, soft archival, and member/team counts
- Department-specific designations with levels and active/inactive management
- Team creation, supervisors, scoped member allocation, removal, editing, and archival
- Backend resource checks for CEO, authorized supervisors, and employee self/team access
- Audit events and refresh-session revocation for sensitive account changes
- Fully functional responsive Employees, Departments, Teams, and populated My Profile screens

### Phase 5: leads, clients, projects, and tasks

- Role-scoped lead pipeline with sources, values, follow-ups, proposal details, notes, and stages
- Transaction-safe lead conversion that creates the client and closes the lead atomically
- Client accounts, contacts, services, contracts, account managers, departments, and lifecycle state
- Project records with clients, managers, teams, members, budgets, schedules, progress, and milestones
- Task boards with assignees, reviewers, priorities, checklists, deadlines, comments, and time entries
- Enforced task workflow from todo through submission and management approval, rejection, or revision
- CEO-wide, supervisor-department, and employee-assignment access boundaries across all work records
- Immutable audit events for material creation, updates, conversion, and task workflow transitions
- Responsive, API-backed Leads, Clients, Projects, and Tasks screens with empty/error/loading states

### Phase 6: attendance, leave, and HR operations

- Server-authoritative employee check-in and check-out with duplicate/open-shift protection
- Timezone-aware work dates, configurable working days, hours, breaks, grace periods, and day lengths
- Daily attendance history, worked-minute calculation, monthly summaries, and status reporting
- CEO-wide and supervisor-department attendance reports with audited manual corrections
- Configurable paid/unpaid leave categories, allowances, notice periods, and duration policies
- Employee leave applications with overlap checks and schedule-aware working-day calculation
- Transaction-safe leave approval, rejection, cancellation, and balance reservation/restoration
- Yearly leave balances with entitlement, carry-forward, usage, and audited CEO adjustments
- Backend permission denials and department boundaries applied to attendance and leave resources
- Responsive Attendance, Leave, and HR Operations screens backed entirely by live APIs

### Phase 7: communication and notifications

- Durable direct, group, project, and team conversations with participant-level authorization
- Real-time message delivery, editing, soft deletion, read receipts, unread counts, and presence
- JWT-authenticated Socket.IO handshakes that reconnect safely after access-token rotation
- Company, department, team, and role announcements with priorities, expiry, pinning, and reads
- CEO company-wide publishing and supervisor publishing restricted to authorized departments/teams
- Persistent notification inbox with unread badges, mark-read controls, and delivery preferences
- Automatic notifications for messages, announcements, task assignment/workflow, project updates,
  leave applications, and leave decisions
- Optional opt-in Brevo email delivery while in-app notifications remain fully functional without it
- Responsive Messages, Announcements, and Notifications screens with live topbar alerts

### Phase 8: finance, documents, and reports

- Server-calculated invoices with line items, tax, discounts, issue workflow, balances, and PDFs
- Transaction-safe manual payment records and CEO-controlled payment voiding with audit history
- Employee expense submission, department approval/rejection, and CEO reimbursement workflow
- Confidential payroll drafts, approvals, payment status, employee-only access, and payslip PDFs
- Private Cloudinary document storage with signature checks, 10 MB limits, scoped metadata, and
  five-minute authorized download links
- Company, department, private, and CRM-record document visibility with soft archival and auditing
- Finance, sales, projects, and workforce reports with role-aware queries and 366-day range limits
- CSV exports protected against spreadsheet formulas and generated PDF report exports
- Responsive Finance, Document Vault, and Reports screens for CEO, supervisor, and employee roles

### Phase 9: security, automated testing, and deployment

- Strict production validation for HTTPS, secure cookies, trusted proxy hops, CORS, and secrets
- Request correlation IDs, sensitive-response cache prevention, hardened Helmet policies, and
  standardized safe parser/model errors
- Unsafe-origin, MongoDB operator-key, dotted-key, and prototype-pollution request rejection
- Configurable global/authentication rate limits, server timeouts, connection reuse, and shutdown
- API integration tests for security headers, malformed input, authentication boundaries, and errors
- Explicit tests for task workflow transitions and invoice payment/reversal financial invariants
- One-time, expiring, hashed password-reset links with Brevo delivery and full session revocation
- Enforced coverage thresholds for authentication, permissions, resource scopes, and request security
- GitHub CI quality gates, CodeQL analysis, Dependabot updates, audits, and container build checks
- Non-root, read-only API and CRM containers with health checks and a same-origin Nginx proxy
- Versioned GHCR release images plus deployment, rollback, backup, recovery, and incident guidance

No live credentials, production data, or demo accounts are committed.

## Repository structure

```text
metlifedm-crm-platform/
|-- apps/
|   `-- crm/                    # React CRM frontend
|       `-- src/features/auth/ # Login, session, and password-change flow
|-- server/
|   `-- src/
|       |-- controllers/       # HTTP request/response handlers
|       |-- middleware/        # Authentication, RBAC, validation, errors
|       |-- models/            # Users, refresh sessions, audit logs
|       |-- services/          # Identity, tokens, passwords, permissions
|       `-- validation/        # Zod request contracts
|-- deploy/                    # Production containers, Nginx, and environment template
|-- docs/                      # Testing and deployment runbooks
|-- .github/                   # CI, CodeQL, release, and dependency automation
|-- eslint.config.js
`-- package.json               # Workspace scripts and shared tooling
```

The public website and its admin panel are not represented because no existing applications were
present in this workspace. They can later be added as independent workspaces without coupling them
to the CRM.

## Prerequisites

- Node.js 20.19 or newer (an active LTS release is recommended)
- npm 10 or newer
- MongoDB Atlas cluster or a local MongoDB replica set (transactions are used for conversions and
  leave-balance workflows)
- Docker Engine with Compose v2 for containerized production deployment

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

3. Set `MONGODB_URI` in `server/.env`. For Atlas, create a least-privilege database user, allow
   only necessary development IPs, and URL-encode special characters in the password.

4. Replace both JWT example secrets and `INITIAL_CEO_SETUP_KEY` with three different random
   strings. To generate one in PowerShell:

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

The API fails fast when configuration is invalid or MongoDB cannot be reached. It never silently
falls back to another database.

After the first CEO signs in, open **HR operations** and create a company-default work schedule
and at least one leave category. Attendance check-in and leave requests intentionally remain
unavailable until those policies are configured.

To use the Document Vault, set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` in `server/.env`. The API can start without them, but document upload and
download deliberately return `503` until private storage is configured.

## Create the initial CEO

The bootstrap endpoint works only while the user collection is empty and requires the private
setup key. A unique database marker also prevents concurrent bootstrap requests creating multiple
initial CEOs.

```powershell
$headers = @{ 'x-setup-key' = '<the value of INITIAL_CEO_SETUP_KEY>' }
$body = @{
  firstName = 'Company'
  lastName = 'Administrator'
  email = 'ceo@metlifedm.com'
  password = '<a unique strong password>'
} | ConvertTo-Json

Invoke-RestMethod -Method Post `
  -Uri 'http://localhost:5000/api/v1/auth/bootstrap' `
  -Headers $headers `
  -ContentType 'application/json' `
  -Body $body `
  -SessionVariable crmSession
```

After bootstrap, retain the setup key only in the secret manager. The endpoint cannot create a
second CEO after company accounts exist.

## Identity API

| Method  | Endpoint                       | Access                                     |
| ------- | ------------------------------ | ------------------------------------------ |
| `POST`  | `/api/v1/auth/bootstrap`       | Empty system plus setup key                |
| `POST`  | `/api/v1/auth/login`           | Public and rate limited                    |
| `POST`  | `/api/v1/auth/forgot-password` | Generic, rate-limited reset request        |
| `POST`  | `/api/v1/auth/reset-password`  | Consume one-time token and revoke sessions |
| `POST`  | `/api/v1/auth/refresh`         | Refresh cookie; rotates on every use       |
| `POST`  | `/api/v1/auth/logout`          | Revokes current refresh session            |
| `POST`  | `/api/v1/auth/logout-all`      | Authenticated; invalidates all user tokens |
| `GET`   | `/api/v1/auth/me`              | Authenticated                              |
| `PATCH` | `/api/v1/auth/change-password` | Authenticated                              |
| `POST`  | `/api/v1/users`                | CEO or `users:create` permission           |
| `GET`   | `/api/v1/users/:userId`        | Self, authorized supervisor, or CEO        |
| `PATCH` | `/api/v1/users/:userId/role`   | CEO or `roles:manage` permission           |
| `GET`   | `/api/v1/dashboard`            | Authenticated and role-scoped              |

### Organization API

| Method         | Endpoint                                         | Purpose                        |
| -------------- | ------------------------------------------------ | ------------------------------ |
| `GET`, `POST`  | `/api/v1/employees`                              | List or onboard employees      |
| `GET`, `PATCH` | `/api/v1/employees/:employeeId`                  | View or update scoped profile  |
| `DELETE`       | `/api/v1/employees/:employeeId`                  | Soft-archive employee          |
| `GET`          | `/api/v1/employees/:employeeId/history`          | Immutable profile history      |
| `GET`, `POST`  | `/api/v1/departments`                            | List or create departments     |
| `GET`, `PATCH` | `/api/v1/departments/:departmentId`              | Department details/updates     |
| `DELETE`       | `/api/v1/departments/:departmentId`              | Safe department archival       |
| `GET`, `POST`  | `/api/v1/departments/:departmentId/designations` | Manage department designations |
| `GET`, `POST`  | `/api/v1/teams`                                  | List or create teams           |
| `GET`, `PATCH` | `/api/v1/teams/:teamId`                          | Team details/updates           |
| `POST`         | `/api/v1/teams/:teamId/members`                  | Allocate department employees  |
| `DELETE`       | `/api/v1/teams/:teamId/members/:employeeId`      | Remove a team allocation       |

### Sales and delivery API

| Method         | Endpoint                                     | Purpose                                  |
| -------------- | -------------------------------------------- | ---------------------------------------- |
| `GET`, `POST`  | `/api/v1/leads`                              | List or create scoped leads              |
| `GET`, `PATCH` | `/api/v1/leads/:leadId`                      | Read or update a scoped lead             |
| `POST`         | `/api/v1/leads/:leadId/notes`                | Add a lead note                          |
| `POST`         | `/api/v1/leads/:leadId/convert`              | Atomically convert a lead to a client    |
| `GET`, `POST`  | `/api/v1/clients`                            | List or create clients                   |
| `GET`, `PATCH` | `/api/v1/clients/:clientId`                  | Read or update a scoped client           |
| `GET`, `POST`  | `/api/v1/projects`                           | List or create projects                  |
| `GET`, `PATCH` | `/api/v1/projects/:projectId`                | Read or update a scoped project          |
| `POST`         | `/api/v1/projects/:projectId/milestones`     | Add a project milestone                  |
| `PATCH`        | `/api/v1/projects/:projectId/milestones/:id` | Update a project milestone               |
| `GET`, `POST`  | `/api/v1/tasks`                              | List or create project tasks             |
| `GET`, `PATCH` | `/api/v1/tasks/:taskId`                      | Read or update a scoped task             |
| `POST`         | `/api/v1/tasks/:taskId/transitions`          | Run a validated task workflow transition |
| `POST`         | `/api/v1/tasks/:taskId/comments`             | Add a task comment                       |
| `POST`         | `/api/v1/tasks/:taskId/time-entries`         | Log task work time                       |

### Attendance and HR API

| Method         | Endpoint                                    | Purpose                                  |
| -------------- | ------------------------------------------- | ---------------------------------------- |
| `GET`          | `/api/v1/attendance`                        | Scoped attendance history                |
| `GET`          | `/api/v1/attendance/summary`                | Monthly scoped attendance summary        |
| `GET`          | `/api/v1/attendance/today`                  | Current employee shift and schedule      |
| `POST`         | `/api/v1/attendance/check-in`               | Server-timed self check-in               |
| `POST`         | `/api/v1/attendance/check-out`              | Server-timed self check-out              |
| `PATCH`        | `/api/v1/attendance/:attendanceId`          | Audited management correction            |
| `GET`, `POST`  | `/api/v1/attendance/settings/schedules`     | Read or configure working schedules      |
| `PATCH`        | `/api/v1/attendance/settings/schedules/:id` | Update schedule state or policy          |
| `GET`, `POST`  | `/api/v1/leave`                             | Scoped requests or employee application  |
| `POST`         | `/api/v1/leave/:leaveId/review`             | Approve or reject a pending request      |
| `POST`         | `/api/v1/leave/:leaveId/cancel`             | Cancel and safely restore approved leave |
| `GET`, `POST`  | `/api/v1/leave/categories`                  | Read or configure leave categories       |
| `GET`, `PATCH` | `/api/v1/leave/balances`                    | Read or adjust yearly balances           |

### Communication and notification API

| Method            | Endpoint                                                 | Purpose                                |
| ----------------- | -------------------------------------------------------- | -------------------------------------- |
| `GET`             | `/api/v1/communication/people`                           | Active internal people directory       |
| `GET`, `POST`     | `/api/v1/communication/conversations`                    | List or create conversations           |
| `GET`, `POST`     | `/api/v1/communication/conversations/:id/messages`       | Read or send authorized messages       |
| `POST`            | `/api/v1/communication/conversations/:id/read`           | Mark conversation and messages read    |
| `PATCH`, `DELETE` | `/api/v1/communication/messages/:messageId`              | Edit or soft-delete own message        |
| `GET`, `POST`     | `/api/v1/communication/announcements`                    | Read or publish scoped notices         |
| `POST`, `DELETE`  | `/api/v1/communication/announcements/:id/read` or `/:id` | Acknowledge or archive a notice        |
| `GET`             | `/api/v1/notifications`                                  | Persistent personal notification inbox |
| `POST`            | `/api/v1/notifications/read-all`                         | Mark every personal alert read         |
| `PATCH`           | `/api/v1/notifications/:notificationId/read`             | Mark one personal alert read           |
| `GET`, `PATCH`    | `/api/v1/notifications/preferences/me`                   | Manage in-app/email preferences        |

### Finance, document, and report API

| Method          | Endpoint                                       | Purpose                                  |
| --------------- | ---------------------------------------------- | ---------------------------------------- |
| `GET`, `POST`   | `/api/v1/finance/invoices`                     | Scoped invoice list and draft creation   |
| `GET`, `PATCH`  | `/api/v1/finance/invoices/:invoiceId`          | Read or update a draft invoice           |
| `POST`          | `/api/v1/finance/invoices/:invoiceId/issue`    | Issue a finalized draft                  |
| `GET`           | `/api/v1/finance/invoices/:invoiceId/pdf`      | Generate an authorized invoice PDF       |
| `POST`          | `/api/v1/finance/invoices/:invoiceId/payments` | Record an external/manual payment        |
| `GET`           | `/api/v1/finance/payments`                     | List department-scoped payment records   |
| `POST`          | `/api/v1/finance/payments/:paymentId/void`     | CEO-only audited payment reversal        |
| `GET`, `POST`   | `/api/v1/finance/expenses`                     | List or submit employee expenses         |
| `POST`          | `/api/v1/finance/expenses/:expenseId/review`   | Approve, reject, or reimburse an expense |
| `GET`, `POST`   | `/api/v1/finance/payroll`                      | Self-scoped list or CEO draft creation   |
| `PATCH`, `GET`  | `/api/v1/finance/payroll/:id/status` or `/pdf` | Advance payroll or download a payslip    |
| `GET`, `POST`   | `/api/v1/documents` or `/documents/upload`     | List metadata or upload a private asset  |
| `GET`, `DELETE` | `/api/v1/documents/:id/download` or `/:id`     | Authorized link or scoped soft archival  |
| `GET`           | `/api/v1/reports/:type`                        | Generate a role-scoped live report       |
| `GET`           | `/api/v1/reports/:type/export.csv`             | Export a formula-safe CSV                |
| `GET`           | `/api/v1/reports/:type/export.pdf`             | Export a generated PDF report            |

## Security and environment rules

- Server secrets belong only in `server/.env`; every client-side `VITE_*` value is public.
- Access tokens are never placed in local/session storage. Refresh tokens are never returned in
  JSON or stored in plaintext in MongoDB.
- Cloudinary is required in production for the Document Vault. Brevo is required in production for
  password recovery; notification email remains opt-in while in-app delivery is always available.
- In production, use `MONGODB_AUTO_INDEX=false`, `COOKIE_SECURE=true`, the correct `COOKIE_DOMAIN`,
  an explicit `CORS_ORIGINS` allow-list, and the correct reverse-proxy `TRUST_PROXY` value.
- Password-reset tokens are single-use, stored only as hashes, expire automatically, and are never
  returned by the API or written to application logs.

## Commands

| Command                  | Purpose                               |
| ------------------------ | ------------------------------------- |
| `npm run dev`            | Run CRM and API together              |
| `npm run dev:crm`        | Run only the Vite frontend            |
| `npm run dev:server`     | Run only the API with Node watch mode |
| `npm run build`          | Create the production frontend bundle |
| `npm start`              | Run the production API process        |
| `npm test`               | Run backend identity/security tests   |
| `npm run test:coverage`  | Enforce critical-module coverage      |
| `npm run lint`           | Run ESLint across all workspaces      |
| `npm run format:check`   | Check Prettier formatting             |
| `npm run check`          | Lint, format-check, test, and build   |
| `npm run security:audit` | Fail on high-risk dependency issues   |

## Production deployment

The production topology, secret preparation, Docker Compose commands, TLS/reverse-proxy contract,
GHCR release flow, rollback, backups, monitoring, and recovery process are documented in
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md). The automated-test strategy and CI quality gates are in
[`docs/TESTING.md`](docs/TESTING.md), and private vulnerability reporting is in
[`SECURITY.md`](SECURITY.md).

## Implementation roadmap

1. **Foundation (complete):** monorepo, dependencies, MongoDB, environment, API baseline.
2. **Identity and authorization (complete):** login/logout, refresh rotation, session management,
   RBAC/resource permissions, security audit events, frontend auth flow, and tests.
3. **Application shell and dashboards (complete):** responsive navigation, themes, shared API
   layer, account routes, and real CEO/supervisor/employee dashboards.
4. **Organization and HR (complete):** employees, departments, designations, teams, reporting
   hierarchy, employment profiles, scoped management, and immutable history.
5. **Sales and delivery (complete):** leads, follow-ups, proposals, conversion, clients, projects,
   milestones, tasks, assignment, review workflows, comments, and time entries.
6. **Workforce and HR operations (complete):** attendance, schedules, leave categories, balances,
   department reports, and audited approval/correction workflows.
7. **Communication (complete):** messaging, announcements, presence, read receipts, persistent
   notifications, preferences, and optional Brevo email alerts.
8. **Finance, documents, and reports (complete):** invoices, external payment records, expenses,
   payroll, private Cloudinary files, live reports, and CSV/PDF exports.
9. **Security, automated testing, and deployment (complete):** request hardening, production
   validation, security integration tests, coverage gates, CI/CodeQL, container releases,
   monitoring contracts, backup/recovery, and deployment documentation.
10. **Future administration and analytics expansion:** settings, retention policies, forecasting,
    performance evaluations, accessibility audits, and advanced operational telemetry.

## Troubleshooting

- **PowerShell blocks `npm`:** run `npm.cmd` instead of changing machine-wide execution policy.
- **MongoDB selection timeout:** verify the Atlas IP list, URI, database user, DNS/network, and URL
  encoding of the password.
- **CORS rejection:** add the exact browser origin, including scheme and port, to `CORS_ORIGINS`.
- **Invalid environment configuration:** startup lists invalid variable names without printing their
  secret values.
- **Repeated login failures:** the account lock expires after `LOGIN_LOCK_MINUTES`; do not bypass it
  by editing production data.
