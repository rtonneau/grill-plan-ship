# 0027: the spec files are the original, AIDB holds a copy

_Recorded 2026-12-29. Builds on [0023](0023-living-specs-in-work-dir.md) and [0026](0026-gps-commits-aidb-event-files.md)._

## Context

With the AIDB link on, a step holds only the names of the requirements it changes. The text of a requirement, its history and which session made each version are only in the markdown files and in git. AIDB 0.5.0 can store them (`aidb gps record-specs`), so there are two places a living spec could be read from.

## Decision

`.work/specs/<capability>/spec.md` stays the original: gps keeps reading and writing the files and reads no spec back from AIDB. AIDB holds a copy. gps always sends the full set of living specs, never only what changed: at the start of a new session, at finish after the delta is merged (naming the session and its renames), at `/gps spec baseline` and at `/gps config --enable-aidb`. A failed send warns and blocks nothing.

## Why

- **Files as the original:** they are reviewed, merged and versioned with the code, work without AIDB (which is optional), and stay readable by hand. Specs kept in the database would need a way back into the branch and a merge of their own.
- **The full set:** one input and one rule. Sending what is already stored adds nothing, a missed send is caught up by the next one, and a hand edit or a merged branch reaches AIDB without gps having to detect it.

## Consequences

- The copy can be behind the files until the next send. A version that came and went between two sends is not in AIDB.
- A hand edit is stored with no session.
- In a repository database the spec texts go into AIDB's event files, which gps commits (0026).
- Sending specs needs aidb 0.5.0; with 0.4.0 gps warns and still stores steps.
