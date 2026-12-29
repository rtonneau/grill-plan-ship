# Ticket 05: live-check

**Effort:** medium

**Acceptance Criteria:**
- [ ] aidb 0.4.0 is installed from `D:\DEV\RUST\AIDB` (`cargo install --path`), and `aidb --version` answers on the PATH.
- [ ] In a throwaway git repository under the session's scratch dir, with `AIDB_PATH` pointing at a scratch database, a session run through the real scripts with the link on (start, grill, plan, one ticket, finish) stores every history event as a step and the design as a decision (`aidb overview`, `aidb recall`), and `aidb gps import` afterwards reports 0 new steps.
- [ ] The same in a repository with an AIDB repo database (`aidb init --repo`): the event files are in `chore(gps)` commits and `git status` is clean after `/gps finish`.
- [ ] With `aidb` taken off the PATH, the same commands succeed with the `⚠️` line.
- [ ] The output of each live command is saved under `.scratch/tests/2026-12-29__link-aidb-config-option/evidence/`, and `docs/COMPATIBILITY.md` has an "AIDB link" section, dated, with one row per check labeled Live or Fixture that states what was seen, and NOT TESTED rows for what was not run (Linux, macOS, Codex).
- [ ] AIDB's `docs/gps.md` has a short paragraph on turning the link on in gps (`aidb.enabled`, `/gps config --enable-aidb`), delivered as a pull request on https://github.com/rtonneau/AIDB.

**Files to Touch:**
- `docs/COMPATIBILITY.md`
- `D:\DEV\RUST\AIDB\docs\gps.md` (in the AIDB repository, its own branch and pull request)
- any gps script or test that a difference found live requires

**Verification Step:**

Run, in each throwaway repository after its session is finished, with `AIDB_PATH` set to the scratch database:
```bash
aidb --version
aidb overview
aidb recall <the session's name>
aidb gps import
git status --porcelain
git log --oneline --name-only -- .work/aidb/events
npm test
```

Expected:
`aidb 0.4.0`; the overview lists no unfinished session and its latest entries are the session's steps; recall shows the design as a decision with topic `gps`; import reports `gps steps: 0`; `git status` prints nothing; in the repo-database repository the log shows event files in `chore(gps)` commits; the suite passes. With `aidb` off the PATH the same session commands exit 0 and print the `⚠️` line once per command.

**Notes:**

Done by the parent, not delegated: it installs a program on the user's machine (approved in the grill) and opens a pull request in another repository. A difference between the stub and the real `aidb` found here is fixed in this ticket, with a test. Never run the live check against the user's real per-user database: always set `AIDB_PATH`.
