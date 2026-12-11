# Ticket 04: plan-ship-briefs

**Status:** ✅ Done

## Local Test Result

Ran `node tests/ticket-start.test.js && node tests/finish.test.js && node tests/skill.test.js && npm test` (after running dispatch-prompt, lib/role-brief and role-flow tests individually): all passed; `npm test` reported 170 pass, 0 fail. plan.md stays 14 lines, ship.md 38 lines.

## Review Notes

Parent: base aaad261afc026751f27a35bd3a3149e6566ce277; working tree clean before implementation; delegated implementer. Session delta helpers (sessionDeltaPath/sessionDeltaPaths) live in lib/spec-store.js (ticket 03).

Implementer: `Ticket:` label in role-context.md and ticket-start.js, `[ticket]` link in finish INDEX (tests assert both). role-brief.js `specLines` (delta files plus existing living specs of touched capabilities, only in spec mode with a delta) feeds `specFiles` (ticket roles, appended to the Commit log line) and `sessionFiles` (session roles); `SPEC_RULES` fills a `{{ specRule }}` slot per role brief (empty without a delta, so non-spec briefs are unchanged apart from "Read the ticket and code it names"). `subject()` gained a trailing `projectRoot` argument, passed by dispatch-prompt.js and headless-run.js. references/plan.md and ship.md each got one sentence. Tests: dispatch-prompt (all roles, with and without delta, codex parity), lib/role-brief, role-flow (read-only with delta), ticket-start, finish. role-session-context.md needed no change (sessionFiles carries the lines).
Parent acceptance: Ticket review is risk; this ticket changes brief text and labels (no security, migration, persisted state or public API) and its Verification Step was seen passing, so no independent reviewer. Parent read the full diff against each criterion: Ticket: label in role-context and ticket-start, [ticket] INDEX link, spec file lines and per-role specRule added only through role-brief.js vars (empty outside spec mode or without a delta), plan.md and ship.md one line each. Parent ran the six targeted tests (exit 0) and npm test 170/170. Extra edits to dispatch-prompt.js/headless-run.js pass projectRoot to subject(); needed by the criteria. Accepted. Model: sonnet (requested medium), effort high.

## Blockers / Challenges

None

## Commits

- b39a552 feat: role briefs carry the spec delta and living specs, ticket path labelled Ticket (ticket 04)

## Time Spent

19m (ticket-start.js to ticket-complete.js)
