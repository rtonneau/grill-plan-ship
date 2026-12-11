# Ticket 06: status-spec

**Model:** fast
**Effort:** medium

**Acceptance Criteria:**
- [ ] `status.js` shows, for the current session with a delta, one line `spec: <capability> +A ~M -R →N` per touched capability (comma-separated); no line without a delta or outside spec mode.
- [ ] `status.js --json` gains an additive `spec` field per session (`{ capabilities: [{ name, added, modified, removed, renamed }], added, modified, removed, renamed }` with totals, or `null`); `schemaVersion` is unchanged.
- [ ] `docs/STATUS-JSON.md` documents the field; `tests/status-json-doc.test.js` and status tests pass.

**Files to Touch:**
- `skills/gps/scripts/lib/status.js`
- `docs/STATUS-JSON.md`
- `tests/status.test.js`
- `tests/lib/status.test.js`

**Verification Step:**

Run:
```bash
node tests/status.test.js && node tests/lib/status.test.js && node tests/status-json-doc.test.js && npm test
```

Expected:
All pass.

**Notes:**

Decision 0018: adding a field does not bump `schemaVersion`. Read the delta through the ticket 3 helper.
