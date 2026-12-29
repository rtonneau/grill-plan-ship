# Ticket 02: send-at-baseline-and-enable

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `spec.js baseline` with the link on sends the living specs, without a session, after it wrote the files and before its commit; the commit also holds the files under `.work/aidb/events` that the send wrote, when that folder exists and is not ignored, and the tree is clean after it. With the link off it does what it does today and starts no aidb process.
- [ ] `config.js --enable-aidb` sends the living specs, without a session, when spec mode is on, also when the link was already on; its text says that the living specs were sent to AIDB, or carries the warning of ticket 1. Without spec mode it sends nothing.
- [ ] `config.js` without `--enable-aidb` sends nothing.
- [ ] A failed send never makes either command fail: baseline still commits its spec files, and the link is still turned on.
- [ ] `--json` of `config.js` says whether the specs were sent, in its `aidb` object; `docs/STATUS-JSON.md` is unaffected (it covers status and help only).

**Files to Touch:**
- `skills/gps/scripts/spec.js`
- `skills/gps/scripts/config.js`
- `skills/gps/scripts/lib/git.js`
- `tests/spec.test.js`
- `tests/config.test.js`
- `tests/lib/git.test.js`

**Verification Step:**

Run:
```bash
node tests/spec.test.js && node tests/config.test.js && node tests/lib/git.test.js && npm test
```

Expected:
Every file passes and `npm test` reports no failure.

**Notes:**

`baseline` commits with `commitFiles(projectRoot, files, ...)`; `lib/git.js` exports `AIDB_EVENTS_PATH` and already decides in `commitWorkDir` when that folder is committed (link on, folder there, not ignored): reuse that test rather than writing it again. The stub's `AIDB_STUB_EVENTS` makes each call write an event file, which is how the commit is tested. The enable send leaves event files uncommitted until gps's next record commit, like the config change itself: say so in the command's text when event files were written.
