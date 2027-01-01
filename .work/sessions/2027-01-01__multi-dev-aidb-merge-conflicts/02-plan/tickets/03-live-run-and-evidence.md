# Ticket 03: live-run-and-evidence

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] The full check has been run live with aidb 0.5.0 and its output kept under `.scratch/`.
- [ ] `docs/COMPATIBILITY.md` has a new top entry labeled live, dated, with the aidb and gps versions, the command, each scenario and merge mode with baseline and link-on conflicts, the purge/compact outcome, and the limits (local emulation of GitHub merges; the agent's judgment not exercised).
- [ ] Each new conflict or aidb read/count failure the run found is recorded as an AIDB `problem` naming the side (gps or aidb), and listed in this ticket's commit log for INDEX.md; none are fixed.
- [ ] `docs/DEVELOPMENT.md` names the script and how to run it, in one or two lines.

**Files to Touch:**
- `docs/COMPATIBILITY.md`
- `docs/DEVELOPMENT.md`

**Verification Step:**

Run:
```bash
node tests/live/multi-dev-aidb.js --json > .scratch/multi-dev-aidb.json; npm test
```

Expected:
The JSON result matching what COMPATIBILITY.md reports, and the suite passing.

**Notes:**

Report only (user decision): do not change gps scripts even when the run finds a gps-side cause.
