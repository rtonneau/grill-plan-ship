# Ticket 03: ship-headless-opt-in

**Acceptance Criteria:**
- [ ] `ticket-queue.js [--headless] [--auth <mode>] [--inline|--delegate]` applies ticket 1's opt-in rules before any ticket starts: when headless it prints one line with the auth mode, refuses Codex (`--host codex`), and fails fast on a missing key or an overriding variable.
- [ ] With no flag and GPS_AUTH unset, its text and JSON output are unchanged, and ANTHROPIC_API_KEY has no effect on it.
- [ ] auto-route.js accepts `--headless` and `--auth <mode>`, carries them to the ship step, refuses them with --inline or --delegate, and warns when the route has no ship step.
- [ ] ship.md says: pass typed flags to ticket-queue.js; when it reports headless, start the ticket with `--mode delegate` and run headless-run.js for implementer and reviewer in the background, with the same acceptance, review and recovery rules; a permission denial blocks the ticket; never fall back to another auth mode or to a native spawn.
- [ ] auto.md and SKILL.md's command table name the flags; reference length limits hold.

**Files to Touch:**
- `skills/gps/scripts/ticket-queue.js`
- `skills/gps/scripts/auto-route.js`
- `skills/gps/scripts/lib/auto-route.js`
- `skills/gps/references/ship.md`
- `skills/gps/references/auto.md`
- `skills/gps/SKILL.md`
- `tests/ticket-queue.test.js`
- `tests/auto-route.test.js`
- `tests/skill.test.js`

**Verification Step:**

Run:
```bash
npm test && node tests/check-skill-size.js --max 200 && claude plugin validate .
```

Expected:
All tests pass; size check and manifest validation pass.

**Notes:**

The default path must not change: no new output and no new refusal without opt-in. Tests must clear GPS_AUTH from the inherited environment.
