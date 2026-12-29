# Changelog

All notable changes to grill-plan-ship. Versions follow [semantic versioning](https://semver.org/).

## 4.4.0 (2026-12-29)

- AIDB link (opt-in): `/gps config --enable-aidb` sets `aidb.enabled`, and gps then stores every step of a session in [AIDB](https://github.com/rtonneau/AIDB), a local project memory, through `aidb gps record`. The saved grill also gives its size, its design and the names of the requirements it changes, so the design becomes a decision that `aidb recall` finds.
- With the link on, AIDB is the first place the agent looks: `/gps start`, `/gps plan`, each ticket start and every delegated brief tell it to run `aidb recall` for past decisions before session files, git history or a question to you. The skill pre-approves that one read-only command.
- With the link on and an AIDB repo database, gps's `chore(gps)` commits also take the event files in `.work/aidb/events/`, so the tree stays clean and the memory travels with the session branch (decision 0026).
- A missing, failing or slow `aidb` never blocks a command: gps prints one warning that names `aidb gps import` as the catch-up and carries on. With the link off, no `aidb` process is started.
- `/gps config` shows `aidb.enabled` and, with the link on, whether `aidb` is found.
- With the AIDB link on and spec mode on, gps sends the living specs (`.work/specs/`) to AIDB in full: when a session starts, when `/gps finish` merges a delta, at `/gps spec baseline` and at `/gps config --enable-aidb`. The spec files stay the original and AIDB holds a copy (decision 0027). Storing specs needs aidb 0.5.0 or newer; steps still work with 0.4.0.
- `/gps config --enable-aidb` sends the specs again, also when the link is already on: use it for a project that already has specs or after a failed send.
- In spec mode the grill's `AIDB:` line also tells the agent to run `aidb recall --path .work/specs/<capability>` for a capability the request touches, to see the sessions and decisions behind it.
- A failed send never blocks a command: gps prints one warning and carries on.
- With an AIDB repo database, gps's commits also take `.work/aidb/format`, which AIDB raises when it first stores a requirement, next to the event files (decision 0026, amended).

## 4.3.1 (2026-12-29)

- **Shorter README.** It now goes straight from installing the tools (one `winget` command on Windows) to a first pull request. Details moved to pages in `docs/`: installation, commands, workflow, ship, configuration, security and development.
- **Simpler installation.** Codex installs from GitHub with two commands, no local checkout needed. The new installation page covers Windows, macOS and Linux, updates and troubleshooting, including Codex's `Filename too long` error on Windows.
- **Spec report page.** `/gps spec report` builds `.work/specs/REPORT.html`, a single page you open from disk. It shows every capability as a tile (requirements, traced scenarios, how it grew), a chart of the specs' history from git with each step linked to its session or PR, and how stale the spec map is. Click a capability to read its requirements and scenarios, see the test that traces each one, and filter them. The page is committed and rebuilt only when you run the command.
- **Trace gaps.** List scenarios that no test can trace on purpose in `.work/specs/TRACE-GAPS.md` (`- <capability>/<scenario> — <reason> — <evidence>`). `/gps spec` and the report count them apart from untraced scenarios, and `spec.js validate` warns when an entry names no scenario or one that a test traces now.

## 4.3.0 (2026-12-14)

- Spec-driven development (opt-in): `/gps spec on` keeps living specs in `.work/specs/` in OpenSpec syntax, and `/gps spec baseline` describes existing code as capabilities with requirements and WHEN/THEN scenarios.
- In spec mode the grill drafts a spec delta (ADDED, MODIFIED, REMOVED, RENAMED requirements) with the design; `spec.js amend` changes it during the session.
- Ticket criteria name the delta scenarios they cover as `<capability>/<scenario>` in backticks; `/gps finish` refuses while a scenario is named by no ticket, then merges the delta into the living specs and lists the changes in INDEX.md and the PR.
- Implementer and reviewer briefs list the session's spec delta and the living specs it touches; reviewers treat a violated requirement as a P1 finding.
- `/gps status` shows the session's spec delta, and `status.js --json` gains an additive `spec` field.
- Briefs and `ticket-start.js` label the ticket path `Ticket:` instead of `Spec:`.
- `/gps spec map [direction]` ranks the areas of a codebase that deserve a living spec, marks each `specced`, `partial` or `unspecced`, and prints the `/gps spec baseline` or `/gps start` line to run next. In spec mode the map is saved as a dated `.work/specs/MAP.md`, and `/gps spec` shows its age.
- A new read-only `spec-mapper` role explores one area per child on large codebases.
- In spec mode, the grill offers to baseline an area the request touches when no living spec covers it.

## 4.2.3 (2026-12-11)

- The plan template no longer has an "Estimated effort" field.
- The repository now ships the MIT license text.

## 4.2.2 (2026-12-10)

- The implementer brief now asks for the smallest complete change: reuse existing code, standard library, then installed dependencies before writing new code; no unrequested abstractions, options or dependencies; Acceptance Criteria win over fixing everything nearby (adapted from ponytail, MIT).
- Ticket and branch reviewers now report code no Acceptance Criterion needs (a new dependency, a single-caller wrapper, an unused option, duplicated code) as a P3 scope finding.
- `/gps finish` lists the `shortcut: <limit>, <when to upgrade>` comments the session added, in its output, INDEX.md and the pull request; a typed finish offers to capture them as Ideas.
- `/gps scout --from` documents turning a saved audit (such as `/ponytail-audit` output) into seeds.

## 4.2.1 (2026-12-08)

- New `review` settings in `.work/gps-config.json` set how much independent review a session runs: `review.ticket` (`risk`, `strict`, `off`), `review.plan` (`auto`, `always`, `off`) and `review.branch` (`typed`, `risk`, `always`). `/gps config` shows them, and `/gps ship`, `/gps plan` and `/gps auto` print the value in effect.
- Fewer ticket reviews by default: a delegated ticket gets an independent reviewer only when it touches security, migrations or a public API, or when no automated check was seen passing. Set `review.ticket: strict` to keep the previous behavior.
- The grill resume now records the session's size (`**Size:** Small, Standard or High-risk`), so later commands can tell High-risk work apart.
- Fixed: a version with more digits than a safe integer was accepted and then written back wrong; a changelog fragment reason containing a Unicode line separator was silently dropped.

## 4.2.0 (2026-12-08)

- On Claude Code, gps children now run as plugin agents (`grill-plan-ship:gps-<role>`): reviewers and other read-only roles can't use Edit, Write or NotebookEdit, and no child can delegate further. Shell writes are still forbidden only by the brief. Without the plugin loaded, gps falls back to `general-purpose` and says so.
- `/gps finish --review` (and `/gps auto --review`) runs a read-only review of the whole branch before the pull request; actionable findings get one fix pass, and unresolved ones stop the finish.
- `/gps plan` has a read-only plan checker critique the drafted tickets against the grill for High-risk work or plans of 4 or more tickets.
- `/gps scout` can split a large codebase into areas, with one read-only explorer per area.
- Opt-in headless ship on Claude Code: `/gps ship --headless` (or `/gps auto --headless`) runs each ticket's implementer, and its reviewer when one is needed, as a separate `claude -p` process in auto permission mode. Without the opt-in, ship behaves and authenticates as before.
- `--auth api-key` (or `GPS_AUTH=api-key`; a typed flag wins) bills those runs to your Anthropic Console API credits. It needs `ANTHROPIC_API_KEY`. In the default `subscription` mode, the key is removed from the child so it cannot switch billing. Commands the child runs can read the key in `api-key` mode, so use a dedicated key with a spend limit.
- Each headless run prints its auth mode, and is stopped when the child reports another credential, permission mode or tool limits. gps redacts the key from what it prints and saves.
- New optional `ship.maxBudgetUsd` setting caps what one headless run may spend; there is no cap by default.

## 4.1.0 (2026-11-20)

- The README workflow diagram now shows v4.0.0: work sizing, `--worktree`, delegated review, the changelog step in finish, and `/gps release`.
- `/gps start --worktree` no longer stacks a new session on another session's branch: when the checked-out branch belongs to an unfinished session, the worktree branches from that session's base instead (the default branch, with a warning, if that base is unknown). The `.work/gps-config.json` check now reads that base.
- `/gps start --worktree --base <branch>` stacks a session on a chosen branch on purpose.
- When merging a stacked session's branch into its open base session deletes `.current-session`, the next gps command in that checkout restores the pointer to the one unfinished session on the checked-out branch, with a warning, instead of failing with "No current session is selected" (#62).

## 4.0.0 (2026-11-14)

- **Breaking:** `status.js --json` is now schema 2, documented in `docs/STATUS-JSON.md`. Both `status.js --json` and `help.js --json` start with `schemaVersion` and `gpsVersion`, and each ticket reports `state` (`pending`, `started`, `blocked` or `done`) and `blocker` instead of `done`. Tools reading the old shape should check `schemaVersion`.
- `status.js --json` lists the session's last 10 events (`current.recentEvents`) and returns an empty report (exit 0) in a project with no sessions; `/gps status` shows blocked tickets with their reason.
- Resuming a blocked ticket records a `ticket_resumed` event, so a ticket shows as blocked only while it is actually stuck.
- `help.js --json` describes each command's arguments and whether it can be queued on an agent thread (`sendable`), for tools such as gps-dashboard.

## 3.2.0 (2026-11-13)

- `/gps release` bumps a Cargo workspace: the `[workspace.package]` version and the path dependencies pinned to the old version move together. Workspace members outside the project are warned about and left alone.
- A saved version list that came from detection is checked again on each release, so a version file added later is picked up; saved entries stay.
- `release.postBump` runs shell commands (such as a lockfile refresh) after the version files are written. Changed tracked files join the release commit, and a failing command puts everything back. The commands run only once you approve the exact list, with `--approve-post-bump`.
- `/gps release --publish [--version X.Y.Z]` preapproves a release: it cuts the suggested (or given) version, pushes the commit and tag and creates the GitHub Release in one call, asking nothing. After a failed push, running it again resumes at the push. `/gps auto` still never releases.
- `/gps start --worktree` runs a session in its own git worktree and branch, so several sessions can run in parallel on one repository (requires `/gps init`); saving the plan renames the worktree's provisional branch to the plan's branch name.
- `/gps status` lists the sessions active in other worktrees, and `/gps start` warns when another session is still unfinished in the checkout.
- `/gps finish` in a worktree session keeps the branch checked out, opens the pull request on GitHub or prints merge steps otherwise, and prints the `git worktree remove` command.

## 3.1.1 (2026-11-05)

- Grill and other questions now go through the host's question tool (with concrete options and a recommended answer) instead of plain chat text.

## 3.1.0 (2026-11-05)

- Shared implementer and reviewer briefs for Claude Code and Codex, with fixed review bases and native host invocation/result guidance.
- Review substantial or risky delegated changes independently; keep acceptance, commits and state transitions with the parent, and record one resumable correction pass with unresolved findings blocking delivery.
- Record the second-pass audit, installed-plugin host evidence, migration behavior and remaining recovery limitations.
- Refuse unrelated tracked changes at finish, preserve partial staging, treat ticket paths literally, and block GPS publication after a commit escapes its reviewed scope.
- Recover interrupted finish operations through a local journal, distinguish failed PR lookup from no PR, and reconcile issue comments before retrying.
- Preserve phase and completion records when writes fail; reject malformed session objects and incomplete verification records before committing.
- Require explicit Jev consent even when credentials or legacy enablement exist, and apply request timeouts through response parsing.
- Preserve explicit model and effort requirements, stop parent and child recovery after permission denial, require actual high-risk ticket approval under auto, and inspect saved scope when resuming Small work.

## 3.0.0 (2026-11-05)

- **`/gps start` sizes the work.** Small changes go straight to implementation with no grill; standard work has one design approval; high-risk work also settles rollback and approves tickets.
- **Fewer questions.** `/gps ship` no longer asks for a mode or hint approval, and `/gps plan` asks for ticket approval only on high-risk work. `/gps ship --inline` and `--delegate` override the agent's per-ticket choice.
- **One delegated mode.** A child implements and verifies, then the parent reviews and commits. This works where the sandbox keeps `.git` read-only.
- **Recovery instead of stopping.** A failed ticket gets a fix or one fresh child before it is blocked and reported.
- **Models come from the host.** Claude Code passes effort on the call, so the plugin ships no agents (needs 2.1.292+). Codex picks from its own spawn tool list, and the outdated built-in model table is gone. You can still pin a tier in `delegation.codex.models`.
- **gps and idea no longer call other skills automatically.** The built-in grill runs unless you name another one.
- **Fixed: session records stopped being committed** when a global gitignore used CRLF line endings, because `.work/` looked ignored.
- **Fixed: Windows sandbox accounts could not open the repository**, because `safe.directory` was passed with backslashes.
- See `docs/MIGRATION-3.0.md`. Existing sessions, settings and backlogs keep working.

## 2.12.0 (2026-10-28)

- The session pointer, scouted seeds and in-flight write and changelog payloads are no longer git-ignored. They are committed in the `chore(gps)` commits with the rest of `.work/`, so a session can be resumed from another machine. Only `.scratch/` stays ignored.
- `/gps init` removes the four `.gitignore` lines older versions added for those files and reports it; `/gps start` leaves an existing `.gitignore` alone.

## 2.11.1 (2026-10-27)

- `/gps finish` leaves staged new files and other skills' `.work/` files out of its remaining-changes commit, preserving their staged and unstaged contents.
- If that commit fails, `/gps finish` leaves the session open and stops before pushing or opening a pull request, so the user can fix the Git error and retry.

## 2.11.0 (2026-10-26)

- `/gps start <name>` on a session of the same name that is not finished (started today or on an earlier day) no longer fails or creates a duplicate: it reports the session's phase, tickets and last activity, asks whether to continue, and picks up from that phase.
- `set-current.js` and the "nothing to write" messages of `/gps write` now name the next command (`/gps ship`, `/gps finish`, …) instead of sending you to `/gps status`.

## 2.10.0 (2026-10-24)

- A full `/gps ship` now runs `/gps finish` by itself once every ticket is done. Set `ship.autoFinish` to `false` in `.work/gps-config.json` to stop after the last ticket instead; `/gps config` shows the setting.
- A finish run by `/gps ship` or `/gps auto` asks nothing: it keeps the issue open and offers no session switch. A typed `/gps finish` still asks both questions.
- `/gps auto ship` now finishes the session too while `ship.autoFinish` is on.
- `/gps finish` now reports the pull request's number, title and branch → base along with its URL, in its output and in the session's INDEX.md.

## 2.9.0 (2026-10-23)

- Add the `idea` skill (`/idea capture|start|plan|review|promote|drop|list|config`): a backlog for future work, kept apart from gps sessions, promoting into a fresh `/gps start` session when it's time to build. Global (not-repo-tied) Ideas live in a personal repo you name once with `/idea config --set-global-root <path>`.
- Rename `/gps scout`'s "scouted idea(s)" to "seed(s)" in text and `--json` output (`ideas` -> `seeds`, `ideasProblem` -> `seedsProblem` on `clean.js` and `status.js`), freeing "Idea" for the new `idea` skill.
- `/gps finish` now removes regenerable build trees (`build/`, `node_modules/`, CMake build dirs, caches…) from the session's `.scratch/tests/<session>/` dir and keeps logs and other evidence; set `scratch.cleanupOnFinish` to `none`, `build-artifacts` (default) or `all`, and add names with `scratch.extraDirs`.
- `/gps clean` deletes a session's scratch dir along with the session, lists orphan scratch dirs (no matching session) so they can be deleted too, and shows each scratch dir's size in the dry run.
- Ticket subagents are told to copy any log they cite into the scratch dir's `evidence/` folder, so it survives the cleanup at finish.

## 2.8.6 (2026-10-19)

- Run every GPS Git subprocess with a process-local `safe.directory` for its containing worktree, so Codex can approve the stable direct GPS script command on Windows instead of a ticket-specific PowerShell environment wrapper; Claude Code behavior and global Git configuration remain unchanged.

## 2.8.5 (2026-10-18)

- Replace provider-specific ticket model hints with shared `fast`, `medium`, and `heavy` tiers, resolved at dispatch to Haiku/Sonnet/Opus for Claude and Luna/Sol/Astra for Codex.

## 2.8.4 (2026-10-17)

- Fall back to sandbox-compatible direct writes when Windows denies atomic replacement of GPS state, changelog fragments, or release version files, while retaining atomic rename elsewhere and cleaning temporary files.
- Explain Codex's global `AGENTS.md` injection, warn that Claude-style `@~/...` imports may remain literal and trigger sandbox-denied shell reads, and add the remaining live Windows workspace-write smoke case.

## 2.8.3 (2026-10-16)

- Explain git's "dubious ownership" refusal (typically an agent sandbox running as another account) instead of echoing its `git config --global` suggestion, which cannot help there.

## 2.8.1 (2026-10-13)

- Support planned GPS sessions in detached linked worktrees by inferring the pull request base from the branch checked out at the same commit, including non-default branches.
- Report Git inspection failures separately from detached HEAD and preserve prepared write payloads with an accurate recovery hint.

## 2.8.0 (2026-10-12)

- Share the GPS workflow between Claude Code and Codex, with explicit delegation adapters, configured Codex model mappings and effort validation.
- Route skill arguments without forwarding the subcommand to scripts; run scripts from the target repository root.
- Include portable and Codex compatibility manifests in release version detection, and update this plugin's saved release file list.
- Attribute generated GitHub pull requests and issues to grill-plan-ship for sessions that may span coding agents.

## 2.7.1 (2026-10-09)

- **Every grill question is a click, whichever grill runs.** `/gps start` now tells Claude that all grill questions go through `AskUserQuestion`, overriding the question format of a delegated skill such as `mattpocock-skills:grilling` (which asks plain-text `❓`/`➡️` rounds). Before, that rule applied only to the built-in grill. Questions go out in calls of up to 4, recommended answer first.
- **The Jev tests no longer open a local port**, so running `npm test` on Windows no longer triggers the firewall prompt for node.js. The `GPS_JEV_BASE_URL` override is removed: the Jev endpoint is fixed.

## 2.7.0 (2026-10-08)

- **Jev-judged ticket Model/Effort hints.** When `TYPESAFE_API_KEY` is set and `jev.enabled` is on in `.work/gps-config.json`, `/gps plan` pipes each drafted ticket into TypeSafe's Jev (`jev-hints.js`, `lib/jev.js`) instead of leaving the `**Model:**`/`**Effort:**` hint to Claude's own heuristic alone. Jev's version-named answer is collapsed to a family (`haiku`/`sonnet`/`opus`) before it's written, and its raw answer and confidence are kept alongside in a `**Model (Jev):**` line for audit only.
  - Projects that never set `TYPESAFE_API_KEY` see no behavior change: `jev.enabled` stays `false` and `/gps plan` falls back to its existing heuristic.
  - Any Jev failure (disabled, missing key, timeout, network error, bad response) is a warning, not an error; the ticket still gets Claude's own judgment.
  - `/gps config` shows `jev.enabled`; detected and re-detected exactly like `github.enabled`.
  - Decision 0005. Why the hint stays optional and family-level: see [docs/decisions/0005-jev-model-effort-hints-stay-optional-and-family-level.md](docs/decisions/0005-jev-model-effort-hints-stay-optional-and-family-level.md).

## 2.6.2

- **`/gps init` creates the CHANGELOG.** When the project has none (at `changelog.path`, default `CHANGELOG.md`) and the changelog is enabled, `/gps init --apply` writes one with just a title and commits it in the `chore(gps): set up gps` commit. An existing CHANGELOG is never touched.
- **A title-only CHANGELOG keeps its format open.** A CHANGELOG with no entry yet still counts as new: the first release takes plain bullets or `### Added`-style sections from the fragments, as it does for a missing file.

## 2.6.1

- **The grill starts `grilling`.** `/gps start` calls `mattpocock-skills:grilling` and `domain-modeling` itself instead of `grill-with-docs`, which an agent cannot start.
- **Every question is a click.** Ticket approval, bounded-work approval, model and effort hints, and the session pickers in `/gps status` and `/gps finish` now go through `AskUserQuestion`.

## 2.6.0

- **Automatic CHANGELOG.** `/gps finish` now starts by writing the session's changelog entry as a fragment, `.work/changelog/<session-id>.md`.
  - Claude drafts the user-facing bullets and picks the bump; it can't go below the floor the commit types imply, and going higher needs a reason.
  - The fragment is its own file and `CHANGELOG.md` is left alone, so parallel sessions never claim the same version and never conflict. It travels in the `chore(gps): finish` record commit, so the pull request shows it.
  - INDEX.md and the finish output record the bump.
  - `changelog.enabled` and `changelog.path` in `.work/gps-config.json` turn it off or move it.
- **`/gps release`.** Turns the fragments (and any hand-written `## Unreleased` bullets) into a version: it suggests one from the fragments' bumps, writes `## X.Y.Z (date)`, bumps the version files, commits the CHANGELOG, the version files and the fragment deletions as one `chore(release)` commit and tags. An invalid fragment is refused by name. A second question pushes the commit and tag and creates the GitHub Release (`release.githubRelease`: `none`, `minor+`, `all`). It never runs under `/gps auto`.
- **`/gps config` and `/gps help`** show the new settings and the new command.
- **Decision 0003.** Why sessions write changelog fragments and only `/gps release` sets the version: see [docs/decisions/0003-changelog-unreleased-then-release.md](docs/decisions/0003-changelog-unreleased-then-release.md).

## 2.5.1

- **`/gps auto` recommends subagent + inline follow-up.** When it asks the ship mode, it puts subagent + inline follow-up first as "(Recommended)", whatever the last ship mode was: each ticket's diff is reviewed and the Verification Step re-run in the session before it is committed. `/gps ship` still recommends the last mode used.
- **README: no parallel tickets.** It now states that no ship mode runs tickets in parallel: both subagent modes dispatch one subagent per ticket, and the next starts only after the previous ticket is committed.

## 2.5.0

- **Shared `.work/`.** gps now commits only its own paths in `.work/`: `gps-config.json`, `GLOSSARY.md`, `adr/` and `sessions/`. It used to commit everything there, so files another skill kept in `.work/` ended up in gps's `chore(gps)` commits. Other skills can now keep their files in `.work/<skill-name>/` and commit them themselves. [docs/WORK-DIR.md](docs/WORK-DIR.md) says what they may read, where they may write, and what gps promises in return.
- **What other skills can rely on.** The contract names four `.session-config.json` fields that gps keeps stable between versions: `feature_name`, `kind`, `git.branch` and `current_phase`. It also says when each one can be missing or out of date.
- **gps's record commit is more robust:**
  - A tracked `.work/` path that the user later git-ignores is still updated, instead of failing the whole commit.
  - gps never runs `git commit` without naming the paths to commit, so it can't take the whole index by mistake.
- **Decision 0002.** Why gps lists the paths it owns instead of committing all of `.work/`: see [docs/decisions/0002-gps-commits-only-its-own-work-paths.md](docs/decisions/0002-gps-commits-only-its-own-work-paths.md).

## 2.4.0

- **Effort hints.** `/gps plan` gives each ticket an `**Effort:**` line (`low`, `medium`, `high`, `xhigh` or `inherit`) beside its `**Model:**` line. In the subagent ship modes, `dispatch-prompt.js` sends the ticket to the subagent for that level (new `agents/gps-ticket-low|medium|high|xhigh.md`, each setting `effort:`), with the model on the call. `--effort` overrides a hint, `/gps ship` shows and confirms `<model>/<effort>` per ticket, and `/gps auto --delegate` takes them as drafted. Inline mode ignores them.
- **Decision: no `max`.** Effort hints stop at `xhigh`. `max` is slow and costly for one small ticket, so `/gps write` refuses it (split the ticket, or run it inline under `/effort max`), `--effort max` is a usage error, and a hand-edited `max` runs as `inherit` with a warning. See [docs/decisions/0001-effort-hints-stop-at-xhigh.md](docs/decisions/0001-effort-hints-stop-at-xhigh.md).
- **Fix: the built-in grill uses the project's own domain docs.** It always created `.work/GLOSSARY.md` and `.work/adr/`, even in a project that already keeps a glossary the mattpocock-skills way, which left a parallel copy. `domain-doc.js` now uses a root `GLOSSARY.md`, or a `CONTEXT.md` that reads like a glossary (its name before mattpocock-skills renamed it), points at a `GLOSSARY-MAP.md` / `CONTEXT-MAP.md` instead of creating anything, and numbers ADRs in `docs/adr/` when it exists. New `domain-doc.js where` shows which are in use and flags a `.work/` copy that duplicates them; the grill runs it first.

## 2.3.2

- The skill pre-approves each script by name in `allowed-tools` instead of a wildcard over `scripts/`, so it runs exactly gps's own scripts without a permission prompt and nothing else.
- The icon and the workflow diagram ship as PNGs only; their SVG sources moved to the `design-sources` branch.
- Token usage is no longer reported: gps stops reading Claude Code's transcripts under `~/.claude/projects/`, so it reads nothing outside your project. Phase files and commit logs no longer get a Token Usage section, and an existing one is dropped the next time a script rewrites the file.

## 2.3.1

- Ready for the Claude plugin directory: listing metadata in `plugin.json` (display name, a small-planet GPS icon, documentation, support and privacy links), `PRIVACY.md`, and a README section on everything gps runs, writes and sends.
- The developer notes moved from `CLAUDE.md` to `.claude/CLAUDE.md`, so `claude plugin validate --strict` passes.

## 2.3.0

- `/gps help`: where you are, what to run next, the workflow on one screen, and any command explained.
- `/gps init`: optional first-run setup. It checks the project (git, GitHub, helper skills) and commits gps's `.gitignore` entries and config on their own, and can remove a `.work/` ignore line left by an older version.

## 2.2.0

- `.work/` is committed as the session record, each time in its own `chore(gps)` commit: at the plan write, after each ticket and at `/gps finish`. Per-machine files stay git-ignored.
- `/gps finish` commits the final record and pushes it before switching back to the base branch.
- A session committed on a branch that isn't checked out is reported with the branch to switch to.

## 2.1.0

- Built-in grill when neither `grill-with-docs` nor `brainstorming` is installed, with a project glossary and ADRs in `.work/`.
- `/gps ship` remembers the ship mode per session.
- Scripts are pre-approved for the skill, so they run without a permission prompt.

## 2.0.0

- Script-first rewrite: every deterministic step (session state, templates, validation, git and gh calls) is a Node.js script; the skill keeps only the judgment steps.
- `/gps auto` (with `--delegate`), `/gps clean`, `/gps config`, issue sessions, ship modes and per-ticket model hints.
