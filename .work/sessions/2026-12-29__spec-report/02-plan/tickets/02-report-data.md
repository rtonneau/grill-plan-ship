# Ticket 02: report-data

**Model:** heavy
**Effort:** high

**Acceptance Criteria:**
- [ ] `spec.js report --json` in spec mode returns: `specCommit` (short sha and date of the last commit touching `.work/specs/*/spec.md`; no HEAD, no build time), `map` (date, sha, commits since, rows) or null, `capabilities` (name, title, purpose, map row fields, requirements with name, statement and scenarios with name, WHEN/THEN steps, traced, trace locations `file:line`, trace gap), `history`, `openSessions` (id, phase, spec delta counts) and `unspecced` map rows.
- [ ] `history` walks the checked-out branch with `--first-parent` (a merge commit counts as one entry, diffed against its first parent; a squash-merged PR is one entry) and has one entry per commit that changed a living spec file, oldest first: date, short sha, kind, label, PR number when the subject has `(#N)`, requirement count per capability, and per capability the requirement names added and removed. Kind and label: `baseline` for `chore(gps): spec baseline <names>` (label: the names), `session` for `chore(gps): finish <id>` (label: the id without its date), else `change` (label: the subject).
- [ ] `map.commitsSince` counts commits after the map commit that touch neither `.work/specs/MAP.md` nor `.work/specs/REPORT.html`, so the report's own commit does not change it.
- [ ] Each capability says whether its spec changed after the map commit (`changedSinceMap`).
- [ ] Trace locations (`file:line`) use the same matching rule as `tracedKeys` (boundary after the name, `MAX_TRACE_FILE_BYTES`), from one shared helper in `lib/spec-store.js`, so a scenario has locations exactly when it is traced.
- [ ] With spec mode off, `spec.js report` refuses with a hint to `/gps spec on`.
- [ ] Git calls live in `lib/git.js` with argument arrays; the history is read with one batched call (`git log -p --first-parent` over the spec paths), not one process per capability per commit.
- [ ] Tests build a spec-mode repo through the scripts (`spec.js on`, two baselines, an edit commit with subject `feat: x (#12)`, one with subject `chore(gps): finish 2026-01-01__y`, a map) and check: history entries, added and removed names, all three kinds with labels, PR 12, `changedSinceMap`, `commitsSince` unchanged by a commit touching only REPORT.html, trace locations with two scenario names where one is a prefix of the other; plus the refusal.

**Files to Touch:**
- `skills/gps/scripts/spec.js`
- `skills/gps/scripts/lib/spec-store.js`
- `skills/gps/scripts/lib/git.js`
- `tests/spec.test.js`
- `tests/lib/git.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/git.test.js && node tests/spec.test.js
```

Expected:
All tests pass, including the report-data cases.

**Notes:**

Parse with `parseSpec` from `lib/spec.js` (check it exposes purpose, statements and scenario steps; extend it rather than writing a second parser). Trace locations: refactor `tracedKeys`' file scan into a helper that returns locations, and derive `traced` from it. Open sessions come from the same session reading `status.js` uses; reuse its lib. Without `--json`, the text prints a short summary and, in ticket 3, the written path. Map rows parse from MAP.md's table (`readMapStamp` already reads its stamp).
