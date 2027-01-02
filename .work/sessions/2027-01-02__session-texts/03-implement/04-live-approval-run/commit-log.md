# Ticket 04: live-approval-run

**Status:** ✅ Done

## Local Test Result

Run on Windows 11, Node 22.14.0, Claude Code 2.1.358, model `sonnet`. The driver and `npm test` ran at the same time, with `AIDB_PATH` on a scratch database.

- `node .scratch/tests/2027-01-02__session-texts/live-approval.js` (all four scenarios), output in `evidence/04-live.txt`: 31 of 31 points ok, 0 FAIL, 8 tool calls denied by the driver's allowlist. Wall time per scenario: answer 65 s, message 64 s, auto 257 s, High-risk 132 s. The driver's exit code was not captured (it exits 0 when every point holds, and all points held); the run's output is the record.
- `npm test`, output in `04-suite.log`: 179 tests, 179 pass, 0 fail, 0 skipped.
- `git status --short` after both: the session's own files only (`.session-config.json`, the untracked `.work/aidb/events/` file and this ticket's folder that were already there), plus `docs/COMPATIBILITY.md`. Nothing under `skills/` or `tests/` changed.

No reference was changed: the run showed no new fault.

## Review Notes

Base `ceb6f7ac1b72643139d5f00fad16db48a3ec08d3`; the source tree was clean. Recovery passes used: 0.

Acceptance Criteria, from the driver's points and the stream of each run (`evidence/*.jsonl`):

- Probe: seven `AskUserQuestion` calls arrived as `can_use_tool` requests and were answered with `updatedInput.answers`. Met.
- Draft while the question waits, and question and labels equal `approval.question` and `approval.approve`: checked at each of the seven questions, before the reply. Met.
- After Approve, the saved design equals the last shown draft; a plan draft exists; no ticket started (answer run). Met.
- A free text answer changes the fingerprint and the same question comes back (answer run). Met.
- Approval by the plain message after a stopped run, in a new `claude -p`, saves the draft (message run). Met.
- `docs/COMPATIBILITY.md`: new section dated 2027-01-02 with the run, versions and the NOT TESTED rows (interactive UI, other typed commands, spec mode, Codex, Linux, macOS); the row "Interactive question tools" corrected. Met.

Observed, not changed: the Approve option's preview omits the heading of the saved design (title, Date and Status, about 95 characters; the Size is shown). The AC compares the saved text with the draft in the JSON, which holds; the form shows the body. The plan preview carries the plan and ticket texts, while the saved plan file holds the plan and the tickets are separate files. Both are recorded in COMPATIBILITY. Whether the form should show the heading is for the parent.

Cost: the three runs the driver stopped on purpose report no `total_cost_usd`; the runs that ended on their own cost about $0.78. The stopped auto run was not checked past its first ticket start.

Evidence: `evidence/` also holds three files of earlier partial runs (`highrisk-0.json`, `highrisk-2.json`, `auto-0.json`), not part of this run.

**Accepted** by the parent after reading the diff, `04-live.txt` and the suite log. No separate reviewer: documentation only, with the live run and the suite seen passing (policy `risk`); the branch review covers it. The missing heading is the template's title block, which gps adds when it saves, so the form stays as it is. Requested model: haiku.

## Blockers / Challenges

None. The driver's exit code was not captured, see Local Test Result; the per-point output is complete.

## Commits

- e22a158 docs: record the live runs of the approval gate (ticket 04)

## Time Spent

8m (ticket-start.js to ticket-complete.js)
