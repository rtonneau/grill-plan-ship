# Ticket 02: report-data

**Status:** ✅ Done

## Local Test Result

```bash
node tests/lib/git.test.js && node tests/spec.test.js
```

Exit 0: `git.test.js: all assertions passed`, `spec.test.js: all assertions passed` (output in `.scratch/tests/2026-12-29__spec-report/evidence/02-verification.txt`; git's CRLF warnings are filtered out of this summary).

Full suite: `npm test` exit 0, `# fail 0` (`.scratch/tests/2026-12-29__spec-report/evidence/02-npm-test.txt`). That run came before the last refactor (`gapsByKey`, shared by list and report). After it, `spec.test.js`, `tests/lib/spec-store.test.js` and `skill.test.js` were run again and pass.

## Review Notes

Parent: base 95dfc772d43d2b01509b0302ace10715cefe2fb6, clean tree before implementation; mode delegate.

Checked against each Acceptance Criterion:
- `spec.js report --json` returns `specCommit` ({ sha, date } of the last history entry, so no HEAD and no build time), `map` ({ date, sha, commitsSince, rows } or null), `capabilities` (name, title, purpose, map row, changedSinceMap, requirements with name, statement and scenarios with name, steps, traced, traces `file:line`, gap), `history`, `openSessions` ({ id, phase, deltas: per-capability counts }) and `unspecced` (map rows with status unspecced). `parseSpec` already exposed purpose, statement (`text`) and steps, so it was not changed.
- History: `firstParentFileHistory` in `lib/git.js` runs one `git log --first-parent --diff-merges=first-parent --reverse -p -U<huge>` over `:(glob).work/specs/*/spec.md`. The full context rebuilds each file before and after the commit, and `specHistory` in `lib/spec-store.js` parses both sides with `parseSpec`. Entries give the date (`%cs`), short sha, kind/label (baseline/session/change), the PR from `(#N)`, the requirement count per capability (sorted keys) and the added/removed names for each changed capability. git.test covers a `--no-ff` merge as one entry diffed against its first parent, new and deleted files, and a missing final newline.
- `map.commitsSince`: `commitsSince` now takes several paths to leave out. `readMapStamp` leaves out MAP.md and REPORT.html, so `spec.js list` and the report count the same way. The test checks that a commit touching only REPORT.html does not change the count.
- `changedSinceMap`: one `git diff --name-only <map sha> HEAD` over the spec pathspec (`filesChangedSince`). It is null when there is no map or the sha is unknown here.
- Trace locations: `traceLocations` (spec-store) replaces the file scan in `tracedKeys`, which is now `new Set(traceLocations(...).keys())`. It uses the same boundary rule and `MAX_TRACE_FILE_BYTES`. The early stop once every key was found is gone, because locations need the whole scan. The test covers "Valid login" against "Valid login twice", plus a mark followed by more words.
- Spec mode off: `report` refuses with exit 1 and the hint "Run /gps spec on.". `report extra` gives a usage error.
- Open sessions come from `buildStatusReport(...).sessions` (lib/status, the code status.js uses), filtered to unfinished ones.
- `list --json` keeps its `map` shape `{ date, commits }`, although readMapStamp now also returns sha and rows.

Parent acceptance: diff inspected against the criteria; verification re-run and full `npm test` re-run after the implementer's last refactor (exit 0, fail 0; evidence/02-npm-test-parent.txt). Checked on grognon's real history (`spec.js report --json`: 18 capabilities, 20 first-parent history entries, 16 map rows, 4.9 s). One parent fix: merge commits `Merge pull request #N from …` now give PR N (grognon merges its PRs, so its PR numbers were null); spec.test.js re-run, passes. Ticket review policy `risk`: no security, migration or public API change, verification seen passing; no independent reviewer. Accepted.

## Blockers / Challenges

None. Outside this ticket, left for the parent:
- Ticket 4 owns the docs (SKILL.md, references, COMMANDS.md). Only the usage string and spec.js's header comment name `report` so far.
- `buildStatusReport` also reads the current session's git log and handoff, which the report does not use: a few extra git calls per run.

## Commits

- a228984 feat: spec.js report --json: living specs in full, traces, map age and first-parent spec history (ticket 02)

## Time Spent

13m (ticket-start.js to ticket-complete.js)
