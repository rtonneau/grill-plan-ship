# Ticket 02: commit-step

**Model:** medium
**Model (Jev):** sonnet-5.5 (confidence 0.32)
**Effort:** high

**Acceptance Criteria:**
- [ ] `config.js --enable-aidb --step commit` refuses with a hint to run `--step init` first when `.scratch/aidb-setup.json` is missing.
- [ ] It commits, with `commitFiles`, as `chore(gps): set up AIDB` exactly the candidate files that changed and were not in the snapshot, plus `.work/aidb/format`, `.work/aidb/events` and `.work/gps-config.json` when they changed; no other staged file goes in.
- [ ] Its text names the committed files, the number of new event lines under `.work/aidb/events`, and every other changed candidate file left for the user to commit.
- [ ] With nothing to commit it says so and exits 0; the overview shows commit `done` when no aidb-written file is left uncommitted.
- [ ] `docs/decisions/0028-gps-commits-the-aidb-setup.md` records the exception to decision 0002, and AGENTS.md's decision list names it.

**Files to Touch:**
- `skills/gps/scripts/config.js`
- `skills/gps/scripts/lib/git.js`
- `tests/config.test.js`
- `docs/decisions/0028-gps-commits-the-aidb-setup.md`
- `AGENTS.md`

**Verification Step:**

Run:
```bash
node tests/config.test.js && npm test
```

Expected:
All tests pass.

**Notes:**

The snapshot lists files whose `git status --porcelain` entry was non-empty before init. Use a real git repo in the test (`h.gitProject`), make the stub's `init` write `.mcp.json`, `.work/aidb/format` and an event file, and dirty `.gitignore` first to prove it is left out. Delete the snapshot after a successful commit.
