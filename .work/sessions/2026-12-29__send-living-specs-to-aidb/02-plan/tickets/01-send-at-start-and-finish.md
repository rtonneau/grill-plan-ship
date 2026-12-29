# Ticket 01: send-at-start-and-finish

**Model:** medium
**Effort:** high

**Acceptance Criteria:**
- [ ] A new lib builds the input of `aidb gps record-specs` from the living specs of a project: `{schemaVersion: 1, specs: [{capability, title, purpose, requirements: [{name, text}]}]}` with every capability of `.work/specs/`, sorted by name, where `text` is the requirement's statement and its scenarios as gps renders them, without the `### Requirement:` line. With a session it adds `session`, and `renamed: [{from, to}]` on each capability whose delta in that session renames requirements.
- [ ] `lib/aidb.js` gets one function that pipes that input to `aidb gps record-specs` in the project root, only with the link on and spec mode on; it returns why the specs were not stored, else null, and never throws. `lib/aidb.js` still requires only `./guard` and built-ins.
- [ ] After a first failed specs send the process sends no more specs, and steps are still sent; a failed step still stops steps as today.
- [ ] `start.js` sends the specs, without a session, when it creates a session; a resumed session sends nothing. `finish.js` sends them with the session and its renames after the delta was merged, also when finish is run again after `spec_merged` was recorded; a session without a spec delta sends nothing at finish.
- [ ] A failed send gives one warning, `Specs not stored in AIDB: <reason>. Run /gps config --enable-aidb to send them again.`, and the command goes on. When aidb answers that it does not know the subcommand, the reason says that storing specs needs aidb 0.5.0 or newer.
- [ ] With the link off, or without `.work/specs/`, no aidb process is started for specs by start or finish (the stub log has no `record-specs` call).
- [ ] The `spec_merged` step sent to `aidb gps record` carries `spec`, the requirement names that the session's deltas change, as the `grill_written` step does.
- [ ] The e2e flow with the link on and spec mode on ends with a clean tree, and the stub's event files of the sends are in gps's `chore(gps)` commits.

**Files to Touch:**
- `skills/gps/scripts/lib/aidb-specs.js`
- `skills/gps/scripts/lib/aidb.js`
- `skills/gps/scripts/lib/aidb-step.js`
- `skills/gps/scripts/start.js`
- `skills/gps/scripts/finish.js`
- `tests/fixtures/aidb-stub.js`
- `tests/lib/aidb-specs.test.js`
- `tests/lib/aidb.test.js`
- `tests/lib/aidb-step.test.js`
- `tests/start.test.js`
- `tests/finish.test.js`
- `tests/e2e.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/aidb-specs.test.js && node tests/lib/aidb.test.js && node tests/lib/aidb-step.test.js && node tests/start.test.js && node tests/finish.test.js && node tests/e2e.test.js && npm test
```

Expected:
Every file passes and `npm test` reports no failure.

**Notes:**

Design in `01-grill/resume.md`; term Spec copy in `.work/GLOSSARY.md`; decision 0026 for the link's rules. `lib/aidb-step.js` shows why a lib that needs `lib/spec-store.js` stays apart from `lib/aidb.js`. `readLivingSpecs` gives `{capability, spec}` with `spec.title`, `spec.purpose` and `spec.requirements` (`name`, `text`, `scenarios`); `renderSpec` in `lib/spec.js` shows how a requirement and its scenarios are written. `readSessionDeltas` gives each delta's `renamed`. The stub logs every call with its arguments and standard input (`AIDB_STUB_LOG`), which is how the tests read what was sent; it needs an answer for `gps record-specs` and a way to answer like an aidb that does not know it. Build shared starts once and copy them (`copyFixture`), since process spawns make the suite slow.
