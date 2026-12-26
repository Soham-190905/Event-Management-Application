# Database Design

|  |  |
|---|---|
| **Status** | Draft v0.6 — for team review |
| **Implements** | `SPEC.md` §3 (Domain Rules), §7 (Data Model) |
| **Covers** | Azure SQL Database (SQL Server engine) + Prisma 7 (the decided backend, ADR-002) |

**Changes in v0.3:** the json-server `db.json` track is removed; MySQL + Prisma is the only data layer.

**Changes in v0.4:** JWT is the only authentication (ADR-003), so `users.password_hash` is now **required**.

**Changes in v0.6:** the database is **Azure SQL Database**, not MySQL. Tables and rules are the same, except that search now tells accents apart (§3.1). What changed is how they are built:

- Prisma has no enums or JSON type for SQL Server: these columns are strings with `CHECK` constraints (§3.4).
- All text is `NVARCHAR`. `dedupe_key` uses a filtered unique index. Foreign keys to `users` use `NO ACTION`, except the email recipient.
- Row locks use `WITH (UPDLOCK, ROWLOCK)`. Transactions run at `READ COMMITTED` with row versioning (§3.6).
- A deadlock inside raw SQL arrives as Prisma `P2010`, not `P2034`; the retry checks for both (§3.6).
- The schema, constraints, queries and concurrency outcomes were tested on SQL Server 2022 and 2025 with Prisma 7.10. Azure itself is checked on Day 2.
- Cancelling an ongoing event leaves expired requests alone, as the SPEC says (W6). New dashboard queries D7 and D8. `FAILED` emails are deleted after 30 days too. `db:reset` also generates the Prisma client (§3.9). Loading demo data on Azure is described, and the seed refuses a non-empty database (§3.9). Local development uses the SQL Server 2025 installed on each laptop, and M5 writes the seed (§3.9).

**Changes in v0.5:** expired pending requests hold no seat in any query.

- `chk_events_seat_counters` relaxed to `approved_count <= capacity`; the pending part is enforced by W1 and W5 (INV-4).
- W5, the "has seats" filter, `availableSeats`, the registration list (Q4) and dashboard D2 ignore expired requests.
- D1 returns `total_registrations`. W3 now shows the user-row lock it already relied on.
- W2–W4 no longer act on data read before the lock: the transaction starts with the user lock, and W4 reads the previous status with a row lock (§3.6).

**Changes in v0.2:**

- Registration statuses are now `PENDING / APPROVED / REJECTED / CANCELLED`.
- `events` gains `requires_approval`. The single seat counter is split into `approved_count` and `pending_count`.
- Registrations gain decision fields. Users gain `time_zone`.
- New `email_outbox` table.
- New write paths for approve/reject, a user-row lock, and the schedule-conflict queries.

## Contents

1. Design principles
2. Conceptual model
3. Azure SQL + Prisma
4. Changes vs earlier versions

## 1. Design principles

| # | Principle | Why |
|---|---|---|
| P1 | **camelCase in the API and Prisma, snake_case columns in the database** (mapped with `@map`/`@@map`) | Idiomatic on both sides; raw SQL reads naturally |
| P2 | **UUID string IDs** (`NCHAR(36)`) | IDs can't be guessed; seed data and test fixtures can create IDs offline |
| P3 | **UTC everywhere** in storage. The application passes `now` into queries and never uses the database clock (`CURRENT_TIMESTAMP`) in business logic | Tests can freeze time; no dependence on the server's time zone |
| P4 | **Derived, not stored:** event status (from dates + `cancelledAt`) and `EXPIRED` (from `PENDING` + event start) | They can't go stale |
| P5 | **Seat counters are stored** (`approvedCount`, `pendingCount`) and changed only inside the transaction that changes registrations | Atomic seat checks, simple filters and dashboard sums |
| P6 | **One registration row per (event, user)**. Status changes in place. | A unique constraint enforces "no duplicates" while allowing re-registration and keeping the rejection history |
| P7 | **Registrations snapshot participant details** | Organizers see what was submitted for *that* event |
| P8 | **The database is the last line of defence**: constraints back up every service rule | A service bug can't silently corrupt data |
| P9 | **Side effects go through an outbox**: emails are rows written in the same transaction as the change | No email for a rolled-back action; no lost email for a committed one |
| P10 | **Fixed lock order: user row → event row** | Conflict rule (per user) and capacity rule (per event) can't deadlock each other. Remaining rare deadlocks are retried once (§3.6) |

## 2. Conceptual model

```mermaid
erDiagram
  USERS ||--o{ EVENTS : "organizes (role=ORGANIZER)"
  USERS ||--o{ REGISTRATIONS : "registers (role=PARTICIPANT)"
  EVENTS ||--o{ REGISTRATIONS : "has"
  USERS |o--o{ REGISTRATIONS : "decided by / cancelled by"
  USERS |o--o{ EMAIL_OUTBOX : "recipient"
  USERS {
    nchar36 id PK
    nvarchar email UK
    nvarchar password_hash "bcrypt hash, required"
    nvarchar role "ORGANIZER | PARTICIPANT"
    nvarchar name
    nvarchar time_zone "IANA, default UTC"
  }
  EVENTS {
    nchar36 id PK
    nchar36 organizer_id FK
    nvarchar name
    nvarchar category "CHECK list"
    datetime2 start_at "UTC"
    datetime2 end_at "UTC"
    int capacity
    bit requires_approval
    int approved_count "counter"
    int pending_count "counter"
    datetime2 cancelled_at "null = not cancelled"
  }
  REGISTRATIONS {
    nchar36 id PK
    nchar36 event_id FK
    nchar36 user_id FK
    nvarchar status "PENDING | APPROVED | REJECTED | CANCELLED"
    nvarchar full_name "snapshot"
    datetime2 registered_at
    datetime2 decided_at
    nchar36 decided_by_id FK
    nvarchar rejection_reason
    datetime2 cancelled_at
    nchar36 cancelled_by_id FK
    nvarchar cancel_reason "CHECK list"
  }
  EMAIL_OUTBOX {
    nchar36 id PK
    nvarchar type "CHECK list"
    nvarchar recipient_email
    nchar36 recipient_user_id FK
    nvarchar payload "JSON text"
    nvarchar dedupe_key UK
    nvarchar status "PENDING | SENDING | SENT | FAILED | SKIPPED"
    int attempts
    datetime2 next_attempt_at
  }
```

**Cardinality rules**

- An event has exactly one organizer; an organizer has 0..N events.
- A (participant, event) pair has **at most one** registration row.
- A registration may record who decided it (organizer) and who cancelled it (participant or organizer).
- An outbox row belongs to at most one user (recipient). It keeps the email address too, so it can be sent even without a user link.

**Enums** (defined once in `packages/shared/src/enums.ts`; the database repeats the stored ones as `CHECK` lists, §3.4)

| Enum | Values |
|---|---|
| `Role` | `ORGANIZER`, `PARTICIPANT` |
| `EventCategory` | `CONFERENCE`, `WORKSHOP`, `MEETUP`, `WEBINAR`, `HACKATHON`, `SEMINAR`, `SOCIAL`, `OTHER` |
| `EventStatus` *(derived)* | `UPCOMING`, `ONGOING`, `COMPLETED`, `CANCELLED` |
| `RegistrationStatus` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` |
| `EffectiveRegistrationStatus` *(derived)* | `RegistrationStatus` ∪ `EXPIRED` |
| `CancelReason` | `BY_PARTICIPANT`, `BY_ORGANIZER`, `EVENT_CANCELLED` |
| `ReferralSource` | `SOCIAL_MEDIA`, `FRIEND_COLLEAGUE`, `EMAIL`, `WEBSITE`, `COLLEGE_COMPANY`, `OTHER` |
| `EmailType` | `REGISTRATION_RECEIVED`, `NEW_REGISTRATION_REQUEST`, `REGISTRATION_CONFIRMED`, `REGISTRATION_APPROVED`, `REGISTRATION_REJECTED`, `REGISTRATION_CANCELLED`, `EVENT_CANCELLED`, `EVENT_UPDATED`, `EVENT_REMINDER` |
| `OutboxStatus` | `PENDING`, `SENDING`, `SENT`, `FAILED`, `SKIPPED` |

**Derived registration status**

```text
effectiveStatus = (status = PENDING AND now >= event.startAt) ? EXPIRED : status
holdsSeat       = status = APPROVED OR (status = PENDING AND now < event.startAt)
```

## 3. Azure SQL + Prisma

### 3.1 Conventions

| Item | Convention |
|---|---|
| Engine / collation | Azure SQL Database · `SQL_Latin1_General_CP1_CI_AS`, the default on Azure and in the SQL Server container. Case-insensitive `LIKE` and email uniqueness; accents do count ("Jose" doesn't find "José") |
| Text | **Always `NVARCHAR`/`NCHAR`**, IDs included. Prisma sends string parameters as `NVARCHAR`; a `VARCHAR` column would be converted on every comparison, which can turn an index seek into a scan and lock more rows. It also stores Hindi text and emoji |
| Enums | `NVARCHAR(32)` + `CHECK (… IN (…))`. Prisma returns plain strings; the mappers type them with the enums from `packages/shared` |
| Tables / columns | plural snake_case tables via `@@map`; snake_case columns via `@map`; Prisma fields camelCase |
| PK | `id NCHAR(36)` UUID v4 (`@default(uuid())`) |
| Timestamps | `DATETIME2` UTC; `created_at`, `updated_at` everywhere. Raw `INSERT`s must set `created_at` themselves: the column default uses the server's local clock, which is only UTC on Azure and in the container |
| Constraint names | `<table>_<cols>_key` (unique), `<table>_<cols>_idx` (index), `chk_<table>_<rule>` (check), `<table>_<col>_fkey` (FK) |

> **Prisma version note.** The design uses **Prisma 7** (tested with 7.10); pin the major on Day 2. The connection URL lives in `prisma.config.ts`, and the client needs the `@prisma/adapter-mssql` driver adapter (backend doc §2.6). `migrate reset` no longer runs the seed, and `migrate dev` no longer runs `prisma generate`; the scripts in §3.9 do both.


### 3.2 Prisma schema (`apps/api/prisma/schema.prisma`)

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}

datasource db {
  provider = "sqlserver"
}

model User {
  id           String   @id @default(uuid()) @db.NChar(36)
  name         String   @db.NVarChar(100)
  email        String   @unique(map: "users_email_key") @db.NVarChar(255)
  passwordHash String   @map("password_hash") @db.NVarChar(255) // bcryptjs hash (60 chars); never selected outside the users repository
  role         String   @db.NVarChar(32) // Role
  phone        String?  @db.NVarChar(20)
  organization String?  @db.NVarChar(150)
  designation  String?  @db.NVarChar(100)
  timeZone     String   @default("UTC") @map("time_zone") @db.NVarChar(64)
  createdAt    DateTime @default(now()) @map("created_at")
  updatedAt    DateTime @updatedAt @map("updated_at")

  organizedEvents        Event[]        @relation("EventOrganizer")
  registrations          Registration[] @relation("RegistrationUser")
  decidedRegistrations   Registration[] @relation("RegistrationDecidedBy")
  cancelledRegistrations Registration[] @relation("RegistrationCancelledBy")
  emails                 EmailOutbox[]

  @@map("users")
}

model Event {
  id                 String    @id @default(uuid()) @db.NChar(36)
  organizerId        String    @map("organizer_id") @db.NChar(36)
  name               String    @db.NVarChar(100)
  description        String    @db.NVarChar(Max)
  category           String    @db.NVarChar(32) // EventCategory
  venue              String    @db.NVarChar(200)
  startAt            DateTime  @map("start_at")
  endAt              DateTime  @map("end_at")
  capacity           Int
  requiresApproval   Boolean   @default(false) @map("requires_approval")
  approvedCount      Int       @default(0) @map("approved_count")
  pendingCount       Int       @default(0) @map("pending_count")
  cancelledAt        DateTime? @map("cancelled_at")
  cancellationReason String?   @map("cancellation_reason") @db.NVarChar(300)
  createdAt          DateTime  @default(now()) @map("created_at")
  updatedAt          DateTime  @updatedAt @map("updated_at")

  organizer     User           @relation("EventOrganizer", fields: [organizerId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  registrations Registration[]

  @@index([organizerId, startAt], map: "events_organizer_id_start_at_idx")
  @@index([startAt, endAt], map: "events_start_at_end_at_idx")
  @@index([category, startAt], map: "events_category_start_at_idx")
  @@map("events")
}

model Registration {
  id      String @id @default(uuid()) @db.NChar(36)
  eventId String @map("event_id") @db.NChar(36)
  userId  String @map("user_id") @db.NChar(36)
  status  String @db.NVarChar(32) // RegistrationStatus

  // Snapshot of the participant's submitted details
  fullName              String  @map("full_name") @db.NVarChar(100)
  email                 String  @db.NVarChar(255)
  phone                 String  @db.NVarChar(20)
  organization          String  @db.NVarChar(150)
  designation           String  @db.NVarChar(100)
  dietaryRequirements   String? @map("dietary_requirements") @db.NVarChar(300)
  accessibilityNeeds    String? @map("accessibility_needs") @db.NVarChar(300)
  emergencyContactName  String? @map("emergency_contact_name") @db.NVarChar(100)
  emergencyContactPhone String? @map("emergency_contact_phone") @db.NVarChar(20)
  referralSource        String? @map("referral_source") @db.NVarChar(32) // ReferralSource
  notes                 String? @db.NVarChar(500)
  consentAccepted       Boolean @map("consent_accepted")

  registeredAt    DateTime  @map("registered_at")
  decidedAt       DateTime? @map("decided_at") // approve/reject time; = registeredAt for auto-approved
  decidedById     String?   @map("decided_by_id") @db.NChar(36) // null for auto-approved
  rejectionReason String?   @map("rejection_reason") @db.NVarChar(300)
  cancelledAt     DateTime? @map("cancelled_at")
  cancelledById   String?   @map("cancelled_by_id") @db.NChar(36)
  cancelReason    String?   @map("cancel_reason") @db.NVarChar(32) // CancelReason
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  event       Event @relation(fields: [eventId], references: [id], onDelete: Cascade, onUpdate: NoAction)
  user        User  @relation("RegistrationUser", fields: [userId], references: [id], onDelete: NoAction, onUpdate: NoAction)
  decidedBy   User? @relation("RegistrationDecidedBy", fields: [decidedById], references: [id], onDelete: NoAction, onUpdate: NoAction)
  cancelledBy User? @relation("RegistrationCancelledBy", fields: [cancelledById], references: [id], onDelete: NoAction, onUpdate: NoAction)

  @@unique([eventId, userId], map: "registrations_event_id_user_id_key")
  @@index([eventId, status, registeredAt], map: "registrations_event_id_status_registered_at_idx")
  @@index([userId, status], map: "registrations_user_id_status_idx")
  @@map("registrations")
}

model EmailOutbox {
  id              String    @id @default(uuid()) @db.NChar(36)
  type            String    @db.NVarChar(32) // EmailType
  recipientEmail  String    @map("recipient_email") @db.NVarChar(255)
  recipientUserId String?   @map("recipient_user_id") @db.NChar(36)
  payload         String    @db.NVarChar(Max) // template data (event summary, names, reason, links)
  dedupeKey       String?   @unique(map: "email_outbox_dedupe_key_key") @map("dedupe_key") @db.NVarChar(191) // filtered unique index, §3.4
  status          String    @default("PENDING") @db.NVarChar(32) // OutboxStatus
  attempts        Int       @default(0)
  nextAttemptAt   DateTime  @map("next_attempt_at")
  lockedAt        DateTime? @map("locked_at")
  provider        String?   @db.NVarChar(20) // 'brevo' | 'gmail' | 'mailpit' | 'memory'
  lastError       String?   @map("last_error") @db.NVarChar(500)
  sentAt          DateTime? @map("sent_at")
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")

  recipient User? @relation(fields: [recipientUserId], references: [id], onDelete: SetNull, onUpdate: NoAction)

  @@index([status, nextAttemptAt], map: "email_outbox_status_next_attempt_at_idx")
  @@map("email_outbox")
}
```

`onUpdate: NoAction` is set on every relation because Prisma defaults to `ON UPDATE CASCADE`, and SQL Server rejects tables that can be reached by more than one cascade path. For the same reason only two cascades remain: event → registrations and user → outbox recipient. The app never deletes users or changes IDs.

### 3.3 Resulting DDL (for review; Prisma generates it)

```sql
CREATE TABLE users (
    id NCHAR(36) NOT NULL,
    name NVARCHAR(100) NOT NULL,
    email NVARCHAR(255) NOT NULL,
    password_hash NVARCHAR(255) NOT NULL,
    role NVARCHAR(32) NOT NULL,
    phone NVARCHAR(20),
    organization NVARCHAR(150),
    designation NVARCHAR(100),
    time_zone NVARCHAR(64) NOT NULL CONSTRAINT users_time_zone_df DEFAULT 'UTC',
    created_at DATETIME2 NOT NULL CONSTRAINT users_created_at_df DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME2 NOT NULL,
    CONSTRAINT users_pkey PRIMARY KEY CLUSTERED (id),
    CONSTRAINT users_email_key UNIQUE NONCLUSTERED (email)
);

CREATE TABLE events (
    id NCHAR(36) NOT NULL,
    organizer_id NCHAR(36) NOT NULL,
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(max) NOT NULL,
    category NVARCHAR(32) NOT NULL,
    venue NVARCHAR(200) NOT NULL,
    start_at DATETIME2 NOT NULL,
    end_at DATETIME2 NOT NULL,
    capacity INT NOT NULL,
    requires_approval BIT NOT NULL CONSTRAINT events_requires_approval_df DEFAULT 0,
    approved_count INT NOT NULL CONSTRAINT events_approved_count_df DEFAULT 0,
    pending_count INT NOT NULL CONSTRAINT events_pending_count_df DEFAULT 0,
    cancelled_at DATETIME2,
    cancellation_reason NVARCHAR(300),
    created_at DATETIME2 NOT NULL CONSTRAINT events_created_at_df DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME2 NOT NULL,
    CONSTRAINT events_pkey PRIMARY KEY CLUSTERED (id)
);

CREATE TABLE registrations (
    id NCHAR(36) NOT NULL,
    event_id NCHAR(36) NOT NULL,
    user_id NCHAR(36) NOT NULL,
    status NVARCHAR(32) NOT NULL,
    full_name NVARCHAR(100) NOT NULL,
    email NVARCHAR(255) NOT NULL,
    phone NVARCHAR(20) NOT NULL,
    organization NVARCHAR(150) NOT NULL,
    designation NVARCHAR(100) NOT NULL,
    dietary_requirements NVARCHAR(300),
    accessibility_needs NVARCHAR(300),
    emergency_contact_name NVARCHAR(100),
    emergency_contact_phone NVARCHAR(20),
    referral_source NVARCHAR(32),
    notes NVARCHAR(500),
    consent_accepted BIT NOT NULL,
    registered_at DATETIME2 NOT NULL,
    decided_at DATETIME2,
    decided_by_id NCHAR(36),
    rejection_reason NVARCHAR(300),
    cancelled_at DATETIME2,
    cancelled_by_id NCHAR(36),
    cancel_reason NVARCHAR(32),
    created_at DATETIME2 NOT NULL CONSTRAINT registrations_created_at_df DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME2 NOT NULL,
    CONSTRAINT registrations_pkey PRIMARY KEY CLUSTERED (id),
    CONSTRAINT registrations_event_id_user_id_key UNIQUE NONCLUSTERED (event_id,user_id)
);

CREATE TABLE email_outbox (
    id NCHAR(36) NOT NULL,
    type NVARCHAR(32) NOT NULL,
    recipient_email NVARCHAR(255) NOT NULL,
    recipient_user_id NCHAR(36),
    payload NVARCHAR(max) NOT NULL,
    dedupe_key NVARCHAR(191),
    status NVARCHAR(32) NOT NULL CONSTRAINT email_outbox_status_df DEFAULT 'PENDING',
    attempts INT NOT NULL CONSTRAINT email_outbox_attempts_df DEFAULT 0,
    next_attempt_at DATETIME2 NOT NULL,
    locked_at DATETIME2,
    provider NVARCHAR(20),
    last_error NVARCHAR(500),
    sent_at DATETIME2,
    created_at DATETIME2 NOT NULL CONSTRAINT email_outbox_created_at_df DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME2 NOT NULL,
    CONSTRAINT email_outbox_pkey PRIMARY KEY CLUSTERED (id),
    CONSTRAINT email_outbox_dedupe_key_key UNIQUE NONCLUSTERED (dedupe_key)
);

CREATE NONCLUSTERED INDEX events_organizer_id_start_at_idx ON events(organizer_id, start_at);
CREATE NONCLUSTERED INDEX events_start_at_end_at_idx ON events(start_at, end_at);
CREATE NONCLUSTERED INDEX events_category_start_at_idx ON events(category, start_at);
CREATE NONCLUSTERED INDEX registrations_event_id_status_registered_at_idx ON registrations(event_id, status, registered_at);
CREATE NONCLUSTERED INDEX registrations_user_id_status_idx ON registrations(user_id, status);
CREATE NONCLUSTERED INDEX email_outbox_status_next_attempt_at_idx ON email_outbox(status, next_attempt_at);

ALTER TABLE events ADD CONSTRAINT events_organizer_id_fkey FOREIGN KEY (organizer_id)
  REFERENCES users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE registrations ADD CONSTRAINT registrations_event_id_fkey FOREIGN KEY (event_id)
  REFERENCES events(id) ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE registrations ADD CONSTRAINT registrations_user_id_fkey FOREIGN KEY (user_id)
  REFERENCES users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE registrations ADD CONSTRAINT registrations_decided_by_id_fkey FOREIGN KEY (decided_by_id)
  REFERENCES users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE registrations ADD CONSTRAINT registrations_cancelled_by_id_fkey FOREIGN KEY (cancelled_by_id)
  REFERENCES users(id) ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE email_outbox ADD CONSTRAINT email_outbox_recipient_user_id_fkey FOREIGN KEY (recipient_user_id)
  REFERENCES users(id) ON DELETE SET NULL ON UPDATE NO ACTION;
```

### 3.4 Constraints & invariants

Prisma doesn't model `CHECK` constraints or this filtered index. Add them in a **hand-edited migration** (`npx prisma migrate dev --create-only --name add_check_constraints`, then paste). Prisma doesn't see them as drift, so later migrations leave them alone.

```sql
ALTER TABLE users ADD
  CONSTRAINT chk_users_role CHECK (role IN ('ORGANIZER','PARTICIPANT'));

ALTER TABLE events ADD
  CONSTRAINT chk_events_category CHECK (category IN
    ('CONFERENCE','WORKSHOP','MEETUP','WEBINAR','HACKATHON','SEMINAR','SOCIAL','OTHER')),
  CONSTRAINT chk_events_capacity_range  CHECK (capacity BETWEEN 1 AND 100000),
  CONSTRAINT chk_events_end_after_start CHECK (end_at > start_at),
  CONSTRAINT chk_events_seat_counters   CHECK (approved_count >= 0 AND pending_count >= 0
                                               AND approved_count <= capacity);

ALTER TABLE registrations ADD
  CONSTRAINT chk_registrations_status CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  CONSTRAINT chk_registrations_cancel_reason CHECK (cancel_reason IN ('BY_PARTICIPANT','BY_ORGANIZER','EVENT_CANCELLED')),
  CONSTRAINT chk_registrations_referral_source CHECK (referral_source IN
    ('SOCIAL_MEDIA','FRIEND_COLLEAGUE','EMAIL','WEBSITE','COLLEGE_COMPANY','OTHER')),
  CONSTRAINT chk_registrations_state CHECK (
    (status IN ('PENDING','APPROVED') AND cancelled_at IS NULL AND cancel_reason IS NULL AND rejection_reason IS NULL) OR
    (status = 'REJECTED'  AND decided_at IS NOT NULL AND rejection_reason IS NOT NULL AND cancelled_at IS NULL) OR
    (status = 'CANCELLED' AND cancelled_at IS NOT NULL AND cancel_reason IS NOT NULL)
  ),
  CONSTRAINT chk_registrations_approved_decided CHECK (status <> 'APPROVED' OR decided_at IS NOT NULL),
  CONSTRAINT chk_registrations_consent CHECK (consent_accepted = 1);

ALTER TABLE email_outbox ADD
  CONSTRAINT chk_email_outbox_type CHECK (type IN
    ('REGISTRATION_RECEIVED','NEW_REGISTRATION_REQUEST','REGISTRATION_CONFIRMED','REGISTRATION_APPROVED',
     'REGISTRATION_REJECTED','REGISTRATION_CANCELLED','EVENT_CANCELLED','EVENT_UPDATED','EVENT_REMINDER')),
  CONSTRAINT chk_email_outbox_status CHECK (status IN ('PENDING','SENDING','SENT','FAILED','SKIPPED')),
  CONSTRAINT chk_email_outbox_payload CHECK (ISJSON(payload) = 1),
  CONSTRAINT chk_email_outbox_attempts CHECK (attempts >= 0);

-- A plain UNIQUE constraint allows only one NULL in SQL Server; most emails have no dedupe key.
ALTER TABLE email_outbox DROP CONSTRAINT email_outbox_dedupe_key_key;
CREATE UNIQUE INDEX email_outbox_dedupe_key_key ON email_outbox (dedupe_key) WHERE dedupe_key IS NOT NULL;
```

The very first migration switches on row versioning, so every environment behaves like Azure (§3.6). On Azure it does nothing:

```sql
-- Azure SQL Database has this on by default; local SQL Server and the CI container don't.
IF (SELECT is_read_committed_snapshot_on FROM sys.databases WHERE database_id = DB_ID()) = 0
  ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT ON WITH ROLLBACK IMMEDIATE;
```

**Errors:** Prisma reports a failed `CHECK` as `P2003` ("Foreign key constraint violated"), or as `P2010` from raw SQL. Read the constraint name in the message before looking for a foreign-key problem.

`chk_events_seat_counters` can't include `pending_count`: whether a pending request still holds a seat depends on the current time, and a CHECK can't use it. An ongoing event may therefore validly have `approved_count + pending_count > capacity` when its pending requests are expired.

| ID | Invariant | Enforced by service | Backed by DB |
|---|---|---|---|
| INV-1 | Email unique per user (case-insensitive) | lower-case on write | `users_email_key` + ci collation |
| INV-2 | `end_at > start_at` | Zod `.refine` | `chk_events_end_after_start` |
| INV-3 | `1 ≤ capacity ≤ 100000` | Zod | `chk_events_capacity_range` |
| INV-4 | No overbooking: `approved + unexpired pending ≤ capacity`, never negative | conditional UPDATEs (§3.6 W1, W5) | `chk_events_seat_counters` (approved part and non-negative only; the pending part is service-enforced) |
| INV-5 | `approved_count = COUNT(APPROVED)` and `pending_count = COUNT(PENDING)` per event | counters changed only in the same transaction as the row | `db:check` script + integration test helper |
| INV-6 | At most one registration per (event, user) | existence check under user lock | `registrations_event_id_user_id_key` |
| INV-7 | Status fields are consistent (rejection has reason and decision time, cancellation has time and reason, approved has decision time) | service sets fields together | `chk_registrations_state`, `chk_registrations_approved_decided` |
| INV-8 | Rejected registration can't become active again | service (`REGISTRATION_REJECTED`) | *(transition rule, not expressible as CHECK)* |
| INV-9 | A participant holds no two overlapping seats | overlap query under **user row lock** (§3.6 W1) | *(cross-row rule, no DB constraint; enforced by lock + query)* |
| INV-10 | Only organizers own events; only participants register; only the owner decides | `requireRole` + service | *(not in DB)* |
| INV-11 | Event with approved or unexpired pending registrations can't be deleted | conditional DELETE | — |
| INV-12 | Deleting an event removes its registrations | — | FK `ON DELETE CASCADE` |
| INV-13 | Each logical email is queued once (e.g. one reminder per registration) | `dedupeKey` when needed | `email_outbox_dedupe_key_key` (filtered: rows without a key aren't compared) |
| INV-14 | No email for an action that rolled back | outbox insert inside the same transaction | transaction atomicity |

### 3.5 Derived values and the counters

| Value | How | Where |
|---|---|---|
| Event `status` | `deriveEventStatus({ startAt, endAt, cancelledAt }, now)` | `packages/shared/src/domain/eventStatus.ts` |
| Registration `effectiveStatus` | `effectiveRegistrationStatus(reg.status, event.startAt, now)` | `packages/shared/src/domain/registrationStatus.ts` |
| `availableSeats` | `capacity − approvedCount − pendingRequests` (unexpired only, see below) | DTO mapper |
| `isFull` | `availableSeats === 0` | DTO mapper |
| `pendingRequests` (not expired) | `pendingCount` if `startAt > now`, else 0 | DTO mapper / dashboard SQL |

**Status → SQL condition** (`:now` passed from the app)

| Status | Condition |
|---|---|
| `UPCOMING` | `cancelled_at IS NULL AND start_at > :now` |
| `ONGOING` | `cancelled_at IS NULL AND start_at <= :now AND end_at >= :now` |
| `COMPLETED` | `cancelled_at IS NULL AND end_at < :now` |
| `CANCELLED` | `cancelled_at IS NOT NULL` |

**Seat-holding registration → SQL condition** (joined with its event `e`)

```text
e.cancelled_at IS NULL AND (r.status = 'APPROVED' OR (r.status = 'PENDING' AND e.start_at > :now))
```

**Why two stored counters?**

|  | Two counters (chosen) | `COUNT(*)` on read |
|---|---|---|
| Seat check under concurrency | One atomic conditional `UPDATE` | `SELECT … WITH (UPDLOCK)` + count |
| Pending shown separately (dashboard, queue badge) | Read a column | Grouped count |
| Delete rule (expired pending shouldn't block) | `approved_count = 0 AND (pending_count = 0 OR start_at <= :now)` | Subquery |
| "Has seats" filter | `approved_count + CASE WHEN start_at > :now THEN pending_count ELSE 0 END < capacity` | Subquery |
| Drift risk | Mitigated by single write path + CHECK + `db:check` + tests | None |

### 3.6 Write paths (transactions)

All seat-, status- and email-changing writes run in `prisma.$transaction(async (tx) => …)` (`READ COMMITTED` with row versioning, the Azure SQL default). **Lock order is always user → event.** Emails are inserted into `email_outbox` before commit (`enqueue` below).

**Never act on data read before the lock.** With row versioning, a plain `SELECT` never waits for a lock: it returns the last committed data at the moment it runs, and another transaction can change that data right afterwards. So W2–W4 follow this order:

1. **Before the transaction**, read only values that never change: the registration's `user_id` and `event_id`, and the event's `organizer_id`. Use them for the 404/403 checks and to know which user row to lock.
2. The user lock is the **first statement** in the transaction.
3. Read everything that can change (status, event times, clashing registrations) **after** the lock, or check it in the `WHERE` of an `UPDATE`, which always sees the latest committed row.

`WITH (UPDLOCK, ROWLOCK)` locks the selected row until the transaction ends (the SQL Server form of `SELECT … FOR UPDATE`).

**W1: Register** (SPEC §3.4, §3.7)

```sql
-- 1. Serialize this participant's registrations (conflict rule is per user)
SELECT id FROM users WITH (UPDLOCK, ROWLOCK) WHERE id = :userId;

-- 2. Previous registration for this event?
SELECT id, status FROM registrations WHERE event_id = :eventId AND user_id = :userId;
--    PENDING/APPROVED → DUPLICATE_REGISTRATION ; REJECTED → REGISTRATION_REJECTED

-- 3. Reserve a seat atomically (locks the event row). The counter that grows depends on requires_approval.
UPDATE events
   SET approved_count = approved_count + CASE WHEN requires_approval = 1 THEN 0 ELSE 1 END,
       pending_count  = pending_count  + CASE WHEN requires_approval = 1 THEN 1 ELSE 0 END,
       updated_at     = :now
 WHERE id = :eventId
   AND cancelled_at IS NULL
   AND start_at > :now
   AND approved_count + pending_count < capacity;
--    0 rows → re-read event → NOT_FOUND / EVENT_NOT_OPEN / EVENT_FULL ; rollback

-- 4. Read the (now locked) event: times + requires_approval
SELECT start_at, end_at, requires_approval, organizer_id FROM events WHERE id = :eventId;

-- 5. Schedule conflict check (Q-CONF-1, §3.7) with this event's times
--    any row → EVENT_TIME_CONFLICT (details = rows) ; rollback releases the seat

-- 6a. No previous row → INSERT registration with status = requires_approval ? 'PENDING' : 'APPROVED'
--     (APPROVED also sets decided_at = :now, decided_by_id = NULL)
-- 6b. Previous CANCELLED row → reactivate (snapshot overwritten, decision/cancel fields reset):
UPDATE registrations
   SET status = :initialStatus, registered_at = :now,
       decided_at = CASE WHEN :initialStatus = 'APPROVED' THEN :now END, decided_by_id = NULL, rejection_reason = NULL,
       cancelled_at = NULL, cancelled_by_id = NULL, cancel_reason = NULL,
       full_name = :fullName, /* …other snapshot fields… */ updated_at = :now
 WHERE id = :registrationId AND status = 'CANCELLED';

-- 7. enqueue: PENDING → REGISTRATION_RECEIVED (participant) + NEW_REGISTRATION_REQUEST (organizer)
--             APPROVED → REGISTRATION_CONFIRMED (participant)
```

**W2: Approve** (SPEC §3.5)

```sql
-- (before the transaction: registration exists, caller owns the event)
SELECT id FROM users WITH (UPDLOCK, ROWLOCK) WHERE id = :participantId;    -- user lock first
UPDATE registrations
   SET status = 'APPROVED', decided_at = :now, decided_by_id = :organizerId, updated_at = :now
 WHERE id = :registrationId AND status = 'PENDING';
--    0 rows → REGISTRATION_NOT_PENDING
UPDATE events SET pending_count = pending_count - 1, approved_count = approved_count + 1, updated_at = :now
 WHERE id = :eventId AND cancelled_at IS NULL AND start_at > :now;
--    0 rows → EVENT_NOT_OPEN (expired) ; rollback
-- Read the registration and event times now, not earlier: the event row is locked, so they are current
-- Conflict safeguard (Q-CONF-1 excluding this event) → EVENT_TIME_CONFLICT ; rollback
-- enqueue REGISTRATION_APPROVED
```

**W3: Reject**

```sql
SELECT id FROM users WITH (UPDLOCK, ROWLOCK) WHERE id = :participantId;    -- user lock first, as in W2
UPDATE registrations
   SET status = 'REJECTED', decided_at = :now, decided_by_id = :organizerId, rejection_reason = :reason, updated_at = :now
 WHERE id = :registrationId AND status = 'PENDING';
--    0 rows → REGISTRATION_NOT_PENDING
UPDATE events SET pending_count = pending_count - 1, updated_at = :now
 WHERE id = :eventId AND cancelled_at IS NULL AND start_at > :now;
--    0 rows → EVENT_NOT_OPEN ; rollback
-- enqueue REGISTRATION_REJECTED (payload includes reason)
```

**W4: Cancel registration** (participant: PENDING or APPROVED; organizer: APPROVED)

```sql
-- (before the transaction: registration exists, caller is the registrant or owns the event)
SELECT id FROM users WITH (UPDLOCK, ROWLOCK) WHERE id = :participantId;    -- user lock first, as in W2
SELECT status FROM registrations WITH (UPDLOCK, ROWLOCK) WHERE id = :registrationId;  -- latest status = :previousStatus
--    no row → NOT_FOUND ; status not in :allowedStatuses → REGISTRATION_NOT_CANCELLABLE
UPDATE registrations
   SET status = 'CANCELLED', cancelled_at = :now, cancelled_by_id = :actorId, cancel_reason = :reason, updated_at = :now
 WHERE id = :registrationId AND status IN (:allowedStatuses);              -- ('PENDING','APPROVED') or ('APPROVED')
--    0 rows → REGISTRATION_NOT_CANCELLABLE
UPDATE events
   SET approved_count = approved_count - CASE WHEN :previousStatus = 'APPROVED' THEN 1 ELSE 0 END,
       pending_count  = pending_count  - CASE WHEN :previousStatus = 'PENDING'  THEN 1 ELSE 0 END,
       updated_at = :now
 WHERE id = :eventId
   AND end_at >= :now                                                       -- not completed
   AND (:previousStatus = 'APPROVED' OR start_at > :now);                   -- pending must not be expired
--    0 rows → REGISTRATION_NOT_CANCELLABLE ; rollback
-- enqueue REGISTRATION_CANCELLED only when the organizer cancelled
```

The user lock serializes withdraw against approve/reject for the same participant. `:previousStatus` decides which counter goes down, so it must come from the `UPDLOCK` read: W6 changes registrations without taking the user lock, and a plain read could return an outdated status and decrement the wrong counter.

**W5: Update event** (incl. capacity, approval switch, time change)

```sql
UPDATE events
   SET name = :name, description = :description, category = :category, venue = :venue,
       start_at = :startAt, end_at = :endAt, capacity = :capacity, requires_approval = :requiresApproval,
       updated_at = :now
 WHERE id = :eventId AND organizer_id = :organizerId
   AND cancelled_at IS NULL AND end_at >= :now                              -- editable
   AND approved_count + CASE WHEN start_at > :now THEN pending_count ELSE 0 END <= :capacity;  -- can't shrink below held seats (expired requests hold none)
--    0 rows → re-read → NOT_FOUND / FORBIDDEN / EVENT_NOT_EDITABLE / CAPACITY_BELOW_ACTIVE_REGISTRATIONS
-- If start_at, end_at or venue changed:
--    affected = Q-CONF-2 (count of seat holders who now clash)  → returned as meta.affectedParticipants
--    enqueue EVENT_UPDATED for every seat holder (payload.hasConflict = true for affected ones)
```

Toggling `requires_approval` doesn't touch existing registrations.

**W6: Cancel event** (cascade + emails)

```sql
UPDATE events
   SET cancelled_at = :now, cancellation_reason = :reason, approved_count = 0,
       pending_count = CASE WHEN start_at > :now THEN 0 ELSE pending_count END,   -- expired requests stay PENDING, so they stay counted
       updated_at = :now
 WHERE id = :eventId AND organizer_id = :organizerId AND cancelled_at IS NULL AND end_at >= :now;
--    0 rows → re-read → NOT_FOUND / FORBIDDEN / EVENT_NOT_CANCELLABLE
SELECT r.id, r.user_id, r.email, r.full_name
  FROM registrations r WITH (UPDLOCK, ROWLOCK)
  JOIN events e ON e.id = r.event_id
 WHERE r.event_id = :eventId
   AND (r.status = 'APPROVED' OR (r.status = 'PENDING' AND e.start_at > :now));   -- seat holders = recipients
UPDATE r
   SET status = 'CANCELLED', cancelled_at = :now, cancelled_by_id = :organizerId, cancel_reason = 'EVENT_CANCELLED', updated_at = :now
  FROM registrations r
  JOIN events e ON e.id = r.event_id
 WHERE r.event_id = :eventId
   AND (r.status = 'APPROVED' OR (r.status = 'PENDING' AND e.start_at > :now));   -- same condition
-- enqueue EVENT_CANCELLED for each recipient (bulk insert)
```

Pending rows of an ONGOING event have already expired and hold no seat. They stay `PENDING` (shown as `EXPIRED`) and get no email (SPEC §3.6). `pending_count` keeps counting them, so INV-5 and `db:check` still hold; every query and the API ignore expired requests anyway.

**W7: Delete event**

```sql
DELETE FROM events
 WHERE id = :eventId AND organizer_id = :organizerId
   AND approved_count = 0 AND (pending_count = 0 OR start_at <= :now);
--    0 rows → re-read → NOT_FOUND / FORBIDDEN / EVENT_HAS_ACTIVE_REGISTRATIONS
--    remaining (rejected/cancelled/expired) registrations removed by ON DELETE CASCADE
```

A completed event with approved registrations fails this check and can't be cancelled either (W6 needs `end_at >= :now`). That is intended: it's kept as history, and the UI disables Delete (SPEC FR-03).

**W8: Outbox processing** (worker, its own short transactions)

```sql
-- Claim a batch (single App Service instance; the conditional UPDATE still guards double sends)
SELECT TOP (20) id FROM email_outbox
 WHERE status = 'PENDING' AND next_attempt_at <= :now
 ORDER BY next_attempt_at;
UPDATE email_outbox SET status = 'SENDING', locked_at = :now, attempts = attempts + 1
 WHERE id = :id AND status = 'PENDING';                       -- 0 rows → someone else took it
-- after send:  status = 'SENT', sent_at, provider
-- on failure:  status = 'PENDING', next_attempt_at = :now + backoff(attempts), last_error   (attempts < 5)
--              status = 'FAILED', last_error                                                (attempts = 5)
-- skip rule:   status = 'SKIPPED' (reserved test domain, no override, EMAIL_SKIP_RESERVED_DOMAINS on)
-- recovery:    rows stuck in SENDING with locked_at < :now - 10 min → back to PENDING
```

Backoff: 1 min, 5 min, 15 min, 1 h, then FAILED.

**Concurrency outcomes** (become integration tests)

| Scenario | Result |
|---|---|
| 5 users register at once for the last seat | 1 × `201`, 4 × `409 EVENT_FULL` |
| Same user double-submits | 1 × `201`, 1 × `409 DUPLICATE_REGISTRATION` (user lock serializes them) |
| Same user registers for two overlapping events in parallel | 1 × `201`, 1 × `409 EVENT_TIME_CONFLICT` (user lock) |
| Organizer approves while participant withdraws | Serialized on the user row. Withdraw first → approve fails with `REGISTRATION_NOT_PENDING`. Approve first → the withdraw cancels the approved registration (`approved_count` goes down, not `pending_count`). Final state is `CANCELLED` with correct counters either way |
| Organizer shrinks capacity while users register | Serialized on the event row; one side fails cleanly |
| Organizer deletes while a user registers | Serialized; delete → `EVENT_HAS_ACTIVE_REGISTRATIONS` or register → `NOT_FOUND` |

A deadlock is still possible in rare cases, e.g. W6 locks the event row before its registrations, while W2–W4 update the registration first. SQL Server cancels one side (error 1205) and `withTransaction` runs it once more, then returns `409 CONFLICT`. Prisma reports the deadlock as `P2034` from a model query, but as **`P2010` from raw SQL**, which most of these writes use. The retry must recognise both (backend doc §2.6).

### 3.7 Read paths & index usage

| Query | Shape | Index used |
|---|---|---|
| Q1 Discover events | status/category/date/search/"has seats" (`approved_count + CASE WHEN start_at > :now THEN pending_count ELSE 0 END < capacity`) filters, `ORDER BY <sort>, id`, `OFFSET … FETCH` + `COUNT(*)` | `events_start_at_end_at_idx`, `events_category_start_at_idx` |
| Q2 Organizer's events | Q1 + `organizer_id = :me` | `events_organizer_id_start_at_idx` |
| Q3 Event details | PK + organizer + `myRegistration` (unique key) + conflicts (Q-CONF-1) for participants | PK, unique key, `registrations_user_id_status_idx` |
| Q4 Event's registrations | `WHERE event_id = :id [AND effective status condition] [AND search] ORDER BY registered_at\|full_name, id` | `registrations_event_id_status_registered_at_idx` |
| Q5 My registrations | join events, `user_id = :me` + tab condition | `registrations_user_id_status_idx` |
| Q6 CSV export | Q4 without paging | as Q4 |
| Q7 Outbox poll | `status = 'PENDING' AND next_attempt_at <= :now` | `email_outbox_status_next_attempt_at_idx` |

**Status filter for an event's registrations** (Q4, Q6; `e` is the joined event). The API filters on the *effective* status:

| `status` | Condition |
|---|---|
| `PENDING` | `r.status = 'PENDING' AND e.start_at > :now` |
| `EXPIRED` | `r.status = 'PENDING' AND e.start_at <= :now` |
| `APPROVED`, `REJECTED`, `CANCELLED` | `r.status = :status` |

**Q-CONF-1: participant's clashing registrations** (used in W1, W2, event details)

```sql
SELECT TOP (5) e.id, e.name, e.start_at, e.end_at
  FROM registrations r
  JOIN events e ON e.id = r.event_id
 WHERE r.user_id = :userId
   AND r.event_id <> :eventId
   AND e.cancelled_at IS NULL
   AND (r.status = 'APPROVED' OR (r.status = 'PENDING' AND e.start_at > :now))
   AND e.start_at < :targetEnd                 -- strict overlap: back-to-back is allowed
   AND :targetStart < e.end_at
 ORDER BY e.start_at;
```

**Q-CONF-2: participants of an event who would clash with a new time range** (W5 and the preview endpoint)

```sql
SELECT COUNT(DISTINCT r.user_id) AS affected
  FROM registrations r
  JOIN events e  ON e.id  = r.event_id
  JOIN registrations r2 ON r2.user_id = r.user_id AND r2.event_id <> r.event_id
  JOIN events e2 ON e2.id = r2.event_id
 WHERE r.event_id = :eventId
   AND (r.status = 'APPROVED' OR (r.status = 'PENDING' AND e.start_at > :now))
   AND e2.cancelled_at IS NULL
   AND (r2.status = 'APPROVED' OR (r2.status = 'PENDING' AND e2.start_at > :now))
   AND e2.start_at < :newEnd
   AND :newStart < e2.end_at;
```

A variant returning `r.user_id` list is used to set `hasConflict` on `EVENT_UPDATED` emails.

**Tab conditions for My Registrations** (Q5)

| Tab | Condition |
|---|---|
| upcoming | `r.status = 'APPROVED' AND e.end_at >= :now AND e.cancelled_at IS NULL` |
| pending | `r.status = 'PENDING' AND e.start_at > :now AND e.cancelled_at IS NULL` |
| past | `r.status = 'APPROVED' AND e.end_at < :now` |
| closed | `r.status IN ('CANCELLED','REJECTED') OR (r.status = 'PENDING' AND e.start_at <= :now)` |

Notes: every SQL block here is raw T-SQL run with `$queryRaw`/`$executeRaw`; Prisma writes the paging itself. `LIKE '%term%'` is fine at our scale; always add `id` as the last sort key; search terms are trimmed and capped at 100 chars.

### 3.8 Dashboard queries

**D1: Organizer stat cards**

```sql
SELECT COUNT(*)                                                                                  AS total_events,
       COUNT(CASE WHEN cancelled_at IS NULL AND start_at >  :now THEN 1 END)                     AS upcoming,
       COUNT(CASE WHEN cancelled_at IS NULL AND start_at <= :now AND end_at >= :now THEN 1 END)  AS ongoing,
       COUNT(CASE WHEN cancelled_at IS NULL AND end_at   <  :now THEN 1 END)                     AS completed,
       COUNT(cancelled_at)                                                                       AS cancelled,
       COALESCE(SUM(approved_count + CASE WHEN start_at > :now AND cancelled_at IS NULL THEN pending_count ELSE 0 END), 0) AS total_registrations,
       COALESCE(SUM(approved_count), 0)                                                          AS approved_registrations,
       COALESCE(SUM(CASE WHEN start_at > :now AND cancelled_at IS NULL THEN pending_count ELSE 0 END), 0) AS pending_requests
  FROM events
 WHERE organizer_id = :organizerId;
```

> `COUNT` and `SUM` of `INT` columns come back as plain JavaScript numbers. A `DATE` (D3) comes back as a `Date` at 00:00 UTC.

**D2: Registrations per event** (stacked bar): top 10 UPCOMING/ONGOING own events. Expired requests are left out, as in D1.

```sql
SELECT TOP (10) id, name, approved_count,
       CASE WHEN start_at > :now THEN pending_count ELSE 0 END AS pending_count, capacity
  FROM events
 WHERE organizer_id = :organizerId AND cancelled_at IS NULL AND end_at >= :now
 ORDER BY start_at, id;
```

**D3: Registrations over time** (last 30 days, UTC days; missing days filled with 0 in the service)

```sql
SELECT CAST(r.registered_at AS DATE) AS day, COUNT(*) AS count
  FROM registrations r JOIN events e ON e.id = r.event_id
 WHERE e.organizer_id = :organizerId AND r.registered_at >= :from
 GROUP BY CAST(r.registered_at AS DATE)
 ORDER BY day;
```

**D4: Events by status**: from D1.

**D5: Events with pending requests**

```sql
SELECT TOP (5) id, name, start_at, pending_count
  FROM events
 WHERE organizer_id = :organizerId AND pending_count > 0 AND start_at > :now AND cancelled_at IS NULL
 ORDER BY start_at, id;
```

**D6: Participant stat cards**

```sql
SELECT COUNT(CASE WHEN r.status = 'APPROVED' AND e.end_at >= :now AND e.cancelled_at IS NULL THEN 1 END)  AS upcoming,
       COUNT(CASE WHEN r.status = 'PENDING'  AND e.start_at > :now AND e.cancelled_at IS NULL THEN 1 END) AS pending,
       COUNT(CASE WHEN r.status = 'APPROVED' AND e.end_at <  :now THEN 1 END)                             AS attended,
       COUNT(CASE WHEN r.status IN ('CANCELLED','REJECTED')
                    OR (r.status = 'PENDING' AND e.start_at <= :now) THEN 1 END)                          AS closed
  FROM registrations r JOIN events e ON e.id = r.event_id
 WHERE r.user_id = :userId;
```

**D7: Organizer's next 5 upcoming events**

```ts
prisma.event.findMany({
  where: { organizerId, cancelledAt: null, startAt: { gt: now } },
  orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
  take: 5,
  include: { organizer: { select: { id: true, name: true } } },
});
```

A model query instead of raw SQL, because the API returns full `Event` objects here (SPEC §8.3): `toEventDto` maps the rows and calculates the seats left.

**D8: Participant's next 5 events** (approved ones until they end, pending ones until they start)

```sql
SELECT TOP (5) r.id AS registration_id, r.status, e.id AS event_id, e.name, e.start_at, e.end_at, e.venue
  FROM registrations r JOIN events e ON e.id = r.event_id
 WHERE r.user_id = :userId AND e.cancelled_at IS NULL
   AND ((r.status = 'APPROVED' AND e.end_at >= :now) OR (r.status = 'PENDING' AND e.start_at > :now))
 ORDER BY e.start_at, e.id;
```

### 3.9 Migrations, seeding & environments

**Migration workflow (team rules)**

1. Change `schema.prisma` only in a PR that also contains the generated migration (`npx prisma migrate dev --name <verb_noun>`).
2. **One migration per PR.** Schema PRs need M1 as reviewer.
3. **Never edit a migration that's on `dev` or `main`.** Fix it with a new one.
4. Conflict after rebase: delete your migration folder, rebase, regenerate.
5. `migrate dev` is **local only**. `migrate reset` is for local databases and the CI test database, **never Azure**. Azure uses `migrate deploy`.

**Scripts** (`apps/api/package.json`)

| Script | Does |
|---|---|
| `db:migrate` | `prisma migrate dev && prisma generate` |
| `db:deploy` | `prisma migrate deploy` |
| `db:seed` | `tsx prisma/seed.ts` |
| `db:reset` | `prisma generate && prisma migrate reset --force && npm run db:seed` |
| `db:check` | counter reconciliation (INV-5), exits non-zero on drift |
| `db:studio` | `prisma studio` |

`db:check` query:

```sql
SELECT e.id, e.approved_count, e.pending_count,
       COUNT(CASE WHEN r.status = 'APPROVED' THEN 1 END) AS actual_approved,
       COUNT(CASE WHEN r.status = 'PENDING'  THEN 1 END) AS actual_pending
  FROM events e LEFT JOIN registrations r ON r.event_id = e.id
 GROUP BY e.id, e.approved_count, e.pending_count
HAVING e.approved_count <> COUNT(CASE WHEN r.status = 'APPROVED' THEN 1 END)
    OR e.pending_count  <> COUNT(CASE WHEN r.status = 'PENDING'  THEN 1 END);
```

**Seed design** (`prisma/seed.ts`, written by M5)

- Stops with an error if `users` isn't empty, so it can't add data twice or mix with real accounts. `db:reset` empties the database first.
- Deterministic (`faker.seed(2027)`); all dates **relative to seeding time**.
- Demo accounts, all with the password `Demo@1234` (hashed once with bcryptjs during seeding; listed in README); `time_zone = 'Asia/Kolkata'`:

  | Email | Role |
  |---|---|
  | `organizer.alpha@demo.test` | ORGANIZER |
  | `organizer.beta@demo.test` | ORGANIZER |
  | `participant1@demo.test` … `participant8@demo.test` | PARTICIPANT |

- ~30 events: ≥ 3 per status, all categories, **~⅓ with `requires_approval`**, one full event, one with a single seat left, one upcoming event with no registrations (delete demo), and **two pairs of overlapping events** (participant1 is approved for one of each pair → conflict demo).
- ~150 registrations over the last 30 days: mostly APPROVED, ~15 PENDING (some expired), ~8 REJECTED with reasons, ~15 % CANCELLED with mixed reasons.
- `email_outbox` starts empty.
- Rows are inserted directly (past events must exist), then **counters are recomputed**:

  ```sql
  UPDATE e SET
    approved_count = (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'APPROVED'),
    pending_count  = (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id AND r.status = 'PENDING')
  FROM events e;
  ```

  Expired pending rows count towards `pending_count` just like live ones. The DB doesn't know about expiry; only queries do.


**Environments**

| Env | Database | Email |
|---|---|---|
| Local dev | `event_portal` on SQL Server 2025 Developer/Express installed on Windows, with TCP and SQL logins turned on and a separate login for the app (`docs/dev-setup.md`). LocalDB doesn't work: it has no TCP. Alternative: the SQL Server 2025 container in `docker-compose.dev.yml` (~2 GB RAM). The first `migrate dev` creates the database | Off (`EMAIL_ENABLED=false`): rows stay `PENDING`. M1 checks emails in Mailpit on one laptop, using the same compose file |
| Tests (local + CI) | `event_portal_test` (CI: the SQL Server 2025 image from `docker-compose.dev.yml` as a service container); global setup runs `migrate reset --force` | in-memory transport |
| Azure | Azure SQL Database, most likely DTU **Basic** (5 DTU, 2 GB; tier to be confirmed on Day 1), default collation | Brevo SMTP → Gmail fallback |

Azure notes:

- Always `encrypt=true`. `trustServerCertificate=true` is only for local SQL Server and CI.
- Migrations run when the app starts (`start.sh`, backend doc §2.10), not from GitHub Actions.
- Allow App Service through the server's **firewall** ("Allow Azure services", or the app's outbound IPs). GitHub needs no access.
- **Demo data:** after the Day 6 deployment, M1 runs `db:seed` **once** from their laptop, with `DATABASE_URL` set to the Azure database for that one command only. It needs a temporary firewall rule for M1's IP address; remove it afterwards. Don't seed earlier: event dates are relative to seeding time, so most events would be over by the demo. If someone has already signed up there, first empty the four tables in the order given in backend doc §2.9.
- Keep `connectionLimit=5`: Basic allows few parallel requests.
- Never run `migrate dev` or `migrate reset` against Azure: the first needs a second (shadow) database, the second deletes all data.
- **If the team gets the free tier instead:** it pauses after 15 idle minutes and has a monthly compute allowance. Set `EMAIL_WORKER_INTERVAL_MS` to 20 minutes so polling doesn't keep it awake (new emails still go out at once through the after-commit nudge; only retries wait longer). The first connection after a pause fails (error 40613) while the database resumes, usually within a minute; `start.sh` retries for that long.

**Retention:** the worker deletes `SENT`, `SKIPPED` and `FAILED` outbox rows older than 30 days (they contain personal data).

## 4. Changes vs earlier versions

| Area | Change | Reason |
|---|---|---|
| v0.1 vs SPEC v0.1 | Seat counter stored; conditional UPDATE instead of `SELECT … FOR UPDATE`; snake_case mapping; no fulltext; `CONFLICT` code | see v0.1 |
| `registrations.status` | `ACTIVE/CANCELLED` → `PENDING/APPROVED/REJECTED/CANCELLED`; `EXPIRED` derived | FR-07 approval flow |
| `events` | `requires_approval`; `active_registration_count` → `approved_count` + `pending_count`; index `(start_at, end_at)` | pending holds a seat; expired pending mustn't block delete; overlap queries |
| `registrations` | `decided_at`, `decided_by_id`, `rejection_reason`; `chk_registrations_state` rewritten | approval decisions |
| `users` | `time_zone` | emails show local times |
| new `email_outbox` | transactional outbox | FR-09; reliable, retryable email |
| Write paths | user-row lock first (W1, W2); new W2/W3; W4–W7 updated for two counters and emails | FR-08 conflict race; FR-07 |
| v0.3 | json-server `db.json` track removed | Backend decided: Express + Prisma + MySQL (ADR-002) |
| v0.4 | `users.password_hash` nullable → **NOT NULL** | JWT-only authentication (ADR-003); every account has a password |
| v0.5 | `chk_events_seat_counters` relaxed; W5, seat filter, Q4 and D2 ignore expired requests; `total_registrations` in D1; W2–W4 read changing data only after the lock | Lost-update race between approve and withdraw; expired requests hold no seat; "total participant registrations" in requirements.txt |
| v0.6 | MySQL 8 → Azure SQL Database: `CHECK` lists instead of enums, `NVARCHAR`, filtered unique index, `NO ACTION` foreign keys, `UPDLOCK`, `READ COMMITTED` with row versioning, T-SQL queries | The project is deployed on Azure SQL; the MySQL choice was a mistake |
