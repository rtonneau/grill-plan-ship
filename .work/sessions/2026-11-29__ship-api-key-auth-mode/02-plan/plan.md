# Implementation Plan

**Session:** ship-api-key-auth-mode
**Date:** 2026-11-29T13:03:57.453Z
**Estimated effort:** 1 day

## Strategy

Build the credential rules first as a pure library with no process spawning, then the one script that starts a headless child, then wire the opt-in into the ship workflow, then document it with live evidence. The feature is unreachable from `/gps ship` until ticket 3, so every earlier commit leaves default behavior unchanged.

## Tickets Overview

- **Ticket 1:** Auth mode resolution, preflight refusals, child environment and key redaction (library).
- **Ticket 2:** `headless-run.js` starts one implementer or reviewer as `claude -p`, checks the reported credential and reports the result.
- **Ticket 3:** `/gps ship --headless` and `--auth` wired through ticket-queue.js, auto-route.js, the references and the config.
- **Ticket 4:** Decision 0020, README, PRIVACY, COMPATIBILITY with live evidence, `.env.example`.

## Sequencing Rationale

Ticket 2 depends on ticket 1's rules; ticket 3 exposes ticket 2's script; ticket 4 documents what the live runs showed.

## Risks & Mitigation

- **Risk:** another credential silently decides billing. → **Mitigation:** refuse overriding variables before launch, and stop a child whose reported `apiKeySource` does not match.
- **Risk:** the key leaks into output, files or commits. → **Mitigation:** environment only, redact every saved or printed child output, tests that search all output and files for a sentinel key.
- **Risk:** commands the child runs can read the key. → **Mitigation:** CLAUDE_CODE_SUBPROCESS_ENV_SCRUB, tested live; document the result whatever it is.
- **Risk:** loading the role with `--agent` replaces the default system prompt or does not enforce tool limits. → **Mitigation:** test live in ticket 2; if it fails, pass the limits from the agent file with `--disallowedTools`.

## Assumptions

- Claude Code 2.1.332 behavior as probed: `apiKeySource` in the stream-json init message, headless auto mode.
- The session branch stacks on `feat/role-agent-definitions` (PR #64, open), which provides the role agents.
