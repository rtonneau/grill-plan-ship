# Ticket 04: seeded-fuzz-tests

**Model:** heavy
**Effort:** high

**Acceptance Criteria:**
- [ ] `tests/fuzz/fuzz-helpers.js` provides a seeded PRNG and generators (random strings incl. unicode/CRLF/markdown punctuation, mutations and truncations of valid samples); seed from `GPS_FUZZ_SEED` (default fixed), run count from `GPS_FUZZ_RUNS` (default small); every fuzz file reports its seed and run count through a `node:test` diagnostic (`t.diagnostic`) so it shows under the default reporter on Node 20 and 22, and a failure message includes the seed and the failing input.
- [ ] Fuzz tests for `lib/semver.js` (parse/format round-trip, compare is a total order, bump monotonic), `lib/changelog-fragments.js` (serialize→parse round-trip, garbage refused or parsed without crash), `lib/commit-log.js` and `lib/ticket-model.js` (no crash on arbitrary markdown), `lib/write-payload.js` (parse/validate never throw outside GpsError), `lib/templates.js` (rendering with no vars leaves the text unchanged; only known `{{ key }}` placeholders are replaced), and the session-config/project-config readers (invalid JSON or shapes refused with GpsError, never another error).
- [ ] Any real bug the fuzzing finds is fixed in this ticket with a regression case, or recorded as a blocker if it needs a product decision.
- [ ] `npm test` picks the fuzz files up and its runtime grows by only a few seconds.

**Files to Touch:**
- `tests/fuzz/fuzz-helpers.js`
- `tests/fuzz/*.test.js`
- `skills/gps/scripts/lib/*.js` (only for bugs found)
- `tests/run.js` (only if needed)

**Verification Step:**

Run:
```bash
npm test && GPS_FUZZ_SEED=12345 GPS_FUZZ_RUNS=2000 node --test tests/fuzz/semver.test.js
```

Expected:
All tests pass; the second command's output shows a diagnostic naming seed 12345 and 2000 runs.

**Notes:**

Node built-ins only (e.g. mulberry32). The property for parsers is "no throw except GpsError/UsageError" — check what each lib actually throws by reading it. `tests/run.js` already finds `*.test.js` recursively.
