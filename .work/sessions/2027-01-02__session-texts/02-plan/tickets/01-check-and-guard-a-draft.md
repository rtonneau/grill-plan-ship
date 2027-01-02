# Ticket 01: check-and-guard-a-draft

**Model:** heavy
**Model (Jev):** opus-5.5 (confidence 0.51)
**Effort:** high

**Acceptance Criteria:**
- [ ] A new `lib/draft.js` reads the pending payload once and returns, without writing, its target, its fingerprint, the rendered phase file, tickets and spec deltas, the problems that would stop a save, the warnings, and the approval. `write-apply.js` saves from this result, and no check is kept in two places.
- [ ] `write-apply.js --check` runs every check of a save and changes nothing: no file, branch, history event or GitHub issue, also for an issue session and a GitHub plan (the stub `gh` is not called). When `.current-session` is absent and one unfinished session owns the checked-out branch, it uses that session and leaves the file absent: `resolveCurrentPointer` gets a way to skip that write, and its other callers stay as they are. It prints the fingerprint and, when there is a gate, the exact question and the answers `Approve` and `Request changes`; without a gate it says that no approval is needed. `--json` gives the same as data.
- [ ] `--check` on a draft that cannot be saved exits 1 with the same list of problems as a save, and says that nothing was written.
- [ ] `write-apply.js --draft <fingerprint>` saves when the payload is that draft. Otherwise it exits 1 before any write, keeps the payload, and its hint says to run `--check`, show the draft and ask again. Without `--draft` it behaves as before. `--check` with `--draft` is a usage error.
- [ ] The fingerprint changes with any change of the payload's bytes, and differs between sessions and between a design and a plan. It is the same on a second read.
- [ ] The approval is `Approve the design of <session-id>?` for a grill whose Size is not Small, and `Approve the plan of <session-id>?` for a plan whose saved resume says High-risk. Small designs and Standard plans have none. A size that is missing or not one of the three counts as gated. One shared rule in a new `lib/work-size.js` reads the size word, as `lib/aidb-step.js` reads it now; `aidb-step.js`, the draft library and the spec check in `lib/write-payload.js` all use it.
- [ ] After a save that failed before the phase file was replaced, the same `--draft <fingerprint>` can be run again.
- [ ] An incomplete draft renders without `undefined`: a missing section is left out.

**Files to Touch:**
- `skills/gps/scripts/lib/draft.js`
- `skills/gps/scripts/lib/work-size.js`
- `skills/gps/scripts/lib/session-store.js`
- `skills/gps/scripts/lib/write-payload.js`
- `skills/gps/scripts/lib/aidb-step.js`
- `skills/gps/scripts/write-apply.js`
- `tests/lib/draft.test.js`
- `tests/lib/work-size.test.js`
- `tests/lib/session-store.test.js`
- `tests/lib/write-payload.test.js`
- `tests/write-apply.test.js`
- `tests/github-flow.test.js`
- `docs/DEVELOPMENT.md`

**Verification Step:**

Run:
```bash
node tests/lib/draft.test.js && node tests/write-apply.test.js && node tests/github-flow.test.js && node tests/lib/aidb-step.test.js && node tests/lib/work-size.test.js && node tests/lib/session-store.test.js && node tests/lib/write-payload.test.js && npm test
```

Expected:
Each file prints "all assertions passed" and the full suite passes.

**Notes:**

Keep the order of writes in `write-apply.js`: branch rename or creation, issue, tickets, deltas, phase file, event, payload removed. The new file tests can only add to the existing tests; do not weaken them. Hash with `node:crypto` over the session id, the target and the raw payload bytes. `lib/work-size.js` requires nothing, so there is no require cycle. With the shared rule a size such as `Small-medium` is no longer read as Small in the spec check; it is not one of the three, so it counts as gated there too. The pointer repair is ADR 0002 in `.work/adr/`. Ticket 2 uses the no-write option and the rendered texts of an incomplete draft.
