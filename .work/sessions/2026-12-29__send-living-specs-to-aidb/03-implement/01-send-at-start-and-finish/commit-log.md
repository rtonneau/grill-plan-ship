# Ticket 01: send-at-start-and-finish

**Status:** ✅ Done

## Local Test Result

Ran the Verification Step's files and then the suite, all after the code was complete:

- `node tests/lib/aidb-specs.test.js`, `aidb.test.js`, `aidb-step.test.js`, `tests/start.test.js`, `tests/finish.test.js`, `tests/e2e.test.js`: each passed (e2e exit 0 after its grill got the delta block spec mode asks for).
- `npm test`: exit 0, `tests 173`, `pass 173`, `fail 0`. Output in `.scratch/tests/2026-12-29__send-living-specs-to-aidb/evidence/ticket-01-npm-test.log`.
- Live, installed aidb 0.4.0 with a throwaway `AIDB_PATH` in a throwaway repo: `start.js` printed one warning, `Specs not stored in AIDB: storing specs needs aidb 0.5.0 or newer. Run /gps config --enable-aidb to send them again.`, and the session started. Output in `evidence/ticket-01-live-aidb-040.log`.

## Review Notes

Parent, before implementation: base `d0b66f1885b15ca8574de3392d1e77d4d1df1943` on `feat/aidb-spec-copy` (cut from `feat/aidb-link`). Pre-existing changes are gps's own session files only. Mode: delegate, requested model sonnet (hint medium), effort high.

Implementer, against the Acceptance Criteria:

- AC1: `lib/aidb-specs.js` `buildSpecsInput`; the text is `renderSpec` of the one requirement cut after its heading, so `lib/spec.js` is unchanged. A spec without a Purpose sends `purpose: ""` (aidb requires a string). Tested in `tests/lib/aidb-specs.test.js`.
- AC2, AC3, AC5: `lib/aidb.js` `recordSpecs` (own stop flag, still requires only `./guard` and built-ins); the warning text is in `sendSpecs`, shared by the callers. Tested in `tests/lib/aidb.test.js`, `start.test.js`, `finish.test.js`.
- AC4, AC6: `start.js` and `finish.js`; retry after `spec_merged`, no delta, link off and no `.work/specs/` are tested.
- AC7: `lib/aidb-step.js` adds `spec` to `spec_merged`.
- AC8: `tests/e2e.test.js` linked flow now runs in spec mode.
- Docs (CONFIGURATION, SECURITY, COMMANDS) are left to ticket 03. The warning names `/gps config --enable-aidb`, which sends the specs only once ticket 02 is done.

Parent, acceptance: the six targeted files and `npm test` run again by the parent pass (173 of 173). No independent reviewer, by the queue's `risk` rule: no security boundary, stored state or public interface of gps changes (the send goes through the link that decision 0026 already opened, and only with the link on), the automated verification was seen passing, and the parent read the whole source diff (`lib/aidb-specs.js`, and about 40 lines in `lib/aidb.js`, `lib/aidb-step.js`, `start.js`, `finish.js`): specs have a stop flag of their own, `lib/aidb.js` still requires only built-ins and `./guard`, finish sends after the merge and before the record commit, also on a retry, and a spec without a purpose is sent with an empty one because aidb wants a text. Recorded: the warning names `/gps config --enable-aidb`, which sends specs from ticket 2 on. Requested model sonnet with effort high; the actual model is not reported by the host.

## Blockers / Challenges

None.

## Commits

- f76f36f feat: send the living specs to AIDB at session start and at finish (ticket 01)

## Time Spent

17m (ticket-start.js to ticket-complete.js)
