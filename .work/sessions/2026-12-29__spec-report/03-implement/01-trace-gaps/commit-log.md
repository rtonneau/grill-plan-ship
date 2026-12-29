# Ticket 01: trace-gaps

**Status:** ✅ Done

## Local Test Result

`node tests/lib/spec-store.test.js && node tests/spec.test.js`

```
spec-store.test.js: all assertions passed
spec.test.js: all assertions passed
```

`npm test`: 170 tests, 170 passed, 0 failed. Output in `.scratch/tests/2026-12-29__spec-report/evidence/` (01-verify.txt, 01-npm-test.txt).

## Review Notes

Parent: base 0eb65b9857aa2a5343c1446e98ed2068cae0c6ed, clean tree before implementation; mode delegate.

All four criteria covered by the code and tests: parser (CRLF, junk lines, no file), list `--json` gap and per-capability traced / trace gap / untraced counts, both validate warnings with exit 0. A traced scenario keeps no `gap` field even when it has an entry.

grognon's TRACE-GAPS.md (commit 2ca9452, same content on GitHub) holds only its header and an empty `## Gaps`: it parses unchanged to 0 entries, its template line being ignored. The ticket's example entry line is covered by the parser test.

Not touched, outside the ticket: `references/spec.md` and `docs/` do not describe TRACE-GAPS.md.

Parent acceptance: diff inspected against all four criteria, verification re-run (both files pass). Ticket review policy `risk`: no security, migration or public API change and the verification was seen passing, so no independent reviewer. Accepted.

## Blockers / Challenges

None

## Commits

- 9aee7d3 feat: Trace gaps in .work/specs/TRACE-GAPS.md, counted by /gps spec and checked by validate (ticket 01)

## Time Spent

5m (ticket-start.js to ticket-complete.js)
