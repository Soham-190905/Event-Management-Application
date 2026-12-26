# Backend Architecture

|  |  |
|---|---|
| **Status** | Draft v0.6 — for team review |
| **Implements** | `SPEC.md` §6 (backend), §8 (API contract), §9 (auth), §3.5–3.9 (approval, conflicts, email) |
| **Depends on** | `docs/database-design.md` |
| **Covers** | Express 5 + TypeScript + Prisma + Azure SQL (ADR-002) · JWT authentication (ADR-003) |

**Changes in v0.6:** the database is Azure SQL Database, not MySQL. New building blocks for the database client and the deadlock retry (§2.6); test cleanup, Docker image, connection string and hosting checks updated (§2.9, §2.10, §5.2). Frontend rules for registration drafts and several open tabs added (§4.4). Migrations run with retries in `start.sh`, which replaces `connectWithRetry()` (§2.10). `withTransaction` wakes the email worker after each commit (§2.6, §3.1). `EMAIL_SKIP_RESERVED_DOMAINS` lets Mailpit show mail to test addresses (§3.4). Paths and rules are unchanged; signup accepts `designation` and `Event` returns `cancellationReason` (SPEC §8.3). `/auth/me` loads the full profile (§4.2). Node.js 24, and SQL Server 2025 installed on each laptop, with Docker as the alternative (§2.1, §2.10, §5.2). Email sending is off on work laptops; M1 checks emails in Mailpit on one laptop (§2.10, §3.3). M1 writes the starting code, M5 the seed data (§5.2, §6).

**Changes in v0.5:** expired pending requests hold no seat in the mapper, seat filter, update rules, list filter and CSV (§2.6). Only `401 UNAUTHENTICATED` logs the user out, not a failed login (§4.4). The Day 2 hosting check decides whether the full-stack Docker Compose file is built (§5.2). Approve, reject and cancel read changing data only after taking the lock (§2.6).

**Changes in v0.4:** JWT is the only authentication. The `AuthStrategy` abstraction, simulated strategy, `X-User-Id` header, demo-user endpoint and `AUTH_MODE` switch are removed. §4 now describes the JWT design.

**Changes in v0.3:** the json-server mock track, the track comparison and the decision matrix are removed. The Express API is the only backend. MSW remains the frontend's dev and test mock.

**Changes in v0.2:**

- Approval flow (approve/reject endpoints and service), schedule-conflict checks with a user-row lock, and the time-change preview.
- New **notifications** module: transactional outbox, in-process worker, Nodemailer SMTP transports (Brevo primary, Gmail fallback, Mailpit in dev, in-memory in tests), templates, override/skip rules.
- Effort estimates updated.

## Contents

1. Contract & shared package
2. Express + Prisma + Azure SQL
3. Notifications (email) design
4. Authentication
5. Effort & Day-2 readiness
6. Ownership mapping

## 1. Contract & shared package

### 1.1 One contract, two consumers

The API implements the `/api/v1` contract from `SPEC.md` §8 (paths, envelopes, error codes). The frontend talks to it through `VITE_API_BASE_URL`. **MSW** handlers in `apps/web/src/test/msw` mock the same contract for component tests and for frontend development before an endpoint exists (`VITE_USE_MSW=true`). An API change therefore has to update the shared DTOs and the MSW handlers in the same PR.

### 1.2 `packages/shared` (framework-free TypeScript)

```text
packages/shared/src/
  enums.ts                  # Role, EventCategory, EventStatus, RegistrationStatus, EffectiveRegistrationStatus,
                            # CancelReason, ReferralSource, EmailType, OutboxStatus
  schemas/
    auth.ts                 # loginSchema, signupSchema (password rules; optional phone, organization, designation), optional timeZone
    event.ts                # eventCreateSchema, eventUpdateSchema, eventListQuerySchema, cancelEventSchema, conflictPreviewSchema
    registration.ts         # registrationCreateSchema (+ per-step sub-schemas), rejectSchema, registrationListQuerySchema,
                            # myRegistrationsQuerySchema
    common.ts               # pagination, sortOrder, idParam, csv-list, ianaTimeZone
  dto.ts                    # UserDto, EventDto, RegistrationDto, ConflictDto, Paginated<T>, DashboardDto…
  errors.ts                 # ErrorCode union, ERROR_HTTP_STATUS, DEFAULT_MESSAGES, ApiErrorBody
  domain/
    eventStatus.ts          # deriveEventStatus(event, now)
    registrationStatus.ts   # effectiveRegistrationStatus(status, eventStartAt, now), holdsSeat(...)
    schedule.ts             # intervalsOverlap(a, b): a.start < b.end && b.start < a.end
    seats.ts                # unexpiredPending(event, now), availableSeats(event, now), isFull(event, now)
    csv.ts                  # toCsv(rows, columns) with quoting + injection escaping
  email/
    templates/*.ts          # one function per EmailType → { subject, html, text }
    layout.ts               # shared HTML shell (inline styles), escapeHtml
    formatEventTime.ts      # dayjs utc+timezone, formats in the recipient's zone
  index.ts
```

Rules: no Express, Prisma, Nodemailer, React or Node-only APIs in `shared`. It must run in the browser and in Node. Email templates live here because they're pure functions. The frontend could reuse them for previews, and they're unit-tested without a server.

### 1.3 Error catalog (`shared/errors.ts`)

```ts
export const ERROR_HTTP_STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  EMAIL_ALREADY_EXISTS: 409,
  DUPLICATE_REGISTRATION: 409,
  REGISTRATION_REJECTED: 409,
  EVENT_TIME_CONFLICT: 409,
  EVENT_FULL: 409,
  EVENT_NOT_OPEN: 409,
  EVENT_NOT_EDITABLE: 409,
  EVENT_NOT_CANCELLABLE: 409,
  EVENT_HAS_ACTIVE_REGISTRATIONS: 409,
  CAPACITY_BELOW_ACTIVE_REGISTRATIONS: 409,
  REGISTRATION_NOT_PENDING: 409,
  REGISTRATION_NOT_CANCELLABLE: 409,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_HTTP_STATUS;

export type FieldErrors = { field: string; message: string }[];
export type ConflictDetails = { conflicts: { eventId: string; name: string; startAt: string; endAt: string }[] };

export interface ApiErrorBody {
  error: { code: ErrorCode; message: string; details?: FieldErrors | ConflictDetails; requestId?: string };
}
```

### 1.4 Endpoint groups → modules

| Endpoint group | Module |
|---|---|
| Auth (`/auth/*`) | `auth` |
| Events incl. `/cancel`, `/conflict-preview` | `events` (+ `schedule`) |
| Registrations incl. `/approve`, `/reject`, `/cancel`, export, `/me/registrations` | `registrations` (+ `approvals`, `schedule`) |
| Dashboard | `dashboard` |
| Emails (no endpoint; triggered by the services above) | `notifications` (outbox + worker + SMTP) |
| `/internal/jobs/send-reminders` *(stretch)* | `jobs` |
| `/health` | `app.ts` |

## 2. Express + Prisma + Azure SQL

### 2.1 Stack

| Concern | Choice | Notes |
|---|---|---|
| Runtime | Node.js 24 LTS | Same locally, in CI and on App Service |
| HTTP | **Express 5** | Rejected promises in async handlers reach the error middleware automatically |
| Language | TypeScript strict, ESM | `tsx watch` in dev, `tsup` bundle for production |
| ORM | Prisma 7 (pinned major) + `@prisma/adapter-mssql` | See the DB doc version note |
| Validation | Zod (from `shared`) |  |
| Auth | `jsonwebtoken`, `bcryptjs` |  |
| Email | **Nodemailer** | One SMTP client for Mailpit, Brevo and Gmail |
| Dates | dayjs + utc/timezone plugins | Email formatting, dashboard day buckets |
| Security | `helmet`, `cors`, `express-rate-limit` |  |
| Logging | `pino` + `pino-http` |  |
| Tests | Vitest + Supertest + real SQL Server 2025 (CI: container) |  |

### 2.2 Layers

```text
        ┌──────────────────────────────────────────────────────────────────────────┐
 HTTP ─►│ app.ts: requestId → logger → helmet → cors → json → [rateLimit] → routes │
        └───────────────┬──────────────────────────────────────────────────────────┘
                        ▼
        routes          wiring only: path + middleware + controller method
                        ▼
        middleware      authenticate (verify JWT, load user) → requireRole(...)
                        ▼
        controllers     parse input with shared Zod schema, call one service method, send DTO
                        ▼
        services        business rules, ownership, locks, transactions, error codes, notifications.enqueue(tx, …)
                        ▼
        repositories    Prisma queries, where/orderBy builders, raw SQL; accept `db` (prisma | tx)
                        ▼
        Azure SQL  ◄──── outbox worker (background loop) ──► EmailTransport (SMTP: Brevo → Gmail | Mailpit | memory)
        ─────────────────────────────────────────────────────────────────────────
        errors thrown anywhere ──► errorHandler ──► { error: { code, message, details, requestId } }
```

| Layer | May do | Must not do |
|---|---|---|
| Route | Choose middleware and controller | Contain logic |
| Controller | `schema.parse(req.*)`, call a service, set status/headers | Touch Prisma, contain rules |
| Service | Enforce SPEC §3 rules, lock rows, run `$transaction`, **enqueue emails inside the transaction**, throw `AppError` | Read `req`/`res`, send email directly |
| Repository | Build and run queries; take `db` so it works inside a transaction | Throw business errors, know HTTP |
| Mapper | Entity → DTO (`status`, `effectiveStatus`, seats; strip `passwordHash`) | Query the DB |
| Worker | Claim outbox rows, render templates, call transport, record result | Touch business tables |

### 2.3 Folder structure

```text
apps/api/
  start.sh                          # App Service startup: migrations with retry, then the server (§2.10)
  prisma.config.ts                  # schema path, migrations path, DATABASE_URL for the CLI
  prisma/  schema.prisma  migrations/  seed.ts
  src/
    server.ts                       # env, createApp(), listen, start outbox worker + onCommit(nudge), graceful shutdown
    app.ts                          # createApp() → express app (tests import this; no worker started)
    config/env.ts
    lib/
      prisma.ts                     # PrismaClient singleton + MSSQL adapter; type Db = PrismaClient | Prisma.TransactionClient
      logger.ts
      clock.ts                      # export const now = () => new Date()
      transaction.ts                # withTransaction(fn): one retry on a deadlock (isDeadlock), wakes the outbox worker after commit (onCommit)
      locks.ts                      # lockUser(tx, userId), lockRegistration(tx, id) → SELECT … WITH (UPDLOCK, ROWLOCK)
    errors/  AppError.ts  errorHandler.ts  notFound.ts
    generated/prisma/                 # Prisma client, created by `prisma generate`; git-ignored
    middleware/  requestId.ts  authenticate.ts  requireRole.ts  rateLimit.ts  requireJobToken.ts
    auth/  tokens.ts (signAccessToken, verifyAccessToken)  passwords.ts (hashPassword, verifyPassword) currentUser.ts
    modules/
      auth/           auth.routes.ts  auth.controller.ts  auth.service.ts
      users/          users.repository.ts  users.mapper.ts
      events/         events.routes.ts  events.controller.ts  events.service.ts  events.repository.ts
                      events.query.ts  events.mapper.ts
      registrations/  registrations.routes.ts  registrations.controller.ts  registrations.service.ts
                      approvals.service.ts  registrations.repository.ts  registrations.mapper.ts registrations.csv.ts
      schedule/       schedule.repository.ts (Q-CONF-1, Q-CONF-2)  schedule.service.ts (assertNoConflict, previewAffected)
      dashboard/      dashboard.routes.ts  dashboard.controller.ts  dashboard.service.ts dashboard.repository.ts
      notifications/  notifications.service.ts (enqueue helpers per EmailType)  outbox.repository.ts
                      outbox.worker.ts  transports/ (EmailTransport.ts smtpTransport.ts failoverTransport.ts memoryTransport.ts)
                      deliveryPolicy.ts (override + skip rules)  render.ts (template lookup)
      jobs/           jobs.routes.ts  reminders.service.ts            # stretch
    utils/  pagination.ts
    types/express.d.ts
  tests/
    setup/globalSetup.ts  setup/perTest.ts  helpers/factories.ts  helpers/auth.ts  helpers/invariants.ts
    auth.test.ts  events.test.ts  registrations.test.ts  approvals.test.ts  conflicts.test.ts
    concurrency.test.ts  notifications.test.ts  outbox.worker.test.ts  dashboard.test.ts  export.test.ts
  .env.example  tsconfig.json  tsup.config.ts  vitest.config.ts  package.json
```

### 2.4 Middleware order (`app.ts`)

```ts
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestId());
  app.use(httpLogger);                                // redacts Authorization and X-Job-Token
  app.use(helmet());
  app.use(cors({
    origin: env.CORS_ORIGIN,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['Content-Disposition', 'X-Request-Id'],
  }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', healthController);

  const api = express.Router();
  api.use('/auth', authRouter);                       // signup/login public; /me and /logout use authenticate inside
  api.use('/internal/jobs', requireJobToken, jobsRouter);   // stretch; machine-to-machine, no user
  api.use(authenticate);                              // every route below needs a valid Bearer token
  api.use('/events', eventsRouter);
  api.use('/registrations', registrationsRouter);
  api.use('/me', meRouter);
  api.use('/dashboard', dashboardRouter);
  app.use('/api/v1', api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
```

### 2.5 Route table

| Method | Path | Middleware | Controller → Service |
|---|---|---|---|
| POST | `/auth/signup` | rateLimit | `auth.signup` → `authService.signup` |
| POST | `/auth/login` | rateLimit | `auth.login` → `authService.login` (saves `timeZone`) |
| GET | `/auth/me` · POST `/auth/logout` | authenticate | `auth.me` · `auth.logout` (204) |
| GET | `/events` | — | `events.list` → `eventsService.list` |
| GET | `/events/:id` | — | `events.get` → `eventsService.getById` (+ `myRegistration`, `conflicts` for participants) |
| POST | `/events` | requireRole(ORGANIZER) | `events.create` → `eventsService.create` |
| PUT | `/events/:id` | requireRole(ORGANIZER) | `events.update` → `eventsService.update` (returns `meta.affectedParticipants`) |
| POST | `/events/:id/conflict-preview` | requireRole(ORGANIZER) | `events.conflictPreview` → `scheduleService.previewAffected` |
| POST | `/events/:id/cancel` | requireRole(ORGANIZER) | `events.cancel` → `eventsService.cancel` |
| DELETE | `/events/:id` | requireRole(ORGANIZER) | `events.remove` → `eventsService.remove` |
| POST | `/events/:id/registrations` | requireRole(PARTICIPANT) | `registrations.create` → `registrationsService.register` |
| GET | `/events/:id/registrations` | requireRole(ORGANIZER) | `registrations.listForEvent` |
| GET | `/events/:id/registrations/export` | requireRole(ORGANIZER) | `registrations.export` |
| POST | `/registrations/:id/approve` | requireRole(ORGANIZER) | `registrations.approve` → `approvalsService.approve` |
| POST | `/registrations/:id/reject` | requireRole(ORGANIZER) | `registrations.reject` → `approvalsService.reject` |
| POST | `/registrations/:id/cancel` | — (service decides) | `registrations.cancel` → `registrationsService.cancel` |
| GET | `/me/registrations` | requireRole(PARTICIPANT) | `registrations.listMine` |
| GET | `/dashboard` | — (by role) | `dashboard.get` |
| POST | `/internal/jobs/send-reminders` | requireJobToken | `jobs.sendReminders` → `remindersService.enqueueDue` *(stretch)* |

`requireRole` checks the *role*. The **service** checks *ownership* (`event.organizerId === user.id`, `registration.userId === user.id`).

### 2.6 Building blocks

**Config (`config/env.ts`)**

```ts
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    CORS_ORIGIN: z.string().min(1).transform((s) => s.split(',').map((o) => o.trim())),
    APP_BASE_URL: z.string().url(),
    JWT_SECRET: z.string().min(32),                        // required: the app refuses to start without it
    JWT_EXPIRES_IN: z.string().default('8h'),
    EMAIL_ENABLED: z.stringbool().default(true),          // Zod 4; with Zod 3 use z.enum(['true','false']).transform(v => v === 'true')
    SMTP_URL: z.string().min(1).optional(),               // Mailpit / Brevo
    EMAIL_FROM: z.string().min(3).optional(),
    SMTP_FALLBACK_URL: z.string().min(1).optional(),      // Gmail
    EMAIL_FROM_FALLBACK: z.string().min(3).optional(),
    EMAIL_OVERRIDE_TO: z.string().email().optional(),
    EMAIL_SKIP_RESERVED_DOMAINS: z.stringbool().default(true),   // false only where Mailpit catches all mail
    EMAIL_WORKER_INTERVAL_MS: z.coerce.number().int().min(1000).default(10_000),
    JOB_TOKEN: z.string().min(32).optional(),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  })
  .refine((e) => !e.EMAIL_ENABLED || (e.SMTP_URL && e.EMAIL_FROM), { path: ['SMTP_URL'], message: 'SMTP_URL and EMAIL_FROM required when EMAIL_ENABLED' })
  .refine((e) => !e.SMTP_FALLBACK_URL || e.EMAIL_FROM_FALLBACK, { path: ['EMAIL_FROM_FALLBACK'], message: 'Required with SMTP_FALLBACK_URL' });

export const env = EnvSchema.parse(process.env);
```

**Database client (`lib/prisma.ts`)**

```ts
export const prisma = new PrismaClient({ adapter: new PrismaMssql(env.DATABASE_URL) });
```

**Transactions (`lib/transaction.ts`)**

```ts
// Model queries report a deadlock as P2034, raw SQL as P2010. The adapter marks both as TransactionWriteConflict.
export function isDeadlock(err: unknown): boolean {
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const meta = err.meta as { driverAdapterError?: { cause?: { kind?: string } } } | undefined;
  return err.code === 'P2034' || meta?.driverAdapterError?.cause?.kind === 'TransactionWriteConflict';
}

let afterCommit: () => void = () => {};                  // tests start no worker, so it does nothing there
export const onCommit = (fn: () => void) => { afterCommit = fn; };   // server.ts: onCommit(() => worker.nudge())

export async function withTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  const run = async () => {
    const result = await prisma.$transaction(fn, { timeout: 10_000, maxWait: 5_000 });
    afterCommit();                                       // only after a successful commit: emails go out at once
    return result;
  };
  try { return await run(); }
  catch (err) {
    if (!isDeadlock(err)) throw err;
    return run();                                       // everything was rolled back, so running it again is safe
  }
}
```

**AppError**

```ts
export class AppError extends Error {
  readonly status: number;
  readonly details?: FieldErrors | ConflictDetails;
  constructor(readonly code: ErrorCode,
              options: { message?: string; details?: FieldErrors | ConflictDetails; cause?: unknown } = {}) {
    super(options.message ?? DEFAULT_MESSAGES[code], { cause: options.cause });
    this.status = ERROR_HTTP_STATUS[code];
    this.details = options.details;
  }
}
```

**Error handler**: the only place that builds error responses

```ts
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = toAppError(err);
  (appError.status >= 500 ? req.log.error : req.log.warn).call(req.log, { err, code: appError.code }, appError.message);
  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.status >= 500 ? DEFAULT_MESSAGES.INTERNAL_ERROR : appError.message,
      details: appError.details,
      requestId: req.id,
    },
  } satisfies ApiErrorBody);
};

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) return new AppError('VALIDATION_ERROR', {
    details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
  });
  if (isBodyParserError(err)) return new AppError('VALIDATION_ERROR', { message: 'Malformed JSON body' });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2025') return new AppError('NOT_FOUND', { cause: err });
    if (err.code === 'P2002' || isDeadlock(err)) return new AppError('CONFLICT', { cause: err });
  }
  return new AppError('INTERNAL_ERROR', { cause: err });
}
```

| Source | Becomes |
|---|---|
| `AppError` | itself |
| `ZodError` | `400 VALIDATION_ERROR` + field `details` |
| Malformed JSON | `400 VALIDATION_ERROR` |
| Prisma `P2025` | `404 NOT_FOUND` |
| Prisma `P2002`, or a deadlock (after one retry) | `409 CONFLICT` (services catch the expected cases first) |
| Anything else | `500 INTERNAL_ERROR`, generic message |

**Controller pattern**

```ts
export const registrationsController = {
  async create(req: Request, res: Response) {
    const { id } = idParamSchema.parse(req.params);
    const input = registrationCreateSchema.parse(req.body);
    res.status(201).json({ data: await registrationsService.register(currentUser(req), id, input) });
  },
  async reject(req: Request, res: Response) {
    const { id } = idParamSchema.parse(req.params);
    const { reason } = rejectSchema.parse(req.body);
    res.json({ data: await approvalsService.reject(currentUser(req), id, reason) });
  },
};
```

> Express 5 makes `req.query` read-only, so controllers parse into local variables.

**Query builder (`events.query.ts`)**

```ts
const statusWhere = (now: Date): Record<EventStatus, Prisma.EventWhereInput> => ({
  UPCOMING:  { cancelledAt: null, startAt: { gt: now } },
  ONGOING:   { cancelledAt: null, startAt: { lte: now }, endAt: { gte: now } },
  COMPLETED: { cancelledAt: null, endAt: { lt: now } },
  CANCELLED: { cancelledAt: { not: null } },
});

export function buildEventWhere(q: EventListQuery, user: AuthUser, now: Date): Prisma.EventWhereInput {
  const and: Prisma.EventWhereInput[] = [];
  if (q.owner === 'me') and.push({ organizerId: user.id });
  if (q.status?.length) and.push({ OR: q.status.map((s) => statusWhere(now)[s]) });
  if (q.category?.length) and.push({ category: { in: q.category } });
  if (q.from) and.push({ startAt: { gte: q.from } });
  if (q.to) and.push({ startAt: { lte: q.to } });
  if (q.search) and.push({ OR: [
    { name: { contains: q.search } }, { venue: { contains: q.search } }, { description: { contains: q.search } },
  ] });
  return { AND: and };
}
// hasSeats (approved + unexpired pending < capacity) compares a sum of two columns with a third,
// which Prisma's where can't express → events.repository adds it as a raw id subquery:
//   id IN (SELECT id FROM events WHERE approved_count + CASE WHEN start_at > :now THEN pending_count ELSE 0 END < capacity)
// or the list query is written with $queryRaw when hasSeats is set. Owner: M3.

const SORTABLE = { startAt: 'startAt', name: 'name', capacity: 'capacity', createdAt: 'createdAt' } as const;
export const buildEventOrderBy = (q: EventListQuery): Prisma.EventOrderByWithRelationInput[] =>
  [{ [SORTABLE[q.sortBy]]: q.order }, { id: 'asc' }];
```

**Mapper**

```ts
export function toEventDto(e: EventWithOrganizer, now: Date): EventDto {
  const pendingLive = unexpiredPending(e, now);        // 0 once the event has started or is cancelled
  const availableSeats = e.capacity - e.approvedCount - pendingLive;
  return {
    id: e.id, name: e.name, description: e.description, category: e.category, venue: e.venue,
    startAt: e.startAt.toISOString(), endAt: e.endAt.toISOString(), capacity: e.capacity,
    requiresApproval: e.requiresApproval,
    status: deriveEventStatus(e, now),
    approvedRegistrations: e.approvedCount, pendingRegistrations: pendingLive,
    availableSeats, isFull: availableSeats === 0,
    cancelledAt: e.cancelledAt?.toISOString() ?? null, cancellationReason: e.cancellationReason,
    organizer: { id: e.organizer.id, name: e.organizer.name },
    createdAt: e.createdAt.toISOString(), updatedAt: e.updatedAt.toISOString(),
  };
}
```

**Service: register** (DB doc §3.6 W1)

```ts
export async function register(user: AuthUser, eventId: string, input: RegistrationCreateInput) {
  const at = now();
  const snapshot = toSnapshot(input, user);           // email always from the account

  try {
    const registration = await withTransaction(async (tx) => {
      await lockUser(tx, user.id);                                         // 1. user lock (conflict rule)

      const existing = await registrationsRepo.findByEventAndUser(tx, eventId, user.id);
      if (existing?.status === 'PENDING' || existing?.status === 'APPROVED') throw new AppError('DUPLICATE_REGISTRATION');
      if (existing?.status === 'REJECTED') throw new AppError('REGISTRATION_REJECTED');

      const reserved = await eventsRepo.reserveSeat(tx, eventId, at);     // 2. conditional UPDATE (event lock)
      if (reserved === 0) throw await explainClosedEvent(tx, eventId, at); //    NOT_FOUND | EVENT_NOT_OPEN | EVENT_FULL

      const event = await eventsRepo.getForRegistration(tx, eventId);      // 3. locked row: times, requiresApproval
      await scheduleService.assertNoConflict(tx, user.id, event, at);      // 4. EVENT_TIME_CONFLICT + details

      const status = event.requiresApproval ? 'PENDING' : 'APPROVED';
      const reg = existing
        ? await registrationsRepo.reactivate(tx, existing.id, snapshot, status, at) // WHERE status = 'CANCELLED'
        : await registrationsRepo.create(tx, { ...snapshot, eventId, userId: user.id, status, registeredAt: at,
                                               decidedAt: status === 'APPROVED' ? at : null });

      await notifications.onRegistered(tx, reg, event);                     // 5. outbox rows, same transaction
      return reg;
    });
    return toRegistrationDto(registration, at);
  } catch (err) {
    if (isUniqueViolation(err)) throw new AppError('DUPLICATE_REGISTRATION', { cause: err });
    throw err;
  }
}
```

**Service: schedule** (`schedule.service.ts`)

```ts
export async function assertNoConflict(db: Db, userId: string, target: { id: string; startAt: Date; endAt: Date }, at: Date) {
  const clashes = await scheduleRepo.findClashes(db, userId, target, at);   // Q-CONF-1
  if (clashes.length) {
    throw new AppError('EVENT_TIME_CONFLICT', {
      message: `This event overlaps with "${clashes[0].name}".`,
      details: { conflicts: clashes.map(toConflictDto) },
    });
  }
}

export async function previewAffected(user: AuthUser, eventId: string, range: { startAt: Date; endAt: Date }) {
  await getOwnedEvent(prisma, eventId, user);
  return { affectedParticipants: await scheduleRepo.countAffected(prisma, eventId, range, now()) }; // Q-CONF-2
}
```

**Service: approvals** (`approvals.service.ts`, DB doc W2/W3)

```ts
export async function approve(organizer: AuthUser, registrationId: string) {
  const at = now();
  // Outside the transaction, and only values that never change: { userId, eventId, organizerId }
  const ref = await registrationsRepo.getRef(prisma, registrationId);
  if (!ref) throw new AppError('NOT_FOUND');
  if (ref.organizerId !== organizer.id) throw new AppError('FORBIDDEN');

  return withTransaction(async (tx) => {
    await lockUser(tx, ref.userId);                                            // first statement; same lock order as register
    if ((await registrationsRepo.markApproved(tx, registrationId, organizer.id, at)) === 0) throw new AppError('REGISTRATION_NOT_PENDING');
    if ((await eventsRepo.movePendingToApproved(tx, ref.eventId, at)) === 0) throw new AppError('EVENT_NOT_OPEN');

    const reg = await registrationsRepo.getWithEvent(tx, registrationId);      // read after the locks: current event times
    await scheduleService.assertNoConflict(tx, reg.userId, reg.event, at);    // safeguard after time edits

    await notifications.onApproved(tx, reg);
    return toRegistrationDto(reg, at);
  });
}
// reject(): same shape: getRef → lockUser → markRejected(reason) → decrementPending → notifications.onRejected
```

**Service: cancel** (`registrations.service.ts`, DB doc W4) follows the same order: `getRef` and the authorization check below → `lockUser` → `lockRegistration` → use the status it returns to check the allowed statuses and choose the counter → update registration and event → outbox. Don't use a status read before `lockRegistration` (DB doc §3.6).

**Registration cancel authorization**

| Actor | Allowed statuses | `cancelReason` | Email |
|---|---|---|---|
| Registrant | `PENDING` (not expired), `APPROVED` | `BY_PARTICIPANT` | none |
| Event owner | `APPROVED` | `BY_ORGANIZER` | `REGISTRATION_CANCELLED` |
| Anyone else | → `403 FORBIDDEN` | — | — |

**Event update rules** (DB doc W5), in order:

1. `getOwnedEvent` → 404/403.
2. Status CANCELLED/COMPLETED → `EVENT_NOT_EDITABLE`.
3. ONGOING and `startAt` changed → `VALIDATION_ERROR` (`startAt`).
4. `startAt` changed and `≤ now` → `VALIDATION_ERROR` (`startAt`).
5. Conditional UPDATE; 0 rows → `CAPACITY_BELOW_ACTIVE_REGISTRATIONS` (details: "15 seats are held") or `EVENT_NOT_EDITABLE`. Held seats = approved + unexpired pending.
6. If start/end/venue changed: `affected = countAffected(...)`, `notifications.onEventUpdated(tx, event, changes, affectedUserIds)`.
7. Respond `{ data: EventDto, meta: { affectedParticipants } }`.

**CSV export**: unchanged pattern (BOM, `Content-Disposition`), new columns per SPEC FR-05. The Status column is `effectiveStatus`.

**Registration list filter**: `status` filters on the effective status (`PENDING` = unexpired only, `EXPIRED` = undecided after the start). The list, its total and the CSV export share one where-builder (DB doc §3.7).

### 2.7 Sequence diagrams

**Registration with approval and conflict check**

```mermaid
sequenceDiagram
  participant W as Web (wizard)
  participant S as RegistrationsService
  participant D as Azure SQL
  participant O as Outbox worker
  W->>S: POST /events/:id/registrations
  S->>D: BEGIN
  S->>D: SELECT users … WITH (UPDLOCK) (participant)
  S->>D: SELECT registration (event,user)
  alt PENDING/APPROVED or REJECTED
    S-->>W: 409 DUPLICATE_REGISTRATION / REGISTRATION_REJECTED
  end
  S->>D: UPDATE events SET approved|pending +1 WHERE open AND seats left
  alt 0 rows
    S->>D: ROLLBACK
    S-->>W: 409 EVENT_FULL / EVENT_NOT_OPEN
  end
  S->>D: SELECT clashing seat-holding registrations (Q-CONF-1)
  alt clash
    S->>D: ROLLBACK
    S-->>W: 409 EVENT_TIME_CONFLICT { conflicts }
  end
  S->>D: INSERT/reactivate registration (PENDING or APPROVED)
  S->>D: INSERT email_outbox rows
  S->>D: COMMIT
  S-->>W: 201 { data }
  O->>D: claim PENDING outbox rows
  O->>O: render template, send via SMTP (Brevo → Gmail)
  O->>D: mark SENT / retry later
```

**Approve**

```mermaid
sequenceDiagram
  participant W as Web (approval queue)
  participant S as ApprovalsService
  participant D as Azure SQL
  W->>S: POST /registrations/:id/approve
  S->>D: read fixed IDs only (participant, event, organizer) → 404 / 403
  S->>D: BEGIN · lock participant user row
  S->>D: UPDATE registrations SET APPROVED WHERE status = PENDING
  S->>D: UPDATE events pending-1, approved+1 WHERE start_at > now
  S->>D: read registration + current event times
  S->>D: conflict safeguard (Q-CONF-1)
  S->>D: INSERT outbox REGISTRATION_APPROVED · COMMIT
  S-->>W: 200 { data } (or 409 REGISTRATION_NOT_PENDING / EVENT_NOT_OPEN / EVENT_TIME_CONFLICT)
```

### 2.8 Cross-cutting concerns

| Concern | Implementation |
|---|---|
| Request ID | in/out header; in logs and error bodies |
| Logging | one line per request; redacts `authorization`, `x-job-token` and any `password` field; never logs bodies or email content (personal data) |
| Security headers / CORS / body limit | `helmet()`; allow-list from `CORS_ORIGIN`; JSON 100 kb |
| Rate limiting | `/auth/login`, `/auth/signup`: 10/min/IP |
| Time | `lib/clock.ts#now()`; tests use `vi.useFakeTimers({ toFake: ['Date'] })` + `vi.setSystemTime` |
| Transactions & locks | `withTransaction` (timeout 10 s, one retry on a deadlock); `lockUser` always before any event-row write in register/approve/reject/cancel, and the first statement of the transaction; nothing that can change is read before it (DB doc §3.6) |
| Health | `GET /health`, DB `SELECT 1` (+ outbox backlog count in the body for debugging) |
| Graceful shutdown | stop the worker loop, `server.close()`, `prisma.$disconnect()` |
| Personal data | `passwordHash` never leaves the users layer; the worker deletes `SENT`, `SKIPPED` and `FAILED` outbox rows older than 30 days |

### 2.9 Testing architecture

```text
vitest.config.ts (api): environment node · globalSetup (test DB migrate reset) · setupFiles (empty all tables) ·
                        fileParallelism: false
```

- `createApp()` via Supertest; the worker is **not** started in tests. Tests call `processOutboxOnce(memoryTransport)`.
- Emptying the tables means `DELETE FROM` in this order: `email_outbox`, `registrations`, `events`, `users`. SQL Server doesn't allow `TRUNCATE` on a table that a foreign key points to.
- Factories: `createOrganizer`, `createParticipant`, `createEvent({ startsIn: '2d', durationH: 2, capacity, requiresApproval })`, `createRegistration({ status })`. They keep counters correct.
- `helpers/auth.ts#as(user)` returns `{ Authorization: 'Bearer <token>' }`, signed with the real `signAccessToken` and the test `JWT_SECRET`, so tests don't need a login call per test. `auth.test.ts` covers the real signup/login endpoints and token failure cases (T-AUTH-5/6).
- Password hashing in factories uses bcryptjs cost 4 (fast tests). Production code always uses cost 10.
- `helpers/invariants.ts#expectCountersConsistent()` (INV-5) runs after every registration/approval test.
- Concurrency tests: 5 parallel registrations for 1 seat; same user × two overlapping events in parallel; approve vs withdraw in parallel (T-APR-6).
- Notification tests assert outbox rows (type, recipient, payload) per trigger, and **no rows** when the action fails.

### 2.10 Build & deploy

| Step | Detail |
|---|---|
| Dev | Local SQL Server 2025 running (`docs/dev-setup.md`; alternative: `docker compose -f docker-compose.dev.yml up -d mssql`), `EMAIL_ENABLED=false` → `npm run db:migrate -w apps/api` → `npm run dev -w apps/api` |
| Build | `tsup` bundle with `noExternal: ['@event-portal/shared']` |
| Prisma client | `prisma generate` in CI (Linux) |
| Artifact | `dist/` + `start.sh` + `prisma/` + `prisma.config.ts` + minimal `package.json` (`@prisma/client`, `@prisma/adapter-mssql`, `prisma`, `dotenv`, `nodemailer`) → `npm install --omit=dev` |
| Startup command | `sh start.sh`: applies migrations, then starts the HTTP server **and** the outbox worker |
| App settings | `DATABASE_URL`, `CORS_ORIGIN`, `APP_BASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `EMAIL_*`, `SMTP_*`, `JOB_TOKEN`, `LOG_LEVEL` |
| Instance count | **1** (the worker assumes a single instance; the claim UPDATE prevents double sends anyway) |

**Startup script (`apps/api/start.sh`)**

```sh
#!/bin/sh
# Azure SQL can refuse connections for a moment (restart, scaling, resume after a pause), so migrations are retried.
attempt=1
until npx prisma migrate deploy; do
  if [ "$attempt" -ge 6 ]; then
    echo "Migrations failed after $attempt attempts" >&2
    exit 1
  fi
  attempt=$((attempt + 1))
  sleep 10
done
exec node dist/server.js
```

- This is the **only** place where migrations run on Azure. The deploy workflow doesn't touch the database, so its firewall only has to allow App Service (plus M1 for a moment, to load the demo data: DB doc §3.9).
- The server starts only after the migrations succeeded, so it needs no connection retry of its own.
- `exec` lets the server receive App Service's stop signal directly (graceful shutdown, §2.8).
- Add `*.sh text eol=lf` to `.gitattributes`. With Windows line endings the script fails on Linux.

> ⚠ Packaging the workspace app for App Service is the riskiest deploy step. M1 deploys a hello-world with `/health` + Prisma + one test email on **Day 2**.


## 3. Notifications (email) design

### 3.1 Flow

```text
service (inside transaction)
   └─ notifications.onX(tx, …)  ──INSERT──►  email_outbox (PENDING, payload JSON)
                                                │  COMMIT
outbox.worker (setInterval EMAIL_WORKER_INTERVAL_MS, plus nudge() from withTransaction after commit)
   ├─ claim batch (conditional UPDATE → SENDING)
   ├─ deliveryPolicy: override / skip?
   ├─ render(type, payload, recipientTimeZone) → { subject, html, text }   (shared/email/templates)
   ├─ transport.send(message)   ── failoverTransport: primary (Brevo) → fallback (Gmail)
   └─ mark SENT (provider) | retry with backoff | FAILED after 5 attempts | SKIPPED
```

`nudge()` starts a poll right away and returns without waiting or throwing; if a poll is already running, one more follows it. Services never call it themselves. The worker writes with `prisma` directly, not `withTransaction`, so it doesn't wake itself.

### 3.2 Triggers → enqueue helpers (`notifications.service.ts`)

| Helper | Called from | Rows queued |
|---|---|---|
| `onRegistered(tx, reg, event)` | register | PENDING → `REGISTRATION_RECEIVED` (participant) + `NEW_REGISTRATION_REQUEST` (organizer); APPROVED → `REGISTRATION_CONFIRMED` |
| `onApproved(tx, reg)` | approve | `REGISTRATION_APPROVED` |
| `onRejected(tx, reg, reason)` | reject | `REGISTRATION_REJECTED` |
| `onCancelledByOrganizer(tx, reg)` | organizer cancel | `REGISTRATION_CANCELLED` |
| `onEventCancelled(tx, event, recipients)` | cancel event | `EVENT_CANCELLED` × N (bulk `createMany`) |
| `onEventUpdated(tx, event, changes, affectedUserIds)` | update with time/venue change | `EVENT_UPDATED` × N (`hasConflict` per recipient) |
| `enqueueReminders(now)` *(stretch)* | `/internal/jobs/send-reminders` | `EVENT_REMINDER` per approved registration, `dedupeKey = REMINDER:<registrationId>` |

The payload is a small JSON snapshot (event name, times, venue, recipient name, reason, deep link path). The worker doesn't re-query business tables, so the email reflects the moment of the action.

### 3.3 Transports

```ts
export interface EmailMessage { to: string; from: string; subject: string; html: string; text: string }
export interface EmailTransport { name: string; send(msg: Omit<EmailMessage, 'from'>): Promise<{ provider: string }> }
```

| Implementation | Used in | Notes |
|---|---|---|
| `smtpTransport(url, from, name)` | the Mailpit laptop (`smtp://localhost:1025`), Azure (Brevo `smtp-relay.brevo.com:587`, Gmail `smtp.gmail.com:465`) | Nodemailer `createTransport(url)`; connection pooling on |
| `failoverTransport(primary, fallback?)` | Azure | tries primary; on **any** error tries fallback once; returns the provider that worked; throws if both fail |
| `memoryTransport()` | tests | stores messages in an array; can be told to fail N times |
| *(optional)* `consoleTransport()` | quick local runs without Mailpit | logs subject + recipient only |

Selection in `server.ts`: `EMAIL_ENABLED=false` → worker not started (rows wait as PENDING). Otherwise `failoverTransport(smtp(SMTP_URL, EMAIL_FROM, 'brevo'|'mailpit'), SMTP_FALLBACK_URL ? smtp(SMTP_FALLBACK_URL, EMAIL_FROM_FALLBACK, 'gmail') : undefined)`. Gmail requires `From` to be the Gmail account itself, hence the separate `EMAIL_FROM_FALLBACK`.

### 3.4 Delivery policy (`deliveryPolicy.ts`)

| Rule | Behaviour |
|---|---|
| `EMAIL_OVERRIDE_TO` set | Send to that address; subject prefixed `[to: original@x]`. Used for the demo with seeded users. |
| No override, `EMAIL_SKIP_RESERVED_DOMAINS` is `true` (the default) and the recipient domain is reserved (`.test`, `.example`, `.invalid`, `localhost`) | Mark `SKIPPED` (no send) |
| Otherwise | Send to the real recipient |

The dev `.env.example` sets `EMAIL_ENABLED=false`, because Mailpit can't be installed on the work laptops. The laptop with Mailpit and the Docker Compose demo set `EMAIL_ENABLED=true` and `EMAIL_SKIP_RESERVED_DOMAINS=false`: their only SMTP server is Mailpit, and all seeded users are `@demo.test`. It's a separate setting, not tied to `NODE_ENV`, because the Compose demo runs in production mode. **Never set it to `false` on Azure.**

### 3.5 Retry, failure & limits

- Backoff after a failed attempt: 1 min → 5 min → 15 min → 1 h → `FAILED` (5 attempts total).
- Provider daily caps (Brevo ~300/day, Gmail ~500/day) surface as SMTP errors → the failover tries Gmail → otherwise retried later. Our volume is far below these caps.
- Stuck `SENDING` rows (process died mid-send) older than 10 min return to `PENDING`. A rare duplicate email is acceptable (at-least-once delivery).
- On App Service F1 the worker only runs while the app is awake. User actions wake it, so action emails go out within seconds.

### 3.6 Templates

- `shared/email/templates/<type>.ts` → `(payload, ctx: { timeZone, appBaseUrl }) => { subject, html, text }`.
- One HTML layout with inline styles, a single CTA button, a plain-text version, and every interpolated value passed through `escapeHtml`.
- Times are rendered with `formatEventTime(startAt, endAt, timeZone)`, e.g. "Sun, 10 Jan 2027, 10:00–14:00 (Asia/Kolkata)".
- Unit-tested with snapshot tests on `text` and assertions on `subject`.

### 3.7 Provider setup checklist (M1, Day 1–2)

- [ ] Brevo free account → verify the sender (team Gmail) → create an SMTP key → `SMTP_URL`, `EMAIL_FROM`.
- [ ] Team Gmail → 2-Step Verification → App Password → `SMTP_FALLBACK_URL`, `EMAIL_FROM_FALLBACK`.
- [ ] Store both in App Service settings and the password manager, never in the repo or in GitHub (`docs/security.md`).
- [ ] Send a test email from the deployed App Service (port 587/465 outbound) to confirm it arrives, and check spam.

## 4. Authentication

Decision (ADR-003): email + password accounts with stateless **JWT access tokens** (HS256). Rules are in `SPEC.md` §9. This section covers the implementation.

### 4.1 Building blocks

```ts
// auth/passwords.ts
const COST = env.NODE_ENV === 'test' ? 4 : 10;
export const hashPassword = (plain: string) => bcrypt.hash(plain, COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

// auth/tokens.ts
export interface AccessTokenClaims { sub: string; role: Role }

export function signAccessToken(user: { id: string; role: Role }) {
  const token = jwt.sign({ role: user.role }, env.JWT_SECRET, {
    algorithm: 'HS256', subject: user.id, expiresIn: env.JWT_EXPIRES_IN,
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, expiresAt: new Date(exp * 1000).toISOString() };
}

export function verifyAccessToken(token: string): AccessTokenClaims | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });   // checks signature + exp
    return typeof payload === 'object' && payload.sub ? { sub: payload.sub, role: payload.role as Role } : null;
  } catch {
    return null;                                                                    // expired, tampered, wrong alg
  }
}
```

```ts
// middleware/authenticate.ts
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.header('authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const claims = token ? verifyAccessToken(token) : null;
  if (!claims) throw new AppError('UNAUTHENTICATED');

  const user = await usersRepo.findAuthUserById(prisma, claims.sub);   // role & existence from the DB
  if (!user) throw new AppError('UNAUTHENTICATED');
  req.user = user;                                                     // AuthUser: id, name, email, role, timeZone
  next();
};
```

### 4.2 Auth service

| Method | Steps | Errors |
|---|---|---|
| `signup(input)` | `signupSchema.parse` → lower-case email → `hashPassword` → `users.create` (catch unique violation) → `signAccessToken` | `VALIDATION_ERROR`, `EMAIL_ALREADY_EXISTS` |
| `login({ email, password, timeZone })` | find by lower-cased email → if missing, still run `verifyPassword` against a fixed dummy hash (similar response time, so timing doesn't reveal which emails exist) → compare → update `timeZone` if valid → `signAccessToken` | `INVALID_CREDENTIALS` (same for unknown email and wrong password), `RATE_LIMITED` |
| `me(user)` | load the full profile by `user.id` (`req.user` has no phone, organization or designation) → return `toUserDto(profile)` | `UNAUTHENTICATED` |
| `logout()` | no server state; `204` | — |

Response for signup/login: `{ data: { token, expiresAt, user: UserDto } }`. `UserDto` never contains `passwordHash`: the users repository selects it only inside `login`.

### 4.3 Security notes

| Concern | Handling |
|---|---|
| Secret | `JWT_SECRET` ≥ 32 random chars; different per environment; App Service setting + GitHub secret; required at startup |
| Algorithm confusion | `algorithms: ['HS256']` on verify; `none` is rejected |
| Role changes / deleted users | Role and existence read from the DB on every request; the token's `role` claim is informational only |
| Brute force | `express-rate-limit` on signup/login (10/min/IP) |
| Logging | `Authorization` header and `password` fields are redacted |
| Token theft (XSS) | Token in `localStorage` (ADR-009): mitigated by React's escaping, no `dangerouslySetInnerHTML`, `helmet` headers, 8 h expiry |
| Revocation | Not supported (stateless). Logout is client-side. Known limitation in README. |
| bcrypt input limit | Passwords capped at 72 chars by the schema |

`requireJobToken` (stretch, reminders): constant-time compare of `X-Job-Token` with `JOB_TOKEN` → else `401 UNAUTHENTICATED`. No user is attached.

### 4.4 Frontend impact

- `features/auth/tokenStorage.ts` keeps `{ token, expiresAt, userId }` in `localStorage`. The axios request interceptor adds `Authorization: Bearer`. The response interceptor ends the session (clears the token and query cache, keeps drafts) and redirects to `/login` with a "session expired" message only when the error code is `UNAUTHENTICATED` **and** the request carried a token. `401 INVALID_CREDENTIALS` is passed through to the login form, which shows "Invalid email or password".
- On app start: if a token exists and hasn't expired, call `GET /auth/me` to restore the user. Otherwise clear it.
- `features/registrations/draftStorage.ts` keeps wizard drafts in `sessionStorage` under `registration-draft:<userId>:<eventId>`:

  | When | Drafts in this tab |
  |---|---|
  | Successful submit | Delete that draft |
  | User logs out | Delete all |
  | Login, signup or session restore | Delete those of any other user |
  | Session expires (`401`, or an expired token on app start) | Keep, so the same user can continue |

- `AuthContext` listens for the browser's `storage` event, which fires only in the *other* tabs. If the stored `userId` differs from the user in memory (or is gone), it clears the query cache and reloads the page. Without this, a tab still showing user A would send requests with user B's token. Deleting drafts at logout isn't enough on its own, because each tab has its own `sessionStorage`.
- Login and signup send `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- Guards (`RequireAuth`, `RequireRole`) read the user from `AuthContext`.

## 5. Effort & Day-2 readiness

### 5.1 Effort estimate (person-days, backend only)

| Work item | Effort |
|---|---|
| Server skeleton, config, errors, logging | 0.75 |
| Data layer (schema, migrations, CHECK constraints, seed, local DB) | 1.5 |
| Auth (JWT: signup, login, `/me`, middleware, rate limit, tests) | 1.25 |
| Events endpoints + rules (incl. time-change preview) | 1.5 |
| Registrations endpoints + rules (+ CSV) | 1.5 |
| **Approval** (approve/reject, state machine) | 1.0 |
| **Schedule conflicts** (queries, user lock, preview) | 0.75 |
| **Notifications** (outbox + worker + transports + 8 templates + provider setup) | 2.0 |
| Dashboard endpoint | 0.75 |
| Integration tests | 1.5 |
| Azure deploy (incl. SMTP secrets and test email) | 1.0 |
| **Total** | **≈ 13.5** |
| *Stretch: reminders job + cron workflow* | +0.5 |

Team capacity is about 30 person-days. The backend uses ~45 % of it, spread across all five members (§6). That leaves enough for the frontend if the stretch items stay stretch.

### 5.2 Plan

- **Auth: JWT signup/login + `authenticate` + `requireRole` on Day 2** (M1). Every other module depends on `req.user`, so this goes first. Until it merges, members use the `as(user)` test helper and MSW.
- **Starting code:** M1 writes the skeleton, schema, login API and test setup alone. The login API with its tests is the example everyone copies (`docs/tasks.md`, S-01 to S-07).
- **Email: build the outbox + worker + one template on Day 2** (M3). M1 then checks the email in Mailpit. The other templates and triggers are then small, independent PRs. Brevo/Gmail are only configuration on Azure.
- **API first, screens as soon as their design is approved.** Screens develop against MSW handlers and switch to the real API endpoint by endpoint.

**Day-2 readiness checklist** (if an item is red at the end of Day 2, raise it in the daily update and apply the listed fallback)

| Check | Fallback if it fails |
|---|---|
| M1 checked **every** laptop on a call: Node 24, SQL Server 2025 with TCP (not LocalDB), app login (`docs/dev-setup.md`) | Use the SQL Server container in `docker-compose.dev.yml`; pair with a member whose setup works |
| `npm run db:reset` creates schema (incl. CHECK constraints) + seed | M1 (schema) or M5 (seed) fixes it before feature work merges |
| `GET /health` works locally **and** on App Service against Azure SQL (tier confirmed, firewall allows App Service, `migrate deploy` ran) | Keep developing locally; M1 builds the full-stack `docker-compose.yml` for the demo (SPEC §6); record the limitation |
| One test email delivered from App Service via Brevo (and via Gmail with the primary disabled) | Use whichever provider works; show Mailpit in the demo if neither does |
| CI runs API tests against the SQL Server service container | Block merges until fixed (it's the quality gate) |
| `AppError`/`errorHandler`/`authenticate` (JWT)/`requireRole`/`withTransaction`/`lockUser`/outbox enqueue merged, with one example endpoint + test | Members code against the agreed stubs; M1 merges the real ones first thing on Day 3 |

## 6. Ownership mapping

Each member owns their module end to end (routes → service → data → tests), plus the MSW handlers for their endpoints. M1 sets up the API tests; M5 sets up MSW and the web tests.

| Member | Backend ownership |
|---|---|
| **M1 Platform & Auth** | `app.ts`, config, errors, logging, `lib/*` (incl. `withTransaction`, `lockUser`), `packages/shared` core, Prisma schema & migrations, API test setup, JWT auth (signup, login, middleware, rate limit), `/health`, deploy pipeline, Brevo/Gmail accounts & secrets |
| **M2 Event Management** | `events.service` create/update/cancel/delete incl. time-change flow (`onEventUpdated`, `onEventCancelled` calls), approval switch, events write tests (T-EVT-\*) |
| **M3 Discovery + Notifications** | `events.query.ts`, `GET /events`, `GET /events/:id` (incl. conflicts payload), list tests (T-LIST-\*); **`notifications` module**: outbox repository, worker, transports, delivery policy, `shared/email` templates, (stretch) reminders job (T-MAIL-\*, T-CONF-5) |
| **M4 Registration, Approval & Conflicts** | `registrations.service.register`, reactivation, participant cancel/withdraw, `/me/registrations`, **`approvals.service`**, **`schedule` module**, concurrency tests (T-REG-\*, T-APR-1/2/4/6, T-CONF-1 to 4, T-RM-3) |
| **M5 Reg. Mgmt & Dashboard** | registration list/search/organizer cancel, CSV export, `dashboard` module (pending stats), reject-reason validation, seed data, T-RM-\* except T-RM-3, T-APR-3/5, T-DASH-1 |

Shared-file protocol: in the starting code, M1 creates empty route files, stub services and the `notifications.onX` signatures, so every member works in their own files.
