# Session: ship-api-key-auth-mode

**Date:** 2026-11-29T12:29:21.384Z
**Status:** Grill phase complete

## Problem Statement

`/gps ship` can only run a ticket inline or through the host's native spawn tool, so ticket work is always authenticated and billed like the parent session. Add an opt-in mode that runs each ticket as a headless `claude -p` process, optionally authenticated with an Anthropic API key (billed to Console API credits). Default behavior stays as it is today.

## Context & Constraints

- **Current behavior:** gps has no `claude -p` path. `references/ship.md` chooses inline or delegate; delegate spawns a native child from `dispatch-prompt.js`. gps cannot change a native child's environment.
- **Pain point:** no way to bill ticket work to API credits, and no protection against an ambient credential switching the billing of a headless run.
- **Dependencies:** role briefs, role agent definitions (decision 0019), parent acceptance and bounded recovery (0016), ticket-start/ticket-complete/ticket-block, `/gps auto` routing. Session files do not change shape.
- **Tech stack:** Node.js built-ins only, scripts under the lib/cli.js contract, Claude Code CLI 2.1.332.

## Success Metrics

- Plain `/gps ship` (no flag, no GPS_AUTH) behaves and prints as today; it neither reads nor requires ANTHROPIC_API_KEY.
- `--headless` runs the implementer, and the ticket reviewer when one is needed, as `claude -p` children; each run prints its auth mode before launch.
- `api-key` without ANTHROPIC_API_KEY fails fast with a clear message, before any child starts.
- A `subscription` child never receives ANTHROPIC_API_KEY.
- A child that reports a credential source different from the auth mode is stopped and never counts as success.
- The key never appears in gps output, saved files, arguments or commits.
- `npm test`, the skill size check and `claude plugin validate .` pass.

## Architecture & Approach

**Opt-in.** `/gps ship --headless [--auth subscription|api-key]`. `subscription` is the default auth mode of a headless run. `--auth api-key` or `GPS_AUTH=api-key` also turns headless on. The flag wins over the variable; any other value is an error. `/gps auto` forwards the flags to ship. Auth is never stored in the gps config. A typed `--inline` or `--delegate` wins over GPS_AUTH=api-key with a warning; `--auth` combined with either is an error. Claude Code only: `$gps` refuses on Codex. Only the ticket implementer and ticket reviewer run headless; plan checker, branch reviewer and scout are unchanged.

**A run.** A new script owns the credential, so the parent agent never handles it. It builds the same role brief as dispatch-prompt.js, loads the plugin so the role agent and its tool limits apply, passes the ticket's model and effort, runs `--permission-mode auto`, passes `--max-budget-usd` only when set by flag or gps config (no default), and does not use `--bare` (it would skip CLAUDE.md and plugins). It prints the auth mode before launch, then reports the auth mode, reported cost, permission denials and the child's final line. The parent still checks the diff, accepts, and commits.

**Auth safety.** `subscription`: ANTHROPIC_API_KEY is removed from the child environment; the child must report `apiKeySource: "none"` (so a saved Console login or apiKeyHelper is refused too). `api-key`: ANTHROPIC_API_KEY is required, with a clear error when missing; it goes only into the child environment; the child must report `ANTHROPIC_API_KEY`. In both modes gps refuses to start when ANTHROPIC_AUTH_TOKEN or a Bedrock, Vertex or Foundry switch is set. On a mismatching reported source gps stops the child; one request may already be in flight. gps never logs the key, never puts it in arguments or files, redacts it from any child output it saves or prints, and never loads `.env`. `.env.example` documents the variables; `.env` is already in .gitignore. gps tries CLAUDE_CODE_SUBPROCESS_ENV_SCRUB to keep the key from commands the child runs; this needs a live test, and if it fails the docs say those commands can read the key. A key exported in the shell that starts the parent session is visible to the parent; the docs warn about this.

**Failures.** Invalid key, exceeded spend cap, permission denial, timeout, missing init or missing final line never count as success. Existing recovery rules apply: a denial blocks the ticket, other failures get the one recovery pass. A retry never switches auth mode.

**Rollback.** The feature only acts when opted in and session files do not change; reverting the commits removes it.

## Assumptions & Trade-offs

- The user's request numbered its items from 2; the user chose the `--headless` + `--auth` trigger and supplied no item 1.
- API billing covers only the headless children; the parent session authenticates as today.
- Auto mode (chosen by the user) is less predictable than an allowlist and its availability depends on model and account.
- Not doing: Codex headless runs, headless plan checker, branch reviewer or scout, parallel tickets, loading `.env`.

## Open Questions

- Whether CLAUDE_CODE_SUBPROCESS_ENV_SCRUB hides the key from the child's shell commands: settle live during implementation.
- A successful run billed to API credits needs the user's real key; mark it NOT TESTED unless the user runs it.

## Notes

- Live probe, 2026-11-29, Claude Code 2.1.332, Windows: the stream-json init message reports `apiKeySource` `"none"` with the normal login and `"ANTHROPIC_API_KEY"` with a (fake) environment key, which failed with "Invalid API key" at $0 cost. `--permission-mode auto` was reported active headlessly with haiku and sonnet.
- Docs (code.claude.com/docs/en/authentication): precedence is cloud provider switches, ANTHROPIC_AUTH_TOKEN, ANTHROPIC_API_KEY, apiKeyHelper, CLAUDE_CODE_OAUTH_TOKEN, profiles, subscription login; `-p` always uses ANTHROPIC_API_KEY when present. Settings-file `env` blocks can set variables inside the child.
- The reported cost is a client-side estimate and also appears on subscription runs.
- Decision record 0020 records the headless mode and its auth checks.
