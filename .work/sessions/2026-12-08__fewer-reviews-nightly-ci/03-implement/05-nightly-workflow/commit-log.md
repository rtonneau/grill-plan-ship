# Ticket 05: nightly-workflow

**Status:** ✅ Done

## Local Test Result

`node tests/nightly-workflow.test.js && npm test && GPS_FUZZ_SEED=987654 GPS_FUZZ_RUNS=500 npm test`: workflow test ok; npm test 164 pass, 0 fail; seeded run 164 pass, 0 fail, 15 fuzz diagnostics name seed 987654.

## Review Notes

Parent: base da9e5f8a869cba7d3728e737238ed1ec47043657; pre-existing changes: only this session's .work/ files (gps-owned). Recovery count 0. Parent note: passing a directory to node --test does not run the files on this Node; use npm test or explicit file globs (tests/fuzz/*.test.js) in the workflow.

Checked each criterion: nightly.yml (schedule, workflow_dispatch, Node 22, syntax check incl. tests/fuzz, size check, npm test with random/validated seed and runs, seed in log and job summary, if: always() issue step with issues: write and GITHUB_TOKEN, comment or open or close nightly-failure issue); inputs only via env: and digit-validated; test.yml loop includes tests/fuzz/*.js; README and AGENTS.md updated. Not run live: the workflow itself (manual workflow_dispatch after merge).

Parent review: no independent reviewer (one localized CI workflow + text test + docs; the parent inspected the full diff): inputs pass through env: and are digit-validated before use; GITHUB_TOKEN with contents: read / issues: write only; issue step comments on the open nightly-failure issue or creates it (label created if missing), and comments+closes on success. Parent re-ran tests/nightly-workflow.test.js: ok. Live check left for a manual workflow_dispatch after merge. Accepted: all Acceptance Criteria met.

## Blockers / Challenges

None

## Commits

- 22c4e0e ci: nightly run with a fresh fuzz seed and a self-closing failure issue (ticket 05)

## Time Spent

9m (ticket-start.js to ticket-complete.js)
