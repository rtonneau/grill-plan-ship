# Ticket 01: spec-lib

**Status:** ✅ Done

## Local Test Result

`node tests/lib/spec.test.js` printed "spec tests passed"; `node tests/fuzz/spec.test.js` passed (2 tests, default seed 20260101, also seeds 1, 7, 12345, 99 at 1000 runs); `npm test` passed (168 tests, 0 failures).

## Review Notes

Parent: base 8326669a2c0ecc9a0444c6c133d64e0b1f003e1a; working tree clean before implementation; delegated implementer (opus, high).

Each Acceptance Criterion has a case in tests/lib/spec.test.js (parse incl. fenced code and CRLF/BOM, every validation rule, rename-first ordering, merge order, new capability, null only when empty). Design choices: parsers never throw and record unplaceable content in `problems`, which the validators report; validators return arrays of error strings; `mergeDelta` expects a validated delta and skips unknown names; an optional `# Title` in a delta names a new capability; a name removed earlier in a delta may be ADDED again; a living spec with no requirements and a delta that changes nothing are reported as errors.
Parent acceptance: Ticket review is risk; lib/spec.js is an internal pure module (no security, migration, public API, persisted state), and its Verification Step was seen passing by the parent (spec unit + fuzz tests, npm test 168/168), so no independent reviewer was spawned. Read the diff against each Acceptance Criterion: six exports, CRLF/fence handling, all validation rules, RENAMED-then-REMOVED/MODIFIED order, merge order and null-on-empty all present and tested. Accepted. Model: opus (requested heavy), effort high.

## Blockers / Challenges

None

## Commits

- cc73297 feat: lib/spec.js parses, validates and merges OpenSpec-syntax specs and deltas (ticket 01)

## Time Spent

11m (ticket-start.js to ticket-complete.js)
