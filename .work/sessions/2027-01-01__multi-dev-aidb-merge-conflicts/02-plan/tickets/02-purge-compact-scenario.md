# Ticket 02: purge-compact-scenario

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] Scenario 4a: two branches each `aidb purge` a different event in the same committed event file; the merge outcome is compared with AIDB's README (a conflict in that file, aidb refusing to read it until resolved, naming the line); after resolving by keeping the purged lines, aidb reads it and gps's next `chore(gps)` commit succeeds.
- [ ] Scenario 4b: `aidb compact` on main in two clones; the merge outcome is compared with the README (rename conflict, keep both files, events count once), and gps's next commit succeeds.
- [ ] Scenario 4 runs link-on only (no baseline: purge and compact do not exist without aidb) and its report says whether each outcome matches the README; a mismatch is a finding.
- [ ] `--scenario 4` runs it alone; the default run includes it.

**Files to Touch:**
- `tests/live/multi-dev-aidb.js`

**Verification Step:**

Run:
```bash
node tests/live/multi-dev-aidb.js --scenario 4
```

Expected:
A report for 4a and 4b stating the conflict seen, whether it matches AIDB's README, and that aidb reads the result and gps's next commit succeeds.

**Notes:**

These conflicts are documented AIDB behavior, not new conflicts under the grill's definition unless the outcome differs from the README or gps's commits break afterwards.
