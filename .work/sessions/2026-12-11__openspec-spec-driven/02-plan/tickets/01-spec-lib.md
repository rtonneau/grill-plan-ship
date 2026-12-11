# Ticket 01: spec-lib

**Model:** heavy
**Effort:** high

**Acceptance Criteria:**
- [ ] `skills/gps/scripts/lib/spec.js` exports `parseSpec(text)`, `parseDelta(text)`, `validateSpec(spec)`, `validateDelta(delta, livingSpec|null)`, `mergeDelta(livingSpec|null, delta)` and `renderSpec(spec)`, Node built-ins only.
- [ ] A living spec parses `# <Title>`, `## Purpose`, `## Requirements`, `### Requirement: <name>` (body text) and `#### Scenario: <name>` (bullets); headings inside fenced code are content; CRLF input is accepted.
- [ ] Validation errors list every problem: a requirement without SHALL or MUST, without a scenario, a scenario without a WHEN or a THEN bullet, duplicate requirement names, a new capability without Purpose.
- [ ] A delta parses `## ADDED Requirements`, `## MODIFIED Requirements`, `## REMOVED Requirements` (name + reason), `## RENAMED Requirements` (FROM/TO) and `## Purpose`; validating against the living spec refuses a MODIFIED/REMOVED/RENAMED name that does not exist and an ADDED or RENAMED-to name that already exists.
- [ ] MODIFIED and REMOVED name a requirement by its name after RENAMED is applied (as OpenSpec does); validation checks them in that order.
- [ ] `mergeDelta` applies RENAMED, then REMOVED, then MODIFIED (full replacement), then ADDED (appended in order), creates a new capability from Purpose + ADDED, and returns an empty-requirements result as `null` only when every requirement is removed.
- [ ] Unit tests in `tests/lib/spec.test.js` cover each rule above; a fuzz test in `tests/fuzz/spec.test.js` checks `parseSpec(renderSpec(x))` round-trips and that merging a delta then validating never throws, honoring `GPS_FUZZ_SEED`.

**Files to Touch:**
- `skills/gps/scripts/lib/spec.js`
- `tests/lib/spec.test.js`
- `tests/fuzz/spec.test.js`

**Verification Step:**

Run:
```bash
node tests/lib/spec.test.js && node tests/fuzz/spec.test.js && npm test
```

Expected:
All spec tests pass; the full suite passes.

**Notes:**

Reuse `fenceTracker` (lib/ticket-model.js) and `toLines` (lib/guard.js) as lib/write-payload.js does; follow `tests/fuzz/fuzz-helpers.js` for the seed. Requirement identity is the exact name after `### Requirement: ` (trimmed). Keep the rendered form stable so merges produce minimal diffs. No file I/O in this module.
