# Ticket 05: finish-merge

**Model:** heavy
**Effort:** xhigh

**Acceptance Criteria:**
- [ ] For a planned session with a delta, finish refuses before any commit or push, listing each delta scenario (`<capability>/<scenario>`) that no Done ticket's Acceptance Criteria name, with a hint to cover it or `spec.js amend`.
- [ ] Finish re-validates the delta against the session branch's living specs (which change when the branch was merged or rebased onto a newer base) and refuses with the errors when it no longer applies; tested by changing a living spec on the branch after the grill.
- [ ] Finish merges the delta into `.work/specs/<capability>/spec.md` (creating or deleting files as the merge says), records `spec_merged` after writing, and the session's `chore(gps): finish` commit includes `.work/specs/`.
- [ ] When `spec_merged` is recorded, finish skips both re-validation and merge; when the living specs already equal the merge result (crash after writing, before the event), finish treats the delta as merged and records the event. Both cases have finish-recovery tests.
- [ ] A bounded (Small) session's delta merges without the coverage check.
- [ ] INDEX.md and the PR body list the capabilities changed with `+A ~M -R →N` counts; nothing is added without a delta.
- [ ] Without `.work/specs/`, finish output and behavior are unchanged.

**Files to Touch:**
- `skills/gps/scripts/finish.js`
- `skills/gps/scripts/lib/spec.js`
- `skills/gps/references/finish.md`
- `tests/finish.test.js`
- `tests/finish-recovery.test.js`

**Verification Step:**

Run:
```bash
node tests/finish.test.js && node tests/finish-recovery.test.js && node tests/github-flow.test.js && npm test
```

Expected:
All pass, including new coverage-refusal, merge, idempotent re-run and bounded-session cases.

**Notes:**

Put the coverage and re-validation checks in `checkFinishable` so they refuse before `commitRemainingChanges`, skipped when already merged (it also runs with `recovering=true`). Use the `coverage` function from ticket 2. Do the merge before `commitWorkDir` (after INDEX is written is fine) and make it resumable through the finish journal/event. Scenario names in criteria are matched case-sensitively after trimming, as `<capability>/<scenario name>`.
