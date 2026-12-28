# Developer setup (Windows)

Everyone uses the same versions. M1 checks each laptop on a call (step 4).

| Tool | Version |
|---|---|
| Node.js | **24.24.0** exactly |
| npm | **11.21.3** (comes with Node 24.24.0) |
| SQL Server | **2025**, Developer or Express. LocalDB doesn't work |
| Git | current Git for Windows |

## 1. Node

Install Node 24.24.0 from <https://nodejs.org/dist/v24.24.0/> (`node-v24.24.0-x64.msi`). It replaces an older Node and npm. Then clone the team repo.

## 2. SQL Server

The app connects over TCP with a SQL login. Both are often switched off after installation.

1. **Turn on TCP.** Open *SQL Server 2025 Configuration Manager* (or run `SQLServerManager17.msc`) → *SQL Server Network Configuration* → *Protocols* → **TCP/IP** → *Enable*. Then open its properties → *IP Addresses* → **IPAll**: clear *TCP Dynamic Ports* and set *TCP Port* to `1433`.
2. **Allow SQL logins.** In SQL Server Management Studio, connect with Windows Authentication → right-click the server → *Properties* → *Security* → **SQL Server and Windows Authentication mode**.
3. **Restart** the SQL Server service in Configuration Manager.
4. **Create a login for the app.** Run this in Management Studio with a password you use nowhere else (letters and digits only, so it needs no escaping in the address):

   ```sql
   CREATE LOGIN event_portal_app WITH PASSWORD = '<your local password>';
   ALTER SERVER ROLE dbcreator ADD MEMBER event_portal_app;
   ```

   The app uses this login instead of the administrator account `sa`. `dbcreator` lets it create its own databases: `event_portal`, `event_portal_test`, and a temporary one for `migrate dev`.

Don't create the databases yourself. The first `npm run db:migrate` does it, and the login must own them.

## 3. Project

Once M1's starting code is merged:

1. Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example` to `apps/web/.env`.
2. In `apps/api/.env`, set:

   ```text
   DATABASE_URL="sqlserver://localhost:1433;database=event_portal;user=event_portal_app;password=<your local password>;encrypt=true;trustServerCertificate=true"
   ```

   For `JWT_SECRET`, generate your own value: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
3. Install everything and create the database:

   ```powershell
   npm ci
   npm run db:migrate -w apps/api
   ```

   Then fill it with demo data. **Skip this until task M5-02 is merged**: before that, the command fails.

   ```powershell
   npm run db:seed -w apps/api
   ```
4. Start the API and the web app, each in its own terminal. `Ctrl+C` stops them.

   | Command | Open | Expected |
   |---|---|---|
   | `npm run dev -w apps/api` | <http://localhost:4000/health> | `{"status":"ok","db":"up"}` |
   | `npm run dev -w apps/web` | <http://localhost:5173> | The page "Dashboard". A blank page means that `apps/web/.env` is missing |

**Email is off on work laptops** (`EMAIL_ENABLED=false`). Emails wait in the `email_outbox` table, where you can look at them, and the tests check them.

**Every day:** `git switch dev`, `git pull`, `npm ci`, `npm run db:migrate -w apps/api`, then create a branch for your task.

- **`npm run db:reset -w apps/api`** deletes everything in your local database and fills it again. Run it yourself: Prisma stops AI tools from doing it until a person agrees.
- The API tests reset `event_portal_test` in the same way. If your AI tool runs them, Prisma asks for that agreement. Agree only if the database is `event_portal_test` on `localhost`.
- In VS Code, install the ESLint, Prettier and EditorConfig extensions and turn on *Format on Save*.

## 4. Checklist for the call

| Check | Expected |
|---|---|
| `node -v` | `v24.24.0` |
| `npm -v` | `11.21.3` |
| `Test-NetConnection localhost -Port 1433` | `TcpTestSucceeded : True` |
| Management Studio: connect to `localhost,1433` with *SQL Server Authentication* as `event_portal_app` | Connects. This proves TCP and SQL logins at once |
| There: `SELECT @@VERSION` | `Microsoft SQL Server 2025` |

## 5. Docker

`docker-compose.dev.yml` runs SQL Server 2025 and Mailpit (about 2 GB of memory). CI uses the same SQL Server image. If a test passes on your laptop but fails in CI, CI is right.

After the first start, connect to `localhost` as `sa` with the password from the compose file and create the login from step 2.4. An installed SQL Server must be stopped first, because both use port 1433.

**The installed SQL Server doesn't work:** `docker compose -f docker-compose.dev.yml up -d mssql`

**Checking emails (M1, on the personal laptop):** read the rule in `docs/security.md` first. Install Node 24.24.0 there too, then:

1. `docker compose -f docker-compose.dev.yml up -d`
2. Do step 3, and set these in `apps/api/.env`:

   ```text
   EMAIL_ENABLED=true
   SMTP_URL=smtp://localhost:1025
   EMAIL_SKIP_RESERVED_DOMAINS=false
   ```

3. Start the app, trigger the emails and look at them at <http://localhost:8025>. None of them leaves the laptop.

Do this right after M3-03, M3-08 and M3-09, and tell M3 the result.

## 6. Problems

| Message | Cause |
|---|---|
| `EBADDEVENGINES` | Wrong Node or npm version. Step 1 |
| `ESTRICTALLOWSCRIPTS` | A package wants to run an unreviewed install script. Ask M1; don't bypass it |
| `ETARGET … with a date before …` | That version is less than 7 days old. Take an older one |
| `P1001: Can't reach database server` | SQL Server isn't running, or TCP is off. Steps 2.1 and 2.3 |
| `Login failed for user` | Wrong password, or SQL logins are off. Step 2.2 |
| `P1009: Database … already exists` | The database was created by another login, so yours can't open it. In Management Studio: `ALTER AUTHORIZATION ON DATABASE::event_portal TO event_portal_app;` |
| Scripts fail with `\r` or `not found` in CI | Windows line endings. `.gitattributes` prevents it; run `git add --renormalize .` |
