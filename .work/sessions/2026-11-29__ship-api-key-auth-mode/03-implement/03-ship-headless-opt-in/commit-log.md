# Ticket 03: ship-headless-opt-in

**Status:** ✅ Done

## Local Test Result

npm test: 148/148 pass. check-skill-size: gps 79 lines. claude plugin validate: passed. references/ship.md 38 lines.

## Review Notes

Base: 3413c67a31965a05a8c6eda7656acce43935f888. Parent review (inline) of the diff. Default path: tests compare ticket-queue.js text and stderr byte for byte with an ambient key, GPS_AUTH=subscription, --host, --inline and --delegate, and JSON has no headless field. tests/help.test.js also updated (it pins the usage strings), outside the Files to Touch list. ship.md passing --host is new on every run and does not change output on Claude. Not exercised: a full agent-driven headless /gps ship loop (the scripts were run live in ticket 02; the references are instructions).

## Blockers / Challenges

None.

## Commits

- 6925081 feat: opt-in headless ship with --headless, --auth and GPS_AUTH (ticket 03)

## Time Spent

16m (ticket-start.js to ticket-complete.js)
