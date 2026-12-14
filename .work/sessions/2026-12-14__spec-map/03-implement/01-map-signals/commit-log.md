# Ticket 01: map-signals

**Status:** ✅ Done

## Local Test Result

`node tests/spec.test.js && node tests/lib/spec-store.test.js && node tests/lib/git.test.js`: all three print 'all assertions passed', exit 0. Full `npm test`: 170 pass, 0 fail.

## Review Notes

Checked each criterion: map output and --json (capabilities with purpose and requirement count, directory signals, seed slugs, open Ideas); read-only (git status unchanged in test); spec mode off and bare project give empty lists; non-object seeds file untouched; extra argument and --session exit 2; usage string and header list map. The seeds/Ideas reader (spec-store.js) imports nothing from seeds-store, scout-ingest or scout-merge; churn git call is commitFilesSince in lib/git.js. Gap: --from with map stays a usage error (ticket 2).

## Blockers / Challenges

None (first churn parse split on blank lines, which git omits with an empty format; switched to a NUL commit marker and added a test).

## Commits

- 67ecec8 feat: spec.js map prints the signals for a spec map (ticket 01)

## Time Spent

13m (ticket-start.js to ticket-complete.js)
