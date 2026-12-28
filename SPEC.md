# Event Management Portal — Specification (SPEC.md)

|  |  |
|---|---|
| **Status** | Draft v0.6 — for team review |
| **Deadline** | 4 Jan 2027 (1-week sprint) |
| **Team** | 5 members |
| **Source** | `requirements.txt` + changed requirements captured in interviews |
| **Detailed designs** | `docs/database-design.md` · `docs/backend-architecture.md` |

**Changes in v0.2:** added **FR-07 Registration Approval**, **FR-08 Schedule Conflict Management** and **FR-09 Email Notifications** (changed requirements). Registration statuses changed from `ACTIVE | CANCELLED` to `PENDING | APPROVED | REJECTED | CANCELLED` (+ derived `EXPIRED`). The seat counter is split into approved and pending counts. Email goes through Brevo SMTP with a Gmail SMTP fallback (free tiers only).

**Changes in v0.3:** the backend is **decided**: a real Express + Prisma + MySQL API (ADR-002 accepted). The json-server mock track is removed from all docs. MSW stays as the frontend's dev and test mock.

**Changes in v0.4:** authentication is **decided**: JWT with email + password (ADR-003 accepted). Simulated login, the `X-User-Id` header, the demo-user picker and the `AUTH_MODE` switch are removed.

**Changes in v0.6:** the database is **Azure SQL Database**, not MySQL (§6, §10.4, §11, §15). Business rules are unchanged. Behaviour that did change: search now tells accents apart ("Jose" doesn't find "José"); signup takes an optional designation, and the registration form starts with the profile's phone, organization and designation; cancelled events show their cancellation reason (FR-02, FR-04, FR-06, §8.3). New risk and open question about the Azure SQL tier (§17). Registration drafts belong to one user, and open tabs react when another tab logs out or changes user, so one participant never sees or submits another's details (FR-04, FR-06, T-AUTH-8). New test for cancelling an event (T-EVT-9); Day 1 plan, folder layout and final checklist completed (§10.1, §16.2, §18). Mailpit shows mail to `@demo.test` users (§3.9), migrations run only at API startup (§13.4), and each member writes the MSW handlers for their own endpoints (§16.1). `/health` is outside `/api/v1` (§8), and demo data is loaded on Azure on Day 6 (§15, §16.2). Node.js 24 replaces 22, and development uses the SQL Server 2025 installed on each laptop (§6, §11, §15). The team works from `docs/tasks.md`, with shared rules for AI tools, secrets and packages (§10.1, §13). M1 writes the starting code, and each screen waits for its approved design (§16). Emails are checked in Mailpit on one laptop (FR-09, §10.4), and the secret scan runs in CI only (§13.3). Features merge into `dev`, and `main` holds the deployed version (§13.1). Rules for clean code and SOLID added (§13.6).

**Changes in v0.5:** consistency fixes after a review against `requirements.txt`.

- **Expired requests** hold no seat and never count as pending, everywhere: seats, capacity edits, dashboard, lists and CSV (§3.3, FR-01, FR-05, §8.3).
- New **Total registrations** dashboard card (FR-01, Q6).
- **Completed events** with registrations are kept as history; "Cancel it instead" is only offered while an event can be cancelled (§3.8, FR-03).
- A **failed login** no longer triggers the "session expired" logout (FR-06, §10.3).
- Approve, reject and cancel read changing data only **after** taking the lock, so a parallel approve and withdraw can't corrupt the seat counts (database design §3.6, T-APR-6).
- Full-stack Docker Compose is built if the Day 2 hosting check fails (§1.4, §6). Day 4 exit criterion, test list and deliverables corrected (§12, §16.2, §18).

> **How to read this document.** Sections 1–5 define *what* we build (product behavior). Sections 6–10 define *how* (architecture, data, API, auth). All architecture decisions are made (§14). Anything still open is listed in §17 Open Questions.


## Table of Contents

1. Goals & Scope
2. Roles & Permissions
3. Domain Rules (single source of truth)
4. Functional Requirements (refined)
5. Screens & Routes
6. Backend Architecture (decided)
7. Data Model (overview)
8. API Contract
9. Authentication (JWT)
10. Frontend Architecture
11. Technology Choices & Justification
12. Testing Strategy
13. Engineering Practices
14. Architecture Decision Records
15. Deployment (Azure)
16. Team Breakdown & Timeline
17. Open Questions & Risks
18. Definition of Done & Deliverables Checklist

## 1. Goals & Scope

### 1.1 Goal

A responsive web portal where **Organizers** create and manage events, approve registration requests and manage registrations, and **Participants** discover events, register through a multi-step form without schedule clashes, and get email updates about their registrations.

### 1.2 In scope (mandatory)

| ID | Requirement | Source |
|---|---|---|
| FR-01 | Event Dashboard | requirements.txt |
| FR-02 | Event Listing & Discovery | requirements.txt |
| FR-03 | Event Management | requirements.txt |
| FR-04 | Participant Registration (multi-step) | requirements.txt |
| FR-05 | Registration Management | requirements.txt |
| FR-06 | Role-Based Access | requirements.txt |
| **FR-07** | **Registration Approval**: organizer approves or rejects requests | changed requirement |
| **FR-08** | **Schedule Conflict Management**: a participant can't hold overlapping events | changed requirement |
| **FR-09** | **Email Notifications** | changed requirement |

### 1.3 In scope (team additions)

| ID | Addition | Why |
|---|---|---|
| X-01 | **My Registrations** page for participants | Participants need to see their registrations and requests |
| X-02 | **Participant self-cancel / withdraw** | Natural counterpart of organizer cancel; reuses the seat logic |
| X-03 | **Re-register after cancel** (not after reject) | A cancellation must not permanently block a user |
| X-04 | **Participant dashboard** (separate view) | Makes "role-specific functionality" visible |
| X-05 | Event **time** (not just date) for start/end | Status and conflicts are derived from date-time |
| X-06 | Emergency contact + consent checkbox in registration | Realistic event data; consent shown on the review step |

### 1.4 Stretch goals (only after DoD is met)

Dark/light theme · Calendar view · Optimistic updates · Playwright E2E · Docker Compose for the full stack (required instead if the Day 2 hosting check fails, §6) · Route-level lazy loading · **24 h event reminder email** · **Bulk approve** · **"Hide events that clash with my schedule" filter**.

### 1.5 Out of scope

Payments/ticketing · SMS/push notifications · in-app notification center · email preferences/unsubscribe · paid email services · venue/room clash detection · waitlists · multiple organizers per event · password reset · refresh tokens · i18n.

## 2. Roles & Permissions

| Capability | Guest | Participant | Organizer |
|---|---|---|---|
| Sign up / log in | ✅ | — | — |
| Browse event list & details | ❌ (redirect to login) | ✅ all events | ✅ all events (read-only for others') |
| Register / request to join an event | ❌ | ✅ | ❌ |
| View own registrations; withdraw a pending request; cancel an approved registration | ❌ | ✅ | ❌ |
| Participant dashboard | ❌ | ✅ | ❌ |
| Organizer dashboard | ❌ | ❌ | ✅ (own events only) |
| Create event | ❌ | ❌ | ✅ |
| Edit / cancel / delete event | ❌ | ❌ | ✅ **own events only** |
| View / search / export registrations of an event | ❌ | ❌ | ✅ **own events only** |
| **Approve / reject** pending requests; cancel approved registrations | ❌ | ❌ | ✅ **own events only** |
| Receive emails | — | ✅ about own registrations | ✅ new requests on own events |

**Enforcement rule:** Every permission is enforced in **two places**: the UI (hide/guard) **and** the API (reject with 403). The UI alone is not security.

## 3. Domain Rules (single source of truth)

These rules are referenced by FRs, the API, and tests. Implement them **once** in the backend service layer (and mirror input validation in the shared Zod schemas).

### 3.1 Event status (derived, not manually set)

Only *cancellation* is stored. The other statuses are computed from `startAt`, `endAt` and the current server time (`now`).

```text
if (cancelledAt != null)            → CANCELLED
else if (now <  startAt)            → UPCOMING
else if (now <= endAt)              → ONGOING
else                                → COMPLETED
```

- All date-times are stored in **UTC** and displayed in the **browser's local time zone** (emails use the recipient's saved time zone, §3.9).
- The form shows status as a **read-only badge**. The only status transition a user performs is **Cancel** (ADR-005).

### 3.2 Registration status model

Stored statuses: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`. Derived display status: **`EXPIRED`** = stored `PENDING` and the event has started (`now ≥ startAt`). It's calculated at read time, so no background job is needed.

```mermaid
stateDiagram-v2
  [*] --> PENDING: register (event requires approval)
  [*] --> APPROVED: register (no approval needed)
  PENDING --> APPROVED: organizer approves
  PENDING --> REJECTED: organizer rejects (reason)
  PENDING --> CANCELLED: participant withdraws / event cancelled
  APPROVED --> CANCELLED: participant or organizer cancels / event cancelled
  CANCELLED --> PENDING: re-register (approval event)
  CANCELLED --> APPROVED: re-register (no approval)
  REJECTED --> [*]: final for this event
  note left of PENDING: displayed as EXPIRED once the event starts
```

**"Holds a seat"** = `APPROVED`, or `PENDING` and not expired. Every rule that used to say "active registration" now means **holds a seat**.

### 3.3 Capacity

- `capacity` is a positive integer, `1 ≤ capacity ≤ 100000`.
- The event stores two counters, `approvedCount` and `pendingCount`, changed only inside the registration transactions (database design §3.5).
- `availableSeats = capacity − approvedCount − unexpiredPending` (computed), where `unexpiredPending` is `pendingCount` before the event starts and 0 afterwards. **Pending requests hold a seat until they expire.**
- An event is **full** when `availableSeats = 0`.
- On edit, `capacity` can't be set below `approvedCount + unexpiredPending` → `CAPACITY_BELOW_ACTIVE_REGISTRATIONS`.
- Once the event starts, pending requests are expired: they hold no seat, aren't counted as pending anywhere, and don't limit capacity edits. The stored `pendingCount` still includes them, so every reader must apply this rule.

### 3.4 Registration eligibility

A participant may register only if **all** hold:

1. User role is `PARTICIPANT`.
2. Event status is `UPCOMING` (registration closes at `startAt`).
3. The user has no seat-holding registration for this event → else `DUPLICATE_REGISTRATION`.
4. The user was not **rejected** for this event → else `REGISTRATION_REJECTED`.
5. Event is not full → else `EVENT_FULL`.
6. No **schedule conflict** (§3.7) → else `EVENT_TIME_CONFLICT`.

The initial status is `PENDING` if `event.requiresApproval`, otherwise `APPROVED`.

**Duplicate prevention design:** one registration row per `(eventId, userId)`, enforced by a **unique DB constraint**. Re-registering after a cancellation **reactivates the same row** with fresh details.

**Concurrency:** registration runs in **one DB transaction** that first locks the **user** row (conflict rule) and then reserves the seat with a conditional `UPDATE` that locks the **event** row (capacity rule). Lock order is always *user → event*, so concurrent registrations can't deadlock each other. Rare deadlocks with other writes are retried once (database design §3.6).

### 3.5 Approval rules (FR-07)

- Events have a **"Requires approval"** switch (`requiresApproval`, default **off**). It can be changed while the event is editable. The change affects **new** registrations only: existing pending requests stay pending until the organizer decides.
- Only the event's organizer can approve or reject, and only while the event is `UPCOMING`. After the event starts, pending requests are `EXPIRED` and can't be decided (`EVENT_NOT_OPEN`).
- Approve: `PENDING → APPROVED`. No capacity check is needed (the seat is already held). The conflict check runs again as a safeguard (an event time edit may have created a clash, §3.8). On a clash the organizer gets `EVENT_TIME_CONFLICT` and should reject instead.
- Reject: `PENDING → REJECTED`, **reason required** (3–300 chars), frees the seat. Rejection is final for that event (no re-apply).
- Deciding anything other than `PENDING` → `REGISTRATION_NOT_PENDING`.

### 3.6 Registration cancellation

| Actor | May cancel | Effect |
|---|---|---|
| Participant (registrant) | own `PENDING` (withdraw) or `APPROVED` | `CANCELLED`, reason `BY_PARTICIPANT`, seat freed |
| Organizer (event owner) | `APPROVED` (pending ones are **rejected**, not cancelled) | `CANCELLED`, reason `BY_ORGANIZER`, seat freed, email sent |
| System (event cancelled) | all seat-holding | `CANCELLED`, reason `EVENT_CANCELLED`, emails sent |

Not allowed for `REJECTED`, `CANCELLED`, `EXPIRED`, or when the event is `COMPLETED` → `REGISTRATION_NOT_CANCELLABLE`.

### 3.7 Schedule conflicts (FR-08)

- Applies to **participants only** (organizers may run parallel events).
- Two events overlap when `a.startAt < b.endAt AND b.startAt < a.endAt`. **Back-to-back** events (one ends 10:00, the next starts 10:00) **don't** conflict.
- Counted registrations: **seat-holding** (`APPROVED`, or `PENDING` not expired) on **non-cancelled** events.
- Checked on: register, re-register, and approve (safeguard).
- Error `409 EVENT_TIME_CONFLICT` with `details.conflicts: [{ eventId, name, startAt, endAt }]`.
- The event details page warns the participant **before** they start the wizard.

### 3.8 Event edit / cancel / delete

| Action | Allowed when | Otherwise |
|---|---|---|
| Edit | status `UPCOMING` or `ONGOING` (for ONGOING, `startAt` is locked) | `EVENT_NOT_EDITABLE` |
| Change time | Allowed **even if it creates clashes** for registered participants. The UI shows the number affected (preview endpoint) and asks for confirmation. All seat-holding participants get an "event updated" email, and those affected get a clash warning in it. | — |
| Cancel | status `UPCOMING` or `ONGOING`. Irreversible. Confirmation required. All seat-holding registrations become `CANCELLED` (`EVENT_CANCELLED`) and get an email. | `EVENT_NOT_CANCELLABLE` |
| Delete | **no approved registrations, and no pending requests that haven't expired**. Confirmation required. Deletes its other registrations too. | `EVENT_HAS_ACTIVE_REGISTRATIONS`. For `UPCOMING`/`ONGOING` events the UI suggests "Cancel instead". `COMPLETED` events with approved registrations can be neither deleted nor cancelled: they are kept as history |

### 3.9 Email notifications (FR-09)

| Trigger | Email | To |
|---|---|---|
| Register on an approval event | `REGISTRATION_RECEIVED` ("request received, awaiting approval") | participant |
|  | `NEW_REGISTRATION_REQUEST` | organizer |
| Register on a non-approval event | `REGISTRATION_CONFIRMED` | participant |
| Organizer approves | `REGISTRATION_APPROVED` | participant |
| Organizer rejects | `REGISTRATION_REJECTED` (with reason) | participant |
| Organizer cancels a registration | `REGISTRATION_CANCELLED` | participant |
| Event cancelled | `EVENT_CANCELLED` | all seat-holding participants |
| Event start, end or venue changed | `EVENT_UPDATED` (clash warning for affected participants) | all seat-holding participants |
| *(stretch)* 24 h before start | `EVENT_REMINDER` | approved participants |

Rules:

- Emails are **sent in the background** through an **outbox** written in the same DB transaction as the change. A failed or slow email never fails or rolls back the user's action. The worker retries with backoff.
- Times in emails use the recipient's saved **time zone** (captured from the browser at login, default UTC).
- Every email has an HTML and a plain-text version and links back to the app (`APP_BASE_URL`).
- **Demo safety:** if `EMAIL_OVERRIDE_TO` is set, every email goes to that one inbox, with the real recipient in the subject. Emails to reserved test domains (`.test`, `.example`, `.invalid`) are skipped when no override is set, so they never reach a real mail provider. With Mailpit, set `EMAIL_SKIP_RESERVED_DOMAINS=false`, otherwise emails to the seeded `@demo.test` users wouldn't show up there.
- Participant self-cancel and withdraw send no email (the user just did it).

### 3.10 Field validation (shared Zod schemas in `packages/shared`)

**Event**

| Field | Rule |
|---|---|
| name | required, trimmed, 3–100 chars |
| description | required, 10–2000 chars |
| category | required, enum: `CONFERENCE, WORKSHOP, MEETUP, WEBINAR, HACKATHON, SEMINAR, SOCIAL, OTHER` |
| venue | required, 3–200 chars (use "Online" for virtual events) |
| startAt | required, valid date-time, **must be in the future on create** (and on edit if changed) |
| endAt | required, **must be after `startAt`** (strictly) |
| capacity | required, integer, 1–100000, ≥ approved + unexpired pending on edit |
| requiresApproval | boolean, default `false` |

**Registration** (participant details are a *snapshot* at registration time)

| Step | Field | Rule |
|---|---|---|
| 1 Personal | fullName | required, 2–100 chars, prefilled from profile |
|  | email | required, valid email, prefilled, read-only (identity; the server uses the account email) |
|  | phone | required, `^\+?[0-9]{10,15}$` after removing spaces/dashes, prefilled from profile |
| 2 Professional | organization | required, 2–150 chars (company / college), prefilled from profile |
|  | designation | required, 2–100 chars (job title / year of study), prefilled from profile |
| 3 Additional | dietaryRequirements | optional, ≤ 300 chars |
|  | accessibilityNeeds | optional, ≤ 300 chars |
|  | emergencyContactName | optional, ≤ 100 chars; required if phone given |
|  | emergencyContactPhone | optional, same phone rule; required if name given |
|  | referralSource | optional enum: `SOCIAL_MEDIA, FRIEND_COLLEAGUE, EMAIL, WEBSITE, COLLEGE_COMPANY, OTHER` |
|  | notes | optional, ≤ 500 chars |
| 4 Review | consentAccepted | required `true` |

**Other**

| Field | Rule |
|---|---|
| rejection reason | required, 3–300 chars |
| event cancellation reason | optional, ≤ 300 chars |
| phone, organization, designation (signup) | optional; same rules as in the registration form when given |
| timeZone (login/signup body) | optional, valid IANA zone (e.g. `Asia/Kolkata`); invalid → ignored, keeps the previous value |

## 4. Functional Requirements (refined)

The original acceptance criteria (AC) are in `requirements.txt`. Each FR below gives **our concrete interpretation** of them. Testable ACs are tagged with test IDs from §12.

### FR-01 Dashboard (two views)

**Organizer dashboard** (own events only)

| Widget | Data |
|---|---|
| Stat cards | Total events · Upcoming · Ongoing · Completed · Cancelled · **Total registrations** (approved + unexpired pending) · Approved registrations · **Pending requests** (not expired) |
| Chart 1 (stacked bar) | Top 10 upcoming/ongoing events: approved + pending (not expired) vs capacity |
| Chart 2 (line) | New registrations per day, last 30 days |
| Chart 3 (donut) | Events by status |
| List | Next 5 upcoming events (`startAt` ascending) with seats left |
| List | **Events with pending requests** (count, link to the approval queue) |

**Participant dashboard**

| Widget | Data |
|---|---|
| Stat cards | Upcoming (approved) · **Pending requests** · Attended · Closed (cancelled, rejected, expired) |
| List | My next 5 events (approved or pending, chronological) |
| CTA | "Browse events" |

AC interpretation:

- All numbers come from `GET /dashboard` (DB aggregates), never hardcoded. (T-DASH-1)
- After any event or registration change, dashboard queries are **invalidated** so values refresh.
- Each widget has its own **skeleton**, **error with Retry** and **empty** state.

### FR-02 Event Listing & Discovery

- Event cards show: name, category chip, venue, start–end (local time), status badge, seats left, "Full" badge, **"Approval required"** chip.
- **Search** on name, venue, description; case-insensitive; **debounced 400 ms**.
- **Filters** (combinable): category (multi), status (multi; default `UPCOMING` + `ONGOING`), date range, "Has seats available". *(Stretch: "Hide events that clash with my schedule".)*
- **Sort**: `startAt` (default asc) · `name` · `capacity` · `createdAt`; asc/desc.
- **Pagination**: server-side, page sizes 6/12/24; changing search/filter/sort resets to page 1.
- All list state in **URL query params** (survives refresh, shareable).
- **Clear filters** button; **empty state** with Clear filters.
- Card → `/events/:id` (details: full info, organizer, seats, approval chip, the cancellation reason if the event is cancelled, the participant's own registration status, and a **conflict warning banner** with the clashing event(s) when relevant). The Register button is disabled, with the reason shown, when the participant isn't eligible.
- Tests: T-LIST-1..5.

### FR-03 Event Management (Organizer)

- Pages: My Events table (`owner=me`), Create, Edit, Details.
- Form fields per §3.10, incl. a **"Requires approval"** switch with helper text.
- Edit form **prepopulated**; start time locked if ONGOING.
- **Time change:** before saving a changed start or end, the form calls the conflict preview. If any participants would clash: *"3 registered participants have another event at this time. They'll be notified. Save anyway?"*
- Delete & Cancel open a **confirmation dialog** stating consequences ("12 approved and 3 pending registrations will be cancelled and notified by email").
- Delete blocked, by event status:
  - **Upcoming or ongoing** → snackbar "This event has registrations. Cancel it instead." with a **Cancel event** action.
  - **Completed** → the Delete button is disabled with the explanation "Completed events with registrations are kept as history". Cancel isn't offered.
- Global snackbar for success/error; changes persist across refresh.
- Tests: T-EVT-1..9.

### FR-04 Participant Registration (multi-step)

- Route `/events/:id/register`; guarded (participant + eligible event; otherwise shows the reason, incl. clashes).
- MUI `Stepper`: **Personal → Professional → Additional → Review & Confirm**.
- One React Hook Form instance; **Next** runs `trigger(stepFields)`; **Back** keeps values. Phone, organization and designation start with the profile values and can be changed; this doesn't change the profile. A saved draft wins over the profile. The draft is saved to `sessionStorage` **per user and event** and survives a refresh.
- **Draft privacy:** the form loads only the logged-in user's draft. A draft is deleted after a successful submit; logging out yourself deletes all drafts in that tab; login and session restore delete drafts of any other user. When a session **expires**, the draft is kept so the same user can log in again and continue.
- Review step: read-only summary, "Edit" links per step, consent checkbox. If the event needs approval, a note says *"The organizer reviews requests. You'll get an email when it's decided."*
- Submit disabled while pending (no double submit); the server is the final guard.
- Server errors mapped to friendly messages: `DUPLICATE_REGISTRATION`, `REGISTRATION_REJECTED`, `EVENT_FULL`, `EVENT_NOT_OPEN`, `EVENT_TIME_CONFLICT` (shows the clashing event name and time).
- Success screen: **"You're registered!"** (approved) or **"Request sent, awaiting approval"** (pending), with registration ID and links. Event and dashboard queries are invalidated, so seat counts update (pending requests hold a seat, so "available capacity updated after registration" holds in both cases).
- Tests: T-REG-1..6.

### FR-05 Registration Management (Organizer)

- Route `/organizer/events/:id/registrations` (owner only).
- **Tabs:** `Pending (n)` (approval queue, FR-07) · `Approved` · `Rejected` · `Cancelled` · `Expired` · `All`. Tabs filter on the **effective** status, so `Pending (n)` never includes expired requests.
- Table: name, email, phone, organization, designation, registeredAt, status chip (**text + color**: Pending = amber, Approved = green, Rejected = red, Cancelled = grey, Expired = grey outline).
- Search (name/email/organization, debounced), sort (name, registeredAt), server-side pagination.
- Only registrations of the selected event are returned (API scoped by `eventId` + ownership).
- **Cancel** (approved rows) → confirmation dialog → seats update.
- **Export CSV**: all registrations matching the current tab/search (not just the current page). Columns: Registration ID, Full Name, Email, Phone, Organization, Designation, Dietary, Accessibility, Emergency Contact, Emergency Phone, Referral Source, Notes, Status (effective status, incl. `EXPIRED`), Registered At (ISO UTC), Decided At, Rejection Reason, Cancelled At, Cancel Reason. UTF-8 BOM, proper quoting, CSV-injection protection.
- Tests: T-RM-1..6.

### FR-06 Role-Based Access

- **Sign up** page (name, email, password + confirm, role, optional phone/organization/designation) and **Login** page (email + password). After login or signup, redirect to the requested URL or `/dashboard`. Both send the browser's time zone.
- The requirement allows simulated authentication. We go further with real **JWT** authentication (§9).
- Wrong email or password shows one generic message ("Invalid email or password"). Signup with an existing email shows "An account with this email already exists".
- `RequireAuth` → `/login?redirect=<path>`; `RequireRole` → **403 page** (direct URLs included).
- Role-based navigation (organizer: Dashboard, My Events, Create Event, Browse Events; participant: Dashboard, Browse Events, My Registrations).
- Session persists across refresh (token in `localStorage` + `GET /auth/me` on start); logout clears the token, the query cache and the registration drafts in that tab; a `401 UNAUTHENTICATED` on a request that sent a token (e.g. an expired one) → the session ends with "Your session has expired": token and query cache are cleared, but drafts are kept (FR-04). A failed login (`401 INVALID_CREDENTIALS`) is **not** a session expiry: the user stays on the login page and sees the generic message.
- **Several tabs:** the token is shared by all tabs. If another tab logs out or logs in as a different user, this tab clears its query cache and reloads with the current session (or goes to the login page). A new token for the same user changes nothing.
- Tests: T-AUTH-1..8.

### FR-07 Registration Approval (new)

- Approval queue = the **Pending** tab of FR-05. Each row: **Approve** and **Reject** buttons.
- Approve: confirmation dialog with no extra input. Reject: dialog with a **required reason** textarea.
- The dashboard card "Pending requests" and the list of events with pending requests link to the queue.
- After a decision: row moves tab, counts update, participant gets an email.
- Expired requests (event started) move from the Pending tab to the **Expired** tab and have no actions.
- `EVENT_TIME_CONFLICT` on approve → message "This participant now has a clashing event (…). Reject instead?"
- *(Stretch: multi-select + bulk approve.)*
- Tests: T-APR-1..6.

### FR-08 Schedule Conflict Management (new)

- Participant: conflict banner on event details (from `GET /events/:id` → `conflicts`). The Register button is disabled with "Clashes with *React Workshop* (10:00–12:00)". If a clash appears between page load and submit, the wizard shows the `409` message.
- Organizer: time-change confirmation with the affected count (FR-03).
- Tests: T-CONF-1..5.

### FR-09 Email Notifications (new)

- Emails per §3.9, sent via the outbox worker.
- Each template: subject, HTML (simple, mobile-friendly, inline styles) and text version, event summary in the recipient's time zone, and a button/link to the relevant page.
- Work laptops: sending is off (`EMAIL_ENABLED=false`), so emails wait in the outbox. Tests use the in-memory transport. M1 checks the real emails in **Mailpit** (local web inbox) on one separate laptop, including mail to `@demo.test` users (`EMAIL_SKIP_RESERVED_DOMAINS=false`). Azure: **Brevo SMTP**, with automatic **Gmail SMTP fallback**.
- Tests: T-MAIL-1..5.

### X-01/X-02/X-03 My Registrations (Participant)

- Tabs: **Upcoming** (approved) · **Pending** · **Past** (approved, ended) · **Closed** (cancelled, rejected with reason, expired).
- Actions: **Withdraw** (pending), **Cancel registration** (approved, upcoming/ongoing), **Register again** (cancelled, if the event is upcoming, not full and has no clash). Each needs confirmation.

## 5. Screens & Routes

| Path | Screen | Access |
|---|---|---|
| `/login` | Login | Public (redirects to `/dashboard` if logged in) |
| `/signup` | Sign up | Public (redirects to `/dashboard` if logged in) |
| `/` | Redirect → `/dashboard` | Auth |
| `/dashboard` | Organizer **or** Participant dashboard | Auth |
| `/events` | Event listing & discovery | Auth |
| `/events/:id` | Event details (+ conflict banner) | Auth |
| `/events/:id/register` | Multi-step registration | Participant |
| `/my-registrations` | My registrations (tabs) | Participant |
| `/organizer/events` | My events | Organizer |
| `/organizer/events/new` | Create event | Organizer |
| `/organizer/events/:id/edit` | Edit event | Organizer (owner) |
| `/organizer/events/:id/registrations?tab=pending` | Registration management + **approval queue** | Organizer (owner) |
| `/403` | Forbidden | — |
| `*` | 404 Not found | — |

Common layout: AppBar (logo, user menu with role + logout), responsive side nav (permanent ≥ md, temporary on mobile). Breakpoints: mobile &lt; 600, tablet 600–899, desktop ≥ 900. *(Designs: `docs/wireframes/`; approvals: `docs/tasks.md`.)*

## 6. Backend Architecture (decided)

**Decision (ADR-002):** a real REST API built with **Node.js 24 + Express 5 + TypeScript + Prisma 7 + Azure SQL Database**, in `apps/api`. Full design: `docs/backend-architecture.md`.

| Aspect | Design |
|---|---|
| Layers | routes → middleware (auth, role) → controllers → services (rules, transactions) → repositories (Prisma) |
| Business rules (duplicates, capacity, ownership, approval, conflicts) | Service layer, backed by DB constraints, transactions and row locks (user → event) |
| Email notifications | Transactional outbox + in-process worker + Nodemailer SMTP (Brevo → Gmail fallback; Mailpit in dev) |
| Validation | Shared Zod schemas (`packages/shared`), also used by the frontend forms |
| Errors | One `AppError` + central error handler → the §8 error envelope |
| Authentication | JWT (HS256) Bearer tokens, bcryptjs password hashing (§9) |
| Backend effort | ≈ 13.5 person-days, spread across all five members |

**About the "Mock REST API" requirement:** the original technical requirement asked for a mock REST API with persistent storage. The changed requirements replace it with this real API (Azure SQL gives the persistence). For **frontend development and tests**, **MSW** (Mock Service Worker) mocks the same contract, so the frontend can start before the API is ready (`VITE_USE_MSW=true`) and component tests don't need a server.

**Fallback if hosting fails:** if Azure SQL or App Service doesn't work on the org subscription, the demo runs locally with Docker Compose (`docker-compose.yml`: `mssql`, `mailpit`, `api`, `web`). M1 decides at the **end of Day 2** (hosting check in the backend doc §5.2): if hosting fails, this file is mandatory and M1 builds it; otherwise it stays a stretch goal. The architecture stays the same.

## 7. Data Model (overview)

Full design: `docs/database-design.md`.

```text
User (1) ──< organizes >── (N) Event (1) ──< has >── (N) Registration (N) >── (1) User
                                                    Unique: Registration(eventId, userId)
EmailOutbox (N) >── (0..1) User (recipient)
```

| Entity | Key fields |
|---|---|
| User | id, name, email (unique), passwordHash, role, phone?, organization?, designation?, **timeZone** |
| Event | id, organizerId, name, description, category, venue, startAt, endAt, capacity, **requiresApproval**, **approvedCount**, **pendingCount**, cancelledAt?, cancellationReason? |
| Registration | id, eventId, userId, **status (PENDING/APPROVED/REJECTED/CANCELLED)**, snapshot fields, consentAccepted, registeredAt, **decidedAt?, decidedById?, rejectionReason?**, cancelledAt?, cancelledById?, cancelReason? |
| EmailOutbox | id, type, recipientEmail, recipientUserId?, payload (JSON), dedupeKey?, status (PENDING/SENDING/SENT/FAILED/SKIPPED), attempts, nextAttemptAt, provider?, lastError?, sentAt? |

Seed data: 2 organizers, 8 participants, ~30 events across all statuses and categories (incl. approval-required events, a full event and **overlapping events** for the conflict demo), ~150 registrations in all statuses.

## 8. API Contract

Base URL: `${VITE_API_BASE_URL}` → e.g. `http://localhost:4000/api/v1`. JSON only (except CSV). `/health` is the only path outside `/api/v1`: `http://localhost:4000/health`.

### 8.1 Conventions

- **Single resource:** `200/201 { "data": { ... } }` (optionally `"meta"`).
- **List:** `{ "data": [ ... ], "meta": { "page", "pageSize", "total", "totalPages" } }`.
- **Error:** `{ "error": { "code", "message", "details"?, "requestId" } }`. `details` is either field errors `[{ field, message }]` or, for `EVENT_TIME_CONFLICT`, `{ conflicts: [{ eventId, name, startAt, endAt }] }`.
- **List query params:** `page` (default 1), `pageSize` (1–100, default 12), `sortBy`, `order` (`asc|desc`), `search`.
- Dates are ISO-8601 UTC strings.

### 8.2 Error codes

| HTTP | code | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Zod validation failed (body/query/params) |
| 401 | `UNAUTHENTICATED` | Missing/invalid/expired token or user; bad job token |
| 401 | `INVALID_CREDENTIALS` | Login failed |
| 403 | `FORBIDDEN` | Wrong role or not owner |
| 404 | `NOT_FOUND` | Resource missing |
| 409 | `CONFLICT` | Generic unique-key / deadlock fallback |
| 409 | `EMAIL_ALREADY_EXISTS` | Signup with an email that's already registered |
| 409 | `DUPLICATE_REGISTRATION` | A seat-holding registration already exists |
| 409 | `REGISTRATION_REJECTED` | User was rejected for this event |
| 409 | `EVENT_TIME_CONFLICT` | Overlaps another seat-holding registration |
| 409 | `EVENT_FULL` | No seats |
| 409 | `EVENT_NOT_OPEN` | Registration/decision on an event that isn't upcoming |
| 409 | `EVENT_NOT_EDITABLE` | Edit on cancelled/completed event |
| 409 | `EVENT_NOT_CANCELLABLE` | Cancel on cancelled/completed event |
| 409 | `EVENT_HAS_ACTIVE_REGISTRATIONS` | Delete blocked |
| 409 | `CAPACITY_BELOW_ACTIVE_REGISTRATIONS` | Capacity below approved + unexpired pending |
| 409 | `REGISTRATION_NOT_PENDING` | Approve/reject on a non-pending registration |
| 409 | `REGISTRATION_NOT_CANCELLABLE` | Cancel on rejected/cancelled/expired, or on a completed event |
| 429 | `RATE_LIMITED` | Too many auth attempts |
| 500 | `INTERNAL_ERROR` | Unhandled (generic message; details only in logs) |

### 8.3 Endpoints

**Auth** (§9)

| Method | Path | Access | Body | Response |
|---|---|---|---|---|
| POST | `/auth/signup` | Public, rate-limited | `{ name, email, password, role, phone?, organization?, designation?, timeZone? }` | `201 { data: { token, expiresAt, user } }` |
| POST | `/auth/login` | Public, rate-limited | `{ email, password, timeZone? }` | `{ data: { token, expiresAt, user } }` |
| GET | `/auth/me` | Bearer token | — | `{ data: user }` |
| POST | `/auth/logout` | Bearer token | — | `204` (stateless: the client discards the token) |

All other endpoints (except `/health` and the stretch job endpoint) require `Authorization: Bearer <token>`.

`user` DTO: `{ id, name, email, role, phone, organization, designation, timeZone }`.

**Events**

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/events` | Auth | `search, category (csv), status (csv), from, to, hasSeats, owner=me, page, pageSize, sortBy, order` *(stretch: `hideConflicting` for participants)* |
| GET | `/events/:id` | Auth | + `organizer`; for participants also `myRegistration { id, status, effectiveStatus }` and `conflicts[]` |
| POST | `/events` | Organizer | `EventCreate` → `201` |
| PUT | `/events/:id` | Owner | `EventUpdate` → `{ data: Event, meta: { affectedParticipants } }` (clashes caused by a time change) |
| POST | `/events/:id/conflict-preview` | Owner | `{ startAt, endAt }` → `{ data: { affectedParticipants } }` (no changes) |
| POST | `/events/:id/cancel` | Owner | `{ reason? }` → cancels the event + seat-holding registrations, queues emails |
| DELETE | `/events/:id` | Owner | `204` or `409 EVENT_HAS_ACTIVE_REGISTRATIONS` |

`Event` DTO:

```json
{ "id": "", "name": "", "description": "", "category": "WORKSHOP", "venue": "",
  "startAt": "", "endAt": "", "capacity": 50, "requiresApproval": true,
  "status": "UPCOMING", "approvedRegistrations": 12, "pendingRegistrations": 3,
  "availableSeats": 35, "isFull": false,
  "cancelledAt": null, "cancellationReason": null, "organizer": { "id": "", "name": "" }, "createdAt": "", "updatedAt": "" }
```

`pendingRegistrations`, `availableSeats` and `isFull` count unexpired pending requests only (§3.3).

**Registrations**

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/events/:id/registrations` | Participant | `RegistrationCreate` → `201`, status `PENDING` or `APPROVED` |
| GET | `/events/:id/registrations` | Owner | `status (PENDING\|APPROVED\|REJECTED\|CANCELLED\|EXPIRED), search, sortBy=registeredAt\|fullName, order, page, pageSize`. `status` filters on `effectiveStatus`: `PENDING` = unexpired only |
| GET | `/events/:id/registrations/export` | Owner | same filters, no paging → `text/csv` |
| POST | `/registrations/:id/approve` | Owner of event | → updated registration |
| POST | `/registrations/:id/reject` | Owner of event | `{ reason }` → updated registration |
| POST | `/registrations/:id/cancel` | Registrant or event owner | → updated registration |
| GET | `/me/registrations` | Participant | `tab=upcoming\|pending\|past\|closed, page, pageSize` |

`Registration` DTO adds `status`, `effectiveStatus` (status or `EXPIRED`), `decidedAt`, `rejectionReason`, `cancelledAt`, `cancelReason`, and `event { id, name, startAt, endAt, venue, status }` in `/me/registrations`.

**Dashboard**

| Method | Path | Access | Response `data` |
|---|---|---|---|
| GET | `/dashboard` | Auth | Organizer: `{ stats: { totalEvents, upcoming, ongoing, completed, cancelled, totalRegistrations, approvedRegistrations, pendingRequests }, registrationsPerEvent: [{eventId,name,approved,pending,capacity}], registrationsOverTime: [{date,count}], eventsByStatus: [{status,count}], upcomingEvents: Event[], eventsWithPending: [{eventId,name,pending}] }` · Participant: `{ stats: { upcoming, pending, attended, closed }, upcomingRegistrations: [...] }` |

**Ops / jobs**

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/health` (not under `/api/v1`) | Public | `{ status, db }` |
| POST | `/internal/jobs/send-reminders` *(stretch)* | `X-Job-Token` header | Queues reminder emails for events starting in 23–25 h (deduplicated) |

### 8.4 Shared contract package

`packages/shared` exports Zod schemas, enums, DTO types, error codes, domain helpers (`deriveEventStatus`, `effectiveRegistrationStatus`, `intervalsOverlap`) and email templates. **Frontend forms and backend validation use the same schemas.**

## 9. Authentication (JWT)

**Decision (ADR-003):** email + password accounts with JWT access tokens. The requirement says simulated authentication is enough; real authentication is a deliberate step up.

| Aspect | Rule |
|---|---|
| Signup | Name, email (lower-cased, unique), password, role (`ORGANIZER` or `PARTICIPANT`), optional phone/organization/designation, time zone. The user is logged in immediately (token returned). |
| Password rules | 8–72 chars (bcrypt's input limit), at least 1 letter and 1 digit. Confirm field on the signup form (frontend only). |
| Hashing | `bcryptjs`, cost 10. The hash is never returned or logged. |
| Login | Email + password. Unknown email and wrong password give the **same** `401 INVALID_CREDENTIALS` (no account enumeration). |
| Token | HS256 JWT signed with `JWT_SECRET` (≥ 32 chars), claims `{ sub: userId, role }`, expiry `JWT_EXPIRES_IN` (8 h). Response includes `expiresAt`. No refresh token: the user logs in again after expiry. |
| Client storage | Token in `localStorage`, sent as `Authorization: Bearer <token>`. *(httpOnly cookies are safer against XSS but need cross-site cookie setup between Static Web Apps and App Service. Documented trade-off, ADR-009.)* |
| Verification | Server verifies signature, algorithm (`HS256` only) and expiry, then **loads the user from the DB**. The role comes from the DB, not the token, so deleted users are rejected. |
| Logout | Client discards the token, clears the query cache and deletes the registration drafts in that tab. Other open tabs notice and reload (FR-06). Tokens stay valid until expiry (stateless; known limitation). |
| Brute force | `/auth/login` and `/auth/signup`: 10 requests/min/IP → `429 RATE_LIMITED` |
| Time zone | Saved on signup and updated on every login (used for emails) |
| Demo accounts | Seeded users share the password `Demo@1234` (README). Never use it in a real deployment with real users. |
| Out of scope | Password reset, email verification, refresh tokens, account lockout, changing role |

## 10. Frontend Architecture

### 10.1 Monorepo layout (npm workspaces)

```text
/
├─ apps/
│  ├─ web/            # React + Vite + TS
│  └─ api/            # Express + Prisma + Azure SQL
├─ packages/
│  └─ shared/         # zod schemas, enums, DTO types, error codes, domain helpers, email templates
├─ docs/  (tasks.md, dev-setup.md, security.md, ADRs.md, wireframes/, user-guide.md, acceptance-checklist.md,
│          database-design.md, backend-architecture.md)
├─ .github/ (workflows/ci.yml, workflows/deploy.yml, workflows/reminders.yml (stretch), pull_request_template.md)
├─ .claude/settings.json    # blocks secret files and Azure commands in Claude Code
├─ docker-compose.dev.yml   # SQL Server + mailpit: email checks, or a laptop without SQL Server
├─ docker-compose.yml       # full stack; hosting fallback, otherwise stretch (§6)
├─ .nvmrc  .npmrc  .editorconfig  .gitattributes  .gitignore
├─ .husky/  commitlint.config.js  .prettierrc  eslint.config.js  tsconfig.base.json
└─ SPEC.md  README.md  AGENTS.md (rules for AI tools)  CLAUDE.md
```

### 10.2 `apps/web/src` (feature-based)

```text
src/
  app/        App.tsx  providers.tsx  router.tsx  ErrorBoundary.tsx
  config/env.ts
  shared/
    api/        httpClient.ts  queryKeys.ts
    components/ PageHeader, ConfirmDialog, ReasonDialog, EmptyState, ErrorState, LoadingSkeleton,
                StatusChip, RegistrationStatusChip, SearchInput, Pagination, FilterBar, StatCard, FormTextField…
    hooks/      useDebounce, useUrlState, useConfirm, useNotify
    utils/      date formatting (dayjs), csv download helper, detectTimeZone
  features/
    auth/          api.ts  AuthContext.tsx  useAuth.ts  RequireAuth.tsx  RequireRole.tsx  LoginPage.tsx SignupPage.tsx
                   tokenStorage.ts (read/write/clear token + expiresAt + userId)
    dashboard/     api.ts  hooks.ts  OrganizerDashboard.tsx  ParticipantDashboard.tsx  charts/
    events/        api.ts  hooks.ts  EventListPage.tsx  EventDetailsPage.tsx  EventForm.tsx  MyEventsPage.tsx
                   components/ (ConflictBanner, TimeChangeConfirmDialog, ApprovalChip)
    registrations/ api.ts  hooks.ts  RegistrationWizard/  ManageRegistrationsPage.tsx (tabs incl. ApprovalQueue)
                   MyRegistrationsPage.tsx  draftStorage.ts (wizard drafts per user and event)
  test/         setup.ts  msw/handlers.ts  msw/server.ts  renderWithProviders.tsx  factories.ts
```

### 10.3 Key patterns

- **Server state = TanStack Query**. Mutations invalidate related keys (`['events']`, `['event', id]`, `['dashboard']`, `['registrations', eventId]`, `['myRegistrations']`). Approve/reject also invalidate the event (counts) and the dashboard.
- **Client state = React Context** for the auth session only.
- **Centralized errors:** `httpClient` → `ApiError { status, code, message, details }`. Mutations show snackbars. `401 UNAUTHENTICATED` on a request that sent a token ends the session (drafts are kept, FR-04); `401 INVALID_CREDENTIALS` is shown on the login form. `VALIDATION_ERROR` details map to RHF `setError`. `EVENT_TIME_CONFLICT` details render the clashing events.
- **Error boundary** at the root plus per-route `errorElement`.
- **URL as state** for list screens and registration tabs.
- **Accessibility:** labelled inputs, `aria-describedby` for errors, focus trap in dialogs, focus on the first invalid field and on the step heading, **status never shown by color alone**, AA contrast, keyboard-only walkthrough, `eslint-plugin-jsx-a11y`.
- **Strict TS:** `strict`, `noUncheckedIndexedAccess`, no `any`.

### 10.4 Environment configuration

| App | Variable | Example |
|---|---|---|
| web | `VITE_API_BASE_URL` | `http://localhost:4000/api/v1` |
| web | `VITE_USE_MSW` | `true` to run against MSW |
| api | `NODE_ENV`, `PORT` | `development`, `4000` |
| api | `DATABASE_URL` | dev: `sqlserver://localhost:1433;database=event_portal;user=event_portal_app;password=<pw>;encrypt=true;trustServerCertificate=true` · Azure: `sqlserver://<server>.database.windows.net:1433;database=event_portal;user=<user>;password={<pw>};encrypt=true;connectionLimit=5` |
| api | `CORS_ORIGIN` | `http://localhost:5173` |
| api | `JWT_SECRET`, `JWT_EXPIRES_IN` | random ≥ 32 chars, `8h` |
| api | `APP_BASE_URL` | `http://localhost:5173` (links in emails) |
| api | `EMAIL_ENABLED` | work laptops: `false` · Mailpit laptop, Docker Compose demo and Azure: `true` |
| api | `SMTP_URL` | Mailpit laptop: `smtp://localhost:1025` · Azure: `smtp://<login>:<smtp-key>@smtp-relay.brevo.com:587` |
| api | `EMAIL_FROM` | `"Event Portal <team.inbox@gmail.com>"` (sender verified in Brevo) |
| api | `SMTP_FALLBACK_URL` | `smtps://<gmail>:<app-password>@smtp.gmail.com:465` (optional) |
| api | `EMAIL_FROM_FALLBACK` | `"Event Portal <team.inbox@gmail.com>"` (must be the Gmail account) |
| api | `EMAIL_OVERRIDE_TO` | `team.inbox@gmail.com` (demo: redirect all mail) |
| api | `EMAIL_SKIP_RESERVED_DOMAINS` | Mailpit laptop and Docker Compose demo: `false` (Mailpit shows mail to `@demo.test`) · Azure: leave it out (default `true`) |
| api | `EMAIL_WORKER_INTERVAL_MS` | `10000` |
| api | `JOB_TOKEN` | random secret (stretch: reminders) |
| api | `LOG_LEVEL` | `info` |

`.env.example` files are committed; real `.env` files are git-ignored. Both apps validate env with Zod at startup.

## 11. Technology Choices & Justification

| Area | Choice | Why (alternatives considered) |
|---|---|---|
| Build | **Vite** | Fast, first-class TS; CRA is deprecated |
| UI | **React + TypeScript (strict)** | Required |
| Routing | **React Router** (data router) | Required; `errorElement`, lazy routes |
| Server state | **TanStack Query** | Caching, loading/error states, invalidation |
| Client state | **React Context** | Only the session is global |
| Components | **MUI** | Accessible, responsive, themeable |
| Date pickers / dates | **@mui/x-date-pickers** + **dayjs** (utc + timezone plugins) | MUI fit; dayjs also formats email times per recipient zone |
| Charts | **@mui/x-charts** (or Recharts) | Same design language |
| Forms | **React Hook Form** + **Zod** | Per-step `trigger()`; schemas shared with the backend |
| HTTP | **axios** | Interceptors for auth + error normalisation |
| Notifications (UI) | **notistack** | Snackbars on MUI |
| Backend | **Express 5 + TypeScript** | Same language; async errors handled natively |
| ORM / DB | **Prisma 7** + **Azure SQL Database** (SQL Server 2025 for dev and CI) | Type-safe, migrations; constraints + transactions + row locks. The team deploys on Azure SQL; MySQL was the earlier assumption |
| Auth (J) | **jsonwebtoken** + **bcryptjs** | Standard; bcryptjs needs no native build on Windows |
| Email sending | **Nodemailer** (SMTP) | One library for every provider; switching provider is config only |
| Email provider (prod) | **Brevo SMTP** (free, ~300/day) → fallback **Gmail SMTP** (app password, ~500/day) | Free; no own domain needed. Azure Communication Services rejected (paid). SendGrid/Resend rejected (no usable free tier / needs a domain). |
| Email (dev) | **Mailpit**, on one laptop | Local catch-all inbox with web UI; no real mail sent. It can't be installed on the work laptops |
| Email templates | Plain TypeScript functions → `{ subject, html, text }` | No extra dependency; unit-testable |
| Logging | **pino** | Structured logs |
| Testing | **Vitest, RTL, user-event, MSW, Supertest**, Playwright (stretch) | §12 |
| Quality | ESLint, Prettier, Husky, lint-staged, commitlint | Required practices |
| CI/CD | **GitHub Actions** → Azure | Free; official Azure actions; cron for reminders (stretch) |
| Runtime | **Node.js 24 LTS** | Supported by App Service; maintained until April 2028 (Node 22: April 2027) |

## 12. Testing Strategy

### 12.1 Tools and layers

| Layer | Tool | What |
|---|---|---|
| Unit | **Vitest** | Status derivation, effective registration status, `intervalsOverlap`, Zod schemas, CSV escaping, email templates, backoff schedule |
| Component (web) | **Vitest + RTL + user-event + MSW** | Pages with real hooks + API client |
| API integration | **Vitest + Supertest** + real SQL Server test DB | Business rules, transactions, locks, auth, outbox rows |
| Email transport | in-memory transport | Worker retries, fallback, override, skip rules |
| E2E (stretch) | **Playwright** | Login → create approval event → request → approve → email in Mailpit |

### 12.2 Required test cases

| ID | Area | Test | Layer |
|---|---|---|---|
| T-EVT-1 | Event form | Required fields show errors; submit blocked | Component |
| T-EVT-2 | Event form | End ≤ start → error | Unit + Component |
| T-EVT-3 | Event form | Capacity 0 / negative / decimal → error | Unit |
| T-EVT-4 | Capacity | Below approved + unexpired pending → 409 + message | API + Component |
| T-EVT-5 | Delete | Blocked with approved or unexpired pending; allowed otherwise. UI: "Cancel it instead" for upcoming/ongoing; Delete disabled with the history message for completed | API + Component |
| T-EVT-6 | Edit | Form prepopulated | Component |
| T-EVT-7 | Time change | Preview count correct; confirmation shown; EVENT_UPDATED queued for seat holders | API + Component |
| T-EVT-8 | Capacity | Ongoing event with expired requests: capacity can be reduced to the approved count, not below it; seats left ignore expired requests | API |
| T-EVT-9 | Cancel event | Confirmation dialog shows the approved and pending counts; nothing changes until confirmed. Upcoming and ongoing: event and its seat-holding registrations become `CANCELLED` (`EVENT_CANCELLED`), approved and pending counts are 0 in the API. For an ongoing event, expired requests stay `EXPIRED` and get no email. Already cancelled or completed → `EVENT_NOT_CANCELLABLE`; non-owner → 403 | API + Component |
| T-LIST-1 | Search | Case-insensitive; one request after debounce | Component |
| T-LIST-2 | Filters | Combined filters in one request; correct results | Component + API |
| T-LIST-3 | Pagination | Filter change resets page; totals correct | Component + API |
| T-LIST-4 | Empty/clear | Empty state; Clear filters | Component |
| T-LIST-5 | Sorting | Every sort field ascending and descending; order is kept across pages | Component + API |
| T-REG-1 | Wizard | Next blocked until step valid | Component |
| T-REG-2 | Wizard | Values preserved across steps and after a refresh; review shows them | Component |
| T-REG-3 | Validation | Invalid email/phone rejected | Unit |
| T-REG-4 | Duplicate | Second registration → 409; re-apply after reject → `REGISTRATION_REJECTED` | API + Component |
| T-REG-5 | Capacity | Full/completed/cancelled → 409; 5 parallel requests for 1 seat → exactly one succeeds | API |
| T-REG-6 | Double submit | Button disabled while pending; one request | Component |
| T-RM-1 | Cancel | Organizer cancels approved → seat freed, email queued | API + Component |
| T-RM-2 | Scope | Only the event's registrations; non-owner → 403 | API |
| T-RM-3 | Re-register | After cancel → reactivated (PENDING or APPROVED per event setting) | API |
| T-RM-4 | CSV | Rows match DB; quoting & injection escaping | Unit + API |
| T-RM-5 | List | Search, sort (both fields, asc/desc) and pagination work together; totals correct | Component + API |
| T-RM-6 | Expired filter | After start: `status=PENDING` excludes and `status=EXPIRED` returns undecided requests; tab count matches the list; CSV status is `EXPIRED` | API + Component |
| T-APR-1 | Approval | Approval event → PENDING; non-approval → APPROVED; seat held in both | API |
| T-APR-2 | Approve | PENDING → APPROVED, counters move, email queued; non-owner → 403 | API |
| T-APR-3 | Reject | Reason required; seat freed; email with reason queued | API + Component |
| T-APR-4 | Expiry | After start: shown as EXPIRED; approve/reject → `EVENT_NOT_OPEN` | Unit + API |
| T-APR-5 | Queue UI | Pending tab lists requests; decision moves row and updates counts | Component |
| T-APR-6 | Approve/withdraw race | Same registration approved and withdrawn in parallel, repeated: ends as CANCELLED, seat freed once, counters match the rows | API |
| T-CONF-1 | Overlap | Overlapping → `EVENT_TIME_CONFLICT` with details; back-to-back allowed | Unit + API |
| T-CONF-2 | Counted statuses | Cancelled/rejected/expired or cancelled events don't conflict; pending does | API |
| T-CONF-3 | Race | Same user, two overlapping events in parallel → exactly one succeeds | API |
| T-CONF-4 | Approve safeguard | Clash created by a time edit → approve returns `EVENT_TIME_CONFLICT` | API |
| T-CONF-5 | UI | Details page shows banner and disables Register | Component |
| T-MAIL-1 | Outbox | Each trigger in §3.9 queues the right type/recipient in the same transaction (rolled-back action → no email) | API |
| T-MAIL-2 | Worker | Sends, marks SENT; failure → retry with backoff → FAILED after max attempts | Unit |
| T-MAIL-3 | Fallback | Primary fails → fallback used and `provider` recorded | Unit |
| T-MAIL-4 | Override/skip | Override redirects with original recipient in subject; `.test` without override → SKIPPED; with `EMAIL_SKIP_RESERVED_DOMAINS=false` → sent | Unit |
| T-MAIL-5 | Templates | Subject/body contain event data in the recipient's time zone; HTML escaped | Unit |
| T-AUTH-1 | Guard | Unauthenticated → `/login?redirect=` | Component |
| T-AUTH-2 | Guard | Participant on organizer URL → 403 page | Component |
| T-AUTH-3 | API | Participant on organizer endpoint → 403; no token → 401 | API |
| T-AUTH-4 | Session | Restored after reload; logout clears it; expired token → the session ends with "Your session has expired" (drafts are kept) | Component |
| T-AUTH-5 | Login/signup | Wrong password and unknown email → same 401; duplicate email → 409; weak password → 400; password hash never in responses | API + Unit |
| T-AUTH-6 | Token | Tampered, expired, wrong-algorithm or deleted-user token → 401 | API |
| T-AUTH-7 | Login failure | `401 INVALID_CREDENTIALS` shows "Invalid email or password" on the login page: no logout, redirect or "session expired" message | Component |
| T-AUTH-8 | User change | User A's wizard draft is never shown to user B: after a logout, an expired session, or a login in another tab. A gets the draft back after an expired session. A logout or user change in another tab clears the query cache and reloads; a new token for the same user doesn't | Component |
| T-ERR-1 | API failure | 500/network → error state with Retry; mutation → snackbar | Component |
| T-ERR-2 | Boundary | Render error → fallback | Component |
| T-DASH-1 | Dashboard | Stats from API: total = approved + unexpired pending, expired requests excluded from cards and Chart 1; loading/empty/error states | Component + API |

No hard coverage % gate. The gate is "all tests above exist and pass".

## 13. Engineering Practices

### 13.1 Git workflow

- One GitHub repo with two permanent branches, **both protected**: PR required, **≥ 1 approval**, CI must pass, conversations resolved. PRs into `dev` must also be up to date; leave that setting off for `main`, because its merge commits would block the next release.

| Branch | Holds | Gets changes from |
|---|---|---|
| `main` | The deployed, demo-ready version | `dev` only |
| `dev` (default branch) | Everything finished so far | Feature branches |
| `feature/…` and the other types | One task | – |

- **`dev` → `main`:** M1 opens this PR once a day from Day 2, when `dev` is green. Use a **merge commit**, not a squash, otherwise the two branches drift apart. Merging deploys.
- Nobody commits directly to `dev` or `main`. Fixes go through `dev` too.
- Task branches start from `dev`: `feature/<ticket>-desc`, `fix/…`, `chore/…`, `docs/…`, `test/…`.
- Small PRs (&lt; 400 lines) into `dev`, squash merge, delete the branch after merge.
- PR template: What/Why · Screenshots · How to test · Checklist · Linked ticket.
- Review rotation so everyone reviews everyone.

### 13.2 Commits: Conventional Commits (commitlint)

`<type>(<scope>): <subject>`; scopes: `web, api, shared, events, registrations, approvals, conflicts, notifications, dashboard, auth, ci, deps`.

### 13.3 Pre-commit hooks (Husky)

`pre-commit` → lint-staged (`eslint --fix`, `prettier --write`); `commit-msg` → commitlint. The secret scan, type check and tests run in CI.

### 13.4 CI pipeline (GitHub Actions)

```text
npm ci → secret scan → npm audit → lint → typecheck → test:shared → test:web → test:api (SQL Server 2025 service; email via in-memory transport) → build
```

Rules for packages, the audit and pinned actions: `docs/security.md`.

CI runs on every PR to `dev` and `main`. Deploy workflow on `main`: web → Static Web Apps; api → App Service. Migrations run when the API starts (backend doc §2.10), not in this workflow, so GitHub needs no database access. *(Stretch)* `reminders.yml`: hourly cron → `POST /internal/jobs/send-reminders` with `JOB_TOKEN`.

### 13.5 Task tracking

`docs/tasks.md` holds the plan: every task with owner, day, dependencies, SPEC sections and tests. The GitHub Projects board holds the status, with one issue per task and the same task ID. Work that isn't in `docs/tasks.md` isn't built. AI tools follow `AGENTS.md`. Daily update: `Done / Plan / Blockers`.

### 13.6 Clean code and SOLID

**Clean code**

- Names say what a thing is or does: `availableSeats`, not `n` or `data2`.
- A function does one thing. If it needs a comment to explain *what* it does, split or rename it. Comments explain *why*.
- Return early instead of nesting deeply. No unexplained numbers or strings: use constants and the shared enums.
- No copied logic: shared rules live in `packages/shared`. No dead or commented-out code.
- Errors are handled or passed on, never silently swallowed.

**SOLID, where it helps.** The design already follows it, so nothing needs to be restructured:

| Principle | How we apply it |
|---|---|
| **S**ingle responsibility | Each layer has one job (backend doc §2.2); each component shows one thing, and hooks hold the logic |
| **O**pen/closed | A new email type is a new template; a new provider is a new transport. The worker doesn't change |
| **L**iskov substitution | Every `EmailTransport` (SMTP, failover, in-memory) can replace another; tests rely on it |
| **I**nterface segregation | Small types and props: pass what's needed, not whole objects |
| **D**ependency inversion | Services don't know HTTP; the worker gets its transport and repositories get their `db` passed in |

Don't add classes, interfaces or patterns only to "be SOLID". Simple code that follows the existing structure wins.

## 14. Architecture Decision Records

`docs/ADRs.md`, one section per ADR (Context · Decision · Alternatives · Consequences).

| ADR | Decision | Status |
|---|---|---|
| 001 | Monorepo with npm workspaces + shared package | Accepted |
| 002 | Backend: real Express + Prisma + Azure SQL API (mock API replaced; MSW for frontend dev/tests) | Accepted |
| 003 | Authentication: JWT (HS256) + bcryptjs; simulated auth not used | Accepted |
| 004 | TanStack Query for server state, Context for session | Accepted |
| 005 | Event status derived; only cancellation stored | Accepted |
| 006 | One registration row per (event,user); reactivate on re-register | Accepted |
| 007 | UTC storage; local display; recipient time zone in emails | Accepted |
| 008 | MUI + RHF + Zod | Accepted |
| 009 | JWT stored in localStorage (vs httpOnly cookie) | Accepted (trade-off noted) |
| 010 | Azure deployment topology | Accepted, pending subscription check |
| 011 | Approval per event; **pending holds a seat**; rejection is final; `EXPIRED` derived | Accepted |
| 012 | Seat counters `approved_count` / `pending_count` on events | Accepted |
| 013 | Schedule conflicts: participants only, seat-holding only, strict overlap, **user-row lock** | Accepted |
| 014 | Time edits allowed even if they cause clashes; preview + email | Accepted |
| 015 | Transactional **email outbox** + in-process worker | Accepted |
| 016 | Email via Nodemailer SMTP: **Brevo** primary, **Gmail** fallback, Mailpit in dev | Accepted |
| 017 | Reminders via GitHub Actions cron (stretch) | Proposed |

## 15. Deployment (Azure)

Everything runs on the organization's Azure account. All services use free tiers except the database, most likely Azure SQL **Basic** (about $5/month).

| Component | Service | Tier | Notes |
|---|---|---|---|
| Web (SPA) | **Azure Static Web Apps** | Free | `staticwebapp.config.json` `navigationFallback` → `/index.html` |
| API + email worker | **Azure App Service (Linux, Node 24)** | F1 Free | 60 CPU-min/day; no Always On → cold starts and the worker sleeps when idle (§ note) |
| DB | **Azure SQL Database** | DTU Basic, about $5/month (to be confirmed, Q9) | Encrypted connection; the server firewall must allow App Service; small connection pool |
| Email | **Brevo** free account (SMTP relay) + team **Gmail** account (app password) | Free | Outside Azure; use port **587** or **465** (Azure blocks outbound 25) |
| Secrets | App Service **Application settings** | — | DB URL, JWT secret, SMTP URLs, job token. GitHub secrets are only for deploying, plus the job token if reminders are built (`docs/security.md`) |
| Reminders (stretch) | **GitHub Actions** scheduled workflow | Free | Best-effort timing (may be delayed by minutes) |

Notes

- SWA Free can't link a backend, so the SPA calls App Service directly. Configure **CORS**.
- **Email worker on F1:** the worker polls while the app is awake. Emails are queued by user actions, which wake the app, so they go out within seconds. Anything still queued when the app sleeps goes out on the next wake-up. Acceptable for this project.
- **Brevo setup:** create a free account, verify the sender address (the team Gmail), and create an SMTP key. Without our own domain, mail may land in **spam**; mention this in the demo, or switch `SMTP_URL` to Gmail.
- **Gmail setup:** a dedicated team Gmail with 2-Step Verification and an **App Password**. `From` must be that Gmail address. Check that the org allows this.
- **Demo:** set `EMAIL_OVERRIDE_TO` to the team inbox so seeded `@demo.test` users still produce visible emails. M1 loads the seed data on Azure once, after the Day 6 deployment (database design §3.9).
- Fallback if hosting fails the Day 2 check: full-stack Docker Compose (`mssql`, `mailpit`, `api`, `web`) for the local demo (§6).

## 16. Team Breakdown & Timeline

### 16.1 Ownership (vertical slices: UI + API + tests)

| Member | Primary ownership | Also |
|---|---|---|
| **M1: Platform & Auth** | Monorepo, linting/hooks, CI, `packages/shared` core, Express skeleton, Prisma schema & migrations, API test setup, empty web project, FR-06, Azure deploy, Brevo/Gmail account + secrets | Email checks in Mailpit; ADRs 001–003, 010, README |
| **M2: Event Management** | FR-03 incl. approval switch, **time-change preview & dialog**, events write API, event cancel cascade | Form fields |
| **M3: Discovery + Notifications** | FR-02, event details incl. **conflict banner**, `GET /events` query builder; **FR-09**: outbox, worker, transports, templates | `useDebounce`, `useUrlState`, layout/nav; ADRs 015–016 |
| **M4: Registration, Approval & Conflicts** | FR-04 wizard, registration/approve/reject services (locks, conflict check), **FR-07/FR-08 backend**, My Registrations (X-01..03) | Concurrency tests; ADRs 011–014 |
| **M5: Registration Mgmt & Dashboard** | FR-05 incl. **approval queue tabs & ReasonDialog**, CSV, FR-01 both dashboards (pending widgets) | MSW and web test setup, seed data, shared components (incl. `ConfirmDialog`), user guide |

M1 writes the starting code alone, so everyone builds on one pattern: structure, CI, shared core, API skeleton, schema, login API with tests, and the empty web project. Details: `docs/tasks.md`.

Everyone: tests and MSW handlers for their own slice, ≥ 1 PR review per day, daily updates, presents their part in the demo.

### 16.2 Timeline (deadline 4 Jan 2027)

The UI design isn't ready yet. Work that needs no design comes first, and each screen starts once its own design is approved (`docs/tasks.md`).

| Day | Goals | Exit criteria |
|---|---|---|
| **1** | Review SPEC v0.6; work on the designs; freeze API contract & schema. M1: starting code (repo, CI, shared, API skeleton, schema), started earlier if possible; Azure SQL tier and access (Q9); Brevo + Gmail accounts; checks every laptop on a call (`docs/dev-setup.md`); issues & owners | Plan shared; board populated; every laptop checked |
| **2** | M1: login API with tests, API test setup, empty web project, deploy hello-world; trial run and walkthrough. M3: outbox + worker + one template. M4: conflict module. M5: MSW and web test setup, seed. Everyone: schemas and MSW handlers for their own endpoints | CI green; everyone runs the app locally; hosting check decided (§6); designs approved: layout, login, event pages |
| **3** | Event APIs (create, edit, cancel, delete, list, details), registration service (seat + conflict + approval states), registrations and dashboard API, wizard logic; login and signup pages, layout, shared components | First feature PRs merged; all designs approved |
| **4** | Remaining APIs (approve/reject, registration cancel, My Registrations, time-change preview, CSV), remaining email templates; screens: event list and filters, event form, wizard steps, registration management | All endpoints done |
| **5** | Remaining screens: My Events and dialogs, event details, wizard submit, My Registrations, approval queue, dashboards; email triggers wired everywhere; all T-\* tests | All FRs functionally complete; all tests green in CI |
| **6** | AC walkthrough, bug fixes, responsive + a11y pass, Azure deploy incl. demo data (M1) and real email via Brevo, docs | No critical defects; deployed |
| **7** | Final verification, demo recording (show an email arriving), deliverables | Submission |

## 17. Open Questions & Risks

**Questions** (current assumption in *italics*)

| # | Question | Assumption |
|---|---|---|
| Q1 | Can participants register while an event is ONGOING? | *No: registration closes at start* |
| Q2 | Event cancellation cancels its registrations automatically? | *Yes (`EVENT_CANCELLED`), with email* |
| Q3 | Confirm with the evaluator that the real API replaces the "mock REST API" requirement | *Yes (changed requirement); MSW covers frontend mocking* |
| Q4 | Organizers see others' events in Browse? | *Yes, read-only* |
| Q5 | Can a cancelled event be un-cancelled? | *No* |
| Q6 | Does "total participant registrations" include pending? | *Yes: approved + unexpired pending. Rejected, cancelled and expired are excluded; approved and pending are also shown separately* |
| Q7 | GitHub or Azure DevOps? | *GitHub + Actions* |
| Q8 | May the team use a dedicated Gmail account for sending? | *Yes; otherwise Brevo only* |
| Q9 | Which Azure SQL tier do we get? | *DTU Basic on the organization's account. The free tier also works with a longer email worker interval (database design §3.9). Confirm on Day 1* |

**Risks**

| Risk | Impact | Mitigation |
|---|---|---|
| Azure SQL Database not approved or not reachable on the org account (cost, firewall) | No hosted DB | Check Day 1, decide at the end of Day 2; fallback: full-stack Docker Compose demo (§6) |
| App Service F1 cold starts / CPU quota / sleeping worker | Slow demo, delayed emails | Warm up before demo; record locally if needed |
| Emails land in spam (no own domain) or hit free daily caps | Emails not seen | Verified sender, Gmail fallback, override to team inbox, outbox retries |
| Gmail account blocked for automated sending | Fallback lost | Low volume; Brevo is primary |
| M1 bottleneck on Day 2 | Others blocked | Frontend uses MSW from Day 2; contract frozen Day 1 |
| Counter drift (approved/pending counts) | Wrong seats | Single write path, CHECK constraints, `db:check`, tests |
| Deadlocks from new locks | Failed requests | Fixed lock order user → event; one retry |
| Local SQL Server unreachable (TCP or SQL login off, LocalDB only) | Member can't run the API | Laptop check on Day 1 (`docs/dev-setup.md`); fallback: SQL Server container (~2 GB RAM) |
| UI design arrives late | Screens start late; Days 3–5 fill up | API and logic first; approval per screen, the first by the end of Day 2 and all by the end of Day 3; if one is late, the team may use plain MUI for it (`docs/tasks.md`) |
| M1's starting code is late, or its pattern has a flaw | Everyone waits, or copies the flaw | Start before Day 1; small reviewed PRs; trial run by a teammate; M2 and M5 take over parts at the end of Day 2 |
| AI tools add things nobody asked for, or see secrets | Drift from the SPEC, leaked credentials | One task at a time from `docs/tasks.md`, `AGENTS.md`, human review; no production secrets on laptops (`docs/security.md`) |
| Compromised or fake npm package | Stolen credentials, harmful code | 7-day wait, reviewed install scripts, exact versions, M1 approves new packages (`docs/security.md`) |
| Scope growth from new FRs | Missed DoD | Reminders, bulk approve, hide-conflicting filter are **stretch** only |
| Time-zone bugs (UI and email) | Wrong times | UTC everywhere; recipient zone in emails; fixed-time tests |

## 18. Definition of Done & Deliverables Checklist

**Per PR:** lint + typecheck + tests + build pass · ≥ 1 approval · tests for new behavior · no `console.log`/`any` · responsive at 360 / 768 / 1280 px · keyboard-accessible · loading/error/empty states handled.

**Project:**

- [ ] Every AC in §4 (FR-01…FR-09) verified manually (`docs/acceptance-checklist.md`) and by §12 tests
- [ ] No unresolved critical defects
- [ ] Integrated on `dev`, released to `main`, all PRs reviewed; deployed (or Docker demo)
- [ ] Repository link shared (complete source code and contribution history), plus the deployed link if deployed
- [ ] Emails verified end to end: in Mailpit by M1, Brevo (and Gmail fallback) on Azure
- [ ] CI green; test report attached
- [ ] README: setup and how to run locally (incl. SQL Server, migrations and seed, email settings), architecture, tech choices, demo credentials
- [ ] User guide with screenshots per role (incl. approval and conflict flows)
- [ ] ADRs written; known limitations listed (spam risk, F1 worker sleep, free email caps)
- [ ] Individual contribution summary
- [ ] Demo video, 15 minutes at most, every member presents. It covers:
  - the end-to-end flow and all major features, for both roles
  - key technical decisions (ADRs)
  - engineering practices (Git workflow, reviews, hooks, CI, tests)
  - each member's contribution
- [ ] Every member can explain and demonstrate their own contribution
