# GPS architecture

GPS turns a request into verified, delivered code and keeps enough state on disk that any host can resume it. The host agent does the judgment; scripts do what must be exact.

## Workflow

```text
/gps start  ── size the work
   ├─ small ──────► implement ─ verify ─ commit ─────────────► finish
   ├─ standard ───► grill ─ approve design ─ plan ─ ship ────► finish ─► release
   └─ high-risk ──► grill + rollback ─ approve ─ plan ─ approve ─ ship ─► finish ─► release
```

| Layer | Owns | Where |
|---|---|---|
| Host agent | Investigation, design questions, tickets, implementation, review, recovery | `skills/*/SKILL.md`, `references/<command>.md` |
| Scripts | Session state, write transactions, git and gh calls, changelog, release | `skills/*/scripts/` (Node built-ins only) |
| Shared roles | Implementer, ticket reviewer, branch reviewer, plan checker and scout explorer responsibilities and reports | `assets/role-*.md`, `dispatch-prompt.js` |
| Host adapter | Mapping a shared role brief to a spawn call and result lifecycle; the role table | `lib/host-dispatch.js` (`ROLES`) |
| Agent definitions | Enforced tool limits per role on Claude | `agents/gps-<role>.md` |
| Session files | Resume on any host or machine | `.work/sessions/<id>/` |

**The user decides** product questions, ambiguous scope, and irreversible or outward actions not already requested. A typed command is the go-ahead for what its reference describes. **The agent decides** everything else, including how to recover from a failure.

**Delegation.** A ticket runs inline or through the shared implementer brief. Both hosts consume identical role Markdown; adapters only translate invocation and result handling. The implementer edits ticket files, verifies and fills the existing log's narrative. A fresh reviewer independently reads a stable actual diff, including untracked files, against acceptance criteria and project conventions. It reports severity, file/line, concrete findings and verification gaps without editing anything. See [decision 0016](decisions/0016-shared-behavioral-roles.md), extending [0014](decisions/0014-one-brief-parent-commits.md).

**Roles and agent definitions.** `ROLES` lists five roles: implementer and reviewer per ticket (`/gps ship`), branch reviewer for the whole session (`/gps finish --review`, opt-in), plan checker for a drafted plan (`/gps plan`, High-risk or 4+ tickets) and scout explorer for one area (`/gps scout`, no session). On Claude each is a plugin agent, `grill-plan-ship:gps-<role>`. Its frontmatter only removes tools: Agent for every role, Edit, Write and NotebookEdit for the read-only ones. The role text stays in the brief, so both hosts read the same words. Bash stays for git, so a shell write is still forbidden only by the brief; Codex has no agent definitions and keeps behavioral limits. When the agent type is not found (plugin not loaded), the parent spawns `general-purpose` with the same prompt and says so. See [decision 0019](decisions/0019-role-agent-definitions.md).

**Review selection.** Independent review is required for delegated security, persisted-state, migration, public-API or delivery changes, and interacting changes across components. The parent can assess localized low-risk changes directly. Explicit inline execution stays inline; if spawning is unavailable, parent review records that limitation unless independent review was explicitly required. Model/effort preferences and project pins use the existing live host resolution for either role.

**Acceptance and recovery.** Before writing, the parent records a fixed base SHA and pre-existing change ownership in Review Notes. Only one implementation writer runs; all writers stop during review. The parent records findings and evidence-based dispositions after the reviewer returns. One recorded correction/recovery pass may return findings to the implementer, followed by verification and fresh review. Resume retains this count and the original base. Unresolved findings, gaps or exhausted recovery block through the existing script; a reviewer verdict never changes ticket state. Only the parent accepts and runs commit/state/delivery scripts. Permission denials still stop both child and parent without a bypass.

## Component audit

Each row answers: what problem it solved, whether that problem remains, and the verdict.

| Component | Problem it solved | Still exists? | Verdict |
|---|---|---|---|
| Session files, history, phase derivation | Work lost between sessions and hosts | Yes: native resume is per-host | KEEP |
| `write-prepare` / `write-apply` payload | Half-written or malformed phase files | Yes | KEEP |
| `ticket-start`, `ticket-complete`, `ticket-block`, `ticket-queue` | Resumable tickets with scoped commits | Yes | KEEP |
| `finish`, `release`, changelog fragments, `github.js` | Exact delivery, no fragment conflicts | Yes | KEEP |
| Allowed-tools list, one rule per script | Scripts run unprompted, nothing else | Yes | KEEP |
| One-commit-per-ticket | Review and resume granularity | Yes, but over-rigid | SIMPLIFY: follow-up fix commits are normal |
| Ticket granularity guidance | Oversized changes | Yes | SIMPLIFY: one reviewable change, one-ticket plans are fine |
| Grill and plan as mandatory phases | Under-specified work | Only for non-trivial work | SIMPLIFY: three sizes |
| Router and references | Progressive disclosure | Yes | SIMPLIFY: 21–34% fewer bytes per flow |
| `status.js --json`, `help.js --json` | Outside tools (gps-dashboard) reading state and queueing commands | Yes | KEEP as a versioned contract: [STATUS-JSON.md](STATUS-JSON.md), decision 0018 |
| `session-texts.js --json` | Outside tools showing a design or plan, also as a draft that waits for approval | Yes | KEEP as a versioned contract of its own: [SESSION-TEXTS.md](SESSION-TEXTS.md), decision 0029 |
| `spec.js`, `.work/specs/` | Living requirements (OpenSpec syntax), delta merged at finish, coverage refusal | Opt-in | KEEP: [decision 0023](decisions/0023-living-specs-in-work-dir.md) |
| `/gps auto` | Unattended runs | Yes, smaller | SIMPLIFY: no questions in the route |
| `idea` skill | Backlog separate from sessions | Yes | KEEP independent; SIMPLIFY its grill and question rule |
| Jev hints | Optional outside model judgment | Optional | KEEP (opt-in, decision 0005) |
| "Never retry" stop rules | Runaway retries | Bounded recovery covers it | REPLACE: bounded recovery |
| Hardcoded Codex model and effort table | Mapping tiers to IDs | The spawn tool lists them live | REPLACE: parent resolves; optional project pin |
| `gps-ticket-<effort>` agents | Agent calls could not set effort | No: `effort` is a call parameter | DELETE; role agents returned for tool limits only (decision 0019), effort stays a call parameter |
| `subagent` / `subagent+inline` modes | Trading context for review | Merged | DELETE: one `delegate` mode |
| Child commits, `ticket-check.js` | Verifying a child's commit claim | No: children no longer commit | DELETE |
| `dispatch-preflight.js`, `--parent-effort` | Static validation of the table above | No | DELETE |
| Ship-mode and hint questions | Choosing delegation | Agent can judge it | DELETE: flags override |
| Separate ticket approval | Reviewing tickets | Only for high-risk work | DELETE elsewhere: design approval covers it |
| External grill and plan skill chains, `unslop` | Better conversations | Built-in covers it; chains needed override rules | DELETE from the workflow; a user can still name a skill |
| Review, audit and superseded plan docs | History | Git holds them | DELETE |

## Considered and left out

- **Parallel tickets in worktrees.** Tickets are ordered to build on committed work, and they share session state. Claude's worktree isolation branches from the default branch, not the session branch, and the Codex subagent docs offer no equivalent. The cost exceeds the benefit today. Read-only helpers may run in parallel.
- **Lifecycle hooks.** Codex documents plugin hooks only for manually installed desktop plugins, so hooks could not be shared. Nothing in the workflow needs one.
- **`allow_implicit_invocation: false`.** It made explicit `$gps` unreliable under `codex exec`. See [COMPATIBILITY.md](COMPATIBILITY.md).

## Measured change

Static footprint: bytes an agent loads for a flow (SKILL.md body plus the references it reads), computed from `main` and this tree.

| Measure | Before | After | Change |
|---|---|---|---|
| gps router body (bytes) | 5794 | 4641 | -20% |
| Small change flow (bytes) | 13879 | 11029 | -21% |
| Planned change flow (bytes) | 23091 | 15773 | -32% |
| Auto run flow (bytes) | 20654 | 13734 | -34% |
| gps description, always loaded (bytes) | 250 | 365 | +46% |
| idea description, always loaded (bytes) | 324 | 284 | -12% |
| gps scripts (files) | 26 | 24 | -8% |
| gps script code (lines) | 7192 | 7046 | -2% |
| Dispatch code (lines) | 309 | 155 | -50% |
| Agent definitions (files) | 4 | 0 | -100% |

The gps description grew on purpose: it now states its negative trigger.

Live runs: Claude Code 2.1.318, Sonnet parent at low effort, one disposable repo each. **Each row is one sample,** so treat cost and turns as indicative. Bytes and behavior are the firmer evidence.

| Prompt | Version | Outcome | Questions | Turns | Cost |
|---|---|---|---|---|---|
| Add a one-line comment | Before | Stopped at "Ready for me to implement this?", no code | 1 | 5 | $0.12 |
| Add a one-line comment | After | Implemented, verified, committed, finished | 0 | 14 | $0.18 |
| Two tickets, `auto --delegate` | Before | Complete; no session record committed (CRLF bug) | 0 | 31 | $0.52 |
| Two tickets, `auto --delegate` | After | Complete, record committed | 0 | 20 | $0.39 |

The old delegated run included a hung command the agent had to stop, which inflates its numbers. Token totals per run were not compared, so this document claims no token savings beyond the byte counts.
