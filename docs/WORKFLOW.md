# How the workflow works

[← README](../README.md)

gps sizes every change and runs only the process it needs:

- **Small change:** implement, verify, commit, finish.
- **Standard:** **grill** (settle the design) → **plan** (reviewable tickets) → **ship** (one commit per ticket) → **finish** (changelog entry, summary, and a pull request on GitHub projects) → **release** (when you choose).
- **High-risk:** the same, plus rollback in the design and your approval of the plan and its tickets.

The coding agent does the judgment work and decides routine implementation matters itself; you keep product decisions and consequential actions. Whatever must be exact (session files, validation, git and gh calls, changelog) is done by small Node.js scripts with no dependencies, so a session can be resumed on either host. Design: [docs/ARCHITECTURE.md](ARCHITECTURE.md). Tested and untested host behavior: [docs/COMPATIBILITY.md](COMPATIBILITY.md). Upgrading: [docs/MIGRATION-3.0.md](MIGRATION-3.0.md).

![Diagram of the GPS workflow: the size of the work (Small, Standard, High-risk) sets the process; optional SCOUT, then GRILL, PLAN, SHIP, FINISH and, when you choose, RELEASE, with command, what-happens and output columns, a Small-work path from grill to finish, and a /gps auto lane.](gps-workflow.png)

A design is written down as a draft before you are asked to approve it, and what you approve is saved as it is. Small work has no such question, and a plan has one only when the work is High-risk. Answer `Approve`, or say what to change in the free text; typing the command that saves the draft (`/gps plan` for a design, `/gps ship` for a plan) approves it too. Other tools can show the draft and the question: [SESSION-TEXTS.md](SESSION-TEXTS.md), [decision 0029](decisions/0029-draft-before-approval.md).

The agent states the size it chose: say so if you disagree. Once the direction is clear, `/gps auto` runs from wherever the session is to the end without stopping.

The built-in grill is adapted from the `grilling` and `domain-modeling` skills of [mattpocock-skills](https://github.com/mattpocock/skills.git), and it also keeps a project glossary and ADRs; name another skill in your request to use it instead. With the [AIDB link](CONFIGURATION.md#aidb-optional) on, the agent looks up past decisions with `aidb recall` first: before it asks in the grill, before it drafts tickets, and before a ticket's files are changed. The implementer's "smallest complete change" rules are adapted from [ponytail](https://github.com/DietrichGebert/ponytail) (MIT).

## GitHub projects

`.work/gps-config.json` says whether the project uses GitHub (`origin` on github.com and `gh auth status` succeeds). It is detected once; `/gps config --rescan` detects it again, and you can edit it by hand (e.g. for GitHub Enterprise).

- **Planned sessions:** saving the plan creates a session branch (`feat/…`, `fix/…`, named by Claude after the plan) from whatever is checked out. `/gps finish` refuses tracked leftovers, pushes, opens a PR against that base branch (or reuses an open one) and switches back after successful delivery. Resolve leftovers with an explicit scoped commit; GPS does not infer their ownership.
- **Small work** (no plan) stays on the current branch: no branch, no PR.
- **Issues:** `/gps start --issue` files the issue when the grill is saved. Small work gets a summary comment at finish (and, if you say so, the issue is closed). Planned work's PR says `Closes #N`.
- A failed push, `gh` call or switch never fails the finish: the commands to run by hand are printed and written to INDEX.md.

## Parallel sessions

One checkout runs one session at a time. To run several on the same repository, give each its own git worktree: `/gps start --worktree <name>` creates `../<repo>-worktrees/<session-id>` on a provisional `feat/<slug>` branch (`--path` and `--branch` change them), cut from the checked-out branch, or, when an unfinished session runs on that branch, from the branch that session started from, so parallel sessions don't stack (`--base <branch>` stacks on purpose) and starts the session there; saving the plan renames the branch to the plan's `**Branch:**`, so it can carry a better name than the one typed at start; work in that folder from then on. Run `/gps init` first: the project config must be committed so every worktree shares it. `/gps status` lists the sessions active in other worktrees. `/gps finish` in a worktree never switches branch: on GitHub it opens the pull request, otherwise it prints the merge command, and it prints the `git worktree remove` command without running it. Each finish removes the session pointer, so session branches merge without conflicts on it (decision 0017).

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

`.work/` is committed with the code, each time in its own `chore(gps): …` commit: after the plan write (on the session branch), after each ticket (its completed commit log) and at `/gps finish` (INDEX.md and the finished state, pushed to the pull request before switching back). Small work's record is committed at finish only. Ticket commits themselves never include `.work/` files. gps commits only its own paths in `.work/`; other skills can keep files in `.work/<skill-name>/` by following [WORK-DIR.md](WORK-DIR.md). `/gps start` adds only `.scratch/` to `.gitignore`: the session pointer (`.work/sessions/.current-session`), the seeds (`.pending-seeds.json`) and a write payload in progress are committed with the rest (decision 0012). `/gps init` removes the four ignore lines older gps versions added for them. If `.work/` is git-ignored (older gps versions added it), gps warns and commits none of it: `/gps init` offers to remove the line. Since a session's files live on its branch, the commands find the session only with that branch checked out; when it isn't, the error names the branch to switch to. Every state change is appended to the session's `history` in `.session-config.json`; `/gps finish` turns it into a `## Timeline` table. The phase is always derived from the files, and `/gps status` flags any drift from the recorded one.

## Spec-driven development

Opt-in. `/gps spec on` creates `.work/specs/`; `/gps spec map [direction]` ranks the areas of existing code by whether they deserve a living spec and saves a dated `.work/specs/MAP.md`; `/gps spec baseline [area]` describes existing code as capabilities (requirements with WHEN/THEN scenarios, OpenSpec syntax, no code change).

- **Grill:** drafts the session's spec delta with the design (Standard and High-risk; Small only when a requirement changes).
- **Plan and ship:** ticket criteria name each delta scenario they cover in backticks, exactly: `<capability>/<scenario>`; tests may carry `scenario: <capability>/<scenario>`.
- **Finish:** refuses while a delta scenario is named by no ticket, then merges the delta into the living specs. `/gps status` shows the delta.

OpenSpec mapping: resume = proposal, Architecture = design, tickets = tasks, finish + INDEX = archive. No OpenSpec CLI is needed; copying `.work/specs/` to `openspec/specs/` works. See [decision 0023](decisions/0023-living-specs-in-work-dir.md) and [decision 0024](decisions/0024-spec-map-is-saved-and-dated.md).
