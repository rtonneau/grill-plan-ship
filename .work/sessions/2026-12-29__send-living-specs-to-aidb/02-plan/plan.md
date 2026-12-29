# Implementation Plan

**Session:** send living specs to aidb
**Date:** 2026-12-29T21:30:55.862Z

## Strategy

Three tickets. The first adds the one sender and uses it where a session reads and changes the living specs: at start and at finish, with the `spec_merged` step linked. The second uses it in the two commands outside a session, baseline and `--enable-aidb`. The third tells the agent and the user about it: the `AIDB:` line in spec mode, the docs, decision 0027 and the live run against the aidb build of the AIDB session.

## Tickets Overview

- **Ticket 1:** gps sends the living specs to `aidb gps record-specs` at session start and at finish, and the `spec_merged` step names the changed requirements.
- **Ticket 2:** `/gps spec baseline` and `/gps config --enable-aidb` send them too, and the baseline commit holds AIDB's event files.
- **Ticket 3:** The grill's `AIDB:` line in spec mode, the docs, decision 0027 and live evidence.

## Sequencing Rationale

Ticket 1 holds the sender and its failure rules, which ticket 2 only calls. Ticket 3 documents what the first two do and needs both for its live run. The live run also needs the release build of the AIDB session 2026-12-29__specs-in-the-database, which is finished before this ticket starts.

## Risks & Mitigation

- **Risk:** A failing or old aidb blocks a session → **Mitigation:** the sender never throws and warns once; a specs failure does not stop steps from being stored; tested with the stub failing, hanging and absent.
- **Risk:** A send with the link off or without spec mode starts aidb → **Mitigation:** tests assert that the stub log stays empty in both cases.
- **Risk:** The input does not match what aidb accepts → **Mitigation:** the live run of ticket 3 uses the real build, and the helper's test pins the shape documented in AIDB's `docs/gps.md`.
- **Risk:** Live checks touch the user's real database → **Mitigation:** every live command sets `AIDB_PATH` to a file in `.scratch/` and `GPS_AIDB_BIN` to the built binary; nothing is installed.

## Assumptions

- AIDB's `aidb gps record-specs` is as its session's ticket 1 defines it; its release build is at `target/release/aidb.exe` of the AIDB checkout when ticket 3 runs.
- The stub `tests/fixtures/aidb-stub.js` stands in for aidb in every automated test.
- The session branch is cut from `feat/aidb-link` and its PR targets that branch.
