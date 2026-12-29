# Ticket 03: commit

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] With the link on, `commitWorkDir` also stages and commits `.work/aidb/events` when it exists and is not ignored, in the same `chore(gps)` commit as gps's own paths, by the same rules (only staged files named, never the whole index).
- [ ] With the link off, or with no `.work/aidb/events` directory, the commit holds exactly the paths it holds today, even when files under `.work/aidb/` are modified or staged.
- [ ] Nothing else under `.work/aidb/` (for example `format`, `local.db`) is ever staged by gps.
- [ ] A flow test with the link on and a stub that writes a new file under `.work/aidb/events/` for each step ends `/gps finish` with a clean `git status`, and the event files are in `chore(gps)` commits.
- [ ] `docs/decisions/0026-gps-commits-aidb-event-files.md` records the decision in the format of the other decisions (context, decision, why with the alternatives rejected: the user commits, AIDB commits; consequences) and says it amends 0002; 0002 gets one line pointing to it.
- [ ] The path is one exported constant, `docs/WORK-DIR.md` names it as a path gps commits only with the AIDB link on, its "What gps promises" list states the exception, and `tests/skill.test.js` checks that the page names the constant's value.
- [ ] `AGENTS.md` lists decision 0026 in its decisions line, and its two sentences that say gps commits only `GPS_WORK_PATHS` (Layout note on decision 0002, and Session files) state the exception.

**Files to Touch:**
- `skills/gps/scripts/lib/git.js`
- `docs/decisions/0026-gps-commits-aidb-event-files.md`
- `docs/decisions/0002-gps-commits-only-its-own-work-paths.md`
- `docs/WORK-DIR.md`
- `AGENTS.md`
- `tests/lib/git.test.js`
- `tests/skill.test.js`
- `tests/e2e.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/git.test.js && node tests/skill.test.js && npm test
```

Expected:
All pass; `tests/skill.test.js` finds every `GPS_WORK_PATHS` entry and the AIDB events path in `docs/WORK-DIR.md`.

**Notes:**

Keep `GPS_WORK_PATHS` as the list of paths gps owns; the AIDB path is an addition decided at commit time from the setting, not a new owned path (gps never writes there itself). Other readers of `GPS_WORK_PATHS` (for example `describeWorkCommit`, `ignoredPaths` checks) must stay consistent with what is committed: look at each use. The reason for the decision: with a repo database every step writes an event file, gps's git checks ignore `.work/` but `/gps release` requires a clean tree, and the memory should travel with the session branch. AIDB starts a new event file after each commit, so there are no conflicts between branches.
