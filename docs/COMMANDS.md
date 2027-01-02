# Commands

[← README](../README.md)

In Codex, type `$gps` and `$idea` instead of `/gps` and `/idea`.

| Command | What it does |
|---|---|
| `/gps init` | Optional first-run setup: check the project (git, GitHub) and commit gps's `.gitignore` entries, config and (when missing) CHANGELOG.md on their own |
| `/gps scout [--from <review-file>] [direction]` | Turn an architecture review, or an existing review file, into seeds for `/gps start` |
| `/gps start [--issue] [--worktree [--base <branch>]] <name>` | New session sized to the work: small changes go straight to implementation, others to the grill (`--issue`: a bug report, filed as a GitHub issue). An unfinished session of the same name is resumed, not duplicated. `--worktree` gives it [its own git worktree](WORKFLOW.md#parallel-sessions) |
| `/gps spec [on\|map\|baseline\|report]` | [Living specs](WORKFLOW.md#spec-driven-development): list them, turn spec mode on, map which areas need one, baseline an existing area, or build `.work/specs/REPORT.html`: a self-contained page of every capability (requirements, scenarios, where each is traced), the spec history from git and the map's age, rebuilt and committed only when you run it. With the AIDB link on, `baseline` also [sends the living specs to AIDB](CONFIGURATION.md#aidb-optional) |
| `/gps status` | Every session, scouted seeds, the current phase, a saved handoff, the next command |
| `/gps clean [id...]` | Delete old sessions or drop seeds, after showing exactly what goes |
| `/gps config [--rescan\|--enable-jev\|--enable-aidb]` | Show GitHub/Jev/AIDB flags, changelog/release, review and delegation settings, rescan flags, [turn Jev on](CONFIGURATION.md#jev-optional), or [set AIDB up](CONFIGURATION.md#aidb-optional) step by step with `--enable-aidb`, asked before each: link, `aidb init --repo` (hooks and a repo database holding the past sessions), `aidb sync` (git commits) and a `chore(gps): set up AIDB` commit |
| `/gps write` | Save the drafted design or plan to disk, which approves a draft that waits (`plan`, `ship` and `auto` do it for you) |
| `/gps plan` | Save the grill if pending, then draft tickets with model and effort hints |
| `/gps ship [N] [--inline\|--delegate] [--headless] [--auth <subscription\|api-key>]` | Save the plan if pending, then implement every remaining ticket and chain `/gps finish` (or only ticket N); [headless](SHIP.md#headless-ship-opt-in) only on request |
| `/gps finish [--review]` | Close the session: changelog fragment, INDEX.md, PR; tracked leftovers require a scoped commit first (`--review`: a read-only review of the whole branch before the PR) |
| `/gps auto [--delegate\|--inline] [--headless] [--auth <mode>] [--review] [plan\|ship\|finish]` | Run from the current phase to the target without stopping |
| `/gps release [--publish [--version X.Y.Z]]` | Turn the changelog fragments into a version: suggest, bump, tag, push; `--publish` preapproves all of it |
| `/gps handoff` | Save an in-flight checkpoint before you stop for the day |
| `/gps help [command\|question]` | Where you are and what to run next, what a command does, or an answer to any question about the workflow |

![Commands usable at any time (status, help, handoff, write, clean, init, config) and the contract every gps script follows.](gps-anytime.png)

## One example per command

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
/gps write                                 # save the waiting design now, without starting the plan
/gps plan                                  # drafts the tickets, then stops: /gps ship is the go-ahead
/gps ship 3                                # implement only ticket 3
/gps finish                                # for an issue session it asks "Close issue #N as well?"
/gps auto --delegate                       # one child per ticket on its hinted model and effort, reviewed and committed here
/gps release                               # suggests 1.5.0 (minor); after your yes: version files bumped, tag v1.5.0, then "Push and publish?"
/gps release --publish                     # preapproved: cuts the suggested 1.5.0, pushes and publishes, asking nothing
/gps handoff                               # HANDOFF.md: where you stopped, next step, settled decisions
/gps help what does auto skip?             # explains from the references, names the command to run
```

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
