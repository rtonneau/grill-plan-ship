# Implementation Plan

**Session:** link aidb config option
**Date:** 2026-12-29T18:50:53.560Z

## Strategy

Build the AIDB link from the setting outwards. First the setting and the one module that talks to `aidb` (`lib/aidb.js`), with a stub `aidb` for the tests. Then the store path: `recordEvent` hands each saved event to that module. Then the commit path for AIDB's event files, with its decision. Then the retrieve path in the grill. Last, a live run against the real aidb 0.4.0 and the paragraph in AIDB's own docs. Each ticket carries the docs of its behavior, so no ticket leaves a documented feature that does not exist.

## Tickets Overview

- **Ticket 1:** The setting `aidb.enabled`: validation, `lib/aidb.js` (command, detection), `/gps config --enable-aidb` and the settings display.
- **Ticket 2:** Store: every recorded history event is piped to `aidb gps record`, with size, design and spec on the grill step; failures only warn.
- **Ticket 3:** Commit: with the link on, `chore(gps)` commits take `.work/aidb/events`; decision 0026 and the `.work/` contract.
- **Ticket 4:** Retrieve: `/gps start` tells the agent to run `aidb recall` in the grill; reference line and pre-approval.
- **Ticket 5:** Live run with the real aidb 0.4.0 recorded in `docs/COMPATIBILITY.md`, and the gps paragraph in AIDB's `docs/gps.md`.

## Sequencing Rationale

Tickets 2, 3 and 4 all read the setting and call `lib/aidb.js`, so ticket 1 comes first. Ticket 3 needs steps that write event files to prove the tree stays clean, so it follows ticket 2. Ticket 4 is independent of 2 and 3 but touches `start.js` and the skill's front matter last to keep the earlier diffs small. Ticket 5 checks the finished behavior against the real program.

## Risks & Mitigation

- **Risk:** a hanging or missing `aidb` slows or breaks every gps command → **Mitigation:** one module makes every call, with a 10 s limit and no throw; after the first failure nothing more is sent in that process, so a command warns once and waits once; tests cover missing, failing and hanging stubs (with a shortened limit), and a link-off flow whose stub log stays empty.
- **Risk:** a require cycle: `lib/git.js` (ticket 3) and `lib/history.js` (ticket 2) both need the setting, and building a step needs `lib/spec-store.js`, which requires `lib/git.js` → **Mitigation:** `lib/aidb.js` stays a leaf (only `guard` and Node built-ins: setting, command, detection, sending); the step is built in a separate `lib/aidb-step.js`; ticket 2 runs the whole suite.
- **Risk:** gps commits another tool's files against decision 0002 → **Mitigation:** one extra path, only with the link on, recorded in decision 0026 and in `docs/WORK-DIR.md`; a test shows the link-off commit is unchanged.
- **Risk:** the stub accepts what the real `aidb` refuses → **Mitigation:** ticket 5 runs the real aidb 0.4.0 in a throwaway repo, per-user and repo database.

## Assumptions

- AIDB 0.4.0's `aidb gps record` input (its `docs/gps.md`) is the contract; no AIDB code changes.
- `aidb` is called by name on the PATH, as AIDB's own hooks do.
- The user approved `cargo install --path D:\DEV\RUST\AIDB` for the live run and a small docs pull request in the AIDB repository.
