# Session: send living specs to aidb

**Date:** 2026-12-29T21:30:12.709Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

With the AIDB link on, gps stores each session step in AIDB, and the step holds only the names of the requirements it changes. The living specs in `.work/specs/` are not in the database: the text of a requirement, its history and which session made each version are only in the markdown files and in git. AIDB is getting a command that stores them (`aidb gps record-specs`, AIDB session 2026-12-29__specs-in-the-database, aidb 0.5.0), and gps does not call it yet.

## Context & Constraints

- **Current behavior:** `lib/history.js` `recordEvent` sends each step to `aidb gps record` through `lib/aidb.js` `recordStep`, with a `spec` field (requirement names) on `grill_written` and `spec_amended`. `finish.js` merges the session's delta into `.work/specs/` and records `spec_merged` without `spec`. `spec.js baseline` writes new living specs and commits them. `config.js --enable-aidb` turns the link on and sends nothing.
- **Pain point:** The database of a linked project has no specs, so `aidb gps specs` and `aidb recall --path .work/specs/<capability>` show nothing about them, and a project that already has living specs has no way to load them.
- **Dependencies:** The md files stay the original: gps keeps reading and writing `spec.md`, and the database copy follows (decision to record as 0027, AIDB's ADR 0003). The rules of the AIDB link hold (decision 0026): off means no aidb process, a failure warns once and never blocks, 10 s limit, `GPS_AIDB_BIN` and `GPS_AIDB_TIMEOUT_MS` for tests. `lib/aidb.js` stays a leaf (no cycle with `lib/git.js` and `lib/spec-store.js`). Node built-ins only. The input contract is AIDB's: `{schemaVersion: 1, session?, at?, specs: [{capability, title, purpose, requirements: [{name, text}], renamed?: [{from, to}]}]}`, always the full set of living specs.
- **Tech stack:** CommonJS scripts under `skills/gps/scripts/`, `lib/spec.js` (`parseSpec`, `renderSpec`), `lib/spec-store.js` (`readLivingSpecs`, `readSessionDeltas`), tests with the stub `tests/fixtures/aidb-stub.js`.

## Success Metrics

- With the link on and spec mode on, gps sends the full living specs to `aidb gps record-specs` at session start, at finish after the delta is merged, at `/gps spec baseline` and at `/gps config --enable-aidb`; with the link off or spec mode off no aidb process is started for it.
- The send at finish names the session and the renames of its delta; the others name no session.
- The `spec_merged` step carries the changed requirement names, so AIDB links the finish step to the spec files.
- In spec mode the grill's `AIDB:` line also tells the agent to run `aidb recall --path .work/specs/<capability>` for a capability the request touches.
- A failed send, or an aidb that has no `gps record-specs` (0.4.0), gives one warning and the command goes on; steps are still stored.
- Event files written by a send are committed by gps: with the baseline commit, and with the session's record commits.
- `npm test` passes, and a live run with the aidb build of the AIDB session and a scratch `AIDB_PATH` shows a session that changes a requirement ending with two versions of it in the database, the newer one with the session.

## Architecture & Approach

A new helper builds the input from the living specs: for each capability the title and purpose that `parseSpec` gives, and for each requirement its name and its text with its scenarios as gps renders them. It lives in its own lib file beside `lib/aidb-step.js`, because it needs `lib/spec-store.js` and `lib/aidb.js` must stay a leaf. `lib/aidb.js` gets one function that pipes that input to `aidb gps record-specs` under the same rules as `recordStep`: one failure stops further calls in the process and gives one warning.

Four callers: `start.js` for a new session (before the `AIDB:` line, without a session, so that a hand edit or a merged branch is caught before the grill reads from AIDB); `finish.js` right after `mergeSpecs` (with the session and the renames of its deltas); `spec.js baseline` after it wrote the files and before its commit, which then also holds AIDB's event files; `config.js --enable-aidb`, also when the link is already on, as the way to load an existing project and to send again by hand.

`lib/aidb-step.js` adds `spec` to the `spec_merged` step, from the session's deltas. `RECALL_LINES.grill` gets its spec-mode sentence. Docs: CONFIGURATION, SECURITY (the full text of the living specs is now sent to aidb), WORK-DIR, COMMANDS, COMPATIBILITY with live evidence, decision 0027 and the glossary.

## Assumptions & Trade-offs

- gps keeps reading specs from the md files; the database copy is for history, links and search. It can be behind the files until the next send.
- Always the full set is sent, not a delta: one rule, and a missed send is caught up by the next.
- With aidb 0.4.0 the send fails with a warning that names aidb 0.5.0; gps does not check the version before calling.
- The enable send leaves AIDB's event files uncommitted until gps's next record commit, like the config change itself.
- Not done: reading specs back from AIDB, a gps command only for resending, sending the spec map, report or trace gaps.
- The work is a session branch cut from `feat/aidb-link`, delivered as a stacked PR into it.

## Open Questions

None.

## Notes

- Approved in the same design approval as the AIDB session: md files are the original, one entry per requirement, gps sends full specs, recall plus a specs command.
- AIDB refuses a requirement or capability name given twice and a capability that is not one folder name; gps's own validation already holds both.
- AIDB compares texts after trimming and with line endings made equal, so a CRLF checkout does not make new versions.
- Live checks use the built aidb by path through `GPS_AIDB_BIN` and a scratch `AIDB_PATH`; nothing is installed and the user's real database is not touched or upgraded.
- grognon has sessions and no `.work/specs/`: a scratch clone of it is the check that nothing is sent without spec mode. A scratch clone of AIDB (13 capabilities, 40 requirements) is the worked example.
