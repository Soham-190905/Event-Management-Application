# Secrets and package security

## 1. Secrets

### Who has what

| Secret | Who | Where it lives |
|---|---|---|
| Azure account, Azure SQL password | M1 and one backup person | Password manager; App Service settings |
| Brevo key, Gmail app password | M1 and the same backup | Password manager; App Service settings |
| Production `JWT_SECRET` | M1 | App Service settings only |
| Deploy access for GitHub | Nobody types it | OIDC login for the API; GitHub secret for Static Web Apps |
| Local `.env` | Each member | Own laptop. Throwaway values only |

- **Local `.env` files never contain a production value.** Everyone develops against their own SQL Server with email sending turned off, so nobody needs one.
- Work credentials stay on work laptops, never on personal ones.
- **Personal laptop for Mailpit (M1):** first ask whether company rules allow the project code there, and don't clone it before you have a yes. Use demo data only, no work credentials. If the answer is no, real emails are checked only through Brevo on Azure.
- Share a secret through the password manager. Never by chat, email, screenshot, issue or PR.
- M1 loads the demo data on Azure by typing the connection string for that one command (database design §3.9), in a terminal without an AI tool, and never saves it in `.env`.

### AI tools

Anything an AI tool reads is sent to its provider. So:

- **Never paste** passwords, keys, tokens, connection strings, a filled `.env`, real people's data, or logs and screenshots that contain them. Replace the value with `<secret>` first.
- **Never run an AI tool in a terminal that is logged in to Azure.** It could use that login. M1 does Azure work by hand.
- Use the account your organization approves for work code. In the AI tool's privacy settings, turn off use of your code for training where that's possible.
- Read each command before you approve it. Don't use modes that approve everything.
- `.claude/settings.json` stops Claude Code from opening `.env` files and running `az`. This is a **second layer only**: a script or test that the AI starts can still read those files, and other AI tools ignore these settings. The real protection is that the files hold nothing valuable.
- Only connect AI tools to extensions and MCP servers the team has agreed on.

### Secret scan

[gitleaks](https://github.com/gitleaks/gitleaks) runs in CI on every PR. Nobody installs it:

```sh
gitleaks git --redact --no-banner   # in .github/workflows/ci.yml, after a full checkout (fetch-depth: 0)
```

**CI finds a secret only after it was pushed.** By then it counts as leaked, so replace it (see below). Look at `git diff --staged` before you commit; `.gitignore` already keeps `.env` files out.

CI downloads the release file and checks its SHA-256, because the gitleaks GitHub Action needs a licence key for organization accounts. GitHub's own free secret scanning only covers public repositories.

### If a secret leaks

This includes pasting it into an AI chat.

1. **Tell M1 immediately.** Nobody gets blamed; waiting is what does the damage.
2. **Replace the secret first**, at Azure, Brevo or Gmail, and update App Service.
3. Check the service for unusual activity.
4. Then remove it from the file or chat. Deleting a commit is not enough: a pushed secret must always be replaced.

### Deploying from GitHub

- **API:** [OIDC login](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure), limited to this repository's `main` branch and to this one App Service. No password is stored. If the organization doesn't allow it, use the App Service publish profile as a GitHub secret.
- **Web:** Static Web Apps uses its deployment token, stored as a GitHub secret.
- App settings (database, JWT, email) are typed into App Service. GitHub never gets them. Only the reminder job (stretch) would need its `JOB_TOKEN` there.

## 2. Packages

Attackers sometimes take over a popular package and publish a harmful version. In March 2026 this happened to **axios**, which we use: versions 1.14.1 and 0.30.4 were online for about three hours and ran an install script that opened remote access to the computer ([Talos](https://blog.talosintelligence.com/axois-npm-supply-chain-incident/), [SANS](https://sans.org/blog/axios-npm-supply-chain-compromise-malicious-packages-remote-access-trojan)). Both of our main rules would have stopped it.

### What `.npmrc` and `package.json` enforce

| Setting | Effect |
|---|---|
| `min-release-age=7` | Only versions that are at least 7 days old can be installed |
| `strict-allow-scripts=true` + `allowScripts` | The install fails if a package wants to run an install script nobody has reviewed |
| `save-exact=true` + `package-lock.json` | Everyone gets exactly the same versions |
| `allow-git=none` | No packages straight from a git repository |
| `engines`, `devEngines` | npm refuses to run with another Node or npm version |

Reviewed install scripts: `prisma` and `@prisma/engines` 7.10.1 are allowed (they download the migration engine). `esbuild` is refused: it works without its script.

### Rules for everyone

- Install with **`npm ci`**. It uses exactly what's in the lockfile.
- `npm install <package>` only after M1 has approved the package. Commit the lockfile change in the same PR.
- `npx` only for tools that are already in the project. `npx something-new` downloads and runs unknown code.
- Never use `--force`, `--legacy-peer-deps` or `--dangerously-allow-all-scripts`, and don't follow an AI suggestion to do so.
- A lockfile change in a PR without a new package is a reason to ask.

### Approved packages

The ones in SPEC §11 and backend §2.1, plus the parts they need. These versions were installed together under the rules above, on Node 24.24.0:

| Area | Versions |
|---|---|
| Language, lint | `typescript` **6.0.3** · `typescript-eslint` 8.76.0 · `eslint`, `@eslint/js` **9.39.5** · `eslint-plugin-jsx-a11y` 6.10.2 · `prettier` 3.10.3 |
| Hooks | `husky` 9.1.7 · `lint-staged` 17.7.0 · `@commitlint/cli` and `config-conventional` 21.3.0 |
| API | `express` 5.3.0 · `prisma`, `@prisma/client`, `@prisma/adapter-mssql` **7.10.1** · `zod` 4.6.7 · `jsonwebtoken` 9.0.3 · `bcryptjs` 3.0.3 · `nodemailer` 10.6.7 · `helmet` 9.0.0 · `cors` 2.8.6 · `express-rate-limit` 8.7.6 · `pino` 10.4.0 · `pino-http` 11.0.0 · `tsx` 4.23.16 · `tsup` 9.0.0 |
| Web | `react`, `react-dom` 19.3.1 · `react-router` 8.5.5 · `vite` 8.4.4 · `@vitejs/plugin-react` 6.3.1 · `@mui/material` 9.6.0 · `@mui/x-charts`, `@mui/x-date-pickers` 9.20.0 · `@emotion/react` 11.14.0 · `@emotion/styled` 11.14.1 · `@tanstack/react-query` 5.108.8 · `react-hook-form` 7.93.0 · `@hookform/resolvers` 7.0.22 · `axios` 1.22.0 · `notistack` 3.0.2 · `dayjs` 1.11.23 |
| Tests | `vitest` 5.1.2 · `jsdom` 31.3.0 · `msw` 3.0.11 · `supertest` 7.3.2 · `@testing-library/react` 16.3.3, `user-event` 14.6.15, `jest-dom` 8.0.0 |

Also approved without a tested version: `dotenv`, `@faker-js/faker` (seed) and the `@types/*` packages for the ones above.

**The bold versions are not the newest, on purpose.** Prisma 8 doesn't match our design. TypeScript 7 isn't supported by `typescript-eslint` yet, and ESLint 10 isn't supported by `eslint-plugin-jsx-a11y`. The table shows that the packages install together, not that every feature was tried.

### Approving a new package

M1 checks:

- [ ] Do we need it, or do 20 lines of our own do the job?
- [ ] **Is it the right package?** AI tools sometimes invent names or mix them up, and attackers register such names. Compare the npm page with the link on the project's official website. Example: `gitleaks` on npm has nothing to do with the real gitleaks.
- [ ] Is it maintained and widely used?
- [ ] Does it have an install script? If so, read it, then `npm install-scripts approve <package>`, or `deny` if it works without.

### In CI

- `npm ci`, `gitleaks`, then `npm audit --audit-level=critical` as a blocking step. M1 looks at "high" findings and decides.
- **Known "high" findings (26 Dec 2026):** four, all from Prisma 7's own command-line tool (`effect` and `mysql2`). Only Prisma 8 fixes them. We don't use MySQL, and the tool only reads our own files. Don't run `npm audit fix --force`: it would install Prisma 8.
- Actions are pinned to a commit, not a tag, and workflows start with `permissions: contents: read`:

  | Action | Commit |
  |---|---|
  | `actions/checkout` v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
  | `actions/setup-node` v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` |
  | `azure/login` v3.1.1 | `dd104cccd42cbd608de2c6d3d0c5822097a29b4e` |

- The API's deploy package is installed with the same `.npmrc` rules and exact versions.

### If a package we use is compromised

1. Tell everyone: **no installs** until M1 says so.
2. Search `package-lock.json` for the bad version. If it isn't there and nobody installed it, you're done.
3. If someone did install it, treat that laptop as compromised: disconnect it, tell your IT contact, and replace every secret that was on it from another computer.
4. Go back to a safe version in a PR and run `npm ci` everywhere.
