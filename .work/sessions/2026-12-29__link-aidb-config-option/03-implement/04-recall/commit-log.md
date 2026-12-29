# Ticket 04: recall

**Status:** ✅ Done

## Local Test Result

`node tests/start.test.js && node tests/skill.test.js && node tests/check-skill-size.js --max 200 && claude plugin validate . && npm test`: exit 0. Both named tests pass, the marketplace manifest validation passed, and `npm test` reports 172 tests, 172 pass, 0 fail. Output: `.scratch/tests/2026-12-29__link-aidb-config-option/evidence/04-verification.log`.

A first run failed in the new link-off test: its `/aidb/i` check matched the temp directory name in the printed path. The assertion now looks for `AIDB:` or `aidb recall`; the rerun passed.

## Review Notes

- **Base (parent):** 61eed58d87dff8d235e969762310ce53fd242478 on `feat/aidb-link`. Pre-existing changes: only gps session state under `.work/sessions/2026-12-29__link-aidb-config-option/` (owned by gps). Mode: delegate, implementer `sonnet`, effort low.

- With the link on, `start.js` prints one `AIDB:` line before `Next:` on a new session and on a resumed one in the grill phase; not on a resumed one past it, and nothing changes with the link off (tested).
- `references/start.md` has one Grill bullet (34 lines); `SKILL.md` allows `Bash(aidb recall *)` after the script entries, and `tests/skill.test.js` allows only that non-script entry.
- `start.js --json` data has `aidb` (boolean) for new and resumed sessions. `status.js --json` and `help.js --json` are unchanged.
- The docs sentence is in `docs/WORKFLOW.md`.
- Behavior note: resuming a session now reads `.work/gps-config.json`, so a corrupt file fails the resume as it already fails a new start.
- Not checked: the `allowed-tools` entry and the line in a live Claude Code or Codex run (ticket 05).

- **Acceptance (parent):** no independent review (policy `risk`: no security, migration or public API change, and the Verification Step was seen passing; the new `allowed-tools` entry pre-approves one read-only command). Parent read the whole diff against the criteria, re-ran `start.test.js`, `skill.test.js`, the size check and `claude plugin validate .`, and corrected the sentence in `docs/SECURITY.md` that said nothing but the scripts is pre-approved. Accepted.

## Blockers / Challenges

None

## Commits

- 0173539 feat: /gps start tells the agent to run aidb recall in the grill when the AIDB link is on (ticket 04)

## Time Spent

5m (ticket-start.js to ticket-complete.js)
