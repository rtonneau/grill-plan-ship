# Ticket 02: policy-lines-and-size

**Model:** medium
**Effort:** high

**Acceptance Criteria:**
- [ ] `ticket-queue.js` prints `Ticket review: <value>` (and `data.review.ticket`); when all tickets are done it also prints `Branch review: <value>` (always, `typed` included).
- [ ] `plan.js` prints `Plan check: <value>` and includes it in `data`.
- [ ] `auto-route.js` prints `Branch review: requested; …` when `--review` is typed (unchanged), otherwise `Branch review: <policy value>` (always, `typed` included) when the route has finish; `data` carries it. One format for the line across scripts.
- [ ] A typed `/gps finish` (or small work with no tickets) can read the branch policy: `config.js` already shows `review.branch` (ticket 1); ticket 3's `finish.md` reads it there when no `Branch review:` line was printed this run.
- [ ] `assets/01-grill-resume.md` has a `**Size:**` field (a gps fill marker listing Small, Standard, High-risk) in its preamble, so `write-prepare.js` asks for it (`grill.fields` becomes `['Size']`) and `write-apply.js` refuses a grill payload without it.
- [ ] A session whose existing resume has no Size line still writes, plans and finishes (regression test).
- [ ] Every test that builds a grill payload includes `**Size:**` (helpers, write-prepare, write-apply, github-flow, lib/write-payload, lib/github, e2e/adaptive-flow via helpers); the full suite passes.

**Files to Touch:**
- `skills/gps/scripts/ticket-queue.js`
- `skills/gps/scripts/plan.js`
- `skills/gps/scripts/auto-route.js`
- `skills/gps/assets/01-grill-resume.md`
- `tests/ticket-queue.test.js`
- `tests/plan.test.js`
- `tests/auto-route.test.js`
- `tests/write-apply.test.js`
- `tests/write-prepare.test.js`
- `tests/github-flow.test.js`
- `tests/lib/write-payload.test.js`
- `tests/lib/github.test.js` (if it builds grill payloads)
- `tests/helpers.js`

**Verification Step:**

Run:
```bash
npm test
```

Expected:
All tests pass, including new policy-line and Size cases.

**Notes:**

Check how the grill template reaches a session (copied at start vs rendered at write) before writing the regression test; the old-resume case must exercise the real path. If status JSON or help JSON exposes the template's fields, keep the schema unchanged (decision 0018).
