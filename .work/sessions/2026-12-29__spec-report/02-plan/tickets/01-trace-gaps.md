# Ticket 01: trace-gaps

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `lib/spec-store.js` reads `.work/specs/TRACE-GAPS.md` when it exists: every line `- <capability>/<scenario> — <reason> — <evidence>` (em dashes, reason one lowercase word) becomes an entry; other lines are ignored; a missing file means no entries; CRLF files parse.
- [ ] `spec.js` (list) marks each untraced scenario that has an entry as a trace gap, in `--json` (the gap's reason and evidence on the scenario) and in the text (traced / trace gap / untraced counts per capability).
- [ ] `spec.js validate` warns through `warn()` (never an error, exit stays 0) for an entry whose scenario does not exist in the living specs and for an entry whose scenario is traced now; each warning names the entry.
- [ ] Tests in `tests/spec.test.js` (and `tests/lib/spec-store.test.js` for the parser) cover: parsing with CRLF and junk lines, list counts, both validate warnings, no file.

**Files to Touch:**
- `skills/gps/scripts/lib/spec-store.js`
- `skills/gps/scripts/spec.js`
- `tests/spec.test.js`
- `tests/lib/spec-store.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/spec-store.test.js && node tests/spec.test.js
```

Expected:
All tests pass, including the new trace-gap cases.

**Notes:**

The format comes from grognon's file and must parse it unchanged, e.g. `- stage-frame/Restore question at connect — lab — a real stage connected with a saved frame`. Its header explains the convention; only lines starting with `- ` in the format count. Trace detection already exists (`tracedKeys`, `traceKey`).
