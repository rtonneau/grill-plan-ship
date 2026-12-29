# Implementation Plan

**Session:** spec-report
**Date:** 2026-12-29T09:10:22.753Z

## Strategy

Build from the data up: first the trace-gap convention (small, used by both `/gps spec` and the report), then the report data with its git history behind `spec.js report --json`, then the HTML page that renders it and its commit, then the docs and decision record. Each ticket leaves `npm test` passing. The scratchpad prototype (generator and template, checked on grognon) is the reference for the data shape and the page; the implementer gets its content through the ticket notes, not the files.

## Tickets Overview

- **Ticket 1:** Trace gaps: parse `.work/specs/TRACE-GAPS.md`, count gaps apart from untraced in `/gps spec`, warn in `validate` on stale entries.
- **Ticket 2:** Report data: `spec.js report --json` collects capabilities with full detail, traces with `file:line`, map rows and age, the spec history from git and open sessions' deltas.
- **Ticket 3:** Report page: `assets/spec-report.html` renders the data; `spec.js report` writes `.work/specs/REPORT.html` deterministically and commits it alone (the assets rule and its test change with it).
- **Ticket 4:** Docs and help: references, SKILL.md command table, help manifest, COMMANDS.md, WORK-DIR.md, decision 0025.

## Sequencing Rationale

Ticket 2's data includes each scenario's trace gap, so trace gaps come first. The page (3) renders ticket 2's data and cannot be tested without it. Docs (4) describe the finished behavior and name the decision; they go last so they match what shipped.

## Risks & Mitigation

- **Risk:** the history read is slow on a large spec history (one `git show` per capability per commit was ~400 calls on grognon) → **Mitigation:** read each commit's spec files in one batched git call (e.g. `git log -p` or `git cat-file --batch`) through a helper in `lib/git.js`; test with several commits.
- **Risk:** the committed page churns or differs between machines → **Mitigation:** no build time, no absolute paths, sorted keys; a test runs `report` twice and checks the second run makes no commit.
- **Risk:** CRLF spec files on Windows break parsing → **Mitigation:** normalize line endings before parsing; a test feeds a CRLF spec.
- **Risk:** spec text injected into HTML breaks the page or the script tag → **Mitigation:** escape `</` and `<!--` in the injected JSON and escape all text rendered as HTML; test with a spec containing `</script>`.

## Assumptions

- Spec mode is off in this repository; tests build spec-mode projects in throwaway directories through the scripts (`spec.js on`, `baseline`).
- `.work/specs` is already in `GPS_WORK_PATHS`, so `commitFiles` accepts `.work/specs/REPORT.html` without a constant change.
- The changelog fragment is written by `/gps finish`.
