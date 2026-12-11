# Ticket 03: grill-delta

**Model:** heavy
**Effort:** high

**Acceptance Criteria:**
- [ ] In spec mode, the grill payload accepts one `--- spec: <capability> ---` block per touched capability (delta syntax) after the resume sections, or a `**Spec:** No spec change: <reason>` field; write-prepare's skeleton and text show this only in spec mode.
- [ ] write-apply refuses (nothing written, error list) a Standard or High-risk grill in spec mode with neither, a malformed delta, or a delta invalid against the current living spec; Small work may omit it.
- [ ] Valid deltas are saved as `01-grill/spec/<capability>.md` and listed in the `grill_written` event's files.
- [ ] `spec.js amend <capability> --from <payload>` replaces (or adds) the current session's delta for that capability after validation, records a `spec_amended` event, and refuses when the session is finished or has no grill.
- [ ] Without `.work/specs/`, write-prepare and write-apply output and behavior are unchanged (existing tests pass unmodified).
- [ ] `skills/gps/references/start.md` tells the grill, in spec mode, to run `spec.js` and read the capabilities the request touches, ask only what they leave open, draft the delta and show it in the design approval; for `--issue`, the expected result becomes an ADDED scenario when no requirement covers it; Small work writes a delta only when it alters an existing requirement.

**Files to Touch:**
- `skills/gps/scripts/lib/spec.js`
- `skills/gps/scripts/lib/write-payload.js`
- `skills/gps/scripts/write-prepare.js`
- `skills/gps/scripts/write-apply.js`
- `skills/gps/scripts/spec.js`
- `skills/gps/references/start.md`
- `skills/gps/references/write.md`
- `tests/write-apply.test.js`
- `tests/write-prepare.test.js`
- `tests/spec.test.js`

**Verification Step:**

Run:
```bash
node tests/write-apply.test.js && node tests/write-prepare.test.js && node tests/spec.test.js && node tests/fuzz/write-payload.test.js && npm test
```

Expected:
All pass, including new spec-mode cases and the unchanged non-spec cases.

**Notes:**

The size comes from the payload's `**Size:**` line. Keep the delta separator parallel to the ticket one (`TICKET_SEPARATOR_RE`). start.md is 32 lines: keep it ≤ 40. Session delta storage location is used by tickets 4–6; export a `sessionDeltaPaths(sessionDir)` helper from lib/spec.js or a small lib for them.
