# Session: spec-report

**Date:** 2026-12-29T09:01:17.159Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

A project in spec mode has no user-side view of its living specs. `/gps spec` prints counts in the terminal; reading what a capability requires, which test traces each scenario, how the specs grew and whether the spec map is still current means opening many files and reading git history. Add `/gps spec report`: a committed, self-contained HTML page that shows the state and evolution of the living specs at a glance, with a detail view per capability.

## Context & Constraints

- **Current behavior:** `spec.js` lists capabilities with requirement and scenario counts and traced or untraced scenarios; `spec.js map --from` saves a dated `.work/specs/MAP.md`. Nothing renders the specs or their history. Grognon keeps its own `.work/specs/TRACE-GAPS.md` (scenarios no test can trace, reason `lab` or `window`), unknown to gps.
- **Pain point:** the state of a repo's specs (coverage, gaps, staleness of the map, what changed when and why) cannot be grasped without digging; on grognon the map is 51 commits stale and four `partial` areas were closed since, which nothing shows.
- **Dependencies:** reuse `lib/spec.js` (parsing), `lib/spec-store.js` (living specs, traces, map stamp), `lib/git.js` (every git call, `commitFiles`), `status.js` session data for open sessions. `.work/specs` is already in `GPS_WORK_PATHS`. Node built-ins only.
- **Tech stack:** Node.js CommonJS scripts (`lib/cli.js` contract), one HTML template with inline CSS and script, no external assets.

## Success Metrics

- `spec.js report` in spec mode writes `.work/specs/REPORT.html` and commits it alone as `chore(gps): spec report`; a second run with no spec change writes the same bytes and makes no commit; with spec mode off it refuses with a hint to `/gps spec on`.
- `spec.js report --json` returns the data the page renders: capabilities (purpose, requirements with statements, scenarios with steps, traced state and `file:line`, trace gap), map rows and age, spec history (per commit: date, sha, kind, label, PR, requirement counts, requirement names added and removed), open sessions with spec deltas.
- The page opens from disk with no network; it shows header and figures, capability tiles, the evolution chart, the per-capability detail view (reachable by `#<capability>`, with filter), in-flight sessions and a table view, as in the grognon mock.
- `.work/specs/TRACE-GAPS.md` entries (`- <capability>/<scenario> — <reason> — <evidence>`, reason one lowercase word) are counted apart from untraced scenarios by `/gps spec` and the report; `spec.js validate` warns, never fails, on an entry naming no scenario or a scenario that is traced now. Grognon's existing file parses unchanged.
- Tests cover report generation, idempotence, the spec-mode refusal, history across baseline and later commits, and trace-gap parsing and warnings.

## Architecture & Approach

- New subcommand `spec.js report [--json]` (no separate `history` command): collects the data, injects it as JSON into `skills/gps/assets/spec-report.html`, writes `.work/specs/REPORT.html`, commits it through `commitFiles`. Rebuilt only on demand: finish, baseline and map leave it untouched. The page records the spec commit it was built at and no build time, so the output is deterministic.
- History: one pass over the commits that touched `.work/specs/*/spec.md` (helpers in `lib/git.js`), parsing each spec version with `lib/spec.js` to get requirement counts and names; kind is baseline, session (from `chore(gps): finish <session>`) or other, with the PR number when the subject has one.
- Trace gaps: parsing in `lib/spec-store.js`; counts added to `spec.js` list output; warnings in `validate`.
- Template: the grognon mock (tiles, sparkline, step chart, detail panel, filter, table view), theme-neutral with CSS variables and fallbacks; AGENTS.md layout rule amended to allow an HTML template in `assets/`.
- Docs: `references/spec.md` (report, trace gaps), `docs/COMMANDS.md`, `docs/WORK-DIR.md` (REPORT.html, TRACE-GAPS.md), decision 0025 (a generated page is committed, rebuilt on demand), changelog fragment. Glossary terms **Trace gap** and **Spec report** written during the grill.

## Assumptions & Trade-offs

- The committed page goes stale between runs, like MAP.md; it names the spec commit it was built at. Accepted to avoid churning a ~400 KB file on every finish.
- Reason words in TRACE-GAPS.md are free; gps does not define a vocabulary.
- Not doing: a gps-dashboard panel, a standalone `spec.js history` command, regenerating the report automatically, failing validation on stale trace gaps.
- Spec mode is off in this repository, so the session carries no spec delta.

## Open Questions

None.

## Notes

Prototype (generator and template) built and checked against grognon's `origin/main` during the grill: 18 capabilities, 248 requirements, 701 scenarios, 22 history points, all scenarios parsed with steps and traces located. Per-commit `git show` per capability was about 400 calls on grognon; the real history read should batch it.
