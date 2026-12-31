# Configuration and releases

[← README](../README.md)

You don't need any of this to start: the defaults work.

## Settings

Settings live in `.work/gps-config.json`; `/gps config` shows them, read-only:

| Key | Default | Meaning |
|---|---|---|
| `aidb.enabled` | `false` | link the project to a local [AIDB](https://github.com/rtonneau/AIDB); `/gps config --enable-aidb` sets it up, step by step, when `aidb` 0.4.0 or newer is installed |
| `changelog.enabled` | `true` | `false` skips the changelog step of `/gps finish` |
| `changelog.path` | `CHANGELOG.md` | where `/gps release` writes the release section (the sessions' fragments wait in `.work/changelog/` until then) |
| `release.versionFiles` | detected at the first release, then saved | the files that hold the version (e.g. `package.json`) |
| `release.postBump` | none | shell commands run in order from the project root after the version files are written (e.g. `cargo update --workspace`); the tracked files they change join the release commit, untracked ones only warn. They run only when the list equals `release.postBumpApproved`: an unapproved or changed list makes `/gps release` ask, then `release.js --version X --approve-post-bump` records it. A failing command undoes the cut. See [decision 0017](decisions/0017-release-post-bump-commands.md) |
| `release.githubRelease` | `minor+` | GitHub Release at the push: `none`, `minor+` (minor and major) or `all` |
| `scratch.cleanupOnFinish` | `build-artifacts` | what `/gps finish` removes from `.scratch/tests/<session-id>/`: `none`, `build-artifacts` (build trees only, whole; evidence files stay) or `all` (the whole dir) |
| `scratch.extraDirs` | `[]` | extra plain directory names to treat as build trees (e.g. `out`, `cache`); no `/`, `\`, `.` or `..` |
| `ship.autoFinish` | `true` | a full `/gps ship` runs `/gps finish` as a chained finish once every ticket is done; `false` only suggests it |
| `review.ticket` | `risk` | independent review of a delegated ticket: `risk` (security, migrations, public API, or no automated check seen passing), `strict` (also persisted state, delivery, interacting components) or `off` |
| `review.plan` | `auto` | plan check before saving: `auto` (High-risk work, or 4+ tickets), `always` or `off` |
| `review.branch` | `typed` | branch review at finish: `typed` (only with `--review`), `risk` (also High-risk work) or `always`. See [decision 0021](decisions/0021-review-policy.md) |

Added GitHub after `/gps init`? Run `/gps config --rescan`.

## Changelog and releases

`/gps finish` first writes the session's changelog entry to its own file, `.work/changelog/<session-id>.md`: front matter (`bump`, `floor`, and a `reason` when the bump is above the floor) and bullets. Claude drafts user-facing bullets from the session's commits and picks the bump (`patch`, `minor` or `major`); `changelog-apply.js` writes the fragment. It never edits `CHANGELOG.md` and makes no commit of its own: the `chore(gps): finish …` record commit carries the fragment, so the pull request shows it. The bump can't go below the floor the commit types imply, and going higher needs a reason, which INDEX.md records. No version number is touched, and no two sessions write the same file, so parallel sessions never conflict. If `.work/` is git-ignored, the fragment stays on your machine and `changelog-prepare.js` warns.

`/gps release` is the step you choose to run, from the base branch with a clean tree, and never under `/gps auto`. Before cutting, it fetches the base branch from `origin` and refuses when yours is behind (run `git pull`). It reads the fragments and any hand-written `## Unreleased` bullets, suggests the next version (the highest bump among them) and asks you to confirm or type another. With `--version`, it renders the hand-written bullets first, then the fragments by filename, into `## X.Y.Z (date)`, writes the version into the version files, and commits the CHANGELOG, the version files and the fragment deletions as one `chore(release): X.Y.Z` commit, then tags `vX.Y.Z`. The fragments are deleted only after that commit succeeds, and an invalid one (bad front matter, unknown level, unparsable body) is refused with its file name. With `--publish` (optionally with `--version X.Y.Z`), you preapprove the version and the push: one call cuts the suggested (or given) version, pushes and creates the GitHub Release by policy without asking, and running it again after a failed push resumes at the push. Otherwise a second question, "Push and publish?", pushes the commit and tag together and creates the GitHub Release; on no, the commands are printed. The reasoning is in [decisions/0003-changelog-unreleased-then-release.md](decisions/0003-changelog-unreleased-then-release.md).

## Scratch dirs

Run artifacts go to `.scratch/tests/<session-id>/`. The built-in build-tree names are `build`, `build-*`, `build_*`, `node_modules`, `CMakeFiles`, `__pycache__`, `.venv`, `venv`, `target`, `dist`, `obj`, `.gradle` and `.cache`, plus any dir holding a `CMakeCache.txt` and any name in `scratch.extraDirs`. `/gps finish` applies `scratch.cleanupOnFinish` (default `build-artifacts`) and prints a `🧹 Scratch:` line; a removal that fails prints a `⚠️` warning with the path left behind and does not fail the finish. Keep any log or output a ticket cites outside build trees (the dispatched agent copies it to `evidence/`). `/gps clean` removes a session's scratch dir with the session, and lists orphan scratch dirs (no session dir) with their sizes, deleting them only on your yes. Reasoning: [decisions/0008-scratch-cleanup-on-finish.md](decisions/0008-scratch-cleanup-on-finish.md).

## AIDB (optional)

[AIDB](https://github.com/rtonneau/AIDB) is a local project memory for coding agents. With the link on, gps gives it each step it records in the session history (session, event, time, phase and detail) through `aidb gps record`, run in the project root. The step of a saved grill also carries the size, the design (title and Architecture & Approach) and the names of the requirements its spec deltas change; a `spec.js amend` step carries those of its capability, and the `spec_merged` step of `/gps finish` those of the merged deltas. gps works without it.

The link also makes AIDB the first place the agent looks. `/gps start`, `/gps plan` and each ticket start print an `AIDB:` line naming the `aidb recall` to run (the request's words in the grill, the files the tickets touch in the plan, the ticket's files before it is implemented), and every delegated brief (implementer, reviewers, plan checker, scout, spec mapper) carries the same rule. The agent looks there before session files or git history, and before asking you. A lookup that fails never blocks the work.

```
/gps config --enable-aidb   # sets AIDB up, asking before each step; aidb must be installed
```

The agent shows which steps are done, then asks you before each pending one and runs it with `--step <step>`:

1. **link** turns `aidb.enabled` on (aidb 0.4.0 or newer).
2. **init** runs `aidb init --repo`. It adds the Claude Code hooks, `.mcp.json` and a CLAUDE.md note, and a repo database in `.work/aidb/`. It copies your per-user AIDB history for this project there and imports the past gps sessions in `.work/sessions/`. Once pushed, that history is public to everyone who can read the repository. Git repositories only.
3. **sync** runs `aidb sync`, which adds the git commits. They go only into the git-ignored `local.db`.
4. **commit** first shows what it will commit, then commits it as `chore(gps): set up AIDB`: the files `init` wrote, the event files and `.work/gps-config.json`. A file that already had your changes before `init` ran stays out and is named for you ([decision 0028](decisions/0028-gps-commits-the-aidb-setup.md)). Review the events before you push.

Each step can be run again: aidb copies only what is missing. After you upgrade aidb, run `init` again to get its new hooks.

In [spec mode](WORKFLOW.md#spec-driven-development) gps also sends AIDB the living specs: every capability in full (title, purpose, and each requirement with its scenarios), through `aidb gps record-specs`, run in the project root. It does so:

- at `/gps start`, for a new session, so that a hand edit or a merged branch is in AIDB before the grill reads it;
- at `/gps finish`, after a session's spec delta is merged; this send names the session and the requirements it renamed;
- at `/gps spec baseline`;
- at the `link` step of `/gps config --enable-aidb`.

The `.work/specs/<capability>/spec.md` files stay the original: gps reads and writes them, never AIDB's copy, which can be behind them until the next send ([decision 0027](decisions/0027-spec-files-are-the-original-aidb-holds-a-copy.md)). To send the specs again, for a project that already has some or after a failed send, run the `link` step again (`/gps config --enable-aidb --step link`): it sends also when the link is already on. Storing specs needs aidb 0.5.0 or newer; steps work with 0.4.0. Specs that cannot be stored print a `⚠️` warning and the command goes on. In a repo database, the first specs stored also change `.work/aidb/format`; gps commits it with the event files.

To turn it off, set `aidb.enabled` to `false` in `.work/gps-config.json`; no `aidb` process is then started. A step that cannot be stored (`aidb` missing, failing or silent for 10 s) prints a `⚠️` warning and nothing more is sent by that command, which still succeeds. To store the missing steps (for specs, see above), run in the project root:

```
aidb gps import
```

What is stored and where: [AIDB in SECURITY.md](SECURITY.md#aidb).

## Jev (optional)

Jev judges each ticket's model and effort hints. gps works without it. To turn it on, set your TypeSafe key in the shell that starts the agent:

```powershell
$env:TYPESAFE_API_KEY = '<your-key>'      # Windows PowerShell
```

```bash
export TYPESAFE_API_KEY=<your-key>        # macOS, Linux, Git Bash
```

Then, in the agent:

```
/gps config --enable-jev   # your explicit consent to send drafted tickets to TypeSafe
```

What it sends and how to turn it off: [Jev in SECURITY.md](SECURITY.md#jev).
