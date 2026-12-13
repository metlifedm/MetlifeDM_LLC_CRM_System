# MetlifeDM CRM

Enterprise CRM and business management platform for MetlifeDM LLC. This npm-workspaces monorepo
contains the completed platform foundation, identity system, CRM workspace, organization/HR core,
sales/delivery operations, workforce HR operations, communication, finance, and release hardening
through Phase 9.

## Documentation map

- [Completed phases](#completed-phases)
- [CRM workspace user guide](#crm-workspace-user-guide)
  - [Workspace layout](#workspace-layout)
  - [Roles and data scope](#roles-and-data-scope)
  - [Sidebar menu reference](#sidebar-menu-reference)
  - [First-time company setup workflow](#first-time-company-setup-workflow)
  - [Sales-to-delivery workflow](#sales-to-delivery-workflow)
  - [Task lifecycle](#task-lifecycle)
  - [Attendance and leave workflow](#attendance-and-leave-workflow)
  - [Communication and notification workflow](#communication-and-notification-workflow)
  - [Finance, documents, and reporting workflow](#finance-documents-and-reporting-workflow)
  - [Production request and authorization path](#production-request-and-authorization-path)
- [Repository structure](#repository-structure)
- [Setup](#setup)
- [Create the initial CEO](#create-the-initial-ceo)
- [Identity and business APIs](#identity-api)
- [Security and environment rules](#security-and-environment-rules)
- [Commands](#commands)
- [Production deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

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
- Project contribution ledgers where employees and supervisors record completed work, date, duration, category, details, blockers, and next steps; management receives project-wide totals while employees see their own entries
- Permanent project workspaces at `/projects/:projectId` with Overview, Contribution logs, Tasks, and Project details tabs; contribution alerts link directly to the Logs tab
- Task boards with assignees, reviewers, priorities, checklists, deadlines, comments, and time entries
- CEO task assignments automatically retain the selected employees and add the relevant project supervisor for shared execution and oversight
- Enforced task workflow from todo through submission and management approval, rejection, or revision
- CEO-wide, supervisor-department, and employee-assignment access boundaries across all work records
- CEO create/edit/archive controls across leads, clients, projects, and tasks, with dependency-safe soft deletion
- Immutable audit events for material creation, updates, archival, conversion, and task workflow transitions
- Responsive, API-backed Leads, Clients, Projects, and Tasks screens with complete management forms

### Phase 6: attendance, leave, and HR operations

- Server-authoritative employee check-in and check-out with duplicate/open-shift protection
- Multiple active company/department shift schedules with employee selection at check-in
- Timezone-aware work dates, configurable working days, hours, measured multi-session interval allowances, grace periods, and day lengths
- Live employee interval controls with second-by-second working/interval timers; only actual interval time is deducted, open intervals close safely at checkout, and legacy records are recalculated without the former automatic one-hour deduction
- Daily attendance history, regular/overtime calculation, monthly summaries, and status reporting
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
- Persistent notification inbox with global and per-sidebar-module unread badges, section-aware
  mark-read controls, and delivery preferences
- Automatic notifications for messages, announcements, lead/client assignments, task
  assignment/workflow, project updates, leave applications, finance events, and leave decisions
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

## CRM workspace user guide

The CRM is one role-aware workspace. The same route can show different records and actions because
the API applies company, department, assignment, and self-service scopes after authentication. A
hidden button is only a usability feature; the server repeats every permission and resource check.

### Workspace layout

```mermaid
flowchart TB
  Login["Secure sign in"] --> Shell["CRM application shell"]
  Shell --> Sidebar["Sidebar navigation"]
  Shell --> Topbar["Top bar"]
  Shell --> Content["Active workspace page"]

  Sidebar --> Business["Sales and delivery"]
  Sidebar --> Workforce["Attendance and HR"]
  Sidebar --> Communication["Communication"]
  Sidebar --> Finance["Finance and records"]
  Sidebar --> Organization["Organization"]
  Sidebar --> Account["Profile and security"]

  Topbar --> Search["Page search or slash shortcut"]
  Topbar --> Bell["Global notification inbox"]
  Topbar --> Theme["Light or dark theme"]
  Topbar --> UserMenu["Profile, security, and sign out"]

  Content --> ScopedData["Role and assignment scoped live data"]
```

| Workspace control | What it does                                                                                     | How to use it                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| MetlifeDM logo    | Returns to the dashboard.                                                                        | Select the logo from any page.                                                                       |
| Sidebar           | Opens each business module. It remains fixed on desktop and becomes a drawer on smaller screens. | Use the collapse control on desktop or the menu button on mobile. The selected page is highlighted.  |
| Sidebar badge     | Shows unread notifications belonging to that module.                                             | Open the indicated page to mark that module's notifications read. Other module counts are preserved. |
| Page search       | Searches only the pages available to the signed-in role.                                         | Focus the search box or press `/`, type a page name, and select the result. Press `Esc` to close it. |
| Bell menu         | Shows the total unread count and the ten most recent notifications.                              | Open an alert to mark it read and follow its destination, or choose **Read all**.                    |
| Theme button      | Switches between light and dark themes.                                                          | The selection is saved in the browser.                                                               |
| Profile menu      | Opens **My profile**, **Security settings**, and **Sign out**.                                   | Select the avatar/name in the top-right corner.                                                      |

### Roles and data scope

| Role       | Default scope                                     | Typical responsibilities                                                                                                                                                                                   |
| ---------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CEO        | Entire company                                    | Configure the organization and HR policies, onboard employees, manage all work, approve sensitive finance actions, view company reports, and manage security-sensitive records.                            |
| Supervisor | Primary and explicitly authorized departments     | Manage department employees and teams, sales/delivery records, task reviews, attendance corrections, leave reviews, department announcements, invoices, expenses, documents, and reports.                  |
| Employee   | Self, allocated teams, and directly assigned work | Maintain allowed profile fields, work assigned leads/clients/projects/tasks, check attendance, request leave, communicate, submit expenses, view payroll, use scoped documents, and view personal reports. |

Explicit per-user permission denials override role permissions. Suspended, disabled, archived, or
out-of-scope accounts and records remain unavailable even if a user knows the API URL.

### Sidebar menu reference

| Sidebar item      | Available to                       | What the page contains                                                                                                                                                                                                       | Main workflow                                                                                                                                                                                                                                   |
| ----------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard**     | CEO, supervisor, employee          | A live role-specific summary. CEO sees company people, role distribution, sessions, and security activity; supervisors see authorized departments and team members; employees see personal account and profile health.       | Review the current operational scope after sign-in and use it as the starting page.                                                                                                                                                             |
| **Leads**         | All roles                          | A stage-based sales pipeline: `new`, `contacted`, `qualified`, `proposal`, `negotiation`, `won`, and `lost`, with ownership, value, follow-up, proposal, contact, and notes.                                                 | CEO/supervisor creates and assigns a lead. The assignee updates it. Management converts a qualified lead into a client; the CEO can edit or archive any lead.                                                                                   |
| **Clients**       | All roles                          | Client accounts, contacts, services, contracts, department ownership, account manager, value, and lifecycle status.                                                                                                          | Management creates a client directly or converts a lead. The CEO can edit every field and archive a client after its active projects are archived.                                                                                              |
| **Projects**      | All roles                          | Delivery projects connected to clients, managers, departments, teams, members, schedules, budgets, progress, milestones, and a dated contribution ledger.                                                                    | Management creates and staffs a project. Employees and supervisors log their own work in **Contribution logs**; supervisors/CEO review every project entry while employees see only their entries. The CEO can edit or archive projects.        |
| **Tasks**         | All roles                          | A Kanban-style board for project work with assignees, reviewer, priority, deadline, checklist, comments, and time entries.                                                                                                   | Management creates and edits tasks. Assignees follow the submission workflow, reviewers decide the outcome, and the CEO can archive any task.                                                                                                   |
| **Attendance**    | All roles                          | Today's selectable shift, live working timer, measured multi-session interval controls, monthly regular/overtime metrics, and attendance history. Authorized managers also receive interval details and correction controls. | Employee selects a schedule and checks in. Start/end interval records actual elapsed time up to the configured allowance; only that measured time is deducted. Checkout calculates regular/overtime minutes. Management reviews scoped records. |
| **Leave**         | All roles                          | Leave balance context, application form, request history, status filters, cancellation, and management review controls.                                                                                                      | Employee submits a request. The system checks overlap, policy, schedule, and balance. Supervisor/CEO approves or rejects it; cancellation restores reserved balance safely.                                                                     |
| **HR operations** | CEO and supervisor                 | Multiple company/department work schedules and leave categories. Supervisors can review policy; the CEO can create/activate schedules, configure leave types, and adjust balances.                                           | CEO establishes one or more selectable shifts and the leave policy before attendance and leave features are used.                                                                                                                               |
| **Messages**      | All roles                          | Authorized direct, group, project, and team conversations with realtime delivery, presence, editing, soft deletion, and read receipts.                                                                                       | Create or select a conversation, send messages, and read incoming messages. Project/team participation is checked by the server.                                                                                                                |
| **Announcements** | All roles                          | Company, department, team, or role notices with priority, pinning, expiry, and acknowledgement state.                                                                                                                        | CEO publishes company-wide notices; supervisors publish only to authorized audiences; employees read and acknowledge notices.                                                                                                                   |
| **Notifications** | All roles                          | Persistent personal alerts plus in-app and optional email delivery preferences.                                                                                                                                              | Open a notification to follow its record, mark individual/all alerts read, and select delivery preferences per channel.                                                                                                                         |
| **Finance**       | All roles, with role-specific tabs | Invoices and payment recording for management; expenses for every role; CEO payroll management; employee payroll and payslip access.                                                                                         | Create and issue invoices, record payments, submit/review/reimburse expenses, or progress payroll from draft to approved to paid.                                                                                                               |
| **Documents**     | All roles                          | A private document vault with search, metadata, visibility level, entity links, authorized downloads, and archival.                                                                                                          | Upload a validated file, select its visibility and related CRM record, then download through a short-lived authorized link.                                                                                                                     |
| **Reports**       | All roles                          | Date-filtered finance, sales, project, and workforce reports with charts, detailed rows, CSV, and PDF exports. Employees receive only permitted personal/assigned report types.                                              | Select a report and date range, review the live result, then export if needed.                                                                                                                                                                  |
| **Employees**     | All roles                          | Employee directory and employment profiles. Results are company-wide for CEO, department-scoped for supervisors, and self-scoped for employees.                                                                              | CEO onboards or archives accounts; supervisors update allowed department profiles; employees update permitted self-service fields.                                                                                                              |
| **Departments**   | All roles                          | Assigned department information, managers, counts, and designations.                                                                                                                                                         | CEO creates, edits, archives, and manages designations. Other roles read departments in their scope.                                                                                                                                            |
| **Teams**         | All roles                          | Team purpose, department, supervisor, members, status, and allocation history.                                                                                                                                               | CEO manages all teams; supervisors manage authorized teams; employees view teams to which they are allocated.                                                                                                                                   |
| **My profile**    | All roles                          | Aligned identity card, work contact information, organization assignment, manager, employment details, skills, and last sign-in.                                                                                             | Review personal data and follow **Security settings** when password/session changes are needed. Organization assignments require an authorized manager.                                                                                         |
| **Security**      | All roles                          | Password controls and the current active-session count.                                                                                                                                                                      | Change the password to revoke other sessions, or use **Sign out all devices** to invalidate every active refresh session.                                                                                                                       |

### First-time company setup workflow

```mermaid
flowchart TD
  A["Configure server and CRM environment"] --> B["Start API and CRM"]
  B --> C["Bootstrap the first CEO with the private setup key"]
  C --> D["Sign in as CEO"]
  D --> E["Create departments and designations"]
  E --> F["Create teams and assign supervisors"]
  F --> G["Create one or more active work schedules"]
  G --> H["Create leave categories and allowances"]
  H --> I["Onboard employees with temporary passwords"]
  I --> J["Employees sign in and change temporary passwords"]
  J --> K["Allocate managers, teams, projects, and work"]
  K --> L["Begin daily CRM operations"]
```

Attendance requires an active applicable schedule, and leave requests require an active leave
category. Employee onboarding intentionally forces a password change before the rest of the CRM is
available.

### Sales-to-delivery workflow

```mermaid
flowchart LR
  A["Create lead"] --> B["Assign owner and department"]
  B --> C["Contact and qualify"]
  C --> D["Prepare proposal"]
  D --> E["Negotiate"]
  E -->|Lost| F["Close as lost"]
  E -->|Won| G["Convert lead in one transaction"]
  G --> H["Client account created"]
  H --> I["Create delivery project"]
  I --> J["Assign manager, team, and members"]
  J --> K["Add milestones and tasks"]
  K --> L["Employees and supervisors log contributions"]
  L --> M["Supervisors and CEO review project logs"]
  M --> O["Track tasks, time, and review"]
  O --> P["Management approves completion"]
  P --> N["Invoice and report"]
```

Lead conversion is atomic: the client is created and the lead is closed together. Assignment and
update events create destination-aware notifications for the affected lead, client, project, or
task sidebar item.

### Task lifecycle

```mermaid
stateDiagram-v2
  [*] --> Todo: Task created
  Todo --> InProgress: Assignee starts work
  InProgress --> Submitted: Submit or resubmit
  Submitted --> Approved: Reviewer approves
  Submitted --> Rejected: Reviewer rejects
  Submitted --> Revision: Reviewer requests changes
  Rejected --> InProgress: Assignee reworks
  Revision --> InProgress: Assignee revises
  Approved --> [*]
```

Only defined transitions are accepted. Task assignees can update assigned work, while task review
actions require the reviewer/management scope. Comments and time entries stay attached to the
task's audit trail.

### Attendance and leave workflow

```mermaid
flowchart TD
  subgraph Attendance
    A1["CEO creates active shift schedules"] --> A2["Employee selects an available schedule"]
    A2 --> A3["Employee checks in"]
    A3 --> A4["Server stores schedule and authoritative time"]
    A4 --> A5["Employee starts and ends measured intervals as needed"]
    A5 --> A6["Actual interval seconds accumulate up to the schedule allowance"]
    A6 --> A9["Employee checks out"]
    A9 --> A10["Measured intervals deducted; regular and overtime minutes calculated"]
    A10 --> A7["Supervisor or CEO reviews scoped report"]
    A7 -->|Correction needed| A8["Audited attendance correction"]
  end

  subgraph Leave
    L1["Employee selects leave type and dates"] --> L2["Policy, overlap, working days, and balance validated"]
    L2 --> L3["Pending request reserves balance"]
    L3 -->|Approve| L4["Approved leave"]
    L3 -->|Reject| L5["Balance restored"]
    L4 -->|Cancel when allowed| L6["Cancelled and balance restored"]
  end
```

### Communication and notification workflow

```mermaid
sequenceDiagram
  participant Actor as Acting user
  participant API as CRM API
  participant DB as MongoDB
  participant Socket as Realtime channel
  participant Recipient as Recipient workspace

  Actor->>API: Create or update business record
  API->>DB: Save record and audit event
  API->>DB: Save recipient notification with destination section
  API->>Socket: Emit notification:new
  Socket-->>Recipient: Update bell and matching sidebar badge
  Recipient->>API: Visit destination page
  API->>DB: Mark only that section read
  API->>Socket: Emit notification:section-read
  Socket-->>Recipient: Clear that page badge across tabs
```

The global bell shows total unread alerts. Sidebar badges show per-module counts. Visiting
**Projects**, for example, clears only project alerts; task, finance, message, and other counts stay
unchanged. Marking all notifications read clears every module. Read state is stored in MongoDB, so
it survives refreshes and synchronizes across authenticated browser tabs.

### Finance, documents, and reporting workflow

```mermaid
flowchart TD
  subgraph Billing
    B1["Create invoice draft"] --> B2["Server calculates totals"]
    B2 --> B3["Issue invoice"]
    B3 --> B4["Record external payment"]
    B4 --> B5["Update trusted balance"]
    B5 --> B6["Download invoice PDF"]
  end

  subgraph Expenses
    E1["Employee submits expense"] --> E2["Supervisor or CEO reviews"]
    E2 -->|Reject| E3["Rejected"]
    E2 -->|Approve| E4["Approved"]
    E4 --> E5["CEO marks reimbursed"]
  end

  subgraph Payroll
    P1["CEO creates payroll draft"] --> P2["CEO approves"]
    P2 --> P3["CEO marks paid"]
    P3 --> P4["Employee downloads payslip"]
  end

  B5 --> R["Role-scoped reports"]
  E5 --> R
  P3 --> R
  R --> CSV["Formula-safe CSV"]
  R --> PDF["Generated PDF"]
  R --> Vault["Link private supporting documents"]
```

Invoice totals, balances, payroll totals, and report scopes are calculated or enforced by the
server. Document downloads use short-lived authorization rather than public storage URLs.

### Production request and authorization path

```mermaid
flowchart LR
  Browser["Authenticated browser"] --> Gateway["Nginx same-origin gateway"]
  Gateway --> Security["Origin, headers, limits, and unsafe-input checks"]
  Security --> JWT["JWT authentication and session version"]
  JWT --> Permission["Role plus explicit grants and denials"]
  Permission --> Scope["Company, department, assignment, or self scope"]
  Scope --> Validation["Zod request validation"]
  Validation --> Service["Business invariant and transaction"]
  Service --> Mongo["MongoDB persistence"]
  Service --> Audit["Immutable audit event"]
  Service --> Response["Safe standardized response"]
```

## Repository structure

```text
metlifedm-crm-platform/
|-- apps/crm/                         # React 19 and Vite frontend workspace
|   |-- src/app/                      # Routes, Redux store, and navigation metadata
|   |-- src/components/               # Shared modal, page, state, and badge components
|   |-- src/layouts/                  # Responsive authenticated CRM shell
|   |-- src/services/                 # API client, token refresh, and Socket.IO client
|   `-- src/features/
|       |-- auth/                     # Login, recovery, session, and password flows
|       |-- dashboard/                # Role-specific live workspace summaries
|       |-- organization/             # Employees, departments, and teams
|       |-- work/                     # Leads, clients, projects, and tasks
|       |-- hr/                       # Attendance, leave, and HR policy operations
|       |-- communication/            # Messages, announcements, and notifications
|       |-- finance/                  # Finance, documents, and reports
|       |-- profile/                  # Signed-in employee profile
|       `-- security/                 # Password and active-session controls
|-- server/                            # Express and Socket.IO API workspace
|   |-- src/config/                   # Environment, database, and logger configuration
|   |-- src/constants/                # Roles, permissions, statuses, and domain constants
|   |-- src/controllers/              # HTTP request and response adapters
|   |-- src/middleware/               # Security, authentication, RBAC, and validation
|   |-- src/models/                   # Mongoose business and security persistence models
|   |-- src/routes/                   # Versioned REST route definitions
|   |-- src/services/                 # Business rules, transactions, scopes, and notifications
|   |-- src/validation/               # Zod request contracts
|   `-- test/                         # Unit, security, environment, and invariant tests
|-- deploy/                            # Non-root containers, Nginx, and environment template
|-- docs/                              # Deployment and testing runbooks
|-- .github/                           # CI, CodeQL, Dependabot, and image releases
|-- compose.yaml                       # Hardened production service topology
|-- SECURITY.md                        # Private vulnerability reporting policy
`-- package.json                       # Root workspace scripts and shared tooling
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

After the first CEO signs in, open **HR operations** and create at least one active company or
department work schedule and at least one leave category. Attendance check-in and leave requests
intentionally remain unavailable until those policies are configured.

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

| Method                   | Endpoint                                     | Purpose                                  |
| ------------------------ | -------------------------------------------- | ---------------------------------------- |
| `GET`, `POST`            | `/api/v1/leads`                              | List or create scoped leads              |
| `GET`, `PATCH`, `DELETE` | `/api/v1/leads/:leadId`                      | Read, update, or archive a lead          |
| `POST`                   | `/api/v1/leads/:leadId/notes`                | Add a lead note                          |
| `POST`                   | `/api/v1/leads/:leadId/convert`              | Atomically convert a lead to a client    |
| `GET`, `POST`            | `/api/v1/clients`                            | List or create clients                   |
| `GET`, `PATCH`, `DELETE` | `/api/v1/clients/:clientId`                  | Read, update, or archive a client        |
| `GET`, `POST`            | `/api/v1/projects`                           | List or create projects                  |
| `GET`, `PATCH`, `DELETE` | `/api/v1/projects/:projectId`                | Read, update, or archive a project       |
| `POST`                   | `/api/v1/projects/:projectId/milestones`     | Add a project milestone                  |
| `PATCH`                  | `/api/v1/projects/:projectId/milestones/:id` | Update a project milestone               |
| `GET`, `POST`            | `/api/v1/projects/:projectId/contributions`  | Review or add scoped contribution logs   |
| `GET`, `POST`            | `/api/v1/tasks`                              | List or create project tasks             |
| `GET`, `PATCH`, `DELETE` | `/api/v1/tasks/:taskId`                      | Read, update, or archive a task          |
| `POST`                   | `/api/v1/tasks/:taskId/transition`           | Run a validated task workflow transition |
| `POST`                   | `/api/v1/tasks/:taskId/comments`             | Add a task comment                       |
| `POST`                   | `/api/v1/tasks/:taskId/time`                 | Log task work time                       |

### Attendance and HR API

| Method         | Endpoint                                    | Purpose                                  |
| -------------- | ------------------------------------------- | ---------------------------------------- |
| `GET`          | `/api/v1/attendance`                        | Scoped attendance history                |
| `GET`          | `/api/v1/attendance/summary`                | Monthly scoped attendance summary        |
| `GET`          | `/api/v1/attendance/today`                  | Current employee shift and schedule      |
| `POST`         | `/api/v1/attendance/check-in`               | Server-timed self check-in               |
| `POST`         | `/api/v1/attendance/check-out`              | Server-timed self check-out              |
| `POST`         | `/api/v1/attendance/interval/start`         | Start a measured employee interval       |
| `POST`         | `/api/v1/attendance/interval/end`           | End and accumulate an employee interval  |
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
| `PATCH`           | `/api/v1/notifications/sections/:section/read`           | Mark one sidebar section read          |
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
- In production, use `MONGODB_AUTO_INDEX=false`, `COOKIE_SECURE=true`, an explicit `CORS_ORIGINS`
  allow-list, and the correct reverse-proxy `TRUST_PROXY` value. Keep `COOKIE_DOMAIN` empty when the
  API uses an `onrender.com` hostname; production refresh cookies are Secure, HttpOnly,
  `SameSite=None`, and partitioned so CRM/API cross-site deployments can restore sessions safely.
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

For the Render CRM Static Site, add this rule under **Redirects/Rewrites** so direct project links
and browser refreshes reach React Router: Source `/*`, Destination `/index.html`, Action `Rewrite`.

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
- **Logged out after browser refresh:** redeploy the API with this version, keep `COOKIE_SECURE=true`
  and `COOKIE_DOMAIN` empty on the Render API, and set `VITE_API_BASE_URL` to the complete HTTPS API
  base URL. Clear the old cookie once, sign in again, and confirm `/auth/refresh` returns `200`.
- **Render API exposes error stacks or uses the `1000` development rate limit:** set
  `NODE_ENV=production`. The server also forces production validation whenever Render's runtime
  variables are detected, preventing insecure development refresh cookies from being deployed.
- **Invalid environment configuration:** startup lists invalid variable names without printing their
  secret values.
- **Repeated login failures:** the account lock expires after `LOGIN_LOCK_MINUTES`; do not bypass it
  by editing production data.
