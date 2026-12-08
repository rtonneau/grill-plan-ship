# Ticket 01: review-policy-config

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `lib/project-config.js` validates an optional `review` object: `review.ticket` ∈ risk|strict|off, `review.plan` ∈ auto|always|off, `review.branch` ∈ typed|risk|always; anything else is refused with the file's usual "is invalid" error.
- [ ] A `reviewSettings(projectRoot)` helper returns the effective values with defaults `{ ticket: 'risk', plan: 'auto', branch: 'typed' }` when the key or object is missing.
- [ ] `config.js` text lists `review.ticket`, `review.plan`, `review.branch` with effective values; `--json` data includes `review`; its header comment lists the keys.
- [ ] Tests cover defaults, each valid value, invalid values and a non-object `review`.

**Files to Touch:**
- `skills/gps/scripts/lib/project-config.js`
- `skills/gps/scripts/config.js`
- `tests/lib/project-config.test.js`
- `tests/config.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/project-config.test.js && node tests/config.test.js && npm test
```

Expected:
All tests pass.

**Notes:**

Follow the existing `shipSettings`/`scratchSettings` pattern. Export the allowed-value lists so later tickets and tests reuse them.
