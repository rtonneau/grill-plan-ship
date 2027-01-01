# Implementation Plan

**Session:** multi-dev-aidb-merge-conflicts
**Date:** 2027-01-01T05:17:42.530Z

## Strategy

Build the live check script first with the everyday scenarios (two clones, worktrees, rebase), each run with the AIDB link off and on and compared. Then add the purge and compact scenario, which changes committed event files and so needs its own expectations (AIDB's README cases). Last, run the script for real and write the evidence and findings; nothing in gps's behavior changes.

## Tickets Overview

- **Ticket 1:** `tests/live/multi-dev-aidb.js` with scenarios 1–3, baseline against link on, and a per-scenario conflict report.
- **Ticket 2:** scenario 4 (purge on two branches, compact in two clones) added to the script, checked against AIDB's README.
- **Ticket 3:** run the check live, write the `docs/COMPATIBILITY.md` entry, record each new conflict as an AIDB `problem`.

## Sequencing Rationale

Ticket 2 reuses ticket 1's harness (remote, clones, session driver, conflict capture). Ticket 3 needs the finished script and reports its real output.

## Risks & Mitigation

- **Risk:** the script writes to the real AIDB database or an unreleased aidb gets used → **Mitigation:** the script sets a scratch `AIDB_PATH` for every aidb call, refuses to run when `aidb --version` is below 0.5.0, and never installs anything.
- **Risk:** gps's own baseline conflicts (glossary, ADRs) hide aidb ones → **Mitigation:** conflicts are reported per path, and new ones are the link-on paths absent from the baseline run of the same scenario.
- **Risk:** the live run takes long (many process spawns) → **Mitigation:** run by hand only; not picked by `tests/run.js`, which only runs `*.test.js`.

## Assumptions

- aidb 0.5.0 is on PATH; git supports worktrees and `merge --squash`.
- Local git merges stand in for GitHub's three merge buttons.
