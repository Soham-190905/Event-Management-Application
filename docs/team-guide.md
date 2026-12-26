# Team guide

How the five of us build the Event Management Portal together, with AI writing much of the code. Part 1 is the plan for the kickoff call. Parts 2 to 5 are for the whole week.

## 1. Kickoff call (about 2.5 hours)

**Goal:** everyone can say what we're building, what they own, and what they must never do.

Before the call, everyone skims SPEC §1 (10 minutes). M1 shares the screen; one person writes down open questions.

| Min | Topic | Show |
|---|---|---|
| 0–10 | Why we're here, the deadline (4 January), how the documents fit together | Table below |
| 10–40 | **What we're building:** the story below, step by step | SPEC §2, §3 |
| 40–55 | What we are *not* building: stretch goals and out of scope | SPEC §1.4, §1.5 |
| 55–65 | Break | |
| 65–80 | How the system works: web app → API → database, email in the background | `docs/ADRs.md` Figure 2 |
| 80–100 | Who owns what, the plan by day, designs | `docs/tasks.md` |
| 100–120 | Live demo: one tiny change with AI, from prompt to PR | `AGENTS.md`, part 3 below |
| 120–130 | The five safety rules | Part 5 below |
| 130–145 | **Explain it back:** each person describes their part and its hardest rule, without notes | |
| 145–150 | Decisions and next steps | List below |

If time runs short, cut the live demo and do it tomorrow. Don't cut "Explain it back".

### Which document answers what

| Question | Document |
|---|---|
| What are we building? What are the rules? | `SPEC.md`. It wins if documents disagree |
| Who does what, and when? | `docs/tasks.md` |
| How is the data stored? | `docs/database-design.md` |
| How is the API built? | `docs/backend-architecture.md` |
| Why did we decide it that way? | `docs/ADRs.md` |
| How do I set up my laptop? | `docs/dev-setup.md` |
| What about passwords and packages? | `docs/security.md` |
| What must my AI tool follow? | `AGENTS.md` |

### The story to tell

Priya organizes events. Arun wants to attend one.

| What happens | The rule behind it | Owner |
|---|---|---|
| Both sign up and log in | A user is an organizer **or** a participant | M1 |
| Priya creates a workshop with 20 seats and turns on "Requires approval" | Only the owner can change an event | M2 |
| Arun finds it by searching and filtering | Upcoming, ongoing and completed follow from the dates; nobody sets them | M3 |
| He fills in the four-step form | He can't register if the event is full, has started, or overlaps another of his events | M4 |
| His request is **pending** | A pending request already holds a seat | M4 |
| Priya gets an email and opens her queue | Emails go out in the background and never block the user | M3, M5 |
| She approves; Arun gets an email | A rejection needs a reason and is final for that event | M4, M5 |
| Priya sees the numbers on her dashboard | All numbers come from the database | M5 |

Then ask the team:

1. *Two people click "Register" for the last seat at the same moment. What should happen?* One gets it, the other sees "event full". The database makes sure of that.
2. *Priya never answers the request and the event starts. What happens?* The request counts as expired and no longer holds a seat.
3. *Priya moves the event, and it now overlaps another event Arun attends. What happens?* It's allowed. She sees a warning first, and he gets an email.

### Decide before you hang up

- [ ] Who is M1 to M5? Fill in names and GitHub accounts in `docs/tasks.md`
- [ ] Who is the backup for Azure and email?
- [ ] Who makes the UI designs, and can the first ones be ready by the end of Day 2?
- [ ] Which AI tool does each person use, and does the company allow it for work code?
- [ ] Is the repo private or public? Can GitHub protect `dev` and `main` there? (Private repos need a paid plan for that)
- [ ] Time of the daily 15-minute call, and which team chat we use
- [ ] When does M1 check each laptop?

## 2. What to read

| When | What |
|---|---|
| Today or tomorrow (about an hour) | SPEC §1 to §3, your own tasks, `AGENTS.md`, `docs/security.md` §1 |
| Before each task | Only the sections listed under "Read" in that task |
| When you need it | Everything else. Nobody has to read it all |

## 3. How we code with AI

1. **Pick** your next task in `docs/tasks.md`. Its "Needs" must be merged and its design approved. Move the issue on the board.
2. **Create a branch from `dev`** and paste the prompt from `AGENTS.md`.
3. **Read the AI's plan** and correct it before it writes code. This is where you prevent most mistakes.
4. **Build in small steps.** Run the app and the tests yourself.
5. **Read every changed line.** Ask the AI about anything you don't understand.
6. **Open a small PR into `dev`** and fill in the template. A teammate reviews it, not only an AI.

**The main rule: if you can't explain it, don't merge it.**

**Branches:** your `feature/…` branch → `dev` (everything finished) → `main` (the deployed version). Only M1 moves `dev` to `main`, once a day.

Stop the AI when it:

- changes files outside your task
- wants to install a package, or change a test so that it passes
- adds something nobody asked for ("I also added…")
- tries the same fix for the third time. Start a new chat and describe the problem again.

**Reviewing a PR:** check it against the task's "Done when" list, then write one sentence on what the change does. If you can't write that sentence, ask instead of approving. Look at the code quality too: clear names, small functions, no copied logic (SPEC §13.6).

**Every day, 15 minutes:** what I finished, what's next, what blocks me. Then one person explains a piece of their code without AI. Everyone has to do this in the final demo too.

## 4. Learning while AI writes the code

Study what your current task uses, just before you start it. About 30 minutes per topic is enough to begin.

### Everyone

| Concept | In one sentence |
|---|---|
| Branch and pull request (PR) | Your own copy of the code, and the request to add it to `dev` after a review |
| Pre-commit hook | A script Git runs before each commit; ours fixes formatting and stops the commit if lint rules are broken |
| CI | GitHub runs all checks and tests on every PR, on a clean computer |
| Lint and type check | Tools that find likely mistakes without running the code |
| REST API and status codes | The web app sends requests; the answer says what happened (`201` created, `403` not allowed, `409` conflict) |
| JWT | A signed pass you get at login and send with every request |
| Validation | Checking input in the form for comfort, and again on the server for safety |
| Layers | Route → service → database. Business rules live in the service |
| Transaction | Several database changes that all succeed or all fail together |
| Test | Code that proves a rule still works after a change |
| Clean code and SOLID | Code that others can read and change safely; SPEC §13.6 shows where our design already does this |

### For your own part

| Member | Study |
|---|---|
| M1 | Express middleware, password hashing, database migrations, GitHub Actions, deployment |
| M2 | React Hook Form, Zod, checking ownership, transactions |
| M3 | Search and paging in the database, state in the URL, TanStack Query, the email outbox and retries |
| M4 | Row locks, race conditions, transactions, multi-step forms |
| M5 | SQL counts and groups, charts, mocking an API with MSW, CSV safety |

### How to study with AI

- **Let it teach first:** *"Explain row locks using our code. Then ask me three questions, one at a time, and correct my answers."*
- **Ask why:** *"What would go wrong without this line?"*
- **Predict, then check:** say what a test will do, break the code on purpose, and watch it fail. Then undo it.
- **Check important claims** in the official documentation. AI can sound sure and be wrong.
- **Write three lines per task:** what it does, why it's built this way, what was hard. You'll need them for the demo and your contribution summary.

## 5. Safety

### Five rules

1. **Never paste passwords, keys or `.env` contents into AI.**
2. **Never install a package without M1's OK.**
3. **Never work on Azure.** Only M1 and the backup person do, by hand.
4. **Never delete or weaken a test to make it pass.**
5. **Leaked or broke something? Say so immediately.** Nobody gets blamed; waiting is what does the damage.

### What protects us when someone forgets

| Protection | Stops |
|---|---|
| `dev` and `main` accept only reviewed PRs with green checks | Broken code reaching everyone |
| CI checks for secrets, critical package problems and failing tests | Mistakes a reviewer misses |
| Local `.env` files hold throwaway values only | A leak from a laptop harming the real system |
| Install rules in `.npmrc` | Brand-new or suspicious packages |
| Only two people can access Azure | Accidents in the real system |

The first two work only after M1 has set them up (S-01, S-02). No tool replaces a careful review.

### If something goes wrong

- **A secret leaked:** tell M1, then follow "If a secret leaks" in `docs/security.md`.
- **You broke your branch:** don't let the AI "fix" Git with commands you don't know. Ask in the chat first.
- **`dev` is broken:** say so in the chat, and don't merge it into `main`. Undo the last PR with GitHub's *Revert* button, then look for the cause.
- **The documents are wrong or unclear:** ask. Don't guess, and don't let the AI guess.
