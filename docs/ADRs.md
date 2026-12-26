# Architecture Decision Records — Event Management Portal

ADR-001 to ADR-017 · Version 1.2 · 25 Dec 2026

**What is in this document.** Each Architecture Decision Record (ADR) captures one important technical decision: the **context** that forced it, the **decision** itself, the **alternatives** we considered and why we rejected them, and the **consequences** we accept. Records that shape the backend include diagrams; ADR-002 gives the full backend overview in four figures.

**Source documents.** `SPEC.md` (v0.6), `docs/database-design.md` (v0.6) and `docs/backend-architecture.md` (v0.6). If this file and those documents ever disagree, the documents win and this file should be corrected.

**Changes in v1.2.** The database is Azure SQL Database, not MySQL (ADR-002, ADR-010). MySQL was a mistake found before any code was written, so both records are corrected in place. Reasons and wording that relied on MySQL are updated in ADR-006, ADR-007 and ADR-012 to ADR-015. Open tabs react when the shared session changes (ADR-009). Migrations run at API startup, not in GitHub Actions (Figure 2). An expired token ends the session but isn't a logout (Figures 6 and 7). Mailpit also shows mail to test addresses (ADR-016), and failed emails are deleted after 30 days too (ADR-015). Node.js 24 replaces 22, and laptops use their installed SQL Server 2025 (ADR-002, ADR-010). Mailpit runs on one laptop only; the others don't send email (ADR-016).

**Changes in v1.1.** Expired requests hold no seat, and the seat-counter CHECK is relaxed to match (ADR-011, ADR-012). Only an invalid session logs the user out, not a failed login (ADR-003, ADR-004, ADR-009). Docker Compose fallback decided on Day 2 (ADR-010). Deadlock wording corrected, and data that can change is read only after the lock (ADR-013). No decision was reversed.

| Decided stack |  |
|---|---|
| Frontend | React + TypeScript (strict), Vite, React Router, TanStack Query, MUI, React Hook Form + Zod |
| Backend | Node.js 24, Express 5, TypeScript, Prisma 7, Azure SQL Database |
| Auth | JWT (HS256) Bearer tokens, bcryptjs |
| Email | Transactional outbox + Nodemailer: Brevo SMTP → Gmail SMTP fallback; Mailpit in dev |
| Hosting | Azure Static Web Apps (Free) · App Service F1 · Azure SQL Database (most likely DTU Basic) |
| Quality | Vitest, React Testing Library, MSW, Supertest; ESLint, Prettier, Husky, commitlint, GitHub Actions |

## Index

| ADR | Decision | Status | Figures |
|---|---|---|---|
| ADR-001 | Monorepo with npm workspaces and a shared package | Accepted | 1 |
| ADR-002 | Backend: real Express + Prisma + Azure SQL API | Accepted | 4 |
| ADR-003 | Authentication: JWT with email and password | Accepted | 1 |
| ADR-004 | TanStack Query for server state, React Context for the session | Accepted | 1 |
| ADR-005 | Event status is derived from dates; only cancellation is stored | Accepted | 1 |
| ADR-006 | One registration row per (event, user); re-registration reactivates it | Accepted | – |
| ADR-007 | UTC storage, local display, recipient time zone in emails | Accepted | – |
| ADR-008 | MUI + React Hook Form + Zod for UI and forms | Accepted | – |
| ADR-009 | Store the JWT in localStorage | Accepted (trade-off noted) | – |
| ADR-010 | Azure deployment topology | Accepted, pending subscription check | 1 |
| ADR-011 | Approval per event; pending holds a seat; rejection is final; EXPIRED is derived | Accepted | 1 |
| ADR-012 | Stored seat counters: approved_count and pending_count | Accepted | 1 |
| ADR-013 | Schedule conflicts: participants only, strict overlap, user-row lock | Accepted | 2 |
| ADR-014 | Event time changes are allowed even if they cause clashes | Accepted | – |
| ADR-015 | Transactional email outbox with an in-process worker | Accepted | 1 |
| ADR-016 | Email via Nodemailer SMTP: Brevo primary, Gmail fallback, Mailpit in dev | Accepted | 1 |
| ADR-017 | Event reminders via a GitHub Actions cron (stretch goal) | Proposed | 1 |

**List of diagrams.** Fig. 1 repository layout (ADR-001) · Fig. 2 system context · Fig. 3 backend layers · Fig. 4 backend modules · Fig. 5 request example (ADR-002) · Fig. 6 login & authenticated request (ADR-003) · Fig. 7 frontend data flow (ADR-004) · Fig. 8 status timeline (ADR-005) · Fig. 9 deployment (ADR-010) · Fig. 10 registration state machine (ADR-011) · Fig. 11 last-seat race (ADR-012) · Fig. 12 clash rule · Fig. 13 registration transaction (ADR-013) · Fig. 14 outbox flow (ADR-015) · Fig. 15 email transports (ADR-016) · Fig. 16 reminder job (ADR-017).

## ADR-001: Monorepo with npm workspaces and a shared package

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §10.1 |

### Context

The React frontend and the Express API must agree on validation rules, enums, DTO shapes and error codes. Five interns work in parallel for one week with one CI pipeline and one review flow.

### Decision

- One GitHub repository using **npm workspaces**: `apps/web`, `apps/api`, `packages/shared`.
- `packages/shared` is framework-free TypeScript (no React, Express, Prisma or Node-only APIs), so it runs in the browser and in Node.
- The same Zod schemas validate the frontend forms and the API requests.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Two repositories (web, api) | Contracts drift; two CIs; schemas duplicated by hand |
| Single app with a `/server` folder | No clean boundary or shared package; harder to review |
| Nx / Turborepo | Extra tooling to learn in a 1-week sprint; npm workspaces are enough |

### Consequences

| Positive | Negative / risks |
|---|---|
| • One PR can change the contract on both sides at once.<br>• Validation rules can't drift between frontend and backend. | • Deploying a workspace app to App Service needs bundling (`tsup` with `noExternal` for the shared package).<br>• Discipline needed: nothing framework-specific may enter `packages/shared`. |

### Diagrams

```mermaid
flowchart TB
  W["<b>apps/web</b><br/>React + Vite + TypeScript<br/>MUI · TanStack Query · RHF"]
  A["<b>apps/api</b><br/>Express 5 + TypeScript<br/>Prisma · Azure SQL · Nodemailer"]
  S["<b>packages/shared (framework-free TS)</b><br/>Zod schemas · enums · DTO types<br/>error codes · domain helpers · email templates"]
  R["<b>Repo root</b><br/>ESLint · Prettier · Husky + lint-staged · commitlint<br/>tsconfig.base · docker-compose.dev · .github/workflows"]
  W -->|imports| S
  A -->|imports| S
```

*Figure 1: Repository layout and dependencies*

## ADR-002: Backend: real Express + Prisma + Azure SQL API

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §6 · backend-architecture.md · database-design.md |

### Context

The original requirement asked for a *mock REST API with persistent storage*. The changed requirements added an approval flow, schedule-conflict rules and real email notifications. These need transactions, row locks and a reliable outbox, which a mock server can't provide. A json-server track was designed, compared and then dropped.

### Decision

- Build a real REST API in `apps/api`: **Node.js 24, Express 5, TypeScript (strict), Prisma 7, Azure SQL Database**.
- Layered design: routes → middleware → controllers → services → repositories → Azure SQL. Errors flow to one central handler.
- Business rules live in services and are backed by database constraints, transactions and row locks.
- **MSW** (Mock Service Worker) mocks the same contract for frontend development and component tests.

### How to read the backend at a glance

- **Figure 2** shows the deployed pieces: the SPA is static files; all logic runs in the API on App Service; data lives in Azure SQL; email leaves through Brevo or Gmail.
- **Figure 3** shows one request's path through the code. Controllers never touch the database, and repositories never decide business rules.
- **Figure 4** shows which module owns which endpoints, so each member works in their own files.
- **Figure 5** follows one real request end to end, including the error path.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| json-server with custom handlers | No constraints or transactions; only a fake mailbox; rules hand-written in sync handlers; lower ceiling for architecture and testing marks |
| MySQL 8 (used in earlier versions of these documents) | The project is deployed on Azure SQL Database, which is a different engine |
| NestJS | More boilerplate and concepts to learn in one week |
| Supabase / Firebase (BaaS) | Not chosen in the interview; hides the backend design we're assessed on |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Integrity enforced by the database (unique keys, FKs, CHECKs, locks).<br>• Real integration tests (Supertest + SQL Server), including concurrency tests.<br>• Real email delivery through the outbox. | • ≈ 13.5 person-days of backend work, spread across all five members.<br>• Every laptop needs SQL Server 2025 with TCP turned on (LocalDB doesn't work); Docker is the alternative. Mailpit runs on one laptop only.<br>• Prisma has no enum or JSON type for SQL Server, so `CHECK` constraints replace them.<br>• Risk: the database may not be approved or reachable on the org account. Fallback: Docker Compose demo. |

### Diagrams

```mermaid
flowchart LR
  B["<b>Browser</b><br/>Organizer / Participant"]
  subgraph AZ["Azure (organization account)"]
    SWA["<b>Azure Static Web Apps (Free)</b><br/>React SPA (static files)"]
    APP["<b>Azure App Service F1 (Linux, Node 24)</b><br/>Express API /api/v1<br/>+ DB migrations at startup<br/>+ in-process email outbox worker"]
    DB[("<b>Azure SQL Database</b><br/>most likely DTU Basic (encrypted)")]
  end
  GH["<b>GitHub</b><br/>repo · Actions CI/CD<br/>(cron: reminders, stretch goal)"]
  BR["<b>Brevo SMTP</b><br/>primary · port 587"]
  GM["<b>Gmail SMTP</b><br/>fallback · port 465"]
  IN["Recipients' inboxes"]
  B -->|"1. load the SPA"| SWA
  B -->|"2. REST calls with Bearer JWT (HTTPS)"| APP
  APP -->|"Prisma over TLS"| DB
  GH -->|"deploys web, api"| SWA
  GH --> APP
  APP -->|SMTP| BR
  APP -.->|"if Brevo fails"| GM
  BR --> IN
  GM --> IN
```

*Figure 2: System context and deployment: who talks to whom*

```mermaid
flowchart TB
  H["HTTP request from the React SPA (Authorization: Bearer JWT)"]
  P["app.ts pipeline: requestId · pino logger · helmet · cors · json(100kb) · rateLimit"]
  R["Routes: wiring only (path → middleware → controller)"]
  M["Middleware: authenticate (verify JWT, load user) → requireRole"]
  C["Controllers: parse input with the shared Zod schema, call ONE service"]
  S["Services: business rules · ownership · locks · transactions"]
  Q["Repositories: Prisma queries, where/orderBy builders, raw SQL"]
  D[("Azure SQL: constraints · FKs · CHECKs · row locks")]
  SH["<b>packages/shared</b><br/>Zod schemas (also used by frontend forms) · enums ·<br/>DTO types · error catalog · templates"]
  E["<b>errorHandler (last)</b><br/>AppError · ZodError · Prisma errors →<br/>one JSON error envelope + requestId"]
  O["<b>Outbox worker (background loop)</b><br/>reads email_outbox → renders template → SMTP<br/>(Brevo → Gmail fallback)"]
  H --> P --> R --> M --> C --> S
  S -->|"+ INSERT email_outbox (same tx)"| Q
  Q --> D
  SH -.->|schemas| C
  M -->|throw| E
  C -->|throw| E
  S -->|throw| E
  O -->|polls| D
```

*Figure 3: Backend layers. Each layer only calls the one below it. Errors go to one handler. Emails are queued in the same transaction and sent by a background worker.*

```mermaid
flowchart TB
  subgraph HTTP["HTTP modules (routes → controller → service → repository)"]
    AU["<b>auth</b><br/>/auth/*<br/>M1"]
    EV["<b>events</b><br/>/events/*<br/>M2 · M3"]
    RG["<b>registrations</b><br/>/events/:id/registrations<br/>M4 · M5"]
    AP["<b>approvals</b><br/>/registrations/:id/ approve · reject<br/>M4"]
    DA["<b>dashboard</b><br/>/dashboard<br/>M5"]
  end
  US["<b>users</b><br/>repository · mapper"]
  SC["<b>schedule</b><br/>conflict queries (Q-CONF-1)"]
  NO["<b>notifications</b><br/>outbox · worker · SMTP<br/>M3"]
  JO["<b>jobs</b><br/>reminders (stretch)"]
  LI["<b>Shared backend infrastructure (M1)</b><br/>lib/: prisma · withTransaction (+retry) · lockUser · clock<br/>errors/ · middleware/ (authenticate, requireRole, rateLimit)"]
  PS["<b>packages/shared (M1)</b><br/>schemas · enums · DTOs · errors · templates"]
  AU --> US
  EV --> SC
  RG --> SC
  AP --> SC
  EV -.-> NO
  RG -.-> NO
  AP -.-> NO
  JO -.-> NO
  HTTP ~~~ LI
  HTTP ~~~ PS
```

Solid: calls · dashed: enqueues emails. Every module uses `lib/`, `errors/` and `packages/shared`.

*Figure 4: Backend modules, their main owners (M1–M5) and dependencies*

```mermaid
sequenceDiagram
  participant B as Browser
  participant E as Express pipeline
  participant C as Controller
  participant S as Service
  participant D as Azure SQL
  B->>E: POST /events/:id/registrations
  Note over E: requestId · log · cors · json
  Note over E: authenticate (JWT) · requireRole
  E->>C: req.user, body
  Note over C: registrationCreateSchema.parse()
  C->>S: register(user, eventId, input)
  S->>D: BEGIN · lock user · reserve seat
  S->>D: conflict check · INSERT · outbox
  D-->>S: COMMIT
  S-->>C: RegistrationDto
  C-->>B: 201 { data }
  opt on any error
    S-->>E: throw AppError (e.g. EVENT_FULL)
    E-->>B: 409 { error: { code, message, requestId } }
  end
```

*Figure 5: Example: what happens on POST /events/:id/registrations*

## ADR-003: Authentication: JWT with email and password

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §9 · backend-architecture.md §4 |

### Context

The requirement says simulated login is enough. The team chose real authentication to protect organizer-only screens and APIs properly and to demonstrate stronger engineering.

### Decision

- Email + password accounts; passwords hashed with **bcryptjs** (cost 10); 8–72 chars with a letter and a digit.
- Login and signup return an **HS256 JWT** (`sub` = user id, `role`, expires in 8 h) plus `expiresAt`.
- Every protected request sends `Authorization: Bearer <token>`. The server verifies signature, algorithm and expiry, then **loads the user from the database** (role comes from the DB).
- Unknown email and wrong password return the same `401 INVALID_CREDENTIALS`. Login and signup are rate-limited to 10 requests/min/IP.
- No refresh tokens: the user logs in again after 8 h.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Simulated login (`X-User-Id` header) | Anyone can impersonate anyone; removed from the design |
| Server sessions + cookies | Needs a session store and cross-site cookies (SPA and API on different domains) |
| OAuth (Google / GitHub) | External app registration; doesn't fit seeded demo accounts |
| Refresh tokens | Extra complexity; out of scope for one week |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Real protection for organizer-only APIs, including direct API calls.<br>• Stateless: no session storage; deleted users are rejected immediately (DB lookup). | • Tokens can't be revoked before expiry (logout is client-side).<br>• Token is stored in localStorage (see ADR-009). |

### Diagrams

```mermaid
sequenceDiagram
  participant B as Browser (SPA)
  participant A as API /auth + authenticate
  participant D as Azure SQL users
  rect rgba(128, 128, 200, 0.12)
    Note over B,D: login
    B->>A: POST /auth/login { email, password, timeZone }
    A->>D: find user by lower-cased email
    D-->>A: user + password_hash
    Note over A: bcrypt.compare (dummy hash if no user)
    alt credentials valid
      Note over A: sign HS256 JWT { sub, role } exp 8h
      A-->>B: 200 { token, expiresAt, user }
      Note over B: save token in localStorage
    else unknown email or wrong password
      A-->>B: 401 INVALID_CREDENTIALS → message on the login page, no logout
    end
  end
  rect rgba(128, 200, 128, 0.12)
    Note over B,D: every later request
    B->>A: GET /events Authorization: Bearer #lt;token#gt;
    Note over A: verify signature + expiry (HS256 only)
    A->>D: load user by sub (role from DB)
    D-->>A: user
    A-->>B: 200 data (or 401 UNAUTHENTICATED → session ends)
  end
```

*Figure 6: Login, then an authenticated request*

## ADR-004: TanStack Query for server state, React Context for the session

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §10.3 |

### Context

Almost all state in the app is server data (events, registrations, dashboard numbers). The only truly global client state is the logged-in session. Dashboards must reflect changes without a page reload.

### Decision

- All API reads go through **TanStack Query** hooks in each feature (`useEvents`, `useEvent`, …) with structured query keys.
- Mutations **invalidate** the affected keys (`['events']`, `['event', id]`, `['dashboard']`, …), so screens refetch.
- **React Context** holds only the auth session (user + token) and feeds the route guards and the HTTP client.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Redux Toolkit + RTK Query | More boilerplate for little gain; one global store isn't needed |
| Zustand + TanStack Query | Zustand adds nothing when the session is the only client state |
| Context only, manual fetch | Re-implementing loading/error/caching/retries in every hook |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Loading, error, caching and retry come built-in, which helps the loading/error/empty-state ACs.<br>• Invalidation keeps dashboards and seat counts fresh after every change. | • The team must be consistent about query keys and invalidation (helper file `queryKeys.ts`). |

### Diagrams

```mermaid
flowchart LR
  P["<b>Page component</b><br/>EventListPage, ManageRegistrations…"]
  H["<b>Feature hooks</b><br/>useEvents() · useRegister()"]
  Q["<b>TanStack Query</b><br/>cache by query key<br/>['events', filters]"]
  X["<b>httpClient (axios)</b><br/>+ Bearer token → ApiError<br/>401 UNAUTHENTICATED → session ends"]
  E["<b>Express API</b><br/>/api/v1"]
  A["<b>AuthContext (React Context)</b><br/>user + token from localStorage<br/>used by RequireAuth / RequireRole guards and httpClient"]
  M["Mutation succeeds (e.g. approve) → invalidate ['events'], ['event', id],<br/>['registrations', id], ['dashboard'] → affected queries refetch,<br/>so every screen shows fresh numbers"]
  P --> H --> Q
  Q -->|fetch| X
  X -->|HTTPS| E
  A --> X
  M -.->|invalidate| Q
```

*Figure 7: Frontend data flow*

## ADR-005: Event status is derived from dates; only cancellation is stored

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.1 · database-design.md §3.5 |

### Context

Upcoming, ongoing and completed depend only on the clock. A stored status column goes stale unless a job updates it, and free Azure tiers have no reliable scheduler.

### Decision

- Store only `cancelled_at`. Compute the status from `start_at`, `end_at`, `cancelled_at` and `now`.
- Status filters translate into date conditions in SQL. `now` is passed in from the application, never read from the database clock, so tests can freeze time.
- The event form shows status as a read-only badge. The only status action is **Cancel**.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Organizer sets the status manually | Can contradict the dates ("upcoming" event from last week) |
| Stored status + scheduled job | Needs reliable scheduling on free tiers; can still lag |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Never stale; one shared function `deriveEventStatus` used by API and UI.<br>• Deterministic tests with a frozen clock. | • FR-03 "capture status" is interpreted as a derived badge (documented deviation).<br>• Filters need the status-to-condition mapping (one helper). |

### Diagrams

If `cancelled_at` is set → **CANCELLED**, regardless of the dates (overrides everything). Otherwise, along the time axis:

| | before `start_at` | `start_at` to `end_at` | after `end_at` |
|---|---|---|---|
| **Status** | **UPCOMING** | **ONGOING** | **COMPLETED** |
| **Condition** | `cancelled_at IS NULL AND start_at > now` | `cancelled_at IS NULL AND start_at <= now AND end_at >= now` | `cancelled_at IS NULL AND end_at < now` |

*Figure 8: How event status follows the clock*

## ADR-006: One registration row per (event, user); re-registration reactivates it

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.4 · database-design.md §3.6 W1 |

### Context

Duplicates must be impossible, re-registering after a cancellation must work, and a rejection must stay remembered so the user can't re-apply.

### Decision

- Unique key `(event_id, user_id)` on `registrations`. Status changes happen in place.
- Re-registering a **CANCELLED** row reactivates it (`WHERE status = 'CANCELLED'` guards concurrent attempts), with a fresh snapshot of the participant's details.
- A **REJECTED** row blocks re-applying (`409 REGISTRATION_REJECTED`).

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| New row per attempt + partial unique index | Azure SQL supports it (filtered index), but the "rejected users can't re-apply" rule would need a second check across old rows; one row keeps both rules in one place |
| Application-only duplicate check | Race condition on double submit |

### Consequences

| Positive | Negative / risks |
|---|---|
| • The database itself guarantees no duplicates; rejection history is kept. | • The previous cancellation details are overwritten on reactivation, and `registered_at` resets (accepted; no history table). |

## ADR-007: UTC storage, local display, recipient time zone in emails

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.1, §3.9 |

### Context

Events have start and end **times**. Users may be in different zones. Emails have no browser to localize times.

### Decision

- Store `DATETIME2` in **UTC**; the API exchanges ISO-8601 UTC strings.
- The browser formats times in its local zone (dayjs).
- `users.time_zone` (IANA, e.g. `Asia/Kolkata`) is captured at signup/login and used to format email times.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Store everything as IST | Breaks for any user outside India; ambiguous |
| Store local time + offset | Comparisons and overlap checks become error-prone |

### Consequences

| Positive | Negative / risks |
|---|---|
| • All comparisons (status, conflicts) are simple UTC comparisons. | • Dashboard "registrations per day" buckets days in UTC (known limitation). |

## ADR-008: MUI + React Hook Form + Zod for UI and forms

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §11 |

### Context

The app needs accessible, responsive forms, tables, dialogs, date-time pickers and charts, built quickly by interns, with a multi-step form that validates each step.

### Decision

- **MUI** components, `@mui/x-date-pickers` (dayjs) and `@mui/x-charts`.
- **React Hook Form** with the Zod resolver; the wizard calls `trigger(stepFields)` before each Next.
- Schemas come from `packages/shared`.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Tailwind + shadcn/ui | More assembly work; less out-of-the-box table/date tooling |
| Ant Design | Heavier design language; less flexible theming |
| Formik + Yup | Slower re-rendering; Yup can't be shared as naturally as Zod types |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Accessible defaults (labels, focus traps); responsive grid; theming makes dark mode cheap. | • Larger bundle; MUI styling API has a learning curve. |

## ADR-009: Store the JWT in localStorage

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted (trade-off noted)** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §9 · ADR-003 |

### Context

The SPA (Static Web Apps domain) and the API (App Service domain) are different sites. The session must survive a page refresh (FR-06).

### Decision

- Keep `{ token, expiresAt, userId }` in `localStorage` and send it as a Bearer header. Clear it on logout or when a request that sent the token gets `401 UNAUTHENTICATED`. A failed login (`401 INVALID_CREDENTIALS`) doesn't count.
- All tabs share this token. Each tab listens for changes and reloads when another tab logs out or logs in as a different user, so a tab never shows one user while sending another user's token.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| httpOnly cookie | Safer against XSS, but needs `SameSite=None; Secure` cross-site cookies, CSRF protection, and runs into browsers' third-party-cookie restrictions |
| Memory only | Lost on refresh, which breaks the session-persistence AC |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Simple and works across domains; no CSRF exposure. | • Readable by injected scripts (XSS). Mitigations: React escaping, no `dangerouslySetInnerHTML`, `helmet` headers, 8 h expiry. |

## ADR-010: Azure deployment topology

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted, pending subscription check** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §15 |

### Context

The project is deployed on the organization's Azure account. Free tiers are used wherever they are enough. The database is Azure SQL Database; its tier isn't confirmed yet, most likely DTU Basic at about $5/month.

### Decision

- **Static Web Apps (Free)** serves the SPA, with a navigation fallback for client routes.
- **App Service F1 (Linux, Node 24)** runs the API and the outbox worker, on a single instance.
- **Azure SQL Database**, most likely DTU Basic. Encrypted connections, a firewall rule for App Service and a small connection pool.
- Email via **Brevo** / **Gmail** SMTP (outside Azure). **GitHub Actions** builds, tests and deploys.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Azure SQL free tier | Works too, and is the choice if Basic isn't approved. It pauses when idle and has a monthly compute allowance, so the email worker must poll less often |
| Azure Container Apps | More DevOps work |
| Azure Communication Services email | Paid |
| Docker Compose only | No public URL. Kept as the fallback demo: built if the Day 2 hosting check fails, otherwise a stretch goal. |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Very low cost; standard, documented services. | • F1: cold starts, 60 CPU-min/day, the worker sleeps when the app is idle.<br>• The Azure SQL tier and access must be confirmed on Day 1. |

### Diagrams

See the diagram in Figure 2 ([ADR-002](#adr-002-backend-real-express--prisma--azure-sql-api)).

*Figure 9: Deployment topology (same as Figure 2)*

## ADR-011: Approval per event; pending holds a seat; rejection is final; EXPIRED is derived

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.2, §3.5 · FR-07 |

### Context

Organizers must be able to approve or reject requests (changed requirement). We had to decide scope, seat handling, re-application and what happens to undecided requests.

### Decision

- A per-event **Requires approval** switch (default off). New registrations start as PENDING (switch on) or APPROVED (switch off).
- **Pending requests hold a seat**, so approving never fails for lack of capacity.
- Rejection needs a reason (3–300 chars) and is final for that event.
- A pending request becomes **EXPIRED** (calculated at read time) once the event starts. It can no longer be decided, holds no seat and is not counted as pending.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Approval for all events | Forces approval on simple events |
| Pending doesn't hold a seat | Approvals start failing with EVENT_FULL; confusing |
| Allow re-apply after rejection | Organizer receives the same request repeatedly |
| Background job to expire requests | Needs a scheduler; derivation is simpler |

### Consequences

| Positive | Negative / risks |
|---|---|
| • No overbooking surprises; clear and testable state machine. | • Undecided requests block seats until decided or the event starts. |

### Diagrams

```mermaid
stateDiagram-v2
  state "PENDING (holds a seat)" as PENDING
  state "APPROVED (holds a seat)" as APPROVED
  state "REJECTED (final for this event, no re-apply)" as REJECTED
  state "CANCELLED (seat freed)" as CANCELLED
  state "EXPIRED (derived, display only)" as EXPIRED
  [*] --> PENDING: register (approval on)
  [*] --> APPROVED: register (approval off)
  PENDING --> APPROVED: organizer approves
  PENDING --> REJECTED: organizer rejects (reason)
  PENDING --> CANCELLED: withdraw / event cancelled
  PENDING --> EXPIRED: event starts while pending
  APPROVED --> CANCELLED: cancel / event cancelled
  CANCELLED --> PENDING: re-register (approval on)
  CANCELLED --> APPROVED: re-register (approval off)
```

*Figure 10: Registration state machine*

## ADR-012: Stored seat counters: approved_count and pending_count

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | database-design.md §3.5, §3.6 |

### Context

Seat checks must be safe when many people register at once. Filters ("has seats") and dashboard totals must be cheap. Expired pending requests must not block deleting a past event.

### Decision

- Two counters on `events`, changed only inside the same transaction as the registration row.
- A seat is reserved by one conditional `UPDATE … WHERE approved_count + pending_count < capacity`, which also locks the event row.
- `pending_count` also contains expired requests. Reads and capacity edits therefore count it only while `start_at > now`.
- Backed by `CHECK (approved_count <= capacity)`, non-negative counters and the `db:check` reconciliation script. The CHECK can't cover pending seats because their expiry depends on the current time; the conditional UPDATEs for registering and editing enforce that part.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| `COUNT(*)` on every read | Needs a locking read (`UPDLOCK`) + count; awkward filters |
| One combined counter | Can't tell expired pending from approved; blocks delete |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Atomic, race-free seat reservation in a single statement. | • Deliberate denormalization: drift is possible in theory. Mitigated by the single write path, CHECK, script and tests.<br>• The database alone no longer blocks overbooking by pending requests; the conditional UPDATEs do. |

### Diagrams

```mermaid
sequenceDiagram
  participant A as Request A
  participant D as Azure SQL events row (1 seat left)
  participant B as Request B
  A->>D: UPDATE … SET count+1 WHERE count #lt; capacity
  Note over D: row locked by A
  B->>D: same UPDATE (waits for the lock)
  D-->>A: 1 row affected → seat reserved
  A->>D: INSERT registration · outbox · COMMIT
  Note over D: lock released, event is now full
  D-->>B: 0 rows affected
  Note over B: ROLLBACK → 409 EVENT_FULL
```

*Figure 11: Two people racing for the last seat*

## ADR-013: Schedule conflicts: participants only, strict overlap, user-row lock

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.7 · FR-08 · database-design.md Q-CONF-1 |

### Context

A participant can't hold two events at the same time (changed requirement). The same user could register for two overlapping events at once from two browser tabs.

### Decision

- Applies to **participants only**. It counts APPROVED and non-expired PENDING registrations on non-cancelled events.
- Overlap is strict: `a.start < b.end AND b.start < a.end`. Back-to-back events are allowed.
- Every registration transaction first **locks the participant's user row**, then the event row. The order is always user → event, so concurrent registrations can't deadlock each other. Other rare deadlocks are retried once.
- Approve, reject and cancel take the same user lock **first** and read the registration status and event times only after it, so they never act on outdated data.
- Clashes return `409 EVENT_TIME_CONFLICT` with the clashing events in `details`. Approval re-checks as a safeguard.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| No user lock | Two tabs can both pass the check (race) |
| Frontend-only check | Bypassable; not a rule |
| Database trigger | Hard to test and explain; vendor-specific |
| Also block organizers | Organizers often run parallel sessions |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Race-free and explainable; one query reused for registration, approval and the details-page warning. | • One extra row lock per registration (negligible at our scale). |

### Diagrams

Clash if and only if `a.start < b.end AND b.start < a.end` (strict, so touching ends don't clash).

```text
                      09:00   10:00   11:00   12:00   13:00   14:00   15:00
A: already approved             [── 10:00–12:00 ──]                            existing seat-holding registration
B: new request                          [── 11:00–13:00 ──]                    overlaps A (11:00–12:00) → EVENT_TIME_CONFLICT
C: new request                                  [── 12:00–14:00 ──]            back-to-back with A → allowed
```

*Figure 12: What counts as a clash*

```mermaid
flowchart TB
  A["BEGIN transaction<br/>lock participant's user row (SELECT … WITH (UPDLOCK, ROWLOCK))"]
  Q1{"existing PENDING / APPROVED<br/>or REJECTED registration?"}
  B["reserve seat: conditional UPDATE events<br/>(locks the event row: user → event order)"]
  Q2{"0 rows updated?<br/>(full / closed / missing)"}
  Q3{"overlapping seat-holding<br/>registration (Q-CONF-1)?"}
  C["INSERT registration, or reactivate a cancelled row<br/>status = PENDING or APPROVED (event setting)"]
  D["INSERT email_outbox rows · COMMIT → 201"]
  E1["409 DUPLICATE_REGISTRATION /<br/>REGISTRATION_REJECTED · rollback"]
  E2["409 EVENT_FULL / EVENT_NOT_OPEN /<br/>NOT_FOUND · rollback"]
  E3["409 EVENT_TIME_CONFLICT<br/>+ clashing events · rollback"]
  A --> Q1
  Q1 -->|yes| E1
  Q1 -->|no| B --> Q2
  Q2 -->|yes| E2
  Q2 -->|no| Q3
  Q3 -->|yes| E3
  Q3 -->|no| C --> D
```

*Figure 13: The registration transaction (locks, seat, conflict, outbox)*

## ADR-014: Event time changes are allowed even if they cause clashes

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.8 · FR-03 |

### Context

Moving an event may create clashes for participants already registered for it.

### Decision

- Allow the edit. Before saving, the UI calls `POST /events/:id/conflict-preview` and asks the organizer to confirm ("3 participants have another event at this time").
- All seat holders get an `EVENT_UPDATED` email; affected ones get a clash warning in it.
- Approving a pending request re-checks conflicts.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Block the edit | Participants could effectively lock the organizer's schedule |
| Auto-cancel clashing registrations | Surprising and destructive for participants |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Organizers stay in control; participants are informed. | • Participants may temporarily hold clashing approved registrations after an edit. |

## ADR-015: Transactional email outbox with an in-process worker

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §3.9 · backend-architecture.md §3 |

### Context

Emails must go out after approvals, cancellations and so on. SMTP can be slow or fail. An email must never be sent for an action that rolled back, or lost for one that committed.

### Decision

- Services insert `email_outbox` rows **inside the same transaction** as the business change.
- A background worker (every 10 s, plus a nudge after commit) claims rows with a conditional UPDATE, renders the template and sends.
- Retries back off at 1 min, 5 min, 15 min and 1 h, then FAILED. Stuck SENDING rows recover after 10 min. `SENT`, `SKIPPED` and `FAILED` rows are deleted after 30 days.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Send inside the request | Slow/failed SMTP breaks the user's action; email for rolled-back actions |
| Message queue (Azure Service Bus) | Extra service, not free |
| Azure Functions worker | Extra infrastructure |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Reliable at-least-once delivery; user actions stay fast. | • On F1 the worker only runs while the app is awake; a rare duplicate email is possible. |

### Diagrams

```mermaid
flowchart LR
  subgraph TX["Service transaction (one COMMIT)"]
    A["change business rows<br/>(e.g. approve registration)"] --> B["INSERT email_outbox<br/>status = PENDING, payload JSON"]
  end
  O[("<b>email_outbox</b><br/>(Azure SQL table)<br/>PENDING rows")]
  W["<b>Outbox worker</b><br/>every 10 s + nudge after commit<br/>claims rows: PENDING → SENDING<br/>(conditional UPDATE)"]
  P["delivery policy → render template<br/>(recipient's time zone)<br/>→ transport.send()"]
  B -->|commit| O -->|poll| W --> P
  P --> S["<b>SENT</b><br/>(+ provider)"]
  P --> R["<b>retry later</b><br/>1m · 5m · 15m · 1h"]
  P --> F["<b>FAILED</b><br/>after 5 attempts"]
  P --> K["<b>SKIPPED</b><br/>reserved domain, no override"]
```

If the action rolls back, no email row exists. If it commits, the email is never lost (at-least-once).

*Figure 14: Outbox flow from transaction to delivery*

## ADR-016: Email via Nodemailer SMTP: Brevo primary, Gmail fallback, Mailpit in dev

|  |  |  |  |
|---|---|---|---|
| **Status** | **Accepted** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §11, §15 |

### Context

Only free email services are allowed. The team has no own domain.

### Decision

- **Nodemailer** behind an `EmailTransport` interface.
- Azure: **Brevo SMTP** (free, ~300/day, verified sender) with automatic **Gmail SMTP** fallback (app password).
- Dev: sending is off on work laptops, where Mailpit can't be installed. **Mailpit** catches all mail on one separate laptop, where M1 checks it. Tests and CI: an in-memory transport.
- `EMAIL_OVERRIDE_TO` redirects all mail to the team inbox for demos. Reserved test domains are skipped when no override is set, except where Mailpit catches all mail (`EMAIL_SKIP_RESERVED_DOMAINS=false`).

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| Azure Communication Services | Paid |
| SendGrid | No usable free plan |
| Resend | Needs our own domain |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Free; switching provider is configuration only (`SMTP_URL`). | • Without a domain, mail may land in spam; daily caps exist (outbox retries cover them). |

### Diagrams

```mermaid
flowchart TB
  D["<b>Delivery policy (all environments, before sending)</b><br/>EMAIL_OVERRIDE_TO set → send to the team inbox, subject '[to: original@…]'<br/>reserved domains (.test, .example, .invalid) and no override → SKIPPED (not sent);<br/>switched off where Mailpit catches all mail"]
  subgraph T["Unit & API tests"]
    M["<b>memoryTransport</b><br/>stores messages in an array;<br/>can simulate failures"]
  end
  subgraph L["Local dev & CI"]
    P["<b>Mailpit (Docker, one laptop)</b><br/>SMTP localhost:1025<br/>web inbox localhost:8025"]
  end
  subgraph Z["Azure (demo / prod)"]
    F["<b>failoverTransport</b><br/>Brevo first, Gmail on error<br/>records provider used"]
    B["<b>Brevo SMTP</b><br/>587 · ~300/day"]
    G["<b>Gmail SMTP</b><br/>465 · ~500/day"]
    F -->|1st| B
    F -.->|"on error"| G
  end
  D --> M
  D --> P
  D --> F
```

*Figure 15: Email transport per environment*

## ADR-017: Event reminders via a GitHub Actions cron (stretch goal)

|  |  |  |  |
|---|---|---|---|
| **Status** | **Proposed** | **Date** | 24 Dec 2026 |
| **Deciders** | Project team (5 members) | **Related** | SPEC §1.4, §13.4 |

### Context

A 24-hour reminder email needs a scheduler. App Service F1 sleeps when idle, so an in-process timer is unreliable.

### Decision

- An hourly GitHub Actions workflow calls `POST /internal/jobs/send-reminders` with a secret `X-Job-Token`.
- The job queues reminders for approved registrations starting in 23–25 h. A unique `dedupe_key` prevents duplicates.

### Alternatives considered

| Option | Why it was not chosen |
|---|---|
| In-process setInterval | Doesn't run while the app sleeps |
| Azure Functions timer | Needs extra resources (storage account) |
| Logic Apps | Not free |

### Consequences

| Positive | Negative / risks |
|---|---|
| • Free; simple; idempotent. | • GitHub cron timing is best-effort (may be minutes late); only built after the DoD is met. |

### Diagrams

```mermaid
sequenceDiagram
  participant G as GitHub Actions cron (hourly)
  participant A as API /internal/jobs
  participant D as Azure SQL
  G->>A: POST send-reminders X-Job-Token
  Note over A: constant-time token check
  A->>D: approved registrations starting in 23–25 h
  A->>D: INSERT outbox (dedupe_key = REMINDER:#lt;id#gt;)
  Note over D: unique dedupe_key: no duplicate reminders
  A-->>G: 200 { queued: n }
```

*Figure 16: Reminder job*
