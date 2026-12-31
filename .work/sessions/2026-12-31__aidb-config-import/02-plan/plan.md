# Implementation Plan

**Session:** aidb-config-import
**Date:** 2026-12-31T16:58:31.154Z

## Strategy

First the script side of the four steps and the overview without `--step` (link, init, sync). Then the commit step, which needs the snapshot that init saves, together with decision 0028. Last, the reference that asks before each step, and the user docs, the changelog fragment and the live check.

## Tickets Overview

- **Ticket 1:** `config.js --enable-aidb` becomes stepwise: an overview without `--step`, plus the `link`, `init` (`aidb init --repo`, with a snapshot of files that were already changed) and `sync` steps, the aidb ≥ 0.4.0 check, and the new calls in `lib/aidb.js`.
- **Ticket 2:** the `commit` step: a summary, then a `chore(gps): set up AIDB` commit of the files init changed that had no changes before it, with the other changed files listed; decision 0028.
- **Ticket 3:** `references/config.md` asks before each step; user docs, changelog fragment and the live check in COMPATIBILITY.

## Sequencing Rationale

Ticket 2 reads the snapshot that ticket 1's init step writes. Ticket 3 documents the finished behavior and runs it live, so it comes last.

## Risks & Mitigation

- **Risk:** the commit step commits a file the user had changed (CLAUDE.md, .gitignore) → **Mitigation:** init saves which candidate files were already changed before aidb ran; commit takes only files that were clean then, and lists the rest.
- **Risk:** tests run a real aidb and write to the user's database → **Mitigation:** every test uses the `GPS_AIDB_BIN` stub; the live check uses a disposable repo with a scratch `AIDB_PATH`.
- **Risk:** existing users who type `--enable-aidb` now see an overview instead of the link turning on → **Mitigation:** the overview names the next step's command, and the reference runs the steps; the changelog says so.

## Assumptions

- aidb 0.4.0 or newer provides `init --repo` (which runs `gps import`) and `sync`; the installed version is 0.5.0.
- `.scratch/` is git-ignored (`LOCAL_ONLY`), so the init snapshot is never committed.
