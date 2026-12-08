# Ticket 02: policy-lines-and-size

**Status:** ✅ Done

## Local Test Result

`npm test`: 148 tests, 148 pass, 0 fail (output kept in `.scratch/tests/2026-12-08__fewer-reviews-nightly-ci/evidence/npm-test-ticket02.txt`). `node tests/check-skill-size.js --max 200`: SKILL.md 79 lines. Before the helper and test fixes the suite showed only the 3 expected failures (write-apply, write-prepare, github-flow: Size now required).

## Review Notes

Parent: base efd60d6baff998fcf10d6aaa79da0f009ea1541b; pre-existing changes: only this session's .work/ files (gps-owned). Recovery count 0.

Checked each Acceptance Criterion. `ticket-queue.js` prints `Ticket review: <v>` after the ship-mode line and `Branch review: <v>` (typed included) before the all-done line; `data.review` is `{ ticket }` while tickets are pending and `{ ticket, branch }` once all are done. `plan.js` prints `Plan check: <v>` before `Next:`; `data.review.plan`. `auto-route.js` keeps `Branch review: requested; ...` for `--review`, else prints `Branch review: <policy>` when the route has finish; `data.branchReview` (`requested` or the policy value). `auto-route` data keeps its boolean `review` field (an existing test requires it undefined without `--review`), so the string is a new `branchReview` key, not `review.branch`. `01-grill-resume.md` has a `**Size:**` field with a fill marker (Small, Standard or High-risk); write-prepare now returns `fields: ['Size']` and write-apply refuses a payload without it (tests added). The template is rendered into resume.md at `start.js` (session-init.js), so existing resumes are untouched; the regression test in `tests/plan.test.js` strips the Size line from a started session's resume.md, then writes the grill (no Size asked), plans, ships a ticket and finishes. Updated grill payload builders: helpers.js `writeGrill`, write-apply, github-flow, lib/write-payload. lib/github.test.js builds no grill payload, so it is unchanged. status/help JSON do not expose template fields, so no schema change. Criterion 4 relies on `config.js` showing `review.branch` (ticket 1) and ticket 3's finish.md; nothing to implement here.

Parent review round 1: independent reviewer (sonnet, high), base efd60d6baff998fcf10d6aaa79da0f009ea1541b, stable uncommitted diff (template + 3 scripts, interacting). Result: no findings; gap = rerun npm test on final tree. Parent reran npm test: 148/148 pass. Accepted: all Acceptance Criteria met; data.branchReview (new key) accepted because data.review stays the existing boolean for --review.

## Blockers / Challenges

None. Helper edits via shell heredocs briefly mangled backslash escapes in a few test edits; fixed with direct edits before the final run.

## Commits

- d6bdea1 feat: print review policy lines and add Size to the grill resume (ticket 02)

## Time Spent

14m (ticket-start.js to ticket-complete.js)
