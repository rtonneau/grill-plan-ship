# Ticket 03: agent-line-docs-and-live

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] With the link on and spec mode on, the grill's `AIDB:` line that `start.js` prints also says to run `aidb recall --path .work/specs/<capability>` for a capability the request touches, to see the sessions and decisions behind it; without spec mode the line is as today.
- [ ] `docs/CONFIGURATION.md` (AIDB section) says when gps sends the living specs, that the md files stay the original, how to send them again, and that storing specs needs aidb 0.5.0 or newer while steps work with 0.4.0. `docs/SECURITY.md` says that the full text of the living specs is sent to the local `aidb`. `docs/COMMANDS.md`, `references/config.md` and `references/spec.md` name the sends where they describe `--enable-aidb` and baseline, within the size limits of references.
- [ ] `docs/decisions/0027-*.md` records that the spec files are the original and AIDB holds a copy that gps sends in full, with the reason; `AGENTS.md` names it in its list of decisions.
- [ ] `docs/COMPATIBILITY.md` gets a dated section with live evidence, from a script in `.scratch/tests/2026-12-29__send-living-specs-to-aidb/` that runs the scripts of this checkout with `GPS_AIDB_BIN` set to the release build of the AIDB checkout and `AIDB_PATH` set to a file in that scratch folder, and writes `evidence/03-live.txt`.
- [ ] The evidence shows, in a scratch clone of AIDB with spec mode on: `--enable-aidb` loading 13 capabilities; a session whose delta modifies one requirement, run from start to finish through the scripts, after which `aidb gps specs <capability>` shows the new text with the session, `aidb recall --path .work/specs/<capability>/spec.md` shows the session's steps and both versions, and a second `--enable-aidb` stores nothing.
- [ ] The evidence shows, in a scratch clone of grognon (sessions, no `.work/specs/`): the link turned on, a session started, and `aidb gps specs` reporting no specs. And with the aidb 0.4.0 of the PATH as `GPS_AIDB_BIN` in the AIDB clone: one warning that names aidb 0.5.0, and the session's steps stored.
- [ ] Each claim in the new COMPATIBILITY section is labeled Live, Fixture or NOT TESTED, and what was not tested is listed (the agent following the line at run time, Linux, macOS, Codex).
- [ ] `node tests/check-skill-size.js --max 200` and `claude plugin validate .` pass, and no command of the live run starts without `AIDB_PATH` pointing into `.scratch/`.

**Files to Touch:**
- `skills/gps/scripts/lib/aidb.js`
- `skills/gps/scripts/start.js`
- `skills/gps/references/config.md`
- `skills/gps/references/spec.md`
- `docs/CONFIGURATION.md`
- `docs/SECURITY.md`
- `docs/COMMANDS.md`
- `docs/COMPATIBILITY.md`
- `docs/decisions/0027-spec-files-are-the-original-aidb-holds-a-copy.md`
- `AGENTS.md`
- `tests/start.test.js`
- `tests/lib/aidb.test.js`

**Verification Step:**

Run:
```bash
node tests/start.test.js && node tests/lib/aidb.test.js && node tests/skill.test.js && node tests/check-skill-size.js --max 200 && claude plugin validate . && npm test && node .scratch/tests/2026-12-29__send-living-specs-to-aidb/03-live.js "$DEV_DIR/RUST/AIDB" "$DEV_DIR/RUST/grognon"
```

Expected:
Every check passes, `npm test` reports no failure, and the script ends with "All checks passed" with its output in `evidence/03-live.txt`.

**Notes:**

`.scratch/tests/2026-12-29__link-aidb-config-option/05-live.js` in this checkout is the live script of the link session: it drives a whole session through the scripts in a throwaway repository and is the model for this one. Clone AIDB and grognon with `git clone` into scratch and never change the originals; the AIDB checkout is on its session branch `feat/specs-in-the-database` (or on main once that is merged), and its build is `target/release/aidb.exe`. Read `DEV_DIR` from the environment, stop if it is unset, and never write its value into a tracked file. The user's real database must not be opened: aidb reads `AIDB_PATH`. References stay within 40 lines and SKILL.md under 100. Write the docs in the plain style of the existing pages.
