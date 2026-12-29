# Ticket 02: send-at-baseline-and-enable

**Status:** ✅ Done

## Local Test Result

`node tests/spec.test.js && node tests/config.test.js && node tests/lib/git.test.js && npm test`: exit 0, `npm test` 173 tests, 173 pass, 0 fail (log: `.scratch/tests/2026-12-29__send-living-specs-to-aidb/npm-test.log`).

A first `npm test` run had one failure, `tests/e2e.test.js` ("every event file is in a chore(gps) commit", 11 !== 10): the `--enable-aidb` send now writes an event file before the test clears the stub log. The expected count was corrected and the whole run repeated.

## Review Notes

Parent, before implementation: base `ccb133f9a16a96b46c291c339a60d906ec5a6f94` on `feat/aidb-spec-copy`. Pre-existing changes are gps's own session files only. Mode: delegate, requested model sonnet (hint medium), effort medium.

Implementer, against the Acceptance Criteria:
- baseline, link on: sends without a session after writing, commits spec and event files, clean tree; link off: no aidb process (`tests/spec.test.js`).
- `--enable-aidb`: sends in spec mode, also with the link already on; says "Living specs sent to AIDB" or warns on stderr; nothing without spec mode (`tests/config.test.js`).
- bare `config.js` sends nothing; a failed send still commits the baseline and turns the link on (both tests).
- `--json`: `aidb.specsSent`, present only with `--enable-aidb`; `docs/STATUS-JSON.md` unchanged.

Outside Files to Touch: `lib/aidb-specs.js` (`sendSpecs` now returns false on failure), `tests/e2e.test.js` (expected count). The commit takes every uncommitted event file, also one left by an earlier enable.

Parent, acceptance: the Verification Step run again by the parent passes (spec, config and git test files, then `npm test` 173 of 173). The parent read the whole diff against the five criteria: each holds and each has a test. No independent reviewer: the ticket changes no security rule, migration or public API (`config.js --json` is outside `docs/STATUS-JSON.md`, and `aidb.specsSent` is a new field), and the verification was seen passing. The two files outside Files to Touch are accepted: `sendSpecs` returns whether it worked because criterion 2 and 5 need it, and the e2e count follows from the enable send. No findings.

## Blockers / Challenges

None

## Commits

- 1915df7 feat: send the living specs to AIDB at spec baseline and at --enable-aidb (ticket 02)

## Time Spent

16m (ticket-start.js to ticket-complete.js)
