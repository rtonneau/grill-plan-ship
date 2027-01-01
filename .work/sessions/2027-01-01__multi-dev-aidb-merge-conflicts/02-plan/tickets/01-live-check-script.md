# Ticket 01: live-check-script

**Model:** heavy
**Effort:** high

**Acceptance Criteria:**
- [ ] `node tests/live/multi-dev-aidb.js` builds a local bare remote, two clones (developers A and B) and, for scenario 2, one extra worktree, all under `.scratch/tests/<session-id>/` or a path given with `--dir`.
- [ ] Every aidb call gets a scratch `AIDB_PATH`; the script stops with a clear message when `aidb` is missing or older than 0.5.0, and never installs anything.
- [ ] Each developer drives real gps sessions through this checkout's scripts (start, write grill, plan, ticket start/complete with a code commit, finish) and adds `aidb record` decisions standing in for the agent's MCP records; with the link on, the project has run `aidb init --repo` and set `aidb.enabled`.
- [ ] Scenario 1 merges A's then B's session branch into main with each of: `git merge --no-ff`, `git merge --squash` + commit, rebase then fast-forward.
- [ ] Scenario 2 runs two parallel sessions of one developer with `start.js --worktree` and merges both into main.
- [ ] Scenario 3: B pulls main after A's merge, rebases the session branch onto it, records more events and finishes, then merges.
- [ ] Each scenario runs with the link off and on; the script prints, per scenario and merge mode, the conflicted paths of each run and the new ones (link on only); any conflict is resolved by taking the union or by aborting, so the run carries on and reports.
- [ ] After each link-on merge, `aidb overview`/`recall` on main reads without error, finds both developers' decisions, and counts each recorded event once; a failure is reported as a finding.
- [ ] Exit code 0 when no new conflict and no aidb read/count failure, 1 otherwise; `--json` prints the whole result.
- [ ] `npm test` does not run the script.

**Files to Touch:**
- `tests/live/multi-dev-aidb.js`

**Verification Step:**

Run:
```bash
node tests/live/multi-dev-aidb.js --scenario 1 && npm test
```

Expected:
A per-scenario report for scenario 1 (three merge modes, link off and on, conflicted and new paths listed), then the full suite passing with no run of the live script.

**Notes:**

Reuse the patterns of `tests/helpers.js` (`fillSkeleton`, `planPayload`, `completeTicket`) but do not require the test runner; the script may `require('../helpers')` if that does not pull in `node:test`. Git calls through `execFileSync` with argument arrays. Only gps's own shared files should conflict in the baseline; use distinct glossary terms per developer only if the baseline otherwise never exercises a shared file, and say in the report what the baseline touched. Set git identity per clone so commits work on a fresh machine.
