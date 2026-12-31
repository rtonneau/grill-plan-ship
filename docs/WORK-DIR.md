# Sharing .work/ with gps

gps keeps its sessions and settings in a project's `.work/` folder. Other skills can store their files there too, if they follow the rules below. gps stays the main manager of `.work/`. The list of paths it owns lives in code, as `GPS_WORK_PATHS` in `skills/gps/scripts/lib/git.js`, and a test checks that this page names every one of them.

## Paths gps owns

Your skill may read these, but never write, move or delete them.

| Path | What it is |
|---|---|
| `.work/gps-config.json` | project-wide gps settings, including `release.postBump` (shell commands `/gps release` runs after the version bump) and `release.postBumpApproved` (the exact list the user approved); `/gps release` commits the file when it saves an approval or the version files (decision 0017) |
| `.work/GLOSSARY.md`, `.work/adr/` | gps's fallback glossary and ADRs, used only when the project has none of its own (a root `GLOSSARY.md`, `docs/adr/`) |
| `.work/specs/` | living specs, one `<capability>/spec.md` each; its existence turns spec mode on (`/gps spec on`), `/gps spec baseline` and `/gps finish` write it |
| `.work/specs/REPORT.html` | the spec report page; `spec.js report` writes and commits it when run, and leaves it unchanged when nothing moved |
| `.work/specs/TRACE-GAPS.md` | scenarios no test can trace on purpose, one `- <capability>/<scenario> — <reason> — <evidence>` line each; written by hand, read by `spec.js` (list, validate, report) |
| `.work/specs/MAP.md` | the saved spec map (date, commit, direction, one row per area); `spec.js map --from` writes it when spec mode is on and replaces it on a re-run |
| `.work/sessions/` | the whole tree: session directories, `.current-session`, `.pending-seeds.json*`, `scout-reports/` and every file inside a session |
| `.work/changelog/` | one changelog fragment per finished session (`<session-id>.md`), written by `/gps finish` and merged into the CHANGELOG, then deleted, by `/gps release` |

One more path is committed by gps but not owned by it: with the AIDB link on (`aidb.enabled`, set by `/gps config --enable-aidb`), its `chore(gps)` commits also take `.work/aidb/events`, the event files AIDB writes, and `.work/aidb/format`, their format number, when they exist and are not git-ignored. gps never writes there, and never stages anything else under `.work/aidb/` (decision 0026). The `commit` step of `/gps config --enable-aidb` also commits the files `aidb init --repo` wrote outside `.work/` (decision 0028); between its `init` and `commit` steps, the git-ignored `.scratch/aidb-setup.json` lists the files that already had your changes, which it leaves out.

## Your skill's space

Write only inside `.work/<skill-name>/`, using a name that is not one of the paths above. Put nothing else at the top level of `.work/`, and nothing inside `.work/sessions/`.

## What gps promises

- gps never commits, edits or deletes anything outside the paths it owns. Its `chore(gps)` commits contain only those paths, even when your files are staged. Two exceptions: with the AIDB link on, they also commit `.work/aidb/events` and `.work/aidb/format` (never edited or deleted by gps); and the `commit` step of `/gps config --enable-aidb`, after your yes, commits the files `aidb init --repo` wrote, except those you had changed before it ran.
- `/gps clean` deletes only session directories (folders under `.work/sessions/` that hold a `.session-config.json`) and entries of `.pending-seeds.json`.
- gps's git checks leave out all of `.work/`. Your uncommitted files there never make a ticket or `/gps finish` fail. One exception: if a tracked file of yours is modified, and differs on the base branch, `/gps finish` can't switch back to that branch. It then stays on the session branch and says so.

## What your skill must do

- **Commit your own files.** gps doesn't commit them.
- **Keep per-machine files out of git.** Add them to `.gitignore` yourself. gps's own per-machine path is `.scratch/` only; its session pointer, seeds and payloads are committed (decision 0012).
- **Read session state from the files before acting on a session.** Don't infer it from folder names. The files to read:
  - `.work/sessions/.current-session`: the current session's id. It is absent when there is none. It is per branch: each git worktree running a session (`/gps start --worktree`) has its own, and `/gps finish` deletes it in its final commit so merged session branches don't conflict on it (decision 0017). The glossary, ADRs and `.work/gps-config.json` are shared by every worktree and merged by git.
  - `.work/sessions/<id>/.session-config.json`
  - `02-plan/plan.md` and `02-plan/tickets/` in that session.
- **Rely only on the stable `.session-config.json` fields**, and know when each one can be missing:
  - `feature_name`: always set.
  - `kind`: `"issue"` for a `/gps start --issue` session; absent for a feature session.
  - `git.branch`: the session branch. `git` is absent until `/gps write` creates the branch, and for a session without one.
  - `current_phase`: the last phase gps recorded. The files are the truth: the phase is derived from them, and `/gps status` reports when the two disagree.

  Any other field may change between gps versions.
- **Expect sessions on other branches.** `.work/` is committed with the code, so a session's files live on its branch. Sessions on a branch that isn't checked out are not on disk.

If `.work/` is git-ignored (older gps versions added that line), gps commits none of its own files. `/gps init` offers to remove the line.

Older gps versions also git-ignored `.work/sessions/.current-session`, `.work/sessions/.pending-seeds.json*` and the two payloads (`.write-payload.md`, `.changelog-payload.md`) in each session. They are committed now, with the rest of `.work/sessions/`, so these lines are stale: `/gps init` removes them from `.gitignore`, and `/gps start` leaves them alone (decision 0012).

## Outside .work/

gps also uses `.scratch/`, which is git-ignored and holds per-machine test scratch folders and non-Git finish recovery. Leave it alone. Git worktrees keep `gps-finish.json` and `gps-unreviewed-commit.json` in their own Git-private directory (resolved by `git rev-parse --git-path`). These local delivery/commit guards are not portable `.work/` session state; leave them in place until the named recovery or explicit commit review completes.
