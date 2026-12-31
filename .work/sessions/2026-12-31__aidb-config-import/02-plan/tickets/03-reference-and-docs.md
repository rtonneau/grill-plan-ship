# Ticket 03: reference-and-docs

**Model:** medium
**Model (Jev):** sonnet-5.5 (confidence 0.34)
**Effort:** medium

**Acceptance Criteria:**
- [ ] `references/config.md`: `/gps config --enable-aidb` runs the overview, then asks before each pending step (host question rule) and runs `--step <name>` on yes. The init question says the repo database is public once pushed. The commit question comes after showing what will be committed. A failed step stops the run.
- [ ] `docs/CONFIGURATION.md`, `docs/COMMANDS.md`, `docs/WORK-DIR.md` (the `.scratch/aidb-setup.json` file) and `docs/SECURITY.md` describe the steps where they mention `--enable-aidb`.
- [ ] A changelog fragment `.work/changelog/2026-12-31__aidb-config-import.md` says that `--enable-aidb` now sets AIDB up step by step.
- [ ] `docs/COMPATIBILITY.md` records a live run of the four steps with aidb 0.5.0 in a disposable repo with a scratch `AIDB_PATH`.

**Files to Touch:**
- `skills/gps/references/config.md`
- `docs/CONFIGURATION.md`
- `docs/COMMANDS.md`
- `docs/WORK-DIR.md`
- `docs/SECURITY.md`
- `docs/COMPATIBILITY.md`
- `.work/changelog/2026-12-31__aidb-config-import.md`

**Verification Step:**

Run:
```bash
npm test && node tests/check-skill-size.js --max 200
```

Expected:
All tests pass; the size check passes.

**Notes:**

References stay at most 40 lines. Check how other changelog fragments are written before adding this one. The live run must not touch the user's real AIDB database: set `AIDB_PATH` to a scratch file.
