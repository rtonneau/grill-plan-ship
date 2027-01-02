# grill-plan-ship glossary

A workflow plugin for Claude Code and Codex that takes a piece of work through grill, plan, ship and finish, with scripts doing every deterministic step.

<!-- Format adapted from mattpocock-skills' domain-modeling (GLOSSARY-FORMAT.md): https://github.com/mattpocock/skills.git -->

<!--
How to add a term (the moment it is resolved, not in a batch at the end):

**Term**:
One or two sentences: what it IS, not what it does.
_Avoid_: the other words people use for it

- Be opinionated: one word per concept; list the others under _Avoid_.
- Only terms specific to this project. General programming concepts and
  implementation details don't belong here: this is a glossary, not a spec.
- Group terms under "### <area>" subheadings once natural clusters emerge.
-->

## Language

**Chained finish**:
A `/gps finish` the user did not type, run automatically after `/gps ship` (with `ship.autoFinish` on) or by `/gps auto`. It asks nothing and uses the defaults (keep the issue open, no session switch).
_Avoid_: auto-finish (that is the setting, not the run)

**Ticket state**:
Where one ticket stands, derived from its files and the session history: `pending`, `started`, `blocked` or `done`.
_Avoid_: ticket status (that is the `**Status:**` line of its commit log)

**Blocked ticket**:
A ticket whose latest `ticket_blocked` event has no later `ticket_resumed`, `ticket_done` or `session_finished` event, and whose commit log is not Done. It means stuck now, not blocked once.
_Avoid_: stuck ticket

**Sendable command**:
A gps command that can be queued on an agent thread without the conversation that built the session: `status`, `help`, `handoff`, `ship [N]`, `auto [target]`, `finish`.
_Avoid_: safe command, remote command

**Status schema**:
The versioned shape of `status.js --json` and `help.js --json` that outside tools read, numbered by `schemaVersion` and documented in `docs/STATUS-JSON.md`.
_Avoid_: status API

**Busy branch**:
A branch that an unfinished session in the checkout records as its `git.branch`. A session still in the grill has no branch yet, so it makes no branch busy.
_Avoid_: active branch, running branch

**Worktree base**:
The branch a `--worktree` session branch is cut from and records as `base_branch`: `--base` if given; otherwise the checked-out branch, or the base of the session that makes it busy.
_Avoid_: parent branch, start point

**Role**:
A behavioral responsibility a gps child takes for one task (implementer, ticket reviewer, branch reviewer, scout explorer, plan checker), defined by its shared brief in `assets/role-*.md` and given identically to both hosts.
_Avoid_: agent type, persona

**Agent definition**:
A Claude plugin file under `agents/` that binds a role to enforced tool limits; its body only points at the brief in the prompt. Codex has none and receives the brief alone.
_Avoid_: agent (alone), subagent file

**Headless run**:
A gps child that runs as its own `claude -p` process, started by a script, instead of through the host's native spawn tool.
_Avoid_: headless dispatch, subprocess agent

**Auth mode**:
Which credential a headless run must use: `subscription` (the Claude Code login, the default) or `api-key` (`ANTHROPIC_API_KEY`, billed to Console credits). Native spawns and inline work have none.
_Avoid_: billing mode

**Work size**:
How much process a session gets, judged by the agent at `/gps start` and written on the resume's `**Size:**` line: `Small`, `Standard` or `High-risk` (decision 0013).
_Avoid_: complexity, tier (a tier is a model class)

**Draft**:
A design or a plan with its tickets that is written to the session's write payload and not saved yet. It is a draft even while it does not pass the checks.
_Avoid_: payload (that is the file format), proposal

**Draft fingerprint**:
A short code computed from a Draft that changes whenever the Draft changes, so that an approval can be tied to the exact text.
_Avoid_: version, revision

**Approval gate**:
The point where a Draft is saved only after the user approves it: every design except in Small work, and the plan of High-risk work. A command that saves the waiting Draft counts as the approval.
_Avoid_: sign-off, review (that is a role's work)

**Review policy**:
The project's `review` setting in `.work/gps-config.json`, one value per review point: `review.ticket` (`risk`|`strict`|`off`), `review.plan` (`auto`|`always`|`off`), `review.branch` (`typed`|`risk`|`always`). A typed flag or an explicit user requirement overrides it.
_Avoid_: review mode, review level

**Shortcut**:
A deliberate limit left in code, marked by a `shortcut: <the limit>, <when to upgrade>` comment. `/gps finish` lists the ones a session added and offers them to `/idea capture`.
_Avoid_: tech debt (alone), TODO, ponytail comment

**Fuzz seed**:
The number that fixes the random inputs of a fuzz test run, printed by every run so a failure replays exactly.
_Avoid_: random seed (alone)

**Living spec**:
The committed description of how the project behaves now, one `.work/specs/<capability>/spec.md` per capability, in OpenSpec syntax. Spec mode is on when `.work/specs/` exists.
_Avoid_: spec (alone; a ticket is not a spec), OpenSpec spec

**Capability**:
One area of behavior with its own living spec file, named in kebab-case (e.g. `session-state`).
_Avoid_: domain, module, feature

**Spec delta**:
A session's proposed change to the living specs: `## ADDED`, `## MODIFIED` and `## REMOVED Requirements` per capability, agreed in the grill and merged into the living specs by `/gps finish`.
_Avoid_: delta spec, spec diff, change spec

**Requirement**:
One `### Requirement: <name>` block of a living spec: a SHALL/MUST statement with at least one Scenario. Its name is its identity for MODIFIED and REMOVED.

**Scenario**:
One `#### Scenario: <name>` under a Requirement: WHEN/THEN bullets that a ticket's Acceptance Criteria name and a reviewer checks the diff against.
_Avoid_: test case, example

**Spec baseline**:
Living specs drafted from existing code by `/gps spec baseline`, approved once from a summary and committed outside any session.
_Avoid_: spec bootstrap, reverse spec

**Spec map**:
The ranked list of Capabilities a project could have living specs for, built by `/gps spec map` with each one's status (`specced`, `partial` or `unspecced`) and the command to run next. Saved as `.work/specs/MAP.md` with the date and commit it was computed at; a new run replaces it.
_Avoid_: spec inventory, coverage map (coverage is tickets naming delta scenarios)

**Scenario trace**:
A test's reference to the Scenario it checks, written `scenario: <capability>/<scenario name>` in a comment or the test title. Optional; `/gps spec` reports traced and untraced scenarios and nothing blocks on it.
_Avoid_: test link, coverage tag

**Trace gap**:
A Scenario no test can trace on purpose, listed in `.work/specs/TRACE-GAPS.md` as `- <capability>/<scenario> — <reason> — <evidence>`, the reason one lowercase word (e.g. `lab`, `window`). `/gps spec` counts it apart from untraced scenarios; `spec.js validate` warns when an entry names no scenario or one that is traced now.
_Avoid_: known gap, untestable scenario

**Spec report**:
The committed, self-contained page `.work/specs/REPORT.html` built by `/gps spec report`: each Capability's requirements, scenarios and traces, the spec history from git, the Spec map's age and open sessions' spec deltas. Rebuilt only on demand; it shows the spec commit it was built at.
_Avoid_: spec dashboard, spec viewer

**AIDB link**:
The opt-in project setting `aidb.enabled` under which gps uses the `aidb` command as its layer to a project memory database: each session step is stored with `aidb gps record`, AIDB's event files are committed with gps's record, and the agent looks up past decisions with `aidb recall` first, in the grill, the plan and each ticket. Off by default; gps works the same without it.
_Avoid_: AIDB integration, AIDB sync, memory mode

**Spec copy**:
What AIDB holds of the living specs of a project with the AIDB link on: one stored version for each text a requirement had. The files in `.work/specs/` are the original; gps sends all of them and AIDB stores what differs.
_Avoid_: spec database, spec sync, spec mirror
