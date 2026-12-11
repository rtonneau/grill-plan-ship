# Ticket 03: grill-delta

**Status:** ✅ Done

## Local Test Result

Ran `node tests/write-apply.test.js && node tests/write-prepare.test.js && node tests/spec.test.js && node tests/fuzz/write-payload.test.js && npm test`: each file passed, fuzz also at GPS_FUZZ_RUNS=3000, and `npm test` ended with 170 pass, 0 fail (exit 0). New cases: spec-mode write-apply (refusals, saved deltas and event files, No spec change, Small omission, spec mode off), write-prepare skeleton and text, spec.js amend, and a fuzz property for spec blocks.

## Review Notes

Parent: base 8cef2c9b4de5bdf71260fe855bcef6c2e5c5c7dc; working tree clean before implementation; delegated implementer.

Checked each Acceptance Criterion against the new tests: payload blocks and `**Spec:**` field (parsePayload `{ specs }`, validateSpecPayload), refusal lists with nothing written, deltas saved to `01-grill/spec/<capability>.md` and named in `grill_written` files, `spec.js amend` (replace or add, `spec_amended` event, refused with no grill, finished session, invalid delta), no change without `.work/specs/` (existing tests unmodified apart from the spec.test.js coverage case, see below), start.md at 33 lines. Deviations: `sessionDeltaPaths`/`sessionDeltaPath` live in `lib/spec-store.js` (the home of the delta storage path) rather than `lib/spec.js`, which stays free of file I/O; `spec_amended` added to the event list in `docs/STATUS-JSON.md` (status-json-doc.test.js requires it); one line on amend added to `references/spec.md`. The finished-session refusal of amend comes from `resolveSession`. The `**Spec:** No spec change` reason is not stored anywhere after the payload is deleted.
Parent review: changes persisted session state (grill deltas, spec_amended event), so an independent reviewer (opus, high) reviewed base 8cef2c9 on the frozen diff: REVIEWED, no actionable findings, no gaps. Two optional P3 notes not acted on: sessionDeltaPaths deriving its dir via dirname is a readability nit; amend lacking the isUnfilled check is covered because a gps:fill marker fails delta validation anyway. Parent ran the Verification Step: four targeted files pass, npm test 170/170. Helper lives in lib/spec-store.js (tickets 4-6 import from there). Accepted. Model: opus (requested heavy), effort high.

## Blockers / Challenges

spec.test.js's coverage case turned spec mode on before saving a Standard grill, which spec mode now refuses; it now saves the grill first, then turns spec mode on. Python edits on Windows briefly produced CRLF in write-payload.js; converted back to LF.

## Commits

- b868f8d feat: spec delta in the grill payload, saved by write-apply, changed by spec.js amend (ticket 03)

## Time Spent

13m (ticket-start.js to ticket-complete.js)
