# Ticket 01: setting

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `.work/gps-config.json` accepts an optional `aidb` object; `aidb.enabled` that is not `true` or `false` (or an `aidb` that is not an object) is refused with the same kind of error as the other keys.
- [ ] New `lib/aidb.js` resolves the command (`aidb`, or `GPS_AIDB_BIN`; a `.js` override runs with node, as `ghCommand` does), and has a detection function that runs `aidb --version` with `execFileSync`, an argument array and a 10 s timeout (`GPS_AIDB_TIMEOUT_MS` shortens it for tests), never throws, and returns found plus the version text or the reason. The module requires only `./guard` and Node built-ins.
- [ ] `aidbEnabled(projectRoot)` is true only when `aidb.enabled` is `true`; reading it creates or changes no file.
- [ ] `config.js --enable-aidb` writes `aidb.enabled: true` and keeps every other key when detection finds `aidb`; when it does not, it throws a `GpsError` with a hint that names installing aidb and changes nothing.
- [ ] Bare `config.js` shows one `aidb.enabled = …` line. With the link on it also says whether `aidb` is found (version, or not found); with the link off it starts no `aidb` process and names `/gps config --enable-aidb`. `--json` data has an `aidb` field with `enabled` and, when probed, the detection result.
- [ ] `references/config.md` (title and one line) and `docs/COMMANDS.md` name `--enable-aidb`, and `docs/CONFIGURATION.md` has the key in its settings table.
- [ ] Tests cover: validation, enable with a stub that answers, enable with no `aidb`, the display with the link on (found and not found), and the display with the link off leaving the stub's log empty.

**Files to Touch:**
- `skills/gps/scripts/lib/aidb.js`
- `skills/gps/scripts/lib/project-config.js`
- `skills/gps/scripts/config.js`
- `skills/gps/references/config.md`
- `docs/CONFIGURATION.md`
- `docs/COMMANDS.md`
- `tests/lib/aidb.test.js`
- `tests/lib/project-config.test.js`
- `tests/config.test.js`
- `tests/fixtures/aidb-stub.js`

**Verification Step:**

Run:
```bash
node tests/lib/aidb.test.js && node tests/lib/project-config.test.js && node tests/config.test.js && node tests/skill.test.js
```

Expected:
Every file exits 0 and prints its passing line; no `aidb` process is needed on the PATH.

**Notes:**

The stub is a `.js` file the tests point `GPS_AIDB_BIN` at; make it configurable through environment variables (fail, hang, where to log the arguments and stdin it received) because tickets 2 and 3 reuse it. Keep `lib/aidb.js` a leaf: it reads the one key with `readJson` from `./guard` and requires neither `project-config.js`, `git.js` nor `spec-store.js`, because `lib/history.js` (ticket 2) and `lib/git.js` (ticket 3) will both require it. `project-config.js` validates the key and may re-export the reader. `--enable-aidb` needs no consent wording: nothing leaves the machine. Follow the `--enable-jev` shape in `config.js` and its usage line and header comment.
