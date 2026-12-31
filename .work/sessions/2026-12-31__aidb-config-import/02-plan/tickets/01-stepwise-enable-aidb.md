# Ticket 01: stepwise-enable-aidb

**Model:** heavy
**Model (Jev):** opus-5.5 (confidence 0.27)
**Effort:** high

**Acceptance Criteria:**
- [ ] `config.js --enable-aidb` without `--step` writes nothing and prints the steps `link`, `init`, `sync`, `commit`, each `done` or `pending`, and a `Next:` line with the first pending step's command (`--json` gives them in `data.aidb.setup`).
- [ ] `--step link` does what `--enable-aidb` did before: refuses when aidb is missing or older than 0.4.0, sets `aidb.enabled`, sends the living specs in spec mode.
- [ ] `--step init` refuses outside a git repository and with aidb < 0.4.0. Otherwise it saves to `.scratch/aidb-setup.json` which of the files init may touch (`.claude/settings.json`, `.mcp.json`, `CLAUDE.md`, `.claude/CLAUDE.md`, `.gitignore`, `.gitattributes`) already had changes, runs `aidb init --repo` in the project root, and relays aidb's output.
- [ ] `--step sync` runs `aidb sync` and relays its output. A failed step exits 1, names the step to run again, and changes no gps config.
- [ ] `--step` without `--enable-aidb`, or an unknown step, is a usage error (exit 2).
- [ ] The aidb calls (`init --repo`, `sync`, version parse) live in `lib/aidb.js`. The stub answers `init` and `sync`, and its version can be set with `AIDB_STUB_VERSION`. Tests cover each step, the refusals and the overview, without a real aidb.

**Files to Touch:**
- `skills/gps/scripts/config.js`
- `skills/gps/scripts/lib/aidb.js`
- `skills/gps/scripts/lib/project-config.js`
- `tests/fixtures/aidb-stub.js`
- `tests/config.test.js`
- `tests/lib/aidb.test.js`

**Verification Step:**

Run:
```bash
node tests/config.test.js && node tests/lib/aidb.test.js && npm test
```

Expected:
All tests pass.

**Notes:**

Init is done when `.work/aidb/format` exists and `.mcp.json` names aidb. Link is done when `aidb.enabled` is true. Sync has no lasting marker: show it as `run again any time` rather than done. The init step should use a longer timeout than 10 s, because `init --repo` imports every session: allow it through an option of `runAidb`. Never run the real `aidb` in tests (memory: the real database is off limits).
