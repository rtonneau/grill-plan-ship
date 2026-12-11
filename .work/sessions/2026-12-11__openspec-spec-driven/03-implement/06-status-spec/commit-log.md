# Ticket 06: status-spec

**Status:** ✅ Done

## Local Test Result

`node tests/status.test.js && node tests/lib/status.test.js && node tests/status-json-doc.test.js && npm test`: all pass (npm test: 170 pass, 0 fail).

## Review Notes

Parent: base d4c0291c54219caca5b5b65abac10c157555a8b9; working tree clean before implementation; delegated implementer. Spec helpers live in lib/spec-store.js and lib/spec.js (deltaCounts, describeCounts).

Implementer: `status.js` library gains `summarizeSpec` (null outside spec mode or without a delta; counts via deltaCounts from the ticket 3 helpers readSessionDeltas). Session summaries carry `spec`; the current block prints `spec: <capability> +A ~M -R →N` comma-separated. `schemaVersion` stays 2. Documented in docs/STATUS-JSON.md. Tests added in tests/status.test.js and tests/lib/status.test.js (null case, spec-mode-without-delta, delta case, text line).
Parent review: additive change to the versioned status --json contract (public API), so an independent reviewer (haiku, medium) reviewed base d4c0291: REVIEWED, no findings; its only gap (tests not re-run) closed by the parent: status, lib/status and status-json-doc tests exit 0, npm test 170/170. Parent read the diff: spec field null outside spec mode or without a delta, totals summed, schemaVersion untouched, text line only with a delta. Accepted. Model: haiku (requested fast), effort medium.

## Blockers / Challenges

None

## Commits

- 9d14e2a feat: status shows the session's spec delta, additive spec field in status --json (ticket 06)

## Time Spent

9m (ticket-start.js to ticket-complete.js)
