# Ticket 02: map-save

**Status:** ✅ Done

## Local Test Result

`node tests/spec.test.js && node tests/lib/spec-store.test.js && node tests/status-json-doc.test.js`: all three print "all assertions passed", exit 0. Also ran tests/lib/git.test.js and tests/skill.test.js: pass.

## Review Notes

Each criterion covered in tests/spec.test.js (validation lists all problems and writes nothing, ordering, next commands, spec mode on/off, replace on re-run, list stamp, MAP.md not a capability, Next names spec map). WORK-DIR.md names MAP.md. Added git.js `commitsSince` (counts commits since the map's commit, excluding MAP.md's own commit so a fresh map shows 0). Ordering choice: strength first, then specced after the others of equal strength, then slug.

## Blockers / Challenges

None

## Commits

- 30f8fbf feat: spec.js map --from saves a dated spec map (ticket 02)

## Time Spent

5m (ticket-start.js to ticket-complete.js)
