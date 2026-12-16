# How `/gps ship` works

[← README](../README.md)

`/gps ship` runs one ticket at a time and chooses how, per ticket, saying which:

- **inline:** the coding agent implements the ticket in this session.
- **delegate:** a fresh implementer executes the ticket, verifies it and fills its commit log. The parent coordinates review, accepts the result and commits. It is chosen when a ticket's hints differ from the session or the ticket would crowd this context.

`--inline` or `--delegate` overrides the choice for the run.

![How a ticket runs (inline, delegated, or headless on request) and the five child roles: scout explorer, plan checker, implementer, ticket reviewer and branch reviewer, with the review setting that decides when each check runs and its tool limits.](gps-roles.png)

**Shared roles.** Both hosts receive the same implementer and reviewer instructions from Markdown templates. By default (`review.ticket: risk`), independent review runs for delegated tickets that change security, migrations or a public API, or whose automated check was not seen passing; `strict` adds persisted state, delivery and interacting changes across components. Other delegated work gets parent review. See [decision 0021](decisions/0021-review-policy.md). A fresh reviewer inspects the actual stable diff and reports findings with severity, file/line and verification gaps; it never edits or completes the ticket. Only the parent accepts, commits and changes session state. With unavailable spawning, the parent reviews inline and records the limitation, unless delegation or independent review was explicitly required. See [decision 0016](decisions/0016-shared-behavioral-roles.md).

**Other roles.** Three more read-only children use the same mechanism. The plan checker critiques drafted tickets against the grill for High-risk work or plans of 4+ tickets. The branch reviewer runs only with `/gps finish --review` and reviews the whole branch before the PR. Scout explorers each take one area when `/gps scout` faces a codebase too large for one context; spec-mapper explorers do the same for `/gps spec map`.

**Agent definitions.** On Claude Code every role runs as a plugin agent (`agents/gps-<role>.md`, invoked as `grill-plan-ship:gps-<role>`). The agent file adds only tool limits: no Agent tool for any role, and no Edit, Write or NotebookEdit for the read-only roles. Bash stays available for git, so a write through the shell is forbidden only by the brief. Codex runs the same briefs without definitions. If the plugin isn't loaded, gps falls back to `general-purpose` with the same brief and tells you so. See [decision 0019](decisions/0019-role-agent-definitions.md).

**Hints.** A ticket may carry a portable `**Model:**` tier (`fast`, `medium`, `heavy`, `inherit`) and an `**Effort:**` level (`low`, `medium`, `high`, `xhigh`, `inherit`); no line means the session's own. Inline work ignores them, since a running session can't change its own model or effort. Hints stop at `xhigh` on purpose ([decision 0001](decisions/0001-effort-hints-stop-at-xhigh.md)).

- **Claude Code:** tiers map to `haiku`, `sonnet` and `opus`; model and effort go on the Agent call.
- **Codex:** the parent picks the model matching the tier from the list its spawn tool offers, so GPS carries no model IDs that can go stale. To pin one, set it by hand:

```json
{ "delegation": { "codex": { "models": { "heavy": "<available-model-id>" } } } }
```

A ticket hint that can't be honored may be dropped with disclosure. An explicit user requirement must be supported by the current host or reported as blocked; it is never silently lowered. Reasoning: [decision 0014](decisions/0014-one-brief-parent-commits.md).

## Headless ship (opt-in)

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
- **Key handling.** gps never puts the key in arguments, never reads it from a file, and redacts it from what it prints and saves. It cannot redact files the child writes itself. gps does not load `.env`; [.env.example](../.env.example) documents the variables.
- **Permissions.** The child cannot ask you anything, so it runs in auto mode, where Claude's classifier allows or denies each action. A denial blocks the ticket. Auto mode depends on the model and account; when the child reports another mode, the run fails.
- **Spend cap.** None by default. Set `ship.maxBudgetUsd` in `.work/gps-config.json`, or ask for a cap on the run (`--max-budget-usd`). The reported cost is the CLI's estimate, shown on subscription runs too.
- **Failures** (invalid key, cap reached, timeout after 60 minutes, no final report line) never count as success, never change auth mode and never fall back to a native spawn; the usual recovery rules apply. The redacted output of each run is kept under `.scratch/tests/<session-id>/headless/`.

Reasoning: [decision 0020](decisions/0020-headless-ship-auth.md).

## Order, recovery and finish

**Sequential by design.** Only one implementation writer is live at a time: tickets build on each other and share the working tree and session state. All writers stop during independent review; the parent records the fixed review base and pre-existing changes in the log.

**Recovery.** The parent records findings and permits one correction/recovery pass, inline or through a fresh implementer, followed by verification and fresh review when required. Unresolved findings, verification gaps or decisions needing you block through `ticket-block.js`, with the work preserved. Rerunning `/gps ship` resumes the same log, base and attempt count on either host; an exhausted loop needs new evidence or a resolved blocker. Permission denials stop both roles and parent without retrying through another tool. Each ticket's `commit-log.md` holds test results, findings and parent dispositions; scripts fill its commit and time spent.

**Ship chains finish.** When a full `/gps ship` reaches "All tickets are done" (also when they were all done already), it runs `/gps finish` for you as a *chained finish*: it asks nothing, keeps any issue open and offers no session switch. `/gps auto` runs its finish the same way, and `/gps auto ship` adds finish after ship. `/gps ship N` and a stopped run (a blocked ticket or an unfixable `❌`) never chain; a typed `/gps finish` still asks its questions. Set `ship.autoFinish` to `false` to stop after the last ticket instead. Reasoning: [decisions/0011-ship-chains-finish.md](decisions/0011-ship-chains-finish.md).
