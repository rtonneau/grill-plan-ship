# Ticket 02: store

**Model:** medium
**Effort:** high

**Acceptance Criteria:**
- [ ] With the link on, each event `recordEvent` saves is piped once to `aidb gps record`, run in the project root, as one JSON object: `schemaVersion` 1, `session` (the config's `session_id`, else the session directory name), and the saved entry's `event`, `at`, `phase` and, when present, `detail`. `files` and `backfilled` are not sent.
- [ ] The step of a `grill_written` event also has `size` (the resume's `**Size:**` value), `design` (`title` from the `# Session:` line, `reason` from the `## Architecture & Approach` section) and `spec` (one entry per delta file of the session: `capability` and the names in `added`, `modified`, `removed`, and `renamed` as `{from, to}`). A value still holding an unfilled template marker (the `gps:` `fill` comment), or empty, is left out; `design` needs both title and reason. `size` is sent only when it starts with `Small`, `Standard` or `High-risk`, with the case of that word corrected when only the case differs; any other value leaves `size` out, so `aidb` never refuses a step over it.
- [ ] The step of a `spec_amended` event has the `spec` entry of its capability only.
- [ ] With the link off, no process is started.
- [ ] A missing `aidb`, a non-zero exit, or no answer within the limit (10 s, `GPS_AIDB_TIMEOUT_MS` in tests) prints one `⚠️` line that says the step was not stored in AIDB, gives the reason, and names `aidb gps import` as the catch-up; `recordEvent` still returns true and the gps command succeeds. After that first failure the process sends nothing more: a command that records several events warns once and waits once.
- [ ] `aidb`'s own output is not printed on success.
- [ ] Tests cover: the payload of a plain event, of `grill_written` (filled and unfilled resume, with and without deltas) and of `spec_amended`; a Size that is lowercase and one that is no known word; each failure, and a command that records several events with a failing stub (one warning, one call); and one flow through the real scripts (start, write the grill, plan, a ticket, finish) where the stub's log holds exactly one step per history event, in order, plus the same flow with the link off where the log stays empty.
- [ ] `docs/CONFIGURATION.md` gets an "AIDB (optional)" section (what the link does, how to turn it on and off, the catch-up command) and `docs/SECURITY.md` says what is stored and where (the per-user database on the machine, or the event files of a repo database, which are committed), that a step holds only what the committed session history and resume already hold (a worktree session's `detail` includes the worktree's absolute path), and that `aidb`'s own answer, including its note about local folders, is not shown.

**Files to Touch:**
- `skills/gps/scripts/lib/aidb.js`
- `skills/gps/scripts/lib/aidb-step.js`
- `skills/gps/scripts/lib/history.js`
- `docs/CONFIGURATION.md`
- `docs/SECURITY.md`
- `tests/lib/aidb.test.js`
- `tests/lib/aidb-step.test.js`
- `tests/lib/history.test.js`
- `tests/e2e.test.js`

**Verification Step:**

Run:
```bash
npm test
```

Expected:
The whole suite passes, including the new cases; run time stays close to before (the link is off in every other test).

**Notes:**

The contract is AIDB's `docs/gps.md` (`D:\DEV\RUST\AIDB\docs\gps.md`): a field that is not listed makes `aidb` refuse the whole step, so send only the listed fields. `size` must start with `Small`, `Standard` or `High-risk`. Mirror what `aidb gps import` reads (its `read_resume` and `read_delta` in `src/gps.rs`) so a step sent by gps and one imported later carry the same design; `lib/spec.js` (`parseDelta`) and `lib/spec-store.js` already read the session's delta files, reuse them from the new `lib/aidb-step.js` (which builds the step), not from `lib/aidb.js`: `spec-store.js` requires `git.js`, and ticket 3 makes `git.js` require `aidb.js`. Check that `history.js → aidb-step.js → spec-store.js → git.js` closes no cycle back to `history.js`; if it does, require lazily inside the function. The project root is three levels above the session directory (`<root>/.work/sessions/<id>`); check how the callers and `lib/session-store.js` derive it before adding a new way. `recordEvent` must stay non-throwing and must send after the config is written. Put the e2e flow in the cheapest existing place (a shared fixture, `copyFixture`) to keep spawns low.
