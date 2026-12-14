<div align="center">

<img src="docs/banner.png" alt="grill-plan-ship: a city road map where the route runs through start, grill, plan, ship, finish and release, and /gps auto is an express road from start straight to finish." width="100%">

**A provider-agnostic plugin for AI coding agents that takes a code change from request to pull request. Every exact step is a dependency-free Node.js script, so any agent host can drive it: Claude Code and Codex today.**

[![test](https://github.com/rtonneau/grill-plan-ship/actions/workflows/test.yml/badge.svg)](https://github.com/rtonneau/grill-plan-ship/actions/workflows/test.yml)
[![nightly](https://github.com/rtonneau/grill-plan-ship/actions/workflows/nightly.yml/badge.svg)](https://github.com/rtonneau/grill-plan-ship/actions/workflows/nightly.yml)
[![version](https://img.shields.io/github/v/tag/rtonneau/grill-plan-ship?sort=semver&label=version)](CHANGELOG.md)
[![license: MIT](https://img.shields.io/github/license/rtonneau/grill-plan-ship)](LICENSE)
<br>
[![Claude Code plugin](https://img.shields.io/badge/Claude%20Code-plugin-D97757)](#claude-code)
[![Codex plugin](https://img.shields.io/badge/Codex-plugin-412991)](#codex)
[![Node.js >= 20](https://img.shields.io/badge/node-%E2%89%A520-339933?logo=node.js&logoColor=white)](package.json)
[![dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen)](package.json)

[Installation](#installation) · [Quick start](#quick-start) · [Commands](#commands) · [How ship works](#how-gps-ship-works) · [Changelog](CHANGELOG.md) · [Architecture](docs/ARCHITECTURE.md)

</div>

---

gps sizes every change and runs only the process it needs:

- **Small change:** implement, verify, commit, finish.
- **Standard:** **grill** (settle the design) → **plan** (reviewable tickets) → **ship** (one commit per ticket) → **finish** (changelog entry, summary, and a pull request on GitHub projects) → **release** (when you choose).
- **High-risk:** the same, plus rollback in the design and approval of the tickets.

The coding agent does the judgment work and decides routine implementation matters itself; you keep product decisions and consequential actions. Whatever must be exact (session files, validation, git and gh calls, changelog) is done by small Node.js scripts with no dependencies, so a session can be resumed on either host. Design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Tested and untested host behavior: [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md). Upgrading: [docs/MIGRATION-3.0.md](docs/MIGRATION-3.0.md).

![Diagram of the GPS workflow: the size of the work (Small, Standard, High-risk) sets the process; optional SCOUT, then GRILL, PLAN, SHIP, FINISH and, when you choose, RELEASE, with command, what-happens and output columns, a Small-work path from grill to finish, and a /gps auto lane.](docs/gps-workflow.png)

## Installation

### Codex

Follow the [Windows Codex setup guide](docs/CODEX-SETUP.md) to register this checkout as a marketplace and install GPS, then invoke the skill as `$gps <subcommand> [arguments]` (for example, `$gps config --rescan`). It needs Node.js 20+ and git; GitHub features also need an authenticated `gh` CLI. Under `workspace-write`, Codex keeps `.git` read-only, so commits need approval. ChatGPT web does not provide the local checkout the workflow needs.

### Claude Code

```
/plugin install grill-plan-ship --marketplace rtonneau/grill-plan-ship
```

Restart Claude Code. Update later with `/plugin marketplace update rtonneau/grill-plan-ship`.

**Requirements:** Claude Code 2.1.292+ (for effort on delegated tickets), Node.js 20+ and git. The GitHub features (session branches, pull requests, issues) also need the [GitHub CLI](https://cli.github.com/) logged in; without it gps works locally. No other plugin is needed. The built-in grill is adapted from the `grilling` and `domain-modeling` skills of [mattpocock-skills](https://github.com/mattpocock/skills.git), and it also keeps a project glossary and ADRs; name another skill in your request to use it instead. The implementer's "smallest complete change" rules are adapted from [ponytail](https://github.com/DietrichGebert/ponytail) (MIT).

## Quick start

**First setup, once per project** (optional: `/gps start` works without it):

```bash
git init                                  # gps commits its work; without git it commits nothing
gh auth login                             # optional: GitHub features (session branch, PR, issues)
git remote add origin https://github.com/<you>/<repo>.git   # GitHub needs a github.com origin too
export TYPESAFE_API_KEY=<your-key>        # optional: Jev judges each ticket's model and effort hints
```

```
/gps init                  # checks git and GitHub, then commits gps's setup after your yes
/gps config --enable-jev   # optional: your explicit consent to send drafted tickets to TypeSafe
/gps config                # shows GitHub, Jev, changelog, release and review settings
```

Added GitHub after `/gps init`? Run `/gps config --rescan`. What Jev sends: [What gps runs, writes and sends](#what-gps-runs-writes-and-sends).

**Then, per change:**

```
/gps start fix-header-typo # a small change: implemented, verified, committed and finished

/gps start add-dark-mode   # bigger work: a focused grill, then one design approval
/gps plan                  # saves the design, drafts reviewable tickets
/gps ship                  # implements each ticket, one commit each, then finishes (push and PR on GitHub)
/gps release               # when you choose: turns the changelog fragments into a version, a tag and a push
/gps release --publish     # same, preapproved: cuts the suggested version and pushes, asking nothing
```

The agent states the size it chose: say so if you disagree. Once the direction is clear, `/gps auto` runs from wherever the session is to the end without stopping.

## Commands

| Command | What it does |
|---|---|
| `/gps init` | Optional first-run setup: check the project (git, GitHub) and commit gps's `.gitignore` entries, config and (when missing) CHANGELOG.md on their own |
| `/gps scout [--from <review-file>] [direction]` | Turn an architecture review, or an existing review file, into seeds for `/gps start` |
| `/gps start [--issue] <name>` | New session sized to the work: small changes go straight to implementation, others to the grill (`--issue`: a bug report, filed as a GitHub issue). An unfinished session of the same name is resumed, not duplicated |
| `/gps status` | Every session, scouted seeds, the current phase, a saved handoff, the next command |
| `/gps clean [id...]` | Delete old sessions or drop seeds, after showing exactly what goes |
| `/gps config [--rescan]` | Show GitHub/Jev flags, changelog/release, review and delegation settings, or rescan flags |
| `/gps write` | Save the agreed grill or plan to disk (`plan`, `ship` and `auto` do it for you) |
| `/gps plan` | Save the grill if pending, then draft tickets with model and effort hints |
| `/gps ship [N] [--inline\|--delegate] [--headless] [--auth <subscription\|api-key>]` | Save the plan if pending, then implement every remaining ticket and chain `/gps finish` (or only ticket N); [headless](#headless-ship-opt-in) only on request |
| `/gps finish [--review]` | Close the session: changelog fragment, INDEX.md, PR; tracked leftovers require a scoped commit first (`--review`: a read-only review of the whole branch before the PR) |
| `/gps auto [--delegate\|--inline] [--headless] [--auth <mode>] [--review] [plan\|ship\|finish]` | Run from the current phase to the target without stopping |
| `/gps release [--publish [--version X.Y.Z]]` | Turn the changelog fragments into a version: suggest, bump, tag, push; `--publish` preapproves all of it |
| `/gps handoff` | Save an in-flight checkpoint before you stop for the day |
| `/gps help [command\|question]` | Where you are and what to run next, what a command does, or an answer to any question about the workflow |

![Commands usable at any time (status, help, handoff, write, clean, init, config) and the contract every gps script follows.](docs/gps-anytime.png)

### One example per command

```
/gps init                                  # "GitHub: detected on" + one chore(gps): set up gps commit, after your yes
/gps scout only review src/parser          # architecture scan of one area -> "/gps start <slug>" lines
/gps scout --from docs/review.md only Critical and High   # an existing review -> grouped seeds
/gps scout --from audit.md                 # a saved audit (e.g. /ponytail-audit output) -> seeds
/gps start runconfig-resolver              # a scouted seed: the grill opens with it already loaded
/gps start --issue crash when saving a large file          # a report; on GitHub it becomes issue #N
/gps status                                # "dark mode — ship · 1/3 done; next 02 persist" + Next: line
/gps clean 2026-08-01__old-spike           # dry run first, deletes only after your yes
/gps config --rescan                       # after adding a github.com origin or running gh auth login
/gps write                                 # save the agreed design now, without starting the plan
/gps plan                                  # drafts the tickets, then stops: /gps ship is the go-ahead
/gps ship 3                                # implement only ticket 3
/gps finish                                # for an issue session it asks "Close issue #N as well?"
/gps auto --delegate                       # one child per ticket on its hinted model and effort, reviewed and committed here
/gps release                               # suggests 1.5.0 (minor); after your yes: version files bumped, tag v1.5.0, then "Push and publish?"
/gps release --publish                     # preapproved: cuts the suggested 1.5.0, pushes and publishes, asking nothing
/gps handoff                               # HANDOFF.md: where you stopped, next step, settled decisions
/gps help what does auto skip?             # explains from the references, names the command to run
```

## Spec-driven development

Opt-in. `/gps spec on` creates `.work/specs/`; `/gps spec map [direction]` ranks the areas of existing code by whether they deserve a living spec and saves a dated `.work/specs/MAP.md`; `/gps spec baseline [area]` describes existing code as capabilities (requirements with WHEN/THEN scenarios, OpenSpec syntax, no code change).

- **Grill:** drafts the session's spec delta with the design (Standard and High-risk; Small only when a requirement changes).
- **Plan and ship:** ticket criteria name each delta scenario they cover in backticks, exactly: `<capability>/<scenario>`; tests may carry `scenario: <capability>/<scenario>`.
- **Finish:** refuses while a delta scenario is named by no ticket, then merges the delta into the living specs. `/gps status` shows the delta.

OpenSpec mapping: resume = proposal, Architecture = design, tickets = tasks, finish + INDEX = archive. No OpenSpec CLI is needed; copying `.work/specs/` to `openspec/specs/` works. See [decision 0023](docs/decisions/0023-living-specs-in-work-dir.md) and [decision 0024](docs/decisions/0024-spec-map-is-saved-and-dated.md).

## Idea backlog

The `idea` skill keeps a backlog of future work apart from gps sessions. An Idea is one file in a Backlog: Project scope (`.work/idea/` in this repo) or Global scope (`.work/idea/global/` in a personal repo you name once with `/idea config --set-global-root <path>`). An Idea moves `captured` → `grilled` → `planned` → `promoted` or `dropped`.

| Command | What it does |
|---|---|
| `/idea capture <name> [note] [--global]` | Capture an Idea in seconds, no grill (status `captured`) |
| `/idea start <name\|slug> [--global]` | Grill a new or captured Idea (status `grilled`) |
| `/idea plan [slug]` | Add a 3–8 milestone plan to a grilled Idea (status `planned`) |
| `/idea review <slug>` | Revisit a grilled or planned Idea: re-grill what is open or stale |
| `/idea promote <slug>` | Promote an Idea into a gps session, grill saved on the default branch |
| `/idea drop <slug>` | Mark an Idea `dropped` with a reason; the file stays |
| `/idea list [--all]` | Show the Project and Global Backlogs (`--all` adds promoted and dropped) |
| `/idea config [--set-global-root <path>]` | Show or set which personal repo holds Global Ideas |

```
/idea capture dark-mode add a toggle in settings    # saved captured, no grill
/idea start dark-mode                               # grills it; saved grilled
/idea promote dark-mode                             # becomes a /gps session, Idea marked promoted
```

## How `/gps ship` works

`/gps ship` runs one ticket at a time and chooses how, per ticket, saying which:

- **inline:** the coding agent implements the ticket in this session.
- **delegate:** a fresh implementer executes the ticket, verifies it and fills its commit log. The parent coordinates review, accepts the result and commits. It is chosen when a ticket's hints differ from the session or the ticket would crowd this context.

`--inline` or `--delegate` overrides the choice for the run.

![How a ticket runs (inline, delegated, or headless on request) and the five child roles: scout explorer, plan checker, implementer, ticket reviewer and branch reviewer, with the review setting that decides when each check runs and its tool limits.](docs/gps-roles.png)

**Shared roles.** Both hosts receive the same implementer and reviewer instructions from Markdown templates. By default (`review.ticket: risk`), independent review runs for delegated tickets that change security, migrations or a public API, or whose automated check was not seen passing; `strict` adds persisted state, delivery and interacting changes across components. Other delegated work gets parent review. See [decision 0021](docs/decisions/0021-review-policy.md). A fresh reviewer inspects the actual stable diff and reports findings with severity, file/line and verification gaps; it never edits or completes the ticket. Only the parent accepts, commits and changes session state. With unavailable spawning, the parent reviews inline and records the limitation, unless delegation or independent review was explicitly required. See [decision 0016](docs/decisions/0016-shared-behavioral-roles.md).

**Other roles.** Three more read-only children use the same mechanism. The plan checker critiques drafted tickets against the grill for High-risk work or plans of 4+ tickets. The branch reviewer runs only with `/gps finish --review` and reviews the whole branch before the PR. Scout explorers each take one area when `/gps scout` faces a codebase too large for one context; spec-mapper explorers do the same for `/gps spec map`.

**Agent definitions.** On Claude Code every role runs as a plugin agent (`agents/gps-<role>.md`, invoked as `grill-plan-ship:gps-<role>`). The agent file adds only tool limits: no Agent tool for any role, and no Edit, Write or NotebookEdit for the read-only roles. Bash stays available for git, so a write through the shell is forbidden only by the brief. Codex runs the same briefs without definitions. If the plugin isn't loaded, gps falls back to `general-purpose` with the same brief and tells you so. See [decision 0019](docs/decisions/0019-role-agent-definitions.md).

**Hints.** A ticket may carry a portable `**Model:**` tier (`fast`, `medium`, `heavy`, `inherit`) and an `**Effort:**` level (`low`, `medium`, `high`, `xhigh`, `inherit`); no line means the session's own. Inline work ignores them, since a running session can't change its own model or effort. Hints stop at `xhigh` on purpose ([decision 0001](docs/decisions/0001-effort-hints-stop-at-xhigh.md)).

- **Claude Code:** tiers map to `haiku`, `sonnet` and `opus`; model and effort go on the Agent call.
- **Codex:** the parent picks the model matching the tier from the list its spawn tool offers, so GPS carries no model IDs that can go stale. To pin one, set it by hand:

```json
{ "delegation": { "codex": { "models": { "heavy": "<available-model-id>" } } } }
```

A ticket hint that can't be honored may be dropped with disclosure. An explicit user requirement must be supported by the current host or reported as blocked; it is never silently lowered. Reasoning: [decision 0014](docs/decisions/0014-one-brief-parent-commits.md).

### Headless ship (opt-in)

On Claude Code, ship can run each ticket's implementer, and its reviewer when one is needed, as a separate `claude -p` process. Nothing changes unless you ask:

```text
/gps ship --headless            # headless, on your Claude Code login
/gps ship --auth api-key        # headless, billed to Anthropic Console API credits
GPS_AUTH=api-key                # same, set in the shell that starts the agent; a typed --auth wins
```

`/gps auto` takes the same flags. A typed `--inline` or `--delegate` wins over `GPS_AUTH`, with a warning; combining it with `--headless` or `--auth` is an error. Each run prints its auth mode before it starts.

| | `subscription` (default) | `api-key` |
|---|---|---|
| `ANTHROPIC_API_KEY` | removed from the child | required (clear error when missing), given to the child |
| The child must report its credential as | `none` | `ANTHROPIC_API_KEY` |

- **Checks.** gps refuses to start when `ANTHROPIC_AUTH_TOKEN`, `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_USE_VERTEX` or `CLAUDE_CODE_USE_FOUNDRY` is set, because each overrides both modes. It kills a child whose first message reports another credential, another permission mode or missing role tool limits; one request may already have been sent. `subscription` therefore also refuses a saved Console login or an `apiKeyHelper`.
- **Only the ticket children are billed to the key.** The session running `/gps ship` authenticates as before. But if you export the key in the shell that starts it, that session and the programs it starts inherit it: Claude Code asks whether to use it in interactive mode.
- **Commands the child runs can read the key** (tests, build scripts, anything in the project). Claude Code's scrub setting would hide it but disables auto mode. Use `api-key` only on code you trust, with a dedicated Console key that has a spend limit.
- **Key handling.** gps never puts the key in arguments, never reads it from a file, and redacts it from what it prints and saves. It cannot redact files the child writes itself. gps does not load `.env`; [.env.example](.env.example) documents the variables.
- **Permissions.** The child cannot ask you anything, so it runs in auto mode, where Claude's classifier allows or denies each action. A denial blocks the ticket. Auto mode depends on the model and account; when the child reports another mode, the run fails.
- **Spend cap.** None by default. Set `ship.maxBudgetUsd` in `.work/gps-config.json`, or ask for a cap on the run (`--max-budget-usd`). The reported cost is the CLI's estimate, shown on subscription runs too.
- **Failures** (invalid key, cap reached, timeout after 60 minutes, no final report line) never count as success, never change auth mode and never fall back to a native spawn; the usual recovery rules apply. The redacted output of each run is kept under `.scratch/tests/<session-id>/headless/`.

Reasoning: [decision 0020](docs/decisions/0020-headless-ship-auth.md).

**Sequential by design.** Only one implementation writer is live at a time: tickets build on each other and share the working tree and session state. All writers stop during independent review; the parent records the fixed review base and pre-existing changes in the log.

**Recovery.** The parent records findings and permits one correction/recovery pass, inline or through a fresh implementer, followed by verification and fresh review when required. Unresolved findings, verification gaps or decisions needing you block through `ticket-block.js`, with the work preserved. Rerunning `/gps ship` resumes the same log, base and attempt count on either host; an exhausted loop needs new evidence or a resolved blocker. Permission denials stop both roles and parent without retrying through another tool. Each ticket's `commit-log.md` holds test results, findings and parent dispositions; scripts fill its commit and time spent.

**Ship chains finish.** When a full `/gps ship` reaches "All tickets are done" (also when they were all done already), it runs `/gps finish` for you as a *chained finish*: it asks nothing, keeps any issue open and offers no session switch. `/gps auto` runs its finish the same way, and `/gps auto ship` adds finish after ship. `/gps ship N` and a stopped run (a blocked ticket or an unfixable `❌`) never chain; a typed `/gps finish` still asks its questions. Set `ship.autoFinish` to `false` to stop after the last ticket instead. Reasoning: [docs/decisions/0011-ship-chains-finish.md](docs/decisions/0011-ship-chains-finish.md).

## Changelog and releases

`/gps finish` first writes the session's changelog entry to its own file, `.work/changelog/<session-id>.md`: front matter (`bump`, `floor`, and a `reason` when the bump is above the floor) and bullets. Claude drafts user-facing bullets from the session's commits and picks the bump (`patch`, `minor` or `major`); `changelog-apply.js` writes the fragment. It never edits `CHANGELOG.md` and makes no commit of its own: the `chore(gps): finish …` record commit carries the fragment, so the pull request shows it. The bump can't go below the floor the commit types imply, and going higher needs a reason, which INDEX.md records. No version number is touched, and no two sessions write the same file, so parallel sessions never conflict. If `.work/` is git-ignored, the fragment stays on your machine and `changelog-prepare.js` warns.

`/gps release` is the step you choose to run, from the base branch with a clean tree, and never under `/gps auto`. Before cutting, it fetches the base branch from `origin` and refuses when yours is behind (run `git pull`). It reads the fragments and any hand-written `## Unreleased` bullets, suggests the next version (the highest bump among them) and asks you to confirm or type another. With `--version`, it renders the hand-written bullets first, then the fragments by filename, into `## X.Y.Z (date)`, writes the version into the version files, and commits the CHANGELOG, the version files and the fragment deletions as one `chore(release): X.Y.Z` commit, then tags `vX.Y.Z`. The fragments are deleted only after that commit succeeds, and an invalid one (bad front matter, unknown level, unparsable body) is refused with its file name. With `--publish` (optionally with `--version X.Y.Z`), you preapprove the version and the push: one call cuts the suggested (or given) version, pushes and creates the GitHub Release by policy without asking, and running it again after a failed push resumes at the push. Otherwise a second question, "Push and publish?", pushes the commit and tag together and creates the GitHub Release; on no, the commands are printed. The reasoning is in [docs/decisions/0003-changelog-unreleased-then-release.md](docs/decisions/0003-changelog-unreleased-then-release.md).

Settings live in `.work/gps-config.json`; `/gps config` shows them, read-only:

| Key | Default | Meaning |
|---|---|---|
| `changelog.enabled` | `true` | `false` skips the changelog step of `/gps finish` |
| `changelog.path` | `CHANGELOG.md` | where `/gps release` writes the release section (the sessions' fragments wait in `.work/changelog/` until then) |
| `release.versionFiles` | detected at the first release, then saved | the files that hold the version (e.g. `package.json`) |
| `release.postBump` | none | shell commands run in order from the project root after the version files are written (e.g. `cargo update --workspace`); the tracked files they change join the release commit, untracked ones only warn. They run only when the list equals `release.postBumpApproved`: an unapproved or changed list makes `/gps release` ask, then `release.js --version X --approve-post-bump` records it. A failing command undoes the cut. See [decision 0017](docs/decisions/0017-release-post-bump-commands.md) |
| `release.githubRelease` | `minor+` | GitHub Release at the push: `none`, `minor+` (minor and major) or `all` |
| `scratch.cleanupOnFinish` | `build-artifacts` | what `/gps finish` removes from `.scratch/tests/<session-id>/`: `none`, `build-artifacts` (build trees only, whole; evidence files stay) or `all` (the whole dir) |
| `scratch.extraDirs` | `[]` | extra plain directory names to treat as build trees (e.g. `out`, `cache`); no `/`, `\`, `.` or `..` |
| `ship.autoFinish` | `true` | a full `/gps ship` runs `/gps finish` as a chained finish once every ticket is done; `false` only suggests it |
| `review.ticket` | `risk` | independent review of a delegated ticket: `risk` (security, migrations, public API, or no automated check seen passing), `strict` (also persisted state, delivery, interacting components) or `off` |
| `review.plan` | `auto` | plan check before saving: `auto` (High-risk work, or 4+ tickets), `always` or `off` |
| `review.branch` | `typed` | branch review at finish: `typed` (only with `--review`), `risk` (also High-risk work) or `always`. See [decision 0021](docs/decisions/0021-review-policy.md) |

## Scratch dirs

Run artifacts go to `.scratch/tests/<session-id>/`. The built-in build-tree names are `build`, `build-*`, `build_*`, `node_modules`, `CMakeFiles`, `__pycache__`, `.venv`, `venv`, `target`, `dist`, `obj`, `.gradle` and `.cache`, plus any dir holding a `CMakeCache.txt` and any name in `scratch.extraDirs`. `/gps finish` applies `scratch.cleanupOnFinish` (default `build-artifacts`) and prints a `🧹 Scratch:` line; a removal that fails prints a `⚠️` warning with the path left behind and does not fail the finish. Keep any log or output a ticket cites outside build trees (the dispatched agent copies it to `evidence/`). `/gps clean` removes a session's scratch dir with the session, and lists orphan scratch dirs (no session dir) with their sizes, deleting them only on your yes. Reasoning: [docs/decisions/0008-scratch-cleanup-on-finish.md](docs/decisions/0008-scratch-cleanup-on-finish.md).

## Layout
```
plugin.json               portable plugin manifest (Codex)
.claude-plugin/            plugin.json, marketplace.json
agents/                    one Claude plugin agent per gps role (tool limits only)
skills/gps/
├── SKILL.md               router: command table, script contract, shared rules
├── references/<cmd>.md    one short file per command (what Claude does, which script to run)
├── scripts/               one script per deterministic step
│   └── lib/               shared helpers (cli contract, session store, git, gh, phases, ...)
└── assets/                markdown templates
docs/ARCHITECTURE.md       the design and its component audit
docs/COMPATIBILITY.md      host capabilities and test evidence
docs/decisions/            why gps works the way it does (e.g. effort hints stop at xhigh)
docs/WORK-DIR.md           what other skills may do in .work/ (gps owns its sessions and config)
docs/STATUS-JSON.md        the versioned JSON outside tools read (status.js --json, help.js --json)
tests/                     one test per script (tests/lib/: one per lib), e2e and GitHub-flow tests
```

### Script contract

Every script in `skills/gps/scripts/` follows the same rules (see `scripts/lib/cli.js`):

- **Arguments:** positionals, then long options (`--flag`, `--name <value>`, `--name=<value>`, repeatable `--file`). `--json` and `--help` work everywhere.
- **stdout:** text meant to be relayed to the user as is, or with `--json` one JSON object.
- **stderr:** `⚠️  ` warnings; on failure `❌ <what failed>` plus a hint line.
- **Exit codes:** `0` success, `1` failure (a precondition or validation failed; nothing changed unless the message says so), `2` usage error.

| Script | Purpose |
|---|---|
| `start.js` | create a session (`--issue` for a report) and consume a matching scout seed |
| `status.js` | the status report |
| `clean.js` | list, `--dry-run` or `--delete` sessions and seeds |
| `init.js` | check the project's setup, or `--apply [--unignore-work]` it and commit it |
| `config.js` | show or `--rescan [--apply]` the GitHub flag |
| `set-current.js` | switch the current session (only after the user confirms) |
| `write-prepare.js` | name the pending phase and print the payload skeleton to fill |
| `write-apply.js` | validate the payload and write resume.md or plan.md + tickets (creates the branch / files the issue on GitHub) |
| `plan.js` | start the plan phase |
| `ticket-queue.js` | the tickets, their state, and model and effort hints; checks a headless opt-in before any ticket starts |
| `ticket-start.js` | prepare a ticket's workspace (next pending one by default); `--mode` records the ship mode |
| `dispatch-prompt.js` | shared role brief (implementer, reviewer, branch reviewer, plan checker, scout), fixed review base, and host spawn/result guidance |
| `headless-run.js` | run a ticket implementer or reviewer as `claude -p`, check its credential, permission mode and tool limits, and report |
| `ticket-complete.js` | commit the given files, mark the ticket Done, fill its log |
| `ticket-block.js` | record why a ticket can't be finished |
| `changelog-prepare.js` | `/gps finish` step 1: the session's commits, bump floor and payload path for its CHANGELOG entry |
| `changelog-apply.js` | write the session's fragment `.work/changelog/<session-id>.md` (bump, floor, bullets) |
| `finish.js` | close the session |
| `release.js` | `/gps release`: suggest a version, cut it (version files, commit, tag), `--push` it, or `--publish` (cut and push in one call) |
| `auto-route.js` | the steps `/gps auto` will run |
| `handoff.js` | write HANDOFF.md |
| `help.js` | `/gps help`: where you are, the workflow, every command (or one command's details) |
| `scout-merge.js` | archive a review and merge its candidates into the seeds |
| `domain-doc.js` | built-in grill: where the glossary and ADRs live (`where`), the glossary to add a term to, or the next numbered ADR |

## Session files

```
.work/sessions/YYYY-MM-DD__<slug>/
├── 01-grill/resume.md            the approved design
├── 02-plan/plan.md               strategy + ticket overview
├── 02-plan/tickets/NN-<slug>.md  one spec per ticket (with optional **Model:** and **Effort:** lines)
├── 03-implement/NN-<slug>/commit-log.md
├── HANDOFF.md                    /gps handoff
├── INDEX.md                      /gps finish: summary, links, timeline
└── .session-config.json          machine state: history, phase, git branch/PR, issue
.work/gps-config.json             project flag: github.enabled
.work/GLOSSARY.md                 built-in grill: the project's domain terms (unless the project has its own)
.work/adr/NNNN-<slug>.md          built-in grill: hard-to-reverse decisions and why (unless docs/adr/ exists)
.scratch/tests/<session-id>/      build/run/test artifacts
```

The built-in grill uses a project's own domain docs when it has them, the way mattpocock-skills keeps them: a root `GLOSSARY.md` (or `CONTEXT.md`, its older name, when it reads like a glossary), a `GLOSSARY-MAP.md` / `CONTEXT-MAP.md` for several contexts, and ADRs in `docs/adr/`. Only a project without them gets `.work/GLOSSARY.md` and `.work/adr/`. `domain-doc.js where` shows which are in use, and flags a `.work/` copy that duplicates the project's own.

`.work/` is committed with the code, each time in its own `chore(gps): …` commit: after the plan write (on the session branch), after each ticket (its completed commit log) and at `/gps finish` (INDEX.md and the finished state, pushed to the pull request before switching back). Small work's record is committed at finish only. Ticket commits themselves never include `.work/` files. gps commits only its own paths in `.work/`; other skills can keep files in `.work/<skill-name>/` by following [docs/WORK-DIR.md](docs/WORK-DIR.md). `/gps start` adds only `.scratch/` to `.gitignore`: the session pointer (`.work/sessions/.current-session`), the seeds (`.pending-seeds.json`) and a write payload in progress are committed with the rest (decision 0012). `/gps init` removes the four ignore lines older gps versions added for them. If `.work/` is git-ignored (older gps versions added it), gps warns and commits none of it: `/gps init` offers to remove the line. Since a session's files live on its branch, the commands find the session only with that branch checked out; when it isn't, the error names the branch to switch to. Every state change is appended to the session's `history` in `.session-config.json`; `/gps finish` turns it into a `## Timeline` table. The phase is always derived from the files, and `/gps status` flags any drift from the recorded one.

## Parallel sessions

One checkout runs one session at a time. To run several on the same repository, give each its own git worktree: `/gps start --worktree <name>` creates `../<repo>-worktrees/<session-id>` on a provisional `feat/<slug>` branch (`--path` and `--branch` change them), cut from the checked-out branch, or, when an unfinished session runs on that branch, from the branch that session started from, so parallel sessions don't stack (`--base <branch>` stacks on purpose) and starts the session there; saving the plan renames the branch to the plan's `**Branch:**`, so it can carry a better name than the one typed at start; work in that folder from then on. Run `/gps init` first: the project config must be committed so every worktree shares it. `/gps status` lists the sessions active in other worktrees. `/gps finish` in a worktree never switches branch: on GitHub it opens the pull request, otherwise it prints the merge command, and it prints the `git worktree remove` command without running it. Each finish removes the session pointer, so session branches merge without conflicts on it (decision 0017).

## GitHub projects

`.work/gps-config.json` says whether the project uses GitHub (`origin` on github.com and `gh auth status` succeeds). It is detected once; `/gps config --rescan` detects it again, and you can edit it by hand (e.g. for GitHub Enterprise).

- **Planned sessions:** saving the plan creates a session branch (`feat/…`, `fix/…`, named by Claude after the plan) from whatever is checked out. `/gps finish` refuses tracked leftovers, pushes, opens a PR against that base branch (or reuses an open one) and switches back after successful delivery. Resolve leftovers with an explicit scoped commit; GPS does not infer their ownership.
- **Small work** (no plan) stays on the current branch: no branch, no PR.
- **Issues:** `/gps start --issue` files the issue when the grill is saved. Small work gets a summary comment at finish (and, if you say so, the issue is closed). Planned work's PR says `Closes #N`.
- A failed push, `gh` call or switch never fails the finish: the commands to run by hand are printed and written to INDEX.md.

## What gps runs, writes and sends

gps has no server and no telemetry. Everything it does runs on your machine, through the scripts in `skills/gps/scripts/` (plain, readable Node.js with no dependencies):

- **Commands it runs:** `node` for its own scripts, which the skill pre-approves in Claude Code one by one in `allowed-tools` (`Bash(node ${CLAUDE_SKILL_DIR}/scripts/<name>.js *)` for each script in `skills/gps/scripts/`) so they run without a permission prompt; nothing else is pre-approved by the skill. The `idea` skill, shipped in the same plugin, pre-approves its own six scripts in `skills/idea/scripts/` the same way, under its own `SKILL.md`. Codex applies its own configured sandbox and approval rules. The scripts call `git` and, on GitHub projects, `gh`, always with an argument list, never through a shell. Only on an opted-in [headless ship](#headless-ship-opt-in), `headless-run.js` also starts `claude -p` the same way (`GPS_CLAUDE_BIN` names another executable) and, to stop it on Windows, `taskkill`.
- **Files it writes:** session files under `.work/` and run artifacts under `.scratch/` in your project, a line in the project's `.gitignore` (`.scratch/`), the changelog fragment `.work/changelog/<session-id>.md` at `/gps finish`, the CHANGELOG and the version files (such as `package.json`) at `/gps release`, which also deletes the fragments, and a temporary file for each pull request, issue or GitHub Release body (deleted right after, except a release's notes file when `gh release create` fails: the by-hand command uses it). The `idea` skill writes each Idea as one file under `.work/idea/` (Project scope) or your configured Global repo's `.work/idea/global/` (Global scope), and keeps which repo that is in `~/.gps/idea-config.json`.
- **Local recovery:** finish checkpoints and pending commit-scope checks live in the worktree's Git-private directory (non-Git finish uses `.scratch/`). These records are not published or copied by cloning.
- **Files it reads:** the project it runs in (its files and git history), gps's own scripts and templates, and a file a command is explicitly given, such as the review for `/gps scout --from`. Other than the `idea` skill's `~/.gps/idea-config.json`, it does not read host transcripts or your home directory. Jev reads TYPESAFE_API_KEY from the environment to authenticate its optional request. A headless ship reads GPS_AUTH and, in auth mode `api-key` only, hands ANTHROPIC_API_KEY to its `claude -p` child; plain ship reads GPS_AUTH and never the key. It saves the child's redacted output under `.scratch/`.
- **Commits it makes:** one commit per ticket with only the files you name, the `chore(gps)` session-record commits described above, the `chore(release): X.Y.Z` commit (CHANGELOG, version files and fragment deletions) and its annotated tag `vX.Y.Z` at `/gps release`, and the `chore(gps): set up gps` commit of `/gps init --apply`. Partially staged ticket files require review first. The `idea` skill adds one `idea(<slug>): <action>` commit per saved Idea, in the project you ran it from or in your configured Global repo, and never pushes it.
- **What leaves your machine** (with your own git and gh credentials): with any `origin`, at `/gps release` only, `git fetch` of the base branch before a cut, `git push` of the release commit and tag at `/gps release --push` (after your yes) or `--publish` (your preapproval) and `git ls-remote`, which only reads. On GitHub projects only: `git push` of the session branch and `gh pr create` at `/gps finish`; `gh release create` at `/gps release --push` or `--publish` when `release.githubRelease` allows it; `gh issue create`, `gh issue comment` and `gh issue close` for `/gps start --issue` sessions; and `gh auth status`, `gh pr list`, `gh issue view` and `gh release view`, which only read.

A **headless ship** sends the role brief, and whatever the child reads while working, to Anthropic through your `claude` CLI, under your login or your API key according to its auth mode.

Optional **Jev** sends drafted ticket names and complete bodies plus classification instructions to TypeSafe at `https://api.typesafe.ai/v1/systemone`, authenticated by `TYPESAFE_API_KEY`. It starts disabled. `/gps config --enable-jev` explicitly authorizes that transmission and records `jev.enabled: true` and `jev.consent: true`; older auto-enabled settings need this one-time consent. Key detection and rescans cannot grant consent. Set `jev.enabled` to `false` to stop requests, or `jev.consent` to `false` to revoke authorization. Ticket bodies may include project details or code. We make no TypeSafe retention or training guarantees. Conversation policies belong to the selected host (Anthropic for Claude Code, OpenAI for Codex). See [PRIVACY.md](PRIVACY.md).

## Development

```
npm test                                  # every tests/**/*.test.js
node tests/check-skill-size.js --max 200  # the CI check: every SKILL.md at most 200 lines
GPS_FUZZ_SEED=<n> npm test               # replay a fuzz seed (add GPS_FUZZ_RUNS=<n> for more inputs)
```

A nightly workflow (`.github/workflows/nightly.yml`) runs the suite daily with a fresh random fuzz seed and a large run count. On failure it opens or updates an issue labeled `nightly-failure` with the seed, the replay command and the run link; on success it closes that issue. Run it by hand with `workflow_dispatch`, optionally with a seed and run count.

Developer notes for working on the plugin itself are in [`AGENTS.md`](AGENTS.md). The icon and the workflow diagram are PNGs rendered from editable sources kept on the [`design-sources`](https://github.com/rtonneau/grill-plan-ship/tree/design-sources) branch. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Support

Bug reports and questions: [GitHub issues](https://github.com/rtonneau/grill-plan-ship/issues).

## License

[MIT](LICENSE)
