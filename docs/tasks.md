# Tasks

The plan for the week: 56 tasks, split by owner. `SPEC.md` says **what** to build; this file says **who** builds which part and **when**.

- **Status isn't kept here.** It lives on the GitHub Projects board: one issue per task, with the task ID in the title.
- **A task isn't in this file? Then we don't build it.** To add or change one, open a PR for this file. M1 and the affected owner review it.
- One task = one or more small PRs into `dev`, each from its own branch from `dev` (see "Size of a PR"). Branch name: `feature/M4-03-register-api`; add `-2` for the second part.
- Start a task only when everything under "Needs" is merged **and its design is approved**. Until then, take your next task that needs no design.
- **"API part of T-…"** means: write the API half of that test now. The screen task finishes the test and owns it.
- Stuck for more than an hour? Say so in the team chat.
- Working with an AI tool? Start with the prompt in `AGENTS.md`.

Always allowed besides the folders listed: tests next to your code, your own MSW handlers, and the shared types your endpoint needs.

## Start here

**Which task is next?** Take the first task in your row that isn't done, whose "Needs" are merged and whose design is approved. If it's blocked, take the next one and tell the person you're waiting for.

| Member | Order |
|---|---|
| **M1** | S-06 → S-07 → M1-01 → M1-02 → M1-03 → M1-04 → M1-05 → M1-07 → M1-06 → M1-08 |
| **M2** | M2-01 → M2-02 → M2-03 → M2-04 → M2-05 → M2-06 → M2-07 → M2-08 |
| **M3** | M3-01 → M3-03 → M3-04 → M3-02 → M3-05 → M3-06 → M3-08 → M3-07 → M3-09 → M3-10 |
| **M4** | M4-02 → M4-01 → M4-03 → M4-04 → M4-05 → M4-06 → M4-07 → M4-08 → M4-09 → M4-10 → M4-11 → M4-12 |
| **M5** | M5-01 → M5-02 → M5-03 → M5-05 → M5-04 → M5-06 → M5-07 → M5-08 → M5-09 → M5-10 → M5-11 |

- **M5-01 and M4-02 come first** in their rows because other members wait for them.
- Nearly everything waits for **S-06** (API) or **S-07** (web).
- M1-01 needs no code. M1 can do it at any time before M1-02.
- Each task names its **feature** and what it **unblocks**. The feature map below shows how the tasks connect.

### While the designs and Azure aren't approved

Work on the backend first. S-07 and M5-01 go ahead too: they need neither a design nor Azure, and all web work builds on them.

| Member | Tasks, in order |
|---|---|
| **M1** | S-06 → S-07 |
| **M2** | M2-01 → M2-02 → M2-03 → M2-04 |
| **M3** | M3-03 → M3-04 → M3-08 |
| **M4** | M4-02 → M4-01 → M4-03 → M4-05 → M4-06 → M4-07 → M4-11 |
| **M5** | M5-01 → M5-02 → M5-05 → M5-04 → M5-06 |

- **Waiting for a design:** every task marked ◆ in "Plan by day". D-01 is the most urgent one.
- **Waiting for Azure:** the Azure parts of M1-01 and M1-02.

### Size of a PR

A PR stays **under 400 changed lines**, not counting `package-lock.json` and generated SQL. Is a task bigger? Split it into several PRs that each work on their own, and name the part in the title: `feat(registrations): add registration (M4-03, part 1 of 2)`. Suggested splits:

| Task | PRs |
|---|---|
| S-06 | Test setup · signup and login · access protection |
| M2-01, M4-01 | Schemas · mock handlers |
| M3-03 | Sending and fallback · worker and retries |
| M3-04 | List and filters · details |
| M4-03 | Basic registration · conflicts and parallel requests |
| M5-03 | Dialogs · loading, empty and error states |
| M5-09 | Organizer dashboard · participant dashboard |

## Feature map

Which tasks build a feature, in the order they can be done. A task can belong to several features.

| Feature | Tasks | Members |
|---|---|---|
| **FR-01** Dashboard | M5-05, M5-09, M5-10 | M5 |
| **FR-02** Event list and details | M3-01, M3-04, M3-05, M3-07, M3-06, M3-10 | M3 |
| **FR-03** Event management | M2-01, M2-02, M2-03, M2-04, M2-05, M2-06, M2-07, M2-08 | M2 |
| **FR-04** Registration | M4-01, M4-03, M4-04, M1-05, M4-08, M4-09, M4-12 | M1, M4 |
| **FR-05** Registration management | M5-04, M4-06, M5-06, M5-07, M5-08, M5-10 | M4, M5 |
| **FR-06** Login and roles | S-06, M1-03, M1-04, M3-02, M1-05, M1-07 | M1, M3 |
| **FR-07** Approval | M4-01, M4-03, M2-05, M4-05, M4-11, M5-08, M5-10 | M2, M4, M5 |
| **FR-08** Schedule conflicts | M4-02, M3-04, M4-03, M2-04, M4-05, M3-07, M4-11, M2-07, M4-12 | M2, M3, M4 |
| **FR-09** Emails | M1-01, M3-03, M3-08, M3-09, M3-10 | M1, M3 |
| **X-01 to X-03** My Registrations | M4-06, M4-07, M4-10, M4-12 | M4 |
| **Foundation** Used by every feature | S-01, S-02, S-03, S-05, S-04, S-07, M5-01, M5-02, M5-03, M3-02 | M1, M3, M5 |
| **Delivery** Deployment, documents, submission | M1-01, M1-02, M1-07, M1-06, M5-11, M1-08 | M1, M5 |

## Team

| Member | Name | GitHub | Reviews first |
|---|---|---|---|
| **M1:** Platform and Auth |  |  | M2 |
| **M2:** Event Management |  |  | M3 |
| **M3:** Discovery and Notifications |  |  | M4 |
| **M4:** Registration, Approval and Conflicts |  |  | M5 |
| **M5:** Registration Management and Dashboard |  |  | M1 |

Backup for Azure and email access: ______ (see `docs/security.md`)

## Designs

The UI design isn't ready yet, so every screen waits for its own design. One approved design unblocks its tasks; nobody waits for the whole set.

| ID | Design | Approved by | Latest | Unblocks |
|---|---|---|---|---|
| **D-01** | Layout, navigation and shared components (dialogs, loading, empty and error states) | M3 | end of Day 2 | M3-02, M5-03 |
| **D-02** | Login and signup | M1 | end of Day 2 | M1-04 |
| **D-03** | Event list with filters | M3 | end of Day 2 | M3-05, M3-06 |
| **D-04** | Event details with conflict banner | M3 | end of Day 2 | M3-07 |
| **D-05** | My Events, event form, and the cancel, delete and time-change dialogs | M2 | end of Day 2 | M2-05, M2-06, M2-07 |
| **D-06** | Registration wizard (four steps, success screen) | M4 | end of Day 3 | M4-08, M4-09 |
| **D-07** | My Registrations | M4 | end of Day 3 | M4-10 |
| **D-08** | Registration management and approval queue | M5 | end of Day 3 | M5-07, M5-08 |
| **D-09** | Organizer and participant dashboards | M5 | end of Day 3 | M5-09 |

- Approved means: the file or link is in `docs/wireframes/`, the owner has checked it against the SPEC, and the board shows it as done.
- The table is in the order we need them.
- **A design is late?** The team decides whether that screen uses plain MUI components in the arrangement SPEC §4 and §5 describe. Nobody, and no AI tool, invents a layout alone.

## Plan by day

| Day | M1 | M2 | M3 | M4 | M5 |
|---|---|---|---|---|---|
| **1** | S-01<br>S-02<br>S-03<br>S-04<br>S-05<br>M1-01 | – | – | – | – |
| **2** | S-06<br>S-07<br>M1-02 | M2-01 | M3-01<br>M3-03 | M4-01<br>M4-02 | M5-01<br>M5-02 |
| **3** | M1-03<br>M1-04 ◆ | M2-02<br>M2-03 | M3-02 ◆<br>M3-04 | M4-03<br>M4-04 | M5-03 ◆<br>M5-04<br>M5-05 |
| **4** | M1-05 | M2-04<br>M2-05 ◆ | M3-05 ◆<br>M3-06 ◆<br>M3-08 | M4-05<br>M4-06<br>M4-07<br>M4-08 ◆ | M5-06<br>M5-07 ◆ |
| **5** | – | M2-06 ◆<br>M2-07 ◆ | M3-07 ◆<br>M3-09 | M4-09 ◆<br>M4-10 ◆<br>M4-11 | M5-08 ◆<br>M5-09 ◆ |
| **6** | M1-06<br>M1-07 | M2-08 | M3-10 | M4-12 | M5-10<br>M5-11 |
| **7** | M1-08 | – | – | – | – |

◆ = needs a design.

- **Day 1, everyone:** set up your laptop with `docs/dev-setup.md`; M1 checks each one on a call. Review the SPEC and work on the designs you approve.
- **Day 5, M1:** no task of their own. Help where a screen is late, first with M4.
- **Day 7, everyone:** fix critical defects only, record your part of the demo, write your contribution summary.

## Starting code (M1)

M1 writes this alone, so there is one pattern to build on. Start before Day 1 if you can: everyone waits for it.

- It goes straight into the real folders on `dev`, in small PRs that a teammate reviews. No separate setup folder.
- Order: S-01, then S-02, S-03 and S-05, then S-04, S-06 and S-07. Members start as soon as the parts they need are merged.
- **Trial run before the others start:** one teammate clones the repo, runs it, and adds a tiny endpoint using only the login example. If they get stuck, fix the pattern first. The trial isn't merged.
- Then a 20-minute walkthrough for everyone.
- **Not finished by the end of Day 2?** M2 takes S-07, and M5 takes the test setup in S-06.

### S-01 Project structure and tooling

- **Day:** 1 · **Needs:** nothing
- **Feature:** Foundation
- **Unblocks:** S-02, S-03, S-05
- **Read:** SPEC §10.1, §13.1–13.3; `docs/dev-setup.md`; `docs/security.md` §2
- **Folders:** root config files, `.github/`, `.husky/`, empty workspaces
- **Not included:** App code
- **Done when:**
  - Repo created from this folder; `dev` (default) and `main` are protected as in SPEC §13.1; code owners set per folder
  - `npm ci` works on Node 24.24.0 with the versions in `docs/security.md`
  - Hooks run lint-staged and commitlint
  - GitHub Projects board has one issue per task and per design in this file

### S-02 CI

- **Day:** 1 · **Needs:** S-01
- **Feature:** Foundation
- **Unblocks:** nothing
- **Read:** SPEC §13.4; `docs/security.md` §1 "Secret scan", §2 "In CI"; database design §3.9
- **Folders:** `.github/workflows/ci.yml`
- **Not included:** Deployment (M1-02)
- **Done when:**
  - Runs on every PR to `dev` and `main`: `npm ci` → gitleaks → audit → lint → type check → web tests → API tests → build
  - API tests use the SQL Server 2025 image from `docker-compose.dev.yml`
  - Actions are pinned to commits; permissions are read-only; a failing check blocks the merge

### S-03 Shared types and rules

- **Day:** 1 · **Needs:** S-01
- **Feature:** Foundation
- **Unblocks:** S-04, S-07, M2-01, M4-01, M5-01
- **Read:** SPEC §3.1–3.3, §3.7, §8.2, §8.4, §9; backend §1.2–1.3
- **Folders:** `packages/shared/src/` except `schemas/event.ts`, `schemas/registration.ts`, `domain/csv.ts`, `email/`
- **Not included:** Event and registration schemas (M2-01, M4-01)
- **Done when:**
  - Enums, DTO types, error codes, `schemas/auth.ts` and `schemas/common.ts` match the SPEC
  - `deriveEventStatus`, `effectiveRegistrationStatus`, `intervalsOverlap` and the seat helpers have unit tests, incl. exact start and end times

### S-04 API skeleton

- **Day:** 1 · **Needs:** S-03, S-05
- **Feature:** Foundation
- **Unblocks:** S-06, M1-02, M3-03, M4-02
- **Read:** SPEC §8.1–8.2, §10.4; backend §2.2–2.6, §2.8
- **Folders:** `apps/api/src/` (`app.ts`, `server.ts`, `config/`, `lib/`, `errors/`, `middleware/`), empty module files, `apps/api/.env.example`
- **Endpoints:** `GET /health`
- **Not included:** Business logic
- **Done when:**
  - `GET /health` answers with the database state
  - `withTransaction`, `lockUser`, `AppError` and the error handler work as in backend §2.6
  - Every module has its empty route file, stub service and the `notifications.onX` signatures, so members work in separate files
  - `.env.example` sets `EMAIL_ENABLED=false`

### S-05 Database schema and migrations

- **Day:** 1 · **Needs:** S-01
- **Feature:** Foundation
- **Unblocks:** S-04, S-06, M1-02, M3-03, M4-02, M5-02
- **Read:** database design §3.1–3.4, §3.9
- **Folders:** `apps/api/prisma/` except `seed.ts`, `apps/api/prisma.config.ts`, `apps/api/start.sh`, `db:*` scripts
- **Not included:** Seed data (M5-02), changes to the database design
- **Done when:**
  - `db:migrate` and `db:check` work on SQL Server 2025
  - All `CHECK` constraints and the filtered index from §3.3 exist

### S-06 Login API with tests: the example to copy

- **Day:** 2 · **Needs:** S-04, S-05
- **Feature:** FR-06 Login and roles
- **Unblocks:** M1-03, M2-02, M3-03, M3-04, M4-02, M4-03, M5-02, M5-04, M5-05
- **Read:** SPEC §9, §8.3 Auth, §3.10 Other; backend §2.9, §4
- **Folders:** `apps/api/src/auth/`, `apps/api/src/modules/auth/`, `apps/api/src/modules/users/`, `apps/api/src/middleware/`, `apps/api/tests/`
- **Endpoints:** `POST /auth/signup`, `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`
- **Tests:** T-AUTH-3, T-AUTH-5, T-AUTH-6
- **Not included:** Password reset, refresh tokens, email verification
- **Done when:**
  - Test setup only accepts `event_portal_test` on `localhost`, or CI's own container
  - Factories, `as(user)` and `expectCountersConsistent` are ready for everyone
  - All four endpoints work; `authenticate` and `requireRole` protect the rest
  - Route, service, data access and tests are as clean as you want everyone's code to be

### S-07 Empty web project

- **Day:** 2 · **Needs:** S-03
- **Feature:** Foundation
- **Unblocks:** M1-02, M1-03, M3-01, M3-02, M4-04, M5-01, M5-03
- **Read:** SPEC §5, §10.2–10.4
- **Folders:** `apps/web/` (`app/`, `config/`, `main.tsx`, Vite config), `apps/web/src/shared/api/`
- **Not included:** Styling, layout and navigation (M3-02), shared components (M5-03), session logic (M1-03)
- **Done when:**
  - Every route from SPEC §5 shows an empty page with its title; standard MUI theme
  - `httpClient` returns `ApiError`; `queryKeys` match SPEC §10.3
  - A render error shows a plain fallback page (tested in M5-01)

## M1: Platform and Auth

### M1-01 Azure, Brevo and Gmail accounts *(by hand, no AI)*

- **Day:** 1 · **Needs:** nothing
- **Feature:** Delivery · FR-09 Emails
- **Unblocks:** M1-02
- **Read:** SPEC §15, §17 Q8–Q9; backend §3.7; `docs/security.md` §1
- **Folders:** none (no code)
- **Not included:** Putting any of these values in the repo or in `.env`
- **Done when:**
  - Azure SQL tier and access confirmed (Q9)
  - Brevo sender verified, SMTP key created; Gmail app password created, or Q8 answered "no"
  - One backup person has the same access; secrets are in the password manager

### M1-02 First deployment and hosting decision *(Azure part by hand)*

- **Day:** 2 · **Needs:** M1-01, S-04, S-05, S-07
- **Feature:** Delivery
- **Unblocks:** M1-06
- **Read:** SPEC §6, §15; backend §2.10, §5.2; `docs/security.md` §1
- **Folders:** `.github/workflows/deploy.yml`, `staticwebapp.config.json`, API packaging
- **Not included:** Demo data (M1-06)
- **Done when:**
  - `/health` on App Service reaches Azure SQL; migrations ran through `start.sh`
  - One test email arrived through Brevo
  - Pushing to `main` deploys; the first `dev` → `main` release is done
  - Decision recorded: Azure, or the Docker Compose fallback (task C-01)

### M1-03 Session logic (web)

- **Day:** 3 · **Needs:** S-06, S-07, M5-01
- **Feature:** FR-06 Login and roles
- **Unblocks:** M1-04, M1-05, M3-02
- **Read:** SPEC FR-06, §9, §10.3; backend §4.4
- **Folders:** `apps/web/src/features/auth/` except the pages, `apps/web/src/shared/api/`
- **Tests:** T-AUTH-1, T-AUTH-2, T-AUTH-4
- **Not included:** Login and signup pages (M1-04)
- **Done when:**
  - Token storage, session restore, logout and expired sessions work
  - `RequireAuth` and `RequireRole` protect all routes in SPEC §5

### M1-04 Login and signup pages

- **Day:** 3 · **Needs:** M1-03
- **Feature:** FR-06 Login and roles
- **Unblocks:** M1-07
- **Needs design:** D-02 Login and signup
- **Read:** SPEC FR-06, §3.10 Other
- **Folders:** `apps/web/src/features/auth/LoginPage.tsx`, `apps/web/src/features/auth/SignupPage.tsx`
- **Tests:** T-AUTH-7
- **Done when:**
  - Both work against the real API, for both roles
  - A failed login shows the generic message and stays on the page

### M1-05 User change and several tabs

- **Day:** 4 · **Needs:** M1-03, M4-04
- **Feature:** FR-06 Login and roles · FR-04 Registration
- **Unblocks:** M1-07
- **Read:** SPEC FR-04 "Draft privacy", FR-06 "Several tabs"; backend §4.4; ADR-009
- **Folders:** `apps/web/src/features/auth/`; `apps/web/src/features/registrations/draftStorage.ts` together with M4
- **Tests:** T-AUTH-8
- **Done when:**
  - User A's draft is never shown to user B, in all three cases of the test

### M1-06 Final deployment with demo data *(by hand)*

- **Day:** 6 · **Needs:** M1-02, M3-09, M5-02, M5-09
- **Feature:** Delivery
- **Unblocks:** M1-08
- **Read:** SPEC §15; database design §3.9
- **Folders:** App Service settings (no code)
- **Not included:** Running the seed with an AI tool
- **Done when:**
  - `dev` is merged into `main` and deployed; demo data loaded once; temporary firewall rule removed
  - `EMAIL_OVERRIDE_TO` is set; real emails arrive through Brevo, and through Gmail with Brevo switched off

### M1-07 README, ADR check and FR-06 acceptance

- **Day:** 6 · **Needs:** M1-04, M1-05
- **Feature:** FR-06 Login and roles · Delivery
- **Unblocks:** M1-08
- **Read:** SPEC FR-06, §18; `docs/ADRs.md`
- **Folders:** `README.md`, `docs/ADRs.md`, `docs/acceptance-checklist.md` (FR-06)
- **Done when:**
  - README covers everything listed in SPEC §18
  - ADRs match the code; known limitations listed
  - Every FR-06 criterion checked by hand; login pages work at 360, 768 and 1280 px and by keyboard only

### M1-08 Submission

- **Day:** 7 · **Needs:** M1-06, M1-07, M2-08, M3-10, M4-12, M5-10, M5-11
- **Feature:** Delivery
- **Unblocks:** nothing
- **Read:** SPEC §18
- **Folders:** release tag
- **Not included:** New features
- **Done when:**
  - Every box in SPEC §18 is ticked
  - Demo video is at most 15 minutes and every member presents; it shows an email arriving

## M2: Event Management

### M2-01 Event schemas and mock handlers

- **Day:** 2 · **Needs:** S-03 (schemas), M5-01 (mock handlers)
- **Feature:** FR-03 Event management
- **Unblocks:** M2-02, M3-04
- **Two PRs:** first the schemas, then the mock handlers. API tasks that need M2-01 only wait for the schemas.
- **Read:** SPEC §3.10 Event, §8.3 Events
- **Folders:** `packages/shared/src/schemas/event.ts`, MSW handlers for the event write endpoints
- **Tests:** T-EVT-3
- **Done when:**
  - Create, update, cancel, list-query and preview schemas follow §3.10
  - Handlers return the DTO and error codes from the SPEC

### M2-02 Create and update events (API)

- **Day:** 3 · **Needs:** S-06, M2-01
- **Feature:** FR-03 Event management
- **Unblocks:** M2-03, M2-04, M2-05
- **Read:** SPEC §3.3, §3.8, §8.3; backend §2.6; database design §3.6
- **Folders:** `apps/api/src/modules/events/` except `events.query.ts`, `apps/api/tests/events.test.ts`
- **Endpoints:** `POST /events`, `PUT /events/:id`
- **Tests:** T-EVT-8 · API part of T-EVT-4
- **Not included:** Cancel and delete (M2-03), preview (M2-04)
- **Done when:**
  - Only the owner can update; a started event keeps its start time
  - Capacity can't go below the seats in use; expired requests don't count

### M2-03 Cancel and delete events (API)

- **Day:** 3 · **Needs:** M2-02
- **Feature:** FR-03 Event management
- **Unblocks:** M2-07, M3-09
- **Read:** SPEC §3.6, §3.8; database design §3.6 W6–W7
- **Folders:** `apps/api/src/modules/events/`
- **Endpoints:** `POST /events/:id/cancel`, `DELETE /events/:id`
- **Tests:** API part of T-EVT-5, T-EVT-9
- **Not included:** Un-cancelling an event
- **Done when:**
  - Cancel also cancels the registrations that hold a seat, in the same transaction
  - Delete is refused as described in §3.8

### M2-04 Time-change preview (API)

- **Day:** 4 · **Needs:** M2-02, M4-02
- **Feature:** FR-03 Event management · FR-08 Schedule conflicts
- **Unblocks:** M2-07, M3-09
- **Read:** SPEC FR-03 "Time change", §3.8; ADR-014
- **Folders:** `apps/api/src/modules/events/`
- **Endpoints:** `POST /events/:id/conflict-preview`
- **Tests:** API part of T-EVT-7
- **Done when:**
  - Returns how many participants would clash and changes nothing
  - A time change queues `EVENT_UPDATED` for everyone who holds a seat

### M2-05 Event form: create

- **Day:** 4 · **Needs:** M2-02, M5-03
- **Feature:** FR-03 Event management · FR-07 Approval
- **Unblocks:** M2-06
- **Needs design:** D-05 My Events, event form, and the cancel, delete and time-change dialogs
- **Read:** SPEC FR-03, §3.10; ADR-008
- **Folders:** `apps/web/src/features/events/EventForm.tsx`, `apps/web/src/shared/components/FormTextField.tsx`
- **Tests:** T-EVT-1, T-EVT-2
- **Done when:**
  - Organizer creates an event, incl. the "Requires approval" switch
  - Server validation errors appear on the right field

### M2-06 My Events and edit

- **Day:** 5 · **Needs:** M2-05, M3-04
- **Feature:** FR-03 Event management
- **Unblocks:** M2-07
- **Needs design:** D-05 My Events, event form, and the cancel, delete and time-change dialogs
- **Read:** SPEC FR-03, §3.8
- **Folders:** `apps/web/src/features/events/MyEventsPage.tsx`, `apps/web/src/features/events/EventForm.tsx`
- **Tests:** T-EVT-4, T-EVT-6
- **Done when:**
  - Table lists only own events (`owner=me`)
  - Form is prefilled; too low a capacity shows the server message

### M2-07 Cancel, delete and time-change dialogs

- **Day:** 5 · **Needs:** M2-03, M2-04, M2-06
- **Feature:** FR-03 Event management · FR-08 Schedule conflicts
- **Unblocks:** M2-08, M4-12, M5-11
- **Needs design:** D-05 My Events, event form, and the cancel, delete and time-change dialogs
- **Read:** SPEC FR-03
- **Folders:** `apps/web/src/features/events/`
- **Tests:** T-EVT-5, T-EVT-7, T-EVT-9
- **Done when:**
  - Dialogs name the consequences with real numbers; nothing changes before confirming
  - Blocked deletes are explained as in FR-03

### M2-08 FR-03 acceptance, responsive and accessibility pass

- **Day:** 6 · **Needs:** M2-07
- **Feature:** FR-03 Event management
- **Unblocks:** M1-08
- **Read:** SPEC FR-03, §10.3, §18 Per PR
- **Folders:** own files; `docs/acceptance-checklist.md` (FR-03)
- **Not included:** New features
- **Done when:**
  - Every FR-03 criterion checked by hand
  - Own pages work at 360, 768 and 1280 px and by keyboard only

## M3: Discovery and Notifications

### M3-01 List hooks and mock handlers

- **Day:** 2 · **Needs:** S-07, M5-01
- **Feature:** FR-02 Event list and details
- **Unblocks:** M3-05, M5-07
- **Read:** SPEC FR-02, §8.3 Events, §10.2
- **Folders:** `apps/web/src/shared/hooks/`, MSW handlers for `GET /events` and `GET /events/:id`
- **Not included:** Anything visible
- **Done when:**
  - `useDebounce` and `useUrlState` have unit tests and are ready for M5
  - Mock list supports search, filters, sort and paging

### M3-02 Layout and navigation

- **Day:** 3 · **Needs:** S-07, M1-03
- **Feature:** Foundation · FR-06 Login and roles
- **Unblocks:** M3-05, M5-07
- **Needs design:** D-01 Layout, navigation and shared components (dialogs, loading, empty and error states)
- **Read:** SPEC §5 common layout, FR-06 navigation, §10.2
- **Folders:** `apps/web/src/app/` (layout), `SearchInput`, `Pagination`, `FilterBar`
- **Not included:** Dark mode
- **Done when:**
  - Menu shows the right entries per role, on phone and desktop

### M3-03 Email outbox and worker

- **Day:** 2 · **Needs:** S-04, S-05, S-06
- **Feature:** FR-09 Emails
- **Unblocks:** M3-08
- **Read:** SPEC §3.9; backend §3; database design §3.6; ADR-015, ADR-016
- **Folders:** `apps/api/src/modules/notifications/`, `packages/shared/src/email/` (layout, time format, one template)
- **Tests:** T-MAIL-2, T-MAIL-3, T-MAIL-4
- **Not included:** Other templates (M3-08)
- **Done when:**
  - Retries, Gmail fallback, override and skip rules follow backend §3.4–3.5
  - **Mailpit check by M1:** the one template arrives and looks right

### M3-04 Event list and details (API)

- **Day:** 3 · **Needs:** S-06, M2-01, M4-02
- **Feature:** FR-02 Event list and details · FR-08 Schedule conflicts
- **Unblocks:** M2-06, M3-06, M3-07
- **Read:** SPEC FR-02, §3.3, §8.3; backend §2.6; database design §3.7
- **Folders:** `apps/api/src/modules/events/events.query.ts`, `events.mapper.ts`, read parts of `events.repository.ts`
- **Endpoints:** `GET /events`, `GET /events/:id`
- **Tests:** API part of T-LIST-2, T-LIST-3, T-LIST-5
- **Not included:** `hideConflicting` (stretch)
- **Done when:**
  - Every filter, sort and page size from the SPEC works
  - Participants also get `myRegistration` and `conflicts`

### M3-05 Event listing page

- **Day:** 4 · **Needs:** M3-01, M3-02, M5-03
- **Feature:** FR-02 Event list and details
- **Unblocks:** M3-06
- **Needs design:** D-03 Event list with filters
- **Read:** SPEC FR-02, §10.3
- **Folders:** `apps/web/src/features/events/EventListPage.tsx`, `StatusChip`
- **Tests:** T-LIST-1, T-LIST-3, T-LIST-5
- **Done when:**
  - Cards show every item from FR-02
  - Search, sort and page are in the URL and survive a refresh

### M3-06 Filters and empty state

- **Day:** 4 · **Needs:** M3-04, M3-05
- **Feature:** FR-02 Event list and details
- **Unblocks:** M3-10
- **Needs design:** D-03 Event list with filters
- **Read:** SPEC FR-02
- **Folders:** `apps/web/src/features/events/EventListPage.tsx`, `FilterBar`
- **Tests:** T-LIST-2, T-LIST-4
- **Done when:**
  - Filters combine; "Clear filters" resets them

### M3-07 Event details with conflict banner

- **Day:** 5 · **Needs:** M3-04, M5-03
- **Feature:** FR-02 Event list and details · FR-08 Schedule conflicts
- **Unblocks:** M3-10, M4-12, M5-11
- **Needs design:** D-04 Event details with conflict banner
- **Read:** SPEC FR-02, FR-08, §3.4
- **Folders:** `apps/web/src/features/events/EventDetailsPage.tsx`, `apps/web/src/features/events/components/ConflictBanner.tsx`
- **Tests:** T-CONF-5
- **Done when:**
  - Register is disabled with the reason whenever the participant isn't eligible
  - A cancelled event shows its reason

### M3-08 Remaining email templates

- **Day:** 4 · **Needs:** M3-03
- **Feature:** FR-09 Emails
- **Unblocks:** M3-09
- **Read:** SPEC §3.9, FR-09; backend §3.6
- **Folders:** `packages/shared/src/email/templates/`
- **Tests:** T-MAIL-5
- **Not included:** `EVENT_REMINDER` (stretch)
- **Done when:**
  - All eight mandatory emails exist in HTML and text, in the simple layout from backend §3.6
  - **Mailpit check by M1:** all eight look right

### M3-09 Email triggers everywhere

- **Day:** 5 · **Needs:** M2-03, M2-04, M3-08, M4-03, M4-05, M4-06
- **Feature:** FR-09 Emails
- **Unblocks:** M1-06, M3-10
- **Read:** SPEC §3.9; backend §3.2
- **Folders:** `apps/api/src/modules/notifications/`; the call sites together with their owners
- **Tests:** T-MAIL-1
- **Not included:** Emails that aren't in SPEC §3.9
- **Done when:**
  - Each action in SPEC §3.9 queues the right email in the same transaction; a rolled-back action queues none
  - **Mailpit check by M1:** each action sends the right email to the right person

### M3-10 FR-02 and FR-09 acceptance, responsive and accessibility pass

- **Day:** 6 · **Needs:** M3-06, M3-07, M3-09
- **Feature:** FR-02 Event list and details · FR-09 Emails
- **Unblocks:** M1-08
- **Read:** SPEC FR-02, FR-09, §10.3, §18 Per PR
- **Folders:** own files; `docs/acceptance-checklist.md` (FR-02, FR-09)
- **Not included:** New features
- **Done when:**
  - Every FR-02 and FR-09 criterion checked by hand (emails together with M1)
  - Own pages work at 360, 768 and 1280 px and by keyboard only

## M4: Registration, Approval and Conflicts

### M4-01 Registration schemas and mock handlers

- **Day:** 2 · **Needs:** S-03 (schemas), M5-01 (mock handlers)
- **Feature:** FR-04 Registration · FR-07 Approval
- **Unblocks:** M4-03, M4-04, M5-04
- **Two PRs:** first the schemas, then the mock handlers. API tasks that need M4-01 only wait for the schemas.
- **Read:** SPEC §3.10 Registration, §8.3 Registrations
- **Folders:** `packages/shared/src/schemas/registration.ts`, MSW handlers for register, approve, reject, cancel and `/me/registrations`
- **Tests:** T-REG-3
- **Done when:**
  - One schema per wizard step plus the full schema
  - Handlers return the DTO and error codes from the SPEC

### M4-02 Schedule conflict module

- **Day:** 2 · **Needs:** S-04, S-05, S-06
- **Feature:** FR-08 Schedule conflicts
- **Unblocks:** M2-04, M3-04, M4-03
- **Read:** SPEC §3.7; database design §3.7 (Q-CONF-1, Q-CONF-2); ADR-013
- **Folders:** `apps/api/src/modules/schedule/`
- **Not included:** Conflicts between organizers or rooms
- **Done when:**
  - `assertNoConflict` and `previewAffected` are merged by early Day 3: M2 and M3 need them
  - Back-to-back events don't conflict

### M4-03 Register for an event (API)

- **Day:** 3 · **Needs:** S-06, M4-01, M4-02
- **Feature:** FR-04 Registration · FR-07 Approval · FR-08 Schedule conflicts
- **Unblocks:** M3-09, M4-05, M4-06, M4-07, M4-09
- **Read:** SPEC §3.3–3.4; backend §2.6; database design §3.6 W1; ADR-006, ADR-012, ADR-013
- **Folders:** `apps/api/src/modules/registrations/registrations.service.ts` and its repository, `apps/api/tests/registrations.test.ts`, `conflicts.test.ts`
- **Endpoints:** `POST /events/:id/registrations`
- **Tests:** T-REG-5, T-APR-1, T-CONF-1, T-CONF-2 · API part of T-REG-4
- **Not included:** Waitlist
- **Done when:**
  - Lock order is user, then event, as in the database design
  - Every rule in SPEC §3.4 returns its own error code
  - Five parallel requests for one seat: exactly one succeeds

### M4-04 Wizard logic and draft storage

- **Day:** 3 · **Needs:** S-07, M4-01
- **Feature:** FR-04 Registration
- **Unblocks:** M1-05, M4-08
- **Read:** SPEC FR-04, §3.10; ADR-008
- **Folders:** `apps/web/src/features/registrations/draftStorage.ts`, wizard form hook
- **Not included:** Anything visible (M4-08), clearing drafts on user change (M1-05)
- **Done when:**
  - Drafts are stored per user and event and survive a refresh
  - Step order, validation per step and prefilled profile values have unit tests

### M4-05 Approve and reject (API)

- **Day:** 4 · **Needs:** M4-03
- **Feature:** FR-07 Approval · FR-08 Schedule conflicts
- **Unblocks:** M3-09, M4-11, M5-08
- **Read:** SPEC §3.5; database design §3.6 W2–W3; ADR-011
- **Folders:** `apps/api/src/modules/registrations/approvals.service.ts`, `apps/api/tests/approvals.test.ts`
- **Endpoints:** `POST /registrations/:id/approve`, `POST /registrations/:id/reject`
- **Tests:** T-APR-2, T-APR-4, T-CONF-4 · API part of T-APR-3
- **Not included:** Bulk approve (stretch)
- **Done when:**
  - Data that can change is read only after the lock
  - A clash on approve returns `EVENT_TIME_CONFLICT`

### M4-06 Cancel, withdraw and register again (API)

- **Day:** 4 · **Needs:** M4-03
- **Feature:** X-01 to X-03 My Registrations · FR-05 Registration management
- **Unblocks:** M3-09, M4-10, M4-11, M5-08
- **Read:** SPEC §3.6, X-02, X-03; database design §3.6 W4
- **Folders:** `apps/api/src/modules/registrations/registrations.service.ts`
- **Endpoints:** `POST /registrations/:id/cancel`
- **Tests:** T-RM-3 · API part of T-RM-1
- **Done when:**
  - Participant withdraws or cancels; organizer cancels approved rows; everyone else is refused
  - Registering again reuses the same row

### M4-07 My Registrations (API)

- **Day:** 4 · **Needs:** M4-03
- **Feature:** X-01 to X-03 My Registrations
- **Unblocks:** M4-10
- **Read:** SPEC X-01, §8.3 Registrations
- **Folders:** `apps/api/src/modules/registrations/` (`listMine`)
- **Endpoints:** `GET /me/registrations`
- **Done when:**
  - Each of the four tabs returns the right rows; expired requests appear under Closed

### M4-08 Registration wizard: steps

- **Day:** 4 · **Needs:** M4-04, M5-03
- **Feature:** FR-04 Registration
- **Unblocks:** M4-09
- **Needs design:** D-06 Registration wizard (four steps, success screen)
- **Read:** SPEC FR-04, §3.10
- **Folders:** `apps/web/src/features/registrations/RegistrationWizard/`
- **Tests:** T-REG-1, T-REG-2
- **Done when:**
  - Four steps; values survive Back and a refresh

### M4-09 Registration wizard: submit

- **Day:** 5 · **Needs:** M4-03, M4-08
- **Feature:** FR-04 Registration
- **Unblocks:** M4-12
- **Needs design:** D-06 Registration wizard (four steps, success screen)
- **Read:** SPEC FR-04
- **Folders:** `apps/web/src/features/registrations/RegistrationWizard/`
- **Tests:** T-REG-4, T-REG-6
- **Done when:**
  - Success screen differs for approved and pending
  - Each server error in FR-04 has its message

### M4-10 My Registrations page

- **Day:** 5 · **Needs:** M4-06, M4-07, M5-03
- **Feature:** X-01 to X-03 My Registrations
- **Unblocks:** M4-12, M5-11
- **Needs design:** D-07 My Registrations
- **Read:** SPEC X-01 to X-03
- **Folders:** `apps/web/src/features/registrations/MyRegistrationsPage.tsx`
- **Not included:** Calendar view (stretch)
- **Done when:**
  - Four tabs; withdraw, cancel and register again each ask for confirmation

### M4-11 Concurrency tests

- **Day:** 5 · **Needs:** M4-05, M4-06
- **Feature:** FR-07 Approval · FR-08 Schedule conflicts
- **Unblocks:** M4-12
- **Read:** database design §3.6; backend §2.9
- **Folders:** `apps/api/tests/concurrency.test.ts`
- **Tests:** T-CONF-3, T-APR-6
- **Done when:**
  - Races are repeated and end with counters that match the rows

### M4-12 FR-04 and FR-08 acceptance, responsive and accessibility pass

- **Day:** 6 · **Needs:** M2-07, M3-07, M4-09, M4-10, M4-11
- **Feature:** FR-04 Registration · FR-08 Schedule conflicts · X-01 to X-03 My Registrations
- **Unblocks:** M1-08
- **Read:** SPEC FR-04, FR-08, X-01 to X-03, §18 Per PR
- **Folders:** own files; `docs/acceptance-checklist.md` (FR-04, FR-08)
- **Not included:** New features
- **Done when:**
  - Every FR-04, FR-08 and X-01 to X-03 criterion checked by hand
  - Own pages work at 360, 768 and 1280 px and by keyboard only

## M5: Registration Management and Dashboard

### M5-01 Mock API (MSW) and web test setup

- **Day:** 2 · **Needs:** S-03, S-07
- **Feature:** Foundation
- **Unblocks:** M1-03, M2-01, M3-01, M4-01, M5-03
- **Read:** SPEC §10.2, §12.1; backend §1.1
- **Folders:** `apps/web/src/test/`
- **Tests:** T-ERR-2
- **Not included:** Handlers for other members' endpoints
- **Done when:**
  - `VITE_USE_MSW=true` runs the web app without the API
  - One handler file per feature, combined in `handlers.ts`, so nobody edits the same file
  - `renderWithProviders` and factories work in an example test

### M5-02 Seed data

- **Day:** 2 · **Needs:** S-05, S-06
- **Feature:** Foundation
- **Unblocks:** M1-06
- **Read:** database design §3.9 "Seed design"; SPEC §9 Demo accounts
- **Folders:** `apps/api/prisma/seed.ts`
- **Not included:** Seeding Azure (M1-06)
- **Done when:**
  - `db:seed` and `db:reset` work and match the seed design
  - The seed refuses a non-empty `users` table; `db:check` finds no drift

### M5-03 Shared components

- **Day:** 3 · **Needs:** S-07, M5-01
- **Feature:** Foundation
- **Unblocks:** M2-05, M3-05, M3-07, M4-08, M4-10, M5-07, M5-09
- **Needs design:** D-01 Layout, navigation and shared components (dialogs, loading, empty and error states)
- **Read:** SPEC §10.2–10.3
- **Folders:** `apps/web/src/shared/components/` (`ConfirmDialog`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `RegistrationStatusChip`, `StatCard`, `PageHeader`), `useNotify`, `useConfirm`
- **Tests:** T-ERR-1
- **Done when:**
  - Everyone can use them from Day 4
  - A failed request shows an error with Retry; a failed change shows a snackbar

### M5-04 Registrations of an event (API)

- **Day:** 3 · **Needs:** S-06, M4-01
- **Feature:** FR-05 Registration management
- **Unblocks:** M5-06, M5-07
- **Read:** SPEC FR-05, §8.3; database design §3.7 Q4
- **Folders:** `apps/api/src/modules/registrations/` (`listForEvent`, repository query), its MSW handler
- **Endpoints:** `GET /events/:id/registrations`
- **Tests:** T-RM-2 · API part of T-RM-5, T-RM-6
- **Done when:**
  - Search, sort, paging and the status filter work on the effective status

### M5-05 Dashboard (API)

- **Day:** 3 · **Needs:** S-06
- **Feature:** FR-01 Dashboard
- **Unblocks:** M5-09
- **Read:** SPEC FR-01, §8.3 Dashboard; database design §3.8
- **Folders:** `apps/api/src/modules/dashboard/`, its MSW handler
- **Endpoints:** `GET /dashboard`
- **Tests:** API part of T-DASH-1
- **Done when:**
  - Both roles get the response from SPEC §8.3, using queries D1–D8

### M5-06 CSV export (API)

- **Day:** 4 · **Needs:** M5-04
- **Feature:** FR-05 Registration management
- **Unblocks:** M5-10
- **Read:** SPEC FR-05 "Export CSV"
- **Folders:** `apps/api/src/modules/registrations/registrations.csv.ts`, `packages/shared/src/domain/csv.ts`
- **Endpoints:** `GET /events/:id/registrations/export`
- **Tests:** T-RM-4
- **Not included:** Excel or PDF export
- **Done when:**
  - Exports every row of the current tab and search, with the columns in FR-05
  - Cells that look like formulas are neutralised; expired requests show `EXPIRED`

### M5-07 Registration management page

- **Day:** 4 · **Needs:** M3-01, M3-02, M5-03, M5-04
- **Feature:** FR-05 Registration management
- **Unblocks:** M5-08
- **Needs design:** D-08 Registration management and approval queue
- **Read:** SPEC FR-05
- **Folders:** `apps/web/src/features/registrations/ManageRegistrationsPage.tsx`
- **Tests:** T-RM-5, T-RM-6
- **Done when:**
  - Six tabs with counts; table columns as in FR-05
  - Export button downloads the current tab and search

### M5-08 Approval queue and organizer cancel

- **Day:** 5 · **Needs:** M4-05, M4-06, M5-07
- **Feature:** FR-05 Registration management · FR-07 Approval
- **Unblocks:** M5-10, M5-11
- **Needs design:** D-08 Registration management and approval queue
- **Read:** SPEC FR-05, FR-07, §3.5–3.6
- **Folders:** `apps/web/src/features/registrations/`, `apps/web/src/shared/components/ReasonDialog.tsx`
- **Tests:** T-APR-3, T-APR-5, T-RM-1
- **Not included:** Bulk approve (stretch)
- **Done when:**
  - Approve and reject from the Pending tab, cancel from the Approved tab; rows move and counts update
  - Rejecting needs a reason

### M5-09 Dashboards

- **Day:** 5 · **Needs:** M5-03, M5-05
- **Feature:** FR-01 Dashboard
- **Unblocks:** M1-06, M5-10
- **Needs design:** D-09 Organizer and participant dashboards
- **Read:** SPEC FR-01
- **Folders:** `apps/web/src/features/dashboard/`
- **Tests:** T-DASH-1
- **Not included:** Extra charts
- **Done when:**
  - Cards, three charts and lists for organizers; cards and list for participants
  - Every widget has its own loading, empty and error state

### M5-10 FR-01, FR-05 and FR-07 acceptance, responsive and accessibility pass

- **Day:** 6 · **Needs:** M5-06, M5-08, M5-09
- **Feature:** FR-01 Dashboard · FR-05 Registration management · FR-07 Approval
- **Unblocks:** M1-08
- **Read:** SPEC FR-01, FR-05, FR-07, §18 Per PR
- **Folders:** own files; `docs/acceptance-checklist.md` (FR-01, FR-05, FR-07)
- **Not included:** New features
- **Done when:**
  - Every FR-01, FR-05 and FR-07 criterion checked by hand
  - Own pages work at 360, 768 and 1280 px and by keyboard only

### M5-11 User guide

- **Day:** 6 · **Needs:** M2-07, M3-07, M4-10, M5-08
- **Feature:** Delivery
- **Unblocks:** M1-08
- **Read:** SPEC §18
- **Folders:** `docs/user-guide.md`
- **Done when:**
  - Screenshots per role, incl. the approval and conflict flows
  - Uses demo accounts only, no real data

## Only if needed

| ID | Task | Starts when |
|---|---|---|
| C-01 | Full-stack `docker-compose.yml` for the demo (M1; SPEC §6) | The hosting check in M1-02 fails |

## Do not start: stretch goals

Only after every box in SPEC §18 is ticked, and only when M1 opens an issue for it. This holds for AI tools too.

Dark/light theme · calendar view · optimistic updates · Playwright tests · full-stack Docker Compose (unless C-01 applies) · lazy loading of routes · 24 h reminder email (`POST /internal/jobs/send-reminders`) · bulk approve · "Hide events that clash with my schedule" filter

Out of scope entirely: SPEC §1.5.
