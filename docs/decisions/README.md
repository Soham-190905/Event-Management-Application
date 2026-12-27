# Decisions

Small choices made during a task that the other documents don't cover. One file per task, named after its ID (`M4-03.md`), so that nobody edits the same file at the same time.

- **Before a task:** read the files of the tasks under "Needs", and search this folder for your own member number (`M4`).
- **During a task:** the member decides, not the AI tool. Does it affect someone else? Agree with them **before** you merge.
- **In the PR:** add the file to the same PR as the code. No such decisions? Then no file.
- **`SPEC.md` still wins.** If a decision changes or adds a rule, a field or an error code, change the SPEC or design document first (see "Changing the design" in `AGENTS.md`). Large decisions belong in `docs/ADRs.md`.
- **Changed your mind?** Update the row and say why. Git keeps the old version.

## Template

```markdown
# M4-03 Register for an event (API)

| Decision | Why | Affects |
|---|---|---|
| What we chose, in one sentence | The reason, in one sentence | M2, M5, or "nobody else" |
```
