# Ticket 02: headless-run-script

**Status:** ✅ Done

## Local Test Result

`npm test && node tests/check-skill-size.js --max 200`: 148/148 pass; size check passes (gps 79 lines).

Live, Claude Code 2.1.332, Windows, disposable repository %TEMP%/gps-headless-live-e7pOCq, normal login:
- implementer (haiku, effort low, cap $1): success, apiKeySource none, auto mode, no denials, final READY, $0.0083 estimate; created hello.txt and filled the log.
- reviewer (haiku): success, apiKeySource none, final REVIEWED with real findings, $0.0076 estimate; Edit/Write/Agent absent (init tool check passed).
- fake key, --auth api-key: exit 1 "Invalid API key", $0, key in no file of the repo.
- plain --agent probe: gps-reviewer had no Edit/Write/Agent, gps-implementer no Agent.

Key visibility (local stand-in API server, fake key, real ANTHROPIC_API_KEY variable, no proxy variable): without CLAUDE_CODE_SUBPROCESS_ENV_SCRUB the child's Bash saw the key PRESENT; with =1 it saw ABSENT. The stand-in also showed apiKeySource ANTHROPIC_API_KEY, the x-api-key header carrying the key, and a successful result.

## Review Notes

Base: 2f6800fc24f11f79a64310a9416762c5b14cfa95. Parent review (inline).
- Scrub finding: =1 forces permission mode default ("Permission mode forced to default" on stderr); the first fake-key run through headless-run.js was refused by the mode check. The user chose auto mode with the key visible, which replaces the plan's SCRUB=1 criterion (tickets 01 and 02). Fixed in a separate follow-up commit to ticket 01.
- --agent: kept. The headless system prompt is the same SDK one with or without --agent, so it matches a native role child. The init tool list is checked, so an agent that fails to load fails the run.
- A user environment that already sets the scrub variable fails the mode check, and claude's stderr in the hint says why.
- Not covered: a successful run billed by a real API key; killing the parent script by force may leave the child running (SIGINT and SIGTERM are handled).

## Blockers / Challenges

The scrub setting and auto mode are mutually exclusive; resolved by the user.

## Commits

- 3fb9d56 feat: headless-run.js runs a ticket role as claude -p (ticket 02)

## Time Spent

49m (ticket-start.js to ticket-complete.js)
