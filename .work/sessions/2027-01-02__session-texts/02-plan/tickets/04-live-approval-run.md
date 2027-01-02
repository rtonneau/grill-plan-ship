# Ticket 04: live-approval-run

**Model:** fast
**Model (Jev):** haiku-5.5 (confidence 0.22)
**Effort:** high

**Acceptance Criteria:**
- [ ] First a small probe shows whether a driver can answer the host's question tool in print mode; the row in `docs/COMPATIBILITY.md` that says such runs cannot answer it is corrected or confirmed with the result. If it cannot, the ticket is blocked with an interactive script for the user to run, and nothing is claimed as live.
- [ ] In a disposable repository, a real Claude Code run with this checkout as the plugin takes a Standard request to the approval. While the question waits, `session-texts.js --json` gives the design as a draft, and the question and the approve label in the host's question tool call equal the JSON's `approval.question` and `approval.approve`.
- [ ] After Approve, the saved design equals the draft text that was shown, a plan draft exists, and no ticket was started.
- [ ] A free text answer leads to a changed fingerprint and the same question again.
- [ ] An approval by the documented plain message, sent after a stopped run, saves the draft.
- [ ] `docs/COMPATIBILITY.md` records the run as Live with the date and versions, what was seen and what was not tested (Codex, the High-risk plan gate if it was not run). A failed point is recorded as a failure, fixed in the references when the cause is there, and run again once.

**Files to Touch:**
- `docs/COMPATIBILITY.md`
- `skills/gps/references/*.md` and `tests/skill.test.js` (only when the run shows a fault in the references)

**Verification Step:**

Run:
```bash
node .scratch/tests/2027-01-02__session-texts/live-approval.js && npm test && git status --short
```

Expected:
The driver asserts each point above (question and label equal the JSON, saved text equals the draft, changed fingerprint after the free text answer, no ticket started, approval by message), prints one line per point and exits 0. It keeps the transcript and results in `.scratch/tests/2027-01-02__session-texts/evidence/`. The suite passes, and only ticket-owned files are changed.

**Notes:**

Use the host's print mode with streamed JSON in and out, so that the question tool call can be read and answered by a small driver in the git-ignored scratch directory; do not commit the driver. Load the checkout with `--plugin-dir` and say so in the record, since that is not an installed plugin. Use no permission bypass: allow only the tools that the run needs. Give `AIDB_PATH` a scratch value and keep the AIDB link off in the test repository. Limit each run with a time limit and a budget.
